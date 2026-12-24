// The Christmas tree, its lights, the ornaments and the star.
import * as THREE from 'three';
import { Builder, rand, sculpt, cone, smin } from '../../js/kit.js';
import { U, TREE, paint, lamps } from './light.js';

const TAU = Math.PI * 2, rnd = rand(2412), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TOP = 1.74, LOW = .30, radius = y => .035 + .45 * Math.pow(Math.max(0, (TOP - y) / (TOP - LOW)), .86);
/** Fir needles along a stem, one thin triangle each. The colour's alpha stays 0: they only take light. */
export class Needles {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  stem(pts, per, len, shade = () => 1) {
    const curve = new THREE.CatmullRomCurve3(pts), L = curve.getLength(), n = Math.max(4, L * per | 0), a = V(), t = V(), s = V(), o = V(), side = V(), col = new THREE.Color();
    for (let k = 0; k < n; k++) { const u = (k + rnd()) / n; curve.getPoint(u, a); curve.getTangent(u, t); s.set(rnd() - .5, (rnd() - .42) * .8, rnd() - .5).addScaledVector(t, -s.dot(t)).normalize(); o.copy(s).addScaledVector(t, .75).normalize(); side.crossVectors(o, s).normalize(); const l = len * (.7 + rnd() * .5) * (u > .9 ? .8 : 1), w = .0019, b = this.p.length / 3, q = shade(a, u);
      this.p.push(a.x - side.x * w, a.y - side.y * w, a.z - side.z * w, a.x + side.x * w, a.y + side.y * w, a.z + side.z * w, a.x + o.x * l, a.y + o.y * l, a.z + o.z * l); s.addScaledVector(t, .4).y += .35; s.normalize();
      col.setHSL(.36 + rnd() * .05, .52, .13 + .09 * rnd()).multiplyScalar(q); for (let j = 0; j < 3; j++) { this.n.push(s.x, s.y, s.z); const e = j === 2 ? 1.5 : .75; this.c.push(col.r * e, col.g * e, col.b * e, 0); } this.i.push(b, b + 1, b + 2); } return this;
  }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); return new THREE.Mesh(g, paint({ side: THREE.DoubleSide, fuzz: .5 })); }
}

/** A picture of one fir twig, growing upwards: a stem and a few hundred needles. */
function twigTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'); g.lineCap = 'round'; g.strokeStyle = '#3d2a18'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 512); g.lineTo(64, 40); g.stroke();
  for (let i = 0; i < 300; i++) { const u = i / 300, y = 508 - u * 470, s = i % 2 ? 1 : -1, l = 52 * (u > .82 ? 1 - (u - .82) * 2.6 : 1) * (.8 + rnd() * .3), a = .95 - .55 * Math.max(0, u - .6) + (rnd() - .5) * .3, q = i % 5 === 0 ? .45 : 1; g.strokeStyle = `hsl(${128 + rnd() * 24},${42 + rnd() * 16}%,${20 + rnd() * 17}%)`; g.lineWidth = 4.6; g.beginPath(); g.moveTo(64, y); g.lineTo(64 + s * Math.sin(a) * l * q, y - Math.cos(a) * l); g.stroke(); }
  const d = g.getImageData(0, 0, 128, 512), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = 34; p[i + 1] = 74; p[i + 2] = 44; p[i + 3] = 0; } // no dark fringe in the distance
  const t = new THREE.DataTexture(p, 128, 512); t.flipY = true; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Twigs as crossed cards that follow a bent line. */
