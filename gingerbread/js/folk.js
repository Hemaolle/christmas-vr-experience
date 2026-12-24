// What a cookie does once it is awake. Nobody follows a script: each one looks at what is around it and decides.
import * as THREE from 'three';
import { Builder } from '../../js/kit.js';
import { TABLE, SILL, paint } from './light.js';
import { KINDS, HOUSE, bend } from './shapes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0), clamp = THREE.MathUtils.clamp, rnd = (a, b) => a + Math.random() * (b - a), ease = k => k * k * (3 - 2 * k);
const wrap = a => a - Math.round(a / TAU) * TAU, tmp = V(), tmp2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), GOLD = [new THREE.Color('#ffc45a'), new THREE.Color('#ffe2a0'), new THREE.Color('#ff9a3c')];
/** The turn that makes a cookie stand and look the way it is going. */
export const upright = (c, yaw, out) => out.setFromAxisAngle(UP, c.shape === 'deer' ? yaw - Math.PI / 2 : yaw);
const WALK = { x0: TABLE.x0 + .03, x1: TABLE.x1 - .05, z0: -.735, z1: TABLE.z1 - .025 };

const eyeGeo = (() => { const b = new Builder(); for (const s of [-1, 1]) { b.ball(.0024, '#140804', { at: [s * .0066, 0, 0], scale: [1, 1.25, .8], glow: -.75 }, 9, 7); b.ball(.0007, '#ffffff', { at: [s * .0066 - .0007, .0011, .0017], glow: .9 }, 5, 4); } return b.geometry(); })();
const mouthGeo = (() => { const b = new Builder(); b.torus(.0052, .0008, '#2a0e06', { rot: [0, 0, Math.PI + .5] }, 12, 5, Math.PI - 1); return b.geometry(); })();
const deerEye = (() => { const b = new Builder(); for (const s of [-1, 1]) { b.ball(.0022, '#140804', { at: [0, 0, s * .0054], glow: -.75 }, 9, 7); b.ball(.0006, '#ffffff', { at: [.0006, .0009, s * .0072], glow: .9 }, 5, 4); } return b.geometry(); })();
const faceMat = paint();

