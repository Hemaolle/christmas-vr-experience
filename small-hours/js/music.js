// All sound is made here, live: the comb is computed once at the start, everything else is played by the browser.
import { TEETH, midiOf, hz, triad } from './tunes.js';
const TAU = Math.PI * 2;

/** One steel tooth: a strong fundamental, the inharmonic partials of a clamped bar, the click of the pin, the wood. */
function pluckTone(rate, f, seed) {
  const long = 1.4 + 2.2 * Math.min(1, 220 / f), n = Math.floor(rate * Math.min(3.6, long * 1.5)), out = new Float32Array(n);
  const parts = [[1, 1, long], [2.003, .16, long * .45], [3.01, .05, long * .3], [6.267, .20 * Math.min(1, 700 / f), .11], [17.55, .05, .02]];
  for (const [r, a, d] of parts) {
    const w = TAU * f * r / rate; if (w > 2.6) continue; const k = Math.exp(-1 / (rate * d / 3.2)); let e = a, c = Math.cos(w), s = Math.sin(w), x = 1, y = 0;
    for (let i = 0; i < n; i++) { out[i] += y * e; const t = x * c - y * s; y = x * s + y * c; x = t; e *= k; }
  }
  let r = seed * 7919 + 1, lp = 0;                                   // pin click and the thump of the case
  for (let i = 0; i < rate * .03; i++) { r = (r * 16807) % 2147483647; const v = r / 1073741823.5 - 1; lp += (v - lp) * .5; out[i] += (v - lp) * .10 * Math.exp(-i / (rate * .0025)); }
  for (let i = 0; i < rate * .09; i++) out[i] += .10 * Math.sin(TAU * 172 * i / rate) * Math.exp(-i / (rate * .018));
  const fade = Math.floor(rate * .05); for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade; for (let i = 0; i < 24; i++) out[i] *= i / 24;
  return out;
}
function space(ctx, seconds, dark, pre) {                              // an impulse response: early taps, then a tail that loses its top
  const n = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, a = dark * (1 - t) ** 1.5 + .04; lp += ((Math.random() * 2 - 1) - lp) * a; d[i] = i < pre * ctx.sampleRate ? 0 : lp * Math.exp(-5.2 * t) * (1 - Math.exp(-i / 900)); } for (let k = 0; k < 7; k++) d[Math.floor((pre + .004 + .006 * k * (1 + c * .23)) * ctx.sampleRate)] += (k % 2 ? -.3 : .3) / (1 + k * .5); }
  return b;
}

