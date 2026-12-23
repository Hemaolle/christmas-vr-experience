import * as THREE from 'three';
import { U, TREE, CABIN, Builder, Sparks, lit, ss } from './kit.js';
import * as W from './world.js';
import { Music } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = s => document.querySelector(s), TAU = Math.PI * 2;
const test = new URLSearchParams(location.search).has('test');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#050a1c'); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0); // foveation draws the edges in coarse tiles, which show on the Quest 2 as a shape around the tree lights
$('#stage').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, .05, 900), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);

// ---------- build the world, one piece per frame so the page stays alive ----------
const music = new Music(); let tree, lanterns, sleigh, props, sparks, orbs, train = 0;
const trees = W.planForest(), steps = [
  () => W.buildSky(scene), () => W.buildGround(scene, trees), () => W.buildForest(scene, trees), () => { tree = W.buildGreatTree(scene); }, () => W.buildCabin(scene),
  () => W.buildDeer(scene), () => { sleigh = W.buildSleigh(scene); }, () => { props = W.buildProps(scene); }, () => { lanterns = W.buildLanterns(scene); }, () => W.buildSkyText(scene, ['Merry', 'Christmas']),
  () => { W.buildSnow(scene); sparks = new Sparks(); scene.add(sparks.points); makeOrbs(); makeWisp(); makeHands(); },
];
let built = 0, heard = 0; const progress = () => { $('#bar').style.transform = `scaleX(${(built / steps.length) * .6 + heard * .4})`; };

// ---------- the guiding star ----------
let wisp, hint;
function makeWisp() {
  const b = new Builder(), sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .021 : .05; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  b.add(new THREE.ExtrudeGeometry(sh, { depth: .006, bevelThickness: .012, bevelSize: .012, bevelOffset: -.012, bevelSegments: 1 }), '#ffdf8a', { at: [0, 0, -.003], glow: .8, paint: (v, n, c) => { const q = Math.hypot(v.x, v.y) / .05; c.set('#ffd873').lerp(new THREE.Color('#ff8a1c'), Math.min(1, q * q * .9)); c.multiplyScalar(.62 + .5 * Math.max(0, n.y * .6 - n.x * .5 + .3)); } });
  wisp = new THREE.Group(); wisp.add(new THREE.Mesh(b.geometry(), lit())); scene.add(wisp);
  const gl = (size, col, a) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(col) }, uA: { value: a }, uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); float s=length(modelMatrix[0].xyz); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }',
    fragmentShader: `uniform vec3 uC; uniform float uA,uTime; varying vec2 v; void main(){ float r=length(v); if(r>1.) discard; float a=atan(v.y,v.x); float ray=pow(abs(cos(a*2.)),40.)*.55+pow(abs(cos(a*2.+.785)),60.)*.25; float g=pow(1.-r,3.5)+ray*pow(1.-r,2.)*(.8+.2*sin(uTime*3.));
      gl_FragColor=vec4(uC*g*uA,1.);
      #include <colorspace_fragment>
    }` })); m.renderOrder = 6; return m; };
  const g = gl(.5, '#ffc05a', .5); wisp.add(g); wisp.glow = g; const tg = gl(5.2, '#ffc766', 0); tg.position.copy(tree.topWorld); scene.add(tg); tree.glow = tg;
  hint = label(['Reach out and touch the star'], 1.0); hint.position.set(0, 1.86, -1.35); scene.add(hint);
}
function label(lines, w) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.font = 'italic 62px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(4,8,30,.8)'; g.shadowBlur = 7; g.fillStyle = '#fff3d6'; g.fillText(lines[0], 512, 64); g.fillText(lines[0], 512, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.renderOrder = 7; return m;
}

