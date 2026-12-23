// Everything you can see. All shapes and textures are generated here; nothing is downloaded.
import * as THREE from 'three';
import { U, TREE, CABIN, MOON, LIGHT, HASH, lit, Builder, smin, cone, sculpt, lamps, quads, QUAD, rand, ss } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const R = rand(1224);
const WARM = ['#ffb348', '#ffc56b', '#ffa531', '#ffd28a'], JEWEL = ['#ff3b30', '#35d06a', '#4aa3ff', '#ff5fae', '#ffd23f'];

export function groundY(x, z) {
  const d = Math.hypot(x, z + 4), k = ss(13, 45, d);
  let y = .05 * Math.sin(x * .55 + 1) * Math.sin(z * .48) * ss(2, 7, d);
  y += k * (1.4 * Math.sin(x * .07 + .6) * Math.cos(z * .06) + .5 * Math.sin(x * .19) * Math.sin(z * .17 + 1));
  return y + ss(48, 120, d) * (9 + 7 * Math.sin(Math.atan2(z, x) * 3 + 1) + 4 * Math.sin(Math.atan2(z, x) * 7));
}

let noiseMap = null;
/** Smooth tiling noise, two independent layers in r and g. A texture lookup is far cheaper than computing it per pixel. */
function noise() {
  if (noiseMap) return noiseMap; const N = 128, d = new Uint8Array(N * N * 4), r = rand(5), G = [0, 1].map(() => Float32Array.from({ length: 32 * 32 }, r)), f = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 2; k++) { const u = x / 4, v = y / 4, i = u | 0, j = v | 0, a = f(u - i), b = f(v - j), at = (p, q) => G[k][(p & 31) + (q & 31) * 32]; d[(y * N + x) * 4 + k] = 255 * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return noiseMap = t;
}
export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uAurora,uFlash; varying vec3 d; void main(){ vec3 n=normalize(d); float h=max(n.y,0.);
      vec3 c=mix(vec3(.024,.046,.120),vec3(.003,.007,.028),pow(h,.55));
      c+=vec3(.0,.10,.075)*uAurora*exp(-h*3.2)*(.6+.4*-n.z);
      float m=max(0.,dot(n,vec3(${MOON.toArray()}))); c+=vec3(.16,.20,.30)*(pow(m,60.)*.5+pow(m,9.)*.14);
      c+=vec3(.05,.045,.03)*uFlash; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      // a little noise hides banding in the dark gradient
      gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.*1.5; }`,
  })); dome.renderOrder = 10; // after everything solid, so only the sky you can see is painted
  dome.frustumCulled = false; scene.add(dome);

  const stars = [];
  for (let i = 0; i < 1500; i++) {
    const band = R() < .45; let a = R() * TAU, y = Math.pow(R(), .8);
    let v = V(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    if (band) { a = R() * Math.PI; v = V(Math.cos(a), Math.sin(a), (R() + R() + R() - 1.5) * .35).normalize().applyAxisAngle(V(0, 1, 0), .7); if (v.y < .05) continue; }
    if (v.dot(MOON) > .985) continue;
    stars.push({ p: v.multiplyScalar(420).toArray(), c: ['#ffffff', '#cfe0ff', '#ffe9cf'][i % 3], s: (.7 + 2.3 * Math.pow(R(), 7)) * 1.7 });
  }
  const st = lamps(stars, 'on=1.9;', { halo: .5 }); st.renderOrder = -9; scene.add(st);

  const moon = new THREE.Mesh(new THREE.PlaneGeometry(74, 74), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${HASH} varying vec2 v; void main(){ float r=length(v)*2.6; float disc=smoothstep(1.,.975,r);
      float sea=n2(v*7.+3.)*.6+n2(v*15.+9.)*.3; float cr=n2(v*34.);
      vec3 c=vec3(1.3,1.24,1.1)*(.98-.30*smoothstep(.36,.62,sea)-.07*cr)*(1.-.22*r*r);
      float halo=pow(max(0.,1.-length(v)),3.)*.42;
      gl_FragColor=vec4(mix(vec3(.62,.72,.95),c,disc),max(disc,halo));
      #include <colorspace_fragment>
    }`,
  })); moon.position.copy(MOON).multiplyScalar(400); moon.lookAt(0, 0, 0); moon.renderOrder = -6; scene.add(moon);

  // aurora: hanging curtains, additive
  const mk = (r, y0, h, a0, a1, seed, tint) => {
    const g = new THREE.PlaneGeometry(1, 1, 120, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + .5, v = p.getY(i) + .5, a = a0 + (a1 - a0) * u, rr = r + 22 * Math.sin(u * 9 + seed) + 11 * Math.sin(u * 21 + seed * 2);
      p.setXYZ(i, Math.sin(a) * rr, y0 + v * h + 14 * Math.sin(u * 5 + seed), -Math.cos(a) * rr);
    }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...U, uN: { value: noise() }, uS: { value: seed }, uC: { value: new THREE.Color(tint) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uS; varying vec2 v; void main(){ v=uv; vec3 p=position; p.xz*=1.+.05*sin(uTime*.13+uv.x*8.+uS)+.02*sin(uTime*.31+uv.x*23.);
        p.y+=6.*sin(uTime*.17+uv.x*6.+uS); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D uN; float n1(float x){ return texture2D(uN,vec2(x/32.,.37)).r; } uniform float uTime,uS,uAurora,uBeat; uniform vec3 uC; varying vec2 v; void main(){
        float x=v.x*26.+uS*7.; float fold=n1(x*.35+uTime*.10), ray=n1(x*3.1-uTime*.35)*.55+n1(x*9.+uTime*.5)*.45;
        float len=.35+.65*fold; float y=v.y/len; float body=smoothstep(0.,.10,v.y)*exp(-y*2.6)*(.12+1.9*ray*ray*ray*1.7);
        body*=smoothstep(.0,.12,v.x)*smoothstep(1.,.88,v.x)*(.25+.95*smoothstep(.25,.75,fold))*(1.-smoothstep(.8,1.,v.y));
        vec3 c=mix(uC,vec3(.45,.16,.80),smoothstep(.12,.75,v.y)); c=mix(c,vec3(.85,.20,.45),smoothstep(.06,.0,v.y)*.5);
        gl_FragColor=vec4(c*body*uAurora*.33*(1.+.25*uBeat),1.);
        #include <colorspace_fragment>
      }`,
    })); m.frustumCulled = false; m.renderOrder = -7; scene.add(m);
  };
  mk(260, 62, 130, -1.75, .95, 1.3, '#17f59a'); mk(300, 100, 150, -.5, 2.6, 4.1, '#1fe0b8'); mk(280, 95, 140, 2.4, 4.7, 7.7, '#26f08a');
}

function groundTexture(trees) {   // soft moon shadows, contact shade and a trodden path, painted once
  const S = 1024, W = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  const px = x => (x / W + .5) * S, pz = z => ((z + 8) / W + .5) * S, k = S / W;
  const blob = (x, z, r, a, col = '20,34,84') => { const q = g.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r * k); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.45, `rgba(${col},${a * .6})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(px(x) - r * k, pz(z) - r * k, 2 * r * k, 2 * r * k); };
  const sx = -MOON.x / MOON.y, sz = -MOON.z / MOON.y;
  g.filter = 'blur(3px)';
  const shadow = (x, z, r, h, a) => { g.fillStyle = `rgba(26,44,104,${a})`; g.beginPath(); const L = Math.hypot(sx, sz), nx = -sz / L * r, nz = sx / L * r;
    g.moveTo(px(x + nx), pz(z + nz)); g.lineTo(px(x + sx * h * .8), pz(z + sz * h * .8)); g.lineTo(px(x - nx), pz(z - nz)); g.fill(); g.beginPath(); g.arc(px(x), pz(z), r * k, 0, 7); g.fill(); };
  for (const t of trees) if (Math.abs(t.x) < 31 && Math.abs(t.z + 8) < 31) { shadow(t.x, t.z, t.s * .2, t.s, .34); blob(t.x, t.z, t.s * .34, .5); }
  shadow(CABIN.x, CABIN.z, 2.6, 3.2, .34);
  g.filter = 'none';
  blob(0, -9, 4.4, .42); blob(CABIN.x, CABIN.z, 5, .4); blob(-3.9, -5.7, .95, .4); blob(3.7, -5.3, .9, .3); blob(5.4, -7.2, .9, .3);
  for (const s of [-1, 1]) blob(2.3 * s, -4.2, .4, .5);
  // footprints wandering in from behind, stopping where you stand
  for (let i = 0; i < 46; i++) { const u = i / 45, z = 20 * (1 - u) + .3, x = 2.4 * Math.sin(u * 4) * (1 - u) + (i % 2 ? .13 : -.13);
    g.fillStyle = 'rgba(30,48,110,.42)'; g.beginPath(); g.ellipse(px(x), pz(z), 1.3, 2.7, .1, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export function buildGround(scene, trees) {
  const P = [], I = [], rings = [0]; for (let r = .5; r < 260; r *= 1.085) rings.push(r); const A = 96;
  for (const r of rings) for (let a = 0; a < A; a++) { const x = Math.cos(a / A * TAU) * r, z = Math.sin(a / A * TAU) * r - 4; P.push(x, groundY(x, z), z); }
  for (let i = 0; i < rings.length - 1; i++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, p = i * A; I.push(p + a, p + b, p + A + a, p + b, p + A + b, p + A + a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, uMap: { value: groundTexture(trees) }, uN: { value: noise() } },
    vertexShader: `${LIGHT} varying vec3 w,n,vL; void main(){ w=position; n=normal; vL=lightAt(w,normalize(n)); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `${LIGHT}${HASH} uniform sampler2D uMap,uN; varying vec3 w,n,vL; void main(){
      vec3 e=cameraPosition-w; float d=length(e);
      vec2 q=w.xz; float near=exp(-d*.12); vec2 b=(texture2D(uN,q*.072).rg-.5)*.20+(texture2D(uN,q*.344).rg-.5)*.22;
      vec3 L=vL*(1.+near*dot(b,vec2(1.1,-1.7))); vec2 uv=vec2(w.x/64.+.5,.5-(w.z+8.)/64.); vec3 sh=vec3(1.); if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) sh=texture2D(uMap,uv).rgb;
      vec3 c=film(vec3(.86,.91,1.)*L*sh);
      if(d<13.){ vec2 g=floor(q*70.); float s=h21(g); if(s>.988){ float tw=pow(.5+.5*sin(s*9000.+dot(e,vec3(7.,5.,6.))*2.2),14.); vec2 f=fract(q*70.)-.5;
        c+=tw*smoothstep(.45,.1,length(f))*(1.-d/13.)*(vec3(.55,.7,1.)+L*1.2); } }
      gl_FragColor=vec4(mix(c,FOG*1.7,fogAt(d)),1.);
      #include <colorspace_fragment>
    }`,
  })); scene.add(m);
}

function pineGeometry(tiers, k, seed) {
  const r = rand(seed), P = [], C = [], I = []; const snow = new THREE.Color('#e9f1ff'), dark = new THREE.Color('#12352c'), tip = new THREE.Color('#2d5c4a');
  const v = (x, y, z, c, g = 0) => { P.push(x, y, z); C.push(c.r, c.g, c.b, g); return P.length / 3 - 1; };
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, y0 = .06 + .80 * u, R0 = .245 * Math.pow(1 - u, .82) + .022, h = (.30 - .13 * u) * (7 / tiers) ** .4, a0 = r() * 9;
    const top = v(0, y0 + h, 0, dark), ringA = [], ringB = [];
    for (let i = 0; i < k * 2; i++) { const a = a0 + i / (k * 2) * TAU, out = i % 2 === 0, j = .80 + .36 * r();
      const rm = R0 * (out ? .56 : .36) * j; ringA.push(v(Math.cos(a) * rm, y0 + h * .42 - (out ? 0 : .010), Math.sin(a) * rm, snow));
      const ro = R0 * (out ? 1.04 : .66) * j; ringB.push(v(Math.cos(a) * ro, y0 - (out ? .045 : -.018) + .02 * r(), Math.sin(a) * ro, out ? (r() < .38 ? snow : tip) : dark)); }
    const under = v(0, y0 + h * .30, 0, dark);
    for (let i = 0; i < k * 2; i++) { const j = (i + 1) % (k * 2); I.push(top, ringA[j], ringA[i], ringA[i], ringA[j], ringB[i], ringA[j], ringB[j], ringB[i], under, ringB[i], ringB[j]); }
  }
  const tr = new THREE.Color('#2a1a14'), b = [], c = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.push(v(Math.cos(a) * .022, -.03, Math.sin(a) * .022, tr)); c.push(v(Math.cos(a) * .02, .16, Math.sin(a) * .02, tr)); }
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; I.push(b[i], c[i], b[j], c[i], c[j], b[j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function planForest() {
  const list = []; let tries = 0;
  while (list.length < 620 && tries++ < 30000) {
    const a = R() * TAU, d = 13.5 + 95 * Math.pow(R(), 1.45), x = Math.cos(a) * d, z = Math.sin(a) * d - 5;
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 6.5 || (x < -6 && x > -11 && z > -12 && z < -6)) continue;
    if (Math.hypot(x, z + 9) < 9.5) continue;
    const s = (4.6 + 6.5 * R()) * (d > 40 ? 1.35 : 1);
    if (list.some(t => Math.hypot(t.x - x, t.z - z) < (d < 40 ? .21 : .15) * (s + t.s))) continue;
    list.push({ x, z, s, d, y: groundY(x, z), a: R() * TAU });
  }
  return list;
}
export function buildForest(scene, trees) {
  const near = trees.filter(t => t.d < 30), far = trees.filter(t => t.d >= 30), M = new THREE.Matrix4(), q = new THREE.Quaternion(), lights = [];
  const sway = `float sw=pos.y*pos.y*.012*sin(uTime*.7+instanceMatrix[3].x); pos.x+=sw; pos.z+=sw*.6;
    float wf=uForest*1.25-(length(instanceMatrix[3].xz+vec2(0.,5.))-13.)/95., wk=smoothstep(0.,.12,wf); col.a=.04*wk; col.rgb*=mix(vec3(1.),vec3(1.4,1.,.58),wk*col.r);`;
  // Split by direction from the clearing, so the trees behind you are not drawn at all.
  scene.userData.forest = [];
  const put = (list, geos, sectors, defs) => { const mats = lit(defs, {}, '', sway); geos.forEach((g, gi) => { for (let k = 0; k < sectors; k++) {
    const sub = list.filter((t, i) => i % geos.length === gi && Math.floor((Math.atan2(t.z + 5, t.x) / TAU + .5) * sectors * .99999) === k); if (!sub.length) continue; const m = new THREE.InstancedMesh(g, mats, sub.length);
    sub.forEach((t, i) => { q.setFromAxisAngle(V(0, 1, 0), t.a); m.setMatrixAt(i, M.compose(V(t.x, t.y - .1, t.z), q, V(t.s * (.92 + .3 * R()), t.s, t.s * (.92 + .3 * R())))); });
    m.computeBoundingSphere(); m.boundingSphere.radius += .5; scene.add(m); if (defs.FAR) scene.userData.forest.push(m);
  } }); };
  put(near, [pineGeometry(11, 8, 3), pineGeometry(10, 7, 8), pineGeometry(12, 8, 5)], 6, {}); const dim = pineGeometry(5, 6, 4); for (const [a, b] of [[30, 48], [48, 72], [72, 999]]) put(far.filter(t => t.d >= a && t.d < b), [dim], 12, { FAR: 1 });
  for (const t of trees) { const n = t.d < 26 ? 64 : t.d < 45 ? 16 : t.d < 70 ? 7 : 3;
    const pal = R() < .7 ? WARM : JEWEL;
    for (let i = 0; i < n; i++) { const u = Math.pow((i + .5) / n, 1.25) * .84, a = i * 2.4 + t.a, r = (.285 * Math.pow(1 - u, .85) + .02) * t.s;
      lights.push({ p: [t.x + Math.cos(a) * r, t.y + (.06 + u) * t.s, t.z + Math.sin(a) * r], c: pal[i % pal.length], s: t.d < 45 ? .26 : .42, k: (t.d - 13) / 95 }); } }
  const L = lamps(lights, `float f=uForest*1.25-key; on=smoothstep(0.,.10,f)*(1.+2.5*smoothstep(.16,.02,f)*step(0.,f)+.35*uBeat);`); scene.add(L);
}

function boughTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), r = rand(77); g.lineCap = 'round';
  const needle = (x, y, a, l, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const twig = (x0, y0, a, len, l) => {
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len); g.stroke();
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < len / 2.1; i++) { const u = i / (len / 2.1), x = x0 + Math.cos(a) * len * u, y = y0 + Math.sin(a) * len * u, k = l * (1 - .45 * u);
      const h = 138 + r() * 22, li = pass ? 25 + r() * 20 : 13 + r() * 9;
      for (const s of [-1, 1]) needle(x, y, a + s * (.62 + r() * .5), k * (.8 + .4 * r()), `hsl(${h},${42 + r() * 18}%,${li}%)`, 3.4); }
  };
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) twig(18 + i * 46, 128, s * (.78 - i * .035), 122 - i * 9, 25);
  twig(4, 128, 0, 480, 30);
  for (let i = 0; i < 40; i++) { const x = 40 + r() * 420, y = 128 + (r() - .5) * 170 * (1 - x / 640); if (g.getImageData(x, y, 1, 1).data[3] < 200) continue;
    g.fillStyle = `rgba(236,244,255,${.55 + .4 * r()})`; g.beginPath(); g.ellipse(x, y, 3 + 7 * r(), 2 + 3 * r(), r() * 3, 0, 7); g.fill(); }
  // spread colour into the clear pixels so edges never show a dark fringe
  const im = g.getImageData(0, 0, 512, 256), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 26; d[i + 1] = 58; d[i + 2] = 44; d[i + 3] = 0; } 
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), 512, 256); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const TREE_H = 10, treeR = y => 3.45 * Math.pow(Math.max(0, 1 - (y - .5) / (TREE_H - .4)), .92);
export function buildGreatTree(scene) {
  const G = new THREE.Group(); G.position.copy(TREE); scene.add(G);
  const b = new Builder();
  b.cyl(.2, .34, 1.4, '#3b2618', { at: [0, .6, 0] });
  b.add(new THREE.ConeGeometry(2.25, 8.8, 26, 10), '#1b4a35', { at: [0, 5.1, 0], paint: (v, n, c) => c.multiplyScalar(.7 + .5 * R()) });
  G.add(new THREE.Mesh(b.geometry(), lit()));
  // one bough: two crossed, drooping ribbons
  const P = [], UV = [], N = [], I = [], seg = 4;
  for (let r = 0; r < 2; r++) { const tilt = r ? 1.0 : -.42, b0 = P.length / 3;
    for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) { const u = i / seg, w = .37 * s; P.push(w * Math.cos(tilt), -.20 * u * u + .05 * Math.sin(u * 3) + w * Math.sin(tilt) * (r ? .55 : 1), u); UV.push(u, s * .5 + .5); N.push(s * .35, .8, .45); }
    for (let i = 0; i < seg; i++) { const a = b0 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  const spots = [], layers = 25;
  for (let l = 0; l < layers; l++) { const u = l / (layers - 1), y = .75 + (TREE_H - 1.0) * Math.pow(u, .93), r = treeR(y), n = Math.max(5, Math.round(6 + r * 9.5));
    for (let i = 0; i < n; i++) { const a = (i + (l % 2) * .5 + (R() - .5) * .5) / n * TAU, len = Math.min(r * 1.0, .62 + r * .36) * (.92 + .22 * R()); spots.push({ y: y + (R() - .5) * .16, a, len, r0: Math.max(0, r - len), droop: .42 - .72 * u * u + (R() - .5) * .16 }); } }
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uMap: { value: boughTexture() } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `${LIGHT} varying vec2 v; varying vec3 vL; varying float vF; void main(){ v=uv; vec3 p=position; p.y+=.02*sin(uTime*1.1+instanceMatrix[3].x*3.+instanceMatrix[3].y*2.)*p.z;
      mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(p,1.); vec3 n=normalize(mat3(M)*normal); float edge=smoothstep(.05,.8,p.z);
      vL=lightAt(w.xyz,n)*(.30+.95*edge);
      float ly=w.y/10.; float lit=smoothstep(ly-.02,ly+.05,uTree); vL+=vec3(1.0,.50,.16)*lit*uGlow*(.10+.30*edge);
      vec4 mv=viewMatrix*w; vF=fogAt(length(mv.xyz)); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${LIGHT} uniform sampler2D uMap; varying vec2 v; varying vec3 vL; varying float vF; void main(){ vec4 t=texture2D(uMap,v);
      float a=clamp((t.a-.42)/max(fwidth(t.a),.001)+.5,0.,1.); if(a<.02) discard; gl_FragColor=vec4(mix(film(t.rgb*vL*.80),FOG*1.7,vF),a);
      #include <colorspace_fragment>
    }`,
  });
  const m = new THREE.InstancedMesh(g, mat, spots.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const boughs = spots.map(s => { q.setFromEuler(new THREE.Euler(s.droop, s.a, 0, 'YXZ')); const o = V(Math.sin(s.a) * s.r0, s.y, Math.cos(s.a) * s.r0), m = new THREE.Matrix4().compose(o, q, V(s.len * 1.15, s.len * 1.1, s.len * 1.3)); return { m, a: s.a, tip: V(Math.sin(s.a) * (s.r0 + s.len * .6), s.y, Math.cos(s.a) * (s.r0 + s.len * .6)), d: 0 }; });
  // Nearest boughs first, and none on the far side: hidden needles then cost the headset almost nothing.
  const from = V(1e9, 0, 0), arrange = eye => {
    if (Math.hypot(eye.x - from.x, eye.z - from.z) < .35) return; from.copy(eye); const x = eye.x - TREE.x, y = eye.y, z = eye.z - TREE.z, az = Math.atan2(x, z);
    const seen = boughs.filter(b => Math.cos(b.a - az) > -.35 || b.tip.y > 8.6); for (const b of seen) b.d = Math.hypot(b.tip.x - x, b.tip.y - y, b.tip.z - z); seen.sort((a, b) => a.d - b.d).forEach((b, i) => m.setMatrixAt(i, b.m)); m.count = seen.length; m.instanceMatrix.needsUpdate = true;
  }; arrange(V(0, 1.6, 0)); m.renderOrder = 5;
  m.frustumCulled = false; G.add(m);

  const lights = [], n = 860, W = TREE.toArray();
  for (let i = 0; i < n; i++) { const u = i / n, y = .8 + 8.9 * (1 - Math.sqrt(1 - u * .985)), a = u * TAU * 15 + (R() - .5) * .12, r = treeR(y) * (.97 + .07 * R()) + .12;
    lights.push({ p: [W[0] + Math.sin(a) * r, y - .06 + .05 * Math.sin(i * .7), W[2] + Math.cos(a) * r], c: i % 4 ? WARM[i % 4] : JEWEL[(i / 4 | 0) % 5], s: .19, k: y / 10 }); }
  scene.add(lamps(lights, `float f=uTree*1.02-key; on=smoothstep(0.,.02,f)*(1.+3.*smoothstep(.06,.0,f)*step(0.,f)+.45*uBeat);
    float wave=.5+.5*sin(key*22.-uTime*3.2+atan(aP.x,aP.z+9.)*2.); on*=mix(1.,.45+1.25*wave,uParty);`));

  // ornaments
  const spotsO = []; for (let i = 0; i < 120; i++) { const u = (i + .5) / 120, y = 1.0 + 8.1 * (1 - Math.sqrt(1 - u * .97)), a = i * 2.39996, r = treeR(y) * .97 + .04; spotsO.push([Math.sin(a) * r, y - .22, Math.cos(a) * r, .10 + .06 * R()]); }
  const O = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 9), glass(), spotsO.length), pal = ['#d4142a', '#e8b64a', '#d4142a', '#dfe8f5', '#1f7a4d', '#e8b64a', '#2a5bd0'];
  spotsO.forEach((s, i) => { O.setMatrixAt(i, M.makeScale(s[3], s[3], s[3]).setPosition(s[0], s[1], s[2])); O.setColorAt(i, new THREE.Color(pal[i % pal.length])); }); O.frustumCulled = false; G.add(O);

  // presents
  const pb = new Builder(), cols = [['#b3202c', '#f3d27a'], ['#1d5c48', '#f4efe2'], ['#e9e2d0', '#b3202c'], ['#274a9c', '#e6eefc'], ['#c98f2e', '#7a1420'], ['#6b2d79', '#f3d27a']];
  for (let i = 0; i < 17; i++) { const a = -1.35 + i / 16 * 2.7 + (R() - .5) * .1, r = 2.45 + (i % 3) * .36, w = .36 + .34 * R(), h = .24 + .34 * R(), d = .34 + .26 * R(), [c, rb] = cols[i % 6];
    pb.push(Math.sin(a) * r, .02, Math.cos(a) * r, 0, a + (R() - .5), 0);
    pb.box(w, h, d, c, { at: [0, h / 2, 0] }).box(w + .03, .055, d + .03, c, { at: [0, h - .02, 0] }).box(.065, h + .02, d + .04, rb, { at: [0, h / 2, 0] }).box(w + .04, h + .02, .065, rb, { at: [0, h / 2, 0] });
    for (const s of [-1, 1]) pb.torus(.065, .02, rb, { at: [.065 * s, h + .055, 0], rot: [0, .5 * s, .5 * s], scale: [1.25, .8, 1.6] }, 14, 6); pb.ball(.032, rb, { at: [0, h + .04, 0] }, 8, 6); pb.pop(); }
  G.add(new THREE.Mesh(pb.geometry(), lit()));

  // the star that finally rests on top
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .2 : .5; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const top = new THREE.Mesh(new Builder().add(new THREE.ExtrudeGeometry(sh, { depth: .04, bevelThickness: .1, bevelSize: .12, bevelOffset: -.12, bevelSegments: 1 }), '#ffcf5c', { at: [0, 0, -.02], glow: .75, paint: (v, n, c) => { c.multiplyScalar(.7 + .5 * Math.max(0, n.y * .5 + n.x * .4 + .5)); } }).geometry(), lit());
  top.position.set(0, TREE_H + .35, 0); G.add(top);
  return { group: G, arrange, top, topWorld: V(TREE.x, TREE_H + .35, TREE.z) };
}

/** Shiny baubles: a tiny made-up night sky is reflected in the shader. */
export function glass(alpha = false) {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: alpha, depthWrite: !alpha,
    vertexShader: `${LIGHT} varying vec3 w,n,c,vL; varying float g; ${alpha ? 'attribute float aG;' : ''} void main(){ mat4 M=modelMatrix*instanceMatrix; vec4 q=M*vec4(position,1.); w=q.xyz; n=normalize(mat3(M)*normal); c=instanceColor; g=${alpha ? 'aG' : '0.'}; vL=lightAt(w,n); gl_Position=projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `${LIGHT} varying vec3 w,n,c,vL; varying float g; void main(){ vec3 N=normalize(n),E=normalize(cameraPosition-w),r=reflect(-E,N); float f=pow(1.-max(0.,dot(N,E)),3.);
      vec3 env=mix(vec3(.05,.08,.18),vec3(.02,.035,.10),r.y*.5+.5)+vec3(.30,.36,.50)*smoothstep(-.02,-.6,r.y);
      env+=vec3(1.,.95,.85)*3.*smoothstep(.985,.995,dot(r,vec3(${MOON.toArray()})));
      float dots=smoothstep(.75,1.,sin(r.x*19.+r.y*7.)*sin(r.y*17.)*sin(r.z*15.+2.)); env+=vec3(1.,.6,.25)*(dots*3.+.35)*(.15+uGlow);
      env+=vec3(1.,.55,.2)*.5*smoothstep(.2,.9,-r.y*.3+r.z*.4+.4)*uGlow; env+=vec3(.05,.5,.32)*uAurora*smoothstep(.1,.7,r.y)*.6;
      vec3 k=c*(vL*.55)+env*mix(c*1.25+.06,vec3(1.),f)+c*g*2.2;
      gl_FragColor=vec4(film(k),${alpha ? 'clamp(.38+f*.9+g+dot(env,vec3(.12)),0.,1.)' : '1.'});
      #include <colorspace_fragment>
    }`,
  });
}

export function buildCabin(scene) {
  const b = new Builder(), L = []; const log = '#5a3a24', snow = '#eef4ff';
  const wood = (v, n, c) => { c.offsetHSL(0, 0, (R() - .5) * .02); };
  const w = 5, d = 3.8, h = 2.3, n = 9;
  for (let i = 0; i < n; i++) { const y = .16 + i * h / n; for (const s of [-1, 1]) {
    b.cyl(.145, .145, w + .5, log, { at: [0, y, s * d / 2], rot: [0, 0, Math.PI / 2], paint: wood }, 9); b.cyl(.145, .145, d + .5, '#53351f', { at: [s * w / 2, y + .1, 0], rot: [Math.PI / 2, 0, 0], paint: wood }, 9); } }
  b.box(w - .1, h, d - .1, '#1c120c', { at: [0, h / 2, 0] });
  const gable = new THREE.Shape([[-w / 2 - .1, 0], [w / 2 + .1, 0], [0, 1.95]].map(p => new THREE.Vector2(...p)));
  b.add(new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), '#4a2e1b', { at: [0, h, -d / 2] });
  const slope = Math.atan2(1.95, w / 2 + .1), len = 3.75;
  for (const s of [-1, 1]) { b.push(s * 1.40, h + .93, 0, 0, 0, -s * slope); b.box(len, .1, d + 1.1, '#38220f', { at: [s * .12, .06, 0] });
    b.add(new THREE.BoxGeometry(len, .3, d + 1.2, 14, 3, 12), snow, { at: [s * .12, .26, 0], paint: (v, nn, c) => { const e = Math.max(Math.abs(v.x) / (len / 2), Math.abs(v.z) / (d / 2 + .6)); if (v.y > -.1) v.y += .07 * Math.sin(v.x * 3 + v.z * 2) - .16 * ss(.8, 1, e); nn.set(v.x * .1, 1, v.z * .1).normalize(); if (v.y < 0) nn.lerp(new THREE.Vector3(Math.sign(v.x) * .7, .1, Math.sign(v.z) * .7), .7); } }).pop(); }
  b.cyl(.17, .17, d + 1.15, snow, { at: [0, h + 2.27, 0], rot: [Math.PI / 2, 0, 0] });
  b.box(.62, 1.7, .62, '#6d5a52', { at: [1.35, h + 1.7, -.7], paint: (v, n, c) => c.multiplyScalar(.8 + .4 * R()) }).box(.78, .16, .78, snow, { at: [1.35, h + 2.6, -.7] });
  // front (facing +z): door, windows with someone home
  const z = d / 2 + .16;
  b.box(1.0, 1.85, .1, '#7c1f22', { at: [0, .98, z] }); for (const x of [-.3, 0, .3]) b.box(.02, 1.75, .02, '#4d1013', { at: [x, .98, z + .055] });
  b.box(1.2, .12, .2, '#3a2415', { at: [0, 1.98, z] }); for (const s of [-1, 1]) b.box(.12, 2, .2, '#3a2415', { at: [s * .58, 1, z] }); b.ball(.045, '#e8b64a', { at: [.36, .95, z + .09], glow: .3 }, 8, 6);
  const win = (x, y, zz, ry = 0, s = 1) => { b.push(x, y, zz, 0, ry, 0, s); b.box(.92, .92, .04, '#ffb04a', { glow: 1, paint: (v, n, c) => { c.multiplyScalar(.75 + .5 * (.5 - v.y)); return 1; } });
    b.box(.05, .92, .07, '#3a2415').box(.92, .05, .07, '#3a2415'); for (const k of [-1, 1]) { b.box(.09, 1.06, .1, '#4a2e1b', { at: [k * .5, 0, 0] }); b.box(1.08, .09, .1, '#4a2e1b', { at: [0, k * .5, 0] }); } b.box(1.15, .09, .2, snow, { at: [0, -.5, .06] }).pop(); };
  win(-1.55, 1.3, z); win(1.55, 1.3, z); win(w / 2 + .16, 1.3, 0, Math.PI / 2); win(0, h + .85, d / 2 + .03, 0, .62);
  // wreath, icicles, step, woodpile
  b.torus(.24, .075, '#1f5138', { at: [0, 1.4, z + .1], paint: (v, n, c) => c.multiplyScalar(.6 + R()) }, 26, 7); for (let i = 0; i < 9; i++) b.ball(.028, '#d4142a', { at: [Math.cos(i * .7) * .24, 1.4 + Math.sin(i * .7) * .24, z + .18], glow: .15 }, 7, 5);
  b.ball(.05, '#d4142a', { at: [0, 1.17, z + .17], scale: [1.9, 1, .7] }, 8, 6);
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const zz = -d / 2 - .4 + i * (d + .8) / 16; b.add(new THREE.ConeGeometry(.03, .16 + .28 * R(), 5), '#bcd6f5', { at: [s * 2.92, h - .13, zz], rot: [Math.PI, 0, 0] }); }
  b.box(1.7, .16, .9, '#5a4030', { at: [0, .05, z + .45] }).box(1.72, .05, .92, snow, { at: [0, .15, z + .45] });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) b.cyl(.12, .12, .7, '#6b4a2f', { at: [w / 2 + .75, .14 + r * .21, -1.3 + i * .25 + r * .125], rot: [0, 0, Math.PI / 2], paint: (v, n, c) => { if (Math.abs(n.y) > .9) c.set('#c79a66'); } }, 8);
  const m = new THREE.Mesh(b.geometry(), lit()); m.position.copy(CABIN); m.rotation.y = .82; m.scale.setScalar(1.12); m.updateMatrixWorld(); scene.add(m);
  // lights along the roof edge
  const add = (p, i) => L.push({ p: p.applyMatrix4(m.matrixWorld).toArray(), c: JEWEL[i % 5], s: .15 });
  for (let i = 0; i <= 15; i++) { const u = i / 15; for (const s of [-1, 1]) add(V(s * 2.95 * (1 - u), h - .08 + 2.28 * u, d / 2 + .66), i); }
  for (let i = 0; i <= 12; i++) add(V(2.98, h - .12, d / 2 + .5 - i * .38), i);
  scene.add(lamps(L, 'on=1.+.4*uBeat;'));
  // chimney smoke
  const N = 16, sm = quads([['k', Array.from({ length: N }, (_, i) => i / N), 1]]), c = V(1.35, h + 2.75, -.7).applyMatrix4(m.matrixWorld);
  const S = new THREE.Mesh(sm, new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: c } }, transparent: true, depthWrite: false,
    vertexShader: `${QUAD} uniform vec3 uC; uniform float uTime,uPx; attribute float k; varying float a; void main(){ float t=fract(k+uTime*.045); vec3 p=uC+vec3(.9*t*t*2.+.25*sin(t*9.+k*20.)*t,6.*t,-.5*t); vec4 mv=viewMatrix*vec4(p,1.); a=smoothstep(0.,.1,t)*(1.-t)*.17; gl_Position= mv.z>-.05 ? GONE : spread(projectionMatrix*mv,min(400.,uPx*projectionMatrix[1][1]*(.5+2.6*t)/-mv.z)); }`,
    fragmentShader: `varying float a; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(.62,.68,.82,a*pow(1.-r,1.4)); }` })); S.frustumCulled = false; S.renderOrder = 3; scene.add(S);
}

