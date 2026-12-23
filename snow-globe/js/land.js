// The shape of the valley, in metres. Everything here is written once and drawn at three sizes.
import * as THREE from 'three';

export const R = 27, K = 60;                                // valley radius, and how much bigger each world is than the one inside it
export const GLOBE = new THREE.Vector3(0, .95, 0);         // where the little valley's ground sits, on the stump in the square
export const GLASS = { r: .466, y: .12 };                   // the glass ball, measured from GLOBE
export const TREE = { x: -6, z: -13, h: 14 }, CRAG = { x: -19, z: -5, r: 6.5, h: 7.5 }, POND = { x: -12.5, z: 9, r: 5, y: -.12 }, SLEIGH = { x: 4, z: 13 }, RIVER = { w: 1.9, y: -.55 };
export const HOMES = [
  { x: 5.2, z: -8.2, yaw: -.45, c: '#c98f2e' }, { x: 1.6, z: -18, yaw: 0, c: '#a83e33' }, { x: -14, z: -15.5, yaw: .7, c: '#33717a' }, { x: 7.2, z: 5.2, yaw: -1.5, c: '#d8bf97' },
  { x: -4.6, z: 16.5, yaw: 2.9, c: '#bb6a68' }, { x: -9.4, z: -3, yaw: 1.4, c: '#6d8c5b' }, { x: 19, z: -5.5, yaw: -1.3, c: '#46689a' }];
export const LAMPS = [[2.9, -1.9], [-2.9, 1.7], [-2.3, -2.6], [2.5, 2.7], [-3.4, -8.4], [2.2, -11], [-1.4, 7.6], [2.7, 8.4], [15.4, -2.4], [-6.6, 5]], BENCHES = [[-3.3, -.6, 1.3], [-1.4, 3.3, 2.7], [3.3, .5, -1.5]];
export const riverX = z => 12 + 2.2 * Math.sin(z * .16);
export const riverSide = (x, z) => (x - riverX(z)) / Math.sqrt(1 + (.352 * Math.cos(z * .16)) ** 2); // signed distance from the middle of the river
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function random(seed) { return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const roll = (x, z) => .55 * Math.sin(x * .31 + 1.3) * Math.cos(z * .27) + .28 * Math.sin(x * .67 + z * .53) + .1 * Math.sin(z * 1.3 - x * .9);
function rough(x, z) {
  const r = Math.hypot(x, z), dr = Math.abs(riverSide(x, z)), calm = ss(2.2, 6.5, dr);
  let h = roll(x, z) * .55 * ss(3, 9, r) * calm + ss(18, R, r) * (.9 + roll(x * .7, z * .7 + 4)) * calm;
  const c = Math.hypot(x - CRAG.x, z - CRAG.z), edge = CRAG.r * (1 + .14 * Math.sin(Math.atan2(z - CRAG.z, x - CRAG.x) * 5 + 1)); if (c < edge) h += CRAG.h * (.55 * ss(edge, edge * .62, c) + .45 * ss(edge * .62, edge * .26, c));
  return h;
}
const flats = [...HOMES.map(h => ({ x: h.x, z: h.z, r: 3 })), { ...SLEIGH, r: 3 }, { ...TREE, r: 2.4 }].map(f => ({ ...f, h: rough(f.x, f.z) }));
export function height(x, z) {
  let h = rough(x, z); for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 2.5) h += (f.h - h) * ss(f.r + 2.5, f.r, d); }
  const p = Math.hypot(x - POND.x, z - POND.z); if (p < POND.r + 2.5) h = h * ss(POND.r - .2, POND.r + 2.5, p) + (POND.y - .35) * ss(POND.r + .5, POND.r - .6, p);
  const d = Math.abs(riverSide(x, z)); return h - 1.25 * ss(RIVER.w + .5, RIVER.w - .7, d);
}
/** What a foot or a falling thing meets: ground, ice or water. */
export const surface = (x, z) => Math.max(height(x, z), Math.hypot(x - POND.x, z - POND.z) < POND.r ? POND.y : -9, Math.abs(riverSide(x, z)) < RIVER.w ? RIVER.y : -9);

const paths = [];
const way = (...p) => { const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z))); paths.push(c.getPoints(24)); };
way([1, -1.5], [2.6, -4.5], [4.2, -5.6]); way([1.6, -3], [.6, -9], [1.6, -15.4]); way([-1, -1.6], [-3.6, -6], [-5.4, -10.4]); way([-3.6, -6], [-9, -10], [-12.4, -13.6]); way([-1.6, -.4], [-4, -2], [-6.8, -2.8]);
way([1.6, .8], [3, 3.6], [4.7, 5.1]); way([-.6, 1.6], [-3, 8], [-4.3, 13.8]); way([.8, 1.8], [2.4, 7], [3.6, 10.6]); way([-1.6, 1], [-5, 4.4], [-8.2, 7]); way([1.8, -.6], [6, -1.4], [9, -2]); way([14, -2.6], [16, -3.6], [16.6, -4.6]);
const pathDist = (x, z) => { let m = 9; for (const p of paths) for (const q of p) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };

