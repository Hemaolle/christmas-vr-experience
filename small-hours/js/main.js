import * as THREE from 'three';
import { V, TAU, R, AXLE, PLUCK, toothX, clamp, ss, label, buildMechanism } from './mechanism.js';
import { loadAssets, buildWorkshop } from './workshop.js';
import { Music } from './music.js';
import { airs, FREE, TEETH, BAR, starter, harmonise, pack, unpack } from './tunes.js';

const $ = s => document.querySelector(s), test = new URLSearchParams(location.search).has('test'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#05050c'); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0); $('#stage').append(renderer.domElement);
// Foveation stays off on purpose: on Quest 2 it draws the edges of the view in coarse tiles, which shows as a plus-shaped border where small lights smear and flicker.
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 260), rig = new THREE.Group(), deck = new THREE.Group(), world = new THREE.Group();
rig.add(camera); scene.add(rig, deck, world); const inXR = () => renderer.xr.isPresenting;

// ---------- reflections for the brass: a dark room with a warm lamp and a cold window ----------
function reflections() {
  const s = new THREE.Scene(), add = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ gl_FragColor=vec4(mix(vec3(.14,.07,.035),vec3(.06,.075,.15),smoothstep(-.5,.7,p.y)),1.); }' })));
  add(5, 7, -10, 6, -5, '#ff9a45', 9); add(9, 8, 4, 6, -14, '#86a8f5', 1.3); add(6, 3, 8, 9, 7, '#ffb870', 1.3); add(12, 2, 0, -3, 10, '#a5562a', .6);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}