// ---------- glass bells that hang in the air around you ----------
const ORBS = 9;
function makeOrbs() {
  const geo = new THREE.SphereGeometry(1, 24, 16), m = new THREE.InstancedMesh(geo, W.glass(true), ORBS); const pal = ['#ff6b6b', '#ffb84d', '#ffe07a', '#7be08a', '#59d6d0', '#6fb0ff', '#a78bff', '#ff8ad0', '#ffffff'];
  const g = new THREE.InstancedBufferAttribute(new Float32Array(ORBS), 1); geo.setAttribute('aG', g); orbs = { m, g, list: [] }; m.frustumCulled = false; m.renderOrder = 4;
  for (let i = 0; i < ORBS; i++) { const a = (i / (ORBS - 1) - .5) * 2.5; const c = new THREE.Color(pal[i]); m.setColorAt(i, c); orbs.list.push({ base: V(Math.sin(a) * .74, 1.08 + .16 * Math.cos(i * 2.1), -Math.cos(a) * .74), p: V(), c, hit: 0, r: .062, cool: 0 }); }
  scene.add(m);
}
let orbShow = 0;
function ring(i, hand) {
  const o = orbs.list[i]; if (o.cool > 0) return; o.cool = .28; o.hit = 1; music.chime(i, o.p, .55); buzz(hand, .5, 45);
  for (let k = 0; k < 22; k++) sparks.emit(o.p, V().randomDirection().multiplyScalar(.25 + Math.random() * .5), o.c, .8 + Math.random() * .8, .022, .3);
}

// ---------- hands ----------
const hands = [];
function makeHands() {
  for (let i = 0; i < 2; i++) {
    const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i); rig.add(ray, grip, hand);
    const b = new Builder(); // a candy cane wand
    b.tube([[0, 0, .07], [0, 0, 0], [0, 0, -.12], [0, .0, -.20], [0, .022, -.232], [0, .054, -.228], [0, .066, -.196]], .0085, '#f8f4ec', { paint: (v, n, c) => { if (Math.sin(v.z * 210 + Math.atan2(n.y, n.x)) > 0) c.set('#d4142a'); } }, 90, 10);
    b.ball(.013, '#ffe3a0', { at: [0, .064, -.19], glow: 1 }, 10, 8).torus(.012, .005, '#1f7a4d', { at: [0, .004, -.035], scale: [1.3, 1, 1] }, 14, 6);
    const wand = new THREE.Mesh(b.geometry(), lit()); wand.rotation.x = -.5; grip.add(wand); wand.visible = false;
    const h = { i, ray, grip, hand, wand, tip: V(), last: V(), dir: V(), down: false, on: false, src: null, trail: 0, inside: new Set() }; hands.push(h);
    const joints = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lit(), 25), jc = new Float32Array(joints.geometry.attributes.position.count * 4); for (let k = 0; k < jc.length; k += 4) jc.set([.75, .86, 1, .25], k); joints.geometry.setAttribute('aCol', new THREE.BufferAttribute(jc, 4)); joints.frustumCulled = false; joints.visible = false; rig.add(joints); h.joints = joints;
    ray.addEventListener('connected', e => { h.src = e.data; h.on = e.data.targetRayMode === 'tracked-pointer'; h.isHand = !!e.data.hand; wand.visible = h.on && !h.isHand; });
    ray.addEventListener('disconnected', () => { h.on = false; h.src = null; wand.visible = joints.visible = false; });
    ray.addEventListener('selectstart', () => { h.down = true; if (!begun()) begin(); });
    ray.addEventListener('selectend', () => { if (h.down) { h.down = false; if (h.on && playing()) cast(h.tip, h.dir, h); } });
  }
}
function buzz(h, a, ms) { try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} }
const GOLD = ['#ffd27a', '#ffb347', '#fff1c9'].map(c => new THREE.Color(c)), ICE = ['#bfe6ff', '#ffffff', '#8fd0ff'].map(c => new THREE.Color(c)), pick = a => a[Math.random() * a.length | 0];
const bolts = [];
function cast(p, d, h) { if (bolts.length > 7) return; bolts.push({ p: p.clone(), v: d.clone().normalize().multiplyScalar(11).add(V(0, 1.6, 0)), t: 0, end: 1.15 + Math.random() * .35 }); buzz(h, .7, 70); music.chime(2 + (Math.random() * 3 | 0), p, .3); }
/** A burst in the shape of a snow crystal, facing the viewer. */
function crystal(c, size, count, pal, life = 2.2, dot = .11) {
  const z = V().subVectors(eye, c).normalize(), x = V().crossVectors(V(0, 1, 0), z).normalize(), y = V().crossVectors(z, x), rot = Math.random() * 1.05, v = V();
  for (let i = 0; i < count; i++) { const arm = i % 6, u = Math.sqrt((i / count)), side = (i / 6 | 0) % 3 - 1, a = rot + arm * TAU / 6, bx = u, by = side * Math.max(0, .30 - Math.abs((u * 3 % 1) - .5) * .5) * (1 - u * .45);
    const X = Math.cos(a) * bx - Math.sin(a) * by, Y = Math.sin(a) * bx + Math.cos(a) * by; v.set(0, 0, 0).addScaledVector(x, X).addScaledVector(y, Y).multiplyScalar(size * 1.6); sparks.emit(c, v, pick(pal), life * (.8 + .4 * Math.random()), dot, .12); }
}