class Twigs {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  add(pts, w, shade) { const t = V(), side = V(), up = V(), out = V(), roll = rnd() * .7 - .35; for (const turn of [0, Math.PI / 2]) { const b = this.p.length / 3, m = pts.length; pts.forEach((q, k) => { t.subVectors(pts[Math.min(m - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize(); side.crossVectors(t, UP).normalize(); up.crossVectors(side, t); out.copy(side).multiplyScalar(Math.cos(turn + roll)).addScaledVector(up, Math.sin(turn + roll)); const s = shade(q), n = V(q.x, 0, q.z).normalize().multiplyScalar(.75).addScaledVector(up, .55).normalize(); for (const e of [-1, 1]) { this.p.push(q.x + out.x * w * e, q.y + out.y * w * e, q.z + out.z * w * e); this.n.push(n.x, n.y, n.z); this.u.push(e * .5 + .5, k / (m - 1)); this.c.push(s, s, s, 0); } if (k) this.i.push(b + k * 2 - 2, b + k * 2 - 1, b + k * 2, b + k * 2, b + k * 2 - 1, b + k * 2 + 1); }); } }
  mesh() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['aCol', this.c, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return new THREE.Mesh(g, paint({ map: twigTexture(), leaf: true, k: 1.25, fuzz: .5, side: THREE.DoubleSide })); }
}
const UP = new THREE.Vector3(0, 1, 0);

export function buildTree(scene) {
  const g = new THREE.Group(); g.position.copy(TREE); scene.add(g); const N = new Twigs(), wood = new Builder(), count = 270;
  const shade = p => .22 + 1.0 * Math.pow(Math.min(1.05, Math.hypot(p.x, p.z) / radius(p.y)), 1.6);
  for (let i = 0; i < count; i++) {
    const f = i / count, y = LOW + .02 + (TOP - LOW - .12) * (1 - Math.pow(1 - f, .72)), R = radius(y) * (.88 + rnd() * .2), a = i * 2.39996 + rnd() * .3, x = Math.cos(a), z = Math.sin(a), droop = .09 + .09 * (1 - f);
    const at = u => V(x * R * u, y + .05 * (1 - f) + .03 * u - droop * u * u * (1 - .3 * f) + .035 * u ** 4, z * R * u); N.add([.25, .55, .8, 1.04].map(at), .034, shade);
    const twigs = R > .3 ? 7 : R > .16 ? 5 : 4; for (let k = 0; k < twigs; k++) { const u = .36 + .56 * (k + rnd() * .5) / twigs, s = k % 2 ? 1 : -1, b = at(u), l = Math.max(.07, R * .40 * (1.2 - u)), q = a + s * (.62 + rnd() * .3); N.add([b, V(b.x + Math.cos(q) * l * .55, b.y + .004, b.z + Math.sin(q) * l * .55), V(b.x + Math.cos(q + s * -.12) * l, b.y - .010 - .1 * l, b.z + Math.sin(q + s * -.12) * l)], .030, shade); }
  }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = TOP - .16 + i * .012; N.add([V(0, y, 0), V(Math.cos(a) * .035, y + .04, Math.sin(a) * .035), V(Math.cos(a) * .05, y + .09, Math.sin(a) * .05)], .022, () => .95); }
  wood.cyl(.006, .034, TOP - .12, '#1d2a12', { at: [0, (TOP - .12) / 2 + .1, 0] }, 8).cyl(.15, .12, .2, '#8a1c1c', { at: [0, .1, 0] }, 24).torus(.15, .012, '#d9a441', { at: [0, .195, 0], rot: [Math.PI / 2, 0, 0], glow: -.6 }, 28, 8).cyl(.145, .145, .01, '#2a1a10', { at: [0, .19, 0] }, 20);
  wood.add(new THREE.CylinderGeometry(.02, .20, TOP - LOW - .36, 18, 10), '#0a2412', { at: [0, (TOP + LOW) / 2 - .13, 0] });
  const beads = 170; for (let i = 0; i < beads; i++) { const f = i / beads, y = LOW + .10 + 1.22 * f, a = f * TAU * 5.2, sag = .018 * Math.sin(f * TAU * 26), r = radius(y) * .97; wood.ball(.0065, '#b3131f', { at: [Math.cos(a) * r, y + sag, Math.sin(a) * r], glow: -.55 }, 7, 5); }
  const needles = N.mesh(), trunk = new THREE.Mesh(wood.geometry(), paint()); g.add(needles, trunk);
  const list = [], pal = ['#ffb545', '#ffb545', '#ffc468', '#ff4a34', '#4fd06a', '#4f9bff', '#ffb545']; for (let i = 0; i < 130; i++) { const y = LOW + .03 + (TOP - LOW - .12) * (1 - Math.pow(1 - (i + .5) / 130, .72)), a = i * 2.39996 * 1.618, r = radius(y) * (.88 + rnd() * .16); list.push({ p: [Math.cos(a) * r, y - .01, Math.sin(a) * r], c: pal[i % 7], s: .032 + rnd() * .012, k: (i * 0.618) % 1 }); }
  g.add(lamps(list, 'on=smoothstep(aK.z*.92,aK.z*.92+.08,uTree)*(.72+.2*sin(uTime*(1.+aK.y*2.)+aK.y*40.)+uParty*.35*sin(uTime*5.+aK.y*50.)+uBeat*.3);'));
  g.add(lamps([{ p: [0, TOP + .09, 0], c: '#ffb040', s: .34 }], 'on=smoothstep(.8,1.,uTree)*(.42+.05*sin(uTime*2.)+uBeat*.1);')); return { g, needles, trunk };
}

// ---------- ornaments: each hangs from its own origin ----------
const star5 = (R, r, n = 5) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + Math.PI / 2, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s.closePath(); return s; };
const solid = (shape, d, b) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -d / 2);
const heart = k => { const s = new THREE.Shape(); s.moveTo(0, -k); s.bezierCurveTo(-k * .5, -k * .5, -k * 1.1, -k * .1, -k * .95, k * .45); s.bezierCurveTo(-k * .8, k * .95, -k * .2, k * .9, 0, k * .45); s.bezierCurveTo(k * .2, k * .9, k * .8, k * .95, k * .95, k * .45); s.bezierCurveTo(k * 1.1, -k * .1, k * .5, -k * .5, 0, -k); return s; };
const loop = b => b.torus(.007, .0013, '#d9b45a', { at: [0, -.006, 0], glow: -.6 }, 12, 5).cyl(.0085, .0095, .012, '#d9a441', { at: [0, -.018, 0], glow: -.8 }, 12);
const ball = (c, fn) => { const b = loop(new Builder()); b.ball(.034, c, { at: [0, -.055, 0], glow: -.8, paint: fn }, 32, 22); return b; };
const C = c => new THREE.Color(c);
const make = {
  red: () => ball('#c40f1c'), gold: () => ball('#e09a26'),
  green: () => ball('#0c6b3c', (v, n, c) => { const y = v.y / .034, a = Math.atan2(v.z, v.x); if (Math.abs(y) < .09 || Math.abs(Math.abs(y) - .42 - .09 * Math.sin(a * 8)) < .06) { c.set('#f3ead6'); return -.35; } return -.8; }),
  blue: () => { const b = loop(new Builder()), p = [[0, -.115], [.004, -.105], [.010, -.09], [.024, -.072], [.029, -.055], [.024, -.036], [.010, -.024], [.004, -.02]].map(q => new THREE.Vector2(...q)); return b.add(new THREE.LatheGeometry(new THREE.SplineCurve(p).getPoints(26), 28), '#2a63b8', { glow: -.85, paint: (v, n, c) => { if (Math.sin(Math.atan2(v.z, v.x) * 6 + v.y * 90) > .72) c.set('#dfe9f7'); } }); },
  bell: () => { const b = loop(new Builder()), p = [[.001, -.022], [.012, -.026], [.019, -.040], [.022, -.060], [.029, -.074], [.034, -.080], [.031, -.081], [.018, -.06], [.001, -.03]].map(q => new THREE.Vector2(...q)); return b.add(new THREE.LatheGeometry(p, 28), '#e3a83c', { glow: -.85 }).ball(.008, '#b87a22', { at: [0, -.082, 0], glow: -.7 }).torus(.022, .003, '#c4161c', { at: [0, -.03, 0], rot: [Math.PI / 2, 0, 0], scale: [.7, .7, 1] }); },
  heart: () => { const b = new Builder().torus(.010, .0012, '#f3ead6', { at: [0, -.009, 0] }, 12, 5); b.add(solid(heart(.034), .008, .006), '#b51a22', { at: [0, -.048, 0] }); for (let i = 0; i < 26; i++) { const q = heart(.026).getPoint(i / 26); b.ball(.0016, '#fff6e2', { at: [q.x, q.y - .048, .0105] }, 5, 4).ball(.0016, '#fff6e2', { at: [q.x, q.y - .048, -.0105] }, 5, 4); } return b; },
  straw: () => { const b = new Builder().torus(.008, .001, '#c4161c', { at: [0, -.007, 0] }, 12, 5); for (let i = 0; i < 8; i++) for (const k of [-1, 0, 1]) { const a = i / 8 * Math.PI + k * .09; b.cyl(.0014, .0014, .088 - Math.abs(k) * .012, k ? '#d8b468' : '#edcf8a', { at: [0, -.058, (i % 4 - 1.5) * .0016], rot: [0, 0, a] }, 5); } return b.torus(.010, .0022, '#c4161c', { at: [0, -.058, 0] }, 16, 6); },
  mitten: () => { const f = (x, y, z) => smin(cone(x, y, z, [0, -.045, 0], [0, -.070, 0], .017, .019), cone(x, y, z, [.012, -.048, 0], [.030, -.062, 0], .007, .008), .012) + Math.abs(z) * .45, b = new Builder().torus(.009, .0012, '#f3ead6', { at: [0, -.008, 0] }, 12, 5); return b.add(sculpt(f, [-.032, -.1, -.03], [.045, -.012, .03], .0035), '#2b6f86', { paint: (v, n, c) => { const q = Math.round(v.y / .0065); if (v.x < .02 && q % 3 === 0 && Math.sin(v.x * 700 + q) > 0) c.set('#f3ead6'); } }).add(new THREE.CapsuleGeometry(.0085, .026, 4, 10), '#f3ead6', { at: [0, -.026, 0], rot: [0, 0, Math.PI / 2] }); },
  cane: () => { const b = new Builder(); return b.tube([[.0, -.105, 0], [0, -.07, 0], [0, -.03, 0], [.004, -.012, 0], [.017, -.003, 0], [.030, -.011, 0], [.033, -.026, 0]], .0062, '#fbf6ee', { glow: -.4, paint: (v, n, c) => { if (Math.sin(v.y * 330 + Math.atan2(n.z, n.x) + (v.x > .02 ? 2 : 0)) > .1) c.set('#cf1020'); return -.4; } }, 70, 10); },
  snowman: () => { const b = new Builder().torus(.007, .0012, '#f3ead6', { at: [0, -.006, 0] }, 12, 5); b.cyl(.011, .011, .014, '#22252c', { at: [0, -.018, 0] }, 14).cyl(.018, .018, .003, '#22252c', { at: [0, -.026, 0] }, 16).ball(.017, '#f4f4f2', { at: [0, -.041, 0] }).ball(.026, '#f4f4f2', { at: [0, -.076, 0] }).add(new THREE.ConeGeometry(.0035, .016, 8), '#e8741e', { at: [0, -.041, .022], rot: [Math.PI / 2, 0, 0] }).torus(.0135, .0045, '#1f7a4d', { at: [0, -.055, 0], rot: [Math.PI / 2, 0, 0] }, 20, 7).cyl(.0045, .005, .024, '#1f7a4d', { at: [.008, -.066, .0215], rot: [-.25, 0, .15] }, 7); for (const s of [-1, 1]) b.ball(.0024, '#15161a', { at: [s * .006, -.036, .0155] }, 7, 5); for (const y of [-.07, -.08]) b.ball(.0024, '#15161a', { at: [0, y, .0258] }, 7, 5); return b; },
  gnome: () => gnome(new Builder().push(0, -.105, 0, 0, 0, 0, .105), '#b51a22').pop(),
  cookie: () => { const b = new Builder().torus(.008, .0012, '#c4161c', { at: [0, -.007, 0] }, 12, 5); return person(b.push(0, -.052, 0, 0, 0, 0, .046)).pop(); },
};
/** A little Finnish tonttu, one unit tall. */
export function gnome(b, hat = '#b51a22', coat = '#6d7480') { return b.add(new THREE.SphereGeometry(.24, 20, 14), coat, { at: [0, .2, 0], scale: [1, .95, .9] }).ball(.045, '#e9a27f', { at: [0, .43, .2] }, 12, 9).add(new THREE.SphereGeometry(.17, 18, 12), '#f1ece2', { at: [0, .27, .11], scale: [1, 1.25, .7] }).add(new THREE.ConeGeometry(.22, .62, 20), hat, { at: [0, .69, 0] }).torus(.2, .04, '#f1ece2', { at: [0, .42, 0], rot: [Math.PI / 2, 0, 0] }, 24, 8).ball(.045, '#f1ece2', { at: [0, .985, 0] }, 10, 8).ball(.08, '#3c2a20', { at: [-.12, .03, .1] }, 10, 8).ball(.08, '#3c2a20', { at: [.12, .03, .1] }, 10, 8); }
/** A gingerbread person about two units tall, iced on both sides. */
function person(b) { const f = (x, y, z) => { let d = Math.hypot(x, y - .58) - .33; d = smin(d, cone(x, y, 0, [0, .25, 0], [0, -.2, 0], .2, .25), .15); for (const s of [-1, 1]) { d = smin(d, cone(x, y, 0, [s * .1, .12, 0], [s * .55, .16, 0], .14, .13), .1); d = smin(d, cone(x, y, 0, [s * .13, -.3, 0], [s * .28, -.8, 0], .16, .15), .1); } return Math.max(d, Math.abs(z) - .1) + .02; };
  b.add(sculpt(f, [-.85, -1.1, -.2], [.85, 1.05, .2], .055), '#a55f28', { paint: (v, n, c) => { const e = f(v.x, v.y, 0); if (Math.abs(n.z) < .5) c.multiplyScalar(.75); else c.multiplyScalar(.92 + .16 * Math.min(1, -e * 6)); } });
  for (const z of [.1, -.1]) { for (const s of [-1, 1]) b.ball(.045, '#fff6e6', { at: [s * .11, .65, z] }, 8, 6); for (let i = 0; i < 7; i++) { const a = -Math.PI * (.2 + .6 * i / 6); b.ball(.024, '#fff6e6', { at: [Math.cos(a) * .15, .56 + Math.sin(a) * .13, z] }, 6, 5); } for (const y of [.1, -.08]) b.ball(.055, '#c4161c', { at: [0, y, z] }, 8, 6); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { b.ball(.022, '#fff6e6', { at: [s * (.5 + (i % 2) * .05), .07 + i * .045, z] }, 6, 5); b.ball(.022, '#fff6e6', { at: [s * (.27 + (i - 2) * .05), -.66 - (i % 2) * .05, z] }, 6, 5); } } return b; }
