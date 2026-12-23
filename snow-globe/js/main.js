// The Valley in the Glass. The globe on the stump holds the valley you are standing in, and the
// valley stands in a globe of its own. One rule covers everything: a thing you hold is drawn three
// times, 60 times smaller and 60 times bigger, and letting go inside the glass moves it one world down.
import * as THREE from 'three';
import { U, LIT, paint, setDusk, skyDome, glassMaterial, outerGlass, snowfall, chimneySmoke, bursts } from './paint.js';
import { R, K, GLOBE, GLASS, TREE, CRAG, POND, SLEIGH, RIVER, HOMES, SOLID, STUMP, riverX, riverSide, height, surface, ss, random, paintGround, frostTexture, landGeometry, riverGeometry, pondGeometry } from './land.js';
import * as models from './models.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, test = new URLSearchParams(location.search).has('test');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0); $('#stage').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 3600), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const inXR = () => renderer.xr.isPresenting, UP = V(0, 1, 0), rnd = random(21), sound = new Sound();

// ---------- three worlds ----------
const small = new THREE.Group(), life = new THREE.Group(), giant = new THREE.Group(), worlds = [small, life, giant]; scene.add(...worlds);
small.position.copy(GLOBE); small.scale.setScalar(1 / K); giant.position.copy(GLOBE).multiplyScalar(-K); giant.scale.setScalar(K);
const toSmall = (p, o = V()) => o.copy(p).divideScalar(K).add(GLOBE), toLife = (p, o = V()) => o.copy(p).sub(GLOBE).multiplyScalar(K);
const inGlass = p => p.y > GLOBE.y - .04 && Math.hypot(p.x, p.y - GLOBE.y - GLASS.y, p.z) < GLASS.r + .004;
const felt = paint(), landMat = paint('LAND'), waterMat = paint('WATER'), iceMat = paint('ICE');

/** One object, present in all three worlds. */
class Thing {
  constructor(geo, mats = felt, shown = [1, 1, 1]) { this.position = V(); this.quaternion = new THREE.Quaternion(); this.scale = 1; this.visible = true; this.shown = shown; this.m = worlds.map((w, i) => { if (!shown[i]) return null; const m = geo.isInstanced ? geo.make(mats[i]) : new THREE.Mesh(geo, mats[i]); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = i - 3; w.add(m); return m; }); }
  apply() { mat.compose(this.position, this.quaternion, scl.setScalar(this.scale)); this.m.forEach(m => { if (!m) return; m.visible = this.visible; if (m.visible) { m.matrix.copy(mat); m.matrixWorldNeedsUpdate = true; } }); }
}
const mat = new THREE.Matrix4(), scl = V(), t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion();

const ground = paintGround(); U.uMap.value = ground.map; U.uShade.value = ground.shade;
const sweptN = 64, swept = new THREE.DataTexture(new Uint8Array(sweptN * sweptN), sweptN, sweptN, THREE.RedFormat); swept.magFilter = swept.minFilter = THREE.LinearFilter; swept.needsUpdate = true; U.uSwept.value = swept;
const built = models.valley(), still = [new Thing(built.geometry, paint('STILL')), new Thing(landGeometry(), landMat), new Thing(riverGeometry(), waterMat), new Thing(pondGeometry(), iceMat)]; still.forEach(t => t.apply());
HOMES.forEach((h, i) => U.uHomes.value[i].set(h.x, h.z, 1)); U.uHomes.value[7].set(TREE.x, TREE.z, 1.3);
small.add(new THREE.Mesh(models.hintOfValley(), felt[0]));
scene.add(skyDome()); { const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, y = .1 + .9 * rnd(), r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 2900, y * 2900, Math.sin(a) * r * 2900], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); var stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })); stars.frustumCulled = false; scene.add(stars); }
const glassMat = glassMaterial(), glass = new THREE.Mesh(new THREE.SphereGeometry(GLASS.r, 48, 32, 0, Math.PI * 2, 0, Math.PI - Math.acos(GLASS.y / GLASS.r)), glassMat); glass.position.copy(GLOBE); glass.position.y += GLASS.y; glass.renderOrder = 6; scene.add(glass);
small.add(glass.clone());
const frost = frostTexture(); life.add(outerGlass(glass.geometry, GLASS, K, frost, 1)); { const g = outerGlass(glass.geometry, GLASS, 1, frost, .3); g.position.add(GLOBE); g.renderOrder = 5; scene.add(g); } // the glass around you, and the same frost and window light on the little one

const flakes = snowfall(1500, R, 33, rnd), smoke = chimneySmoke(built.tops), puffs = bursts(900, rnd); for (const d of [flakes, smoke, puffs]) { life.add(d.make(1, 1.4)); small.add(d.make(1 / K, d === flakes ? 1.3 : .6)); }

// ---------- hands and you ----------
const MINE = '#2f7f86', THEIRS = '#b8323a';
function makeMitten(colour, s, mine = 1) { const g = models.mitten(colour, s); return { s, palm: new Thing(g.palm), thumb: new Thing(g.thumb), arm: new Thing(models.sleeve(colour), felt, [1, 1 - mine, 1]), pinch: 0 }; }
function poseMitten(m, p, q, scale, shoulder) { // p is the point between thumb and finger
  const open = 1 - m.pinch, back = t1.set(0, .012, .112).multiplyScalar(scale).applyQuaternion(q).add(p); m.palm.position.copy(back); m.palm.quaternion.copy(q); m.palm.scale = scale;
  m.thumb.position.copy(t2.set(m.s * .030, -.012, -.022).multiplyScalar(scale).applyQuaternion(q).add(back)); m.thumb.quaternion.copy(q).multiply(q1.setFromEuler(new THREE.Euler(-.12 - .1 * open, -m.s * (.05 + .75 * open), 0))); m.thumb.scale = scale;
  if (shoulder) { const w = t2.set(0, 0, .045).multiplyScalar(scale).applyQuaternion(q).add(back), d = t3.copy(shoulder).sub(w), len = d.length(); mat.compose(w, q1.setFromUnitVectors(UP, d.normalize()), scl.set(scale, len, scale)); for (const a of m.arm.m) if (a) { a.visible = m.palm.visible; a.matrix.copy(mat); a.matrixWorldNeedsUpdate = true; } }
  m.thumb.visible = m.palm.visible; m.palm.apply(); m.thumb.apply();
}
const hands = [-1, 1].map(s => ({ s: -s, m: makeMitten(MINE, -s), tip: V(0, -9, 0), was: V(), quat: new THREE.Quaternion(), on: false, held: null, near: null, dipped: false, speed: 0, src: null }));
const doll = models.you(MINE), me = { kind: 'you', body: new Thing(doll.body, felt, [1, 0, 1]), head: new Thing(doll.head, felt, [1, 0, 1]), position: V(), scale: 1, held: false };

