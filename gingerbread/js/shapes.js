// Everything with a shape of its own: the four cookies and how they bend, their cutters, the icing, the house, the tools and your hands.
import * as THREE from 'three';
import { Builder, sculpt, cone, smin } from '../../js/kit.js';
import { paint, shadeWith } from './light.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---------- outlines, as distances: below zero is dough ----------
const cap = (x, y, ax, ay, bx, by, r, r2 = r) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t) - r - (r2 - r) * t; };
function poly(pts, round) { return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) s = -s; } return s * d - round; }; }
const mirror = p => [...p, ...p.slice().reverse().map(([x, y]) => [-x, y])];
export const KINDS = {
  person: { id: 1, foot: .0565, size: [.054, .060], f: (x, y) => { x = Math.abs(x); let d = smin(cap(x, y, 0, .008, 0, -.012, .0168), cap(x, y, .004, .012, .041, .015, .0100, .0092), .010); d = smin(d, cap(x, y, .007, -.012, .019, -.0445, .0118), .008); return smin(d, Math.hypot(x, y - .036) - .0190, .005); } },
  star: { id: 0, foot: .036, size: [.050, .050], f: poly(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .0215 : .043, a = i * Math.PI / 5; return [Math.sin(a) * r, Math.cos(a) * r]; }), .0045) },
  tree: { id: 3, foot: .0535, size: [.048, .064], f: poly(mirror([[.001, .056], [.018, .030], [.011, .030], [.028, .003], [.018, .003], [.038, -.029], [.0065, -.029], [.0065, -.050]]), .0035) },
  deer: { id: 2, foot: .0520, size: [.061, .068], f: (x, y) => { let d = cap(x, y, -.022, 0, .017, .002, .0150); for (const [a, b] of [[-.031, -.036], [-.0165, -.0155], [.0095, .0095], [.0235, .029]]) d = smin(d, cap(x, y, a, -.006, b, -.0460, .0066, .0058), .004); d = smin(d, cap(x, y, .020, .006, .033, .030, .0100, .0088), .008); d = smin(d, cap(x, y, .034, .033, .050, .027, .0086, .0066), .004); d = Math.min(d, cap(x, y, .031, .040, .021, .060, .0040), cap(x, y, .026, .050, .037, .062, .0038), cap(x, y, .029, .045, .012, .047, .0036)); return smin(d, cap(x, y, -.034, .008, -.044, .016, .0056), .004); } },
};
export const HALF = .0045;

