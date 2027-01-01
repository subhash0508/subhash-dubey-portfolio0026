import * as THREE from 'three';
import { damp } from './kit.js';

/* Four kinds of weather. Every number here is blended, so one scene turns into the next. */
const C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const WEATHER = {
  rain: { name: 'Rain', top: C('#04060c'), low: C('#1b1733'), glow: C('#3a2b66'), sun: C('#8ea6e0'), power: .75, dir: V(-.45, .75, .5), disc: 0, cloud: .9, star: 0, night: 1, lamp: 1, wet: 1, rain: 1, fog: .018, mist: C('#16142a'), air: .8, env: .95, ev: 1.45, warm: -.02, wind: 1.5 },
  fog: { name: 'Fog', top: C('#070a12'), low: C('#232338'), glow: C('#3a3458'), sun: C('#9fb2dd'), power: .7, dir: V(-.45, .75, .5), disc: 0, cloud: .7, star: 0, night: 1, lamp: 1, wet: .42, rain: 0, fog: .062, mist: C('#2a2b40'), air: 2.3, env: .9, ev: 1.35, warm: 0, wind: .35 },
  evening: { name: 'Evening', top: C('#263a6b'), low: C('#f3a064'), glow: C('#ff8a3c'), sun: C('#ff9a55'), power: 7, dir: V(-.42, .36, .83), disc: 1, cloud: .55, star: 0, night: .42, lamp: .75, wet: .5, rain: 0, fog: .006, mist: C('#c98a6a'), air: .3, env: .75, ev: .95, warm: .05, wind: .7 },
  day: { name: 'Day', top: C('#2a66b8'), low: C('#b9d4ec'), glow: C('#fff2d8'), sun: C('#fff0da'), power: 8.5, dir: V(-.5, .72, .5), disc: 1, cloud: .5, star: 0, night: .05, lamp: .06, wet: 0, rain: 0, fog: .004, mist: C('#b4cbe0'), air: 0, env: .95, ev: .98, warm: .02, wind: .8 } };