// ---------- things to pick up ----------
const items = [], ringY = GLOBE.y - .025, ring = (deg, r = .562) => V(Math.sin(deg * Math.PI / 180) * r, ringY, Math.cos(deg * Math.PI / 180) * r);
function item(name, geo, deg, o = {}) { const t = new Thing(geo); return Object.assign(t, { kind: 'item', name, home: ring(deg), homeYaw: (o.yaw ?? 0) + deg * Math.PI / 180, inside: false, held: null, vy: 0, resting: true, r: .03, mid: .02, sink: .06, big: 2, ...o }); }
for (const [n, d, o] of [['log', 0, { yaw: Math.PI / 2, r: .02, mid: .008, half: .095, big: 6, sink: .55 }], ['candle', 34, { mid: .055, big: 1.4, half: 0 }], ['star', -31, { mid: .021, big: 1.5 }], ['duck', 62, { yaw: 2.6, big: 1.4 }], ['gingerbread', -56, { mid: .036, big: 1.6 }], ['cane', 92, { mid: .045 }], ['bauble', -84, { mid: .017 }], ['cone', 118, { mid: .022 }]]) items.push(item(n, models.things[n](), d, o));
const byName = Object.fromEntries(items.map(i => [i.name, i])); for (const i of items) { i.position.copy(i.home); i.quaternion.setFromAxisAngle(UP, i.homeYaw); }
function makePresent(name, c, r, deg) { const g = models.present(c, r), p = item(name, g.box, deg, { mid: .025, big: 2, sink: .05 }); p.lid = Object.assign(new Thing(g.lid), { kind: 'lid' }); p.open = 0; p.visible = false; p.position.copy(p.home); p.quaternion.setFromAxisAngle(UP, p.homeYaw); items.push(p); return p; }
const gift = makePresent('gift', '#2f7f86', '#f3ead8', 14), reply = makePresent('reply', '#b8323a', '#f0c45c', 180); gift.home.copy(ring(0)); gift.position.copy(gift.home);
const deer = Object.assign(new Thing(models.reindeer()), { kind: 'deer', name: 'deer', inside: true, held: null, vy: 0, mid: 1.4, r: 2, big: 1.6, scale: 1, yaw: 2.2, look: 0 }); deer.position.set(CRAG.x + .2, height(CRAG.x + .2, CRAG.z), CRAG.z);

const COATS = ['#3f6fb0', '#d08a2c', '#b5483a', '#6d9a55', '#8a4d86', '#d9b23c', '#cf7f8e', '#4b8d86'];
const crowdGeo = models.folk(), crowdAt = new THREE.InstancedBufferAttribute(new Float32Array(8 * 16), 16), crowdCol = new THREE.InstancedBufferAttribute(new Float32Array(8 * 3), 3); COATS.forEach((c, i) => { const k = new THREE.Color(c); crowdCol.setXYZ(i, k.r, k.g, k.b); });
const crowd = new Thing({ isInstanced: true, make: m => { const i = new THREE.InstancedMesh(crowdGeo, m, 8); i.instanceMatrix = crowdAt; i.instanceColor = crowdCol; return i; } }); crowd.apply();
const POST = 0, folk = [[16.2, -2.2, -1.6], [-7.4, 6.2, -1.2], [-6.9, 7.6, -1.3], [-7.6, 9.4, -1.6], [6.4, 10.6, .8], [-3.4, -10.2, -.6], [-4.8, -9.4, -.1], [4, -3.6, 2.5]].map(([x, z, yaw], i) => ({ kind: 'folk', name: 'folk' + i, i, position: V(x, height(x, z), z), quaternion: new THREE.Quaternion(), yaw, scale: 1, path: [], hop: 0, hopV: 0, held: null, inside: true, vy: 0, mid: .8, r: 1, big: .6, phase: rnd() * 6, look: 0, skate: false }));

// ---------- the five wishes ----------
const done = { log: false, candle: false, deer: false, pond: false, star: false }, lit = HOMES.map(() => false), order = ['log', 'candle', 'deer', 'pond', 'star'];
let time = 0, dusk = 0, storm = 0, ending = -1, giftDown = false, brush = 0, brushed = 0, bridge = null, treeLight = 0, said = -9, started = false;
const count = () => order.filter(k => done[k]).length;
const panOf = p => { const d = t1.copy(p).sub(eye); d.y = 0; d.normalize(); return d.x * Math.cos(yaw()) - d.z * Math.sin(yaw()); };
function wish(k) { if (done[k]) return; done[k] = true; sound.shimmer(); cheer(); for (const h of hands) buzz(h, .5, 120); if (count() === 5) setTimeout(() => { gift.visible = true; puffs.spark(t1.copy(gift.home), .12, 40); sound.shimmer(); }, test ? 50 : 3500); }
function cheer(near) { let n = 0; for (const f of folk) if (!f.held && (!near || Math.hypot(f.position.x - near.x, f.position.z - near.z) < 9)) { f.hopV = 3 + rnd() * 1.5; if (n++ < 3) setTimeout(() => sound.voice(panOf(f.position), 1), rnd() * 500); } }

const NEAR = .74, BACK = 1.15, stand = () => inXR() ? NEAR : BACK; // how far from the middle of the globe you stand: in a headset, close enough to reach without a step
const eye = V(0, 1.6, BACK), look = { yaw: 0, pitch: -.62 }, headQ = new THREE.Quaternion(), fwd = V(); const yaw = () => Math.atan2(-fwd.x, -fwd.z);
function level(t, y) { t.quaternion.setFromAxisAngle(UP, y); } const yawOf = q => { t3.set(0, 0, -1).applyQuaternion(q); if (Math.hypot(t3.x, t3.z) < .2) t3.set(0, 1, 0).applyQuaternion(q); return Math.atan2(-t3.x, -t3.z); };

/** Where a big thing may come down: on land inside the glass, never on top of you or the stump. */
function clearOf(p, r) { let d = Math.hypot(p.x, p.z); const max = 25 - Math.min(r, 3); if (d > max) { p.x *= max / d; p.z *= max / d; } for (const o of [{ x: 0, z: 0, r: 1 }, { x: eye.x, z: eye.z, r: 1.3 }]) { d = Math.hypot(p.x - o.x, p.z - o.z); if (d < r + o.r) { const a = d > .01 ? Math.atan2(p.z - o.z, p.x - o.x) : -1.57; p.x = o.x + Math.cos(a) * (r + o.r); p.z = o.z + Math.sin(a) * (r + o.r); } } return p; }
const drySide = (x, z) => { const s = riverSide(x, z); if (Math.abs(s) < 3 && !onBridge(x, z)) x = riverX(z) + (s < 0 ? -3.4 : 3.4); return x; };
function onBridge(x, z) { if (!bridge) return false; const dx = x - bridge.x, dz = z - bridge.z, a = dx * bridge.ux + dz * bridge.uz, b = -dx * bridge.uz + dz * bridge.ux; return Math.abs(a) < 5.7 && Math.abs(b) < .85; }
const footing = (x, z) => onBridge(x, z) ? Math.max(bridge.y, surface(x, z)) : surface(x, z);

