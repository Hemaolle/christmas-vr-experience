// The sleigh you stand in, its reindeer, the presents, your mittens and the board that keeps the score.
import * as THREE from 'three';
import { Builder, sculpt, smin, cone, ss } from '../../js/kit.js';
import { paint, U } from './light.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GOLD = '#f0c050', RED = '#b01a26', CREAM = '#fff3dc';
export const KIND = [{ name: 'red', c: '#ff4436' }, { name: 'green', c: '#35e07a' }, { name: 'blue', c: '#58b0ff' }, { name: 'any', c: '#ffce5a' }];

function deerSDF(x, y, z) {
  const ax = Math.abs(x); let d = cone(x, y, z, [0, 1.0, -.42], [0, 1.03, .36], .235, .215, 1.12);
  d = smin(d, cone(x, y, z, [0, .97, -.02], [0, .97, .2], .24, .235, 1.12), .1);
  d = smin(d, cone(x, y, z, [0, 1.1, .42], [0, 1.52, .72], .16, .095), .16);        // neck
  d = smin(d, cone(x, y, z, [0, 1.06, .52], [0, 1.30, .66], .13, .08), .12);          // ruff
  d = smin(d, cone(x, y, z, [0, 1.60, .74], [0, 1.50, .99], .098, .058), .08);        // head
  d = smin(d, cone(x, y, z, [0, 1.495, 1.0], [0, 1.485, 1.04], .058, .05), .05);
  d = smin(d, cone(ax, y, z, [.08, 1.66, .68], [.215, 1.70, .63], .036, .014), .03);   // ears
  d = smin(d, cone(x, y, z, [0, 1.13, -.60], [0, 1.02, -.70], .06, .035), .06);       // tail
  const leg = (z0, k) => { let l = cone(ax, y, z, [.125, .92, z0], [.12, .52, z0 + k], .115, .052); l = smin(l, cone(ax, y, z, [.12, .52, z0 + k], [.12, .10, z0 - .01], .048, .036), .04); return smin(l, cone(ax, y, z, [.12, .06, z0 + .0], [.12, .045, z0 + .05], .046, .042), .04); };
  return smin(d, Math.min(leg(.36, .03), leg(-.47, -.07)), .10);
}
function deerGeometry(step, antlerSeg) {
  const g = sculpt(deerSDF, [-.36, -.02, -.84], [.36, 1.86, 1.16], step);
  const b = new Builder(), brown = new THREE.Color('#7a5a43'), cream = new THREE.Color('#d9cbb8'), dark = new THREE.Color('#3d2a20');
  b.add(g, '#7a5a43', { paint: (v, n, c) => { c.copy(brown); c.lerp(cream, Math.max(ss(1.02, .80, v.y) * ss(.62, .75, v.y) * .8, ss(1.05, 1.25, v.y) * ss(.42, .56, v.z) * ss(1.56, 1.42, v.y) * .95, ss(-.56, -.66, v.z) * .9));
    c.lerp(dark, Math.max(ss(.5, .12, v.y) * .75, ss(.88, 1.0, v.z) * .6)); if (n.y > .75 && v.y > 1.1 && v.z < .4) c.lerp(new THREE.Color('#f3f7ff'), .45); } });
  for (const s of [-1, 1]) {
    b.ball(.019, '#0c0806', { at: [s * .083, 1.60, .82] }, 8, 6);
    const A = '#b99a72', t = (pts, r) => b.tube(pts.map(p => [p[0] * s, p[1], p[2]]), r, A, {}, antlerSeg, 5);
    t([[.05, 1.68, .68], [.16, 1.86, .52], [.30, 2.06, .46], [.33, 2.30, .56], [.27, 2.46, .70]], .019); t([[.12, 1.80, .57], [.13, 1.86, .74], [.10, 1.95, .86]], .013);
    t([[.27, 2.02, .47], [.36, 2.14, .34], [.37, 2.27, .30]], .012); t([[.33, 2.26, .54], [.42, 2.38, .50], [.43, 2.48, .52]], .011); t([[.32, 2.36, .60], [.36, 2.50, .66]], .010); }
  b.ball(.026, '#1a100c', { at: [0, 1.515, 1.085] }, 10, 8);
  b.torus(.158, .022, '#b3202c', { at: [0, 1.25, .565], rot: [-.95, 0, 0], scale: [1, 1.12, 1] }, 20, 6); for (let i = -2; i <= 2; i++) b.ball(.027, '#f0c050', { at: [i * .055, 1.17 + Math.abs(i) * .012, .72 - Math.abs(i) * .015], glow: .35 }, 8, 6);
  return b.geometry();
}
const RUN = `{ float ph=instanceMatrix[3].z*2.1+instanceMatrix[3].x; float leg=smoothstep(.95,.55,pos.y), front=step(-.05,pos.z), a=uRun*leg*.7*sin(uGait+ph+front*2.4+sign(pos.x)*.5); vec2 o=vec2(.92,front>.5?.36:-.47);
    vec2 q=pos.yz-o; pos.yz=o+mat2(cos(a),sin(a),-sin(a),cos(a))*q; pos.y+=.05*sin(uGait+ph); }`;