export const TREES = (() => { const rnd = random(12), out = []; for (let i = 0; i < 1500 && out.length < 74; i++) { const a = rnd() * 6.283, r = 7 + 19 * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r, s = .75 + rnd() * .8, far = (o, d) => Math.hypot(o.x - x, o.z - z) > d;
  if (r > 25.6 || (r < 15 && rnd() < .72) || Math.abs(riverSide(x, z)) < 3.4 || pathDist(x, z) < 1.7 || !HOMES.every(h => far(h, 4.6)) || !far(TREE, 6) || !far(POND, 6.8) || !far(CRAG, 7) || !far(SLEIGH, 4.8) || !out.every(t => far(t, 1.1 + s * .7))) continue; out.push({ x, z, s, k: rnd() }); } return out; })();

/** Colour of the ground and the long afternoon shadows, painted once at the start. */
export function paintGround() {
  const N = 768, c = new OffscreenCanvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), rnd = random(5), mix = (a, b, t) => a + (b - a) * t;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * 2 * R - R, z = (j + .5) / N * 2 * R - R, o = (j * N + i) * 4; if (x * x + z * z > 800) continue;
    let q = [232, 237, 247]; const put = (r, gg, b, t) => { q = [mix(q[0], r, t), mix(q[1], gg, t), mix(q[2], b, t)]; }, n = rnd();
    const wob = .16 * Math.sin(x * 3.1 + z * 1.7) + .1 * Math.sin(z * 5.3); const square = Math.hypot(x, z) + wob; const trod = Math.max(ss(3.1, 2.3, square), ss(.85, .35, pathDist(x, z) + wob)); put(214, 196, 188, .8 * trod); put(168, 146, 140, .22 * n * trod);
    if (Math.hypot(x - CRAG.x, z - CRAG.z) < CRAG.r * 1.2) { const s = Math.hypot(height(x + .15, z) - height(x - .15, z), height(x, z + .15) - height(x, z - .15)) / .3, y = height(x, z); put(126 + 14 * Math.sin(y * 7), 112 + 12 * Math.sin(y * 7), 132, ss(.75, 1.25, s + .2 * n)); }
    const d = Math.abs(riverSide(x, z)); put(120, 104, 100, ss(RIVER.w + .15, RIVER.w - .35, d + wob * .5)); im.data.set([q[0], q[1], q[2], 255], o);
  }
  g.putImageData(im, 0, 0); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  const M = 384, c2 = new OffscreenCanvas(M, M), s = c2.getContext('2d'), k = M / (2 * R); s.fillStyle = '#fff'; s.fillRect(0, 0, M, M); s.setTransform(k, 0, 0, k, M / 2, M / 2);
  const dir = Math.atan2(-.3, .8), blob = (x, z, rx, rz, a, yaw = 0) => { s.save(); s.translate(x, z); s.rotate(yaw); s.scale(rx, rz); const q = s.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(.6, `rgba(0,0,0,${a * .8})`); q.addColorStop(1, 'rgba(0,0,0,0)'); s.fillStyle = q; s.beginPath(); s.arc(0, 0, 1, 0, 7); s.fill(); s.restore(); };
  const long = (x, z, w, len, a = .8) => blob(x + Math.cos(dir) * len * .45, z + Math.sin(dir) * len * .45, len * .6, w, a, dir);
  for (const t of TREES) { long(t.x, t.z, 1 * t.s, 4.6 * t.s); blob(t.x, t.z, 1.3 * t.s, 1.3 * t.s, .5); } long(TREE.x, TREE.z, 3, 14); blob(TREE.x, TREE.z, 3.6, 3.6, .6);
  for (const h of HOMES) { long(h.x, h.z, 2.7, 6.4, .85); blob(h.x, h.z, 3.3, 3.1, .85); } long(0, 0, .8, 2, .8); blob(0, 0, 1.1, 1.1, .8); long(SLEIGH.x, SLEIGH.z, .9, 2.4, .7); long(CRAG.x + 4, CRAG.z - 1.4, 4, 9, .55);
  const shade = new THREE.CanvasTexture(c2); shade.flipY = false; return { map, shade };
}