// ---------- picking up and letting go ----------
const centre = (o, v = V()) => o === me ? toSmall(t2.copy(me.position).setY(me.position.y + .8), v) : (v.set(0, o.mid * o.scale, 0).applyQuaternion(o.quaternion).add(o.position), o.inside && !o.held ? toSmall(v, v) : v);
function reach(o, p) { const c = centre(o, t3); if (o.half) { t2.set(0, 0, 1).applyQuaternion(o.quaternion); const a = clamp(t1.copy(p).sub(c).dot(t2), -o.half, o.half); c.addScaledVector(t2, a); } return c.distanceTo(p) - (o.kind === 'item' ? .012 : 0); }
const pickable = () => [...items.filter(i => i.visible && !i.held && !i.taken), ...(deer.held ? [] : [deer]), ...folk.filter(f => !f.held), ...(me.held ? [] : [me])];
function nearest(p, far = .055) { let b = null, d = far; for (const o of pickable()) { const e = reach(o, p) + (o === me ? .008 : o.kind === 'folk' ? .004 : 0); if (e < d) { d = e; b = o; } } return b; }
function grab(h, o) {
  if (!o || h.held) return; h.held = o; o.held = h; sound.pick(); buzz(h, .5, 35); h.m.pinch = 1; if (o === me) return; o.fly = null;
  if (o.inside) { toSmall(o.position, o.position); o.scale /= K; o.inside = false; if (o === byName.log) bridge = null; if (o === byName.star && done.star) { o.placed = false; } }
  h.relQ = h.quat.clone().invert().multiply(o.quaternion); h.relP = o.position.clone().sub(h.tip).applyQuaternion(h.quat.clone().invert()); if (o.kind !== 'item') { h.relP.multiplyScalar(.4); sound.voice(0, 1); if (o === deer) sound.bells(3); } if (o === byName.candle && h.screen) h.relP.set(0, -.02, 0);
}
function release(h) {
  const o = h.held; if (!o) return; h.held = null; o.held = null; const inside = inGlass(o === me ? h.tip : centre(o, V()));
  if (o === me) { if (inside) travel(toLife(h.tip)); return; }
  if (!inside) { if (o.kind === 'item') { const r = Math.hypot(o.position.x, o.position.z); if (r > .49 && r < .64 && Math.abs(o.position.y - ringY) < .12) { const p = o.position.clone(); p.y = ringY; o.fly = { from: o.position.clone(), to: p, q0: o.quaternion.clone(), q1: new THREE.Quaternion().setFromAxisAngle(UP, yawOf(o.quaternion)), t: .6 }; } else sendHome(o); } else { o.back = true; const p = o.last || V(-3, 0, -3); o.fly = { from: o.position.clone(), to: toSmall(p), q0: o.quaternion.clone(), q1: new THREE.Quaternion(), t: 0, enter: p }; } return; }
  toLife(o.position, o.position); o.scale *= K; o.inside = true; o.vy = 0; o.resting = false; o.spin = yawOf(o.quaternion);
  if (o === byName.star && t1.copy(o.position).setY(o.position.y + 1.2).distanceTo(built.treeTop) < 4.2) { o.placed = true; o.resting = true; o.position.copy(built.treeTop).y -= .15; level(o, 0); sound.tap(); sound.shimmer(); puffs.spark(built.treeTop, 3, 60); wish('star'); return; }
  o.placed = false; if (o === byName.log && Math.abs(riverSide(o.position.x, o.position.z)) < 5) { const z = clamp(o.position.z, -19, 19), s = Math.atan(.352 * Math.cos(z * .16)); o.position.x = riverX(z); o.position.z = z; o.spin = Math.PI / 2 - s; if (Math.hypot(o.position.x - eye.x, o.position.z - eye.z) < 7 && Math.abs(riverSide(eye.x, eye.z)) < 6.5 && Math.abs(eye.z - z) < 2.4) o.position.z = z + (eye.z > z ? -3 : 3); return; }
  if (o === deer && Math.hypot(o.position.x - SLEIGH.x, o.position.z - SLEIGH.z) < 7) { o.position.x = SLEIGH.x - 1.45; o.position.z = SLEIGH.z + 2.75; o.spin = -.5 + Math.PI; return; }
  const r = o === byName.log ? 5.8 : o.kind === 'item' ? o.big : .7; if (o.kind === 'item') for (const s of HOMES) push(o.position, { x: s.x, z: s.z, r: 2.9 }, Math.min(o.big, 2)); clearOf(o.position, r); if (o.kind !== 'item') { for (const s of SOLID) push(o.position, s, .5); o.position.x = drySide(o.position.x, o.position.z); } o.stay = o.position.clone();
}
function sendHome(o) { o.fly = { from: o.position.clone(), to: o.home.clone(), q0: o.quaternion.clone(), q1: new THREE.Quaternion().setFromAxisAngle(UP, o.homeYaw), t: 0 }; }
function push(p, s, r) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m && d > .001) { p.x = s.x + dx / d * m; p.z = s.z + dz / d * m; return true; } return false; }

function settle(o, dt) { // falling, landing, or drifting back to the stump
  if (o.fly) { const f = o.fly; f.t = Math.min(1, f.t + dt * 1.6); const k = f.t * f.t * (3 - 2 * f.t); o.position.lerpVectors(f.from, f.to, k).y += Math.sin(k * Math.PI) * .22 * f.from.distanceTo(f.to); o.quaternion.slerpQuaternions(f.q0, f.q1, k); if (f.t >= 1) { o.fly = null; if (f.enter) { o.back = false; o.inside = true; o.scale = 1; o.position.copy(f.enter); o.vy = 0; o.resting = false; o.spin = 0; } else sound.tap(); } return; }
  if (!o.inside || o.resting || o.held) return;
  let floor = footingFor(o); o.vy -= 26 * dt; o.position.y += o.vy * dt; q1.setFromAxisAngle(UP, o.spin || 0); o.quaternion.slerp(q1, 1 - Math.exp(-dt * 5));
  if (o.position.y <= floor) { o.position.y = floor; o.quaternion.copy(q1); o.resting = true; o.yaw = o.spin || 0; landed(o); }
}
function footingFor(o) { const { x, z } = o.position; if (o === byName.log) { t1.set(0, 0, 1).applyAxisAngle(UP, o.spin); let m = -9; for (const a of [-5, -3.4, 0, 3.4, 5]) m = Math.max(m, height(x + t1.x * a, z + t1.z * a)); return m - .62; } return surface(x, z) - (o.kind === 'item' ? o.sink : 0); }
function landed(o) {
  const w = o.kind === 'item' ? clamp(o.big / 3, .4, 1.3) : .12, far = Math.hypot(o.position.x - eye.x, o.position.z - eye.z), near = clamp(1.25 - far / 34, .35, 1); sound.thud(w * near, panOf(o.position)); if (o.kind === 'item') { puffs.snow(o.position, o.big * .9, 46); storm = Math.min(1, storm + .05); for (const h of hands) buzz(h, .9 * near, 160); for (const f of folk) if (!f.held) { const d = f.position.distanceTo(o.position); if (d < 13) f.hopV = 4.5 * (1 - d / 16); if (o !== byName.log) push(f.position, { x: o.position.x, z: o.position.z, r: o.big * .7 }, .5); } } else puffs.snow(o.position, .5, 12);
  if (o === byName.log) { t1.set(0, 0, 1).applyAxisAngle(UP, o.spin); const x = o.position.x, z = o.position.z, a = riverSide(x + t1.x * 5.6, z + t1.z * 5.6), b = riverSide(x - t1.x * 5.6, z - t1.z * 5.6); if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > RIVER.w + .4) { bridge = { x, z, ux: t1.x, uz: t1.z, y: o.position.y + .88 }; const s = a < 0 ? 1 : -1, p = folk[POST]; if (!done.log) p.path = [V(x - t1.x * 6.4 * s, 0, z - t1.z * 6.4 * s), V(x + t1.x * 6.4 * s, 0, z + t1.z * 6.4 * s), V(5.4, 0, -1.6), V(2.6, 0, -3)]; wish('log'); } }
  if (o === deer) { o.last = o.position.clone(); if (Math.hypot(o.position.x - SLEIGH.x, o.position.z - SLEIGH.z) < 4) { sound.bells(10); folk[4].hopV = 4; wish('deer'); } }
  if (o.kind === 'folk') { o.last = o.position.clone(); setTimeout(() => sound.voice(panOf(o.position), 1), 250); }
  if (o === gift && !giftDown) { giftDown = true; ending = 0; }
}