/** Baskets on the front board, by colour: where you reach for a present. */
export const BASKETS = [V(-.36, .99, -.50), V(0, .99, -.56), V(.36, .99, -.50)];
export function buildSleigh() {
  const G = new THREE.Group(), b = new Builder(); b.box(1.5, .06, 2.5, '#6a4028', { at: [0, -.03, .25] }); for (let i = 0; i < 7; i++) b.box(.012, .004, 2.5, '#3a2114', { at: [-.6 + i * .2, .002, .25] });
  // the sides sweep down in the middle so you can lean and look at the street
  const side = new THREE.Shape(); side.moveTo(-.95, -.12); side.lineTo(-1.0, .9); side.bezierCurveTo(-.7, .9, -.5, .60, .1, .60); side.bezierCurveTo(.7, .60, 1.0, .9, 1.25, 1.25); side.bezierCurveTo(1.45, 1.4, 1.7, 1.2, 1.55, .9); side.lineTo(1.45, -.12); side.closePath();
  for (const s of [-1, 1]) { b.add(new THREE.ExtrudeGeometry(side, { depth: .05, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 14 }), RED, { at: [s * .77 + .025, 0, 0], rot: [0, -Math.PI / 2, 0], glow: .05 });
    const x = s * .77; b.tube([[x, .92, -1.0], [x, .82, -.62], [x, .63, -.1], [x, .62, .3], [x, .84, .85], [x, 1.27, 1.27], [x, 1.33, 1.5]], .026, GOLD, { glow: .3 }, 36, 7);
    b.tube([[x, -.42, 1.7], [x, -.46, .6], [x, -.46, -.9], [x, -.36, -1.6], [x, .1, -2.0], [x, .42, -1.85], [x, .38, -1.62]], .032, GOLD, { glow: .3 }, 40, 7); for (const z of [-.7, .3, 1.2]) b.cyl(.02, .02, .4, GOLD, { at: [x, -.28, z], glow: .25 }, 6);
    for (let i = 0; i < 6; i++) b.ball(.035, GOLD, { at: [s * .81, .50 - .02 * Math.abs(i - 2.5), -.6 + i * .3], glow: .3 }, 8, 6); }
  b.box(1.54, 1.05, .05, RED, { at: [0, .48, 1.5], glow: .05 }).box(1.5, .9, .05, RED, { at: [0, .42, -.92], rot: [.12, 0, 0], glow: .05 });
  b.add(new THREE.CylinderGeometry(.25, .25, 1.54, 14, 1, true, 0, 4.2), RED, { at: [0, .82, -1.12], rot: [0, 0, Math.PI / 2], glow: .05 });
  // the board with three baskets
  b.box(1.46, .05, .40, '#7a4a2c', { at: [0, .84, -.62] }).box(1.5, .025, .05, GOLD, { at: [0, .87, -.42], glow: .25 }); BASKETS.forEach((p, i) => { const c = KIND[i].c; b.push(p.x, .87, p.z); b.add(new THREE.CylinderGeometry(.155, .125, .11, 18, 1, true), '#b98a4e', { at: [0, .055, 0], paint: (v, n, k) => k.multiplyScalar(.75 + .35 * (Math.sin(Math.atan2(v.z, v.x) * 18) > 0)) }).torus(.155, .014, c, { at: [0, .11, 0], rot: [Math.PI / 2, 0, 0], glow: .55 }, 24, 6).pop(); });
  // two small lanterns light your hands; behind you, Santa's sack
  for (const q of [-1, 1]) b.tube([[q * .70, .86, -.84], [q * .74, 1.10, -.90], [q * .70, 1.20, -.92]], .01, GOLD, { glow: .2 }, 10, 5).cyl(.036, .044, .09, '#ffc870', { at: [q * .69, 1.12, -.92], glow: .95 }, 8).add(new THREE.ConeGeometry(.055, .045, 8), GOLD, { at: [q * .69, 1.187, -.92], glow: .3 }).cyl(.05, .05, .012, GOLD, { at: [q * .69, 1.07, -.92], glow: .3 }, 8);
  b.ball(.55, '#8a5a34', { at: [0, .5, 1.05], scale: [1.1, .95, .7], paint: (v, n) => { v.addScaledVector(n, .02 * Math.sin(v.x * 13) * Math.cos(v.y * 11)); } }, 22, 16).torus(.2, .05, GOLD, { at: [0, 1.0, 1.0], rot: [Math.PI / 2, 0, 0], glow: .2 }, 18, 6).box(.24, .24, .24, '#2f8f63', { at: [-.05, 1.14, 1.0], rot: [.3, .5, .2] }).box(.18, .18, .18, '#d8a341', { at: [.12, 1.12, 1.08], rot: [.6, .1, .4] });
  // reins
  for (const s of [-1, 1]) b.tube([[s * .35, .95, -1.2], [s * .42, .75, -2.6], [s * .42, .72, -5], [s * .42, .72, -8.2]], .011, '#7a3a22', {}, 30, 5); b.cyl(.03, .03, 6.6, '#7a4a2c', { at: [0, .05, -4.7], rot: [Math.PI / 2, 0, 0] }, 7);
  const body = new THREE.Mesh(b.geometry(), paint({ BOTH: 1 })); body.frustumCulled = false; G.add(body);
  const gait = { value: 0 }, run = { value: .3 }, D = new THREE.InstancedMesh(deerGeometry(.066, 5), paint({ USE_X: 1 }, { extra: { uGait: gait, uRun: run }, head: 'uniform float uGait,uRun;', move: RUN }), 6), M = new THREE.Matrix4(); for (let i = 0; i < 6; i++) D.setMatrixAt(i, M.makeRotationY(Math.PI).setPosition(i % 2 ? .46 : -.46, -.52, -3.0 - (i >> 1) * 2.15)); D.frustumCulled = false; G.add(D);
  const nose = new THREE.Mesh(new Builder().ball(.05, '#ff2a1a', { glow: .95 }, 12, 9).geometry(), paint()); nose.position.set(-.46, .985, -8.40); G.add(nose);
  G.gait = gait; G.run = run; G.nose = nose; return G;
}

