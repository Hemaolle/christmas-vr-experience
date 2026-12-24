// The light in the kitchen. One shader paints everything: the lamp over the table (with real shadows), the oven,
// the moon in the window, the lit house and the stars you bake. A small 3D map adds soft corners.
import * as THREE from 'three';
import { quads, HASH } from '../../js/kit.js';

// Where everything is, in metres. You stand at 0,0 and face -z.
export const ROOM = { left: -1.62, right: .88, back: -.94, front: 1.9, top: 2.42 };
export const TABLE = { y: .96, x0: -.72, x1: .88, z0: -.94, z1: -.28 };
export const BOARD = { x: -.08, z: -.465, w: .50, d: .35, h: .018 }, DOUGH = { x: -.08, z: -.465, w: .46, d: .31, h: .0085 };
export const LEDGE = { y: 1.06, x0: -.72, x1: .25, z0: -.94, z1: -.765 };
export const OVEN = { x: -.77, y: .985, z: -.10, w: .56, h: .37, deep: .50 };
export const PANE = { x: .88, y: 1.50, z: .04, w: .84, h: .80 }, SILL = { y: 1.075, x0: .66, x1: .88, z0: -.40, z1: .48 };
export const LAMP = new THREE.Vector3(.04, 1.86, -.50);
const v3 = p => `vec3(${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)})`, f = n => n.toFixed(4);
const lo = new THREE.Vector3(-1.8, -.1, -1.1), size = new THREE.Vector3(2.9, 2.7, 3.2), N = [66, 62, 72];

const depth = new THREE.DepthTexture(1024, 1024); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
const shadowRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: depth }), eye = new THREE.PerspectiveCamera(96, 1, .22, 1.25); eye.position.copy(LAMP); eye.up.set(0, 0, -1); eye.lookAt(LAMP.x, 0, LAMP.z); eye.layers.set(1);
const blank = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); blank.format = THREE.RedFormat; blank.needsUpdate = true;

/** Sugar and flour lying on the table, seen from above. */
export const DUST = { w: 320, h: 132 }; DUST.a = new Uint8Array(DUST.w * DUST.h);
const dust = new THREE.DataTexture(DUST.a, DUST.w, DUST.h, THREE.RedFormat); dust.minFilter = dust.magFilter = THREE.LinearFilter; dust.unpackAlignment = 1; dust.needsUpdate = true; DUST.tex = dust;

export const STARS = 5;
export const U = {
  uTime: { value: 0 }, uLamp: { value: 1 }, uFire: { value: 1 }, uHouse: { value: 0 }, uHome: { value: new THREE.Vector3(.55, 1.05, -.5) },
  uStar: { value: Array.from({ length: STARS }, () => new THREE.Vector4(0, -9, 0, 0)) }, uStarC: { value: Array.from({ length: STARS }, () => new THREE.Vector3(1, .8, .4)) },
  uShut: { value: blank }, uShadow: { value: depth }, uShadowM: { value: new THREE.Matrix4() }, uDust: { value: dust },
};

