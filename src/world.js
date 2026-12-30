import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { damp, clamp, smooth, reduce } from './kit.js';
import { jarvis } from './orb.js';

const V = THREE.Vector3, HUB = [0, 2.4];
/* name, x, z, the stop inside the lab this tool belongs to */
const TOOLS = [['chatgpt', 'ChatGPT', -8.4, -2.6, 2], ['claude', 'Claude', -7.9, 2.2, 3], ['flow', 'Google Flow', -4.9, 6, 4], ['blender', 'Blender', 4.9, 6, 5], ['ae', 'After Effects', 7.9, 2.2, 6], ['pr', 'Premiere Pro', 8.4, -2.6, 8]];
const FLAT = { glow: '#c9a6ff', glowW: '#fbf5ff', glowV: '#8b4dff', sign: '#eadcff', cross: '#7d4bd6', scr: '#b995ff', scr2: '#7a3dff', scr3: '#f1e6ff' };
const PAINT = { car1: ['#8f58ff', .3], car2: ['#efe6ff', .35], trim: ['#17111f', .5], tyre: ['#120d1a', .8], glassy: ['#150e24', .1], metal: ['#a79bc4', .3], crate: ['#b08cff', .5], crate2: ['#ffffff', .5], orange: ['#ff7a1a', .3], bwhite: ['#ffffff', .35], bblue: ['#235f9e', .3] };
const POSTS = [[-3.2, -.9], [3.2, -.9], [-6, 3.9], [6, 3.9], [-10, -1.2], [10, -1.2], [-2.2, 6], [2.2, 6]];
const TREES = [[-6.9, -6.8], [7.1, -6.4], [-10.9, -.4], [10.9, -.3], [-10.4, 4.4], [10.2, 4.6], [-7.6, 8], [7.9, 8.3], [-11.4, -5.2], [11.5, -5]];