// ---------- how a cookie moves once it is awake; the same sums in the shader and here, so that icing and candy stay on ----------
export const BEND = /* glsl */`uniform vec4 uPose;
vec2 turn(vec2 p, vec2 o, float a){ float s=sin(a),c=cos(a); p-=o; return vec2(p.x*c-p.y*s,p.x*s+p.y*c)+o; }
void bend(inout vec3 p, inout vec3 n){
#if KIND==1
  float sx=p.x<0.?-1.:1., ax=abs(p.x);
  float w=smoothstep(.014,.024,ax)*(1.-smoothstep(.025,.031,p.y))*smoothstep(-.010,-.002,p.y), a=w*sx*(p.x<0.?uPose.x:uPose.y); p.xy=turn(p.xy,vec2(.014*sx,.013),a); n.xy=turn(n.xy,vec2(0.),a);
  float h=smoothstep(.016,.026,p.y)*(1.-smoothstep(.020,.025,ax))*uPose.w; if(w<.01){ p.xy=turn(p.xy,vec2(0.,.018),h); n.xy=turn(n.xy,vec2(0.),h); }
  float l=smoothstep(-.012,-.024,p.y)*sx*uPose.z; p.yz=turn(p.yz,vec2(-.012,0.),l); n.yz=turn(n.yz,vec2(0.),l);
#elif KIND==2
  float w=smoothstep(-.012,-.024,p.y); vec2 k=p.x<-.0235?vec2(-.031,1.):p.x<-.003?vec2(-.0165,-.75):p.x<.0165?vec2(.0095,.8):vec2(.0235,-1.); float a=w*k.y*uPose.x; p.xy=turn(p.xy,vec2(k.x,-.012),a); n.xy=turn(n.xy,vec2(0.),a);
  float h=smoothstep(.018,.030,p.x)*smoothstep(.000,.014,p.y)*uPose.y; p.xy=turn(p.xy,vec2(.022,.008),h); n.xy=turn(n.xy,vec2(0.),h);
#elif KIND==3
  float a=uPose.x*smoothstep(-.045,.060,p.y); p.xy=turn(p.xy,vec2(0.,-.045),a); n.xy=turn(n.xy,vec2(0.),a);
#endif
}`;
const turn = (p, a, b, oa, ob, t) => { const s = Math.sin(t), c = Math.cos(t), x = p[a] - oa, y = p[b] - ob; p[a] = x * c - y * s + oa; p[b] = x * s + y * c + ob; };
export function bend(kind, pose, p) {
  if (kind === 1) { const sx = p.x < 0 ? -1 : 1, ax = Math.abs(p.x), w = sst(.014, .024, ax) * (1 - sst(.025, .031, p.y)) * sst(-.010, -.002, p.y); turn(p, 'x', 'y', .014 * sx, .013, w * sx * (p.x < 0 ? pose.x : pose.y)); if (w < .01) turn(p, 'x', 'y', 0, .018, sst(.016, .026, p.y) * (1 - sst(.020, .025, ax)) * pose.w); turn(p, 'y', 'z', -.012, 0, sst(-.012, -.024, p.y) * sx * pose.z); }
  else if (kind === 2) { const k = p.x < -.0235 ? [-.031, 1] : p.x < -.003 ? [-.0165, -.75] : p.x < .0165 ? [.0095, .8] : [.0235, -1]; turn(p, 'x', 'y', k[0], -.012, sst(-.012, -.024, p.y) * k[1] * pose.x); turn(p, 'x', 'y', .022, .008, sst(.018, .030, p.x) * sst(0, .014, p.y) * pose.y); }
  else if (kind === 3) turn(p, 'x', 'y', 0, -.045, pose.x * sst(-.045, .060, p.y));
  return p;
}

