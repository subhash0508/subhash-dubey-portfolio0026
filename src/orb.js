import * as THREE from 'three';
/* Jarvis: a glass orb that ripples when it listens */
export function jarvis(time, radius) {
  const u = { t: time, k: { value: .2 }, s: { value: radius } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), new THREE.ShaderMaterial({ uniforms: u, toneMapped: false,
    vertexShader: `uniform float t,k,s; varying vec3 N,P,E; void main(){ P=position/s; float w=sin(P.y*9.+t*5.)*sin(P.x*7.-t*3.4)*k; vec3 q=position+normal*.05*s*w; vec4 m=modelViewMatrix*vec4(q,1.); E=-normalize(m.xyz); N=normalize(normalMatrix*normal); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float t,k; varying vec3 N,P,E; float f(vec3 p){ return sin(p.x*3.1+t*1.1+sin(p.y*4.2-t*.9)*1.3)*sin(p.y*3.4-t*.8+sin(p.z*3.7+t)*1.2); } void main(){ float r=1.-max(0.,dot(normalize(N),E)); float a=f(P), b=f(P.zxy*1.7+a); vec3 c=mix(vec3(.12,.03,.42),vec3(.42,.2,1.),smoothstep(-.7,.7,a)); c+=vec3(1.,.86,1.)*pow(max(0.,b),3.)*(.7+k*.9); c+=vec3(.72,.52,1.)*pow(r,2.4)*1.3; vec3 h=reflect(-E,normalize(N)); c+=vec3(1.)*smoothstep(.93,.97,dot(h,normalize(vec3(-.4,.8,.5))))*.8; gl_FragColor=vec4(pow(c,vec3(.85)),1.); }` }));
  return { mesh, k: u.k };
}
