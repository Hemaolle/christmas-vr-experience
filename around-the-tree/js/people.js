// The woolly little guests, the fox and the snowman.
import * as THREE from 'three';
import { Builder } from '../../js/kit.js';
import { clay, solid } from './world.js';
import { WOOL, SKIN, shade, paintSweater } from './look.js';

const mat = (color, rough = .85) => new THREE.MeshStandardMaterial({ color, roughness: rough }), clayMat = clay();
const PROFILE = [[.30, .34], [.365, .40], [.40, .52], [.405, .64], [.385, .77], [.335, .90], [.26, 1.00], [.18, 1.05]].map(p => new THREE.Vector2(...p));
const G = {
  body: (() => { const g = new THREE.LatheGeometry(PROFILE, 32), uv = g.attributes.uv; const L = [0]; for (let i = 1; i < PROFILE.length; i++) L.push(L[i - 1] + PROFILE[i].distanceTo(PROFILE[i - 1])); for (let i = 0; i < uv.count; i++) uv.setY(i, L[i % PROFILE.length] / L.at(-1)); return g; })(),
  under: new THREE.CircleGeometry(.30, 24).rotateX(Math.PI / 2).translate(0, .345, 0), head: new THREE.SphereGeometry(.29, 28, 20), arm: new THREE.CapsuleGeometry(.092, .22, 5, 12).translate(0, -.13, 0), mitt: new THREE.SphereGeometry(.115, 14, 10).translate(0, -.32, 0), thumb: new THREE.SphereGeometry(.05, 8, 6).translate(.07, -.28, .05),
  leg: new THREE.CapsuleGeometry(.095, .16, 4, 10).translate(0, -.12, 0), boot: new THREE.SphereGeometry(.135, 14, 10).scale(1, .72, 1.3).translate(0, -.27, .045),
  hat: new THREE.SphereGeometry(.315, 28, 14, 0, Math.PI * 2, 0, Math.PI * .48).scale(1, 1.12, 1), brim: new THREE.TorusGeometry(.295, .068, 10, 30).rotateX(Math.PI / 2), pom: new THREE.IcosahedronGeometry(.115, 2),
};
const FACE = (() => { const b = new Builder(); for (const s of [-1, 1]) { b.ball(.036, '#1c1412', { at: [s * .105, .01, .268], scale: [1, 1.3, .6] }, 12, 10); b.ball(.011, '#ffffff', { at: [s * .105 + .012, .028, .290], glow: .5 }, 6, 5); b.ball(.055, '#e8807a', { at: [s * .175, -.062, .222], scale: [1, .7, .35], rot: [0, s * .6, 0] }, 10, 8); } b.torus(.055, .011, '#5a2420', { at: [0, -.072, .272], rot: [.15, 0, Math.PI + .55] }, 14, 5, Math.PI - 1.1); return b.geometry(); })();
const wool = (b, pts, r, c) => { for (const [x, y, z, s = 1] of pts) b.ball(r * s, c, { at: [x, y, z] }, 9, 7); };
const EXTRA = [null,
  () => { const b = new Builder(); wool(b, [[-.2, -.10, .19], [-.13, -.17, .22], [0, -.19, .24, 1.15], [.13, -.17, .22], [.2, -.10, .19], [-.08, -.27, .21], [.08, -.27, .21], [0, -.34, .20, .9]], .085, '#eee6da'); wool(b, [[-.06, -.085, .285, .55], [.06, -.085, .285, .55]], .085, '#fff8ec'); return b; },
  () => { const b = new Builder(); for (const s of [-1, 1]) { wool(b, [[s * .27, -.08, .06], [s * .30, -.18, .09], [s * .31, -.28, .11, .95], [s * .31, -.37, .12, .85]], .068, '#a8622c'); b.ball(.04, '#e2382f', { at: [s * .31, -.43, .12] }, 8, 6); wool(b, [[s * .31, -.49, .12, .8]], .055, '#a8622c'); } return b; },
  () => { const b = new Builder(); for (const s of [-1, 1]) b.torus(.082, .014, '#2b2226', { at: [s * .105, .01, .295] }, 20, 6); b.box(.05, .014, .014, '#2b2226', { at: [0, .02, .305] }); return b; },
  () => { const b = new Builder(); for (const s of [-1, 1]) { b.ball(.055, '#5a3522', { at: [s * .05, -.045, .285], scale: [1.35, .65, .6], rot: [0, 0, s * -.25] }, 10, 7); b.ball(.03, '#5a3522', { at: [s * .125, -.03, .262], scale: [1.4, .7, .7], rot: [0, 0, s * .5] }, 8, 6); } return b; }, null].map(f => f && f().geometry());