// ---------- walking: where you can go, and the things that come along ----------
const REACH = 26, solid = [{ x: TREE.x, z: TREE.z, r: 3.85 }, { x: -3.9, z: -5.7, r: .85 }, { x: -2.3, z: -4.2, r: .32 }, { x: 2.3, z: -4.2, r: .32 }, { x: 3.7, z: -5.3, r: .95 }, { x: 5.5, z: -7.3, r: .7 }, { x: 4.7, z: -5.9, r: .5 },
  ...trees.filter(t => Math.hypot(t.x, t.z + 5) < REACH + 4).map(t => ({ x: t.x, z: t.z, r: t.s * .25 + .1 }))];
const HUT = { c: Math.cos(.82), s: Math.sin(.82), x: 3.6, back: -2.9, front: 3.75 };   // the cabin and its step, in the cabin's own axes
/** Moves p (x and z) out of anything solid and back inside the edge of the world. */
function unstick(p) {
  for (let k = 0; k < 3; k++) {
    for (const o of solid) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < o.r) { const q = d > 1e-4 ? o.r / d : 0; p.x = o.x + (q ? dx * q : 0); p.z = o.z + (q ? dz * q : o.r); } }
    const dx = p.x - CABIN.x, dz = p.z - CABIN.z; let u = dx * HUT.c - dz * HUT.s, v = dx * HUT.s + dz * HUT.c;
    if (Math.abs(u) < HUT.x && v > HUT.back && v < HUT.front) { const side = HUT.x - Math.abs(u), f = HUT.front - v, b = v - HUT.back; if (side < f && side < b) u = Math.sign(u || 1) * HUT.x; else v = f < b ? HUT.front : HUT.back; p.x = CABIN.x + u * HUT.c + v * HUT.s; p.z = CABIN.z - u * HUT.s + v * HUT.c; }
    const d = Math.hypot(p.x, p.z + 5); if (d > REACH) { p.x *= REACH / d; p.z = (p.z + 5) * REACH / d - 5; }
  }
  return p;
}
const blocked = p => solid.some(o => Math.hypot(p.x - o.x, p.z - o.z) < o.r - .05);
function walk(dx, dz, dt) { // eye is where you really stand, wherever you are in your room
  if (dx || dz) { const p = unstick(V(eye.x + dx, 0, eye.z + dz)); if (blocked(p) && !blocked(eye)) p.copy(eye); rig.position.x += p.x - eye.x; rig.position.z += p.z - eye.z; }
  rig.position.y += (W.groundY(eye.x + dx, eye.z + dz) - rig.position.y) * Math.min(1, dt * 8);
}
// The bells and the star wait around this spot. It stays put while you lean and reach, and glides after you when you leave.
const spot = { p: V(), yaw: 0, gliding: false, snap: true }, UP = V(0, 1, 0);
function follow(dt) {
  const f = V(0, 0, -1).applyQuaternion(headQ), looking = Math.hypot(f.x, f.z) > .35 ? Math.atan2(-f.x, -f.z) : spot.yaw, turn = Math.atan2(Math.sin(looking - spot.yaw), Math.cos(looking - spot.yaw)), away = Math.hypot(eye.x - spot.p.x, eye.z - spot.p.z);
  if (spot.snap) { spot.p.set(eye.x, 0, eye.z); spot.yaw = looking; spot.snap = spot.gliding = false; return; }
  if (away > .5 || Math.abs(turn) > 1.2) spot.gliding = true; if (!spot.gliding) return;
  const k = 1 - Math.exp(-dt * 5); spot.p.x += (eye.x - spot.p.x) * k; spot.p.z += (eye.z - spot.p.z) * k; spot.yaw += turn * k; if (away < .04 && Math.abs(turn) < .06) spot.gliding = false;
}
const around = (out, x, y, z) => out.set(x, y, z).applyAxisAngle(UP, spot.yaw).add(spot.p);