// ---------- cookies ----------
const geos = {};
export function cookieGeometry(k) {
  if (geos[k]) return geos[k]; const { f, size: [w, h] } = KINDS[k], r = .0034, s = .0032, solid = (x, y, z) => { const a = f(x, y) + r, b = Math.abs(z) - HALF + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; };
  const g = sculpt(solid, [-w - .004, -h - .004, -.0085], [w + .004, h + .004, .0085], s), P = g.attributes.position, E = new Float32Array(P.count); for (let i = 0; i < P.count; i++) E[i] = f(P.getX(i), P.getY(i)); g.setAttribute('aE', new THREE.BufferAttribute(E, 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.3; return geos[k] = g;
}
/** Gingerbread: raw, golden or dark, with crumbs where it was bitten. */
const CRUMB = `float sp=n2(vL.xy*310.+uSeed), big=n2(vL.xy*70.+uSeed*3.); vec3 raw=vec3(.47,.27,.125), done=mix(vec3(.255,.082,.020),vec3(.345,.125,.032),big), dark=vec3(.060,.026,.014);
  base=mix(raw*(.92+.16*sp),done*(.80+.35*sp),smoothstep(.05,1.,uBake)); base=mix(base,dark*(.8+.5*sp),smoothstep(1.08,1.95,uBake)); base*=1.-.45*min(uBake,1.)*smoothstep(-.0075,-.0005,EDGE); base*=1.-.35*min(uBake,1.)*smoothstep(.80,.93,n2(vL.xy*520.+7.*uSeed));`;
const CUT_HEAD = `for(int i=0;i<3;i++) if(length(vL.xy-uBite[i].xy)<uBite[i].z+.0022*sin(atan(vL.y-uBite[i].y,vL.x-uBite[i].x)*9.)+.001*n2(vL.xy*900.)) discard;`;
export function cookieMesh(k) {
  const u = { uPose: { value: new THREE.Vector4() }, uBake: { value: 0 }, uSugar: { value: 0 }, uSeed: { value: Math.random() * 50 }, uGlow: { value: 0 }, uGlowC: { value: new THREE.Vector3(1, .7, .3) }, uBite: { value: [0, 1, 2].map(() => new THREE.Vector3(9, 9, 0)) } }, defs = { KIND: KINDS[k].id };
  const move = 'p.z*=1.+.22*min(uBake,1.); bend(p.xyz,n);', head = 'uniform float uBake;';
  const m = new THREE.Mesh(cookieGeometry(k), paint({ plain: true, side: THREE.DoubleSide, fuzz: .25, gloss: .10, defs, extra: u, head: head + 'uniform float uSugar,uSeed,uGlow; uniform vec3 uGlowC,uBite[3]; varying float vE;', vhead: BEND + 'attribute float aE;', move: 'vE=aE;' + move,
    cut: `${CUT_HEAD} ${CRUMB.replaceAll('EDGE', 'vE')} float su=smoothstep(.0,.35,uSugar*1.25-n2(vL.xy*240.+uSeed))*step(.3,abs(N.y)+step(.0,vL.z)*.4); base=mix(base,vec3(.93,.91,.88),su*.9); base=mix(base,uGlowC,uGlow*.35); glow=uGlow*(.30+.25*smoothstep(-.012,.0,vE));` }));
  m.userData.shade = shadeWith(u, head + BEND, move, defs); m.layers.enable(1); m.u = u; return m;
}

// ---------- icing: short rounded pieces of rope, joined end to end ----------
const bead = (() => { const g = new THREE.SphereGeometry(1, 7, 5); g.deleteAttribute('uv'); return g; })();
export class Icing {
  constructor(max, kind = 0, u = { uPose: { value: new THREE.Vector4() } }) {
    this.max = max; this.n = 0; this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.k = new Float32Array(max * 3); const g = this.g = new THREE.InstancedBufferGeometry(); g.index = bead.index; g.attributes.position = bead.attributes.position; g.attributes.normal = bead.attributes.normal;
    for (const [n, a, s] of [['aA', this.a, 4], ['aB', this.b, 4], ['aK', this.k, 3]]) { const t = new THREE.InstancedBufferAttribute(a, s); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); } g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, paint({ plain: true, gloss: .42, fuzz: .15, defs: { KIND: kind }, extra: { uPose: u.uPose }, head: 'varying vec3 vK;', vhead: BEND + 'attribute vec4 aA,aB; attribute vec3 aK;', cut: 'base=vK;',
      move: `vK=aK; vec3 A=aA.xyz,B=aB.xyz,q=vec3(0.),q2=vec3(0.); bend(A,q); bend(B,q2); vec3 d=B-A; float l=length(d); vec3 Y=l>1e-5?d/l:vec3(0.,1.,0.), X=normalize(abs(Y.z)<.9?cross(Y,vec3(0.,0.,1.)):cross(Y,vec3(1.,0.,0.))), Z=cross(X,Y); vec3 o=X*position.x+Y*position.y+Z*position.z; n=o; p.xyz=(position.y>0.?B:A)+o*(position.y>0.?aB.w:aA.w);` })); this.mesh.frustumCulled = false;
  }
  /** Adds a piece from a to b. When there is no room left, the oldest gives way. */
  add(a, b, r, c, r2 = r) { const i = this.n++ % this.max; this.a.set([a.x, a.y, a.z, r2], i * 4); this.b.set([b.x, b.y, b.z, r], i * 4); this.k.set([c.r, c.g, c.b], i * 3); this.g.instanceCount = Math.min(this.n, this.max); for (const n of ['aA', 'aB', 'aK']) this.g.attributes[n].needsUpdate = true; }
}

