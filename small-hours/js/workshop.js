// The box you are inside of, and the toymaker's workshop around it, forty times larger than life.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TAU, V, ss, clamp } from './mechanism.js';

const S = 40, BENCH = -.5;                                             // one real metre is forty of ours; the bench top
export const BOX = { x: 3.3, back: 2.9, front: -3.0, h: 1.95, t: .28 };
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
function boardUV(g, k, turn) {                                         // project a wood texture along the longest face directions
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); let u, v; if (b >= a && b >= c) { u = z; v = x; } else if (a >= c) { u = y; v = z; } else { u = y; v = x; } if (turn) [u, v] = [v, u]; uv[i * 2] = u * k; uv[i * 2 + 1] = v * k; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function velvet() {                                                    // buttoned midnight-blue velvet
  const t = canvas(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h, a = Math.abs(((u + v) % 1 + 1) % 1 - .5) * 2, b = Math.abs(((u - v) % 1 + 1) % 1 - .5) * 2, puff = Math.pow(Math.sin(a * Math.PI / 2) * Math.sin(b * Math.PI / 2), .55), k = .35 + .65 * puff + (rnd() - .5) * .07, i = (y * w + x) * 4; im.data[i] = 46 * k; im.data[i + 1] = 58 * k; im.data[i + 2] = 124 * k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
    g.fillStyle = '#d9a441'; for (const [x, y] of [[128, 0], [128, 256], [0, 128], [256, 128]]) { g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function starLid() {                                                   // the night sky painted inside the lid
  return canvas(1536, 1280, (g, w, h) => {
    const bg = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .62); bg.addColorStop(0, '#1d3a7a'); bg.addColorStop(1, '#0a1436'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const gold = '#f0c566'; g.strokeStyle = g.fillStyle = gold; g.lineWidth = 7; g.strokeRect(34, 34, w - 68, h - 68); g.lineWidth = 2; g.strokeRect(52, 52, w - 104, h - 104);
    for (const r of [250, 262, 470, 560]) { g.lineWidth = r === 262 ? 6 : 2; g.beginPath(); g.arc(w / 2, h / 2, r, 0, TAU); g.stroke(); }
    const star = (x, y, r, n = 8, q = .38) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, k = i % 2 ? r * q : r; g.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); } g.fill(); };
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = w / 2 + Math.sin(a) * 515, y = h / 2 - Math.cos(a) * 515, r = 30; g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = 2; g.stroke(); const f = Math.cos(a), s = a < Math.PI ? 1 : -1; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, s < 0); g.ellipse(x, y, Math.abs(f) * r, r, 0, Math.PI / 2, -Math.PI / 2, (f > 0) === (s > 0)); g.fill(); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.save(); g.translate(w / 2, h / 2); g.rotate(a); g.beginPath(); g.moveTo(-10, -150); g.quadraticCurveTo(i % 2 ? 14 : 0, -190, 0, i % 2 ? -222 : -240); g.quadraticCurveTo(i % 2 ? -8 : 0, -190, 10, -150); g.fill(); g.restore(); }
    g.beginPath(); g.arc(w / 2, h / 2, 138, 0, TAU); g.fill(); g.fillStyle = '#12265c'; g.beginPath(); g.arc(w / 2 + 34, h / 2 - 12, 112, 0, TAU); g.fill(); g.fillStyle = gold; star(w / 2 + 40, h / 2 - 10, 44, 5);
    for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + .2, cx = w / 2 + Math.cos(a) * 365, cy = h / 2 + Math.sin(a) * 365; let px, py; for (let i = 0; i < 5; i++) { const x = cx + (rnd() - .5) * 150, y = cy + (rnd() - .5) * 120; star(x, y, 9 + rnd() * 11, 4, .3); if (i) { g.lineWidth = 1.5; g.globalAlpha = .6; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1; } px = x; py = y; } }
    for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * h; g.globalAlpha = .4 + rnd() * .6; g.beginPath(); g.arc(x, y, .8 + rnd() * 2.4, 0, TAU); g.fill(); } g.globalAlpha = 1;
    for (const [x, y] of [[130, 130], [w - 130, 130], [130, h - 130], [w - 130, h - 130]]) star(x, y, 58, 8, .3);
  });
}

