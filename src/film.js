/* My Christmas film, from script to finished shots. The pictures, the clips and the voices are the real ones I made in Google Flow. */
import { clamp, smooth, reduce } from './kit.js';
const W = 960, H = 540, seg = (t, a, b) => clamp((t - a) / (b - a)), ease = (t, a, b) => smooth(seg(t, a, b)), mix = (a, b, f) => a + (b - a) * f;
export const FILM = { script: 9.2, end: 75.4 }; /* the script takes 9.2 s, then Flow opens */
const CAST = [
  ['Santa', 'Big, kind and tired. White beard, deep red velvet coat with gold stitching, fur trim, black boots. His knee hurts, but he keeps smiling.', 'Deep, warm, a little out of breath'],
  ['Dadi', 'Small and brave, silver hair in a bun, red bindi. Maroon silk saree with a gold border and a cream wool shawl.', 'Soft, old, sure of herself'],
  ['Meera', 'Eight years old, short black hair, big brown eyes. Blue cable jumper, mustard scarf, jeans and snow boots.', 'Bright, quick, never scared']];
const AT = [0, 6.4, 11], DUR = [6.4, 4.6, 4.6], SC = 15.9, PR = 22.9, GO = 31.2, V = 34.8, LEN = 29.7;
/* each shot of the film: start, name, then the lines on screen */
const SHOTS = [[0, 'Snowy village'], [3.7, 'By the fire'], [7.7, 'The address'], [13.1, 'Stone bridge'], [18.2, 'The blue door'], [21.9, 'Together again'], [25.3, 'Sunrise']];
const SUBS = [[.4, 2.1, 'Santa', 'One more house.'], [2.4, 3.7, 'Santa', 'Before sunrise.'], [3.8, 5.5, 'Meera', 'Then I’ll deliver it.'], [6.5, 7.7, 'Meera', 'Tell me the address.'], [7.8, 10.6, 'Santa', 'The last house on the hill.'], [11.2, 13.1, 'Santa', 'The blue door.'], [13.2, 16.6, 'Meera', 'Dadi, don’t let go of my hand.'], [16.9, 18.2, 'Dadi', 'Never.'], [18.4, 21.8, 'Meera', 'Please open the door. A delivery for you.'], [22.8, 25.2, 'Dadi', 'Never close it again.'], [26, 27.3, 'Santa', 'Ho ho!'], [27.4, 29.3, 'Santa', 'Delivery complete.']];
const LINES = [['Santa', 'One more house. Before sunrise.'], ['Meera', 'Then I’ll deliver it. Tell me the address.'], ['Santa', 'The last house on the hill. The blue door.'], ['Meera', 'Dadi, don’t let go of my hand.'], ['Dadi', 'Never.'], ['Santa', 'Ho ho! Delivery complete.']];
const PROMPT = 'Santa walks through the snowy village at night with a small red box in his hands. He slows down, his knee hurts, then he looks up at the hill. Slow push in. Warm windows, cold moonlight, soft falling snow.';

