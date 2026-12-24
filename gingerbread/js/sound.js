// The radio plays the carols of the other experiences. Everything else is made live.
const url = f => new URL(f, import.meta.url).href;
export const STATIONS = ['../../christmas-eve/assets/eve.mp3', '../../christmas-eve/assets/joy.mp3', '../../assets/journey.mp3'].map(url);
export class Sound {
  constructor() { this.buf = {}; this.raw = {}; this.head = { x: 0, z: 0, yaw: 0 }; this.playing = null; this.beat = 0; this.level = 0; }
  async load(progress) { const get = async (k, u, w) => { try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); this.raw[k] = await r.arrayBuffer(); } catch (e) { console.warn('Missing sound', k, e); } progress(w); }; await Promise.all([get('s0', STATIONS[0], .8), get('bell', url('../../christmas-eve/assets/bell.mp3'), .2)]); }
  /** Must be called from a click or a tap. */
  unlock() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return this.ready; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return this.ready = Promise.resolve(); const c = this.ac = new C({ latencyHint: 'interactive' }); c.resume().catch(() => {});
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -12; this.out.ratio.value = 4; this.out.connect(c.destination);
    const n = c.sampleRate * 3, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type, f, q) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(p).connect(this.out); s.start(0, Math.random() * 2); return { g: g.gain, p: p.pan, f: l.frequency }; };
    this.roar = bed('lowpass', 240, .4); this.wind = bed('bandpass', 420, 1.4); this.pipe = bed('bandpass', 900, .8); this.roll = bed('lowpass', 170, .8); this.sift = bed('highpass', 5200, .4); this.crackle = 0;
    // the radio: a small speaker that sits in one place
    const lo = c.createBiquadFilter(), hi = c.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 190; hi.type = 'lowpass'; hi.frequency.value = 5200; this.speaker = c.createGain(); this.speaker.gain.value = .34; this.radioPan = c.createStereoPanner(); this.speaker.connect(lo).connect(hi).connect(this.radioPan).connect(this.out); this.meter = c.createAnalyser(); this.meter.fftSize = 512; hi.connect(this.meter); this.wave = new Uint8Array(512); this.level = 0; this.slow = 0;
    this.ready = Promise.all(Object.entries(this.raw).map(async ([k, r]) => { this.buf[k] = await c.decodeAudioData(r); })).catch(e => console.warn('Sound is unavailable', e)); this.raw = {}; return this.ready;
  }
  suspend(on) { if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  /** Station 0, 1, 2, or -1 for off. */
  async tune(i) {
    this.station = i; const c = this.ac; if (!c) return; if (this.playing) { const o = this.playing; this.playing = null; o.g.gain.setTargetAtTime(0, c.currentTime, .05); o.s.stop(c.currentTime + .4); } if (i < 0) return; const k = 's' + i; this.hiss('bandpass', 700, 3200, 2, .10, .02, .35, 0, .1);
    if (!this.buf[k]) { try { const r = await fetch(STATIONS[i]); if (!r.ok) throw new Error(r.status); this.buf[k] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('Station is silent', e); return; } } if (this.station !== i || this.playing) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[k]; s.loop = true; if (i === 0) { s.loopStart = .4; s.loopEnd = 63.6; } g.gain.value = 1; s.connect(g).connect(this.speaker); s.start(); this.playing = { s, g };
  }
  pan(p) { if (!p) return 0; const dx = p.x - this.head.x, dz = p.z - this.head.z, d = Math.hypot(dx, dz) + .2; return Math.max(-.85, Math.min(.85, (dx * Math.cos(this.head.yaw) - dz * Math.sin(this.head.yaw)) / d)); }
  /** Every frame. Returns true on a strong beat from the radio. */
  update(o) {
    if (!this.ac) return false; const t = this.ac.currentTime, set = (n, g, p) => { n.g.setTargetAtTime(g, t, .04); if (p) n.p.setTargetAtTime(this.pan(p), t, .1); };
    set(this.roar, .035 * o.fire, o.oven); set(this.wind, .010 + o.clear * .028, o.window); set(this.pipe, o.pipe * .085, o.at); set(this.roll, o.roll * .5, o.at); set(this.sift, o.sift * .10, o.at); this.wind.f.setTargetAtTime(420 + 160 * Math.sin(t * .5), t, .3); this.radioPan.pan.setTargetAtTime(this.pan(o.radio), t, .1);
    if (t > this.crackle) { this.crackle = t + .06 + Math.random() ** 2 * .7; const k = Math.random(); this.hiss('bandpass', 1400 + Math.random() * 3000, 900, 1.5, .02 + .07 * k ** 4, .001, .012 + .03 * k, 0, o.oven); }
    if (!this.playing) { this.level = 0; return false; } this.meter.getByteTimeDomainData(this.wave); let e = 0; for (const v of this.wave) e += (v - 128) ** 2; e = Math.sqrt(e / 512) / 128; this.level += (e - this.level) * .5; this.slow += (e - this.slow) * .02; const hit = e > this.slow * 1.45 && e > .01 && t > this.beat + .34; if (hit) this.beat = t; return hit;
  }
  _env(peak, a, d, when, at) { const g = this.ac.createGain(), t = this.ac.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0003, t + a + d); const p = this.ac.createStereoPanner(); p.pan.value = typeof at === 'number' ? at : this.pan(at); g.connect(p).connect(this.out); return g; }
  hiss(type, f0, f1, q, peak, a, d, when = 0, at = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(f).connect(this._env(peak, a, d, when, at)); s.start(t, Math.random() * 2); s.stop(t + a + d + .1); }
  tone(type, f0, f1, peak, a, d, when = 0, at = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(this._env(peak, a, d, when, at)); o.start(t); o.stop(t + a + d + .1); }
  bell(m, gain = .3, when = 0, at = 0) { if (!this.ac || !this.buf.bell) return; const c = this.ac, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.buf.bell; s.playbackRate.value = 2 ** ((m - 72) / 12); g.gain.value = gain; p.pan.value = this.pan(at); s.connect(g).connect(p).connect(this.out); s.start(c.currentTime + when); }
  pick(at) { this.hiss('bandpass', 900, 2300, 1.4, .08, .01, .07, 0, at); } tap(at, k = 1) { this.tone('triangle', 420, 190, .13 * k, .002, .07, 0, at); this.hiss('bandpass', 1500, 700, 1, .06 * k, .002, .04, 0, at); }
  metal(at) { for (const [f, g] of [[1830, .05], [2950, .035], [4380, .02]]) this.tone('sine', f, f, g, .001, .35, 0, at); this.tap(at, .6); }
  cut(at) { this.tone('sine', 150, 70, .45, .004, .12, 0, at); this.hiss('lowpass', 900, 200, .8, .22, .004, .09, 0, at); this.hiss('bandpass', 3000, 1800, 2, .05, .002, .06, .02, at); }
  squish(at) { this.hiss('lowpass', 500, 160, 2, .16, .01, .09, 0, at); } tick(at) { this.tone('sine', 1500, 900, .10, .001, .04, 0, at); this.hiss('highpass', 4000, 3000, .7, .04, .001, .02, 0, at); }
  dab(at) { this.tone('sine', 300 + Math.random() * 80, 520, .06, .005, .05, 0, at); } ding(at) { for (const [f, g, d] of [[2093, .13, 1.3], [4190, .05, .8], [5790, .03, .4]]) this.tone('sine', f, f, g, .001, d, 0, at); }
  wake(kind, at) { const M = { person: [77, 81, 84, 89], star: [84, 88, 91, 96], tree: [72, 77, 81, 84], deer: [77, 84, 81, 88] }[kind]; M.forEach((m, i) => this.bell(m, .26, i * .085, at)); }
  crunch(at) { for (let i = 0; i < 9; i++) this.hiss('bandpass', 1200 + Math.random() * 2600, 800, 1.2, .2, .001, .025, i * .018 + Math.random() * .03 + (i > 4 ? .2 : 0), at); }
  /** Tiny gingerbread voices. mood: hey, giggle, eek, hm */
  voice(mood, pitch, at) { const say = (f0, f1, t, d, g = .05) => { this.tone('triangle', f0 * pitch, f1 * pitch, g, .012, d, t, at); this.tone('sine', f0 * 2 * pitch, f1 * 2 * pitch, g * .35, .012, d * .8, t, at); }; if (mood === 'hey') { say(620, 1050, 0, .09); say(1050, 800, .12, .14); } else if (mood === 'giggle') for (let i = 0; i < 4; i++) say(1150 - i * 70, 820 - i * 50, i * .085, .05, .045); else if (mood === 'eek') { say(900, 1900, 0, .10, .06); say(1700, 1300, .10, .10); } else say(560, 660, 0, .10, .035); }
  jingle(at, n = 4) { for (let i = 0; i < n; i++) for (const f of [3120, 4210, 5380]) this.tone('sine', f * (1 + Math.random() * .03), f, .013, .001, .11, i * .12 + Math.random() * .03, at); }
  step(at, k = 1) { this.hiss('bandpass', 1900 + Math.random() * 500, 1300, 1.5, .022 * k, .001, .018, 0, at); }
  click(at) { this.tone('square', 900, 500, .06, .001, .018, 0, at); this.tone('square', 600, 400, .05, .001, .02, .06, at); }
  squeak(at) { this.tone('sine', 1300 + Math.random() * 900, 1700 + Math.random() * 900, .018, .02, .06, 0, at); this.hiss('highpass', 5000, 6500, .6, .03, .01, .07, 0, at); }
  knock(at) { this.tone('triangle', 900, 600, .05, .001, .04, 0, at); this.tone('triangle', 950, 620, .05, .001, .04, .13, at); }
  whee(at) { this.hiss('bandpass', 500, 2400, .8, .12, .1, .5, 0, at); }
}
