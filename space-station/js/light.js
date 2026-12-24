// The light of the station: one shader for every solid surface, the mirror floor, the sky, small lamps and steam.
import * as THREE from 'three';
import { quads, QUAD, HASH } from '../../js/kit.js';

/** The hangar, in metres. The mouth faces -z. The platform hovers at x = 0, z = 0. */
export const H = { x: 180, y: 240, mouth: -420, back: 300, mx: 160, m0: 14, m1: 214, row: 40, deck: 66, roof: 262, top: 346 };
/** The ship, measured from its own origin: the nose is at z = 0 and the hull runs back towards -z. */
export const S = { len: 580, half: 72, belly: 94, dock: 205, bay: -235 };

export const U = {
  uTime: { value: 0 }, uPx: { value: 900 }, uVp: { value: new THREE.Vector2(1600, 900) },
  uLit: { value: 0 },      // how far the ceiling lights have come on, in rows
  uDoor: { value: 0 },     // 0 closed, 1 open
  uShip: { value: new THREE.Vector3(0, 0, -4000) }, uBeam: { value: 0 }, uBay: { value: 0 }, uAlarm: { value: 0 }, uIn: { value: 0 }, uPad: { value: new THREE.Vector3(0, 340, 0) }, uHail: { value: 0 },
  uPan: { value: null }, uWin: { value: null },
};
const f = n => n.toFixed(1);
const COMMON = /* glsl */`
uniform float uTime,uLit,uDoor,uBeam,uBay,uAlarm,uIn,uHail; uniform vec3 uShip,uPad;
const float MOUTH=${f(H.mouth)}, TOP=${f(H.y)}, ROW=${f(H.row)}, BELLY=${f(S.belly)};
float rowOn(float z){ return smoothstep(-.6,.6,uLit-abs(z)/ROW); }
/** 1 where the ship is overhead. */
float under(vec2 p, float soft){ float z=p.y-uShip.z; return smoothstep(${f(S.half)}+soft,${f(S.half)}-soft,abs(p.x-uShip.x))*smoothstep(soft,-soft-30.,z)*smoothstep(${f(-S.len)}-soft,${f(-S.len)}+soft,z); }
vec3 film(vec3 c){ c*=1.25; return 1.-exp(-c*1.3); }
const vec3 SUN=vec3(-.52,.44,.73);
`;
const LIGHT = /* glsl */`
vec3 spot(vec3 p, vec3 n, vec3 l, vec3 c, float k){ vec3 d=l-p; float r=dot(d,d); return c*(.25+.75*max(0.,dot(n,d*inversesqrt(r))))/(1.+k*r); }
vec3 inside(vec3 p, vec3 n){
  float on=rowOn(p.z), sh=under(p.xz,24.)*smoothstep(BELLY+30.,BELLY-10.,p.y);
  vec3 c=vec3(.010,.014,.022);
  c+=on*mix(vec3(.030,.042,.060),vec3(.66,.72,.78),smoothstep(-.25,1.,n.y))*(1.-.85*sh)*(.45+.55*smoothstep(0.,210.,p.y)); c+=on*vec3(.16,.19,.22)*max(0.,-n.x*sign(p.x))*(.25+.75*smoothstep(20.,215.,p.y))*(1.-.6*sh);
  c+=on*vec3(.060,.072,.088)*max(0.,-n.y);                                            // light thrown back up by the floor
  float a=exp(-(p.z-MOUTH)*.0065)*uDoor; c+=vec3(.22,.44,.80)*a*(.22+.78*max(0.,-n.z));
  c+=vec3(1.2,.30,.05)*uAlarm*(.5+.5*sin(uTime*3.6+p.x*.02))*exp(-abs(p.z-MOUTH)*.012);
  c+=spot(p,n,vec3(uShip.x,BELLY-14.,uShip.z+26.),vec3(1.5,1.35,1.05)*uBeam*(1.+uHail),.00055);
  c+=spot(p,n,vec3(uShip.x,BELLY-16.,uShip.z${f(S.bay)}),vec3(2.4,1.35,.55)*uBay,.00045);
  return c;
}
vec3 outside(vec3 n){ float d=max(0.,dot(n,SUN)); return vec3(1.18,1.08,.93)*d + mix(vec3(.018,.022,.034),vec3(.05,.085,.15),clamp(-n.z*.7+.3,0.,1.)); }
vec3 lightAt(vec3 p, vec3 n){
  #ifdef OUT
  return outside(n);
  #else
  float k=smoothstep(MOUTH-10.,MOUTH+14.,p.z)*smoothstep(272.,258.,p.y); vec3 c=k>0.?inside(p,n):vec3(0.); return mix(outside(n)*.8,c,k);
  #endif
}
/** Haze hangs in the hangar's air only, never in the vacuum outside. */
vec4 haze(vec3 w, vec3 cam){
  #ifdef OUT
  return vec4(0.);
  #else
  if(cam.y>264.) return vec4(0.); float d=length(w-cam); if(w.z<MOUTH) d*=clamp((cam.z-MOUTH)/(cam.z-w.z),0.,1.);
  float on=rowOn(mix(cam.z,max(w.z,MOUTH),.6)); vec3 c=vec3(.004,.006,.010)+on*vec3(.026,.036,.050)*(.6+1.1*smoothstep(0.,230.,w.y))+uDoor*vec3(.02,.05,.10)*exp(-max(0.,w.z-MOUTH)*.006);
  c+=vec3(.11,.06,.025)*uBay*exp(-length(w.xz-vec2(0.,uShip.z${f(S.bay)}))*.012)*smoothstep(110.,40.,w.y);
  return vec4(c,1.-exp(-d*.0013));
  #endif
}`;

