// Bay Nine: the story, your hands and the frame loop.
import * as THREE from 'three';
import { ss } from '../../js/kit.js';
import { U, H, S, makeTextures, sky, Steam, Sparks, lamps } from './light.js';
import { buildShip } from './ship.js';
import { buildHangar, buildPlatform, buildWand, buildRing, flyers } from './hangar.js';
import { buildTop, buildShaft, buildPiers } from './outside.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, UP = V(0, 1, 0), TAU = Math.PI * 2, test = new URLSearchParams(location.search).has('test');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#000');
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0); $('#stage').append(renderer.domElement); // foveation shows on the Quest 2 as a dark shape near the edges of the view
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .08, 12000), rig = new THREE.Group(), inXR = () => renderer.xr.isPresenting; rig.add(camera); scene.add(rig);
const sound = new Sound(), steam = new Steam(), sparks = new Sparks(), head = V(0, 1.6, 0), headQ = new THREE.Quaternion(), tmp = V(), tmp2 = V(), tq = new THREE.Quaternion();
let time = 0, ready = false, started = false, world = null, pad = null, ship = null, flock = null;

// ---------- things that happen later, and things that happen over time ----------
let queue = [], tweens = [];
const later = (s, fn) => queue.push({ t: time + s, fn }), over = (s, fn, done) => tweens.push({ t0: time, s, fn, done }), ease = k => k * k * (3 - 2 * k);
const glide = (u, to, s) => { const from = u.value; over(s, k => { u.value = from + (to - from) * ease(k); }); };
function runClock() { for (const q of queue.filter(q => q.t <= time)) { queue.splice(queue.indexOf(q), 1); q.fn(); } for (const w of [...tweens]) { const k = Math.min(1, (time - w.t0) / w.s); w.fn(k); if (k >= 1) { tweens = tweens.filter(x => x !== w); w.done?.(); } } }

// ---------- a line of text: in the air for a headset, at the foot of the page otherwise ----------
const hint = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2 * 96 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); t.colorSpace = THREE.SRGBColorSpace; m.renderOrder = 20; m.visible = false; scene.add(m); let want = '', a = 0, on = false; const spot = V();
  return { m, get text() { return want; },
    say(s) { if (s === want) return; want = s; $('#say').classList.toggle('gone', !s || inXR()); if (!s) return; $('#say').textContent = s; const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 96); g.font = '600 46px "Segoe UI", Roboto, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(4,8,14,.9)'; g.lineWidth = 9; g.strokeText(s, 512, 48, 1000); g.fillStyle = '#ffe3b0'; g.fillText(s, 512, 48, 1000); t.needsUpdate = true; },
    update(dt) { a += ((want ? 1 : 0) - a) * Math.min(1, dt * 4); m.visible = inXR() && a > .02; m.material.opacity = a; if (!m.visible) { on = false; return; } const f = tmp.set(0, 0, -1).applyQuaternion(headQ), y = Math.atan2(-f.x, -f.z); spot.set(head.x - Math.sin(y) * 1.25, head.y + .10, head.z - Math.cos(y) * 1.25); if (on) { m.position.x += (spot.x - m.position.x) * Math.min(1, dt * 2.5); m.position.z += (spot.z - m.position.z) * Math.min(1, dt * 2.5); m.position.y = spot.y; } else m.position.copy(spot); on = true; m.lookAt(head); } };
})();

