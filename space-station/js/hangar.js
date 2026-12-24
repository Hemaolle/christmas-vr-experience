// Bay Nine: the hangar, its doors and clamps, the people in it, and the platform you stand on.
import * as THREE from 'three';
import { rand, HASH } from '../../js/kit.js';
import { U, H, S, Shape, solid, mirrorFloor, lamps, veil, lettering, hologram } from './light.js';
import { smallShip } from './ship.js';

const WALL = '#8c949c', RIB = '#a9b0b5', DARK = '#4a5058', DEEP = '#2c3036', AMBER = '#d99a1c', pickR = r => (...a) => a[r() * a.length | 0];
const CLAMPS = [-250, -60, 105];

/** Lines and numbers on the floor. x: 360 m across 1024 px, z: 720 m down 2048 px. */
function floorMarks() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d'), X = x => (x + 180) / 360 * 1024, Z = z => (z + 420) / 720 * 2048, k = 1024 / 360;
  const line = (x0, z0, x1, z1, w, col) => { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); g.moveTo(X(x0), Z(z0)); g.lineTo(X(x1), Z(z1)); g.stroke(); }, A = '#c8901c', W = '#aab4ba';
  for (const s of [-1, 1]) { line(s * 80, -412, s * 80, 215, 1.4, A); line(s * 84, -412, s * 84, 215, .5, A); line(s * 118, -412, s * 118, 290, .5, W); line(s * 142, -412, s * 142, 290, .5, W); for (let z = -400; z < 290; z += 24) line(s * 130, z, s * 130, z + 11, .5, W); }
  line(-80, 215, 80, 215, 1.4, A); g.setLineDash([12, 10]); line(0, -412, 0, -30, .8, A); g.setLineDash([]); for (let z = -400; z < -40; z += 40) for (const s of [-1, 1]) line(0, z + 9, s * 9, z, 1, A);
  g.lineWidth = 3; g.strokeStyle = W; for (const r of [7, 11]) { g.beginPath(); g.arc(X(0), Z(0), r * k, 0, 7); g.stroke(); } g.fillStyle = A; for (let i = -40; i < 40; i++) { g.save(); g.translate(X(i * 4.4), Z(-414)); g.beginPath(); g.moveTo(0, 14); g.lineTo(7, 14); g.lineTo(14, -10); g.lineTo(7, -10); g.fill(); g.restore(); }
  g.fillStyle = W; g.font = 'bold 200px "Arial Narrow", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('9', X(-45), Z(-90)); g.fillText('9', X(45), Z(-90));
  g.font = 'bold 34px "Arial Narrow", sans-serif'; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { g.save(); g.translate(X(s * 100), Z(-370 + i * 72)); g.rotate(s * Math.PI / 2); g.fillText(`${s < 0 ? 'A' : 'B'}${i + 1}`, 0, 0); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
}

