// Shared building blocks: the one lighting shader everything uses, a geometry builder,
// a small signed-distance sculptor for the animals, and the glow and spark particle systems.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uTree: { value: 0 }, uGlow: { value: 0 }, uForest: { value: 0 }, uAurora: { value: .25 },
  uBeat: { value: 0 }, uParty: { value: 0 }, uFlash: { value: 0 }, uPx: { value: 900 }, uVp: { value: new THREE.Vector2(1600, 900) }, uSnow: { value: .7 },
  uLantern: { value: -1 }, uWisp: { value: new THREE.Vector3(0, 1.4, -.8) }, uWispOn: { value: 1 }, uText: { value: 0 },
};
export const TREE = new THREE.Vector3(0, 0, -9);
export const CABIN = new THREE.Vector3(-11.5, 0, -12.5);
export const MOON = new THREE.Vector3(.50, .47, -.80).normalize();

export const LIGHT = /* glsl */`
uniform float uTime, uTree, uGlow, uForest, uAurora, uBeat, uParty, uFlash, uWispOn;
uniform vec3 uWisp;
const vec3 FOG = vec3(.013,.026,.070);
vec3 warmAt(vec3 p, vec3 n, vec3 l, vec3 c, float k){
  vec3 d = l - p; float r2 = dot(d,d); return c * (.35+.65*max(0., dot(n, d*inversesqrt(r2)))) / (1. + k*r2);
}
vec3 lightAt(vec3 p, vec3 n){
  vec3 c = mix(vec3(.012,.018,.045), vec3(.030,.048,.115), n.y*.5+.5);
  c += vec3(.125,.175,.33) * max(0., dot(n, vec3(${MOON.x.toFixed(4)},${MOON.y.toFixed(4)},${MOON.z.toFixed(4)})));
  c += vec3(.008,.070,.048) * uAurora * (n.y*.5+.5);
  float top = .6 + 7. * uTree;                                   // the great tree is a column of light
  vec3 q = vec3(0., clamp(p.y, .8, top), -9.);
  vec2 away = p.xz - q.xz; q.xz += normalize(away + 1e-4) * min(length(away)*.9, 2.6 * (1. - q.y/10.5));
  vec3 tint = mix(vec3(1.35,.72,.30), vec3(1.3,.62+.25*sin(uTime*.9),.45+.3*sin(uTime*.7+2.)), uParty*.6);
  c += warmAt(p, n, q, tint * uGlow * (1.15 + .4*uBeat), .17);
  #ifndef FAR
  c += warmAt(p, n, vec3(-9.2,1.5,-10.2), vec3(1.5,.70,.25), .16);  // cabin windows
  c += warmAt(p, n, vec3(-2.3,1.75,-4.2), vec3(.85,.42,.15), .5);  // two lanterns by the path
  c += warmAt(p, n, vec3( 2.3,1.75,-4.2), vec3(.85,.42,.15), .5);
  c += warmAt(p, n, uWisp, vec3(.55,.40,.22) * uWispOn, .8);
  #endif
  c += vec3(.9,.8,.6) * uFlash;
  return c;
}
vec3 film(vec3 c){ return 1. - exp(-c * 1.75); }
float fogAt(float d){ return 1. - exp(-pow(d * .0105, 1.5)); }
`;
export const HASH = /* glsl */`
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h11(i),h11(i+1.),f); }
float n2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;

/**
 * Little camera-facing squares, one instance per light. They stand in for GL points, which vanish whole
 * the moment their centre leaves the view and so make lights pop at the edges of a headset's lenses.
 * In the shader: corner runs -.5 to .5, and size is in pixels.
 */
export function quads(attrs) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  let n = 0; for (const [k, a, size] of attrs) { g.setAttribute(k, new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), size)); n = a.length / size; } g.instanceCount = n; return g;
}
export const QUAD = `uniform vec2 uVp; varying vec2 vQ; const vec4 GONE = vec4(2.,2.,2.,1.);
vec4 spread(vec4 clip, float size){ vQ = position.xy + .5; clip.xy += position.xy * size * 2. / uVp * clip.w; return clip; }`;

/** Lit, vertex-coloured material. aCol.a is how much the surface glows on its own. */
export function lit(defs = {}, extra = {}, head = '', move = '') {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...extra }, defines: defs,
    vertexShader: `${LIGHT}${HASH}
      attribute vec4 aCol; varying vec3 vC; ${head}
      void main(){
        vec3 pos = position, nor = normal; vec4 col = aCol; float glowK = 1.;
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = modelMatrix * instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          col.rgb *= instanceColor;
        #endif
        ${move}
        vec4 w = M * vec4(pos,1.); vec3 n = normalize(mat3(M)*nor);
        vec3 c = col.rgb * lightAt(w.xyz, n) * (1.-col.a) + col.rgb * col.a * 1.7 * glowK;
        vec4 mv = viewMatrix * w; float d = length(mv.xyz);
        vC = mix(film(c), FOG*1.7, fogAt(d) * (1.-col.a*.6));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.);
      #include <colorspace_fragment>
    }`,
  });
}

/** Collects many shapes into one mesh so a whole cabin costs one draw call. */
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.stack = [new THREE.Matrix4()]; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    this.stack.push(this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)))); return this;
  }
  pop() { this.stack.pop(); return this; }
  add(g, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], glow = 0, paint = null } = {}) {
    if (typeof scale === 'number') scale = [scale, scale, scale];
    const m = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
    const nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal;
    const base = this.p.length / 3, v = new THREE.Vector3(), n = new THREE.Vector3(), col = new THREE.Color(color), c2 = new THREE.Color();
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k); n.fromBufferAttribute(N, k); c2.copy(col); let gl = glow;
      if (paint) { const r = paint(v, n, c2); if (typeof r === 'number') gl = r; }
      v.applyMatrix4(m); n.applyMatrix3(nm).normalize();
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(c2.r, c2.g, c2.b, gl);
    }
    if (g.index) for (const k of g.index.array) this.i.push(base + k); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  ball(r, color, o, a = 18, b = 12) { return this.add(new THREE.SphereGeometry(r, a, b), color, o); }
  cyl(r1, r2, h, color, o, s = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, s), color, o); }
  torus(r, t, color, o, a = 28, b = 8, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, b, a, arc), color, o); }
  tube(pts, r, color, o, seg = 20, rs = 6) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(c, seg, r, rs), color, o);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i); return g;
  }
}

// ---- sculpting with distance fields (surface nets) ----
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
/** Tapered capsule from a to b. */
export function cone(x, y, z, a, b, r1, r2, sx = 1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot((px - bx * t) * sx, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
}
export function sculpt(f, lo, hi, s, paint) {
  const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = N, id = (i, j, k) => i + nx * (j + ny * k);
  const D = new Float32Array(nx * ny * nz), V = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0;
    const d = (a, b, c) => D[id(i + a, j + b, k + c)];
    const e = (a, b, c, u, v, w) => { const p = d(a, b, c), q = d(u, v, w); if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += a + (u - a) * t; y += b + (v - b) * t; z += c + (w - c) * t; n++; } };
    e(0,0,0,1,0,0); e(0,1,0,1,1,0); e(0,0,1,1,0,1); e(0,1,1,1,1,1); e(0,0,0,0,1,0); e(1,0,0,1,1,0); e(0,0,1,0,1,1); e(1,0,1,1,1,1);
    e(0,0,0,0,0,1); e(1,0,0,1,0,1); e(0,1,0,0,1,1); e(1,1,0,1,1,1);
    if (n) { V[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s); }
  }
  const quad = (a, b, c, d, flip) => flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[id(i, j, k)] < 0;
    if (a !== D[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !a);
    if (a !== D[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !a);
    if (a !== D[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !a);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const nor = [], h = s * .5;
  for (let q = 0; q < P.length; q += 3) {
    const [x, y, z] = [P[q], P[q + 1], P[q + 2]];
    const v = new THREE.Vector3(f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)).normalize(); nor.push(v.x, v.y, v.z);
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}

// ---- points of light ----
/** A set of small lamps. `rule` is GLSL that sets float on (0..1) and may tint c. */
export function lamps(list, rule, { halo = 1 } = {}) {
  const P = [], C = [], K = [];
  for (const l of list) { P.push(...l.p); const c = new THREE.Color(l.c); C.push(c.r, c.g, c.b); K.push(l.s, Math.random(), l.k || 0); }
  const m = new THREE.Mesh(quads([['aP', P, 3], ['aC', C, 3], ['aK', K, 3]]), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${QUAD} uniform float uTime,uTree,uForest,uBeat,uParty,uPx,uFlash; attribute vec3 aP,aC,aK; varying vec4 vC;
      void main(){ vec3 c=aC; float on=1., ph=aK.y, key=aK.z; vec4 w=modelMatrix*vec4(aP,1.); ${rule}
        float tw=.78+.22*sin(uTime*(1.5+ph*2.5)+ph*40.);
        vec4 mv=viewMatrix*w; float px=uPx*projectionMatrix[1][1]*aK.x/max(.2,-mv.z);
        float dim=min(1.,px/4.4), size=clamp(px*(.75+.25*min(on,2.)),4.4,130.);
        vC=vec4(c, on*tw*dim*dim*exp(-length(mv.xyz)*.006)); gl_Position= on<.01||mv.z>-.05 ? GONE : spread(projectionMatrix*mv,size); }`,
    fragmentShader: `varying vec4 vC; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard;
        float core=smoothstep(.34,.06,r), h=pow(1.-r,2.6)*${(.62 * halo).toFixed(2)};
        gl_FragColor=vec4((mix(vC.rgb,vec3(1.,.96,.86),.72)*core*1.3+vC.rgb*h)*vC.a,1.);
        #include <colorspace_fragment>
      }`,
  })); m.frustumCulled = false; return m;
}