// ---------- the story ----------
const M = { bridge: 45.4, bells: 49.4, tree: 95.6, glory: 124.4, hush: 153.2, peace: 157.7, end: 187.5 };
let state = 'wait', T = 0, since = 0, beat = 0, flash = 0, scrub = null, restT = 0; const eye = V(0, 1.6, 0), from = V();
const begun = () => state === 'play', playing = () => state === 'play' || state === 'after';
const lerpKeys = (t, k) => { for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i]; return x + (y - x) * ss(a, b, t); } return k[k.length - 1][1]; };
async function begin() {
  if (state === 'play' || state === 'arming' || !wisp) return; if (state === 'after' && restT < 4) return;
  state = 'arming'; $('#ui').classList.add('gone'); from.copy(wisp.position); buzz(hands[0], .8, 120); buzz(hands[1], .8, 120);
  if (music.ctx) await music.ready; music.start(); state = 'play'; crystal(from, .5, 60, GOLD, 1.4, .025);
}
const home = V(0, 1.38, -.62);
function wispAt(t, out) { // rises from your hand, then winds up around the tree while Silent Night plays
  if (t < 4.6) { const u = ss(0, 4.6, t), a = u * 5; const lo = V(Math.sin(a) * 1.9 * (1 - u) + 3.9 * u * Math.sin(0), 1.2 + 1.2 * Math.sin(u * Math.PI), TREE.z + 4.0); return out.lerpVectors(from, lo, u).add(V(Math.sin(u * 7) * .5 * (1 - u), 0, 0)); }
  const u = Math.min(1, (t - 4.6) / (M.bridge + .4 - 4.6)), h = 1.2 + (tree.topWorld.y - 1.2) * Math.pow(u, .92), a = u * TAU * 5.0, r = 4.0 * Math.pow(1 - u, .85) + .02;
  return out.set(TREE.x + Math.sin(a) * r, h, TREE.z + Math.cos(a) * r);
}
const tmp = V(), tmp2 = V();
function story(dt) {
  const s = state, t = T;
  if (s === 'wait' || s === 'arming') { U.uTree.value *= .97; U.uForest.value *= .97; }
  const live = s === 'play' || s === 'after', reset = live ? 1 - ss(0, 2.5, t) : 0;
  if (live) {
    const climb = t < 4.6 ? 0 : (wispAt(t, tmp).y) / 10.0;
    U.uTree.value = s === 'play' && t < M.bridge ? Math.max(climb - .05, U.uTree.value * reset) : 1.06;
    U.uGlow.value = lerpKeys(t, [[0, U.uGlow.value * reset], [5, .1], [14, .5], [M.bridge, .9], [M.bells, 1], [70, .85], [M.tree, 1.1], [M.glory, 1.35], [M.hush, 1.25], [M.peace + 4, .8], [M.end + 5, .95]]);
    U.uAurora.value = lerpKeys(t, [[0, .22], [20, .35], [M.bridge, .5], [M.bells + 8, 1.0], [80, 1.7], [M.tree, 1.3], [M.glory, 1.5], [M.hush, 1.6], [M.peace + 5, .9], [M.end, 1.0]]);
    U.uForest.value = lerpKeys(t, [[0, U.uForest.value * reset], [M.tree - 1, 0], [M.glory - 4, .62], [M.glory + 5, 1], [M.end, 1]]);
    U.uParty.value = lerpKeys(t, [[M.bells, 0], [M.bells + 10, .7], [M.tree - 2, .6], [M.tree + 3, .25], [M.glory, 1], [M.hush, .9], [M.peace, 0]]);
    U.uSnow.value = lerpKeys(t, [[0, .6], [M.bells, .9], [M.glory, .55], [M.hush, .5], [M.peace, 1]]);
    U.uLantern.value = t > M.glory - 14 ? t - (M.glory - 14) : -1;
    U.uText.value = ss(M.peace + 14, M.peace + 23, t);
    if (s === 'after') { U.uText.value = 1; }
  }
  lanterns.visible = U.uLantern.value >= 0;
  // the star
  const w = wisp.position; let show = 1, sc = 1;
  if (s === 'play') { wispAt(t, w); sc = 1 + 3 * ss(1, 5, t); show = t < M.bridge + .4 ? 1 : 0; }
  else { restT += dt; home.y = rig.position.y + THREE.MathUtils.clamp(eye.y - rig.position.y - .22, .7, 1.6); const k = s === 'after' ? ss(2, 5, restT) : 1; show = k; around(tmp, home.x, home.y + .03 * Math.sin(U.uTime.value * 1.4), home.z); if (s === 'arming') tmp.copy(from); w.copy(tmp); sc = Math.max(.001, k); }
  wisp.visible = show > 0; wisp.scale.setScalar(sc * (1 + .06 * Math.sin(U.uTime.value * 3))); wisp.children[0].rotation.y = U.uTime.value * 1.3; U.uWisp.value.copy(w); U.uWispOn.value = show * (s === 'play' ? 2.2 : .55);
  if (show && dt > 0) for (let i = 0; i < (s === 'play' ? 3 : Math.random() < .25 ? 1 : 0); i++) sparks.emit(tmp2.copy(w).add(V().randomDirection().multiplyScalar(.03 * sc)), V().randomDirection().multiplyScalar(.12 * sc), pick(GOLD), 1.6 + Math.random() * 1.6, s === 'play' ? .055 : .012, s === 'play' ? .22 : .08);
  const on = live && !(s === 'play' && t < M.bridge) ? 1 : 0; tree.top.visible = !!on; tree.top.rotation.y = U.uTime.value * .5; tree.glow.material.uniforms.uA.value = on * (.55 + .25 * beat + 1.2 * flash);
  const words = s === 'wait' ? +renderer.xr.isPresenting : s === 'after' ? ss(5, 6, restT) * (1 - ss(13, 14, restT)) : 0; hint.material.opacity = words; hint.visible = words > 0; // nothing is drawn once the words have gone
  around(hint.position, 0, home.y + .30, -1.05); hint.rotation.y = spot.yaw;
  // sleigh, train, deer
  const g = sleigh.at(live && s === 'play' ? (t - M.bells - 4) / (M.glory + 6 - M.bells) : 0);
  if (g && dt > 0) for (let i = 0; i < 3; i++) { tmp.set((Math.random() - .5) * 1.2, .1, -1.6 - Math.random()).applyMatrix4(g.matrixWorld); sparks.emit(tmp, V().randomDirection().multiplyScalar(.5), pick(GOLD), 2.6, .16, .35); }
  train += dt * (live && t > 8 ? .22 : 0); props.train(train - .6);
  // glass bells
  const want = live && t > 7 ? 1 : 0; orbShow += (want - orbShow) * Math.min(1, dt * 1.6); const mat = new THREE.Matrix4();
  orbs.m.visible = orbShow > .01; orbs.list.forEach((o, i) => { o.cool -= dt; o.hit *= Math.exp(-dt * 2.6); const vrOn = renderer.xr.isPresenting, far = vrOn ? 1 : 2.6; around(o.p, o.base.x * far, o.base.y, o.base.z * far); o.p.y += eye.y - (vrOn ? 1.55 : 1.62) + .02 * Math.sin(U.uTime.value * .9 + i * 1.7); o.p.x += .012 * Math.sin(U.uTime.value * .6 + i);
    o.r = vrOn ? .062 : .105; const k = o.r * ss(i * .07, i * .07 + .4, orbShow) * (1 + .22 * o.hit * Math.sin(o.hit * 30)); orbs.m.setMatrixAt(i, mat.makeScale(k, k, k).setPosition(o.p)); orbs.g.array[i] = o.hit * .9 + .05 + .12 * beat; }); orbs.m.instanceMatrix.needsUpdate = orbs.g.needsUpdate = true;
  // flying sparks
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; b.v.y -= dt * 1.2; b.p.addScaledVector(b.v, dt); for (let k = 0; k < 2; k++) sparks.emit(b.p, V().randomDirection().multiplyScalar(.15), pick(GOLD), .8, .045, .3);
    if (b.t > b.end || b.p.y < W.groundY(b.p.x, b.p.z) + .1) { crystal(b.p, 2.1, 110, Math.random() < .5 ? ICE : GOLD); music.chime(4 + (Math.random() * 5 | 0), b.p, .9); bolts.splice(i, 1); } }
}
function heardEvent(k, m, v) {
  if (k === 'note') beat = Math.max(beat, .7); if (k === 'tick') beat = Math.max(beat, .35); if (k === 'pulse') beat = 1;
  if (k === 'bridge') { flash = 1; crystal(tree.topWorld, 4.5, 260, GOLD, 3.2, .2); }
  if (k === 'tower' && T < M.tree) crystal(V((Math.random() - .5) * 34, 17 + Math.random() * 8, -26), 5, 130, ICE, 3, .26);
  if (k === 'glory') flash = .8;
  if (k === 'tower' && T >= M.glory - 1) for (let i = 0; i < 3; i++) crystal(V((i - 1) * 17 + (Math.random() - .5) * 5, 19 + Math.random() * 7, -26 + Math.abs(i - 1) * 6), 7, 150, i % 2 ? GOLD : ICE, 3.4, .3);
  if (k === 'end') { state = 'after'; restT = 0; music.rest(); }
}

