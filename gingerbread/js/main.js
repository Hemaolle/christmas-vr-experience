// The Gingerbread Kitchen: your hands, everything you can pick up, and the frame loop.
import * as THREE from 'three';
import { Builder } from '../../js/kit.js';
import { U, ROOM, TABLE, BOARD, DOUGH, LEDGE, OVEN, PANE, SILL, DUST, STARS, paint, castShadows, measureRoom, Sparks, Glows } from './light.js';
import { KINDS, HALF, HOUSE, PIN, CANDY, TIP, cookieMesh, cutterMesh, houseMesh, bagMesh, sieveMesh, pinMesh, gloveMesh, candyGeometry, candyMaterial, contour, Icing, bend } from './shapes.js';
import { loadAssets, buildKitchen, Dough, dust } from './kitchen.js';
import { Folk } from './folk.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), clamp = THREE.MathUtils.clamp, UP = V(0, 1, 0), TAU = Math.PI * 2, test = new URLSearchParams(location.search).has('test');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#0b1024');
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0); $('#stage').append(renderer.domElement); // foveation shows on the Quest 2 as a dark shape near the edges of the view
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .03, 30), rig = new THREE.Group(); rig.add(camera); scene.add(rig); const inXR = () => renderer.xr.isPresenting;
const sound = new Sound(), sparks = new Sparks(1200), grains = new Sparks(700, true), glows = new Glows(190), GOLD = [C('#ffc45a'), C('#ffe2a0'), C('#ff9a3c')], CRUMBS = [C('#8a4a22'), C('#b0672f')], SUGAR = C('#f4f0ea'), STEAM = C('#8d8176');
const head = V(0, 1.6, 0), headQ = new THREE.Quaternion(), tmp = V(), tmp2 = V(), tmp3 = V(), tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), FLAT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
let time = 0, room = null, started = false, dough, house, folk;

// ---------- things that happen later ----------
const queue = []; const later = (s, fn) => queue.push({ t: time + s, fn });
function runClock() { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].t <= time) queue.splice(i, 1)[0].fn(); }
const mix = (u, to, dt, k = 5) => { u.value += (to - u.value) * Math.min(1, dt * k); };

// ---------- a line of text: in the room for a headset, at the foot of the page otherwise ----------
const hint = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.82, .82 * 96 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); m.renderOrder = 20; m.visible = false; m.position.set(.02, 1.60, -.72); scene.add(m); let want = '', a = 0, off = 1e9;
  return { m, get text() { return want; }, say(s, hold = 1e9) { off = time + hold; if (s === want) return; want = s; $('#say').classList.toggle('gone', !s || inXR()); if (s) { $('#say').textContent = s; const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 96); g.font = 'italic 50px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(40,14,8,.9)'; g.lineWidth = 10; g.strokeText(s, 512, 48); g.fillStyle = '#fff0d0'; g.fillText(s, 512, 48); t.needsUpdate = true; } },
    update(dt) { if (time > off) this.say(''); a += ((want ? 1 : 0) - a) * Math.min(1, dt * 4); m.visible = inXR() && a > .02; m.material.opacity = a; if (m.visible) m.lookAt(head); } }; })();
const told = new Set(); /** Each tip is given once. */
const TIPS = { bag: () => inXR() ? 'Pull the trigger to pipe the icing' : 'Draw on a cookie to pipe the icing', cut: () => inXR() ? 'Lift it out and lay it in the oven' : 'Move it into the oven on the left', golden: () => 'Golden. Take it out', woke: () => 'Now press a cutter into the dough', raw: () => 'It has to be baked before it can wake up', holes: () => 'Roll the dough out again with the rolling pin', fly: () => '' };
function tip(k, hold = 7) { if (told.has(k)) return; told.add(k); const s = TIPS[k]?.(); if (s) hint.say(s, hold); }

// ---------- things to pick up ----------
// at: 'rest', 'held', 'fall', 'home' (on its way back), 'live' (awake, see folk.js), 'stuck' (candy on something) or 'gone'
const items = [], cookies = [], cutters = [], bags = [], candies = []; let pin, sieve; const tableTop = new THREE.Group(); let tableIcing;
function item(kind, mesh, pos, q = new THREE.Quaternion(), o = {}) { const it = { kind, mesh, at: 'rest', pos: mesh ? mesh.position : pos.clone(), q: mesh ? mesh.quaternion : q.clone(), home: pos.clone(), homeQ: q.clone(), vel: V(), hand: null, ...o }; it.pos.copy(pos); it.q.copy(q); if (mesh) scene.add(mesh); items.push(it); return it; }
function cookie(shape, x, y, z, yaw, bake = 0) {
  if (cookies.length >= 24) { const o = cookies.find(c => c.at === 'rest' && !c.deco) || cookies.find(c => c.at === 'rest') || cookies.find(c => c.at === 'live' && c.s !== 'ride' && !c.rider); if (o) { sparks.burst(o.pos, 20, .15, CRUMBS, .7, .006, 2); remove(o); } }
  const c = item('cookie', cookieMesh(shape), V(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(FLAT), { shape, f: KINDS[shape].f, bake, deco: 0, decoT: 0, marks: [], tint: V(), tintN: 0, color: C('#ffc45a'), bites: 0, icing: null, candy: [] }); c.mesh.u.uBake.value = bake; cookies.push(c); return c;
}
function remove(c) { if (c.hand) { c.hand.held = null; c.hand = null; } if (c.awake) folk.leave(c); c.at = 'gone'; for (const k of c.candy) k.at = 'gone'; scene.remove(c.mesh); c.icing?.g.dispose(); c.mesh.material.dispose(); for (const l of [items, cookies]) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } }
const candyMeshes = [];
function candy(type, p) { const c = CANDY[type], it = item('candy', null, p, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0)), { type, r: c.r, color: C(c.colors[Math.random() * c.colors.length | 0]), owner: null, lp: V(), lq: new THREE.Quaternion() }); candies.push(it); if (candies.length > 260) { const o = candies.find(k => k !== it && k.at === 'rest') || candies.find(k => k !== it && k.at !== 'held'); if (o) dropCandy(o); } return it; }
function dropCandy(k) { k.at = 'gone'; for (const l of [items, candies]) { const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); } }

function makeItems() {
  ['person', 'star', 'deer', 'tree'].forEach((k, i) => { const c = item('cutter', cutterMesh(k), V(-.625 + (i % 2) * .125, TABLE.y, -.655 + (i / 2 | 0) * .135), new THREE.Quaternion().setFromAxisAngle(UP, [.1, -.2, .05, -.1][i]), { shape: k }); cutters.push(c); });
  pin = item('pin', pinMesh(), V(-.08, TABLE.y + PIN.r, -.695), new THREE.Quaternion(), { roll: 0, yaw: 0 }); const ICE = [['#fffaf2', 'white'], ['#d3121f', 'red'], ['#2f9a4a', 'green']];
  ICE.forEach(([c], i) => bags.push(item('bag', bagMesh(c), room.stand[i], new THREE.Quaternion(), { color: C(c), tool: true }))); sieve = item('sieve', sieveMesh(), V(.262, TABLE.y + .020, -.565), new THREE.Quaternion().setFromAxisAngle(UP, .35), { tool: true, shake: 0 });
  house = houseMesh(); house.position.set(.565, TABLE.y + .030, -.560); house.rotation.y = -.34; house.spin = 0; scene.add(house); house.icing = new Icing(1500); house.add(house.icing.mesh); house.isHouse = true; tableIcing = new Icing(700); tableTop.icing = tableIcing; tableTop.add(tableIcing.mesh); scene.add(tableTop);
  CANDY.forEach((c, i) => { const m = new THREE.InstancedMesh(candyGeometry(i), candyMaterial(i), 180); m.count = 0; m.frustumCulled = false; m.setColorAt(0, C('#fff')); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); candyMeshes.push(m); });
  const R = room.rack; cookie('person', R.x - .058, R.y + HALF, R.z + .005, .06, 1); cookie('star', R.x + .068, R.y + HALF, R.z, .2, .92);
}