export function landGeometry() {
  const n = 88, pos = [], uv = [], idx = [], id = new Int32Array((n + 1) ** 2).fill(-1), nor = [], q = new THREE.Vector3();
  const at = (i, j) => { const k = j * (n + 1) + i; if (id[k] >= 0) return id[k]; let x = (i / n * 2 - 1) * (R + .4), z = (j / n * 2 - 1) * (R + .4); const r = Math.hypot(x, z); if (r > R) { x *= R / r; z *= R / r; } pos.push(x, height(x, z), z); uv.push(x / (2 * R) + .5, z / (2 * R) + .5); const e = .2; q.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); nor.push(q.x, q.y, q.z); return id[k] = pos.length / 3 - 1; };
  const cell = 2 * (R + .4) / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n * 2 - 1) * (R + .4), z = ((j + .5) / n * 2 - 1) * (R + .4); if (Math.hypot(x, z) > R + cell * .5) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  const seg = 160; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; pos.push(x, height(x, z), z, x, -1.6, z); uv.push(x / (2 * R) + .5, z / (2 * R) + .5, x / (2 * R) + .5, z / (2 * R) + .5); nor.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 0, Math.sin(a)); if (i < seg) { const k = pos.length / 3 - 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
  return finish(pos, nor, uv, idx);
}
export function riverGeometry() {
  const pos = [], nor = [], uv = [], idx = [], n = 60; for (let i = 0; i <= n; i++) { const z = -24.2 + 48.4 * i / n; for (const s of [-1, 1]) { const x = riverX(z) + s * 2.3; const r = Math.hypot(x, z), k = r > R - .1 ? (R - .1) / r : 1; pos.push(x * k, RIVER.y, z * k); nor.push(0, 1, 0); uv.push(s * .5 + .5, i / n * 3); } if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } return finish(pos, nor, uv, idx);
}
export function pondGeometry() {
  const g = new THREE.CircleGeometry(POND.r + .3, 48).rotateX(-Math.PI / 2), p = g.attributes.position, pos = [], nor = [], uv = [], w = 2 * (POND.r + .3); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + POND.x, POND.y, p.getZ(i) + POND.z); nor.push(0, 1, 0); uv.push(p.getX(i) / w + .5, p.getZ(i) / w + .5); } return finish(pos, nor, uv, [...g.index.array]);
}
function finish(pos, nor, uv, idx) { const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(idx); return g; }

/** Frost ferns that creep up the inside of the glass from its foot. Drawn once. Red: frost, green: the reflection of a window. */
export function frostTexture() {
  const W = 2048, H = 512, c = new OffscreenCanvas(W, H), g = c.getContext('2d'), rnd = random(41); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const fern = (x, y, a, len, w, depth) => { const n = Math.max(4, len / 9 | 0); for (let i = 0; i < n; i++) { const x2 = x + Math.cos(a) * len / n, y2 = y + Math.sin(a) * len / n, k = 1 - i / n; g.strokeStyle = `rgba(${90 + 120 * k | 0},0,0,${.35 + .5 * k})`; g.lineWidth = w * (.35 + .65 * k); for (const o of [0, -W, W]) { g.beginPath(); g.moveTo(x + o, y); g.lineTo(x2 + o, y2); g.stroke(); } if (depth && i) for (const s of [-1, 1]) fern(x2, y2, a + s * (.85 + rnd() * .2), len * .42 * k * (.7 + rnd() * .5), w * .6, depth - 1); x = x2; y = y2; a += (rnd() - .5) * .16; } };
  for (let i = 0; i < 74; i++) { const tall = rnd(); fern(i / 74 * W + rnd() * 20, H, -Math.PI / 2 + (rnd() - .5) * .9, 60 + tall * tall * 170, 3.4, 2); }
  const haze = g.createLinearGradient(0, H, 0, H * .55); haze.addColorStop(0, 'rgba(120,0,0,1)'); haze.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = haze; g.fillRect(0, 0, W, H);
  // four panes of light, bent by the glass, on two sides
  for (const [u, v] of [[.645, .34], [.13, .36]]) for (const i of [0, 1]) for (const j of [0, 1]) { const w = 62, h = 58, x = u * W + i * (w + 9) + j * 7, y = v * H + j * (h + 8) - i * 6; g.fillStyle = `rgba(0,${150 - j * 45},0,1)`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 7, x + w, y - 6); g.lineTo(x + w + 5, y + h - 5); g.quadraticCurveTo(x + w / 2, y + h - 6, x + 5, y + h); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/** Solid things you walk around. */
export const STUMP = { x: 0, z: 0, r: .92 };
export const SOLID = [...HOMES.map(h => ({ x: h.x, z: h.z, r: 2.9 })), STUMP, { ...TREE, r: 1.2 }, { ...SLEIGH, r: 1.5 }, ...TREES.map(t => ({ x: t.x, z: t.z, r: .45 })), ...LAMPS.map(([x, z]) => ({ x, z, r: .15 })), ...BENCHES.map(([x, z]) => ({ x, z, r: .6 }))];