/** A tiling plate texture. Red and green are two weights of plating, blue is grime, alpha is unused. */
function plates() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, 0, N, N);
  const split = (x, y, w, h, d) => { if (d > 0 && (w > 64 || h > 64) && r() < .93) { const v = w === h ? r() < .5 : w > h, k = [.25, .5, .5, .75][r() * 4 | 0]; if (v) { const a = Math.round(w * k / 16) * 16; split(x, y, a, h, d - 1); split(x + a, y, w - a, h, d - 1); } else { const a = Math.round(h * k / 16) * 16; split(x, y, w, a, d - 1); split(x, y + a, w, h - a, d - 1); } return; }
    const t = 132 + r() * 52 | 0; g.fillStyle = `rgb(${t},${t},${t})`; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y + h - 3, w, 3); g.fillRect(x + w - 3, y, 3, h);
    if (w > 50 && h > 50) { g.fillStyle = 'rgba(0,0,0,.34)'; for (const [a, b] of [[8, 8], [w - 12, 8], [8, h - 12], [w - 12, h - 12]]) g.fillRect(x + a, y + b, 4, 4); const q = r(); if (q < .2) { g.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 14; i < h - 14; i += 9) g.fillRect(x + 14, y + i, w - 28, 4); } else if (q < .34) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w * .3, y + h * .3, w * .4, h * .4); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + w * .3, y + h * .3 + h * .4 - 3, w * .4, 3); } else if (q < .4) { g.fillStyle = 'rgba(210,150,60,.5)'; g.fillRect(x + 16, y + h - 26, 30, 8); } } };
  split(0, 0, N, N, 8);
  for (let i = 0; i < 90; i++) { const x = r() * N, y = r() * N, l = 40 + r() * 190, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(20,14,8,${.05 + r() * .12})`); q.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = q; g.fillRect(x, y, 3 + r() * 16, l); }
  return tex(c);
}
/** Rows of small windows, some lit and some dark. 32 by 16 of them to a tile. */
function windows() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); let s = 99; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 16; y++) { const busy = r(); for (let x = 0; x < 32; x++) { const lit = r() < .25 + busy * .6, k = lit ? .55 + r() * .45 : .05, w = r() < .2; g.fillStyle = w ? `rgb(${170 * k},${215 * k},${255 * k})` : `rgb(${255 * k},${196 * k},${118 * k})`; g.fillRect(x * 32 + 7, y * 32 + 9, 18, 13); if (lit && r() < .22) { g.fillStyle = 'rgba(0,0,0,.75)'; const a = x * 32 + 9 + r() * 10; g.fillRect(a, y * 32 + 14, 4, 8); g.fillRect(a + .5, y * 32 + 11, 3, 3); } } }
  return tex(c);
}
function tex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
export function makeTextures() { U.uPan.value = plates(); U.uWin.value = windows(); }

const DITHER = `float dith(){ return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.; }`;
/**
 * Everything solid. aCol.a is the kind of glow: 0 none, up to 1 a lamp. aUv is in metres; aWin is how strongly windows show.
 * Lamps with a negative aWin follow the ceiling rows.
 */
export function solid({ out = false, holo = false, decal = null, extra = {}, move = '', head = '' } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...extra, ...(decal ? { uDecal: { value: decal } } : {}) }, defines: { ...(out ? { OUT: 1 } : {}), ...(decal ? { DECAL: 1 } : {}) }, transparent: !!decal, depthWrite: !decal, polygonOffset: !!decal, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `${COMMON}${HASH}${LIGHT} attribute vec4 aCol; attribute vec3 aUv; varying vec3 vL,vG; varying vec4 vF; varying vec3 vA; varying vec3 vUv; varying float vM; ${head}
      void main(){ vec3 pos=position,nor=normal; mat4 M=modelMatrix; vec4 col=aCol;
        #ifdef USE_INSTANCING
          M=modelMatrix*instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          col.rgb*=instanceColor;
        #endif
        ${move}
        vec4 w=M*vec4(pos,1.); vec3 n=normalize(mat3(M)*nor); float g=col.a;
        if(aUv.z<0.){ float r=abs(floor(w.z/ROW+.5)), a=uLit-r; g*=a<0.?.02:(a<.5?.35+.65*step(.5,fract(sin(floor(uTime*24.)+r)*43.)):1.); }
        vL=lightAt(w.xyz,n)*(1.-min(1.,col.a)); vG=col.rgb*g*2.4; vA=col.rgb; vUv=vec3(aUv.xy,max(0.,aUv.z)); vF=haze(w.xyz,cameraPosition);
        vM=w.z; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON}${DITHER} uniform sampler2D uPan,uWin,uDecal; varying vec3 vL,vG,vA,vUv; varying vec4 vF; varying float vM;
      void main(){
        #ifdef DECAL
          float a=texture2D(uDecal,vUv.xy).a; if(a<.02) discard; float p=texture2D(uPan,vUv.xy*3.).g; vec3 c=vA*vL*(.6+p*.7)+vG;
        #else
          float a=1.; vec3 p=texture2D(uPan,vUv.xy/${out ? '46.' : '15.'}).rgb, q=texture2D(uPan,vUv.yx/${out ? '390.' : '117.'}).rgb; vec3 c=vA*vL*p*(q.g*1.15+.12)*2.6+vG;
          if(vUv.z>0.){ vec3 w=texture2D(uWin,vUv.xy/vec2(${out ? '104.,52.' : '58.,40.'})).rgb; c+=w*vUv.z*(.5+q.g)*1.35; }
        #endif
        ${out ? '' : `float e=exp(-abs(vM-MOUTH)*.55)*uDoor; c+=vec3(.25,.75,1.3)*e*.9;`}
        c=mix(c,vF.rgb,vF.a); gl_FragColor=vec4(film(c),a);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=dith();
      }`,
  });
}

/** The polished floor. It mirrors the ceiling lights, the open mouth and the dark ship by ray tracing three planes. */
export function mirrorFloor(marks) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uMarks: { value: marks } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON}${LIGHT}${DITHER} uniform sampler2D uPan,uMarks; varying vec3 vW;
      void main(){ vec3 V=vW-cameraPosition; float d=length(V); V/=d; vec3 p=texture2D(uPan,vW.xz/24.).rgb, q=texture2D(uPan,vW.zx/190.).rgb;
        vec4 m=texture2D(uMarks,vec2(vW.x/360.+.5,(vW.z+420.)/720.)); vec3 alb=mix(vec3(.040,.044,.052)*(.45+p*1.0),m.rgb,m.a*.8*(.6+.4*p.r));
        vec3 c=alb*lightAt(vW,vec3(0.,1.,0.))*1.5;
        vec3 R=vec3(V.x,-V.y,V.z); R.xz+=(p.rg-.6)*.018; vec3 hit=vW+R*(TOP/R.y); float dist=TOP/R.y; vec3 r=vec3(0.);
        float w=1.6+dist*.011, a=abs(fract(hit.z/ROW+.5)-.5)*ROW; float inX=smoothstep(178.,150.,abs(hit.x));
        r+=vec3(1.,1.1,1.2)*smoothstep(w+1.6,w*.35,a)*inX*rowOn(hit.z)*step(MOUTH,hit.z)*step(hit.z,300.)*min(1.,3.4/w)*3.2;
        if(hit.z<MOUTH){ float t=(MOUTH-vW.z)/R.z; vec3 h=vW+R*t; float q2=6.+t*.10, in2=smoothstep(${f(H.mx)}+q2,${f(H.mx)}-q2,abs(h.x))*smoothstep(${f(H.m1)}+q2,${f(H.m1)}-q2*2.,h.y); r=mix(vec3(.02,.025,.03)*rowOn(-400.),vec3(.16,.32,.58)*(1.15-h.y/260.)*uDoor,in2*uDoor); }
        vec2 s=vW.xz+R.xz*(BELLY/R.y); float sh=under(s,3.+dist*.02); vec3 hull=vec3(.028,.03,.034)*rowOn(s.y); vec2 b=(s-vec2(0.,uShip.z${f(S.bay)}))/vec2(17.,34.); hull+=vec3(2.6,1.5,.65)*uBay*smoothstep(1.35,.6,max(abs(b.x),abs(b.y)));
        hull+=vec3(1.6,1.5,1.2)*uBeam*exp(-length(s-vec2(uShip.x,uShip.z-6.))*.09); r=mix(r,hull,sh);
        float fr=.16+.84*pow(1.-max(0.,-V.y),2.6); c+=r*fr*(.45+.75*p.g)*(1.-m.a*.5);
        float bl=exp(-abs(vW.z-MOUTH)*.5)*uDoor; c+=vec3(.25,.75,1.3)*bl;
        vec4 F=haze(vW,cameraPosition); c=mix(c,F.rgb,F.a); gl_FragColor=vec4(film(c),1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=dith();
      }` });
}