// ---------- what holds things up ----------
const inR = (x, z, r, pad = 0) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;
/** The top of whatever is under a place. `walk` leaves out the raised shelf and the rack. */
function support(x, z, self = null, walk = false) {
  if (!walk && x < OVEN.x + .055 && x > OVEN.x - OVEN.deep && Math.abs(z - OVEN.z) < OVEN.w / 2 && !(inR(x, z, TABLE) && z < -.29)) return { y: OVEN.y, name: 'oven' };
  if (!walk && inR(x, z, SILL, .015) && z > TABLE.z1) return { y: SILL.y, name: 'sill' }; if (!inR(x, z, TABLE, .012)) return { y: 0, name: 'floor' };
  if (Math.hypot(x - house.position.x, z - house.position.z) < HOUSE.r) return { y: house.position.y, name: 'house' }; if (!walk && inR(x, z, LEDGE)) return { y: LEDGE.y, name: 'ledge' };
  if (Math.abs(x - BOARD.x) < BOARD.w / 2 && Math.abs(z - BOARD.z) < BOARD.d / 2) return { y: TABLE.y + BOARD.h + dough.at(x, z), name: 'board' }; const k = room.rack; if (Math.abs(x - k.x) < .14 && Math.abs(z - k.z) < .068) return { y: k.y, name: 'rack' }; return { y: TABLE.y, name: 'table' };
}
/** Is something standing there? The house's plate is open to those on their way to the door. */
function blocked(x, z, pad, self, home = false) {
  if (!home && Math.hypot(x - house.position.x, z - house.position.z) < HOUSE.r + pad) return true;
  for (const i of items) { if (i === self || i.at === 'held' || i.at === 'gone' || i.kind === 'candy') continue; const d = Math.hypot(i.pos.x - x, i.pos.z - z); if (i.kind === 'cookie') { if (i.at === 'rest' && d < .042 + pad) return true; if (i.at === 'live' && i.shape !== 'star' && !['fly', 'ride', 'inside', 'hop'].includes(i.s) && d < (i.s === 'idle' && i.shape === 'tree' ? .028 : .020) + pad * .6) return true; } else if (i.kind === 'cutter') { if (d < .046 + pad) return true; } else if (i === pin) { const c = Math.cos(pin.yaw), s = Math.sin(pin.yaw), dx = x - i.pos.x, dz = z - i.pos.z; if (Math.abs(dx * c - dz * s) < .165 + pad && Math.abs(dx * s + dz * c) < .023 + pad) return true; } else if (i === sieve && i.pos.y < TABLE.y + .1) { tmp3.set(0, 0, -.07).applyQuaternion(i.q).add(i.pos); if (Math.hypot(tmp3.x - x, tmp3.z - z) < .062 + pad) return true; } }
  return false;
}
/** Closest place on the house for a point: { d, p, n } in the house's own space. */
function onHouse(p, far) { const l = house.worldToLocal(tmp.copy(p)); if (Math.hypot(l.x, l.z) > HOUSE.r + far || l.y > .34 + far || l.y < -far) return null; let b = null; const q = V(); for (const { t, n } of house.tris) { t.closestPointToPoint(l, q); const side = tmp2.subVectors(l, t.a).dot(n), d = q.distanceTo(l); if (side < -.014 || d > far) continue; if (!b || d < b.d) b = { d, p: q.clone(), n }; } if (b && b.p.y < .001 && Math.hypot(b.p.x, b.p.z) > HOUSE.r) return null; return b; }
/** What a nozzle or a candy at p would touch: { owner, p, n } in the owner's space. */
function touching(p, far, withTable = true) {
  let best = null, bd = far; for (const c of cookies) { if (c.at === 'gone' || !c.mesh.visible) continue; const l = c.mesh.worldToLocal(tmp.copy(p)); if (Math.abs(l.x) > .07 || Math.abs(l.y) > .075) continue; const h = HALF * (1 + .22 * Math.min(1, c.bake)), d = Math.abs(l.z) - h; if (d < -.014 || d > far || c.f(l.x, l.y) > .0012) continue; const e = Math.max(0, d) - .010; if (e < bd) { bd = e; best = { owner: c, p: V(l.x, l.y, Math.sign(l.z) * h), n: V(0, 0, Math.sign(l.z) || 1) }; } }
  const h = onHouse(p, far); if (h && h.d < bd) { bd = h.d; best = { owner: house, p: h.p, n: h.n }; }
  if (withTable) { const s = support(p.x, p.z); if (s.name !== 'floor' && s.name !== 'house') { const d = p.y - s.y; if (d > -.05 && d < far && Math.max(0, d) < bd) best = { owner: tableTop, p: V(p.x, s.y + .0004, p.z), n: UP.clone() }; } } return best;
}

// ---------- icing and candy ----------
function icingOf(o) { if (o.isHouse || o === tableTop) return o.icing; if (!o.icing) { o.icing = new Icing(420, KINDS[o.shape].id, o.mesh.u); o.mesh.add(o.icing.mesh); } return o.icing; }
function decorate(o, p, color, weight) { if (!o.shape) return; o.deco += weight; o.decoT = time; o.marks.push(V(p.x, p.y, p.z)); if (o.marks.length > 400) o.marks.shift(); if (weight > .3) { o.tint.x += color.r; o.tint.y += color.g; o.tint.z += color.b; o.tintN++; }
  if (o.shape === 'deer' && !o.nose && color.r > .5 && color.g < .25 && Math.hypot(p.x - .053, p.y - .027) < .0115) { o.nose = true; if (o.awake) { sound.bell(89, .3, 0, o.pos); if (o.at === 'live') folk.fly(o); } } }
function pipe(h, dt) {
  const b = h.held, N = tmp3.copy(b.pos).clone(), t = touching(N, .032), speed = h.v.length(); h.piping = 1; const r = clamp(.0027 - speed * .0022, .0017, .0027) * (.94 + .12 * Math.random());
  if (!t) { h.last = null; if (time > (h.drip || 0)) { h.drip = time + .055; const s = support(N.x, N.z); let y = s.y, own = null; for (const c of cookies) if (c.at === 'rest') { const l = c.mesh.worldToLocal(tmp.set(N.x, c.pos.y, N.z)); if (c.f(l.x, l.y) < 0 && c.pos.y < N.y && c.pos.y > y - .02) { y = c.pos.y; own = c; } } const fall = Math.sqrt(Math.max(0, N.y - y) * 2 / 6); grains.emit(N, tmp2.set(0, 0, 0), b.color, fall, .0055, 6); if (s.name !== 'floor') later(fall, () => { const q = touching(tmp3.set(N.x, y + .006, N.z).clone(), .03); if (q) { icingOf(q.owner).add(q.p, q.p, r * 1.25, b.color); decorate(q.owner, q.p, b.color, 2); sound.dab(N); } }); } return; }
  const L = h.last, same = L && L.owner === t.owner, d = same ? L.p.distanceTo(t.p) : 9; if (same && d < .0032) { L.hold = (L.hold || 0) + dt; if (L.hold > .10 && L.hold < .7) { L.hold += .12; icingOf(t.owner).add(L.p, L.p, r * (1.2 + L.hold * .8), b.color); decorate(t.owner, L.p, b.color, .5); } return; }
  const I = icingOf(t.owner), p = t.p.clone().addScaledVector(t.n, r * .45); if (same && d < .05) { const n = Math.ceil(d / .011); for (let i = 1; i <= n; i++) I.add(tmp.lerpVectors(L.p, p, (i - 1) / n).clone(), tmp2.lerpVectors(L.p, p, i / n), r, b.color, L.r); decorate(t.owner, p, b.color, Math.min(3, d / .0035)); } else { I.add(p, p, r * 1.2, b.color); decorate(t.owner, p, b.color, 2.5); sound.dab(N); } buzz(h, .06, 12); h.last = { owner: t.owner, p, r };
}
function stick(k, t) { k.at = 'stuck'; k.owner = t.owner; k.lp.copy(t.p).addScaledVector(t.n, k.r * (k.type === 2 ? .26 : k.type === 3 ? .36 : .5)); k.lq.setFromUnitVectors(UP, t.n).multiply(tq.setFromAxisAngle(UP, Math.random() * 6)); if (t.owner.candy) t.owner.candy.push(k); decorate(t.owner, t.p, k.color, 5.5); sound.tick(k.pos); const w = k.pos; for (let i = 0; i < 5; i++) sparks.emit(w, tmp2.randomDirection().multiplyScalar(.06), GOLD[i % 3], .6, .006, .1); }