// ---------- the story ----------
// top: outside, on the station's back. ride: going down. deck: waiting to open the doors. opening. guide: the ship obeys your wands.
// settle: she is stopping. clamp: the arms close. free: walk about.
let state = 'top', armed = false, padY = H.top, drive = 0, speed = 0, z = -4000, pull = 0, passed = false, flockAt = -1, hailAt = -99, t0 = 0, crossing = false, rows = -1, landed = false, riding = false;
const line = (vr, page) => hint.say(inXR() ? vr : page);
const arm = (label, on = true) => { armed = on; if (label) $('#act').textContent = label; $('#act').classList.toggle('gone', !on); };
/** One end of a clamp arm, for its sound and steam. */
const armSpot = m => V(m.userData.s * 53, 99, m.userData.z);
function reset() {
  hornDone = jets = locked = caught = going = inside = false; roll = -165 * DEG; turn = wheel = 0; world.ring.hold(0); world.ring.wheel.rotation.z = 0; world.heavens.rotation.z = 0; world.heavens.position.set(0, 0, 0);
  queue = []; tweens = []; state = 'top'; padY = H.top; drive = speed = 0; pull = 0; passed = crossing = landed = riding = false; flockAt = -1; rows = -1; t0 = time; for (const k of ['uLit', 'uDoor', 'uBeam', 'uBay', 'uAlarm', 'uHail', 'uJet', 'uSpin', 'uLock']) U[k].value = 0; U.uBeam.value = 1; world.hangar.gates.forEach(m => { m.visible = false; m.material.uniforms.uK.value = 0; }); ship.open(0); world.hangar.gape(0); world.hangar.arms.forEach(m => world.hangar.clamp(m, 0)); pad.again.visible = false; pad.gates.forEach(m => { m.position.y = 0; }); arm('', false); hint.say('');
}
function begin() { if (started) return; started = true; t0 = time; $('#ui').classList.add('gone'); intro(); }
function intro() {
  const say = (s, fn) => later(s, () => { if (state === 'top') fn(); }); sound.score(.25, .95, 0, 4); later(1.5, () => see(2.7, .16)); later(2, () => arm('Pull the lever'));
  say(2, () => hint.say(inXR() ? 'Look behind you. The station is ten kilometres wide' : 'The station is ten kilometres wide')); say(10, () => { hint.say('Your ship is on its way in'); see(-.15, .02); }); say(17, () => { line('Pull the orange lever to go down into the station', 'Go down into the station'); see(-.1, -.42); });
}
function useLever() {
  if (!armed) return; armed = false; $('#act').classList.add('gone'); hint.say(''); sound.play('lever', { gain: 1 }); buzz(null, .8, 90);
  if (state === 'top') descend(); else if (state === 'deck') openDoors(); else if (state === 'free') ride(padY > 1 ? 0 : H.deck);
}
function travel(to, s, done) { const from = padY; riding = true; sound.set('hum', .55, .5); over(s, k => { const e = k < .5 ? 4 * k ** 3 * .5 + k * k * (3 - 2 * k) * .5 : 1 - (4 * (1 - k) ** 3 * .5 + (1 - k) ** 2 * (3 - 2 * (1 - k)) * .5); padY = from + (to - from) * e; }, () => { riding = false; sound.set('hum', .10, .6); sound.play('lever', { gain: .8, rate: .6 }); buzz(null, .6, 80); done?.(); }); }
function descend() {
  state = 'ride'; see(0, .02); sound.score(.28, .30, 0, 4); travel(H.deck, 25, arrive);
  // the lights come on row by row once you hang below the ceiling
  later(10.5, () => { over(11.5, k => { U.uLit.value = -.7 + k * 12.2; }); });
}
function arrive() { state = 'deck'; z = -1350; ship.place(0, 0, z, roll); U.uBeam.value = 0; later(1.2, () => { line('Pull the lever to open the doors', 'Open the doors'); arm('Pull the lever'); see(0, -.05); }); }
function openDoors() {
  state = 'opening'; see(0, .10); const M = V(0, 120, H.mouth); sound.score(.55, .22, 0, 3); glide(U.uAlarm, 1, 1); for (const s of [0, 7.5]) sound.play('siren', { at: V(0, 200, H.mouth), gain: .75, delay: s });
  later(2.6, () => { sound.hush(.25, 9); sound.play('doors', { at: M, gain: 2.3, late: .3 }); for (const s of [-1, 0, 1]) steam.jet(V(s * 60, 16, H.mouth + 12), V(0, .3, 1), 14, 20, 8); over(13.6, k => { const e = clamp((k * 13.6 - 1.3) / 12.3, 0, 1); world.hangar.gape(e < .5 ? 2 * e * e : 1 - 2 * (1 - e) ** 2); U.uDoor.value = ss(.02, .85, e); }); });
  later(9, () => glide(U.uBeam, 1, 2.5)); later(12.5, () => sound.play('horn', { at: V(0, 130, H.mouth), gain: 1.1 }));
  later(18, () => { glide(U.uAlarm, .0, 3); state = 'guide'; sound.score(.62, .55, 0, 4); line('Raise your light wands to bring her in', 'Wave her in'); if (!inXR()) arm('Wave her in'); });
}
const vmax = p => locked ? PACE : 40 + (9 - 40) * ss(-860, -520, p), PACE = 8;
/** Outside she rolls, because the station turns and she does not. The ring takes her bow, and they come to rest together. */
function rolling(dt) {
  const left = -roll / DEG; let want = 0; if (z < -560) want = Math.max(speed * .089, .5); else { const l = caught ? left : left - 16; want = l > 0 ? Math.min(2.7, Math.sqrt(l * .20)) : 0; if (caught) want = Math.max(want, .25); }
  turn += (want - turn) * Math.min(1, dt * .8); roll = Math.min(0, roll + turn * DEG * dt); const step = Math.PI / 4, off = (roll - wheel) - Math.round((roll - wheel) / step) * step, near = ss(-720, HOLD - 20, z); wheel += SKY * (1 - near) * dt + near * (turn * DEG * dt + off * Math.min(1, dt * .9)); if (caught) wheel += off * Math.min(1, dt * 4);
  if (z > -640 && !inside) { inside = true; hint.say(''); sound.score(.18, .95, 0, 3); see(0, .12); }
  if (!caught && !grabbing && z > HOLD - .4) { grabbing = true; sound.play('jaws', { gain: .8 }); over(4.2, k => world.ring.hold(ease(k), wheel - roll), () => { grabbing = false; caught = true; sound.hush(.4, 3); sound.play('clamp1', { at: V(0, H.axis, H.mouth), gain: 1.5, rate: .8, late: 0 }); buzz(null, .8, 260); sound.play('turn', { gain: .75, delay: .5 }); }); }
  if (caught && roll > -.08 * DEG) lock();
}
let grabbing = false, lockedAt = 0;
function lock() {
  if (locked) return; locked = true; roll = turn = 0; wheel = Math.round(wheel / (Math.PI / 4)) * Math.PI / 4; sound.hush(.05, 5); sound.play('lock', { at: V(0, 120, H.mouth + 120), gain: 2.6, late: 0 }); over(.25, k => { U.uLock.value = k; }, () => over(7, k => { U.uLock.value = 1 - .75 * ease(k); })); buzz(null, 1, 700);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3, p = V(Math.cos(a) * 92, clamp(H.axis + Math.sin(a) * 92, 22, 228), H.mouth + 6); steam.jet(p, V(Math.cos(a) * -.2, Math.sin(a) * -.2, 1), 9, 26, 6); sparks.burst(p, V(0, 0, 1), 55, 34); }
  later(4.5, () => { sound.play('jaws', { gain: .6, rate: .9 }); over(4.5, k => world.ring.hold(1 - ease(k), wheel - roll)); }); world.hangar.gates.forEach((m, i) => later(6 + i * .6, () => { m.visible = true; m.userData.off = false; glide(m.material.uniforms.uK, 1, .9); }));
  release(); later(8.5, () => { going = false; sound.score(.6, .55, 0, 4); if (drive < .8) line('Locked. Raise your wands again to draw her in', 'She is locked in. Draw her in'); if (!inXR()) arm('Draw her in'); });
}
function sail(dt) {
  const left = S.dock - z; let want = 0; if (drive > .8 || z > -760 && !locked) going = true; const push = going ? 1 : .22;
  if (state === 'guide') want = locked ? (time - lockedAt > 8.6 && going || time - lockedAt > 40 ? Math.min(PACE * push, 1.6 + left * .14) : 0) : Math.min(vmax(z) * push, Math.max(0, HOLD - z) * .22 + (HOLD - z > .4 ? .25 : 0)); if (state === 'settle') want = Math.min(PACE, .22 + left * .16); speed += (want - speed) * Math.min(1, dt * (state === 'settle' ? 1.2 : .7)); z = Math.min(locked ? S.dock : HOLD, z + speed * dt); if (!locked) { lockedAt = time; if (z >= HOLD) speed = 0; rolling(dt); } ship.place(0, 0, z, roll);
  if (state === 'guide' && going && !crossing && hint.text && (locked ? z > HOLD + 4 : z > -1290)) { hint.say(''); if (!inXR()) arm('', false); }
  for (const m of world.hangar.gates) if (m.visible && !m.userData.off && z > m.position.z - 6) { m.userData.off = true; over(.5, k => { m.material.uniforms.uK.value = (1 - k) * (1 + 2.5 * (k < .25)); }, () => { m.visible = false; }); }
  if (z > -60 && !jets) { jets = true; glide(U.uJet, .55, 5); }
  if (U.uJet.value > .4 && Math.random() < dt * 14) { const i = Math.random() * 3 | 0, s = Math.random() < .5 ? -1 : 1, q = z - 90 - i * 190; if (q > H.mouth + 20 && q < H.back - 10) steam.puff(tmp.set(s * 26, 2, q), tmp2.set((Math.random() - .5) * 34, 1.5, (Math.random() - .5) * 34), 3.4, 5, .22); }
  if (!passed && z > H.mouth - 4) { passed = true; sound.play('veil', { at: V(0, 128, H.mouth), gain: 1.9 }); sound.score(.75, .75, .55, 2.5); see(0, .34); for (const [t, n, g] of [[7, 'groan1', 1], [18, 'groan3', .9], [29, 'groan2', 1.2], [40, 'groan1', 1], [51, 'groan3', 1.1], [61, 'groan2', 1.1]]) later(t, () => sound.play(n, { at: V((Math.random() - .5) * 90, 100, z - 60 - Math.random() * 90), gain: g * .6, rate: .8 + Math.random() * .25 })); }
  if (z > -120 && !hornDone) { hornDone = true; sound.hush(.35, 4); sound.play('horn', { at: V(0, 120, z - 10), gain: 1.7, late: 0 }); sound.score(.8, .85, .85, 3); later(1, () => see(0, .62)); }
  if (state === 'guide' && left < 62 && !crossing) { crossing = true; line('Cross your wands to stop her', 'Stop her here'); if (!inXR()) arm('Stop her'); later(20, halt); }
  if (state === 'settle' && left < .06) { z = S.dock; speed = 0; ship.place(0, 0, z); grip(); }
}
let hornDone = false, jets = false, locked = false, caught = false, roll = 0, turn = 0, going = false, wheel = 0, inside = false;
const DEG = Math.PI / 180, HOLD = H.ring + 4, SKY = 1.2 * DEG; // where the ring takes her bow, and how fast the station turns
function halt() { if (state !== 'guide' || !crossing) return; state = 'settle'; glide(U.uJet, 1, 1.5); hint.say(''); arm('', false); buzz(null, .7, 200); sound.play('brake', { at: V(0, 110, -40), gain: 1.7, late: 0 }); sound.score(.5, .35, 0, 1.5); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) later(.6 + i * .5, () => steam.jet(V(s * 45, 98, 120 - i * 60), V(s * .3, -.6, .8), 9, 22, 5)); }
function grip() {
  state = 'clamp'; later(8.2, () => glide(U.uJet, 0, 1.8)); see(-.65, .42); sound.score(.25, .12, 0, 1.2); const arms = [...world.hangar.arms].sort((a, b) => b.userData.z - a.userData.z);
  arms.forEach((m, i) => later(1 + (i >> 1) * 2.1 + (i % 2) * .75, () => { over(.9, k => world.hangar.clamp(m, k ** 3), () => { const p = armSpot(m); sound.hush(.15, 1.6); sound.play(i % 2 ? 'clamp2' : 'clamp1', { at: p, gain: 2.2, rate: .92 + Math.random() * .12, late: .15 }); sound.play('steam', { at: p, gain: .7, delay: .35 }); buzz(null, 1, 260); sparks.burst(p, V(-m.userData.s * .35, -.2, .25), 150, 30); steam.jet(p, V(-m.userData.s * .5, -.3, .4), 15, 18, 4); steam.jet(p, V(0, -1, 0), 9, 18, 3); }); }));
  later(3.2, () => see(.65, .42)); later(9.5, unseal);
}
function unseal() {
  see(0, .72); const B = V(0, 96, S.dock + S.bay); sound.play('bay', { at: B, gain: 1.8, late: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) steam.jet(V(s * 14, 93, B.z - 28 + i * 18), V(0, -1, 0), 7, 14, 3); over(6, k => { const e = clamp((k * 6 - .5) / 5.1, 0, 1); ship.open(ease(e)); U.uBay.value = ease(e); });
  later(5.6, () => { sound.score(.85, .95, 1, 1.2); flockAt = time; for (const d of [.4, 1.1, 1.7, 2.6, 3.4, 4.6, 6]) later(d, () => sound.play('flyby', { at: V((Math.random() - .5) * 40, 76, -14 - Math.random() * 20), gain: .5, rate: .8 + Math.random() * .5, late: 0 })); see(0, .30, 5); });
  later(14, () => hail()); later(18, () => { state = 'free'; line('Welcome aboard. Pull the lever to ride down', 'Ride down to the floor'); arm('Pull the lever'); }); later(42, () => sound.score(.32, .55, .0, 6));
}
/** Down to the floor under the ship, or back up. */
function ride(to) { if (to) pad.gates.forEach(m => over(.8, k => { m.position.y = -1.1 * (1 - k); })); landed = false; see(0, to ? 0 : .28); travel(to, 15, () => { landed = to === 0; if (landed) { pad.gates.forEach(m => over(1, k => { m.position.y = -1.1 * k; })); line('The gates are open. Walk with the left stick', matchMedia('(pointer:fine)').matches ? 'Walk with W, A, S and D' : 'You are standing under the ship'); later(9, () => hint.say('')); } pad.again.visible = true; $('#again').classList.remove('gone'); arm(landed ? 'Ride up' : 'Ride down'); }); }
/** The ship answers when you wave at her. */
function hail() { if (time - hailAt < 5) return; hailAt = time; sound.play('reply', { at: V(0, 110, Math.max(z - 40, H.mouth)), gain: passed ? 1.2 : .6, late: .2 }); for (const t of [.05, .6]) later(t, () => over(.45, k => { U.uHail.value = Math.sin(k * Math.PI) * 1.6; })); }
let dark = null; function again() { if (dark.visible) return; $('#again').classList.add('gone'); hint.say(''); sound.play('lever'); sound.score(0, 0, 0, .5); dark.visible = true; over(1.2, k => { dark.material.opacity = k; }, () => { reset(); rig.position.x = rig.position.z = 0; if (inXR()) needPose = true; intro(); over(1.6, k => { dark.material.opacity = 1 - k; }, () => { dark.visible = false; }); }); }

// ---------- hands ----------
const hands = [0, 1].map(n => ({ n, ray: renderer.xr.getController(n), grip: renderer.xr.getControllerGrip(n), joints: renderer.xr.getHand(n), src: null, p: V(0, -9, 0), tip: V(0, -9, 0), was: V(), q: new THREE.Quaternion(), on: false, wand: null, raise: 0, hold: null }));
const buzz = (h, a, ms) => { for (const q of h ? [h] : hands) try { q.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };
for (const h of hands) { rig.add(h.ray, h.grip, h.joints); h.ray.addEventListener('connected', e => { h.src = e.data; }); h.ray.addEventListener('disconnected', () => { h.src = null; h.on = false; h.hold = null; }); for (const k of ['select', 'squeeze']) { h.ray.addEventListener(k + 'start', () => grab(h)); h.ray.addEventListener(k + 'end', () => { if (h.hold) { h.hold = null; if (pull > .12 || h.brief) { over(.25, q => { pull = Math.max(pull, q); }, useLever); } } }); } }
const knob = () => pad.knob(pull, V()).add(pad.position), reach = (h, p) => { tmp2.subVectors(h.tip, h.p); const k = clamp(tmp.subVectors(p, h.p).dot(tmp2) / Math.max(1e-6, tmp2.lengthSq()), 0, 1); return tmp.copy(h.p).addScaledVector(tmp2, k).distanceTo(p); };
function grab(h) { if (!h.on || !ready) return; if (pad.again.visible && reach(h, V().copy(pad.again.position).add(pad.position)) < .06) { again(); return; } if (armed && reach(h, knob()) < .17) { h.hold = h.p.clone().sub(pad.position); h.pull0 = pull; h.brief = true; buzz(h, .5, 30); } }
function readHands(dt) {
  let up = 0, n = 0; const f = tmp.set(1, 0, 0).applyQuaternion(headQ).clone();
  for (const h of hands) {
    const src = h.src, wrist = src?.hand && h.joints.joints?.wrist; h.on = !!src && (src.hand ? !!wrist?.visible : h.ray.visible); h.wand.visible = h.on; if (!h.on) { h.raise = 0; continue; } n++;
    if (wrist) { wrist.getWorldQuaternion(h.q); wrist.getWorldPosition(h.p); h.p.add(tmp.set(0, 0, -.08).applyQuaternion(h.q)); } else { h.ray.getWorldQuaternion(h.q); h.grip.getWorldPosition(h.p); }
    h.wand.position.copy(h.p); h.wand.quaternion.copy(h.q); h.tip.set(0, 0, -.44).applyQuaternion(h.q).add(h.p); h.raise = clamp((h.tip.y - (head.y - .28)) / .32, 0, 1); up = Math.max(up, h.raise); tmp.copy(h.tip).sub(pad.position); const v = tmp.distanceTo(h.was) / Math.max(dt, .004); h.was.copy(tmp); h.wave = (h.wave || 0) * Math.exp(-dt * 2) + (v > 1.6 && h.raise > .3 ? dt : 0); if (h.wave > .32 && passed && time - hailAt > 9) hail();
    if (h.hold && armed) { const d = tmp.copy(h.p).sub(pad.position).sub(h.hold); pull = clamp(h.pull0 + (d.z * .9 - d.y * .5) / .15, 0, 1); if (pull >= 1) { h.hold = null; useLever(); } } else { const near = armed && reach(h, knob()) < .17 || pad.again.visible && reach(h, V().copy(pad.again.position).add(pad.position)) < .06; if (near && !h.near) buzz(h, .2, 20); h.near = near; }
  }
  drive += ((n ? up : 0) - drive) * Math.min(1, dt * 3);
  if (crossing && state === 'guide' && hands[0].on && hands[1].on) { const [a, b] = hands[0].src.handedness === 'left' ? hands : [hands[1], hands[0]], side = tmp.subVectors(a.tip, b.tip).dot(f); if (side > .03 && a.tip.y > head.y - .75 && b.tip.y > head.y - .75) halt(); }
}
const stick = { turned: false };
function walk(dt) { for (const h of hands) { const a = h.src?.gamepad?.axes; if (!a || a.length < 4) continue; const x = a[2], y = a[3]; if (h.src.handedness === 'left') { if (Math.hypot(x, y) > .15) move(x, y, dt); } else if (Math.abs(x) > .6) { if (!stick.turned) { stick.turned = true; const k = -Math.sign(x) * Math.PI / 6, c = V(head.x, 0, head.z); rig.position.sub(c).applyAxisAngle(UP, k).add(c); rig.rotation.y += k; } } else if (Math.abs(x) < .3) stick.turned = false; } }
const SOLID = [[0, -.60, .62], ...[-250, -60, 105].flatMap(q => [[106, q, 17], [-106, q, 17]]), [-52, -36, 7.5], [58, 30, 7.5], [-60, 120, 7.5], [50, -150, 7.5], [-48, -210, 7.5]];
/** Steps where the stick points. On the platform the rail holds you, on the floor the walls do. */
function move(x, y, dt) {
  const f = tmp.set(0, 0, -1).applyQuaternion(headQ), a = Math.atan2(-f.x, -f.z), c = Math.cos(a), s = Math.sin(a), away = landed && Math.hypot(head.x, head.z) > 3, v = (away ? 5 : 1.4) * dt; let px = head.x + (x * c + y * s) * v, pz = head.z + (y * c - x * s) * v; const was = Math.hypot(head.x, head.z), gate = landed && Math.abs(pz) < .72;
  for (const [ox, oz, r] of SOLID) { const dx = px - ox, dz = pz - oz, d = Math.hypot(dx, dz); if (d < r && d > .001) { px = ox + dx / d * r; pz = oz + dz / d * r; } }
  const r = Math.hypot(px, pz); if (!gate) { if (was < 2.45 && r > 2.05) { px *= 2.05 / r; pz *= 2.05 / r; } else if (was >= 2.45 && r < 2.85) { px *= 2.85 / r; pz *= 2.85 / r; } } px = clamp(px, -160, 160); pz = clamp(pz, H.mouth + 22, H.back - 14); rig.position.x += px - head.x; rig.position.z += pz - head.z;
}

// ---------- every frame ----------
const M4 = new THREE.Matrix4(), fp = V(), fq = V(), dirv = V(), side = V(), ONE = V(1, 1, 1), GO = 10;
function lane(i, t, o) { // where flyer i is at time t; the first few are always on their rounds
  const h = k => { const q = Math.sin(i * 12.99 + k * 78.23) * 43758.5; return q - Math.floor(q); }, A = 48 + h(1) * 36, Z = 110 + h(2) * 150, y = 26 + h(3) * 54, w = (.055 + .03 * h(4)) * (i % 2 ? 1 : -1), a0 = h(5) * TAU, zc = -60; if (i < GO) return o.set(Math.sin(a0 + t * w) * A, y - 8, zc + Math.cos(a0 + t * w) * Z);
  const T = t - (i - GO) * .16; if (T < 0) return null; const k = ss(2.2, 17, T), a = a0 + (T > 2 ? (T - 2) : 0) * w * (1 + 9 * (1 - k)), drop = ss(0, 2.6, T), x0 = (h(6) - .5) * 22, z0 = S.dock + S.bay + (h(7) - .5) * 50; const rx = 9 + (A - 9) * k, rz = 12 + (Z - 12) * k, m = ss(1.2, 5, T); return o.set(x0 * (1 - m) + Math.sin(a) * rx * m, 122 - drop * (122 - 80 + (h(8) - .5) * 9) - (80 - y) * k, z0 * (1 - m) + (zc * k - 12 * (1 - k) + Math.cos(a) * rz) * m);
}
function fly() { const t = time, f = flockAt < 0 ? -1 : time - flockAt; for (let i = 0; i < flock.count; i++) { const q = i < GO ? t : f, a = q < 0 || (i < GO && U.uLit.value < 1) ? null : lane(i, q, fp); if (!a) { flock.setMatrixAt(i, M4.makeScale(0, 0, 0)); continue; } lane(i, q + .25, fq); dirv.subVectors(fq, fp).normalize(); side.crossVectors(UP, dirv).normalize(); M4.makeBasis(side, tmp.crossVectors(dirv, side), dirv).setPosition(fp); flock.setMatrixAt(i, M4); } flock.instanceMatrix.needsUpdate = true; }
let needPose = false, rumble = 0, slow = 0;
function frame(dt) {
  time += dt; U.uTime.value = time; if (!ready) return; const xr = inXR(); runClock();
  // a headset that cannot keep up loses the reflections, and nothing else
  if (xr && U.uFine.value) { slow = Math.max(0, slow + (dt > .019 ? dt : -dt * .5)); if (slow > 5) U.uFine.value = 0; }
  // the platform carries you
  pad.position.y = padY; rig.position.y = padY + lift; U.uPad.value.set(0, padY, 0); rig.updateMatrixWorld(true);
  if (xr) { if (needPose) placeRig(); head.copy(camera.position).applyMatrix4(rig.matrixWorld); camera.getWorldQuaternion(headQ); readHands(dt); walk(dt); }
  else { drive += ((held && state === 'guide' && !crossing ? 1 : 0) - drive) * Math.min(1, dt * 3); if (keys.size) { const x = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), y = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0); if (x || y) move(x, y, dt); } if (gaze) { const k = 1 - Math.exp(-dt * 1.7); view.y += (gaze.y - view.y) * k; view.p += (gaze.p - view.p) * k; } rig.rotation.y = 0; camera.position.set(0, 1.62, 0); camera.rotation.set(view.p, view.y, 0, 'YXZ'); camera.updateMatrixWorld(true); head.set(rig.position.x, padY + 1.62, rig.position.z); camera.getWorldQuaternion(headQ); }
  sound.listen(head, fp.set(0, 0, -1).applyQuaternion(headQ), fq.set(0, 1, 0).applyQuaternion(headQ));
  if (state === 'top' || state === 'ride') { const k = clamp((time - t0) / 95, 0, 1), e = 1 - (1 - k) ** 1.8; ship.place(-1500 * (1 - e) ** 1.5, 620 * (1 - e) + 40, -5200 + 3500 * e, .5 - time * .012); }
  if (state === 'guide' || state === 'settle') sail(dt);
  // the station turns: seen from in here, the sky wheels past the entrance. Outside it is held still, which is kinder to the stomach
  if (padY < H.y) { U.uSpin.value = (U.uSpin.value + SKY * dt) % TAU; const a = U.uSpin.value; world.heavens.rotation.z = a; world.heavens.position.set(H.axis * Math.sin(a), H.axis * (1 - Math.cos(a)), 0); if (state !== 'guide' || locked) { if (!locked) wheel += SKY * dt; } } world.ring.wheel.rotation.z = wheel;
  // ceiling lights: each row strikes with its own thump, near ones first
  { const r = Math.floor(U.uLit.value + .5); if (r !== rows) { if (r > rows && r >= 0 && r < 11 && state === 'ride') for (const s of r ? [-1, 1] : [1]) if (s * r * 40 < H.back) sound.play('bank', { at: V(0, H.y - 6, s * r * 40), gain: s < 0 ? 1.5 : .8, rate: 1 - r * .035, late: .25 }); rows = r; } }
  // the sound of the engines comes only through air, so she is silent until her bow is inside
  if (sound.ac) { const near = clamp(head.z, z - S.len, Math.min(z, S.dock)), d = Math.hypot(110 - head.y, near - head.z), inn = passed ? clamp((z - H.mouth) / 90, .2, 1) : 0, off = state === 'clamp' || state === 'free' ? .20 : state === 'settle' ? .55 : 1, g = inn * off * (.12 + .55 * Math.exp(-d / 150)); sound.set('engine', g, .5, 300 + 5200 * Math.exp(-d / 110)); const e = sound.loops.engine; if (e) sound.place(e.pan, tmp.set(0, 112, Math.max(near, H.mouth))); sound.set('air', padY > 256 ? .22 : .85, 1, padY > 256 ? 240 : 9000); rumble -= dt; if (g > .3 && rumble < 0 && state === 'guide') { rumble = .12; buzz(null, .12 + .15 * Math.random(), 90); } }
  // the hangar and the outside are never drawn together, except in the shaft
  world.top.visible = padY > H.y - 6; world.hangar.visible = flock.visible = steam.mesh.visible = sparks.mesh.visible = padY < H.roof + 8; world.shaft.up.visible = padY > H.y; world.shaft.visible = padY > 80; world.piers.visible = world.top.visible || U.uDoor.value > 0; world.heavens.visible = world.piers.visible; world.ring.visible = padY < H.roof && U.uDoor.value > 0; ship.visible = state !== 'deck'; if (flock.visible) fly();
  if (!hands.some(h => h.hold) && !tweens.some(w => w.pulling)) pull = armed || pull < .02 ? Math.max(0, pull - dt * 3) : Math.max(0, pull - dt * .9); pad.pull(pull); ring.visible = armed && state !== 'guide'; if (armed) { pad.knob(pull, ring.position); const k = 1 + .16 * Math.sin(time * 5); ring.scale.setScalar(k); ring.material.opacity = .55 + .3 * Math.sin(time * 5); }
  const hp = ship.position; pad.ship.visible = hp.z > -1500 && hp.z - S.len > -1900; pad.ship.position.copy(hp); pad.holo.visible = padY < 240; pad.you.position.set(0, padY, 0);
  hint.update(dt); steam.flush();
  if (xr) { const c = renderer.xr.getCamera().cameras[0]; if (c?.viewport) { U.uPx.value = c.viewport.w / 2; U.uVp.value.set(c.viewport.z, c.viewport.w); } } else { renderer.getDrawingBufferSize(U.uVp.value); U.uPx.value = U.uVp.value.y / 2; }
  renderer.render(scene, camera);
}
/** Puts you behind the console facing the doors, wherever the headset thinks its middle is, and lifts you if you sit. */
let lift = 0; function placeRig() { const pose = renderer.xr.getFrame()?.getViewerPose(renderer.xr.getReferenceSpace()); if (!pose) return; needPose = false; const p = V().copy(pose.transform.position), o = pose.transform.orientation, f = V(0, 0, -1).applyQuaternion(tq.set(o.x, o.y, o.z, o.w)), y = Math.atan2(-f.x, -f.z); rig.rotation.y = -y; rig.position.copy(p).setY(0).applyAxisAngle(UP, -y).negate(); lift = p.y < 1.25 ? 1.5 - p.y : 0; rig.position.y = padY + lift; rig.updateMatrixWorld(true); }