export class Folk {
  constructor(world) { this.w = world; this.home = []; this.waved = 0; }
  /** Called once, when a baked cookie has been decorated. */
  wake(c) {
    const w = this.w; c.awake = true; c.pitch = rnd(.88, 1.18); c.phase = Math.random() * 9; c.t = 0; c.yaw = Math.atan2(w.head.x - c.mesh.position.x, w.head.z - c.mesh.position.z); c.pose = c.mesh.u.uPose.value; c.next = 0; w.sound.wake(c.shape, c.mesh.position); w.sparks.burst(c.mesh.position, 46, .28, GOLD, 1.1, .011, .15);
    if (c.shape === 'person') { const g = c.face = new THREE.Group(); const near = (x, y) => c.marks.some(m => m.z > 0 && Math.hypot(m.x - x, m.y - y) < .0075); if (!near(-.0066, .0385) && !near(.0066, .0385)) { c.eyes = new THREE.Mesh(eyeGeo, faceMat); c.eyes.position.set(0, .0385 - .018, .0058); g.add(c.eyes); } if (!near(0, .030) && !near(.004, .030) && !near(-.004, .030)) { const m = new THREE.Mesh(mouthGeo, faceMat); m.position.set(0, .0335 - .018, .0058); g.add(m); } g.position.set(0, .018, 0); c.mesh.add(g); }
    if (c.shape === 'deer') { const g = c.face = new THREE.Group(); c.eyes = new THREE.Mesh(deerEye, faceMat); c.eyes.position.set(.0365 - .022, .0345 - .008, 0); g.add(c.eyes); g.position.set(.022, .008, 0); c.mesh.add(g); }
    if (c.at === 'held') { if (c.shape === 'person') w.sound.voice('giggle', c.pitch, c.mesh.position); return; } this.settle(c, true);
  }
  set(c, s, o = {}) { c.at = 'live'; c.s = s; c.t = 0; Object.assign(c, o); }
  /** Someone has let go of it, or it has just woken up. */
  settle(c, waking = false) {
    const p = c.mesh.position, w = this.w; c.yaw = c.yaw ?? 0;
    if (c.shape === 'star') { p.y = Math.max(p.y, waking ? p.y : w.support(p.x, p.z).y + .05); this.set(c, 'float', { anchor: p.clone().add(V(0, waking ? .16 : 0, 0)) }); return; }
    if (c.shape === 'person') { const d = w.cookies.find(d => d !== c && d.shape === 'deer' && d.awake && d.at === 'live' && !d.rider && d.mesh.position.distanceTo(p) < .095); if (d) { d.rider = c; this.set(c, 'ride', { mount: d }); w.sound.voice('giggle', c.pitch, p); w.sound.jingle(p, 3); return; } }
    if (c.shape === 'deer' && c.nose) { this.fly(c); return; }
    const onSill = p.x > SILL.x0 - .03 && p.z > SILL.z0 && p.z < SILL.z1 && p.y > SILL.y - .02 && p.z > TABLE.z1 - .06; if (onSill) { this.hop(c, V(clamp(p.x, SILL.x0 + .04, SILL.x1 - .05), SILL.y, clamp(p.z, SILL.z0 + .05, SILL.z1 - .05)), .02, 'sill'); return; }
    const s = w.support(p.x, p.z); if (s.name === 'house' || !this.free(p.x, p.z, c) || p.y < s.y - .06) { this.hop(c, this.spot(c, p.x, p.z, .5), .10, 'idle'); return; } this.hop(c, V(p.x, s.y, p.z), waking ? .05 : .0, 'idle');
  }
  hop(c, to, lift, then) { const p = c.mesh.position; const from = V(p.x, p.y - KINDS[c.shape].foot * .9, p.z); if (c.lying) from.y = p.y; const d = from.distanceTo(to); this.set(c, 'hop', { from, to, lift: lift + d * .18, dur: clamp(.34 + d * 1.1, .4, 1.3), then, q0: c.mesh.quaternion.clone(), startYaw: c.yaw }); c.lying = false; }
  fly(c) { const p = c.mesh.position; c.a = Math.atan2((p.z + .56) / .20, (p.x - .05) / .50); this.set(c, 'fly', { from: p.clone(), q0: c.mesh.quaternion.clone() }); this.w.sound.jingle(p, 8); this.w.sound.whee(p); this.w.say('fly'); }
  free(x, z, self, pad = .03) { return x > WALK.x0 && x < WALK.x1 && z > WALK.z0 && z < WALK.z1 && !this.w.blocked(x, z, pad, self); }
  /** A free place on the table, near one if possible. */
  spot(c, x, z, r = 1) { for (let i = 0; i < 40; i++) { const k = r * (.15 + i / 40), px = clamp(x + rnd(-k, k), WALK.x0 + .01, WALK.x1 - .01), pz = clamp(z + rnd(-k, k) * .6, WALK.z0 + .01, WALK.z1 - .01); if (this.free(px, pz, c)) return V(px, this.w.support(px, pz).y, pz); } return V(.25, TABLE.y, -.32); }
  door(out = 0) { const h = this.w.house, y = h.rotation.y; return V(h.position.x + Math.sin(y) * (HOUSE.d + out), h.position.y, h.position.z + Math.cos(y) * (HOUSE.d + out)); }
  leave(c) { const i = this.home.indexOf(c); if (i >= 0) this.home.splice(i, 1); if (c.mount) { c.mount.rider = null; c.mount = null; } if (c.rider) { const r = c.rider; c.rider = null; r.mount = null; r.at = 'live'; this.hop(r, this.spot(r, c.mesh.position.x, c.mesh.position.z, .2), .05, 'idle'); } c.mesh.visible = true; c.mesh.scale.setScalar(1); }

