// How the phones and the computer talk.
//
// There is no server of our own. Everyone first meets on public message relays (MQTT over a secure
// WebSocket), and from there each phone opens a direct WebRTC line to the computer. If a direct line can't
// be made, the messages simply keep going through the relays. The relays are open to anybody, so everything
// sent through them is encrypted with a key made from the room code.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ', enc = new TextEncoder(), dec = new TextDecoder();
export const CODE_LENGTH = 5;
export const makeCode = () => [...crypto.getRandomValues(new Uint32Array(CODE_LENGTH))].map(v => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LENGTH);
export const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');

function relays() {
  const own = new URLSearchParams(location.search).get('relay'), local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return local && own !== null ? own.split(',').filter(Boolean) : RELAYS;
}

/** The small part of MQTT 3.1.1 that is needed here: connect, subscribe, publish, ping. */
class Mqtt {
  constructor(url, topic, onMessage, onChange) { Object.assign(this, { url, topic, onMessage, onChange }); this.up = false; this.wait = 1000; this.closed = false; this.open(); }
  open() {
    if (this.closed) return;
    let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); }
    ws.binaryType = 'arraybuffer'; let rest = new Uint8Array(0);
    const giveUp = setTimeout(() => { if (!this.up) ws.close(); }, 9000);
    ws.onopen = () => this.packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('att-' + newId())]);
    ws.onmessage = e => {
      const add = new Uint8Array(e.data), all = new Uint8Array(rest.length + add.length); all.set(rest); all.set(add, rest.length); rest = all;
      for (;;) {
        let len = 0, shift = 0, at = 1, byte; do { if (at >= rest.length) return; byte = rest[at++]; len += (byte & 127) * 2 ** shift; shift += 7; } while (byte & 128);
        if (rest.length < at + len) return; const type = rest[0] >> 4, body = rest.slice(at, at + len); rest = rest.slice(at + len);
        if (type === 2) { if (body[1]) { ws.close(); return; } this.packet(0x82, [0, 1, ...str(this.topic), 0]); }
        else if (type === 9) { if (body[2] === 128) { ws.close(); return; } this.up = true; this.wait = 1000; clearTimeout(giveUp); clearInterval(this.beat); this.beat = setInterval(() => this.packet(0xc0, []), 25000); this.onChange(); }
        else if (type === 3) { const t = body[0] << 8 | body[1]; this.onMessage(body.slice(2 + t)); }
      }
    };
    ws.onclose = () => { clearTimeout(giveUp); clearInterval(this.beat); if (this.ws !== ws) return; const was = this.up; this.up = false; if (was) this.onChange(); this.again(); };
  }
  again() { if (this.closed) return; clearTimeout(this.retry); this.retry = setTimeout(() => this.open(), this.wait); this.wait = Math.min(15000, this.wait * 1.7); }
  packet(head, body) { if (this.ws?.readyState !== 1) return; const size = []; let n = body.length; do { let b = n % 128; n = n / 128 | 0; if (n) b |= 128; size.push(b); } while (n); const out = new Uint8Array(1 + size.length + body.length); out[0] = head; out.set(size, 1); out.set(body, 1 + size.length); this.ws.send(out); }
  publish(topic, bytes) { if (!this.up) return; const t = str(topic), body = new Uint8Array(t.length + bytes.length); body.set(t); body.set(bytes, t.length); this.packet(0x30, body); }
  close() { this.closed = true; clearTimeout(this.retry); clearInterval(this.beat); this.ws?.close(); }
}
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

/** Encrypted messages through every relay that answers. Copies that arrive twice are dropped. */
class Meeting {
  constructor(code, me, onMessage, onChange) { this.me = me; this.onMessage = onMessage; this.onChange = onChange; this.seen = new Set(); this.n = 0; this.run = newId().slice(0, 6); this.out = this.in = Promise.resolve(); this.lines = []; this.ready = this.start(code); }
  async start(code) {
    const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
    this.base = 'all-around-the-tree/' + [...await h('room ' + code)].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
    this.key = await crypto.subtle.importKey('raw', await h('key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (this.closed) return; this.lines = relays().map(u => new Mqtt(u, this.base + '/' + this.me, b => this.take(b), () => this.onChange(this.up)));
  }
  get up() { return this.lines.filter(l => l.up).length; }
  send(to, m) {
    const text = JSON.stringify({ f: this.me, n: this.run + this.n++, m });
    this.out = this.out.then(async () => { await this.ready; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(text))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); for (const l of this.lines) l.publish(this.base + '/' + to, b); }).catch(e => console.warn('Not sent', e));
  }
  take(b) {
    this.in = this.in.then(async () => {
      let d; try { d = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); } catch { return; }
      const k = d.f + d.n; if (this.seen.has(k)) return; this.seen.add(k); if (this.seen.size > 4000) for (const old of this.seen) { this.seen.delete(old); if (this.seen.size < 3000) break; }
      this.onMessage(d.f, d.m);
    }).catch(e => console.error(e));
  }
  close() { this.closed = true; for (const l of this.lines) l.close(); }
}

