import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { B, damp, clamp, smooth, reduce } from './kit.js';
import { jarvis } from './orb.js';
import { makeScreens } from './screens.js';
import { FILM } from './film.js';

const V = THREE.Vector3;
/* The room is lit and rendered in Blender, then stored in textures. The browser only has to draw it. */
const BAKED = ['shell', 'desk', 'props', 'chair', 'plant', 'man_body', 'man_clothes', 'man_x', 'man_hair'];
const STOPS = [
  { p: B(1.75, -2.9, 1.8), t: B(-.12, 1.3, 1.16), w: 4.5, h: 2.7, auto: 1 },
  { p: B(1.12, .74, 1.5), t: B(.47, 1.66, .84), w: 1.02, h: .66 },
  { s: 'chatgpt' }, { s: 'claude' }, { s: 'flow' }, { s: 'flow', chain: [['claude', 0], ['flow', FILM.script]], end: FILM.end, mode: 'film' }, { s: 'blender' }, { s: 'ae' }, { s: 'chatgpt', chain: [['chatgpt', 0], ['claude', 5.4], ['ae', 13]], end: 29, mode: 'panel' }, { s: 'pr' },
  { p: B(.12, -1.5, 1.72), t: B(0, 2, 1.32), w: 3.15, h: 1.55, auto: 1, end: 40, chain: [['', 0], ['ae', 4.4], ['', 14.6], ['claude', 18.6], ['pr', 22.6], ['', 36.6]] }];
/* the last stop runs on one clock: every screen starts its own work at these seconds */
const START = { chatgpt: 18, claude: 18.6, flow: 0, ae: 4.4, pr: 22.6 };
const HOLD = [6, 6];

