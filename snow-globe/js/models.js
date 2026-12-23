// Everything that stands in the valley, built from simple painted shapes.
import * as THREE from 'three';
import { LIT } from './paint.js';
import { HOMES, TREES, TREE, SLEIGH, GLOBE, GLASS, POND, RIVER, LAMPS, BENCHES, height, random, riverX } from './land.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = (x = 0, y = 0, z = 0) => new THREE.Euler(x, y, z);
const at = (x, y, z, r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(E(...r)), Array.isArray(s) ? V(...s) : V(s, s, s));

/** Collects painted parts into one mesh, because a headset would rather draw one big thing than many small ones. */
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.base = new THREE.Matrix4(); }
  add(geo, colour, m = new THREE.Matrix4(), glow = 0, flat = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m).applyMatrix4(this.base); if (flat) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, col = new THREE.Color(), fn = typeof colour === 'function'; if (!fn) col.set(colour);
    for (let i = 0; i < p.count; i++) { if (fn) col.set(colour(p.getX(i), p.getY(i), p.getZ(i), i)); this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(col.r, col.g, col.b); this.g.push(glow); } return this;
  }
  done() { const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('glow', this.g, 1); f('uv', new Float32Array(this.p.length / 3 * 2), 2); return g; }
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * .7)), lathe = (p, n = 16) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n), tube = (pts, r, n = 12, k = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, k);
const SNOW = '#f4f7fd', WOOD = '#8a5a3a', DARK = '#4b3228';

function house(k, h, i, rnd) {
  const y = height(h.x, h.z), w = 4.2, d = 3.6, t = 2.5, rise = 2.1, m = (...a) => at(...a); k.base = at(h.x, y, h.z, [0, h.yaw, 0]);
  k.add(box(w + .3, .5, d + .3), '#8d8390', m(0, .1, 0)); k.add(box(w, t, d), h.c, m(0, .3 + t / 2, 0));
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]); k.add(new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }), h.c, m(-w / 2, .3 + t, 0, [0, Math.PI / 2, 0]));
  const a = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2) + .55; for (const s of [-1, 1]) { const mid = [0, .3 + t + rise / 2 - .1, s * (d / 4 + .13)]; k.add(box(w + .8, .16, len), '#6e3f34', m(...mid, [s * a, 0, 0])); k.add(box(w + .66, .24, len - .12), SNOW, m(0, mid[1] + .17 * Math.cos(a), mid[2] + s * .17 * Math.sin(a), [s * a, 0, 0])); }
  k.add(cyl(.17, .17, w + .66, 8), SNOW, m(0, .3 + t + rise + .13, 0, [0, 0, Math.PI / 2]));
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(box(.2, t, .2), DARK, m(x * w / 2, .3 + t / 2, z * d / 2));
  k.add(box(.62, 2.4, .62), '#9c5a4a', m(w * .26, .3 + t + rise * .75, -.55)); k.add(box(.8, .16, .8), SNOW, m(w * .26, .3 + t + rise * .75 + 1.24, -.55));
  const win = (x, yy, z, r, ww = .72, hh = .85) => { const b = k.base.clone(); k.base = b.clone().multiply(at(x, yy, z, [0, r, 0])); k.add(box(ww + .2, hh + .2, .1), '#f1e4cc', m(0, 0, .02)); k.add(box(ww, hh, .1), '#3a4a6b', m(0, 0, .05), i + 1); k.add(box(.06, hh, .06), '#f1e4cc', m(0, 0, .1)); k.add(box(ww, .06, .06), '#f1e4cc', m(0, 0, .1)); k.add(box(ww + .34, .12, .26), SNOW, m(0, -hh / 2 - .1, .1)); k.base = b; };
  const f = d / 2 + .01; win(-1.35, 1.75, f, 0); win(1.35, 1.75, f, 0); win(w / 2 + .01, 1.75, 0, Math.PI / 2); win(-w / 2 - .01, 1.75, 0, -Math.PI / 2); win(w / 2 + .01, 3.5, 0, Math.PI / 2, .5, .55); win(-w / 2 - .01, 3.5, 0, -Math.PI / 2, .5, .55); win(0, 1.75, -f, Math.PI);
  k.add(box(1.05, 1.85, .14), DARK, m(0, 1.2, f)); k.add(box(.85, 1.7, .16), '#8f3a35', m(0, 1.15, f + .02)); k.add(ball(.06, 6), '#e9bd5a', m(.28, 1.15, f + .13)); k.add(new THREE.TorusGeometry(.2, .07, 6, 14), '#3c7a4c', m(0, 1.6, f + .12)); k.add(box(1.4, .16, .8), '#8d8390', m(0, .18, f + .4)); k.add(box(1.5, .12, .75), '#6e3f34', m(0, 2.3, f + .34, [.35, 0, 0])); k.add(box(1.45, .14, .68), SNOW, m(0, 2.42, f + .34, [.35, 0, 0]));
  const top = V(w * .26, .3 + t + rise * .75 + 1.4, -.55).applyMatrix4(k.base); k.base = new THREE.Matrix4(); return top;
}
function pine(k, x, y, z, s, tint, rnd, tiers = 3, n = 7) {
  k.add(cyl(.13 * s, .18 * s, .9 * s, 6), DARK, at(x, y + .35 * s, z)); const green = new THREE.Color('#2c6656').lerp(new THREE.Color('#4d8a5c'), tint);
  for (let i = 0; i < tiers; i++) { const q = i / tiers, r = (1.25 - q * .85) * s, h = 1.5 * s, yy = y + (.7 + i * .95 + .65) * s, a = rnd() * 6; k.add(new THREE.ConeGeometry(r, h, n), (px, py) => green.clone().multiplyScalar(.72 + .5 * Math.max(0, (py - yy) / h + .5)), at(x, yy, z, [0, a, 0]), 0, true); k.add(new THREE.ConeGeometry(r * .7, h * .66, n), SNOW, at(x, yy + h * .2, z, [0, a, 0]), 0, true); }
}
export function lantern(k, x, z) { const y = height(x, z); k.add(cyl(.05, .07, 2.4, 6), '#31343f', at(x, y + 1.2, z)); k.add(box(.3, .4, .3), '#cbbd9a', at(x, y + 2.55, z), LIT.lamps + 1); k.add(new THREE.ConeGeometry(.32, .26, 4), '#31343f', at(x, y + 2.88, z, [0, .785, 0]), 0, true); k.add(ball(.12, 6), SNOW, at(x, y + 3.03, z)); }

