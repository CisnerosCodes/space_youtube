// scenes.js: the close-up mockups. Each scene is a pure function of t for one format (short or long).
const { PAL, state, merge, EXPR, ARMS, clamp, lerp, n, el } = M_core;
const { EASE, spring, bump, rnd } = M_actor;
const INK = PAL.ink, PAPER = PAL.paper, AMBER = PAL.amber;
const IMG = '../../../../shorts/2026-11-30-iss-falling/img/';
const SC = {};

// ------------------------------------------------------------ helpers
const S = (o = {}) => state(o);
const win = (t, a, b) => clamp((t - a) / (b - a));
// blend two states; u may leave 0..1 (springs overshoot), numbers extrapolate, strings switch at 0.5
function mixS(a, b, u) {
  if (u === 0) return a; if (u === 1) return b;
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[k], vb = b[k];
    if (va === undefined) { out[k] = vb; continue; }
    if (vb === undefined) { out[k] = va; continue; }
    if (typeof va === 'number' && typeof vb === 'number') out[k] = va + (vb - va) * u;
    else if (Array.isArray(va) && Array.isArray(vb)) out[k] = va.map((v, i) => v + (vb[i] - v) * u);
    else if (va && vb && typeof va === 'object' && typeof vb === 'object') out[k] = mixS(va, vb, u);
    else out[k] = u < 0.5 ? va : vb;
  }
  return out;
}
// keyframes: [[tStart, state, ease(lt) -> u]]. The move INTO key i starts at its tStart and is shaped by its
// ease (lt = seconds since tStart; a spring may overshoot past 1 and settles on its own); it runs until the next
// key starts, which then blends from this key's state. The first key's ease is ignored.
function track(t, keys) {
  if (t < keys[0][0]) return keys[0][1];
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  if (i === 0) return keys[0][1];
  const [t1, s1, e] = keys[i];
  return mixS(keys[i - 1][1], s1, e ? e(t - t1) : EASE.io((t - t1) / 0.3));
}
// ease helpers for track: a spring that lands on the key (overshoot), a snap, a smooth io
const SPR = (z = 0.5, f = 3.2) => (lt) => spring(lt, z, f);
const SNAP = (fr = 2) => (lt) => clamp(lt / (fr / 30));
const IO = (d) => (lt) => EASE.io(lt / d);
const OUT = (d) => (lt) => EASE.out(lt / d);
// a blink: close 2 frames, hold 1, open 3 (the rig's schedule)
function blinkAt(t, times) {
  let b = 0;
  for (const t0 of times) {
    const f = (t - t0) * 30;
    if (f < 0 || f > 6) continue;
    b = Math.max(b, f < 2 ? f / 2 : f < 3 ? 1 : 1 - (f - 3) / 3);
  }
  return b;
}
// put the cat in the frame: the point between his eyes (rig 0,-236) at (cx, cy), k px per rig unit
function cat(s, cx, cy, k, opt = {}) {
  return `<g transform="translate(${n(cx)} ${n(cy + 236 * k)}) scale(${k})">${M_close.draw(s, { lk: opt.lk ?? 0.7, rim: opt.rim })}</g>`;
}
const rect = (x, y, w, h, o) => el('rect', { x, y, width: w, height: h, ...o });
const breathe = (t) => Math.sin(t * 2 * Math.PI * 0.42);

// every close-up state starts from B, so blends never meet an undefined channel
const B = S({ jaw: 0, hsq: 0, eyeSL: 1, eyeSR: 1, cheek: 0, mouth: { w: 30, sm: 0.35, op: 0, rnd: 0, sk: 0, fang: 0, H: 64, flat: 0 } });
const X = (o) => merge(B, o);
const FACE = (name, o = {}) => merge(merge(B, M_core.faceOf(name)), o);   // a sheet face on the neutral body, plus overrides

