// The light. One small shader paints everything, at all three sizes, so that the tiny valley,
// the real one and the giant one always share the same sky, the same dusk and the same lamps.
import * as THREE from 'three';

export const LIT = { tree: 7, always: 8, lamps: 9 };       // slots 0 to 6 are the seven houses
const C = c => new THREE.Color(c), sunDir = new THREE.Vector3();

export const U = {
  uTime: { value: 0 }, uSun: { value: sunDir }, uSunC: { value: C('#fff') }, uAir: { value: C('#fff') }, uFloor: { value: C('#fff') },
  uLow: { value: C('#fff') }, uMid: { value: C('#fff') }, uTop: { value: C('#fff') }, uDusk: { value: 0 }, uStorm: { value: 0 },
  uLit: { value: new Array(10).fill(0) }, uHomes: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, 1e3)) },
  uMap: { value: null }, uShade: { value: null }, uSwept: { value: null }, uPx: { value: 900 },
};
U.uLit.value[LIT.always] = 1;

// afternoon, sunset, blue hour
const day = [
  { at: 0, low: '#ffe3c4', mid: '#f3c9bd', top: '#86b9cf', sun: '#ffdfae', air: '#a9c3d8', floor: '#c9b3b0', y: .62, k: .92, a: .72 },
  { at: .55, low: '#ffb27a', mid: '#e08d92', top: '#5a77ad', sun: '#ffa862', air: '#8f92c4', floor: '#a5788a', y: .3, k: .95, a: .66 },
  { at: 1, low: '#c9778a', mid: '#4b4a8c', top: '#111a47', sun: '#8c86d8', air: '#5d70c4', floor: '#41417f', y: .22, k: .3, a: .62 },
];
export function setDusk(d) {
  const i = d < day[1].at ? 0 : 1, a = day[i], b = day[i + 1], t = (d - a.at) / (b.at - a.at), mix = (u, k, s = 1) => u.value.set(a[k]).lerp(C(b[k]), t).multiplyScalar(s), n = k => a[k] + (b[k] - a[k]) * t;
  mix(U.uLow, 'low'); mix(U.uMid, 'mid'); mix(U.uTop, 'top'); mix(U.uSunC, 'sun', n('k')); mix(U.uAir, 'air', n('a')); mix(U.uFloor, 'floor', n('a') * .8);
  sunDir.set(-.8, n('y'), .3).normalize(); U.uDusk.value = d; U.uLit.value[LIT.lamps] = THREE.MathUtils.smoothstep(d, .3, .7);
}
setDusk(0);

const SKY = `uniform vec3 uLow,uMid,uTop,uSun,uSunC; uniform float uDusk,uStorm;
vec3 sky(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uLow,uMid,smoothstep(0.,.28,y)); c=mix(c,uTop,smoothstep(.18,.85,y)); float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,6.)*.16+pow(s,60.)*.35)*(1.-uDusk*.7); return mix(c,uLow*.75+.12*uMid,uStorm*.45); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`;

const vertexShader = `attribute float glow; uniform float uLit[10]; uniform vec3 uHomes[8]; uniform float uTime;
varying vec3 vC,vN,vP; varying vec2 vUv; varying float vG,vPool;
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=color; float g=glow;
#ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
  if(g<-.5){ vC=instanceColor*(g<-1.5?.62:1.); g=0.; }
#endif
  vUv=uv; vG=0.; vPool=0.;
  if(g>.5){ int i=int(g-.5); vG=uLit[i]; if(i<7) vC=mix(vC,vec3(.72,.40,.10),min(1.,vG)); if(i==7) vG*=.72+.28*sin(uTime*1.7+position.x*9.+position.y*5.); }
#ifdef LAND
  for(int i=0;i<8;i++){ vec2 q=position.xz-uHomes[i].xy; vPool+=uLit[i]*uHomes[i].z*exp(-dot(q,q)*.045); }
#endif
  vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`;

