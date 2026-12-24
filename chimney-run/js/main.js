// The Chimney Run: your hands, the screen, and turning what happens in the game into light and sound.
import * as THREE from 'three';
import { Sparks } from '../../js/kit.js';
import { U, buildSky, buildSnow, setSky, stepSky, paint } from './light.js';
import { Town, snowmanGeometry } from './town.js';
import { buildSleigh, buildMitten, Presents, Slate, Notice, Shouts, BASKETS, KIND } from './sleigh.js';
import { Game, G, RANKS, rankOf, street } from './game.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, UP = V(0, 1, 0), test = new URLSearchParams(location.search).has('test');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#050a1c');
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0); $('#stage').append(renderer.domElement); // foveation shows on the Quest 2 as a dark shape near the edges of the view
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .05, 1500), rig = new THREE.Group(), inXR = () => renderer.xr.isPresenting; rig.add(camera); scene.add(rig);
const sound = new Sound(), sparks = new Sparks(1500), head = V(0, 1.6, .15), tmp = V(), tmp2 = V(), tq = new THREE.Quaternion(), NOQ = new THREE.Quaternion();
let time = 0, game = null, town, sleigh, presents, slate, notice, shouts, beams, men, balls, ready = false, started = false, queue = [], flash = 0;
const later = (s, fn) => queue.push({ t: time + s, fn }), pan = p => clamp(p.x / 9, -.8, .8), COL = KIND.map(k => new THREE.Color(k.c)), WHITE = new THREE.Color('#dfeaff'), GOLD = [new THREE.Color('#ffd36a'), new THREE.Color('#ff9a3c'), new THREE.Color('#fff0c0')];

