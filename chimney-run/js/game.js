// The rules: streets, wishes, throwing, points and stars. Knows nothing about headsets or screens.
// Everything is measured from the sleigh, which stands still at 0 while the town comes towards it along +z.
import * as THREE from 'three';
import { GROUND } from './light.js';
import { MOUTH } from './town.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, tmp = V(), tmp2 = V();
/** How far ahead the chimney that starts a run stands. */
const NEAR = 6.4;
export const G = 6.2, AHEAD = 118, SIGHT = 62;
/** speed in m/s, gap in seconds between wishes. kinds 0 means any present will do. */
export const STREETS = [
  { name: 'Lantern Street', say: 'Any present will do', sky: 'blue', tune: 'jingle', speed: 2.9, gap: 3.6, wishes: 9, kinds: 0 },
  { name: 'Ribbon Row', say: 'Match the colours', sky: 'violet', tune: 'ding', speed: 3.3, gap: 3.15, wishes: 12, kinds: 2 },
  { name: 'Snowman Hill', say: 'Swat the snowballs', sky: 'north', tune: 'deck', speed: 3.9, gap: 2.8, wishes: 14, kinds: 3, snow: .45 },
  { name: 'Sooty Lane', say: 'Wait until the sparks stop', sky: 'storm', tune: 'shche', speed: 4.3, gap: 2.45, wishes: 16, kinds: 3, snow: .15, soot: .45 },
  { name: 'High Street', say: 'Some live far back', sky: 'gold', tune: 'ding', speed: 4.8, gap: 2.1, wishes: 18, kinds: 3, snow: .25, soot: .2, far: .4 },
];
const LATER = [['Reindeer Road', 'north', 'jingle'], ['Star Alley', 'violet', 'deck'], ['Midnight Mile', 'blue', 'shche'], ['Santa’s Own Street', 'gold', 'ding']];
export function street(i) { if (i < STREETS.length) return STREETS[i]; const k = i - STREETS.length + 1, [name, sky, tune] = LATER[(k - 1) % LATER.length]; return { name, sky, tune, say: k % 2 ? 'Faster now' : 'Faster still', speed: Math.min(8, 4.8 + .4 * k), gap: Math.max(1.05, 2.1 - .17 * k), wishes: 18 + k * 2, kinds: 3, snow: .3, soot: .3, far: .35 }; }
export const RANKS = [[0, 'Stocking filler'], [3000, 'Parcel elf'], [10000, 'Sleigh driver'], [25000, 'Rooftop ace'], [50000, 'Santa’s right hand'], [100000, 'Legend of the night']];
export const rankOf = s => RANKS.reduce((a, [min], i) => s >= min ? i : a, 0);

export class Game {
  /** on(event, data) is told about everything that should be seen or heard. */
  constructor(town, on) { this.town = town; this.on = on; this.head = V(0, 1.6, 0); this.dist = 0; this.speed = 0; this.time = 0; this.gifts = []; this.balls = []; this.men = []; this.state = 'wait'; this.clear(); town.reset(); this.fill(); this.gate = this.pickGate(NEAR); this.dist = this.gate.cs - NEAR; this.light(this.gate, 3); }
  clear() { this.score = 0; this.chain = 0; this.stars = 5; this.given = 0; this.longest = 0; this.at = -1; this.plan = []; this.men = []; this.balls = []; }
  get mult() { return Math.min(8, 1 + (this.chain >> 2)); }
  get now() { return street(Math.max(0, this.at)); }