export function buildHangar() {
  const g = new THREE.Group(), r = rand(9), pick = pickR(r), b = new Shape(), { x: X, y: Y, mouth: M, back: B, mx, m0, m1 } = H, L = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, B - M, 6, 12).rotateX(-Math.PI / 2), mirrorFloor(floorMarks())); floor.position.set(0, 0, (B + M) / 2); g.add(floor);
  // ceiling, with a square hole for the platform's shaft
  const hole = 5, up = (x0, x1, z0, z1) => b.quad([x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1], DARK); up(-X, X, M, -hole); up(-X, X, hole, B); up(-X, -hole, -hole, hole); up(hole, X, -hole, hole);
  for (let z = -400; z <= 280; z += 40) { if (z === 0) { for (const s of [-1, 1]) b.box(s * 82, Y - 17.5, z, 140, 1.4, 3.4, '#e8f4ff', { win: -1, glow: 1 }); } else b.box(0, Y - 17.5, z, 304, 1.4, 3.4, '#e8f4ff', { win: -1, glow: 1 }); if (z < 280) { b.box(0, Y - 13, z + 20, X * 2, 13, 5, DEEP); b.box(0, Y - 15, z + 20, X * 2, 2, 8, WALL); } }
  for (const x of [-140, -92, -46, 46, 92, 140]) b.box(x, Y - 9, (B + M) / 2, 4, 9, B - M, DEEP); for (const x of [-68, 68]) b.box(x, Y - 19, (B + M) / 2, 3, 3, B - M, AMBER);
  // side walls: ribs, galleries, windows, garages
  for (const s of [-1, 1]) {
    const F = s < 0 ? 'r' : 'l', wall = (y0, y1, z0, z1, col, o) => s < 0 ? b.quad([-X, y0, z1], [-X, y0, z0], [-X, y1, z0], [-X, y1, z1], col, o) : b.quad([X, y0, z0], [X, y0, z1], [X, y1, z1], [X, y1, z0], col, o); wall(0, Y, M, B, WALL);
    for (let z = M + 10; z <= B; z += 40) { const i = Math.round((z - M) / 40); b.box(s * (X - 5), 0, z, 10, Y, 7, RIB); b.box(s * (X - 9), 0, z, 18, 34, 10, RIB); b.box(s * (X - 13), Y - 40, z, 26, 40, 8, RIB); b.box(s * (X - 10.4), 40, z, 1, 150, 2, DEEP); L.push({ p: [s * (X - 11.4), 38, z], c: '#ff5a2c', s: 1.4, k: 2, ph: (i % 8) / 8 });
      if (z > B - 30) continue; const m = z + 20;
      for (let f = 0; f < 6; f++) { const y = 44 + f * 28, kind = r(); if (kind < .62) { b.box(s * (X - 4), y, m, 8, 2, 33, DARK); b.box(s * (X - 1.5), y + 2, m, 3, 11, 31, WALL, { win: .95 }); b.box(s * (X - 7.8), y + 2, m, .4, 1.2, 33, AMBER); if (r() < .5) b.box(s * (X - 5), y + 13, m, 10, 3, 33, DARK); } else if (kind < .8) { for (let q = 0; q < 4; q++) b.tube(s * (X - 3 - q % 2), y + 3 + q * 4, m - 16.5, 1.3, 1.3, 33, 2, pick(DARK, RIB, '#8a5a2c'), { cap: false }, 8); } else { b.box(s * (X - 6), y, m, 12, 20, 25, DARK, { win: 1 }); b.box(s * (X - 12.3), y + 7, m, 1, 1.4, 21, '#ffd9a0', { glow: .5 }).box(s * (X - 12.3), y + 13, m, 1, 1.4, 21, '#ffd9a0', { glow: .5 }); } }
      if (i % 2) { b.box(s * (X - 1), 1, m, 2, 24, 28, '#e6a45c', { glow: .16 }); b.box(s * (X - 4), 25, m, 8, 3, 32, AMBER); for (let q = 0; q < 3; q++) b.box(s * (X - 2.3), 20 - q * 6, m, .5, .8, 26, '#ffdfae', { glow: .6 }); craft(b.at(s * (X - 17), 5, m), r, s); b.at(0, 0, 0); } else { b.box(s * (X - 2), 0, m, 4, 30, 32, DARK); for (let q = 0; q < 6; q++) b.box(s * (X - 4.5), 2 + q * 4.6, m, 1, 2.6, 30, DEEP); }
    }
    for (let i = 0; i < 260; i++) { const z = M + 14 + r() * (B - M - 20), y = 32 + r() * 190, d = 1 + r() * 7; b.box(s * (X - .8), y, z, 1.6 + r() * 3, 1 + r() * 7, d, pick(WALL, DARK, DEEP, RIB)); }
    // big bay numbers on some ribs
    for (let i = 0; i < 4; i++) { const z = M + 10 + (3 + i * 4) * 40; if (z > B - 40) break; const q = new Shape(); q.quad([s * 166.6, Y - 38, z + s * -3.6], [s * 166.6, Y - 38, z + s * 3.6], [s * 166.6, Y - 24, z + s * 3.6], [s * 166.6, Y - 24, z + s * -3.6], '#f1e6cf', { tex: 1 }); g.add(q.mesh(solid({ decal: lettering(`${(s < 0 ? 10 : 20) + i}`, 256, 512, 'bold 260px "Arial Narrow", sans-serif', false) }))); }
  }
  // the back wall
  b.quad([X, 0, B], [-X, 0, B], [-X, Y, B], [X, Y, B], WALL); b.box(0, 0, B - 3, 150, 96, 6, DARK); for (let i = 0; i < 6; i++) b.box(-62.5 + i * 25, 3, B - 7, 22, 88, 3, pick(WALL, RIB)); b.box(0, 96, B - 6, 170, 6, 14, AMBER); for (let f = 0; f < 4; f++) b.box(0, 112 + f * 24, B - 7 + f * 1.5, 230 - f * 30, 14, 14, RIB, { win: 1.1 }).box(0, 108 + f * 24, B - 9, 240 - f * 30, 3, 20, DARK); for (const s of [-1, 1]) { b.box(s * 128, 0, B - 8, 50, 190, 16, RIB, { win: .35 }); b.box(s * 92, 0, B - 6, 14, 110, 12, DARK); }
  { const q = new Shape(); q.quad([34, 10, B - 8.8], [-34, 10, B - 8.8], [-34, 84, B - 8.8], [34, 84, B - 8.8], '#f1e6cf', { tex: 1 }); g.add(q.mesh(solid({ decal: lettering('9') }))); }
  // the mouth: a frame, hazard teeth and beacons
  const T = 16, fz = M; b.box(-(mx + X) / 2, 0, fz, X - mx, Y, T, RIB); b.box((mx + X) / 2, 0, fz, X - mx, Y, T, RIB); b.box(0, m1, fz, mx * 2, Y - m1, T, RIB); b.box(0, 0, fz, mx * 2, m0, T, DARK); for (let i = 0; i < 20; i++) { b.box(-mx + 8 + i * 16, m1 - 1, fz + 8.4, 8, 5, 1, AMBER); b.box(-mx + 8 + i * 16, m0 - 6, fz + 8.4, 8, 5, 1, AMBER); } for (const s of [-1, 1]) for (let i = 0; i < 13; i++) b.box(s * (mx + 3), m0 + 4 + i * 16.6, fz + 8.4, 5, 8, 1, AMBER);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) L.push({ p: [s * (mx + 9), 30 + i * 42, fz + 11], c: '#ff7a1c', s: 5, k: 4, ph: i / 5 }); for (let i = 0; i < 9; i++) L.push({ p: [-140 + i * 35, m1 + 2, fz + 11], c: '#ff7a1c', s: 4, k: 4, ph: i / 9 });
  for (let i = 0; i < 33; i++) { L.push({ p: [-mx + 1 + i * 9.9, m0 + .5, fz + 8], c: '#58c8ff', s: 1.3, k: 5 }); L.push({ p: [-mx + 1 + i * 9.9, m1 - .5, fz + 8], c: '#58c8ff', s: 1.3, k: 5 }); }
  // guide lights that run along the floor towards you, following the ship in
  for (let z = M + 18; z < 210; z += 14) for (const s of [-1, 1]) L.push({ p: [s * 82, .6, z], c: '#ffb048', s: 1.0, k: 6, ph: (z - M) / 700 });
  // docking towers and their arms
  g.arms = []; for (const z of CLAMPS) for (const s of [-1, 1]) { b.box(s * 106, 0, z, 16, 116, 18, DARK); b.box(s * 106, 0, z, 26, 16, 30, RIB); b.box(s * 97.5, 16, z, 2, 98, 6, AMBER); for (let i = 0; i < 6; i++) b.box(s * 106, 24 + i * 16, z, 18, 3, 20, RIB); b.box(s * 114.5, 20, z, 3, 90, 12, WALL, { win: 1 }); b.box(s * 106, 116, z, 24, 4, 26, AMBER); L.push({ p: [s * 106, 149, z], c: '#ff3a28', s: 2.4, k: 2, ph: 0 });
    const a = new Shape(); a.box(s * 16, 120, 0, 50, 16, 14, RIB); a.box(s * -8, 114, 0, 6, 28, 26, DARK); a.box(s * -11.2, 116, 0, 1.4, 24, 22, '#20242a'); a.box(s * 10, 136, 0, 16, 9, 9, DARK); for (let q = 0; q < 6; q++) a.box(s * (q * 7), 119.4, 0, 2, 17, 15, AMBER); const m = a.mesh(solid()); m.position.set(s * 110, -19, z); m.userData = { s, z }; g.add(m); g.arms.push(m); }
  g.clamp = (m, k) => { m.position.x = m.userData.s * (110 - 43 * k); };
  // cargo, huts and vehicles on the floor
  const free = (x, z) => !(Math.abs(x) < 24 && Math.abs(z) < 26) && !CLAMPS.some(c => Math.abs(z - c) < 24 && Math.abs(Math.abs(x) - 106) < 24) && Math.abs(Math.abs(x) - 130) > 15; for (let i = 0; i < 130; i++) { const x = (r() * 2 - 1) * 152, z = -390 + r() * 660, n = 1 + r() * 4 | 0; if (!free(x, z) || Math.abs(x) < 34 && z > -300) continue; const c = pick('#8e3c22', '#2f5a72', '#8a8478', AMBER, '#4c5a48'); for (let q = 0; q < n; q++) b.box(x + (q % 2) * 6.4, (q >> 1) * 2.7, z, 6, 2.6, 2.6, c); }
  for (const [x, z] of [[-52, -36], [58, 30], [-60, 120], [50, -150], [-48, -210]]) { b.box(x, 0, z, 12, 5, 8, WALL, { win: .0 }); b.box(x, 1.4, z, 12.2, 1.6, 8.2, '#ffd9a0', { glow: .35 }); b.box(x, 5, z, 13, .6, 9, AMBER); b.tube(x + 4, 5, z, .2, .1, 9, 1, DARK, {}, 6); L.push({ p: [x + 4, 14.2, z], c: '#ff5a2c', s: .8, k: 2, ph: r() }); }
  for (const [x, z, a] of [[-44, 60, 1], [40, 74, -1], [-38, -120, 1], [62, -84, -1], [36, -290, 1], [-62, -320, -1]]) { craft(b.at(x, 4, z), r, a); b.at(0, 0, 0); }
  g.still = b.mesh(solid()); g.add(g.still); g.tris = b.i.length / 3;
  // the doors slide apart, one to each side
  g.doors = [-1, 1].map(s => { const d = new Shape(); d.max = 30; for (let i = 0; i < 11; i++) { const e = (i % 2 ? 6 : -6), x0 = s < 0 ? -mx - 4 : e, x1 = s < 0 ? e : mx + 4; d.box((x0 + x1) / 2, m0 + i * 20, 0, x1 - x0, 20, 9, i % 2 ? WALL : '#7d858d'); d.box(e + s * 2.2, m0 + i * 20 + 1, 0, 3.6, 18, 10.4, AMBER); for (let q = 1; q < 7; q++) d.box(s * (q * 23 + 4), m0 + i * 20 + 2, 5, 17, 16, 2, i % 2 ? DARK : WALL); } for (const y of [54, 114, 174]) d.box(s * 84, y - 2, 6, 158, 4, 6, DEEP); const m = d.mesh(solid()); m.position.set(0, 0, M - 2); g.add(m); return m; });
  g.gape = k => { g.doors.forEach((m, i) => { m.position.x = (i ? 1 : -1) * 172 * k; m.visible = k < .999; }); };
  g.add(lamps(L, `if(key==2.) on=pow(.5+.5*sin(uTime*2.6-ph*6.28),10.)*min(1.,uLit); else if(key==4.) on=uAlarm*pow(.5+.5*sin(uTime*3.6+ph*6.28),4.); else if(key==5.) on=uDoor; else if(key==6.) on=uDoor*min(1.,uLit)*(.25+1.3*pow(fract(ph*3.+uTime*.35),9.));`), veil());
  // gates of light that hang in the air to line her up, and go out one by one as her bow passes
  g.gates = [-330, -230, -130, -30, 70].map((z, i) => { const q = new Shape(), ring = (a, zz) => [[60 + a, 86 - a, zz], [92 + a, 112, zz], [92 + a, 176, zz], [60 + a, 204 + a, zz], [-60 - a, 204 + a, zz], [-92 - a, 176, zz], [-92 - a, 112, zz], [-60 - a, 86 - a, zz]], A = ring(0, 0), B = ring(1.1, 0); for (let k = 0; k < 8; k++) { const j = (k + 1) % 8; if (k === 7) continue; q.quad(A[k], B[k], B[j], A[j], '#58d0ff'); } for (const s of [-1, 1]) for (let k = 0; k < 3; k++) q.quad([s * (98 + k * 5), 138, 0], [s * (100 + k * 5), 138, 0], [s * (97 + k * 5), 144, 0], [s * (95 + k * 5), 144, 0], '#ffb048').quad([s * (95 + k * 5), 144, 0], [s * (97 + k * 5), 144, 0], [s * (100 + k * 5), 150, 0], [s * (98 + k * 5), 150, 0], '#ffb048');
    const m = new THREE.Mesh(q.geometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uK: { value: 0 }, uI: { value: i } }, vertexShader: `attribute vec4 aCol; varying vec3 vC; varying vec3 vP; void main(){ vC=aCol.rgb; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform float uK,uTime,uI; varying vec3 vC,vP; void main(){ float w=.55+.6*pow(.5+.5*sin(uTime*3.+uI*1.1),4.); float scan=.8+.2*sin(vP.y*2.-uTime*9.); gl_FragColor=vec4(vC*uK*w*scan*1.15,1.);
      #include <colorspace_fragment>
    }` })); m.position.z = z; m.visible = false; m.frustumCulled = false; g.add(m); return m; });
  g.add(people(r)); return g;
}
/** A small parked craft, about nine metres long. */
function craft(b, r, s = 1) { const c = ['#c9c0ae', '#6f8796', '#a5552f'][r() * 3 | 0]; b.box(0, -1.4, 0, 3.4, 2.4, 9, c).box(0, -.2, s * 3, 2.6, 1.2, 3, '#1c2630').box(0, -1, s * -1.6, 11, .5, 4, DARK).box(0, -.2, s * -4.6, 2.2, 1.6, 2, DARK); for (const q of [-1, 1]) b.box(q * 5.2, -2, s * -1.6, .7, 2.6, 5.4, c).box(q * 3, -4, s * -1.2, .4, 3, .4, DEEP); b.box(0, -4, s * 3, .4, 3, .4, DEEP); }