// ---- reindeer ----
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
const RUN = `#ifdef USE_INSTANCING
    float ph=instanceMatrix[3].z*2.1+instanceMatrix[3].x;
  #else
    float ph=modelMatrix[3].x;
  #endif
  { float leg=smoothstep(.95,.55,pos.y), front=step(-.05,pos.z), a=uRun*leg*.75*sin(uTime*9.+ph+front*2.4+sign(pos.x)*.5); vec2 o=vec2(.92,front>.5?.36:-.47);
    vec2 q=pos.yz-o; pos.yz=o+mat2(cos(a),sin(a),-sin(a),cos(a))*q; pos.y+=uRun*.07*sin(uTime*9.+ph);
    float hd=(1.-uRun)*smoothstep(1.25,1.6,pos.y)*smoothstep(.35,.7,pos.z); float t=hd*(.28*sin(uTime*.31+ph)+.1*sin(uTime*.83+ph)); vec2 h=pos.xz-vec2(0.,.62);
    pos.xz=vec2(0.,.62)+mat2(cos(t),sin(t),-sin(t),cos(t))*h; pos.y+=hd*.02*sin(uTime*.9+ph); }`;

export function buildDeer(scene) {
  const geo = deerGeometry(.045, 10), mat = lit({}, { uRun: { value: 0 } }, 'uniform float uRun;', RUN);
  for (const [x, z, ry, s] of [[3.7, -5.3, -.62, 1], [5.5, -7.3, -1.0, .88], [4.7, -5.9, -.35, .62]]) { const m = new THREE.Mesh(geo, mat); m.position.set(x, groundY(x, z) - .02, z); m.rotation.y = ry; m.scale.setScalar(s); scene.add(m); }
}