// ------------------------------------------------------------ drawing helpers (house line style)
const mono = (x, y, txt, o = {}) => `<text x="${n(x)}" y="${n(y)}" font-family="IBM Plex Mono, monospace" font-weight="500" font-size="${o.size ?? 26}" letter-spacing="${o.ls ?? 2}" fill="${o.fill ?? PAPER}" text-anchor="${o.anchor ?? 'start'}">${txt}</text>`;
const big = (x, y, txt, o = {}) => `<text x="${n(x)}" y="${n(y)}" font-family="Archivo, sans-serif" font-weight="800" font-size="${o.size ?? 250}" style="font-stretch:${o.stretch ?? 112}%" fill="${o.fill ?? AMBER}" text-anchor="${o.anchor ?? 'start'}">${txt}</text>`;
const circle = (cx, cy, r, o) => el('circle', { cx: n(cx), cy: n(cy), r: n(r), ...o });
const tint = (t) => M_core.mix(INK, AMBER, t);
// Earth as the Shorts draw it: a dark amber disc, an amber edge, a faint graticule, a mono label
function earth(cx, cy, r, o = {}) {
  let g = circle(cx, cy, r, { fill: tint(0.26), stroke: AMBER, 'stroke-width': o.w ?? 6 });
  const id = 'e' + Math.round(cx) + '_' + Math.round(cy);
  g += `<clipPath id="${id}"><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/></clipPath><g clip-path="url(#${id})" stroke="${tint(0.5)}" stroke-width="2" fill="none">`;
  for (let k = -2; k <= 2; k++) g += el('ellipse', { cx: n(cx), cy: n(cy), rx: n(Math.abs(r * Math.sin((k * Math.PI) / 6.2)) + 0.1), ry: n(r) });
  for (let k = -2; k <= 2; k++) { const yy = cy + r * Math.sin((k * Math.PI) / 6.2); g += el('line', { x1: n(cx - r), y1: n(yy), x2: n(cx + r), y2: n(yy) }); }
  g += '</g>';
  if (o.label !== false) g += mono(cx, cy + 8, 'EARTH', { fill: tint(0.75), size: o.ls ?? 22, anchor: 'middle' });
  return g;
}
// the station marker: a paper body with two panel bars, rotated along its path
function station(x, y, a, s = 1) {
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${s})">`
    + rect(-26, -9, 52, 18, { fill: PAPER, stroke: INK, 'stroke-width': 4, rx: 3 })
    + rect(-12, -34, 24, 22, { fill: AMBER, stroke: INK, 'stroke-width': 4 }) + rect(-12, 12, 24, 22, { fill: AMBER, stroke: INK, 'stroke-width': 4 })
    + '</g>';
}
const SPEC = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' };
// amber signal arcs arriving at a point from one side (the downlink): three arcs, phase p 0..1 loops inward
function signal(x, y, dir, p, k = 1) {
  let g = '';
  for (let i = 0; i < 3; i++) {
    const q = (i / 3 + p) % 1, r = (60 + 230 * (1 - q)) * k, a = 38;
    const a0 = (dir < 0 ? 180 : 0) - a, a1 = (dir < 0 ? 180 : 0) + a, R2 = Math.PI / 180;
    const P0 = [x + r * Math.cos(a0 * R2), y + r * Math.sin(a0 * R2)], P1 = [x + r * Math.cos(a1 * R2), y + r * Math.sin(a1 * R2)];
    const op = clamp(q * 4) * clamp((1 - q) * 3);
    g += el('path', { d: `M${n(P0[0])},${n(P0[1])} A${n(r)},${n(r)} 0 0 1 ${n(P1[0])},${n(P1[1])}`, stroke: AMBER, 'stroke-width': n(12 * k), opacity: n(op), ...SPEC });
  }
  return g;
}
// a clip rectangle around a chunk of svg
let _cid = 0;
const clipTo = (r, inner) => { const id = 'c' + (++_cid); return `<clipPath id="${id}"><rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };
// caption helper: words with start times; n = words started by t
const capAt = (t, lines, times, aside) => ({ lines, n: times.filter((x) => t >= x).length, aside });

// ============================================================ 1. REACTION CUT-IN
// After the reveal ("17,500 miles per hour.") a 1.2 s cut to his face: anticipation squint, then the jaw
// drops, the head stretches, the eyes grow and the pupil shrinks to a pin; a tremble on the hold; cut back.
const RE = {
  calm: X({ ...M_core.faceOf('keen'), look: [-0.2, -0.3] }),
  ant: X({ lidL: 0.3, lidR: 0.3, browL: { dy: 8, a: 6 }, browR: { dy: 8, a: 6 }, mouth: { w: 20, sm: 0, op: 0, sk: 0, H: 64 }, hsq: 0.35, headDy: 14, earL: 16, earR: 16, look: [0, 0] }),
  pop: X({ eyeScale: 1.42, eyeSL: 1.04, eyeSR: 0.98, pupil: 'pin', pw: 1, glint: 0, browL: { dy: -80, a: -4 }, browR: { dy: -74, a: 4 },
    mouth: { w: 50, sm: 0, op: 1, rnd: 1, sk: 0, H: 128 }, jaw: 0.85, hsq: -0.34, headDy: -16, earL: -34, earR: -30, earSqL: 1.12, earSqR: 1.12, fx: 'shock', look: [0, 0] }),
};
function reactionFace(t) {
  // t = seconds since the cut
  let s = track(t, [[0, RE.ant], [0.1, RE.pop, (lt) => spring(lt, 0.42, 3.6)]]);
  const hold = clamp((t - 0.25) * 4);
  // tremble on the hold (high frequency, small), and a slow settle of the jaw
  const tr = hold * (1 - clamp((t - 1.1) * 2));
  // a second, smaller pop at 0.6 s: the double take ("per HOUR?")
  const dt = spring(t - 0.6, 0.4, 4) - spring(t - 0.6 - 0.12, 0.4, 4) * 0.4;
  s = merge(s, { look: [Math.sin(t * 71) * 0.06 * tr, Math.cos(t * 59) * 0.05 * tr], tilt: Math.sin(t * 47) * 0.9 * tr, fxAmt: clamp((t - 0.1) * 8),
    eyeScale: s.eyeScale + 0.1 * dt, hsq: s.hsq - 0.08 * dt, browL: { ...s.browL, dy: s.browL.dy - 6 * dt }, browR: { ...s.browR, dy: s.browR.dy - 6 * dt }, earL: s.earL - 6 * dt, earR: s.earR - 6 * dt });
  return s;
}
function orbitShot(t, F) {
  const L = F.long;
  const cx = L ? 1320 : 500, cy = L ? 470 : 880, r = L ? 230 : 225, ro = L ? 300 : 295;
  const a = -90 + t * 260, R2 = Math.PI / 180;
  const px = cx + ro * Math.cos(a * R2), py = cy + ro * Math.sin(a * R2);
  let g = earth(cx, cy, r) + circle(cx, cy, ro, { fill: 'none', stroke: PAPER, 'stroke-width': 5 });
  // trail: a short amber arc behind the station
  const a0 = a - 50, P0 = [cx + ro * Math.cos(a0 * R2), cy + ro * Math.sin(a0 * R2)];
  g += el('path', { d: `M${n(P0[0])},${n(P0[1])} A${ro},${ro} 0 0 1 ${n(px)},${n(py)}`, stroke: AMBER, 'stroke-width': 10, ...SPEC });
  g += station(px, py, a + 90, L ? 1.1 : 1.2);
  const gx = L ? 96 : 40, gy = L ? 330 : 500;
  const pop = clamp(spring(t - 0.35, 0.5, 3.5));
  if (t > 0.35) g += `<g transform="translate(${gx} ${gy}) scale(${n(0.6 + 0.4 * pop)})">` + big(0, 0, '17,500', { size: L ? 220 : 230 }) + mono(6, L ? 52 : 56, 'MILES PER HOUR · 28,000 KM PER HOUR', { size: L ? 22 : 24 }) + '</g>';
  return g;
}
SC.reaction = {
  render(t, F) {
    const L = F.long, CUT0 = 1.2, CUT1 = 2.2;
    const caps = capAt(t, [['is', '17,500', 'miles'], ['per', 'hour.']], [0.1, 0.35, 0.7, 0.9, 1.05]);
    if (t < CUT0 || t >= CUT1) {
      // the diagram shot, with the small cat on the caption floor (as in the Short today)
      const ty = t >= CUT1 ? t - CUT1 + 1.3 : t;
      let g = orbitShot(ty, F);
      const small = M_cat.draw({ expression: 'wow', pose: 'point', pointAngle: L ? -10 : -118, blink: blinkAt(t, [0.6]) });
      g += `<g transform="translate(${L ? 250 : 940} ${L ? 820 - 540 * 0.3 : 1196 - 540 * 0.34}) scale(${L ? 0.3 : 0.34})">${small}</g>`;
      return { art: g, kicker: 'How does that work', caps: t >= CUT1 ? capAt(t - CUT1, [['The', 'crew'], ['floats']], [0.05, 0.25, 0.45]) : caps, credit: 'Source: NASA' };
    }
    const lt = t - CUT0;
    const s = reactionFace(lt);
    // the cut-in is the one amber-ground frame in the video: it reads as a different camera at a glance
    const bg = rect(0, 0, F.W, F.H, { fill: AMBER });
    const k = L ? 1.9 : 1.9;
    const art = bg + cat(s, F.W / 2, L ? 480 : 790, k, { lk: 0.8 });
    return { art, kicker: 'How does that work', caps: capAt(t, [['is', '17,500', 'miles'], ['per', 'hour.']], [0.1, 0.35, 0.7, 0.9, 1.05]), credit: 'Source: NASA' };
  },
};

// ============================================================ 2. DEADPAN TO CAMERA
// Straight into the lens, flat lids, one brow, a flat mouth, no motion lines. Nothing moves but one slow blink.
const DP = X({ lidL: 0.5, lidR: 0.5, lowL: 0.06, lowR: 0.06, browL: { dy: 6, a: 0 }, browR: { dy: -44, a: -12 }, look: [0, 0.02],
  mouth: { w: 26, sm: 0, op: 0, sk: 0.35, flat: 1 }, earL: 16, earR: 10, earSqL: 0.94, earSqR: 0.94 });
SC.deadpan = {
  render(t, F) {
    const L = F.long;
    const s = merge(DP, { blink: blinkAt(t, [1.3]) * 1, earL: 16 + 10 * bump(win(t, 2.0, 2.3)) });
    const art = cat(s, F.W / 2, L ? 470 : 820, L ? 2.0 : 1.95, { lk: 0.7 });
    return { art, kicker: 'How does that work', caps: capAt(t, [['Do', 'not', 'say'], ['zero', 'gravity.']], [0, 0.2, 0.35, 0.55, 0.8], true) };
  },
};

// ============================================================ 3. TOO CLOSE TO THE LENS
// He leans in until his face is cropped: one huge disc eye inspecting the camera, the ring eye squinting,
// the mic boom across the bottom, and a paw tapping the glass (a flat amber ring on contact).
const TC = X({ tilt: -4, eyeSL: 1.12, eyeSR: 0.92, lidL: 0.04, lidR: 0.36, lidAR: 8, pupil: 'big', pw: 0.95, glint: 1, look: [0.12, 0.05],
  browL: { dy: -46, a: -8 }, browR: { dy: 10, a: 14 }, mouth: { w: 18, sm: 0.15, op: 0, sk: 0.3 }, earL: -6, earR: 20 });
// a paw pressed flat on the glass, seen from the far side: the mitten with three finger bumps, fingers up
function pressedPaw(x, y, k, rot, squash) {
  // palm and four toes, flattened a little more on each hit; pads in a dark amber tone (no new colors)
  const shapes = [['ellipse', { cx: 0, cy: 18, rx: 52, ry: 44 }], ['circle', { cx: -44, cy: -34, r: 19 }], ['circle', { cx: -16, cy: -56, r: 21 }],
    ['circle', { cx: 16, cy: -56, r: 21 }], ['circle', { cx: 44, cy: -34, r: 19 }]];
  const sil = shapes.map(([tg, a]) => el(tg, { ...a, fill: PAPER, stroke: PAPER, 'stroke-width': 16 })).join('');
  const fill = shapes.map(([tg, a]) => el(tg, { ...a, fill: INK })).join('');
  const pad = tint(0.55);
  const pads = el('path', { d: 'M-26,30 C-30,4 -14,-2 0,8 C14,-2 30,4 26,30 C22,44 -22,44 -26,30 Z', fill: pad })
    + circle(-40, -30, 9, { fill: pad }) + circle(-14, -50, 10, { fill: pad }) + circle(14, -50, 10, { fill: pad }) + circle(40, -30, 9, { fill: pad });
  // the forearm, running out of the bottom of the frame
  const arm = el('path', { d: 'M0,50 L10,520', stroke: PAPER, 'stroke-width': 76, 'stroke-linecap': 'round' }) + el('path', { d: 'M0,50 L10,520', stroke: INK, 'stroke-width': 60, 'stroke-linecap': 'round' });
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(k * (1 + 0.1 * squash))} ${n(k * (1 - 0.08 * squash))})">${arm}${sil}${fill}${pads}</g>`;
}
SC.tooclose = {
  photos: {},
  render(t, F) {
    const L = F.long;
    // lean in: anticipation back, then in fast with overshoot; taps at 1.0 and 1.3
    // anticipation (a small lean back), in fast with overshoot, then snap back out at 2.3 s
    const lean = (spring(t - 0.25, 0.5, 2.6) - 0.15 * bump(win(t, 0, 0.25))) * (1 - EASE.exit(win(t, 2.3, 2.6)));
    const kk = (L ? 1.2 : 1.3) + ((L ? 4.0 : 4.4) - (L ? 1.2 : 1.3)) * lean;
    const taps = [0.95, 1.3], tp = taps.map((a) => win(t, a, a + 0.3));
    const hit = Math.max(...tp.map((q) => bump(clamp(q * 2))));
    const s = merge(TC, { blink: blinkAt(t, [2.2]), headDy: -6 * hit, eyeSL: TC.eyeSL + 0.04 * hit });
    const cx = L ? 900 : 520, cy = L ? 440 : 660;
    let art = cat(s, cx, cy, kk, { lk: 0.55 });
    // the paw rises into frame for the taps and presses flat on the glass on each hit
    const pin = clamp(spring(t - 0.7, 0.6, 3)) * (1 - EASE.in(win(t, 1.75, 2.0)));
    const pp = L ? [1560, 1240 - 420 * pin + 24 * hit] : [880, 1760 - 680 * pin + 24 * hit];
    // the glass tap: one flat amber ring per tap, where the paw meets the glass
    let top = '';
    if (pin > 0.01) top += pressedPaw(pp[0], pp[1], L ? 1.6 : 1.7, -12, hit);
    const pw = [pp[0] - 6, pp[1] - 20];
    for (const a of taps) {
      const q = win(t, a + 0.06, a + 0.5); if (q <= 0 || q >= 1) continue;
      top += circle(pw[0], pw[1], 40 + 160 * EASE.out(q), { fill: 'none', stroke: AMBER, 'stroke-width': n(Math.max(2, 14 * (1 - q))) });
    }
    return { art: art + top, kicker: 'How does that work', caps: capAt(t, [['I', 'can', 'hear', 'you'], ['thinking', 'it.']], [0.3, 0.45, 0.6, 0.75, 1.0, 1.3], true) };
  },
};

