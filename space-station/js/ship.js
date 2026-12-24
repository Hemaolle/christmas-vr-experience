// The Long Winter: a hauler 580 metres long. The nose is at z = 0 and the hull runs back along -z.
import * as THREE from 'three';
import { rand } from '../../js/kit.js';
import { U, H, S, Shape, solid, lamps, lettering, beam, cone } from './light.js';

const HULL = '#c9c0ae', DARK = '#6d6a66', RED = '#8c2a1e', DEEP = '#3b3c40';
// half width, half belly, belly height, lower shoulder, upper shoulder, half roof, roof height
const RINGS = [[-580, 48, 28, 102, 116, 144, 26, 158], [-540, 66, 32, 96, 117, 148, 36, 165], [-330, 72, 34, 94, 118, 148, 40, 168], [-150, 72, 34, 94, 118, 148, 40, 168], [-104, 66, 33, 95, 118, 147, 36, 164], [-72, 60, 31, 97, 118, 145, 32, 160]];
const ring = ([z, w, b, bot, y1, y2, t, top], g = 0) => [[b + g, bot - g, z], [w + g, y1, z], [w + g, y2, z], [t + g, top + g, z], [-t - g, top + g, z], [-w - g, y2, z], [-w - g, y1, z], [-b - g, bot - g, z]];
const at = z => { let i = 0; while (i < RINGS.length - 2 && z > RINGS[i + 1][0]) i++; const a = RINGS[i], b = RINGS[i + 1], k = (z - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * k); };
const BAY = { x: 17, z0: S.bay - 34, z1: S.bay + 34 };

