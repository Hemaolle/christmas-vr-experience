// Sound: recordings made by tools/sounds.py, placed in the hangar around your head.
const ONCE = ['bank', 'lever', 'siren', 'doors', 'horn', 'reply', 'veil', 'brake', 'clamp1', 'clamp2', 'steam', 'groan1', 'groan2', 'groan3', 'bay', 'flyby', 'jaws', 'turn', 'lock'], LOOPS = { engine: 16, air: 18, hum: 6, score_low: 64, score_mid: 64, score_high: 64 }, PAD = .25;

export class Sound {
  constructor() { this.buf = {}; this.loops = {}; this.want = { low: 0, mid: 0, high: 0 }; this.head = { x: 0, y: 0, z: 0 }; }
  async load(tick) {
    const names = [...ONCE, ...Object.keys(LOOPS)], O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; const dec = new O(2, 1, 44100);
    await Promise.all(names.map(async n => { try { const r = await fetch(new URL(`../assets/${n}.mp3`, import.meta.url)); if (!r.ok) throw new Error(r.status); this.buf[n] = await dec.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('sound', n, e); } tick?.(1 / names.length); }));
    if (this.ac) this.startLoops();
  }
  /** Browsers only allow sound after a press, so this is called from the buttons. */
  unlock() {
    if (this.ac) { this.ac.resume().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .35; this.master = ac.createGain(); this.master.gain.value = .95; lim.connect(this.master).connect(ac.destination);
    this.fx = ac.createGain(); this.fx.connect(lim); this.duck = ac.createGain(); const music = ac.createGain(); music.gain.value = .4; this.duck.connect(music).connect(lim); /* the score stays under the machines */ ac.resume().catch(() => {}); if (this.buf.engine) this.startLoops();
  }
  startLoops() {
    if (this.loops.air || !this.ac) return; const ac = this.ac, t0 = ac.currentTime + .1;
    for (const n in LOOPS) { if (!this.buf[n]) continue; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = this.buf[n]; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOPS[n]; if (n.startsWith('score')) s.playbackRate.value = .794; // four semitones lower, and slower with it
      g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 18000; s.connect(f).connect(g); let pan = null; if (n === 'engine') { pan = this.panner(); g.connect(pan).connect(this.fx); } else g.connect(n.startsWith('score') ? this.duck : this.fx); s.start(t0, PAD); this.loops[n] = { s, g: g.gain, f: f.frequency, pan }; }
  }
  panner() { const p = this.ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; return p; }
  place(p, v) { const t = this.ac.currentTime; if (p.positionX) { p.positionX.setTargetAtTime(v.x, t, .03); p.positionY.setTargetAtTime(v.y, t, .03); p.positionZ.setTargetAtTime(v.z, t, .03); } else p.setPosition(v.x, v.y, v.z); }
  listen(pos, fwd, up) { this.head = pos; if (!this.ac) return; const l = this.ac.listener; if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z; l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z; } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); } }
  /** Plays a sound, from a place if one is given. Far sounds arrive late, softer and duller, as they would in a room this big. */
  play(n, { at = null, gain = 1, rate = 1, delay = 0, late = .5 } = {}) {
    if (!this.ac || !this.buf[n]) return; const ac = this.ac, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
    if (at) { const h = this.head, d = Math.hypot(at.x - h.x, at.y - h.y, at.z - h.z), f = ac.createBiquadFilter(), p = this.panner(); f.type = 'lowpass'; f.frequency.value = 16000 / (1 + d / 90); g.gain.value = gain / (1 + d / 420); p.positionX ? (p.positionX.value = at.x, p.positionY.value = at.y, p.positionZ.value = at.z) : p.setPosition(at.x, at.y, at.z); g.connect(f).connect(p).connect(this.fx); delay += d / 340 * late; } else g.connect(this.fx); s.start(ac.currentTime + delay); return s;
  }
  set(n, gain, tau = .3, cut = 0) { const l = this.loops[n]; if (!l) return; const t = this.ac.currentTime; l.g.setTargetAtTime(gain, t, tau); if (cut) l.f.setTargetAtTime(cut, t, tau); }
  /** The three layers of the score run together all the time; only their loudness changes. */
  score(low, mid, high, tau = 2.5) { for (const [k, v] of [['score_low', low], ['score_mid', mid], ['score_high', high]]) this.set(k, v, tau); }
  /** Makes room for something huge. */
  hush(to, s) { if (!this.ac) return; const t = this.ac.currentTime, g = this.duck.gain; g.setTargetAtTime(to, t, .08); g.setTargetAtTime(1, t + s, 1.2); }
  suspend(on) { if (this.ac) on ? this.ac.suspend() : this.ac.resume(); }
}