// ============================================================ 4. SPLIT FRAME
// His face in one panel, the diagram in the other; his eyes lead, the head follows a few frames later.
function splitDiagram(t, F, box) {
  const L = F.long;
  const [x0, y0, w, h] = box;
  const cx = L ? x0 + w / 2 : 760, cy = L ? y0 + h * 0.5 : 1180, r = L ? 210 : 165, ro = L ? 300 : 240;
  const a = -90 + t * 120, R2 = Math.PI / 180;
  const px = cx + ro * Math.cos(a * R2), py = cy + ro * Math.sin(a * R2);
  let g = earth(cx, cy, r) + circle(cx, cy, ro, { fill: 'none', stroke: PAPER, 'stroke-width': 5, 'stroke-dasharray': '2 16', 'stroke-linecap': 'round' });
  const a0 = a - 70, P0 = [cx + ro * Math.cos(a0 * R2), cy + ro * Math.sin(a0 * R2)];
  g += el('path', { d: `M${n(P0[0])},${n(P0[1])} A${ro},${ro} 0 0 1 ${n(px)},${n(py)}`, stroke: AMBER, 'stroke-width': 8, ...SPEC });
  // the fall arrow: toward Earth, from the station
  const ux = (cx - px) / ro, uy = (cy - py) / ro;
  g += el('path', { d: `M${n(px + ux * 34)},${n(py + uy * 34)} L${n(px + ux * 92)},${n(py + uy * 92)}`, stroke: AMBER, 'stroke-width': 6, ...SPEC });
  g += station(px, py, a + 90, 1.0);
  g += L ? mono(x0 + 60, y0 + 70, 'FALLING AROUND THE EARTH', { size: 24 }) : mono(80, y0 + 66, 'FALLING AROUND THE EARTH', { size: 24 });
  return { g, target: [px, py] };
}
SC.split = {
  render(t, F) {
    const L = F.long;
    const panel = L ? [0, 0, 680, F.H] : [0, 0, F.W, 900];
    const dbox = L ? [680, 0, F.W - 680, 800] : [440, 900, 640, 520];
    const d = splitDiagram(t, F, dbox);
    const dl = splitDiagram(t - 0.12, F, dbox).target;   // the head follows the eyes 4 frames late
    const fc = L ? [330, 450] : [540, 500], k = L ? 1.5 : 2.0;
    const look = [clamp((d.target[0] - fc[0]) / 500, -1, 1), clamp((d.target[1] - fc[1]) / 500, -1, 1)];
    const lookH = [clamp((dl[0] - fc[0]) / 500, -1, 1), clamp((dl[1] - fc[1]) / 500, -1, 1)];
    const s = FACE('curious', { tilt: -4 + lookH[0] * 6 + (L ? 0 : -lookH[1] * 3), headDx: lookH[0] * 8, headDy: lookH[1] * 10 - 6, look, pupil: 'round', pw: 1.1,
      browL: { dy: -34, a: -8 }, browR: { dy: -20, a: 6 }, mouth: { w: 18, sm: 0.2, op: 0.3, rnd: 0.8 }, blink: blinkAt(t, [1.6]) });
    let face = cat(s, fc[0], fc[1], k, { lk: 0.7 });
    face = clipTo(panel, face);
    const div = L ? el('line', { x1: 680, y1: 0, x2: 680, y2: F.H, stroke: PAPER, 'stroke-width': 4 }) : el('line', { x1: 0, y1: 900, x2: F.W, y2: 900, stroke: PAPER, 'stroke-width': 4 });
    return { art: d.g + face + div, kicker: L ? 'How does that work' : null, caps: capAt(t, L ? [['It', 'keeps', 'falling.']] : [['It', 'keeps'], ['falling.']], [0, 0.2, 0.45]), credit: 'Source: NASA' };
  },
};

