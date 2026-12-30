/* One sheet of violet light for the whole site. It folds slowly and bends around the pointer. */
export const LIGHT = `uniform vec2 r,m,o;uniform float t,k;varying vec2 q;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float f(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
void main(){vec2 u=(q-.5)*r/min(r.x,r.y),d=u-m;float near=exp(-dot(d,d)*4.);u+=d*near*.3;
vec2 w=vec2(f(u*.9+t*.05),f(u*.9+vec2(5.2,1.3)-t*.04));float x=u.x*.8+u.y*.45+w.x*2.6-w.y*1.2;
float s=.5+.5*sin(x*6.2+w.y*5.),fold=pow(s,7.),soft=pow(s,2.)*.3;
float dist=length((q-.5-o)*vec2(1.,1.1)),fall=smoothstep(.85,.05,dist);
float g=(fold*.75+soft)*(.35+near*.55)*fall*k;
vec3 c=vec3(.24,.10,.86)*g*1.15+vec3(.66,.46,1.)*pow(g,2.)*1.1+vec3(1.,.93,1.)*pow(g,5.)*.8;
c+=(h(q*r+t)-.5)*.014;gl_FragColor=vec4(max(c,0.),1.);}`;

export function light() {
  const c = document.querySelector('#light'), gl = c.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,0,1);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float;' + LIGHT)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return; gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['r', 'm', 'o', 't', 'k'].map(n => [n, gl.getUniformLocation(p, n)])), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const want = { x: .4, y: .2, k: .7, ox: .3 }, now = { ...want }; let last = 0;
  addEventListener('pointermove', e => { const s = Math.min(innerWidth, innerHeight); want.x = (e.clientX - innerWidth / 2) / s; want.y = (innerHeight / 2 - e.clientY) / s; }, { passive: true });
  const size = () => { c.width = innerWidth * .5; c.height = innerHeight * .5; gl.viewport(0, 0, c.width, c.height); last = 0; }; size(); addEventListener('resize', size);
  const parts = [...document.querySelectorAll('[data-light]')]; let hidden = true;
  const where = () => { hidden = document.querySelector('#showreel').getBoundingClientRect().top > innerHeight; for (const e of parts) { const b = e.getBoundingClientRect(); if (b.top < innerHeight * .6 && b.bottom > innerHeight * .4) { const [k, ox] = e.dataset.light.split(' ').map(Number); want.k = k; want.ox = innerWidth < 800 ? 0 : ox; } } }; where(); addEventListener('scroll', where, { passive: true });
  const draw = t => { requestAnimationFrame(draw); if (hidden || t - last < 32 || (still && last && Math.abs(want.k - now.k) < .005)) return; last = t; for (const n in now) now[n] += (want[n] - now[n]) * (still ? 1 : .05);
    gl.uniform2f(u.r, c.width, c.height); gl.uniform2f(u.m, now.x, now.y); gl.uniform2f(u.o, now.ox, .05); gl.uniform1f(u.t, still ? 9 : t / 1000); gl.uniform1f(u.k, now.k); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  requestAnimationFrame(draw);
}
