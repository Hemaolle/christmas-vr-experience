// The light in the room. One shader paints everything: the fire (with real shadows), the tree, the candles
// and the moon, plus a small 3D map of how closed-in each spot is, which gives soft corners and contact shadows.
import * as THREE from 'three';
import { quads } from '../../js/kit.js';

export const ROOM = { x: 2.3, back: -2.7, front: 2.0, eave: 2.35, ridge: 3.3 };
export const TREE = new THREE.Vector3(.62, 0, -.62), HEARTH = new THREE.Vector3(-1.0, .42, -2.05), MOON = new THREE.Vector3(.40, .125, -1).normalize();
const lo = new THREE.Vector3(-2.5, -.15, -2.9), size = new THREE.Vector3(5, 3.6, 5.1), N = [66, 48, 68], v3 = p => `vec3(${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)})`;

const depth = new THREE.DepthTexture(512, 512); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
const shadowRT = new THREE.WebGLRenderTarget(512, 512, { depthTexture: depth }), eye = new THREE.PerspectiveCamera(118, 1, .25, 7); eye.position.copy(HEARTH); eye.lookAt(-.1, 1.15, 1); eye.layers.set(1);
const blank = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); blank.format = THREE.RedFormat; blank.needsUpdate = true;
export const U = {
  uTime: { value: 0 }, uFire: { value: .1 }, uTree: { value: 0 }, uCandle: { value: 0 }, uParty: { value: 0 }, uBeat: { value: 0 }, uDoor: { value: 0 }, uRoof: { value: 0 },
  uShut: { value: blank }, uShadow: { value: depth }, uShadowM: { value: new THREE.Matrix4() },
};

const LIGHT = /* glsl */`
uniform float uTime,uFire,uTree,uCandle,uParty,uBeat,uDoor,uRoof; uniform highp sampler3D uShut; uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM;
const vec3 HEARTH=${v3(HEARTH)}, WARM=vec3(1.,.44,.13), GOLD=vec3(1.,.66,.30), MOONC=vec3(.30,.47,.95);
vec3 party(){ return mix(GOLD, vec3(.85+.15*sin(uTime*1.3),.58+.2*sin(uTime*1.7+2.),.38+.25*sin(uTime*1.1+4.)), uParty*.5); }
float shut(vec3 p){ return texture(uShut,(p-${v3(lo)})/${v3(size)}).r; }
float fireSeen(vec3 p){ vec4 s=uShadowM*vec4(p,1.); if(s.w<.2) return 1.; s.xyz/=s.w; if(any(greaterThan(abs(s.xyz-.5),vec3(.499)))) return 1.; s.xy+=vec2(sin(uTime*9.),cos(uTime*7.3))*.0012*uFire; s.z-=.0011;
  return .5*(texture(uShadow,s.xyz+vec3(.0016,.0011,0.))+texture(uShadow,s.xyz-vec3(.0016,.0011,0.))); }
/** What a shiny thing sees when it looks along r. */
vec3 env(vec3 p, vec3 r){ vec3 f=normalize(HEARTH+vec3(0.,.05,-.2)-p), w=normalize(vec3(1.,1.55,-2.7)-p); float up=r.y*.5+.5;
  vec3 c=mix(vec3(.10,.045,.02),vec3(.16,.085,.04),up)*(.25+uFire+uTree*.6+uCandle*.3); c+=WARM*uFire*4.5*smoothstep(.93,.985,dot(r,f)); c+=vec3(.30,.42,.75)*smoothstep(.955,.965,dot(r,w))*.9;
  vec2 g=vec2(atan(r.z,r.x)*2.228,r.y*3.); vec2 q=fract(g)-.5; c+=party()*uTree*.8*smoothstep(.24,.02,length(q)); return c; }
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 base, float gloss, float fuzz){
  float near=shut(P+N*.10), wide=shut(P+N*.24), ao=clamp(1.18-near*1.05-wide*.42,.10,1.);
  vec3 L=HEARTH-P; float r2=dot(L,L); L*=inversesqrt(r2); float seen=fireSeen(P+N*.025), nl=max(0.,(dot(N,L)+.18)/1.18);
  seen*=.12+.88*smoothstep(-.15,.75,-L.z); vec3 c=WARM*uFire*5.6*nl*seen/(1.+.62*r2);
  float ty=clamp(P.y,.35,1.6); vec3 q=vec3(${TREE.x},ty,${TREE.z}); vec3 T=q-P; float t2=dot(T,T); T*=inversesqrt(t2+1e-4); c+=party()*uTree*(1.45+.35*uBeat)*max(0.,dot(N,T)*.62+.38)/(1.+1.15*t2)*mix(ao,1.,.3);
  vec3 K=vec3(-1.,1.5,-2.0)-P; float k2=dot(K,K); c+=GOLD*uCandle*.62*max(0.,dot(N,K*inversesqrt(k2))*.6+.4)/(1.+.7*k2)*ao;
  vec3 M=vec3(1.,1.6,-2.75)-P; float m2=dot(M,M); c+=MOONC*.62*max(0.,dot(N,M*inversesqrt(m2)))/(1.+.42*m2);
  vec3 D=vec3(-2.4,1.1,-.75)-P; float d2=dot(D,D); c+=MOONC*uDoor*.9*max(0.,dot(N,D*inversesqrt(d2)))/(1.+.6*d2);
  c+=(vec3(.020,.026,.050)+vec3(.115,.056,.026)*uFire+vec3(.085,.050,.024)*uTree+vec3(.03,.018,.008)*uCandle+MOONC*uRoof*(.10+.16*max(0.,N.y)))*(.75+.25*N.y)*ao*1.5;
  vec3 o=base*c; float fr=pow(1.-max(dot(N,V),0.),3.);
  o+=base*fuzz*fr*(WARM*uFire*.55*seen/(1.+.4*r2)+party()*uTree*.35/(1.+t2)+MOONC*.05);
  if(gloss>.01){ vec3 h=normalize(L+V); o+=WARM*uFire*gloss*gloss*2.6*pow(max(dot(N,h),0.),12.+gloss*90.)*seen/(1.+.5*r2); if(gloss>.45){ vec3 e=env(P,reflect(-V,N)); o+=e*mix(base*1.4+.04,vec3(1.),fr*.6)*gloss*(.65+.5*fr); } }
  return o; }
vec3 film(vec3 c){ c*=1.9; return c*(1.+c*.12)/(1.+c); }`;
export const FINISH = `gl_FragColor=vec4(film(c),1.);
  #include <colorspace_fragment>`;