export async function loadAssets(onProgress) {
  const mgr = new THREE.LoadingManager(); let n = 0; const step = k => { n += k; onProgress(n); };
  const tex = (f) => new THREE.TextureLoader(mgr).loadAsync(new URL(`../assets/${f}.jpg`, import.meta.url).href).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; step(.08); return t; });
  const [walnut, bench, floor, toys] = await Promise.all([tex('walnut'), tex('bench'), tex('floor'), new GLTFLoader(mgr).loadAsync(new URL('../assets/toys.glb', import.meta.url).href).then(g => { step(.6); return g.scene; })]);
  return { walnut, bench, floor, toys };
}

export function buildWorkshop(world, A) {
  const W = {}, lam = o => new THREE.MeshLambertMaterial(o), mesh = (g, m, cast = true, to = world) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };
  const wood = lam({ map: A.walnut, color: '#d8a987' }), plush = velvet(), lining = lam({ map: plush }), brass = new THREE.MeshStandardMaterial({ color: '#dca746', metalness: 1, roughness: .3 });
  // ---------- the box ----------
  const { x: bx, back, front, h, t } = BOX, depth = back - front, mid = (back + front) / 2;
  const fs = new THREE.Shape(); fs.moveTo(-bx - t, BENCH + .12); fs.lineTo(bx + t, BENCH + .12); fs.lineTo(bx + t, h); fs.lineTo(-bx - t, h); fs.closePath();
  const kh = new THREE.Path(), ky = 1.56; kh.moveTo(-.10, ky - .34); kh.lineTo(.10, ky - .34); kh.lineTo(.055, ky - .07); kh.absarc(0, ky, .1, -.9, Math.PI + .9, false); kh.lineTo(-.10, ky - .34); fs.holes.push(kh);
  const fg = new THREE.ExtrudeGeometry(fs, { depth: t, bevelEnabled: false, curveSegments: 20 }); fg.translate(0, 0, front - t);
  mesh(mergeGeometries([fg, box(2 * (bx + t), h - BENCH - .12, t, 0, (h + BENCH + .12) / 2, back + t / 2), box(t, h - BENCH - .12, depth, -bx - t / 2, (h + BENCH + .12) / 2, mid), box(t, h - BENCH - .12, depth, bx + t / 2, (h + BENCH + .12) / 2, mid), box(2 * bx + 1.0, .22, depth + 1.0, 0, BENCH + .11, mid), box(2 * bx + .8, .1, t + .12, 0, h - .3, front - t / 2 - .02).translate(0, -10, 0)].map(g => boardUV(g, .22))), wood);
  const pl = (w, hh, x, y, z, ry, rx = 0) => { const g = new THREE.PlaneGeometry(w, hh); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / .62, uv.getY(i) * hh / .62); return g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)); };
  const lh = h - .22, ly = lh / 2 - .2; const lf = new THREE.Shape(); lf.moveTo(-bx, -.2 - ly); lf.lineTo(bx, -.2 - ly); lf.lineTo(bx, lh - .2 - ly); lf.lineTo(-bx, lh - .2 - ly); lf.closePath(); const khole = new THREE.Path(); khole.absarc(0, ky - .11 - ly, .27, 0, TAU); lf.holes.push(khole); const lfg = new THREE.ShapeGeometry(lf, 20); { const uv = lfg.attributes.uv, p = lfg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / .62, p.getY(i) / .62); } lfg.translate(0, ly, front + .012);
  mesh(mergeGeometries([lfg, pl(2 * bx, lh, 0, ly, back - .012, Math.PI), pl(depth, lh, -bx + .012, ly, mid, Math.PI / 2), pl(depth, lh, bx - .012, ly, mid, -Math.PI / 2), pl(2 * bx, depth, 0, -.19, mid, 0, -Math.PI / 2)]), lining, false);
  const esc = new THREE.Shape(); esc.absellipse(0, ky - .11, .26, .36, 0, TAU); const eh = new THREE.Path(kh.getPoints(20)); esc.holes.push(eh); const eg = new THREE.ExtrudeGeometry(esc, { depth: .02, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 28 }); const eg2 = eg.clone().translate(0, 0, front - t - .035); eg.translate(0, 0, front + .02);
  const trim = [eg, eg2]; for (const sx of [-1, 1]) for (const z of [front - t, back + t]) for (const y of [BENCH + .5, h - .42]) { trim.push(box(.62, .5, .05, sx * (bx + t - .28), y, z), box(.05, .5, .62, sx * (bx + t), y, z + (z < 0 ? .28 : -.28))); }
  trim.push(box(2 * bx + 2 * t + .06, .05, .06, 0, h - .02, front - t), box(2 * bx, .045, .05, 0, h - .03, front + .01), box(.05, .045, depth, -bx + .01, h - .03, mid), box(.05, .045, depth, bx - .01, h - .03, mid)); mesh(mergeGeometries(trim.map(g => { g = g.index ? g.toNonIndexed() : g; return g; })), brass);
  // the lid, hinged behind you
  const lid = W.lid = new THREE.Group(); lid.position.set(0, h, back + t); world.add(lid); const L = depth + 2 * t, w2 = 2 * (bx + t), lhgt = 1.05;
  mesh(mergeGeometries([box(w2, .2, L, 0, lhgt + .1, -L / 2), box(w2, lhgt, t, 0, lhgt / 2, -t / 2), box(w2, lhgt, t, 0, lhgt / 2, -L + t / 2), box(t, lhgt, L - 2 * t, -bx - t / 2, lhgt / 2, -L / 2), box(t, lhgt, L - 2 * t, bx + t / 2, lhgt / 2, -L / 2), box(w2 + .3, .1, L + .3, 0, lhgt + .25, -L / 2)].map(g => boardUV(g, .22))), wood, true, lid);
  const sky = starLid(); W.lidMat = lam({ map: sky, emissive: '#ffffff', emissiveMap: sky, emissiveIntensity: .1 }); const ceil = new THREE.PlaneGeometry(2 * bx, depth); ceil.rotateX(Math.PI / 2); ceil.translate(0, lhgt - .01, -L / 2); mesh(ceil, W.lidMat, false, lid);
  mesh(mergeGeometries([pl(2 * bx, lhgt, 0, lhgt / 2, -L + t + .012, 0), pl(2 * bx, lhgt, 0, lhgt / 2, -t - .012, Math.PI), pl(depth, lhgt, -bx + .012, lhgt / 2, -L / 2, Math.PI / 2), pl(depth, lhgt, bx - .012, lhgt / 2, -L / 2, -Math.PI / 2)]), lining, false, lid);
  W.setLid = k => { lid.rotation.x = 1.80 * k; };
  // moonlight through the keyhole
  W.beamU = { uA: { value: 1 }, uTime: { value: 0 } };
  const beamM = new THREE.ShaderMaterial({ uniforms: W.beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uA,uTime; varying vec2 v; void main(){ float e=1.-pow(abs(v.x*2.-1.),2.); float a=e*e*pow(1.-v.y,1.6)*smoothstep(1.,.45,v.y)*(.85+.15*sin(v.x*19.+uTime*.35)); gl_FragColor=vec4(vec3(.55,.72,1.)*a*uA*.42,1.);
    #include <colorspace_fragment>
  }` });
  const bm = []; const a0 = V(0, ky - .08, front + .02), a1 = V(.05, 1.36, -.92), dir = V().subVectors(a1, a0); for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI, side = V(Math.cos(an), Math.sin(an), 0), g = new THREE.BufferGeometry(), q = [a0.clone().addScaledVector(side, -.10), a0.clone().addScaledVector(side, .10), a1.clone().addScaledVector(side, .30), a1.clone().addScaledVector(side, -.30)]; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(p => p.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); bm.push(g); }
  W.beam = new THREE.Mesh(mergeGeometries(bm), beamM); W.beam.renderOrder = 5; world.add(W.beam);

  // ---------- the workshop ----------
  const benchTop = new THREE.PlaneGeometry(150, 74); { const uv = benchTop.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.4, uv.getY(i) * 1.7); } benchTop.rotateX(-Math.PI / 2); benchTop.translate(0, BENCH, -2); mesh(benchTop, lam({ map: A.bench, color: new THREE.Color(1.75, 1.95, 1.75) }), false);
  mesh(boardUV(mergeGeometries([box(150, 2.6, 1, 0, BENCH - 1.3, 35)]), .05), wood, false);
  const wallM = lam({ color: '#5a4a44', side: THREE.BackSide }), room = new THREE.BoxGeometry(230, 118, 190); room.translate(0, 21, 55); mesh(room, wallM, false).receiveShadow = false;
  const fl = new THREE.PlaneGeometry(230, 190); { const uv = fl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 3.3); } fl.rotateX(-Math.PI / 2); fl.translate(0, -36, 55); mesh(fl, lam({ map: A.floor }), false).receiveShadow = false;
  mesh(mergeGeometries([-90, -45, 0, 45, 90].map(x => boardUV(box(5, 6, 190, x, 76, 55), .03, true))), lam({ map: A.bench, color: '#6b5343' }), false).receiveShadow = false;
  // the window, the night, and the snow
  const wx = 7, wy = 23, ww = 46, wh = 40, wz = -39.4; W.skyU = { uTime: { value: 0 }, uMoon: { value: 1 } };
  const night = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.ShaderMaterial({ uniforms: W.skyU, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uTime,uMoon; varying vec2 v;
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float roof(float x,float s){ float i=floor(x*s),f=fract(x*s); float a=h(vec2(i,s)); return .10+.10*a+.11*max(0.,.5-abs(f-.5))*(a>.4?1.:.2); }
    void main(){ vec2 p=v*vec2(${(ww / wh).toFixed(3)},1.); vec3 c=mix(vec3(.050,.105,.26),vec3(.012,.026,.10),v.y);
      vec2 m=p-vec2(.80,.70); float r=length(m); float disc=smoothstep(.084,.080,r); float sea=.82+.18*smoothstep(.3,.7,h(floor(m*70.))*.25+.5+.35*sin(m.x*60.)*sin(m.y*47.+1.)); c+=vec3(.55,.70,1.)*(.10/(r*r*42.+.30))*uMoon; c=mix(c,vec3(1.25,1.22,1.05)*sea,disc);
      vec2 sg=floor(p*70.); float st=h(sg); c+=step(.985,st)*smoothstep(.45,.0,length(fract(p*70.)-.5))*(.5+.5*sin(uTime*1.3+st*900.))*step(.12,r)*.8;
      float y=roof(p.x+.13,5.); if(v.y<y+.09){ c=vec3(.030,.052,.12); if(v.y>y+.073) c=vec3(.26,.36,.60); }
      y=roof(p.x,3.2); if(v.y<y){ c=vec3(.014,.022,.055); if(v.y>y-.020) c=vec3(.42,.54,.82); vec2 w=p*vec2(26.,22.); vec2 wi=floor(w),wf=fract(w); if(h(wi+3.)>.72&&v.y<y-.05&&wf.x>.25&&wf.x<.72&&wf.y>.2&&wf.y<.8) c=vec3(1.1,.62,.20); }
      for(int i=0;i<4;i++){ float k=float(i),s=13.+k*9.; vec2 q=p*s+vec2(sin(uTime*.25+k*2.)*.8+k*7.,uTime*(1.35+.25*k)); vec2 id=floor(q); vec2 o=vec2(h(id),h(id+7.))*.6+.2; c+=vec3(.75,.85,1.)*smoothstep(.11,.02,length(fract(q)-o))*step(.72,h(id+19.))*(.62-.11*k); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); night.position.set(wx, wy, wz); world.add(night);
  const fr = [box(ww + 6, 3, 4, wx, wy + wh / 2 + 1.2, wz + 1.6), box(ww + 10, 2, 7, wx, wy - wh / 2 - .8, wz + 3)]; for (const k of [-1, 1]) fr.push(box(3, wh + 3, 4, wx + k * (ww / 2 + 1.2), wy, wz + 1.6)); for (const k of [-1, 0, 1]) fr.push(box(1.1, wh, 1.6, wx + k * ww / 4, wy, wz + 1)); for (const k of [-.17, .17]) fr.push(box(ww, 1.1, 1.6, wx, wy + k * wh, wz + 1));
  mesh(mergeGeometries(fr.map(g => boardUV(g, .05))), lam({ map: A.bench, color: '#a58d80' }), false);
  const drift = new THREE.SphereGeometry(1, 40, 10, 0, TAU, 0, Math.PI / 2); const ds = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ds.push(drift.clone().scale(ww / 8.2, .7 + rnd() * .9, .9).translate(wx + (i - 1.5) * ww / 4, wy + [-.5, -.17, .17][j] * wh + (j ? .5 : .1), wz + .9)); mesh(mergeGeometries(ds), lam({ color: '#cfdcff', emissive: '#34508c', emissiveIntensity: .5 }), false).receiveShadow = false;

  // ---------- toys and tools ----------
  const blob = canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 63); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(.55, 'rgba(0,0,0,.38)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), blobs = [];
  const mats = new Map(), soft = m => { if (!mats.has(m)) mats.set(m, lam({ map: m.map, color: m.map ? new THREE.Color(1.5, 1.42, 1.35) : m.color })); return mats.get(m); };
  A.toys.traverse(o => { if (o.isMesh) { o.material = soft(o.material); o.castShadow = o.receiveShadow = true; } });
  const take = (name, node) => { let o = A.toys.getObjectByName(name); if (node) { let f; o.traverse(q => { if (!f && q.name === node) f = q; }); o = f; } if (!o) throw new Error('missing model ' + (node || name)); return o.clone(true); };
  const put = (o, k, x, z, ry, { rx = 0, rz = 0, y = 0, shade = 1, cast = true } = {}) => { // stands on the bench, turning about the middle of its foot
    const inner = new THREE.Group(); o.position.set(0, 0, 0); inner.add(o); inner.rotation.set(rx, 0, rz); inner.scale.setScalar(S * k); inner.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(inner), c = b.getCenter(V()), s = b.getSize(V()); inner.position.set(-c.x, -b.min.y, -c.z);
    const g = new THREE.Group(); g.add(inner); g.position.set(x, BENCH + y, z); g.rotation.y = ry; world.add(g); if (!cast) g.traverse(q => { q.castShadow = false; });
    if (shade) { const p = new THREE.PlaneGeometry(s.x * 1.5 * shade, s.z * 1.5 * shade); p.rotateX(-Math.PI / 2); p.rotateY(ry); p.translate(x, BENCH + .02 + blobs.length * .0015, z); blobs.push(p); } g.userData = { h: s.y, y: BENCH + y, ry, x, z }; return g; };
  const toys = W.toys = []; const toy = (g, lo, hi, kind, amp = 1) => { toys.push({ g, lo, hi, kind, amp, v: 0, y: 0, hit: 0, side: toys.length % 2 ? 1 : -1, sway: 0, ry: g.userData.ry }); return g; };
  const chess = n => take('chess_set', n);
  toy(put(chess('piece_king_white'), 1.15, 5.6, -8.6, .3), 7, 12, 'hop', .8); toy(put(chess('piece_queen_black'), 1.15, 8.6, -6.6, -.2), 9, 14, 'hop', .9);
  [[4.0, -6.0], [5.9, -5.7], [7.2, -9.6], [7.6, -4.2], [3.6, -9.6]].forEach(([x, z], i) => toy(put(chess('piece_pawn_white_01'), 1.1, x, z, i), 14 + i * 2, 15 + i * 2, 'hop', 1.5));
  toy(put(chess('piece_knight_black_01'), 1.2, 10.8, -9.6, -2.4), 8, 13, 'hop', 1.1); toy(put(chess('piece_knight_white_01'), 1.2, 10.4, -3.6, 2.4), 11, 16, 'hop', 1.2); toy(put(chess('piece_rook_white_01'), 1.15, 11.6, -6.4, 0), 4, 9, 'hop', .7);
  toy(put(take('carved_wooden_elephant'), 1.25, -6.9, -6.6, -2.6), 0, 6, 'stomp', .9);
  toy(put(take('horse_statue_01'), 1.0, 1.0, -14.5, .5), 5, 12, 'rock', 1);
  toy(put(take('rubber_duck_toy'), .42, -9.6, -8.8, .75), 12, 19, 'bob', 1.2);
  toy(put(take('garden_gnome'), .50, 11.5, -17, -.45), 0, 9, 'sway', 1);
  const alarm = toy(put(take('alarm_clock_01'), 1.05, -4.6, -14.5, .22), 17, 23, 'shake', 1);
  toy(put(take('tea_set_01'), 1.0, 15.0, -11.0, -.8), 3, 8, 'stomp', .7);
  for (const n of ['houd_hand', 'minute_hand', 'second_hand']) alarm.getObjectByName(n)?.removeFromParent();   // replaced by hands that turn about the middle of the dial
  W.hands = [[.028, .0030], [.041, .0021]].map(([len, w], i) => { const s = new THREE.Shape(); s.moveTo(-w * .6, -len * .2); s.lineTo(w * .6, -len * .2); s.lineTo(w, len * .7); s.lineTo(0, len); s.lineTo(-w, len * .7); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#140c08', side: THREE.DoubleSide })); m.position.set(0, .0625, .0262 + i * .0008); alarm.getObjectByName('alarm_clock_01').add(m); return m; });
  put(take('mantel_clock_01'), 1.0, 22, -24, -.45, { cast: false }); put(take('book_encyclopedia_set_01'), 1.0, -29, -20, .5, { cast: false });
  put(take('wooden_candlestick'), 1.1, -19.5, -20.5, 0, { cast: false }); put(take('brass_vase_04'), 1.0, -15.5, -24, .8, { cast: false });
  put(take('hand_plane_no4'), 1.0, -9.5, 8.5, 2.4); put(take('wooden_hammer_01'), 1.0, 9.8, 6.5, .5, { rx: Math.PI / 2, shade: .8 }); put(take('round_spectacles'), 1.0, 2.6, 9.0, 2.9, { shade: .6 });
  put(take('vintage_hand_drill'), 1.0, 19, 3, .9, { rx: Math.PI / 2, shade: .8 }); put(take('flathead_screwdriver'), 1.0, -13.5, 2.2, .6, { rx: Math.PI / 2, shade: .8 });
  put(take('wooden_bookshelf_worn'), 1.0, -52, -28, .45, { shade: 0, cast: false }).position.y = -36;
  const lamp = put(take('vintage_oil_lamp'), .62, -12.6, -3.4, .3, { cast: false }); W.lamp = lamp; lamp.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive.set('#ffb56b'); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = .45; } });
  const bl = new THREE.Mesh(mergeGeometries(blobs), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); bl.renderOrder = 1; world.add(bl);
  // the lamp's flame, its glass, its halo
  const top = BENCH + lamp.userData.h, F = W.flame = V(-12.6, top + 2.2, -3.4); W.flameU = { uTime: { value: 0 }, uA: { value: 1 } };
  const chim = new THREE.LatheGeometry([[1.0, 0], [1.05, .4], [1.7, 1.8], [1.75, 2.8], [1.0, 4.6], [.8, 7.2], [.86, 7.4]].map(p => new THREE.Vector2(...p)), 28); const glassM = new THREE.ShaderMaterial({ uniforms: W.flameU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec3 n,e; varying float y; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; y=position.y; gl_Position=projectionMatrix*p; }', fragmentShader: `varying vec3 n,e; varying float y; uniform float uA; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.2); gl_FragColor=vec4(vec3(1.,.62,.28)*(f*.55+.10*exp(-pow(y-2.2,2.)*.35))*uA,1.);
    #include <colorspace_fragment>
  }` }); const cg = new THREE.Mesh(chim, glassM); cg.position.set(F.x, top - .1, F.z); cg.renderOrder = 4; world.add(cg);
  const glow = (w, h2, frag) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h2), new THREE.ShaderMaterial({ uniforms: W.flameU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c; }', fragmentShader: `varying vec2 v; uniform float uTime,uA; void main(){ ${frag}
    #include <colorspace_fragment>
  }` })); m.position.copy(F); m.renderOrder = 5; m.frustumCulled = false; world.add(m); return m; };
  glow(1.7, 3.6, 'vec2 p=v; p.x+=.10*sin(uTime*7.+v.y*3.)*(v.y+1.)*.5; float w=.62*sqrt(max(0.,1.-pow(abs(p.y*1.05+.35),1.6)))*(1.-.5*smoothstep(-.2,1.,p.y)); float a=smoothstep(w,w*.35,abs(p.x))*smoothstep(-1.,-.6,p.y)*smoothstep(1.,.3,p.y); gl_FragColor=vec4(mix(vec3(1.,.38,.06),vec3(1.,.92,.62),a)*a*(.35+.65*uA)*1.4,1.);');
  glow(26, 26, 'float r=length(v); float a=pow(max(0.,1.-r),2.6); gl_FragColor=vec4(vec3(1.,.50,.18)*a*.42*uA*(.95+.05*sin(uTime*9.)),1.);');

  // ---------- light ----------
  const spot = W.spot = new THREE.SpotLight('#ffb469', 0, 0, 1.18, .45, 1.6); spot.position.copy(F); spot.position.y += 3; spot.target.position.set(3.0, -1, -6.5); spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.camera.near = 3; spot.shadow.camera.far = 60; spot.shadow.bias = -.0012; spot.shadow.normalBias = .04; world.add(spot, spot.target);
  W.moon = new THREE.DirectionalLight('#8db4ff', 0); W.moon.position.set(5, 16, -22); world.add(W.moon, W.moon.target);
  W.hemi = new THREE.HemisphereLight('#6f86c8', '#6b3f22', 0); world.add(W.hemi);

  // ---------- snow that finds its way indoors at midnight ----------
  const N = 900, sp = new Float32Array(N * 3), sr = new Float32Array(N); for (let i = 0; i < N; i++) { sp.set([(rnd() - .5) * 34, rnd() * 18, (rnd() - .5) * 34 - 5], i * 3); sr[i] = rnd(); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(sr, 1));
  W.snowU = { uTime: { value: 0 }, uA: { value: 0 }, uPx: { value: 900 } }; W.snow = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: W.snowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aR; uniform float uTime,uPx; varying float vA; void main(){ vec3 p=position; p.y=mod(p.y-uTime*(.35+.35*aR),18.); p.x+=sin(uTime*.4+aR*40.)*.8; p.z+=cos(uTime*.33+aR*70.)*.8; vA=smoothstep(0.,1.5,p.y)*smoothstep(18.,14.,p.y)*(.6+.4*sin(uTime*2.+aR*90.)); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(26.,uPx*(.035+.05*aR)/-m.z); vA*=smoothstep(.5,1.6,-m.z); }', fragmentShader: `uniform float uA; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),1.6); gl_FragColor=vec4(vec3(.72,.85,1.)*a*vA*uA,1.);
    #include <colorspace_fragment>
  }` })); W.snow.frustumCulled = false; world.add(W.snow);

  W.kick = (t, v) => { for (const o of toys) if (t >= o.lo && t <= o.hi) { o.hit = Math.min(1.3, o.hit + v); if (o.kind === 'hop' && o.y < .05) { o.v = 3.4 * Math.sqrt(o.amp) * (.7 + v * .5); o.side *= -1; } } };
  W.dance = (dt, time, on) => { // toys move only as far as they are awake
    for (const o of toys) { const g = o.g, u = g.userData; o.hit *= Math.exp(-dt * 4.5); if (o.kind === 'hop') { o.v -= 13 * dt; o.y = Math.max(0, o.y + o.v * dt); if (!o.y) o.v = 0; g.position.y = u.y + o.y; const sq = o.y ? 1 : 1 - .10 * o.hit * on; g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); g.rotation.z = o.side * .10 * Math.min(1, o.y); g.rotation.y += o.y * o.side * dt * .9; continue; }
      o.sway += (o.hit * o.amp - o.sway) * Math.min(1, dt * 14); const k = o.sway * on;
      if (o.kind === 'stomp') { g.rotation.z = .10 * k * Math.sin(time * 9); g.position.y = u.y + .25 * k * Math.abs(Math.sin(time * 9)); }
      if (o.kind === 'rock') { g.rotation.x = .13 * k * Math.sin(time * 5.5); g.position.y = u.y + .2 * Math.abs(g.rotation.x); g.rotation.y = u.ry + .25 * on * Math.sin(time * .7); }
      if (o.kind === 'bob') { const q = 1 - .13 * k * Math.abs(Math.sin(time * 8)); g.scale.set(2 - q, q, 2 - q); g.rotation.y = u.ry + .35 * k * Math.sin(time * 4); }
      if (o.kind === 'sway') { g.rotation.z = .07 * on * Math.sin(time * 2.6) * (.4 + k); g.rotation.y = u.ry + .2 * on * Math.sin(time * 1.3); }
      if (o.kind === 'shake') { g.rotation.z = .06 * k * Math.sin(time * 45); g.position.y = u.y + .15 * k * Math.abs(Math.sin(time * 31)); } } };
  W.clock = m => { W.hands[0].rotation.z = -m / 720 * TAU; W.hands[1].rotation.z = -m / 60 * TAU; };
  return W;
}