export function buildSleigh(scene) {
  const G = new THREE.Group(), geo = deerGeometry(.085, 4); scene.add(G);
  const D = new THREE.InstancedMesh(geo, lit({}, { uRun: { value: 1 } }, 'uniform float uRun;', RUN + ' col.rgb*=1.5; col.a=max(col.a,.10);'), 8), M = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) D.setMatrixAt(i, M.makeTranslation(i % 2 ? .62 : -.62, 0, 2.6 + (i >> 1) * 2.35)); D.frustumCulled = false; G.add(D);
  const b = new Builder(), red = '#b81c26', gold = '#f0c050';
  const side = new THREE.Shape(); side.moveTo(-1.15, .35); side.bezierCurveTo(-1.5, .9, -1.55, 1.4, -1.3, 1.6); side.bezierCurveTo(-1.0, 1.55, -.8, 1.15, -.3, 1.0); side.bezierCurveTo(.2, .88, .5, 1.0, .8, 1.35); side.bezierCurveTo(1.05, 1.62, 1.35, 1.5, 1.25, 1.2); side.bezierCurveTo(1.15, .85, 1.0, .5, .75, .35);
  b.add(new THREE.ExtrudeGeometry(side, { depth: 1.1, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 10 }), red, { at: [.55, 0, 0], rot: [0, -Math.PI / 2, 0], glow: .12 });
  for (const s of [-1, 1]) { b.tube([[s * .5, .05, -1.5], [s * .5, 0, -.5], [s * .5, 0, .8], [s * .5, .15, 1.5], [s * .5, .55, 1.75], [s * .5, .72, 1.55]], .035, gold, { glow: .4 }); for (const z of [-.8, .5]) b.cyl(.025, .025, .4, gold, { at: [s * .5, .2, z], glow: .3 }, 6);
    b.tube([[s * .6, 1.6, -1.3], [s * .6, 1.02, -.3], [s * .6, 1.36, .8], [s * .6, 1.52, 1.1]], .03, gold, { glow: .4 }); b.tube([[s * .25, 1.35, .4], [s * .3, 1.3, 2.5], [s * .3, 1.25, 10]], .012, gold, { glow: .3 }); }
  b.ball(.62, '#7a4a2a', { at: [0, 1.5, -.85], scale: [.85, 1, .8] }).box(.3, .3, .3, '#2f8f63', { at: [.2, 2.1, -.8], rot: [.3, .4, .2] }).box(.26, .26, .26, gold, { at: [-.2, 2.08, -.9], rot: [.2, 1, .1], glow: .2 });
  b.ball(.40, red, { at: [0, 1.45, -.05], scale: [1, 1.15, .9], glow: .1 }).torus(.36, .05, '#f7f3ea', { at: [0, 1.25, -.05], rot: [Math.PI / 2, 0, 0] }).ball(.19, '#eab38f', { at: [0, 2.02, 0] }).ball(.2, '#f7f7fb', { at: [0, 1.88, .1], scale: [1, 1.15, .75] });
  b.add(new THREE.ConeGeometry(.19, .42, 14), red, { at: [0, 2.3, -.06], rot: [-.35, 0, 0], glow: .1 }).torus(.17, .05, '#f7f3ea', { at: [0, 2.13, 0], rot: [Math.PI / 2, 0, 0] }).ball(.06, '#f7f3ea', { at: [0, 2.5, -.15] }, 8, 6);
  for (const s of [-1, 1]) b.tube([[s * .33, 1.7, 0], [s * .42, 1.5, .25], [s * .25, 1.42, .48]], .09, red, { glow: .1 }, 8, 7).ball(.09, '#2b2b30', { at: [s * .25, 1.42, .5] }, 8, 6);
  G.add(new THREE.Mesh(b.geometry(), lit())); G.visible = false;
  // flight: far behind the forest, across the moon, then twice around overhead
  const m = MOON.clone().multiplyScalar(95);
  const path = new THREE.CatmullRomCurve3([[-120, 12, -95], [-70, 30, -105], [-8, 40, -92], [m.x, m.y - 1, m.z], [72, 38, -40], [62, 28, 22], [8, 22, 34], [-34, 19, 10], [-26, 17, -20], [2, 15.5, -23], [21, 14.5, -12], [19, 15, 9], [-6, 18, 15], [-32, 24, -4], [-52, 40, -50], [-40, 75, -120], [10, 120, -200]].map(p => V(...p)));
  const p = V(), q = V();
  return { group: G, at(u) { G.visible = u > 0 && u < 1; if (!G.visible) return null; path.getPointAt(u, p); path.getPointAt(Math.min(1, u + .004), q); G.position.copy(p); G.lookAt(q); G.scale.setScalar(1.25); return G; } };
}