// ---------- cutters ----------
/** Walks along the outline and returns its points in order. */
export function contour(f, [w, h], off = 0, s = .0016) {
  const nx = Math.ceil((w + .008) / s), ny = Math.ceil((h + .008) / s), D = (i, j) => f(i * s, j * s) - off, next = new Map(), pt = new Map(), key = (i, j, v) => i * 2 + v + ',' + j;
  const edge = (i, j, v) => { const k = key(i, j, v); if (!pt.has(k)) { const a = D(i, j), b = v ? D(i, j + 1) : D(i + 1, j), t = a / (a - b); pt.set(k, v ? [i * s, (j + t) * s] : [(i + t) * s, j * s]); } return k; };
  const T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
  for (let j = -ny; j < ny; j++) for (let i = -nx; i < nx; i++) { const c = (D(i, j) < 0) | (D(i + 1, j) < 0) << 1 | (D(i + 1, j + 1) < 0) << 2 | (D(i, j + 1) < 0) << 3; for (const [a, b] of T[c] || []) { const E = [() => edge(i, j, 0), () => edge(i + 1, j, 1), () => edge(i, j + 1, 0), () => edge(i, j, 1)]; next.set(E[a](), E[b]()); } }
  let best = []; const seen = new Set(); for (const st of next.keys()) { if (seen.has(st)) continue; const run = []; let k = st; while (k && !seen.has(k)) { seen.add(k); run.push(pt.get(k)); k = next.get(k); } if (run.length > best.length) best = run; } return best;
}
const METAL = { person: '#e08a4e', star: '#e9b84c', tree: '#c9ccd0', deer: '#d9683e' };
export function cutterMesh(k) {
  const pts = contour(KINDS[k].f, KINDS[k].size, .0012), n = pts.length, P = [], Nn = [], C = [], I = [], col = new THREE.Color(METAL[k]).multiplyScalar(.9), H = .021;
  const ring = (off, y, ny, nk) => { for (let i = 0; i < n; i++) { const a = pts[(i + n - 2) % n], b = pts[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * nk, nz = (b[0] - a[0]) / l * nk; P.push(pts[i][0] + nx * nk * off, y, -(pts[i][1] - nz * nk * off)); Nn.push(nx, ny, nz); C.push(col.r, col.g, col.b, -.78); } };
  ring(0, 0, 0, 1); ring(0, H, 0, 1); ring(.003, H + .0012, .7, 1); ring(.0032, H - .001, -.7, 1); for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) { const a = q * n + i, b = q * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
  const b = new Builder(); b.torus(.026, .0032, METAL[k], { at: [k === 'deer' ? -.004 : 0, H - .002, 0], glow: -.78, scale: [1, .95, 1.5] }, 18, 7, Math.PI); const off = P.length / 3; P.push(...b.p); Nn.push(...b.n); C.push(...b.c); I.push(...b.i.map(i => i + off));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); const m = new THREE.Mesh(g, paint({ side: THREE.DoubleSide })); m.layers.enable(1); return m;
}