/** All that never moves, as one mesh. Also tells where the chimneys end and where the tree top is. */
export function valley() {
  const k = new Kit(), rnd = random(77), tops = HOMES.map((h, i) => house(k, h, i, rnd)); for (const t of TREES) pine(k, t.x, height(t.x, t.z) - .1, t.z, t.s, t.k, rnd);
  // the great tree
  const ty = height(TREE.x, TREE.z), n = 7; k.add(cyl(.42, .6, 2, 9), DARK, at(TREE.x, ty + .8, TREE.z));
  for (let i = 0; i < n; i++) { const q = i / n, r = 3.7 * (1 - q * .82), h = 3, y = ty + 1.3 + i * 1.62 + h / 2; k.add(new THREE.ConeGeometry(r, h, 13), (x, py) => new THREE.Color('#1f5a4a').multiplyScalar(.7 + .6 * Math.max(0, (py - y) / h + .5)), at(TREE.x, y, TREE.z, [0, i * .7, 0]), 0, true); k.add(new THREE.ConeGeometry(r * .5, h * .46, 13), SNOW, at(TREE.x, y + h * .29, TREE.z, [0, i * .7, 0]), 0, true);
    const m = Math.round(4 + r * 4); for (let j = 0; j < m; j++) { const a = (j + rnd() * .5) / m * 6.283 + i, lamp = j % 2, rr = r * .93; k.add(new THREE.IcosahedronGeometry(lamp ? .13 : .2, 1), lamp ? '#e6cf9a' : ['#c23b3b', '#e0aa3e', '#4a86b8', '#e9ddd0'][(i + j) % 4], at(TREE.x + Math.cos(a) * rr, y - h / 2 + .22, TREE.z + Math.sin(a) * rr), lamp ? LIT.tree + 1 : 0); } }
  const treeTop = V(TREE.x, ty + 1.3 + (n - 1) * 1.62 + 2.95, TREE.z);
  // the stump, and the turned wooden foot of the globe with its brass rim
  const top = GLOBE.y - .025; k.add(lathe([[.86, -.05], [.67, .1], [.63, .4], [.665, top - .06], [.655, top - .015], [.6, top], [0, top]], 40), (x, y) => y > top - .004 ? (Math.sin(Math.hypot(x, 0) * 90) > 0 ? '#94694a' : '#8a6044') : '#5b3b2f'); for (let i = 0; i < 12; i++) k.add(new THREE.TorusGeometry(.045 + i * .05, .0022, 3, 40), '#74503a', at(0, top, 0, [Math.PI / 2, 0, 0]));
  k.add(lathe([[.505, GLOBE.y - .026], [.476, GLOBE.y - .012], [.482, GLOBE.y - .004], [.479, GLOBE.y + .022], [.472, GLOBE.y + .032], [.463, GLOBE.y + .032], [.459, GLOBE.y + .026], [.458, GLOBE.y - .002]], 56), (x, y) => y > GLOBE.y - .008 ? '#d9a84e' : '#7b3f2c');
  // the sleigh and its yard, facing +z's left
  k.base = at(SLEIGH.x, height(SLEIGH.x, SLEIGH.z), SLEIGH.z, [0, -.5, 0]); for (const s of [-.5, .5]) k.add(tube([[s, .5, 1.75], [s, .12, 1.45], [s, .08, .6], [s, .08, -1.2], [s, .2, -1.5]], .05, 18), '#e0b04e'); k.add(box(1.15, .12, 2.1), '#7d2a2a', at(0, .5, -.1)); for (const s of [-1, 1]) k.add(box(.1, .62, 2), '#b03434', at(s * .58, .8, -.1)); k.add(box(1.2, 1, .12), '#b03434', at(0, 1.05, -1.15, [-.25, 0, 0])); k.add(box(1.16, .5, .12), '#b03434', at(0, .78, .95, [.45, 0, 0])); k.add(box(1.05, .3, .6), '#e9ddc8', at(0, .75, -.75)); k.add(box(.6, .55, .5), '#3f7f63', at(-.15, .85, .2, [0, .3, 0])); k.add(box(.12, .57, .52), '#e9ddc8', at(-.15, .85, .2, [0, .3, 0])); for (const s of [-.35, .35]) k.add(cyl(.035, .035, 2.4, 5), WOOD, at(s, .62, 2.1, [Math.PI / 2 + .06, 0, 0])); k.base = new THREE.Matrix4();
  for (let i = 0; i < 9; i++) { const a = .4 + i * .42, x = SLEIGH.x + Math.cos(a) * 4, z = SLEIGH.z + Math.sin(a) * 4; k.add(cyl(.09, .1, 1.1, 6), WOOD, at(x, height(x, z) + .5, z)); k.add(ball(.13, 6), SNOW, at(x, height(x, z) + 1.07, z)); if (i < 8) { const b = a + .21, x2 = SLEIGH.x + Math.cos(b) * 3.92, z2 = SLEIGH.z + Math.sin(b) * 3.92; k.add(box(1.68, .1, .07), WOOD, at(x2, height(x2, z2) + .72, z2, [0, -b + Math.PI / 2, 0])); } }
  // what is left of the bridge
  for (const s of [-1, 1]) for (const e of [-.8, .8]) { const x = riverX(-2) + s * 2.7, z = -2 + e; k.add(cyl(.12, .14, 1.5, 7), DARK, at(x, height(x, z) + .5, z)); k.add(ball(.16, 7), SNOW, at(x, height(x, z) + 1.28, z)); } k.add(box(1.2, .1, 1.3), WOOD, at(riverX(-2) - 2.2, -.02, -2, [0, 0, -.32])); k.add(box(.8, .1, 1.3), WOOD, at(riverX(-2) + 2.3, -.02, -2, [0, .1, .4]));
  for (const [x, z] of LAMPS) lantern(k, x, z);
  for (const [x, z, r] of BENCHES) { k.base = at(x, height(x, z), z, [0, r, 0]); k.add(box(1.5, .1, .45), WOOD, at(0, .48, 0)); k.add(box(1.5, .35, .08), WOOD, at(0, .85, -.22)); k.add(box(1.45, .09, .4), SNOW, at(0, .56, .02)); for (const s of [-.6, .6]) k.add(box(.1, .48, .4), DARK, at(s, .24, 0)); } k.base = new THREE.Matrix4();
  { const x = -14.2, z = 2.6, y = height(x, z); k.add(ball(.75, 14), SNOW, at(x, y + .55, z)); k.add(ball(.52, 14), SNOW, at(x, y + 1.5, z)); k.add(ball(.36, 14), SNOW, at(x, y + 2.2, z)); k.add(new THREE.ConeGeometry(.06, .4, 6), '#e2803a', at(x + .33, y + 2.2, z + .3, [Math.PI / 2, 0, -.8])); k.add(cyl(.27, .3, .42, 12), '#2d3040', at(x, y + 2.62, z)); k.add(cyl(.45, .45, .06, 14), '#2d3040', at(x, y + 2.43, z)); for (const s of [.2, .5]) k.add(ball(.05, 6), '#22242e', at(x + Math.cos(s + .35) * .34, y + 2.32, z + Math.sin(s + .35) * .34)); }
  return { geometry: k.done(), tops, treeTop };
}
/** The globe on the stump inside the globe. Too small for more than an idea of a valley. */
export function hintOfValley() { const k = new Kit(), rnd = random(3), g = GLOBE; k.add(new THREE.CircleGeometry(.45, 24), SNOW, at(g.x, g.y + .004, g.z, [-Math.PI / 2, 0, 0])); for (let i = 0; i < 22; i++) { const a = rnd() * 6.283, r = .12 + rnd() * .28; k.add(new THREE.ConeGeometry(.025, .07 + rnd() * .05, 5), i % 4 ? '#3a7360' : ['#c98f2e', '#a83e33'][i % 8 ? 1 : 0], at(g.x + Math.cos(a) * r, g.y + .04, g.z + Math.sin(a) * r)); } k.add(new THREE.ConeGeometry(.06, .23, 6), '#1f5a4a', at(g.x + TREE.x / 60, g.y + .11, g.z + TREE.z / 60)); return k.done(); }