export const LIGHT = /* glsl */`
uniform float uTime,uLamp,uFire,uHouse; uniform vec3 uHome; uniform vec4 uStar[${STARS}]; uniform vec3 uStarC[${STARS}];
uniform highp sampler3D uShut; uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM; uniform sampler2D uDust;
const vec3 LAMP=${v3(LAMP)}, WARM=vec3(1.,.70,.38), EMBER=vec3(1.,.38,.10), MOONC=vec3(.32,.48,.95), OVENP=vec3(${f(OVEN.x - .16)},${f(OVEN.y + .13)},${f(OVEN.z)});
float shut(vec3 p){ return texture(uShut,(p-${v3(lo)})/${v3(size)}).r; }
float lampSeen(vec3 p){ vec4 s=uShadowM*vec4(p,1.); if(s.w<.2) return 1.; s.xyz/=s.w; if(any(greaterThan(abs(s.xyz-.5),vec3(.499)))) return 1.; s.z-=.0016;
  return .34*texture(uShadow,s.xyz+vec3(.0011,.0004,0.))+.33*texture(uShadow,s.xyz+vec3(-.0007,.0010,0.))+.33*texture(uShadow,s.xyz+vec3(-.0004,-.0011,0.)); }
/** What a shiny thing sees when it looks along r. */
vec3 env(vec3 p, vec3 r){ vec3 l=normalize(LAMP-p), w=normalize(vec3(${f(PANE.x)},${f(PANE.y)},${f(PANE.z)})-p), o=normalize(OVENP-p); float up=r.y*.5+.5;
  vec3 c=mix(vec3(.07,.035,.02),vec3(.17,.12,.08),up)*(.25+uLamp*.9); c+=WARM*uLamp*5.*smoothstep(.955,.985,dot(r,l)); c+=MOONC*.55*smoothstep(.90,.93,dot(r,w)); c+=EMBER*uFire*1.7*smoothstep(.93,.98,dot(r,o)); return c; }
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 base, float gloss, float fuzz){
  float ao=clamp(1.16-shut(P+N*.07)*.85-shut(P+N*.17)*.50,.12,1.);
  vec3 L=LAMP-P; float r2=dot(L,L); L*=inversesqrt(r2); float cone=smoothstep(-.05,.62,L.y), seen=lampSeen(P+N*.004)*cone;
  vec3 c=WARM*uLamp*2.25*max(0.,(dot(N,L)+.08)/1.08)*seen/(.62+r2);
  vec3 O=OVENP-P; float o2=dot(O,O), od=sqrt(o2); float out_=P.x>${f(OVEN.x)}?smoothstep(.02,.5,-O.x/od):1.; float fl=.88+.12*sin(uTime*9.)*sin(uTime*5.3+1.);
  c+=EMBER*uFire*fl*.62*max(0.,dot(N,O/od)*.8+.2)*out_/(.10+o2)*mix(ao,1.,.4);
  vec3 M=vec3(${f(PANE.x - .06)},${f(PANE.y)},${f(PANE.z)})-P; float m2=dot(M,M); c+=MOONC*.34*max(0.,dot(N,M*inversesqrt(m2)))/(.30+m2)*ao;
  vec3 H=uHome-P; float h2=dot(H,H); c+=vec3(1.,.60,.24)*uHouse*.055*max(0.,dot(N,H*inversesqrt(h2))+.12)/(.012+h2);
  for(int i=0;i<${STARS};i++){ if(uStar[i].w<.01) continue; vec3 S=uStar[i].xyz-P; float s2=dot(S,S); c+=uStarC[i]*uStar[i].w*.085*max(0.,dot(N,S*inversesqrt(s2))*.8+.2)/(.02+s2); }
  c+=(vec3(.050,.042,.052)+vec3(.150,.105,.066)*uLamp)*(.72+.28*N.y)*ao*1.5; // light that has bounced about
  vec3 o=base*c; float fr=pow(1.-max(dot(N,V),0.),3.);
  o+=base*fuzz*fr*(WARM*uLamp*.35+EMBER*uFire*.05)*ao;
  if(gloss>.01){ vec3 h=normalize(L+V); o+=WARM*uLamp*gloss*gloss*2.0*pow(max(dot(N,h),0.),12.+gloss*90.)*seen/(.4+r2); if(gloss>.45) o+=env(P,reflect(-V,N))*mix(base*1.4+.04,vec3(1.),fr*.6)*gloss*(.6+.5*fr)*ao; }
  return o; }
float dustAt(vec3 p){ vec2 q=(p.xz-vec2(${f(TABLE.x0)},${f(TABLE.z0)}))/vec2(${f(TABLE.x1 - TABLE.x0)},${f(TABLE.z1 - TABLE.z0)}); return texture2D(uDust,q).r; }
vec3 film(vec3 c){ c*=1.75; return c*(1.+c*.12)/(1.+c); }`;
export const FINISH = `gl_FragColor=vec4(film(c),1.);
  #include <colorspace_fragment>`;