// ---------- the house ----------
export const HOUSE = { w: .115, d: .092, wall: .148, ridge: .262, eave: .142, over: .026, door: [.037, .128], r: .186 };
export function houseMesh() {
  const { w, d, wall, ridge, over, door } = HOUSE, t = .008, g = new THREE.Group(), parts = [], tilt = Math.atan2(ridge - wall, w), len = Math.hypot(w + over, (ridge - wall) * (w + over) / w), sugar = new Uint8Array(64 * 64), tex = new THREE.DataTexture(sugar, 64, 64, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const ext = (shape, m) => { const e = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: .0014, bevelSize: .0014, bevelSegments: 2, curveSegments: 14 }); e.translate(0, 0, -t / 2); e.applyMatrix4(m); parts.push(e.index ? e.toNonIndexed() : e); }, M = () => new THREE.Matrix4();
  const gable = front => { const s = new THREE.Shape([[-w, 0], [w, 0], [w, wall], [0, ridge], [-w, wall]].map(p => new THREE.Vector2(...p))); const r = new THREE.Path(); r.absarc(0, .186, .0175, 0, TAU, true); s.holes.push(r); if (front) { const [dw, dh] = door, h = new THREE.Path(); h.moveTo(-dw, .004); h.lineTo(-dw, dh - dw); h.absarc(0, dh - dw, dw, Math.PI, 0, true); h.lineTo(dw, .004); h.closePath(); s.holes.push(h); } return s; };
  ext(gable(true), M().makeTranslation(0, 0, d)); ext(gable(false), M().makeTranslation(0, 0, -d)); const win = [.024, .052, .108];
  for (const s of [-1, 1]) { const q = new THREE.Shape([[-d, 0], [d, 0], [d, wall], [-d, wall]].map(p => new THREE.Vector2(...p))); for (const c of [-.042, .042]) { const h = new THREE.Path([[c - win[0], win[1]], [c - win[0], win[2]], [c + win[0], win[2]], [c + win[0], win[1]]].map(p => new THREE.Vector2(...p))); q.holes.push(h); } ext(q, M().makeRotationY(Math.PI / 2).setPosition(s * w, 0, 0)); }
  for (const s of [-1, 1]) { const q = new THREE.Shape([[0, -d - over], [len + .004, -d - over], [len + .004, d + over], [0, d + over]].map(p => new THREE.Vector2(...p))); const m = M().makeRotationZ(-s * tilt).setPosition(0, ridge + .006, 0); const r = M().makeRotationX(-Math.PI / 2); if (s < 0) r.premultiply(M().makeRotationY(Math.PI)); ext(q, m.multiply(r)); }
  for (const [x, z, a, b] of [[.062, -.045, .036, .010], [.062, -.019, .036, .010], [.049, -.032, .010, .036], [.075, -.032, .010, .036]]) { const q = new THREE.BoxGeometry(a, .105, b).toNonIndexed(); q.translate(x, .247, z); parts.push(q); }
  const P = [], Nn = []; for (const e of parts) { P.push(...e.attributes.position.array); Nn.push(...e.attributes.normal.array); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); geo.computeBoundingSphere();
  const u = { uSugar: { value: tex }, uBake: { value: 1 }, uSeed: { value: 3.7 } }, body = new THREE.Mesh(geo, paint({ plain: true, fuzz: .25, gloss: .1, extra: u, cut: `vec2 q=abs(N.x)>.9?vL.zy:abs(N.z)>.9?vL.xy:vL.xz; { vec3 vL=vec3(q,0.); float sp=n2(vL.xy*310.), big=n2(vL.xy*46.); base=mix(vec3(.235,.076,.019),vec3(.335,.122,.032),big)*(.80+.35*sp); base*=1.-.35*smoothstep(.80,.93,n2(vL.xy*520.)); } float su=texture2D(uSugar,vL.xz/.36+.5).r*smoothstep(.25,.6,N.y); su=smoothstep(.10,.55,su+(n2(vL.xz*700.)-.5)*.3*min(1.,su*6.)); base=mix(base,vec3(.94,.92,.89),su*.95);`, head: 'uniform sampler2D uSugar; uniform float uBake,uSeed;' })); body.layers.enable(1); g.add(body);
  // panes of melted sugar, and a floor so that nobody can see through to the table
  const b = new Builder(); for (const s of [-1, 1]) for (const c of [-.042, .042]) b.box(.002, .058, .050, '#ffb03a', { at: [s * w, .080, c], glow: .5 }); for (const s of [-1, 1]) b.cyl(.0185, .0185, .002, '#ff7a3a', { at: [0, .186, s * d], rot: [Math.PI / 2, 0, 0], glow: .5 }, 20);
  b.box(w * 1.94, .002, d * 1.94, '#5a2a12', { at: [0, .0018, 0] }); const panes = new THREE.Mesh(b.geometry(), paint({ cut: 'if(vL.y>.004){ float cr=min(abs(vL.y-.080),abs(abs(vL.z)-.042)); if(abs(vL.x)>.1&&cr<.0022){ base=vec3(.42,.17,.05); glow=0.; } else { base*=.75+.5*n2(vL.zy*160.+vL.xy*160.); glow=.10+.78*uHouse; } }' })); g.add(panes);
  const t2 = new Builder(); t2.cyl(HOUSE.r, HOUSE.r, .012, '#e9e2d6', { at: [0, -.006, 0], paint: (v, n, c) => { if (Math.abs(n.y) < .5) c.set('#b3242c'); } }, 56); t2.cyl(.07, .09, .016, '#6b3a20', { at: [0, -.020, 0] }, 24); t2.torus(HOUSE.r, .0045, '#d9a441', { at: [0, -.004, 0], rot: [Math.PI / 2, 0, 0], glow: -.7 }, 64, 6); for (let i = 0; i < 12; i++) t2.ball(.007, '#d9a441', { at: [Math.cos(i * TAU / 12) * HOUSE.r, -.004, Math.sin(i * TAU / 12) * HOUSE.r], glow: -.7 }, 10, 7);
  const plate = new THREE.Mesh(t2.geometry(), paint()); plate.layers.enable(1); g.add(plate);
  // plain triangles that icing and candy can stick to
  const tris = [], quad = (a, b, c, e) => tris.push([a, b, c], [a, c, e]), X = w + .0055, Z = d + .0055, ro = s => [V(0, ridge + .0115, d + over), V(0, ridge + .0115, -d - over), V(s * (w + over + .005), wall - (ridge - wall) * (over + .005) / w + .0115, -d - over), V(s * (w + over + .005), wall - (ridge - wall) * (over + .005) / w + .0115, d + over)];
  for (const s of [-1, 1]) { const [a, b2, c, e] = ro(s); s > 0 ? quad(a, e, c, b2) : quad(a, b2, c, e); quad(...(s > 0 ? [V(X, 0, Z), V(X, 0, -Z), V(X, wall, -Z), V(X, wall, Z)] : [V(-X, 0, -Z), V(-X, 0, Z), V(-X, wall, Z), V(-X, wall, -Z)])); const z = s * Z, q = [[-w, 0], [w, 0], [w, wall], [-w, wall]].map(([x, y]) => V(x * s, y, z)); quad(...q); tris.push([V(-w * s, wall, z), V(w * s, wall, z), V(0, ridge, z)]); }
  for (const [cx, cz, h] of [[.062, -.032, .0182]]) { const y0 = .2, y1 = .2995; quad(V(cx - h, y1, cz + h), V(cx + h, y1, cz + h), V(cx + h, y1, cz - h), V(cx - h, y1, cz - h)); quad(V(cx - h, y0, cz + h), V(cx + h, y0, cz + h), V(cx + h, y1, cz + h), V(cx - h, y1, cz + h)); quad(V(cx + h, y0, cz + h), V(cx + h, y0, cz - h), V(cx + h, y1, cz - h), V(cx + h, y1, cz + h)); quad(V(cx - h, y0, cz - h), V(cx - h, y0, cz + h), V(cx - h, y1, cz + h), V(cx - h, y1, cz - h)); }
  quad(V(-.17, 0, .17), V(.17, 0, .17), V(.17, 0, -.17), V(-.17, 0, -.17)); g.tris = tris.map(([a, b, c]) => ({ t: new THREE.Triangle(a, b, c), n: new THREE.Triangle(a, b, c).getNormal(V()) }));
  g.sugar = { a: sugar, tex }; return g;
}