/** Black sky, stars, the sun and a great blue planet. Drawn first, without depth. */
export function sky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(50, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `${COMMON}${HASH}${DITHER} varying vec3 vD;
      float fbm(vec2 p){ float a=0.,k=.5; for(int i=0;i<4;i++){ a+=k*n2(p); p=p*2.17+7.3; k*=.5; } return a; }
      void main(){ vec3 d=normalize(vD); vec3 c=vec3(0.); vec3 P=normalize(vec3(.24,-.03,-1.)); float R=.30, pd=dot(d,P), s=length(cross(d,P));
        if(pd>0.&&s<R){ vec3 X=normalize(cross(vec3(0.,1.,0.),P)), Y=cross(P,X); vec2 q=vec2(dot(d,X),dot(d,Y))/R; float z=sqrt(max(0.,1.-dot(q,q))); vec3 n=normalize(X*q.x+Y*q.y-P*z);
          vec2 u=vec2(q.x+uTime*.0004,q.y*1.5+q.x*.5)/(.42+z*.6); float cl=fbm(u*4.+fbm(u*3.)*1.7), sea=fbm(u*2.3+31.);
          vec3 g=mix(vec3(.02,.10,.24),vec3(.20,.17,.10),smoothstep(.50,.60,sea)); g=mix(g,vec3(.85,.9,.95),smoothstep(.46,.74,cl)*.9); g=mix(g,vec3(.95),smoothstep(.72,.9,abs(q.y))*.6);
          float l=dot(n,normalize(vec3(-.80,.42,.42))), day=smoothstep(-.12,.45,l); c=g*day*1.15; float t=smoothstep(.0,-.2,l); c+=vec3(1.,.62,.25)*t*smoothstep(.66,.8,n2(u*46.))*smoothstep(.5,.62,sea)*.5; c+=vec3(.20,.48,1.)*pow(1.-z,2.6)*(.08+day)*1.1;
        } else { float h=pd>0.?exp(-(s-R)*46.):0.; c+=vec3(.16,.42,1.)*h*.55*smoothstep(-.5,.6,dot(normalize(d-P*pd),normalize(vec3(-.8,.42,0.))));
          vec3 a=abs(d); vec2 uv=a.x>a.y&&a.x>a.z?d.yz/a.x:(a.y>a.z?d.xz/a.y:d.xy/a.z); uv*=62.; uv+=(a.x>a.y&&a.x>a.z?11.:(a.y>a.z?47.:83.))*sign(d.x+d.y+d.z); vec2 i=floor(uv), o=fract(uv)-.5; float k=h21(i); vec2 j=vec2(h21(i+3.1),h21(i+9.7))*.6-.3; float st=smoothstep(.10+.10*fract(k*77.),0.,length(o-j))*step(.70,k); c+=mix(vec3(.65,.8,1.),vec3(1.,.8,.6),fract(k*31.))*st*(.25+1.2*pow(fract(k*13.),5.));
          c+=vec3(.022,.024,.04)*pow(n2(d.xy*3.+d.z*2.),3.)*2.; float su=dot(d,normalize(SUN)); c+=vec3(1.,.93,.8)*(smoothstep(.99965,.99985,su)*9.+pow(max(0.,su),900.)*1.1+pow(max(0.,su),50.)*.12); }
        gl_FragColor=vec4(film(c),1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=dith();
      }` })); m.frustumCulled = false; m.renderOrder = -10; return m;
}