const fragmentShader = `${SKY}
uniform vec3 uAir,uFloor; uniform float uTime,uLevel; uniform sampler2D uMap,uShade,uSwept;
varying vec3 vC,vN,vP; varying vec2 vUv; varying float vG,vPool;
void main(){ vec3 to=vP-cameraPosition; float d=length(to); vec3 v=to/d;
#ifndef STILL
  if(uLevel>1.5 && d<9.){ if(hash(floor(gl_FragCoord.xy))>smoothstep(2.5,9.,d)) discard; }   // a giant hand never blinds you
#endif
  vec3 n=normalize(vN), base=vC; float shade=1.;
#ifdef LAND
  base=texture2D(uMap,vUv).rgb; shade=texture2D(uShade,vUv).r;
#endif
  vec3 light=mix(uFloor,uAir,n.y*.5+.5)*mix(.72,1.,shade)+uSunC*max(0.,(dot(n,uSun)+.25)/1.25)*shade; vec3 c=base*light;
#ifdef LAND
  c+=base*vec3(1.,.52,.18)*vPool*.75; if(uLevel>.5&&uLevel<1.5&&d<16.) c+=step(.9982,hash(floor(vUv*1400.)))*.5*(1.-d/16.)*(uSunC+.2);
#endif
#ifdef WATER
  float w1=sin(vUv.y*46.-uTime*1.9+sin(vUv.x*9.)*1.3), w2=sin(vUv.y*83.-uTime*2.7+vUv.x*14.); vec3 rn=normalize(n+vec3(w1*.10,0.,w2*.08)); vec3 r=reflect(v,rn); r.y=abs(r.y); float f=.12+.88*pow(1.-max(dot(-v,rn),0.),3.);
  c=mix(vec3(.035,.13,.17)*(uAir+uSunC*.4),sky(r),clamp(f,0.,.9))+smoothstep(1.55,1.95,w1+w2)*.22*(uAir+uSunC);
#endif
#ifdef ICE
  float open=smoothstep(.25,.75,texture2D(uSwept,vUv).r+.10*(hash(floor(vUv*90.))-.5)); vec3 r=reflect(v,n); r.y=abs(r.y); float f=.25+.75*pow(1.-max(dot(-v,n),0.),3.);
  vec2 q=(vUv-.5)*11.; float cut=smoothstep(.96,1.,sin(length(q-vec2(1.,.4))*16.))*.10+smoothstep(.97,1.,sin(length(q+vec2(1.6,.9))*13.))*.08; cut*=uLevel>.5?smoothstep(13.,4.,d):0.;
  vec3 ice=mix(vec3(.20,.47,.55)*(uAir*1.25+uSunC*.5),sky(r),f*.75)+cut; c=mix(vec3(.93,.95,1.)*light,ice,open);
#endif
  if(uLevel<1.5) c+=pow(1.-max(dot(-v,n),0.),3.)*.22*uAir*base;
  c=mix(c,vC*vec3(1.55,1.15,.72)+vec3(.24,.10,.01),vG);
  float h=0.; if(uLevel>.5) h=(1.-exp(-d*.0075))*(1.+uStorm); if(uLevel>1.5){ h=mix(.42,.84,smoothstep(60.,1700.,d)); h=mix(1.,h,smoothstep(-48.,150.,vP.y)*.75+.25*smoothstep(400.,0.,d)); h=mix(h,h*.55,vG)*mix(.12,1.,smoothstep(5.,90.,d)); }
  c=mix(c,sky(normalize(vec3(v.x,max(v.y,.02),v.z))),clamp(h,0.,1.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)/255.;
}`;

/** The same paint for the tiny, the life-size and the giant valley. */
export function paint(kind) {
  return [0, 1, 2].map(level => new THREE.ShaderMaterial({ uniforms: { ...U, uLevel: { value: level } }, defines: kind ? { [kind]: 1 } : {}, vertexColors: true, vertexShader, fragmentShader, side: kind && kind !== 'STILL' ? THREE.DoubleSide : THREE.FrontSide }));
}

export function skyDome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w*.999999; }',
    fragmentShader: `${SKY} varying vec3 vD; void main(){ gl_FragColor=vec4(sky(normalize(vD)),1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)/255.; }` })); m.renderOrder = 1; m.frustumCulled = false; return m;
}

/** Glass seen from outside: clear in the middle, bright at the edge, with a window's worth of shine. */
export function glassMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uTouch: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(position); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${SKY} uniform float uTouch; varying vec3 vN,vP; void main(){ vec3 v=normalize(vP-cameraPosition),n=normalize(vN); float f=pow(1.-abs(dot(v,n)),3.2);
      vec3 h=normalize(uSun-v); float s=pow(max(dot(n,h),0.),240.); vec3 r=reflect(v,n); vec3 c=sky(vec3(r.x,abs(r.y),r.z))*(f*.24+.006)+uSunC*s*.35+vec3(1.,.8,.5)*f*uTouch*.5; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
}