/** opts: map, nmap (normal map), tint, gloss, fuzz, side; `cut` is GLSL that may discard or change base, `move` changes p in the vertex shader. vL is the place on the thing itself. */
export function paint({ map = null, nmap = null, tint = '#fff', k = 1, bump = 1, gloss = 0, fuzz = 0, side = THREE.FrontSide, cut = '', move = '', extra = {}, head = '', vhead = '', defs = {}, plain = false } = {}) {
  const d = { ...defs }; if (!map && !plain) d.TINTED = 1; if (map) d.MAP = 1; if (nmap) d.NMAP = 1;
  return new THREE.ShaderMaterial({ defines: d, side, uniforms: { ...U, uMap: { value: map }, uNmap: { value: nmap }, uTint: { value: new THREE.Color(tint).multiplyScalar(k) }, uGloss: { value: gloss }, uFuzz: { value: fuzz }, uBump: { value: bump }, ...extra },
    vertexShader: `#ifdef TINTED
      attribute vec4 aCol; varying vec4 vC;
      #endif
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vI;
      #endif
      uniform float uTime; ${head} ${vhead} varying vec3 vP,vN,vL; varying vec2 vUv; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vL=position;
      #ifdef TINTED
      vC=aCol;
      #endif
      #ifdef USE_INSTANCING_COLOR
      vI=instanceColor;
      #endif
      ${move}
      #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      vUv=uv; vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${LIGHT}${HASH} uniform sampler2D uMap,uNmap; uniform vec3 uTint; uniform float uGloss,uFuzz,uBump; ${head} varying vec3 vP,vN,vL; varying vec2 vUv;
      #ifdef TINTED
      varying vec4 vC;
      #endif
      #if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)
      varying vec3 vI;
      #endif
      void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP),base=uTint; float glow=0.,gloss=uGloss; if(!gl_FrontFacing) N=-N;
      #ifdef MAP
      base*=texture2D(uMap,vUv).rgb;
      #endif
      #ifdef TINTED
      base*=vC.rgb; glow=vC.a; if(glow<0.){ gloss=-glow; glow=0.; }
      #endif
      #if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)
      base*=vI;
      #endif
      #ifdef NMAP
      vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 du1=dFdx(vUv),du2=dFdy(vUv); vec3 a=cross(dp2,N),b=cross(N,dp1),T=a*du1.x+b*du2.x,B=a*du1.y+b*du2.y; float inv=inversesqrt(max(dot(T,T),dot(B,B))+1e-12); vec3 nm=texture2D(uNmap,vUv).xyz*2.-1.; nm.xy*=uBump; N=normalize(T*inv*nm.x+B*inv*nm.y+N*nm.z);
      #endif
      ${cut}
      vec3 c=shade(vP,N,V,base,gloss,uFuzz)*(1.-glow)+base*glow*1.6; ${FINISH}
    }` });
}
/** For things that sugar can settle on: the table, the board and the dough. */
export const DUSTY = `{ float du=dustAt(vP)*step(.5,N.y); du=smoothstep(.10,.62,du+(n2(vP.xz*900.)-.5)*.34*min(1.,du*5.)); base=mix(base,vec3(.93,.91,.88),du*.93); gloss*=1.-du; }`;

/** Redraws the lamp's view of the table. Anything on layer 1 throws a shadow. */
export function castShadows(renderer, scene) {
  const xr = renderer.xr.enabled, old = renderer.getRenderTarget(); renderer.xr.enabled = false; eye.updateMatrixWorld(); U.uShadow.value = null; const swapped = [];
  scene.traverseVisible(m => { if (m.isMesh && m.layers.isEnabled(1)) { swapped.push(m, m.material); m.material = m.userData.shade || dark; } });
  renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(old); for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1]; renderer.xr.enabled = xr; U.uShadow.value = depth;
  U.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
}
const dark = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
export const shadeWith = (uniforms, head, move, defines = {}) => new THREE.ShaderMaterial({ defines, side: THREE.DoubleSide, colorWrite: false, uniforms, vertexShader: `${head} void main(){ vec4 p=vec4(position,1.); vec3 n=normal; ${move} gl_Position=projectionMatrix*modelViewMatrix*p; }`, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });

