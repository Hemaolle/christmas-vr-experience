// The night: one shader that paints everything solid, the colours of each street's sky, the sky itself, snow and glows.
import * as THREE from 'three';
import { U, quads, QUAD, HASH, rand } from '../../js/kit.js';

export const GROUND = -9, LAMP_GAP = 12, WRAP = 240, MOON = new THREE.Vector3(-.40, .27, -.87).normalize();
const C = c => new THREE.Color(c);
Object.assign(U, { uDist: { value: 0 }, uTop: { value: C('#050b26') }, uLow: { value: C('#16264f') }, uFog: { value: C('#111d3f') }, uMoonC: { value: C('#6f8fd0') }, uAmb: { value: C('#1b2a55') }, uNorth: { value: 0 }, uFall: { value: .4 }, uStars: { value: 1 }, uHand: { value: 1 } });
export { U };

/** One sky for each street. top and low colour the sky, moon and amb the light, north is the aurora, fall the snow. */
export const SKIES = {
  blue: { top: '#040a24', low: '#1b2f66', fog: '#13224c', moon: '#86a6ea', amb: '#22356e', north: 0, fall: .35, stars: 1 },
  violet: { top: '#0b0726', low: '#46306f', fog: '#2a1d4c', moon: '#a79be8', amb: '#34286a', north: .15, fall: .5, stars: .9 },
  north: { top: '#03101f', low: '#0f4a55', fog: '#0b2c3c', moon: '#86c6d6', amb: '#164456', north: 1, fall: .25, stars: 1 },
  storm: { top: '#0d1526', low: '#3a4a66', fog: '#2b3a55', moon: '#8d9cc0', amb: '#2e3f60', north: 0, fall: 1, stars: .25 },
  gold: { top: '#070a28', low: '#5a3a5c', fog: '#30264a', moon: '#c0a4d8', amb: '#33305f', north: .4, fall: .4, stars: 1 },
  dawn: { top: '#33538f', low: '#ffb487', fog: '#c48a92', moon: '#ffb98c', amb: '#6a6a9c', north: 0, fall: .3, stars: .08 },
};
const to = { uTop: 'top', uLow: 'low', uFog: 'fog', uMoonC: 'moon', uAmb: 'amb' }, num = { uNorth: 'north', uFall: 'fall', uStars: 'stars' }, tmpC = new THREE.Color(); let goal = SKIES.blue;
export const setSky = (name, now = false) => { goal = SKIES[name]; if (now) stepSky(1e3); };
export function stepSky(dt) { const k = 1 - Math.exp(-dt * .45); for (const u in to) U[u].value.lerp(tmpC.set(goal[to[u]]), k); for (const u in num) U[u].value += (goal[num[u]] - U[u].value) * k; }

/**
 * aCol is colour plus a code: 0 to .99 glows by itself, 1 is a wall that takes the house's colour, 2 a window,
 * 3 a string-light bulb, 4 the bottom of a chimney. Windows and bulbs wake with aI.x, the house's joy.
 * SCROLL moves with the town, LOOP repeats for ever, GIFT brightens with aI.x.
 */
