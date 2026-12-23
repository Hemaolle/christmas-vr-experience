// The works of the music box: drum, pins, comb, gears, crank. Everything here rises with you on the brass plate.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEETH } from './tunes.js';

export const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const R = .5, HALF = 1.0, AXLE = V(0, .78, -1.0), PLUCK = 80 * Math.PI / 180, PIN = .045;
export const toothX = t => -.94 + t * 1.88 / (TEETH - 1);
export const clamp = THREE.MathUtils.clamp, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Small lights as instanced quads. GL points vanish whole once their centre leaves the view, so in a headset they pop at the edges of each eye. */
export function lights(attributes, material) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attributes) g.setAttribute(k === 'position' ? 'aP' : k, attributes[k]); g.instanceCount = attributes.position.count;
  material.vertexShader = 'attribute vec2 aQ; varying vec2 vQ;\n' + material.vertexShader.replace('attribute float aR;', 'attribute vec3 aP; attribute float aR;').replace('attribute vec3 aTo;', 'attribute vec3 aP; attribute vec3 aTo;').replace(/\bposition\b/g, 'aP').replace(/gl_PointSize/g, 'float size').replace(/\}\s*$/, 'vQ=aQ*.5+.5; gl_Position.xy+=aQ*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*size/(2.*uPx)*gl_Position.w; }');
  material.fragmentShader = 'varying vec2 vQ;\n' + material.fragmentShader.replace(/gl_PointCoord/g, 'vQ'); material.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, material); m.frustumCulled = false; return m;
}
const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; };
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
const rod = (r, len, x, y, z, seg = 14) => at(new THREE.CylinderGeometry(r, r, len, seg), x, y, z, 0, 0, Math.PI / 2);          // along x
const post = (r, y0, y1, x, z, seg = 12) => at(new THREE.CylinderGeometry(r, r * 1.15, y1 - y0, seg), x, (y0 + y1) / 2, z);
export const BRASS = '#d9a441', PALE = '#efcf86', STEEL = '#c9d2de', RED = '#8e2130';

