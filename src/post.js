import * as THREE from 'three';
import { NOISE } from './weather.js';

/* Camera work after the 3D is drawn: fog with light in it, glow around lamps, film colour. */
const VS = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function post(r, U, small) {
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), s2 = new THREE.Scene(), c2 = new THREE.Camera(); tri.frustumCulled = false; s2.add(tri);
  const half = { type: THREE.HalfFloatType, depthBuffer: false }, full = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 }); full.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const fogT = new THREE.WebGLRenderTarget(4, 4, half), N = small ? 4 : 5, down = [...Array(N)].map(() => new THREE.WebGLRenderTarget(4, 4, half)), up = [...Array(N - 1)].map(() => new THREE.WebGLRenderTarget(4, 4, half));
  const sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 q;' + f, depthTest: false, depthWrite: false, toneMapped: false }), T = v => ({ value: v });
  const F = { ...U, tD: T(full.depthTexture), inv: T(new THREE.Matrix4()), eye: T(new THREE.Vector3()), fog: T(0), mist: T(new THREE.Color()), air: T(0), sunC: T(new THREE.Color()), sunD: T(new THREE.Vector3()), disc: T(0) };
  const fogM = sh(F, NOISE + `uniform sampler2D tD;uniform mat4 inv;uniform vec3 eye,mist,sunC,sunD,uLamp[8],uCar,uNose;uniform float fog,air,uT,uNight,disc;
    float glow(vec3 d,float L,vec3 p){vec3 m=eye-p;float b=dot(m,d),h=sqrt(max(dot(m,m)-b*b,.004));return(atan((L+b)/h)-atan(b/h))/h;}
    void main(){float z=texture2D(tD,q).x;vec4 w=inv*vec4(vec3(q,z)*2.-1.,1.);vec3 v=w.xyz/w.w-eye;float L=min(length(v),62.);vec3 d=normalize(v);
      float k=.34,dy=abs(d.y)<.001?.001:d.y,o=fog*(.25*L+2.2*exp(-k*max(eye.y,0.))*(1.-exp(-min(k*dy*L,40.)))/(k*dy)*1.);if(z>.99999)o=fog*26.*exp(-max(d.y,0.)*5.);
      vec3 e=eye+d*L*.72;o*=.62+.76*fbm(e.xz*.16+vec2(uT*.05,uT*.02));float tr=exp(-o);
      vec3 c=mist*(1.-tr)*(1.+1.2*disc*pow(max(dot(d,sunD),1e-4),6.));c+=sunC*disc*fog*pow(max(dot(d,sunD),1e-4),8.)*.8;
      float a=air*uNight;if(a>.01){vec3 s=vec3(0);for(int i=0;i<8;i++)s+=vec3(1.,.62,.3)*glow(d,L,uLamp[i]);c+=s*a*.0125;c+=vec3(.5,.26,1.)*(glow(d,L,vec3(-1.6,5.3,-2.6))+glow(d,L,vec3(1.6,5.3,-2.6)))*a*.03;c+=vec3(.5,.3,1.)*glow(d,L,vec3(0.,1.9,-2.4))*a*.02;
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),b=dot(uCar-eye,d),A=max(b-4.5,0.),B=min(b+4.5,L),dt=max(B-A,0.)/14.;float g=0.;for(int i=0;i<14;i++){vec3 p=eye+d*(A+(float(i)+j)*dt),h=p-uCar;float l=length(h);g+=smoothstep(.87,.985,dot(h/max(l,.01),uNose))/(.5+l*l*.28)*exp(-l*.22)*(.55+.9*vn(p.xz*1.6+uT*.25));}c+=vec3(.78,.87,1.)*g*dt*a*.15;}
      vec4 o_=vec4(clamp(c,0.,60.),clamp(tr,0.,1.));gl_FragColor=mix(o_,vec4(0.,0.,0.,1.),vec4(isnan(o_)));}`);
  const dnM = sh({ a: T(null), b: T(null), px: T(new THREE.Vector2()), first: T(0) }, `uniform sampler2D a,b;uniform vec2 px;uniform float first;vec3 ok(vec3 c){return mix(clamp(c,0.,60.),vec3(0.),vec3(isnan(c)));}vec3 s(vec2 o){vec2 u=q+o*px;vec3 c=ok(texture2D(a,u).rgb);if(first>.5){vec4 f=texture2D(b,u);c=c*f.a+f.rgb;float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.9,l);c/=1.+.06*l;}return min(c,vec3(30.));}
    void main(){vec3 c=s(vec2(0))*.25;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;gl_FragColor=vec4(c,1.);}`);
  const upM = sh({ a: T(null), b: T(null), px: T(new THREE.Vector2()) }, `uniform sampler2D a,b;uniform vec2 px;void main(){vec3 c=texture2D(a,q).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture2D(a,q+o*px).rgb*1.;c+=texture2D(a,q+vec2(i==0?-1.:i==1?1.:0.,i==2?-1.:i==3?1.:0.)*px).rgb*2.;}gl_FragColor=vec4(c/16.+texture2D(b,q).rgb,1.);}`);
  const O = { a: T(full.texture), f: T(fogT.texture), b: T(up[0].texture), ev: T(1), warm: T(0), t: T(0), res: T(new THREE.Vector2()), bloom: T(.16) };
  const outM = sh(O, `uniform sampler2D a,f,b;uniform float ev,warm,t,bloom;uniform vec2 res;
    vec3 film(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
    vec3 ok(vec3 c){return mix(clamp(c,0.,60.),vec3(0.),vec3(isnan(c)));}
    vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
    void main(){vec2 o=(q-.5);float e=dot(o,o);vec3 c=texture2D(a,q).rgb;c=ok(c);vec2 x=1./vec2(textureSize(a,0));vec3 m=(tm(ok(texture2D(a,q+vec2(x.x,0.)).rgb))+tm(ok(texture2D(a,q-vec2(x.x,0.)).rgb))+tm(ok(texture2D(a,q+vec2(0.,x.y)).rgb))+tm(ok(texture2D(a,q-vec2(0.,x.y)).rgb)))*.25,k=tm(c);k=clamp(k+clamp((k-m)*.55,-.09,.09),0.,.985);c=k/(1.-max(k.r,max(k.g,k.b)));vec2 p=1./res;vec4 g=(texture2D(f,q+p)+texture2D(f,q-p)+texture2D(f,q+vec2(p.x,-p.y))+texture2D(f,q+vec2(-p.x,p.y)))*.25;c=c*g.a+g.rgb+texture2D(b,q).rgb*bloom;
      c*=ev*1.5*vec3(1.+warm,1.,1.-warm);c=film(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.08);c+=vec3(-.008,0.,.014)*(1.-l)*(1.-l)*.6;c*=1.-e*.55;
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.009;gl_FragColor=vec4(c,1.);}`);
  const pass = (m, t) => { tri.material = m; r.setRenderTarget(t); r.render(s2, c2); }; let W = 0, H = 0;
  return { full, size(w, h) { if (w === W && h === H) return; W = w; H = h; full.setSize(w, h); fogT.setSize(w >> 1, h >> 1); let a = w, b = h; down.forEach((d, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); d.setSize(a, b); up[i]?.setSize(a, b); }); },
    render(scene, cam, w, t) { r.setRenderTarget(full); r.clear(); r.render(scene, cam);
      F.inv.value.copy(cam.projectionMatrix).invert().premultiply(cam.matrixWorld); F.eye.value.copy(cam.position); F.fog.value = w.fog; F.mist.value.copy(w.mist); F.air.value = w.air; F.sunC.value.copy(w.sun); F.sunD.value.copy(w.dir); F.disc.value = w.disc; pass(fogM, fogT);
      let src = full.texture; down.forEach((d, i) => { dnM.uniforms.a.value = src; dnM.uniforms.b.value = fogT.texture; dnM.uniforms.first.value = i ? 0 : 1; dnM.uniforms.px.value.set(.5 / d.width, .5 / d.height); pass(dnM, d); src = d.texture; });
      for (let i = N - 2; i >= 0; i--) { const a = i === N - 2 ? down[N - 1] : up[i + 1]; upM.uniforms.a.value = a.texture; upM.uniforms.b.value = down[i].texture; upM.uniforms.px.value.set(1 / a.width, 1 / a.height); pass(upM, up[i]); }
      O.ev.value = w.ev; O.warm.value = w.warm; O.t.value = t; O.res.value.set(fogT.width, fogT.height); O.bloom.value = .03 + .06 * w.night; pass(outM, null); } };
}