export { LIGHT };

/** opts: map, nmap (normal map), tint, gloss, fuzz, side; `cut` is GLSL that may discard or change base, `move` changes p in the vertex shader. */
export function paint({ map = null, nmap = null, tint = '#fff', k = 1, bump = 1, gloss = 0, fuzz = 0, side = THREE.FrontSide, cut = '', move = '', extra = {}, head = '', leaf = false } = {}) {
  const d = {}; if (!map || leaf) d.TINTED = 1; if (leaf) d.LEAF = 1; if (map) d.MAP = 1; if (nmap) d.NMAP = 1;
  return new THREE.ShaderMaterial({ defines: d, side, uniforms: { ...U, uMap: { value: map }, uNmap: { value: nmap }, uTint: { value: new THREE.Color(tint).multiplyScalar(k) }, uGloss: { value: gloss }, uFuzz: { value: fuzz }, uBump: { value: bump }, ...extra },
    vertexShader: `#ifdef TINTED
      attribute vec4 aCol; varying vec4 vC;
      #endif
      uniform float uTime,uBeat; ${head} varying vec3 vP,vN; varying vec2 vUv; void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
      #ifdef TINTED
      vC=aCol;
      #endif
      ${move}
      #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      vUv=uv; vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${LIGHT} uniform sampler2D uMap,uNmap; uniform vec3 uTint; uniform float uGloss,uFuzz,uBump; ${head} varying vec3 vP,vN; varying vec2 vUv;
      #ifdef TINTED
      varying vec4 vC;
      #endif
      void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP),base=uTint; float glow=0.,gloss=uGloss; 
      #ifndef LEAF
      if(!gl_FrontFacing) N=-N;
      #endif
      float cover=1.;
      #ifdef MAP
      vec4 tx=texture2D(uMap,vUv); base*=tx.rgb;
      #ifdef LEAF
      cover=clamp((tx.a-.34)/max(fwidth(tx.a),.02)+.5,0.,1.); if(cover<.02) discard;
      #endif
      #endif
      #ifdef TINTED
      base*=vC.rgb; glow=vC.a; if(glow<0.){ gloss=-glow; glow=0.; }
      #endif
      #ifdef NMAP
      vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 du1=dFdx(vUv),du2=dFdy(vUv); vec3 a=cross(dp2,N),b=cross(N,dp1),T=a*du1.x+b*du2.x,B=a*du1.y+b*du2.y; float inv=inversesqrt(max(dot(T,T),dot(B,B))+1e-12); vec3 nm=texture2D(uNmap,vUv).xyz*2.-1.; nm.xy*=uBump; N=normalize(T*inv*nm.x+B*inv*nm.y+N*nm.z);
      #endif
      ${cut}
      vec3 c=shade(vP,N,V,base,gloss,uFuzz)*(1.-glow)+base*glow*1.6; ${FINISH}
      #ifdef LEAF
      gl_FragColor.a=cover;
      #endif
    }`, alphaToCoverage: leaf });
}