// ---------- hands ----------
const hands = [0, 1].map(n => ({ n, ray: renderer.xr.getController(n), grip: renderer.xr.getControllerGrip(n), joints: renderer.xr.getHand(n), glove: [], src: null, tip: V(0, -9, 0), was: V(0, -9, 0), v: V(), q: new THREE.Quaternion(), held: null, near: null, on: false, lost: 0, trig: false }));
const mouse = { n: 2, tip: V(0, -9, 0), was: V(0, -9, 0), v: V(), q: new THREE.Quaternion(), held: null, near: null, on: false, trig: false, glove: [], mouse: true }; const all = [...hands, mouse];
for (const h of hands) { rig.add(h.ray, h.grip, h.joints); h.ray.addEventListener('connected', e => { h.src = e.data; }); h.ray.addEventListener('disconnected', () => { letGo(h); h.src = null; h.on = false; h.trig = false; });
  h.ray.addEventListener('selectstart', () => { h.trig = true; if (h.held) { if (h.held.tool && h.src?.hand && h.tip.distanceTo(h.held.home) < .12 && h.held.kind === 'bag') letGo(h); return; } grab(h, 'select'); }); h.ray.addEventListener('selectend', () => { h.trig = false; h.last = null; h.spin = null; if (h.held && h.by === 'select' && !h.held.tool) letGo(h); });
  h.ray.addEventListener('squeezestart', () => { if (h.held?.tool && h.by === 'select') { letGo(h); return; } if (!h.held) grab(h, 'squeeze'); }); h.ray.addEventListener('squeezeend', () => { h.spin = null; if (h.held && h.by === 'squeeze') letGo(h); }); }
const buzz = (h, a, ms) => { try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };
const segD = (p, a, b) => { const d = tmp2.subVectors(b, a), t = clamp(tmp3.subVectors(p, a).dot(d) / d.lengthSq(), 0, 1); return tmp3.copy(a).addScaledVector(d, t).distanceTo(p); };
/** How far a point is from something you could take hold of. */
function reach(i, p) {
  if (i.kind === 'cookie') { const l = i.mesh.worldToLocal(tmp.copy(p)), d = Math.max(0, i.f(l.x, l.y)); return Math.hypot(d, Math.max(0, Math.abs(l.z) - HALF)); } if (i.kind === 'candy') return Math.max(0, i.pos.distanceTo(p) - i.r) + .004;
  if (i.kind === 'cutter') return Math.max(0, p.distanceTo(tmp.set(i.pos.x, i.pos.y + .030, i.pos.z)) - .026); if (i.kind === 'pin') return Math.max(0, segD(p, V(-.155, 0, 0).applyQuaternion(i.q).add(i.pos), V(.155, 0, 0).applyQuaternion(i.q).add(i.pos)) - .020);
  if (i.kind === 'bag') return Math.max(0, segD(p, V(0, .03, 0).applyQuaternion(i.q).add(i.pos), V(0, .15, 0).applyQuaternion(i.q).add(i.pos)) - .024); return Math.max(0, segD(p, V(0, 0, .03).applyQuaternion(i.q).add(i.pos), V(0, 0, -.10).applyQuaternion(i.q).add(i.pos)) - .018);
}
/** The nearest thing a hand could use: an item, a bowl, the cord, the radio or the house's plate. */
function nearest(p, far = .042) {
  let b = null, d = far; for (const i of items) { if (i.at === 'held' || i.at === 'gone' || i.at === 'stuck' || i.at === 'home' || (i.mesh && !i.mesh.visible) || i.pos.distanceTo(p) > .25) continue; const e = reach(i, p) - (i.awake ? .006 : 0); if (e < d) { d = e; b = i; } }
  for (const w of room.bowls) { const e = Math.max(0, Math.hypot(p.x - w.p.x, p.z - w.p.z) - .034) + Math.max(0, Math.abs(p.y - w.p.y) - .03) + .008; if (e < d) { d = e; b = w; } } if (p.distanceTo(tmp.copy(room.cord.position)) < .05) return room.cord;
  { const l = room.radio.worldToLocal(tmp.copy(p)), e = Math.hypot(Math.max(0, Math.abs(l.x) - .075), Math.max(0, Math.abs(l.y - .052) - .049), Math.max(0, Math.abs(l.z) - .034)) + .006; if (e < d) { d = e; b = room.radio; } }
  { const l = Math.hypot(p.x - house.position.x, p.z - house.position.z), e = Math.hypot(l - HOUSE.r + .008, Math.max(0, Math.abs(p.y - house.position.y + .004) - .012)) + .012; if (e < d) b = house; } return b;
}
function grab(h, by) {
  if (h.held || !h.on || !room) return; let i = nearest(h.tip, h.mouse ? .05 : .042); if (!i) return;
  if (i === room.cord) { U.lampOn = !U.lampOn; sound.click(i.position); room.pull = 1; buzz(h, .5, 30); return; } if (i === room.radio) { const s = [0, 1, 2, -1]; tune(s[(s.indexOf(sound.station ?? -1) + 1) % 4]); sound.click(i.position); buzz(h, .5, 30); return; }
  if (i === house) { h.spin = Math.atan2(h.tip.x - house.position.x, h.tip.z - house.position.z); buzz(h, .3, 25); return; } if (room.bowls.includes(i)) i = candy(i.i, h.tip); hold(h, i, by);
}
function hold(h, i, by) {
  if (i.awake) { folk.leave(i); if (i.shape === 'person') sound.voice(Math.random() < .6 ? 'giggle' : 'eek', i.pitch, i.pos); else if (i.shape === 'deer') sound.jingle(i.pos, 3); }
  i.at = 'held'; i.hand = h; h.held = i; h.by = by; h.last = null; sound.pick(i.pos); if (i.kind === 'cutter') sound.metal(i.pos); buzz(h, .5, 30); const inv = tq.copy(h.q).invert(); i.relQ = inv.clone().multiply(i.q); i.relP = i.pos.clone().sub(h.tip).applyQuaternion(inv); if (i.kind === 'cookie') i.relP.clampLength(0, .045); i.levelYaw = yawOf(i.q) - yawOf(h.q); i.armed = false; if (i.kind === 'bag') tip('bag');
}
const yawOf = q => { tmp.set(1, 0, 0).applyQuaternion(q); return Math.atan2(-tmp.z, tmp.x); };
function letGo(h) {
  const i = h.held; if (!i) return; h.held = null; i.hand = null; h.last = null; i.vel.copy(h.v).multiplyScalar(.8); if (i.vel.length() > 2.5) i.vel.setLength(2.5);
  if (i.tool) { goHome(i); return; } if (i.kind === 'candy') { const t = touching(i.pos, .016 + i.r, false); if (t) { stick(i, t); return; } }
  if (i.awake) { i.yaw = i.shape === 'deer' ? yawOf(i.q) + Math.PI / 2 : Math.atan2(head.x - i.pos.x, head.z - i.pos.z); folk.settle(i); return; } i.at = 'fall';
}
function goHome(i) { i.at = 'home'; i.t0 = time; i.p0 = i.pos.clone(); i.q0 = i.q.clone(); }
function flat(i, out) { const y = yawOf(i.q); out.setFromAxisAngle(UP, y); if (i.kind === 'cookie') out.multiply(FLAT); return out; }