/** Small lamps, as camera-facing squares. l: { p, c, s metres, k rule number, ph phase } */
export function lamps(list, rule = '', out = false) {
  const P = [], C = [], K = []; for (const l of list) { P.push(...l.p); const c = new THREE.Color(l.c); C.push(c.r, c.g, c.b); K.push(l.s, l.ph ?? Math.random(), l.k || 0); }
  const m = new THREE.Mesh(quads([['aP', P, 3], ['aC', C, 3], ['aK', K, 3]]), new THREE.ShaderMaterial({ uniforms: U, defines: out ? { OUT: 1 } : {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${QUAD} uniform float uPx; ${COMMON}${LIGHT} attribute vec3 aP,aC,aK; varying vec4 vC;
      void main(){ vec3 c=aC,p=aP; float on=1.,ph=aK.y,key=aK.z; vec4 w=modelMatrix*vec4(p,1.); ${rule}
        vec4 mv=viewMatrix*w; float px=uPx*projectionMatrix[1][1]*aK.x*2./max(.2,-mv.z), dim=min(1.,px/3.4); vC=vec4(c,on*dim*dim*(1.-haze(w.xyz,cameraPosition).a*.8)); gl_Position=on<.01||mv.z>-.05?GONE:spread(projectionMatrix*mv,clamp(px,3.4,260.)); }`,
    fragmentShader: `varying vec4 vC; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard; float a=smoothstep(.30,.08,r)*1.2, h=pow(1.-r,2.8)*.62; gl_FragColor=vec4((mix(vC.rgb,vec3(1.),.7)*a+vC.rgb*h)*vC.a,1.);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; return m;
}

/** Soft puffs of steam, written once when born and flown on the GPU. */
export class Steam {
  constructor(n = 260) { this.n = n; this.i = 0; const a = this.a = { aP: new Float32Array(n * 3), aV: new Float32Array(n * 3), aB: new Float32Array(n * 4).fill(-99) }; const g = this.g = quads(Object.entries(a).map(([k, v]) => [k, v, v.length / n])); for (const k in a) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
      vertexShader: `${QUAD} uniform float uPx; ${COMMON}${LIGHT} attribute vec3 aP,aV; attribute vec4 aB; varying vec4 vC; void main(){ float t=uTime-aB.x,u=t/aB.y; if(u<0.||u>1.){ gl_Position=GONE; vC=vec4(0.); return; } vec3 p=aP+aV*(1.-exp(-t*1.1))/1.1; p.y+=t*t*.12; vec4 mv=viewMatrix*vec4(p,1.); float s=aB.z*(1.+u*4.5), px=uPx*projectionMatrix[1][1]*s*2./max(.5,-mv.z); vC=vec4(inside(p,vec3(0.,1.,0.))*.75+.03,aB.w*smoothstep(0.,.06,u)*(1.-u)*(1.-u)); gl_Position=mv.z>-1.?GONE:spread(projectionMatrix*mv,min(px,520.)); }`,
      fragmentShader: `varying vec4 vC; varying vec2 vQ; void main(){ float r=length(vQ-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(vC.rgb,vC.a*(1.-r)*(1.-r)*(1.+r)); 
      #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; }
  puff(p, v, life = 3, size = 2, a = .5) { const i = this.i; this.i = (i + 1) % this.n; this.a.aP.set([p.x, p.y, p.z], i * 3); this.a.aV.set([v.x, v.y, v.z], i * 3); this.a.aB.set([U.uTime.value, life, size, a], i * 4); this.dirty = true; }
  jet(p, dir, n = 18, speed = 16, size = 1.6) { for (let i = 0; i < n; i++) this.puff(p, new THREE.Vector3().randomDirection().multiplyScalar(speed * .28).addScaledVector(dir, speed * (.4 + Math.random())), 2.2 + Math.random() * 2.6, size * (.6 + Math.random()), .42); }
  flush() { if (this.dirty) { for (const k in this.a) this.g.attributes[k].needsUpdate = true; this.dirty = false; } }
}

/** The thin skin of light that keeps the air in. It shows only when the doors open, and ripples round the hull. */
export function veil() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(H.mx * 2, H.m1 - H.m0), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xy; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} varying vec2 vP; void main(){ vec2 e=vec2(${f(H.mx)}-abs(vP.x),min(vP.y-${f(H.m0)},${f(H.m1)}-vP.y)); float b=exp(-min(e.x,e.y)*.30), z=uShip.z-MOUTH; float hit=smoothstep(-30.,10.,z), d=length((vP-vec2(0.,138.))*vec2(.72,1.)); float rip=hit*exp(-max(0.,d-52.)*.05)*(.6+.4*sin(d*.32-uTime*5.)); float hex=.5+.5*sin(vP.x*.7)*sin(vP.y*.7+uTime*.6); gl_FragColor=vec4(vec3(.12,.42,.85)*(b*.42+rip*.10+.006*hex)*uDoor,1.);
    #include <colorspace_fragment>
    }` })); m.position.set(0, (H.m0 + H.m1) / 2, H.mouth); m.renderOrder = 3; return m;
}

/** A see-through blue drawing in light, for the model on the console. */
export function hologram(k = 1) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uK: { value: k }, uTint: { value: new THREE.Color('#5cc8ff') } }, vertexShader: `varying vec3 vN,vV,vP; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*mv; }`, fragmentShader: `uniform float uK,uTime; uniform vec3 uTint; varying vec3 vN,vV,vP; void main(){ float f=1.-abs(dot(vN,vV)); float s=.75+.25*sin(vP.y*1500.-uTime*6.); gl_FragColor=vec4(uTint*(.10+f*f*.95)*s*uK,1.);
  #include <colorspace_fragment>
  }` }); }