// ---------- people: turned wooden dolls in felt coats. Coat parts take each doll's own colour. ----------
export function folk(own) {
  const k = new Kit(), coat = own || '#fff', g = own ? 0 : -1, dark = own ? new THREE.Color(own).multiplyScalar(.62) : '#fff', d = own ? 0 : -2; body(k, coat, g, dark, d); head(k, coat, g, dark, d, 0); return k.done();
}
function body(k, coat, g, dark, d) {
  k.add(lathe([[0, 0], [.34, 0], [.37, .05], [.35, .12], [.27, .6], [.2, .95], [.13, 1.08], [0, 1.1]], 18), coat, undefined, g); k.add(lathe([[.375, .03], [.385, .07], [.368, .12]], 18), '#f2ead9'); k.add(new THREE.TorusGeometry(.165, .07, 8, 24), '#f0e3cb', at(0, 1.04, 0, [Math.PI / 2, 0, 0])); k.add(box(.12, .34, .05), '#f0e3cb', at(.09, .88, -.215, [-.2, 0, .1]));
  for (const s of [-1, 1]) { k.add(new THREE.CapsuleGeometry(.075, .3, 3, 8), coat, at(s * .29, .77, -.03, [.25, 0, s * .38]), g); k.add(ball(.085, 8), '#f2ead9', at(s * .37, .57, -.08)); } for (const y of [.82, .66, .5]) k.add(ball(.025, 6), '#e2b65a', at(0, y, -.225 - (.82 - y) * .2));
}
function head(k, coat, g, dark, d, y0) {
  const y = 1.33 + y0; k.add(ball(.27, 26), '#ecc39a', at(0, y, 0)); for (const s of [-1, 1]) { k.add(ball(.033, 8), '#2b2022', at(s * .095, y + .02, -.25)); k.add(ball(.05, 8), '#e08a7c', at(s * .155, y - .06, -.205, [0, 0, 0], [1, .7, .5])); } k.add(ball(.032, 7), '#e0a27c', at(0, y - .035, -.272)); k.add(new THREE.TorusGeometry(.06, .011, 4, 10, Math.PI), '#7d3a30', at(0, y - .085, -.247, [0, 0, Math.PI]));
  k.add(lathe([[.285, y + .07], [.27, y + .16], [.21, y + .27], [.1, y + .35], [0, y + .37]], 26), coat, undefined, g); k.add(new THREE.TorusGeometry(.265, .055, 8, 28), dark, at(0, y + .1, 0, [Math.PI / 2, 0, 0]), d); k.add(ball(.085, 9), '#f2ead9', at(0, y + .41, 0));
}
/** You, in two parts, so that your doll turns its head when you do. */
export function you(colour) { const b = new Kit(), h = new Kit(), dark = new THREE.Color(colour).multiplyScalar(.62); body(b, colour, 0, dark, 0); head(h, colour, 0, dark, 0, -1.33); return { body: b.done(), head: h.done() }; }