// ---------- tools ----------
const mesh = (b, o) => { const m = new THREE.Mesh(b.geometry ? b.geometry() : b, paint(o)); m.layers.enable(1); return m; };
/** Icing bag. The tip of the nozzle is at 0,0,0 and the bag rises along y. */
export function bagMesh(color) {
  const b = new Builder(), pr = [[.0022, 0], [.0030, .004], [.0095, .034], [.0105, .036]].map(p => new THREE.Vector2(...p)); b.add(new THREE.LatheGeometry(pr, 16), '#d8dadd', { glow: -.8 });
  const c = new THREE.Color(color), bag = [[.0098, .030], [.0130, .040], [.0215, .070], [.0270, .095], [.0275, .112], [.0215, .128], [.0095, .138], [.0085, .143], [.0150, .156], [.0190, .166]].map(p => new THREE.Vector2(...p)); b.add(new THREE.LatheGeometry(bag, 20), '#f3ece0', { paint: (v, n, q) => { const f = Math.sin(Math.atan2(v.z, v.x) * 7 + v.y * 60) * .5 + .5; q.lerp(c, v.y < .136 ? .92 : .10); q.multiplyScalar(.82 + .22 * f); } }); b.torus(.0092, .0028, '#b3242c', { at: [0, .140, 0], rot: [Math.PI / 2, 0, 0] }, 16, 6); return mesh(b, { gloss: .25, fuzz: .2, side: THREE.DoubleSide });
}
/** Sugar sifter. The handle's end is near 0,0,0 and the sieve is in front of it. */
export function sieveMesh() { const b = new Builder(); b.tube([[0, .004, .035], [0, .002, 0], [0, 0, -.045]], .0055, '#7a4526', {}, 8, 8); b.push(0, 0, -.092); b.add(new THREE.CylinderGeometry(.047, .043, .040, 28, 1, true), '#cfd3d8', { glow: -.8 }); b.torus(.047, .0024, '#e4e7ea', { at: [0, .020, 0], rot: [Math.PI / 2, 0, 0], glow: -.8 }, 28, 6); b.cyl(.0425, .0425, .003, '#a9adb3', { at: [0, -.017, 0], paint: (v, n, c) => { c.multiplyScalar(.7 + .3 * Math.random()); } }, 28); b.ball(.041, '#f6f3ee', { at: [0, -.008, 0], scale: [1, .42, 1] }, 20, 10); b.pop(); return mesh(b, { side: THREE.DoubleSide, gloss: .15 }); }
export const PIN = { r: .023, len: .20 };
export function pinMesh() { const b = new Builder(), wood = (v, n, c) => c.multiplyScalar(.80 + .25 * Math.sin(v.x * 260 + v.z * 420) * Math.sin(v.y * 9) + .1), P = [[0, -.165], [.007, -.164], [.0105, -.155], [.0095, -.135], [.007, -.112], [.0075, -.104], [.0205, -.1005], [PIN.r, -.095], [PIN.r, .095], [.0205, .1005], [.0075, .104], [.007, .112], [.0095, .135], [.0105, .155], [.007, .164], [0, .165]].map(p => new THREE.Vector2(...p)); b.add(new THREE.LatheGeometry(P, 22), '#d59a5b', { rot: [0, 0, Math.PI / 2], paint: (v, n, c) => { wood(v, n, c); if (Math.abs(v.y) > .1005) c.lerp(new THREE.Color('#a3262c'), .85); } }); return mesh(b, { gloss: .3 }); }
export const CANDY = [ // the four bowls
  { name: 'berry', r: .0062, colors: ['#d3121f'], bowl: '#e9e2d2', make: b => b.ball(1, '#fff', {}, 12, 9), gloss: .72 },
  { name: 'gumdrop', r: .0070, colors: ['#e2463f', '#3f9e4d', '#f0b52e', '#8d4fb8', '#ee7a2a'], bowl: '#2f6d55', make: b => b.add(new THREE.LatheGeometry([[0, 1.25], [.42, 1.15], [.70, .75], [.86, .1], [.95, -.45], [.85, -.62], [0, -.62]].reverse().map(p => new THREE.Vector2(...p)), 12), '#fff'), gloss: .05, frost: 1 },
  { name: 'mint', r: .0080, colors: ['#ffffff'], bowl: '#a62b30', make: b => b.add(new THREE.CylinderGeometry(1, 1, .55, 24, 1), '#fff', { paint: (v, n, c) => { const a = Math.atan2(v.z, v.x) + Math.hypot(v.x, v.z) * .9; c.set((a / TAU * 6 + 12) % 1 < .5 ? '#d3121f' : '#fff6ee'); } }), gloss: .55 },
  { name: 'button', r: .0068, colors: ['#5a2d17', '#2f7fd0', '#e8b21f', '#cf2f2a', '#3a9b4a'], bowl: '#3d5a8a', make: b => b.ball(1, '#fff', { scale: [1, .5, 1] }, 14, 8), gloss: .6 },
];
export const candyGeometry = i => { const b = new Builder(); CANDY[i].make(b); return b.geometry(); };
export const candyMaterial = i => paint({ gloss: CANDY[i].gloss, fuzz: .1, cut: (CANDY[i].frost ? 'float fr=n2(vL.xy*13.+vL.z*17.); base=mix(base,vec3(1.),smoothstep(.45,.9,fr)*.55);' : '') });