export function buildProps(scene) {
  const b = new Builder(), snow = '#f1f6ff', x = -3.9, z = -5.7; b.push(x, groundY(x, z), z, 0, .55, 0);
  const lump = (v, n) => { v.addScaledVector(n, .025 * Math.sin(v.x * 7 + v.y * 5) * Math.sin(v.z * 6)); };
  b.ball(.56, snow, { at: [0, .45, 0], scale: [1, .9, 1], paint: lump }, 24, 16).ball(.41, snow, { at: [0, 1.13, 0], scale: [1, .94, 1], paint: lump }, 24, 16).ball(.29, snow, { at: [0, 1.67, 0] }, 22, 14);
  for (const s of [-1, 1]) { b.ball(.036, '#0d0f14', { at: [s * .10, 1.74, .262] }, 8, 6); b.tube([[s * .34, 1.2, 0], [s * .62, 1.42, .06], [s * .86, 1.62, .04]], .022, '#4a3220', {}, 8, 5).tube([[s * .72, 1.5, .05], [s * .78, 1.66, .12]], .013, '#4a3220', {}, 4, 5).tube([[s * .74, 1.52, .05], [s * .88, 1.52, .10]], .012, '#4a3220', {}, 4, 5); }
  b.add(new THREE.ConeGeometry(.042, .3, 10), '#f07a22', { at: [0, 1.665, .40], rot: [Math.PI / 2 + .08, 0, 0] });
  for (let i = -3; i <= 3; i++) b.ball(.019, '#0d0f14', { at: [i * .037, 1.545 + i * i * .0065, .268 - i * i * .004] }, 7, 5); for (const y of [1.0, 1.15, 1.3]) b.ball(.033, '#0d0f14', { at: [0, y, .385 - Math.abs(y - 1.12) * .25] }, 8, 6);
  b.torus(.25, .068, '#b3202c', { at: [0, 1.44, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1.1], paint: (v, n, c) => { if (Math.sin(Math.atan2(v.y, v.x) * 9) > .3) c.set('#f3ead6'); } }, 54, 8).box(.14, .46, .05, '#b3202c', { at: [.17, 1.21, .36], rot: [-.12, .3, .12] });
  b.cyl(.31, .31, .03, '#17191f', { at: [0, 1.90, -.01], rot: [-.08, 0, .05] }, 22).cyl(.205, .195, .32, '#17191f', { at: [.01, 2.06, -.02], rot: [-.08, 0, .05] }, 22).cyl(.208, .204, .06, '#b3202c', { at: [0, 1.95, -.015], rot: [-.08, 0, .05] }, 22).cyl(.2, .205, .045, snow, { at: [.015, 2.235, -.035], rot: [-.08, 0, .05] }, 22).pop();
  // lantern posts
  for (const s of [-1, 1]) { b.push(2.3 * s, 0, -4.2); b.cyl(.04, .055, 1.55, '#20242c', { at: [0, .77, 0] }, 8).box(.3, .035, .3, '#20242c', { at: [0, 1.56, 0] }).box(.2, .3, .2, '#ffb45a', { at: [0, 1.73, 0], glow: 1 });
    for (const a of [-1, 1]) for (const c of [-1, 1]) b.box(.022, .33, .022, '#20242c', { at: [a * .115, 1.73, c * .115] }); b.add(new THREE.ConeGeometry(.23, .16, 4), '#20242c', { at: [0, 1.97, 0], rot: [0, Math.PI / 4, 0] }).add(new THREE.ConeGeometry(.21, .13, 4), snow, { at: [0, 2.02, 0], rot: [0, Math.PI / 4, 0] });
    b.torus(.1, .035, '#1f5138', { at: [0, 1.36, .07] }, 16, 6).ball(.03, '#d4142a', { at: [0, 1.28, .1] }, 7, 5).pop(); }
  scene.add(new THREE.Mesh(b.geometry(), lit()));
  scene.add(lamps([-1, 1].map(s => ({ p: [2.3 * s, 1.74, -4.2], c: '#ffb04a', s: 1.15 })), 'on=.55+.08*sin(uTime*7.+aP.x);', { halo: .9 }));

  // toy train around the tree
  const T = new THREE.Group(); T.position.set(TREE.x, .03, TREE.z); scene.add(T); const r = 4.15, tb = new Builder();
  for (const k of [-.11, .11]) tb.torus(r + k, .013, '#c9ced8', { at: [0, .05, 0], rot: [Math.PI / 2, 0, 0] }, 120, 5); for (let i = 0; i < 110; i++) { const a = i / 110 * TAU; tb.box(.36, .02, .07, '#5a3a24', { at: [Math.sin(a) * r, .03, Math.cos(a) * r], rot: [0, a, 0] }); }
  T.add(new THREE.Mesh(tb.geometry(), lit()));
  const wheels = (b, n) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) b.cyl(.065, .065, .03, '#e8b64a', { at: [s * .125, .115, (i - (n - 1) / 2) * .19], rot: [0, 0, Math.PI / 2] }, 14); };
  const cars = []; const loco = new Builder(); wheels(loco, 3); loco.box(.25, .05, .62, '#17191f', { at: [0, .17, 0] }).cyl(.105, .105, .4, '#1d5c48', { at: [0, .30, .1], rot: [Math.PI / 2, 0, 0] }, 18).cyl(.11, .11, .03, '#e8b64a', { at: [0, .30, .30], rot: [Math.PI / 2, 0, 0] }, 18).cyl(.055, .03, .16, '#17191f', { at: [0, .46, .2] }).ball(.04, '#e8b64a', { at: [0, .41, .04] }, 10, 8)
    .box(.25, .27, .2, '#b3202c', { at: [0, .33, -.2] }).box(.31, .03, .27, '#17191f', { at: [0, .48, -.2] }).box(.26, .1, .1, '#ffb04a', { at: [0, .38, -.2], glow: .9 }).ball(.035, '#fff0c0', { at: [0, .33, .33], glow: 1 }, 10, 8).add(new THREE.ConeGeometry(.13, .1, 4), '#b3202c', { at: [0, .1, .34], rot: [Math.PI / 2, Math.PI / 4, 0] }); cars.push(loco);
  for (let i = 0; i < 4; i++) { const c = new Builder(), col = ['#b3202c', '#274a9c', '#c98f2e', '#1d5c48'][i]; wheels(c, 2); c.box(.25, .05, .44, '#17191f', { at: [0, .17, 0] }).box(.24, .15, .42, col, { at: [0, .26, 0] }).box(.26, .02, .44, '#e8b64a', { at: [0, .34, 0] });
    for (let j = 0; j < 4; j++) c.box(.09 + .04 * R(), .1 + .07 * R(), .1, ['#f4efe2', '#d4142a', '#2f8f63', '#e8b64a'][(i + j) % 4], { at: [(j % 2 - .5) * .11, .37, (j >> 1) * .17 - .09], rot: [0, R(), 0] }); cars.push(c); }
  const ms = cars.map(c => { const m = new THREE.Mesh(c.geometry(), lit()); T.add(m); return m; });
  return { train(t) { ms.forEach((m, i) => { const a = t - (i ? .145 + (i - 1) * .122 : 0); m.position.set(Math.sin(a) * r, .0, Math.cos(a) * r); m.rotation.y = a + Math.PI / 2; }); } };
}

