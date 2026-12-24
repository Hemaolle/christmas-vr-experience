// The evening itself: who is where, what they carry, and what happens next. Nobody can lose.
import * as THREE from 'three';
import { TREE, FIRE, SNOWMAN, edge, NEAR, FAR, GOLD, ROSE, PARTY, halo } from './world.js';
import { Person, Fox, Snowman, thing, log } from './people.js';
import { cleanDrawing, readyMade } from './look.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), WHITE = [new THREE.Color('#dfe9ff'), new THREE.Color('#ffffff')];
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const PARTS = {
  lobby: { title: 'All Around the Tree', text: '' },
  fire: { title: 'Wake the fire', text: 'Carry logs from the edge of the yard to the fire.' },
  snowman: { title: 'Roll a snow friend', text: 'Push the snowballs around until they are big, then roll them to the circle.' },
  dress: { title: 'Dress him warmly', text: 'His nose, hat and scarf are somewhere in the yard.' },
  draw: { title: 'Trim the tree', text: 'Draw an ornament on your phone, then hang it on the tree.' },
  stars: { title: 'Catch the falling stars', text: 'Be where they land. They light the star on top.' },
  light: { title: 'Light the tree', text: 'Everyone to the tree. Hold the button to hold hands.' },
  glow: { title: 'Merry Christmas', text: '' },
  photo: { title: 'Family photo', text: 'Find your place and strike a pose.' },
  end: { title: 'Merry Christmas', text: '' },
};
export const POSES = ['Wave', 'Hooray', 'Ta-da', 'Dance', 'Heart'];