export function paint(defs = {}, { extra = {}, head = '', move = '' } = {}) {
  return new THREE.ShaderMaterial({
    defines: defs, uniforms: Object.assign(Object.create(null), U, extra), side: defs.BOTH ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `uniform float uTime,uDist; attribute vec4 aCol; varying vec4 vC; varying vec3 vP,vN; varying float vJoy; ${head}
      #if defined(JOY) || defined(GIFT)
      attribute vec4 aI;
      #endif
      void main(){ vec3 pos=position, nor=normal; vec4 col=aCol; float kind=floor(col.a+.002), glow=col.a-kind; vJoy=0.; ${move}
        mat4 M=modelMatrix;
        #ifdef USE_INSTANCING
        M=modelMatrix*instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          #ifdef JOY
          if(kind==1.) col.rgb*=instanceColor;
          #else
          col.rgb*=instanceColor;
          #endif
        #endif
        #ifdef JOY
          vJoy=aI.x; float tw=.8+.2*sin(uTime*(2.+3.*fract(aI.y*7.))+position.x*9.+position.y*5.);
          if(kind==2.){ glow=.06+.94*vJoy; col.rgb=mix(col.rgb*.25,col.rgb,vJoy); }
          if(kind==3.){ glow=vJoy*tw; col.rgb=mix(vec3(.05,.05,.07),col.rgb,.25+.75*vJoy); }
          if(kind==4.){ glow=max(aI.z,vJoy*.9); col.rgb=mix(vec3(.02,.015,.02),aI.z>.01?vec3(1.,.75,.4):vec3(1.,.5,.15),glow); }
        #endif
        #ifdef GIFT
          glow=max(glow,aI.x);
        #endif
        vec4 w=M*vec4(pos,1.);
        #ifdef SCROLL
        w.z+=uDist;
        #endif
        #ifdef LOOP
        { float o=M[3].z, z=mod(o+uDist,${WRAP}.)-${WRAP - 50}.; w.z+=z-o; }
        #endif
        vP=w.xyz; vN=mat3(M)*nor; vC=vec4(col.rgb,glow); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime,uDist; uniform vec3 uFog,uLow,uMoonC,uAmb; varying vec4 vC; varying vec3 vP,vN; varying float vJoy; ${HASH}
      vec3 lamp(vec3 p,vec3 n,vec3 l,float k){ vec3 d=l-p; float r=dot(d,d); return vec3(1.5,.78,.32)*(.25+.75*max(0.,dot(n,d*inversesqrt(r))))/(1.+k*r); }
      void main(){ vec3 n=normalize(vN), base=vC.rgb; if(!gl_FrontFacing) n=-n;
        #ifdef STREET
        { vec2 q=vec2(vP.x,vP.z-uDist); float a=n2(q*vec2(1.6,.7)),b=n2(q*5.); base*=.86+.14*a; float path=smoothstep(2.4,1.2,abs(q.x)+a*.8); base=mix(base,base*vec3(.62,.64,.72)*(.75+.4*b),path*.75);
          float rut=smoothstep(.16,.05,abs(abs(q.x+.15*sin(q.y*.2))-.75)); base*=1.-.25*rut; n=normalize(n+vec3(a-.5,0.,b-.5)*.35); }
        #endif
        float up=n.y*.5+.5; vec3 c=mix(uAmb*.35,uAmb,up)*1.15+uLow*.22*max(0.,-n.z);
        c+=uMoonC*.80*max(0.,dot(n,vec3(${MOON.toArray().map(v => v.toFixed(4))})));
        float z=mod(vP.z-uDist+${LAMP_GAP / 2}.,${LAMP_GAP}.)-${LAMP_GAP / 2}.; vec3 p=vec3(vP.xy,z);
        c+=(lamp(p,n,vec3(2.75,${(GROUND + 3.5).toFixed(1)},0.),.14)+lamp(p,n,vec3(-2.75,${(GROUND + 3.5).toFixed(1)},0.),.14))*.95;
        c+=vec3(1.1,.52,.18)*vJoy*(.30+.35*smoothstep(-1.,-6.,vP.y));
        c+=lamp(vP,n,vec3(0.,1.55,-.95),1.1)*.95;
        c=1.-exp(-(base*c*(1.-vC.a)+base*vC.a*1.9)*1.6);
        float d=length(vP-cameraPosition), f=1.-exp(-pow(d*.0140,1.7)); f*=1.-vC.a*.55;
        gl_FragColor=vec4(mix(c,uFog,f),1.);
        #include <colorspace_fragment>
      }`,
  });
}

