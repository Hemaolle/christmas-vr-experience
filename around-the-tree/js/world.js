// The yard: snow, forest, cabin, the tree in the middle, the fire, the sky.
import * as THREE from 'three';
import { Builder, Sparks, U, rand } from '../../js/kit.js';
import { paintDrawing } from './look.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const TREE = { x: 0, z: -2.1, h: 6.7, r: 2.3, wall: 1.4 }, FIRE = { x: -5.1, z: 1.0, wall: 1.0 }, SNOWMAN = { x: 5.1, z: .6, wall: 1.0 };
/** How far to the side you can walk at a given depth. */
export const edge = z => 7.7 + (3.8 - z) * .34, NEAR = 3.9, FAR = -4.6;
const glow = { value: 1 };

/** Vertex-coloured, softly lit. The fourth colour channel is how much a surface shines by itself. */
export function clay({ rough = .9, map = null, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, map, side });
  m.onBeforeCompile = s => { s.uniforms.uGlow = glow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vColor.a * 2.2 * uGlow; diffuseColor.rgb *= 1. - vColor.a;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;'); };
  return m;
}
const CLAY = clay();
export function solid(b, { shadow = true, mat = CLAY } = {}) { const g = b.geometry ? b.geometry() : b; if (g.attributes.aCol) { g.setAttribute('color', g.attributes.aCol); g.deleteAttribute('aCol'); } const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }

const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.5)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
export function halo(color, size, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(size); return s; }

/** A spruce made of drooping boughs, with snow lying on the upper side. */
function spruce(b, h, r, { rings = 13, seed = 1, snow = .6, sides = 5, fine = 0, core = false, green = ['#0f3a2a', '#2f7046'], trunk = true } = {}) {
  const R = rand(seed), lo = new THREE.Color(green[0]), hi = new THREE.Color(green[1]), white = new THREE.Color('#dfeaff'), bough = new THREE.ConeGeometry(1, 1, sides, core ? 2 : 3); bough.translate(0, .5, 0); bough.rotateX(Math.PI / 2); // from the trunk at the origin to a tip at +z
  if (trunk) b.cyl(r * .07, r * .11, h * .4, '#4a3020', { at: [0, h * .2, 0] }, 8);
  if (core) for (let i = 0; i < 4; i++) { const k = i / 4; b.add(new THREE.ConeGeometry(r * (1 - k * .82) * .78, h * .36, 9, 1, true), green[0], { at: [0, h * (.27 + k * .70), 0] }); }
  for (let i = 0; i < rings; i++) { const k = i / (rings - 1), y = h * (.10 + .84 * k ** .93), rad = r * (1 - k * .93) * (.93 + R() * .14), n = Math.max(4, Math.round(6 + rad * (7.5 + fine)));
    for (let j = 0; j < n; j++) { const a = (j + R() * .5 + (i % 2) * .5) / n * TAU, len = rad * (.86 + R() * .24), w = Math.min(fine ? .26 : .42, len * .36) * (.8 + R() * .4) + .03, droop = .42 + R() * .16 - k * .16, tint = R();
      b.push(0, y, 0, 0, a, 0).push(0, 0, 0, droop, 0, 0); b.add(bough, '#fff', { scale: [w, w * .5, len], paint: (v, nn, c) => { const out = Math.abs(v.z); c.copy(lo).lerp(hi, Math.min(1, out * .75 + tint * .3)); if (nn.y > .25 && out > .3) c.lerp(white, Math.min(.95, snow * (.55 + tint * .75) * (out > .9 ? .6 : 1))); } }); b.pop().pop(); } }
  bough.dispose(); return b;
}