// ---------- what is remembered between visits ----------
const KEY = 'chimney-run'; let saved = { best: 0, street: 0, runs: 0 }; try { saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

// ---------- effects ----------
const burst = (p, n, speed, colors, life, size, grav, up = 0) => { for (let i = 0; i < n; i++) { tmp.randomDirection().multiplyScalar(speed * (.35 + Math.random() * .65)); tmp.y = tmp.y * .8 + up * Math.random(); tmp.z += game.speed * .9; sparks.emit(p, tmp, colors[i % colors.length], life * (.6 + .6 * Math.random()), size, grav); } };
const buzz = (h, a, ms) => { for (const q of h ? [h] : hands) try { q.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };
const word = (t, p, c, s, up = .9) => shouts.say(t, tmp2.copy(p).setY(p.y + up), c, s, game.speed);
const react = {
  toss(g) { sound.toss(g.v.length(), pan(g.v)); },
  begin() { notice.hide(); gaze = 0; sound.play('jingle'); sound.warm(0); sound.sleighBells(14, 1.4); setSky('blue'); if (!inXR()) $('#pick').classList.remove('gone'); started = true; },
  street(p) { setSky(p.st.sky); sound.play(p.st.tune); if (p.i > saved.street) { saved.street = p.i; save(); } sound.sleighBells(8); },
  gift(e) { burst(e.p, 46, 2.2, GOLD, 1.5, .09, 1.3, 4.5); e.h.want = true; sound.delivered(e.chain || 1, pan(e.p)); buzz(null, .7, 70); if (e.gain) word('+' + e.gain.toLocaleString('en'), e.p, '#ffe08a', 1, 1.1); sound.warm(clamp((e.chain || 0) / 10, 0, 1)); },
  mult(m) { sound.level(m); flash = 1; },
  bonus(e) { word(`${e.word}  +${e.gain}`, e.p, '#bfe6ff', 1, .4); },
  star(e) { later(.4, () => { word('Star back!', e.p, '#ffd257', 1.1, 1.8); sound.level(4); }); },
  bell(e) { town.swing = .55; sound.church(pan(e.p)); buzz(null, 1, 260); burst(e.p, 90, 4.5, GOLD, 2, .11, .6, 2); },
  spit(e) { burst(e.p, 24, 1.6, [e.hot ? GOLD[1] : COL[e.kind]], 1, .08, 1.5, 3); sound.spit(pan(e.p)); word(e.hot ? 'Too hot!' : { 0: 'Red, please!', 1: 'Green, please!', 2: 'Blue, please!' }[e.kind], e.p, e.hot ? '#ffb070' : KIND[e.kind].c, 1, 1.7); sound.warm(clamp(game.chain / 10, 0, 1)); },
  extra(e) { burst(e.p, 10, 1.2, [WHITE], .8, .06, 1.2, 1.5); sound.thud(pan(e.p)); },
  snow(e) { burst(e.p, 12 * e.k | 0, 1.1, [WHITE], .8, .07, 2, 1); if (e.k > .9) sound.thud(pan(e.p)); }, knock(g) { sound.thud(pan(g.p)); },
  burst(e) { burst(e.p, 60, 2.6, [WHITE], 1.3, .13, 3.5, 2.5); sound.splat(pan(e.p)); sound.chime(8, .3); },
  ball(e) { sound.whistle(pan(e.p), e.T); }, swat(b) { burst(b.p, 26, 1.4, [WHITE], .7, .03, 2); sound.splat(pan(b.p), .8); },
  hit(b) { burst(tmp2.copy(b.p).setZ(b.p.z - .3), 34, 1.0, [WHITE], .8, .025, 1.5); sound.splat(0, 1); buzz(null, .9, 140); sound.warm(clamp(game.chain / 10, 0, 1)); shouts.say('Brr!', V(head.x, head.y - .05, head.z - 1.6), '#bfe6ff', .9); },
  miss(e) { sound.miss(); buzz(null, .35, 180); sound.warm(0); word('Missed', tmp.copy(e.p).setZ(Math.min(e.p.z, -.5)), '#ff9a8a', .9, 1.2); },
  over() { sound.over(); sound.warm(0); setSky('dawn'); later(1.6, results); },
  ready() { sound.play('jingle'); look(); },
};
function results() {
  const g = game, best = saved.best, record = g.score > best, r = rankOf(g.score), next = RANKS[r + 1]; saved.runs++; if (record) saved.best = g.score; save(); if (record && g.score) { sound.fanfare(); for (let i = 0; i < 5; i++) later(.5 + i * .5, () => burst(V((Math.random() - .5) * 7, 3.6 + Math.random() * 1.6, -8), 50, 3.2, [COL[i % 4], GOLD[0]], 1.8, .12, .8)); } const n = v => v.toLocaleString('en');
  notice.show((c, t, star) => {
    t(record && best ? 'A new best!' : 'Christmas morning', 720, 104, 104, '#ffdf90', 'center', 'title'); t(n(g.score), 720, 272, 190, '#fff6e4', 'center', '700');
    t(record && best ? `Your best was ${n(best)}` : record ? 'Your first score to beat' : `Best ${n(saved.best)}`, 720, 398, 50, '#d9c7b0');
    const row = [[n(g.given), g.given === 1 ? 'present' : 'presents'], [n(g.longest), 'longest chain'], [String(Math.max(0, g.at) + 1), 'streets']]; row.forEach(([a, b], i) => { t(a, 300 + i * 420, 492, 78, '#ffce5a', 'center', '700'); t(b, 300 + i * 420, 556, 40, '#d9c7b0'); });
    t(RANKS[r][1], 720, 652, 66, '#fff6e4', 'center', 'title'); if (next) { const k = (g.score - RANKS[r][0]) / (next[0] - RANKS[r][0]); c.fillStyle = '#4a3a48'; c.beginPath(); c.roundRect(340, 700, 760, 18, 9); c.fill(); c.fillStyle = '#ffce5a'; c.beginPath(); c.roundRect(340, 700, Math.max(18, 760 * k), 18, 9); c.fill(); }
    t((next ? `${next[1]} at ${n(next[0])}.  ` : '') + (inXR() ? `Golden star on your ${g.gate.side < 0 ? 'left' : 'right'}: fly again` : 'Tap the golden star to fly again'), 720, 770, 42, '#ffdf90');
  });
}
function title() { const side = game.gate.side < 0 ? 'left' : 'right'; notice.show((c, t) => { const n = v => v.toLocaleString('en'); t('The Chimney Run', 720, 130, 132, '#ffdf90', 'center', 'title'); if (inXR()) { t('Take a present from a basket: hold the trigger.', 720, 312, 60); t(`Throw it down the chimney on your ${side}, with the golden star.`, 720, 396, 60); t('Let go of the trigger as you throw. A small flick is enough.', 720, 480, 52, '#d9c7b0'); } else { t('Tap the chimney with the golden star', 720, 330, 66); t('to throw a present down it.', 720, 418, 66); }
  t('Every present left behind costs a star. Ring the church bells to win stars back.', 720, 600, 40, '#d9c7b0'); if (saved.best) t(`Best ${n(saved.best)}, ${RANKS[rankOf(saved.best)][1]}`, 720, 710, 58, '#ffce5a'); }); }

// ---------- hands ----------
const hands = [0, 1].map(n => ({ n, ray: renderer.xr.getController(n), grip: renderer.xr.getControllerGrip(n), joints: renderer.xr.getHand(n), src: null, on: false, p: V(0, -9, 0), q: new THREE.Quaternion(), trail: [], hold: null, mitt: null }));
for (const h of hands) { rig.add(h.ray, h.grip, h.joints); h.ray.addEventListener('connected', e => { h.src = e.data; h.trail = []; }); h.ray.addEventListener('disconnected', () => { h.src = null; h.on = false; h.hold = null; }); for (const k of ['select', 'squeeze']) { h.ray.addEventListener(k + 'start', () => grab(h, k)); h.ray.addEventListener(k + 'end', () => { if (h.hold && h.hold.by === k) release(h); }); } }
/** The basket this hand is at. The reach is generous, because you are looking at chimneys, not at your hands. */
const basketAt = p => { let b = -1, d = 1; BASKETS.forEach((q, i) => { const e = Math.hypot((p.x - q.x) / .27, (p.y - q.y - .05) / .34, (p.z - q.z) / .34); if (e < d) { d = e; b = i; } }); return b; };
function grab(h, by) { if (!h.on || !ready || h.hold) return; const k = basketAt(spot(h, tmp)); if (k < 0) return; h.hold = { kind: k, by }; h.trail = []; sound.grab(k); buzz(h, .5, 35); }
const spot = (h, o) => o.set(0, .02, -.10).applyQuaternion(h.q).add(h.p);
function release(h) {
  const { kind } = h.hold; h.hold = null; const from = spot(h, V()), T = h.trail, v = V(); let top = 0, best = 0; // the fastest moment just before letting go
  for (let i = 3; i < T.length; i++) { const age = time - T[i].t; if (age > .11) continue; const a = T[i - 3], b = T[i], d = b.t - a.t; if (d <= 0) continue; tmp.subVectors(b.p, a.p).divideScalar(d); const w = tmp.length() * (1 - age * 3); if (w > best) { best = w; top = tmp.length(); v.copy(tmp); } }
  if (top < .55) { sound.grab(kind); return; } v.multiplyScalar(1.9); if (v.length() > 13) v.setLength(13); game.aim(from, v, game.help()); game.toss(kind, from, v); buzz(h, .35, 25);
}
function readHands() {
  for (const h of hands) {
    const wrist = h.src?.hand && h.joints.joints?.wrist; h.on = !!h.src && (h.src.hand ? !!wrist?.visible : h.ray.visible); h.mitt.visible = h.on; if (!h.on) { h.hold = null; continue; }
    if (wrist) { wrist.getWorldQuaternion(h.q); wrist.getWorldPosition(h.p); h.p.add(tmp.set(0, 0, -.07).applyQuaternion(h.q)); } else { h.ray.getWorldQuaternion(h.q); h.grip.getWorldPosition(h.p); }
    h.mitt.position.copy(h.p); h.mitt.quaternion.copy(h.q); h.trail.push({ t: time, p: spot(h, V()) }); if (h.trail.length > 24) h.trail.shift(); const b = h.hold ? -1 : basketAt(spot(h, tmp)); if (b >= 0 && b !== h.near) buzz(h, .15, 15); h.near = b; if (game.balls.length && (game.swat(h.p, .19) || game.swat(spot(h, tmp), h.hold ? .21 : .17))) buzz(h, .9, 90);
  }
}
let turned = false;
/** Sticks shuffle you about inside the sleigh and turn you, for when your room is not where you want it. */
function sticks(dt) { for (const h of hands) { const a = h.src?.gamepad?.axes; if (!a || a.length < 4) continue; if (h.src.handedness === 'left') { if (Math.hypot(a[2], a[3]) > .2) { camera.getWorldQuaternion(tq); const f = tmp.set(0, 0, -1).applyQuaternion(tq), y = Math.atan2(-f.x, -f.z), c = Math.cos(y), s = Math.sin(y); rig.position.x += clamp(head.x + (a[2] * c + a[3] * s) * dt, -.5, .5) - head.x; rig.position.z += clamp(head.z + (a[3] * c - a[2] * s) * dt, -.2, .8) - head.z; } } else if (Math.abs(a[2]) > .6) { if (!turned) { turned = true; const k = -Math.sign(a[2]) * Math.PI / 6, c = V(head.x, 0, head.z); rig.position.sub(c).applyAxisAngle(UP, k).add(c); rig.rotation.y += k; } } else if (Math.abs(a[2]) < .3) turned = false; } }
let needPose = false;
/** Puts you at the front board looking ahead, wherever the headset thinks its middle is, and lifts you if you sit. */
function placeRig() { const pose = renderer.xr.getFrame()?.getViewerPose(renderer.xr.getReferenceSpace()); if (!pose) return; needPose = false; const p = V().copy(pose.transform.position), o = pose.transform.orientation, f = V(0, 0, -1).applyQuaternion(tq.set(o.x, o.y, o.z, o.w)), y = Math.atan2(-f.x, -f.z); rig.rotation.y = -y; rig.position.copy(p).setY(0).applyAxisAngle(UP, -y).negate(); rig.position.z += .02; rig.position.y = p.y < 1.4 ? 1.52 - p.y : 0; rig.updateMatrixWorld(true); }

// ---------- without a headset ----------
const view = { y: 0, p: -.10 }, el = renderer.domElement; let drag = null, pick = 0, lastTap = -9; const ray = new THREE.Raycaster();
/** Turns the view to the chimney with the golden star, if a narrow screen would hide it. */
let gaze = null; const look = () => { const a = Math.atan(Math.tan(camera.fov / 114.6) * camera.aspect) * .75, y = Math.atan2(-game.gate.cx, 6.6); gaze = Math.abs(y) > a ? y - Math.sign(y) * a : 0; };
const choose = k => { pick = k; document.querySelectorAll('#pick button').forEach((b, i) => b.setAttribute('aria-pressed', i === k)); };
function tap(x, y) {
  if (!ready || !started || time - lastTap < .28) return; ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera); const o = ray.ray.origin, d = ray.ray.direction; const ball = game.balls.find(b => tmp.copy(b.p).sub(o).normalize().angleTo(d) < .13); if (ball && game.swat(ball.p, .05)) return; lastTap = time;
  let best = null; for (const t of game.targets()) { const aim = t.h ? [0, .5, 1.1] : [0]; const e = Math.min(...aim.map(u => tmp.copy(t.p).setY(t.p.y + u).sub(o).normalize().angleTo(d))), lim = Math.max(.045, .9 / t.p.distanceTo(o)); if (e < lim && (!best || e / lim < best.e)) best = { e: e / lim, t }; }
  const from = V(clamp(d.x * .8, -.5, .5), 1.25, -.75), v = best ? game.solve(from, best.t, clamp(best.t.p.distanceTo(from) / 8.5, .8, 1.9)) : d.clone().multiplyScalar(8).add(V(0, 1.5, 0)); sound.grab(pick); game.toss(pick, from, v);
}
el.addEventListener('pointerdown', e => { gaze = null; drag = { x: e.clientX, y: e.clientY, id: e.pointerId, m: 0 }; el.setPointerCapture?.(e.pointerId); }); el.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.m < 12) return; const k = camera.fov / 57.3 / innerHeight; view.y = clamp(view.y + dx * k, -1.6, 1.6); view.p = clamp(view.p + dy * k, -.9, .7); });
el.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id && drag.m < 12) tap(e.clientX, e.clientY); drag = null; }); el.addEventListener('pointercancel', () => { drag = null; });
document.querySelectorAll('#pick button').forEach((b, i) => { b.onclick = () => choose(i); }); addEventListener('keydown', e => { const k = '123'.indexOf(e.key); if (k >= 0 && !e.repeat) choose(k); });

