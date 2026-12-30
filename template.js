/* A working lower third. The same idea as a MOGRT: a few safe controls, and the design holds together. */
{
  const $ = s => document.querySelector('#template ' + s), $$ = s => [...document.querySelectorAll('#template ' + s)], stage = $('.stage'), world = $('.world'), svg = $('.curve svg');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, LEN = 5, OUT = 4.2;
  const S = { depth: 0, tilt: 0, turn: 0, tx: 0, ty: 0, len: .9, a: [.16, .9], b: [.24, 1], time: 1.6, on: !still, pick: 'name' };
  const PRE = { Smooth: [.65, 0, .35, 1], Snappy: [.16, .9, .24, 1], Overshoot: [.3, 1.5, .5, 1], Linear: [.25, .25, .75, .75] };
  const START = { bar: .2, name: .42, role: .66, tag: .9 }, Z = { shot: 0, bar: 1.6, name: 2.8, role: 2.8, tag: 4 };
  const bez = (x, [x1, y1], [x2, y2]) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 18; i++) { t = (lo + hi) / 2; 3 * t * (1 - t) ** 2 * x1 + 3 * t * t * (1 - t) * x2 + t ** 3 < x ? lo = t : hi = t; } return 3 * t * (1 - t) ** 2 * y1 + 3 * t * t * (1 - t) * y2 + t ** 3; };
  const part = k => { const p = bez((S.time - START[k]) / S.len, S.a, S.b), o = bez((S.time - OUT + START[k] * .25) / .5, [.6, 0], [.9, .4]); return p * (1 - o); };
  const L = Object.fromEntries($$('[data-l]').map(e => [e.dataset.l, e]));
  function draw() {
    const p = { shot: 1, bar: part('bar'), name: part('name'), role: part('role'), tag: part('tag') };
    for (const k in L) {
      const z = (S.depth * (Z[k] - 2) * .15).toFixed(2), v = p[k];
      L[k].style.transform = `translateZ(${z}cqw)` + (k === 'bar' ? ` scaleX(${Math.max(0, v)})` : k === 'tag' ? ` scale(${Math.max(0, v)}) rotate(${(1 - v) * -90}deg)` : '');
      if (k === 'name' || k === 'role') L[k].firstElementChild.style.transform = `translateX(${((v - 1) * 103).toFixed(2)}%)`;
    }
    world.style.transform = `rotateX(${(S.tilt + S.tx).toFixed(2)}deg) rotateY(${(S.turn + S.ty).toFixed(2)}deg) scale(${1 - Math.min(.24, S.depth * .0014 + Math.abs(S.turn) * .002)})`;
    $('.head').style.left = S.time / LEN * 100 + '%'; $('.scrub').value = S.time;
  }
  function curve() {
    const X = v => 20 + v * 160, Y = v => 150 - v * 110;
    svg.innerHTML = `<path d="M20 150H180M20 40H180" class="g"/><path d="M${X(0)} ${Y(0)}L${X(S.a[0])} ${Y(S.a[1])}M${X(1)} ${Y(1)}L${X(S.b[0])} ${Y(S.b[1])}" class="h"/><path d="M${X(0)} ${Y(0)}C${X(S.a[0])} ${Y(S.a[1])} ${X(S.b[0])} ${Y(S.b[1])} ${X(1)} ${Y(1)}" class="c"/><rect x="15" y="145" width="10" height="10" transform="rotate(45 20 150)"/><rect x="175" y="35" width="10" height="10" transform="rotate(45 180 40)"/><circle cx="${X(S.a[0])}" cy="${Y(S.a[1])}" r="9"/><circle cx="${X(S.b[0])}" cy="${Y(S.b[1])}" r="9"/>`;
    const now = [...S.a, ...S.b].join(); $$('.pre button').forEach(b => b.setAttribute('aria-pressed', String(PRE[b.textContent].join() === now)));
  }
  const rows = () => $$('.row').forEach(r => { const k = r.dataset.k, a = START[k] ?? 0; r.querySelector('i').style.cssText = `left:${a / LEN * 100}%;right:0`; r.querySelectorAll('u').forEach((u, i) => { u.style.left = (a + (i ? S.len : 0)) / LEN * 100 + '%'; }); r.classList.toggle('sel', k === S.pick); L[k].classList.toggle('sel', k === S.pick); r.firstElementChild.setAttribute('aria-pressed', String(k === S.pick)); });
  const play = v => { S.on = v; $('.pp').setAttribute('aria-label', v ? 'Pause' : 'Play'); $('.pp').classList.toggle('on', v); };
  const replay = () => { S.time = 0; play(true); };
  const set = (k, v) => { S[k] = v; const i = $(`[data-c=${k}]`); if (i) i.value = v; if (k === 'len') rows(); draw(); };

  $$('[data-t]').forEach(i => i.addEventListener('input', () => { $(`[data-l=${i.dataset.t}] span`).textContent = i.value || '\u00a0'; if (S.time < 1.6 || S.time > 4) S.time = 1.9; draw(); }));
  $$('[data-c]').forEach(i => i.addEventListener('input', () => { S[i.dataset.c] = +i.value; if (i.dataset.c === 'len') { rows(); replay(); } draw(); }));
  $$('.tone button').forEach(b => b.addEventListener('click', () => { $$('.tone button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); stage.style.setProperty('--a', b.dataset.v); stage.style.setProperty('--on', b.dataset.on); }));
  $$('.pre button').forEach(b => b.addEventListener('click', () => { const v = PRE[b.textContent]; S.a = v.slice(0, 2); S.b = v.slice(2); curve(); replay(); }));
  $$('.row button').forEach(b => b.addEventListener('click', () => { S.pick = b.parentNode.dataset.k; rows(); }));
  $('.scrub').addEventListener('input', e => { play(false); S.time = +e.target.value; draw(); });
  $('.pp').addEventListener('click', () => play(!S.on));
  $$('.view button').forEach(b => b.addEventListener('click', () => { const flat = b.dataset.v === 'flat', from = [S.depth, S.tilt, S.turn], to = flat ? [0, 0, 0] : [70, 10, -36], t0 = performance.now(); if (S.time < 1.8 || S.time > 4) S.time = 1.9; play(false); $$('.view button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const f = t => { const p = still ? 1 : bez((t - t0) / 900, [.2, .8], [.2, 1]); ['depth', 'tilt', 'turn'].forEach((k, i) => set(k, from[i] + (to[i] - from[i]) * p)); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }));

  let grab = -1; const at = e => { const b = svg.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 200, (e.clientY - b.top) / b.height * 190]; };
  svg.addEventListener('pointerdown', e => { const [x, y] = at(e), d = [S.a, S.b].map(([a, b]) => Math.hypot(20 + a * 160 - x, 150 - b * 110 - y)); grab = d[0] < d[1] ? 0 : 1; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (grab < 0) return; const [x, y] = at(e), v = [Math.max(0, Math.min(1, (x - 20) / 160)), Math.max(-.2, Math.min(1.3, (150 - y) / 110))].map(n => +n.toFixed(2)); S[grab ? 'b' : 'a'] = v; curve(); });
  ['pointerup', 'pointercancel'].forEach(n => svg.addEventListener(n, () => { if (grab >= 0) { grab = -1; replay(); } }));
  let from = null; stage.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY, S.turn, S.tilt]; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => { if (from) { set('turn', Math.max(-60, Math.min(60, from[2] + (e.clientX - from[0]) * .2))); if (e.pointerType === 'mouse') set('tilt', Math.max(-40, Math.min(40, from[3] - (e.clientY - from[1]) * .2))); } else if (e.pointerType === 'mouse' && !still) { const b = stage.getBoundingClientRect(); S.ty = ((e.clientX - b.left) / b.width - .5) * 7; S.tx = (.5 - (e.clientY - b.top) / b.height) * 5; draw(); } });
  ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, () => { from = null; })); stage.addEventListener('pointerleave', () => { S.tx = S.ty = 0; draw(); });

  let seen = false, last = 0; new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) requestAnimationFrame(tick); }).observe(stage);
  function tick(t) { if (!seen) { last = 0; return; } requestAnimationFrame(tick); const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; if (S.on) { S.time = (S.time + dt) % LEN; draw(); } }
  play(S.on); curve(); rows(); draw();
}