// ---------- travelling and walking ----------
const veil = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), new THREE.MeshBasicMaterial({ color: '#f3f1f7', side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); veil.renderOrder = 50; veil.visible = false; camera.add(veil); let trip = null;
function travel(p, yawTo) { p = p.clone(); const r = Math.hypot(p.x, p.z); if (r > 24.5) { p.x *= 24.5 / r; p.z *= 24.5 / r; } for (const s of SOLID) if (s !== STUMP) push(p, s, .4); push(p, STUMP, stand() - STUMP.r); p.x = drySide(p.x, p.z); trip = { p, t: 0, yawTo }; sound.dip(true); }
function moveTo(x, z) { t1.set(0, 0, 0); if (inXR()) t1.copy(eye).sub(rig.position); rig.position.x = x - t1.x; rig.position.z = z - t1.z; rig.position.y = footing(x, z); eye.x = x; eye.z = z; }
/** Back to the globe. If you are already there, step up to it on the side where you are. */
const home = () => { const near = Math.hypot(eye.x, eye.z) < 2.2, a = near ? Math.atan2(eye.x, eye.z) : 0; if (!near || inXR()) travel(V(Math.sin(a) * stand(), 0, Math.cos(a) * stand()), a); };
let stride = 0;
function walk(dx, dz) {
  const p = V(eye.x + dx, 0, eye.z + dz); for (const s of SOLID) push(p, s, s === STUMP && inXR() ? .6 - STUMP.r : .32); const r = Math.hypot(p.x, p.z); if (r > 25.6) { p.x *= 25.6 / r; p.z *= 25.6 / r; } for (const i of items) if (i.inside && i.resting && !i.placed && i !== byName.log) push(p, { x: i.position.x, z: i.position.z, r: i.big * .62 }, .3);
  const wet = (x, z) => Math.abs(riverSide(x, z)) < RIVER.w + .25 && !onBridge(x, z), h0 = footing(eye.x, eye.z), bad = (x, z) => (wet(x, z) && !wet(eye.x, eye.z)) || (footing(x, z) - h0) > .055 + 1.25 * Math.hypot(x - eye.x, z - eye.z);
  if (bad(p.x, p.z)) { if (!bad(p.x, eye.z)) p.z = eye.z; else if (!bad(eye.x, p.z)) p.x = eye.x; else return; } const d = Math.hypot(p.x - eye.x, p.z - eye.z); rig.position.x += p.x - eye.x; rig.position.z += p.z - eye.z; eye.x = p.x; eye.z = p.z; stride += d; if (stride > .85) { stride = 0; sound.step(onBridge(p.x, p.z) ? .3 : 1); if (onBridge(p.x, p.z)) sound.tap(); }
}

// ---------- the valley's people ----------
function live(dt) {
  const handIn = hands.find(h => h.on && inGlass(h.tip)), look3 = handIn ? toLife(handIn.tip, V()) : null;
  for (const f of folk) {
    if (f.held || f.fly || (!f.resting && f.inside && f.stay && f.position.y > surface(f.position.x, f.position.z) + .05)) { settle(f, dt); f.look += (0 - f.look) * dt * 4; if (!f.held) { compose(f, 0); continue; } compose(f, Math.sin(time * 16 + f.i) * .12); continue; } if (f.stay) { settle(f, dt); if (f.resting) { f.stay = null; if (f.skate) { f.path = []; } else if (ending > 0) gather(f); } }
    let moving = false; if (f.skate && !f.path.length) { const a = time * (.42 + f.i * .07) + f.i * 2.1, r = 1.5 + (f.i % 3) * 1.15, x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r * .9, d = Math.hypot(x - f.position.x, z - f.position.z); const k = Math.min(1, dt * 2.4 / Math.max(.001, d) + (d < .4 ? 1 : 0)); f.position.x += (x - f.position.x) * k; f.position.z += (z - f.position.z) * k; f.position.y = POND.y; turn(f, -a, dt); f.lean = .16; }
    else if (f.path.length) { const g = f.path[0], dx = g.x - f.position.x, dz = g.z - f.position.z, d = Math.hypot(dx, dz), v = 2.1 * dt; if (d < v + .05) f.path.shift(); else { t2.set(f.position.x + dx / d * v, 0, f.position.z + dz / d * v); for (const s of SOLID) push(t2, s, .4); if (Math.hypot(t2.x - f.position.x, t2.z - f.position.z) < v * .2) { t2.x += dz / d * v; t2.z -= dx / d * v; } f.position.x = t2.x; f.position.z = t2.z; moving = true; turn(f, Math.atan2(-dx, -dz), dt); } f.lean = 0; }
    else { f.lean = 0; if (f.face !== undefined) turn(f, f.face, dt); }
    f.hopV -= 14 * dt; f.hop += f.hopV * dt; if (f.hop < 0) { f.hop = 0; f.hopV = 0; } if (!f.hop && rnd() < dt * (storm * 1.5 + (ending > 5 ? .5 : .02))) f.hopV = 2.4; const g = footing(f.position.x, f.position.z); if (!f.skate) f.position.y += (g - f.position.y) * Math.min(1, dt * 12);
    const near = look3 && Math.hypot(look3.x - f.position.x, look3.z - f.position.z) < 6; f.look += (((near ? .42 : 0) + (ending > 3 && ending < 16 ? .4 : 0)) - f.look) * Math.min(1, dt * 5); if (near && time - said > 1.6) { said = time; sound.voice(panOf(f.position)); f.hopV = 2.2; }
    compose(f, moving ? Math.sin(time * 11 + f.phase) * .09 : Math.sin(time * 1.3 + f.phase) * .015, moving ? Math.abs(Math.sin(time * 11 + f.phase)) * .07 : 0);
  }
  crowdAt.needsUpdate = true;
  settle(deer, dt); if (deer.held) { deer.apply(); } else if (deer.resting !== false && !deer.fly) { const k = done.deer ? 0 : Math.sin(time * .5) * .25; deer.quaternion.setFromEuler(new THREE.Euler(Math.max(0, Math.sin(time * 1.7)) * .03, deer.yaw + k, 0)); }
}
const turn = (f, a, dt) => { let d = a - f.yaw; d -= Math.round(d / 6.2832) * 6.2832; f.yaw += d * Math.min(1, dt * 7); };
function compose(f, sway, bob = 0) { if (f.held || f.fly || !f.resting && f.stay) { q1.setFromAxisAngle(t1.set(0, 0, 1), sway); q1.premultiply(f.quaternion); } else { q1.setFromEuler(new THREE.Euler(f.look, f.yaw, sway + (f.lean || 0), 'YXZ')); f.quaternion.setFromAxisAngle(UP, f.yaw); } mat.compose(t2.copy(f.position).setY(f.position.y + (f.hop + bob) * f.scale), q1, scl.setScalar(f.scale)); mat.toArray(crowdAt.array, f.i * 16); }
function gather(f) { const a = (f.i / 8) * 6.283 + .4, r = 4 + (f.i % 2) * .8, g = gift.position, p = V(g.x + Math.cos(a) * r, 0, g.z + Math.sin(a) * r); if (Math.hypot(p.x, p.z) < 2) p.multiplyScalar(2.4 / Math.max(.1, Math.hypot(p.x, p.z))); p.x = drySide(p.x, p.z); const west = riverSide(f.position.x, f.position.z) < 0, w2 = riverSide(p.x, p.z) < 0; f.skate = false; f.path = []; if (west !== w2) { if (!bridge) { f.face = Math.atan2(-(g.x - f.position.x), -(g.z - f.position.z)); return; } const s = riverSide(bridge.x + bridge.ux * 6.4, bridge.z + bridge.uz * 6.4) < 0 === west ? 1 : -1; f.path.push(V(bridge.x + bridge.ux * 6.4 * s, 0, bridge.z + bridge.uz * 6.4 * s), V(bridge.x - bridge.ux * 6.4 * s, 0, bridge.z - bridge.uz * 6.4 * s)); } f.path.push(p); f.face = Math.atan2(p.x - g.x, p.z - g.z); }

function wishes(dt) {
  // a candle flame near a window
  const c = byName.candle; if (c.held) { t1.set(0, .115, 0).applyQuaternion(c.quaternion).add(c.position); if (inGlass(t1)) { toLife(t1, t1); HOMES.forEach((h, i) => { if (!lit[i] && Math.hypot(t1.x - h.x, t1.z - h.z) < (c.held?.screen ? 4.4 : 3.4) && t1.y < height(h.x, h.z) + (c.held?.screen ? 15 : 8.5)) { lit[i] = true; sound.light(panOf(V(h.x, 0, h.z))); buzz(c.held, .6, 60); puffs.spark(built.tops[i], 1.6, 24); if (lit.every(Boolean)) wish('candle'); } }); } }
  lit.forEach((on, i) => { const u = U.uLit.value; u[i] += ((on ? 1 + .06 * Math.sin(time * 7 + i * 2) : 0) - u[i]) * Math.min(1, dt * 2.5); }); treeLight += ((byName.star.placed && !byName.star.held ? 1 : 0) - treeLight) * Math.min(1, dt * 1.2); U.uLit.value[LIT.tree] = treeLight;
  // fingers on the snowed-over pond
  let b = 0; if (brushed < 1) for (const h of hands) { if (!h.on || h.held) continue; const p = toLife(h.tip, V()), x = p.x - POND.x, z = p.z - POND.z; if (Math.hypot(x, z) < POND.r + .6 && p.y < 2.4 && p.y > -4) { const d = h.tip.distanceTo(h.was); if (d > .0004 && !h.skip) { b = Math.min(1, d / dt / .25); wipe(x, z, 1.35); if (rnd() < .4) puffs.snow(t1.set(p.x, POND.y, p.z), .8, 5); if (rnd() < .2) buzz(h, .25, 15); } } }
  brush += (b - brush) * Math.min(1, dt * 9);
}
function wipe(x, z, r) { const w = 2 * (POND.r + .3), d = swept.image.data, k = sweptN / w; for (let j = 0; j < sweptN; j++) for (let i = 0; i < sweptN; i++) { const px = (i + .5) / k - w / 2, pz = (j + .5) / k - w / 2, e = Math.hypot(px - x, pz - z); if (e < r) d[j * sweptN + i] = Math.max(d[j * sweptN + i], 255 * Math.min(1, (r - e) / .5)); } swept.needsUpdate = true; let on = 0, all = 0; for (let j = 0; j < sweptN; j++) for (let i = 0; i < sweptN; i++) { if (Math.hypot((i + .5) / k - w / 2, (j + .5) / k - w / 2) < POND.r - .3) { all++; if (d[j * sweptN + i] > 128) on++; } } brushed = on / all; if (brushed > .72 && !done.pond) { brushed = 1; for (let i = 0; i < d.length; i++) d[i] = 255; for (const i of [1, 2, 3]) { folk[i].skate = true; folk[i].path = [V(POND.x + 3.4, 0, POND.z - 2 + i)]; } wish('pond'); } }

// ---------- the ending: someone is looking after your valley too ----------
const other = makeMitten(THEIRS, 1, 0), otherP = V(), otherQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.15, -.5, 0, 'YXZ')); other.palm.visible = false; other.arm.visible = false; other.arm.apply(); const spot = V();
/** Where the red present comes down: in front of you if there is room for it and for its lid, otherwise the nearest place to that. */
function landing() {
  const a = Math.atan2(fwd.z, fwd.x); let best = [-4.6, 6.4], score = -99;
  for (let i = 0; i < 24; i++) for (const r of [6, 5, 7.5, 9]) { const b = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .27, x = eye.x + Math.cos(a + b) * r, z = eye.z + Math.sin(a + b) * r;
    if (Math.hypot(x, z) > 23 || Math.hypot(x, z) < 4.2 || Math.abs(riverSide(x, z)) < 4.4 || Math.hypot(x - POND.x, z - POND.z) < 6.6 || Math.hypot(x - CRAG.x, z - CRAG.z) < CRAG.r + 1 || !SOLID.every(s => Math.hypot(s.x - x, s.z - z) > s.r + 1.7) || !items.every(o => !o.inside || o.placed || Math.hypot(o.position.x - x, o.position.z - z) > o.big + 2)) continue;
    const room = lidSide({ x, z }, .5).room, k = Math.min(room, 2) * 10 - Math.abs(b) - Math.abs(r - 6) * .3; if (k > score) { score = k; best = [x, z]; } }
  return best;
}
function finish(dt) {
  if (ending < 0) return; const was = ending; ending += dt; const cross = t => was < t && ending >= t;
  if (cross(.4)) { cheer(); folk.forEach(f => { if (!f.held) gather(f); }); }
  if (cross(5)) { sound.rumble(5); storm = 1; for (const h of hands) buzz(h, .5, 900); const best = landing(); spot.set(best[0], surface(...best), best[1]); reply.visible = true; reply.taken = true; reply.inside = true; reply.scale = K; reply.resting = true; other.palm.visible = true; }
  if (ending > 5 && ending < 19) {
    const down = ss(5, 11, ending), up = ss(12.2, 17.5, ending), y = spot.y + 3.3 + 75 * (1 - down) + 85 * up; otherP.set(spot.x + 14 * (1 - down) + 10 * up, y, spot.z + 8 * (1 - down)); other.pinch = 1 - ss(11.2, 12, ending); poseMitten(other, otherP, otherQ, K, t3.copy(otherP).add(V(70, 190, 90)).clone());
    if (ending < 11.2) { reply.position.copy(otherP).y -= 3.1; level(reply, .5); } else { reply.position.copy(spot).y -= .05; if (was < 11.2) { sound.thud(1.2, 0); puffs.snow(spot, 2.6, 60); storm = .5; for (const h of hands) buzz(h, 1, 250); cheer(); } }
  } else if (ending >= 19 && other.palm.visible) { other.palm.visible = false; poseMitten(other, otherP, otherQ, K, otherP); }
  if (ending > 13 && !reply.opening) { const near = Math.hypot(eye.x - spot.x, eye.z - spot.z) < 2.9 || hands.some(h => h.on && !h.screen && h.tip.distanceTo(t1.copy(spot).setY(spot.y + 1.3)) < 2); if (near || ending > 75) openReply(); }
  for (const g of [reply, gift]) if (g.opening) g.open = Math.min(1, g.open + dt * .5);
}
function openReply() { if (reply.opening || ending < 12.5) return; reply.opening = gift.opening = true; for (const g of [reply, gift]) if (!g.open) g.side = lidSide(g.position, yawOf(g.quaternion)).turn; sound.creak(); setTimeout(() => { sound.shimmer(); sound.light(0); puffs.rise(t1.copy(spot).setY(spot.y + 1.6)); cheer(); }, 700); }
/** Of a box's four sides, the one where its lid has most room: away from the globe, from you and from houses. */
function lidSide(p, y) { let best = { room: -99, turn: 0 }; for (let i = 0; i < 4; i++) { const turn = i * Math.PI / 2, a = y + turn, x = p.x + Math.cos(a) * 2.1, z = p.z - Math.sin(a) * 2.1; let room = Math.min(Math.hypot(x, z) - .7, Math.hypot(x - eye.x, z - eye.z) - .3); for (const s of SOLID) if (s !== STUMP) room = Math.min(room, Math.hypot(x - s.x, z - s.z) - s.r + (s.r < 1 ? 2 : 1)); if (Math.hypot(x, z) < 2.6) room -= 6; if (room > best.room) best = { room, turn }; } return best; }
function lids() { for (const g of [gift, reply]) { const k = ss(0, 1, g.open), l = g.lid, side = g.side || 0; l.visible = g.visible; l.held = g.held; l.scale = g.scale; q1.setFromAxisAngle(t1.set(Math.sin(side), 0, Math.cos(side)), -k * 1.8); l.quaternion.copy(g.quaternion).multiply(q1); l.position.copy(t1.set(k * -.0053, Math.sin(k * Math.PI) * .03 + k * .034, 0).applyAxisAngle(UP, side).multiplyScalar(g.scale).applyQuaternion(g.quaternion)).add(g.position); l.apply(); } }