/** People on the floor and the galleries. They walk to and fro in the vertex shader. */
function people(r) {
  const b = new Shape(); b.max = 9; for (const s of [-1, 1]) b.box(s * .11, 0, 0, .15, .86, .17, '#3a3f48').box(s * .29, .82, 0, .11, .60, .13, '#ffffff'); b.box(0, .84, 0, .42, .62, .24, '#ffffff'); b.box(0, 1.0, .125, .44, .07, .03, '#ffe08a', { glow: .35 }); b.box(0, 1.50, 0, .20, .25, .22, '#c08a66'); b.box(0, 1.66, 0, .24, .12, .26, '#e8b83a');
  const g = b.geometry(), n = 220, W = [], P = [], C = new THREE.Color(); const m = new THREE.InstancedMesh(g, solid({ head: `attribute vec4 aW; attribute vec3 aQ;`, move: `float cyc=uTime*aQ.x/max(1.,aW.w)+aQ.y; float tri=abs(fract(cyc)*2.-1.), way=fract(cyc)<.5?-1.:1.; if(aW.w<.5) way=1.; float st=aW.w<.5?0.:sin(uTime*aQ.x*3.6+aQ.y*40.); float sx=position.x>0.?1.:-1.; if(position.y<.86) pos.z+=st*sx*(.86-pos.y)*.62; if(abs(position.x)>.23&&position.y>.8&&position.y<1.45) pos.z-=st*sx*(1.42-pos.y)*.5; pos.z*=way; pos.x*=way; nor.xz*=way; float ca=cos(aW.z),sa=sin(aW.z); pos=vec3(pos.x*ca+pos.z*sa,pos.y,-pos.x*sa+pos.z*ca); nor=vec3(nor.x*ca+nor.z*sa,nor.y,-nor.x*sa+nor.z*ca); pos+=vec3(aW.x+sa*tri*aW.w,aQ.z,aW.y+ca*tri*aW.w);` }), n), id = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const wall = i > 150, s = r() < .5 ? -1 : 1; let x, z, a, l, y = 0; if (wall) { x = s * (173 + r() * 2); z = -400 + (r() * 16 | 0) * 40 + 4; a = 0; l = 22; y = 46 + (r() * 6 | 0) * 28; } else if (i < 40) { const q = r() * 6.28, d = 9 + r() * 40; x = Math.cos(q) * d; z = Math.sin(q) * d - 6; a = r() * 6.28; l = r() < .5 ? 0 : 5 + r() * 16; } else { x = (r() * 2 - 1) * 148; z = -380 + r() * 640; a = r() * 6.28; l = r() < .3 ? 0 : 8 + r() * 30; } W.push(x, z, a, l); P.push(1.1 + r() * .5, r(), y); m.setMatrixAt(i, id); m.setColorAt(i, C.set(['#c4502a', '#2f6f8f', '#d8d2c2', '#5a6a4a', '#c79a2a'][r() * 5 | 0])); }
  g.setAttribute('aW', new THREE.InstancedBufferAttribute(new Float32Array(W), 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); m.frustumCulled = false; return m;
}

