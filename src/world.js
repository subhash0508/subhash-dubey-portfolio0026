import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { damp, clamp, smooth, reduce } from './kit.js';
import { jarvis } from './orb.js';
import { WEATHER, weather, sky, rainfall } from './weather.js';
import { look, mirror } from './look.js';
import { post } from './post.js';
import PLACE from './place.json';

const V = THREE.Vector3, HUB = [0, 2.4];
/* name, x, z, the stop inside the lab this tool belongs to */
const TOOLS = [['chatgpt', 'ChatGPT', -8.4, -2.6, 2], ['claude', 'Claude', -7.9, 2.2, 3], ['flow', 'Google Flow', -4.9, 6, 4], ['blender', 'Blender', 4.9, 6, 6], ['ae', 'After Effects', 7.9, 2.2, 7], ['pr', 'Premiere Pro', 8.4, -2.6, 9]];
/* things that shine, and how much: colour, strength at night */
const SHINE = { glow: ['#a86bff', 3.6], glowW: ['#ffd2a0', 3.6], glowV: ['#6a2bff', 4.2], sign: ['#a070ff', 3.4], scr: ['#a98cff', 1.6], scr2: ['#6a32ff', 1.7], scr3: ['#e9deff', 1.5] };
/* surfaces: texture set, tiles per metre, tint, roughness, bump */
const SURF = { tile: ['paver', .42, '#ffffff', 1, 1.1], wall: ['brick', .38, '#ffffff', 1, 1.2], road: ['asphalt', .34, '#ffffff', 1, 1.2], soil: ['soil', .21, '#ffffff', 1, 1.3], roof: ['plaster', .28, '#6a6872', 1, .8], pale: ['plaster', .4, '#f3eee6', .9, .6], rib: ['wood', .5, '#7b6a72', 1, 1], desk: ['wood', .6, '#ffffff', .8, .6], trim: [0, 0, '#17151b', .42], metal: [0, 0, '#8d8b93', .34, 1], car1: [0, 0, '#5b3bb0', .5], car2: [0, 0, '#d9d4e2', .5], l1: [0, 0, '#8e7bd0', .6], crate: ['wood', .9, '#ffe2bd', 1, 1], crate2: [0, 0, '#9a9aa4', .38, 1], orange: [0, 0, '#ff8420', .3], bwhite: [0, 0, '#ffffff', .28], bblue: [0, 0, '#1a5596', .24], rock: ['plaster', .7, '#8b8780', 1, 1.6] };
const CAR = { c_paint: ['#4a12d8', .28, .55], c_black: ['#0a090d', .3, .2], c_dark: ['#0e0d11', .6, 0], c_seat: ['#b8a890', .55, 0], c_mirror: ['#c9c9d0', .12, 1], c_rim: ['#b9b8c2', .22, 1], c_rim2: ['#8d8c98', .28, 1], c_disc: ['#26252a', .5, .8], c_tyre: ['#0d0d0e', .85, 0], c_brake: ['#c01818', .4, 0], c_dash: ['#121018', .4, 0] };
const POSTS = [[-3.2, -.9], [3.2, -.9], [-6, 3.9], [6, 3.9], [-10, -1.2], [10, -1.2], [-2.2, 6], [2.2, 6]];
const TREES = [[-6.9, -6.8], [7.1, -6.4], [-12, -.9], [12.1, -.8], [-12.5, 5], [12.5, 5.2], [-9.9, 9.7], [10.6, 9.9], [-11.4, -5.2], [11.5, -5]];