// ---------- words, on a wooden sign that stands ahead of you, a little to the left ----------
const deskC = document.createElement('canvas'); deskC.width = 1024; deskC.height = 400; const deskT = new THREE.CanvasTexture(deskC); deskT.colorSpace = THREE.SRGBColorSpace; deskT.anisotropy = 4;
const desk = new THREE.Group(), board = new THREE.Mesh(new THREE.PlaneGeometry(.66, .258), new THREE.MeshBasicMaterial({ map: deskT })), post = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, 1.5, 8), new THREE.MeshBasicMaterial({ color: '#4a2b22' })); board.position.y = 1.5; post.position.set(0, .7, -.024); desk.add(board, post); scene.add(desk);
let told = 0, deskText = ''; function write(lines) { const s = lines.join('|') + count() + inXR(); if (s === deskText) return; deskText = s; const g = deskC.getContext('2d'); g.fillStyle = '#5a3427'; g.fillRect(0, 0, 1024, 400); g.fillStyle = '#f6ead2'; g.fillRect(16, 16, 992, 368); g.fillStyle = '#3a2430'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 72; g.font = `italic ${px}px Georgia, serif`; const w = Math.max(...lines.map(l => g.measureText(l).width)); if (w > 920) px *= 920 / w; g.font = `italic ${px}px Georgia, serif`; lines.forEach((l, i) => g.fillText(l, 512, 142 + (i - (lines.length - 1) / 2) * 84)); order.forEach((k, i) => { g.beginPath(); g.arc(512 + (i - 2) * 58, 268, 13, 0, 7); g.lineWidth = 4; g.strokeStyle = '#b8323a'; g.stroke(); if (done[k]) { g.fillStyle = '#b8323a'; g.fill(); } }); g.fillStyle = '#7a5a58'; g.font = '34px Georgia, serif'; g.fillText('Right stick: go round the globe.  B or Y: step up to it.', 512, 338); deskT.needsUpdate = true; const el = $('#say'), t = lines.join(' '); if (el.textContent !== t) el.textContent = t; }
const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .07, 6, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: .9, depthTest: false })); m.renderOrder = 8; m.visible = false; scene.add(m); return m; });
function mark(m, p, r) { m.visible = !!p; if (p) { m.position.copy(p); m.scale.setScalar(r * (1 + .14 * Math.sin(time * 4))); } }
function guide(dt) {
  const far = Math.hypot(eye.x, eye.z) > 3.2, verb = inXR() ? 'Pinch' : 'Drag'; let say, a = null, b = null, ra = .03, rb = .045; const n = order.find(k => !done[k]), on = V();
  const target = (x, z, y = 0) => toSmall(on.set(x, surface(x, z) + y, z), V());
  if (started) told += dt; if (!started || told < 11) say = !started || told < 5.5 ? ['The valley in this globe', 'is the one you are standing in.'] : ['And your valley stands in a globe too.', 'Look up at the glass.'];
  else if (ending >= 0) { if (ending < 5) say = ['They have never had', 'a present that big.']; else if (ending < 13) say = ['Look up.']; else if (!reply.opening) say = ['Someone looks after your valley too.', inXR() ? 'Point at the red present, pull the trigger.' : 'Tap the red present.']; else say = ['The valley is yours now.', 'Move anything. Give it a shake.']; }
  else if (n === 'log') { const l = byName.log; say = l.held ? ['Reach into the glass.', 'Let go across the river.'] : ['The postman can’t get home.', 'Lay the log across the river.']; if (!l.held && !l.inside) { a = l.position; ra = .05; } else if (!l.held) { a = centre(l); } b = target(riverX(-2), -2); }
  else if (n === 'candle') { const l = byName.candle, k = lit.findIndex(x => !x); say = l.held || lit.some(Boolean) ? ['Touch the flame to every house.', `${lit.filter(Boolean).length} of 7`] : ['Their houses are dark.', 'Take the candle in.']; if (!l.held) a = centre(l).setY(centre(l).y - .05); b = target(HOMES[k].x, HOMES[k].z, 1); rb = .055; }
  else if (n === 'deer') { say = ['The reindeer is stuck on the crag.', `${verb} it down to the sleigh.`]; if (!deer.held) a = centre(deer); ra = .035; b = target(SLEIGH.x, SLEIGH.z); }
  else if (n === 'pond') { say = ['Three people want to skate.', inXR() ? 'Brush the snow off with your mitten.' : 'Rub the snow off the pond.']; b = target(POND.x, POND.z); rb = .095; }
  else if (n === 'star') { const l = byName.star; say = ['No ladder is long enough.', 'Put the star on the tree.']; if (!l.held) a = centre(l); b = toSmall(built.treeTop); rb = .035; }
  else if (gift.visible) { say = ['One thing left.', 'Give them the present.']; if (!gift.held) a = centre(gift); ra = .045; } else say = ['Look around you.'];
  if (far && ending < 0 && started) { say = [say[0], inXR() ? 'B or Y takes you back to the globe.' : 'The globe is in the square.']; } write(say); mark(rings[0], started ? a : null, ra); mark(rings[1], started ? b : null, rb); $('#back').hidden = !far; desk.visible = inXR();
  // by the globe the sign stands across from you; anywhere else it comes along
  const at = far ? V(eye.x, 0, eye.z).add(t1.set(-.9, 0, -1.5).applyAxisAngle(UP, yaw())) : t1.set(-.62, 0, -.82).applyAxisAngle(UP, Math.atan2(eye.x, eye.z)).clone(), off = Math.hypot(at.x - desk.position.x, at.z - desk.position.z);
  if (far ? Math.hypot(desk.position.x - eye.x, desk.position.z - eye.z) > 4.5 : off > .02) { if (far || off > 2) desk.position.copy(at); else desk.position.lerp(at, .12); desk.position.y = far ? height(at.x, at.z) : 0; } desk.rotation.y = Math.atan2(eye.x - desk.position.x, eye.z - desk.position.z);
}