/* The ground outside the lab. Modelled and lit in Blender; the browser drives the car, the doors and the floating tools. */
export async function world({ r, box, small }, glb, img, { onNear, onLab, onTool }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 90), loader = new THREE.TextureLoader(), time = { value: 0 };
  scene.fog = new THREE.Fog('#07050d', 27, 50); scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
  const key = new THREE.DirectionalLight('#eaddff', 1.5); key.position.set(-6, 9, 7); scene.add(key);
  const dir = small ? 'tex/world/s/' : 'tex/world/', load = u => loader.loadAsync(u).then(t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = small ? 4 : 8; return t; });
  const [gltf, ground, build, prop, box3] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, ''), ...['ground', 'build', 'prop', 'crate'].map(n => load(dir + n + '.webp'))]), maps = { ground, build, prop, crate: box3 };
  const root = gltf.scene, held = {}, part = n => held[n] ||= (o => { const g = new THREE.Group(); g.add(o); return g; })(root.getObjectByName(n)), solid = {}; scene.add(root);
  const paint = n => solid[n] ||= FLAT[n] ? new THREE.MeshBasicMaterial({ color: FLAT[n] }) : new THREE.MeshStandardMaterial({ color: (PAINT[n] || ['#8a6bd0'])[0], roughness: (PAINT[n] || [0, .5])[1] });
  root.traverse(o => { if (!o.isMesh) return; let n = o.name; for (let p = o; p && p !== root; p = p.parent) if (maps[p.name]) n = p.name; o.material = maps[n] ? (solid[n] ||= new THREE.MeshBasicMaterial({ map: maps[n] })) : paint(o.material.name.replace(/\.\d+$/, '')); });

  const soft = document.createElement('canvas'); soft.width = soft.height = 128; { const g = soft.getContext('2d'), h = g.createRadialGradient(64, 64, 0, 64, 64, 64); h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(.4, 'rgba(255,255,255,.35)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 128, 128); }
  const dot = new THREE.CanvasTexture(soft), halo = (x, y, z, s, c, o) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, opacity: o, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.setScalar(s); scene.add(m); return m; };
  const shade = s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: dot, color: '#05030a', transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; scene.add(m); return m; };
  POSTS.forEach(([x, z]) => halo(x, 1.72, z, 1.7, '#a77bff', .5)); halo(0, 5.6, -7, 13, '#6d35e0', .42).scale.y = 5; halo(0, 2, -2.9, 5.4, '#a77bff', .3);
  { const n = small ? 160 : 320, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = 34 + Math.random() * 10; p.set([Math.cos(a) * d, 3 + Math.random() * 24, Math.sin(a) * d], i * 3); } scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: '#cbb4ff', size: 2, sizeAttenuation: false, transparent: true, opacity: .7, fog: false }))); }

  /* tools: the real logos, floating over their stands */
  await document.fonts.load('700 40px "Anek"').catch(() => 0);
  const label = s => { const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 54px Anek, system-ui, sans-serif'; g.font = f; const w = Math.ceil(g.measureText(s).width) + 56; c.width = w; c.height = 88; g.fillStyle = '#0d0818e6'; g.beginPath(); g.roundRect(0, 0, w, 88, 44); g.fill(); g.font = f; g.fillStyle = '#f4ecff'; g.textBaseline = 'middle'; g.fillText(s, 28, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false })); m.scale.set(.6 * w / 88, .6, 1); m.renderOrder = 6; scene.add(m); return m; };
  const tileG = new RoundedBoxGeometry(1.5, 1.5, .3, 5, .16), faceG = new THREE.PlaneGeometry(1.06, 1.06), tileM = new THREE.MeshPhysicalMaterial({ color: '#2a1a4d', roughness: .22, clearcoat: 1 }), logo = part('logo');
  const targets = [], tools = TOOLS.map(([id, name, x, z, stop], i) => { const g = new THREE.Group(); g.position.set(x, 1.6, z); scene.add(g);
    if (id === 'blender') { logo.position.set(.1, 0, 0); logo.scale.setScalar(1.22); g.add(logo); } else { g.add(new THREE.Mesh(tileG, tileM)); const t = new THREE.Texture(img[id]); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t, transparent: true }); for (const s of [1, -1]) { const f = new THREE.Mesh(faceG, m); f.position.z = .156 * s; if (s < 0) f.rotation.y = Math.PI; g.add(f); } }
    const pick = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 3, 12), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(x, 1.3, z); pick.userData = { stop, i }; scene.add(pick); targets.push(pick);
    const l = label(name); l.scale.multiplyScalar(.86); return { id, name, x, z, stop, g, l, up: 0 }; });
  const house = new THREE.Mesh(new THREE.BoxGeometry(11, 7, 6), new THREE.MeshBasicMaterial({ visible: false })); house.position.set(0, 3.4, -6); house.userData = { lab: 1 }; scene.add(house); targets.push(house);

  /* the car */
  const car = new THREE.Group(), wheel = part('wheel'), wheels = []; car.add(part('car'), part('carlight'));
  for (const [x, z] of [[-.45, -.55], [.45, -.55], [-.45, .55], [.45, .55]]) { const p = new THREE.Group(), w = wheel.clone(); p.position.set(x, .2, z); w.position.set(0, 0, 0); p.add(w); car.add(p); wheels.push([p, w, z < 0]); }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2), new THREE.MeshBasicMaterial({ map: dot, color: '#8e62ff', transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); beam.rotation.x = -Math.PI / 2; beam.position.set(0, .1, -2.5); beam.renderOrder = 2; car.add(beam);
  scene.add(car); const carShade = shade(2.3), S = { x: 0, z: 3.4, a: 0, v: 0, st: 0, vx: 0, vz: 0 };
  /* boxes to bump into */
  const crate = part('crate'); const crates = [[1.55, .6, .3], [-1.7, .95, .9], [2.6, 4.6, .5], [-3, 4.4, .2], [-1.2, 6.6, .7], [3.2, 7.1, .1]].map(([x, z, a]) => { const m = crate.clone(); m.position.set(x, 0, z); m.rotation.y = a; scene.add(m); return { m, x, z, a, vx: 0, vz: 0, va: 0, s: shade(1.25) }; });
  const orb = jarvis(time, .3); scene.add(orb.mesh); const orbGlow = halo(0, 0, 0, 1.9, '#9a63ff', .55), orbName = label('Jarvis'), op = new V(1.2, 2.2, 3); orbName.scale.multiplyScalar(.8);
  const ping = new THREE.Mesh(new THREE.RingGeometry(.34, .42, 48), new THREE.MeshBasicMaterial({ color: '#e6d5ff', transparent: true, depthWrite: false })); ping.rotation.x = -Math.PI / 2; ping.position.y = .13; ping.visible = false; ping.renderOrder = 3; scene.add(ping);

  const keys = new Set(); let goal = null, stuck = 0, near = -1, hot = null, mx = 0, my = 0, ax = 0, ay = 0, go = 0, away = 0, wide = true, vw = 1, vh = 1, first = true, wire = false, open = 0;
  const blocks = [...TOOLS.map(t => [t[2], t[3], 1.22]), ...POSTS.map(p => [...p, .16]), ...TREES.map(p => [...p, .34]), [-2.6, -2.45, .42], [2.6, -2.45, .42]];
  const wall = o => { if (Math.abs(o.x) < 6 && o.z < -2.75 && o.z > -9.4 && !(Math.abs(o.x) < .75)) { if (o.z > -3.4) { o.z = -2.75; } else o.x = o.x < 0 ? -6 : 6; return true; } };
  const drive = dt => {
    let gas = 0, turn = 0; const k = c => keys.has(c);
    if (k('w') || k('arrowup')) gas = 1; if (k('s') || k('arrowdown')) gas = -1; if (k('a') || k('arrowleft')) turn = 1; if (k('d') || k('arrowright')) turn = -1;
    if (gas || turn) goal = null; else if (goal) { const dx = goal.x - S.x, dz = goal.z - S.z, d = Math.hypot(dx, dz); let e = Math.atan2(-dx, -dz) - S.a; e = Math.atan2(Math.sin(e), Math.cos(e)); if (d < .5 || (stuck += dt) > 6) goal = null; else if (Math.abs(e) > 2.1 && d < 3) { gas = -.8; turn = -Math.sign(e); } else { turn = clamp(e * 2.2, -1, 1); gas = clamp(d / 2.4, .35, 1) * (Math.abs(e) > .9 ? .5 : 1); } }
    S.v = damp(S.v, gas * (gas < 0 ? 3 : 5.6), gas ? 2.4 : 3.2, dt); S.st = damp(S.st, turn, 9, dt); S.a += S.st * clamp(S.v / 2.2, -1, 1) * 2.7 * dt;
    const fx = -Math.sin(S.a), fz = -Math.cos(S.a); S.vx = damp(S.vx, fx * S.v, 8, dt); S.vz = damp(S.vz, fz * S.v, 8, dt); S.x += S.vx * dt; S.z += S.vz * dt;
    for (const [x, z, q] of blocks) { const dx = S.x - x, dz = S.z - z, d = Math.hypot(dx, dz), R = q + .55; if (d < R && d > .001) { S.x = x + dx / d * R; S.z = z + dz / d * R; S.v *= 1 - 2.5 * dt; } }
    if (wall(S)) S.v *= .9; const far = Math.hypot(S.x, S.z); if (far > 12.6) { S.x *= 12.6 / far; S.z *= 12.6 / far; }
    for (const c of crates) { const dx = c.x - S.x, dz = c.z - S.z, d = Math.hypot(dx, dz); if (d < .98 && d > .001) { c.x = S.x + dx / d * .98; c.z = S.z + dz / d * .98; c.vx = dx / d * Math.abs(S.v) * 1.15; c.vz = dz / d * Math.abs(S.v) * 1.15; c.va = (Math.random() - .5) * S.v; }
      c.x += c.vx * dt; c.z += c.vz * dt; c.a += c.va * dt; c.vx = damp(c.vx, 0, 2.6, dt); c.vz = damp(c.vz, 0, 2.6, dt); c.va = damp(c.va, 0, 2.6, dt); for (const [x, z, q] of blocks) { const ex = c.x - x, ez = c.z - z, e = Math.hypot(ex, ez), R = q + .42; if (e < R && e > .001) { c.x = x + ex / e * R; c.z = z + ez / e * R; c.vx *= -.4; c.vz *= -.4; } } if (c.z < -2.6 && Math.abs(c.x) < 6) { c.z = -2.6; c.vz *= -.4; } const f = Math.hypot(c.x, c.z); if (f > 12.8) { c.x *= 12.8 / f; c.z *= 12.8 / f; } }
    if (S.z < -2.3 && Math.abs(S.x) < 1.05 && !go && S.v > .4) onLab();
  };
  const place = (t, dt) => {
    car.position.set(S.x, .085, S.z); car.rotation.set(0, S.a, -S.st * S.v * .012); carShade.position.set(S.x, .1, S.z); carShade.rotation.z = S.a;
    wheels.forEach(([p, w, front]) => { if (front) p.rotation.y = S.st * .42; w.rotation.x -= S.v * dt / .2; }); crates.forEach(c => { c.m.position.set(c.x, .06, c.z); c.m.rotation.y = c.a; c.s.position.set(c.x, .098, c.z); });
    tools.forEach((o, i) => { const on = i === near || hot === i; o.up = damp(o.up, on ? 1 : 0, 7, dt); o.g.position.y = 1.62 + .28 * o.up + (reduce ? 0 : .07 * Math.sin(t * 1.3 + i)); o.g.rotation.y = -o.x * .035 + (reduce ? 0 : .32 * Math.sin(t * .55 + i * 1.3)) * (1 - o.up); o.g.scale.setScalar(.92 + .14 * o.up); o.l.position.set(o.x, o.g.position.y + 1.16 + .1 * o.up, o.z); });
    const sx = S.x + (S.x > 0 ? -1.25 : 1.25), oy = 2.15 + (reduce ? 0 : .12 * Math.sin(t * 1.7)); op.x = damp(op.x, sx, 2.6, dt); op.z = damp(op.z, S.z + .2, 2.6, dt); op.y = oy; orb.mesh.position.copy(op); orbGlow.position.copy(op); orbName.position.set(op.x, op.y + .62, op.z); orb.k.value = .35 + .3 * Math.sin(t * 2.4);
    if (ping.visible) { ping.scale.multiplyScalar(1 + dt * 1.6); ping.material.opacity -= dt * 1.7; if (ping.material.opacity <= 0) ping.visible = false; }
  };
  const doors = [part('door0'), part('door1')].map(d => (scene.add(d), d)), cp = new V(), cl = new V(), gp = new V(), gl = new V(), fp = new V(), fl = new V(), dirV = new V(0, .56, 1).normalize();
  function resize() { vw = box.clientWidth; vh = box.clientHeight; wide = vw > 860; cam.aspect = vw / vh; first = true; }
  function frame(dt, t) {
    time.value = t; if (!go) drive(dt); place(t, dt);
    let n = -1; tools.forEach((o, i) => { if (Math.hypot(S.x - o.x, S.z - o.z) < 2.6) n = i; }); if (n !== near) { near = n; onNear(n < 0 ? null : { name: tools[n].name, stop: tools[n].stop }); }
    const th = Math.tan(cam.fov * Math.PI / 360), k = wide ? .14 : .6; ax = damp(ax, reduce ? 0 : mx, 3, dt); ay = damp(ay, reduce ? 0 : my, 3, dt);
    gl.set(S.x * k, 1.5, -.1 + (S.z - 2.4) * k * .7); const d = Math.max((wide ? 21 : 15.4) / (2 * th * cam.aspect * (wide ? .72 : 1)), (wide ? 11 : 12) / (2 * th * (wide ? .95 : .62))); scene.fog.near = d + 9; scene.fog.far = d + 27; gp.copy(gl).addScaledVector(dirV, d); gp.x += ax * d * .12; gp.y -= ay * d * .06;
    if (first) { fp.copy(gp); fl.copy(gl); first = false; } else { const q = 1 - Math.exp(-3 * dt); fp.lerp(gp, q); fl.lerp(gl, q); }
    /* going in: down to the door, then through it */
    const f = smooth(go / .72), g = smooth((go - .6) / .4); cp.copy(fp).lerp(new V(0, 2, 2.6), f); cl.copy(fl).lerp(new V(0, 1.95, -3.4), f); cp.z -= g * 5.2; cl.z -= g * 6;
    open = damp(open, go > .3 || (S.z < .2 && Math.abs(S.x) < 1.6) ? 1 : 0, 5, dt); doors[0].position.x = -1.06 * open; doors[1].position.x = 1.06 * open;
    const o = 1 - f; cam.setViewOffset(vw, vh, wide ? -vw * .15 * o : 0, (wide ? 0 : vh * .17) * o, vw, vh); cam.position.copy(cp); cam.lookAt(cl); r.render(scene, cam);
  }
  /* one switch shows the model the way Blender shows it: as a mesh */
  function mesh(on) { wire = on; for (const n in solid) { const m = solid[n]; if (!m.userData.c) m.userData = { c: m.color.clone(), map: m.map }; m.wireframe = on; m.map = on ? null : m.userData.map; m.color.copy(on ? new THREE.Color(FLAT[n] ? FLAT[n] : n === 'orange' ? '#ff9a4a' : n === 'ground' ? '#5a3f96' : '#a884ff') : m.userData.c); m.needsUpdate = true; } }

  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), floor = new THREE.Plane(new V(0, 1, 0), 0), pt = new V();
  const hit = (x, y) => { at.set(x, y); ray.setFromCamera(at, cam); return ray.intersectObjects(targets, false)[0]?.object.userData; };
  return { frame, resize, mesh, scene, cam, state: S,
    set go(v) { go = v; }, get go() { return go; },
    reset() { S.x = 0; S.z = .6; S.a = Math.PI; S.v = S.st = S.vx = S.vz = 0; goal = null; keys.clear(); first = true; },
    move(x, y, px, py) { mx = px; my = py; const h = hit(x, y); hot = h && h.i !== undefined ? h.i : null; return !!h; },
    click(x, y) { const h = hit(x, y); if (h?.lab) return onLab(); if (h) return onTool(h.stop); if (ray.ray.intersectPlane(floor, pt) && Math.hypot(pt.x, pt.z) < 16) { goal = pt.clone(); stuck = 0; ping.position.set(pt.x, .13, pt.z); ping.scale.setScalar(1); ping.material.opacity = 1; ping.visible = true; } },
    key(c, down) { down ? keys.add(c) : keys.delete(c); }, clear() { keys.clear(); } };
}
