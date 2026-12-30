/* Live app screens for the studio. Every screen is a small timeline: draw(t) paints the state at t seconds. */
import { clamp, smooth } from './kit.js';
const W = 960, H = 540, SANS = '"Anek Latin", system-ui, sans-serif', MONO = 'ui-monospace, Menlo, Consolas, monospace';
const seg = (t, a, b) => clamp((t - a) / (b - a)), ease = (t, a, b) => smooth(seg(t, a, b)), mix = (a, b, f) => a + (b - a) * f;

const SCRIPT = [['Script', 'A lander falls silently toward the grey plain. Four engines fire. Dust races outward. Then, stillness.'], ['Characters', 'The lander: four silver legs, violet body. The narrator: calm, close, never rushed.']];
const SHOT = [
  ['Shot', '03 of 06, the touchdown. Eight seconds, 16:9, 24 fps.'],
  ['Subject', 'A white and violet four-legged lander descends the last 20 metres and settles, each leg taking weight in turn.'],
  ['Camera', 'Low angle, 28 mm. Start wide, push in slowly, stop as the feet meet the ground. Slight handheld drift.'],
  ['Light', 'One hard sun from the left at 12 degrees. Black sky, no fill, long sharp shadows.'],
  ['Motion', 'Dust streams outward in flat sheets, never billowing: there is no air. It drops when the engines cut.'],
  ['Look', 'Real lunar footage, fine grain, neutral greys, violet rim on metal.'],
  ['Avoid', 'Clouds, stars flickering, text, extra legs, camera shake.']];
const BOUNCE = ['amp = .1; freq = 2.0; decay = 4.0;', 'n = numKeys ? nearestKey(time).index : 0;', 't = n ? time - key(n).time : 0;', 'v = velocityAtTime(key(n).time - .001);', 'value + v * amp * Math.sin(freq * t * 2 * Math.PI)', '  / Math.exp(decay * t);'];
const JSX = ['var comp = app.project.activeItem;', 'app.beginUndoGroup("Lower third");', 'var bar = comp.layers.addShape();', 'var name = comp.layers.addText("Touchdown");', 'var role = comp.layers.addText("Shot 03");', 'bar.property("Scale").expression = spring;', 'name.property("Position").expression = slide;', 'role.property("Opacity").expression = fade;', 'app.endUndoGroup();'];
const PANEL = ['// SD Tools panel for After Effects', '(function (root) {', '  var win = root instanceof Panel ? root', '    : new Window("palette", "SD Tools");', '  var go = win.add("button", undefined, "Build lower third");', '  var ex = win.add("button", undefined, "Export MOGRT");', '  go.onClick = function () { buildLowerThird(); };', '  ex.onClick = function () {', '    var c = app.project.activeItem;', '    c.exportAsMotionGraphicsTemplate(true, folder);', '  };', '  win.layout.layout(true);', '})(this);'];

