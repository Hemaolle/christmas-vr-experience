// The carols are three rendered files that hand over to each other; everything else is made live.
const file = f => new URL('../assets/' + f, import.meta.url).href;
export class Sound {
  constructor() { this.buf = {}; this.chord = [5, 9, 0]; this.now = null; this.next = 0; }
  async load(progress) {
    const get = async (f, w) => { const r = await fetch(file(f)); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(); progress(w); return b; };
    this.raw = {}; await Promise.all([['eve', .3], ['santa', .2], ['joy', .3], ['bell', .1], ['hoho', .1]].map(async ([k, w]) => { try { this.raw[k] = await get(k + '.mp3', w); } catch (e) { console.warn('Missing sound', k, e); } }));
    this.score = await get('score.json', 0).then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => ({}));
  }
  /** Must be called from a click or a tap. */
  unlock() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return this.ready; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return this.ready = Promise.resolve(); const c = this.ac = new C({ latencyHint: 'interactive' }); c.resume().catch(() => {});
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -11; this.out.ratio.value = 4; this.out.connect(c.destination); this.music = c.createGain(); this.music.gain.value = .62; this.music.connect(this.out);
    const n = c.sampleRate * 3, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type, f, q) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(this.out); s.start(0, Math.random() * 2); return g.gain; }; this.roar = bed('lowpass', 230, .4); this.hush = bed('bandpass', 480, 1.2); this.crackle = 0;
    this.ready = Promise.all(Object.entries(this.raw).map(async ([k, r]) => { this.buf[k] = await c.decodeAudioData(r); })).catch(e => console.warn('Sound is unavailable', e)); return this.ready;
  }
  suspend(on) { if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  /** Changes the music. The old piece fades while the new one starts. */
  play(name, { loop = true, fade = 1.5, delay = 0 } = {}) {
    if (!this.ac || !this.buf[name]) return; const c = this.ac, t = c.currentTime + delay + .05; this.quiet(fade, delay); const s = c.createBufferSource(), g = c.createGain(), L = this.score[name]?.length || s.buffer?.duration; s.buffer = this.buf[name]; if (loop) { s.loop = true; s.loopStart = .4; s.loopEnd = .4 + L; } g.gain.value = 1; s.connect(g).connect(this.music); s.start(t); this.now = { name, s, g, t, L, loop, ev: this.score[name]?.events || [], i: 0, turn: 0 };
  }
  quiet(fade = 1.5, delay = 0) { const o = this.now; if (!o) return; const t = this.ac.currentTime + delay; o.g.gain.setValueAtTime(1, t); o.g.gain.linearRampToValueAtTime(0, t + fade); o.s.stop(t + fade + .1); this.now = null; }
  /** Every frame: tells which beats have just sounded, and keeps the fire crackling. */
  follow(fire, door, onBeat) {
    if (!this.ac) return; const m = this.now, t = this.ac.currentTime; if (m) { const at = t - m.t; while (m.ev.length) { if (m.i >= m.ev.length) { if (!m.loop) break; m.i = 0; m.turn++; } const [w, k, v] = m.ev[m.i]; if (w + m.turn * m.L > at) break; m.i++; if (k === 'chord') this.chord = v; else if (at - w - m.turn * m.L < .3) onBeat(k); } }
    this.roar.setTargetAtTime(fire * .055, t, .3); this.hush.setTargetAtTime(.006 + door * .10, t, .25); if (fire > .2 && t > this.crackle) { this.crackle = t + .04 + Math.random() ** 2 * .55; const near = Math.random(); this.hiss('bandpass', 1400 + Math.random() * 3200, 900, 1.5, .03 + .10 * near ** 4, .001, .012 + .03 * near, 0, -.35); }
  }
  get left() { const m = this.now; return m && !m.loop ? m.t + m.L - this.ac.currentTime : 1e9; }
  _env(peak, a, d, when, pan) { const g = this.ac.createGain(), t = this.ac.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); const p = this.ac.createStereoPanner?.(); if (p) { p.pan.value = Math.max(-.9, Math.min(.9, pan)); g.connect(p).connect(this.out); } else g.connect(this.out); return g; }
  hiss(type, f0, f1, q, peak, a, d, when = 0, pan = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(f).connect(this._env(peak, a, d, when, pan)); s.start(t, Math.random() * 2); s.stop(t + a + d + .1); }
  tone(type, f0, f1, peak, a, d, when = 0, pan = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(this._env(peak, a, d, when, pan)); o.start(t); o.stop(t + a + d + .1); }
  sample(k, rate = 1, gain = .5, when = 0, pan = 0) { if (!this.buf[k]) return; const c = this.ac, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.(); s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); if (p) { p.pan.value = Math.max(-.9, Math.min(.9, pan)); g.connect(p).connect(this.out); } else g.connect(this.out); s.start(c.currentTime + when); }
  /** A glass bell that always belongs to the harmony playing right now. */
  chime(step, gain = .4, when = 0, pan = 0) { const up = []; for (let m = 65; m < 106; m++) if (this.chord.includes(m % 12)) up.push(m); this.sample('bell', 2 ** ((up[Math.min(step, up.length - 1)] - 72) / 12), gain, when, pan); }
  sweep(n = 10, gain = .22) { for (let i = 0; i < n; i++) this.chime(i, gain, i * .07, -.4 + i * .08); }
  ring() { for (const [f, g, d] of [[2093, .20, 1.9], [2110, .10, 1.7], [4186, .09, 1.1], [5790, .06, .7], [8530, .03, .3]]) this.tone('sine', f, f, g, .001, d); }
  sleighBells(n, gain = 1, pan = 0) { for (let i = 0; i < n; i++) for (const f of [3120, 4210, 5380]) this.tone('sine', f * (1 + Math.random() * .03), f, .03 * gain, .001, .15, i * .16 + Math.random() * .03, pan); }
  pick() { this.hiss('bandpass', 900, 2300, 1.4, .10, .01, .08); } tap() { this.tone('triangle', 420, 190, .16, .002, .07); this.hiss('bandpass', 1500, 700, 1, .07, .002, .04); }
  whoosh() { this.hiss('bandpass', 300, 1500, .7, .5, .12, .7, 0, -.35); this.hiss('lowpass', 500, 120, .5, .5, .06, 1.1, 0, -.35); for (let i = 0; i < 16; i++) this.hiss('highpass', 2500, 4000, .5, .11, .001, .02, .1 + Math.random() * 1.2, -.35); }
  thump(k = 1, pan = 0) { this.tone('sine', 105, 40, .8 * k, .004, .28, 0, pan); this.hiss('lowpass', 700, 120, .6, .4 * k, .004, .16, 0, pan); }
  knock(pan) { for (const [w, g] of [[0, .8], [.24, .7], [.48, 1]]) { this.tone('sine', 190, 95, .7 * g, .002, .13, w, pan); this.hiss('bandpass', 900, 350, 1.2, .5 * g, .001, .06, w, pan); } }
  creak(pan) { for (let i = 0; i < 12; i++) this.tone('sawtooth', 120 + i * 7, 95 + i * 7, .025, .004, .05, i * .07 + Math.random() * .02, pan); }
  step(pan = 0, k = 1) { this.tone('sine', 120, 60, .28 * k, .003, .10, 0, pan); this.hiss('lowpass', 1100, 300, .7, .12 * k, .003, .07, 0, pan); }
  crunch() { for (let i = 0; i < 9; i++) this.hiss('bandpass', 1200 + Math.random() * 2600, 800, 1.2, .22, .001, .025, i * .018 + Math.random() * .03 + (i > 4 ? .2 : 0)); }
  toot() { for (const w of [0, .28]) for (const f of [1046, 1318, 1568]) this.tone('triangle', f, f * .99, .035, .03, w ? .4 : .16, w, .4); }
}