const flat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: fs, ...o });
export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `uniform vec3 uTop,uLow,uFog,uMoonC; uniform float uStars; varying vec3 d; ${HASH} void main(){ vec3 n=normalize(d); float h=max(0.,n.y);
      vec3 c=mix(uLow,uTop,pow(min(1.,h*1.6),.6)); c=mix(uFog,c,smoothstep(-.02,.13,n.y)); float m=dot(n,vec3(${MOON.toArray().map(v => v.toFixed(4))}));
      float disc=smoothstep(.99885,.99905,m); vec2 q=n.xy*60.; c+=uMoonC*(.10*pow(max(0.,m),14.)+.35*pow(max(0.,m),420.)); c=mix(c,vec3(1.,.96,.86)*(.86+.14*n2(q))*1.02-.12*smoothstep(.45,.7,n2(q*.55+4.)),disc*(.35+.65*uStars));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h21(gl_FragCoord.xy)-.5)/200.; }` }));
  dome.frustumCulled = false; dome.renderOrder = 10; scene.add(dome);
  const r = rand(9), P = [], K = []; while (K.length < 900 * 2) { const a = r() * 6.283, y = r() ** .9, q = Math.sqrt(1 - y * y), v = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); if (y < .06 || v.dot(MOON) > .985) continue; P.push(v.x, v.y, v.z); K.push(1.5 + 3 * r() ** 7, r()); }
  const st = new THREE.Mesh(quads([['aP', P, 3], ['aK', K, 2]]), flat(`${QUAD} uniform float uTime,uStars,uPx; attribute vec3 aP; attribute vec2 aK; varying float a; void main(){ vec4 mv=viewMatrix*vec4(aP*800.+cameraPosition,1.); a=uStars*(.65+.35*sin(uTime*(1.+aK.y*3.)+aK.y*90.)); gl_Position=mv.z>-.05?GONE:spread(projectionMatrix*mv,max(2.4,aK.x*uPx/420.)); }`,
    `varying float a; varying vec2 vQ; void main(){ float q=1.-length(vQ-.5)*2.; if(q<0.) discard; gl_FragColor=vec4(vec3(.9,.94,1.)*q*q*a*1.6,1.); }`)); st.frustumCulled = false; st.renderOrder = 11; scene.add(st);
  const g = new THREE.PlaneGeometry(1, 1, 90, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, a = -1.7 + 3.1 * u, R = 420 + 40 * Math.sin(u * 9) + 18 * Math.sin(u * 23); p.setXYZ(i, Math.sin(a) * R, 95 + v * 210 + 24 * Math.sin(u * 6), -Math.cos(a) * R); }
  const north = new THREE.Mesh(g, flat(`varying vec2 v; uniform float uTime; void main(){ v=uv; vec3 p=position; p.xz*=1.+.04*sin(uTime*.15+uv.x*9.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `uniform float uTime,uNorth; varying vec2 v; ${HASH} void main(){ float x=v.x*22.,f=n1(x*.4+uTime*.1),r=n1(x*3.+uTime*.3)*.6+n1(x*8.-uTime*.5)*.4; float b=smoothstep(0.,.1,v.y)*exp(-v.y/(.3+.6*f)*2.4)*(.15+2.4*r*r*r)*smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x)*(1.-smoothstep(.8,1.,v.y));
      gl_FragColor=vec4(mix(vec3(.08,.85,.5),vec3(.45,.2,.8),smoothstep(.1,.7,v.y))*b*uNorth*.6,1.);
      #include <colorspace_fragment>
    }`, { side: THREE.DoubleSide })); north.frustumCulled = false; north.renderOrder = 12; scene.add(north);
  scene.userData.north = north;
}
/** Snow in a box that travels with the town, so you feel the speed without the world shaking. */
export function buildSnow(scene) {
  const n = 1100, A = new Float32Array(n * 4).map(() => Math.random());
  const m = new THREE.Mesh(quads([['aA', A, 4]]), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `${QUAD} uniform float uTime,uDist,uFall,uPx; attribute vec4 aA; varying float a; void main(){ vec3 B=vec3(22.,13.,30.); vec3 p=aA.xyz*B; p.y-=uTime*(.5+.5*aA.w); p.z+=uDist; p.x+=.4*sin(uTime*.6+aA.w*40.);
      p=mod(p,B)-vec3(11.,6.,25.); vec4 mv=viewMatrix*vec4(p,1.); float d=-mv.z; a=step(fract(aA.w*17.),uFall)*smoothstep(1.3,2.6,length(p.xz))*smoothstep(25.,14.,length(p))*.8; gl_Position=(a<.01||d<.1)?GONE:spread(projectionMatrix*mv,clamp(uPx*projectionMatrix[1][1]*(.022+.016*aA.w)/d,2.,14.)); }`,
    fragmentShader: `uniform vec3 uMoonC; varying float a; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(uMoonC*.5+.5,a*smoothstep(1.,.2,r)); }` })); m.frustumCulled = false; m.renderOrder = 14; scene.add(m); return m;
}
/** Soft halos around small lights. mode 'joy' follows the houses, 'loop' repeats with the street. */
export function halos(P, Cc, S, mode, inst) {
  const n = S.length, pos = [], a = [], c = [], s = [], idx = [];
  if (mode === 'joy') { // several lights per house: merged squares, instanced with the houses
    for (let i = 0; i < n; i++) { for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { pos.push(x, y, 0); a.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); c.push(Cc[i * 3], Cc[i * 3 + 1], Cc[i * 3 + 2]); s.push(S[i], i * .37 % 1); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    const g = new THREE.BufferGeometry(); for (const [k, v, z] of [['position', pos, 3], ['aP', a, 3], ['aC', c, 3], ['aK', s, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, z)); g.setIndex(idx);
    const m = new THREE.InstancedMesh(g, glowMat('attribute vec4 aI;', 'vec4 w=modelMatrix*instanceMatrix*vec4(aP,1.); w.z+=uDist; on=aI.x*(.75+.25*sin(uTime*(2.+3.*aK.y)+aK.y*50.));'), inst); return m;
  }
  const K = []; for (let i = 0; i < n; i++) K.push(S[i], i * .37 % 1); return new THREE.Mesh(quads([['aP', P, 3], ['aC', Cc, 3], ['aK', K, 2]]), glowMat('', `vec4 w=vec4(aP,1.); w.z=mod(w.z+uDist,${WRAP}.)-${WRAP - 50}.; on=.8+.2*sin(uTime*(1.+2.*aK.y)+aK.y*50.);`));
}
const glowMat = (head, rule) => flat(`${QUAD} uniform float uTime,uDist,uPx; attribute vec3 aP,aC; attribute vec2 aK; ${head} varying vec4 vC; void main(){ float on=1.; ${rule} vec4 mv=viewMatrix*w; float px=uPx*projectionMatrix[1][1]*aK.x/max(.2,-mv.z), k=min(1.,px/3.5); vC=vec4(aC,on*k*k*exp(-length(mv.xyz)*.012)); gl_Position=(on<.02||mv.z>-.05)?GONE:spread(projectionMatrix*mv,clamp(px,3.5,150.)); }`,
  `varying vec4 vC; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard; gl_FragColor=vec4((mix(vC.rgb,vec3(1.,.95,.85),.6)*smoothstep(.3,.05,r)+vC.rgb*pow(1.-r,2.6)*.6)*vC.a,1.);
  #include <colorspace_fragment>
  }`);