// ---------- looking around without a headset ----------
let yaw = 0, pitch = .10, moved = false, drag = null; const keys = new Set(), el = renderer.domElement;
el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, d: 0 }; el.setPointerCapture(e.pointerId); });
el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.d += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.d > 8) { moved = true; const k = camera.fov / innerHeight * Math.PI / 180; yaw += dx * k * 1.3; pitch = THREE.MathUtils.clamp(pitch + dy * k * 1.3, -1.2, 1.35); } });
const lift = e => { if (drag && drag.d <= 8 && e.type === 'pointerup') tap(e.clientX, e.clientY); drag = null; }; el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
addEventListener('keydown', e => { if (e.target.closest?.('button,a')) return; keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); begunByTap(); } }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function begunByTap() { music.unlock(); if (state === 'wait' || state === 'after') { begin(); return true; } return false; }
const caster = new THREE.Raycaster();
function tap(x, y) {
  caster.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); const r = caster.ray; music.unlock();
  if (state === 'wait') return begin(); if (state === 'after' && restT > 4 && r.distanceToPoint(wisp.position) < .16) return begin(); if (!playing()) return;
  let best = -1, bd = 1e9; if (orbShow > .5) orbs.list.forEach((o, i) => { const d = r.distanceToPoint(o.p); if (d < o.r * 1.35 && d < bd) { bd = d; best = i; } });
  if (best >= 0) ring(best); else cast(r.at(1.2, V()).add(V(0, -.25, 0)), r.direction.clone());
}
let snapped = false, settle = 0;
function move(dt) {
  if (renderer.xr.isPresenting) {
    let mx = 0, mz = 0, turn = 0; for (const h of hands) { const a = h.src?.gamepad?.axes; if (!h.on || !a) continue; const x = a[2] ?? 0, y = a[3] ?? 0; if (h.src.handedness === 'left') { mx = x; mz = y; } else turn = x; }
    if (Math.abs(turn) > .7) { if (!snapped) { snapped = true; const a = -Math.sign(turn) * Math.PI / 6, p = V().copy(eye); p.y = 0; rig.position.sub(p).applyAxisAngle(V(0, 1, 0), a).add(p); rig.rotation.y += a; } } else if (Math.abs(turn) < .3) snapped = false;
    if (Math.hypot(mx, mz) > .15) { const f = V(0, 0, -1).applyQuaternion(headQ); f.y = 0; f.normalize(); const r = V(-f.z, 0, f.x); const m = Math.hypot(mx, mz), k = 2.2 * Math.min(1, (m - .15) / .8) / m * dt; walk((f.x * -mz + r.x * mx) * k, (f.z * -mz + r.z * mx) * k, dt); }
    else walk(0, 0, dt);
    return;
  }
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); yaw -= ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * dt * 1.2;
  if (f || s) moved = true; const k = 2.2 * dt / (Math.hypot(f, s) || 1); walk((-Math.sin(yaw) * f + Math.cos(yaw) * s) * k, (-Math.cos(yaw) * f - Math.sin(yaw) * s) * k, dt);
  let y = yaw, p = pitch;
  if (!moved && !calm && state === 'play') { const k = ss(4, 9, T); p += k * lerpKeys(T, [[0, 0], [M.bridge - 4, .20], [M.bells + 3, .30], [M.tree, .14], [M.glory, .24], [M.peace, .16], [M.peace + 11, .20], [M.peace + 18, .74]]); y += k * .16 * Math.sin(T * .11) - .22 * lerpKeys(T, [[55, 0], [66, 1], [78, 0]]); }
  camera.rotation.set(p, y, 0, 'YXZ');
}
function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 82 : 65; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
addEventListener('resize', resize); resize();