// ---------- without a headset: drag to look, buttons to act ----------
let gaze = null, held = false, drag = null; const view = { y: -.32, p: .03 }, keys = new Set(), el = renderer.domElement, act = $('#act');
/** Turns the view towards what matters now. Dragging takes over again at once. */
const see = (y, p, after = 0) => later(after, () => { if (!inXR() && !drag) gaze = { y: y + Math.round((view.y - y) / TAU) * TAU, p }; });
el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; gaze = null; el.setPointerCapture?.(e.pointerId); }); el.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const k = camera.fov / 57.3 / innerHeight; view.y += (e.clientX - drag.x) * k; view.p = clamp(view.p + (e.clientY - drag.y) * k, -1.3, 1.45); drag.x = e.clientX; drag.y = e.clientY; }); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, () => { drag = null; });
const press = () => { if (act.classList.contains('gone')) return; if (state === 'guide') { if (crossing) halt(); else { held = true; act.classList.add('on'); } } else if (armed) over(.35, k => { pull = k; }, useLever); }, release = () => { held = false; act.classList.remove('on'); };
act.addEventListener('pointerdown', e => { e.preventDefault(); press(); }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, release); act.addEventListener('contextmenu', e => e.preventDefault()); $('#again').onclick = again;
const KEY = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd' }, keyOf = e => KEY[e.key] || e.key.toLowerCase(); addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && started && !inXR() && e.target.id !== 'again') { e.preventDefault(); if (!e.repeat) press(); } const k = keyOf(e); if ('wasd'.includes(k)) keys.add(k); }); addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') release(); keys.delete(keyOf(e)); }); addEventListener('blur', () => { keys.clear(); release(); });