  // ---------- the road ahead ----------
  fill() { const t = this.town; for (const n of [0, 1]) for (let guard = 0; t.edge[n] < this.dist + AHEAD && guard < 40; guard++) { const s = t.edge[n], P = this.plan.find(p => s >= p.s0 && s < p.end), side = n ? 1 : -1; const T = this.plan.find(p => p.side === side && s + 9 > p.tower - 5.5 && s < p.tower + 5.5); if (T) { t.edge[n] = T.tower + 5.5; continue; } if (!t.add(side, !!P && Math.random() < (P.st.far || 0))) break; } }
  lay(i, s0) {
    const st = street(i), step = st.gap * st.speed, tower = s0 + 11 + st.wishes * step + 5, p = { i, st, s0, tower, end: tower + 13, side: Math.random() < .5 ? -1 : 1, slots: [], entered: false, church: false }; for (let k = 0; k < st.wishes; k++) p.slots.push(s0 + 11 + step * (k + (Math.random() - .5) * .35)); this.plan.push(p);
    for (const h of [...this.town.houses]) if (h.side === p.side && Math.abs(h.s - tower) < h.k.w / 2 + 5.2) this.town.drop(h); return p;
  }
  begin() { this.clear(); this.state = 'fly'; this.lay(0, this.dist + 15); this.lay(1, this.plan[0].end); this.on('begin'); }
  pickGate(min) { return this.town.houses.filter(h => !h.far && !h.wish && h.cs > this.dist + min).sort((a, b) => a.cs - b.cs)[0]; }
  light(h, kind, soot = false) { h.wish = { kind, soot, t: Math.random() * 3.4, done: false }; h.ember = 1; this.town.show(h); }
  wishes() {
    for (const p of this.plan) {
      if (!p.church && p.tower < this.dist + AHEAD) { p.church = true; this.town.placeTower(p.tower, p.side); }
      if (!p.sign && p.s0 < this.dist + 75 && this.town.gate.s == null) { p.sign = true; this.town.placeArch(p.s0, p.st.name, p.st.say); }
      if (!p.entered && this.dist > p.s0 - 9) { p.entered = true; this.at = p.i; this.on('street', p); this.lay(p.i + 2, this.plan[this.plan.length - 1].end); }
      while (p.slots.length && p.slots[0] < this.dist + SIGHT) {
        const s = p.slots.shift(), free = this.town.houses.filter(h => !h.wish && !h.man && h.cs > this.dist + 9 && h.cs < p.tower - 1).map(h => ({ h, d: Math.abs(h.cs - s) + (h.side === this.lastSide ? 2.2 : 0) + Math.random() * 1.5 })).sort((a, b) => a.d - b.d); if (!free.length) continue;
        const h = free[0].h; this.lastSide = Math.random() < .75 ? h.side : 0; this.light(h, p.st.kinds ? Math.random() * p.st.kinds | 0 : 3, Math.random() < (p.st.soot || 0));
        if (Math.random() < (p.st.snow || 0) && this.men.length < 4) { const f = free.slice(1).find(q => !q.h.far && Math.abs(q.h.cs - s) < 14); if (f) { const m = f.h, k = m.k, lx = k.chim.x > 0 ? -k.w * .26 : k.w * .26, o = V(k.ridge === 'x' ? lx : 0, k.top + .12, k.ridge === 'x' ? 0 : -.6).applyQuaternion(m.q).add(V(m.x, m.y, 0)); m.man = true; this.men.push({ s: m.s - o.z, p: V(o.x, o.y, 0), wait: .4 + Math.random() * .8, left: p.i > 4 ? 2 : 1, hop: 0, h: m }); } }
      }
    }
    this.plan = this.plan.filter(p => p.end > this.dist - 5);
  }
  blowing(h) { const w = h.wish; return !!w?.soot && !w.done && (this.time + w.t) % 3.4 < 1.25; }
  mouth(h, o = V()) { return o.set(h.cx, h.top, this.dist - h.cs); }