export function reindeer() {
  const k = new Kit(), c = '#a06c45', l = '#ead7bb'; k.add(new THREE.CapsuleGeometry(.36, .85, 5, 12), c, at(0, 1.25, 0, [Math.PI / 2, 0, 0])); k.add(ball(.3, 10), l, at(0, 1.2, -.62, [0, 0, 0], [.9, 1.05, .8])); for (const x of [-.2, .2]) for (const z of [-.5, .55]) { k.add(cyl(.09, .055, .95, 7), c, at(x, .55, z)); k.add(cyl(.065, .075, .12, 7), '#3b2a26', at(x, .06, z)); }
  k.add(cyl(.16, .25, .8, 9), l, at(0, 1.72, -.78, [-.5, 0, 0])); k.add(ball(.23, 12), c, at(0, 2.12, -1.02, [.25, 0, 0], [.85, .9, 1.35])); k.add(ball(.075, 8), '#d2382f', at(0, 2.05, -1.35)); for (const s of [-1, 1]) { k.add(ball(.035, 6), '#22191a', at(s * .165, 2.19, -1.13)); k.add(ball(.09, 7), c, at(s * .25, 2.2, -.85, [0, 0, s * -.5], [1.4, .6, .5])); k.add(tube([[s * .09, 2.28, -.92], [s * .3, 2.55, -.8], [s * .42, 2.85, -.85], [s * .34, 3.12, -1]], .035, 10, 5), '#e6d3b0'); k.add(tube([[s * .32, 2.6, -.8], [s * .52, 2.7, -.95], [s * .58, 2.9, -1.05]], .027, 6, 5), '#e6d3b0'); k.add(tube([[s * .2, 2.42, -.85], [s * .2, 2.55, -1.05], [s * .22, 2.68, -1.15]], .025, 6, 5), '#e6d3b0'); }
  k.add(ball(.12, 8), l, at(0, 1.45, .86)); k.add(new THREE.TorusGeometry(.24, .05, 6, 16), '#b03434', at(0, 1.55, -.7, [1.05, 0, 0])); for (let i = 0; i < 5; i++) k.add(ball(.05, 7), '#e8bb52', at(Math.sin(i - 2) * .27, 1.42 + .05 * Math.abs(i - 2), -.88 + .06 * Math.abs(i - 2))); return k.done();
}