  think(c) {
    const w = this.w, p = c.mesh.position, r = Math.random();
    if (c.shape === 'deer') { if (r < .75) this.go(c, this.spot(c, p.x, p.z, .9), .23); else this.set(c, 'idle', { next: rnd(1, 3) }); return; }
    if (c.shape !== 'person') return;
    const tree = w.cookies.filter(t => t.shape === 'tree' && t.awake && t.at === 'live' && t.s === 'idle').sort((a, b) => a.mesh.position.distanceTo(p) - b.mesh.position.distanceTo(p))[0], music = w.sound.playing;
    if (tree && r < .42) { this.set(c, 'ring', { tree, next: rnd(8, 16), a: Math.atan2(p.z - tree.mesh.position.z, p.x - tree.mesh.position.x) }); return; }
    if (r < .56 && this.home.length < 4 && this.pathClear(c)) { this.go(c, null, .10, 'home'); return; }
    if (music && r < .74) { this.set(c, 'dance', { next: rnd(4, 9) }); return; }
    if (r < .92) { this.go(c, this.spot(c, p.x, p.z, .45), rnd(.07, .12)); return; }
    this.set(c, 'idle', { next: rnd(1.5, 4) });
  }
  pathClear(c) { const d = this.door(.15); return d.x > WALK.x0 && d.x < WALK.x1 && d.z > WALK.z0 && d.z < WALK.z1 && !this.w.blocked(d.x, d.z, .02, c, true); }
  go(c, target, speed, then = 'idle') { this.set(c, 'walk', { target, speed, then, stuck: 0 }); }
  turnTo(c, yaw, dt, k = 6) { c.yaw += wrap(yaw - c.yaw) * Math.min(1, dt * k); }

