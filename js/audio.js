// The soundtrack is one rendered file plus a score of note times, so the lights can follow every note.
const at = f => new URL('../assets/' + f, import.meta.url).href;
export class Music {
  constructor() { this.t0 = null; this.chord = [0, 4, 7]; this.events = []; this.length = 193; this.i = 0; this.clock = null; }
  async load(progress = () => {}) {
    const get = async (f, w) => { const r = await fetch(at(f)); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(); progress(w); return b; };
    const s = JSON.parse(new TextDecoder().decode(await get('score.json', .02))); this.events = s.events; this.length = s.length;
    this.raw = Promise.all([get('journey.mp3', .9), get('chime.mp3', .08)]).catch(e => { console.warn('Music did not load', e); return null; });
    await this.raw;
  }
  /** Must be called from a click or a tap: browsers keep sound locked until then. */
  unlock() {
    if (this.ctx) { this.ctx.resume(); return this.ready; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return Promise.resolve();
    const c = this.ctx = new C({ latencyHint: 'interactive' }); c.resume();
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -10; this.out.ratio.value = 4; this.out.connect(c.destination);
    this.bus = c.createGain(); this.bus.gain.value = .95; this.bus.connect(this.out);
    const n = c.sampleRate * 2.2 | 0, ir = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += .35 * ((Math.random() * 2 - 1) - l); d[i] = l * Math.exp(-i / c.sampleRate / .5); } }
    this.room = c.createConvolver(); this.room.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; this.room.connect(wet).connect(this.out);
    // winter wind, breathing slowly
    const m = c.sampleRate * 6, nb = c.createBuffer(1, m, c.sampleRate), d = nb.getChannelData(0); let b = 0; for (let i = 0; i < m; i++) { b = .985 * b + .015 * (Math.random() * 2 - 1); d[i] = b * 6 * Math.min(1, i / 9000, (m - i) / 9000); }
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 340; f.Q.value = .7;
    this.wind = c.createGain(); this.wind.gain.value = 0; this.wind.gain.linearRampToValueAtTime(.16, c.currentTime + 3); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .07; lg.gain.value = 150; l.connect(lg).connect(f.frequency); l.start();
    w.connect(f).connect(this.wind).connect(this.out); w.start();
    this.ready = (async () => { const raw = await this.raw; if (!raw) return; [this.song, this.bell] = await Promise.all(raw.map(r => c.decodeAudioData(r.slice(0)))); this.raw = null; })().catch(e => console.warn('Sound is unavailable', e));
    return this.ready;
  }
  start() {
    this.stop(); this.i = 0; this.chord = [0, 4, 7];
    if (this.song && this.ctx.state === 'running') { const s = this.src = this.ctx.createBufferSource(); s.buffer = this.song; s.connect(this.bus); this.t0 = this.ctx.currentTime + .06; s.start(this.t0); this.clock = () => this.ctx.currentTime - this.t0; this.wind.gain.setTargetAtTime(.05, this.t0, 2); }
    else { const t = performance.now(); this.clock = () => (performance.now() - t) / 1000; }
  }
  stop() { if (this.src) { try { this.src.stop(); } catch {} this.src = null; } this.clock = null; }
  rest() { if (this.wind) this.wind.gain.setTargetAtTime(.16, this.ctx.currentTime, 3); }
  get time() { return this.clock ? Math.max(0, this.clock()) : -1; }
  /** Calls fn(kind, value, strength) for every score event that has just sounded. */
  follow(t, fn) { while (this.i < this.events.length && this.events[this.i][0] <= t) { const [, k, m, v] = this.events[this.i++]; if (k === 'chord') this.chord = m; fn(k, m, v); } }
  /** A bell that always belongs to the harmony playing right now. Step 0 is the lowest. */
  chime(step, pos, gain = .5) {
    if (!this.bell || this.ctx.state !== 'running') return; const c = this.ctx, up = []; for (let m = 65; m < 104; m++) if (this.chord.includes(m % 12)) up.push(m);
    const s = c.createBufferSource(); s.buffer = this.bell; s.playbackRate.value = 2 ** ((up[Math.min(step, up.length - 1)] - 72) / 12);
    const g = c.createGain(); g.gain.value = gain; const p = c.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 1; p.rolloffFactor = .45; p.positionX ? (p.positionX.value = pos.x, p.positionY.value = pos.y, p.positionZ.value = pos.z) : p.setPosition(pos.x, pos.y, pos.z);
    s.connect(g).connect(p); p.connect(this.out); p.connect(this.room); s.start(); s.onended = () => p.disconnect();
  }
  listen(p, f, u) { const l = this.ctx && this.ctx.listener; if (!l) return; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
}