function readHands(dt) {
  for (const h of hands) { const src = h.src, wrist = src?.hand && h.joints.joints?.wrist; h.on = !!src && (src.hand ? !!wrist?.visible : h.ray.visible); for (const m of h.glove) m.visible = false; if (!h.on) { if (h.held && (h.lost += dt) > .7) letGo(h); continue; } h.lost = 0; const right = src.handedness !== 'left', g = h.glove[right ? 1 : 0];
    if (wrist) { const a = h.joints.joints['thumb-tip'], b = h.joints.joints['index-finger-tip']; wrist.getWorldQuaternion(h.q); if (a && b) h.tip.addVectors(a.getWorldPosition(tmp), b.getWorldPosition(tmp2)).multiplyScalar(.5); g.quaternion.copy(h.q); g.position.copy(TIP).applyQuaternion(h.q).negate().add(h.tip); }
    else { h.ray.getWorldQuaternion(h.q); h.grip.getWorldPosition(g.position); g.quaternion.copy(h.q); h.tip.copy(TIP).applyQuaternion(h.q).add(g.position); }
    g.visible = true; h.show = g; feel(h, dt); }
}
/** Everything a hand does just by being somewhere. */
function feel(h, dt) {
  h.v.lerp(tmp.subVectors(h.tip, h.was).divideScalar(Math.max(dt, .004)), .6); if (h.v.length() > 5) h.v.setLength(5); const n = h.held || h.spin ? null : nearest(h.tip); if (n !== h.near) { h.near = n; if (n) buzz(h, .12, 12); }
  if (h.spin != null) { const a = Math.atan2(h.tip.x - house.position.x, h.tip.z - house.position.z), d = a - h.spin - Math.round((a - h.spin) / TAU) * TAU; house.rotation.y += d; house.spin = house.spin * .7 + d / Math.max(dt, .004) * .3; h.spin = a; if (Math.abs(d) > .05) buzz(h, .1, 10); }
  // waving
  const vx = h.v.x * Math.cos(sound.head.yaw) - h.v.z * Math.sin(sound.head.yaw); if (Math.abs(vx) > .45 && h.tip.y > TABLE.y + .10) { const s = Math.sign(vx); if (s !== h.dir) { h.dir = s; h.flips = (h.flips || []).filter(t => time - t < 1.3); h.flips.push(time); if (h.flips.length >= 4 && !h.held) { folk.waved = 2; h.flips = []; } } }
  if (!h.held && h.spin == null && !(h.mouse && !h.trig)) {
    if (inR(h.tip.x, h.tip.z, TABLE) && h.tip.y > TABLE.y - .10) { const s = support(h.tip.x, h.tip.z); if (s.name === 'table' && h.tip.y < TABLE.y + .010) { for (let k = 0; k <= 4; k++) { tmp.lerpVectors(h.was, h.tip, k / 4); if (h.was.y > 0) dust(tmp.x, tmp.z, .0125, -120); } }
      if (s.name === 'board' && !h.near && h.tip.y < s.y + .001) { const f = clamp((h.tip.y - TABLE.y - BOARD.h) / DOUGH.h, .18, 1) * dough.full; if (dough.each(h.tip.x, h.tip.z, .0095, (q, x, z) => { const k = Math.hypot(x, z) / .0095; return k > 1 ? undefined : Math.min(dough.a[q], f + (dough.a[q] - f) * k * k * k); }) > 14 && time > (h.sq || 0)) { h.sq = time + .16; sound.squish(h.tip); buzz(h, .25, 20); } } }
    const px = PANE.x - .045; if (h.tip.x > px && Math.abs(h.tip.y - PANE.y) < PANE.h / 2 && Math.abs(h.tip.z - PANE.z) < PANE.w / 2) wipe(h);
  }
  h.was.copy(h.tip);
}
function wipe(h) { const n = room.frostN, m = room.frost, R = n * .052; let hit = 0; for (let k = 0; k <= 3; k++) { tmp.lerpVectors(h.was.x > PANE.x - .2 ? h.was : h.tip, h.tip, k / 3); const cx = ((tmp.z - PANE.z) / PANE.w + .5) * n, cy = ((tmp.y - PANE.y) / PANE.h + .5) * n; for (let j = Math.max(0, cy - R | 0); j < Math.min(n, cy + R); j++) for (let i = Math.max(0, cx - R | 0); i < Math.min(n, cx + R); i++) { const d = Math.hypot(i - cx, j - cy) / R, v = d < 1 ? Math.min(m[i + n * j], 255 * d ** 4) : 999; if (v < m[i + n * j] - 1) { m[i + n * j] = v; hit++; } } } if (hit) { room.frostTex.needsUpdate = true; if (hit > 8 && time > (h.sqk || 0)) { h.sqk = time + .13; sound.squeak(h.tip); buzz(h, .15, 20); } } }

// ---------- what a held thing does ----------
function carry(h, dt) {
  const i = h.held; if (!i) return; const hy = yawOf(h.q) + i.levelYaw;
  if (i.kind === 'cookie') { i.q.copy(h.q).multiply(i.relQ); i.pos.copy(i.relP).applyQuaternion(h.q).add(h.tip); if (h.mouse) flat(i, i.q); // a bite?
    if (!h.mouse) { const m = tmp3.set(0, -.085, -.075).applyQuaternion(headQ).add(head).clone(); if (time > (i.quiet || 0) && i.pos.distanceTo(m) < .085) { i.quiet = time + .75; bite(i, h, m); } } }
  else if (i.kind === 'candy') { i.pos.copy(h.tip); i.q.copy(h.q).multiply(i.relQ); if (!h.mouse && i.pos.distanceTo(tmp3.set(0, -.085, -.075).applyQuaternion(headQ).add(head)) < .05) { sound.crunch(i.pos); h.held = null; dropCandy(i); } }
  else if (i.kind === 'cutter') { const s = support(h.tip.x, h.tip.z), base = s.name === 'board' ? TABLE.y + BOARD.h : s.y; tmp.set(h.tip.x, h.tip.y - .038, h.tip.z); const low = tmp.y < base + .09 && s.name !== 'floor'; tq.setFromAxisAngle(UP, hy); if (!low) tq.copy(h.q).multiply(i.relQ); i.q.slerp(tq, Math.min(1, dt * 16)); if (!low) tmp.set(0, -.038, 0).applyQuaternion(i.q).add(h.tip); if (s.name !== 'floor' && tmp.y < base) tmp.y = base; i.pos.copy(tmp); if (tmp.y > base + DOUGH.h + .008) i.armed = true; else if (i.armed && s.name === 'board' && tmp.y <= base + .0025) { i.armed = false; i.q.copy(tq.setFromAxisAngle(UP, hy)); stamp(i, h); } }
  else if (i === pin) { i.yaw = hy; const s = support(h.tip.x, h.tip.z), y = s.y + PIN.r, dx = h.tip.x - i.pos.x, dz = h.tip.z - i.pos.z; tq.setFromAxisAngle(UP, i.yaw); const on = h.tip.y < y + .004 && s.name !== 'floor' && s.name !== 'house', low = h.tip.y < y + .08 && s.name !== 'floor'; const m = -dx * Math.sin(-i.yaw) + dz * Math.cos(i.yaw);
    if (on && s.name === 'board') { const moved = Math.hypot(dx, dz), c = Math.cos(i.yaw), n = Math.sin(i.yaw), steps = Math.min(8, Math.ceil(moved / .008)); let hit = 0; for (let k = 1; k <= steps; k++) { const x = i.pos.x + dx * k / steps, z = i.pos.z + dz * k / steps; hit += dough.each(x, z, .10, (q, ax, az) => { const u = ax * c - az * n, v = ax * n + az * c; if (Math.abs(u) > .097 || Math.abs(v) > .013) return undefined; const to = dough.mask[q] * dough.full; return dough.a[q] + (to - dough.a[q]) * .45; }); } h.rolling = Math.min(1, Math.abs(m) / Math.max(dt, .004) * 2.5); if (hit > 20) buzz(h, .12, 14); }
    if (on) i.roll += m / PIN.r; i.pos.set(h.tip.x, s.name === 'floor' ? h.tip.y : Math.max(y, h.tip.y), h.tip.z); if (!low) tq.copy(h.q).multiply(i.relQ); tq.multiply(tq2.setFromAxisAngle(tmp.set(1, 0, 0), low ? i.roll : 0)); i.q.slerp(tq, low && on ? 1 : Math.min(1, dt * 14)); }
  else if (i.kind === 'bag') { tmp.set(0, -.62, -.78).normalize().applyQuaternion(h.q); if (h.mouse) tmp.set(-.25, -.85, -.35).normalize(); tq.setFromUnitVectors(UP, tmp2.copy(tmp).negate()); i.q.slerp(tq, Math.min(1, dt * 18)); i.pos.copy(h.tip).addScaledVector(tmp, h.mouse ? 0 : .045); if (h.mouse && !h.trig) i.pos.y += .03; if (h.trig) pipe(h, dt); else h.last = null; const k = h.trig ? 1 : 0; i.sq = (i.sq || 0) + (k - (i.sq || 0)) * Math.min(1, dt * 12); i.mesh.scale.set(1 - .10 * i.sq, 1, 1 - .10 * i.sq); }
  else if (i === sieve) { tq.setFromAxisAngle(UP, yawOf(h.q)); i.q.slerp(tq, Math.min(1, dt * 12)); i.pos.copy(h.tip); if (h.mouse) i.pos.y += .10; const v = Math.hypot(h.v.x, h.v.z) + Math.abs(h.v.y) * .6; i.shake += ((h.trig ? 1 : v > .16 ? Math.min(1, v * 1.6) : 0) - i.shake) * Math.min(1, dt * 10); if (i.shake > .08) sprinkle(h, dt); }
}
function stamp(i, h) {
  const f = KINDS[i.shape].f, c = Math.cos(yawOf(i.q)), s = Math.sin(yawOf(i.q)), at = (x, z) => [x * c - z * s, -(x * s + z * c)]; let n = 0, full = 0; dough.each(i.pos.x, i.pos.z, .075, (q, x, z) => { const [a, b] = at(x, z); if (f(a, b) < -.001) { n++; if (dough.a[q] > dough.full * .42) full++; } return undefined; });
  buzz(h, .9, 45); if (full < n * .86 || n * (DOUGH.w / dough.w) * (DOUGH.d / dough.h) < .0022) { sound.tap(i.pos); if (n > 40 && told.has('cut')) tip('holes'); return; } sound.cut(i.pos); if (cookies.some(k => k.at === 'rest' && k.bake < .1 && Math.abs(k.pos.y - TABLE.y - BOARD.h - HALF) < .004 && Math.hypot(k.pos.x - i.pos.x, k.pos.z - i.pos.z) < .03)) return;
  dough.each(i.pos.x, i.pos.z, .078, (q, x, z) => { const [a, b] = at(x, z), d = f(a, b); return d < .0016 ? 0 : d < .006 ? dough.a[q] * (.75 + .25 * (d - .0016) / .0044) : undefined; }); cookie(i.shape, i.pos.x, TABLE.y + BOARD.h + HALF, i.pos.z, yawOf(i.q)); grains.burst(i.pos, 8, .10, [C('#a87444')], .4, .004, 1.5); tip('cut', 9);
}
function sprinkle(h, dt) {
  h.sifting = sieve.shake; const c = tmp3.set(0, -.02, -.092).applyQuaternion(sieve.q).add(sieve.pos).clone(), n = Math.min(9, dt * 260 * sieve.shake); for (let k = Math.random(); k < n; k++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * .040, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (k < 5) grains.emit(tmp.set(x, c.y, z), tmp2.set((Math.random() - .5) * .04, -.1, (Math.random() - .5) * .04), SUGAR, .34, .0026, 5);
    const l = house.worldToLocal(tmp.set(x, c.y, z)); if (Math.hypot(l.x, l.z) < HOUSE.r) { const S = house.sugar, u = (l.x / .36 + .5) * 64, v = (l.z / .36 + .5) * 64; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = u + i | 0, b = v + j | 0; if (a >= 0 && b >= 0 && a < 64 && b < 64) S.a[a + 64 * b] = Math.min(255, S.a[a + 64 * b] + (i || j ? 7 : 16)); } S.dirty = true; continue; }
    let hit = false; for (const o of cookies) { if (o.at === 'gone' || !o.mesh.visible || o.pos.y > c.y || Math.hypot(o.pos.x - x, o.pos.z - z) > .055) continue; const u = o.mesh.u.uSugar; u.value = Math.min(1, u.value + .0045); hit = o.at === 'rest'; } if (!hit || Math.random() < .5) dust(x, z, .010, 26); }
}
function bite(i, h, m) {
  if (i.awake) { sound.voice?.('eek', i.pitch, i.pos); buzz(h, .7, 60); letGo(h); if (i.shape === 'person' || i.shape === 'deer') folk.hop(i, folk.spot(i, i.pos.x, -.4, .4), .10, 'idle'); return; } if (i.bake < .3) return;
  const l = i.mesh.worldToLocal(m), a = Math.atan2(l.y, l.x) + (i.bites ? (Math.random() - .5) * 1.4 : 0), R = .055; let r = R; while (r > 0 && i.f(Math.cos(a) * r, Math.sin(a) * r) > 0) r -= .002; if (i.bites < 3) i.mesh.u.uBite.value[i.bites].set(Math.cos(a) * r, Math.sin(a) * r, .017 + .004 * Math.random()); i.bites++; sound.crunch(i.pos); buzz(h, .6, 70); grains.burst(i.pos, 12, .2, CRUMBS, .6, .0045, 3);
  for (const k of i.candy.slice()) if (Math.hypot(k.lp.x - Math.cos(a) * r, k.lp.y - Math.sin(a) * r) < .02) dropCandy(k); if (i.bites > 3) remove(i);
}

