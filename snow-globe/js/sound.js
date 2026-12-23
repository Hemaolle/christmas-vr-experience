// Sound effects, all made live. No music: wind, snow, wood, fire, sleigh bells and small wooden voices.
export class Sound {
  unlock() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(); this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -16; const master = ac.createGain(); master.gain.value = .8; this.out.connect(master).connect(ac.destination);
    const n = ac.sampleRate * 3, b = this.noise = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type, f, q, g) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; v.gain.value = g; s.connect(fl).connect(v).connect(this.out); s.start(0, Math.random() * 2); return { f: fl.frequency, g: v.gain }; };
    this.low = bed('lowpass', 260, .4, .05); this.high = bed('bandpass', 640, 2.2, .006); this.brook = bed('bandpass', 1500, .8, 0); this.brush = bed('highpass', 2600, .5, 0); ac.resume().catch(() => {});
  }
  suspend(on) { if (this.ac) on ? this.ac.suspend() : this.ac.resume(); }
  /** Called every frame. All values 0 to 1. */
  air(storm, river, brush, t) { if (!this.ac) return; const n = this.ac.currentTime, set = (p, v) => p.setTargetAtTime(v, n, .15), gust = .5 + .5 * Math.sin(t * .37) * Math.sin(t * .23 + 1); set(this.low.g, .045 + .03 * gust + storm * .4); set(this.high.g, .004 + .007 * gust + storm * .11); set(this.high.f, 520 + 260 * gust + storm * 500); set(this.brook.g, river * .05); set(this.brush.g, brush * .12); }
  _env(peak, a, d, when, pan = 0) { const g = this.ac.createGain(), t = this.ac.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); if (this.ac.createStereoPanner && pan) { const p = this.ac.createStereoPanner(); p.pan.value = Math.max(-.9, Math.min(.9, pan)); g.connect(p).connect(this.out); } else g.connect(this.out); return g; }
  hiss(type, f0, f1, q, peak, a, d, when = 0, pan = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(f).connect(this._env(peak, a, d, when, pan)); s.start(t, Math.random() * 2); s.stop(t + a + d + .1); }
  tone(type, f0, f1, peak, a, d, when = 0, pan = 0) { if (!this.ac) return; const t = this.ac.currentTime + when, o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(this._env(peak, a, d, when, pan)); o.start(t); o.stop(t + a + d + .1); }
  thud(k, pan) { this.tone('sine', 95, 26, .95 * k, .006, 1.1, 0, pan); this.hiss('lowpass', 900, 70, .5, .7 * k, .006, .9, 0, pan); this.hiss('highpass', 1800, 3200, .4, .13 * k, .05, 1.2, .08, pan); }
  tap() { this.tone('triangle', 420, 190, .22, .002, .07); this.hiss('bandpass', 1500, 700, 1, .1, .002, .04); }
  pick() { this.hiss('bandpass', 900, 2300, 1.4, .14, .01, .09); this.tone('sine', 260, 430, .09, .005, .08); }
  dip(into) { this.hiss('bandpass', into ? 2600 : 700, into ? 500 : 2400, 3, .13, .05, .28); }
  step(soft = 1) { this.hiss('bandpass', 2100 + Math.random() * 900, 900, .9, .085 * soft, .012, .11); this.hiss('bandpass', 1300, 700, .9, .05 * soft, .01, .08, .06); }
  light(pan) { this.hiss('bandpass', 300, 1500, .8, .35, .04, .35, 0, pan); for (let i = 0; i < 7; i++) this.hiss('highpass', 2500, 4000, .5, .12, .001, .02, .25 + Math.random() * .8, pan); }
  bells(n = 7) { for (let i = 0; i < n; i++) for (const f of [3120, 4210, 5380]) this.tone('sine', f * (1 + Math.random() * .03), f, .022, .001, .16, i * .13 + Math.random() * .03); }
  shimmer() { for (let i = 0; i < 26; i++) this.tone('sine', 2600 + Math.random() * 4200, 2500 + Math.random() * 3000, .018, .002, .25, Math.random() * 1.4); }
  voice(pan = 0, joy = 0) { const f = 330 + Math.random() * 260; this.tone('triangle', f, f * (joy ? 1.7 : 1.25), .055, .03, .13, 0, pan); this.tone('triangle', f * 1.3, f * (joy ? 1.9 : .95), .05, .03, .16, .15 + Math.random() * .05, pan); }
  creak() { for (let i = 0; i < 9; i++) this.tone('sawtooth', 90 + i * 9, 70 + i * 8, .035, .004, .06, i * .075 + Math.random() * .02); }
  rumble(d) { this.hiss('lowpass', 60, 130, .8, .9, d * .5, d * .6); this.tone('sine', 38, 30, .4, d * .4, d * .6); }
}