/** Measures how closed-in every spot of the room is, from the furniture that never moves. */
export function measureRoom(list) {
  const [nx, ny, nz] = N; let g = new Float32Array(nx * ny * nz); const at = (i, j, k) => i + nx * (j + ny * k), cell = [size.x / nx, size.y / ny, size.z / nz], R = ROOM;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = lo.x + (i + .5) * cell[0], y = lo.y + (j + .5) * cell[1], z = lo.z + (k + .5) * cell[2]; if (x < R.left || x > R.right || y < 0 || y > R.top || z < R.back || z > R.front) g[at(i, j, k)] = 1; }
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), p = a.clone();
  for (const [mesh, weight] of list) mesh.traverse(q => { if (!q.isMesh) return; q.updateWorldMatrix(true, false); const P = q.geometry.attributes.position, I = q.geometry.index, n = I ? I.count : P.count; for (let t = 0; t < n; t += 3) { [a, b, c].forEach((v, w) => v.fromBufferAttribute(P, I ? I.getX(t + w) : t + w).applyMatrix4(q.matrixWorld)); const m = Math.min(70, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .04)); for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { p.copy(a).multiplyScalar(1 - (u + v) / m).addScaledVector(b, u / m).addScaledVector(c, v / m).sub(lo); const i = p.x / cell[0] | 0, j = p.y / cell[1] | 0, k = p.z / cell[2] | 0; if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) { const o = at(i, j, k); g[o] = Math.max(g[o], weight); } } } });
  for (let pass = 0; pass < 2; pass++) for (const [s, n] of [[1, nx], [nx, ny], [nx * ny, nz]]) { const o = new Float32Array(g.length); for (let q = 0; q < g.length; q++) { const i = Math.floor(q / s) % n, l = i > 0 ? g[q - s] : g[q], r = i < n - 1 ? g[q + s] : g[q]; o[q] = g[q] * .5 + (l + r) * .25; } g = o; }
  const t = new THREE.Data3DTexture(Uint8Array.from(g, v => Math.min(255, v * 255)), nx, ny, nz); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uShut.value = t;
}

// ---------- small lights, sparks and snow: camera-facing squares sized in metres ----------
const dot = (vs, fs, more, blending = THREE.AdditiveBlending) => new THREE.ShaderMaterial({ uniforms: { ...U, ...more }, transparent: true, depthWrite: false, blending, vertexShader: `uniform float uTime; varying vec2 v; varying vec4 vC; void face(vec3 p,float s){ v=position.xy*2.; vec4 m=viewMatrix*vec4(p,1.); s=max(s,-m.z*.0018); m.xy+=position.xy*s*2.; gl_Position=projectionMatrix*m; if(vC.a<.004||m.z>-.05) gl_Position=vec4(2.,2.,2.,1.); } ${vs}`, fragmentShader: `varying vec2 v; varying vec4 vC; void main(){ float r=length(v); if(r>1.) discard; vec3 c; float a=1.; ${fs} gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
  }` });
