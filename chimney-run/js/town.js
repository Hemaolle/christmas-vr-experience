// The town: rooftops with chimneys on both sides of a long street, the church towers, the arches and the snowmen.
// In a house's own space the street is at +z, the ground at y 0 and x runs along the street.
import * as THREE from 'three';
import { Builder, rand, ss } from '../../js/kit.js';
import { GROUND, LAMP_GAP, WRAP, paint, halos } from './light.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), JEWEL = ['#ff4a3a', '#ffc23f', '#3fdc78', '#58a8ff', '#ff70b8'], SNOW = '#eef4ff', R = rand(77);
export const MOUTH = .41;   // half the width of a chimney's opening
const col = (l, c) => { const k = new THREE.Color(c); l.push(k.r, k.g, k.b); };

/** One kind of house. ridge 'x' runs along the street, 'z' points at it. */
function house({ w, d, eave, top, ridge, chim, cols = 3, doors = 1, wood = false, dormer = 0, step = false }) {
  const b = new Builder(), H = { P: [], C: [], S: [] }, half = ridge === 'x' ? d / 2 : w / 2, k = (top - eave) / half, roof = (x, z) => top - k * Math.abs(ridge === 'x' ? z : x);
  const wall = (v, n, c) => { c.multiplyScalar(.86 + .2 * R()); return 1; };
  b.add(new THREE.BoxGeometry(w, eave, d, 2, 3, 2), '#ffffff', { at: [0, eave / 2, 0], paint: wall });
  // gable walls
  const gab = new THREE.Shape([[-half, 0], [half, 0], [0, top - eave]].map(p => new THREE.Vector2(...p))), L = ridge === 'x' ? w : d;
  b.add(new THREE.ExtrudeGeometry(gab, { depth: L - .02, bevelEnabled: false }), '#ffffff', { at: ridge === 'x' ? [-L / 2 + .01, eave, 0] : [0, eave, -L / 2 + .01], rot: [0, ridge === 'x' ? Math.PI / 2 : 0, 0], paint: wall });
  // roof: a dark slab with a thick blanket of snow
  const over = .38, len = Math.hypot(half + over, (half + over) * k), ang = Math.atan(k);
  for (const s of [-1, 1]) { b.push(0, 0, 0, 0, ridge === 'x' ? Math.PI / 2 : 0, 0); const cx = s * (half + over) / 2, cy = top - k * (half + over) / 2; b.push(cx, cy, 0, 0, 0, -s * ang);
    b.box(len, .12, L + .6, '#4a2f2a', { at: [0, .02, 0] });
    b.add(new THREE.BoxGeometry(len + .05, .24, L + .66, 8, 2, 7), SNOW, { at: [0, .17, 0], paint: (v, n) => { const e = Math.max(Math.abs(v.x) / (len / 2 + .03), Math.abs(v.z) / (L / 2 + .33)); if (v.y > .05) { v.y += .07 * Math.sin(v.x * 2.1 + s) * Math.cos(v.z * 1.4) - .13 * ss(.84, 1, e); n.set(.16 * Math.cos(v.x * 2.1 + s) + .5 * ss(.88, 1, e) * Math.sign(v.x), 1, .13 * Math.sin(v.z * 1.4)).normalize(); } } });
    b.pop().pop(); }
  b.cyl(.15, .15, L + .62, SNOW, { at: [0, top + .13, 0], rot: ridge === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] }, 8);
  // front: door, windows with snowy sills, shutters
  const z = d / 2, floors = Math.max(1, Math.floor((eave - .6) / 2.3)), win = (x, y, q, s = 1) => { b.push(x, y, q, 0, 0, 0, s); b.box(.86, 1.1, .05, '#ffb64f', { paint: (v, n, c) => { c.multiplyScalar(.8 + .4 * (.5 - v.y)); return 2; } }); b.box(.05, 1.1, .08, '#efe6d6').box(.86, .05, .08, '#efe6d6'); for (const s of [-1, 1]) b.box(.30, 1.14, .06, '#355a4c', { at: [s * .60, 0, .02] }); b.box(1.05, .1, .22, SNOW, { at: [0, -.6, .08] }).pop(); };
  for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) { const x = (i - (cols - 1) / 2) * (w - .8) / cols; if (f === 0 && i === (cols >> 1) && doors) { b.box(1.0, 1.95, .1, '#7c2222', { at: [x, .98, z] }).box(1.3, .12, .3, SNOW, { at: [x, 2.08, z + .1] }).torus(.22, .07, '#245a3e', { at: [x, 1.4, z + .1] }, 14, 6).ball(.06, '#d4142a', { at: [x, 1.18, z + .16] }, 6, 5); continue; } win(x, 1.45 + f * 2.35, z + .02); }
  if (ridge === 'z') { win(0, eave + (top - eave) * .38, z + .02, .85); if (step) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = s * (half - i * half / 5 - half / 10), y = roof(x - s * half / 10, 0) + .28; b.box(half / 5 + .02, y - eave + .02, .3, '#ffffff', { at: [x, (y + eave) / 2, z], paint: wall }).box(half / 5 + .06, .13, .38, SNOW, { at: [x, y + .05, z] }); } }
  for (let i = 0; i < dormer; i++) { const x = (i - (dormer - 1) / 2) * 2.7, dz = half * .55, y = roof(0, dz); b.push(x, y, dz + .1); b.box(1.15, 1.2, 1.3, '#ffffff', { at: [0, .35, 0], paint: wall }); for (const s of [-1, 1]) b.box(.95, .17, 1.6, SNOW, { at: [s * .36, 1.2, .05], rot: [0, 0, -s * .75] }); b.pop(); win(x, y + .42, dz + .78, .62); }
  if (wood) { const beam = (x, y, w, h, r = 0) => b.box(w, h, .1, '#4b2f22', { at: [x, y, z + .02], rot: [0, 0, r] }); for (const y of [.1, 2.55, eave - .1]) beam(0, y, w, .18); for (let i = 0; i <= cols; i++) beam((i - cols / 2) * w / cols * .97, eave / 2, .16, eave); for (const s of [-1, 1]) beam(s * w * .38, 3.6, .13, 2.2, s * .6); }
  for (let i = 0; i < 12; i++) { const x = ridge === 'x' ? (i / 11 - .5) * w : (i % 2 ? 1 : -1) * (half + over - .06), q = ridge === 'x' ? half + over - .05 : (i / 11 - .5) * d; b.add(new THREE.ConeGeometry(.035, .22 + .3 * R(), 5), '#b9d3f2', { at: [x, eave - over * k - .15, q], rot: [Math.PI, 0, 0] }); }
  // string lights along the front
  const bulb = (x, y, q, i) => { const c = JEWEL[i % 5]; b.add(new THREE.OctahedronGeometry(.055), c, { at: [x, y, q], paint: () => 3 }); H.P.push(x, y, q); col(H.C, c); H.S.push(.52); };
  if (ridge === 'x') for (let i = 0; i <= 16; i++) bulb((i / 16 - .5) * (w + .5), eave - over * k - .02 - .09 * Math.sin(i / 16 * Math.PI * 4) ** 2, half + over + .04, i);
  else for (let i = -9; i <= 9; i++) { const x = i / 9 * (half + over); bulb(x, roof(x, 0) - .08, d / 2 + .38, i + 9); }
  // the chimney: hollow, so a present can go in
  const [cx, cz] = chim, y = Math.max(roof(cx, cz) + 1.0, top + .15), lowest = eave - .2, o = MOUTH + .17, brick = (v, n, c) => { const s = .72 + .5 * R(); c.setRGB(.44 * s, .17 * s, .13 * s); };
  for (const [x, q, sx, sz] of [[0, o - .085, o * 2, .17], [0, .085 - o, o * 2, .17], [o - .085, 0, .17, o * 2 - .3], [.085 - o, 0, .17, o * 2 - .3]]) { b.add(new THREE.BoxGeometry(sx, y - lowest, sz, 2, 8, 1), '#803528', { at: [cx + x, (y + lowest) / 2, cz + q], paint: brick }); b.box(sx + .1, .13, sz + .1, '#9c5140', { at: [cx + x, y - .1, cz + q] }).box(sx + .06, .1, sz + .05, SNOW, { at: [cx + x, y + .0, cz + q] }); }
  b.add(new THREE.PlaneGeometry(MOUTH * 2.1, MOUTH * 2.1), '#ffffff', { at: [cx, y - .5, cz], rot: [-Math.PI / 2, 0, 0], paint: () => 4 }); H.P.push(cx, y - .1, cz); col(H.C, '#ff9a3a'); H.S.push(2.2);
  return { geo: b.geometry(), H, w, d, half, k, top, eave, ridge, roof, chim: V(cx, y, cz) };
}
const KINDS = () => [
  house({ w: 7.6, d: 6, eave: 5.7, top: 8.0, ridge: 'x', chim: [1.7, .55], cols: 4, dormer: 0 }),
  house({ w: 5.6, d: 6.6, eave: 5.6, top: 8.6, ridge: 'z', chim: [-1.35, 1.15], cols: 3, step: true }),
  house({ w: 7.2, d: 5.6, eave: 5.3, top: 7.7, ridge: 'x', chim: [-2.2, .5], cols: 3, wood: true, dormer: 2 }),
  house({ w: 5.4, d: 6, eave: 5.2, top: 8.0, ridge: 'z', chim: [1.35, 1.3], cols: 2, wood: true }),
  house({ w: 6.6, d: 5.4, eave: 4.9, top: 7.2, ridge: 'x', chim: [0, .95], cols: 3 }),
];
const WALLS = ['#c9654a', '#d9a24f', '#8fa3b8', '#b9c2a0', '#c98b82', '#e0cfae', '#7f93a8', '#b4563f', '#d8b46a'];