// ---------- headset input ----------
const buzz = (h, a, ms) => { try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} }, tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.5, 0, 0));
hands.forEach((h, i) => {
  h.c = renderer.xr.getController(i); h.grip = renderer.xr.getControllerGrip(i); h.joints = renderer.xr.getHand(i); rig.add(h.c, h.grip, h.joints); h.down = new Set();
  h.c.addEventListener('connected', e => { h.src = e.data; h.xr = e.data.targetRayMode === 'tracked-pointer'; if (h.xr && e.data.handedness !== 'none') { const s = e.data.handedness === 'left' ? 1 : -1; if (s !== h.s) { h.s = s; [h.m, hands[1 - i].m] = [hands[1 - i].m, h.m]; } } }); h.c.addEventListener('disconnected', () => { release(h); h.xr = h.on = false; h.src = null; h.down.clear(); });
  const down = k => { sound.unlock(); started = true; h.down.add(k); if (h.near) grab(h, h.near); else if (ending > 13 && !reply.opening && pointsAt(h)) openReply(); else if (h.tip.distanceTo(t1.copy(glass.position)) < .62) h.shaking = true; }, up = k => { h.down.delete(k); if (!h.down.size) { release(h); h.shaking = false; } };
  for (const k of ['select', 'squeeze']) { h.c.addEventListener(k + 'start', () => down(k)); h.c.addEventListener(k + 'end', () => up(k)); }
});
function pointsAt(h) { h.c.getWorldPosition(ray.ray.origin); h.c.getWorldQuaternion(q1); ray.ray.direction.set(0, 0, -1).applyQuaternion(q1); return ray.ray.distanceToPoint(t1.copy(spot).setY(spot.y + 1.4)) < 2.2; }
const pads = new Map(); let snapped = false;
function xrInput(dt) {
  for (const h of hands) {
    h.on = !!h.xr && !!h.src; if (!h.on) continue; const j = h.joints.joints?.['index-finger-tip'], th = h.joints.joints?.['thumb-tip'], w = h.joints.joints?.wrist;
    if (h.src.hand) { if (!(j?.visible && th && w)) { h.on = !!h.held; continue; } j.getWorldPosition(h.tip).lerp(th.getWorldPosition(t1), .5); w.getWorldQuaternion(h.quat); } else { h.grip.getWorldQuaternion(h.quat).multiply(tilt); h.grip.getWorldPosition(h.tip).add(t1.set(0, .005, -.125).applyQuaternion(h.quat)); }
    const gp = h.src.gamepad; if (gp && !h.src.hand) { const x = gp.axes[2] || 0, y = gp.axes[3] || 0; if (h.src.handedness === 'left') { const m = Math.hypot(x, y); if (m > .15) { const v = 3.1 * dt * Math.min(1, (m - .15) / .75) / m, a = yaw(); walk((x * Math.cos(a) + y * Math.sin(a)) * v, (-x * Math.sin(a) + y * Math.cos(a)) * v); } } else { if (Math.abs(x) > .7 && !snapped) { snapped = true; const d = Math.hypot(eye.x, eye.z), round = d < 1.6 && -(fwd.x * eye.x + fwd.z * eye.z) > .3 * d * Math.hypot(fwd.x, fwd.z), a = (round ? 1 : -1) * Math.sign(x) * Math.PI / 6; if (round) rig.position.applyAxisAngle(UP, a); else rig.position.sub(t1.set(eye.x, 0, eye.z)).applyAxisAngle(UP, a).add(t1.set(eye.x, 0, eye.z)); rig.rotation.y += a; for (const q of hands) q.skip = true; } else if (Math.abs(x) < .4) snapped = false; } const b = !!gp.buttons[5]?.pressed; if (b && !pads.get(h)) home(); pads.set(h, b); }
  }
}