/** Little lamps that can be moved and dimmed from the program: set(i, place, colour, size, strength). */
export class Glows {
  constructor(n) { this.n = n; this.p = new Float32Array(n * 4); this.c = new Float32Array(n * 4); this.g = quads([['aP', this.p, 4], ['aC', this.c, 4]]); for (const k of ['aP', 'aC']) this.g.attributes[k].setUsage(THREE.DynamicDrawUsage); this.i = 0;
    this.mesh = new THREE.Mesh(this.g, dot('attribute vec4 aP,aC; void main(){ vC=aC; face(aP.xyz,aP.w); }', 'c=(mix(vC.rgb,vec3(1.,.95,.82),.7)*smoothstep(.24,.06,r)*1.4+vC.rgb*pow(1.-r,3.)*.5)*vC.a;')); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; }
  begin() { this.i = 0; }
  add(p, c, s, a) { const i = this.i++; if (i >= this.n) return; this.p.set([p.x, p.y, p.z, s], i * 4); this.c.set([c.r, c.g, c.b, a], i * 4); }
  end() { this.g.instanceCount = Math.min(this.i, this.n); this.g.attributes.aP.needsUpdate = this.g.attributes.aC.needsUpdate = true; }
}
export class Sparks {
  constructor(n = 1200, solid = false) { this.n = n; this.i = 0; this.a = { aP: new Float32Array(n * 3), aV: new Float32Array(n * 3), aB: new Float32Array(n * 4).fill(-99), aC: new Float32Array(n * 3) }; this.g = quads(Object.entries(this.a).map(([k, a]) => [k, a, a.length / n]));
    this.mesh = new THREE.Mesh(this.g, dot(`attribute vec3 aP,aV,aC; attribute vec4 aB; void main(){ float t=uTime-aB.x,u=t/aB.y; if(u<0.||u>1.){ vC=vec4(0.); gl_Position=vec4(2.,2.,2.,1.); return; } vec3 p=aP+aV*(1.-exp(-t*1.7))/1.7-vec3(0.,aB.w*t*t*.5,0.)${solid ? '' : '+.012*sin(t*3.+aP.yzx*90.+aV.zxy*50.)*min(t,1.)'}; vC=vec4(aC,${solid ? '1.-u*u' : '(1.-u)*(.65+.35*sin(uTime*21.+aB.x*900.+aV.x*70.))'}); face(p,aB.z*(1.-u*${solid ? '.2' : '.6'})); }`,
      solid ? 'c=vC.rgb; a=smoothstep(1.,.5,r)*vC.a;' : 'c=(vC.rgb*pow(1.-r,2.5)+vec3(1.,.95,.85)*pow(max(0.,1.-r*2.4),2.))*vC.a*1.4;', {}, solid ? THREE.NormalBlending : THREE.AdditiveBlending)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  emit(p, v, c, life = 1.4, size = .02, grav = .3) { const i = this.i; this.i = (i + 1) % this.n; const a = this.a; a.aP.set([p.x, p.y, p.z], i * 3); a.aV.set([v.x, v.y, v.z], i * 3); a.aC.set([c.r, c.g, c.b], i * 3); a.aB.set([U.uTime.value, life, size, grav], i * 4); this.dirty = true; }
  burst(p, n, speed, colors, life, size, grav) { const v = new THREE.Vector3(); for (let k = 0; k < n; k++) this.emit(p, v.randomDirection().multiplyScalar(speed * (.3 + Math.random() * .7)), colors[k % colors.length], life * (.6 + Math.random() * .6), size, grav); }
  flush() { if (this.dirty) { for (const k in this.a) this.g.attributes[k].needsUpdate = true; this.dirty = false; } }
}
/** Snow falling for ever inside a box. */
export function snowfall(n, a, b, s = .012) {
  const A = new Float32Array(n * 4).map(() => Math.random()), g = p => `vec3(${p.map(f)})`; const m = new THREE.Mesh(quads([['aA', A, 4]]), dot(`attribute vec4 aA; void main(){ vec3 a=${g(a)},b=${g(b)}; vec3 u=vec3(aA.x,fract(aA.y-uTime*(.35+.3*aA.w)/(b.y-a.y)),aA.z); vec3 p=mix(a,b,u); p.xz+=.16*vec2(sin(uTime*.6+aA.w*40.),cos(uTime*.5+aA.x*40.)); vC=vec4(.72,.82,1.,smoothstep(0.,.07,u.y)*smoothstep(1.,.93,u.y)*.75); face(p,${s.toFixed(4)}*(.6+aA.w)); }`, 'c=vC.rgb*smoothstep(1.,.2,r)*vC.a;')); m.frustumCulled = false; m.renderOrder = 1; return m;
}