// ============================================================ 5. EYES ONLY
// An extreme close-up of the echo-mark eyes: the logo, alive. They narrow on the punchline, then snap open.
const EY = {
  open: X({ look: [0, 0], pupil: 'tall', pw: 1 }),
  narrow: X({ lidL: 0.6, lidR: 0.6, lidAL: 6, lidAR: 6, lowL: 0.14, lowR: 0.14, browL: { dy: 30, a: 12 }, browR: { dy: 22, a: 6 }, look: [0.25, 0], pupil: 'tall', pw: 0.9, mouth: { w: 22, sm: 0, sk: 0.6, flat: 1 } }),
};
SC.eyes = {
  render(t, F) {
    const L = F.long;
    const s0 = track(t, [[0, EY.open], [0.35, EY.narrow, IO(0.65)], [2.0, EY.open, SPR(0.5, 4)]]);
    // the look slides from one side to the other while narrowed (suspicion), eyes lead
    const lk = 0.25 * Math.sin(clamp((t - 1.0) / 0.9) * Math.PI * 1.0);
    const s = merge(s0, { look: [s0.look[0] * (t < 1.0 ? 1 : 0) + (t >= 1.0 && t < 1.9 ? 0.35 - 0.7 * EASE.io(win(t, 1.1, 1.7)) : 0), 0], blink: blinkAt(t, [2.35, 2.52]) });
    void lk;
    const art = cat(L ? merge(s, { tilt: 6 }) : s, L ? 1000 : F.W / 2, L ? 380 : 740, L ? 4.4 : 4.3, { lk: 0.5 });
    return { art, kicker: 'How does that work', caps: capAt(t, L ? [['It', 'never', 'lands.']] : [['It', 'never'], ['lands.']], [0.1, 0.3, 0.6]) };
  },
};