for (const g of [FACE, ...EXTRA]) if (g) { g.setAttribute('color', g.attributes.aCol); g.deleteAttribute('aCol'); }

export class Person {
  constructor(look) {
    const g = this.group = new THREE.Group(), body = this.body = new THREE.Group(); g.add(body); this.canvas = document.createElement('canvas'); this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.wrapS = THREE.RepeatWrapping; this.tex.anisotropy = 8; this.tex.offset.x = 4.5 / 30;
    this.m = { sweater: new THREE.MeshStandardMaterial({ map: this.tex, roughness: .95 }), base: mat('#fff'), ink: mat('#fff'), skin: mat('#fff', .7), dark: mat('#3b3340'), boot: mat('#5d3a26'), pom: mat('#fff') };
    const add = (geo, m, parent = body) => { const x = new THREE.Mesh(geo, m); x.castShadow = x.receiveShadow = true; parent.add(x); return x; }, at = (x, y, z, parent = body) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
    add(G.body, this.m.sweater); add(G.under, this.m.dark); this.head = at(0, 1.27, 0); add(G.head, this.m.skin, this.head); this.face = add(FACE, clayMat, this.head); this.face.castShadow = false; this.hat = at(0, .075, -.015, this.head); this.hat.rotation.x = -.10; add(G.hat, this.m.ink, this.hat); add(G.brim, this.m.base, this.hat); this.pom = add(G.pom, this.m.pom, this.hat); this.pom.position.y = .41;
    this.arms = [-1, 1].map(s => { const a = at(s * .345, .90, 0); add(G.arm, this.m.base, a); add(G.mitt, this.m.ink, a); add(G.thumb, this.m.ink, a).scale.x = -s; return a; }); this.legs = [-1, 1].map(s => { const l = at(s * .15, .38, 0); add(G.leg, this.m.dark, l); add(G.boot, this.m.boot, l); return l; });
    this.cap = add(new THREE.SphereGeometry(.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f6f9ff', 1), this.hat); this.cap.position.y = .27; this.cap.visible = false; this.hold = at(0, .98, .52); this.scarf = add(new THREE.TorusGeometry(.215, .075, 10, 24).rotateX(Math.PI / 2), this.m.ink); this.scarf.position.y = 1.04; this.tail = add(new THREE.BoxGeometry(.13, .34, .06), this.m.ink); this.tail.position.set(.14, .86, .36); this.tail.rotation.x = -.12;
    this.phase = Math.random() * 6; this.blink = 2; this.wear(look);
  }
  wear(l) {
    this.look = l; paintSweater(this.canvas, l); this.tex.dispose(); this.tex.needsUpdate = true; this.m.base.color.set(WOOL[l.base]); this.m.ink.color.set(WOOL[l.ink]); this.m.pom.color.set(shade(WOOL[l.base], .35)); this.m.skin.color.set(SKIN[l.skin]); this.m.skin.emissive.set(SKIN[l.skin]); this.m.skin.emissiveIntensity = .16;
    if (this.extra) this.head.remove(this.extra); this.extra = null; if (EXTRA[l.extra]) { this.extra = new THREE.Mesh(EXTRA[l.extra], clayMat); this.extra.castShadow = true; this.head.add(this.extra); } this.scarf.visible = this.tail.visible = l.extra === 5;
  }
  /** s: speed 0..1, holding, aim, pose, stun, sleep, joy */
  pose(dt, t, s) {
    const k = Math.min(1, dt * 14), run = s.speed, w = this.phase += dt * (5 + 9 * run) * (run > .05 ? 1 : 0), sw = Math.sin(w) * run, L = this.arms[0].rotation, R = this.arms[1].rotation; let lx = -sw * .9, rx = sw * .9, lz = -.28, rz = .28, bob = Math.abs(Math.cos(w)) * .07 * run, lean = run * .13, roll = Math.sin(w) * .05 * run, nod = 0, sit = 0;
    if (s.holding) { lx = rx = -1.35; lz = .18; rz = -.18; } if (s.lift) { lx = rx = -2.75; lz = -.1; rz = .1; } if (s.push) { lx = rx = -1.4; lean += .2; }
    if (s.throwT > 0) { rx = -2.7 + (1 - s.throwT) * 3.2; rz = .1; } if (s.hands) { lz = -1.35 + Math.sin(t * 3) * .1; rz = 1.35 - Math.sin(t * 3) * .1; lx = rx = 0; bob += Math.abs(Math.sin(t * 5 + this.phase * 0)) * .06; }
    const p = s.pose || 0; if (p && run < .1) { if (p === 1) { rx = -2.8; rz = .35 + Math.sin(t * 9) * .25; } if (p === 2) { lx = rx = -2.9; lz = -.45; rz = .45; bob += Math.abs(Math.sin(t * 7)) * .16; } if (p === 3) { lz = -.95; rz = .95; lx = rx = .35; lean -= .06; roll = .08; } if (p === 4) { lz = -1.5; rz = 1.5; roll = Math.sin(t * 6) * .16; bob += .03; } if (p === 5) { lx = rx = -2.35; lz = .55; rz = -.55; nod = .1; } }
    if (s.stun > 0) { roll = Math.sin(t * 26) * .15 * s.stun; lean = -.35 * s.stun; lz = -1; rz = 1; } if (s.sleep) { sit = 1; lean = .16; nod = .45; lz = -.1; rz = .1; lx = rx = -.4; bob = Math.sin(t * 1.4) * .012; }
    const to = (o, a, v) => o[a] += (v - o[a]) * k; to(L, 'x', lx); to(L, 'z', lz); to(R, 'x', rx); to(R, 'z', rz); this.legs[0].rotation.x = sit ? -1.45 : sw * .85; this.legs[1].rotation.x = sit ? -1.45 : -sw * .85; to(this.body.position, 'y', bob - sit * .24); to(this.body.rotation, 'x', lean); to(this.body.rotation, 'z', roll); to(this.head.rotation, 'x', nod - lean * .5);
    this.head.rotation.z = Math.sin(t * .9 + this.phase * .01 + this.blink) * .04; this.pom.position.x = -roll * .35; this.blink -= dt; if (this.blink < 0) this.blink = 1.5 + Math.random() * 4; this.face.scale.y = s.sleep || this.blink < .12 ? .35 : 1; this.cap.visible = s.snow > 0; this.cap.scale.setScalar(Math.min(1, s.snow));
  }
  dispose() { this.tex.dispose(); for (const m of Object.values(this.m)) m.dispose(); }
}

export class Fox {
  constructor() {
    const g = this.group = new THREE.Group(), O = '#d9702c', W = '#f7ead8', K = '#2c1d1a', b = new Builder(); b.ball(.23, O, { at: [0, .42, 0], scale: [.82, .86, 1.55], paint: (v, n, c) => { if (n.y < -.45) c.set(W); } }, 18, 14); b.ball(.15, W, { at: [0, .40, .24], scale: [.9, 1.05, .8] }); this.body = solid(b); g.add(this.body);
    const h = new Builder(); h.ball(.185, O, { scale: [1.05, .92, 1] }, 18, 14); h.ball(.11, W, { at: [0, -.055, .11], scale: [1.15, .75, 1] }); h.add(new THREE.ConeGeometry(.085, .22, 14), O, { at: [0, -.03, .225], rot: [Math.PI / 2, 0, 0] }); h.ball(.03, K, { at: [0, -.025, .33] }); for (const s of [-1, 1]) { h.add(new THREE.ConeGeometry(.075, .19, 4), O, { at: [s * .11, .19, -.02], rot: [0, .5, -s * .2] }).add(new THREE.ConeGeometry(.04, .10, 4), K, { at: [s * .118, .245, -.015], rot: [0, .5, -s * .2] }); h.ball(.024, K, { at: [s * .08, .04, .155] }, 8, 6).ball(.007, '#fff', { at: [s * .08 + .008, .05, .176], glow: .6 }, 5, 4); } this.head = solid(h); this.head.position.set(0, .60, .40); g.add(this.head);
    const t = new Builder(); t.ball(.13, O, { at: [0, .02, -.24], scale: [1, 1, 2.1], paint: (v, n, c) => { if (v.z < -.07) c.set(W); } }, 14, 12); this.tail = solid(t); this.tail.position.set(0, .46, -.30); g.add(this.tail); this.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const l = new Builder(); l.cyl(.042, .035, .32, K, { at: [0, -.15, 0] }, 8); const m = solid(l); m.position.set(x * .10, .32, z * .22); g.add(m); return m; });
    this.x = 11; this.z = -3; this.yaw = 0; this.wait = 6; this.happy = 0; this.goal = null; this.ph = 0;
  }
  update(dt, t, yard) {
    this.happy = Math.max(0, this.happy - dt); let v = 0; if (this.happy <= 0) { if (this.goal) { const dx = this.goal.x - this.x, dz = this.goal.z - this.z, d = Math.hypot(dx, dz); if (d < .15 || (this.stuck += dt) > 9) { this.goal = null; this.wait = 2 + Math.random() * 6; } else { v = 1.7; const want = Math.atan2(dx, dz); this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 5); this.x += Math.sin(this.yaw) * v * dt; this.z += Math.cos(this.yaw) * v * dt; yard(this, .35); } } else if ((this.wait -= dt) < 0) { this.goal = { x: (Math.random() - .5) * 14, z: -3.4 + Math.random() * 6.5 }; this.stuck = 0; } }
    this.ph += dt * v * 7; const s = Math.sin(this.ph) * (v ? .6 : 0); this.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? s : -s; }); this.tail.rotation.y = Math.sin(t * (this.happy ? 14 : 2)) * (this.happy ? .7 : .25); this.tail.rotation.x = .35; this.head.rotation.z = this.happy ? Math.sin(t * 5) * .25 : Math.sin(t * .8) * .06; this.head.rotation.x = v ? .1 : Math.sin(t * .5) * .1; this.group.position.set(this.x, this.happy ? Math.abs(Math.sin(t * 8)) * .10 : 0, this.z); this.group.rotation.y = this.yaw;
  }
}