export function buildShip() {
  const g = new THREE.Group(), r = rand(41), b = new Shape(), pick = (...a) => a[r() * a.length | 0];
  b.loft(RINGS.map(q => ring(q)), HULL, (i, k) => i === 7 ? (k === 2 ? { skip: 1 } : { col: DARK }) : i === 1 || i === 5 ? { win: k === 2 ? 0 : .5 } : i === 3 ? { col: DARK } : i < 0 ? { col: DEEP, win: k ? 0 : .0 } : {});
  // the belly, with a hole for the bay
  const y = 94, flat = (x0, x1, z0, z1, c = DARK) => b.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c, { max: 14 });
  flat(-34, -BAY.x, -330, -150); flat(BAY.x, 34, -330, -150); flat(-BAY.x, BAY.x, -330, BAY.z0); flat(-BAY.x, BAY.x, BAY.z1, -150);
  { const X = BAY.x, a = BAY.z0, e = BAY.z1, t = 134, o = { win: .4, glow: .08 }, c = '#c98f58'; b.quad([-X, y, e], [-X, y, a], [-X, t, a], [-X, t, e], c, o); b.quad([X, y, a], [X, y, e], [X, t, e], [X, t, a], c, o); b.quad([-X, y, a], [X, y, a], [X, t, a], [-X, t, a], c, o); b.quad([X, y, e], [-X, y, e], [-X, t, e], [X, t, e], c, o); b.quad([-X, t, a], [X, t, a], [X, t, e], [-X, t, e], '#ffd9a0', { glow: .55 });
    for (let i = 0; i < 6; i++) b.box(0, 128, a + 6 + i * 11.2, X * 2, 3, 2, DEEP); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(s * (X - 2), 98 + i * 6.5, (a + e) / 2, 4, .8, 66, '#70503a'); for (const s of [-1, 1]) b.box(s * (X + 1), y - 1.6, (a + e) / 2, 2, 1.6, 72, '#d9a21b').box(0, y - 1.6, s > 0 ? e + 1 : a - 1, 36, 1.6, 2, '#d9a21b'); }
  // ribs, belts and the red band
  for (let z = -556; z < -80; z += 34) { const w = z % 68 === 12 ? 6 : 3.4; if (z > BAY.z0 - 8 && z < BAY.z1 + 8) { const q0 = ring(at(z), 2), q1 = ring(at(z + w), 2); b.loft([q0, q1], HULL, i => i === 7 ? { skip: 1 } : i < 0 ? { skip: 1 } : {}, false); } else b.loft([ring(at(z), 2), ring(at(z + w), 2)], pick(HULL, HULL, DARK)); }
  b.loft([ring(at(-128), 1.1), ring(at(-108), 1.1)], RED); b.loft([ring(at(-500), 1.1), ring(at(-470), 1.1)], RED);
  // galleries full of windows, along the upper and lower shoulders
  for (const s of [-1, 1]) for (let z = -540; z < -110; z += 34) { const q = at(z + 18), w = q[1]; if (!(z > -330 && z < -170)) b.box(s * (w + .6), 126, z + 18, 4, 9, 27, '#a59d8d', { win: 1.1 }); b.box(s * (q[1] + q[6]) / 2, 153, z + 18, 12, 6, 24, '#a59d8d', { win: 1 }); b.box(s * ((q[1] + q[2]) / 2 + 1), 105.5, z + 18, 9, 5, 26, DARK, { win: 1.2 }); }
  // the two prongs of the bow, with the bridge between them
  for (const s of [-1, 1]) { const p = (z, x, w, bot, top, c) => [[s * x + w * .55, bot, z], [s * x + w, bot + c, z], [s * x + w, top - c, z], [s * x + w * .5, top, z], [s * x - w * .5, top, z], [s * x - w, top - c, z], [s * x - w, bot + c, z], [s * x - w * .55, bot, z]];
    b.loft([p(-112, 38, 25, 96, 160, 17), p(-70, 37, 23, 97, 158, 16), p(-26, 33, 17, 101, 146, 12), p(-6, 31, 12, 107, 136, 9), p(0, 31, 9, 111, 131, 7)], HULL, (i, k) => i < 0 ? { col: DEEP } : k === 3 ? { col: RED } : i === 7 ? { col: DARK } : i === 1 || i === 5 ? { win: k === 1 ? .8 : 0 } : {});
    b.box(s * 31, 115, .8, 11, 3, 1.6, '#fff1d2', { glow: .9 }).box(s * 31, 124, .8, 11, 3, 1.6, '#fff1d2', { glow: .9 });
    for (let i = 0; i < 4; i++) b.box(s * 35, 95 + i * .9, -92 + i * 20, 18 - i * 2, 3, 9, pick(DARK, DEEP)); b.tube(s * 12.5, 104, -98, 1.6, 1.6, 70, 2, DEEP); b.tube(s * 13, 112, -98, .9, .9, 78, 2, '#a5702f'); }
  b.box(0, 112, -76, 26, 26, 14, DARK, { win: 0 }); for (let i = 0; i < 4; i++) b.box(0, 114 + i * 6, -68.4, 25, 3, 1.4, '#ffd9a0', { glow: .55 }); b.box(0, 100, -84, 24, 12, 22, DEEP); b.box(0, 99, -71, 9, 9, 2, '#8fd8ff', { glow: .6 });
  // the town on top
  for (const [z, w, h, d] of [[-150, 44, 20, 40], [-196, 60, 11, 46], [-262, 52, 16, 60], [-330, 62, 9, 62], [-402, 46, 18, 54], [-470, 56, 10, 50]]) b.box(0, 166, z, w, h, d, HULL, { win: .8 }).box(0, 166 + h, z - 4, w * .55, 6, d * .6, DARK, { win: 1 }); b.box(0, 190, -148, 70, 6, 12, HULL, { win: 1.2 }); for (const [x, z, h] of [[-9, -168, 14], [12, -268, 18], [-16, -402, 16], [6, -406, 12], [20, -200, 12]]) b.tube(x, 176, z, .8, .3, h + 6, 1, DEEP);
  // engines
  for (const [x, yy, q] of [[-30, 118, 15], [30, 118, 15], [-26, 146, 11], [26, 146, 11], [0, 130, 13]]) { b.tube(x, yy, -604, q * 1.15, q, 34, 2, DARK, { end: { col: '#7fd0ff', glow: .95 } }, 16); b.tube(x, yy, -597, q * 1.25, q * 1.25, 4, 2, RED, {}, 16); }
  // small things everywhere: the belly gets the most because you stand right under it
  for (let i = 0; i < 520; i++) { const z = -570 + r() * 490, q = at(z), x = (r() * 2 - 1) * (q[2] - 3), d = 2 + r() * 9, w = 1 + r() * 5; if (Math.abs(x) < BAY.x + 5 && z > BAY.z0 - 9 && z < BAY.z1 + 9) continue; if (z > -205 && Math.abs(x) < 9.5 + w / 2) continue; const h = .5 + r() * r() * 3.2; b.box(x, q[3] - h, z, w, h + .3, d, pick(DARK, DARK, DEEP, '#8b8478', '#7a4b2c'), { skip: 't' }); }
  for (const x of [-27, -24.6, 24.6, 27, -11, 11]) { b.tube(x, 92.6, -560, .55, .55, 230, 2, pick(DEEP, '#8a5a2c'), { cap: false }, 7); if (Math.abs(x) > 20) b.tube(x, 92.6, -330, .55, .55, 180, 2, pick(DEEP, '#8a5a2c'), { cap: false }, 7); }
  for (let i = 0; i < 700; i++) { const z = -560 + r() * 470, q = at(z), s = r() < .5 ? -1 : 1, k = r(), top = r() < .5, d = 2 + r() * 12, h = .8 + r() * 3; if (top) { const x = s * (q[6] + (q[1] - q[6]) * k), yy = q[7] + (q[5] - q[7]) * k; b.box(x, yy - 1.5, z, 2 + r() * 5, h + 1.5, d, pick(HULL, DARK, DEEP)); } else { const x = s * (q[2] + (q[1] - q[2]) * k), yy = q[3] + (q[4] - q[3]) * k; b.box(x, yy - 1, z, 1.5 + r() * 3, 2 + h * .6, d, pick(HULL, DARK, DEEP, '#7a4b2c')); } }
  const hull = b.mesh(solid()); g.add(hull);
  // bay doors
  g.doors = [-1, 1].map(s => { const d = new Shape(); d.box(s * BAY.x / 2, y - 1, S.bay, BAY.x, 1.6, 68, '#8b8478', { max: 12 }); for (let i = 0; i < 5; i++) d.box(s * BAY.x / 2, y - 2, S.bay - 28 + i * 14, BAY.x - 2, 1, 3, DEEP); d.box(s * .8, y - 2.2, S.bay, 1.4, 1.2, 68, '#d9a21b'); const m = d.mesh(solid()); g.add(m); return m; });
  // the name, one letter at a time overhead, and along both sides
  [...'LONG WINTER'].forEach((c, i) => { if (c === ' ') return; const z = -84 - i * 11.2, h = 4.7, q = new Shape(); q.quad([-h, 93.3, z - h], [h, 93.3, z - h], [h, 93.3, z + h], [-h, 93.3, z + h], '#f1e6cf', { tex: 1, glow: .16, max: 20 }); g.add(q.mesh(solid({ decal: lettering(c, 256, 256, 'bold 250px "Arial Narrow", Impact, sans-serif') }))); });
  { const t = lettering('LONG WINTER', 1024, 128, 'bold 122px "Arial Narrow", Impact, sans-serif'); for (const s of [-1, 1]) { const x = s * 72.7, q = new Shape(); q.quad([x, 122, s > 0 ? -166 : -322], [x, 122, s > 0 ? -322 : -166], [x, 143, s > 0 ? -322 : -166], [x, 143, s > 0 ? -166 : -322], RED, { tex: 1 }); g.add(q.mesh(solid({ decal: t }))); } }
  // lights
  const L = []; for (const s of [-1, 1]) { L.push({ p: [s * 31, 116, 3], c: '#ffe9c0', s: 10, k: 1 }, { p: [s * 31, 125, 3], c: '#ffe9c0', s: 8, k: 1 }, { p: [s * 73, 133, -140], c: s < 0 ? '#ff4030' : '#3cff8a', s: 3.2 }, { p: [s * 73, 133, -520], c: s < 0 ? '#ff4030' : '#3cff8a', s: 3.2 }); for (let i = 0; i < 27; i++) L.push({ p: [s * 32.5, 92.4, -106 - i * 17], c: '#ffd9a0', s: .8, k: 3, ph: i / 27 }); for (let i = 0; i < 9; i++) L.push({ p: [s * 20.5, 92, BAY.z0 + i * 8.5], c: '#ff5a30', s: .7, k: 2, ph: i / 9 }); }
  for (const [x, yy, z] of [[-9, 197, -168], [12, 201, -268], [-16, 199, -402], [0, 99, -72]]) L.push({ p: [x, yy, z], c: '#ff3a28', s: 2, k: 2, ph: 0 }); for (const [x, yy, q] of [[-30, 118, 15], [30, 118, 15], [-26, 146, 11], [26, 146, 11], [0, 130, 13]]) L.push({ p: [x, yy, -608], c: '#6cc4ff', s: q * 1.9 });
  g.lamps = lamps(L, 'if(key==1.) on=uBeam*(.8+uHail*1.6); else if(key==2.) on=pow(.5+.5*sin(uTime*2.6-ph*6.28),8.); else if(key==3.) on=.35+.65*pow(.5+.5*sin(uTime*1.6+ph*25.),6.);'); g.add(g.lamps);
  // landing jets under the belly, headlight beams, and the shaft of light that falls from the open bay
  const jets = new Shape(), glow = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * 26, z = -90 - i * 190; jets.tube(x, 90.6, z, 5.4, 4.4, 3.6, 1, '#6d6a66', { cap: false }, 14).tube(x, 91.2, z, 4, 4, .5, 1, '#8fdcff', { glow: .35 }, 14); const j = beam(cone(3.8, 7.5, 46, 14), '#4fb4ff', 'k=uJet*2.4*pow(1.-vT,2.2)*(.85+.15*sin(uTime*41.+vP.x+vP.z));'); j.position.set(x, 91, z); g.add(j); glow.push({ p: [x, 89, z], c: '#7fd0ff', s: 9 }); } g.add(jets.mesh(solid()), lamps(glow, 'on=uJet;'));
  for (const s of [-1, 1]) { const m = beam(cone(3, 34, 330, 20), '#ffe6bd', 'k=uBeam*.30*pow(1.-vT,1.6)*(1.+uHail)*smoothstep(MOUTH-30.,MOUTH+40.,vP.z);'); m.position.set(s * 31, 121, 2); m.rotation.set(-Math.PI / 2 + .15, 0, 0); g.add(m); }
  { const c = cone(17, 40, 92, 4), m = beam(c.rotateY(Math.PI / 4), '#ffb868', 'k=uBay*.34*pow(1.-vT,1.1);'); m.scale.set(1.2, 1, 2.6); m.position.set(0, 94, S.bay); g.add(m); }
  /** Moves the bow to a place, rolled about her long axis, and tells the light where it is. */
  g.place = (x, yy, z, roll = 0) => { g.position.set(x + H.axis * Math.sin(roll), yy + H.axis * (1 - Math.cos(roll)), z); g.rotation.z = roll; U.uShip.value.set(x, 0, z); }; g.open = k => { g.doors.forEach((m, i) => { m.position.x = (i ? 1 : -1) * 17.5 * k; m.position.y = -1.4 * Math.min(1, k * 6); }); };
  g.tris = b.i.length / 3; return g;
}
/** A plain outline of the ship for the console's model: only the big shapes. */
export function smallShip() { const b = new Shape(); b.max = 999; b.loft(RINGS.map(q => ring(q)), HULL); for (const s of [-1, 1]) { const p = (z, x, w, bot, top) => [[s * x + w * .55, bot, z], [s * x + w, bot + 9, z], [s * x + w, top - 9, z], [s * x + w * .5, top, z], [s * x - w * .5, top, z], [s * x - w, top - 9, z], [s * x - w, bot + 9, z], [s * x - w * .55, bot, z]]; b.loft([p(-72, 37, 23, 97, 158), p(-26, 33, 17, 101, 146), p(0, 31, 9, 108, 133)], HULL); } b.box(0, 166, -300, 50, 14, 360, HULL); b.box(0, 184, -150, 60, 8, 14, HULL); return b.geometry(); }