const bow = (b, y, c) => { for (const s of [-1, 1]) b.torus(.032, .010, c, { at: [s * .032, y + .02, 0], rot: [0, .4 * s, .5 * s], scale: [1.2, .8, 1.5] }, 10, 5); b.ball(.016, c, { at: [0, y + .012, 0] }, 7, 5); };
/** Red box, green drum, blue cracker, and the star that means any present will do. */
export function presentGeometries() {
  const r = new Builder(); r.box(.17, .15, .17, '#e02a24').box(.18, .04, .18, '#e02a24', { at: [0, .075, 0] }).box(.034, .172, .184, '#ffe9b0', { at: [0, .012, 0] }).box(.184, .172, .034, '#ffe9b0', { at: [0, .012, 0] }); bow(r, .095, '#ffe9b0');
  const g = new Builder(); g.cyl(.095, .095, .15, '#1fae5c', {}, 20).cyl(.102, .102, .035, '#1fae5c', { at: [0, .075, 0] }, 20).box(.032, .186, .208, '#ffffff', { at: [0, .003, 0] }).box(.208, .186, .032, '#ffffff', { at: [0, .003, 0] }); bow(g, .095, '#ffffff');
  const c = new Builder(); c.cyl(.062, .062, .15, '#2f8ff0', { rot: [0, 0, Math.PI / 2] }, 18); for (const s of [-1, 1]) c.cyl(.064, .064, .018, '#ffe28a', { at: [s * .068, 0, 0], rot: [0, 0, Math.PI / 2] }, 18).add(new THREE.CylinderGeometry(.075, .024, .065, 14, 1, true), '#2f8ff0', { at: [s * .108, 0, 0], rot: [0, 0, -s * Math.PI / 2] }).torus(.024, .008, '#ffe28a', { at: [s * .078, 0, 0], rot: [0, Math.PI / 2, 0] }, 12, 5); c.ball(.024, '#ffe28a', { at: [0, .062, 0] }, 8, 6);
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, q = i % 2 ? .055 : .125; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } sh.closePath(); const s = new Builder(); s.add(new THREE.ExtrudeGeometry(sh, { depth: .012, bevelThickness: .022, bevelSize: .02, bevelOffset: -.02, bevelSegments: 1 }), '#ffc53a', { at: [0, 0, -.006] });
  return [r, g, c, s].map(b => b.geometry());
}
/** All presents, wherever they are, in one draw per kind. Refilled every frame. */
export class Presents {
  constructor(scene, cap = 40) { this.m = presentGeometries().map(g => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); const m = new THREE.InstancedMesh(g, paint({ GIFT: 1, BOTH: 1 }), cap); m.frustumCulled = false; m.aI = a; m.count = 0; scene.add(m); return m; }); this.cap = cap; }
  begin() { for (const m of this.m) m.count = 0; }
  put(kind, p, q, s = 1, glow = 0) { const m = this.m[kind]; if (m.count >= this.cap) return; m.aI.setX(m.count, glow); m.setMatrixAt(m.count++, M4.compose(p, q, S.setScalar(s))); }
  end() { for (const m of this.m) { m.instanceMatrix.needsUpdate = m.aI.needsUpdate = true; m.visible = m.count > 0; } }
}
const M4 = new THREE.Matrix4(), S = V();