// ---------- every frame ----------
const M4 = new THREE.Matrix4(), S = V(), spin = new THREE.Quaternion(), pileQ = [0, 1, 2, 3].map(i => new THREE.Quaternion().setFromEuler(new THREE.Euler(i * .7, i * 1.9, i * .4))), PILE = [[-.055, 0, .04], [.06, .005, .03], [0, .01, -.055], [.01, .085, .0]];
/** In a headset the notice hangs over the reindeer. On a screen it follows your view and shrinks to fit. */
function placeNotice(xr) { const m = notice.m; if (!m.visible) return; if (xr) { m.position.set(0, 2.62, -4.6); m.rotation.y = 0; m.scale.setScalar(1); return; } const k = Math.min(1, Math.tan(camera.fov / 114.6) * camera.aspect * 2 * 4.6 / 3.9); m.position.set(-Math.sin(view.y) * 4.6, 1.95 + .72 * k, camera.position.z - Math.cos(view.y) * 4.6); m.rotation.y = view.y; m.scale.setScalar(k); }
function draw(dt) {
  presents.begin(); BASKETS.forEach((b, k) => { const near = hands.some(h => h.near === k && !h.hold) || (!inXR() && started && pick === k); PILE.forEach((o, i) => presents.put(k, tmp.set(b.x + o[0], b.y - .02 + o[1], b.z + o[2]), pileQ[i], .64, near ? .55 : .12)); });
  for (const h of hands) if (h.on && h.hold) presents.put(h.hold.kind, spot(h, tmp), h.q, 1, .25);
  for (const g of game.gifts) { presents.put(g.kind, g.p, g.q, g.rest ? 1.9 * clamp((1.6 - g.rest) * 2, 0, 1) : 1 + .9 * Math.min(1, g.t * 2.5), .35); if (!g.rest && Math.random() < .8) sparks.emit(g.p, tmp.set((Math.random() - .5) * .3, .1, (Math.random() - .5) * .3 + game.speed * .5), GOLD[Math.random() * 3 | 0], .7, .05, .3); }
  let n = 0; spin.setFromAxisAngle(UP, time * 1.6);
  for (const h of game.town.houses) { const w = h.wish; if (!w || w.done) continue; const p = game.mouth(h, tmp2); if (p.z < -56) continue; const hot = game.blowing(h), soon = clamp((p.z + 7) / 7, 0, 1), beat = 1 + soon * .16 * Math.sin(time * 11); presents.put(w.kind, tmp.copy(p).setY(p.y + 1.05 + .08 * Math.sin(time * 2.4 + h.s)), spin, (w.kind === 3 ? 3.0 : 2.7) * beat * clamp((p.z + 56) / 8, 0, 1), .55); if (n < 14) { beams.setMatrixAt(n, M4.compose(p, NOQ, S.set(1, hot ? .7 : 1, 1))); beams.setColorAt(n++, hot ? GOLD[1] : COL[w.kind]); }
    if (hot) { if (!w.hot) { w.hot = true; if (p.z > -22) sound.roar(pan(p)); } for (let i = 0; i < 2; i++) sparks.emit(tmp.copy(p).add(S.set((Math.random() - .5) * .5, 0, (Math.random() - .5) * .5)), S.set((Math.random() - .5) * 1.4, 4.5 + Math.random() * 2.5, (Math.random() - .5) * 1.4 + game.speed), GOLD[1 - (i & 1)], .9, .11, 3); } else w.hot = false; }
  presents.end(); beams.count = n; beams.visible = n > 0; beams.instanceMatrix.needsUpdate = true; if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
  let k = 0; for (const m of game.men) { if (m.gone || k >= 6) continue; const hop = Math.sin(Math.min(1, m.hop * 2) * Math.PI) * .35; men.setMatrixAt(k++, M4.compose(tmp.copy(m.p).setY(m.p.y + hop), spin.setFromAxisAngle(UP, Math.atan2(-m.p.x, -m.p.z)), S.set(.95, .95 + hop * .3, .95))); } men.count = k; men.visible = k > 0; men.instanceMatrix.needsUpdate = true;
  balls.count = game.balls.length; balls.visible = balls.count > 0; game.balls.forEach((b, i) => { balls.setMatrixAt(i, M4.makeScale(.11, .11, .11).setPosition(b.p)); if (Math.random() < .5) sparks.emit(b.p, tmp.set(0, 0, 0), WHITE, .4, .04, .2); }); balls.instanceMatrix.needsUpdate = true;
}
function frame(dt) {
  time += dt; U.uTime.value = time; if (!ready) return; for (const q of queue.filter(q => q.t <= time)) { queue.splice(queue.indexOf(q), 1); q.fn(); } const xr = inXR(); rig.updateMatrixWorld(true);
  if (xr) { if (needPose) placeRig(); head.copy(camera.position).applyMatrix4(rig.matrixWorld); readHands(); sticks(dt); } else { if (gaze !== null) view.y += (gaze - view.y) * Math.min(1, dt * 2.5); camera.position.set(0, 1.66, .25); camera.rotation.set(view.p, view.y, 0, 'YXZ'); camera.updateMatrixWorld(true); head.copy(camera.position); }
  game.head.copy(head); if (started) game.step(dt); U.uDist.value = game.dist; town.update(dt, game.dist); stepSky(dt);
  sleigh.gait.value += dt * (3 + game.speed * 1.3); sleigh.run.value += ((game.speed > .3 ? 1 : .12) - sleigh.run.value) * Math.min(1, dt * 2); scene.userData.north.visible = U.uNorth.value > .02;
  draw(dt); slate.draw({ stars: Math.max(0, game.stars), score: game.score, chain: game.mult >= 8 ? 4 : game.chain % 4, mult: game.mult, best: saved.best }); flash = Math.max(0, flash - dt * 2); slate.m.scale.setScalar(1 + .12 * Math.sin(flash * Math.PI)); placeNotice(xr); notice.update(dt); shouts.update(dt, head); sparks.flush(); sound.follow(game.speed);
  if (xr) { const c = renderer.xr.getCamera().cameras[0]; if (c?.viewport) { U.uPx.value = c.viewport.w / 2; U.uVp.value.set(c.viewport.z, c.viewport.w); } } else { renderer.getDrawingBufferSize(U.uVp.value); U.uPx.value = U.uVp.value.y / 2; }
  renderer.render(scene, camera);
}