/** Redraws the fire's view of the room. Anything on layer 1 throws a shadow. */
export function castShadows(renderer, scene) {
  const xr = renderer.xr.enabled, old = renderer.getRenderTarget(); renderer.xr.enabled = false; eye.updateMatrixWorld(); U.uShadow.value = null; scene.overrideMaterial = dark;
  renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(old); scene.overrideMaterial = null; renderer.xr.enabled = xr; U.uShadow.value = depth;
  U.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
}
const dark = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });

/** Measures how closed-in every spot of the room is, from the furniture that never moves. */
export function measureRoom(list) {
  const [nx, ny, nz] = N; let g = new Float32Array(nx * ny * nz); const at = (i, j, k) => i + nx * (j + ny * k), cell = [size.x / nx, size.y / ny, size.z / nz];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = lo.x + (i + .5) * cell[0], y = lo.y + (j + .5) * cell[1], z = lo.z + (k + .5) * cell[2]; if (Math.abs(x) > ROOM.x || y < 0 || z < ROOM.back || z > ROOM.front || y > ROOM.ridge - (ROOM.ridge - ROOM.eave) * Math.abs(x) / ROOM.x) g[at(i, j, k)] = 1; }
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), p = a.clone();
  for (const [mesh, weight] of list) { mesh.updateWorldMatrix(true, false); const P = mesh.geometry.attributes.position, I = mesh.geometry.index, n = I ? I.count : P.count; for (let t = 0; t < n; t += 3) { [a, b, c].forEach((v, q) => v.fromBufferAttribute(P, I ? I.getX(t + q) : t + q).applyMatrix4(mesh.matrixWorld)); const m = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .05)); for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { p.copy(a).multiplyScalar(1 - (u + v) / m).addScaledVector(b, u / m).addScaledVector(c, v / m).sub(lo); const i = p.x / cell[0] | 0, j = p.y / cell[1] | 0, k = p.z / cell[2] | 0; if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) { const q = at(i, j, k); g[q] = Math.max(g[q], weight); } } } }
  for (let pass = 0; pass < 2; pass++) for (const [s, n] of [[1, nx], [nx, ny], [nx * ny, nz]]) { const o = new Float32Array(g.length); for (let q = 0; q < g.length; q++) { const i = Math.floor(q / s) % n, l = i > 0 ? g[q - s] : g[q], r = i < n - 1 ? g[q + s] : g[q]; o[q] = g[q] * .5 + (l + r) * .25; } g = o; }
  const t = new THREE.Data3DTexture(Uint8Array.from(g, v => Math.min(255, v * 255)), nx, ny, nz); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uShut.value = t;
}