// ============================================================ 6. SIDE-EYE
// The claim on one side (the floating astronaut), his face filling the other side, eyes sliding to it.
const SE = X({ tilt: 5, lidL: 0.46, lidR: 0.52, lidAL: 4, lidAR: -4, look: [-1.05, -0.2], pupil: 'tall', pw: 0.95,
  browL: { dy: -6, a: 10 }, browR: { dy: -42, a: -10 }, mouth: { w: 24, sm: -0.1, sk: -0.8, flat: 1 }, earL: 34, earR: 4, earSqL: 0.9, headDx: 6 });
SC.sideeye = {
  photos: { float: IMG + 'float.jpg' },
  render(t, F) {
    const L = F.long;
    // the eyes snap to the claim first (2 frames), the lids drop, the head follows 4 frames later on a spring;
    // a brow twitch on the hold; then the eyes come back to the lens for a beat ("are you seeing this?")
    const tgt = L ? [-1.05, -0.2] : [-1.05, -0.5];
    const eyeTo = clamp((t - 0.3) / (2 / 30)) * (1 - clamp((t - 2.15) / (2 / 30)));
    const lidW = EASE.out(win(t, 0.3, 0.5));
    const headW = spring(t - 0.43, 0.55, 2.8) * (1 - 0.6 * EASE.io(win(t, 2.2, 2.45)));
    const s0 = X({ look: [0, 0] });
    let s = mixS(s0, SE, lidW);
    s = merge(s, { look: [tgt[0] * eyeTo, tgt[1] * eyeTo], tilt: SE.tilt * headW, headDx: SE.headDx * headW,
      browR: { dy: SE.browR.dy * lidW - 14 * bump(win(t, 1.25, 1.5)), a: SE.browR.a }, blink: blinkAt(t, [1.85]) });
    // the photo: the astronaut up and left, the rest of it behind his face
    const ph = L ? { name: 'float', x: -260, y: -200, w: 2200, h: 1503 } : { name: 'float', x: -977, y: 0, w: 3220, h: 2200 };
    const art = cat(s, L ? 1380 : 720, L ? 520 : 1000, L ? 1.75 : 1.75, { lk: 0.7 });
    const caps = L ? capAt(t, [['Many', 'people', 'think', 'gravity', 'does', 'not'], ['exist', 'up', 'there,']], [0, 0.12, 0.25, 0.4, 0.55, 0.65, 0.8, 0.95, 1.05])
      : capAt(t, [['So', 'why', 'do'], ['astronauts', 'float?']], [0, 0.15, 0.3, 0.45, 0.8]);
    return { photos: [ph], art, kicker: 'How does that work', caps, credit: 'NASA' };
  },
};