export class World {
  constructor(renderer) {
    this.renderer = renderer; const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#0b1530'); s.fog = new THREE.Fog('#16264d', 17, 62); this.time = { value: 0 };
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, .5, 220); this.level = .18; this.lit = 0; this.aurora = { value: .18 }; this.flash = 0;
    s.add(this.sky()); this.ground(); this.forest(); this.cabin(); this.props(); this.bigTree(); this.hearth(); this.weather();
    this.hemi = new THREE.HemisphereLight('#7f9fe8', '#343f68', .95); s.add(this.hemi);
    const m = this.moon = new THREE.DirectionalLight('#a9c1ff', 1.3); m.position.set(9, 15, 11); m.target.position.set(0, 0, -1); m.castShadow = true; m.shadow.mapSize.set(2048, 2048); Object.assign(m.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 2, far: 42 }); m.shadow.bias = -.0006; m.shadow.normalBias = .03; m.shadow.radius = 4; s.add(m, m.target);
    this.sparks = new Sparks(1600); s.add(this.sparks.points); this.chunks(); this.ornaments = [];
  }
  sky() {
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: this.time, au: this.aurora }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform float t,au;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(.040,.085,.215),vec3(.008,.016,.060),smoothstep(0.,.42,y)); c+=vec3(.10,.06,.09)*exp(-y*22.);
        vec2 p=vec2(atan(v.x,-v.z),v.y)*70.; vec2 g=floor(p),f=fract(p)-.5; float r=h(g); vec2 o=vec2(h(g+7.),h(g+13.))-.5; float st=smoothstep(.10,.0,length(f-o*.7))*step(.80,r); c+=vec3(.95,.95,1.)*st*(.35+.65*h(g+3.))*(.7+.3*sin(t*(1.+r*3.)+r*90.))*smoothstep(.02,.12,y);
        float a=atan(v.x,-v.z); for(int i=0;i<3;i++){ float k=float(i); float base=.13+.075*k+.05*sin(a*2.3+k*2.+t*.07)+.035*n(vec2(a*4.+t*.12,k*5.)); float u=(y-base)/.22; float ray=.45+.55*n(vec2(a*26.+t*.35+k*9.,t*.12)); float b=u<0.?exp(u*26.):exp(-u*3.4); vec3 col=mix(vec3(.10,.95,.50),vec3(.45,.25,.95),clamp(u*1.2,0.,1.)); c+=col*b*ray*au*(.55-.12*k)*(.55+.45*n(vec2(a*2.+k*4.-t*.06,2.))); }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), this.skyMat); m.renderOrder = -2; m.frustumCulled = false; return m;
  }
  ground() {
    const c = this.snow = document.createElement('canvas'); c.width = 1536; c.height = 768; this.pen = c.getContext('2d'); this.pen.fillStyle = '#eef3ff'; this.pen.fillRect(0, 0, 1536, 768); const R = rand(5); for (let i = 0; i < 2600; i++) { this.pen.fillStyle = `rgba(${R() < .5 ? '190,206,240' : '255,255,255'},${.05 + R() * .10})`; this.pen.beginPath(); this.pen.ellipse(R() * 1536, R() * 768, 6 + R() * 50, 3 + R() * 14, 0, 0, 7); this.pen.fill(); }
    this.snowTex = new THREE.CanvasTexture(c); this.snowTex.colorSpace = THREE.SRGBColorSpace; this.snowTex.anisotropy = 8; this.AREA = { x: -12, z: -7, w: 24, d: 12 };
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(24, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.snowTex, roughness: .95 })); flat.position.set(0, 0, -1); flat.receiveShadow = true; this.scene.add(flat);
    const g = new THREE.PlaneGeometry(130, 90, 130, 90).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 26, dx = Math.max(0, Math.abs(x) - 11), dz = Math.max(0, -6 - z, z - 4.4), d = Math.hypot(dx, dz); p.setZ(i, z); p.setY(i, -.03 + Math.min(1, d / 5) ** 2 * (.5 + .55 * Math.sin(x * .33 + z * .21) + .35 * Math.sin(x * .13 - z * .4)) + Math.max(0, -z - 16) * .09); } g.computeVertexNormals();
    const far = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#e6edff', roughness: 1 })); far.receiveShadow = true; this.scene.add(far);
  }
  /** Presses a mark into the snow. */
  mark(x, z, r, a = .3, stretch = 1, turn = 0) { const A = this.AREA, g = this.pen, u = (x - A.x) / A.w * 1536, v = (z - A.z) / A.d * 768; g.save(); g.translate(u, v); g.rotate(turn); g.fillStyle = `rgba(112,142,196,${a})`; g.beginPath(); g.ellipse(0, 0, r * 64, r * 64 * stretch, 0, 0, 7); g.fill(); g.fillStyle = `rgba(255,255,255,${a * .5})`; g.beginPath(); g.ellipse(0, r * 42, r * 60, r * 22, 0, 0, 7); g.fill(); g.restore(); this.marked = true; }
  forest() {
    const R = rand(11), kinds = [0, 1, 2].map(k => solid(spruce(new Builder(), 6 + k, 1.7 + k * .15, { rings: 9, core: true, seed: 20 + k, snow: .5, sides: 4, green: ['#0b2a2c', '#22555a'] }), { shadow: false })), at = kinds.map(() => []), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 230; i++) { const row = i / 230, z = -8.5 - row * 34 - R() * 3, wide = 16 + row * 38, x = (R() * 2 - 1) * wide; if (Math.hypot(x + 9.2, z + 7.6) < 4.4 || (Math.abs(x) < 2.6 && z > -11)) continue; const s = .62 + R() * .62; at[i % 3].push(m.compose(V(x, Math.max(0, -z - 16) * .09 - .1, z), q.setFromAxisAngle(V(0, 1, 0), R() * 6), V(s, s * (1 + R() * .2), s)).clone()); }
    for (const [x, z, s] of [[-13.2, 1.5, .9], [13.4, .5, 1], [-14.6, -2.5, 1.1], [12.6, -4.2, .85], [15, -2.6, 1.2], [-13, -5, .9], [10.8, -7.4, 1.05]]) at[(x > 0) + 0].push(m.compose(V(x, 0, z), q.identity(), V(s, s, s)).clone());
    kinds.forEach((k, i) => { const im = new THREE.InstancedMesh(k.geometry, k.material, at[i].length); at[i].forEach((mm, j) => im.setMatrixAt(j, mm)); im.receiveShadow = false; im.frustumCulled = false; this.scene.add(im); });
  }
  cabin() {
    const b = new Builder(), R = rand(3); b.push(-9.1, 0, -6.9, 0, .42, 0);
    for (let i = 0; i < 9; i++) { const y = .16 + i * .27, c = ['#6b4128', '#5d3822', '#75492d'][i % 3]; b.cyl(.15, .15, 4.7, c, { at: [0, y, 1.6], rot: [0, 0, Math.PI / 2] }, 8); b.cyl(.15, .15, 3.7, c, { at: [2.1, y + .13, 0], rot: [Math.PI / 2, 0, 0] }, 8); }
    b.box(4.1, 2.5, 3.1, '#3a2216', { at: [0, 1.25, 0] });
    for (const s of [-1, 1]) b.box(5.2, .16, 2.75, '#e9f0ff', { at: [0, 3.18, s * 1.05], rot: [s * .74, 0, 0] }).box(5.0, .10, 2.65, '#4a2c1c', { at: [0, 3.06, s * 1.02], rot: [s * .74, 0, 0] });
    b.add(new THREE.CylinderGeometry(0, 1.95, 1.75, 4, 1), '#54331f', { at: [1.95, 3.2, 0], rot: [0, Math.PI / 4, 0], scale: [.05, 1, 1] });
    for (const x of [-1.25, 1.2]) { b.box(.92, .86, .1, '#ffb84d', { at: [x, 1.42, 1.72], glow: .95 }); b.box(1.12, .1, .14, '#f3ead8', { at: [x, 1.9, 1.76] }).box(1.12, .1, .2, '#f3ead8', { at: [x, .94, 1.78] }).box(.1, .95, .14, '#f3ead8', { at: [x - .5, 1.42, 1.76] }).box(.1, .95, .14, '#f3ead8', { at: [x + .5, 1.42, 1.76] }).box(.06, .9, .13, '#f3ead8', { at: [x, 1.42, 1.76] }).box(.9, .06, .13, '#f3ead8', { at: [x, 1.42, 1.76] }).box(1.1, .1, .24, '#f4f8ff', { at: [x, 1.02, 1.8] }); }
    b.box(.92, 1.8, .12, '#8e2f26', { at: [0, .92, 1.76] }); b.torus(.24, .075, '#2f7046', { at: [0, 1.32, 1.86] }); b.ball(.06, '#d23a30', { at: [0, 1.10, 1.92] }); b.ball(.045, '#e4b54e', { at: [.34, .9, 1.86] });
    b.box(.7, 1.7, .7, '#6d5f5b', { at: [-1.2, 3.9, -.3] }).box(.84, .14, .84, '#f2f6ff', { at: [-1.2, 4.8, -.3] }); for (let i = 0; i < 12; i++) { b.ball(.055, ['#ffcf6a', '#ff7a5a', '#8fd07a', '#7ab8ff'][i % 4], { at: [-2.4 + i * .435, 2.52 - .10 * Math.sin(i * 1.05) ** 2, 2.05], glow: .9 }, 8, 6); } b.pop();
    this.scene.add(solid(b)); const l = new THREE.PointLight('#ffb060', 16, 9, 1.8); l.position.set(-7.7, 1.5, -4.3); this.scene.add(l); const h = halo('#ffab4a', 3.6, .32); h.position.set(-8.3, 1.5, -5.0); this.scene.add(h);
    this.smokeAt = V(-10.3, 5.0, -6.6);
  }
  props() {
    const b = new Builder(), R = rand(8), posts = [[-10.6, -4.9], [-6.2, -5.6], [-3.4, -5.9], [3.4, -5.9], [6.6, -5.6], [9.7, -4.9]];
    for (const [x, z] of posts) { b.cyl(.07, .09, 1.35, '#5b3b28', { at: [x, .67, z] }, 7); b.ball(.12, '#f2f6ff', { at: [x, 1.38, z], scale: [1, .55, 1] }, 8, 6); }
    for (const x of [-3.4, 3.4]) { b.box(.26, .34, .26, '#ffbf5c', { at: [x, 1.66, -5.9], glow: .95 }); b.cyl(.04, .24, .16, '#33241c', { at: [x, 1.9, -5.9] }, 4).box(.3, .05, .3, '#33241c', { at: [x, 1.47, -5.9] }); const h = halo('#ffb050', 2.2, .4); h.position.set(x, 1.66, -5.75); this.scene.add(h); }
    for (const [i, j] of [[0, 1], [1, 2], [3, 4], [4, 5]]) { const [x0, z0] = posts[i], [x1, z1] = posts[j], L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0); for (const y of [.5, .98]) { b.box(L, .10, .06, '#6b4731', { at: [(x0 + x1) / 2, y, (z0 + z1) / 2], rot: [0, a, 0] }); b.box(L, .05, .09, '#f2f6ff', { at: [(x0 + x1) / 2, y + .07, (z0 + z1) / 2], rot: [0, a, 0] }); } }
    b.push(8.9, 0, -3.6, 0, -.5, 0); for (const s of [-1, 1]) { b.tube([[-.9, .06, s * .28], [.5, .06, s * .28], [.95, .18, s * .28], [1.1, .5, s * .28], [.9, .62, s * .28]], .035, '#b8322b', {}, 18, 6); for (const x of [-.6, .4]) b.cyl(.03, .03, .3, '#7a4a2c', { at: [x, .2, s * .28] }, 6); } for (let i = 0; i < 4; i++) b.box(1.6, .05, .15, '#a9703f', { at: [-.1, .37, -.27 + i * .18] }); b.box(.5, .34, .42, '#2f6f58', { at: [-.4, .57, 0] }).box(.09, .36, .44, '#f0c24a', { at: [-.4, .57, 0] }).box(.36, .24, .34, '#d8574a', { at: [.18, .52, .02], rot: [0, .3, 0] }).box(.37, .25, .07, '#f5ead2', { at: [.18, .52, .02], rot: [0, .3, 0] }).pop();
    for (let i = 0; i < 9; i++) { const x = (R() < .5 ? -1 : 1) * (9.6 + R() * 2.4), z = 1.4 + R() * 3; b.ball(.3 + R() * .5, '#eef3ff', { at: [x, 0, z], scale: [1.3, .55, 1] }, 12, 8); }
    this.scene.add(solid(b));
  }
  bigTree() {
    const g = this.tree = new THREE.Group(); g.position.set(TREE.x, 0, TREE.z); g.add(solid(spruce(new Builder(), TREE.h, TREE.r, { rings: 25, fine: 5, seed: 4, snow: .27, sides: 5, green: ['#0e3b2a', '#3a8455'] }))); this.scene.add(g);
    const n = 210, P = [], C = [], K = [], R = rand(9), cols = ['#ffd27a', '#ffd27a', '#ffd27a', '#ff6b55', '#7fd4ff', '#8fe08a'].map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) { const k = i / n, y = .62 + k * (TREE.h - 1.05), a = i * 2.39996, r = this.skin(y) + .02; P.push(Math.cos(a) * r, y, Math.sin(a) * r); const c = cols[R() * 6 | 0]; C.push(c.r, c.g, c.b); K.push(k, R()); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); q.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); this.bulbU = { t: this.time, on: { value: 0 }, px: { value: 900 }, beat: { value: 0 } };
    const pts = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: this.bulbU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float t,on,px,beat; attribute vec3 aC; attribute vec2 aK; varying vec4 c; void main(){ float l=smoothstep(aK.x-.02,aK.x+.02,on*1.08-.03); l*=.72+.28*sin(t*(1.2+aK.y*3.)+aK.y*50.)+.3*beat; vec4 m=modelViewMatrix*vec4(position,1.); m.z+=.25; c=vec4(aC,l); gl_Position=projectionMatrix*m; gl_PointSize=l<.02?0.:px*.42/-m.z; }', fragmentShader: 'varying vec4 c; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float k=smoothstep(.30,.10,r); gl_FragColor=vec4(mix(c.rgb,vec3(1.,.95,.8),k*.7)*(k+pow(1.-r,2.5)*.55)*c.a,1.);\n#include <colorspace_fragment>\n}' })); pts.frustumCulled = false; g.add(pts);
    this.treeLight = new THREE.PointLight('#ffc877', 0, 17, 1.5); this.treeLight.position.set(0, 3.0, 2.9); g.add(this.treeLight);
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .17 : .40; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); this.starGeo = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .06, bevelThickness: .09, bevelSegments: 1 }); this.starGeo.translate(0, 0, -.02);
    this.star = new THREE.Group(); this.starMat = new THREE.MeshStandardMaterial({ color: '#ffcf57', emissive: '#ffae2a', emissiveIntensity: .35, roughness: .3, metalness: .35 }); this.star.add(new THREE.Mesh(this.starGeo, this.starMat)); this.starGlow = halo('#ffd070', 2.4, .3); this.starGlow.position.z = .2; this.star.add(this.starGlow); this.star.position.set(0, TREE.h + .32, .1); this.star.visible = false; g.add(this.star);
  }
  /** The tree's radius at a height. */
  skin(y) { return Math.max(.06, TREE.r * (1 - (y / TREE.h - .08) * 1.02) * .92); }
  hang(drawing, x, y, name) {
    const c = document.createElement('canvas'); c.width = c.height = 256; paintDrawing(c.getContext('2d'), drawing, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const o = this.disc(t); const r = this.skin(y) + .10, a = Math.asin(Math.max(-.94, Math.min(.94, x / r))); o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); o.rotation.y = a * .62; o.userData = { w: Math.random() * 9, kick: 1, name, turn: a * .62 }; this.tree.add(o); this.ornaments.push(o); return o;
  }
  disc(t) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .42, roughness: .45, side: THREE.DoubleSide, alphaTest: .5 }); const d = new THREE.Mesh(new THREE.CircleGeometry(.33, 36), m); d.position.y = -.36; d.castShadow = true; g.add(d); const b = new Builder(); b.box(.10, .08, .05, '#d9a648', { at: [0, -.01, 0] }); b.torus(.045, .012, '#ffe9ad', { at: [0, .05, 0] }, 12, 5); g.add(solid(b, { shadow: false })); return g; }
  hearth() {
    const b = new Builder(), R = rand(2); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; b.ball(.17 + R() * .06, ['#7d7a82', '#96929a', '#6a6870'][i % 3], { at: [Math.cos(a) * .82, .08, Math.sin(a) * .82], scale: [1.1, .8, 1] }, 9, 7); } b.cyl(.74, .78, .05, '#231a1c', { at: [0, .02, 0] }, 20);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; b.cyl(.07, .085, .95, '#4b2d1c', { at: [Math.cos(a) * .27, .3, Math.sin(a) * .27], rot: [0, -a, .95] , paint: (v, n, c) => v.y > .2 ? .55 : 0 }, 8); } const g = this.hearthG = new THREE.Group(); g.position.set(FIRE.x, 0, FIRE.z); g.add(solid(b)); this.scene.add(g); this.stack = new THREE.Group(); g.add(this.stack);
    this.flameU = { t: this.time, k: { value: .2 } }; const fm = new THREE.ShaderMaterial({ uniforms: this.flameU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 q; uniform float t,k;
      float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); } float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=vec2(q.x*2.-1.,q.y); float w=n(vec2(p.x*2.2,p.y*2.6-t*2.1))*.6+n(vec2(p.x*5.,p.y*5.-t*3.6))*.3+n(vec2(p.x*11.,p.y*9.-t*5.))*.15; p.x+=(w-.5)*.55*p.y; float body=1.-smoothstep(0.,1.,abs(p.x)/(.62*pow(1.-p.y,.62)+.001)); float f=body*(1.25-p.y)-(1.-w)*.62*p.y-.05; f=clamp(f*1.9,0.,1.); f*=smoothstep(0.,.07,q.y); vec3 c=mix(vec3(.85,.10,.01),vec3(1.,.48,.07),smoothstep(.1,.5,f)); c=mix(c,vec3(1.,.90,.52),smoothstep(.5,1.,f)); gl_FragColor=vec4(c*f*.95,1.);
        #include <colorspace_fragment>
      }` }); this.flame = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.6).translate(0, 1.3, 0), fm); this.flame.position.set(0, .06, .15); g.add(this.flame);
    this.fireGlow = halo('#ff8a30', 6, .4); this.fireGlow.position.set(0, .9, .3); g.add(this.fireGlow);
    this.fire = new THREE.PointLight('#ff9a48', 30, 24, 1.55); this.fire.position.set(0, 1.55, .3); this.fire.castShadow = true; this.fire.shadow.mapSize.set(512, 512); this.fire.shadow.camera.near = .75; this.fire.shadow.camera.far = 14; this.fire.shadow.bias = -.004; this.fire.shadow.radius = 5; g.add(this.fire);
  }
  addLog(big) { const n = this.stack.children.length; if (n > 16) return; const b = new Builder(), a = n * 1.17, L = big ? 1.7 : .85, r = big ? .17 : .085; b.cyl(r, r, L, '#5b3722', { rot: [0, 0, Math.PI / 2], paint: v => Math.abs(v.y) < .45 ? .22 : 0 }, 10); const m = solid(b); m.position.set(0, .22 + n * .028, 0); m.rotation.y = a; this.stack.add(m); }
  weather() {
    const n = 900, P = [], K = [], R = rand(77); for (let i = 0; i < n; i++) { P.push((R() - .5) * 34, R() * 13, 9 - R() * 26); K.push(R(), R()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2)); this.flakeU = { t: this.time, px: { value: 900 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.flakeU, transparent: true, depthWrite: false, vertexShader: 'uniform float t,px; attribute vec2 k; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-t*(.45+k.x*.5),13.); p.x+=sin(t*.6+k.y*40.)*.45; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(px*(.045+k.x*.05)/-m.z,1.5,9.); a=(.35+.5*k.y)*smoothstep(0.,1.,p.y); }', fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.92,.95,1.,a*smoothstep(1.,.2,r)); }' })); m.frustumCulled = false; this.scene.add(m);
  }
  chunks() { this.bits = []; this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 1, emissive: '#5a74b8', emissiveIntensity: .25 }), 260); this.bitMesh.frustumCulled = false; this.bitMesh.count = 0; this.scene.add(this.bitMesh); }
  puff(x, y, z, n = 10, v = 2, r = .07) { for (let i = 0; i < n && this.bits.length < 260; i++) { const a = Math.random() * TAU, s = v * (.3 + Math.random() * .7); this.bits.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.random() * v * 1.3 + .4, vz: Math.sin(a) * s, r: r * (.4 + Math.random() * .8), t: 0, life: .45 + Math.random() * .45 }); } }
  burst(x, y, z, n, colors, speed = 2, life = 1.4, size = .07, grav = .6) { const p = V(x, y, z), v = V(); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() - .35, Math.random() - .5).normalize().multiplyScalar(speed * (.3 + Math.random() * .7)); this.sparks.emit(p, v, colors[Math.random() * colors.length | 0], life * (.6 + Math.random() * .6), size * (.6 + Math.random()), grav); } }
  resize(w, h, ratio) { this.camera.aspect = w / h; this.pxH = h * ratio; U.uVp.value.set(w * ratio, h * ratio); this.camera.fov = w / h < 1.7 ? 2 * Math.atan(Math.tan(18 * Math.PI / 180) * 1.7 / (w / h)) * 180 / Math.PI : 36; this.camera.updateProjectionMatrix(); const px = this.pxH / (2 * Math.tan(this.camera.fov * Math.PI / 360)); this.flakeU.px.value = this.bulbU.px.value = px; U.uPx.value = this.pxH / 2; }
  update(dt, t, beat) {
    this.time.value = t; U.uTime.value = t; const f = this.flick = .86 + .09 * Math.sin(t * 9.1) + .06 * Math.sin(t * 23.7) + .05 * Math.sin(t * 5.3 + 1), k = this.shown = (this.shown ?? this.level) + (this.level - (this.shown ?? this.level)) * Math.min(1, dt * 2);
    this.fire.intensity = (10 + 25 * k) * f; this.fireGlow.material.opacity = (.16 + .30 * k) * f; this.fireGlow.scale.setScalar(3.2 + 5 * k); this.flame.scale.set(.45 + .62 * k, .30 + .72 * k, 1); this.flame.rotation.y = Math.atan2(this.camera.position.x - FIRE.x, this.camera.position.z - FIRE.z);
    if (Math.random() < dt * (3 + 16 * k)) this.sparks.emit(V(FIRE.x + (Math.random() - .5) * .8, .4 + k * .8, FIRE.z + (Math.random() - .5) * .5), V((Math.random() - .5) * .7, 1.5 + Math.random() * 1.8, (Math.random() - .5) * .4), EMBER, 1.2 + Math.random(), .035, -.3);
    if (Math.random() < dt * 5) this.sparks.emit(this.smokeAt, V(.25 + Math.random() * .2, .7, 0), SMOKE, 4, .5, -.05);
    this.bulbU.on.value = this.lit; this.bulbU.beat.value = beat * this.lit; this.treeLight.intensity = this.lit * (17 + 6 * beat); this.aurora.value += ((this.lit > .9 ? 1.15 : .2) - this.aurora.value) * dt * .5; const sg = this.starPower ?? .2; this.starMat.emissiveIntensity = .3 + sg * 1.5; this.starGlow.material.opacity = .15 + sg * .75; this.starGlow.scale.setScalar(1.6 + sg * 3.2 + beat * .5 * this.lit); this.star.rotation.y = Math.sin(t * .7) * .35;
    for (const o of this.ornaments) { const u = o.userData; u.kick = Math.max(0, u.kick - dt * .5); o.rotation.z = Math.sin(t * 1.3 + u.w) * .05 + Math.sin(t * 9) * .4 * u.kick; o.rotation.y = u.turn + Math.sin(t * .8 + u.w) * .12; }
    this.tree.rotation.z = Math.sin(t * .6) * .004 + (this.shake || 0) * Math.sin(t * 24) * .02; this.shake = Math.max(0, (this.shake || 0) - dt * 2);
    const m = new THREE.Matrix4(); this.bits = this.bits.filter(b => (b.t += dt) < b.life && b.y > -.05); this.bits.forEach((b, i) => { b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const s = b.r * (1 - (b.t / b.life) ** 2); m.makeScale(s, s, s).setPosition(b.x, b.y, b.z); this.bitMesh.setMatrixAt(i, m); }); this.bitMesh.count = this.bits.length; this.bitMesh.instanceMatrix.needsUpdate = true;
    this.markT = (this.markT || 0) - dt; if (this.marked && this.markT < 0) { this.marked = false; this.markT = .12; this.snowTex.needsUpdate = true; } this.sparks.flush();
  }
}
const EMBER = new THREE.Color('#ff9a3c'), SMOKE = new THREE.Color('#1c2438');
export const GOLD = ['#ffd98c', '#ffb84d', '#fff2c8'].map(c => new THREE.Color(c)), ROSE = ['#ff8fa8', '#ff6b7a', '#ffd0d8'].map(c => new THREE.Color(c)), PARTY = ['#ffd27a', '#ff6b55', '#7fd4ff', '#8fe08a', '#fff2c8'].map(c => new THREE.Color(c));