// ---------- your hands: knitted gloves, with the thumb and finger ready to pick something up ----------
export const TIP = V(0, -.012, -.095);
export function gloveMesh(side) {
  const f = (x, y, z) => { x *= side; let d = cone(x, y, z, [.016, -.006, .034], [.017, -.002, -.022], .0265, .0270); const j = (a, b, c, r, s) => { d = smin(d, Math.min(cone(x, y, z, a, b, r, r * .96), cone(x, y, z, b, c, r * .96, s)), .009); };
    j([.018, .010, -.032], [.018, .012, -.070], [.0045, -.006, -.0915], .0108, .0080); j([-.001, -.006, -.004], [-.017, -.006, -.042], [-.0045, -.0145, -.0865], .0128, .0085); j([.025, -.004, -.032], [.031, -.012, -.066], [.018, -.030, -.070], .0108, .0088); j([.026, -.018, -.026], [.030, -.030, -.054], [.015, -.040, -.050], .0104, .0084); j([.024, -.028, -.014], [.026, -.041, -.036], [.013, -.046, -.031], .0092, .0076); return d; };
  const g = sculpt(f, [-.050, -.066, -.108], [.050, .040, .066], .0044), b = new Builder(); b.add(g, '#b5a184', { paint: (v, n, c) => { const r = Math.sin(v.z * 900) * Math.sin(Math.atan2(v.y, v.x - .016 * side) * 26); c.multiplyScalar(.93 + .07 * r); } });
  const cu = (z, r, h, c) => b.add(new THREE.CylinderGeometry(r, r, h, 24, 1, false), c, { at: [.016 * side, -.006, z], rot: [Math.PI / 2, 0, 0], paint: (v, n, q) => q.multiplyScalar(.85 + .15 * Math.sin(Math.atan2(v.z, v.x) * 24)) }); cu(.063, .031, .030, '#b3242c'); cu(.049, .0322, .005, '#f7efe2'); cu(.077, .0322, .005, '#f7efe2');
  const m = mesh(b, { fuzz: .35, cut: 'if(vC.r>.3&&vC.g>.2){ float row=vL.z*330., col=(vL.x+vL.y*.7)*260.; float st=abs(fract(col+(mod(floor(row),2.))*.0)-.5)*2.; float kn=abs(fract(row+st*.6)-.5)*2.; base*=.72+.40*smoothstep(.0,.7,kn)*(.55+.45*smoothstep(1.,.5,st)); }' }); m.visible = false; return m;
}