export class Music {
  constructor(ctx) { this.ctx = ctx || null; this.voices = 0; }
  unlock() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return; } } if (!this.out) this.build(); if (this.ctx.state === 'suspended') this.ctx.resume(); }
  build() {
    const c = this.ctx, gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .22; comp.connect(c.destination);
    this.out = gain(.78, comp);
    const verb = (b, to) => { const v = c.createConvolver(); v.buffer = b; v.connect(to); return v; };
    this.boxWet = gain(.55, this.out); this.hallWet = gain(.05, this.out);
    const box = verb(space(c, .55, .30, .002), this.boxWet), hall = verb(space(c, 3.4, .55, .018), this.hallWet);
    this.send = gain(1); this.send.connect(box); this.send.connect(hall);
    this.ens = gain(.78, this.out); this.ensSend = gain(.8); this.ensSend.connect(hall); this.ens.connect(this.ensSend);
    this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 260; this.muffle.connect(this.out); const mw = gain(.5, hall); this.muffle.connect(mw);  // the room outside the box
    this.tones = []; for (let t = 0; t < TEETH; t++) { const d = pluckTone(c.sampleRate, hz(midiOf(t)), t + 1), b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); this.tones.push(b); }
    this.spots = []; for (let i = 0; i < 6; i++) { const p = this.panner(-.85 + i * .34, 1.3, -1.2, .8); p.connect(this.out); p.connect(this.send); this.spots.push(p); }
    this.clockAt = this.panner(14, 4, -20, 14); this.clockAt.connect(this.muffle);
    this.crankAt = this.panner(.6, 1, -.2, .6); this.crankAt.connect(this.out); this.crankAt.connect(this.send);
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let a = 0; for (let i = 0; i < d.length; i++) { a += ((Math.random() * 2 - 1) - a) * .02; d[i] = a; } const fx = 2000; for (let i = 0; i < fx; i++) d[i] = d[i] * i / fx + d[d.length - fx + i] * (1 - i / fx);
    const loop = (rate, type, freq, q, vol, to) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = gain(vol, to); s.buffer = n; s.loop = true; s.loopEnd = 4 - fx / c.sampleRate; s.playbackRate.value = rate; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(g); s.start(); return g; };
    loop(.6, 'bandpass', 240, .8, .6, this.muffle);                   // wind at the window
    this.whirr = loop(1.7, 'bandpass', 900, 1.5, 0, this.crankAt);     // the fan that keeps the spring in check
  }
  panner(x, y, z, ref) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = .7; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; return p; }
  listen(p, f, u) {
    if (!this.out) return; const l = this.ctx.listener;
    if (l.positionX) { const t = this.ctx.currentTime, s = (a, v) => a.setTargetAtTime(v, t, .02); s(l.positionX, p.x); s(l.positionY, p.y); s(l.positionZ, p.z); s(l.forwardX, f.x); s(l.forwardY, f.y); s(l.forwardZ, f.z); s(l.upX, u.x); s(l.upY, u.y); s(l.upZ, u.z); }
    else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  /** 0: lid shut, a small wooden room. 1: lid open, a whole workshop. */
  open(k) { if (!this.out) return; const t = this.now; this.boxWet.gain.setTargetAtTime(.55 - .40 * k, t, .1); this.hallWet.gain.setTargetAtTime(.05 + .75 * k, t, .1); this.muffle.frequency.setTargetAtTime(260 * 28 ** k, t, .1); }
  spin(k) { if (this.out) this.whirr.gain.setTargetAtTime(k * .10, this.now, .08); }

  pluck(t, vel = .6, when = 0) {
    if (!this.out || this.voices > 40) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.tones[t]; g.gain.value = vel * (t < 7 ? .95 : .8);
    s.connect(g); g.connect(this.spots[Math.min(5, Math.floor(t / 4))]); this.voices++; s.onended = () => { this.voices--; g.disconnect(); }; s.start(when);
  }
  osc(type, f, when, dur, env, to, det = 0) {                           // env: [[seconds, level], ...]
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, when);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, when + t); o.connect(g); g.connect(to); o.start(when); o.stop(when + dur); o.onended = () => g.disconnect(); return o;
  }
  /** Quiet strings under one bar. */
  strings(chord, dur, when, vol, high = 0) {
    if (!this.out || vol <= 0) return; const c = this.ctx, f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .3; f.frequency.setValueAtTime(420, when); f.frequency.linearRampToValueAtTime(700 + 1500 * vol, when + dur * .6); f.frequency.linearRampToValueAtTime(420, when + dur + .9); f.connect(this.ens);
    const [r, m, q] = triad(chord), notes = [r + 7, q, m + 7, q + 7]; if (high) notes.push(m + 14);
    notes.forEach((t, i) => { const h = hz(midiOf(t % TEETH)); for (const d of [-6, 5]) this.osc('sawtooth', h, when, dur + 1.1, [[dur * .38, vol * .030], [dur * .9, vol * .026], [dur + 1, 0]], f, d + i); });
    setTimeout(() => f.disconnect(), (when - this.now + dur + 2) * 1000);
  }
  bass(chord, dur, when, vol, pizz) {
    if (!this.out || vol <= 0) return; const h = hz(midiOf(triad(chord)[0])) * (triad(chord)[0] > 2 ? .5 : 1) * (pizz ? 1 : .5);
    if (pizz) { this.osc('triangle', h, when, .7, [[.006, vol * .30], [.12, vol * .13], [.6, 0]], this.ens); this.osc('sine', h * 2, when, .3, [[.004, vol * .08], [.2, 0]], this.ens); }
    else { this.osc('triangle', h * 2, when, dur + .5, [[.12, vol * .12], [dur * .8, vol * .09], [dur + .4, 0]], this.ens); this.osc('sine', h, when, dur + .5, [[.12, vol * .14], [dur + .4, 0]], this.ens); }
  }
  glass(t, when, vol) { if (!this.out) return; const h = hz(midiOf(t)) * 2; this.osc('sine', h, when, 2.4, [[.01, vol * .07], [.3, vol * .03], [2.3, 0]], this.ens); this.osc('sine', h * 2.76, when, .6, [[.004, vol * .02], [.5, 0]], this.ens); }
  knock(when, vol, hi) { if (!this.out) return; const o = this.osc('sine', hi ? 820 : 430, when, .12, [[.002, vol * .22], [.1, 0]], this.ens); o.frequency.exponentialRampToValueAtTime(hi ? 560 : 240, when + .06); }  // wooden feet
  /** The big clock striking the hour, tuned to the piece. */
  strike(when, vol = 1) { if (!this.out) return; const f = 146.83; for (const [r, a, d] of [[.5, .16, 6], [1, .30, 5], [1.19, .10, 3.4], [1.5, .10, 3], [2, .16, 2.6], [2.74, .07, 1.6], [4.1, .04, .8]]) this.osc('sine', f * r, when, d + .1, [[.006, a * vol], [d * .25, a * vol * .4], [d, 0]], this.clockAt, r * 3); }
  tock(hi) { if (this.out) this.osc('sine', hi ? 1900 : 1500, this.now + .01, .05, [[.001, .5], [.03, 0]], this.clockAt); }
  /** Ratchet teeth of the winding crank. */
  click(v = 1) { if (!this.out) return; const t = this.now + .002; this.osc('square', 2300 + Math.random() * 500, t, .02, [[.0008, .05 * v], [.012, 0]], this.crankAt); this.osc('sine', 310, t, .05, [[.002, .16 * v], [.04, 0]], this.crankAt); }
  clunk() { if (!this.out) return; const t = this.now + .01; for (const [f, a, d] of [[92, .5, .22], [240, .22, .09], [1310, .05, .16], [2140, .03, .12]]) this.osc('sine', f, t, d + .02, [[.003, a], [d, 0]], this.crankAt); }
  creak(dur) { if (!this.out) return; const c = this.ctx, t = this.now + .05, f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 5; f.connect(this.out); f.connect(this.send); const o = this.osc('sawtooth', 34, t, dur, [[.3, .10], [dur * .5, .05], [dur * .8, .08], [dur - .05, 0]], f); for (let i = 1; i < 14; i++) o.frequency.linearRampToValueAtTime(26 + Math.random() * 34, t + dur * i / 14); }
}