/** The glass around you. From the middle of a ball its edge can't be seen, so frost, a film of light and a bent window show where it is. */
export function outerGlass(geo, glass, scale, frost, strength) {
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uFrost: { value: frost }, uIn: { value: strength } }, side: strength === 1 ? THREE.BackSide : THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN; void main(){ vN=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `${SKY} uniform vec3 uAir; uniform sampler2D uFrost; uniform float uIn; varying vec3 vN; void main(){ vec3 n=normalize(vN); float e=asin(clamp(n.y,-1.,1.)), v=(e+.26)/1.35, u=atan(n.z,n.x)/6.28318;
      vec2 du=vec2(dFdx(u),dFdy(u)); if(abs(du.x)>.5) du.x=0.; if(abs(du.y)>.5) du.y=0.; vec4 t=v<1.?textureGrad(uFrost,vec2(u,v),vec2(du.x,dFdx(v)),vec2(du.y,dFdy(v))):vec4(0.);
      float film=(.05+.22*smoothstep(.75,0.,v))*step(.99,uIn), window=t.g*.62*mix(1.,.55,uDusk), frosty=t.r*.8*smoothstep(1.,.55,v); float a=clamp(max(film,max(frosty,window))+film*.5,0.,.92)*uIn;
      vec3 c=mix(uAir*.55+uLow*.62,uSunC*.35+vec3(.72,.76,.82)*mix(1.,.55,uDusk),step(film,frosty)); c=mix(c,uLow*.6+vec3(.42),step(.02,window-frosty)); gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }` })); m.scale.setScalar(scale); m.position.y = glass.y * scale; m.renderOrder = 2; m.frustumCulled = false; return m;
}