  // ---------- throwing ----------
  targets() { const l = []; for (const h of this.town.houses) if (h.wish && !h.wish.done) { const z = this.dist - h.cs; if (z > -42 && z < 1.5) l.push({ p: this.mouth(h), h, slope: .5 }); } const c = this.town.church; if (c.s != null && !c.rung) { const p = V(c.position.x, this.town.bellY, this.dist - c.s); if (p.z > -34 && p.z < 1.5) l.push({ p, bell: true, slope: -9 }); } for (const m of this.men) if (!m.gone) { const p = V(m.p.x, m.p.y + .9, this.dist - m.s); if (p.z > -26 && p.z < 1) l.push({ p, man: m, slope: -9 }); } return l; }
  /** The throw that lands on a target after T seconds, given that the target keeps coming. */
  solve(from, t, T, o = V()) { return o.set((t.p.x - from.x) / T, (t.p.y - from.y) / T + G * T / 2, (t.p.z - from.z) / T + this.speed); }
  /** Bends a throw that was nearly right. help is how far off it may be, in radians. */
  aim(from, v, help) {
    let best = null; const s = v.length(); if (s < .01) return v;
    for (const t of this.targets()) for (let T = .35; T < 2.7; T += .06) { const q = this.solve(from, t, T, tmp), fall = G * T - q.y; if (fall < t.slope * Math.hypot(q.x, q.z - this.speed)) continue; const m = q.length(), e = Math.acos(clamp(q.dot(v) / m / s, -1, 1)) + .22 * Math.abs(Math.log(m / s)); if (!best || e < best.e) best = { e, v: q.clone(), t }; }
    if (!best || best.e > help) return v; const k = clamp((help - best.e) / (help * .35), 0, 1); return v.lerp(best.v, k);
  }
  help() { return this.state !== 'fly' ? .75 : Math.max(.30, .56 - .05 * Math.max(0, this.at)); }
  toss(kind, from, v) { const g = { kind, p: from.clone(), v: v.clone(), q: new THREE.Quaternion(), w: V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), r: 5 + Math.random() * 4, t: 0, hits: 0, from: from.clone(), rest: 0 }; this.gifts.push(g); this.on('toss', g); return g; }
  fly(g, dt) {
    g.t += dt; if (g.rest) { g.rest += dt; g.p.z += this.speed * dt; return g.rest < 1.6; }
    const y0 = g.p.y; g.v.y -= G * dt; g.p.addScaledVector(g.v, dt); g.q.premultiply(Q.setFromAxisAngle(g.w, g.r * dt)); const { p, v } = g; if (p.y < GROUND + .15) { this.on('snow', { p, k: .6 }); return false; } if (p.z > 14 || Math.abs(p.x) > 40) return false;
    const c = this.town.church; if (c.s != null && !c.rung && this.state === 'fly' && tmp.set(c.position.x, this.town.bellY, this.dist - c.s).distanceTo(p) < 1.12) { c.rung = true; this.ring(); v.set(-v.x * .4, 1.5, this.speed); g.hits = 1; return true; }
    for (const m of this.men) if (!m.gone && tmp.set(m.p.x, m.p.y + .85, this.dist - m.s).distanceTo(p) < .72) { m.gone = true; this.points(200, p, 'Snowman!'); this.on('burst', { p: tmp.clone() }); return false; }
    for (const h of this.town.houses) {
      if (Math.abs(this.dist - h.s - p.z) > h.k.w / 2 + 1 || Math.abs(h.x - p.x) > h.k.d / 2 + 1) continue; const dx = p.x - h.cx, dz = p.z - (this.dist - h.cs), ax = Math.abs(dx), az = Math.abs(dz), O = MOUTH + .17;
      if (ax < 1 && az < 1 && p.y > h.top && p.y < h.top + 1.8 && this.blowing(h)) v.y += 24 * dt;
      if (ax < MOUTH + .02 && az < MOUTH + .02 && y0 >= h.top && p.y < h.top) return this.enter(h, g);
      if (ax < O && az < O && !(ax < MOUTH && az < MOUTH && y0 >= h.top) && p.y < h.top + .1 && p.y > h.top - 3) {
        if (p.y > h.top - .22) { p.y = h.top + .1; const lucky = g.hits < 2 && h.wish && !h.wish.done; v.set(lucky ? -dx * 1.7 : Math.sign(dx) * 1.2, 1.7, this.speed + (lucky ? -dz * 1.7 : Math.sign(dz) * 1.2)); } else if (ax > az) { p.x = h.cx + Math.sign(dx) * O; v.x *= -.3; } else { p.z = this.dist - h.cs + Math.sign(dz) * O; v.z = this.speed - (v.z - this.speed) * .3; } if (!g.hits++) this.on('knock', g); return true;
      }
      const y = this.town.roofAt(h, p.x, p.z, this.dist); if (y > -90 && p.y < y && p.y > y - 1.6) { p.y = y; this.on('snow', { p, k: 1 }); if (g.hits++ > 1 || v.y > -1.5) { g.rest = .01; return true; } v.set(v.x * .35, -v.y * .28, this.speed + (v.z - this.speed) * .35); }
    }
    return true;
  }
  enter(h, g) {
    const w = h.wish, at = this.mouth(h); if (!w || w.done) { this.on('extra', { p: at }); return false; }
    if (this.blowing(h)) { g.v.set((Math.random() - .5) * 1.2, 5, this.speed + (Math.random() - .5)); g.p.y = h.top + .15; this.on('spit', { p: at, hot: true }); return true; }
    if (w.kind < 3 && w.kind !== g.kind) { g.v.set(-Math.sign(h.cx) * 1.6, 4.4, this.speed + 1); g.p.y = h.top + .15; g.hits = 3; this.chain >>= 1; this.on('spit', { p: at, kind: w.kind }); return true; }
    w.done = true; h.ember = 0; h.want = true; this.town.show(h); if (this.state !== 'fly') { this.on('gift', { p: at, h, gain: 0 }); this.begin(); return false; }
    this.chain++; this.given++; this.longest = Math.max(this.longest, this.chain); const far = Math.hypot(at.x - g.from.x, at.z - g.from.z), gain = 100 + Math.max(0, Math.round((far - 5) * 10)); this.points(gain, at, null, { h, far }); if (this.chain % 10 === 0 && this.stars < 5) { this.stars++; this.on('star', { p: at }); } return false;
  }
  points(n, p, word, more) { const gain = n * this.mult, m = this.mult; this.score += gain; this.on(more ? 'gift' : 'bonus', { p: p.clone(), gain, word, chain: this.chain, ...more }); if (this.lastMult && m > this.lastMult) this.on('mult', m); this.lastMult = m; }
  ring() { const p = V(this.town.church.position.x, this.town.bellY, this.dist - this.town.church.s); const back = Math.min(2, 5 - this.stars); this.stars += back; this.points(500, p, back ? `+${back} star${back > 1 ? 's' : ''}` : 'Ding dong!'); this.on('bell', { p, back }); for (const h of this.town.houses) if (Math.abs(this.dist - h.s) < 60 && (!h.wish || h.wish.done)) h.want = true; }

  // ---------- snowballs ----------
  snowmen(dt) {
    for (const m of this.men) { m.p.z = this.dist - m.s; m.hop = Math.max(0, m.hop - dt); if (m.gone || m.p.z > 5) continue; if (m.p.z > -19 && m.p.z < -5.5 && m.left && (m.wait -= dt) < 0 && this.balls.length < 2 && this.state === 'fly') { m.left--; m.wait = 1.6; m.hop = .5; const T = Math.max(1.25, 1.9 - .08 * this.at), p = V(m.p.x - Math.sign(m.p.x) * .5, m.p.y + 1.7, m.p.z), v = V((this.head.x - p.x) / T, (this.head.y - .06 - p.y) / T + 3.4 * T / 2, (this.head.z - p.z) / T); this.balls.push({ p, v, T, t: 0 }); this.on('ball', { p, T }); } }
    this.men = this.men.filter(m => m.p.z < 9 && !(m.gone && !m.hop));
    this.balls = this.balls.filter(b => { b.t += dt; b.v.y -= 3.4 * dt; b.p.addScaledVector(b.v, dt); if (b.p.distanceTo(this.head) < .23) { this.chain >>= 1; this.on('hit', b); return false; } return b.p.z < 3 && b.p.y > GROUND; });
  }
  /** Something in your hand touches a snowball. */
  swat(p, r) { const i = this.balls.findIndex(b => b.p.distanceTo(p) < r); if (i < 0) return false; const [b] = this.balls.splice(i, 1); this.points(50, b.p, 'Swat!'); this.on('swat', b); return true; }

  // ---------- time ----------
  step(dt) {
    this.time += dt; let want = 0; if (this.state === 'fly') { want = this.now.speed; if (this.at < 0) want = 3; } else if (this.state === 'over') { const left = this.gate.cs - NEAR - this.dist; want = Math.min(this.speed, Math.sqrt(Math.max(0, 2 * .8 * left)) + .02); if (left < .03) { this.state = 'wait'; want = this.speed = 0; this.on('ready'); } }
    this.speed = this.state === 'over' ? want : this.speed + clamp(want - this.speed, -1.2 * dt, .9 * dt); this.dist += this.speed * dt;
    this.fill(); if (this.state === 'fly') this.wishes(); this.snowmen(dt); const n = Math.max(1, Math.ceil(dt / .012)); this.gifts = this.gifts.filter(g => { for (let i = 0; i < n; i++) if (!this.fly(g, dt / n)) return false; return true; });
    if (this.state === 'fly') for (const h of this.town.houses) { const w = h.wish; if (!w || w.done) continue; const z = this.dist - h.cs; if (z > 1.7 && (z > 4 || !this.gifts.some(g => !g.rest && g.v.y < 3 && Math.hypot(g.p.x - h.cx, g.p.z - z) < 3.5 && g.p.y > h.top))) { w.done = 'missed'; h.ember = 0; this.town.show(h); this.chain = 0; this.lastMult = 1; if (this.at > 0 || this.stars > 3) this.stars--; this.on('miss', { p: this.mouth(h) }); if (this.stars <= 0) { this.end(); break; } } }
  }
  end() {
    this.state = 'over'; for (const h of this.town.houses) if (h.wish && !h.wish.done) { h.wish.done = 'over'; h.ember = 0; this.town.show(h); } for (const m of this.men) m.left = 0; this.balls = []; this.plan = []; const need = this.speed ** 2 / 1.6 + NEAR + 4;
    this.gate = this.pickGate(need) || this.town.houses.filter(h => h.cs > this.dist + need)[0]; this.gate.wish = null; this.light(this.gate, 3); this.on('over');
  }
}
const Q = new THREE.Quaternion();