/** A mitten; the thumb is on the inner side. Points along -z like a controller. */
export function buildMitten(side) {
  const b = new Builder(), knit = (v, n, c) => c.multiplyScalar(.85 + .2 * (Math.sin(v.z * 260) > 0)); const f = (x, y, z) => smin(cone(x, y * 1.5, z, [0, 0, .03], [0, 0, -.07], .046, .043), cone(x, y, z, [-side * .035, .01, .025], [-side * .062, .016, -.03], .02, .018), .02);
  b.add(sculpt(f, [-.1, -.06, -.14], [.1, .06, .1], .008), '#c8202c', { paint: knit }).cyl(.05, .046, .06, '#fff6e8', { at: [0, 0, .095], rot: [Math.PI / 2, 0, 0], scale: [1, 1, .8] }, 18).box(.05, .004, .008, '#fff6e8', { at: [0, .034, -.02] }).box(.008, .004, .05, '#fff6e8', { at: [0, .034, -.02] });
  const m = new THREE.Mesh(b.geometry(), paint()); m.frustumCulled = false; m.visible = false; return m;
}

const canvasPlane = (w, h, px, o = {}) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, ...o })); m.frustumCulled = false; return { m, c, t, g: c.getContext('2d') }; };
const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
const FACE = '"Segoe UI", Roboto, system-ui, sans-serif';
/** The slate on the front board: stars left, score, chain and multiplier. */
export class Slate {
  constructor(parent) { Object.assign(this, canvasPlane(.96, .20, 960)); this.m.position.set(0, 1.0, -.86); this.m.rotation.x = -.5; this.m.renderOrder = 3; parent.add(this.m); this.key = ''; }
  draw({ stars, score, chain, mult, best }) {
    const key = [stars, score, chain, mult, best].join(); if (key === this.key) return; this.key = key; const g = this.g, W = 960, H = 200; g.clearRect(0, 0, W, H); g.fillStyle = '#231420'; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 34); g.fill(); g.strokeStyle = '#f0c050'; g.lineWidth = 7; g.stroke();
    for (let i = 0; i < 5; i++) { star(g, 62 + i * 58, 74, 30); g.fillStyle = i < stars ? '#ffd257' : '#4a3a48'; g.fill(); } g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `600 34px ${FACE}`; g.fillStyle = '#d9c7b0'; g.fillText(best ? 'Best ' + best.toLocaleString('en') : 'No best score yet', 34, 148, 300);
    g.textAlign = 'center'; g.fillStyle = '#fff6e4'; g.font = `700 104px ${FACE}`; g.fillText(score.toLocaleString('en'), 515, 104, 320); g.textAlign = 'right'; g.fillStyle = mult > 1 ? '#ffce5a' : '#7d6a78'; g.font = `700 88px ${FACE}`; g.fillText('×' + mult, 922, 82); for (let i = 0; i < 4; i++) { g.fillStyle = i < chain ? '#ffce5a' : '#4a3a48'; g.beginPath(); g.roundRect(730 + i * 49, 142, 40, 16, 8); g.fill(); } this.t.needsUpdate = true;
  }
}
/** The big notice in the air ahead, for the title and the results. */
export class Notice {
  constructor(parent) { Object.assign(this, canvasPlane(3.6, 2.1, 1440, { opacity: 0 })); this.m.position.set(0, 2.62, -4.6); this.m.visible = false; this.m.renderOrder = 20; this.m.material.depthTest = false; parent.add(this.m); this.want = 0; }
  show(draw) { const g = this.g; g.clearRect(0, 0, 1440, 840); g.fillStyle = 'rgba(24,12,30,.80)'; g.beginPath(); g.roundRect(6, 6, 1428, 828, 70); g.fill(); g.strokeStyle = '#f0c868'; g.lineWidth = 7; g.stroke(); g.textBaseline = 'middle'; draw(g, (s, x, y, size, c = CREAM, align = 'center', font = '600', max = 1320) => { g.font = font === 'title' ? `italic 700 ${size}px Georgia, serif` : `${font} ${size}px ${FACE}`; g.fillStyle = c; g.textAlign = align; g.fillText(s, x, y, max); }, star); this.t.needsUpdate = true; this.want = 1; }
  hide() { this.want = 0; }
  update(dt) { const m = this.m.material; m.opacity += (this.want - m.opacity) * Math.min(1, dt * 5); this.m.visible = m.opacity > .02; }
}
/** Short words that rise where something happened. */
export class Shouts {
  constructor(scene) { this.l = Array.from({ length: 7 }, () => { const p = canvasPlane(1.6, .4, 384, { depthTest: false }); p.m.visible = false; p.m.renderOrder = 21; p.t.generateMipmaps = false; p.t.minFilter = THREE.LinearFilter; scene.add(p.m); return p; }); this.i = 0; }
  say(text, at, color = '#ffe08a', s = 1, drift = 0) { const p = this.l[this.i++ % this.l.length], g = p.g; g.clearRect(0, 0, 384, 96); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 58px ${FACE}`; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(20,8,24,.9)'; g.strokeText(text, 192, 48, 368); g.fillStyle = color; g.fillText(text, 192, 48, 368); p.t.needsUpdate = true; p.m.position.copy(at); p.t0 = U.uTime.value; p.s = s; p.drift = drift; p.m.visible = true; }
  update(dt, head) { for (const p of this.l) { if (!p.m.visible) continue; const k = (U.uTime.value - p.t0) / 1.5; if (k >= 1) { p.m.visible = false; continue; } p.m.position.y += dt * .7 * (1 - k); p.m.position.z += p.drift * dt; const d = p.m.position.distanceTo(head); p.m.scale.setScalar(p.s * Math.max(.35, d * .17) * (.6 + .4 * Math.min(1, k * 7))); p.m.material.opacity = Math.min(1, (1 - k) * 3); p.m.lookAt(head); } }
}