// ---------- everything that drifts: snow, smoke, snow thrown up by a landing, and the lights at the end ----------
// Drawn as small squares and not as points: a headset drops a whole point when its middle leaves one eye's view.
const dots = (attrs, n, vs, colour, blending) => { const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s));
  return { g, make: (scale, min) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: scale }, uMin: { value: min } }, transparent: true, depthWrite: false, blending,
    vertexShader: `attribute vec2 corner; uniform float uTime,uStorm,uPx,uK,uMin,uLit[10]; uniform vec3 uAir,uSunC,uLow; varying vec4 vQ; varying vec2 vAt; void main(){ ${vs} vec4 mv=modelViewMatrix*vec4(p,1.); float px=max(.02,-mv.z)/uPx; mv.xy+=corner*.5*clamp(size*uK,uMin*px,150.*px); gl_Position=projectionMatrix*mv; if(vis<=0.) gl_Position=vec4(2.,2.,2.,1.); vAt=corner; vQ=vec4(${colour},vis); }`,
    fragmentShader: `varying vec4 vQ; varying vec2 vAt; void main(){ float r=length(vAt); if(r>1.) discard; gl_FragColor=vec4(vQ.rgb,vQ.a*smoothstep(1.,.2,r));
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 3; return m; } }; };

export function snowfall(n, R, H, rnd) {
  U.uFall = { value: 0 }; U.uSwirl = { value: 0 };
  const d = dots({ position: 3, seed: 3 }, n, `float y=mod(position.y-uFall*(.7+.5*seed.x),${H.toFixed(1)}); float a=seed.y*6.283+uSwirl*(.6+.8*seed.z); float rr=position.x*sqrt(max(0.,1.-pow(max(0.,y-7.)/${(H * .85).toFixed(1)},2.)));
    vec3 p=vec3(cos(a)*rr+sin(uTime*.6+seed.x*40.)*.35,y+sin(uSwirl*2.+seed.x*30.)*uStorm*1.5,sin(a)*rr+cos(uTime*.5+seed.z*40.)*.35); float size=.05+.05*seed.z; float vis=seed.x<.3+uStorm*.8?.9:0.;`, 'vec3(.55)+uAir*.4+uSunC*.25', THREE.NormalBlending);
  const { position: p, seed: s } = d.g.attributes; for (let i = 0; i < n; i++) { p.setXYZ(i, Math.sqrt(rnd()) * (R - .6), rnd() * H, 0); s.setXYZ(i, rnd(), rnd(), rnd()); }
  const make = d.make; d.make = (k, m) => { const o = make(k, m); o.material.vertexShader = 'attribute vec3 seed; uniform float uFall,uSwirl; ' + o.material.vertexShader; return o; }; return d;
}

export function chimneySmoke(tops) {
  const per = 9, d = dots({ position: 3, seed: 2 }, tops.length * per, `float k=fract(uTime*.09+seed.y); vec3 p=position+vec3(k*k*2.6+sin(k*9.+seed.x*3.)*.2,k*4.6,k*.7); float size=.5+k*1.7; float vis=uLit[int(seed.x)]*.30*smoothstep(0.,.12,k)*(1.-k);`, 'vec3(.35)+uAir*.5+uLow*.15', THREE.NormalBlending);
  const { position: p, seed: s } = d.g.attributes; tops.forEach((t, i) => { for (let k = 0; k < per; k++) { p.setXYZ(i * per + k, t.x, t.y, t.z); s.setXY(i * per + k, i, k / per); } });
  const make = d.make; d.make = (k, m) => { const o = make(k, m); o.material.vertexShader = 'attribute vec2 seed; ' + o.material.vertexShader; return o; }; return d;
}

/** Bursts. kind 0: snow thrown up. kind 1: a warm spark. kind 2: a light that rises and stays as a star. */
export function bursts(n, rnd) {
  const d = dots({ position: 3, vel: 3, info: 3 }, n, `float age=uTime-info.x, kind=info.y; vec3 p; float size,vis;
    if(kind<.5){ p=position+vel*(1.-exp(-age*2.2))/2.2+vec3(0.,-1.1*age*age,0.); size=info.z*(1.+age); vis=.75*(1.-age/1.6); }
    else if(kind<1.5){ p=position+vel*age+vec3(0.,-1.5*age*age,0.); size=info.z*(1.-age/1.3); vis=1.-age/1.3; }
    else { float k=smoothstep(0.,9.,age); vec3 m=position+vec3(sin(age*.9+info.z*50.)*2.,4.+age*.8,cos(age*.8+info.z*31.)*2.)*min(1.,age); p=mix(m,vel,k); size=mix(.16,.42,k)*(.6+info.z); vis=min(1.,age*2.)*(.7+.3*sin(uTime*(1.+info.z*2.)+info.z*60.)); }
    if(age<0.||info.x<=0.) vis=0.;`, 'kind<.5?vec3(.5)+uAir*.5+uSunC*.3:mix(vec3(1.,.62,.25),vec3(1.,.9,.7),fract(info.z*7.))*1.2', THREE.NormalBlending);
  const make = d.make; d.make = (k, m) => { const o = make(k, m); o.material.vertexShader = 'attribute vec3 vel,info; ' + o.material.vertexShader; return o; };
  let next = 0; const a = d.g.attributes, room = 520, put = (i, p, v, kind, s) => { a.position.setXYZ(i, p.x, p.y, p.z); a.vel.setXYZ(i, v.x, v.y, v.z); a.info.setXYZ(i, U.uTime.value + .0001, kind, s); for (const q of Object.values(a)) q.needsUpdate = true; }, v = new THREE.Vector3();
  d.snow = (p, r, count = 40) => { for (let i = 0; i < count; i++) { const t = rnd() * 6.283, s = r * (.8 + rnd() * 1.6); put(next++ % room, p, v.set(Math.cos(t) * s, r * (.4 + rnd() * 1.1), Math.sin(t) * s), 0, r * (.22 + rnd() * .3)); } };
  d.spark = (p, r, count = 26) => { for (let i = 0; i < count; i++) { const t = rnd() * 6.283, s = r * rnd(); put(next++ % room, p, v.set(Math.cos(t) * s, r * (rnd() * 1.4), Math.sin(t) * s), 1, r * (.08 + rnd() * .1)); } };
  d.rise = p => { for (let i = room; i < n; i++) { const t = rnd() * 6.283, e = .22 + rnd() * 1.2, q = 25.5; put(i, p, v.set(Math.cos(t) * Math.cos(e) * q, 6 + Math.sin(e) * q, Math.sin(t) * Math.cos(e) * q), 2, rnd()); } };
  return d;
}