// ---------- small lights, sparks and snow: camera-facing squares sized in metres ----------
const dot = (vs, fs, more) => new THREE.ShaderMaterial({ uniforms: { ...U, ...more }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uTime,uTree,uCandle,uFire,uBeat,uParty,uRoof,uDoor; varying vec2 v; varying vec4 vC; void face(vec3 p,float s){ v=position.xy*2.; vec4 m=viewMatrix*vec4(p,1.); s=max(s,-m.z*.0022); m.xy+=position.xy*s*2.; gl_Position=projectionMatrix*m; if(vC.a<.004||m.z>-.06) gl_Position=vec4(2.,2.,2.,1.); } ${vs}`, fragmentShader: `varying vec2 v; varying vec4 vC; void main(){ float r=length(v); if(r>1.) discard; vec3 c; ${fs} gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
/** list of { p, c, s, k }: `rule` is GLSL that sets on from key k (aK.y is a random phase). */
export function lamps(list, rule) {
  const P = [], C = [], K = []; for (const l of list) { P.push(...l.p); const c = new THREE.Color(l.c); C.push(c.r, c.g, c.b); K.push(l.s, Math.random(), l.k || 0); }
  const m = new THREE.Mesh(quads([['aP', P, 3], ['aC', C, 3], ['aK', K, 3]]), dot(`attribute vec3 aP,aC,aK; void main(){ float on=1.; ${rule} vC=vec4(aC,on); face((modelMatrix*vec4(aP,1.)).xyz,aK.x); }`, 'c=(mix(vC.rgb,vec3(1.,.95,.82),.75)*smoothstep(.22,.08,r)*1.5+vC.rgb*pow(1.-r,3.)*.55)*vC.a;')); m.frustumCulled = false; m.renderOrder = 5; return m;
}
export class Sparks {
  constructor(n = 1400) { this.n = n; this.i = 0; this.a = { aP: new Float32Array(n * 3), aV: new Float32Array(n * 3), aB: new Float32Array(n * 4).fill(-99), aC: new Float32Array(n * 3) }; this.g = quads(Object.entries(this.a).map(([k, a]) => [k, a, a.length / n]));
    this.mesh = new THREE.Mesh(this.g, dot(`attribute vec3 aP,aV,aC; attribute vec4 aB; void main(){ float t=uTime-aB.x,u=t/aB.y; if(u<0.||u>1.){ vC=vec4(0.); gl_Position=vec4(2.,2.,2.,1.); return; } vec3 p=aP+aV*(1.-exp(-t*1.7))/1.7-vec3(0.,aB.w*t*t*.5,0.)+.03*sin(t*3.+aP.yzx*9.+aV.zxy*5.)*min(t,1.); vC=vec4(aC,(1.-u)*(.65+.35*sin(uTime*21.+aB.x*900.+aV.x*70.))); face(p,aB.z*(1.-u*.6)); }`, 'c=(vC.rgb*pow(1.-r,2.5)+vec3(1.,.95,.85)*pow(max(0.,1.-r*2.4),2.))*vC.a*1.4;')); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  emit(p, v, c, life = 1.4, size = .02, grav = .3) { const i = this.i; this.i = (i + 1) % this.n; const a = this.a; a.aP.set([p.x, p.y, p.z], i * 3); a.aV.set([v.x, v.y, v.z], i * 3); a.aC.set([c.r, c.g, c.b], i * 3); a.aB.set([U.uTime.value, life, size, grav], i * 4); this.dirty = true; }
  burst(p, n, speed, colors, life, size, grav) { const v = new THREE.Vector3(); for (let k = 0; k < n; k++) this.emit(p, v.randomDirection().multiplyScalar(speed * (.3 + Math.random() * .7)), colors[k % colors.length], life * (.6 + Math.random() * .6), size, grav); }
  flush() { if (this.dirty) { for (const k in this.a) this.g.attributes[k].needsUpdate = true; this.dirty = false; } }
}
/** Snow falling for ever inside a box. `level` is GLSL for how much of it there is. */
export function snowfall(n, [x0, y0, z0], [x1, y1, z1], level, s = .012) {
  const A = new Float32Array(n * 4).map(() => Math.random()); const m = new THREE.Mesh(quads([['aA', A, 4]]), dot(`attribute vec4 aA; void main(){ vec3 a=vec3(${x0.toFixed(2)},${y0.toFixed(2)},${z0.toFixed(2)}),b=vec3(${x1.toFixed(2)},${y1.toFixed(2)},${z1.toFixed(2)}); vec3 u=vec3(aA.x,fract(aA.y-uTime*(.35+.3*aA.w)/(b.y-a.y)),aA.z); vec3 p=mix(a,b,u); p.xz+=.16*vec2(sin(uTime*.6+aA.w*40.),cos(uTime*.5+aA.x*40.)); float on=${level}; vC=vec4(.72,.82,1.,on*smoothstep(0.,.07,u.y)*smoothstep(1.,.93,u.y)*.75*smoothstep(.25,.9,distance(p,cameraPosition))); face(p,${s.toFixed(4)}*(.6+aA.w)); }`, 'c=vC.rgb*smoothstep(1.,.2,r)*vC.a;')); m.frustumCulled = false; m.renderOrder = 4; return m;
}
/** Words that gather out of drifting sparks. uW runs 0 (nothing) to 1 (written) to 2 (gone). */
export function words(lines, width, at) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 150 * lines.length; const g = c.getContext('2d', { willReadFrequently: true }); g.font = 'italic 118px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; lines.forEach((l, i) => g.fillText(l, 450, 75 + i * 150)); const d = g.getImageData(0, 0, c.width, c.height).data, P = [], A = [], k = width / 900;
  for (let y = 0; y < c.height; y += 6) for (let x = 0; x < 900; x += 6) if (d[(y * 900 + x) * 4 + 3] > 120) { P.push(at.x + (x - 450) * k, at.y - (y - c.height / 2) * k, at.z); A.push(Math.random(), Math.random(), Math.random(), x / 900); }
  const uW = { value: 0 }, m = new THREE.Mesh(quads([['aP', P, 3], ['aA', A, 4]]), dot(`uniform float uW; attribute vec3 aP; attribute vec4 aA; void main(){ float w=clamp(uW*1.7-aA.w*.7,0.,1.); w=w*w*(3.-2.*w); float o=max(0.,uW-1.); vec3 from=aP+vec3(aA.x-.5,aA.y-.9,aA.z)*1.5; vec3 p=mix(from,aP,w)+.004*sin(uTime*2.+aA.xyz*40.)+vec3(0.,o*o*(.3+aA.x),0.); vC=vec4(1.,.66,.26,w*(1.-o)*(.75+.25*sin(uTime*(3.+aA.x*4.)+aA.y*30.))); face(p,.0125); }`, 'c=(vC.rgb*pow(1.-r,2.)+vec3(1.,.9,.7)*smoothstep(.4,.0,r)*.7)*vC.a;', { uW })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return { m, uW };
}
