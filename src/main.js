import heroGlb from './hero.glb';
import { light } from './light.js'; import { hero } from './hero.js'; import { visit } from './visit.js';
const T = 'tex/';
const SRC = { moon: 'moon-atlas.jpg', steps: 'steps.webp', king: 'king.webp', reel: 'reel.webp', santa: 'santa.webp', chatgpt: 'icon_chatgpt.webp', claude: 'icon_claude.webp', flow: 'icon_gemini.webp', blender: 'icon_blender.webp', ae: 'icon_after-effects.webp', pr: 'icon_premiere-pro.webp', i_runway: 'icon_runway.webp', i_kling: 'icon_kling.webp', i_seedance: 'icon_seedance.webp', i_freepik: 'icon_freepik.webp', ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['sb' + i, `sb${i}.webp`])) };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const buf = u => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
const pack = (file, name) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = file + '?v=20270101a'; s.onload = () => ok(Uint8Array.from(atob(window[name]), c => c.charCodeAt(0)).buffer); s.onerror = no; document.head.append(s); });
const images = () => Promise.all(Object.entries(SRC).map(([k, v]) => new Promise(ok => { const i = new Image(); i.onload = () => ok([k, i]); i.onerror = () => ok([k, null]); i.src = T + v; }))).then(Object.fromEntries);
light();
hero($('#home'), buf(heroGlb), { me: T + 'me.webp', bg: T + 'room/hero.webp' }).catch(e => console.error(e));

visit({ el: $('#lab'), images, outside: () => pack('outside.js', 'OUTSIDE'), studio: () => pack('studio.js', 'STUDIO') });