/** Collects boxes, lofts and tubes into one mesh. Long faces are cut up so that light can fall across them. */
export class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.max = 24; this.off = [0, 0, 0]; }
  at(x, y, z) { this.off = [x, y, z]; return this; }
  /** One flat four-sided face, corners anticlockwise from the front. */
  quad(a, b, c, d, col, o = {}) {
    const [ox, oy, oz] = this.off, k = new THREE.Color(col), max = o.max || this.max, e1 = sub(b, a), e2 = sub(d, a), w = Math.max(len(e1), len(sub(c, d))), h = Math.max(len(e2), len(sub(c, b))); let n = cross(e1, e2); if (len(n) < 1e-9) n = cross(sub(c, b), sub(d, c)); const l = len(n) || 1; n = n.map(v => v / l); const U_ = Math.max(1, Math.ceil(w / max)), V_ = Math.max(1, Math.ceil(h / max)), base = this.p.length / 3, ju = o.uv?.[0] ?? (a[0] * .37 + a[1] * .73 + a[2]), jv = o.uv?.[1] ?? (a[1] + a[0] * .5);
    for (let j = 0; j <= V_; j++) for (let i = 0; i <= U_; i++) { const s = i / U_, t = j / V_, v = [0, 1, 2].map(q => (a[q] * (1 - s) + b[q] * s) * (1 - t) + (d[q] * (1 - s) + c[q] * s) * t); this.p.push(v[0] + ox, v[1] + oy, v[2] + oz); this.n.push(...n); const sh = o.fade ? 1 - o.fade * (1 - t) : 1; this.c.push(k.r * sh, k.g * sh, k.b * sh, o.glow || 0); if (o.tex) this.u.push(s, t, 0); else this.u.push(s * w + ju, t * h + jv, o.win || 0); }
    for (let j = 0; j < V_; j++) for (let i = 0; i < U_; i++) { const q = base + j * (U_ + 1) + i; this.i.push(q, q + 1, q + U_ + 2, q, q + U_ + 2, q + U_ + 1); } return this;
  }
  /** Centre x, bottom y, centre z. skip lists faces to leave out: any of l r t b f k (left right top bottom front back). */
  box(x, y, z, w, h, d, col, o = {}) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h, s = o.skip || '', side = { ...o }, cap = { ...o, win: o.win < 0 ? o.win : 0 };
    if (!s.includes('f')) this.quad([a, y, e], [b, y, e], [b, t, e], [a, t, e], col, side); if (!s.includes('k')) this.quad([b, y, c], [a, y, c], [a, t, c], [b, t, c], col, side); if (!s.includes('r')) this.quad([b, y, e], [b, y, c], [b, t, c], [b, t, e], col, side); if (!s.includes('l')) this.quad([a, y, c], [a, y, e], [a, t, e], [a, t, c], col, side);
    if (!s.includes('t')) this.quad([a, t, e], [b, t, e], [b, t, c], [a, t, c], col, cap); if (!s.includes('b')) this.quad([a, y, c], [b, y, c], [b, y, e], [a, y, e], col, cap); return this;
  }
  /** Joins rings of points. Each ring is a list of [x, y, z]; face(i) may give { col, win, glow } for each side. */
  loft(rings, col, face = () => ({}), cap = true) {
    for (let r = 0; r < rings.length - 1; r++) { const A = rings[r], B = rings[r + 1], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = face(i, r) || {}; if (o.skip) continue; this.quad(A[i], A[j], B[j], B[i], o.col || col, { uv: [i * 31, A[i][2]], ...o }); } }
    if (cap) for (const [R, flip] of [[rings[0], 1], [rings[rings.length - 1], 0]]) { const n = R.length; for (let i = 1; i < n - 1; i += 2) { const q = [R[0], R[i], R[i + 1], R[Math.min(i + 2, n - 1)]]; if (flip) q.reverse(); this.quad(...q, face(-1, flip).col || col, face(-1, flip) || {}); } } return this;
  }
  /** A cylinder along an axis (0, 1 or 2), centred on the first end. */
  tube(x, y, z, r1, r2, L, ax, col, o = {}, seg = 12) { const ring = (r, t) => Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r; return ax === 0 ? [x + t, y + u, z + v] : ax === 1 ? [x + v, y + t, z + u] : [x + u, y + v, z + t]; }); return this.loft([ring(r1, 0), ring(r2, L)], col, i => (i < 0 && o.end) || o, o.cap ?? true); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 3)); g.setIndex(this.i); return g; }
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.frustumCulled = true; return m; }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(...a), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Paint for signs and numbers: white letters on nothing. */
export function lettering(text, w = 512, h = 512, font = 'bold 430px "Arial Narrow", Impact, sans-serif', stencil = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + h * .03, w * .94); if (stencil) { g.globalCompositeOperation = 'destination-out'; g.fillRect(0, h * .495, w, h * .022); } return tex(c); }