/** One direct line, with a sure channel and a quick one that may lose messages. */
class Direct {
  constructor(signal, onMessage, onChange) {
    this.signal = signal; this.open = false; this.late = []; const pc = this.pc = new RTCPeerConnection(ICE);
    const ch = (label, id, o) => { const c = pc.createDataChannel(label, { negotiated: true, id, ...o }); c.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onMessage(m); }; c.onopen = c.onclose = () => { const now = this.sure.readyState === 'open' && this.quick.readyState === 'open'; if (now !== this.open) { this.open = now; onChange(now); } }; return c; };
    this.sure = ch('sure', 0, {}); this.quick = ch('quick', 1, { ordered: false, maxRetransmits: 0 });
    pc.onicecandidate = e => { if (e.candidate) signal({ c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState) && this.open) { this.open = false; onChange(false); } };
  }
  async offer() { await this.pc.setLocalDescription(await this.pc.createOffer()); this.signal({ d: this.pc.localDescription.toJSON() }); }
  async hear(s) {
    const pc = this.pc; if (pc.signalingState === 'closed') return;
    try {
      if (s.d) { await pc.setRemoteDescription(s.d); if (s.d.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); this.signal({ d: pc.localDescription.toJSON() }); } for (const c of this.late.splice(0)) await pc.addIceCandidate(c); }
      else if (s.c) { if (pc.remoteDescription) await pc.addIceCandidate(s.c); else this.late.push(s.c); }
    } catch (e) { console.warn('Direct line', e); }
  }
  send(m, quick) { const c = quick ? this.quick : this.sure; if (quick && c.bufferedAmount > 4000) return; c.send(JSON.stringify(m)); }
  close() { this.open = false; this.pc.onconnectionstatechange = null; this.pc.close(); }
}

/** The computer's end. */
export class HostNet {
  constructor(code, { message, status }) { this.guests = new Map(); this.message = message; this.meeting = new Meeting(code, 'host', (id, m) => this.hear(id, m), status); }
  hear(id, m) {
    if (typeof m !== 'object' || !m) return; let g = this.guests.get(id); if (!g) this.guests.set(id, g = { direct: null, line: null }); g.last = performance.now();
    if (m.t === 'rtc') {
      if (g.line !== m.line) { g.direct?.close(); g.line = m.line; try { g.direct = new Direct(s => this.meeting.send(id, { t: 'rtc', line: m.line, ...s }), x => { if (g.line === m.line) { g.last = performance.now(); this.message(id, x); } }, () => {}); } catch { g.direct = null; } }
      g.direct?.hear(m); return;
    }
    this.message(id, m);
  }
  isDirect(id) { return !!this.guests.get(id)?.direct?.open; }
  send(id, m, quick) { const g = this.guests.get(id); if (!g) return; if (g.direct?.open) { try { g.direct.send(m, quick); return; } catch { /* fall through to the relays */ } } this.meeting.send(id, m); }
  drop(id) { this.guests.get(id)?.direct?.close(); this.guests.delete(id); }
}

/** The phone's end. Keeps knocking until the computer answers, and again whenever the computer goes quiet. */
export class PhoneNet {
  constructor(code, id, { hello, message, status }) {
    this.hello = hello; this.message = message; this.status = status; this.heard = 0; this.here = false; this.tries = 0;
    this.meeting = new Meeting(code, id, (_, m) => this.hear(m), () => this.tell()); this.clock = setInterval(() => this.tick(), 1000); this.next = 0; setTimeout(() => this.tick(), 50);
  }
  get direct() { return !!this.line?.open; }
  tell() { this.status({ here: this.here, relays: this.meeting.up, direct: this.direct }); }
  tick() {
    const now = performance.now();
    if (this.here && now - this.heard > 7000) { this.here = false; this.line?.close(); this.line = null; this.tries = 0; this.tell(); }
    if (!this.here && this.meeting.up) this.meeting.send('host', this.hello());
    if (this.here && !this.direct && now > this.next && this.tries < 4) this.dial();
  }
  dial() {
    this.tries++; this.next = performance.now() + 12000; this.line?.close(); this.line = null; const line = this.lineId = newId().slice(0, 8);
    try { this.line = new Direct(s => this.meeting.send('host', { t: 'rtc', line, ...s }), m => this.hear(m), () => this.tell()); this.line.offer().catch(() => {}); } catch { this.tries = 9; }
  }
  hear(m) {
    if (m.t === 'rtc') { if (m.line === this.lineId) this.line?.hear(m); return; }
    this.heard = performance.now(); if (!this.here) { this.here = true; this.next = 0; this.tell(); } this.message(m);
  }
  send(m, quick) { if (this.direct) { try { this.line.send(m, quick); return; } catch { /* fall through */ } } this.meeting.send('host', m); }
  /** The profile again, for example after a new sweater. */
  greet() { this.send(this.hello()); }
  wake() { this.tick(); for (const l of this.meeting.lines) if (!l.up && l.ws?.readyState > 1) { l.wait = 1000; l.again(); } }
  close() { clearInterval(this.clock); this.line?.close(); this.meeting.close(); }
}