  /** Everyone's next moment. */
  update(dt, time, beat) {
    const w = this.w; this.waved = Math.max(0, this.waved - dt);
    for (const c of w.cookies) { if (!c.awake) continue; c.t += dt; const p = c.mesh.position, pose = c.pose, K = KINDS[c.shape]; let armL = 0, armR = 0, swing = 0, tilt = 0, rock = 0, up = 0, lean = 0;
      if (c.eyes) { c.blink = (c.blink ?? rnd(1, 4)) - dt; if (c.blink < 0) c.blink = rnd(1.5, 5); c.eyes.scale.y = c.blink < .12 ? .12 : 1; }
      if (beat) c.beat = 1; c.beat = Math.max(0, (c.beat || 0) - dt * 3.2);
      if (c.at === 'held') { const f = Math.sin(time * 11 + c.phase); if (c.shape === 'person') { pose.set(.75 + .45 * f, .75 - .45 * f, .55 * f, .12 * Math.sin(time * 3)); } else if (c.shape === 'deer') pose.set(.5 * f, .15 * Math.sin(time * 5), 0, 0); else pose.set(0, 0, 0, 0); this.finish(c, pose.w); continue; }
      if (c.at !== 'live') continue;
      const near = w.nearHand(p);
      if (c.shape === 'person' || c.shape === 'deer') this.notice(c, near, dt);
      switch (c.s) {
        case 'float': { const a = c.anchor, k = 1 - Math.exp(-dt * 2.5); tmp.set(a.x, a.y + Math.sin(time * 1.3 + c.phase) * .008, a.z); p.lerp(tmp, k); const y = Math.atan2(w.head.x - p.x, w.head.z - p.z); q1.setFromAxisAngle(UP, y).multiply(q2.setFromAxisAngle(tmp2.set(0, 0, 1), Math.sin(time * .9 + c.phase) * .12)); c.mesh.quaternion.slerp(q1, k); if (Math.random() < dt * 2.5) w.sparks.emit(tmp.set(p.x + rnd(-.03, .03), p.y + rnd(-.03, .03), p.z + .01), tmp2.set(0, -.02, 0), c.color, 1.3, .007, .05); continue; }
        case 'hop': { const k = Math.min(1, c.t / c.dur), e = c.dur > .1 ? k : 1; tmp.lerpVectors(c.from, c.to, e); tmp.y += Math.sin(e * Math.PI) * c.lift; const st = ease(Math.min(1, k * 1.7)), dx = c.to.x - c.from.x, dz = c.to.z - c.from.z; if (Math.hypot(dx, dz) > .04 && c.shape !== 'tree') this.turnTo(c, Math.atan2(dx, dz), dt); upright(c, c.yaw, q1); c.mesh.quaternion.slerpQuaternions(c.q0, q1, st); p.set(tmp.x, tmp.y + K.foot * st, tmp.z); armL = armR = Math.sin(k * Math.PI) * 1.1; pose.set(armL, armR, 0, 0); if (c.shape === 'deer') pose.set(.5 * Math.sin(k * Math.PI), 0, 0, 0);
          if (k >= 1) { w.sound.step(p, 2); w.puff(c.to, 5); if (c.then === 'sill') this.set(c, 'sill', { next: rnd(12, 22) }); else this.set(c, 'idle', { next: c.fresh ? .3 : rnd(.8, 2) }); if (!c.fresh) { c.fresh = true; if (c.shape === 'person') { this.set(c, 'wave', { next: 2.2 }); w.sound.voice('hey', c.pitch, p); } if (c.shape === 'deer') w.sound.jingle(p, 4); if (c.shape === 'tree') w.sound.bell(77, .2, 0, p); } } this.finish(c, 0); continue; }
        case 'ride': { const d = c.mount; if (!d || d.at === 'gone') { c.mount = null; this.settle(c); break; } tmp.set(-.004, .046, 0); d.mesh.localToWorld(tmp); p.copy(tmp); upright(c, d.yaw, c.mesh.quaternion); q1.setFromAxisAngle(tmp2.set(1, 0, 0), (d.lean || 0)); c.mesh.quaternion.multiply(q1); const g = Math.sin(time * 9 + c.phase); pose.set(.9 + .3 * g, d.s === 'fly' ? 1.2 - .3 * g : .2 + .1 * g, .1, .08 * g); this.finish(c, pose.w); continue; }
        case 'fly': { c.a -= dt * 1.15; const k = ease(Math.min(1, c.t / 1.6)), n = c.lane ||= rnd(-.05, .05), x = .05 + Math.cos(c.a) * (.50 + n), z = -.56 + Math.sin(c.a) * (.20 + n * .4), y = 1.40 + n + .05 * Math.sin(c.a * 2 + c.phase) + .015 * Math.sin(time * 5); tmp.set(x, y, z); p.lerpVectors(c.from, tmp, k); const vx = Math.sin(c.a) * .5, vz = -Math.cos(c.a) * .2; c.yaw = Math.atan2(vx, vz); c.lean = .12 * Math.cos(c.a * 2 + c.phase); upright(c, c.yaw, q1).multiply(q2.setFromAxisAngle(tmp2.set(0, 0, 1), -c.lean + .1)); c.mesh.quaternion.slerpQuaternions(c.q0, q1, k); pose.set(.62 * Math.sin(time * 9 + c.phase), .10 * Math.sin(time * 4.5), 0, 0);
          if (Math.random() < dt * 34) w.sparks.emit(tmp.copy(p).add(tmp2.set(rnd(-.02, .02), -.03, rnd(-.01, .01))), tmp2.set(0, -.03, 0), GOLD[Math.random() * 3 | 0], 1.3, .009, .08); if ((c.jing = (c.jing || 0) - dt) < 0) { c.jing = rnd(1.4, 2.6); w.sound.jingle(p, 3); } this.finish(c, pose.y); continue; }
        case 'inside': { if (c.t > c.next) { const d = this.door(.05); if (!this.pathClear(c)) { c.next += 2; break; } this.home.splice(this.home.indexOf(c), 1); c.mesh.visible = true; c.yaw = w.house.rotation.y; p.set(d.x, d.y + K.foot, d.z); const o = this.door(.14); this.go(c, V(o.x, 0, o.z), .09); c.exit = true; w.sound.voice('hey', c.pitch, p); } continue; }
        case 'walk': {
          let tx, tz; if (c.then === 'home') { const o = this.door(.13), i = this.door(-.01); if (!c.exit && Math.hypot(p.x - o.x, p.z - o.z) < .03) c.exit = true; const t = c.exit ? i : o; tx = t.x; tz = t.z; if (c.exit && Math.hypot(p.x - i.x, p.z - i.z) < .022) { c.exit = false; this.home.push(c); this.set(c, 'inside', { next: rnd(7, 16) }); c.mesh.visible = false; w.sound.knock(p); w.puff(V(w.house.position.x + .06, w.house.position.y + .31, w.house.position.z), 6); continue; } if (c.t > 14) { c.exit = false; this.set(c, 'idle', { next: 1 }); break; } } else { tx = c.target.x; tz = c.target.z; if (c.exit && c.t > 1.6) c.exit = false; }
          const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d < .015) { c.exit = false; this.set(c, 'idle', { next: rnd(.4, 2.4) }); break; } this.turnTo(c, Math.atan2(dx, dz), dt, 5); const s = c.speed * Math.max(.15, Math.cos(wrap(Math.atan2(dx, dz) - c.yaw))) * Math.min(1, .3 + d * 12) * dt; let moved = false;
          for (const o of [0, .7, -.7, 1.4, -1.4]) { const a = c.yaw + o, x = p.x + Math.sin(a) * s, z = p.z + Math.cos(a) * s; if (c.exit || c.then === 'home' ? !w.blocked(x, z, .012, c, true) : this.free(x, z, c, .022) || !this.free(p.x, p.z, c, .022)) { p.x = clamp(x, WALK.x0, WALK.x1); p.z = clamp(z, WALK.z0 - .1, WALK.z1); moved = true; if (o) c.stuck += dt * .5; break; } } if (!moved) c.stuck += dt; if (c.stuck > .9 || c.t > 16) { c.exit = false; this.set(c, 'idle', { next: rnd(.2, 1) }); break; }
          this.stride(c, dt, c.shape === 'deer' ? 13 : 11); const f = Math.sin(c.phase); if (c.shape === 'person') { rock = f * .10; up = Math.abs(f) * .004; swing = f * .55; armL = .12 + f * .3; armR = .12 - f * .3; } else { up = Math.abs(f) * .010; swing = f * .62; tilt = -.08 + .10 * f; lean = f * .07; } break; }
        case 'ring': { const t = c.tree.mesh.position; if (c.t > c.next || c.tree.s !== 'idle' || c.tree.at !== 'live') { this.set(c, 'idle', { next: .5 }); break; } const R = .082, dx = t.x + Math.cos(c.a) * R - p.x, dz = t.z + Math.sin(c.a) * R - p.z, d = Math.hypot(dx, dz), close = d < .03; if (close) c.a += dt * .8; const s = Math.min(d, dt * (close ? .12 : .11)); if (d > .001) { const x = p.x + dx / d * s, z = p.z + dz / d * s; if (x > WALK.x0 && x < WALK.x1 && z < WALK.z1 && z > WALK.z0 && !w.blocked(x, z, .012, c.tree)) { p.x = x; p.z = z; } else if (close) c.a += dt * 2; else if (c.t > 7) c.next = 0; } this.turnTo(c, close ? Math.atan2(t.x - p.x, t.z - p.z) : Math.atan2(dx, dz), dt); this.stride(c, dt, 10); const f = Math.sin(c.phase); armL = armR = close ? .75 + .12 * f : .2; rock = f * .10; up = Math.abs(f) * .008; swing = f * .3; break; }
        case 'dance': { if (c.t > c.next) { this.set(c, 'idle', { next: .5 }); break; } const f = Math.sin(time * 6 + c.phase); up = c.beat * .014 + .002; armL = .5 + .6 * f; armR = .5 - .6 * f; rock = f * .13; tilt = -f * .15; swing = f * .2; c.yaw += dt * (Math.sin(time * .7 + c.phase) > .5 ? 7 : .3); break; }
        case 'wave': { this.turnTo(c, Math.atan2(w.head.x - p.x, w.head.z - p.z), dt); armR = 1.05 + .42 * Math.sin(time * 13); armL = .1; up = Math.max(0, Math.sin(time * 9)) * .005; tilt = .1 * Math.sin(time * 4); if (c.t > c.next) this.set(c, 'idle', { next: rnd(.5, 1.5) }); break; }
        case 'giggle': { const f = Math.sin(time * 26); rock = f * .07; armL = armR = .5 + .2 * f; tilt = .1 * f; if (c.t > .9) this.set(c, 'idle', { next: rnd(.5, 1.5) }); break; }
        case 'sill': { this.turnTo(c, Math.PI / 2, dt, 3); tilt = .07 * Math.sin(time * .8 + c.phase); up = c.beat * .004; if (c.t > c.next) this.hop(c, this.spot(c, .7, -.34, .3), .10, 'idle'); break; }
        default: { if (c.shape === 'tree') { swing = 0; pose.set(.05 * Math.sin(time * 1.4 + c.phase) + c.beat * .06 * Math.sin(c.phase * 9), 0, 0, 0); upright(c, c.yaw, c.mesh.quaternion); p.y += (w.support(p.x, p.z).y + K.foot - p.y) * Math.min(1, dt * 12); continue; } if (near.d < .16) this.turnTo(c, Math.atan2(near.h.tip.x - p.x, near.h.tip.z - p.z), dt); else if (c.shape === 'person') this.turnTo(c, Math.atan2(w.head.x - p.x, w.head.z - p.z), dt, 2.5); up = c.beat * .005; armL = .06 + .05 * Math.sin(time * 2 + c.phase); armR = .06 - .05 * Math.sin(time * 2.3 + c.phase); tilt = .07 * Math.sin(time * 1.1 + c.phase) - (c.shape === 'deer' ? .1 : 0); if (c.t > c.next) this.think(c); }
      }
      if (c.at !== 'live' || c.s === 'hop' || c.s === 'ride' || c.s === 'fly') continue;
      const ground = c.s === 'sill' ? SILL.y : w.support(p.x, p.z, null, true).y; c.gy = c.gy === undefined || Math.abs(c.gy - ground) > .08 ? ground : c.gy + (ground - c.gy) * Math.min(1, dt * 14);
      if (c.shape === 'person') { pose.set(armL, armR, swing, tilt); upright(c, c.yaw, c.mesh.quaternion); c.mesh.quaternion.multiply(q1.setFromAxisAngle(tmp.set(0, 0, 1), rock)); p.y = c.gy + K.foot * Math.cos(rock) + up; }
      else { c.lean = lean; pose.set(swing, tilt, 0, 0); upright(c, c.yaw, c.mesh.quaternion); c.mesh.quaternion.multiply(q1.setFromAxisAngle(tmp.set(0, 0, 1), lean)); p.y = c.gy + K.foot + up; }
      this.finish(c, tilt);
    }
  }
  /** Feet on the table: sound, and prints in the sugar and the dough. */
  stride(c, dt, rate) { const a = Math.sign(Math.sin(c.phase)); c.phase += dt * rate; const b = Math.sign(Math.sin(c.phase)); if (a !== b) { const p = c.mesh.position, s = b * (c.shape === 'deer' ? .020 : .015), x = p.x + Math.cos(c.yaw) * (c.shape === 'deer' ? .004 * b : s) + Math.sin(c.yaw) * (c.shape === 'deer' ? s : 0), z = p.z - Math.sin(c.yaw) * (c.shape === 'deer' ? .004 * b : s) + Math.cos(c.yaw) * (c.shape === 'deer' ? s : 0); this.w.footprint(x, z, c.shape === 'deer' ? .0062 : .0085); if (c.shape === 'deer' || Math.random() < .5) this.w.sound.step(p, c.shape === 'deer' ? 1.3 : .7); } }
  finish(c, tilt) { if (c.face) c.face.rotation.z = c.shape === 'deer' ? c.pose.y : tilt; }
  /** How it takes to your hand. */
  notice(c, near, dt) {
    const w = this.w, p = c.mesh.position; c.shy = Math.max(0, (c.shy || 0) - dt); if (['hop', 'ride', 'fly', 'inside'].includes(c.s)) return;
    if (this.waved > 1.4 && c.shape === 'person' && c.s !== 'wave' && !c.exit && c.shy <= 0) { c.shy = 3; this.set(c, 'wave', { next: rnd(1.8, 2.8) }); w.sound.voice('hey', c.pitch, p); return; }
    if (near.d < .032 && c.shy <= 0 && !near.h.held) { c.shy = 1.6; if (c.shape === 'person') { this.set(c, 'giggle'); w.sound.voice('giggle', c.pitch, p); } else { w.sound.jingle(p, 2); this.think(c); } w.buzz(near.h, .3, 30); return; }
    if (near.d < .10 && near.h.v.length() > .9 && c.shy <= 0 && !near.h.held) { c.shy = 1.5; const a = Math.atan2(p.x - near.h.tip.x, p.z - near.h.tip.z); const to = this.spot(c, p.x + Math.sin(a) * .12, p.z + Math.cos(a) * .12, .12); this.hop(c, to, .05, 'idle'); if (c.shape === 'person') w.sound.voice('eek', c.pitch, p); else w.sound.jingle(p, 3); return; }
    if (near.d < .13 && c.s === 'walk' && !c.exit && c.shape === 'person' && !near.h.held && c.shy <= 0 && Math.random() < dt * 2) this.set(c, 'idle', { next: 1.5 });
  }
}
export { bend };