// ---------- mouse, touch and keyboard ----------
const keys = new Set(), ray = new THREE.Raycaster(), ptr = { id: null, x: 0, y: 0, mode: null }, plane = new THREE.Plane(UP, 0), cv = renderer.domElement, scr = hands[1];
function aim(e) { const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); return ray.ray; }
const onRay = (r, y) => { plane.constant = -y; return r.intersectPlane(plane, V()); };
function under(r) { let b = null, d = .034; for (const o of pickable()) { const c = centre(o), e = r.distanceToPoint(c) - (o.half && Math.abs(c.y - r.at(c.distanceTo(r.origin), t1).y) < .03 ? .05 : 0) + (o === me ? .006 : 0); if (e < d && c.distanceTo(r.origin) < 2.6) { d = e; b = o; } } return b; }
function screenTip(r) { // the hand follows the pointer over the ground of the little valley
  const o = scr.held; if (o === byName.star && r.distanceToPoint(toSmall(built.treeTop, t2)) < .05) return toSmall(built.treeTop, V()).add(t1.set(0, .012, 0)); let p = null; for (let y = GLOBE.y + .16; y > GLOBE.y - .03; y -= .006) { const q = onRay(r, y); if (!q) return null; p = q; const l = toLife(q, t2); if (Math.hypot(l.x, l.z) < R && l.y < height(l.x, l.z) + (o ? 2.6 : .4)) break; } if (Math.hypot(p.x, p.z) > .45) p = onRay(r, ringY + (o ? .05 : .02)); if (!p || Math.hypot(p.x, p.z) > 1) return null; if (o === byName.candle) p.y += .028; return p;
}
cv.addEventListener('pointerdown', e => { sound.unlock(); if (inXR() || ptr.id !== null) return; ptr.id = e.pointerId; cv.setPointerCapture?.(e.pointerId); ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved = 0; ptr.mode = 'look'; if (!started) return; const r = aim(e), o = under(r), p = screenTip(r); if (o && !(o.kind === 'folk' && !done.pond && p && Math.hypot(toLife(p, t1).x - POND.x, t1.z - POND.z) < POND.r)) { scr.tip.copy(centre(o)); scr.on = true; scr.quat.setFromEuler(new THREE.Euler(-.9, look.yaw, 0, 'YXZ')); grab(scr, o); ptr.mode = 'hold'; } else if (p && !done.pond && Math.hypot(toLife(p, t1).x - POND.x, t1.z - POND.z) < POND.r + .5) { ptr.mode = 'rub'; scr.tip.copy(p); scr.on = true; } });
cv.addEventListener('pointermove', e => { if (inXR()) return; if (ptr.id === null) { if (started && e.pointerType === 'mouse') cv.style.cursor = under(aim(e)) ? 'grab' : ''; return; } if (e.pointerId !== ptr.id) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved += Math.abs(dx) + Math.abs(dy); if (ptr.mode === 'look') { look.yaw += dx * .0045; look.pitch = clamp(look.pitch + dy * .0045, -1.35, 1.45); } else { const p = screenTip(aim(e)); if (p) scr.goal = p; } });
const lift = e => { if (e.pointerId !== ptr.id) return; ptr.id = null; if (scr.goal) scr.tip.copy(scr.goal); if (ptr.mode === 'hold') { if (scr.held && scr.held !== me && scr.goal) carry(scr); release(scr); } if (ptr.moved < 8 && ending > 12.5 && !reply.opening && aim(e).distanceToPoint(t1.copy(spot).setY(spot.y + 1.4)) < 2.4) openReply(); scr.on = false; scr.goal = null; ptr.mode = null; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
addEventListener('keydown', e => { if (e.target.closest?.('button')) return; keys.add(e.code); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const stick = $('#stick'), nub = stick.firstElementChild, st = { id: null, x: 0, y: 0 }; const sm = e => { const r = stick.getBoundingClientRect(), k = r.width / 2; let x = (e.clientX - r.left - k) / k, y = (e.clientY - r.top - k) / k; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } st.x = x; st.y = y; nub.style.transform = `translate(${x * k * .6}px,${y * k * .6}px)`; }; stick.addEventListener('pointerdown', e => { st.id = e.pointerId; stick.setPointerCapture(e.pointerId); sm(e); }); stick.addEventListener('pointermove', e => { if (e.pointerId === st.id) sm(e); }); for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, () => { st.id = null; st.x = st.y = 0; nub.style.transform = ''; });
$('#shake').onclick = () => shake(.6); $('#back').onclick = home;
function shake(a) { if (storm < .3 && a > .1) { sound.dip(false); for (const f of folk) f.hopV = 4 + rnd() * 2; } storm = Math.min(1, storm + a); }
function screenInput(dt) {
  const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0; let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + st.x, y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + st.y; const m = Math.hypot(x, y); if (m > .1 && started) { const v = 3.4 * dt * Math.min(1, m) / m, a = look.yaw; walk((x * Math.cos(a) + y * Math.sin(a)) * v, (-x * Math.sin(a) + y * Math.cos(a)) * v); }
  camera.position.set(0, 1.6, 0); camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ'); if (scr.on) { if (scr.goal) scr.tip.lerp(scr.goal, 1 - Math.exp(-dt * 18)); scr.quat.setFromEuler(new THREE.Euler(-.9, look.yaw + .25, 0, 'YXZ')); }
}

// ---------- frame ----------
const carry = h => { const o = h.held; if (o.kind !== 'item' || h.screen) { o.quaternion.setFromAxisAngle(UP, h.screen && o === byName.log ? Math.PI / 2 : h.screen ? o === deer ? 2.4 : 0 : yawOf(h.quat)); o.position.copy(h.tip).y -= o.mid * o.scale * (o === byName.candle ? .5 : 1); } else { o.quaternion.copy(h.quat).multiply(h.relQ); o.position.copy(h.relP).applyQuaternion(h.quat).add(h.tip); } };
function step(dt) {
  time += dt; U.uTime.value = time; const xr = inXR(); scr.screen = !xr; if (!xr) screenInput(dt); camera.updateWorldMatrix(true, false); camera.getWorldPosition(eye); camera.getWorldQuaternion(headQ); fwd.set(0, 0, -1).applyQuaternion(headQ); if (xr) xrInput(dt);
  if (trip) { trip.t += dt; const k = trip.t; veil.material.opacity = ss(0, .28, k) * (1 - ss(.42, .8, k)); veil.visible = true; if (k > .32 && trip.p) { if (trip.yawTo !== undefined) { if (xr) { const a = trip.yawTo - yaw(); rig.rotation.y += a; rig.position.sub(eye).applyAxisAngle(UP, a).add(eye); } else { look.yaw = trip.yawTo; look.pitch = -.62; } } else if (!xr) look.pitch = .05; moveTo(trip.p.x, trip.p.z); sound.step(1); trip.p = null; } if (k > .85) { trip = null; veil.visible = false; } }
  else rig.position.y += (footing(eye.x, eye.z) - rig.position.y) * Math.min(1, dt * 10);
  let any = false; for (const h of hands) {
    const m = h.m; m.palm.visible = h.on; if (!h.on) { poseMitten(m, h.tip, h.quat, 1); h.near = null; for (const a of m.arm.m) if (a) a.visible = false; continue; }
    h.speed = h.tip.distanceTo(h.was) / Math.max(dt, .001); h.near = h.held ? null : nearest(h.tip); if (h.near !== h.lastNear) { if (h.near) buzz(h, .15, 12); h.lastNear = h.near; } const inn = inGlass(h.tip); any ||= inn; if (inn !== h.dipped) { h.dipped = inn; sound.dip(inn); buzz(h, .2, 20); }
    const p = h.held || h.down?.size ? 1 : h.near ? .45 : .1; m.pinch += (p - m.pinch) * Math.min(1, dt * 18); if (h.shaking && h.speed > .5) shake(Math.min(.06, h.speed * dt * .6)); if (h.held && h.held !== me) carry(h);
    const sh = t3.set(-m.s * .27, -.42, .03).applyAxisAngle(UP, yaw()).add(eye).clone(); poseMitten(m, h.tip, h.quat, 1, sh);
  }
  glassMat.uniforms.uTouch.value += ((any ? 1 : 0) - glassMat.uniforms.uTouch.value) * .1; wishes(dt); for (const h of hands) { h.was.copy(h.tip); h.skip = false; }
  // your own doll, wherever you are, or in your fingers
  const holder = me.held, y = yaw(); me.position.set(eye.x, rig.position.y, eye.z); if (holder) { me.body.position.copy(holder.tip).y -= .013; me.body.scale = me.head.scale = 1 / K; me.head.position.copy(me.body.position).y += 1.33 / K; } else { me.body.position.copy(me.position); me.body.scale = me.head.scale = 1; me.head.position.copy(eye).y -= .05; const s = clamp((eye.y - rig.position.y - .05) / 1.33, .5, 1.35); me.body.scale = s; } level(me.body, y); me.head.quaternion.copy(headQ); me.body.apply(); me.head.apply();
  for (const o of items) { settle(o, dt); o.apply(); } live(dt); deer.apply(); finish(dt); lids(); guide(dt);
  storm *= Math.exp(-dt * .28); U.uStorm.value += (storm - U.uStorm.value) * Math.min(1, dt * 3); U.uFall.value += dt * (.9 + storm * 1.2); U.uSwirl.value += dt * (.03 + storm * 1.5); for (const g of [small, glass]) g.rotation.z = storm > .3 ? Math.sin(time * 31) * .004 * storm : 0;
  dusk += (Math.min(1, count() / 5 * .96 + (ending > 5 ? .04 : 0)) - dusk) * Math.min(1, dt * .35); setDusk(dusk); stars.material.opacity = ss(.6, 1, dusk) * .9; sound.air(storm, clamp(1 - Math.abs(riverSide(eye.x, eye.z)) / 10, 0, 1), brush, time);
}
const size = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = clamp(2 * Math.atan(Math.tan(.47) / camera.aspect) * 57.3, 60, 88); camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
const clock = new THREE.Timer(); function frame(now) { clock.update(now); const dt = Math.min(.05, clock.getDelta()); step(dt); const cam = inXR() ? renderer.xr.getCamera().cameras[0] : camera; U.uPx.value = (cam?.projectionMatrix.elements[5] || 1.7) * (inXR() ? cam?.viewport?.w || 1800 : renderer.domElement.height) / 2; renderer.render(scene, camera); }
renderer.xr.addEventListener('sessionstart', () => { rig.position.set(0, 0, NEAR); rig.rotation.y = 0; const stepUp = () => { trip = { p: V(0, 0, NEAR), t: 0, yawTo: 0 }; }; stepUp(); renderer.xr.getReferenceSpace()?.addEventListener('reset', stepUp); for (const h of hands) { release(h); h.on = false; h.goal = null; } $('#ui').classList.add('gone'); $('#hud').classList.add('gone'); started = true; });
renderer.xr.addEventListener('sessionend', () => { rig.rotation.y = 0; rig.position.set(0, 0, BACK); look.yaw = 0; look.pitch = -.62; for (const h of hands) h.on = false; size(); $('#hud').classList.remove('gone'); });
document.addEventListener('visibilitychange', () => sound.suspend(document.hidden));
$('#begin').onclick = () => { sound.unlock(); started = true; $('#ui').classList.add('gone'); $('#hud').classList.remove('gone'); };
$('#vr').onclick = async () => { sound.unlock(); $('#note').textContent = ''; try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); await renderer.xr.setSession(s); } catch { $('#note').textContent = 'VR did not start. Put the headset on and press Enter VR again.'; } };
navigator.xr?.isSessionSupported('immersive-vr').then(ok => { if (ok) { $('#vr').hidden = false; $('#begin').textContent = 'Play on this screen'; $('#begin').classList.add('quiet'); } }).catch(() => {});
rig.position.set(0, 0, BACK); if (test) window.game = { step, renderer, scene, camera, rig, look, items, byName, folk, deer, me, hands, done, lit, eye, U, toSmall, toLife, grab, release, travel, wipe, openReply, reply, gift, desk, lidSide, spot, clearOf, height, get ending() { return ending; }, set ending(v) { ending = v; }, get bridge() { return bridge; }, set dusk(v) { dusk = v; }, draw: () => renderer.render(scene, camera) }; else renderer.setAnimationLoop(frame);
if (test) { window.game.frame = frame; step(.016); renderer.render(scene, camera); } document.body.classList.add('ready');