/**
 * The docking ring in the entrance: a still race bolted to the station, and a wheel inside it with eight jaws.
 * The wheel turns with an arriving ship, takes hold of her bow, and brings the two of them to rest.
 */
export function buildRing() {
  const g = new THREE.Group(), race = new Shape(), w = new Shape(), L = [], N = 48, ring = (b, r0, r1, z0, z1, col, o = {}) => { for (let i = 0; i < N; i++) { const p = (k, r, z) => { const a = k / N * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; }, j = i + 1; b.quad(p(i, r0, z1), p(i, r1, z1), p(j, r1, z1), p(j, r0, z1), typeof col === 'function' ? col(i) : col, o); b.quad(p(i, r1, z1), p(i, r1, z0), p(j, r1, z0), p(j, r1, z1), RIB, o); b.quad(p(j, r0, z1), p(j, r0, z0), p(i, r0, z0), p(i, r0, z1), DARK, o); } };
  ring(race, 97, 104, -12, 9, i => i % 6 ? DARK : RIB); for (const s of [-1, 1]) { race.box(s * 134, -11, 0, 62, 22, 18, RIB); race.box(s * 134, -14, 0, 50, 3, 20, AMBER); race.box(s * 118, 52, 0, 92, 12, 12, DARK); race.box(s * 118, -66, 0, 92, 12, 12, DARK); }
  ring(w, 84, 96, -14, 6, i => i % 3 === 0 ? '#d9a21b' : i % 3 === 1 ? '#2a2f36' : '#c9c0ae'); for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2; if (i % 2) L.push({ p: [Math.cos(a) * 90, Math.sin(a) * 90, 8], c: '#ffb048', s: 1.7, k: 1, ph: i / N }); }
  g.race = race.mesh(solid()); g.wheel = new THREE.Group(); g.wheel.add(w.mesh(solid()), lamps(L, 'if(key==1.){ c=mix(vec3(1.,.55,.18),vec3(.35,1.,.6),uLock); on=.25+.75*max(uLock,pow(.5+.5*sin(ph*50.3-uTime*2.2),3.)); }'));
  const j = new Shape(); j.box(108, -6, -3, 50, 12, 12, RIB); j.box(108, -8, -3, 40, 2, 14, AMBER); j.box(85, -11, -4, 5, 22, 18, DARK); j.box(81.8, -9, -4, 1.6, 18, 15, '#20242a'); const jaw = j.geometry(); g.jaws = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(jaw, g.wheel.children[0].material), a = (i + .5) / 8 * Math.PI * 2; m.rotation.z = a; m.userData.a = a; g.wheel.add(m); return m; });
  /** k: 0 open, 1 holding the bow. She is wider than she is tall, so the jaws above and below reach further in. */
  g.hold = (k, rel = 0) => { g.jaws.forEach(m => { const d = 4 - (Math.abs(Math.sin(m.userData.a + rel)) > .7 ? 50 : 27) * k; m.position.set(Math.cos(m.userData.a) * d, Math.sin(m.userData.a) * d, 0); }); }; g.hold(0); g.add(g.race, g.wheel); g.position.set(0, H.axis, H.ring); return g;
}