export function buildSnow(scene) {
  const n = 2600, P = []; for (let i = 0; i < n; i++) P.push(Math.random(), Math.random(), Math.random()); 
  const m = new THREE.Mesh(quads([['aP', P, 3]]), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `${QUAD} uniform float uTime,uPx,uGlow,uTree,uSnow; attribute vec3 aP; varying vec4 c; void main(){ vec3 B=vec3(26.,13.,26.); float k=aP.x*37.;
      vec3 p=aP*B; p.y-=uTime*(.45+.35*fract(k)); p.x+=uTime*.22+.35*sin(uTime*.6+k*3.); p.z+=.35*cos(uTime*.5+k*5.);
      p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition; vec4 mv=viewMatrix*vec4(p,1.); float d=-mv.z; float px=uPx*projectionMatrix[1][1]*(.018+.014*fract(k*7.))/max(d,.3);
      float on=step(fract(k*3.7),uSnow)*smoothstep(.35,1.1,d)*smoothstep(13.,8.,length(p.xz-cameraPosition.xz)); vec3 q=p-vec3(0.,clamp(p.y,1.,1.+7.*uTree),-9.);
      c=vec4(vec3(.62,.72,.95)+vec3(1.,.55,.2)*uGlow*3./(1.+.25*dot(q,q)), on*.8*min(1.,px/2.2)); gl_Position=(on<.01||p.y<0.||d<.1)?GONE:spread(projectionMatrix*mv,clamp(px,2.2,16.)); }`,
    fragmentShader: `varying vec4 c; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.35,r)); }` }));
  m.frustumCulled = false; m.renderOrder = 5; scene.userData.snow = m; scene.add(m);
}

