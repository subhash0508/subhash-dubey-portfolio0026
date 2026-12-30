{
  const $ = s => document.querySelector(s), ring = $('.ring'), tabs = $('.tabs'), h = $('.info h3'), p = $('.info p'), w = $('.with'), play = $('.play');
  const yt = u => (u.match(/(?:v=|shorts\/|youtu\.be\/)([\w-]{11})/) || [])[1];
  const own = [{ title: 'Beyond the Field', description: 'On-air package for the daily sports show at Dainik Bhaskar English: logo, openers, lower thirds and transition.', discipline: 'Motion & VFX', thumb: 'assets/images/beyond-the-field-branding.webp', video: 'assets/videos/beyond-the-field.mp4', tall: true }];
  const all = [...(window.PROJECTS || []).filter(x => x.video && !String(x.title).startsWith('[')).map(x => ({ ...x, thumb: x.thumbnail || (yt(x.video) && `https://i.ytimg.com/vi/${yt(x.video)}/hqdefault.jpg`), video: /^https?:/.test(x.video) ? x.video : x.video })), ...own]
    .sort((a, b) => (/^https/.test(a.video) ? 1 : 0) - (/^https/.test(b.video) ? 1 : 0));
  let list = all, cur = 0, els = [];
  const stop = () => els.forEach(e => { e.querySelector('video,iframe')?.remove(); e.classList.remove('tall'); });
  const mod = (a, n) => ((a % n) + n) % n;
  function place() {
    els.forEach((e, i) => {
      let d = mod(i - cur, els.length); if (d > els.length / 2) d -= els.length; const a = Math.abs(d), s = Math.sign(d);
      e.style.transform = `translate(-50%,-50%) translateX(${s * (a ? 56 + (a - 1) * 24 : 0)}%) translateZ(${-a * 240}px) rotateY(${-s * Math.min(a, 1) * 44}deg)`;
      e.style.zIndex = 20 - a; e.style.opacity = a > 3 ? 0 : 1; e.style.pointerEvents = a > 3 ? 'none' : ''; e.style.filter = a ? `brightness(${1 - a * .16})` : '';
    });
    const x = list[cur]; h.textContent = x.title; p.textContent = x.description || x.role || ''; w.textContent = x.tools?.length ? 'Made with ' + x.tools.join(', ') : ''; play.textContent = /^https/.test(x.video) ? 'Watch' : 'Play';
  }
  const go = d => { stop(); cur = mod(cur + d, els.length); place(); };
  function start() {
    const x = list[cur], e = els[cur], id = yt(x.video); stop();
    if (id && self !== top) { const a = document.createElement('a'); a.href = x.video; a.target = '_blank'; a.rel = 'noopener'; a.click(); return; }
    const v = document.createElement(id ? 'iframe' : 'video');
    if (id) { v.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`; v.allow = 'autoplay; fullscreen'; v.title = x.title; } else { v.src = x.video; v.controls = v.playsInline = true; e.classList.toggle('tall', !!x.tall); }
    e.append(v); v.play?.().catch(() => {});
  }
  function build(g) {
    list = g ? all.filter(x => x.discipline === g) : all; cur = g ? 0 : Math.max(0, all.findIndex(x => x.title === 'Movie Title Animation')); ring.replaceChildren();
    els = list.map((x, i) => { const f = document.createElement('figure'); f.className = 'it'; const b = document.createElement('b'); b.textContent = x.title; f.append(b); if (x.thumb) { const m = new Image(); m.alt = ''; m.src = x.thumb; m.draggable = false; m.onerror = () => m.remove(); f.append(m); } f.addEventListener('click', () => { if (moved) return; if (i === cur) { if (!f.querySelector('video,iframe')) start(); } else { stop(); cur = i; place(); } }); ring.append(f); return f; }); place();
  }
  let sx = null, moved = false;
  ring.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; }); addEventListener('pointerup', e => { if (sx === null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 45) { moved = true; go(d < 0 ? 1 : -1); setTimeout(() => { moved = false; }, 50); } });
  ring.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'Enter') start(); });
  document.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => go(+b.dataset.d))); play.addEventListener('click', start);
  ['', ...new Set(all.map(x => x.discipline).filter(Boolean))].forEach((g, i) => { const b = document.createElement('button'); b.textContent = g || 'All'; b.setAttribute('aria-pressed', String(!i)); b.onclick = () => { [...tabs.children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); build(g); }; tabs.append(b); });
  build('');
}