/** Little craft that fly: a few on their rounds, and a whole flock when the ship opens. */
export function flyers(n) {
  const b = new Shape(); b.max = 99; b.box(0, -.9, 0, 2.4, 1.7, 7, '#e4dccb').box(0, .1, 2.2, 1.9, .9, 2.6, '#1c2630').box(0, -.4, -1.4, 9, .35, 2.8, '#8b8f94').box(0, -.7, 3.6, 1.2, .7, .4, '#fff1d2', { glow: .9 }); for (const s of [-1, 1]) b.box(s * 4.4, -1.1, -1.4, .5, 2, 4, '#ffffff').box(s * .8, -.6, -3.7, .9, .9, .4, '#8fd8ff', { glow: 1 });
  const m = new THREE.InstancedMesh(b.geometry(), solid(), n); m.frustumCulled = false; const C = new THREE.Color(), z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { m.setColorAt(i, C.set(['#ffffff', '#ffb98a', '#a8d4e8', '#ffe09a'][i % 4])); m.setMatrixAt(i, z); } return m;
}

// ---------- the platform ----------
export const LEVER = new THREE.Vector3(.27, 1.02, -.50), HOLO = new THREE.Vector3(-.12, 1.24, -.56);
export function buildPlatform() {
  const g = new THREE.Group(), b = new Shape(), R = 2.5; b.max = 3; const oct = (r, y, n = 8) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), e = { glow: .03 };
  b.loft([oct(1.7, -.62), oct(R + .1, -.26), oct(R + .1, 0)], '#767d84', i => i < 0 ? { col: '#565d65', glow: .03 } : e); for (let i = -4; i <= 4; i++) b.box(i * .5, .001, 0, .012, .004, 4.3 - Math.max(0, Math.abs(i) - 2) * .7, '#14171b');
  b.loft([oct(R + .13, -.12), oct(R + .13, -.07)], '#8fe0ff', () => ({ glow: .5 }), false); b.tube(0, -.8, 0, .9, 1.3, .2, 1, '#6cc8ff', { glow: .55 }, 16);
  g.gates = []; const post = oct(R - .08, 0), P = i => post[(i + 8) % 8], deck = b; for (let i = 0; i < 8; i++) { const gate = i % 4 === 1, b = gate ? new Shape() : deck, p = P(i), q = P(i + 1); if (gate) b.max = 3; deck.tube(p[0], 0, p[2], .032, .032, 1.06, 1, AMBER, e, 8); for (const [y, t] of [[1.06, .034], [.72, .012], [.38, .012]]) { const k = 6, ring = (o) => Array.from({ length: k }, (_, n) => { const a = n / k * Math.PI * 2, dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; return [o[0] + nx * Math.cos(a) * -t, y + Math.sin(a) * t, o[2] + nz * Math.cos(a) * -t]; }); b.loft([ring(p), ring(q)], y > 1 ? AMBER : '#9aa2a8', () => ({ glow: .05 }), false); } if (gate) { const m = b.mesh(solid()); g.add(m); g.gates.push(m); } }
  // the console
  b.box(0, 0, -.60, .30, .84, .20, '#4d545c', e); b.quad([-.44, .90, -.38], [.44, .90, -.38], [.44, 1.02, -.80], [-.44, 1.02, -.80], '#383e45', { glow: .05 }); b.quad([-.44, .80, -.38], [.44, .80, -.38], [.44, .90, -.38], [-.44, .90, -.38], '#7f878e', e); b.quad([.44, .80, -.80], [-.44, .80, -.80], [-.44, 1.02, -.80], [.44, 1.02, -.80], '#7f878e', e); b.quad([.44, .80, -.38], [.44, .80, -.80], [.44, 1.02, -.80], [.44, .90, -.38], '#7f878e', e); b.quad([-.44, .80, -.80], [-.44, .80, -.38], [-.44, .90, -.38], [-.44, 1.02, -.80], '#7f878e', e); b.quad([-.44, .80, -.80], [.44, .80, -.80], [.44, .80, -.38], [-.44, .80, -.38], '#4d545c', e);
  for (let i = 0; i < 5; i++) b.box(-.38 + i * .055, .906, -.42, .036, .012, .02, ['#ff7a4a', '#8fe0ff', '#8fe0ff', '#ffd27a', '#7dffb0'][i], { glow: .4 }); b.tube(-.12, .955, -.60, .15, .13, .02, 1, '#22272c', {}, 24); b.tube(-.12, .972, -.60, .125, .125, .006, 1, '#1d4a60', { glow: .10 }, 24); b.box(.27, .92, -.55, .11, .06, .22, AMBER, e); b.box(.27, .975, -.55, .03, .008, .20, '#0c0e10');
  for (let i = 0; i < b.u.length; i += 3) { b.u[i] = b.u[i] * 7 + 2.3; b.u[i + 1] = b.u[i + 1] * 7 + 5.1; } g.add(b.mesh(solid()));
  // the lever: 0 is up, 1 is pulled towards you
  const l = new Shape(); l.tube(0, 0, 0, .012, .010, .17, 1, '#c8ced2', { glow: .06 }, 10); const knob = new Shape(); knob.box(0, .15, 0, .10, .035, .035, '#ff5a2c', { glow: .22 }); g.lever = new THREE.Group(); g.lever.add(l.mesh(solid()), knob.mesh(solid())); g.lever.position.set(.27, .95, -.55); g.add(g.lever); g.pull = k => { g.lever.rotation.x = -.62 + 1.24 * k; }; g.pull(0);
  g.knob = (k, o = new THREE.Vector3()) => o.set(0, .17, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), -.62 + 1.24 * k).add(g.lever.position);
  // the start-again button, shown at the end
  const q = new Shape(); q.tube(0, 0, 0, .034, .030, .022, 1, '#7dffb0', { glow: .28 }, 16); g.again = q.mesh(solid()); g.again.position.set(.385, .925, -.43); g.again.visible = false; g.add(g.again);
  // the model of the bay
  const h = g.holo = new THREE.Group(), k = 1 / 3400; g.ship = new THREE.Mesh(smallShip(), hologram(1.0)); const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(H.x * 2, H.y, H.back - H.mouth)), new THREE.LineBasicMaterial({ color: '#3f9fd0', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); box.position.set(0, H.y / 2, (H.back + H.mouth) / 2); const you = new THREE.Mesh(new THREE.SphereGeometry(16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb048' })); h.add(g.ship, box, you); g.you = you; h.scale.setScalar(k); h.position.set(-.12, 1.02, -.60); g.add(h); return g;
}
/** A lit marshalling wand, held like a torch. It points along -z. */
export function buildWand(col) { const b = new Shape(); b.max = 9; b.tube(0, 0, -.06, .017, .017, .15, 2, '#23272c', { glow: .02 }, 10); b.tube(0, 0, -.10, .022, .022, .04, 2, '#aab0b5', { glow: .03 }, 12); b.tube(0, 0, -.44, .015, .024, .34, 2, col, { glow: .62 }, 12); const g = new THREE.Group(); g.add(b.mesh(solid())); return g; }