// ---------- every note leaves a light that finds its place in the dark above you ----------
const CAP = 760, KEEP = 520;
class Stars {
  constructor() {
    const g = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(CAP * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.from = at('position', 3); this.to = at('aTo', 3); this.info = at('aI', 4); // born, air, lead, hue
    this.u = { uTime: { value: 0 }, uFree: { value: 0 }, uGlow: { value: 1 }, uPx: { value: 900 } }; this.n = 0; this.k = 0;
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 aTo; attribute vec4 aI; uniform float uTime,uFree,uGlow,uPx; varying vec3 vC; varying float vS;
      void main(){ float age=uTime-aI.x, h=fract(aI.w*7.31); float inside=aI.y<.5?1.:0.; float go=mix(smoothstep(.2,4.2,age),uFree,inside);
        vec3 hover=position+vec3(sin(aI.w*50.+uTime*.35)*.55,.35+1.15*h*min(1.,age*.5)+.05*sin(uTime*.8+h*30.),.25+.9*fract(h*13.)+cos(aI.w*31.+uTime*.3)*.4);
        vec3 a=mix(position,hover,smoothstep(0.,2.5,age)); vec3 mid=a+vec3(0.,3.,0.); vec3 p=mix(mix(a,mid,go),mix(mid,aTo,go),go);
        float fade=aI.y>8.5?smoothstep(11.,6.,age):1.; float tw=.72+.28*sin(uTime*(1.+h*2.)+h*60.); float flash=exp(-age*2.2);
        vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float s=mix(.045,.42,go)*(aI.z>.5?1.35:.8); gl_PointSize=age<0.?0.:clamp(uPx*s/-m.z*(1.+flash),2.,90.);
        vC=mix(vec3(1.,.58,.22),mix(vec3(1.,.80,.50),vec3(.62,.80,1.),h),go)*(tw*fade*mix(.75,uGlow,go)*(aI.z>.5?1.:.6)+flash); vS=go; if(age<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vS; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float core=pow(1.-r,3.2)*1.5; float ray=(pow(max(0.,1.-abs(q.x)*9.),2.)+pow(max(0.,1.-abs(q.y)*9.),2.))*pow(1.-r,2.)*.55*vS; gl_FragColor=vec4(vC*(core+ray),1.);
        #include <colorspace_fragment>
      }` })); this.points.frustumCulled = false; this.points.renderOrder = 6;
    const lg = new THREE.BufferGeometry(); this.lp = new THREE.BufferAttribute(new Float32Array(KEEP * 6), 3); lg.setAttribute('position', this.lp); lg.setDrawRange(0, 0); this.lineMat = new THREE.LineBasicMaterial({ color: '#8fb4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); this.lines = new THREE.LineSegments(lg, this.lineMat); this.lines.frustumCulled = false; this.clear();
  }
  place(air, s, steps, t) { const a = (s / steps - .5) * 3.5, e = (22 + 13 * Math.min(air, 3.4) + (t - 14) * .85) * Math.PI / 180, r = 15; return V(Math.sin(a) * Math.cos(e) * r, 1.6 + Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r); }
  add(p, air, s, steps, t, lead) {
    let i; if (air > 8) i = KEEP + (this.k++ % (CAP - KEEP)); else { if (this.n >= KEEP) return; i = this.n++; } const q = this.place(air > 8 ? 1.6 : air, s, steps, t);
    this.from.setXYZ(i, p.x, p.y, p.z); this.to.setXYZ(i, q.x, q.y, q.z); this.info.setXYZW(i, this.u.uTime.value, air, lead ? 1 : 0, Math.random()); for (const a of [this.from, this.to, this.info]) a.needsUpdate = true;
    if (lead && air < 8) { if (this.last && this.last.air === air && this.ln < KEEP) { this.lp.setXYZ(this.ln * 2, this.last.q.x, this.last.q.y, this.last.q.z); this.lp.setXYZ(this.ln * 2 + 1, q.x, q.y, q.z); this.lp.needsUpdate = true; this.lines.geometry.setDrawRange(0, ++this.ln * 2); } this.last = { air, q }; }
  }
  clear() { this.n = this.ln = 0; this.last = null; for (let i = 0; i < CAP; i++) this.info.setX(i, 1e9); this.info.needsUpdate = true; this.lines.geometry.setDrawRange(0, 0); }
}

// ---------- state ----------
const music = new Music(), stars = new Stars(); deck.add(stars.points, stars.lines);
let M, W, hint, noteLight, dust, ready = false, started = false;
let air = 0, pos = 0, speed = 0, spring = 0, time = 0, lid = 0, rise = 0, awake = 0, night = 0, pulse = 0, slide = 0, grow = 1, autoWind = 0, winding = 0, clickAt = 0, touched = 0, freeAt = 0, clockMin = -34;
const FULL = 80, PER_TURN = 13, RISE = 1.15, mineKey = 'small-hours-tune';
let shared = null; { const m = /[#&]t=([0-9a-z]+)/.exec(location.hash); if (m) { const l = unpack(m[1]); if (l.length) shared = l; } }
let mine = shared; if (!mine) { try { const k = localStorage.getItem(mineKey); if (k !== null) mine = unpack(k); } catch {} } if (!mine) mine = starter();
const free = () => air >= airs.length, tune = () => free() ? FREE : airs[air], pinsNow = () => free() ? mine : airs[air].pins;
const eye = V(0, 1.6, 0), headQ = new THREE.Quaternion(), tmp = V(), tmp2 = V();
const save = () => { try { localStorage.setItem(mineKey, pack(mine)); } catch {} };

function setAir(n, clunk = true) {
  air = n; pos = 0; freeAt = time; touched = 0; M.setPins(pinsNow(), tune().rev); grow = 0; slide = .06; if (clunk) music.clunk();
  $('#clear').hidden = !free(); $('#share').hidden = !free() || window.self !== window.top; $('#next').textContent = free() ? 'From the top' : 'Next tune';
}
function next() { if (!ready) return; if (free()) { stars.clear(); setAir(0); } else setAir(air + 1); started = true; if (spring < 12) spring = 12; }
function clearDrum() { if (!free()) return; mine = []; save(); M.setPins(mine, FREE.rev); music.clunk(); }
function wind(turns) {                                                 // either direction winds the spring
  const t = Math.abs(turns); if (!t || !ready) return; music.unlock(); if (!started) { started = true; music.clunk(); }
  if (spring < FULL) spring = Math.min(FULL, spring + t * PER_TURN); winding = Math.min(1.5, winding + t * 3); clickAt += t * 14; if (clickAt > 1) { clickAt %= 1; music.click(spring < FULL ? 1 : .5); return true; } return false;
}
function togglePin(s, t, hand) {
  if (!free()) return; touched++; s = ((s % FREE.rev) + FREE.rev) % FREE.rev; const i = mine.findIndex(p => p.s === s && p.t === t);
  if (i >= 0) { mine.splice(i, 1); music.click(.6); } else { mine.push({ s, t, lead: true, born: time }); music.click(.8); if (speed < .2) sound(t, .5, 0, false); M.hit(t, .3); }
  M.setPins(mine, FREE.rev); save(); buzz(hand, .5, 30);
}

// ---------- playing ----------
function sound(t, v, when, launch, s = 0, lead = true) {
  music.pluck(t, v, when); M.hit(t, v); pulse = Math.min(1.4, pulse + v * .5); if (awake > .4) W.kick(t, v);
  if (launch) stars.add(M.tip(t), free() ? 9 : air, s, tune().steps, t, lead);
}
function bar(b, when, rate) {
  const T = tune(), dur = BAR / rate; let c, vol, high = 0, bass = 0, pizz = false;
  if (free()) { c = harmonise(mine, b); if (!mine.length) return; vol = .55; bass = .5; }
  else { c = T.chords[b]; if (air === 0) vol = b < 8 ? 0 : .18; if (air === 1) { vol = .3 + .6 * ss(0, 10, b); high = b > 5; bass = b > 3 ? .7 : 0; } if (air === 2) { vol = .28; bass = 1; pizz = true; } if (air === 3) { vol = 1; high = 1; bass = 1; } }
  music.strings(c, dur, when, vol, high); if (bass) music.bass(c, dur, when, bass, pizz);
  if (air === 2) { for (const k of [0, 3]) music.knock(when + k / rate, .8, k); music.knock(when + 5 / rate, .35, 1); if (b >= 8) music.bass(c, dur, when + 3 / rate, .7, true); }
  if (air === 3 && b < 12) { music.strike(when, .8); pulse = 1.2; }
  if (air === 3) for (let k = 0; k < 3; k++) music.glass([14, 18, 21][(b + k) % 3], when + (k * 2 + 1) / rate, .7);
}
function advance(dt) {
  const T = tune(), want = started && spring > .02 ? Math.min(1, Math.sqrt(spring / 6)) * (1 + .22 * Math.min(1, winding)) : 0; speed += (want - speed) * Math.min(1, dt * 3.5); if (speed < .02 && !want) speed = 0;
  spring = Math.max(0, spring - dt * Math.min(1, speed + .05) * (started ? 1 : 0)); winding *= Math.exp(-dt * 3);
  if (!speed) return; const rate = T.bpm / 30 * speed, was = pos; pos += rate * dt; const base = music.now + .03, at = s => base + Math.max(0, (s - was) / rate);
  const end = Math.min(pos, T.rev); for (const p of pinsNow()) if (p.s >= was && p.s < end) sound(p.t, free() ? .85 : p.lead ? .72 : .34, at(p.s), true, p.s, p.lead);
  for (let b = Math.ceil(was / BAR); b * BAR < end; b++) if (b * BAR < T.steps) bar(b, at(b * BAR), rate);
  if (pos >= T.rev) { if (free()) { pos -= T.rev; if (pos > 0) { const w = pos; pos = 0; for (const p of mine) if (p.s < w) sound(p.t, .85, base, true, p.s, true); bar(0, base, rate); pos = w; } } else setAir(air + 1); }
}

// ---------- the slow story, tied to where the drum has got to ----------
let lidWas = 0;
const toward = (a, b, step) => a + clamp(b - a, -step, step);
function story(dt) {
  const L = air === 0 ? 0 : air === 1 ? ss(2, 34, pos) : 1, H = air < 1 ? 0 : air === 1 ? ss(26, 84, pos) : 1;
  lid = toward(lid, L, dt * .16); if (lid > .002 && lidWas <= .002) music.creak(5); lidWas = lid; rise = toward(rise, lid > .5 || H === 0 ? H : rise, dt * .11); awake = toward(awake, air === 2 ? 1 : air > 2 ? .75 : 0, dt * .5); night = toward(night, air === 3 ? 1 : free() ? .45 : 0, dt * .22);
  world.position.y = -rise * RISE; W.setLid(lid); const open = ss(.02, .55, lid); music.open(open);
  const flick = 1 + .035 * Math.sin(time * 9.1) + .025 * Math.sin(time * 13.7);
  W.spot.intensity = 1000 * ss(.02, .35, lid) * (1 - .72 * night) * flick; W.moon.intensity = open * (.55 + 1.5 * night); W.hemi.intensity = .45 + open * (1.35 - .2 * night); scene.environmentIntensity = .24 + open * (.80 - .30 * night) + .06 * pulse; W.flameU.uA.value = (1 - .55 * night) * flick;
  W.beamU.uA.value = (1 - ss(0, .4, lid)); W.beam.visible = lid < .45; W.lidMat.emissiveIntensity = .16 * (1 - open) + .05 * pulse * (1 - open) + .10 * open + .12 * night; W.snowU.uA.value = night * .8; W.snow.visible = night > .01;
  noteLight.intensity = (2.0 + 2.6 * Math.min(1, pulse)) * (1 - .55 * open); M.pinU.uLight.value = .16 + .5 * open * (1 - .4 * night);
  stars.u.uFree.value = ss(.35, 1, lid) * ss(.05, .8, rise); stars.u.uGlow.value = .55 + .55 * night; stars.lineMat.opacity = .34 * night * (free() ? .7 : 1);
  M.drumMat.emissiveIntensity = THREE.MathUtils.lerp(M.drumMat.emissiveIntensity, free() ? .55 : .035, Math.min(1, dt * 2)); if (!free()) M.ghost.visible = false;
  clockMin = toward(clockMin, air === 0 ? -34 + 8 * pos / 102 : air === 1 ? -26 + 14 * pos / 102 : air === 2 ? -12 + 12 * pos / 102 : air === 3 ? pos / 60 : clockMin + dt / 60, dt * 6); W.clock(clockMin);
  if (awake > 0) W.dance(dt, time, awake);
}
let shadowTick = 0, shadowEvery = 2, lastLid = -1;
function shadows() { shadowTick++; const moving = Math.abs(lid - lastLid) > .0004 || awake > .05; if (moving && shadowTick % shadowEvery === 0) { renderer.shadowMap.needsUpdate = true; lastLid = lid; } }

// ---------- words ----------
const fade = (m, on, dt) => { m.material.opacity = clamp(m.material.opacity + (on ? dt : -dt) / .3, 0, 1); m.visible = m.material.opacity > 0; };   // gone means gone: nothing is drawn after a third of a second
function words(dt) {
  let l = []; if (!started) l = inXR() ? ['Take the red handle', 'and wind the crank'] : ['Wind the crank']; else if (spring < 1.5 && speed < .6) l = ['Wind me up again']; else if (free() && !touched && time - freeAt < 14) l = ['This drum is yours.', inXR() ? 'Touch it to set a pin. Touch a pin to take it out.' : 'Tap it to set a pin. Tap a pin to take it out.'];
  const show = l.length && inXR(); if (l.length) hint.say(l, l[1]?.length > 30 ? 46 : 62); fade(hint, show, dt);
  const say = $('#say'), text = l.join(' '); if (say.textContent !== text) say.textContent = text; $('#wind i').style.transform = `scaleX(${clamp(spring / FULL, 0, 1)})`; $('#wind').classList.toggle('low', spring < 6);
  const xr = inXR(); M.buttons.forEach((b, i) => { b.l.say([i ? 'clear the drum' : free() ? 'from the top' : 'next tune'], 72); const near = hands.some(h => h.on && (h.p.distanceTo(b.p) < .3 || (h.beam.visible && h.ray.distanceToPoint(b.p) < .08))); fade(b.l, xr && near && (i ? free() : started), dt); });
}

// ---------- touching things ----------
const hands = [], ray = new THREE.Ray(), handle = V();
const buzz = (h, a, ms) => { try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };
const cellAt = p => ({ s: Math.round(pos + (PLUCK - Math.atan2(p.y - AXLE.y, p.z - AXLE.z)) / TAU * FREE.rev), t: clamp(Math.round((p.x + .94) / 1.88 * (TEETH - 1)), 0, TEETH - 1) });
function drumHit(r) { // ray against the drum
  const o = tmp.copy(r.origin).sub(AXLE), d = r.direction, a = d.y * d.y + d.z * d.z, b = o.y * d.y + o.z * d.z, c = o.y * o.y + o.z * o.z - R * R, q = b * b - a * c; if (q < 0 || a < 1e-6) return null; const t = (-b - Math.sqrt(q)) / a; if (t < 0) return null; const p = r.at(t, V()); return Math.abs(p.x) <= .985 ? { p, t } : null;
}
function toothHit(r) { // ray against the comb
  const n = V(0, Math.cos(M.tilt), Math.sin(M.tilt)), k = r.direction.dot(n); if (Math.abs(k) < 1e-5) return -1; const t = tmp2.copy(M.tipLine).sub(r.origin).dot(n) / k; if (t < 0) return -1; const p = r.at(t, V()), z = (M.tipLine.z - p.z) / Math.cos(M.tilt), i = Math.round((p.x + .94) / 1.88 * (TEETH - 1)); return i >= 0 && i < TEETH && z > -.02 && z < M.len(i) ? i : -1;
}
/** What a pointing ray means: the crank, a button, the drum or the comb. */
function aim(r, slack = 0) {
  if (r.distanceToPoint(M.crankPos) < M.arm + .03 + slack) return { k: 'crank' }; const b = M.buttons.findIndex(q => r.distanceToPoint(q.p) < .06 + slack); if (b >= 0) return { k: 'button', b };
  const t = toothHit(r), d = drumHit(r); if (t >= 0 && !(d && d.p.y > M.tipLine.y)) return { k: 'tooth', t }; if (d) return { k: 'drum', ...cellAt(d.p), p: d.p }; return null;
}
function press(b, h) { const q = M.buttons[b]; q.push = 1; buzz(h, .7, 40); music.click(1); if (b === 0) next(); else clearDrum(); }
function act(a, h) { if (!a) return; if (a.k === 'button') press(a.b, h); if (a.k === 'tooth') { sound(a.t, .55, 0, true, pos % tune().steps, false); buzz(h, .3, 20); } if (a.k === 'drum') togglePin(a.s, a.t, h); }
function showGhost(a) { if (!a || a.k !== 'drum' || !free()) return false; const th = -a.s / FREE.rev * TAU; M.ghost.position.set(toothX(a.t), Math.sin(th) * (R + .006), Math.cos(th) * (R + .006)); M.ghost.rotation.set(-th, 0, 0); M.ghost.visible = true; return true; }

function makeHands() {
  const brass = new THREE.MeshStandardMaterial({ color: '#dca746', metalness: 1, roughness: .3 }), skin = new THREE.MeshStandardMaterial({ color: '#e9d9b8', roughness: .5, metalness: .2 });
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i); rig.add(c, grip, hand);
    const wand = new THREE.Group(), rod = new THREE.Mesh(new THREE.LatheGeometry([[0, -.02], [.015, -.02], [.012, .02], [.007, .05], [.006, .14], [.011, .15], [.006, .16], [.005, .19], [0, .19]].map(p => new THREE.Vector2(...p)), 16), brass), tip = new THREE.Mesh(new THREE.SphereGeometry(.0095, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd27a' })); rod.rotation.x = -Math.PI / 2; tip.position.z = -.192; wand.add(rod, tip); wand.rotation.x = -.45; wand.visible = false; grip.add(wand);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0022, 1, 6, 1, true).translate(0, .5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending })); beam.visible = false; c.add(beam);
    const joints = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), skin, 25); joints.frustumCulled = false; joints.visible = false; rig.add(joints);
    const h = { c, grip, hand, wand, beam, tip, joints, p: V(), g: V(), on: false, grab: null, src: null, tooth: -1, pin: null, inDrum: false }; hands.push(h);
    c.addEventListener('connected', e => { h.src = e.data; h.on = e.data.targetRayMode === 'tracked-pointer'; h.isHand = !!e.data.hand; wand.visible = h.on && !h.isHand; }); c.addEventListener('disconnected', () => { h.on = h.isHand = false; h.src = h.grab = null; wand.visible = joints.visible = beam.visible = false; });
    const down = sel => { music.unlock(); if (!h.on || !ready) return; if (h.g.distanceTo(M.handle(handle)) < .15 || h.p.distanceTo(handle) < .12) { h.grab = { a: null }; buzz(h, .6, 40); return; } if (!sel) return; const a = h.inDrum || h.tooth >= 0 ? null : aim(h.ray, .02); if (a?.k === 'crank') h.grab = { auto: true }; else act(a, h); };
    c.addEventListener('selectstart', () => down(true)); c.addEventListener('squeezestart', () => down(false)); for (const e of ['selectend', 'squeezeend']) c.addEventListener(e, () => { h.grab = null; }); h.ray = new THREE.Ray();
  }
}
const q0 = new THREE.Quaternion(), jm = new THREE.Matrix4();
function touchAll(dt) {
  autoWind = 0; let ghost = false;
  for (const h of hands) {
    if (!h.on || !inXR()) continue; h.c.getWorldPosition(h.ray.origin); h.c.getWorldQuaternion(q0); h.ray.direction.set(0, 0, -1).applyQuaternion(q0);
    if (h.isHand) { const js = h.hand.joints || {}, idx = js['index-finger-tip'], th = js['thumb-tip']; h.joints.visible = !!idx?.visible; if (idx?.visible) { idx.getWorldPosition(h.p); h.g.copy(h.p); if (th) h.g.lerp(th.getWorldPosition(tmp), .5); } Object.values(js).forEach((j, k) => { if (k < 25) { const r = j.jointRadius || .007; h.joints.setMatrixAt(k, jm.makeScale(r, r, r).setPosition(j.position)); } }); h.joints.instanceMatrix.needsUpdate = true; }
    else { h.tip.getWorldPosition(h.p); h.grip.getWorldPosition(h.g); }
    if (h.grab) { h.beam.visible = false;
      if (h.grab.auto) { autoWind = 1; continue; }
      const p = h.isHand ? h.g : (h.g.distanceTo(M.crankPos) < .4 ? h.g : h.p), y = p.y - M.crankPos.y, z = p.z - M.crankPos.z; if (Math.hypot(y, z) > .03) { const a = Math.atan2(z, y); if (h.grab.a !== null) { let d = a - h.grab.a; d -= Math.round(d / TAU) * TAU; M.crank.rotation.x += d; if (wind(d / TAU)) buzz(h, .25, 12); } else M.crank.rotation.x = a; h.grab.a = a; }
      if (Math.abs(p.x - M.crankPos.x) > .6 || Math.hypot(y, z) > .7) h.grab = null; continue; }
    // fingertip or wand tip against the real things
    M.buttons.forEach((b, i) => { const near = Math.hypot(h.p.x - b.p.x, h.p.z - b.p.z) < .05 && Math.abs(h.p.y - b.p.y) < .04; if (near && b.inside !== h) { if (!b.inside) press(i, h); b.inside = h; } else if (!near && b.inside === h) b.inside = false; });
    const lz = (M.tipLine.z - h.p.z) / Math.cos(M.tilt), ly = h.p.y - (M.tipLine.y + lz * Math.sin(M.tilt)), ti = Math.round((h.p.x + .94) / 1.88 * (TEETH - 1)), on = ti >= 0 && ti < TEETH && lz > 0 && lz < M.len(ti) && Math.abs(ly) < .03 ? ti : -1; if (on >= 0 && on !== h.tooth) act({ k: 'tooth', t: on }, h); h.tooth = on;
    const rd = Math.hypot(h.p.y - AXLE.y, h.p.z - AXLE.z), close = free() && Math.abs(h.p.x) < .985 && rd < R + .16 && h.p.z > AXLE.z - .1 && on < 0; const touch = close && rd < R + (h.inDrum ? .06 : .028);
    if (close && !ghost) ghost = showGhost({ k: 'drum', ...cellAt(h.p) }); if (touch && !h.inDrum) { const c = cellAt(h.p); togglePin(c.s, c.t, h); } h.inDrum = touch;
    const a = close || on >= 0 ? null : aim(h.ray, .02); h.beam.visible = !!a && h.p.distanceTo(M.handle(handle)) > .15; if (a) { h.beam.scale.z = a.p ? a.p.distanceTo(h.ray.origin) : 1.2; if (!ghost) ghost = showGhost(a); }
  }
  if (inXR()) M.ghost.visible = ghost;
  if (autoWind || holdWind) { const d = dt * 1.15; M.crank.rotation.x -= d * TAU; wind(d); }
  M.buttons.forEach(b => { b.push *= Math.exp(-dt * 9); b.m.position.y = .972 - .018 * b.push; });
}

// ---------- without a headset ----------
let yaw = 0, pitch = -.16, moved = false, drag = null, holdWind = false, portrait = false; const keys = new Set(), el = renderer.domElement, caster = new THREE.Raycaster(), mouse = new THREE.Vector2();
const rayFrom = e => { caster.setFromCamera(mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); return caster.ray; };
const crankAngle = e => { const p = tmp.copy(M.crankPos).project(camera); return Math.atan2(e.clientY - (1 - p.y) / 2 * innerHeight, e.clientX - (p.x + 1) / 2 * innerWidth); };
el.addEventListener('pointerdown', e => { if (!ready || $('#hud').classList.contains('gone')) return; music.unlock(); el.setPointerCapture(e.pointerId); const a = aim(rayFrom(e), .02); drag = { x: e.clientX, y: e.clientY, d: 0, a, crank: a?.k === 'crank' ? crankAngle(e) : null }; });
el.addEventListener('pointermove', e => { if (!ready) return; if (!drag) { if (e.pointerType === 'mouse' && !inXR()) { const a = aim(rayFrom(e), .02); el.style.cursor = a && (a.k !== 'drum' || free()) ? 'pointer' : 'grab'; if (!showGhost(a)) M.ghost.visible = false; } return; }
  if (drag.crank !== null) { const a = crankAngle(e); let d = a - drag.crank; d -= Math.round(d / TAU) * TAU; drag.crank = a; M.crank.rotation.x -= Math.abs(d); wind(d / TAU); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.d += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.d > 8) { moved = true; const k = camera.fov / innerHeight * Math.PI / 180 * 1.3; yaw += dx * k; pitch = clamp(pitch + dy * k, -1.3, 1.35); } });
const lift = e => { if (drag && drag.crank === null && drag.d <= 8 && e.type === 'pointerup') act(aim(rayFrom(e), .01)); drag = null; }; el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
addEventListener('keydown', e => { if (e.target.closest?.('button')) return; keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); if (!$('#hud').classList.contains('gone')) { music.unlock(); holdWind = true; } } }); addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space') holdWind = false; }); addEventListener('blur', () => { keys.clear(); holdWind = false; });
const wb = $('#wind'); wb.addEventListener('pointerdown', e => { music.unlock(); holdWind = true; wb.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) wb.addEventListener(n, () => { holdWind = false; }); wb.addEventListener('contextmenu', e => e.preventDefault());
wb.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); music.unlock(); holdWind = true; } }); wb.addEventListener('keyup', () => { holdWind = false; });
$('#next').onclick = () => { music.unlock(); next(); }; $('#clear').onclick = clearDrum;
$('#share').onclick = async e => { const url = location.href.split('#')[0] + '#t=' + pack(mine), b = e.currentTarget; history.replaceState(null, '', url); try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { b.textContent = 'Link is in the address bar'; } setTimeout(() => { b.textContent = 'Copy link to my tune'; }, 2200); };

let snapped = false, lifting = false, autoP = -.16;
function move(dt) {
  if (inXR()) {
    let mx = 0, mz = 0, turn = 0; for (const h of hands) { const a = h.src?.gamepad?.axes; if (!h.on || !a) continue; if (h.src.handedness === 'left') { mx = a[2] ?? 0; mz = a[3] ?? 0; } else turn = a[2] ?? 0; }
    if (Math.abs(turn) > .7) { if (!snapped) { snapped = true; const a = -Math.sign(turn) * Math.PI / 6, p = V(eye.x, rig.position.y, eye.z); rig.position.sub(p).applyAxisAngle(V(0, 1, 0), a).add(p); rig.rotation.y += a; } } else if (Math.abs(turn) < .3) snapped = false;
    if (Math.hypot(mx, mz) > .2) { const f = V(0, 0, -1).applyQuaternion(headQ); f.y = 0; f.normalize(); const nx = rig.position.x + (f.x * -mz - f.z * mx) * dt * .9, nz = rig.position.z + (f.z * -mz + f.x * mx) * dt * .9; rig.position.x = clamp(nx, -1.1, 1.1); rig.position.z = clamp(nz, -.5, 1.0); }
    const local = eye.y - rig.position.y, goal = local > .4 ? clamp(1.58 - local, 0, .75) : rig.position.y; const off = goal - rig.position.y; if (Math.abs(off) > (started ? .3 : .12)) lifting = true; if (Math.abs(off) < .015) lifting = false; if (lifting) rig.position.y += off * Math.min(1, dt * 1.5); // lift someone who is sitting
    return;
  }
  yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * dt * 1.2; if (keys.has('ArrowUp') || keys.has('ArrowDown')) { moved = true; pitch = clamp(pitch + (keys.has('ArrowUp') ? 1 : -1) * dt, -1.3, 1.35); }
  let goal = -.16; if (air === 1) goal = -.16 + .34 * ss(4, 26, pos) - .16 * ss(50, 90, pos); if (air === 2) goal = -.02; if (air === 3) goal = .04 + .26 * ss(6, 40, pos); if (free()) goal = -.30; autoP += (goal - autoP) * Math.min(1, dt * .8); if (moved && free() && !drag && pitch > .2) moved = false;
  if (!moved && !calm) pitch = autoP; camera.position.set(0, 1.74, portrait ? 1.75 : .85); camera.rotation.set(pitch, yaw, 0, 'YXZ');
}
function resize() { if (inXR()) return; portrait = innerWidth < innerHeight; camera.aspect = innerWidth / innerHeight; camera.fov = portrait ? 80 : 62; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize); resize();

// ---------- frame ----------
let prev = 0, fwd = V(), up = V(), tockAt = 0;
function tick(dt) {
  if (!ready) return; time += dt; move(dt); rig.updateMatrixWorld(true); camera.getWorldPosition(eye); camera.getWorldQuaternion(headQ);
  touchAll(dt); advance(dt); story(dt); words(dt); pulse *= Math.exp(-dt * 3.2); slide *= Math.exp(-dt * 5); const T = tune();
  grow = pos > T.steps && !free() ? Math.max(0, grow - dt * 2.5) : Math.min(1, grow + dt * 1.6); M.pinU.uGrow.value = ss(0, 1, grow); M.drum.position.x = slide; M.turn(pos, T.rev);
  const am = M.amp.array; for (let i = 0; i < TEETH; i++) am[i] *= Math.exp(-dt * (2.2 + i * .1)); M.amp.needsUpdate = true; M.toothTime.value = M.pinU.uTime.value = time;
  const dr = speed ? T.bpm / 30 * speed / T.rev * TAU * dt : 0; for (const g of M.gears) g.m.rotation.x -= dr * g.ratio;  M.setSpring(spring / FULL); music.spin(speed);
  M.knobMat.emissiveIntensity = started && spring > 6 ? .15 : .45 + .4 * Math.sin(time * 4); stars.u.uTime.value = W.beamU.uTime.value = W.skyU.uTime.value = W.snowU.uTime.value = W.flameU.uTime.value = dust.material.uniforms.uTime.value = time; dust.material.uniforms.uA.value = .5 + .4 * lid;
  const cam = inXR() ? renderer.xr.getCamera() : camera, px = (inXR() && cam.cameras?.[0]?.viewport ? cam.cameras[0].viewport.w : renderer.domElement.height) * .5; stars.u.uPx.value = W.snowU.uPx.value = dust.material.uniforms.uPx.value = px;
  if (time > tockAt) { tockAt = time + 1; music.tock(Math.round(time) % 2); }
  music.listen(eye, fwd.set(0, 0, -1).applyQuaternion(headQ), up.set(0, 1, 0).applyQuaternion(headQ)); shadows(); if (!test) renderer.render(scene, camera);
}
// If a headset cannot hold its frame rate, redraw the moving shadows less often, then thin out the dust and the indoor snow, and in the end stop redrawing the shadows. Never turn foveation on here.
let slow = 0, seen = 0, thinned = false;
function pace(ms) { if (!inXR() || ms > 200) return; seen++; if (ms > 16) slow++; if (seen >= 150) { if (slow > 30) { if (shadowEvery < 8) shadowEvery *= 2; else if (!thinned) { thinned = true; dust.visible = false; W.snow.geometry.setDrawRange(0, 350); } else if (lid > .99) shadowEvery = 1e9; } seen = slow = 0; } }
function frame(now) { const ms = now - prev; prev = now; pace(ms); tick(Math.min(.05, ms / 1000 || 0)); }

function makeDust() {
  const n = 260, p = new Float32Array(n * 3), r = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([(Math.random() - .5) * 5, Math.random() * 3, (Math.random() - .5) * 5], i * 3); r[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 1));
  dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uA: { value: .5 }, uPx: { value: 900 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aR; uniform float uTime,uPx; varying float v; void main(){ vec3 p=position; p.x+=sin(uTime*.13+aR*60.)*.4; p.y=mod(p.y+uTime*.02*(aR-.3),3.); p.z+=cos(uTime*.11+aR*40.)*.4; v=.35+.65*pow(.5+.5*sin(uTime*.7+aR*80.),3.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(uPx*.010/-m.z,1.,6.); v*=smoothstep(.25,.7,-m.z); }', fragmentShader: `uniform float uA; varying float v; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.78,.5)*max(0.,1.-r)*v*uA*.6,1.);
    #include <colorspace_fragment>
  }` })); dust.frustumCulled = false; deck.add(dust);
}
(async () => {
  const A = await loadAssets(k => { $('#bar').style.transform = `scaleX(${Math.min(1, k)})`; }); scene.environment = reflections();
  M = buildMechanism(deck); W = buildWorkshop(world, A); noteLight = new THREE.PointLight('#ffb266', 1.5, 7, 1.4); noteLight.position.set(-.25, 1.75, -.55); deck.add(noteLight); makeDust(); makeHands();
  hint = label(1.25, .32); hint.position.set(0, 1.86, -1.75); deck.add(hint); ready = true; if (shared) { $('#note').textContent = 'Someone has pinned a tune for you.'; air = airs.length; lid = rise = 1; setAir(air, false); } else setAir(0, false); setSpringSeed();
  renderer.compile(scene, camera); renderer.shadowMap.needsUpdate = true; tick(0); tick(.01); renderer.shadowMap.needsUpdate = true; document.body.classList.add('ready'); if (!test) renderer.setAnimationLoop(frame);
})().catch(e => { console.error(e); $('#note').textContent = 'Something did not load. Please reload the page.'; });
function setSpringSeed() { M.crank.rotation.x = .5; grow = 1; }

// ---------- doors ----------
const enterFlat = () => { $('#ui').classList.add('gone'); $('#hud').classList.remove('gone'); }; $('#begin').onclick = () => { music.unlock(); enterFlat(); };
const vr = $('#vr'), note = $('#note'), framed = window.self !== window.top, headset = /Quest|OculusBrowser|Pico/i.test(navigator.userAgent); let session = null;
vr.onclick = async () => {
  music.unlock(); if (session) return session.end();
  try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] }); } catch (e) { note.textContent = 'VR did not start: ' + e.message; return; }
  session.addEventListener('end', () => { session = null; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); for (const h of hands) h.grab = null; resize(); if (started) enterFlat(); });
  try { const r = session.supportedFrameRates; if (r && [...r].includes(72)) session.updateTargetFrameRate(72); } catch {} rig.position.set(0, 0, 0); await renderer.xr.setSession(session);
};
(async () => { let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch {} if (ok) { vr.hidden = false; $('#begin').classList.add('quiet'); $('#begin').textContent = 'Watch on this screen'; } else if (headset && framed) note.textContent = 'This preview cannot switch to VR. Open the page on its own address to step inside.'; })();
if (test) window.X = { renderer, scene, camera, music, stars, hands, get M() { return M; }, get W() { return W; }, get s() { return { air, pos, spring, speed, lid, rise, awake, night, started, mine, ready }; }, tick, draw() { renderer.render(scene, camera); }, look(y, p) { yaw = y; pitch = p; moved = true; }, auto() { moved = false; }, wind, next, pace, togglePin, aim, clear: clearDrum,
  to(n, p, extra = 0) { started = true; while (air < n || (air === n && pos < p)) { spring = 60; tick(1 / 30); } for (let i = 0; i < extra * 30; i++) { spring = 60; tick(1 / 30); } renderer.shadowMap.needsUpdate = true; } };