// ---------- a mitten, fingers along -z, thumb on the side of `s` ----------
export function mitten(colour, s) {
  const p = new Kit(), t = new Kit(), dark = new THREE.Color(colour).multiplyScalar(.7); p.add(new THREE.CapsuleGeometry(.034, .062, 6, 14), colour, at(0, 0, -.045, [Math.PI / 2, 0, 0], [1.12, 1, .62])); p.add(lathe([[.026, .02], [.034, .024], [.037, .04], [.034, .056], [.028, .06]], 16), '#f3ead8', at(0, 0, 0, [Math.PI / 2, 0, 0], [1.05, 1, .85])); for (const z of [-.03, -.05, -.07]) p.add(new THREE.TorusGeometry(.0375, .0016, 4, 20), dark, at(0, 0, z, [0, 0, 0], [1.03, .59, 1])); p.add(ball(.009, 6), '#f3ead8', at(0, .021, -.05)); t.add(new THREE.CapsuleGeometry(.0135, .034, 5, 10), colour, at(s * .012, 0, -.024, [Math.PI / 2, 0, 0])); return { palm: p.done(), thumb: t.done() };
}
export function sleeve(colour) { const k = new Kit(); k.add(cyl(.05, .034, 1, 14).translate(0, .5, 0), colour); return k.done(); }