export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}`;

export function weather(start) {
  const first = WEATHER[start], now = {}, copy = (a, b) => { for (const k in b) a[k] = b[k]?.clone ? b[k].clone() : b[k]; return a; }; copy(now, first); let want = first, still = 0;
  return { now, get want() { return want; }, set(k) { want = WEATHER[k]; still = 0; }, cut(k) { want = WEATHER[k]; copy(now, want); still = 9; },
    tick(dt) { if (still > 4) return false; still += dt; const k = 1 - Math.exp(-2.2 * dt); for (const n in want) { const v = want[n]; if (v.isColor) now[n].lerp(v, k); else if (v.isVector3) now[n].lerp(v, k).normalize(); else if (typeof v === 'number') now[n] = damp(now[n], v, 2.2, dt); } return true; } };
}

export function sky() {
  const u = { top: { value: C('#000') }, low: { value: C('#000') }, glow: { value: C('#000') }, sun: { value: C('#000') }, dir: { value: V(0, 1, 0) }, disc: { value: 0 }, cloud: { value: 0 }, t: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 24), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform vec3 top,low,glow,sun,dir;uniform float disc,cloud,t;varying vec3 d;void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=clamp(dot(v,dir),1e-4,1.);
      vec3 c=mix(low,top,1.-exp(-y*4.2));c+=glow*pow(s,5.)*.45*disc+glow*exp(-y*9.)*.25;
      vec2 p=v.xz/(y+.16)*.9;float n=fbm(p*1.5+t*.012),e=fbm(p*1.5+dir.xz*.22+t*.012),k=smoothstep(.72-cloud*.34,.95-cloud*.2,n)*smoothstep(.0,.12,v.y);
      vec3 w=mix(low*.55+top*.5,sun*1.15+low*.2,clamp(.45+(n-e)*3.2,0.,1.)*disc);c=mix(c,w,k*.85);
      c+=sun*disc*(smoothstep(.9992,.9997,s)*24.+pow(s,420.)*1.6)*(1.-k*.8);if(v.y<0.)c=mix(c,low*.22,(1.-smoothstep(-.12,0.,v.y)));gl_FragColor=vec4(c,1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10;
  return { mesh: m, set(w, t) { for (const k of ['top', 'low', 'glow', 'sun']) u[k].value.copy(w[k]); u.dir.value.copy(w.dir); u.disc.value = w.disc; u.cloud.value = w.cloud; u.t.value = t; } };
}

/* falling rain in the air, and the small splashes where it lands */
export function rainfall(U, small) {
  const g = new THREE.Group(), n = small ? 1100 : 3200, rnd = (c, k) => { const a = new Float32Array(c * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return new THREE.InstancedBufferAttribute(a, 4); };
  const make = (count, vs, fs, k) => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = count; q.setAttribute('a', rnd(count)); const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = 4; g.add(m); return m; };
  const LAMP = `uniform vec3 uLamp[8];uniform vec3 uCar,uNose;uniform float uT,uNight,uRain;attribute vec4 a;varying vec2 q;varying vec3 c;
    vec3 near(vec3 p){vec3 s=vec3(0);for(int i=0;i<8;i++){vec3 d=p-uLamp[i];s+=vec3(1.,.66,.36)*.9/(.35+dot(d,d)*1.6);}vec3 h=p-uCar;float l=max(length(h),1e-3);s+=vec3(.8,.88,1.)*smoothstep(.86,.97,dot(h/l,uNose))*3./(1.+l*l*.35);vec3 o=p-vec3(0.,5.2,-3.);s+=vec3(.6,.36,1.)*2./(1.+dot(o,o));return s*uNight;}`;
  make(n, LAMP + `void main(){q=position.xy;float v=13.+a.w*5.;vec3 p=vec3((a.x-.5)*36.,mod(a.y*15.-uT*v,15.),(a.z-.5)*34.+2.);p.x+=p.y*.09;vec3 f=normalize(vec3(-.09,-1.,.0)),e=normalize(cameraPosition-p),s=normalize(cross(f,e));float far=length(cameraPosition-p);
      c=near(p)*1.1+vec3(.16,.18,.26);vec3 w=p+s*position.x*(.0055+far*.00032)-f*position.y*(.34+a.w*.3);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, 'uniform float uRain;varying vec2 q;varying vec3 c;void main(){gl_FragColor=vec4(c*.34*uRain*(1.-abs(q.x))*sin(q.y*3.14),1.);}');
  make(small ? 260 : 800, LAMP + `void main(){q=position.xy;float k=uT*2.6+a.w*9.,l=fract(k),i=floor(k);vec2 r=fract(vec2(a.x+i*.731,a.y+i*.417));vec3 p=vec3((r.x-.5)*26.,.1,(r.y-.5)*20.+2.);vec3 e=normalize(cameraPosition-p),s=normalize(cross(vec3(0,1,0),e));float z=.022+.05*l;c=(near(p)+.16)*(1.-l);gl_Position=projectionMatrix*viewMatrix*vec4(p+s*position.x*z+vec3(0,1,0)*position.y*z*1.5*(1.-l*.4),1.);q.y=position.y+l*.0;}`,
    'uniform float uRain;varying vec2 q;varying vec3 c;void main(){vec2 w=vec2(q.x*5.,q.y*3.),f=fract(w)-.5;float i=floor(w.x)*3.1+floor(w.y)*7.7,k=(1.-smoothstep(.05,.3,length(f+.25*vec2(sin(i*5.),cos(i*9.)))))*(1.-smoothstep(.35,1.,length(vec2(q.x,q.y*.9))))*step(.35,fract(sin(i)*91.7));gl_FragColor=vec4(c*k*.8*uRain,1.);}');
  return g;
}