// ---------- everything that is not in a hand ----------
function physics(dt) {
  for (const i of items.slice()) {
    if (i.at === 'home') { const k = Math.min(1, (time - i.t0) / .55), e = k * k * (3 - 2 * k); i.pos.lerpVectors(i.p0, i.home, e).y += Math.sin(e * Math.PI) * .10; i.q.slerpQuaternions(i.q0, i.homeQ, e); if (k >= 1) { i.at = 'rest'; sound.tap(i.pos); i.mesh.scale.setScalar(1); if (i === pin) i.yaw = 0; } continue; }
    if (i.at === 'fall') { i.vel.y -= 5.5 * dt; i.pos.addScaledVector(i.vel, dt); i.pos.x = clamp(i.pos.x, ROOM.left + .1, PANE.x - .035); i.pos.z = clamp(i.pos.z, ROOM.back + .04, ROOM.front - .1); const half = i.kind === 'candy' ? i.r * .6 : i.kind === 'pin' ? PIN.r : i.kind === 'cutter' ? 0 : HALF; let s = support(i.pos.x, i.pos.z), y = s.y + half;
      if (s.name !== 'floor' && i.pos.y < s.y - .10) { s = { y: 0, name: 'floor' }; y = half; if (i.pos.z < TABLE.z1 + .05) i.pos.z = TABLE.z1 + .05; }
      if (i.kind === 'candy') { const t = i.pos.y < y + .30 && touching(i.pos, .010 + i.r, false); if (t && i.vel.y < 0) { stick(i, t); continue; } } else if (s.name === 'house') { tmp.set(i.pos.x - house.position.x, 0, i.pos.z - house.position.z + .001).normalize(); i.pos.x = house.position.x + tmp.x * (HOUSE.r + .05); i.pos.z = clamp(house.position.z + Math.abs(tmp.z) * (HOUSE.r + .05), -.7, TABLE.z1 - .05); continue; }
      else y = Math.max(y, stack(i, y, half)); flat(i, tq); i.q.slerp(tq, Math.min(1, dt * 14));
      if (i.pos.y <= y) { const hard = -i.vel.y; i.pos.y = y; if (hard > .9 && i.kind !== 'cookie') { i.vel.y = hard * .28; i.vel.x *= .5; i.vel.z *= .5; sound.tap(i.pos, .5); } else { i.at = 'rest'; i.q.copy(i.kind === 'candy' ? i.q : tq); i.vel.set(0, 0, 0); if (i.kind === 'cutter') sound.metal(i.pos); else sound.tap(i.pos, i.kind === 'candy' ? .3 : .7); if (i === pin) i.yaw = yawOf(i.q); if (s.name === 'table' && i.kind === 'cookie') puff(i.pos, 4); i.floorT = s.name === 'floor' ? time : 0; i.where = s.name; } } }
    else if (i.at === 'rest') { if (i.floorT && time - i.floorT > 1.6) { i.floorT = 0; if (i.kind === 'candy') { dropCandy(i); continue; } if (i.kind === 'cookie') { const p = folk.spot(i, -.4, -.34, .5); i.home.copy(p); i.home.y += HALF; i.homeQ.copy(FLAT); } goHome(i); continue; }
      if (i.kind === 'cookie' && !i.floorT) { const s = support(i.pos.x, i.pos.z), y = Math.max(s.y + HALF, stack(i, s.y + HALF, HALF)); if (i.pos.y > y + .004 && !(s.name === 'board' && i.bake < .1 && i.pos.y - y < .02)) { i.at = 'fall'; i.vel.set(0, 0, 0); } } }
  }
}
/** Cookies can lie on one another. */
function stack(i, y, half) { if (i.kind !== 'cookie') return y; for (const c of cookies) if (c !== i && c.at === 'rest' && c.pos.y < i.pos.y + .002 && Math.hypot(c.pos.x - i.pos.x, c.pos.z - i.pos.z) < .048) y = Math.max(y, c.pos.y + HALF * 1.1 + half * 1.1); return y; }
function bake(dt) {
  for (const c of cookies.slice()) { const inside = c.pos.x < OVEN.x + .02 && c.pos.x > OVEN.x - OVEN.deep && Math.abs(c.pos.z - OVEN.z) < OVEN.w / 2 && c.pos.y > OVEN.y - .02 && c.pos.y < OVEN.y + .2; if (inside && c.at !== 'gone') { if (c.awake && c.at === 'live' && c.shape !== 'star') { sound.voice('eek', c.pitch || 1, c.pos); folk.leave(c); folk.hop(c, folk.spot(c, -.4, -.4, .3), .12, 'idle'); continue; } const was = c.bake; c.bake = Math.min(1.9, c.bake + dt * (c.bake < 1 ? 1 / 8 : 1 / 38)); c.mesh.u.uBake.value = c.bake; if (was < 1 && c.bake >= 1) { sound.ding(c.pos); tip('golden'); c.hot = time; sparks.burst(c.pos, 16, .12, GOLD, .9, .008, -.1); } } else if (c.hot && time - c.hot > 14) c.hot = 0; if (c.hot && Math.random() < dt * 7) sparks.emit(tmp.copy(c.pos).add(tmp2.set((Math.random() - .5) * .06, .01, (Math.random() - .5) * .06)), tmp2.set(0, .09, 0), STEAM, 1.4, .020, -.06);
    if (!c.awake && c.deco >= 9 && time - c.decoT > 1.1 && !all.some(h => h.last?.owner === c)) { if (c.bake > .5) { const p = c.tint.clone().divideScalar(Math.max(1, c.tintN)), m = Math.max(p.x, p.y, p.z, .01); c.color.setRGB(p.x / m, p.y / m, p.z / m); const white = Math.min(p.x, p.y, p.z) / m > .55; if (white || !c.tintN) c.color.set('#ffc860'); c.lying = c.at !== 'held'; c.mesh.u.uGlowC.value.set(c.color.r, c.color.g * .9 + .06, c.color.b * .8 + .04); c.at = c.at === 'held' ? 'held' : 'live'; folk.wake(c); if (!told.has('woke')) { later(3.5, () => tip('woke', 8)); } hint.say(''); for (const h of all) buzz(h, .5, 120); } else tip('raw'); } }
}
const puff = (p, n) => { for (let i = 0; i < n; i++) grains.emit(tmp.copy(p), tmp2.set((Math.random() - .5) * .25, .06 + Math.random() * .08, (Math.random() - .5) * .25), SUGAR, .45, .0024, 1.2); };
function footprint(x, z, r) { const s = support(x, z, null, true); if (s.name === 'board' && dough.at(x, z) > .003) dough.each(x, z, r * .8, (q, a, b) => Math.hypot(a, b) < r * .8 ? dough.a[q] * .90 : undefined); else dust(x, z, r, -130); }
const world = { head, house: null, cookies, sound, sparks, support, blocked, puff, footprint, buzz, say: k => tip(k), nearHand(p) { let b = { d: 9, h: mouse }; for (const h of all) if (h.on) { const d = h.tip.distanceTo(p); if (d < b.d) b = { d, h }; } return b; } };