/* The ground outside the lab. Modelled and lit in Blender; the browser drives the car, the doors and the floating tools. */
export async function world({ r, box, small }, glb, img, { onNear, onLab, onTool }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .25, 160), loader = new THREE.TextureLoader(), time = { value: 0 };
  const params = new URLSearchParams(location.search), W = weather(WEATHER[params.get('weather')] ? params.get('weather') : 'rain'), M4 = new THREE.Matrix4();
  const U = { uT: time, uNight: { value: 1 }, uWet: { value: 1 }, uRain: { value: 1 }, uWind: { value: 1 }, uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uCar: { value: new V() }, uNose: { value: new V(0, 0, -1) }, uLamp: { value: POSTS.map(([x, z]) => new V(x, 1.66, z)) } }, real = look(U);
  const dir = small ? 'tex/real/s/' : 'tex/real/', load = (u, c) => loader.loadAsync(u).then(t => { if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = small ? 4 : 8; return t; });
  const SETS = ['paver', 'brick', 'asphalt', 'soil', 'plaster', 'wood'], LM = ['ground', 'build', 'prop'];
  const [gltf, sets, lights, leafO, leafA, barkC, barkN] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, ''), Promise.all(SETS.map(n => Promise.all([load(dir + n + '_c.webp', 1), load(dir + n + '_n.webp'), load(dir + n + '_r.webp')]))), Promise.all(LM.map(n => Promise.all([load(dir + n + '_light.webp', 1), load(dir + n + '_ao.webp')]))), load(dir + 'oak.webp', 1), load(dir + 'ash.webp', 1), load(dir + 'bark_c.webp', 1), load(dir + 'bark_n.webp')]);
  const root = gltf.scene, held = {}, part = n => held[n] ||= (o => { const g = new THREE.Group(); g.add(o); return g; })(root.getObjectByName(n)), solid = {}, shine = []; scene.add(root);
  sets.flat().forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; }); lights.flat().forEach(t => { t.flipY = false; t.channel = 1; t.anisotropy = 4; }); [leafO, leafA].forEach(t => { t.flipY = false; }); [barkC, barkN].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, .12); });
  const baked = [], clean = n => n.replace(/\.\d+$/, '');
  const rep = (t, k) => { const c = t.clone(); c.repeat.set(k, k); return c; };
  const surface = (n, home) => solid[n + home] ||= (([set, k, color, rough, bump], lm) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: !set && bump ? .9 : 0 });
    if (set) { const q = sets[SETS.indexOf(set)]; m.map = rep(q[0], k); m.normalMap = rep(q[1], k); m.roughnessMap = rep(q[2], k); m.normalScale.setScalar(bump); m.color.multiplyScalar(set === 'asphalt' ? 2 : set === 'soil' ? 1.7 : 1.25); }
    if (lm >= 0) { m.lightMap = lights[lm][0]; m.aoMap = lights[lm][1]; m.aoMapIntensity = 1; baked.push(m); }
    return real(m, { ground: home === 'ground' ? { p: n === 'soil' ? .42 : .55, k: n === 'tile' ? .8 : 1 } : 0, dyn: lm < 0 }); })(SURF[n] || SURF.metal, LM.indexOf(home));
  const lit = n => solid[n] ||= (m => { m.userData = { base: new THREE.Color(SHINE[n][0]), k: SHINE[n][1] }; shine.push(m); return m; })(new THREE.MeshBasicMaterial());
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#0b0c12', roughness: .03, metalness: 0, transparent: true, opacity: .34, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });
  const doorM = new THREE.MeshPhysicalMaterial({ color: '#160e2c', roughness: .08, transparent: true, opacity: .62, emissive: '#5a2fd0', emissiveIntensity: .35, envMapIntensity: 1.3 });
  const carM = n => solid[n] ||= n === 'c_glass' ? new THREE.MeshPhysicalMaterial({ color: '#07080c', roughness: .02, transparent: true, opacity: .55, envMapIntensity: 1.5, depthWrite: false }) : n === 'c_head' || n === 'c_tail' || n === 'c_sig' ? (m => { m.userData = { base: new THREE.Color(n === 'c_head' ? '#e6efff' : n === 'c_tail' ? '#ff1420' : '#ff7a1a'), k: n === 'c_head' ? 16 : 7 }; shine.push(m); return m; })(new THREE.MeshBasicMaterial()) : real(new THREE.MeshPhysicalMaterial({ color: CAR[n][0], roughness: CAR[n][1], metalness: CAR[n][2], clearcoat: n === 'c_paint' || n === 'c_black' ? 1 : 0, clearcoatRoughness: .03 }), { dyn: 1, gloss: 1 });
  root.traverse(o => { if (!o.isMesh) return; let home = ''; for (let p = o; p && p !== root; p = p.parent) if (root.getObjectByName(p.name) === p && p.parent === root) home = p.name; const n = clean(o.material.name);
    if (SHINE[n]) o.material = lit(n); else if (n.startsWith('c_')) o.material = carM(n); else if (n === 'glassy') o.material = glassM; else if (home.startsWith('door') && n === 'car1') o.material = doorM; else if (SURF[n]) o.material = surface(n, home);
    const t = o.material.transparent || SHINE[n]; o.castShadow = !t && home !== 'ground'; o.receiveShadow = !t; });

  /* trees: bark with depth, separate leaves that let the sun through */
  const woods = { oak: leafO, ash: leafA }, trees = new THREE.Group(), far = new THREE.Group(); scene.add(trees, far);
  const leafMat = k => real(new THREE.MeshStandardMaterial({ map: woods[k], alphaTest: .42, side: THREE.DoubleSide, roughness: .62, color: k === 'oak' ? '#f2f6d8' : '#e6f2cc' }), { leaf: 1, sway: .1 }), barkMat = real(new THREE.MeshStandardMaterial({ map: barkC, normalMap: barkN, roughness: .92, color: '#b9aea2' }), { dyn: 1, sway: .1 });
  barkMat.normalScale.set(1.6, 1.6); const geo = n => { let g; root.getObjectByName(n).traverse(o => { if (o.isMesh) g = o.geometry; }); return g; }, base = n => root.getObjectByName(n), put = new THREE.Object3D(), LEAF = { oak: leafMat('oak'), ash: leafMat('ash') };
  /* some leaves are left out where nobody can count them */
  const thin = (g, k) => { const a = g.index.array, n = []; for (let i = 0; i < a.length; i += 12) if ((i / 12) % k === 0) for (let j = 0; j < 12; j++) n.push(a[i + j]); const q = g.clone(); q.setIndex(n); return q; };
  const grow = (list, group, k, shadow) => { const by = {}; list.forEach(q => (by[q[0]] ||= []).push(q)); for (const n in by) for (const kind of ['bark', 'leaf']) { const src = base(n + '_' + kind); if (!src) continue; const g = geo(n + '_' + kind), m = new THREE.InstancedMesh(kind === 'leaf' && k > 1 ? thin(g, k) : g, kind === 'bark' ? barkMat : LEAF[n.startsWith('oak') ? 'oak' : 'ash'], by[n].length); src.updateWorldMatrix(true, false); let inner; src.traverse(o => { if (o.isMesh) inner = o; }); inner.updateWorldMatrix(true, false);
    by[n].forEach(([, x, z, a, s, y = 0], i) => { put.position.set(x, y - .03, z); put.rotation.set(0, a, 0); put.scale.setScalar(s * (kind === 'leaf' && k > 1 ? 1.03 : 1)); put.updateMatrix(); m.setMatrixAt(i, M4.copy(put.matrix).multiply(inner.matrixWorld)); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; group.add(m); } };
  grow(PLACE.trees.slice(0, 18), trees, small ? 2 : 1, true); grow(PLACE.trees.slice(18, small ? 30 : 44), far, small ? 3 : 2, false); grow(PLACE.bush, trees, small ? 2 : 1, true);
  [0, 1, 2].forEach(j => { const g = geo('rock' + j), src = base('rock' + j), l = [[-5.2, 8.6, .9], [9.9, 6.9, 1.2], [-12.2, 1.4, 1.5], [12, -3, 1.1], [6.9, 10.4, 1.7], [-9.3, 10.8, 1.3], [3.9, 9.3, .6], [12.3, 3.1, .8], [-6.9, .5, .55]].filter((_, i) => i % 3 === j), m = new THREE.InstancedMesh(g, surface('rock', ''), l.length); let inner; src.traverse(o => { if (o.isMesh) inner = o; }); inner.updateWorldMatrix(true, false); l.forEach(([x, z, s], i) => { put.position.set(x, .02, z); put.rotation.set(0, x * 3, 0); put.scale.setScalar(s); put.updateMatrix(); m.setMatrixAt(i, M4.copy(put.matrix).multiply(inner.matrixWorld)); }); m.castShadow = m.receiveShadow = true; trees.add(m); });
  for (const n of ['oak1', 'oak2', 'ash1', 'ash2', 'bush']) for (const k of ['_bark', '_leaf']) base(n + k)?.removeFromParent(); [0, 1, 2].forEach(j => base('rock' + j).removeFromParent());

  /* grass: real blades wherever there is no stone, road or building */
  { const pos = [], nor = [], idx = [], col = []; for (let b = 0; b < 6; b++) { const a = b * 1.05 + .3, r = .05 + .03 * (b % 3), h = .17 + .1 * ((b * 7) % 5) / 5, x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a) * h * .5, lz = Math.sin(a) * h * .5, px = -Math.sin(a) * .011, pz = Math.cos(a) * .011, i = pos.length / 3; pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x + lx * .35 - px * .8, h * .6, z + lz * .35 - pz * .8, x + lx * .35 + px * .8, h * .6, z + lz * .35 + pz * .8, x + lx, h, z + lz); for (let k = 0; k < 5; k++) { nor.push(Math.cos(a) * .3, .95, Math.sin(a) * .3); const c = [.35, .35, .8, .8, 1.15][k]; col.push(c, c, c * .9); } idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const n = small ? 3600 : 11000, m = new THREE.InstancedMesh(g, real(new THREE.MeshStandardMaterial({ color: '#4d6126', vertexColors: true, side: THREE.DoubleSide, roughness: .7 }), { dyn: 1, sway: 2.2 }), n), c = new THREE.Color(); let i = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const free = (x, z) => { if (Math.hypot(x - HUB[0], z - HUB[1]) < 3.05 || (Math.abs(x) < 6.1 && z < -2.2 && z > -9.2) || (Math.abs(x) < 1.95 && z < .2 && z > -3)) return false; for (const [, , a, b] of TOOLS) { if (Math.hypot(x - a, z - b) < 1.82) return false; const ex = a - HUB[0], ez = b - HUB[1], L = ex * ex + ez * ez, t = clamp(((x - HUB[0]) * ex + (z - HUB[1]) * ez) / L); if (Math.hypot(x - HUB[0] - ex * t, z - HUB[1] - ez * t) < .98) return false; } return true; };
    for (let guard = 0; i < n && guard < n * 20; guard++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 17, x = Math.cos(a) * d, z = Math.sin(a) * d + 1.5, patch = Math.sin(x * .9 + 2) * Math.cos(z * .8) + Math.sin(x * 2.3 - z * 1.9) * .5; if (patch < -.35 + rnd() * .5 || !free(x, z)) continue; put.position.set(x, 0, z); put.rotation.set(0, rnd() * 6.28, 0); put.scale.setScalar(.7 + rnd() * .9); put.updateMatrix(); m.setMatrixAt(i, put.matrix); m.setColorAt(i, c.setHSL(.2 + rnd() * .07, .5, .42 + rnd() * .25)); i++; } m.count = i; m.receiveShadow = true; m.frustumCulled = false; m.name = 'grass'; trees.add(m); }

  /* glass in the shop windows */
  for (const x of [-3.25, 3.25]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 2.5), glassM); g.position.set(x, 2.15, -3.13); g.renderOrder = 2; scene.add(g); }

  const S0 = sky(), envScene = new THREE.Scene(), envSky = sky(), pm = new THREE.PMREMGenerator(r); scene.add(S0.mesh); envScene.add(envSky.mesh); const envs = {};
  { const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb066').multiplyScalar(5) }), viol = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7a3dff').multiplyScalar(4) }); for (const [x, z] of POSTS) { const m = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), warm); m.position.set(x * 1.3, 4, z * 1.3); m.name = 'n'; envScene.add(m); } const s = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, .5), viol); s.position.set(0, 7, -12); s.name = 'n'; envScene.add(s); }
  const envFor = k => envs[k] ||= (w => { envSky.set(w, 3); envScene.traverse(o => { if (o.name === 'n') o.visible = w.night > .3; }); return pm.fromScene(envScene, .02, .1, 100).texture; })(WEATHER[k]);
  const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -14, near: 1, far: 70 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -.0005; sun.shadow.normalBias = .035; sun.shadow.radius = 3; scene.add(sun, sun.target); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const drops = rainfall(U, small); scene.add(drops); const P = post(r, U, small), MR = mirror(r, U, .05, small), hideM = [], lampsOnly = [];
  root.traverse(o => { if (o.name === 'ground') hideM.push(o); }); hideM.push(drops, far); trees.children.forEach(o => { if (o.name === 'grass') hideM.push(o); });

  const soft = document.createElement('canvas'); soft.width = soft.height = 128; { const g = soft.getContext('2d'), h = g.createRadialGradient(64, 64, 0, 64, 64, 64); h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(.4, 'rgba(255,255,255,.35)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 128, 128); }
  const shades = [], LMAX = 6, dot = new THREE.CanvasTexture(soft), halo = (x, y, z, s, c, o) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, opacity: o, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.setScalar(s); scene.add(m); return m; };
  const shade = s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: dot, color: '#05030a', transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; shades.push(m); scene.add(m); return m; };
  POSTS.forEach(([x, z]) => lampsOnly.push(halo(x, 1.66, z, 1.5, '#ffb469', .5))); 
  /* tools: the real logos, floating over their stands */
  await document.fonts.load('700 40px "Anek"').catch(() => 0);
  const label = s => { const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 54px Anek, system-ui, sans-serif'; g.font = f; const w = Math.ceil(g.measureText(s).width) + 56; c.width = w; c.height = 88; g.fillStyle = '#0d0818e6'; g.beginPath(); g.roundRect(0, 0, w, 88, 44); g.fill(); g.font = f; g.fillStyle = '#f4ecff'; g.textBaseline = 'middle'; g.fillText(s, 28, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); m.userData.keep = 1; hideM.push(m); m.scale.set(.6 * w / 88, .6, 1); m.renderOrder = 6; scene.add(m); return m; };
  const tileG = new RoundedBoxGeometry(1.5, 1.5, .3, 5, .16), faceG = new THREE.PlaneGeometry(1.06, 1.06), tileM = real(new THREE.MeshPhysicalMaterial({ color: '#17131f', roughness: .32, metalness: .3, clearcoat: 1, clearcoatRoughness: .05 }), { dyn: 1, gloss: 1 }), logo = part('logo');
  const targets = [], tools = TOOLS.map(([id, name, x, z, stop], i) => { const g = new THREE.Group(); g.position.set(x, 1.6, z); scene.add(g);
    if (id === 'blender') { logo.position.set(.1, 0, 0); logo.scale.setScalar(1.22); g.add(logo); } else { { const q = new THREE.Mesh(tileG, tileM); q.castShadow = q.receiveShadow = true; g.add(q); } const t = new THREE.Texture(img[id]); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t, transparent: true }); for (const s of [1, -1]) { const f = new THREE.Mesh(faceG, m); f.position.z = .156 * s; if (s < 0) f.rotation.y = Math.PI; g.add(f); } }
    const pick = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 3, 12), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(x, 1.3, z); pick.userData = { stop, i }; scene.add(pick); targets.push(pick);
    const l = label(name); l.scale.multiplyScalar(.86); return { id, name, x, z, stop, g, l, up: 0 }; });
  const house = new THREE.Mesh(new THREE.BoxGeometry(11, 7, 6), new THREE.MeshBasicMaterial({ visible: false })); house.position.set(0, 3.4, -6); house.userData = { lab: 1 }; scene.add(house); targets.push(house);

  /* the car */
  const car = new THREE.Group(), wheel = part('wheel'), wheels = []; car.add(part('car'));
  for (const [x, z] of [[-.562, -.718], [.562, -.718], [-.566, .895], [.566, .895]]) { const p = new THREE.Group(), w = wheel.clone(), f = new THREE.Group(); p.position.set(x, .221, z); w.position.set(0, 0, 0); if (x > 0) f.rotation.y = Math.PI; f.add(w); p.add(f); car.add(p); wheels.push([p, w, z < 0, x > 0 ? -1 : 1]); }
  scene.add(car); const carShade = shade(2.5); carShade.scale.set(.72, 1.25, 1); carShade.material.opacity = .9; const S = { x: 0, z: 3.4, a: 0, v: 0, st: 0, vx: 0, vz: 0 };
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
    for (const [x, z, q] of blocks) { const dx = S.x - x, dz = S.z - z, d = Math.hypot(dx, dz), R = q + .8; if (d < R && d > .001) { S.x = x + dx / d * R; S.z = z + dz / d * R; S.v *= 1 - 2.5 * dt; } }
    if (wall(S)) S.v *= .9; const far = Math.hypot(S.x, S.z); if (far > 12.6) { S.x *= 12.6 / far; S.z *= 12.6 / far; }
    for (const c of crates) { const dx = c.x - S.x, dz = c.z - S.z, d = Math.hypot(dx, dz); if (d < 1.2 && d > .001) { c.x = S.x + dx / d * 1.2; c.z = S.z + dz / d * 1.2; c.vx = dx / d * Math.abs(S.v) * 1.15; c.vz = dz / d * Math.abs(S.v) * 1.15; c.va = (Math.random() - .5) * S.v; }
      c.x += c.vx * dt; c.z += c.vz * dt; c.a += c.va * dt; c.vx = damp(c.vx, 0, 2.6, dt); c.vz = damp(c.vz, 0, 2.6, dt); c.va = damp(c.va, 0, 2.6, dt); for (const [x, z, q] of blocks) { const ex = c.x - x, ez = c.z - z, e = Math.hypot(ex, ez), R = q + .42; if (e < R && e > .001) { c.x = x + ex / e * R; c.z = z + ez / e * R; c.vx *= -.4; c.vz *= -.4; } } if (c.z < -2.6 && Math.abs(c.x) < 6) { c.z = -2.6; c.vz *= -.4; } const f = Math.hypot(c.x, c.z); if (f > 12.8) { c.x *= 12.8 / f; c.z *= 12.8 / f; } }
    if (S.z < -2.3 && Math.abs(S.x) < 1.05 && !go && S.v > .4) onLab();
  };
  const place = (t, dt) => {
    car.position.set(S.x, .085, S.z); car.rotation.set(0, S.a, -S.st * S.v * .006); carShade.position.set(S.x, .1, S.z); carShade.rotation.z = S.a;
    wheels.forEach(([p, w, front, k]) => { if (front) p.rotation.y = S.st * .42; w.rotation.x -= k * S.v * dt / .221; }); U.uCar.value.set(S.x - Math.sin(S.a) * 1.2, .46, S.z - Math.cos(S.a) * 1.2); U.uNose.value.set(-Math.sin(S.a), -.085, -Math.cos(S.a)).normalize(); crates.forEach(c => { c.m.position.set(c.x, .06, c.z); c.m.rotation.y = c.a; c.s.position.set(c.x, .098, c.z); });
    tools.forEach((o, i) => { const on = i === near || hot === i; o.up = damp(o.up, on ? 1 : 0, 7, dt); o.g.position.y = 1.62 + .28 * o.up + (reduce ? 0 : .07 * Math.sin(t * 1.3 + i)); o.g.rotation.y = -o.x * .035 + (reduce ? 0 : .32 * Math.sin(t * .55 + i * 1.3)) * (1 - o.up); o.g.scale.setScalar(.92 + .14 * o.up); o.l.position.set(o.x, o.g.position.y + 1.16 + .1 * o.up, o.z); });
    const sx = S.x + (S.x > 0 ? -1.25 : 1.25), oy = 2.15 + (reduce ? 0 : .12 * Math.sin(t * 1.7)); op.x = damp(op.x, sx, 2.6, dt); op.z = damp(op.z, S.z + .2, 2.6, dt); op.y = oy; orb.mesh.position.copy(op); orbGlow.position.copy(op); orbName.visible = !go; orbName.position.set(op.x, op.y + .62, op.z); orb.k.value = .35 + .3 * Math.sin(t * 2.4);
    if (ping.visible) { ping.scale.multiplyScalar(1 + dt * 1.6); ping.material.opacity -= dt * 1.7; if (ping.material.opacity <= 0) ping.visible = false; }
  };
  const doors = [part('door0'), part('door1')].map(d => (scene.add(d), d)), cp = new V(), cl = new V(), gp = new V(), gl = new V(), fp = new V(), fl = new V(), dirV = new V(0, .56, 1).normalize();
  function resize() { vw = box.clientWidth; vh = box.clientHeight; wide = vw > 860; cam.aspect = vw / vh; first = true; }
  function frame(dt, t) {
    time.value = t; if (!go) drive(dt); place(t, dt);
    let n = -1; tools.forEach((o, i) => { if (Math.hypot(S.x - o.x, S.z - o.z) < 2.6) n = i; }); if (n !== near) { near = n; onNear(n < 0 ? null : { name: tools[n].name, stop: tools[n].stop }); }
    const th = Math.tan(cam.fov * Math.PI / 360), k = wide ? .14 : .6; ax = damp(ax, reduce ? 0 : mx, 3, dt); ay = damp(ay, reduce ? 0 : my, 3, dt);
    gl.set(S.x * k, 1.5, -.1 + (S.z - 2.4) * k * .7); const d = Math.max((wide ? 21 : 15.4) / (2 * th * cam.aspect * (wide ? .72 : 1)), (wide ? 11 : 12) / (2 * th * (wide ? .95 : .62))); gp.copy(gl).addScaledVector(dirV, d); gp.x += ax * d * .12; gp.y -= ay * d * .06;
    if (first) { fp.copy(gp); fl.copy(gl); first = false; } else { const q = 1 - Math.exp(-3 * dt); fp.lerp(gp, q); fl.lerp(gl, q); }
    /* going in: down to the door, then through it */
    const f = smooth(go / .72), g = smooth((go - .6) / .4); cp.copy(fp).lerp(new V(0, 2, 2.6), f); cl.copy(fl).lerp(new V(0, 1.95, -3.4), f); cp.z -= g * 5.2; cl.z -= g * 6;
    open = damp(open, go > .3 || (S.z < .2 && Math.abs(S.x) < 1.6) ? 1 : 0, 5, dt); doors[0].position.x = -1.06 * open; doors[1].position.x = 1.06 * open;
    const o = 1 - f; cam.setViewOffset(vw, vh, wide ? -vw * .15 * o : 0, (wide ? 0 : vh * .17) * o, vw, vh); cam.position.copy(cp); cam.lookAt(cl); cam.updateMatrixWorld(); draw(dt, t);
  }
  /* light, water and weather for this frame, then the picture itself */
  const OFF = new THREE.Color('#a59fb8'); let pr = 0, tick = 0, slow = 0, level = 1, ease = 0, calm = 0, lastT = 0, envK = '';
  const px = new THREE.Vector2(), mood = k => { W.set(k); envK = k; scene.environment = envFor(k); }, apply = t => { const w = W.now; U.uNight.value = w.lamp; U.uWet.value = w.wet; U.uRain.value = w.rain; U.uWind.value = w.wind; S0.set(w, t); scene.environmentIntensity = w.env; sun.color.copy(w.sun); sun.intensity = w.power; sun.position.copy(w.dir).multiplyScalar(34); baked.forEach(m => { m.lightMapIntensity = w.night * 3.14159 * LMAX * 1.15; }); shine.forEach(m => m.color.copy(OFF).lerp(m.userData.base, .25 + .75 * Math.min(1, w.lamp * 2.5)).multiplyScalar(.3 + m.userData.k * w.lamp)); lampsOnly.forEach(m => { m.material.opacity = .32 * w.lamp; }); drops.visible = w.rain > .02; shades.forEach(m => { m.material.opacity = .55 + .3 * w.night; }); };
  const lawn = trees.children.find(o => o.name === 'grass'), blades = lawn.count, set = v => { ease = v; far.visible = v < 3; lawn.count = v < 2 ? blades : blades * .55 | 0; const own = Math.min(1, Math.max(1, devicePixelRatio) / r.getPixelRatio()); level = v < 1 ? 1 : v < 5 ? own : own * .85; slow = 0; };
  function draw(dt, t) {
    W.tick(dt); apply(t); r.getDrawingBufferSize(px); const w = Math.round(px.x * level), h = Math.round(px.y * level); if (pr !== w * 10000 + h) { pr = w * 10000 + h; P.size(w, h); MR.size(w, h); }
    if (wire) { r.setRenderTarget(null); r.render(scene, cam); return; }
    if (tick++ % (ease > 1 ? 4 : 2) === 0) r.shadowMap.needsUpdate = true; if (W.now.wet > .02 && (ease < 2 || tick % 2)) { const lite = small || ease > 0; if (lite) hideM.push(trees); MR.render(scene, cam, cl, hideM); if (lite) hideM.pop(); } P.render(scene, cam, W.now, t);
    /* on a slow machine the extras go first (trees in the puddles, far trees, some grass); sharpness goes last and only a little */
    const now = performance.now(), ms = now - lastT; lastT = now; if (tick > 12 && ms < 2500 && !params.has('max')) { slow = damp(slow || ms, ms, 1.5, slow > 120 ? .2 : .03); if (tick % (slow > 120 ? 8 : 50) === 0) { if (slow > 30 && ease < 5) set(ease + 1); else if (slow < 15 && ease && ++calm > 12) { calm = 0; set(ease - 1); } } }
  }
  /* one switch shows the model the way Blender shows it: as a mesh */
  const wires = {}, bare = (o, on) => { if (o.userData.keep || !(o.isMesh || o.isSprite)) return; if (on) { o.userData.was ||= { m: o.material, v: o.visible }; if (o.isSprite || o.material.isShaderMaterial && o !== orb.mesh || o.material.blending === THREE.AdditiveBlending || o.material.visible === false) { if (o.material.visible !== false && !o.userData.keep) o.visible = false; return; } const c = '#' + (o.material.color?.getHexString() || 'a884ff'), g = o.material.map && !o.material.alphaTest ? '#6f55b8' : o.material.alphaTest ? '#3f7a4a' : c === '#000000' ? '#a884ff' : '#a884ff'; o.material = wires[g] ||= new THREE.MeshBasicMaterial({ color: g, wireframe: true }); } else if (o.userData.was) { o.material = o.userData.was.m; o.visible = o.userData.was.v; delete o.userData.was; } };
  function mesh(on) { if (wire === on) return; wire = on; scene.traverse(o => bare(o, on)); far.visible = !on && ease < 3; }
  mood(Object.keys(WEATHER).find(k => WEATHER[k] === W.want)); W.cut(envK);

  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), floor = new THREE.Plane(new V(0, 1, 0), 0), pt = new V();
  const hit = (x, y) => { at.set(x, y); ray.setFromCamera(at, cam); return ray.intersectObjects(targets, false)[0]?.object.userData; };
  return { frame, resize, mesh, scene, cam, state: S, mood, get weather() { return envK; }, get quality() { return [ease, level, far.visible, lawn.count, pr]; }, prep(k) { envFor(k); },
    set go(v) { go = v; }, get go() { return go; },
    reset() { S.x = 0; S.z = .6; S.a = Math.PI; S.v = S.st = S.vx = S.vz = 0; goal = null; keys.clear(); first = true; },
    move(x, y, px, py) { mx = px; my = py; const h = hit(x, y); hot = h && h.i !== undefined ? h.i : null; return !!h; },
    click(x, y) { const h = hit(x, y); if (h?.lab) return onLab(); if (h) return onTool(h.stop); if (ray.ray.intersectPlane(floor, pt) && Math.hypot(pt.x, pt.z) < 16) { goal = pt.clone(); stuck = 0; ping.position.set(pt.x, .13, pt.z); ping.scale.setScalar(1); ping.material.opacity = 1; ping.visible = true; } },
    key(c, down) { down ? keys.add(c) : keys.delete(c); }, clear() { keys.clear(); } };
}