export class Game {
  constructor(world, sound, on = {}) {
    this.w = world; this.sound = sound; this.on = {}; this.players = new Map(); this.t = 0; this.items = []; this.balls = []; this.flying = []; this.stars = []; this.hearts = []; this.fox = new Fox(); world.scene.add(this.fox.group); this.snowman = new Snowman(SNOWMAN);
    world.scene.add(this.snowman.group); this.ringAt(); this.reset(); this.on = on;
  }
  ringAt() { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98c', transparent: true, opacity: 0, depthWrite: false })); m.position.y = .03; this.w.scene.add(m); this.circle = m; }
  reset() {
    for (const i of this.items) this.w.scene.remove(i.mesh); for (const b of this.balls) this.w.scene.remove(b.mesh); for (const s of this.stars) this.w.scene.remove(s.group); for (const o of this.w.ornaments) this.w.tree.remove(o); this.w.ornaments.length = 0; this.w.stack.clear(); this.items = []; this.balls = []; this.stars = [];
    const s = this.snowman; s.k = 0; s.alive = 0; s.grudge = null; s.eyes.visible = s.arms.visible = s.buttons.visible = false; s.group.rotation.z = 0; s.head.rotation.y = 0; s.group.position.y = 0; for (const k in s.things) s.things[k].visible = false; this.w.star.visible = false; this.w.star.position.set(0, TREE.h + .32, .1); this.w.level = .18; this.w.lit = 0; this.w.starPower = .2; this.worn = 0;
    this.next = null; for (const p of this.players.values()) { this.clear(p); p.stats = blank(); p.award = null; } this.part = 'lobby'; this.done = 0; this.goal = 0; this.at = 0; this.on.part?.('lobby');
  }
  clear(p) { if (p.disc) p.group.remove(p.disc); p.disc = null; p.item = null; p.draw = null; p.drawing = false; p.hands = false; p.pose = 0; p.aim = null; p.ownDrawing = null; }

  // ---- guests ----
  add(id, name, look) {
    const person = new Person(look), a = rnd(0, TAU), p = { id, name, look, person, group: person.group, x: clamp(Math.cos(a) * 3.2 - .5, -4, 4), z: 1.8 + Math.sin(a) * 1.2, y: 7, vy: 0, yaw: 0, sx: 0, sy: 0, speed: 0, down: false, stun: 0, snow: 0, wait: 0, throwT: 0, sleep: false, foot: 0, stats: blank() };
    this.w.scene.add(p.group); this.players.set(id, p); this.free(p); this.sound.join(this.players.size); this.on.people?.(); return p;
  }
  remove(id) { const p = this.players.get(id); if (!p) return; this.letGo(p); this.clear(p); this.w.scene.remove(p.group); p.person.dispose(); this.players.delete(id); this.w.puff(p.x, .6, p.z, 16, 2); this.on.people?.(); }
  sleep(p, on) { if (p.sleep === on) return; p.sleep = on; p.sx = p.sy = 0; p.down = false; if (on) this.letGo(p); this.on.people?.(); }
  get awake() { return [...this.players.values()].filter(p => !p.sleep); }
  get n() { return Math.max(1, this.awake.length); }
  letGo(p) { const i = p.item; if (!i) return; p.item = null; if (i.team) i.team = i.team.filter(q => q !== p); else { i.by = null; i.x = p.x + Math.sin(p.yaw) * .7; i.z = p.z + Math.cos(p.yaw) * .7; this.free(i, .3); i.y = .6; i.vy = 0; } }
  /** Keeps something inside the yard and out of the tree, the fire and the snowman. */
  free(o, r = .38, all = true) {
    for (const c of [TREE, FIRE, ...(all && this.snowman.k > .05 ? [SNOWMAN] : [])]) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz) || .01, m = c.wall + r - .1; if (d < m) { o.x = c.x + dx / d * m; o.z = c.z + dz / d * m; } } o.z = clamp(o.z, FAR, NEAR); const e = edge(o.z); o.x = clamp(o.x, -e, e);
    const cx = -7.2, cz = -4.6; if (o.x < -4.8 && o.z < -2.6 && (o.x - cx) - (o.z - cz) * 1.0 < 1.6) { const k = (1.6 - (o.x - cx) + (o.z - cz)) / 2; o.x += k * .6; o.z += k * 1.4; }
  }
  spot(away = 0) { const o = {}; for (let i = 0; i < 40; i++) { o.z = rnd(-3.6, 3.4); o.x = rnd(-1, 1) * (edge(o.z) - .6); const x = o.x, z = o.z; this.free(o, .5); if (Math.hypot(o.x - x, o.z - z) > .01) continue; if (away && Math.hypot(o.x - away.x, o.z - away.z) < 5) continue; if (this.items.every(j => dist(j, o) > 1.1) && this.balls.every(j => dist(j, o) > 1.2)) break; } return { x: o.x, z: o.z }; }

  // ---- the story ----
  begin() { if (this.part === 'lobby' && this.awake.length) this.go('fire'); }
  go(part) {
    this.part = part; this.at = 0; this.done = this.goal = 0; const n = this.n, big = n > 1; for (const p of this.players.values()) { p.pose = 0; p.hands = false; }
    if (part === 'snowman') for (const i of [...this.items]) { this.w.puff(i.x, .2, i.z, 8, 1.4); this.drop(i); }
    if (part !== 'stars') { for (const s of this.stars) { this.w.scene.remove(s.group, s.ring); this.w.burst(s.group.position.x, s.group.position.y, s.group.position.z, 12, GOLD, 1.4); } this.stars = []; }
    if (part === 'fire') { this.goal = clamp(4 + 2 * n, 6, 22); if (big) this.makeLog(true); const k = Math.min(this.goal, 5 + n); for (let i = 0; i < k; i++) this.makeLog(false); }
    if (part === 'snowman') { this.goal = 10; this.snowNeed = 1.0 + .42 * n; this.snowGot = 0; for (let i = 0; i < Math.min(8, n + 2); i++) this.makeBall(); }
    if (part === 'dress') { this.goal = 3; for (const k of ['nose', 'hat', 'scarf']) { const m = thing(k); this.item({ kind: k, mesh: m, r: .2, ...this.spot(SNOWMAN) }); } }
    if (part === 'draw') { this.goal = clamp(n * 2, 4, 14); for (const p of this.awake) { if (p.item) this.letGo(p); p.drawing = true; if (p.robot) p.ownDrawing = 3; } }
    if (part === 'stars') { this.goal = clamp(5 + 3 * n, 8, 30); this.nextStar = 2.5; this.sinceBig = 0; this.w.star.visible = true; for (const p of this.players.values()) this.clear(p); }
    if (part === 'light') { this.goal = 0; this.count = 0; this.w.starPower = .7; for (const p of this.players.values()) this.clear(p); this.sound.quiet?.(6); }
    if (part === 'glow') { this.ringT = 0; this.sound.play('joy', { loop: true, fade: .5 }); this.sound.sweep(14, .3); this.sound.thump(.7); }
    if (part === 'photo') this.count = 11;
    if (part === 'end') this.awards(); this.on.part?.(part);
  }
  score(k = 1) { this.done = Math.min(this.goal, this.done + k); this.on.progress?.(); }
  story(dt) {
    this.at += dt; const w = this.w;
    if (this.part === 'fire') { w.level = .2 + .62 * this.done / this.goal; if (this.done >= this.goal) this.finish('snowman'); else if (this.items.filter(i => i.kind === 'log' && !i.by).length < Math.min(3, this.goal - this.done) && Math.random() < dt) this.makeLog(false); }
    else if (this.part === 'snowman') { this.snowman.k = clamp(this.snowGot / this.snowNeed, 0, 1); const d = Math.floor(this.snowman.k * 10 + .001); if (d !== this.done) { this.done = d; this.on.progress?.(); } if (this.snowGot >= this.snowNeed) { this.snowman.k = 1; this.done = 10; this.finish('dress'); } }
    else if (this.part === 'dress') { if (this.done >= 3) { if (!this.snowman.alive) { this.snowman.wake(); this.sound.laugh(.3); w.burst(SNOWMAN.x, 2.4, SNOWMAN.z, 50, GOLD, 3); } this.finish('draw', 5); } }
    else if (this.part === 'draw') { if (this.done >= this.goal) this.finish('stars'); }
    else if (this.part === 'stars') { w.starPower = .1 + .6 * this.done / this.goal; if (this.done >= this.goal) this.finish('light'); else this.rain(dt); }
    else if (this.part === 'light') {
      const all = this.awake, held = all.filter(p => p.hands).length, enough = all.length && held >= (this.at > 40 ? Math.ceil(all.length / 2) : all.length); if (this.goal !== all.length || this.done !== held) { this.goal = all.length; this.done = held; this.on.progress?.(); }
      const was = Math.ceil(this.count); this.count = enough ? this.count + dt : Math.max(0, this.count - dt * 2); if (Math.ceil(this.count) > was && enough) { this.on.count?.(4 - Math.ceil(this.count)); this.sound.chime(4 + was * 2, .5); for (const p of all) this.on.buzz?.(p, 40); } if (!enough && was > 0 && this.count <= 0) this.on.count?.(0); if (this.count >= 3) { this.on.count?.(0); this.go('glow'); }
    }
    else if (this.part === 'glow') {
      const was = w.lit; w.lit = clamp(this.at / 3.2, 0, 1); w.starPower = .7 + .3 * clamp(this.at - 3, 0, 1); if (w.lit > was && Math.random() < dt * 40) { const y = w.lit * TREE.h, a = rnd(-1.4, 1.4), r = w.skin(y); w.burst(TREE.x + Math.sin(a) * r, y, TREE.z + Math.cos(a) * r, 5, PARTY, 1.2, 1.2, .06, .2); }
      if (was < 1 && w.lit >= 1) { w.burst(TREE.x, TREE.h + .4, TREE.z + .3, 170, GOLD, 6, 2.2, .10, 1.2); this.sound.thump(1); this.sound.sample('hoho', 1, .8, 1.6); for (const p of this.awake) this.on.buzz?.(p, 200); } if (this.at > 5 && Math.random() < dt * 1.5) this.rocket(); if (this.at > 34) this.go('photo');
    }
    else if (this.part === 'photo') { const was = Math.ceil(this.count); this.count -= dt; const now = Math.ceil(this.count); if (now !== was && now <= 5 && now > 0) { this.on.count?.(now); this.sound.tap(); } if (this.count <= 0 && was > 0) { this.on.count?.(0); this.sound.shutter(); this.on.photo?.(); this.go('end'); } }
    if (this.next) { this.nextT -= dt; if (this.nextT <= 0) { const n = this.next; this.next = null; this.go(n); } }
  }
  finish(next, wait = 3.4) { if (this.next) return; this.next = next; this.nextT = wait; this.sound.sweep(10, .26); this.on.finish?.(); for (const p of this.awake) this.on.buzz?.(p, 60); }
  rocket() { const x = rnd(-7, 7), y = rnd(5.6, 8), z = rnd(-9, -5), c = PARTY[Math.random() * PARTY.length | 0]; this.w.burst(x, y, z, 46, [c, c, GOLD[2]], 3.6, 1.6, .09, .8); this.sound.hiss('lowpass', 500, 90, .6, .10, .004, .5, 0, x / 9); }

  // ---- things in the yard ----
  item(o) { Object.assign(o, { y: 5, vy: 0 }); o.mesh.position.set(o.x, o.y, o.z); this.w.scene.add(o.mesh); this.items.push(o); return o; }
  makeLog(big) { const s = this.spot(FIRE); return this.item({ kind: big ? 'big' : 'log', mesh: log(big), r: big ? .24 : .125, yaw: big ? 0 : rnd(-.7, .7), team: big ? [] : null, ...(big ? { x: 3.2, z: 2.9 } : s) }); }
  makeBall() { const m = new THREE.Mesh(BALL, SNOW); m.castShadow = m.receiveShadow = true; const b = { r: .30, vx: 0, vz: 0, mesh: m, y: 4, ...this.spot(SNOWMAN) }; this.w.scene.add(m); this.balls.push(b); return b; }
  drop(i) { this.w.scene.remove(i.mesh); this.items = this.items.filter(x => x !== i); if (i.by) i.by.item = null; if (i.team) for (const p of i.team) p.item = null; }
  intoFire(i, who) { this.drop(i); const big = i.kind === 'big'; this.flying.push({ mesh: i.mesh, from: i.mesh.position.clone(), to: new THREE.Vector3(FIRE.x, .5, FIRE.z), t: 0, d: .55, spin: 5, end: () => { this.w.addLog(big); this.w.burst(FIRE.x, .8, FIRE.z, big ? 130 : 34, GOLD, big ? 4 : 2.4, 1.5, .06, -.2); this.sound.log(big); if (this.part === 'fire') this.score(big ? 3 : 1); } }); this.w.scene.add(i.mesh); for (const p of who) p.stats.logs += big ? 2 : 1; }

  /** What the button would do for this guest right now. */
  offer(p) {
    if (p.sleep) return { l: '' }; const near = (list, r) => list.filter(i => !i.by).map(i => [dist(i, p), i]).filter(e => e[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (this.part === 'photo') return { l: POSES[p.pose % 5], h: 'Change pose', do: () => { p.pose = p.pose % 5 + 1; this.sound.pick(); } };
    if (this.part === 'light') { const close = dist(p, TREE) < 4.6; return { l: close ? 'Hold hands' : 'To the tree', h: close ? 'Keep holding' : 'Walk to the tree', hold: close }; }
    const i = p.item; if (i) {
      if (i.kind === 'big') return { l: 'Let go', h: i.team.length < 2 ? 'Too heavy alone. Call someone!' : 'To the fire, together', do: () => this.letGo(p) };
      if (i.kind === 'log') return dist(p, FIRE) < 2.7 ? { l: 'Into the fire', h: '', hot: 1, do: () => { p.item = null; i.by = null; p.throwT = 1; this.intoFire(i, [p]); } } : { l: 'Put down', h: 'Bring it to the fire', do: () => this.letGo(p) };
      return dist(p, SNOWMAN) < 2.4 ? { l: 'Put it on', h: '', hot: 1, do: () => { this.drop(i); this.snowman.give(i.kind); p.stats.snow += .4; this.w.burst(SNOWMAN.x, 2.5, SNOWMAN.z + .3, 26, GOLD, 2); this.sound.chime(5 + this.done * 2, .5); if (this.part === 'dress') this.score(); } } : { l: 'Put down', h: 'Bring it to the snowman', do: () => this.letGo(p) };
    }
    if (p.disc) return dist(p, TREE) < 3.3 ? { l: 'Hold to aim', h: 'Let go to hang it', hold: true, hot: 1 } : { l: 'To the tree', h: 'Bring it to the tree' };
    if (this.part === 'draw' && !p.drawing && !this.next) { const f = dist(this.fox, p) < 1.3; if (!f) return { l: 'Draw another', h: 'One more ornament?', do: () => { p.drawing = true; } }; }
    const it = near(this.items.filter(i => i.kind !== 'big' || i.team.length < 2), 1.25) || this.items.find(i => i.kind === 'big' && i.team.length < 2 && Math.abs(i.x - p.x) < 1.9 && Math.abs(i.z - p.z) < 1.0);
    if (it) return { l: it.kind === 'big' ? 'Lift' : 'Pick up', h: it.kind === 'big' ? 'It takes two' : '', hot: 1, do: () => { this.sound.pick(); p.item = it; if (it.team) { it.team.push(p); this.on.buzz?.(p, 30); } else it.by = p; } };
    if (dist(this.fox, p) < 1.3) return { l: 'Pet the fox', h: '', hot: 1, do: () => { this.fox.happy = 2.2; this.fox.goal = null; this.fox.yaw = Math.atan2(p.x - this.fox.x, p.z - this.fox.z); p.stats.pets++; this.w.burst(this.fox.x, .9, this.fox.z, 14, ROSE, 1.2, 1.3, .08, -.2); this.sound.yip(); } };
    return { l: 'Snowball', h: '', do: () => this.throw(p) };
  }
  press(p) { if (p.sleep || p.stun > 0) return; const o = this.offer(p); o.do?.(); }
  throw(p) {
    if (p.wait > 0) return; p.wait = .5; p.throwT = 1; let a = p.yaw, d = 5.2, best = .62, aim = null; for (const q of [...this.players.values(), ...(this.snowman.alive ? [{ ...SNOWMAN, snowman: 1 }] : [])]) { if (q === p || q.sleep) continue; const r = dist(p, q); if (r > 9 || r < .5) continue; const b = Math.atan2(q.x - p.x, q.z - p.z), off = Math.abs(Math.atan2(Math.sin(b - p.yaw), Math.cos(b - p.yaw))); if (off < best) { best = off; aim = q; } }
    if (aim) { d = dist(p, aim); a = Math.atan2(aim.x + (aim.vx || 0) * .35 - p.x, aim.z + (aim.vz || 0) * .35 - p.z); } this.ball(p, a, d); p.stats.thrown++;
  }
  ball(from, a, d, y = 1.35) { const m = new THREE.Mesh(BALL, SNOW); m.scale.setScalar(.13); m.castShadow = true; this.w.scene.add(m); const time = .32 + d * .062; (this.shots ||= []).push({ from, mesh: m, x: from.x + Math.sin(a) * .4, z: from.z + Math.cos(a) * .4, y, vx: Math.sin(a) * d / time, vz: Math.cos(a) * d / time, vy: 4.9 * time * 1.0 - .35 / time, t: 0 }); this.sound.throw(from.x / 9); }
  snowballs(dt) {
    this.shots = (this.shots || []).filter(s => {
      s.t += dt; s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.mesh.position.set(s.x, s.y, s.z); let gone = s.y < .05 || s.t > 3;
      for (const q of this.players.values()) if (q !== s.from && s.y < 1.75 && Math.hypot(q.x - s.x, q.z - s.z) < .48) { gone = true; q.stun = q.sleep ? 0 : .6; q.snow = 1.6; q.kx = s.vx * .22; q.kz = s.vz * .22; if (s.from.stats) { s.from.stats.hits++; this.on.buzz?.(s.from, 25); } q.stats.hit++; this.on.buzz?.(q, 90); this.sound.hit(q.x / 9); break; }
      if (!gone && this.snowman.alive && !s.from.snowman && s.y < 2.8 && Math.hypot(SNOWMAN.x - s.x, SNOWMAN.z - s.z) < .7) { gone = true; this.snowman.hop = .6; if (s.from.stats) this.snowman.grudge = s.from; this.snowman.next = Math.min(this.snowman.next, .8); this.sound.hit(.5); }
      if (!gone && s.y < TREE.h && Math.hypot(TREE.x - s.x, TREE.z - s.z) < this.w.skin(s.y)) { gone = true; this.w.shake = .7; this.w.puff(s.x, s.y + .3, s.z, 14, 1.4, .07); this.sound.hit(0); }
      if (gone) { this.w.scene.remove(s.mesh); this.w.puff(s.x, Math.max(.1, s.y), s.z, 14, 2.3, .06); if (s.y < .1) this.w.mark(s.x, s.z, .16, .22); } return !gone;
    });
    const m = this.snowman; if (m.alive && !['light', 'glow', 'photo', 'draw'].includes(this.part) && (m.next -= dt) < 0) { m.next = rnd(7, 13); const a = this.awake, q = m.grudge?.group?.parent && !m.grudge.sleep ? m.grudge : a[Math.random() * a.length | 0]; m.grudge = null; if (q && a.length) { m.hop = .7; const f = { ...SNOWMAN, snowman: 1 }; this.ball(f, Math.atan2(q.x - f.x, q.z - f.z), dist(q, f), 2.0); } }
  }

  // ---- ornaments ----
  drawn(p, d) { if (!p.drawing || this.part !== 'draw') return; d = cleanDrawing(d); if (!d.s.length) d = readyMade(); p.drawing = false; p.ownDrawing = null; if (p.disc) p.group.remove(p.disc); p.draw = d; const c = document.createElement('canvas'); this.on.paint(c, d); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; p.disc = this.w.disc(t); p.disc.position.set(0, 1.42, .58); p.group.add(p.disc); this.sound.chime(6, .4); this.on.look?.(p); }
  hang(p, y) { const o = this.w.hang(p.draw, (p.x - TREE.x) * .8 + rnd(-.12, .12), y, p.name), v = o.getWorldPosition(new THREE.Vector3()); p.group.remove(p.disc); p.disc = null; p.stats.hung++; this.w.burst(v.x, v.y - .3, v.z + .2, 30, GOLD, 1.8, 1.2, .06); this.sound.chime(3 + Math.round(y * 1.6), .55); this.sound.chime(6 + Math.round(y * 1.6), .35, .12); this.on.buzz?.(p, 60); if (this.part === 'draw') this.score(); }

  // ---- falling stars ----
  rain(dt) {
    this.nextStar -= dt; if (this.nextStar < 0 && this.stars.length < 2 + this.n) {
      this.nextStar = rnd(1.4, 2.6) / Math.sqrt(this.n) + .35; this.sinceBig++; const big = this.n > 1 && this.sinceBig > 5 && !this.stars.some(s => s.need); if (big) this.sinceBig = 0; const o = this.spot(), g = new THREE.Group(), m = new THREE.Mesh(this.w.starGeo, STAR); m.scale.setScalar(big ? 1.6 : .85); g.add(m); const h = halo('#ffcf6a', big ? 4 : 2.2, .8); g.add(h); const ring = new THREE.Mesh(new THREE.RingGeometry(.88, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98c', transparent: true, opacity: .8, depthWrite: false })); ring.position.set(o.x, .035, o.z); this.w.scene.add(g, ring); const side = Math.random() < .5 ? -1 : 1;
      this.stars.push({ ...o, group: g, m, ring, t: 0, need: big ? Math.min(4, Math.max(2, Math.ceil(this.n / 2))) : 0, R: big ? 1.6 : .75, from: new THREE.Vector3(o.x + side * rnd(5, 9), 13, o.z - 5) }); this.sound.fall(o.x / 9);
    }
    this.stars = this.stars.filter(s => {
      s.t += dt; const fall = 1.9, k = Math.min(1, s.t / fall), g = s.group.position, here = this.awake.filter(p => dist(p, s) < s.R + (s.need ? 0 : .15)); if (k < 1) { g.set(s.from.x + (s.x - s.from.x) * k, s.from.y + (.6 - s.from.y) * k, s.from.z + (s.z - s.from.z) * k); if (Math.random() < dt * 60) this.w.sparks.emit(g, new THREE.Vector3(rnd(-.3, .3), .2, 0), GOLD[Math.random() * 3 | 0], .9, .08, .3); } else { if (!s.down) { s.down = true; this.w.burst(s.x, .5, s.z, 22, GOLD, 2.2); this.w.puff(s.x, .1, s.z, 8, 1.4); this.sound.chime(2, .3, 0, s.x / 9); } g.set(s.x, .62 + Math.sin(this.t * 3) * .10, s.z); }
      s.m.rotation.y = Math.sin(this.t * 2.6) * .7; s.ring.scale.setScalar(s.R * (1 + (1 - k) * 1.5)); s.ring.material.opacity = k < 1 ? .25 + .5 * k : .55 + .3 * Math.sin(this.t * 7); s.here = here.length; const life = s.need ? 16 : 8; let end = false;
      if (k >= 1 && here.length >= Math.max(1, s.need)) { end = true; const got = s.need ? 4 : 1; for (const p of here) { p.stats.stars += s.need ? 2 : 1; this.on.buzz?.(p, s.need ? 120 : 45); } this.w.burst(s.x, .8, s.z, s.need ? 90 : 34, GOLD, s.need ? 4 : 2.6); this.sound.star(!!s.need); s.group.removeFromParent(); const m = s.group; this.w.scene.add(m); this.flying.push({ mesh: m, from: g.clone(), to: new THREE.Vector3(TREE.x, TREE.h + .3, TREE.z + .2), t: 0, d: 1.0, lift: 2, spin: 8, end: () => { this.score(got); this.w.burst(TREE.x, TREE.h + .3, TREE.z + .3, 20, GOLD, 1.6); this.sound.chime(4 + this.done % 9, .32); } }); }
      else if (s.t > fall + life || this.next) { end = true; this.w.scene.remove(s.group); this.w.burst(s.x, .5, s.z, 8, WHITE, .8); } if (end) this.w.scene.remove(s.ring); return !end;
    });
  }

  awards() {
    const all = [...this.players.values()], kinds = [['logs', 'Keeper of the fire', p => p.logs], ['snow', 'Master snow roller', p => p.snow * 2], ['stars', 'Star catcher', p => p.stars * .8], ['hits', 'Snowball rascal', p => p.hits * .8], ['pets', "The fox's best friend", p => p.pets * 1.2], ['hung', 'Painter of the tree', p => p.hung], ['hit', 'Best sport in a snowball fight', p => p.hit * .7], ['walk', 'Happiest wanderer', p => p.walk / 60]]; const left = new Set(all), used = new Set(), pairs = [];
    for (const [k, title, f] of kinds) { const max = Math.max(...all.map(p => f(p.stats)), .001); for (const p of all) if (f(p.stats) > .3) pairs.push([f(p.stats) / max + f(p.stats) * .02, k, title, p]); } pairs.sort((a, b) => b[0] - a[0]); for (const [, k, title, p] of pairs) if (left.has(p) && !used.has(k)) { left.delete(p); used.add(k); p.award = title; } const spare = ['Warmest mittens', 'Heart of the party', 'Finest sweater', 'Quiet hero of the yard', 'Rosiest cheeks']; let i = 0; for (const p of left) p.award = spare[i++ % 5];
  }

  // ---- every frame ----
  update(dt, beat = 0) {
    this.t += dt; const t = this.t, list = [...this.players.values()], ringing = this.part === 'glow' && this.at > 1.2; if (ringing) this.ringT += dt * .32;
    for (const p of list) {
      p.stun = Math.max(0, p.stun - dt); p.snow = Math.max(0, p.snow - dt * .3); p.wait -= dt; p.throwT = Math.max(0, p.throwT - dt * 3); p.vy -= 16 * dt; p.y += p.vy * dt; if (p.y < 0) { if (p.vy < -4) { this.w.puff(p.x, .1, p.z, 16, 2.2); this.w.mark(p.x, p.z, .4, .2); this.sound.land(p.x / 9); } p.y = 0; p.vy = 0; }
      const awake = !p.sleep && p.stun <= 0 && p.y < .3; let vx = 0, vz = 0; const heavy = p.item ? .8 : 1; if (awake && !p.drawing && !(p.disc && p.aim !== null) && !p.hands) { vx = p.sx * 3.7 * heavy; vz = p.sy * 3.3 * heavy; }
      if (p.robot) this.robot(p, dt);
      const team = p.item?.team; if (team) { vx = vz = 0; } if (ringing && !p.sleep) { const i = this.awake.indexOf(p), a = i / this.n * TAU + this.ringT, rx = 2.9 + (this.n > 9 ? .3 : 0), tx = TREE.x + Math.sin(a) * rx, tz = TREE.z + .1 + Math.cos(a) * rx * .92, k = Math.min(1, dt * 3); p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; p.yaw = turn(p.yaw, Math.atan2(TREE.x - p.x, TREE.z - p.z) + (Math.cos(a) > 0 ? Math.PI * .0 : 0) + Math.PI, k); p.ring = true; p.y = Math.max(p.y, Math.abs(Math.sin(t * 5)) * .10); } else p.ring = false;
      p.kx = (p.kx || 0) * Math.exp(-dt * 6); p.kz = (p.kz || 0) * Math.exp(-dt * 6); p.vx = turnTo(p.vx || 0, vx, dt * 12); p.vz = turnTo(p.vz || 0, vz, dt * 12); if (!p.ring) { p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt; } const v = Math.hypot(p.vx, p.vz); p.speed = Math.min(1, v / 3.5); p.stats.walk += v * dt;
      if (v > .3 && !p.ring) p.yaw = turn(p.yaw, Math.atan2(p.vx, p.vz), Math.min(1, dt * 11)); if ((this.part === 'photo' || p.sleep || p.drawing) && v < .2) p.yaw = turn(p.yaw, 0, Math.min(1, dt * 5)); p.foot += v * dt; if (p.foot > .42 && p.y <= 0) { p.foot = 0; p.side = -(p.side || 1); this.w.mark(p.x + Math.cos(p.yaw) * .13 * p.side, p.z - Math.sin(p.yaw) * .13 * p.side, .085, .30, 1.6, -p.yaw); if (Math.random() < .6) this.sound.crunchStep(p.x / 9); }
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < .74 && !a.ring) { const k = (.74 - d) / 2 * Math.min(1, dt * 14); a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k; } }
    for (const p of list) if (!p.ring) this.free(p); this.big(dt); this.roll(dt, list); this.snowballs(dt); this.story(dt);
    for (const i of this.items) { if (i.team) continue; if (i.by) { const p = i.by; i.x = p.x; i.z = p.z; const lift = 1.02; i.mesh.position.set(p.x + Math.sin(p.yaw) * .5, p.y + lift, p.z + Math.cos(p.yaw) * .5); i.mesh.rotation.y = p.yaw; } else { i.vy -= 14 * dt; i.y += i.vy * dt; if (i.y < i.r) { if (i.vy < -3) this.w.puff(i.x, .1, i.z, 6, 1.2); i.y = i.r; i.vy = 0; } i.mesh.position.set(i.x, i.y, i.z); i.mesh.rotation.y = i.yaw || 0; } }
    this.flying = this.flying.filter(f => { f.t += dt; const k = Math.min(1, f.t / f.d); f.mesh.position.lerpVectors(f.from, f.to, k); f.mesh.position.y += Math.sin(k * Math.PI) * (f.lift ?? 1.3); f.mesh.rotation.y += dt * f.spin; f.mesh.scale.setScalar(1 - .5 * k); if (k >= 1) { this.w.scene.remove(f.mesh); f.end(); } return k < 1; });
    for (const p of list) this.aimAndPose(p, dt, t); this.fox.update(dt, t, (o, r) => this.free(o, r)); this.snowman.update(dt, t);
    const c = this.circle, on = this.part === 'snowman' && !this.next ? .55 + .25 * Math.sin(t * 4) : this.part === 'light' ? .5 : 0; c.material.opacity += (on - c.material.opacity) * Math.min(1, dt * 4); if (on) { const tree = this.part === 'light', o = tree ? TREE : SNOWMAN; c.position.x = o.x; c.position.z = o.z; c.scale.setScalar(tree ? 4.4 : 1.45); } this.w.update(dt, t, beat);
  }
  aimAndPose(p, dt, t) {
    const o = this.offer(p); p.can = o; if (this.part === 'light') p.hands = !!(o.hold && p.down);
    if (p.disc) { if (o.hold && p.down) { p.aim = (p.aim ?? 0) + dt; const k = .5 - .5 * Math.cos(p.aim * 1.9); p.aimY = 1.15 + k * (TREE.h - 1.9); p.disc.position.y += (Math.min(2.2, 1.42 + k) - p.disc.position.y) * .2; } else if (p.aim !== null && p.aim !== undefined) { const y = p.aimY; p.aim = null; if (o.hold) this.hang(p, y); } else p.aim = null; }
    p.group.position.set(p.x, p.y, p.z); p.group.rotation.y = p.yaw; p.person.pose(dt, t, { speed: p.item?.team?.length > 1 ? p.speed * .8 : p.speed, holding: (!!p.item && !p.item.team) || (!!p.disc && p.aim === null), lift: !!p.item?.team || (p.disc && p.aim !== null), push: p.push, throwT: p.throwT, hands: p.hands || p.ring, pose: this.part === 'photo' || this.part === 'end' ? p.pose : 0, stun: p.stun, sleep: p.sleep, snow: p.snow });
  }
  /** The big log: two people, one on each end, and it goes where they agree to go. */
  big(dt) {
    for (const i of this.items) { if (!i.team) continue; const n = i.team.length; if (n === 2) { const [a, b] = i.team, vx = (a.sx + b.sx) / 2 * 3.1, vz = (a.sy + b.sy) / 2 * 2.9; i.vx = turnTo(i.vx || 0, vx, dt * 8); i.vz = turnTo(i.vz || 0, vz, dt * 8); i.x += i.vx * dt; i.z += i.vz * dt; const o = { x: i.x, z: i.z }; this.free(o, .7); const e = edge(o.z) - 1.2; i.x = clamp(o.x, -e, e); i.z = o.z; for (const q of i.team) { q.speed = Math.min(1, Math.hypot(i.vx, i.vz) / 3); q.stats.walk += q.speed * 3 * dt; } if (dist(i, FIRE) < 2.5 && i.y > 1) { const who = [...i.team]; for (const q of who) { q.throwT = 1; this.on.buzz?.(q, 120); } this.intoFire(i, who); continue; } }
      if (n < 2 && i.y <= i.r + .01) i.y = i.r; i.y += ((n === 2 ? 1.62 : i.r) - i.y) * Math.min(1, dt * 6); const s = Math.sin(i.yaw), c = Math.cos(i.yaw); i.team.forEach((p, k) => { const side = n === 2 ? (i.team[0].x <= i.team[1].x) === (k === 0) ? -1 : 1 : p.x < i.x ? -1 : 1, tx = i.x + c * side * .92, tz = i.z - s * side * .92 - .02, q = Math.min(1, dt * 9); p.x += (tx - p.x) * q; p.z += (tz - p.z) * q; p.yaw = turn(p.yaw, Math.hypot(i.vx || 0, i.vz || 0) > .3 ? Math.atan2(i.vx, i.vz) : 0, q); }); i.mesh.position.set(i.x, i.y + (n === 1 ? Math.abs(Math.sin(this.t * 6)) * .10 : 0), i.z); i.mesh.rotation.set(0, i.yaw, 0); }
  }
  roll(dt, list) {
    for (const p of list) p.push = false; const gone = new Set();
    for (const b of this.balls) {
      b.y += ((b.r * .94) - b.y) * Math.min(1, dt * 7); let hands = 0; for (const p of list) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || .01, m = b.r + .36; if (d < m) { hands++; const push = Math.max(0, (p.vx * dx + p.vz * dz) / d); if (push > .3) { p.push = b.r > .4; const s = push * (1.12 - Math.max(0, b.r - .5) * .7); b.vx += (dx / d * s - b.vx) * Math.min(1, dt * 14); b.vz += (dz / d * s - b.vz) * Math.min(1, dt * 14); b.last = p; } const k = m - d; p.x -= dx / d * k * .8; p.z -= dz / d * k * .8; } }
      b.vx *= Math.exp(-dt * 2.2); b.vz *= Math.exp(-dt * 2.2); const v = Math.hypot(b.vx, b.vz), step = v * dt; b.x += b.vx * dt; b.z += b.vz * dt; const o = { x: b.x, z: b.z }; if (this.part === 'snowman' && dist(b, SNOWMAN) < 1.7) { if (b.r > .5) { gone.add(b); this.snowGot += b.r * b.r * 1.15; if (b.last) b.last.stats.snow++; this.w.puff(SNOWMAN.x, .7, SNOWMAN.z + .5, 30, 3, .09); this.sound.thump(.6, .5); this.sound.chime(3 + this.balls.length, .4); if (b.last) this.on.buzz?.(b.last, 70); continue; } else { const dx = b.x - SNOWMAN.x, dz = b.z - SNOWMAN.z, d = Math.hypot(dx, dz) || .01; o.x = SNOWMAN.x + dx / d * 1.7; o.z = SNOWMAN.z + dz / d * 1.7; b.small = 1.5; } }
      this.free(o, b.r + .55, false); const room = edge(o.z) - b.r - .85; o.x = clamp(o.x, -room, room); o.z = clamp(o.z, FAR + b.r + .8, NEAR - b.r - .8); /* always leave space to get behind it */ if (o.x !== b.x || o.z !== b.z) { b.vx += (o.x - b.x) * 5; b.vz += (o.z - b.z) * 5; b.x = o.x; b.z = o.z; } b.small = Math.max(0, (b.small || 0) - dt);
      if (step > 0) { b.r = Math.min(.80, b.r + step * .030); b.trail = (b.trail || 0) + step; if (b.trail > .16) { b.trail = 0; this.w.mark(b.x, b.z, b.r * .7, .16); if (Math.random() < .25) this.sound.crunchStep(b.x / 9); } AX.set(b.vz, 0, -b.vx).normalize(); b.mesh.quaternion.premultiply(QT.setFromAxisAngle(AX, step / b.r)); }
      b.mesh.scale.setScalar(b.r); b.mesh.position.set(b.x, b.y, b.z);
    }
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) { const a = this.balls[i], b = this.balls[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, m = a.r + b.r; if (d < m) { const k = (m - d) / 2; a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k; } }
    if (gone.size) { for (const b of gone) this.w.scene.remove(b.mesh); this.balls = this.balls.filter(b => !gone.has(b)); if (this.snowGot < this.snowNeed) for (const _ of gone) this.makeBall(); }
    if (this.part !== 'snowman' && this.balls.length) { for (const b of this.balls) { this.w.scene.remove(b.mesh); this.w.puff(b.x, b.r, b.z, 18, 2, .1); } this.balls = []; }
  }
  /** The keyboard player has nothing to draw on, so an ornament appears after a moment. */
  robot(p, dt) { if (p.drawing && p.ownDrawing === null) p.ownDrawing = 1.5; if (p.drawing && (p.ownDrawing -= dt) < 0) this.drawn(p, readyMade()); }
}
const blank = () => ({ logs: 0, snow: 0, stars: 0, hits: 0, hit: 0, pets: 0, hung: 0, thrown: 0, walk: 0 }), turnTo = (a, b, k) => a + (b - a) * Math.min(1, k), AX = new THREE.Vector3(), QT = new THREE.Quaternion();
const BALL = (() => { const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .03 * Math.sin(x * 9 + y * 5) + .025 * Math.sin(z * 11 - x * 4); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })(), SNOW = new THREE.MeshStandardMaterial({ color: '#f5f8ff', roughness: 1 }), STAR = new THREE.MeshStandardMaterial({ color: '#ffd766', emissive: '#ffb52e', emissiveIntensity: 1.5, roughness: .3 });