export function makeScreens(img, scale = 1.5) {
  const S = {};
  const screen = (name, len, draw, focus) => { const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; const g = c.getContext('2d'); S[name] = { canvas: c, len, focus: focus || (() => [.5, .5]), mode: 'main', paint(t) { g.setTransform(scale, 0, 0, scale, 0, 0); g.globalAlpha = 1; draw(kit(g), t, S[name].mode); } }; };

  function kit(g) {
    const k = {
      g, box(x, y, w, h, c, r = 0, line) { g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = 1.2; g.stroke(); } },
      text(s, x, y, z = 17, c = '#fff', wt = 500, f = SANS, al = 'left') { g.font = `${wt} ${z}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); return g.measureText(s).width; },
      width(s, z, wt = 500, f = SANS) { g.font = `${wt} ${z}px ${f}`; return g.measureText(s).width; },
      wrap(s, w, z, wt = 500, f = SANS) { g.font = `${wt} ${z}px ${f}`; const out = []; let l = ''; for (const q of s.split(' ')) { const n = l ? l + ' ' + q : q; if (g.measureText(n).width > w && l) { out.push(l); l = q; } else l = n; } out.push(l); return out; },
      para(s, x, y, w, z, c, n = 1e9, lh = 1.45, wt = 500) { let left = n, yy = y, end = [x, y]; for (const l of k.wrap(s, w, z, wt)) { if (left <= 0) break; const q = l.slice(0, left); const m = k.text(q, x, yy, z, c, wt); end = [x + m + 2, yy]; left -= l.length + 1; yy += z * lh; } return { y: yy, end }; },
      caret(x, y, z, t, c = '#fff') { if (t % 1 < .6) k.box(x, y - z * .85, 2, z * 1.1, c); },
      clip(x, y, w, h, r, fn) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); fn(); g.restore(); },
      pic(i, x, y, w, h, r = 0) { if (i && i.width) k.clip(x, y, w, h, r, () => { const s = Math.max(w / i.width, h / i.height); g.drawImage(i, x + (w - i.width * s) / 2, y + (h - i.height * s) / 2, i.width * s, i.height * s); }); },
      icon(n, x, y, s) { const i = img[n]; if (i && i.width) g.drawImage(i, x, y, s, s); },
      moon(f, x, y, w, h, r = 0) { const a = img.moon; if (!a || !a.width) return; f = ((f % 24) + 24) % 24; k.clip(x, y, w, h, r, () => { const cw = a.width / 6, ch = a.height / 4, d = n => { n %= 24; const s = Math.max(w / cw, h / ch); g.drawImage(a, n % 6 * cw, Math.floor(n / 6) * ch, cw, ch, x + (w - cw * s) / 2, y + (h - ch * s) / 2, cw * s, ch * s); }; const i = Math.floor(f); g.save(); d(i); if (i < 23) { g.globalAlpha *= f - i; d(i + 1); } g.restore(); }); },
      cursor(x, y, press = 0) { g.save(); g.translate(x, y); const s = 1.35 - .25 * press; g.scale(s, s); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 16); g.lineTo(4, 12.6); g.lineTo(6.6, 18.5); g.lineTo(9.2, 17.4); g.lineTo(6.6, 11.6); g.lineTo(11.6, 11.4); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#08050f'; g.lineWidth = 1.2; g.fill(); g.stroke(); g.restore(); if (press > .02 && press < .98) { g.beginPath(); g.arc(x, y, 6 + 20 * press, 0, 7); g.strokeStyle = `rgba(140,175,255,${1 - press})`; g.lineWidth = 2.5; g.stroke(); } },
      code(L, x, y, z, n, lh = 1.55, t = 0) { let left = n, end = null; L.forEach((l, i) => { if (left <= 0) return; const s = l.slice(0, left), yy = y + i * z * lh; let xx = x; g.font = `500 ${z}px ${MONO}`; for (const m of s.matchAll(/(\/\/.*$)|("[^"]*"?)|\b(var|new|function|this|instanceof|true|undefined)\b|(\d*\.?\d+)|([A-Za-z_]+(?=\())|([^"\/A-Za-z_\d]+|[A-Za-z_]+|\/)/g)) { g.fillStyle = m[1] ? '#877ca8' : m[2] ? '#9fe0c0' : m[3] ? '#ac8fff' : m[4] ? '#ffd9a0' : m[5] ? '#d7c9ff' : '#eae6f7'; g.textAlign = 'left'; g.fillText(m[0], xx, yy); xx += g.measureText(m[0]).width; } end = [xx, yy]; left -= l.length; }); if (end && left <= 0) k.caret(end[0] + 1, end[1], z, t); return left <= 0; }
    }; return k;
  }
  const len = L => L.reduce((a, l) => a + l.length, 0);
  /* cursor path: [time, x, y, click?] */
  const hand = (k, t, P) => { if (t < P[0][0] - .4 || t > P[P.length - 1][0] + 1.2) return; let i = 0; while (i < P.length - 1 && t > P[i + 1][0]) i++; const a = P[i], b = P[Math.min(i + 1, P.length - 1)], f = b === a ? 1 : ease(t, Math.max(a[0] + .25, b[0] - .9), b[0]); k.cursor(mix(a[1], b[1], f), mix(a[2], b[2], f), P.reduce((p, q) => q[3] && t > q[0] && t < q[0] + .45 ? (t - q[0]) / .45 : p, 0)); };

  /* ---------- ChatGPT ---------- */
  screen('chatgpt', 15, (k, t) => {
    k.box(0, 0, W, H, '#1e1c24'); k.box(0, 0, 196, H, '#16141b'); k.icon('chatgpt', 18, 16, 28); k.text('ChatGPT', 54, 37, 19, '#fff', 650);
    k.box(12, 62, 172, 38, '#282532', 9); k.text('Moon explainer', 24, 87, 16, '#fff', 600); ['Launch package ideas', 'Map animation script', 'Title card concepts', 'Interview hooks'].forEach((s, i) => k.text(s, 24, 130 + i * 36, 15.5, '#a19ab5'));
    const X = 236, CW = 684, ask = 'Write a 30 second explainer: how a lander touches down on the Moon. Give me the script, characters, storyboard and shot prompts.';
    const sent = t > 3.2, st = t - 3.9, scroll = 218 * ease(t, 7.4, 8.6) + 150 * ease(t, 11, 12);
    k.clip(196, 0, W - 196, 452, 0, () => {
      let y = 40 - scroll;
      if (sent) { const L = k.wrap(ask, 470, 17); k.box(X + CW - 506, y - 14, 506, L.length * 25 + 22, '#2f2b3b', 18); L.forEach((l, i) => k.text(l, X + CW - 488, y + 12 + i * 25, 17, '#fff')); y += L.length * 25 + 46; }
      if (st > 0) {
        let n = st * 78; for (const [h, p] of SCRIPT) { if (n <= 0) break; k.text(h.slice(0, n), X, y, 21, '#fff', 700); n -= h.length; if (n > 0) { const r = k.para(p, X, y + 29, CW, 17.5, '#e3dfee', n); y = r.y + 24; n -= p.length; } }
        if (t > 7.2) { k.text('Storyboard', X, y, 21, '#fff', 700); y += 16; for (let i = 0; i < 6; i++) { const f = ease(t, 7.6 + i * .42, 8.3 + i * .42), x = X + (i % 3) * 230, yy = y + Math.floor(i / 3) * 152; k.box(x, yy, 218, 123, '#2a2636', 10); k.g.globalAlpha = f; k.pic(img['sb' + i], x, yy, 218, 123, 10); k.g.globalAlpha = 1; k.text(['Orbit', 'Descent', 'Engines on', 'Dust', 'Touchdown', 'Stillness'][i], x + 2, yy + 142, 15, '#b5aec9', 600); } y += 332; }
        if (t > 11.2) { k.text('Shot prompts', X, y, 21, '#fff', 700); const r = k.para('Shot 03, touchdown: low angle on a four-legged lander, engines on, dust racing outward in flat sheets, hard sun from the left.', X, y + 30, CW, 17.5, '#e3dfee', (t - 11.4) * 85); if (t < 13.2) k.caret(...r.end, 17, 0); }
      }
    });
    k.box(X - 8, 462, CW + 16, 58, '#2e2a3a', 26); if (!sent) { const r = k.para(ask, X + 16, 486, CW - 70, 16, '#fff', t * 48, 1.3); k.caret(...r.end, 16, t % .5); } else k.text('Ask anything', X + 16, 497, 17, '#8e87a5');
    k.g.beginPath(); k.g.arc(X + CW - 20, 491, 18, 0, 7); k.g.fillStyle = sent && st < 8.5 ? '#524b68' : '#fff'; k.g.fill(); k.g.strokeStyle = '#16141b'; k.g.lineWidth = 2.6; k.g.beginPath(); k.g.moveTo(X + CW - 20, 499); k.g.lineTo(X + CW - 20, 483); k.g.moveTo(X + CW - 27, 490); k.g.lineTo(X + CW - 20, 483); k.g.lineTo(X + CW - 13, 490); k.g.stroke();
  }, t => t < 3.2 ? [.5, .85] : t < 7.4 ? [.52, .4] : [.52, .5]);

  /* ---------- Claude ---------- */
  screen('claude', 15, (k, t, mode) => {
    k.box(0, 0, W, H, '#23202a');
    const top = s => { k.icon('claude', 22, 15, 27); k.text(s, 58, 36, 19, '#fff', 650); k.box(0, 54, W, 1, '#393446'); };
    if (mode === 'panel') {
      top('Claude'); const ask = 'Write an After Effects panel that builds my lower third and exports a MOGRT.'; k.box(268, 70, 664, 42, '#34303f', 14); k.text(ask, 288, 97, 16, '#fff');
      k.box(28, 126, 904, 396, '#120f19', 14, '#3a344a'); k.text('SD_Tools.jsx', 48, 154, 17, '#baaedc', 650); k.box(28, 168, 904, 1, '#302a40');
      const done = k.code(PANEL, 48, 196, 17, Math.max(0, (t - .6) * 88), 1.47, t); if (done && t > 6) { const f = ease(t, 6, 6.5); k.g.globalAlpha = f; k.box(640, 464, 270, 42, '#5f1fff', 12); k.text('Installed in After Effects', 775, 491, 17, '#fff', 650, SANS, 'center'); k.g.globalAlpha = 1; } return;
    }
    if (mode === 'auto') {
      top('Claude, project agent'); k.text('Build the Moon explainer and hand me the final cut.', 32, 92, 19, '#fff', 600);
      ['Script and storyboard', 'Shot prompts', 'Generate six shots', 'After Effects: titles and MOGRT', 'Premiere: assemble, grade, export'].forEach((s, i) => { const a = .6 + i * 2, f = seg(t, a, a + 1.9), y = 140 + i * 72; k.box(28, y - 22, 904, 58, f > 0 && f < 1 ? '#352b50' : '#2b2734', 12); k.g.beginPath(); k.g.arc(60, y + 7, 13, 0, 7); k.g.fillStyle = f >= 1 ? '#723dff' : '#403a52'; k.g.fill(); if (f >= 1) { k.g.strokeStyle = '#fff'; k.g.lineWidth = 3; k.g.beginPath(); k.g.moveTo(54, y + 7); k.g.lineTo(58.5, y + 12); k.g.lineTo(67, y + 2); k.g.stroke(); } k.text(s, 90, y + 13, 20, f > 0 ? '#fff' : '#968fac', 600); k.box(660, y + 3, 240, 8, '#403a52', 4); k.box(660, y + 3, 240 * f, 8, '#895dff', 4); }); return;
    }
    top('Claude'); const n = Math.max(0, (t - 1.2) * 74), total = SHOT.reduce((a, [h, p]) => a + h.length + p.length, 0), sent = ease(t, 12.6, 13.4);
    const ask = 'Turn the storyboard into one detailed video prompt for Google Flow.'; k.box(340, 68, 592, 42, '#34303f', 14); k.text(ask.slice(0, t * 80), 360, 95, 16.5, '#fff');
    const scroll = 0;
    k.clip(0, 116, W, 366, 0, () => { let y = 146 - scroll, left = n, end; for (const [h, p] of SHOT) { if (left <= 0) break; k.text(h.slice(0, left), 32, y, 18, '#b79dff', 700); left -= h.length; if (left > 0) { const r = k.para(p, 132, y, 780, 18, '#f1eef8', left, 1.42); end = r.end; y = r.y + 13; left -= p.length; } } if (end && n < total) k.caret(...end, 18, 0); });
    k.box(0, 482, W, 58, '#1c1922'); const on = n >= total; k.box(702, 491, 230, 40, on ? '#5f1fff' : '#393449', 12); k.text(sent > .5 ? 'Sent to Google Flow' : 'Send to Google Flow', 817, 517, 17, on ? '#fff' : '#a19ab7', 650, SANS, 'center'); k.text(on ? 'Prompt ready' : 'Writing the shot prompt', 32, 517, 17, '#b5aeca', 600);
    if (sent > 0 && sent < 1) { k.g.globalAlpha = 1 - sent * .4; k.box(mix(702, 990, sent), mix(491, 230, sent), 220, 44, '#895dff', 22); k.text('Shot 03 prompt', mix(812, 1100, sent), mix(519, 258, sent), 18, '#fff', 700, SANS, 'center'); k.g.globalAlpha = 1; }
    hand(k, t, [[11.6, 620, 420], [12.5, 820, 512, 1]]);
  }, (t, m) => m === 'panel' ? [.36, .6] : t < 1.2 ? [.68, .2] : t < 11.4 ? [.42, .5] : [.72, .82]);

  /* ---------- Google Flow ---------- */
  screen('flow', 15, (k, t, mode) => {
    k.box(0, 0, W, H, '#0f0c18'); k.icon('flow', 20, 14, 28); k.text('Flow', 56, 36, 20, '#fff', 700); k.text('Moon explainer', 112, 36, 17, '#a098ba'); k.box(818, 12, 120, 34, '#201a30', 10); k.text('Veo, 16:9', 878, 35, 16, '#e5dbff', 600, SANS, 'center');
    const A = mode === 'auto', gen = A ? t + 3 : t, p = seg(gen, 4.6, 8.4), play = gen > 8.6, big = ease(gen, 8.5, 9.3);
    const cells = [0, 1, 2, 3].map(i => [24 + (i % 2) * 462, 62 + Math.floor(i / 2) * 176, 450, 166]);
    cells.forEach(([x, y, w, h], i) => { if (i === 0) return; const f = ease(p, .1 + i * .15, .7 + i * .1); k.box(x, y, w, h, '#1a152a', 12); if (gen > 4.5) { k.g.save(); k.g.globalAlpha = f * (1 - big); k.moon(gen * 5 + i * 5, x, y, w, h, 12); k.g.restore(); if (p < 1) k.text(Math.round(clamp(p * 1.1 - i * .05) * 100) + '%', x + w / 2, y + h / 2 + 8, 22, '#fff', 700, SANS, 'center'); } });
    { const [x, y, w, h] = cells[0], X = mix(x, 132, big), Y = mix(y, 60, big), ww = mix(w, 696, big), hh = mix(h, 342, big); if (big > 0) { k.g.globalAlpha = big; k.box(0, 54, W, 354, '#0f0c18'); k.g.globalAlpha = 1; } k.box(X, Y, ww, hh, '#1a152a', 12); if (gen > 4.5) { k.g.save(); k.g.globalAlpha = ease(p, 0, .75); k.moon(play ? (gen - 8.6) * 4.2 : gen * 5, X, Y, ww, hh, 12); k.g.restore(); if (p < 1) { k.text(Math.round(p * 100) + '%', X + ww / 2, Y + hh / 2 + 8, 24, '#fff', 700, SANS, 'center'); k.box(X + 60, Y + hh - 26, ww - 120, 6, '#ffffff33', 3); k.box(X + 60, Y + hh - 26, (ww - 120) * p, 6, '#9f7dff', 3); } } if (play) { const q = ((gen - 8.6) * 4.2 / 24) % 1; k.box(X + 18, Y + hh - 20, ww - 36, 5, '#ffffff44', 3); k.box(X + 18, Y + hh - 20, (ww - 36) * q, 5, '#fff', 3); } }
    if (big > 0) { k.g.globalAlpha = big; k.text('Other takes of the same shot', 24, 440, 16, '#a098ba', 600);[['i_runway', 'Runway'], ['i_seedance', 'Seedance'], ['i_kling', 'Kling'], ['i_freepik', 'Freepik']].forEach(([i, n], j) => { const x = 24 + j * 172, f = ease(gen, 9.8 + j * .5, 10.5 + j * .5); k.g.globalAlpha = big * f; k.box(x, 454, 162, 66, '#1a152a', 12); k.moon(gen * 4 + j * 6, x + 6, 460, 76, 54, 8); k.icon(i, x + 90, 463, 24); k.text(n, x + 90, 510, 15.5, '#fff', 600); }); k.g.globalAlpha = big; k.box(728, 454, 208, 66, gen > 12.6 ? '#5f1fff' : '#292042', 12); k.text(gen > 12.6 ? 'Added to the edit' : 'Add to the edit', 832, 493, 17, '#fff', 650, SANS, 'center'); k.g.globalAlpha = 1; }
    if (big < 1) { k.g.globalAlpha = 1 - big; k.box(24, 424, 912, 98, '#201a32', 18, '#3e335f'); const full = SHOT.slice(0, 3).map(s => s.join(': ')).join(' '), f = ease(gen, .4, 1.1); if (gen < 1.3) { k.g.globalAlpha = 1; k.box(mix(-240, 44, f), mix(300, 446, f), 220, 44, '#895dff', 22); k.text('Shot 03 prompt', mix(-130, 154, f), mix(328, 474, f), 18, '#fff', 700, SANS, 'center'); } else { k.clip(24, 424, 750, 98, 0, () => { const r = k.para(full, 46, 452, 706, 16.5, '#efeaff', (gen - 1.3) * 150, 1.36); }); } k.box(790, 450, 126, 46, gen > 4.4 ? '#3e335f' : '#5f1fff', 14); k.text(gen > 4.4 ? 'Generating' : 'Generate', 853, 479, 17, '#fff', 650, SANS, 'center'); k.g.globalAlpha = 1; }
    if (!A) hand(k, t, [[3.2, 640, 330], [4.2, 855, 474, 1], [5.4, 700, 300]]); if (!A) hand(k, t, [[11.6, 700, 400], [12.5, 836, 490, 1]]);
  }, t => t < 4.4 ? [.5, .85] : [.5, .45]);

  /* ---------- Blender ---------- */
  screen('blender', 12, (k, t) => {
    k.box(0, 0, W, H, '#1c1a22'); k.box(0, 0, W, 34, '#131118'); k.icon('blender', 12, 5, 24);['File', 'Edit', 'Render', 'Window', 'Help'].reduce((x, s) => x + k.text(s, x, 23, 15.5, '#e3dfee') + 20, 48); k.text('Layout      Shading      Animation      Rendering', 400, 23, 15.5, '#a19ab5');
    const r = ease(t, 5.6, 8.4), f = t * 4; k.box(8, 42, 676, 380, '#2f2c38', 8); k.moon(f, 8, 42, 676, 380, 8);
    k.clip(8, 42, 676, 380, 8, () => { k.g.globalAlpha = 1 - r; k.box(8 + 676 * r, 42, 676, 380, '#3e3a4bdd'); k.g.strokeStyle = '#897fa5'; k.g.lineWidth = 1; for (let i = -14; i < 15; i++) { k.g.beginPath(); k.g.moveTo(346 + i * 22, 250); k.g.lineTo(346 + i * 90, 424); k.g.stroke(); } for (let j = 0; j < 7; j++) { const y = 250 + j * j * 5; k.g.beginPath(); k.g.moveTo(8, y); k.g.lineTo(684, y); k.g.stroke(); }
      const cx = 346, cy = 190 + 30 * Math.sin(Math.min(t, 4) * .8), a = t * .5; k.g.strokeStyle = '#bfa9ff'; k.g.lineWidth = 1.6; const pt = (u, v, w) => [cx + (u * Math.cos(a) - v * Math.sin(a)) * 92, cy - w * 74 + (u * Math.sin(a) + v * Math.cos(a)) * 26]; const ring = (R, z) => { k.g.beginPath(); for (let i = 0; i <= 8; i++) { const q = i * Math.PI / 4; k.g[i ? 'lineTo' : 'moveTo'](...pt(R * Math.cos(q), R * Math.sin(q), z)); } k.g.stroke(); }; [[.75, 0], [.75, .55], [.5, .6], [.5, 1.05], [.28, 1.2]].forEach(q => ring(...q)); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, c = Math.cos(q), s = Math.sin(q); k.g.beginPath(); k.g.moveTo(...pt(.75 * c, .75 * s, 0)); k.g.lineTo(...pt(.75 * c, .75 * s, .55)); k.g.lineTo(...pt(.5 * c, .5 * s, .6)); k.g.lineTo(...pt(.5 * c, .5 * s, 1.05)); k.g.stroke(); if (i % 2) { k.g.beginPath(); k.g.moveTo(...pt(.75 * c, .75 * s, .4)); k.g.lineTo(...pt(1.35 * c, 1.35 * s, -.55)); k.g.lineTo(...pt(.75 * c, .75 * s, .02)); k.g.stroke(); } } k.g.globalAlpha = 1; });
    k.box(16, 50, 250, 32, '#131118cc', 8); k.text(t < 5.6 ? 'Camera perspective' : r < 1 ? `Cycles, sample ${Math.round(r * 256)} of 256` : 'Render finished', 28, 72, 16, '#fff', 600);
    k.box(692, 42, 260, 180, '#26232e', 8); k.text('Scene', 706, 66, 16.5, '#fff', 650);['Lander', 'Legs', 'Moon surface', 'Dust particles', 'Sun', 'Camera'].forEach((s, i) => { k.box(700, 77 + i * 23, 244, 21, i === 0 ? '#5a2bd8' : '#0000', 5); k.text(s, 726, 93 + i * 23, 15.5, '#e3dfee'); });
    k.box(692, 230, 260, 192, '#26232e', 8); k.text('Material: brushed metal', 706, 254, 16.5, '#fff', 650);[['Metallic', 1], ['Roughness', .28], ['Bump', .6], ['Sun strength', .82]].forEach(([s, v], i) => { const y = 272 + i * 36, q = v * ease(t, 1 + i * .6, 1.8 + i * .6); k.box(706, y, 232, 27, '#3e3a4b', 6); k.box(706, y, 232 * q, 27, '#653bd6', 6); k.text(s, 716, y + 19, 15.5, '#fff'); k.text(q.toFixed(2), 930, y + 19, 15.5, '#fff', 500, SANS, 'right'); });
    k.box(8, 430, 944, 102, '#26232e', 8);['Lander', 'Camera', 'Dust'].forEach((s, i) => { const y = 474 + i * 22; k.text(s, 20, y, 15.5, '#e3dfee'); [0, .2, .45, .7, 1].forEach((q, j) => { if ((i + j) % 4 === 3) return; k.g.save(); k.g.translate(120 + q * 790, y - 5); k.g.rotate(.785); k.box(-5, -5, 10, 10, '#bfa9ff', 1); k.g.restore(); }); }); const X = 120 + ((f % 24) / 24) * 790; k.box(X - 1, 436, 2.5, 90, '#895dff'); k.box(X - 17, 436, 34, 20, '#723dff', 5); k.text(String(Math.round(f % 24 * 8)), X, 451, 14.5, '#fff', 650, SANS, 'center');
  }, () => [.4, .5]);

  /* ---------- After Effects ---------- */
  const lower = (k, x, y, w, h, b, n, r, s = 1) => { const wide = s === 1 ? 330 : 330 + 84 * clamp((s.length - 9) / 12); /* the lower third itself */ k.clip(x, y, w, h, 0, () => { const u = w / 640, bx = x + 40 * u, by = y + h - 104 * u; k.box(bx, by, wide * u * b, 66 * u, '#5f1fff', 8 * u); k.clip(bx, by, wide * u * b, 66 * u, 8 * u, () => { k.text(s === 1 ? 'Touchdown' : s, bx + 20 * u - (1 - n) * 260 * u, by + 34 * u, 29 * u, '#fff', 750); k.g.globalAlpha = r; k.text('Shot 03, Sea of Tranquility', bx + 20 * u, by + 55 * u, 15.5 * u, '#e4dbff', 600); k.g.globalAlpha = 1; }); }); };
  const spring = u => u <= 0 ? 0 : 1 - Math.exp(-5 * u) * Math.cos(11 * u);
  screen('ae', 30, (k, t, mode) => {
    const A = mode === 'auto', PN = mode === 'panel', m = A || PN ? 'jsx' : mode === 'main' ? (t < 10 ? 'expr' : t < 20 ? 'jsx' : 'mogrt') : mode, u = mode === 'main' ? t % 10 : t;
    k.box(0, 0, W, H, '#18161e'); k.box(0, 0, W, 34, '#110f16'); k.icon('ae', 10, 5, 24);['File', 'Edit', 'Composition', 'Layer', 'Animation', 'Window'].reduce((x, s) => x + k.text(s, x, 23, 15.5, '#e3dfee') + 20, 46);
    const VX = 236, VY = 42, VW = 478, VH = 269; k.box(8, 42, 220, 269, '#221f2a', 8); k.box(722, 42, 230, 269, '#221f2a', 8); k.box(8, 319, 944, 213, '#221f2a', 8);
    k.moon(18 + (t * 1.2) % 5, VX, VY, VW, VH, 4);
    k.text('Project', 20, 66, 16.5, '#fff', 650);['Moon shot 03', 'Lower third', 'Dust overlay', 'Sound design'].forEach((s, i) => { k.box(20, 80 + i * 32, 20, 20, ['#723dff', '#ac8fff', '#62597a', '#62597a'][i], 4); k.text(s, 48, 96 + i * 32, 15.5, '#e3dfee'); });
    const LX = 250, LW = 690, row = (i, s, c, f = 1, a = 0, b = 1) => { const y = 352 + i * 30; k.g.globalAlpha = f; k.text(s, 22, y + 18, 15.5, '#fff', 550); k.box(LX + LW * a, y + 2, LW * (b - a) * f, 23, c, 5); k.g.globalAlpha = 1; }, head = q => { const X = LX + LW * q; k.box(X - 1, 326, 2.5, 200, '#ac8fff'); k.box(X - 6, 324, 13, 12, '#ac8fff', 3); };
    const title = (dy, dx = 0, rot = 0) => { k.g.save(); k.clip(VX, VY, VW, VH, 4, () => { k.g.translate(VX + VW / 2 + dx, VY + 92 + dy); k.g.rotate(rot); k.text('TOUCHDOWN', 0, 14, 48, '#fff', 800, SANS, 'center'); }); k.g.restore(); };
    if (m === 'expr') {
      const ch = S.ae.expr || 'bounce', def = ch === 'bounce', L = def ? BOUNCE : { wiggle: ['wiggle(3, 40)'], loop: ['loopOut("pingpong")'], time: ['time * 120'] }[ch], n = Math.max(0, (u - 2.4) * (def ? 62 : 14)), done = n >= len(L), v = u - (def ? 6.2 : 4);
      if (done) { const q = Math.max(0, v % 2.4); if (def) title(-150 * Math.exp(-2.6 * q) * Math.abs(Math.cos(7 * q))); else if (ch === 'wiggle') title(14 * Math.sin(v * 8.3) + 9 * Math.sin(v * 5.1), 16 * Math.sin(v * 7.1), .04 * Math.sin(v * 9)); else if (ch === 'loop') { const z = Math.abs((v * .8) % 2 - 1); title(0, -90 + 180 * smooth(z)); } else title(0, 0, v * 2.1); } else title(-150 + 150 * seg(u % 1.6, 0, .5));
      k.text('Effect controls', 734, 66, 16.5, '#fff', 650);[['Amplitude', '.1'], ['Frequency', '2.0'], ['Decay', '4.0']].forEach(([s, q], i) => { k.text(s, 734, 98 + i * 30, 15.5, '#b5aeca'); k.text(done && def ? q : '0', 938, 98 + i * 30, 15.5, '#b79dff', 650, SANS, 'right'); });
      if (done) { k.g.beginPath(); for (let i = 0; i <= 90; i++) { const q = i / 90 * 2.4, y = def ? Math.exp(-2.6 * q) * Math.cos(14 * q) : ch === 'wiggle' ? .5 * Math.sin(q * 9) + .3 * Math.sin(q * 5) : ch === 'loop' ? 2 * Math.abs(q * .8 % 2 - 1) - 1 : q / 1.2 - 1; k.g[i ? 'lineTo' : 'moveTo'](734 + i * 2.27, 238 - y * 46); } k.g.strokeStyle = '#ac8fff'; k.g.lineWidth = 2.6; k.g.stroke(); }
      row(0, 'Title', '#723dff'); k.text('Position', 40, 400, 15.5, u > 1.5 ? '#ac8fff' : '#e3dfee', 600); k.g.beginPath(); k.g.arc(30, 395, 5.5, 0, 7); k.g.strokeStyle = u > 1.5 ? '#ac8fff' : '#b5aeca'; k.g.lineWidth = 2; k.g.stroke();
      if (u > 1.6) { k.box(LX, 384, LW, 140, '#100d17', 8, '#723dff'); k.code(L, LX + 14, 405, 16.2, n, 1.34, t); } else row(1, '', '#302a40');
      if (u > .5 && u < 2.4) { k.box(20, 414, 214, 34, '#723dff', 8); k.text('Alt + click the stopwatch', 32, 437, 16, '#fff', 650); } hand(k, u, [[.4, 420, 300], [1.4, 31, 396, 1], [2.3, 330, 440]]); if (done) head((v % 2.4) / 2.4);
    } else if (m === 'jsx') {
      const s = A ? 1.6 : 0, w = u + s, n = Math.max(0, (w - 1.6) * 88), a = i => ease(w, 4.6 + i * .55, 5.1 + i * .55), pl = Math.max(0, w - 6.8) % 3;
      k.text(PN ? 'SD Tools' : 'Lower_third.jsx', 734, 66, 16.5, '#fff', 650);
      if (PN) { k.box(734, 80, 206, 40, '#5f1fff', 9); k.text('Build lower third', 837, 106, 16.5, '#fff', 650, SANS, 'center'); k.box(734, 130, 206, 40, w > 8 ? '#5f1fff' : '#37304a', 9); k.text(w > 8.6 ? 'MOGRT exported' : 'Export MOGRT', 837, 156, 16.5, '#fff', 650, SANS, 'center'); k.para('Made by Claude, runs inside After Effects.', 734, 200, 200, 16, '#b5aeca'); }
      else ['Run script', 'Add colour bar', 'Add name text', 'Add role text', 'Link expressions'].forEach((q, i) => { const f = i === 0 ? ease(w, 4.2, 4.4) : i === 4 ? ease(w, 6.4, 6.8) : a(i - 1); k.g.beginPath(); k.g.arc(743, 97 + i * 34, 7, 0, 7); k.g.fillStyle = f > .5 ? '#895dff' : '#42395a'; k.g.fill(); k.text(q, 760, 103 + i * 34, 16, f > .5 ? '#fff' : '#968fac', 550); });
      if (w > 6.8) lower(k, VX, VY, VW, VH, spring(pl), ease(pl, .25, .8), ease(pl, .6, 1)); else if (w > 4.6) lower(k, VX, VY, VW, VH, a(0), a(1), a(2));
      [['Role text', '#ac8fff', .16, .9], ['Name text', '#895dff', .1, .94], ['Colour bar', '#5a2bd8', .04, 1], ['Moon shot 03', '#62597a', 0, 1]].forEach(([s, c, x, y], i) => { const f = i === 3 ? 1 : a(2 - i); if (f > 0) row(i, s, c, f, x, y); }); if (w > 6.8) head(pl / 3);
      if (!PN && !A && w > 1.5 && w < 4.7) { k.g.globalAlpha = 1 - ease(w, 4.4, 4.7); k.box(8, 319, 944, 213, '#100d17', 8, '#723dff'); k.code(JSX, 28, 346, 16.2, n * 1.35, 1.36, t); k.g.globalAlpha = 1; }
      if (!PN && !A && u > .3 && u < 1.6) { k.box(46, 34, 300, 118, '#2a2637', 10, '#4f466a');['New project', 'Save', 'Scripts:  Run script file'].forEach((s, i) => { if (i === 2) k.box(52, 108, 288, 34, '#723dff', 7); k.text(s, 66, 60 + i * 35, 16.5, '#fff', 600); }); }
      if (PN) hand(k, w, [[2.6, 700, 260], [4.2, 850, 104, 1], [7, 850, 220], [7.9, 850, 154, 1]]); else if (!A) hand(k, u, [[.2, 120, 60], [1.1, 200, 126, 1], [2.6, 560, 330]]);
    } else {
      const q = u % 3, d = [1.2, 2.6, 4].map(a => ease(u, a, a + .8)), ex = ease(u, 6.6, 8); lower(k, VX, VY, VW, VH, spring(q), ease(q, .25, .8), ease(q, .6, 1));
      k.text('Essential Graphics', 734, 66, 16.5, '#fff', 650); k.box(734, 78, 206, 30, '#37304a', 7); k.text('Lower third', 746, 99, 16, '#fff');
      ['Title text', 'Bar colour', 'Duration'].forEach((s, i) => { k.box(734, 118 + i * 42, 206, 35, '#0000', 7, '#4f466a'); const f = d[i]; if (f > 0) { const x = mix(20, 734, f), y = mix(382 + i * 30, 118 + i * 42, f); k.box(x, y, 206, 35, '#5a2bd8', 7); k.text(s, x + 12, y + 23, 16, '#fff', 600); if (i === 1 && f === 1) k.box(910, y + 8, 19, 19, '#fff', 5); } });
      k.box(734, 252, 206, 46, u > 6.2 ? '#5f1fff' : '#37304a', 9); k.text(ex >= 1 ? 'Template exported' : 'Export MOGRT', 837, 281, 16.5, '#fff', 650, SANS, 'center'); if (ex > 0 && ex < 1) k.box(734, 294, 206 * ex, 4, '#fff', 2);
      row(0, 'Lower third', '#723dff'); ['Title text', 'Bar colour', 'Duration'].forEach((s, i) => row(i + 1, s, '#42395a', 1, .05, .95)); head(q / 3);
      if (ex >= 1) { k.g.globalAlpha = ease(u, 8, 8.4); k.box(300, 160, 350, 74, '#5f1fff', 14); k.text('Lower_third.mogrt', 475, 192, 21, '#fff', 750, SANS, 'center'); k.text('Ready for Premiere Pro', 475, 217, 16.5, '#e4dbff', 600, SANS, 'center'); k.g.globalAlpha = 1; }
      hand(k, u, [[1.1, 90, 400, 1], [2, 830, 136], [2.6, 90, 430, 1], [3.4, 830, 178], [4, 90, 460, 1], [4.8, 830, 220], [6.3, 838, 276, 1]]);
    }
  }, (t, m) => { const u = m === 'main' ? t % 10 : t; if (m === 'panel') return [.62, .4]; if (m === 'auto') return [.5, .5]; if (m === 'main' && t < 10) return u < 6.4 ? [.42, .78] : [.5, .3]; return u < 4 ? [.7, .4] : [.6, .42]; });

  /* ---------- Premiere Pro ---------- */
  screen('pr', 15, (k, t, mode) => {
    const A = mode === 'auto'; k.box(0, 0, W, H, '#17151d'); k.box(0, 0, W, 34, '#110f16'); k.icon('pr', 10, 5, 24); k.text('Import      Edit      Export', 48, 23, 16, '#e3dfee', 600);
    const VX = 226, VY = 42, VW = 492, VH = 277, drop = A ? ease(t, 5, 5.6) : ease(t, 1.6, 2.8), ed = A ? 1 : ease(t, 4.6, 6.4), gr = ease(t, 8.2, 11), clips = A ? ease(t, .4, 4.6) : 1, play = (t * .09 + .12) % 1;
    k.box(8, 42, 210, 277, '#211e29', 8); k.box(726, 42, 226, 277, '#211e29', 8); k.box(8, 327, 944, 205, '#211e29', 8);
    const f = (t * 3.4) % 24; k.moon(f, VX, VY, VW, VH, 4);
    if (gr < 1 || !A) { const X = VX + VW * gr; k.clip(X, VY, VW - VW * gr, VH, 0, () => { k.g.fillStyle = '#928da266'; k.g.fillRect(X, VY, VW, VH); }); k.clip(VX, VY, VW * gr, VH, 0, () => { k.g.globalCompositeOperation = 'overlay'; k.g.fillStyle = '#682fff66'; k.g.fillRect(VX, VY, VW, VH); k.g.globalCompositeOperation = 'source-over'; }); if (gr > 0 && gr < 1) k.box(X - 1.5, VY, 3, VH, '#fff'); }
    const name = 'Touchdown on the Moon'.slice(0, Math.round(9 + 12 * ed)); if (drop >= 1) lower(k, VX, VY, VW, VH, spring(A ? t - 5.6 : t - 2.8), 1, 1, name);
    k.text('Graphics templates', 20, 66, 16.5, '#fff', 650);['Lower third', 'Map pin', 'Title card'].forEach((s, i) => { k.box(20, 78 + i * 78, 186, 70, i ? '#2e2a3b' : '#3d237e', 8); k.box(32, 98 + i * 78, i ? 70 : 104, 12, i ? '#62597a' : '#895dff', 3); k.text(s, 32, 136 + i * 78, 15.5, '#fff', 600); });
    if (t < 7.8 || A) { k.text('Edit template', 738, 66, 16.5, '#fff', 650); k.text('Title', 738, 96, 15.5, '#b5aeca'); k.box(738, 104, 202, 34, '#100d17', 7, drop >= 1 ? '#723dff' : '#42395a'); if (drop >= 1) { const w = k.text(name, 746, 127, 16, '#fff', 600); if (ed < 1) k.caret(748 + w, 127, 16, 0); } k.text('Colour', 738, 168, 15.5, '#b5aeca');['#5f1fff', '#ffffff', '#2b0a78', '#ac8fff'].forEach((c, i) => k.box(738 + i * 40, 177, 31, 31, c, 8, i === 0 ? '#fff' : null)); k.text('Duration', 738, 240, 15.5, '#b5aeca'); k.box(738, 252, 202, 7, '#42395a', 4); k.box(738, 252, 130, 7, '#895dff', 4); }
    else { k.text('Lumetri colour', 738, 66, 16.5, '#fff', 650);[['Contrast', .7], ['Highlights', .42], ['Shadows', .3], ['Violet tint', .62], ['Sharpen', .5]].forEach(([s, v], i) => { const y = 92 + i * 42; k.text(s, 738, y, 15.5, '#e3dfee'); k.box(738, y + 9, 202, 6, '#42395a', 3); const X = 738 + 202 * mix(.5, v, gr); k.g.beginPath(); k.g.arc(X, y + 12, 7, 0, 7); k.g.fillStyle = '#ac8fff'; k.g.fill(); }); }
    const TX = 54, TW = 890, tr = (n, y) => { k.text(n, 20, y + 23, 15.5, '#b5aeca', 650); k.box(TX, y, TW, 34, '#2b2735', 5); };['V2', 'V1', 'A1', 'A2'].forEach((n, i) => tr(n, 346 + i * 42));
    [[0, .15], [.15, .33], [.33, .52], [.52, .7], [.7, .86], [.86, 1]].forEach(([a, b], i) => { const g = clamp(clips * 6 - i); if (g <= 0) return; const x = TX + TW * a + 1, w = TW * (b - a) - 2, y = 388 - (1 - smooth(g)) * 40; k.g.globalAlpha = g; k.box(x, y, w, 34, '#552bc4', 5); k.pic(img['sb' + i], x + 3, y + 3, 50, 28, 4); k.text('Shot 0' + (i + 1), x + 60, y + 23, 15, '#fff', 600); k.g.globalAlpha = 1; });
    [[430, '#39227f', 0], [472, '#3b2d63', 2]].forEach(([y, c, s]) => { const g = A ? ease(t, 3, 5) : 1; k.box(TX, y, TW * g, 34, c, 5); k.g.fillStyle = '#bfa9ff'; for (let i = 0; i < 148 * g; i++) { const h = 3 + 12 * Math.abs(Math.sin(i * .71 + s) * Math.sin(i * .13 + s * 2)); k.g.fillRect(TX + 4 + i * 6, y + 17 - h, 3, h * 2); } });
    { const x = mix(32, TX + TW * .5, drop), y = mix(98, 346, drop); if (drop > 0) { k.box(x, y, mix(110, 230, drop), 34, '#9f7dff', 5); k.text('Lower third', x + 12, y + 23, 15.5, '#08050f', 700); } }
    const X = TX + TW * (A ? clips * .98 : play); k.box(X - 1, 332, 2.5, 196, '#fff'); k.box(X - 7, 330, 15, 12, '#fff', 3);
    const xp = A ? ease(t, 8, 10.4) : ease(t, 12, 14); if (xp > 0) { k.g.globalAlpha = Math.min(1, xp * 5); k.box(300, 140, 344, 88, '#140f20f2', 14, '#723dff'); k.text(xp < 1 ? 'Exporting final video' : 'Final video exported', 472, 174, 20, '#fff', 700, SANS, 'center'); k.box(324, 194, 296, 9, '#42395a', 5); k.box(324, 194, 296 * xp, 9, '#895dff', 5); k.g.globalAlpha = 1; }
    if (!A) hand(k, t, [[.6, 220, 200], [1.5, 80, 112, 1], [2.8, TX + TW * .5 + 40, 366], [4.3, 850, 124, 1], [6.6, 880, 230], [8, 860, 104, 1], [11, 800, 230]]);
  }, t => t < 2.8 ? [.35, .5] : t < 7.8 ? [.66, .35] : [.58, .35]);
  return S;
}
