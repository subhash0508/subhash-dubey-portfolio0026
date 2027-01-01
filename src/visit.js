import * as THREE from 'three';
import { whileVisible, reduce, clamp } from './kit.js';
import { world } from './world.js';
import { lab } from './lab.js';
import { WEATHER } from './weather.js';

/* The AI Lab section: a small world outside, the studio inside, and the door between them. */
export function visit({ el, images, outside, studio }) {
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)], canvas = $('canvas'), box = $('.lab-view'), veil = $('.veil'), wait = $('.wait'), enterB = $('.enter'), meshB = $('.mesh'), how = $('.how');
  const steps = $$('.step'), nav = $$('.lab-nav button'), play = $('.play-all'), n = steps.length, touch = matchMedia('(pointer: coarse)').matches;
  let W, R, mode = 'out', auto = false, at = 0, dest = 0, t0 = 0, near = null, failed = false, ready = null, pending = false;
  how.textContent = touch ? 'Tap the ground to drive, or tap a tool to see it inside.' : 'Drive with W A S D, or click the ground. Click the lab or a tool to go in.';

  const show = i => { at = i; steps.forEach((s, k) => { const on = k === i && mode === 'in'; s.classList.toggle('on', on); s.inert = !on; }); nav.forEach((b, k) => { if (k === i) { b.setAttribute('aria-current', 'step'); const p = b.parentNode; p.scrollTo({ left: b.offsetLeft - p.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }); } else b.removeAttribute('aria-current'); }); };
  const setMode = m => { mode = m; el.dataset.mode = m; $('.outside').inert = m !== 'out'; for (const s of ['.lab-nav', '.play-all', '.leave']) $(s).inert = m !== 'in'; show(at); };
  const setAuto = v => { auto = v; play.setAttribute('aria-pressed', String(v)); play.querySelector('span').textContent = v ? 'Pause' : 'Play the process'; };
  const go = i => { show(i); R?.go(i); };
  const inside = () => { veil.style.opacity = 0; wait.textContent = ''; setMode('in'); R?.go(dest, true); show(dest); if (W) W.go = 0; canvas.style.cursor = ''; };
  const enter = (i = 0) => { if (mode !== 'out') return; dest = i; if (failed) { $('.lab-still').src = 'tex/room/still.webp'; el.classList.remove('live'); return inside(); } if (!W) { pending = true; wait.textContent = 'Jarvis is getting the lab ready'; return; } pending = false; wait.textContent = ''; W.mesh(false); meshB.setAttribute('aria-pressed', 'false'); setMode('moving'); t0 = 0; };
  const leave = () => { if (mode !== 'in') return; setAuto(false); if (W) W.reset(); setMode('out'); veil.style.transition = 'none'; veil.style.opacity = W ? 1 : 0; requestAnimationFrame(() => requestAnimationFrame(() => { veil.style.transition = 'opacity .7s'; veil.style.opacity = 0; })); if (document.activeElement === document.body) enterB.focus({ preventScroll: true }); };
  setMode('out');

  enterB.addEventListener('click', () => enter(near ? near.stop : 0)); $('.leave').addEventListener('click', leave);
  meshB.addEventListener('click', () => { const v = meshB.getAttribute('aria-pressed') !== 'true'; meshB.setAttribute('aria-pressed', String(v)); W?.mesh(v); });
  nav.forEach((b, i) => b.addEventListener('click', () => { setAuto(false); go(i); }));
  play.addEventListener('click', () => { setAuto(!auto); if (auto && (at === n - 1 || at < 1)) go(1); });
  document.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => { setAuto(true); if (mode === 'in') go(1); else enter(1); }));
  $$('[data-at]').forEach(b => b.addEventListener('click', () => R?.jump(+b.dataset.at)));
  const sound = $('[data-sound]'), film = steps.indexOf(sound.closest('.step')), from = +sound.dataset.sound;
  sound.addEventListener('click', () => { if (!R) return; const on = !R.loud; if (on && R.at < from) R.jump(from); setAuto(false); R.sound(on); });
  setInterval(() => { if (!R || mode !== 'in') return R?.loud && R.sound(false); const b = [...steps[at].querySelectorAll('[data-at]')], k = b.findLastIndex(q => R.at >= +q.dataset.at); b.forEach((q, i) => q.setAttribute('aria-pressed', String(i === k))); if (at === film) { sound.setAttribute('aria-pressed', String(R.loud)); sound.textContent = R.loud ? 'Turn sound off' : 'Play with sound'; } }, 300);

  /* the talk with Jarvis at the last stop, in step with the screens */
  const TALK = [[0, '“Jarvis, make a motion graphic in After Effects.”', ''], [2.2, '', '“On it. Watch the After Effects screen.”'], [14.6, '“Good. Now edit my showreel in Premiere Pro.”', ''], [16.6, '', '“Claude has the mouse. Watch it edit.”'], [36.6, '', '“Your showreel is ready.”']], [meB, jarB] = $$('.talk p'); let line = -1;
  setInterval(() => { if (!R || mode !== 'in' || at !== n - 1) { line = -1; return; } const k = TALK.findLastIndex(q => R.at >= q[0]); if (k === line) return; line = k; let me = '', ja = ''; TALK.slice(0, k + 1).forEach(([, a, b]) => { if (a) { me = a; ja = ''; } if (b) ja = b; }); meB.textContent = me; if (ja) jarB.textContent = ja; jarB.style.visibility = ja ? '' : 'hidden'; }, 200);

  /* pointer, touch and keys */
  const xy = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; }; let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('pointerup', e => { if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null; const p = xy(e);
    if (Math.hypot(dx, dy) > 9) { if (mode === 'in' && e.pointerType === 'touch' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.6) { setAuto(false); go(clamp(at + (dx < 0 ? 1 : -1), 0, n - 1)); } return; }
    if (mode === 'out') W?.click(...p); else if (mode === 'in' && R) { const i = R.hit(...p); if (i >= 0) { setAuto(false); go(i); } } });
  canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const p = xy(e); let on = false; if (mode === 'out' && W) on = W.move(...p, p[0] / 2, -p[1] / 2); else if (mode === 'in' && R) { R.move(p[0] / 2, -p[1] / 2); on = R.hit(...p) >= 0; } canvas.style.cursor = on ? 'pointer' : ''; }, { passive: true });
  const seen = () => { const b = el.getBoundingClientRect(); return b.top < innerHeight * .35 && b.bottom > innerHeight * .65; };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), mine = e.target === canvas;
    if (mode === 'in' && mine && (k === 'arrowleft' || k === 'arrowright')) { e.preventDefault(); setAuto(false); return go(clamp(at + (k === 'arrowright' ? 1 : -1), 0, n - 1)); }
    if (mode === 'in' && k === 'escape' && seen()) return leave();
    if (mode !== 'out' || !W || !seen()) return; if (mine && k === 'enter') return enter(near ? near.stop : 0);
    if (/^[wasd]$/.test(k) || (mine && k.startsWith('arrow'))) { e.preventDefault(); W.key(k, true); } });
  addEventListener('keyup', e => W?.key(e.key.toLowerCase(), false)); addEventListener('blur', () => W?.clear());

  /* four kinds of weather, one tap each */
  const sky = document.createElement('div'); sky.className = 'skies'; sky.setAttribute('role', 'group'); sky.setAttribute('aria-label', 'Weather outside the lab'); const css = document.createElement('style'); css.textContent = '.skies{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}.skies button{font:inherit;font-size:16px;font-weight:600;line-height:1;min-height:44px;padding:0 16px;border:0;border-radius:22px;cursor:pointer;color:#fff;background:#0d0818b3;box-shadow:inset 0 0 0 1.5px #ffffff59;transition:background .2s,color .2s}.skies button:hover{box-shadow:inset 0 0 0 2px #fff}.skies button[aria-pressed=true]{background:#fff;color:#0d0818;box-shadow:none}#lab .outside .by{font-size:13px;line-height:1.4;color:#a79fbd}.by a{color:inherit}@media(max-width:860px){.skies button{padding:0 13px;font-size:15px}}'; document.head.append(css);
  const mark = k => sky.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sky === k)));
  for (const k in WEATHER) { const b = document.createElement('button'); b.type = 'button'; b.dataset.sky = k; b.textContent = WEATHER[k].name; b.addEventListener('click', () => { if (!W) return; W.mood(k); mark(k); }); sky.append(b); } how.before(sky); const by = document.createElement('p'); by.className = 'by'; by.innerHTML = 'Car: <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept">Car Concept</a> by Eric Chadwick, DGG, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, adapted'; how.after(by); mark('rain');
  const start = async () => {
    const small = (touch && Math.min(screen.width, screen.height) < 861) || (navigator.deviceMemory || 8) < 4, r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(Math.max(devicePixelRatio, small ? 1 : 1.4), 2)); r.setClearColor('#07050d'); const ctx = { r, box, small }, img = images();
    const near_ = v => { near = v; enterB.textContent = v ? `See ${v.name} inside` : 'Enter the lab'; };
    W = await world(ctx, await outside(), await img, { onNear: near_, onLab: () => enter(0), onTool: enter });
    mark(W.weather); const size = () => { r.setSize(box.clientWidth, box.clientHeight, false); W.resize(); R?.resize(); }; new ResizeObserver(size).observe(box); size();
    ready = studio().then(async b => { R = await lab(ctx, b, await img, { onEnd: i => { if (!auto || mode !== 'in') return; if (i < n - 1) go(i + 1); else setAuto(false); } }); }).catch(x => { console.error(x); failed = true; });
    el.classList.add('live'); if (pending) enter(dest); window.__lab = { get W() { return W; }, get R() { return R; }, get mode() { return mode; }, ready };
    whileVisible(el, (dt, t) => {
      if (mode === 'in' && R) return R.frame(dt, t);
      if (mode === 'moving') { t0 += dt / (reduce ? .3 : 2.3); const stop = R || failed ? 1 : .7; if (t0 > stop) t0 = stop; if (!R && !failed && t0 === stop) wait.textContent = 'Jarvis is opening the door'; W.go = reduce ? 0 : t0; veil.style.transition = 'none'; veil.style.opacity = clamp((t0 - .74) / .24);
        if (t0 >= 1) { inside(); if (R) { R.frame(.001, t); veil.style.opacity = 1; requestAnimationFrame(() => { veil.style.transition = 'opacity .8s'; veil.style.opacity = 0; }); } else { $('.lab-still').src = 'tex/room/still.webp'; el.classList.remove('live'); } return; } }
      W.frame(dt, t);
    });
  };
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start().catch(x => { console.error(x); failed = true; W = null; el.classList.remove('live'); if (pending) enter(dest); }); } }, { rootMargin: '1200px' }).observe(el);
}
