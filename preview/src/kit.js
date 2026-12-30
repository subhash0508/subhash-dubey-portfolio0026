import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// Blender (x, y, z) to three.js
export const B = (x, y, z) => new THREE.Vector3(x, z, -y);

const COL = {
  white: '#ffffff', ivory: '#ffffff', cobalt: '#1238ff', navy: '#0a0f24', tomato: '#1238ff', marigold: '#86a8ff', pink: '#ffffff', gold: '#ffffff', nameFace: '#dfe7ff', goldDeep: '#0b2cff',
  sky: '#4d7dff', ink: '#05070f', steel: '#c9d2e6', plat: '#0b1024', leaf: '#4d7dff', glow: '#6f98ff',
  skin: '#c98a5e', hair: '#0c0b0d', hood: '#14235c', string: '#ffffff', lip: '#a4564a', ew: '#ffffff', ep: '#1c100a', visor: '#05070f', g: '#ffffff', chrome: '#dfe8ff'
};
Object.assign(COL, { wall: '#0c1430', panel: '#141f49', light: '#dbe6ff', strip: '#2c5cff' });
const METAL = { steel: .3, chrome: .12 };
const GLOW = { goldDeep: '#0a1fd0' };
const MATTE = new Set(['hood', 'skin', 'hair', 'string', 'lip', 'plat', 'leaf']);
const FLAT = new Set(['glow', 'g', 'light', 'strip']);
const cache = {}, tex = {};
export function texture(src) {
  if (tex[src]) return tex[src];
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return tex[src] = t;
}
export function material(name, maps) {
  name = name.replace(/\.\d+$/, '');
  if (cache[name]) return cache[name];
  if (name.startsWith('img_')) {
    const t = texture(maps[name.slice(4)]); t.flipY = false;
    return cache[name] = new THREE.MeshBasicMaterial({ map: t, transparent: name.startsWith('img_icon'), toneMapped: false });
  }
  if (FLAT.has(name)) return cache[name] = new THREE.MeshBasicMaterial({ color: COL[name], toneMapped: false });
  if (name === 'glass') return cache[name] = new THREE.MeshPhysicalMaterial({ color: '#bcd0ff', transparent: true, opacity: .2, roughness: .04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const matte = MATTE.has(name);
  const metal = METAL[name];
  return cache[name] = new THREE.MeshPhysicalMaterial({
    name, envMapIntensity: name === 'plat' ? .3 : 1, color: COL[name] || '#f0f', roughness: metal || (name === 'plat' ? .28 : name === 'wall' || name === 'panel' ? .55 : matte ? .7 : .3), metalness: metal ? .82 : 0, emissive: new THREE.Color(GLOW[name] || '#000000'),
    clearcoat: matte ? 0 : name === 'wall' || name === 'panel' ? .25 : .8, clearcoatRoughness: .1, sheen: name === 'hood' ? .6 : 0, sheenColor: new THREE.Color('#7f8cff')
  });
}
function plain(g) { // de-quantise so geometry can be merged
  const o = new THREE.BufferGeometry(), src = g.index ? g.toNonIndexed() : g;
  for (const n of ['position', 'normal', 'uv']) {
    const a = src.getAttribute(n), k = n === 'uv' ? 2 : 3, f = new Float32Array(src.getAttribute('position').count * k);
    if (a) for (let i = 0; i < a.count; i++) { f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); if (k === 3) f[i * k + 2] = a.getZ(i); }
    o.setAttribute(n, new THREE.BufferAttribute(f, k));
  }
  return o;
}
export async function model(buf, maps, dynamic = []) {
  const { scene } = await new GLTFLoader().parseAsync(buf, '');
  const solo = []; // a moving part that is itself a mesh gets a group to live in
  scene.traverse(o => { if (o.isMesh && dynamic.some(d => o.name.startsWith(d))) solo.push(o); });
  for (const o of solo) { const g = new THREE.Group(); g.name = o.name; g.position.copy(o.position); g.quaternion.copy(o.quaternion); o.parent.add(g); g.add(o); o.name = 'part'; o.position.set(0, 0, 0); o.quaternion.identity(); }
  scene.updateMatrixWorld(true);
  const isDyn = o => { for (; o && o !== scene; o = o.parent) if (dynamic.some(d => o.name.startsWith(d))) return o; };
  const groups = new Map(), kill = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    const root = isDyn(o) || scene, key = root.uuid + o.material.name.replace(/\.\d+$/, '');
    if (!groups.has(key)) groups.set(key, { root, name: o.material.name, g: [] });
    const m = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld);
    groups.get(key).g.push(plain(o.geometry).applyMatrix4(m)); kill.push(o);
  });
  kill.forEach(o => o.removeFromParent());
  for (const { root, name, g } of groups.values()) {
    const m = new THREE.Mesh(mergeGeometries(g), material(name, maps));
    const img = name.startsWith('img_'); m.castShadow = !img && !/^(glass|light|strip|glow)/.test(name); m.receiveShadow = !img; root.add(m);
  }
  return scene;
}
export function stage(canvas, fov) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.6 : 1.8));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, .1, 80);
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .62;
  return { r, scene, cam };
}
export function sun(scene, pos, target, size, intensity = 2) {
  const l = new THREE.DirectionalLight('#fff1da', intensity); l.position.copy(pos); l.target.position.copy(target); l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 6; l.shadow.bias = -.0004; l.shadow.normalBias = .02;
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 50 }); scene.add(l, l.target); return l;
}
export function ground(scene, color, opacity, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ color, opacity })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m); return m;
}
// Runs a frame callback only while the element is on screen
export function whileVisible(el, fn) {
  let on = false, last = 0;
  const loop = now => { if (!on) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; fn(dt, now / 1000); requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !on) { on = true; last = performance.now(); requestAnimationFrame(loop); } on = v; }, { rootMargin: '80px' }).observe(el);
}