export class Town {
  constructor(scene) {
    this.kinds = KINDS(); this.cap = 14; this.houses = []; const mat = paint({ JOY: 1, SCROLL: 1 });
    for (const k of this.kinds) { k.aI = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4).setUsage(THREE.DynamicDrawUsage); k.geo.setAttribute('aI', k.aI); k.m = new THREE.InstancedMesh(k.geo, mat, this.cap); k.glow = halos(k.H.P, k.H.C, k.H.S, 'joy', this.cap); k.glow.geometry.setAttribute('aI', k.aI); k.glow.instanceMatrix = k.m.instanceMatrix; k.glow.renderOrder = 15; k.m.setColorAt(0, new THREE.Color()); k.list = new Array(this.cap).fill(null); for (const m of [k.m, k.glow]) { m.frustumCulled = false; scene.add(m); } for (let i = 0; i < this.cap; i++) k.m.setMatrixAt(i, ZERO); }
    this.edge = [0, 0]; this.r = Math.random; this.street(scene); this.tower(scene); this.arch(scene);
  }
  reset() { for (const h of [...this.houses]) this.drop(h); this.edge = [-46, -43]; }
  drop(h) { const k = h.k; k.list[h.i] = null; k.m.setMatrixAt(h.i, ZERO); k.m.instanceMatrix.needsUpdate = true; k.m.count = k.glow.count = k.list.findLastIndex(Boolean) + 1; this.houses.splice(this.houses.indexOf(h), 1); }
  /** Builds the next house on one side. s is how far along the street it stands. */
  add(side, far) {
    const free = this.kinds.filter(k => k.list.includes(null) && k !== this.lastKind); if (!free.length) return null; const k = this.lastKind = free[Math.random() * free.length | 0], n = side > 0 ? 1 : 0, i = k.list.indexOf(null), s = this.edge[n] + k.w / 2 + .5, x = side * ((far ? 6.4 + Math.random() * 1.2 : 3.35 + Math.random() * .5) + k.d / 2), sink = -.15 + Math.random() * .8;
    const h = { k, i, side, s, x, far, y: GROUND - sink, joy: 0, ember: 0, wish: null, seed: Math.random() }; this.edge[n] = s + k.w / 2 + .5;
    h.q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -side * Math.PI / 2); h.c = k.chim.clone().applyQuaternion(h.q).add(V(x, h.y, 0)); h.s0 = s; h.cs = s - h.c.z; h.top = h.c.y; h.cx = h.c.x; // the chimney's own place along the street
    k.m.setMatrixAt(i, M.compose(V(x, h.y, -s), h.q, ONE)); k.m.instanceMatrix.needsUpdate = true; k.m.setColorAt(i, C.set(WALLS[Math.random() * WALLS.length | 0])); k.m.instanceColor.needsUpdate = true; k.list[i] = h; k.m.count = k.glow.count = k.list.findLastIndex(Boolean) + 1; this.houses.push(h); this.show(h); return h;
  }
  show(h) { h.k.aI.setXYZW(h.i, h.joy, h.seed, h.ember, 0); h.k.aI.needsUpdate = true; }
  /** Height of the snow on this house at a world position, or -99 beside it. */
  roofAt(h, x, z, dist) { const lz = (h.x - x) * h.side, lx = (z - (dist - h.s)) * h.side, k = h.k, o = .35; if (Math.abs(lx) > k.w / 2 + o || Math.abs(lz) > k.d / 2 + o) return -99; return h.y + k.roof(lx, lz) + .3; }

  street(scene) {
    const add = (g, mat) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m; }, inst = (g, list, defs = { LOOP: 1 }) => { const m = new THREE.InstancedMesh(g, paint(defs), list.length); list.forEach((l, i) => { m.setMatrixAt(i, M.compose(V(l.x, l.y ?? GROUND, l.z), Q.setFromAxisAngle(V(0, 1, 0), l.a || 0), V(l.s || 1, l.h || l.s || 1, l.s || 1))); if (l.c) m.setColorAt(i, C.set(l.c)); }); m.frustumCulled = false; scene.add(m); return m; };
    const g = new Builder(); for (let i = 0; i < 9; i++) g.add(new THREE.PlaneGeometry(240, 30, 12, 2), SNOW, { at: [0, GROUND, 45 - i * 30], rot: [-Math.PI / 2, 0, 0] }); add(g.geometry(), paint({ STREET: 1 }));
    // lamp posts
    const post = new Builder(); post.cyl(.05, .08, 3.3, '#1c222c', { at: [0, 1.65, 0] }, 7).cyl(.17, .11, .42, '#ffb95c', { at: [0, 3.5, 0], glow: .98 }, 6).add(new THREE.ConeGeometry(.3, .24, 6), SNOW, { at: [0, 3.83, 0] }).torus(.16, .05, '#245a3e', { at: [0, 2.8, .06] }, 12, 5).ball(.05, '#d4142a', { at: [0, 2.64, .1] }, 6, 5);
    const posts = [], P = [], Cc = [], S = []; for (let z = 0; z < WRAP; z += LAMP_GAP) for (const s of [-1, 1]) { posts.push({ x: 2.75 * s, z }); P.push(2.75 * s, GROUND + 3.5, z); col(Cc, '#ffa640'); S.push(2.6); }
    inst(post.geometry(), posts);
    // strings of bulbs across the street, below you
    for (let z = LAMP_GAP / 2; z < WRAP; z += LAMP_GAP * 2) for (let i = 0; i <= 18; i++) { const u = i / 9 - 1; P.push(u * 3.5, GROUND + 5.1 + .9 * u * u, z); col(Cc, JEWEL[i % 5]); S.push(.6); }
    // people out for a walk, fir trees, and the rest of the town
    const man = new Builder(); man.cyl(.13, .27, 1.05, '#ffffff', { at: [0, .75, 0] }, 9).ball(.15, '#e8b795', { at: [0, 1.42, 0] }, 9, 7).add(new THREE.ConeGeometry(.17, .36, 9), '#ffffff', { at: [0, 1.66, 0] }).ball(.05, SNOW, { at: [0, 1.85, 0] }, 6, 5).box(.1, .34, .1, '#2b2430', { at: [-.09, .15, 0] }).box(.1, .34, .1, '#2b2430', { at: [.09, .15, 0] }).torus(.14, .045, '#f3ead6', { at: [0, 1.26, 0], rot: [Math.PI / 2, 0, 0] }, 10, 5);
    inst(man.geometry(), Array.from({ length: 46 }, () => ({ x: (R() - .5) * 4.4, z: R() * WRAP, a: R() * 6.28, s: .75 + .35 * R(), c: ['#c4313a', '#3f7d5b', '#3d64a8', '#d8a341', '#8b4f8f'][R() * 5 | 0] })));
    const tree = new Builder(); for (let i = 0; i < 4; i++) tree.add(new THREE.ConeGeometry(1.15 - i * .24, 1.5, 9, 1), '#24503f', { at: [0, 1.2 + i * .85, 0], paint: (v, n, c) => { if (v.y > .1 || R() < .2) c.set(SNOW); } }); tree.cyl(.14, .16, .8, '#3b2618', { at: [0, .3, 0] }, 6);
    const trees = []; for (let i = 0; i < 150; i++) { const s = R() < .5 ? -1 : 1; trees.push({ x: s * (13 + 60 * R() ** 1.4), z: R() * WRAP, a: R() * 6, s: .9 + .9 * R() }); } inst(tree.geometry(), trees);
    const small = new Builder(); small.box(5.4, 5, 5, '#ffffff', { at: [0, 2.5, 0] }); for (const s of [-1, 1]) small.box(3.7, .3, 5.8, SNOW, { at: [s * 1.45, 6.1, 0], rot: [0, 0, -s * .72] }); small.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-2.7, 0], [2.7, 0], [0, 2.3]].map(p => new THREE.Vector2(...p))), { depth: 4.9, bevelEnabled: false }), '#ffffff', { at: [0, 5, -2.45] }).box(.7, 1.6, .7, '#7a3a2c', { at: [1.2, 7, .8] }).box(.8, .14, .8, SNOW, { at: [1.2, 7.8, .8] });
    for (const s of [-1, 1]) for (const [x, y] of [[-1.5, 1.4], [0, 1.4], [1.5, 1.4], [-.8, 3.6], [.8, 3.6], [0, 5.6]]) small.box(.7, .9, .04, '#ffb04a', { at: [x, y, s * 2.5], glow: x * s > .4 || y > 5 ? .75 : .03 });
    const rest = []; for (const s of [-1, 1]) for (let row = 0; row < 4; row++) for (let i = 0; i < 24; i++) if (R() < .82) rest.push({ x: s * (17 + row * 9.5 + 3 * R()), z: i * 10 + 4 * R(), a: (R() < .5 ? 0 : Math.PI / 2) + (R() - .5) * .3, s: .85 + .35 * R(), c: WALLS[R() * 9 | 0], y: GROUND + row * .7 }); inst(small.geometry(), rest);
    const lights = halos(P, Cc, S, 'loop'); lights.frustumCulled = false; lights.renderOrder = 15; scene.add(lights);
    // hills all round, far away
    const HP = [], HI = [], HC = [], n = 120, snow = new THREE.Color('#aebfe0'), wood = new THREE.Color('#2c4660'); for (let j = 0; j < 4; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, h = 14 + 9 * Math.sin(a * 3 + 1) + 6 * Math.sin(a * 7 + 2) + 3 * Math.sin(a * 17), r = 200 + j * 45; HP.push(Math.sin(a) * r, GROUND - 3 + h * [0, .45, .85, 1.25][j], Math.cos(a) * r); const c = snow.clone().lerp(wood, R() < .5 ? .75 : .1); HC.push(c.r, c.g, c.b, .02); } for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; HI.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(HP, 3)); hg.setAttribute('aCol', new THREE.Float32BufferAttribute(HC, 4)); hg.setIndex(HI); hg.computeVertexNormals(); add(hg, paint({ BOTH: 1 }));
  }
  /** A church tower with a bell the size of a sleigh, standing at the end of each street. */
  tower(scene) {
    const b = new Builder(), st = (v, n, c) => c.multiplyScalar(.8 + .3 * R()), y0 = 6.9; b.add(new THREE.BoxGeometry(3.6, y0, 3.6, 5, 9, 5), '#9a96a4', { at: [0, y0 / 2, 0], paint: st }).box(4, .3, 4, SNOW, { at: [0, y0 + .02, 0] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(new THREE.BoxGeometry(.5, 4.6, .5, 1, 6, 1), '#a7a3b0', { at: [x * 1.55, y0 + 2.3, z * 1.55], paint: st }); b.box(4, .4, 4, '#8a8694', { at: [0, y0 + 4.7, 0] }).add(new THREE.ConeGeometry(2.95, 5.2, 4, 6), SNOW, { at: [0, y0 + 7.5, 0], rot: [0, Math.PI / 4, 0] }).cyl(.04, .04, 1.3, '#e8b64a', { at: [0, y0 + 10.5, 0], glow: .3 }, 6).ball(.18, '#ffd36a', { at: [0, y0 + 11.1, 0], glow: .7 }, 8, 6);
    b.box(.5, .9, .05, '#ffb64f', { at: [0, 5.2, 1.82], glow: .9 }).cyl(.8, .8, .08, '#f4ead2', { at: [0, 3.4, 1.83], rot: [Math.PI / 2, 0, 0], glow: .35 }, 24).box(.06, .55, .04, '#201820', { at: [0, 3.62, 1.9] }).box(.06, .4, .04, '#201820', { at: [.1, 3.56, 1.9], rot: [0, 0, -.5] });
    b.box(5.6, 5, 9, '#9a96a4', { at: [0, 2.5, -6] }); for (const s of [-1, 1]) b.box(4.2, .3, 9.4, SNOW, { at: [s * 1.6, 6.05, -6], rot: [0, 0, -s * .72] });
    const G = this.church = new THREE.Group(), body = new THREE.Mesh(b.geometry(), paint({ BOTH: 1 })); G.add(body); const pts = [[.0, 1.1], [.35, 1.08], [.5, .9], [.56, .5], [.68, .05], [.95, -.35], [1.02, -.5], [.9, -.5], [.6, 0], [.4, .8], [0, .95]].map(p => new THREE.Vector2(...p));
    const bb = new Builder(); bb.add(new THREE.LatheGeometry(pts, 26), '#e2a63c', { glow: .28, paint: (v, n, c) => c.multiplyScalar(.75 + .5 * Math.max(0, n.x * .5 + n.y * .5 + .2)) }).ball(.2, '#7a5520', { at: [0, -.5, 0] }, 10, 8).box(.22, .5, .22, '#5a4030', { at: [0, 1.3, 0] });
    this.bell = new THREE.Mesh(bb.geometry(), paint({ BOTH: 1 })); this.bell.position.set(0, y0 + 2.5, 0); G.add(this.bell); G.visible = false; G.traverse(o => { o.frustumCulled = false; }); scene.add(G); this.bellY = GROUND + y0 + 2.45; this.church.s = null; this.swing = 0;
  }
  placeTower(s, side) { const G = this.church; G.s = s; G.side = side; G.rung = false; G.position.set(side * 6.0, GROUND, 0); G.rotation.y = -side * Math.PI / 2; G.visible = true; }
  /** Two poles and a garland with the name of the street; you fly under it. */
  arch(scene) {
    const b = new Builder(), H = 13.6; for (const s of [-1, 1]) { b.cyl(.12, .16, H + .6, '#b3202c', { at: [s * 3.0, H / 2, 0], paint: (v, n, c) => { if (Math.sin(v.y * 9 + Math.atan2(v.z, v.x)) > 0) c.set('#f6efe4'); } }, 10); b.p.length; b.ball(.3, '#ffd36a', { at: [s * 3, H + .5, 0], glow: .85 }, 12, 9); }
    for (let i = 0; i <= 44; i++) { const u = i / 22 - 1, y = H + 1.1 * (1 - u * u); b.ball(.2 + .05 * R(), '#245a3e', { at: [u * 3, y, 0], paint: (v, n, c) => c.multiplyScalar(.6 + .8 * R()) }, 7, 5); if (i % 3 === 0) b.ball(.09, JEWEL[i / 3 % 5], { at: [u * 3, y - .1, .22], glow: .9 }, 7, 5); }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; this.sign = { c, t: new THREE.CanvasTexture(c) }; this.sign.t.colorSpace = THREE.SRGBColorSpace; const G = this.gate = new THREE.Group(); G.add(new THREE.Mesh(b.geometry(), paint()));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: this.sign.t, transparent: true })); p.position.set(0, H + .15, .3); G.add(p); G.position.y = GROUND; G.visible = false; G.traverse(o => { o.frustumCulled = false; }); G.s = null; scene.add(G);
  }
  placeArch(s, name, small) { const { c, t } = this.sign, g = c.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.fillStyle = '#7a1620'; g.beginPath(); g.roundRect(8, 8, 1008, 240, 60); g.fill(); g.strokeStyle = '#f0c868'; g.lineWidth = 9; g.beginPath(); g.roundRect(20, 20, 984, 216, 50); g.stroke(); g.fillStyle = '#fff2d6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 112px Georgia, serif'; g.fillText(name, 512, small ? 104 : 132, 930); if (small) { g.font = '600 46px "Segoe UI", Roboto, sans-serif'; g.fillStyle = '#ffd98c'; g.fillText(small, 512, 196, 930); } t.needsUpdate = true; this.gate.s = s; this.gate.visible = true; }
  update(dt, dist) {
    for (const h of [...this.houses]) { if (dist - h.s > 48) { this.drop(h); continue; } if (h.want && h.joy < 1) { h.joy = Math.min(1, h.joy + dt * 1.6); this.show(h); } }
    const G = this.church; if (G.s != null) { G.position.z = dist - G.s; if (G.position.z > 50) { G.visible = false; G.s = null; } } this.swing *= Math.exp(-dt * .35); this.bell.rotation.x = Math.sin(performance.now() / 1000 * 3.1) * this.swing;
    if (this.gate.s != null) { this.gate.position.z = dist - this.gate.s; if (this.gate.position.z > 40) { this.gate.visible = false; this.gate.s = null; } }
  }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = V(1, 1, 1), C = new THREE.Color();