// ---------- setting up ----------
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = clamp(2 * Math.atan(Math.tan(.66) / Math.min(1.35, camera.aspect)) * 57.3, 58, 90); camera.updateProjectionMatrix(); } addEventListener('resize', size); size();
function enter() { $('#ui').classList.add('gone'); started = true; sound.play('jingle'); title(); if (game.state === 'wait') look(); }
$('#begin').onclick = () => { sound.unlock(); enter(); if (game.state === 'fly') $('#pick').classList.remove('gone'); };
$('#vr').onclick = async () => { sound.unlock(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); needPose = true; await renderer.xr.setSession(s); renderer.xr.setFoveation(0); $('#pick').classList.add('gone'); enter(); if (game.state === 'fly') notice.hide(); s.addEventListener('end', () => { for (const h of hands) { h.mitt.visible = false; h.hold = null; h.on = false; } rig.position.set(0, 0, 0); rig.rotation.y = 0; started = false; $('#ui').classList.remove('gone'); size(); }); s.addEventListener('visibilitychange', () => sound.suspend(s.visibilityState === 'hidden')); } catch (e) { console.warn(e); $('#note').textContent = 'VR could not start. Reload the page and try again.'; } };
document.addEventListener('visibilitychange', () => { if (!inXR()) sound.suspend(document.hidden); });
async function load() {
  let done = 0; const bar = k => { done += k; $('#bar').style.transform = `scaleX(${Math.min(1, done)})`; }, breathe = () => new Promise(r => setTimeout(r)), sounds = sound.load(k => bar(k * .6));
  await breathe(); buildSky(scene); buildSnow(scene); town = new Town(scene); bar(.2); await breathe(); sleigh = buildSleigh(); scene.add(sleigh); bar(.1); await breathe(); presents = new Presents(scene); slate = new Slate(sleigh); notice = new Notice(scene); shouts = new Shouts(scene); scene.add(sparks.points); sparks.points.renderOrder = 16;
  hands.forEach((h, i) => { h.mitt = buildMitten(i ? 1 : -1); scene.add(h.mitt); h.ray.addEventListener('connected', e => { h.mitt.scale.x = (e.data.handedness === 'left') === (i === 0) ? 1 : -1; }); });
  const bg = new THREE.CylinderGeometry(.62, .36, 3.4, 18, 1, true); bg.translate(0, 1.65, 0); beams = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 c; varying float h,e; void main(){ c=instanceColor; h=uv.y; vec4 w=instanceMatrix*vec4(position,1.); vec3 v=cameraPosition-w.xyz; vec2 a=normalize(v.xz),b=normalize(position.xz); e=abs(dot(a,b)); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 c; varying float h,e; void main(){ gl_FragColor=vec4(c*pow(1.-h,1.6)*e*e*.34,1.);
    #include <colorspace_fragment>
  }` }), 14); beams.setColorAt(0, WHITE); men = new THREE.InstancedMesh(snowmanGeometry(), paint(), 6); balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshBasicMaterial({ color: '#e6efff' }), 4); for (const m of [beams, men, balls]) { m.frustumCulled = false; m.count = 0; scene.add(m); } beams.renderOrder = 17;
  setSky('blue', true); game = new Game(town, (e, d) => react[e]?.(d)); ready = true; bar(.1); await sounds; bar(1); $('#ui').classList.add('ready'); if (saved.best) $('#best').textContent = `Your best: ${saved.best.toLocaleString('en')}, ${RANKS[rankOf(saved.best)][1]}`;
  if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) { $('#vr').hidden = false; $('#begin').classList.add('quiet'); $('#begin').textContent = 'Play here'; } else if (/Quest|Oculus/.test(navigator.userAgent)) $('#note').textContent = 'VR needs a secure address that starts with https.';
}
let last = 0; const loop = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; frame(dt); };
if (!test) renderer.setAnimationLoop(loop); load().catch(e => { console.error(e); $('#note').textContent = 'Something did not load. Check the connection and reload.'; });
if (test) window.app = { frame, loop, renderer, scene, camera, view, hands, U, rig, head, sound, saved, street, choose, tap, G, V, setSky, get game() { return game; }, get town() { return town; }, results, notice: () => notice, run(s, dt = .0139) { const r = renderer.render; renderer.render = () => {}; for (let t = 0; t < s; t += dt) frame(dt); renderer.render = r; } };
