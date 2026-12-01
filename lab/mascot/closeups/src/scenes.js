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
// keyframes: [[t, state, ease(lt) -> u]], the ease of a key shapes the move INTO it, lt in seconds since the previous key
function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, s1, e] = keys[i], [t0, s0] = keys[i - 1];
    const nxt = keys[i + 1];
    if (t < t1 || !nxt || t < nxt[0]) {
      const u = e ? e(t - t0, t1 - t0) : EASE.io((t - t0) / (t1 - t0));
      if (t < t1 || !nxt) return mixS(s0, s1, t >= t1 && !e ? 1 : u);
      return mixS(s0, s1, u);
    }
  }
  return keys[keys.length - 1][1];
}
// ease helpers for track: a spring that lands on the key (overshoot), a snap, a smooth io
const SPR = (z = 0.5, f = 3.2) => (lt) => spring(lt, z, f);
const SNAP = (fr = 2) => (lt) => clamp(lt / (fr / 30));
const IO = () => (lt, d) => EASE.io(lt / d);
const OUT = () => (lt, d) => EASE.out(lt / d);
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

// ------------------------------------------------------------ test: neutral, face fills the frame
SC.test = {
  render(t, F) {
    const s = merge(EXPR.neutral, { blink: 0 });
    const k = F.long ? 2.0 : 1.95;
    return {
      art: cat(s, F.W / 2, F.long ? 470 : 820, k),
      kicker: 'How does that work',
      caps: { lines: [['For', 'the', 'station,'], ['that', 'speed']], n: 5 },
      credit: 'Source: NASA',
    };
  },
};