export function film(img, hand, SANS) {
  const A = () => img.santa;
  const cut = (k, [sx, sy, sw, sh], x, y, w, h, r = 0) => { const a = A(); if (!a || !a.width) return k.box(x, y, w, h, '#2b2342', r); k.clip(x, y, w, h, r, () => { const s = Math.max(w / sw, h / sh); k.g.drawImage(a, sx, sy, sw, sh, x + (w - sw * s) / 2, y + (h - sh * s) / 2, sw * s, sh * s); }); };
  const sheet = i => [i * 800, 0, 800, 450], face = i => [i * 480, 450, 480, 270], scene = i => i < 2 ? [1440 + i * 400, 450, 400, 225] : [(i - 2) * 400, 720, 400, 225];
  /* a picture on its way: blurred blocks first, then the real thing */
  const birth = (k, src, x, y, w, h, r, p) => { k.box(x, y, w, h, '#241d38', r); if (p <= 0) return; k.g.save(); k.g.globalAlpha *= ease(p, .15, 1); if (p < 1) k.g.filter = `blur(${((1 - p) * 14).toFixed(1)}px)`; k.clip(x, y, w, h, r, () => cut(k, src, x, y, w, h)); k.g.restore(); if (p < 1) { const s = Math.round(p * 100) + '%'; k.box(x + w / 2 - 34, y + h / 2 - 17, 68, 34, '#120e1fe0', 10); k.text(s, x + w / 2, y + h / 2 + 6, 17, '#fff', 700, SANS, 'center'); } };
  const wave = (k, x, y, w, h, t, on, seed = 1) => { for (let i = 0; i < w / 6; i++) { const q = Math.abs(Math.sin(i * .55 * seed + 1) * Math.sin(i * .21 + seed)) * (on ? .55 + .45 * Math.sin(t * 9 + i * .8) : .8), z = 3 + q * h; k.box(x + i * 6, y - z / 2, 3.2, z, i / (w / 6) < (on ? (t * .4) % 1 : 1) ? '#bfa9ff' : '#5a4b85', 1.6); } };

  /* the clip itself. It loads when someone comes to this stop and is silent until they ask for sound */
  let v = null, rest = 0;
  const load = () => { if (v) return v; v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0;pointer-events:none;left:0;bottom:0'; v.src = 'tex/santa.mp4'; (document.querySelector('.lab-view') || document.body).append(v); return v; };
  const stop = () => { if (v) v.pause(); };
  /* the film leads and the lab clock follows, so picture, voice and subtitles stay together */
  const sync = u => { const q = u - V; if (u > PR) load(); if (!v || q < 0 || q >= LEN) { stop(); return null; } clearTimeout(rest); rest = setTimeout(stop, 700); if (Math.abs(v.currentTime - q) > .6) { v.currentTime = q; if (!reduce) v.play().catch(() => 0); return null; } if (reduce) return null; if (v.paused) v.play().catch(() => 0); return v.paused || v.readyState < 3 ? null : V + v.currentTime; };
  const sound = on => { load().muted = !on; if (on) v.play().catch(() => 0); };

  const head = (k, t) => { k.box(0, 0, W, H, '#0f0c18'); k.icon('flow', 18, 12, 28); k.text('Flow', 54, 34, 20, '#fff', 700); k.text('Santa’s last delivery', 110, 34, 17, '#b3aacb', 550); const on = t < SC ? 0 : t < PR ? 1 : 2; ['Characters', 'Scenes', 'Video'].forEach((s, i) => { const x = 590 + i * 120; k.box(x, 10, 112, 34, i === on ? '#5f1fff' : '#201a30', 10); k.text(s, x + 56, 33, 16, i === on ? '#fff' : '#b3aacb', 650, SANS, 'center'); }); };

  const cast = (k, t) => { const i = t < AT[1] ? 0 : t < AT[2] ? 1 : 2, u = (t - AT[i]) / DUR[i] * 6.4, [name, say, voice] = CAST[i];
    k.box(16, 56, 376, 470, '#1a152a', 14); const field = (s, y, h, on) => { k.text(s, 32, y, 16, '#b3aacb', 600); k.box(32, y + 9, 344, h, '#282040', 10, on ? '#895dff' : null); };
    field('Name', 84, 42, u < .6); k.text(name.slice(0, Math.max(0, u * 14)), 46, 121, 19, '#fff', 700);
    field('Description', 164, 144, u >= .6 && u < 2.5); const r = k.para(say, 46, 198, 318, 17, '#f1eef8', Math.max(0, (u - .6) * 78), 1.36); if (u > .6 && u < 2.5) k.caret(...r.end, 17, 0);
    field('Voice', 346, 80, u >= 2.5 && u < 3.2); if (u > 2.5) { wave(k, 48, 379, 312, 26, t, u < 4.6, i + 1); k.text(voice.slice(0, (u - 2.5) * 70), 46, 419, 16.5, '#f1eef8', 550); }
    k.box(32, 462, 344, 48, u > 3.3 ? '#3e335f' : '#5f1fff', 13); k.text(u > 5.5 ? 'Saved' : u > 3.3 ? 'Creating ' + name : 'Create character', 204, 493, 18, '#fff', 700, SANS, 'center');
    /* first the portrait, then the same person from the front, side and back */
    const p = seg(u, 3.4, 4.3), q = seg(u, 4.4, 5.3); if (u < 3.4) { k.box(406, 56, 538, 303, '#1a152a', 14); k.text('The character appears here', 675, 214, 18, '#9087ab', 600, SANS, 'center'); } else if (q <= 0) birth(k, face(i), 406, 56, 538, 303, 14, p); else birth(k, sheet(i), 406, 56, 538, 303, 14, q);
    for (let j = 0; j < 3; j++) { const x = 406 + j * 183, f = j < i ? 1 : j > i ? 0 : ease(u, 5.3, 5.9); k.box(x, 372, 172, 154, '#1a152a', 12); if (f > 0) { k.g.globalAlpha = f; cut(k, face(j), x + 6, 378, 160, 106, 9); k.text(CAST[j][0], x + 12, 511, 17, '#fff', 700); k.g.globalAlpha = 1; } else k.text('Character ' + (j + 1), x + 86, 455, 16, '#7d7497', 600, SANS, 'center'); } };

  const scenes = (k, t) => { const u = t - SC; SHOTS.forEach(([, n], i) => { const x = 16 + i % 4 * 234, y = 58 + Math.floor(i / 4) * 178; birth(k, scene(i), x, y, 226, 134, 12, seg(u, 1.5 + i * .5, 2.4 + i * .5)); k.text(n, x + 4, y + 156, 16.5, u > 2 + i * .5 ? '#fff' : '#7d7497', 650); });
    { const x = 718, y = 236; k.box(x, y, 226, 134, '#1a152a', 12); [0, 1, 2].forEach(j => cut(k, face(j), x + 11 + j * 70, y + 18, 64, 64, 32)); k.text('Same cast in every scene', x + 113, y + 112, 16, '#d9ccff', 650, SANS, 'center'); }
    k.box(16, 424, 928, 102, '#201a32', 16, '#3e335f'); const s = 'Seven scenes from the script. Start with the snowy village at night: warm windows, moonlight, Santa holding a small red box. Keep the faces and clothes the same.'; const r = k.para(s, 36, 456, 720, 18, '#f1eef8', u * 120, 1.4); if (u < 1.4) k.caret(...r.end, 18, 0); k.box(782, 452, 144, 46, u > 1.5 ? '#3e335f' : '#5f1fff', 13); k.text(u > 5.4 ? 'Done' : u > 1.5 ? 'Creating' : 'Create', 854, 482, 18, '#fff', 700, SANS, 'center'); };

  const prompt = (k, t) => { const u = t - PR, a = ease(u, .9, 1.4), b = ease(u, 2, 2.5);
    k.text('Characters', 18, 80, 17, '#fff', 700); k.text('Scenes', 490, 80, 17, '#fff', 700);
    [0, 1, 2].forEach(i => { const x = 16 + i * 156; cut(k, face(i), x, 92, 148, 84, 10); if (!i && u > .8) k.box(x, 92, 148, 84, null, 10, '#b79dff'); }); [0, 3, 4].forEach((s, i) => { const x = 488 + i * 156; cut(k, scene(s), x, 92, 148, 84, 10); if (!i && u > 1.9) k.box(x, 92, 148, 84, null, 10, '#b79dff'); });
    k.box(16, 192, 928, 334, '#201a32', 16, '#3e335f'); k.text('Final video prompt', 36, 222, 18, '#d9ccff', 700);
    const chip = (src, s, f, x0, x1) => { if (f <= 0) return; const x = mix(x0, x1, f), y = mix(120, 236, f); k.g.globalAlpha = Math.min(1, f * 3); k.box(x, y, 200, 58, '#34284f', 12, '#895dff'); cut(k, src, x + 6, y + 6, 78, 46, 8); k.text(s, x + 94, y + 35, 16, '#fff', 700); k.g.globalAlpha = 1; };
    chip(face(0), 'Santa', a, 40, 36); chip(scene(0), 'Village', b, 480, 246);
    const r = k.para(PROMPT, 36, 326, 888, 19, '#f1eef8', Math.max(0, (u - 2.7) * 62), 1.42); if (u > 2.7 && u < 6.2) k.caret(...r.end, 19, 0);
    if (u > 6.2) { k.box(36, 410, 888, 1, '#3e335f'); wave(k, 36, 440, 84, 24, t, true, 2); k.text('Voice, in Hindi: “One more house. Before sunrise.”'.slice(0, (u - 6.2) * 60), 134, 446, 18, '#fff', 650); k.text('Sound: wind, slow steps in the snow'.slice(0, Math.max(0, (u - 6.9) * 60)), 36, 495, 17, '#cbbff0', 550); }
    const hot = u > 7.6; k.box(742, 466, 184, 46, hot ? '#5f1fff' : '#3e335f', 13); k.text('Generate video', 834, 496, 18, '#fff', 700, SANS, 'center'); };

  const watch = (k, t) => { const X = 130, Y = 52, w = 700, h = 394, p = seg(t, GO + .1, V - .2), q = clamp(t - V, 0, LEN), n = SHOTS.findLastIndex(s => q >= s[0]);
    if (t < V) birth(k, scene(0), X, Y, w, h, 12, Math.min(p, .995)); else { cut(k, scene(n), X, Y, w, h, 12); if (v && v.readyState >= 2 && Math.abs(v.currentTime - q) < .7) k.clip(X, Y, w, h, 12, () => k.g.drawImage(v, X, Y, w, h));
      const s = SUBS.find(c => q >= c[0] && q < c[1]); if (s) { const z = 21, a = k.width(s[2] + ': ', z, 750), b = k.width(s[3], z, 600), x = X + w / 2 - (a + b) / 2; k.box(x - 14, Y + h - 60, a + b + 28, 38, '#0c0818d9', 10); k.text(s[2] + ':', x, Y + h - 34, z, '#cbb9ff', 750); k.text(s[3], x + a, Y + h - 34, z, '#fff', 600); }
      k.box(X + 14, Y + h - 14, w - 28, 5, '#ffffff55', 3); k.box(X + 14, Y + h - 14, (w - 28) * q / LEN, 5, '#fff', 3); }
    SHOTS.forEach((s, i) => { const x = 16 + i * 133.4, on = t >= V && i === n; cut(k, scene(i), x, 456, 127, 71, 9); if (t < V && i) k.box(x, 456, 127, 71, '#0f0c18aa', 9); if (on) { k.g.lineWidth = 3; k.box(x + 1, 457, 125, 69, null, 9, '#b79dff'); } }); };

  const flow = (k, t) => { head(k, t); t < SC ? cast(k, t) : t < PR ? scenes(k, t) : t < GO ? prompt(k, t) : watch(k, t);
    const P = AT.flatMap((a, i) => { const z = DUR[i] / 6.4; return [[a + .1, 220, 116, 1], [a + .6 * z, 210, 230, 1], [a + 2.5 * z, 150, 380, 1], [a + 3.25 * z, 210, 488, 1], [a + 5 * z, 640, 300]]; });
    hand(k, t, [...P, [SC - .3, 766, 28, 1], [SC + .5, 420, 480, 1], [SC + 1.45, 850, 478, 1], [SC + 4, 600, 376], [PR - .2, 886, 28, 1], [PR + .85, 92, 136, 1], [PR + 1.95, 560, 136, 1], [PR + 2.7, 300, 340, 1], [PR + 6.2, 420, 444, 1], [GO - .2, 834, 490, 1], [GO + 1.4, 880, 300]], 'Claude'); };

  const script = (k, t) => { k.icon('claude', 22, 15, 27); k.text('Claude', 58, 36, 19, '#fff', 650); k.box(0, 54, W, 1, '#393446');
    k.box(300, 68, 632, 44, '#34303f', 14); k.text('Write a short Christmas film for Santa, Dadi and Meera.'.slice(0, t * 70), 320, 97, 18, '#fff', 600); let n = Math.max(0, (t - 1) * 78);
    k.text('Santa’s last delivery'.slice(0, n), 32, 148, 25, '#fff', 750); n -= 21; const s = 'Santa hurts his knee with one box left. Dadi and Meera carry it through the snow, to a blue door.'; if (n > 0) k.para(s, 32, 180, 890, 18, '#d6d0e4', n); n -= s.length;
    LINES.forEach(([w, l], i) => { if (n <= 0) return; const y = 216 + i * 44; k.box(28, y, 904, 38, '#2e2939', 10); k.text(w, 46, y + 26, 18, '#b79dff', 750); k.text(l.slice(0, n), 130, y + 26, 18, '#fff', 550); n -= l.length; });
    const on = t > 6.4; k.box(712, 488, 220, 42, on ? '#5f1fff' : '#393449', 12); k.text('Open Google Flow', 822, 515, 18, on ? '#fff' : '#a19ab7', 700, SANS, 'center'); k.text(on ? 'Script ready' : 'Writing the script', 32, 515, 18, '#b5aeca', 600); hand(k, t, [[7, 560, 430], [8.4, 820, 510, 1]], 'Claude'); };

  const focus = t => { if (t >= GO) return [.5, .5]; if (t >= PR) return t < PR + 1.3 ? [.3, .3] : t < PR + 2.5 ? [.55, .3] : t > GO - 1.1 ? [.7, .75] : [.3, .7]; if (t >= SC) return t < SC + 1.5 ? [.4, .75] : [.5, .4]; const i = t < AT[1] ? 0 : t < AT[2] ? 1 : 2, u = (t - AT[i]) / DUR[i] * 6.4; return u < 3.3 ? [.2, .5] : [.7, .5]; };
  return { flow, script, focus, sync, sound, stop };
}
