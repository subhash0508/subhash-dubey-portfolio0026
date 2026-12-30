import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LIGHT } from './light.js';
import { stage, sun, whileVisible, model, texture, material, damp, clamp, reduce } from './kit.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
function glow() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(196,168,255,.8)'); r.addColorStop(.35, 'rgba(112,60,255,.4)'); r.addColorStop(1, 'rgba(89,18,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export async function hero(el, glb, maps) {
  const canvas = el.querySelector('canvas'), { r, scene, cam } = stage(canvas, 26); r.localClippingEnabled = true;
  scene.environmentIntensity = 1; 
  const U = { r: { value: new THREE.Vector2(16, 9) }, m: { value: new THREE.Vector2() }, o: { value: new THREE.Vector2(0, .06) }, t: { value: 0 }, k: { value: 0 } };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: LIGHT })); sheet.frustumCulled = false; sheet.renderOrder = -10; scene.add(sheet); scene.background = new THREE.Color('#000');
  sun(scene, V(-7, 15, 13), V(0, 1, 0), 12, 2.2);
  [['#895fff', 9, 5, 6, 150], ['#ffffff', -9, 6, 8, 130], ['#5f1fff', 0, 7, -3, 120]].forEach(([c, x, y, z, p]) => { const l = new THREE.PointLight(c, p, 40); l.position.set(x, y, z); scene.add(l); });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShadowMaterial({ color: '#000000', opacity: .55, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const root = await model(glb, maps, ['N1_', 'N2_']); scene.add(root);
  const get = n => root.getObjectByName(n), N1 = get('N1'), N2 = get('N2');
  root.traverse(m => { if (m.isMesh) m.material = material(m.material.name === 'navy' ? 'goldDeep' : 'nameFace'); });
  const box = n => new THREE.Box3().setFromObject(n), wd = [N1, N2].map(n => { n.position.set(0, 0, 0); n.updateMatrixWorld(true); const b = box(n); return [b.min.x, b.max.x, b.min.y, b.max.y]; });
  const L1 = wd[0][1] - wd[0][0], L2 = wd[1][1] - wd[1][0], GAP = .5, LW = L1 + GAP + L2;
  const letters = [...N1.children, ...N2.children];

  /* portrait: the photograph itself is untouched, light sits behind it */
  const S = 8.7, clip = new THREE.Plane(V(0, 1), 0), P = new THREE.Group(); scene.add(P);
  const me = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshBasicMaterial({ map: texture(maps.me), transparent: true, alphaTest: .02, toneMapped: false, clippingPlanes: [clip] })); me.position.y = S / 2 - 1.15; me.renderOrder = 3; P.add(me);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: glow(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); halo.position.set(0, 4.6, -1.6); P.add(halo);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, .085, 24, 160), material('chrome')); ring.position.set(0, 4.5, -.9); P.add(ring);
  const lit = new THREE.Mesh(new THREE.TorusGeometry(3.26, .03, 12, 160), new THREE.MeshBasicMaterial({ color: '#b69dff', toneMapped: false })); lit.position.copy(ring.position); P.add(lit);

  /* three glass cubes, one skill in each */
  const glass = new THREE.MeshPhysicalMaterial({ color: '#f2eeff', roughness: .03, transmission: 1, thickness: 1.1, ior: 1.24, clearcoat: 1, attenuationColor: new THREE.Color('#946fff'), attenuationDistance: 5 });
  const gold = material('cobalt'), iv = material('ivory');
  const mk = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
  const inner = {
    motion() { const g = new THREE.Group(), c = new THREE.CubicBezierCurve3(V(-.52, -.4), V(.25, -.4), V(-.25, .4), V(.52, .4)); g.add(mk(new THREE.TubeGeometry(c, 60, .065, 14), gold)); [[-.52, -.4], [.52, .4]].forEach(p => { const k = mk(new RoundedBoxGeometry(.26, .26, .26, 4, .04), iv, ...p); k.rotation.z = Math.PI / 4; g.add(k); }); const dot = mk(new THREE.SphereGeometry(.12, 24, 16), iv); g.add(dot); g.userData.tick = t => c.getPoint(.5 - .5 * Math.cos(t * 1.8), dot.position); return g; },
    edit() { const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-.34, -.42); s.lineTo(.46, 0); s.lineTo(-.34, .42); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 6 }); e.translate(0, 0, -.11); g.add(mk(e, gold)); return g; },
    ai() { const g = new THREE.Group(), core = mk(new THREE.IcosahedronGeometry(.27, 5), gold); g.add(core); const pts = [[-.48, .42, .2], [.5, .38, -.2], [-.46, -.44, -.2], [.48, -.42, .2]], ps = pts.map(p => { const c = new THREE.LineCurve3(V(0, 0), V(...p)); g.add(mk(new THREE.TubeGeometry(c, 8, .032, 10), iv), mk(new THREE.SphereGeometry(.125, 24, 16), iv, ...p)); const d = mk(new THREE.SphereGeometry(.065, 12, 10), new THREE.MeshBasicMaterial({ color: '#b69dff' })); g.add(d); return [c, d]; }); g.userData.tick = t => { ps.forEach(([c, d], i) => c.getPoint((t * .8 + i * .25) % 1, d.position)); core.scale.setScalar(1 + .08 * Math.sin(t * 3)); }; return g; }
  };
  const cubes = ['motion', 'edit', 'ai'].map(k => { const g = new THREE.Group(), b = new THREE.Mesh(new RoundedBoxGeometry(1.75, 1.75, 1.75, 8, .24), glass), i = inner[k](); g.add(b, i); g.userData = { i, spin: 0, label: el.querySelector(`[data-skill=${k}]`) }; scene.add(g); return g; });
  cubes.forEach(c => c.userData.label.addEventListener('pointerenter', () => gsap.to(c.userData, { spin: '+=6.283', duration: 1.3, ease: 'power3.out' })));

  let tall = false, seat = [], px = 0, py = 0, mx = 0, my = 0; const st = { rise: 0, fly: 0, ring: 0 };
  function resize() {
    const w = el.clientWidth, h = el.clientHeight, a = w / h; tall = a < .95; U.r.value.set(w, h); r.setSize(w, h, false); cam.aspect = a; cam.updateProjectionMatrix();
    /* the layout is measured, not guessed: the name sits on the intro text, the portrait fills what is left above it, chin always clear of the letters */
    const H = tall ? Math.max(15.5, 7.6 / a) : Math.max(10.4, 15.6 / a), W = H * a, d = H / 2 / Math.tan(cam.fov * Math.PI / 360);
    const bar = document.querySelector('.bar').offsetHeight, foot = el.querySelector('.intro').offsetTop, Z = 2.2;
    const k = tall ? W * .82 / L1 : Math.min(W * .78, 15.2, 15.2 * (foot / h) * 1.1) / LW, low = -wd[1][2] * k, px = h / H;
    const cy = -1.2 * Z / d - H * (.5 - (foot - 18 - low * px * 1.1) / h) * (d - Z) / d;
    const Y = p => cy + H * (.5 - p / h), flat = (y, z) => cy + (y - cy - 1.2 * z / d) * d / (d - z);
    cam.userData = { d, y: cy, W, H }; N1.scale.setScalar(k); N2.scale.setScalar(k);
    let top, y1 = 0; const cube = tall ? .56 : Math.min(1, .0125 * h / px / .13);
    if (tall) { y1 = wd[1][3] * k + .14; N1.position.set((-L1 / 2 - wd[0][0]) * k, y1, 2); N2.position.set((-L2 / 2 - wd[1][0]) * k, 0, Z); const half = .54 * .875 * 1.4 * px, c0 = bar + half + 4; top = Y(c0 + 1.28 * .54 * px + 46); const cu = Y(c0); seat = [-.325, 0, .325].map(x => [W * x, cu, -.4, .54]); }
    else { N1.position.set((-LW / 2 - wd[0][0]) * k, 0, Z); N2.position.set((-LW / 2 + L1 + GAP - wd[1][0]) * k, 0, Z); top = Y(16); seat = [[-W * .335, Y(h * .27), -.4, cube], [W * .285, Y(Math.max(h * .215, bar + 62)), -.6, cube * .88], [W * .39, Y(h * .43), .3, cube * .88]]; }
    const head = flat(y1 + wd[0][3] * k, tall ? 2 : Z), neck = tall ? .85 : 1.72, ps = Math.min(1.02, (top - head - .12) / (7.97 - neck)); P.scale.setScalar(ps); P.position.set(0, head + .12 - neck * ps, 0);
    clip.constant = 1.2;
  }
  new ResizeObserver(resize).observe(el); resize(); document.fonts?.ready.then(resize);
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

  const tl = gsap.timeline({ paused: true });
  tl.to(st, { ring: 1, duration: 1.1, ease: 'power3.out' }, 0).to(st, { rise: 1, duration: 1.25, ease: 'power4.out' }, .15)
    .from(letters.map(l => l.rotation), { y: -1.5, duration: .95, stagger: .05, ease: 'power3.out' }, .6)
    .from(letters.map(l => l.scale), { x: .001, y: .001, z: .001, duration: .7, stagger: .05, ease: 'power3.out' }, .6).to(st, { fly: 1, duration: 1.5, ease: 'back.out(1.3)' }, 1.1);
  if (reduce) tl.progress(1); else tl.play();
  el.classList.add('live'); const v = V(0, 0);
  whileVisible(el, (dt, t) => {
    if (reduce) t = .8; px = damp(px, reduce ? 0 : mx, 3, dt); py = damp(py, reduce ? 0 : my, 3, dt);
    const c = cam.userData, s = clamp(scrollY / innerHeight), sm = Math.min(U.r.value.x, U.r.value.y); U.t.value = t + 20; U.k.value = 1.3 * st.ring; U.m.value.set(px * U.r.value.x / sm, -py * U.r.value.y / sm);
    me.position.y = S / 2 - 1.15 - (1 - st.rise) * 8.6; halo.scale.setScalar(st.ring * (1 + .03 * Math.sin(t * 1.5)) + .001); [ring, lit].forEach((o, i) => { o.scale.setScalar(Math.max(.001, st.ring)); o.rotation.y = (1 - st.ring) * 3 + px * .5 + (i ? .03 : 0); });
    cubes.forEach((o, i) => { const [x, y, z, k] = seat[i], f = st.fly; o.position.set(x * f + px * (i ? -.8 : -.5), 4.5 + (y - 4.5) * f + .12 * Math.sin(t * .9 + i * 2) + s * (3 + i), z); o.scale.setScalar(Math.max(.001, k * clamp(f * 1.3))); o.rotation.set(.16 * Math.sin(t * .5 + i) + .12, (i ? -.45 : .45) + .22 * Math.sin(t * .4 + i * 2) + o.userData.spin + (1 - f) * 5, (i % 2 ? .1 : -.1)); o.userData.i.userData.tick?.(t); });
    cam.position.set(px * 3.6, c.y + 1.2 - py * 1.6 + s * 2.5, c.d - s * 3); cam.lookAt(0, c.y - s * 1.5, 0); cam.updateMatrixWorld();
    cubes.forEach((o, i) => { v.copy(o.position); v.y -= 1.28 * seat[i][3]; v.project(cam); o.userData.label.style.transform = `translate(-50%,0) translate(${(v.x + 1) * el.clientWidth / 2}px,${(1 - v.y) * el.clientHeight / 2}px)`; o.userData.label.style.opacity = clamp(st.fly * 2 - 1); });
    r.render(scene, cam);
  });
}