// ---------- things on the stump, at the size you hold them. y = 0 is the bottom. ----------
const slab = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -depth / 2);
export const things = {
  log() { const k = new Kit(), s = new THREE.Shape(); s.absarc(0, 0, .0145, Math.PI, 0, false); s.closePath(); k.add(new THREE.ExtrudeGeometry(s, { depth: .19, bevelEnabled: false, curveSegments: 9 }), (x, y, z) => y > -.0002 || z < -.0949 || z > .0949 ? '#efcf98' : '#5d4032', at(0, .0145, -.095)); for (const z of [-.06, -.03, 0, .03, .06]) k.add(box(.026, .0006, .0012), '#c79a63', at(0, .0147, z)); return k.done(); },
  star() { const k = new Kit(), s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .0105 : .023; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } k.add(slab(s, .003, .002), '#f0b840', at(0, .021, 0), LIT.always + 1); k.add(ball(.005, 8), '#fff3c8', at(0, .021, .003), LIT.always + 1); return k.done(); },
  candle() { const k = new Kit(); k.add(lathe([[0, 0], [.017, 0], [.02, .004], [.018, .004], [.008, .003], [.0078, .012], [0, .012]], 18), '#d9a84e'); k.add(cyl(.0055, .006, .088, 12), '#f3e6cc', at(0, .052, 0)); k.add(cyl(.0006, .0006, .006, 5), '#33251f', at(0, .098, 0)); k.add(lathe([[0, 0], [.0032, .004], [.0036, .008], [.002, .014], [0, .02]], 10), '#ffb545', at(0, .099, 0), LIT.always + 1); return k.done(); },
  gingerbread() { const k = new Kit(), c = '#b5743c', i = '#fbf1e2'; const f = (g, m) => k.add(g, c, m); f(cyl(.0145, .0145, .007, 18), at(0, .058, 0, [Math.PI / 2, 0, 0])); f(new THREE.CapsuleGeometry(.0105, .017, 5, 12), at(0, .034, 0, [0, 0, 0], [1.1, 1, .36])); for (const s of [-1, 1]) { f(new THREE.CapsuleGeometry(.0068, .017, 5, 10), at(s * .017, .041, 0, [0, 0, s * 1.15], [1, 1, .52])); f(new THREE.CapsuleGeometry(.0075, .016, 5, 10), at(s * .0095, .0145, 0, [0, 0, s * .3], [1, 1, .48])); k.add(ball(.0016, 6), i, at(s * .005, .061, .0036)); k.add(new THREE.TorusGeometry(.0062, .0008, 4, 10, 3), i, at(s * .0225, .0385, .0034, [0, 0, s * 1.2 - 1.5])); } k.add(new THREE.TorusGeometry(.006, .0008, 4, 12, Math.PI), i, at(0, .056, .0037, [0, 0, Math.PI])); for (const y of [.039, .031]) k.add(ball(.002, 7), '#c23b3b', at(0, y, .004)); return k.done(); },
  cane() { const k = new Kit(), c = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, .03, 0), V(0, .06, 0), V(.003, .076, 0), V(.014, .084, 0), V(.026, .076, 0), V(.028, .064, 0)]); const g = new THREE.TubeGeometry(c, 60, .0052, 9), n = 10; let q = 0; const ni = g.toNonIndexed(); k.add(ni, (x, y, z, i) => { const s = Math.floor(i / 6 / 9), a = Math.floor(i / 6) % 9; return ((s + a * 6 / 9) % 12) < 6 ? '#c9302f' : '#fbf3ea'; }); k.add(ball(.0052, 8), '#fbf3ea', at(.028, .064, 0)); return k.done(); },
  duck() { const k = new Kit(), y = '#f0bf3a'; k.add(ball(.019, 16), y, at(0, .0145, 0, [0, 0, 0], [.85, .74, 1.15])); k.add(ball(.0125, 14), y, at(0, .034, -.011)); k.add(new THREE.ConeGeometry(.005, .011, 8), '#e2803a', at(0, .033, -.0265, [-Math.PI / 2, 0, 0], [1.3, 1, .6])); k.add(new THREE.ConeGeometry(.009, .016, 8), y, at(0, .021, .021, [.9, 0, 0])); for (const s of [-1, 1]) { k.add(ball(.0018, 6), '#22191a', at(s * .0068, .037, -.0205)); k.add(ball(.011, 9), '#dba42a', at(s * .0145, .017, .002, [0, 0, 0], [.35, .6, 1])); } return k.done(); },
  bauble() { const k = new Kit(); k.add(ball(.017, 20), (x, y) => Math.abs(y - .017) < .0035 ? '#f0d9a0' : '#a8323f', at(0, .017, 0)); k.add(cyl(.0045, .0045, .005, 10), '#d9a84e', at(0, .0355, 0)); k.add(new THREE.TorusGeometry(.0035, .0008, 5, 12), '#d9a84e', at(0, .041, 0)); return k.done(); },
  cone() { const k = new Kit(); for (let i = 0; i < 8; i++) { const r = .015 * Math.sin((i + 1.6) / 10 * Math.PI); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283 + i * .4; k.add(new THREE.ConeGeometry(.0052, .011, 4), i % 2 ? '#7a5236' : '#8c6242', at(Math.cos(a) * r * .75, .005 + i * .0048, Math.sin(a) * r * .75, [0, -a, -.95])); } } k.add(ball(.004, 6), SNOW, at(0, .046, 0)); return k.done(); },
};
/** A present in two parts, lid and box, so that it can open. */
export function present(c, ribbon) {
  const b = new Kit(), l = new Kit(), w = .046; b.add(box(w, .003, w), c, at(0, .0015, 0)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = Math.sin(a) * (w / 2 - .001), z = Math.cos(a) * (w / 2 - .001); b.add(box(w, .038, .002), c, at(x, .019, z, [0, a, 0])); b.add(box(.008, .038, .0026), ribbon, at(x * 1.01, .019, z * 1.01, [0, a, 0])); } b.add(box(w - .005, .001, w - .005), '#ffcf7a', at(0, .034, 0), LIT.always + 1);
  l.add(box(w + .004, .009, w + .004), c, at(0, .0415, 0)); l.add(box(.008, .0094, w + .0046), ribbon, at(0, .0415, 0)); l.add(box(w + .0046, .0094, .008), ribbon, at(0, .0415, 0)); for (const s of [-1, 1]) l.add(new THREE.TorusGeometry(.007, .0022, 6, 14), ribbon, at(s * .008, .051, 0, [0, .3, s * .35], [1.25, .8, 1])); l.add(ball(.0036, 8), ribbon, at(0, .0485, 0)); return { box: b.done(), lid: l.done() };
}