// ---------- light that things give ----------
const M4 = new THREE.Matrix4(), one = V(), pt = V();
function shine(dt) {
  mix(U.uLamp, U.lampOn ? 1 : 0, dt, 7); mix(U.uHouse, folk.home.length ? .7 + .15 * Math.min(2, folk.home.length) : 0, dt, 3); U.uHome.value.set(0, .10, .02).applyAxisAngle(UP, house.rotation.y).add(house.position); U.uFire.value = 1; glows.begin(); let n = 0;
  for (const l of room.lights) glows.add(l.p, l.c, .013, .75 + .25 * Math.sin(time * 1.7 + l.p.x * 40 + l.p.z * 30)); const dark = 1.15 - .35 * U.uLamp.value;
  for (const c of cookies) { if (!c.awake || !c.mesh.visible) continue; const u = c.mesh.u; if (c.shape === 'star') { mix(u.uGlow, 1, dt, 2); if (n < STARS) { U.uStar.value[n].set(c.pos.x, c.pos.y, c.pos.z + .012, u.uGlow.value * dark * (.95 + .05 * Math.sin(time * 5 + c.phase))); U.uStarC.value[n++].set(c.color.r, c.color.g, c.color.b); } glows.add(c.pos, c.color, .11, .20 * u.uGlow.value * dark); }
    else if (c.shape === 'tree' && c.s !== 'hop') { c.lamps ||= contour(c.f, KINDS.tree.size, -.004).filter((_, i, a) => i % Math.round(a.length / 13) === 0).filter(p => p[1] > -.032); c.up = Math.min(1, (c.up || 0) + dt * .8); c.lamps.forEach(([x, y], i) => { for (const s of [1, -1]) { bend(3, c.pose, pt.set(x, y, s * .0068)); c.mesh.localToWorld(pt); glows.add(pt, room.lights[i % 7].c, .0062, c.up * (.65 + .35 * Math.sin(time * 3 + i * 2.1)) * dark); } }); bend(3, c.pose, pt.set(0, .061, 0)); c.mesh.localToWorld(pt); glows.add(pt, GOLD[0], .017, c.up * dark); }
    else if (c.shape === 'deer' && c.nose) { bend(2, c.pose, pt.set(.055, .027, 0)); c.mesh.localToWorld(pt); glows.add(pt, C1, .030, .75 + .25 * Math.sin(time * 4)); if (c.s === 'fly' && n < STARS) { U.uStar.value[n].set(pt.x, pt.y, pt.z, .22 * dark); U.uStarC.value[n++].set(1, .16, .08); } } }
  for (; n < STARS; n++) U.uStar.value[n].w = 0; glows.end();
}
const C1 = C('#ff2a18');
function placeCandies() {
  const n = candyMeshes.map(() => 0); for (const k of candies) { if (k.at === 'gone') continue; let s = k.r; if (k.at === 'stuck') { const o = k.owner; if (o.shape) { if (o.at === 'gone') { k.at = 'gone'; continue; } if (!o.mesh.visible) continue; bend(KINDS[o.shape].id, o.mesh.u.uPose.value, k.pos.copy(k.lp)); o.mesh.localToWorld(k.pos); k.q.copy(o.mesh.quaternion).multiply(k.lq); } else { house.localToWorld(k.pos.copy(k.lp)); k.q.copy(house.quaternion).multiply(k.lq); } } const m = candyMeshes[k.type]; if (n[k.type] >= 180) continue; M4.compose(k.pos, k.q, one.set(s, s, s)); m.setMatrixAt(n[k.type], M4); m.setColorAt(n[k.type]++, k.color); }
  candyMeshes.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }); for (let i = candies.length - 1; i >= 0; i--) if (candies[i].at === 'gone') dropCandy(candies[i]);
}
function tune(i) { sound.tune(i); radioWant = i >= 0 ? 1 : 0; } let radioWant = 0; U.lampOn = true;

// ---------- walking ----------
const stick_ = { turned: false };
function walk(dt) { for (const h of hands) { const a = h.src?.gamepad?.axes; if (!a || a.length < 4) continue; const x = a[2], y = a[3]; if (h.src.handedness === 'left') { if (Math.hypot(x, y) > .15) move(x, y, dt); } else if (Math.abs(x) > .6) { if (!stick_.turned) { stick_.turned = true; const k = -Math.sign(x) * Math.PI / 6; tmp.copy(head); rig.position.sub(tmp).applyAxisAngle(UP, k).add(tmp); rig.rotation.y += k; } } else if (Math.abs(x) < .3) stick_.turned = false; } }
function move(x, y, dt) { const f = V(0, 0, -1).applyQuaternion(headQ), a = Math.atan2(-f.x, -f.z), c = Math.cos(a), s = Math.sin(a), px = clamp(head.x + (x * c + y * s) * dt * .9, head.z < .55 ? OVEN.x + .20 : ROOM.left + .3, ROOM.right - .22), pz = clamp(head.z + (y * c - x * s) * dt * .9, head.x < OVEN.x + .19 ? .66 : TABLE.z1 + .10, ROOM.front - .75); rig.position.x += px - head.x; rig.position.z += pz - head.z; }