/** Sparks: written once when born, then flown entirely on the GPU. */
export class Sparks {
  constructor(n = 1800) {
    this.n = n; this.i = 0;
    this.a = { aP: new Float32Array(n * 3), aV: new Float32Array(n * 3), aB: new Float32Array(n * 4).fill(-99), aC: new Float32Array(n * 3) };
    const g = this.g = quads(Object.entries(this.a).map(([k, a]) => [k, a, a.length / n])); for (const k in this.a) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.points = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `${QUAD} uniform float uTime,uPx; attribute vec3 aP,aV,aC; attribute vec4 aB; varying vec4 vC;
        void main(){ float t=uTime-aB.x, u=t/aB.y; if(u<0.||u>1.){ gl_Position=GONE; vC=vec4(0.); return; }
          vec3 p=aP+aV*(1.-exp(-t*1.6))/1.6+vec3(0.,-aB.w*t*t*.5,0.);
          p+=.04*sin(t*3.+aP.yzx*9.+aV.zxy*5.)*min(t,1.);
          vec4 mv=viewMatrix*vec4(p,1.); float px=uPx*projectionMatrix[1][1]*aB.z*(1.-u*.6)/max(.15,-mv.z);
          float dim=min(1.,px/2.5); float size=clamp(px,2.5,110.);
          vC=vec4(aC,(1.-u)*(1.-u)*dim*(.6+.4*sin(uTime*23.+aB.x*900.+aV.x*70.))); gl_Position= mv.z>-.05 ? GONE : spread(projectionMatrix*mv,size); }`,
      fragmentShader: `varying vec4 vC; varying vec2 vQ; void main(){ vec2 q=abs(vQ-.5)*2.; float r=length(q); if(r>1.) discard;
          float s=pow(1.-r,3.)+smoothstep(.16,.0,min(q.x,q.y))*pow(1.-r,2.)*.7;
          gl_FragColor=vec4((vC.rgb*s+vec3(1.)*pow(max(0.,1.-r*2.2),2.))*vC.a*1.5,1.);
          #include <colorspace_fragment>
        }`,
    })); this.points.frustumCulled = false; this.dirty = false;
  }
  emit(p, v, color, life = 1.5, size = .05, grav = .25) {
    const i = this.i; this.i = (i + 1) % this.n; const a = this.a;
    a.aP.set([p.x, p.y, p.z], i * 3); a.aV.set([v.x, v.y, v.z], i * 3); a.aC.set([color.r, color.g, color.b], i * 3);
    a.aB.set([U.uTime.value, life, size, grav], i * 4); this.dirty = true;
  }
  flush() { if (this.dirty) { for (const k in this.a) this.g.attributes[k].needsUpdate = true; this.dirty = false; } }
}
export function rand(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