export const cookieGeometry = () => person(new Builder().push(0, 0, 0, 0, 0, 0, .046)).pop().geometry();
export const ORNAMENTS = Object.keys(make); let itemPaint;
export const ornament = name => new THREE.Mesh(make[name]().geometry(), itemPaint ||= paint({ fuzz: .3 }));
export function buildStar() {
  const b = new Builder(), s = new THREE.BufferGeometry(), P = [], I = [], R = .085, r = .036; for (const z of [.026, -.026]) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = (i + 1) / 10 * TAU + Math.PI / 2, k = i % 2 ? r : R, l = i % 2 ? R : r, n = P.length / 3; P.push(0, 0, z, Math.cos(a) * k, Math.sin(a) * k, 0, Math.cos(q) * l, Math.sin(q) * l, 0); z > 0 ? I.push(n, n + 1, n + 2) : I.push(n, n + 2, n + 1); }
  s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setIndex(I); s.computeVertexNormals(); b.add(s, '#f2b436', { at: [0, .085, 0], glow: -.9 }).cyl(.010, .016, .05, '#d9a441', { at: [0, .005, 0], glow: -.8 }, 12); const glow = { value: 0 };
  const m = new THREE.Mesh(b.geometry(), paint({ extra: { uGlow: glow }, head: 'uniform float uGlow;', cut: 'glow=uGlow*.45; base=mix(base,vec3(1.,.58,.14),uGlow*.6);' })); m.glow = glow; return m;
}