const headQ = new THREE.Quaternion(), q = new THREE.Quaternion(), jm = new THREE.Matrix4(), BU = V();
function handle(dt) {
  if (!renderer.xr.isPresenting) return;
  for (const h of hands) { if (!h.on) continue; h.last.copy(h.tip); h.ray.getWorldQuaternion(q); h.dir.set(0, 0, -1).applyQuaternion(q);
    if (h.isHand) { const js = Object.values(h.hand.joints || {}), idx = h.hand.joints?.['index-finger-tip']; h.joints.visible = !!idx?.visible; if (idx?.visible) idx.getWorldPosition(h.tip); js.forEach((j, k) => { if (k < 25) h.joints.setMatrixAt(k, jm.makeScale(1, 1, 1).multiplyScalar(j.jointRadius || .007).setPosition(j.position)); }); h.joints.instanceMatrix.needsUpdate = true; }
    else h.wand.localToWorld(h.tip.set(0, .064, -.19));
    if ((state === 'wait' || state === 'after') && !spot.gliding && h.tip.distanceTo(wisp.position) < .13) begin();
    if (orbShow > .6) orbs.list.forEach((o, i) => { const near = h.tip.distanceTo(o.p) < o.r + .035; if (near && !h.inside.has(i) && !spot.gliding) ring(i, h); near ? h.inside.add(i) : h.inside.delete(i); });
    const sp = h.tip.distanceTo(h.last) / Math.max(dt, .001); h.trail += dt * (h.down ? 70 : Math.min(26, sp * 16)); while (h.trail > 1) { h.trail--; sparks.emit(tmp.lerpVectors(h.last, h.tip, Math.random()), V().randomDirection().multiplyScalar(.06), h.down ? pick(ICE) : pick(GOLD), 1.1 + Math.random(), .014, .10); } }
}
let prev = 0;
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || 0); pace(now - prev); prev = now; tick(dt);
}
function tick(dt) {
  if (built < steps.length) { steps[built++](); progress(); if (built === steps.length) ready(); return; }
  U.uTime.value += dt; const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; move(dt); rig.updateMatrixWorld(true); camera.getWorldPosition(eye); camera.getWorldQuaternion(headQ);
  const eyeVp = renderer.xr.isPresenting && cam.cameras?.[0]?.viewport; U.uVp.value.set(eyeVp ? eyeVp.z : renderer.domElement.width, eyeVp ? eyeVp.w : renderer.domElement.height);
  U.uPx.value = (renderer.xr.isPresenting && cam.cameras?.[0]?.viewport ? cam.cameras[0].viewport.w : renderer.domElement.height) * .5;
  if (state === 'play') { T = scrub ?? music.time; music.follow(T, heardEvent); } else if (state === 'after') T = M.end + 5 + restT;
  beat *= Math.exp(-dt * 5); flash *= Math.exp(-dt * 1.3); U.uBeat.value += (beat - U.uBeat.value) * Math.min(1, dt * 25); U.uFlash.value = flash * .25;
  if (settle > 0 && !(settle -= 1)) spot.snap = true; follow(dt); tree.arrange(eye); handle(dt); story(dt); sparks.flush(); music.listen(eye, V(0, 0, -1).applyQuaternion(headQ), BU.set(0, 1, 0).applyQuaternion(headQ)); renderer.render(scene, camera);
}
function ready() { renderer.compile(scene, camera); check(); }
// If a headset cannot hold its frame rate, draw less: first the far forest and the snowfall, then, from the next
// visit to VR, slightly fewer pixels everywhere. Never foveation: its tile edges show as a plus shape in the tree lights.
let slow = 0, seen = 0, level = 0, sharp = 1; try { sharp = +localStorage.getItem('sharp') || 1; } catch {}
function pace(ms) {
  if (!renderer.xr.isPresenting || ms > 200) return; seen++; if (ms > 16) slow++; if (seen < 150) return;
  if (slow > 30 && level < 4) { level++; for (const f of scene.userData.forest) f.count = Math.ceil(f.count * .75); scene.userData.snow.geometry.instanceCount = [2600, 1800, 1200, 900, 700][level]; if (level === 4) { sharp = Math.max(.7, sharp - .12); try { localStorage.setItem('sharp', sharp); } catch {} } }
  seen = slow = 0;
}
const check = () => { if (built === steps.length && loaded) document.body.classList.add('ready'); }; let loaded = false;
music.load(w => { heard += w; progress(); }).catch(e => console.warn(e)).finally(() => { loaded = true; heard = 1; progress(); check(); });