// ============================================================ 7. THINKING
// Paw to chin, eyes up and to the side, mouth pushed to one corner, a thought drawn in the house line style:
// three rising dots and a ring that holds a tiny version of the next diagram (Newton's cannon).
const TH = X({ tilt: -8, headDy: 6, look: [0.75, -0.85], pupil: 'round', pw: 1.0, lidL: 0.12, lidR: 0.22, lidAR: -6,
  browL: { dy: -10, a: 8 }, browR: { dy: -46, a: -6 }, mouth: { w: 17, sm: 0, sk: 1, op: 0, flat: 1 }, earL: 6, earR: -14,
  armR: { a: -40, r: 0.7, paw: 'mitt', pa: 0, fr: 1, tx: 20, ty: -70, b: -0.7, tw: 1, th: 1 }, armL: { a: 86, r: 0.95, b: -0.2 } });
function newtonMini(cx, cy, R, p) {
  // Earth arc, the mountain on top, the cannon, the ball's path landing farther away (p 0..1 draws it)
  let g = `<g transform="translate(${n(cx)} ${n(cy)})">`;
  const er = R * 0.78;
  g += `<clipPath id="nm"><circle cx="0" cy="0" r="${n(R - 6)}"/></clipPath><g clip-path="url(#nm)">`;
  g += circle(0, er * 0.9, er, { fill: tint(0.26), stroke: AMBER, 'stroke-width': 5 });
  const top = er * 0.9 - er;
  g += el('path', { d: `M${n(-R * 0.22)},${n(top + 6)} L0,${n(top - R * 0.32)} L${n(R * 0.22)},${n(top + 6)}`, fill: INK, stroke: PAPER, 'stroke-width': 5, 'stroke-linejoin': 'round' });
  g += rect(-6, top - R * 0.32 - 14, 34, 14, { fill: PAPER, rx: 4, transform: `rotate(-12 0 ${n(top - R * 0.32)})` });
  // the arc: from the cannon, curving down to land on the right
  const P0 = [30, top - R * 0.36], C = [R * 0.62, top - R * 0.42], P1 = [R * 0.74, top + R * 0.22];
  const d = `M${n(P0[0])},${n(P0[1])} Q${n(C[0])},${n(C[1])} ${n(P1[0])},${n(P1[1])}`;
  g += el('path', { d, stroke: AMBER, 'stroke-width': 5, 'stroke-dasharray': '3 12', pathLength: 100, 'stroke-dashoffset': 0, ...SPEC, opacity: n(clamp(p * 3)) });
  const u = clamp(p), q = [(1 - u) * (1 - u) * P0[0] + 2 * (1 - u) * u * C[0] + u * u * P1[0], (1 - u) * (1 - u) * P0[1] + 2 * (1 - u) * u * C[1] + u * u * P1[1]];
  g += circle(q[0], q[1], 9, { fill: AMBER });
  g += '</g>' + circle(0, 0, R, { fill: 'none', stroke: PAPER, 'stroke-width': 6 }) + '</g>';
  return g;
}
SC.think = {
  render(t, F) {
    const L = F.long;
    const s = merge(mixS(X({ look: [0, 0] }), TH, spring(t - 0.1, 0.6, 2.6)), { blink: blinkAt(t, [2.4]), look: [0.75 + 0.05 * Math.sin(t * 2), -0.85] });
    const fc = L ? [620, 450] : [400, 850], k = L ? 1.7 : 1.6;
    let art = cat(s, fc[0], fc[1], k, { lk: 0.7 });
    // the thought: three rising dots, then the ring
    const bub = L ? [1330, 300, 210] : [870, 370, 160];
    const dots = L ? [[1000, 400, 14], [1050, 365, 19], [1100, 330, 25]] : [[790, 640, 13], [815, 585, 18], [835, 530, 22]];
    const appear = (i) => clamp(spring(t - 0.4 - i * 0.12, 0.5, 4));
    dots.forEach(([x, y, r], i) => { const a = appear(i); if (a > 0.01) art += circle(x, y, r * a, { fill: INK, stroke: PAPER, 'stroke-width': 6 }); });
    const ab = appear(3);
    if (ab > 0.01) art += `<g transform="translate(${bub[0]} ${bub[1]}) scale(${n(ab)}) translate(${-bub[0]} ${-bub[1]})">` + circle(bub[0], bub[1], bub[2], { fill: INK }) + newtonMini(bub[0], bub[1], bub[2], clamp((t - 0.9) / 1.2)) + '</g>';
    return { art, kicker: 'How does that work', caps: capAt(t, L ? [['Newton’s', 'answer:', 'a', 'cannon', 'on', 'a'], ['very', 'tall', 'mountain.']] : [['Newton’s', 'answer:'], ['a', 'cannon']], L ? [0, 0.3, 0.6, 0.7, 1.0, 1.1, 1.2, 1.35, 1.5] : [0, 0.3, 0.6, 0.7]), credit: 'Source: NASA' };
  },
};

