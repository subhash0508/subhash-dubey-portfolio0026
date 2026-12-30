import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { whileVisible, B, damp, clamp, smooth, reduce } from './kit.js';
import { makeScreens } from './screens.js';

const V = THREE.Vector3;
/* The room is lit and rendered in Blender, then stored in textures. The browser only has to draw it. */
const BAKED = ['shell', 'desk', 'props', 'chair', 'plant', 'man_body', 'man_clothes', 'man_x', 'man_hair'];
const STOPS = [
  { p: B(1.75, -2.9, 1.8), t: B(-.12, 1.3, 1.16), w: 4.5, h: 2.7, auto: 1 },
  { p: B(1.12, .74, 1.5), t: B(.47, 1.66, .84), w: 1.02, h: .66 },
  { s: 'chatgpt' }, { s: 'claude' }, { s: 'flow' }, { s: 'blender' }, { s: 'ae' }, { s: 'claude', then: 'ae', at: 7.6, mode: 'panel' }, { s: 'pr' },
  { p: B(.12, -1.5, 1.72), t: B(0, 2, 1.32), w: 3.15, h: 1.55, auto: 1 }];
const HOLD = [6, 6];

export async function lab(el, glb, img, onStep, onEnd, onPick) {
  const canvas = el.querySelector('canvas'), box = el.querySelector('.lab-view'), small = innerWidth < 861 || (navigator.deviceMemory || 8) < 4;
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.75)); r.setClearColor('#04060d');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .05, 40), loader = new THREE.TextureLoader();
  const load = u => loader.loadAsync(u).then(t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = small ? 4 : 8; return t; });
  const dir = small ? 'tex/room/s/' : 'tex/room/';
  const [gltf, city, ...maps] = await Promise.all([new GLTFLoader().parseAsync(glb, ''), load('tex/room/city.webp'), ...BAKED.map(n => load(dir + n + '.webp'))]);
  const root = gltf.scene, get = n => root.getObjectByName(n); scene.add(root);

  /* materials: baked light for the room, plain light for lamps, live canvases for the screens */
  const U = { time: { value: 0 }, yaw: { value: 0 }, type: { value: 0 }, fade: { value: 1 }, lamp: { value: 0 } }, LED = { led: '#5f8dff', ledw: '#eef3ff', ledd: '#5c86ff', warm: '#ffd9ac' };
  const person = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: U.time, uYaw: U.yaw, uType: U.type, uFade: U.fade });
    s.vertexShader = 'uniform float uT,uYaw,uType;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = modelMatrix * vec4(transformed, 1.); float hw = smoothstep(1.13, 1.23, wp.y), cw = smoothstep(.75, 1.05, wp.y);
      vec2 d = wp.xz - vec2(0., -.94); float a = uYaw * hw, c = cos(a), q = sin(a); wp.xz = vec2(0., -.94) + vec2(c * d.x + q * d.y, -q * d.x + c * d.y);
      wp.z += .0035 * cw * sin(uT * 1.25); float f = smoothstep(1.43, 1.5, -wp.z) * step(wp.y, .9) * step(.7, wp.y);
      wp.y += f * uType * .006 * max(0., sin(uT * 13. + floor(wp.x * 48.) * 2.1));
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'uniform float uFade;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (uFade < n + .001) discard;'); }; return m; };
  /* the desk lamp steps aside while Premiere is on, so nothing covers the screen */
  const aside = m => { m.onBeforeCompile = s => { s.uniforms.uLamp = U.lamp; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = 'uniform float uLamp; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (uLamp > .5 && vW.x > 1.1 && vW.x < 1.53 && vW.y > .742 && vW.y < 1.27 && vW.z > -1.8 && vW.z < -1.5) discard;'); }; return m; };
  const people = [];
  root.traverse(o => { if (!o.isMesh) return; const n = (BAKED.includes(o.name) ? o.name : BAKED.includes(o.parent?.name) ? o.parent.name : ''), mn = o.material.name;
    if (n) { o.material = new THREE.MeshBasicMaterial({ map: maps[BAKED.indexOf(n)], toneMapped: false, side: n === 'plant' || n === 'man_clothes' || n === 'man_hair' ? THREE.DoubleSide : THREE.FrontSide, alphaTest: n === 'man_hair' ? .35 : 0 }); if (/man_|chair/.test(n)) { person(o.material); o.frustumCulled = false; people.push(o); } if (n === 'desk') aside(o.material); }
    else if (LED[mn]) { o.material = new THREE.MeshBasicMaterial({ color: LED[mn], toneMapped: false }); if (mn === 'warm') aside(o.material); }
    else if (mn === 'city') o.material = new THREE.MeshBasicMaterial({ map: city, toneMapped: false }); });
  get('orb').visible = false;
  await document.fonts.load('600 16px "Anek Latin"').catch(() => 0);
  const S = makeScreens(img, small ? 1.2 : 1.5), panel = {};
  for (const k in S) { const m = get('scr_' + k), t = new THREE.CanvasTexture(S[k].canvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; m.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: '#f2f5ff' }); S[k].tex = t; S[k].paint(S[k].len - .4);
    m.updateWorldMatrix(true, false); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, s = b.getSize(new V()), wm = m.matrixWorld, o = b.getCenter(new V()).applyMatrix4(wm), x = new V(1, 0, 0).transformDirection(wm), y = new V(0, 1, 0).transformDirection(wm), sc = new V().setFromMatrixScale(wm); panel[k] = { o, x, y, n: x.clone().cross(y), w: s.x * sc.x, h: s.y * sc.y }; }

  /* the assistant: a glass orb that ripples when it listens */
  const orbU = { t: U.time, k: { value: 0 } }, orb = new THREE.Mesh(new THREE.SphereGeometry(.056, 64, 48), new THREE.ShaderMaterial({ uniforms: orbU, toneMapped: false, vertexShader: `uniform float t,k; varying vec3 N,P,E; void main(){ N=normal; P=position/.056; float w=sin(P.y*9.+t*5.)*sin(P.x*7.-t*3.4)*k; vec3 q=position+normal*.0028*w; vec4 m=modelViewMatrix*vec4(q,1.); E=-normalize(m.xyz); N=normalize(normalMatrix*normal); gl_Position=projectionMatrix*m; }`, fragmentShader: `uniform float t,k; varying vec3 N,P,E; float f(vec3 p){ return sin(p.x*3.1+t*1.1+sin(p.y*4.2-t*.9)*1.3)*sin(p.y*3.4-t*.8+sin(p.z*3.7+t)*1.2); } void main(){ float r=1.-max(0.,dot(normalize(N),E)); float a=f(P), b=f(P.zxy*1.7+a); vec3 c=mix(vec3(.02,.07,.42),vec3(.12,.36,1.),smoothstep(-.7,.7,a)); c+=vec3(.75,.88,1.)*pow(max(0.,b),3.)*(.7+k*.9); c+=vec3(.45,.66,1.)*pow(r,2.4)*1.3; vec3 h=reflect(-E,normalize(N)); c+=vec3(1.)*smoothstep(.93,.97,dot(h,normalize(vec3(-.4,.8,.5))))*.8; gl_FragColor=vec4(pow(c,vec3(.85)),1.); }` }));
  orb.position.copy(B(.62, 1.63, .83)); scene.add(orb);
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.985, 1, 96), new THREE.MeshBasicMaterial({ color: '#8fb0ff', transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.copy(B(.62, 1.63, .7455)); scene.add(m); return m; });
  /* dust in the window light */
  const N = small ? 90 : 220, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) dp.set([-3 + Math.random() * 5.5, .3 + Math.random() * 2.4, 1.6 - Math.random() * 3.6], i * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: '#a9c2ff', size: .007, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(dust);

  /* the hand-off: a comet of light carries the job from one screen to the next */
  const TN = 26, tp = new Float32Array(TN * 3), tc = new Float32Array(TN * 3), dot = document.createElement('canvas'); dot.width = dot.height = 64; { const g = dot.getContext('2d'), h = g.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, '#fff'); h.addColorStop(.25, 'rgba(255,255,255,.75)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 64); }
  const comet = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(tp, 3)).setAttribute('color', new THREE.BufferAttribute(tc, 3)), new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: .11, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); comet.frustumCulled = false; comet.visible = false; comet.renderOrder = 5; scene.add(comet);
  const path = new THREE.QuadraticBezierCurve3(), pt = new V(); let send = 9, sendFor = 1.5;
  const handOff = (a, b, time = 1.5) => { if (reduce || a === b) return; const A = a === 'orb' ? { o: orb.position, n: new V(0, 1, 0) } : panel[a], Z = panel[b]; path.v0.copy(A.o).addScaledVector(A.n, .03); path.v2.copy(Z.o).addScaledVector(Z.n, .03); path.v1.copy(path.v0).add(path.v2).multiplyScalar(.5); path.v1.z += .3; path.v1.y += .12; send = 0; sendFor = time; };
  const flyComet = dt => { send += dt / sendFor; comet.visible = send < 1.6; if (!comet.visible) return; for (let i = 0; i < TN; i++) { const u = send - i * .018, k = u > 0 && u < 1 ? (1 - i / TN) ** 2 : 0; path.getPoint(smooth(clamp(u)), pt); pt.toArray(tp, i * 3); tc.set([k * .9, k * 1.15, k * 1.6], i * 3); } comet.geometry.attributes.position.needsUpdate = comet.geometry.attributes.color.needsUpdate = true; };
  const RELAY = [['orb', 'claude'], ['claude', 'flow'], ['flow', 'ae'], ['ae', 'pr']]; let relay = -1, shown = '';

  let vw = 1, vh = 1, wide = true, fx = .6, fy = .8, dirty = 1; const n = STOPS.length - 1, P = STOPS.map(() => new V()), L = STOPS.map(() => new V()), focus = new THREE.Vector2(.5, .5);
  const aim = (k, p, l, f) => { const q = panel[k], th = Math.tan(cam.fov * Math.PI / 360), tab = !wide && vw > 600, big = wide ? 1.06 : tab ? 1.04 : .66, d = Math.max(q.w * big * (k === 'blender' ? 1.12 : 1) / (2 * th * cam.aspect * fx), wide ? q.h * 1.08 / (2 * th * fy) : 0); l.copy(q.o); if (!wide && !tab) l.addScaledVector(q.x, (clamp(f.x, .33, .67) - .5) * q.w).addScaledVector(q.y, -(f.y - .5) * q.h * .35); p.copy(l).addScaledVector(q.n, d).addScaledVector(q.x, wide ? d * .13 : 0).addScaledVector(q.y, d * .05); };
  function resize() { vw = box.clientWidth; vh = box.clientHeight; wide = vw > 860; r.setSize(vw, vh, false); cam.aspect = vw / vh; fx = wide ? .62 : .96; fy = wide ? .84 : .5; cam.setViewOffset(vw, vh, wide ? -vw * .172 : 0, wide ? -vh * .0 + vh * .035 : vh * .2, vw, vh); dirty = 1; }
  new ResizeObserver(resize).observe(box); resize();
  const place = () => { const th = Math.tan(cam.fov * Math.PI / 360); STOPS.forEach((s, i) => { if (s.s) return aim(cur(i), P[i], L[i], i === act ? focus : { x: .5, y: .5 }); const W = wide ? s.w : i === 0 ? 2.9 : i === n ? 2.95 : s.w * .85, d = Math.max(W / (2 * th * cam.aspect * fx), s.h * (wide ? 1 : .9) / (2 * th * fy)); L[i].copy(s.t); P[i].copy(s.p).sub(s.t).normalize().multiplyScalar(d).add(s.t); }); };

  let q = 0, act = -1, T = 0, mx = 0, my = 0, ax = 0, ay = 0, turn = 0, done = false; const cp = new V(), cl = new V(), ap = STOPS.map(() => new V()), al = STOPS.map(() => new V()); let first = true;
  const cur = i => { const s = STOPS[i]; return s.then && i === act && T > s.at ? s.then : s.s; };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  const paint = (k, t) => { S[k].paint(t); S[k].tex.needsUpdate = true; };
  const keys = Object.keys(S), length = i => { const s = STOPS[i]; return s.then ? s.at + 11 : s.s ? S[s.s].len : HOLD[i] || 12.5; };
  let last = 0, rr = 0;
  const frame = (dt, t) => {
    const rc = el.getBoundingClientRect(), pr = clamp(-rc.top / (rc.height - innerHeight)) * n, now = Math.round(pr);
    if (now !== act) { act = now; T = 0; done = false; last = 0; keys.forEach(k => { S[k].mode = STOPS[act].auto && k !== 'chatgpt' && k !== 'blender' ? 'auto' : STOPS[act].mode && (k === 'claude' || k === 'ae') ? STOPS[act].mode : 'main'; }); onStep(now); relay = -1; }
    const len = length(act); T += dt; if (reduce) T = len - .6; if (T > len && !done) { done = true; onEnd(act); } const loop = len + 2.2; if (T > loop) { T = 0; done = false; }
    const s = STOPS[act], tt = Math.min(T, len - .02);
    if (t - last > (small ? .05 : .033)) { last = t;
      if (s.s) { const k = cur(act), u = s.then && k === s.then ? tt - s.at : tt; paint(k, u); const f = S[k].focus(u, S[k].mode); focus.x = damp(focus.x, f[0], 2.2, .035); focus.y = damp(focus.y, f[1], 2.2, .035); }
      else { rr = (rr + 1) % keys.length; const k = keys[rr]; paint(k, act === 1 ? S[k].len - .4 : act === 0 ? (t * .8 + rr * 2) % (S[k].mode === 'auto' ? 12 : S[k].len) : S[k].mode === 'auto' ? tt : Math.min(tt * 1.4, S[k].len - .1)); } }
    keys.forEach(k => { const m = get('scr_' + k).material, on = !s.s || k === cur(act) ? 1 : .025; m.userData.v = damp(m.userData.v ?? 1, on, 6, dt); m.color.setRGB(.9, .92, 1).multiplyScalar(m.userData.v); });
    const face = s.s ? cur(act) : act === 1 ? 'orb' : ''; if (face && face !== shown) { if (shown && (shown === 'orb' || face !== 'orb')) handOff(shown, face); shown = face; } else if (!face) shown = '';
    if (act === n) { const k = Math.floor(T / 2.6); if (k !== relay && k < RELAY.length) { relay = k; handOff(...RELAY[k], 1.8); } } flyComet(dt);
    /* camera: glide from stop to stop, easing back a little on the way */
    place(); for (let i = 0; i <= n; i++) { if (first || dirty) { ap[i].copy(P[i]); al[i].copy(L[i]); } else { const k = 1 - Math.exp(-3.4 * dt); ap[i].lerp(P[i], k); al[i].lerp(L[i], k); } } dirty = 0;
    q = reduce || first ? pr : damp(q, pr, 6, dt); first = false; const i = Math.min(n - 1, Math.floor(q)), f = smooth((q - i - .2) / .6); cp.lerpVectors(ap[i], ap[i + 1], f); cl.lerpVectors(al[i], al[i + 1], f);
    const back = Math.sin(f * Math.PI); if (i > 0 && i < n - 1) cp.z += back * .32; cp.y += back * .06;
    ax = damp(ax, reduce ? 0 : mx, 3, dt); ay = damp(ay, reduce ? 0 : my, 3, dt); const far = cp.distanceTo(cl); cp.x += ax * far * .1; cp.y -= ay * far * .06; if (!reduce) { cp.x += Math.sin(t * .31) * far * .008; cp.y += Math.sin(t * .43) * far * .006; }
    cam.position.copy(cp); cam.lookAt(cl);
    const inFront = cp.z < .35, show = q > 1.35 && q < n - .45 ? 0 : 1; U.fade.value = damp(U.fade.value, show && !(inFront && q > 1.6) ? 1 : 0, 9, dt); people.forEach(o => { o.visible = U.fade.value > .01; });
    U.time.value = t; U.lamp.value = Math.abs(q - 8) < .5 ? 1 : 0; turn = damp(turn, act === 1 ? -.62 : .16 * Math.sin(t * .37), 2.5, dt); U.yaw.value = turn; U.type.value = act === 1 || act === n ? 0 : Math.sin(t * .6) > -.5 ? 1 : 0;
    orbU.k.value = damp(orbU.k.value, act === 1 || act === n ? .6 + .4 * Math.sin(t * 6) : .15, 4, dt); rings.forEach((m, j) => { const u = (t * .45 + j / 3) % 1; m.scale.setScalar(.07 + .2 * u); m.material.opacity = (act === 1 ? .75 : 0) * (1 - u) * Math.min(1, u * 6); m.visible = act === 1; });
    dust.position.set(.12 * Math.sin(t * .11), .1 * Math.sin(t * .17), .1 * Math.cos(t * .13));
    r.render(scene, cam);
  };
  /* every screen is a door: point at it, click it, go there */
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), doors = [...keys.map(k => get('scr_' + k)), orb]; let down = null;
  const hit = e => { const b = canvas.getBoundingClientRect(); at.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(at, cam); const o = ray.intersectObjects(doors, false)[0]?.object; return !o ? -1 : o === orb ? 1 : STOPS.findIndex(q => q.s === o.name.slice(4)); };
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; const i = hit(e); if (i >= 0 && i !== act) onPick(i); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const i = hit(e); canvas.style.cursor = i >= 0 && i !== act ? 'pointer' : ''; } }, { passive: true });
  el.classList.add('live'); whileVisible(el, frame);
  return { jump(x) { T = x; done = false; }, get at() { return T; } };
}