/* Inside the lab. One stop per tool; go(i) flies there. */
export async function lab({ r, box, small }, glb, img, { onEnd }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .05, 40), loader = new THREE.TextureLoader();
  const load = u => loader.loadAsync(u).then(t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = small ? 4 : 8; return t; });
  const dir = small ? 'tex/room/s/' : 'tex/room/';
  const [gltf, city, ...maps] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, ''), load('tex/room/city.webp'), ...BAKED.map(n => load(dir + n + '.webp'))]);
  const root = gltf.scene, get = n => root.getObjectByName(n); scene.add(root);

  /* materials: baked light for the room, plain light for lamps, live canvases for the screens */
  const U = { time: { value: 0 }, yaw: { value: 0 }, type: { value: 0 }, fade: { value: 1 }, lamp: { value: 0 } }, LED = { led: '#885fff', ledw: '#f2eeff', ledd: '#885cff', warm: '#ffd9ac' };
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
  for (const k in S) { const m = get('scr_' + k), t = new THREE.CanvasTexture(S[k].canvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; m.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: '#f6f2ff' }); S[k].tex = t; S[k].paint(S[k].len - .4);
    m.updateWorldMatrix(true, false); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, s = b.getSize(new V()), wm = m.matrixWorld, o = b.getCenter(new V()).applyMatrix4(wm), x = new V(1, 0, 0).transformDirection(wm), y = new V(0, 1, 0).transformDirection(wm), sc = new V().setFromMatrixScale(wm); panel[k] = { o, x, y, n: x.clone().cross(y), w: s.x * sc.x, h: s.y * sc.y }; }

  /* the assistant: a glass orb that ripples when it listens */
  const J = jarvis(U.time, .056), orb = J.mesh, orbU = { k: J.k };
  orb.position.copy(B(.62, 1.63, .83)); scene.add(orb);
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.985, 1, 96), new THREE.MeshBasicMaterial({ color: '#ac8fff', transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.copy(B(.62, 1.63, .7455)); scene.add(m); return m; });
  /* dust in the window light */
  const N = small ? 90 : 220, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) dp.set([-3 + Math.random() * 5.5, .3 + Math.random() * 2.4, 1.6 - Math.random() * 3.6], i * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: '#bfa9ff', size: .007, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(dust);

  /* the hand-off: a comet of light carries the job from one screen to the next */
  const TN = 26, tp = new Float32Array(TN * 3), tc = new Float32Array(TN * 3), dot = document.createElement('canvas'); dot.width = dot.height = 64; { const g = dot.getContext('2d'), h = g.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, '#fff'); h.addColorStop(.25, 'rgba(255,255,255,.75)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 64); }
  const comet = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(tp, 3)).setAttribute('color', new THREE.BufferAttribute(tc, 3)), new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: .11, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); comet.frustumCulled = false; comet.visible = false; comet.renderOrder = 5; scene.add(comet);
  const path = new THREE.QuadraticBezierCurve3(), pt = new V(); let send = 9, sendFor = 1.5;
  const handOff = (a, b, time = 1.5) => { if (reduce || a === b) return; const A = a === 'orb' ? { o: orb.position, n: new V(0, 1, 0) } : panel[a], Z = panel[b]; path.v0.copy(A.o).addScaledVector(A.n, .03); path.v2.copy(Z.o).addScaledVector(Z.n, .03); path.v1.copy(path.v0).add(path.v2).multiplyScalar(.5); path.v1.z += .3; path.v1.y += .12; send = 0; sendFor = time; };
  const flyComet = dt => { send += dt / sendFor; comet.visible = send < 1.6; if (!comet.visible) return; for (let i = 0; i < TN; i++) { const u = send - i * .018, k = u > 0 && u < 1 ? (1 - i / TN) ** 2 : 0; path.getPoint(smooth(clamp(u)), pt); pt.toArray(tp, i * 3); tc.set([k * .9, k * 1.15, k * 1.6], i * 3); } comet.geometry.attributes.position.needsUpdate = comet.geometry.attributes.color.needsUpdate = true; };
  const RELAY = [[2.6, 'ae'], [16.8, 'claude']]; let relay = -1, shown = '';

  let vw = 1, vh = 1, wide = true, fx = .6, fy = .8, dirty = 1; const n = STOPS.length - 1, P = STOPS.map(() => new V()), L = STOPS.map(() => new V()), focus = new THREE.Vector2(.5, .5);
  const aim = (k, p, l, f) => { const q = panel[k], th = Math.tan(cam.fov * Math.PI / 360), tab = !wide && vw > 600, big = wide ? 1.06 : tab ? 1.04 : .66, d = Math.max(q.w * big * (k === 'blender' ? 1.12 : 1) / (2 * th * cam.aspect * fx), wide ? q.h * 1.08 / (2 * th * fy) : 0); l.copy(q.o); if (!wide && !tab) l.addScaledVector(q.x, (clamp(f.x, .33, .67) - .5) * q.w).addScaledVector(q.y, -(f.y - .5) * q.h * .35); p.copy(l).addScaledVector(q.n, d).addScaledVector(q.x, wide ? d * .13 : 0).addScaledVector(q.y, d * .05); };
  function resize() { vw = box.clientWidth; vh = box.clientHeight; wide = vw > 860; cam.aspect = vw / vh; fx = wide ? .62 : .96; fy = wide ? .84 : .5; cam.setViewOffset(vw, vh, wide ? -vw * .172 : 0, wide ? -vh * .0 + vh * .035 : vh * .2, vw, vh); dirty = 1; }
  resize();
  const place = () => { const th = Math.tan(cam.fov * Math.PI / 360); STOPS.forEach((s, i) => { if (cur(i)) return aim(cur(i), P[i], L[i], i === act ? focus : { x: .5, y: .5 }); const W = wide ? s.w : i === 0 ? 2.9 : i === n ? 2.95 : s.w * .85, d = Math.max(W / (2 * th * cam.aspect * fx), s.h * (wide ? 1 : .9) / (2 * th * fy)); L[i].copy(s.t); P[i].copy(s.p).sub(s.t).normalize().multiplyScalar(d).add(s.t); }); };

  let act = 0, from = -1, f = 1, T = 0, mx = 0, my = 0, ax = 0, ay = 0, turn = 0, done = false; const cp = new V(), cl = new V(), sp = new V(), sl = new V(), ep = new V(), el = new V(); let first = true, span = 1.5;
  const link = s => s.chain.findLast(c => T >= c[1]) || s.chain[0];
  const cur = i => { const s = STOPS[i]; return s.chain && i === act ? link(s)[0] : s.s || ''; };
  const paint = (k, t) => { S[k].paint(t); S[k].tex.needsUpdate = true; };
  const keys = Object.keys(S), length = i => { const s = STOPS[i]; return s.end || (s.s ? S[s.s].len : HOLD[i] || 12.5); };
  let last = 0, rr = 0;
  const go = (i, cut) => { if (i === act && !first && !cut) return; dirty = 1; from = cut ? -1 : act; act = i; T = 0; done = false; last = 0; S.flow.stop(); if (S.flow.loud) S.flow.sound(S.flow.loud = false); relay = -1; keys.forEach(k => { S[k].mode = act === n && k !== 'blender' ? 'auto' : STOPS[act].mode && STOPS[act].chain.some(c => c[0] === k) ? STOPS[act].mode : 'main'; }); if (cut) { first = true; shown = ''; } else { sp.copy(cp); sl.copy(cl); f = 0; span = clamp(sp.distanceTo(P[i]) * .45 + .7, .9, 1.9); } };
  const frame = (dt, t) => {
    const len = length(act); T += dt; if (reduce) T = len - .6; if (T > len && !done) { done = true; onEnd(act); } const loop = len + 2.2; if (T > loop) { T = 0; done = false; }
    const s = STOPS[act], tt = Math.min(T, len - .02);
    if (t - last > (small ? .05 : .033)) { last = t;
      if (cur(act)) { const k = cur(act); let u = s.chain ? tt - link(s)[1] : tt; if (S[k].mode === 'film') { const q = S[k].sync?.(u); if (q != null) { T += q - u; u = q; } } paint(k, u); const f = S[k].focus(u, S[k].mode); focus.x = damp(focus.x, f[0], 2.2, .035); focus.y = damp(focus.y, f[1], 2.2, .035); }
      else for (let z = act === n && !small ? 2 : 1; z--;) { rr = (rr + 1) % keys.length; const k = keys[rr]; paint(k, act === 1 ? S[k].len - .4 : act === 0 ? (t * .8 + rr * 2) % (S[k].mode === 'auto' ? 12 : S[k].len) : S[k].mode === 'auto' ? Math.max(0, tt - START[k]) : Math.min(tt * 1.4, S[k].len - .1)); } }
    keys.forEach(k => { const m = get('scr_' + k).material, on = !cur(act) || k === cur(act) ? 1 : .025; m.userData.v = damp(m.userData.v ?? 1, on, 6, dt); m.color.setRGB(.9, .92, 1).multiplyScalar(m.userData.v); });
    const face = cur(act) || (act === 1 ? 'orb' : ''); if (face && face !== shown) { if (shown && (shown === 'orb' || face !== 'orb')) handOff(shown, face); shown = face; } else if (!face) shown = '';
    if (act === n) { const k = RELAY.findLastIndex(q => T >= q[0]); if (k !== relay) { relay = k; if (k >= 0 && T < RELAY[k][0] + 1) handOff('orb', RELAY[k][1], 1.8); } } flyComet(dt);
    /* camera: glide from where it is to the new stop, easing back a little on the way */
    place(); f = reduce ? 1 : Math.min(1, f + dt / span); if (first) { ep.copy(P[act]); el.copy(L[act]); if (!reduce) { sp.copy(P[act]).lerp(L[act], -.28); sl.copy(L[act]); f = 0; span = 1.8; } } else if (dirty || f < 1) { ep.copy(P[act]); el.copy(L[act]); } else { const k = 1 - Math.exp(-3.4 * dt); ep.lerp(P[act], k); el.lerp(L[act], k); } dirty = 0;
    const e = smooth(f), back = first || from < 0 ? 0 : Math.sin(e * Math.PI); cp.lerpVectors(sp, ep, e); cl.lerpVectors(sl, el, e); if (f >= 1) { cp.copy(ep); cl.copy(el); } first = false; if (from > 1 && act > 1 && act < n) cp.z += back * .32; cp.y += back * .06;
    ax = damp(ax, reduce ? 0 : mx, 3, dt); ay = damp(ay, reduce ? 0 : my, 3, dt); const far = cp.distanceTo(cl); cp.x += ax * far * .1; cp.y -= ay * far * .06; if (!reduce) { cp.x += Math.sin(t * .31) * far * .008; cp.y += Math.sin(t * .43) * far * .006; }
    cam.position.copy(cp); cam.lookAt(cl);
    const inFront = cp.z < .35, show = cur(act) ? 0 : 1; U.fade.value = damp(U.fade.value, show && !(inFront && act > 1) ? 1 : 0, 9, dt); people.forEach(o => { o.visible = U.fade.value > .01; });
    U.time.value = t; U.lamp.value = cur(act) === 'pr' ? 1 : 0; turn = damp(turn, act === 1 ? -.62 : .16 * Math.sin(t * .37), 2.5, dt); U.yaw.value = turn; U.type.value = act === 1 || act === n ? 0 : Math.sin(t * .6) > -.5 ? 1 : 0;
    orbU.k.value = damp(orbU.k.value, act === 1 || act === n ? .6 + .4 * Math.sin(t * 6) : .15, 4, dt); rings.forEach((m, j) => { const u = (t * .45 + j / 3) % 1; m.scale.setScalar(.07 + .2 * u); m.material.opacity = (act === 1 ? .75 : 0) * (1 - u) * Math.min(1, u * 6); m.visible = act === 1; });
    dust.position.set(.12 * Math.sin(t * .11), .1 * Math.sin(t * .17), .1 * Math.cos(t * .13));
    r.render(scene, cam);
  };
  /* every screen is a door: point at it, click it, go there */
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), doors = [...keys.map(k => get('scr_' + k)), orb];
  const hit = (x, y) => { at.set(x, y); ray.setFromCamera(at, cam); const o = ray.intersectObjects(doors, false)[0]?.object, i = !o ? -1 : o === orb ? 1 : STOPS.findIndex(q => q.s === o.name.slice(4)); return i === act ? -1 : i; };
  return { frame, resize, go, hit, scene, cam, move(x, y) { mx = x; my = y; }, jump(x) { T = x; done = false; last = 0; shown = cur(act); }, sound(on) { S.flow.loud = on; S.flow.sound(on); }, get loud() { return !!S.flow.loud; }, get at() { return T; }, get act() { return act; } };
}