// ---------- buttons ----------
$('#begin').onclick = () => { $('#ui').classList.add('gone'); begunByTap(); };
const vr = $('#vr'), note = $('#note'), framed = window.self !== window.top, headset = /Quest|OculusBrowser|Pico/i.test(navigator.userAgent);
let session = null;
async function enter() {
  music.unlock(); if (session) return session.end();
  renderer.xr.setFramebufferScaleFactor(sharp);
  try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] }); }
  catch (e) { note.textContent = 'VR did not start: ' + e.message; return; }
  session.addEventListener('end', () => { session = null; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(0, 1.6, 0); spot.snap = true; resize(); $('#ui').classList.toggle('gone', begun()); });
  try { const r = session.supportedFrameRates; if (r && [...r].includes(72)) session.updateTargetFrameRate(72); } catch {}
  rig.position.set(0, 0, 0); await renderer.xr.setSession(session); settle = 12; // frames until the headset reports where you stand
}
vr.onclick = enter;
(async () => { let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch {}
  if (ok) { vr.hidden = false; $('#begin').classList.add('quiet'); $('#begin').textContent = 'Watch on this screen'; }
  else if (headset && framed) note.textContent = 'This preview cannot switch to VR. Open the page on its own address to step inside.'; })();
if (test) { window.X = { U, M, camera, renderer, scene, tick, music, get state() { return state; }, get built() { return built === steps.length && loaded; }, look(y, p) { yaw = y; pitch = p; moved = true; }, auto() { moved = false; },
  seek(t) { if (state !== 'play') { from.copy(wisp.position); state = 'play'; } music.i = 0; scrub = Math.max(0, t - 3); while (music.i < music.events.length && music.events[music.i][0] < scrub) music.i++; for (; scrub < t; scrub += 1 / 24) tick(1 / 24); scrub = t; tick(1 / 60); }, ring, cast, eye, get wisp() { return wisp; }, rig, spot, solid, blocked, orbs: () => orbs.list, unstick, walk }; }
else renderer.setAnimationLoop(frame);