// ---------- every frame ----------
let ticks = 0, needPose = false, frostT = 0;
function frame(dt) {
  time += dt; U.uTime.value = time; if (!room) return; const cam = camera; cam.updateWorldMatrix(true, false);
  if (inXR()) { if (needPose) placeRig(); head.copy(camera.position).applyMatrix4(rig.matrixWorld); camera.getWorldQuaternion(headQ); } else { rig.position.set(0, 0, 0); rig.rotation.y = 0; const tall = innerHeight > innerWidth; camera.position.set(view.x, tall ? 1.72 : 1.62, tall ? .24 : .26); camera.rotation.set(view.p, view.y, 0, 'YXZ'); head.copy(camera.position); camera.getWorldQuaternion(headQ); camera.updateMatrixWorld(); }
  { const f = tmp.set(0, 0, -1).applyQuaternion(headQ); sound.head.x = head.x; sound.head.z = head.z; sound.head.yaw = Math.atan2(-f.x, -f.z); }
  for (const h of all) h.piping = h.rolling = h.sifting = 0; if (inXR()) { readHands(dt); walk(dt); } else if (started) aim(dt); for (const h of all) carry(h, dt); runClock(); physics(dt); bake(dt);
  const max = k => all.reduce((a, h) => Math.max(a, h[k] || 0), 0), busy = all.find(h => h.piping || h.rolling || h.sifting); let clear = 0; const beat = started && sound.update({ fire: 1, oven: OV, window: PANE, radio: room.radio.position, pipe: max('piping'), roll: max('rolling'), sift: max('sifting'), at: busy ? busy.tip : null, clear }); mix(room.radioOn, radioWant * (.7 + Math.min(.5, sound.level * 3)), dt, 9);
  if (Math.abs(house.spin) > .01 && !all.some(h => h.spin != null)) { house.rotation.y += house.spin * dt; house.spin *= Math.exp(-dt * 1.6); } room.pull = Math.max(0, (room.pull || 0) - dt * 4); room.cord.position.copy(room.cordAt).y -= .035 * Math.sin(room.pull * Math.PI); room.cord.rotation.z = Math.sin(time * 1.3) * .006;
  house.updateMatrixWorld(); folk.update(dt, time, beat); for (const c of cookies) c.mesh.updateMatrixWorld(); shine(dt); placeCandies();
  if (time > frostT) { frostT = time + .5; const m = room.frost; for (let q = 0; q < m.length; q++) if (m[q] < 150) m[q] += Math.random() < .35 ? 1 : 0; room.frostTex.needsUpdate = true; }
  for (const i of items) if (i.mesh && i.kind !== 'bag' && !(i.awake && i.at === 'live')) { const s = i.mesh.scale.x + ((i.at !== 'held' && all.some(h => h.on && h.near === i) ? 1.05 : 1) - i.mesh.scale.x) * Math.min(1, dt * 14); i.mesh.scale.setScalar(s); }
  if (!told.has('bag') && started && Math.random() < dt * 5) sparks.emit(tmp.copy(room.stand[Math.random() * 3 | 0]).add(tmp2.set((Math.random() - .5) * .05, .05 + Math.random() * .1, .02)), tmp2.set(0, .03, 0), GOLD[0], 1, .008, 0);
  if (DUST.dirty) { DUST.tex.needsUpdate = true; DUST.dirty = false; } if (house.sugar.dirty) { house.sugar.tex.needsUpdate = true; house.sugar.dirty = false; }
  hint.update(dt); sparks.flush(); grains.flush(); if (U.uLamp.value > .02 && ticks++ % 2 === 0) castShadows(renderer, scene); renderer.render(scene, camera);
}
const OV = V(OVEN.x - .3, OVEN.y, OVEN.z);
/** Puts you in front of the table, wherever the headset thinks its middle is, and lifts you if you sit. */
function placeRig() { const pose = renderer.xr.getFrame()?.getViewerPose(renderer.xr.getReferenceSpace()); if (!pose) return; needPose = false; const p = V().copy(pose.transform.position), o = pose.transform.orientation, f = V(0, 0, -1).applyQuaternion(tq.set(o.x, o.y, o.z, o.w)), y = Math.atan2(-f.x, -f.z); rig.rotation.y = -y; rig.position.copy(p).setY(0).applyAxisAngle(UP, -y).negate(); rig.position.y = p.y < 1.38 ? 1.54 - p.y : 0; rig.updateMatrixWorld(true); }

// ---------- without a headset: the pointer is a hand. Press and drag things, or tap to take and tap to put down ----------
const view = { x: .05, y: 0, p: -.66 }, ray = new THREE.Raycaster(), ptr = { x: 0, y: 0, seen: false, down: false, d: 0, look: false, t: 0 }, keys = new Set(); const el = renderer.domElement;
/** Where the pointer meets the kitchen: tables and shelves as flat pieces, the house and, for icing, the cookies. */
function pointAt() {
  const r = ray.ray, best = { t: 9, p: V(), n: V(0, 1, 0), what: '' }, plane = (y, rect, what) => { const t = (y - r.origin.y) / r.direction.y; if (t > 0 && t < best.t) { r.at(t, tmp); if (inR(tmp.x, tmp.z, rect)) { best.t = t; best.p.copy(tmp); best.n.set(0, 1, 0); best.what = what; } } };
  plane(TABLE.y, TABLE, 'table'); plane(LEDGE.y, LEDGE, 'ledge'); plane(SILL.y, SILL, 'sill'); plane(OVEN.y, { x0: OVEN.x - OVEN.deep, x1: OVEN.x + .06, z0: OVEN.z - OVEN.w / 2, z1: OVEN.z + OVEN.w / 2 }, 'oven'); plane(TABLE.y + BOARD.h, { x0: BOARD.x - BOARD.w / 2, x1: BOARD.x + BOARD.w / 2, z0: BOARD.z - BOARD.d / 2, z1: BOARD.z + BOARD.d / 2 }, 'board');
  for (const c of cookies) if (c.mesh.visible && c.at !== 'held') { const o = c.mesh.worldToLocal(tmp.copy(r.origin)).clone(), d = c.mesh.worldToLocal(tmp.copy(r.origin).add(r.direction)).sub(o), t = ((o.z > 0 ? HALF : -HALF) - o.z) / d.z; if (t > 0 && t < best.t) { o.addScaledVector(d, t); if (c.f(o.x, o.y) < .003) { best.t = t; r.at(t, best.p); best.n.set(0, 0, 0); best.what = 'cookie'; best.it = c; } } }
  { const o = house.worldToLocal(tmp.copy(r.origin)).clone(), d = tmp2.copy(r.direction).applyAxisAngle(UP, -house.rotation.y).clone(), R = new THREE.Ray(o, d); for (const { t, n } of house.tris) if (R.intersectTriangle(t.a, t.b, t.c, true, tmp)) { const k = tmp.distanceTo(o); if (k < best.t && !(tmp.y < .001 && Math.hypot(tmp.x, tmp.z) > HOUSE.r)) { best.t = k; r.at(k, best.p); best.n.copy(n).applyAxisAngle(UP, house.rotation.y); best.what = 'house'; } } }
  { const t = (PANE.x - .02 - r.origin.x) / r.direction.x; if (t > 0 && t < best.t) { r.at(t, tmp); if (Math.abs(tmp.y - PANE.y) < PANE.h / 2 && Math.abs(tmp.z - PANE.z) < PANE.w / 2) { best.t = t; best.p.copy(tmp); best.n.set(0, 0, 0); best.what = 'window'; } } } return best.what ? best : null;
}
/** Items by how close they look to the pointer. */
function under() { let b = null, d = Math.max(22, innerHeight * .032); const see = (i, p, k = 0) => { const q = tmp3.copy(p).project(camera); if (q.z > 1) return; const e = Math.hypot((q.x * .5 + .5) * innerWidth - ptr.x, (.5 - q.y * .5) * innerHeight - ptr.y) - k; if (e < d) { d = e; b = i; } }, px = innerHeight / 900; for (const i of items) { if (['held', 'gone', 'stuck', 'home'].includes(i.at) || (i.mesh && !i.mesh.visible)) continue; if (i.kind === 'bag') { see(i, tmp.set(0, .07, 0).add(i.pos), 14 * px); see(i, tmp.set(0, .13, 0).add(i.pos), 10 * px); } else if (i.kind === 'pin') for (const x of [-.12, -.06, 0, .06, .12]) see(i, tmp.set(x, 0, 0).applyQuaternion(i.q).add(i.pos), 4 * px); else if (i === sieve) { see(i, i.pos); see(i, tmp.set(0, 0, -.09).applyQuaternion(i.q).add(i.pos), 24 * px); } else see(i, i.pos, i.kind === 'candy' ? -8 : (i.awake ? 22 : i.kind === 'cutter' ? 18 : 12) * px); } for (const w of room.bowls) see(w, w.p, 20 * px); see(room.radio, tmp.copy(room.radio.position).add(V(0, .05, .03)), 30 * px); see(room.cord, room.cord.position, 12 * px); return b; }
function aim(dt) {
  const h = mouse; h.on = ptr.seen; if (!ptr.seen) return; ray.setFromCamera(tmp2.set(ptr.x / innerWidth * 2 - 1, 1 - ptr.y / innerHeight * 2, 0), camera); const a = pointAt(); h.q.setFromAxisAngle(UP, 0); h.aim = a; if (a) { const i = h.held; h.tip.copy(a.p); if (i) { if (i.kind === 'cookie') h.tip.y += .05; else if (i.kind === 'cutter') h.tip.y += h.press ? .02 : .085; else if (i === pin) h.tip.y += h.trig ? -.01 : .05; else if (i.kind === 'candy') h.tip.addScaledVector(a.n, .008); } }
  if (ptr.down && ptr.d > 20 && !ptr.look && (h.held?.kind === 'cookie' || h.held?.kind === 'candy')) { const e = clamp(ptr.x / innerWidth, 0, 1), k = e < .10 ? 1 - e / .10 : e > .90 ? -(e - .90) / .10 : 0; if (k) view.y = clamp(view.y + k * dt * 1.3, -1.9, 1.5); }
  h.trig = ptr.down && !ptr.look; if (h.press) { h.press -= dt; if (h.press <= 0) h.press = 0; } feel(h, dt); if (h.held?.kind !== undefined) h.near = null; else h.near = under(); el.style.cursor = h.held ? 'grabbing' : h.near ? 'grab' : 'default';
}
function down(e) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.seen = true; ptr.d = 0; ptr.t = time; ptr.id = e.pointerId; if (!started || inXR()) return; el.setPointerCapture?.(e.pointerId); const h = mouse; mouse.was.set(0, -9, 0); aim(.016); h.v.set(0, 0, 0); ptr.down = true; ptr.took = false; ptr.look = false;
  if (h.held) { if (!h.aim) ptr.look = true; return; } const i = under(); if (i) { if (i === room.cord || i === room.radio) { const keep = h.tip.clone(); h.tip.copy(i.position); if (i === room.radio) h.tip.y += .05; grab(h, 'mouse'); h.tip.copy(keep); ptr.look = true; return; } ptr.took = true; hold(h, room.bowls.includes(i) ? candy(i.i, h.tip) : i, 'mouse'); if (i.kind === 'cookie') i.relP?.set(0, 0, 0); return; }
  if (h.aim?.what === 'house' || (h.aim && Math.hypot(h.tip.x - house.position.x, h.tip.z - house.position.z) < HOUSE.r + .02)) { ptr.turn = true; return; } if (!h.aim || h.aim.what === 'ledge') ptr.look = true; }