/** A clock gear standing in the YZ plane, axle along x. */
function gear(r, n, thick, color = BRASS, spokes = 5) {
  const s = new THREE.Shape(), d = r * TAU / n * .32; for (let i = 0; i < n; i++) for (const [k, q] of [[0, -d], [.28, -d], [.40, d], [.62, d], [.74, -d]]) { const a = (i + k) / n * TAU; s[i || k ? 'lineTo' : 'moveTo'](Math.cos(a) * (r + q), Math.sin(a) * (r + q)); }
  if (spokes) for (let i = 0; i < spokes; i++) { const h = new THREE.Path(), a0 = i / spokes * TAU + .16, a1 = (i + 1) / spokes * TAU - .16, ro = r * .80, ri = r * .30; h.absarc(0, 0, ro, a0, a1, false); h.absarc(0, 0, ri, a1 - .18, a0 + .18, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1, curveSegments: 5 }); g.translate(0, 0, -thick / 2); g.rotateY(Math.PI / 2);
  return mergeGeometries([tint(g, color), tint(rod(Math.max(.02, r * .16), thick * 2.2, 0, 0, 0), PALE)]);
}
function plateTexture() {                                             // engraved turntable rings under your feet
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); g.strokeStyle = 'rgba(70,35,5,.75)';
  for (const [r, w] of [[500, 5], [486, 2], [380, 2], [366, 6], [170, 4], [158, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
  g.lineWidth = 3; for (let i = 0; i < 48; i++) { g.save(); g.rotate(i / 48 * TAU); g.beginPath(); g.arc(0, -432, 30, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(0, -446, 7, 0, TAU); g.stroke(); g.restore(); }
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); g.beginPath(); g.moveTo(0, -172); g.bezierCurveTo(70, -230, 46, -310, 0, -352); g.bezierCurveTo(-46, -310, -70, -230, 0, -172); g.stroke(); g.beginPath(); g.moveTo(0, -190); g.lineTo(0, -320); g.stroke(); g.restore(); }
  for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU); g.fillStyle = 'rgba(70,35,5,.55)'; g.beginPath(); g.moveTo(0, -140); g.lineTo(16, -30); g.lineTo(-16, -30); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function label(w, h, px = 1024) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })); m.renderOrder = 9; m.visible = false; let was = null;
  m.say = (lines, size = 58) => { const k = lines.join('|'); if (k === was) return; was = k; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic ${size}px Georgia, serif`; g.lineJoin = 'round'; g.lineWidth = size * .16; g.strokeStyle = 'rgba(18,10,16,.9)'; g.fillStyle = '#ffeec9'; lines.forEach((l, i) => { const y = c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.25; g.strokeText(l, c.width / 2, y); g.fillText(l, c.width / 2, y); }); t.needsUpdate = true; };
  return m;
}

export function buildMechanism(deck) {
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .33 }), M = { metal };
  // ---------- everything that stands still ----------
  const s = new THREE.Shape(), X = 1.72, Z0 = -1.15, Z1 = 2.35, c = .3; s.moveTo(-X + c, Z0); s.lineTo(X - c, Z0); s.quadraticCurveTo(X, Z0, X, Z0 + c); s.lineTo(X, Z1 - c); s.quadraticCurveTo(X, Z1, X - c, Z1); s.lineTo(-X + c, Z1); s.quadraticCurveTo(-X, Z1, -X, Z1 - c); s.lineTo(-X, Z0 + c); s.quadraticCurveTo(-X, Z0, -X + c, Z0);
  const bed = new THREE.ExtrudeGeometry(s, { depth: .05, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }); bed.rotateX(-Math.PI / 2); bed.translate(0, -.071, 0);
  const st = [tint(bed, '#b98a3c')];
  for (const x of [-1.4, 1.4]) for (const z of [-2.0, .8]) st.push(tint(post(.09, -1.75, -.07, x, z, 20), PALE), tint(post(.13, -.16, -.07, x, z, 20), BRASS));
  const ring = new THREE.TorusGeometry(.74, .012, 8, 72); ring.rotateX(Math.PI / 2); ring.translate(0, .004, .12); st.push(tint(ring, PALE));
  for (const x of [-1.30, 1.22]) st.push(tint(post(.045, 0, .70, x, AXLE.z), PALE), tint(at(new THREE.SphereGeometry(.075, 16, 12), x, AXLE.y, AXLE.z), PALE), tint(post(.09, 0, .04, x, AXLE.z, 20), BRASS));
  st.push(tint(rod(.035, 2.6, 0, AXLE.y, AXLE.z), STEEL));
  // comb: a slanted steel plate on two brass pillars
  const tipR = R + PIN * .82, tip = V(0, AXLE.y + Math.sin(PLUCK) * tipR, AXLE.z + Math.cos(PLUCK) * tipR), tilt = .16, len = t => .92 - .44 * t / (TEETH - 1);
  const cs = new THREE.Shape(); cs.moveTo(-1.02, len(0) - .01); cs.lineTo(1.02, len(TEETH - 1) - .01); cs.lineTo(1.02, 1.16); cs.lineTo(-1.02, 1.16); for (const x of [-.8, 0, .8]) { const h = new THREE.Path(); h.absarc(x, 1.07, .035, 0, TAU); cs.holes.push(h); }
  const comb = new THREE.ExtrudeGeometry(cs, { depth: .06, bevelThickness: .006, bevelSize: .006, bevelSegments: 1 }); comb.rotateX(-Math.PI / 2); comb.translate(0, -.03, 0); at(comb, 0, tip.y, tip.z, tilt); st.push(tint(comb, STEEL));
  for (const x of [-.8, 0, .8]) { const y = tip.y + 1.07 * Math.sin(tilt), z = tip.z - 1.07 * Math.cos(tilt); st.push(tint(post(.06, 0, y - .02, x, z, 18), BRASS), tint(at(new THREE.SphereGeometry(.05, 14, 8), x, y + .03, z), PALE)); }
  // the posts for the crank, dial and the small gears
  M.crankPos = V(.60, .98, -.22); const cy = M.crankPos.y, cz = M.crankPos.z;
  st.push(tint(post(.035, 0, cy, .86, cz), PALE), tint(post(.075, 0, .035, .86, cz, 20), BRASS), tint(at(new THREE.SphereGeometry(.06, 14, 10), .86, cy, cz), PALE), tint(post(.022, 0, 1.16, .93, -.40), PALE));
  for (const [x, z] of [[-.62, -.24], [-.80, -.34]]) st.push(tint(post(.03, 0, .93, x, z), PALE), tint(post(.07, 0, .03, x, z, 20), BRASS), tint(post(.058, .92, .95, x, z, 24), BRASS));
  st.push(tint(post(.03, 0, 1.13, -1.27, -1.593), PALE), tint(post(.03, 0, 1.5, -1.36, -2.013), PALE));
  const still = new THREE.Mesh(mergeGeometries(st), metal); still.receiveShadow = still.castShadow = true; deck.add(still);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.735, 56), new THREE.MeshStandardMaterial({ map: plateTexture(), color: '#d9a856', metalness: .92, roughness: .42 })); disc.rotation.x = -Math.PI / 2; disc.position.set(0, .003, .12); disc.receiveShadow = true; deck.add(disc);

  // ---------- the drum ----------
  const drum = new THREE.Group(); drum.position.copy(AXLE); deck.add(drum); M.drum = drum;
  const N = 96, pos = [], nor = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const th = -i / N * TAU, y = Math.sin(th), z = Math.cos(th); for (const x of [-HALF, HALF]) { pos.push(x, y * R, z * R); nor.push(0, y, z); uv.push(i / N, x < 0 ? 0 : 1); } if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); dg.setIndex(idx);
  const hc = document.createElement('canvas'); hc.width = 2048; hc.height = 1024; const hg = hc.getContext('2d'); hg.fillStyle = '#000'; hg.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 48; i++) for (let t = 0; t < TEETH; t++) { const x = (i / 48 * 2048), y = 1024 - (toothX(t) + HALF) / (2 * HALF) * 1024, home = t % 7 === 0; hg.fillStyle = i % 6 === 0 ? '#ffd28a' : i % 2 === 0 ? '#a86f34' : '#5f3d20'; for (const o of i ? [0] : [0, 2048]) { hg.beginPath(); hg.arc(x + o, y, home ? 7.5 : 5, 0, TAU); hg.fill(); } }
  const holes = new THREE.CanvasTexture(hc); holes.colorSpace = THREE.SRGBColorSpace; holes.wrapS = THREE.RepeatWrapping; holes.anisotropy = 8;
  M.drumMat = new THREE.MeshStandardMaterial({ color: '#d8a03c', metalness: .95, roughness: .36, emissive: '#ffffff', emissiveMap: holes, emissiveIntensity: 0, side: THREE.DoubleSide });
  const skin = new THREE.Mesh(dg, M.drumMat); skin.castShadow = skin.receiveShadow = true; drum.add(skin);
  const ends = [gear(.545, 56, .045, BRASS, 6), gear(.545, 56, .045, BRASS, 6)]; ends[0].translate(-1.13, 0, 0); ends[1].translate(1.09, 0, 0);
  for (const x of [-1.005, 1.005]) { const t = new THREE.TorusGeometry(R, .014, 8, 64); t.rotateY(Math.PI / 2); t.translate(x, 0, 0); ends.push(tint(t, PALE)); const w = gear(.46, 60, .02, '#a87830', 5); w.translate(x * .97, 0, 0); ends.push(w); }
  drum.add(new THREE.Mesh(mergeGeometries(ends), metal));

  // ---------- pins ----------
  const MAXP = 700, pg = new THREE.CylinderGeometry(.0062, .0105, 1, 8, 1); pg.translate(0, .5, 0);
  const pa = { aS: new THREE.InstancedBufferAttribute(new Float32Array(MAXP), 1), aL: new THREE.InstancedBufferAttribute(new Float32Array(MAXP), 1), aB: new THREE.InstancedBufferAttribute(new Float32Array(MAXP), 1) }; for (const k in pa) pg.setAttribute(k, pa[k]);
  M.pinU = { uPos: { value: 0 }, uRev: { value: 100 }, uGrow: { value: 1 }, uLight: { value: .2 }, uTime: { value: 0 } };
  M.pins = new THREE.InstancedMesh(pg, new THREE.ShaderMaterial({ uniforms: M.pinU,
    vertexShader: `attribute float aS,aL,aB; uniform float uPos,uRev,uGrow,uTime; varying vec3 vN; varying float vG,vL,vY; void main(){ float d=mod(aS-uPos+uRev*.5,uRev)-uRev*.5; float near=d>0.?exp(-d*.55):exp(d*.8); vG=near; vL=aL; vY=position.y;
      float grow=uGrow*clamp((uTime-aB)*5.,0.,1.); vec3 p=position; p.y*=${PIN.toFixed(3)}*grow; p.xz*=(1.+.5*near)*(aL>.5?1.35:1.); vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*(normal.y>.5?vec3(0.,1.,0.):normal)); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uLight; varying vec3 vN; varying float vG,vL,vY; void main(){ vec3 n=normalize(vN); vec3 base=mix(vec3(.62,.34,.12),vec3(1.0,.56,.15),vL); float l=uLight*(.25+.75*max(0.,dot(n,normalize(vec3(-.4,.7,.5)))))+.10; vec3 c=base*l*(.5+.8*vY)+mix(vec3(1.,.42,.10),vec3(1.,.72,.28),vL)*(vG*1.5+(.05+.16*vL))*vY; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), MAXP); M.pins.frustumCulled = false; M.pins.count = 0; drum.add(M.pins);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0), one = V(1, 1, 1);
  M.setPin = (i, p, rev, born = -9) => { const th = -p.s / rev * TAU, d = V(0, Math.sin(th), Math.cos(th)); q.setFromUnitVectors(UP, d); if (d.y < -.9999) q.setFromAxisAngle(V(1, 0, 0), Math.PI); M.pins.setMatrixAt(i, mm.compose(V(toothX(p.t), d.y * (R - .002), d.z * (R - .002)), q, one)); pa.aS.array[i] = p.s; pa.aL.array[i] = p.lead ? 1 : 0; pa.aB.array[i] = born; };
  M.setPins = (list, rev) => { list.forEach((p, i) => M.setPin(i, p, rev, p.born)); M.pins.count = list.length; M.pinU.uRev.value = rev; M.pins.instanceMatrix.needsUpdate = true; for (const k in pa) pa[k].needsUpdate = true; };
  M.turn = (p, rev) => { drum.rotation.x = -(PLUCK + p / rev * TAU); M.pinU.uPos.value = p; };
  M.ghost = new THREE.Mesh(new THREE.TorusGeometry(.024, .005, 8, 24), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); M.ghost.visible = false; drum.add(M.ghost);

  // ---------- the comb's teeth: they bend, ring and glow ----------
  const tg = new THREE.BoxGeometry(.062, .018, 1, 1, 1, 10); tg.translate(0, 0, -.5); M.amp = new THREE.InstancedBufferAttribute(new Float32Array(TEETH), 1); tg.setAttribute('aAmp', M.amp);
  const tm = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 1, roughness: .28 }); M.toothTime = { value: 0 };
  tm.onBeforeCompile = sh => { sh.uniforms.uT = M.toothTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAmp; uniform float uT; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fr=1.+position.z; vA=aAmp*(.25+.75*fr); transformed.y+=.022*aAmp*fr*fr*sin(uT*75.+float(gl_InstanceID)*2.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.55,.18)*vA*vA*1.6;'); };
  M.teeth = new THREE.InstancedMesh(tg, tm, TEETH); M.teeth.frustumCulled = false; for (let t = 0; t < TEETH; t++) M.teeth.setMatrixAt(t, mm.makeScale(1, 1.4 - .6 * t / TEETH, len(t) + .03).setPosition(toothX(t), 0, 0)); M.teeth.position.copy(tip); M.teeth.rotation.x = tilt; M.teeth.castShadow = true; deck.add(M.teeth);
  M.tip = t => V(toothX(t), tip.y + .02, tip.z); M.len = len; M.tilt = tilt; M.tipLine = tip;
  M.hit = (t, v) => { M.amp.array[t] = Math.min(1.2, Math.max(M.amp.array[t], .5 + v * .7)); };

  // ---------- gears that run off the drum, and the fan ----------
  M.gears = []; const add = (g, x, y, z, ratio, phase = 0) => { const m = new THREE.Mesh(g, metal); m.position.set(x, y, z); m.castShadow = true; deck.add(m); M.gears.push({ m, ratio, phase }); return m; };
  const r1 = .545 / .14, r2 = r1 * .34 / .08, r3 = r2 * .24 / .06;
  add(gear(.14, 14, .05, PALE, 0), -1.13, 1.13, -1.593, -r1, .1); add(gear(.34, 34, .035, BRASS, 5), -1.21, 1.13, -1.593, -r1); add(gear(.08, 8, .05, PALE, 0), -1.21, 1.13, -2.013, r2, .2); add(gear(.24, 26, .03, BRASS, 4), -1.29, 1.13, -2.013, r2);
  const fan = [gear(.06, 8, .04, PALE, 0), tint(rod(.012, .34, .16, 0, 0), STEEL)]; for (const k of [0, 1]) fan.push(tint(at(new THREE.BoxGeometry(.12, .15, .006), .27, k ? -.085 : .085, 0), PALE)); add(mergeGeometries(fan), -1.29, 1.43, -2.013, -r3);
  // ---------- the crank ----------
  const crank = new THREE.Group(); crank.position.copy(M.crankPos); deck.add(crank); M.crank = crank; M.arm = .145;
  const cg = [tint(rod(.02, .58, .25, 0, 0), STEEL), tint(at(new THREE.SphereGeometry(.036, 16, 12), 0, 0, 0), PALE), tint(at(new THREE.CapsuleGeometry(.017, M.arm, 4, 12), 0, M.arm / 2, 0), BRASS), tint(at(new THREE.SphereGeometry(.026, 14, 10), 0, M.arm, 0), PALE)]; const pinion = gear(.243, 25, .045, BRASS, 5); pinion.translate(1.09 - M.crankPos.x, 0, 0); cg.push(pinion);
  const cm = new THREE.Mesh(mergeGeometries(cg), metal); cm.castShadow = true; crank.add(cm);
  M.knobMat = new THREE.MeshStandardMaterial({ color: '#b3202e', roughness: .25, metalness: .1, emissive: '#ff5a2a', emissiveIntensity: .4 });
  const prof = [[0, 0], [.018, 0], [.024, .012], [.030, .04], [.028, .075], [.018, .098], [0, .104]].map(p => new THREE.Vector2(...p)), knob = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), M.knobMat); knob.rotation.z = Math.PI / 2; knob.position.set(-.012, M.arm, 0); crank.add(knob); M.knob = knob;
  M.handle = out => out.set(-.06, M.arm, 0).applyMatrix4(crank.matrixWorld);
  // ---------- the dial that shows how much spring is left ----------
  const dc = document.createElement('canvas'); dc.width = dc.height = 256; const g = dc.getContext('2d'); g.fillStyle = '#f6e9cc'; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill(); g.strokeStyle = '#2a1608'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke();
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (.75 + 1.5 * i / 12), c1 = i < 3 ? '#b3202e' : '#2a1608'; g.strokeStyle = c1; g.lineWidth = i % 3 ? 4 : 9; g.beginPath(); g.moveTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.lineTo(128 + Math.cos(a) * (i % 3 ? 90 : 80), 128 + Math.sin(a) * (i % 3 ? 90 : 80)); g.stroke(); } g.fillStyle = '#2a1608'; g.font = 'italic 30px Georgia'; g.textAlign = 'center'; g.fillText('spring', 128, 200);
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; const dial = new THREE.Group(); dial.position.set(.93, 1.20, -.40); dial.rotation.set(-.35, -.75, 0, 'YXZ'); deck.add(dial);
  dial.add(new THREE.Mesh(new THREE.CircleGeometry(.082, 36), new THREE.MeshLambertMaterial({ map: dt, emissive: '#ffffff', emissiveMap: dt, emissiveIntensity: .12 })), new THREE.Mesh(mergeGeometries([tint(new THREE.TorusGeometry(.084, .01, 10, 40), PALE), tint(at(new THREE.CylinderGeometry(.084, .06, .03, 32), 0, 0, -.017, Math.PI / 2), BRASS)]), metal));
  const nd = new THREE.Shape(); nd.moveTo(-.006, -.018); nd.lineTo(0, .066); nd.lineTo(.006, -.018); const needle = new THREE.Mesh(new THREE.ShapeGeometry(nd), new THREE.MeshBasicMaterial({ color: '#3a0d10' })); needle.position.z = .004; dial.add(needle); M.dial = dial; M.setSpring = e => { needle.rotation.z = Math.PI * (.75 - 1.5 * clamp(e, 0, 1)); };
  // ---------- two push buttons ----------
  M.buttons = [[-.62, -.24, '#2f6f8f'], [-.80, -.34, '#b3202e']].map(([x, z, col], i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.040, .043, .035, 28), new THREE.MeshStandardMaterial({ color: col, roughness: .3, emissive: col, emissiveIntensity: .35 })); m.position.set(x, .972, z); deck.add(m); const l = label(.26, .065, 512); l.position.set(x, 1.065 + i * .03, z - .02); l.rotation.set(-.3, .55, 0, 'YXZ'); deck.add(l); return { m, l, p: V(x, .972, z), push: 0, inside: false }; });
  return M;
}