export function buildLanterns(scene) {   // paper sky lanterns
  const b = new Builder(); b.add(new THREE.CylinderGeometry(.34, .24, .72, 10, 5, true), '#ffa646', { paint: (v, n, c) => { const u = v.y / .72 + .5; c.set('#ffd48a').lerp(new THREE.Color('#e8551c'), ss(0, .95, u)); return 1; } });
  b.add(new THREE.SphereGeometry(.34, 10, 4, 0, TAU, 0, Math.PI / 2), '#e0521c', { at: [0, .36, 0], scale: [1, .45, 1], glow: .9 }).torus(.24, .015, '#3a2415', { at: [0, -.36, 0], rot: [Math.PI / 2, 0, 0] }, 10, 4);
  const n = 170, mat = lit({}, {}, 'uniform float uLantern; attribute vec3 aS;', `float t=max(0.,uLantern-aS.x); vec3 rise=vec3(sin(t*.17+aS.y*6.)*2.2+t*.10, t*aS.z, cos(t*.13+aS.y*9.)*2.);
      M[3].xyz+=rise; float vis=smoothstep(0.,2.5,t); pos*=vis; glowK=(.62+.12*sin(uTime*6.+aS.y*50.)+.25*uBeat);`);
  const m = new THREE.InstancedMesh(b.geometry(), mat, n), S = [], M = new THREE.Matrix4(); mat.side = THREE.DoubleSide;
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = 9 + 62 * Math.pow(R(), .8), x = Math.cos(a) * d, z = Math.sin(a) * d - 6, k = .8 + .5 * R(); M.makeScale(k, k, k).setPosition(x, groundY(x, z) + (d < 14 ? .5 : 3), z); m.setMatrixAt(i, M); S.push(R() * 22, R(), .42 + .5 * R()); }
  m.geometry.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(S), 3)); m.frustumCulled = false; scene.add(m); return m;
}