export function snowmanGeometry() {
  const b = new Builder(); b.ball(.5, SNOW, { at: [0, .4, 0], scale: [1, .9, 1] }, 18, 12).ball(.36, SNOW, { at: [0, 1.0, 0] }, 16, 12).ball(.26, SNOW, { at: [0, 1.48, 0] }, 16, 12); for (const s of [-1, 1]) b.ball(.035, '#0d0f14', { at: [s * .09, 1.55, .23] }, 7, 5).box(.15, .035, .03, '#0d0f14', { at: [s * .1, 1.64, .22], rot: [0, 0, -s * .35] }).tube([[s * .3, 1.1, 0], [s * .55, 1.35, .1], [s * .7, 1.6, .15]], .025, '#4a3220', {}, 6, 5);
  b.add(new THREE.ConeGeometry(.045, .3, 9), '#f07a22', { at: [0, 1.48, .36], rot: [Math.PI / 2, 0, 0], glow: .15 }).torus(.24, .07, '#b3202c', { at: [0, 1.26, 0], rot: [Math.PI / 2, 0, 0] }, 20, 7).cyl(.27, .27, .03, '#17191f', { at: [0, 1.68, 0] }, 16).cyl(.18, .17, .28, '#17191f', { at: [0, 1.83, 0] }, 16).cyl(.183, .18, .06, '#b3202c', { at: [0, 1.73, 0] }, 16); for (const y of [.85, 1.0, 1.15]) b.ball(.03, '#0d0f14', { at: [0, y, .35 - Math.abs(y - 1) * .15] }, 6, 5); return b.geometry();
}