// ============================================================ 8. THE HEADSET (DOWNLINK)
// He presses the viewer-left ear cup as the signal arrives; the eyes widen at the news, the free ear pricks up.
const DL = {
  listen: X({ tilt: 7, look: [-0.5, -0.1], lidL: 0.2, lidR: 0.24, browL: { dy: -8, a: 10 }, browR: { dy: -20, a: 4 }, mouth: { w: 20, sm: 0, op: 0 }, earL: 10, earR: -10,
    armL: { a: -80, r: 0.9, b: 0.9, paw: 'open', pa: -10, fr: 1, tx: 236, ty: -236, tw: 1, th: 1 } }),
  news: X({ tilt: 2, look: [0, 0], eyeScale: 1.28, pupil: 'dot', pw: 1.05, glint: 0, browL: { dy: -70, a: -6 }, browR: { dy: -64, a: 4 }, mouth: { w: 26, op: 0.75, rnd: 1, sm: 0, H: 80 }, jaw: 0.25, hsq: -0.15,
    earL: -6, earR: -34, earSqR: 1.12, armL: { a: -80, r: 0.9, b: 0.9, paw: 'open', pa: -10, fr: 1, tx: 236, ty: -236, tw: 1, th: 1 } }),
};
SC.downlink = {
  photos: { station: IMG + 'station.jpg' },
  render(t, F) {
    const L = F.long;
    const s0 = track(t, [[0, X({ look: [0, 0], armL: DL.listen.armL, earL: 10 })], [0, DL.listen, OUT(0.35)], [1.0, DL.news, SPR(0.45, 3.4)]]);
    const s = merge(s0, { blink: blinkAt(t, [0.7]), twitchR: bump(win(t, 1.0, 1.15)) });
    const fc = L ? [1080, 480] : [650, 840], k = L ? 1.85 : 1.65;
    const ph = L ? { name: 'station', x: -40, y: -120, w: 2000, h: 1333 } : { name: 'station', x: -980, y: -60, w: 3000, h: 2000 };
    // the cup is at rig (-230, -228); the arcs arrive from the viewer-left
    const cup = [fc[0] - 236 * k, fc[1] + 8 * k];
    const sig = signal(cup[0] - 30, cup[1], -1, (t * 0.9) % 1, L ? 0.9 : 1) ;
    const dim = rect(0, 0, F.W, F.H, { fill: INK, opacity: 0.35 });
    const art = dim + sig + cat(s, fc[0], fc[1], k, { lk: 0.75 });
    return { photos: [ph], art, kicker: 'How does that work', caps: capAt(t, [['The', 'space', 'station'], ['is', 'falling.']], [0.2, 0.4, 0.6, 1.0, 1.15]), credit: 'NASA' };
  },
};