// ---------- setting up ----------
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = clamp(2 * Math.atan(Math.tan(.60) / Math.min(1.2, camera.aspect)) * 57.3, 58, 88); camera.updateProjectionMatrix(); } addEventListener('resize', size); size();
$('#begin').onclick = () => { sound.unlock(); begin(); };
$('#vr').onclick = async () => { sound.unlock(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); needPose = true; await renderer.xr.setSession(s); renderer.xr.setFoveation(0); document.body.classList.add('xr'); release(); const t = hint.text; hint.say(''); begin(); if (t) later(.5, () => hint.say(t)); s.addEventListener('end', () => { document.body.classList.remove('xr'); for (const h of hands) { h.wand.visible = false; h.hold = null; } if (!landed) rig.position.x = rig.position.z = 0; lift = 0; if (state === 'guide' && !armed) arm(crossing ? 'Stop her' : locked ? 'Draw her in' : 'Wave her in'); size(); }); s.addEventListener('visibilitychange', () => sound.suspend(s.visibilityState === 'hidden')); } catch (e) { console.warn(e); $('#note').textContent = 'VR could not start. Reload the page and try again.'; } };
document.addEventListener('visibilitychange', () => { if (!inXR()) sound.suspend(document.hidden); });
let ring = null;
/** Two more ships of the same yard, waiting a long way off. They share the first one's shape. */
function sisters() { const hull = ship.children[0]; return [[-760, 150, -2900, .9], [980, -60, -3900, -2.2]].map(([x, y, q, a]) => { const m = new THREE.Mesh(hull.geometry, hull.material); m.position.set(x, y, q); m.rotation.y = a; return m; }); }
async function load() {
  let done = 0; const bar = k => { done += k; $('#bar').style.transform = `scaleX(${Math.min(1, done)})`; }, breathe = () => new Promise(r => setTimeout(r)), sounds = sound.load(k => bar(k * .5));
  makeTextures(); bar(.05); await breathe(); const hangar = buildHangar(); bar(.12); await breathe(); ship = buildShip(); bar(.1); await breathe(); const top = buildTop(); bar(.1); await breathe(); const shaft = buildShaft(), piers = buildPiers(); pad = buildPlatform(); flock = flyers(GO + 54); bar(.08);
  for (const h of hands) { h.wand = buildWand(h.n ? '#ff7a2c' : '#ff7a2c'); h.wand.visible = false; scene.add(h.wand); }
  ring = new THREE.Mesh(new THREE.TorusGeometry(.075, .004, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffb048', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pad.add(ring); dark = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, side: THREE.BackSide, depthTest: false, depthWrite: false })); dark.renderOrder = 30; dark.visible = false; dark.frustumCulled = false; camera.add(dark);
  scene.add(sky(), hangar, ship, top, shaft, piers, pad, flock, steam.mesh, sparks.mesh); const dock = buildRing(), heavens = new THREE.Group(); heavens.add(...sisters()); scene.add(dock, heavens); world = { hangar, top, shaft, piers, ring: dock, heavens }; reset(); ready = true; await sounds; bar(1); document.body.classList.add('ready'); $('#ui').classList.add('ready');
  if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) { $('#vr').hidden = false; $('#begin').classList.add('quiet'); $('#begin').textContent = 'Begin here'; } else if (/Quest|Oculus/.test(navigator.userAgent)) $('#note').textContent = 'VR needs a secure address that starts with https.';
}
let last = 0; const loop = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; frame(dt); };
if (!test) renderer.setAnimationLoop(loop); load().catch(e => { console.error(e); $('#note').textContent = 'Something did not load. Check the connection and reload.'; });
if (test) window.app = { frame, loop, renderer, scene, camera, view, hands, U, head, rig, ship: () => ship, pad: () => pad, world: () => world, sound, begin, press, release, halt, again, hint, see: () => { gaze = null; }, get slow() { return slow; }, get s() { return { state, z, speed, padY, time, armed, crossing, landed, drive, passed, pull, hint: hint.text }; }, run(s, dt = .033) { const gl = renderer.render; renderer.render = () => {}; for (let t = 0; t < s; t += dt) frame(dt); renderer.render = gl; } };