el.addEventListener('pointerdown', down);
el.addEventListener('pointermove', e => { const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; if (e.pointerType === 'mouse') ptr.seen = true; if (!ptr.down) return; ptr.d += Math.hypot(dx, dy); const k = camera.fov / 57.3 / innerHeight; if (ptr.look) { view.y = clamp(view.y + dx * k, -1.9, 1.9); view.p = clamp(view.p + dy * k, -1.25, .5); } else if (ptr.turn) house.rotation.y += dx * .012; });
const up = () => { if (!ptr.down) return; ptr.down = false; ptr.turn = false; const h = mouse, i = h.held; h.trig = false; h.last = null; const tapped = ptr.d < 10; if (!i || (ptr.took && tapped)) { ptr.look = false; return; } // a tap takes a thing up; the next tap puts it down
  if (i.tool) { if ((ptr.look || h.aim?.what === 'ledge') && tapped) letGo(h); } else if (i.kind === 'cutter' && h.aim?.what === 'board') { h.press = .3; aim(.016); i.armed = true; } else if (i === pin && h.aim?.what === 'board') { /* keep rolling */ } else if (!ptr.look || tapped) { if (!h.aim) { goHome(i); h.held = null; i.hand = null; if (i.kind === 'candy') dropCandy(i); else if (i.awake) folk.settle(i); } else { h.v.set(0, 0, 0); letGo(h); } } ptr.look = false; };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'a') view.y = clamp(view.y + .12, -1.9, 1.9); if (e.key === 'ArrowRight' || e.key === 'd') view.y = clamp(view.y - .12, -1.9, 1.9); if (e.key === 'Escape' && mouse.held) letGo(mouse); });

// ---------- setting up ----------
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = clamp(2 * Math.atan(Math.tan(.62) / Math.min(1.35, camera.aspect)) * 57.3, 48, 84); camera.updateProjectionMatrix(); } addEventListener('resize', size); size(); if (innerHeight > innerWidth) view.y = .36;
function begin() { if (started) return; started = true; $('#ui').classList.add('gone'); Promise.resolve(sound.ready).then(() => { if (sound.station === undefined) tune(0); }); later(1.2, () => { if (!told.has('bag')) hint.say(inXR() ? 'Pick up an icing bag and draw on a cookie' : 'Take an icing bag and draw on a cookie'); }); }
$('#begin').onclick = () => { sound.unlock(); begin(); };
$('#vr').onclick = async () => { sound.unlock(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); needPose = true; await renderer.xr.setSession(s); renderer.xr.setFoveation(0); if (mouse.held) letGo(mouse); mouse.on = false; mouse.tip.set(0, -9, 0); $('#say').classList.add('gone'); hint.say(''); begin(); s.addEventListener('end', () => { for (const h of hands) letGo(h); rig.position.set(0, 0, 0); size(); }); s.addEventListener('visibilitychange', () => sound.suspend(s.visibilityState === 'hidden')); } catch (e) { console.warn(e); $('#note').textContent = 'VR could not start. Reload the page and try again.'; } };
document.addEventListener('visibilitychange', () => { if (!inXR()) sound.suspend(document.hidden); });
async function load() {
  let done = 0; const bar = k => { done += k; $('#bar').style.transform = `scaleX(${Math.min(1, done)})`; }, breathe = () => new Promise(r => setTimeout(r));
  const [assets] = await Promise.all([loadAssets(k => bar(k * .5)), sound.load(k => bar(k * .3))]);
  const r = buildKitchen(scene, assets); bar(.08); await breathe(); dough = new Dough(); scene.add(dough.mesh); room = r; makeItems(); world.house = house; folk = new Folk(world); room = null; bar(.06); await breathe();
  for (const h of hands) for (const s of [-1, 1]) { const m = gloveMesh(s); scene.add(m); h.glove.push(m); } scene.add(glows.mesh, sparks.mesh, grains.mesh);
  measureRoom([...r.still, [house, .22]]); room = r; document.body.classList.add('ready'); $('#ui').classList.add('ready'); bar(1);
  if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) { $('#vr').hidden = false; $('#begin').classList.add('quiet'); $('#begin').textContent = 'Begin here'; } else if (/Quest|Oculus/.test(navigator.userAgent)) $('#note').textContent = 'VR needs a secure address that starts with https.';
}
let last = 0; const loop = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; frame(dt); };
if (!test) renderer.setAnimationLoop(loop); load().catch(e => { console.error(e); $('#note').textContent = 'Something did not load. Check the connection and reload.'; });
if (test) window.app = { frame, loop, renderer, scene, camera, view, items, cookies, candies, cutters, bags, hands, mouse, all, U, head, rig, hint, told, sound, world, begin, grab, hold, letGo, candy, cookie, tune, support, THREE, ptr, get folk() { return folk; }, get house() { return house; }, get dough() { return dough; }, get pin() { return pin; }, get sieve() { return sieve; }, get room() { return room; }, get time() { return time; }, run(s, dt = 1 / 60) { const gl = renderer.render; renderer.render = () => {}; for (let t = 0; t < s; t += dt) frame(dt); renderer.render = gl; } };