/** The snow friend grows out of the snow people roll to him, then gets his things, then wakes up. */
export class Snowman {
  constructor(at) {
    this.group = new THREE.Group(); this.group.position.set(at.x, 0, at.z); this.at = at; const s = new THREE.MeshStandardMaterial({ color: '#f3f7ff', roughness: 1 }), part = (r, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), s); m.castShadow = m.receiveShadow = true; m.scale.setScalar(.001); m.userData = { y, r }; this.group.add(m); return m; }; this.parts = [part(.82, .66), part(.60, 1.66), part(.43, 2.42)]; this.head = this.parts[2]; this.k = this.shown = 0; this.alive = 0; this.hop = 0; this.next = 6;
    const make = f => { const b = new Builder(); f(b); const m = solid(b); m.visible = false; this.head.add(m); return m; };
    this.things = { nose: make(b => carrot(b.push(0, .0, .40)).pop()), hat: make(b => topHat(b.push(0, .34, -.02, -.1)).pop()), scarf: make(b => { b.torus(.34, .10, '#c8382f', { at: [0, -.38, 0], rot: [Math.PI / 2, 0, 0] }).box(.20, .52, .09, '#c8382f', { at: [.20, -.66, .40], rot: [-.22, 0, .1] }).box(.21, .09, .10, '#f2eadb', { at: [.19, -.80, .44], rot: [-.22, 0, .1] }); }) };
    this.eyes = make(b => { for (const x of [-1, 1]) b.ball(.052, '#1b1719', { at: [x * .14, .11, .385] }, 10, 8); for (let i = 0; i < 5; i++) { const a = (i - 2) * .32; b.ball(.026, '#1b1719', { at: [Math.sin(a) * .24, -.14 - Math.cos(a) * .06 + .02, .385 - Math.abs(a) * .05] }, 8, 6); } }); const arms = new Builder(); for (const x of [-1, 1]) arms.tube([[x * .5, 1.72, 0], [x * .95, 1.95, .1], [x * 1.25, 2.3, .12]], .035, '#5a3a26', {}, 8, 6).tube([[x * 1.02, 2.02, .1], [x * 1.3, 2.02, .16]], .024, '#5a3a26', {}, 4, 5); this.arms = solid(arms); this.arms.visible = false; this.group.add(this.arms); const bt = new Builder(); for (const y of [1.45, 1.68, 1.9]) bt.ball(.045, '#1b1719', { at: [0, y, .555 - Math.abs(y - 1.66) * .22] }, 8, 6); this.buttons = solid(bt); this.buttons.visible = false; this.group.add(this.buttons);
  }
  give(k) { this.things[k].visible = true; }
  wake() { this.alive = 1; this.hop = 1; this.eyes.visible = this.arms.visible = this.buttons.visible = true; }
  update(dt, t) { this.shown += (this.k - this.shown) * Math.min(1, dt * 4); this.hop = Math.max(0, this.hop - dt * .8); this.parts.forEach((p, i) => { const k = Math.max(0, Math.min(1, this.shown * 3 - i)), s = Math.max(.001, Math.cbrt(k)); p.scale.setScalar(s); p.position.y = i === 0 ? p.userData.y * s : p.userData.y - p.userData.r * (1 - s) * .9; p.visible = k > .001; }); if (this.alive) { this.group.position.y = Math.abs(Math.sin(t * 7)) * .35 * this.hop; this.group.rotation.z = Math.sin(t * 1.5) * .03 + Math.sin(t * 7) * .08 * this.hop; this.head.rotation.y = Math.sin(t * .6) * .5; } }
}
export function carrot(b) { b.add(new THREE.ConeGeometry(.072, .46, 12), '#ee7a24', { at: [0, 0, .2], rot: [Math.PI / 2, 0, 0] }); return b; }
export function topHat(b) { b.cyl(.42, .42, .05, '#26222c', {}, 26).cyl(.29, .27, .44, '#26222c', { at: [0, .24, 0] }, 26).cyl(.285, .28, .10, '#c8382f', { at: [0, .08, 0] }, 26); return b; }
export function thing(kind) { const b = new Builder(); if (kind === 'nose') carrot(b.push(0, .1, -.2, 0, 0, 0, 1.5)).pop(); if (kind === 'hat') topHat(b.push(0, .05, 0)).pop(); if (kind === 'scarf') { for (let i = 0; i < 3; i++) b.torus(.24 - i * .02, .075, i % 2 ? '#f2eadb' : '#c8382f', { at: [0, .08 + i * .11, 0], rot: [Math.PI / 2, 0, 0] }, 20, 8); } return solid(b); }
export function log(big) { const b = new Builder(), L = big ? 2.5 : .95, r = big ? .24 : .125; b.cyl(r, r, L, '#6d452b', { rot: [0, 0, Math.PI / 2] }, 12); for (const s of [-1, 1]) b.cyl(r * .86, r * .86, .015, '#d8a86c', { at: [s * L / 2, 0, 0], rot: [0, 0, Math.PI / 2] }, 12).cyl(r * .45, r * .45, .02, '#b98247', { at: [s * L / 2, 0, 0], rot: [0, 0, Math.PI / 2] }, 12); b.box(L * .8, .03, r * .9, '#f4f8ff', { at: [0, r * .97, 0] }); if (big) b.torus(r + .02, .04, '#c8382f', { rot: [0, Math.PI / 2, 0] }).ball(.09, '#c8382f', { at: [.09, r + .06, 0], scale: [1.3, .7, 1] }).ball(.09, '#c8382f', { at: [-.09, r + .06, 0], scale: [1.3, .7, 1] }); return solid(b); }