export function buildSkyText(scene, lines) {   // a greeting that gathers out of the stars, just above the tree
  const Wd = 620, H = 300, c = document.createElement('canvas'); c.width = Wd; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.font = 'italic 700 124px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  lines.forEach((t, i) => g.fillText(t, Wd / 2, 80 + i * 132, Wd - 20)); const d = g.getImageData(0, 0, Wd, H).data, L = [];
  const el = .97, dir = V(0, Math.sin(el), -Math.cos(el)), up = V(0, Math.cos(el), Math.sin(el)), D = 80, k = D * .64 / Wd;
  for (let y = 0; y < H; y += 5) for (let x = (y / 5 % 2) * 2; x < Wd; x += 5) if (d[(y * Wd + x) * 4 + 3] > 140) { const p = dir.clone().multiplyScalar(D).addScaledVector(up, (H / 2 - y) * k); p.x = (x - Wd / 2) * k; L.push({ p: p.toArray(), c: ['#ffd98a', '#ffffff', '#ffc85a'][(x + y) % 3], s: .85, k: R() }); }
  const m = lamps(L, `float u=smoothstep(key*.55,key*.55+.45,uText); on=u*2.2; vec3 o=vec3(sin(key*91.),abs(sin(key*57.))*.5,cos(key*33.))*60.; w.xyz+=o*(1.-u)*(1.-u);`, { halo: .6 });
  m.material.vertexShader = 'uniform float uText;' + m.material.vertexShader; scene.add(m); return m;
}
