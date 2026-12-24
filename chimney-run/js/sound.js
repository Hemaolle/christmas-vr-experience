// Four carols in two layers each, the bells that follow their harmony, and small sounds made live.
const NAMES = ['jingle', 'ding', 'deck', 'shche'], file = f => new URL('../assets/' + f, import.meta.url).href, PAD = .35;
export class Sound {
  constructor() { this.buf = {}; this.raw = {}; this.chord = [5, 9, 0]; this.now = null; this.heat = 0; this.score = {}; }
  async load(tick) {
    const get = async (f, w) => { const r = await fetch(file(f)); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(); tick(w); return b; }, list = ['bell', 'tower', ...NAMES.flatMap(n => [n + '_low', n + '_high'])];
    await Promise.all(list.map(n => get(n + '.mp3', 1 / list.length).then(b => { this.raw[n] = b; }).catch(e => console.warn('Missing sound', n, e)))); this.score = await get('score.json', 0).then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => ({}));
  }
  /** Must be called from a click or a tap. */
  unlock() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return this.ready; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return this.ready = Promise.resolve(); const c = this.ac = new C({ latencyHint: 'interactive' }); c.resume().catch(() => {});
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -10; this.out.ratio.value = 5; this.out.connect(c.destination); this.music = c.createGain(); this.music.gain.value = .5; this.music.connect(this.out); this.fx = c.createGain(); this.fx.gain.value = .9; this.fx.connect(this.out);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; l.type = 'bandpass'; l.frequency.value = 420; l.Q.value = .8; g.gain.value = 0; s.connect(l).connect(g).connect(this.out); s.start(); this.wind = { g: g.gain, f: l.frequency };
    // a tune that was asked for before its file was ready starts as soon as it is
    this.ready = Promise.all(Object.entries(this.raw).map(async ([k, r]) => { try { this.buf[k] = await c.decodeAudioData(r); } catch (e) { console.warn('sound', k, e); } })).then(() => { this.raw = {}; if (this.want) this.play(this.want); }); return this.ready;
  }
  suspend(on) { if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  play(name, fade = 1.6) {
    this.want = name; if (!this.ac || !this.buf[name + '_low'] || this.now?.name === name) return; const c = this.ac, t = c.currentTime + .06, o = this.now; if (o) for (const l of o.l) { l.v.gain.setValueAtTime(1, t); l.v.gain.linearRampToValueAtTime(0, t + fade); l.s.stop(t + fade + .1); }
    const L = this.score[name]?.length || 30; this.now = { name, t, L, l: ['_low', '_high'].filter(k => this.buf[name + k]).map(k => { const s = c.createBufferSource(), g = c.createGain(), v = c.createGain(); s.buffer = this.buf[name + k]; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + L; g.gain.value = k === '_low' ? .8 : this.heat; v.gain.setValueAtTime(o ? 0 : .4, t); v.gain.linearRampToValueAtTime(1, t + .5); s.connect(g).connect(v).connect(this.music); s.start(t, .0); return { s, g, v }; }) };
  }
  /** How much of the high layer you hear, 0 to 1. */
  warm(k) { this.heat = k; const h = this.now?.l[1]; if (h) h.g.gain.setTargetAtTime(k * .9, this.ac.currentTime, .7); }
  duck(to, s) { if (!this.ac) return; const t = this.ac.currentTime, g = this.music.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.5 * to, t, .05); g.setTargetAtTime(.5, t + s, .6); }
  follow(speed) { if (!this.ac) return; const t = this.ac.currentTime, m = this.now; this.wind.g.setTargetAtTime(.012 + speed * .009, t, .4); this.wind.f.setTargetAtTime(320 + speed * 60, t, .4); const ch = m && this.score[m.name]?.chords; if (ch) { const at = ((t - m.t) % m.L + m.L) % m.L; let c = ch[ch.length - 1][1]; for (const [w, v] of ch) if (w <= at + .02) c = v; this.chord = c; } }
  _env(peak, a, d, when, pan) { const c = this.ac, g = c.createGain(), t = c.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); const p = c.createStereoPanner?.(); if (p) { p.pan.value = Math.max(-.9, Math.min(.9, pan)); g.connect(p).connect(this.fx); } else g.connect(this.fx); return g; }
  hiss(type, f0, f1, q, peak, a, d, when = 0, pan = 0) { if (!this.ac) return; const c = this.ac, t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(f).connect(this._env(peak, a, d, when, pan)); s.start(t, Math.random()); s.stop(t + a + d + .1); }
  tone(type, f0, f1, peak, a, d, when = 0, pan = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(this._env(peak, a, d, when, pan)); o.start(t); o.stop(t + a + d + .1); }
  sample(k, rate = 1, gain = .5, when = 0, pan = 0) { if (!this.buf[k]) return; const c = this.ac, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.(); s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); if (p) { p.pan.value = Math.max(-.9, Math.min(.9, pan)); g.connect(p).connect(this.fx); } else g.connect(this.fx); s.start(c.currentTime + when); }
  /** A bell that belongs to the harmony playing right now; step climbs with your chain. */
  chime(step, gain = .4, when = 0, pan = 0) { const up = []; for (let m = 65; m < 106; m++) if (this.chord.includes(m % 12)) up.push(m); this.sample('bell', 2 ** ((up[Math.max(0, Math.min(step, up.length - 1))] - 72) / 12), gain, when, pan); }
  delivered(chain, pan) { const s = Math.min(9, 2 + (chain >> 1)); for (let i = 0; i < 3; i++) this.chime(s + i, .34 - i * .04, i * .075, pan); this.tone('sine', 150, 60, .5, .003, .16, 0, pan); }
  level(n) { for (let i = 0; i < 5; i++) this.chime(3 + n + i, .26, i * .06, -.4 + i * .2); }
  church(pan) { this.duck(.45, 1.6); this.sample('tower', 1, 1, 0, pan); this.sample('tower', 1.5, .35, .5, pan); }
  grab(k = 0) { this.hiss('bandpass', 900, 2400, 1.4, .13, .008, .07); this.tone('triangle', [523, 587, 698][k] || 523, [530, 596, 706][k] || 530, .07, .003, .08); }
  toss(v, pan) { this.hiss('bandpass', 420, 1500, .9, Math.min(.3, .05 + v * .025), .05, .2, 0, pan); }
  thud(pan) { this.tone('sine', 120, 55, .34, .003, .14, 0, pan); this.hiss('lowpass', 900, 200, .6, .22, .004, .12, 0, pan); }
  spit(pan) { this.tone('sawtooth', 110, 260, .09, .02, .16, 0, pan); this.hiss('lowpass', 1400, 300, .7, .4, .01, .3, 0, pan); }
  roar(pan) { this.hiss('bandpass', 300, 900, .8, .28, .1, .8, 0, pan); }
  miss() { this.tone('triangle', 392, 370, .22, .01, .22); this.tone('triangle', 311, 277, .24, .01, .5, .2); }
  whistle(pan, s) { this.tone('sine', 1500, 640, .10, .1, s, 0, pan); }
  splat(pan, k = 1) { this.hiss('lowpass', 2600, 300, .7, .55 * k, .002, .16, 0, pan); this.hiss('highpass', 3000, 5000, .6, .12 * k, .001, .2, .03, pan); }
  sleighBells(n = 6, gain = 1) { for (let i = 0; i < n; i++) for (const f of [3120, 4210, 5380]) this.tone('sine', f * (1 + Math.random() * .03), f, .022 * gain, .001, .14, i * .13 + Math.random() * .03); }
  fanfare() { for (const [i, s] of [0, 2, 4, 5, 7, 9].entries()) this.chime(s, .36, i * .11, -.4 + i * .16); this.sleighBells(12); }
  over() { for (const [i, f] of [523, 466, 440, 349].entries()) this.tone('triangle', f, f * .995, .16, .02, .5, i * .22); }
}
