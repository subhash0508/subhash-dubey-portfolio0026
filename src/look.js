import * as THREE from 'three';
import { NOISE } from './weather.js';

/* Real surfaces: every material reacts to the lamps, the car's headlights and the rain. */
export function look(U) {
  const LIT = `uniform vec3 uLamp[8];uniform vec3 uCar,uNose;uniform float uT,uNight,uWet,uRain;uniform sampler2D uMirror;uniform mat4 uMirrorM;varying vec3 vWp;` + NOISE + `
    vec3 head(vec3 p,vec3 n){vec3 h=uCar-p;float l=max(length(h),1e-3);h/=l;float c=dot(-h,uNose);return vec3(.86,.92,1.)*(smoothstep(.72,.97,c)*.7+smoothstep(.93,.995,c))*max(dot(n,h)*.85+.15,0.)*smoothstep(.25,.7,l)*26./(1.5+l*l)*uNight;}
    vec3 lamps(vec3 p,vec3 n,float w){vec3 s=vec3(0);if(uNight<.02)return s;for(int i=0;i<8;i++){vec3 h=uLamp[i]-p;float d=dot(h,h);s+=vec3(1.,.66,.34)*max((dot(n,h*inversesqrt(d))+w)/(1.+w),0.)*mix(9.,15.,step(.5,w))/(.3+d);}vec3 o=vec3(0.,5.2,-2.)-p;s+=vec3(.55,.3,1.)*max((dot(n,normalize(o))+w)/(1.+w),0.)*26./(6.+dot(o,o));return s*uNight;}
    vec2 ring(vec2 p){vec2 s=vec2(0);for(int k=0;k<2;k++){vec2 c=floor(p),f=fract(p)-.5;float h=h21(c+float(k)*7.3),t=fract(uT*.9+h);vec2 o=(vec2(h21(c+3.1),h21(c+9.7))-.5)*.5,d=f-o;float l=length(d);s+=d/max(l,.01)*sin((l-t*.5)*58.)*(1.-smoothstep(0.,.09,abs(l-t*.5)))*(1.-t);p=p*1.37+4.2;}return s;}`;
  return (m, { ground, dyn, leaf, gloss = 0, sway = 0 } = {}) => {
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vWp;uniform float uT,uWind;\n' + s.vertexShader.replace('#include <project_vertex>', `${sway ? `
        { vec3 o_=vec3(0.);
        #ifdef USE_INSTANCING
        o_=instanceMatrix[3].xyz;
        #endif
        float k_=max(transformed.y,0.)*${sway.toFixed(4)},a_=uT*1.1+o_.x*.7+o_.z;transformed.x+=k_*k_*uWind*(sin(a_)+.4*sin(a_*2.7+transformed.z));transformed.z+=k_*k_*uWind*.6*cos(a_*.8);${leaf ? 'transformed+=normal*.012*uWind*sin(uT*5.+dot(position,vec3(7.,5.,9.)));' : ''} }` : ''}
        #include <project_vertex>
        vec4 w_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        w_=instanceMatrix*w_;
        #endif
        vWp=(modelMatrix*w_).xyz;`);
      s.fragmentShader = LIT + '\n' + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          ${ground ? 'float big=fbm(vWp.xz*.33+3.);diffuseColor.rgb*=.78+.5*big;' : ''}
          ${leaf ? 'diffuseColor.rgb*=.75+.5*h21(floor(vMapUv*3.)+floor(vWp.xz*.4));' : ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float flat_=smoothstep(.6,.95,abs(inverseTransformDirection(nonPerturbedNormal,viewMatrix).y)),pud=0.,wet=uWet*(.55+.45*flat_);
          ${ground ? `pud=smoothstep(.56-.13*uWet,.62-.06*uWet,fbm(vWp.xz*${(ground.p || .5).toFixed(2)}+7.))*flat_*min(uWet*1.6,1.)*${(ground.k ?? 1).toFixed(2)};
          vec3 up_=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);normal=normalize(mix(normal,up_,pud*.96));if(uRain>.01){vec2 rg=(ring(vWp.xz*2.3)+ring(vWp.xz*3.7+5.)*.6)*uRain*mix(.05,.26,pud);normal=normalize(normal+(viewMatrix*vec4(rg.x,0.,rg.y,0.)).xyz);}` : ''}
          roughnessFactor=mix(roughnessFactor,roughnessFactor*${gloss ? '.8' : '.48'},wet);roughnessFactor=mix(roughnessFactor,.04,pud);diffuseColor.rgb*=mix(1.,${ground ? '.55' : '.72'},wet*${gloss ? '.2' : '1.'});diffuseColor.rgb*=1.-.45*pud;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { vec3 Nw=inverseTransformDirection(normal,viewMatrix),Vw=normalize(cameraPosition-vWp),add=head(vWp,Nw);
          ${dyn || leaf ? `add+=lamps(vWp,Nw,${leaf ? '.9' : '.25'});` : ''}
          reflectedLight.directDiffuse+=diffuseColor.rgb*add*.3183;
          float rg_=max(material.roughness,.05),sp=max(2./(rg_*rg_*rg_*rg_)-2.,1.);vec3 sS=vec3(0);if(uNight>.1)for(int i=0;i<8;i++){vec3 L=uLamp[i]-vWp;float d=dot(L,L);vec3 H=normalize(L*inversesqrt(d)+Vw);sS+=vec3(1.,.66,.34)*pow(max(dot(Nw,H),1e-4),min(sp,900.))*min(sp,900.)*.02/(.5+d);}vec3 hL=uCar-vWp;float hl=max(length(hL),1e-3);sS+=head(vWp,Nw)*pow(max(dot(Nw,normalize(hL/hl+Vw)),1e-4),min(sp,300.))*min(sp,300.)*.012;
          reflectedLight.directSpecular+=sS*uNight*${gloss ? '1.' : '.55'}*(.35+.65*wet)*${leaf ? '.35' : '1.'};
          ${ground ? `vec4 mp=uMirrorM*vec4(vWp,1.);vec2 mu=mp.xy/mp.w+Nw.xz*mix(.11,.055,pud);float fr=.02+.98*pow(clamp(1.-dot(vec3(0,1,0),Vw),1e-4,1.),5.),lod=mix(2.2+rg_*4.5,.4,pud);vec3 rf=textureLod(uMirror,clamp(mu,.002,.998),lod).rgb;float am=mix(wet*flat_*.55*(1.-rg_*.6),1.,pud);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,rf*(fr*1.5+.055),clamp(am*step(.01,uWet),0.,1.));` : ''} }`);
      /* one broken pixel would spread through the glow and the fog, so none may leave here */
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(clamp(outgoingLight,0.,60.),vec3(0.),vec3(isnan(outgoingLight)));\n#include <opaque_fragment>');
      if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n #if NUM_DIR_LIGHTS>0\n {float b_=max(dot(-normal,directionalLights[0].direction),0.),f_=pow(max(dot(geometryViewDir,-directionalLights[0].direction),1e-4),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,1.1,.45)*directionalLights[0].color*(b_*.5+f_*.35)*.3183;}\n #endif'); };
    m.customProgramCacheKey = () => JSON.stringify([ground, dyn, leaf, gloss, sway]); return m; };
}

/* what the wet ground sees: the same scene from below, blurred by its own mipmaps */
export function mirror(r, U, y, small) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.PerspectiveCamera(), t = new THREE.Vector3(), v = new THREE.Vector3(), pl = new THREE.Plane(), c4 = new THREE.Vector4(), q = new THREE.Vector4(); U.uMirror.value = rt.texture;
  return { size(w, h) { const k = small ? 3 : 2; rt.setSize(Math.max(4, w / k | 0), Math.max(4, h / k | 0)); }, render(scene, eye, look, hide) {
    cam.position.set(eye.position.x, 2 * y - eye.position.y, eye.position.z); cam.up.set(0, -1, 0); t.set(look.x, 2 * y - look.y, look.z); cam.lookAt(t); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.projectionMatrix.copy(eye.projectionMatrix);
    /* lookAt with the sky below turns the picture half round; the matrix below carries that into the lookup */
    U.uMirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(v.set(0, 1, 0), t.set(0, y + .02, 0)).applyMatrix4(cam.matrixWorldInverse); c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const p = cam.projectionMatrix.elements;
    q.set((Math.sign(c4.x) + p[8]) / p[0], (Math.sign(c4.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); c4.multiplyScalar(2 / c4.dot(q)); p[2] = c4.x; p[6] = c4.y; p[10] = c4.z + 1; p[14] = c4.w;
    const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = was[i]; }); } };
}
