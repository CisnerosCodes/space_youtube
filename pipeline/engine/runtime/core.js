// core.js: the Downlink Cat page runtime (shared by every Short the engine builds).
// Every frame is a pure function of the frame number f: renderAt(t) -> f = round(t * 30).
// Layers, back to front: the picture canvas (every shot, transitions, the amber dot, motion blur),
// the cat (SVG), then the fixed chrome in the DOM (kicker, chip, captions, credit).
'use strict';
const E = (() => {
  // format: "short" (1080 x 1920, the default) or "long" (1920 x 1080, a chapter of a long-form video)
  const LONG = PLAN.format === 'long';
  const FPS = 30, WID = LONG ? 1920 : 1080, HEI = LONG ? 1080 : 1920;
  const C = { ink: '#0B0B0C', paper: '#F2EFE8', amber: '#F5B83D', muted: '#8C8A85' };
  // one flat color per series (kicker mark, hook accent, secondary diagram strokes); amber stays the brand accent
  const SERIES_COLOR = { 'LAUNCH DAY': '#FF7A45', 'JUST DISCOVERED': '#6FD3EE', 'HOW DOES THAT WORK': '#F5B83D', 'BY THE NUMBERS': '#B6E04C', 'WHAT IF': '#B79CFF', 'SPACE HISTORY': '#D9C7A0' };
  C.series = SERIES_COLOR[PLAN.series] ?? C.amber;
  C.second = C.series === C.amber ? C.paper : C.series;       // secondary strokes: the series color, or paper when the series is amber
  const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixHex = (a, b, t) => { const A = hex2(a), B = hex2(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const tint = (hex, t) => mixHex(C.ink, hex, t);              // a flat shade of a token color on ink (body fills)
  C.fill = tint(C.series, 0.26); C.fill2 = tint(C.series, 0.14);
  // 'loop' (no outro, the last frame runs into frame 0), 'next' (the NEXT card), or 'cut' (a long-form chapter: it simply ends)
  const ENDING = PLAN.ending ?? 'next';
  // fixed layout. Short: design-system/tokens.motion-v1.json positions. Long: the landscape zones (README, "Long format"):
  // a 5% margin all round (text x 96 to 1824, y 54 to 1026), kicker top left, the stage y 140 to 790, captions as
  // one or two lines along the lower third (y 820 to 986), the credit slot bottom left (its bottom edge at y 1026).
  const L = LONG ? {
    kickerY: 58, chipY: 112, giantTop: 150, giantTopChip: 196, contentTop: 150, contentBottom: 790,
    captionTop: 820, floor: 820, creditBottom: 1026, textX0: 96, textX1: 1824, giantX: 96,
    textY0: 54, textY1: 812, cx: 960, cy: 470, stageY0: 140, stageY1: 790,
    capPx: 62, capLH: 68, capPadX: 14, capPadY: 6, capGap: 6, capMaxW: 1340, capWords: 8,
    frameX: { left: 600, center: 960, right: 1320 }, frameY: { top: 400, center: 470, bottom: 560 },
    catSafe: [50, 50, 1820, 800], catX: { left: 250, right: 1670, center: 960 }, lookY: 470, capClamp: [140, 1780],
    fillBand: [330, 790], headMaxW: 1000, numMaxW: 860, numMax: 250, asideTo: [1500, 1190], creditMaxW: 1300, lensR: 300,
  } : {
    kickerY: 246, chipY: 302, giantTop: 314, giantTopChip: 374, contentTop: 330, contentBottom: 1140,
    captionTop: 1196, floor: 1196, creditBottom: 1498, textX0: 80, textX1: 900, giantX: 40,
    textY0: 240, textY1: 1160, cx: 540, cy: 760, stageY0: 300, stageY1: 1150,
    capPx: 90, capLH: 96, capPadX: 16, capPadY: 8, capGap: 8, capMaxW: 820, capWords: 4,
    frameX: { left: 360, center: 540, right: 720 }, frameY: { top: 640, center: 760, bottom: 900 },
    catSafe: [40, 200, 900, 1300], catX: { left: 190, right: 790, center: 540 }, lookY: 900, capClamp: [100, 880],
    fillBand: [640, 1150], headMaxW: null, numMaxW: null, numMax: 340, asideTo: [770, 1640], creditMaxW: 796, lensR: 330,
  };
  const SERIES_MARK = {
    'LAUNCH DAY': { d: 'M14 3 L26 25 H2 Z', fill: true },
    'JUST DISCOVERED': { d: 'M14 1 L27 14 L14 27 L1 14 Z', fill: true },
    'HOW DOES THAT WORK': { d: 'M5 14 A9 9 0 1 0 23 14 A9 9 0 1 0 5 14 M14 1 V27 M1 14 H27', fill: false },
    'BY THE NUMBERS': { d: 'M2 17 H8 V25 H2 Z M11 10 H17 V25 H11 Z M20 3 H26 V25 H20 Z', fill: true },
    'WHAT IF': { d: 'M2 14 H11 M11 14 L24 5 M11 14 L24 23 M20 3 H25 V8 M20 25 H25 V20', fill: false },
    'SPACE HISTORY': { d: 'M4 2 H24 V5 L16 14 L24 23 V26 H4 V23 L12 14 L4 5 Z', fill: true },
  };

  // ================================================================ easing, springs, noise
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t, sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) { const e = sx(t) - x, d = dx(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
      let lo = 0, hi = 1;
      for (let i = 0; i < 30 && Math.abs(sx(t) - x) > 1e-6; i++) { if (sx(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return sy(t);
    };
  }
  const enter = bezier(0.16, 1, 0.3, 1), move = bezier(0.76, 0, 0.24, 1), exitE = bezier(0.7, 0, 0.84, 0);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const elerp = (a, b, t) => a * Math.pow(b / a, t);
  const k = (f, a, d, e = (x) => x) => e(clamp01(d <= 0 ? (f >= a ? 1 : 0) : (f - a) / d));
  function spring(t, zeta, fr) {
    if (t <= 0) return 0;
    const w = 2 * Math.PI * fr, wd = w * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
  }
  const sp = (df, zeta = 0.7, fr = 4) => (df <= 0 ? 0 : spring(df / FPS, zeta, fr));
  const punch = (f, list, amt = 0.04) => list.reduce((p, pf) => p * (1 + amt * sp(f - pf)), 1);
  // count-up: spring zeta 0.8, f 2, monotonic (running peak), capped at 1
  const countU = (f, a) => { let p = 0; for (let q = a; q <= f; q++) p = Math.max(p, spring((q - a + 1) / FPS, 0.8, 2)); return Math.min(1, p); };
  const slam = (df) => 1.12 - 0.12 * enter(clamp01(df / 5));
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ================================================================ words and anchors
  const W = CAPTIONS.words.map((w) => ({ ...w, f: Math.round(w.start * FPS), fe: Math.round(w.end * FPS), key: String(w.text).toLowerCase().replace(/[^a-z0-9]/g, '') }));
  const AF = PLAN.anchors;
  function A(s) {
    if (typeof s === 'number') return s;
    if (!(s in AF)) throw new Error('engine: anchor not resolved by the builder: ' + s);
    return AF[s];
  }
  const Ao = (s, d) => (s == null ? d : A(s));
  const LASTWORD = W[W.length - 1];
  const WM = LASTWORD.fe + 3;                                       // the wordmark dot lands after the last word (ending "next")
  // ending "next": the narration, then a 48-frame hold for the sonic logo.
  // ending "loop": no hold. The length is a whole number of beats at 120 BPM (15 frames) so the bed loops on
  // the beat: the first beat boundary at or after the last word plus 3 frames (and after the audio's own end
  // when that is within 0.4 s of the last word). The tail after the last word is therefore under 0.9 s.
  const BEAT = 15;
  const loopEnd = Math.max(LASTWORD.fe + 3, Math.min(Math.ceil(CAPTIONS.duration * FPS - 1e-6), LASTWORD.fe + 12));
  // ending "cut" (a long-form chapter): the chapter ends 0.3 s after its last word (or when its audio ends, if that is sooner)
  const cutEnd = Math.max(LASTWORD.fe + 3, Math.min(LASTWORD.fe + 9, Math.ceil(CAPTIONS.duration * FPS - 1e-6) + 6));
  const NF = ENDING === 'loop' ? BEAT * Math.ceil(loopEnd / BEAT) : ENDING === 'cut' ? cutEnd : Math.max(Math.ceil(CAPTIONS.duration * FPS - 1e-6), WM + 48);
  const LAST = NF - 1;

  // ================================================================ text markup and canvas text
  // "*amber*" and "_muted_" spans; everything else paper (or the default color given)
  function markup(s, base = C.paper, accent = C.amber) {
    const out = []; const re = /(\*[^*]+\*|_[^_]+_)/g; let i = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > i) out.push({ t: s.slice(i, m.index), c: base });
      out.push({ t: m[0].slice(1, -1), c: m[0][0] === '*' ? accent : C.muted });
      i = m.index + m[0].length;
    }
    if (i < s.length) out.push({ t: s.slice(i), c: base });
    return out;
  }
  const plain = (s) => String(s).replace(/[*_]/g, '');
  const FONT = {
    giant: (g, px) => { g.font = `800 ${px}px Archivo`; g.fontStretch = 'semi-expanded'; g.letterSpacing = '0px'; },
    headline: (g, px = 88) => { g.font = `800 ${px}px Archivo`; g.fontStretch = 'semi-expanded'; g.letterSpacing = '0px'; },
    wordmark: (g, px = 64) => { g.font = `800 ${px}px Archivo`; g.fontStretch = 'expanded'; g.letterSpacing = '0px'; },
    mono: (g, px = 28) => { g.font = `500 ${px}px 'IBM Plex Mono'`; g.fontStretch = 'normal'; g.letterSpacing = '0px'; },
    label: (g, px = 24) => { g.font = `500 ${px}px 'IBM Plex Mono'`; g.fontStretch = 'normal'; g.letterSpacing = (px * 0.05).toFixed(2) + 'px'; },
  };
  const mctx = document.createElement('canvas').getContext('2d');
  const CAP = {};                                                 // measured cap heights (fraction of size)
  function measureFonts() {
    FONT.giant(mctx, 100); CAP.giant = mctx.measureText('0').actualBoundingBoxAscent / 100;
    FONT.giant(mctx, 100); CAP.digit = Math.max(...'0123456789'.split('').map((d) => mctx.measureText(d).width)) / 100;
    FONT.headline(mctx, 100); CAP.headline = mctx.measureText('H').actualBoundingBoxAscent / 100;
  }
  // width of giant text with tabular digits (each digit takes the widest digit's advance)
  function giantWidth(text, px) {
    FONT.giant(mctx, px); let w = 0;
    for (const ch of text) w += /\d/.test(ch) ? CAP.digit * px : mctx.measureText(ch).width;
    return w;
  }
  // the hook text in 2 to 4 headline lines of similar width (used when the shot list gives no "lines")
  function wrapHook(text) {
    const ws = String(text).split(/\s+/).filter(Boolean);
    let best = null;
    const rec = (i, lines) => {
      if (i === ws.length) { const wd = lines.map((l) => headlineWidth(l.join(' '), 100)), cost = Math.max(...wd) * (1 + 0.12 * lines.length) + (Math.max(...wd) - Math.min(...wd)) * 0.3; if (!best || cost < best.cost) best = { cost, lines: lines.map((l) => l.join(' ')) }; return; }
      if (lines.length < (LONG ? 2 : 4)) rec(i + 1, [...lines, [ws[i]]]);       // the landscape frame takes two wide lines
      if (lines.length) rec(i + 1, [...lines.slice(0, -1), [...lines[lines.length - 1], ws[i]]]);
    };
    rec(0, []);
    return best.lines;
  }
  function monoWidth(text, px = 28, kind = 'mono') { FONT[kind](mctx, px); return mctx.measureText(plain(text)).width; }
  function headlineWidth(text, px = 88) { FONT.headline(mctx, px); return mctx.measureText(plain(text).toUpperCase()).width; }

  // text rectangles registered while checking (screen coordinates), for the layout check
  const TXT = { on: false, list: [] };
  function regText(g, x, y, w, h, kind) {
    if (!TXT.on || g.__probe) return;
    const m = g.getTransform();
    const p = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]);
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    TXT.list.push({ kind, x: Math.min(...xs), y: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), moving: !!g.__moving });
  }
  // giant text, top-left at (x, top); returns [w, h]. Digits on fixed advances (tabular numerals).
  function drawGiant(g, text, x, top, px, color = C.amber, opt = {}) {
    const h = CAP.giant * px, w = giantWidth(text, px);
    if (track(g, x, top + h / 2)) return [w, h];
    if (opt.box) { g.fillStyle = C.ink; g.fillRect(x - 16, top - 16, w + 32, h + 32); }
    FONT.giant(g, px); g.fillStyle = color; g.textBaseline = 'alphabetic';
    let cx = x;
    for (const ch of text) {
      if (/\d/.test(ch)) { const cw = g.measureText(ch).width; g.fillText(ch, cx + (CAP.digit * px - cw) / 2, top + h); cx += CAP.digit * px; }
      else { g.fillText(ch, cx, top + h); cx += g.measureText(ch).width; }
    }
    regText(g, x, top, w, h, 'giant');
    return [w, h];
  }
  // one line of mono text with markup, in an ink box; (x, y) = top-left of the box. Returns [w, h] of the box.
  function drawMono(g, text, x, y, opt = {}) {
    const px = opt.px ?? 28, kind = opt.kind ?? 'mono', padY = opt.padY ?? 6, padX = opt.padX ?? 12;
    const lh = px === 24 ? 28 : Math.round(px * 1.3);
    FONT[kind](g.__probe ? mctx : g, px);
    const segs = markup(kind === 'label' || opt.upper ? String(text).toUpperCase() : String(text), opt.color ?? C.paper, opt.accent ?? C.amber);
    const w = segs.reduce((s, q) => s + (g.__probe ? mctx : g).measureText(q.t).width, 0) + 2 * padX, h = lh + 2 * padY;
    if (track(g, x, y)) return [w, h];
    if (opt.box !== false) { g.fillStyle = opt.boxColor ?? C.ink; g.fillRect(x, y, w, h); }
    g.textBaseline = 'middle'; let cx = x + padX;
    for (const q of segs) { g.fillStyle = q.c; g.fillText(q.t, cx, y + padY + lh / 2 + 1); cx += g.measureText(q.t).width; }
    regText(g, x + padX, y + padY, w - 2 * padX, lh, kind);
    return [w, h];
  }
  // headline line (Archivo 800 width 112, uppercase) with markup; (x, top); returns [w, h]
  function drawHeadline(g, text, x, top, opt = {}) {
    const px = opt.px ?? 88, h = CAP.headline * px;
    const segs = markup(text.toUpperCase(), opt.color ?? C.paper, opt.accent ?? C.amber);
    FONT.headline(g.__probe ? mctx : g, px);
    const w = segs.reduce((s, q) => s + (g.__probe ? mctx : g).measureText(q.t).width, 0);
    if (track(g, x, top + h / 2)) return [w, h];
    if (opt.box) { g.fillStyle = C.ink; g.fillRect(x - 14, top - 14, w + 28, h + 28); }
    g.textBaseline = 'alphabetic'; let cx = x;
    for (const q of segs) { g.fillStyle = q.c; g.fillText(q.t, cx, top + h); cx += g.measureText(q.t).width; }
    regText(g, x, top, w, h, 'headline');
    return [w, h];
  }

  // ================================================================ canvas drawing helpers (probe-aware)
  // In probe mode (g.__probe) nothing is drawn: tracked points are recorded in screen space so the
  // motion blur can measure how far things move between two sub-frame times.
  let PROBE = null;
  function track(g, ...pts) {
    if (!g.__probe) return false;
    const m = g.getTransform();
    for (let i = 0; i < pts.length; i += 2) PROBE.push(m.a * pts[i] + m.c * pts[i + 1] + m.e, m.b * pts[i] + m.d * pts[i + 1] + m.f);
    return true;
  }
  function dot(g, x, y, r = 11, color = C.amber, alpha = 1) {
    if (track(g, x, y)) return;
    g.save(); g.globalAlpha *= alpha; g.fillStyle = color; g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); g.fill(); g.restore();
  }
  function ring(g, x, y, r, w = 4, alpha = 1, dash = null, color = C.amber) {
    if (track(g, x, y)) return;
    if (r <= 0.1) return;
    g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineWidth = w; if (dash) g.setLineDash(dash);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.restore();
  }
  function line(g, pts, w = 4, dash = null, alpha = 1, color = C.amber) {
    if (g.__probe || pts.length < 2) return;
    g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.restore();
  }
  function inkDisc(g, x, y, r) { if (g.__probe) return; g.save(); g.fillStyle = C.ink; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore(); }
  // part of a polyline by arc length fraction [u0, u1]
  function polyLen(pts) { let s = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(s); } return { s, acc }; }
  function polyAt(pts, u, PL = polyLen(pts)) {
    const d = clamp01(u) * PL.s; let i = 1; while (i < pts.length - 1 && PL.acc[i] < d) i++;
    const a = pts[i - 1], b = pts[i], seg = PL.acc[i] - PL.acc[i - 1] || 1, t = (d - PL.acc[i - 1]) / seg;
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[1] - a[1], b[0] - a[0])];
  }
  function polySlice(pts, u0, u1, PL = polyLen(pts)) {
    if (u1 <= u0) return [];
    const d0 = clamp01(u0) * PL.s, d1 = clamp01(u1) * PL.s, out = [polyAt(pts, u0, PL).slice(0, 2)];
    for (let i = 1; i < pts.length - 1; i++) if (PL.acc[i] > d0 && PL.acc[i] < d1) out.push(pts[i]);
    out.push(polyAt(pts, u1, PL).slice(0, 2));
    return out;
  }
  // Catmull-Rom smoothing for paths given as a few points
  function smooth(pts, seg = 10) {
    if (pts.length < 3) return pts;
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < seg; s++) {
        const t = s / seg, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  // ================================================================ images and parallax photos
  // IMAGES: { name: { src, w, h, credit, focus: [x, y, w, h] (0..1), crop: [x, y, w, h] px, kind } }
  const IMG = {};
  const imgPromises = [];
  for (const [name, I] of Object.entries(IMAGES)) {
    const im = new Image(); im.src = I.src;
    IMG[name] = { ...I, name, img: im, lay: null };
    imgPromises.push(im.decode().then(() => { IMG[name].w = im.naturalWidth; IMG[name].h = im.naturalHeight; }));
  }
  // parallax layers: soft-masked copies of the regions nearer the camera, built once per photo.
  // layers: [[cx, cy, radius (fraction of width), depth]]; default from the focus box.
  // Off by default since Dec 1, 2026: the near copies grow faster than the photo under them, so the middle of
  // the picture swells and ghosts against its edges; the owner found it hard on the eyes. A photo now pushes as
  // one plane (a plain slow zoom). A shot list can still ask for layers (spec.layers: 1, 2 or a list).
  function buildLayers(P, spec) {
    if (P.lay) return;
    const fc = P.focus ?? [0.25, 0.25, 0.5, 0.5];
    const def = [[fc[0] + fc[2] / 2, fc[1] + fc[3] * 0.55, Math.max(fc[2], fc[3] * P.h / P.w) * 0.6, 1.0],
      [fc[0] + fc[2] / 2, fc[1] + fc[3] * 0.85, Math.max(fc[2], fc[3] * P.h / P.w) * 0.3, 1.7]];
    const n = spec?.layers ?? 0;
    const list = Array.isArray(n) ? n : def.slice(0, n);
    // layer canvases at most 2400 px wide (memory), drawn scaled
    const sc = Math.min(1, 2400 / P.w);
    P.lay = list.map(([mx, my, r, d]) => {
      const c = document.createElement('canvas'); c.width = Math.round(P.w * sc); c.height = Math.round(P.h * sc);
      const g = c.getContext('2d'); g.drawImage(P.img, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in';
      const R = r * c.width, gr = g.createRadialGradient(mx * c.width, my * c.height, R * 0.35, mx * c.width, my * c.height, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      return { c, d, sc };
    });
  }
  // cam: { x, y (screen point of the image anchor), ax, ay (image anchor, 0..1), s (px per image px),
  //        push (extra scale on the near layers), drift: [dx, dy] px on the near layers, rot (deg), alpha }
  // the credit audit's registry: every image actually drawn on the frame being checked (asset name -> credit)
  const DRAWN = { on: false, photos: new Map(), beats: 0 };
  const regPhoto = (g, P) => { if (DRAWN.on && !g.__probe && P) DRAWN.photos.set(P.name, { credit: P.credit, kind: P.kind ?? 'photo' }); };
  function photo(g, P, cam) {
    const ax = cam.ax * P.w, ay = cam.ay * P.h;
    if (g.__probe) {
      // track the anchor and the frame-corner points of the image
      const m = g.getTransform(); g.save(); g.translate(cam.x, cam.y); g.scale(cam.s, cam.s);
      track(g, 0, 0, -ax, -ay, P.w - ax, P.h - ay); g.restore(); void m; return;
    }
    const push = cam.push || 0, [dx, dy] = cam.drift || [0, 0];
    regPhoto(g, P);
    g.save(); g.globalAlpha *= cam.alpha ?? 1;
    const one = (src, d, sc = 1) => {
      g.save(); g.translate(cam.x + dx * d, cam.y + dy * d); if (cam.rot) g.rotate((cam.rot * Math.PI) / 180);
      const ss = cam.s * (1 + push * d); g.scale(ss / sc, ss / sc);
      g.drawImage(src, -ax * sc, -ay * sc); g.restore();
    };
    one(P.img, 0);
    if (P.lay && push) for (const Ly of P.lay) one(Ly.c, Ly.d, Ly.sc);
    g.restore();
  }
  // screen point of an image point (0..1) under a camera (no push)
  const photoPt = (P, cam, nx, ny) => [cam.x + (nx - cam.ax) * P.w * cam.s, cam.y + (ny - cam.ay) * P.h * cam.s];
  // a camera that puts the focus box's centre at screen point (sx, sy), with the box `fill` of the
  // frame width (or covering the frame, whichever is larger), clamped so the image always covers the frame
  function frameCam(P, focus, sx, sy, fill = null, zoom = 1, coverW = WID, coverH = HEI, cover = true) {
    const fc = focus ?? [0.25, 0.25, 0.5, 0.5];
    const sCover = Math.max(coverW / P.w, coverH / P.h);
    let s = (fill ? Math.max(cover ? sCover : 0, (fill * coverW) / (fc[2] * P.w)) : sCover) * zoom;
    const ax = fc[0] + fc[2] / 2, ay = fc[1] + fc[3] / 2;
    let x = sx, y = sy;
    if (cover) {
      // keep the image edges outside the frame
      const left = x - ax * P.w * s, top = y - ay * P.h * s;
      x += -Math.max(0, left) + Math.max(0, coverW - (left + P.w * s));
      y += -Math.max(0, top) + Math.max(0, coverH - (top + P.h * s));
    }
    return { x, y, ax, ay, s };
  }
  const frameX = L.frameX, frameY = L.frameY;

  // ================================================================ beats, transitions, the amber dot
  const BEATS = [];
  const SHOTS = {};                               // shot factories register here (shots/*.js)
  const TR = {
    // transition kinds: how the incoming beat enters and the outgoing beat leaves
    push: { lead: 0.5 }, iris: { lead: 0.55 }, morph: { lead: 0.5 }, cut: { lead: 0 }, none: { lead: 0 },
  };
  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function setupBeats() {
    PLAN.beats.forEach((spec, i) => {
      const t = spec.transition ?? { type: i === 0 ? 'none' : 'morph' };
      const N = t.type === 'cut' || t.type === 'none' ? 0 : clamp(t.frames ?? 12, 6, 16);
      const w = A(spec.start);
      const T0 = i === 0 ? 0 : Math.max(0, w - Math.round(N * TR[t.type].lead));
      BEATS.push({ i, id: spec.id ?? 'beat' + i, spec, tr: { ...t, N }, w, T0, shot: null, reveal: spec.reveal != null ? A(spec.reveal) : null });
    });
    BEATS.forEach((b, i) => {
      const nx = BEATS[i + 1];
      b.T1 = nx ? nx.T0 : NF;                                                   // the next beat starts entering
      b.end = nx ? nx.T0 + (nx.tr.type === 'cut' ? 0 : nx.tr.N) : NF;            // last frame drawn + 1
      b.next = nx ?? null; b.prev = BEATS[i - 1] ?? null;
    });
    for (const b of BEATS) {
      const make = SHOTS[b.spec.shot.type];
      if (!make) throw new Error(`engine: beat ${b.i} (${b.id}): unknown shot type "${b.spec.shot.type}"`);
      b.shot = make(b.spec.shot, b);
    }
    for (const b of BEATS) b.shot.layout?.();
  }
  const visible = (f) => BEATS.filter((b) => f >= b.T0 && f < b.end);
  const pIn = (b, f) => (b.tr.N ? clamp01((f - b.T0) / b.tr.N) : 1);
  const pOut = (b, f) => (b.next && f >= b.next.T0 ? pIn(b.next, f) : 0);
  const RMAX = Math.hypot(WID, HEI);
  const center = [L.cx, L.cy];
  const dotIn = (b, f) => b.shot.dotIn?.(f) ?? center;
  const dotOut = (b, f) => b.shot.dotOut?.(f) ?? b.shot.dotIn?.(f) ?? center;
  // transition geometry for one beat at f: { skip, clip: [x, y, r], ring, tx, ty, s, about, alpha, moving }
  function beatXf(b, f) {
    const o = { skip: false, clip: null, tx: 0, ty: 0, s: 1, about: center, alpha: 1, moving: false };
    const pi = pIn(b, f), po = pOut(b, f);
    if (pi < 1) {
      o.moving = true;
      const kind = b.tr.type;
      if (kind === 'push') { const d = DIRV[b.tr.dir ?? 'up'], u = move(pi); o.tx -= d[0] * WID * (1 - u); o.ty -= d[1] * HEI * (1 - u); }
      if (kind === 'iris' && !b.shot.enterIris) {
        const c = dotIn(b, f), r = RMAX * Math.pow(clamp01((pi - 0.4) / 0.6), 1.6) * 1.0;
        if (r <= 0.5) o.skip = true; else o.clip = [c[0], c[1], enter(clamp01((pi - 0.4) / 0.6)) * RMAX];
      }
      if (kind === 'morph' && !b.shot.drawsIn) {
        const u = clamp01((pi - 0.35) / 0.65); if (u <= 0) o.skip = true;
        o.s *= elerp(0.03, 1, enter(u)); o.about = dotIn(b, f);
      }
    }
    if (po > 0) {
      o.moving = true;
      const kind = b.next.tr.type;
      if (kind === 'push') { const d = DIRV[b.next.tr.dir ?? 'up'], u = move(po); o.tx += d[0] * WID * u; o.ty += d[1] * HEI * u; }
      if (kind === 'iris' && !b.shot.leaveIris) {
        const c = dotOut(b, f), r = RMAX * (1 - move(clamp01(po / 0.6)));
        if (r < 12) o.skip = true; else o.clip = [c[0], c[1], r];
      }
      if (kind === 'morph' && !b.shot.leaveIris) {
        const u = clamp01(po / 0.65); if (u >= 1) o.skip = true;
        o.s *= elerp(1, 0.02, move(u)); o.about = dotOut(b, f); o.alpha *= 1 - k(u, 0.6, 0.4);
      }
    }
    return o;
  }
  // where the persistent amber dot is during a transition (null when the shots draw it themselves)
  function transitionDot(f) {
    for (const b of BEATS) {
      if (!b.prev || !b.tr.N || f < b.T0 || f >= b.T0 + b.tr.N) continue;
      if (b.tr.type !== 'iris' && b.tr.type !== 'morph') continue;
      const p = pIn(b, f), a = dotOut(b.prev, f), c = dotIn(b, f);
      const u = move(clamp01((p - 0.3) / 0.4));
      return { x: lerp(a[0], c[0], u), y: lerp(a[1], c[1], u), r: 11, p };
    }
    return null;
  }
  function dotAt(f) {
    const t = transitionDot(f); if (t) return [t.x, t.y];
    for (const b of visible(f).reverse()) { const d = b.shot.dot?.(f); if (d) return d; }
    const b = visible(f).pop(); return b ? dotIn(b, f) : center;
  }

  // ================================================================ the reaction cut-in (beat-level "cutin")
  // { "at": "<word>", "face": "jawdrop" | "stunned" | "delighted" | "deadpan", "for": 1.0, "ground": "amber" | "ink" | "series" }
  // For its frames the picture is a flat ground and the cat layer shows his face filling the frame (the rig's
  // cutin(): a 2-frame squash, the face springs in with an overshoot, one double take); the overlay cat is
  // hidden (never two cats); captions, kicker and chips stay on top; the credit slot is empty (no photo is drawn).
  const CUTINS = [];
  const CUTIN_GROUND = { amber: C.amber, ink: C.ink, series: C.series };
  const CUTIN_EYE = LONG ? 480 : 790, CUTIN_KMAX = 1.9;
  const cutinAt = (f) => { for (const c of CUTINS) if (f >= c.f0 && f < c.f1) return c; return null; };
  function setupCutins() {
    for (const b of BEATS) {
      const c = b.spec.cutin; if (!c) continue;
      const f0 = A(c.at), n = Math.round((c.for ?? 1) * FPS), dur = n / FPS;
      CUTINS.push({ f0, f1: f0 + n, n, dur, face: c.face ?? 'jawdrop', ground: c.ground ?? 'amber', beat: b, take: f0 + Math.round(M_actor.cutinTake(dur) * FPS), k: CUTIN_KMAX, reach: 0 });
    }
    if (!CUTINS.length) return;
    // size: up to 1.9 px per rig unit (the mockup), but small enough that the open mouth, overshoot included,
    // ends at least 24 px above the caption band on every frame (measured from the drawn mouth)
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', 10); svg.setAttribute('height', 10); svg.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
    document.body.appendChild(svg);
    for (const c of CUTINS) {
      let low = -236;
      for (let i = 0; i <= c.n; i++) { svg.innerHTML = `<g>${M_actor.cutinMouth(i / FPS, c.face, c.dur)}</g>`; const bb = svg.firstChild.getBBox(); low = Math.max(low, bb.y + bb.height); }
      c.reach = +(low + 236).toFixed(1);
      c.k = +Math.min(CUTIN_KMAX, (L.captionTop - 24 - CUTIN_EYE) / Math.max(1, c.reach)).toFixed(3);
    }
    svg.remove();
  }
  function renderCutin(f, c) {
    const svg = $('cat');
    svg.innerHTML = M_actor.cutin((f - c.f0) / FPS, c.face, { cx: WID / 2, eyeY: CUTIN_EYE, k: c.k, dur: c.dur });
    show(svg, true);
    return 1;
  }

  // ================================================================ the picture (with motion blur)
  const pic = document.getElementById('pic'), pctx = pic.getContext('2d');
  const mk = () => { const c = document.createElement('canvas'); c.width = WID; c.height = HEI; return c; };
  const tmp = mk(), tctx = tmp.getContext('2d'), acc = mk(), actx = acc.getContext('2d');
  const probeCtx = document.createElement('canvas').getContext('2d'); probeCtx.__probe = true;
  function drawPicture(g, f) {
    // a reaction cut-in: the picture is the flat ground under his face (no shot, no photo is drawn); the beat's
    // own shot keeps its clock (every shot is a function of f), so the cut back lands where it would have been
    const ci = cutinAt(f);
    if (ci) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (!g.__probe) { g.globalAlpha = 1; g.fillStyle = CUTIN_GROUND[ci.ground]; g.fillRect(0, 0, WID, HEI); if (DRAWN.on) DRAWN.cutin = true; }
      return;
    }
    if (!g.__probe) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = C.ink; g.fillRect(0, 0, WID, HEI); }
    else g.setTransform(1, 0, 0, 1, 0, 0);
    for (const b of visible(f)) {
      const o = beatXf(b, f); if (o.skip) continue;
      g.save();
      if (o.clip) { if (!g.__probe) { g.beginPath(); g.arc(o.clip[0], o.clip[1], Math.max(0.1, o.clip[2]), 0, Math.PI * 2); g.clip(); } }
      g.translate(o.tx, o.ty);
      if (o.s !== 1) { g.translate(o.about[0], o.about[1]); g.scale(o.s, o.s); g.translate(-o.about[0], -o.about[1]); }
      g.globalAlpha = o.alpha; g.__moving = o.moving;
      // reveal: a punch-in zoom on the reveal word (4.5% over 6 frames, settling back over about a second)
      if (b.reveal != null && f >= b.reveal) {
        const z = 1 + 0.045 * punchIn(f - b.reveal);
        if (z > 1.0005) { const c = b.shot.focus?.(f) ?? center; g.translate(c[0], c[1]); g.scale(z, z); g.translate(-c[0], -c[1]); g.__moving = true; }
      }
      track(g, 0, 0, WID, HEI, WID / 2, HEI / 2);
      if (DRAWN.on && !g.__probe) DRAWN.beats++;
      b.shot.draw(g, f, o);
      g.__moving = false;
      g.restore();
      if (o.clip && o.clip[2] < RMAX * 0.7) ring(g, o.clip[0], o.clip[1], o.clip[2], 4);
    }
    const td = transitionDot(f);
    if (td) dot(g, td.x, td.y, td.r);
    // fourth-wall aside: the picture dims by 30% while the cat talks to the viewer, then snaps back
    const ad = asideAmt(f);
    if (ad > 0 && !g.__probe) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.3 * ad; g.fillStyle = C.ink; g.fillRect(0, 0, WID, HEI); g.restore(); }
  }
  // softened Dec 1, 2026 (was 7% in 3 frames): 4.5% over 6 frames, settling back over about a second
  const punchIn = (d) => (d < 0 ? 0 : d < 6 ? enter(d / 6) : Math.exp(-(d - 6) / 10));
  // the aside window { f0, f1 } (frames), from the cat timeline
  const ASIDE = (() => {
    const m = (PLAN.cat?.moves ?? []).find((q) => q.do === 'aside'); if (!m) return null;
    const f0 = A(m.at), uw = m.until != null ? W.find((w) => w.f === A(m.until)) : null;
    const f1 = uw ? uw.fe : m.until != null ? A(m.until) : f0 + 60;
    // everything snaps back on the next word: `end` is that word's frame (or 4 frames after the line when a pause follows)
    const nw = W.find((w) => w.f >= f1);
    return { f0, f1, end: Math.min(nw ? nw.f : f1 + 4, f1 + 4) };
  })();
  const asideAmt = (f) => (!ASIDE || f < ASIDE.f0 || f >= ASIDE.end ? 0 : f >= ASIDE.end - 2 ? (ASIDE.end - f) / 3 : clamp01((f - ASIDE.f0 + 1) / 4));
  const SHUTTER = 0.5;
  let BLUR_CAP = (f) => 16;
  function blurSamples(f) {
    PROBE = []; drawPicture(probeCtx, f); const a = PROBE;
    PROBE = []; drawPicture(probeCtx, f + SHUTTER); const b = PROBE; PROBE = null;
    if (a.length !== b.length) return 4;
    let mx = 0; for (let i = 0; i < a.length; i += 2) mx = Math.max(mx, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]));
    return Math.max(1, Math.min(BLUR_CAP(f), 16, Math.ceil(mx / 2.5)));
  }
  function renderPicture(f) {
    const N = blurSamples(f);
    if (N <= 1) { drawPicture(pctx, f); return 1; }
    actx.setTransform(1, 0, 0, 1, 0, 0); actx.clearRect(0, 0, WID, HEI);
    for (let i = 0; i < N; i++) {
      drawPicture(tctx, f + (SHUTTER * i) / (N - 1));
      actx.globalAlpha = 1 / (i + 1); actx.drawImage(tmp, 0, 0);
    }
    actx.globalAlpha = 1; pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.drawImage(acc, 0, 0);
    return N;
  }

  // ================================================================ DOM chrome: kicker, chip, credit
  const $ = (id) => document.getElementById(id);
  const show = (el, on, disp = 'block') => { el.style.display = on ? disp : 'none'; };
  const ringEl = (el, df) => { el.style.opacity = df < 0 ? 0 : clamp01((df + 1) / 3); el.style.transform = `scale(${(0.4 + 0.6 * sp(Math.max(0, df))).toFixed(4)})`; };
  const CHIPS = [], NEXTS = [];
  function setupChrome() {
    if (LONG) {
      // the landscape frame: the stage, the layers and the fixed slots take their places from L
      const st = $('stage'); st.style.width = WID + 'px'; st.style.height = HEI + 'px';
      for (const id of ['pic', 'cat']) { const el = $(id); el.setAttribute('width', WID); el.setAttribute('height', HEI); if (id === 'cat') el.setAttribute('viewBox', `0 0 ${WID} ${HEI}`); }
      const kk = $('kicker'); kk.style.left = L.textX0 + 'px'; kk.style.top = L.kickerY + 'px';
      const cr = $('credit'); cr.style.left = L.textX0 + 'px'; cr.style.bottom = (HEI - L.creditBottom) + 'px'; cr.style.maxWidth = L.creditMaxW + 'px';
      const cp = $('caps'); cp.style.left = L.textX0 + 'px'; cp.style.top = L.captionTop + 'px'; cp.style.gap = L.capGap + 'px';
      const css = document.createElement('style');
      css.textContent = `.line { padding: ${L.capPadY}px ${L.capPadX}px; font-size: ${L.capPx}px; line-height: ${L.capLH}px; } .chip { left: ${L.textX0}px; top: ${L.chipY}px; } .aside .w.on { box-shadow: inset 0 -7px 0 var(--amber); }`;
      document.head.appendChild(css);
    }
    const mk2 = SERIES_MARK[PLAN.series];
    $('kMark').setAttribute('d', mk2.d);
    if (mk2.fill) $('kMark').setAttribute('fill', C.series);
    else { $('kMark').setAttribute('fill', 'none'); $('kMark').setAttribute('stroke', C.series); $('kMark').setAttribute('stroke-width', '3'); }
    // beat-level "next": a dated upcoming event shown during a beat (the old NEXT card content), in the chip slot
    for (const b of BEATS) {
      const n = b.spec.next; if (!n) continue;
      const el = document.createElement('div'); el.className = 'mono box chip nextchip';
      const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      el.innerHTML = `<span style="color: ${C.series}">NEXT</span><span>${esc(n.text).toUpperCase()}</span>` + (n.date ? `<span style="color: var(--amber)">${esc(n.date)}</span>` : '');
      $('chips').appendChild(el);
      NEXTS.push({ el, a: Ao(n.at, b.w), z: Ao(n.until, b.next ? b.T1 : NF), beat: b });
    }
    for (const b of BEATS) {
      const c = b.spec.chip; if (!c) continue;
      const el = document.createElement('div'); el.className = 'mono box chip';
      el.innerHTML = `<svg width="47.27" height="20" viewBox="0 0 104 44" aria-hidden="true" style="overflow: visible"><circle cx="22" cy="22" r="22" fill="${C.amber}"></circle>`
        + `<circle class="cr" cx="82" cy="22" r="19" fill="none" stroke="${C.amber}" stroke-width="6" style="transform-box: fill-box; transform-origin: center"></circle></svg>`
        + `<span>SIGNAL DELAY</span><span style="color: var(--amber)"></span>`;
      el.lastChild.textContent = `${String(c.body).toUpperCase()} ${c.value}`;
      $('chips').appendChild(el);
      const a = Ao(c.at, b.w) + 4, z = Ao(c.until, b.T1);
      // the echo ring lands the real delay later when it is short (Moon 1.3 s = 39 frames), else 24 frames
      const echo = c.echo_frames ?? (c.seconds != null && c.seconds <= 1.6 ? Math.round(c.seconds * FPS) : 24);
      CHIPS.push({ el, ring: el.querySelector('.cr'), a, z, echo, beat: b });
    }
  }
  const chipOn = (f) => CHIPS.some((c) => f >= c.a && f < c.z);
  function renderChrome(f) {
    const nb = BEATS.find((b) => b.spec.shot.type === 'next');
    const onNext = nb && f >= nb.w;
    $('kText').textContent = onNext ? `Next on ${PLAN.series}` : PLAN.series;
    for (const c of CHIPS) { const on = f >= c.a && f < c.z; show(c.el, on, 'flex'); if (on) ringEl(c.ring, f - (c.a + c.echo)); }
    for (const c of NEXTS) show(c.el, f >= c.a && f < c.z, 'flex');
    // credit slot: every photo on screen, or the source of the facts on line art
    const parts = [];
    for (const b of (cutinAt(f) ? [] : visible(f))) {           // a cut-in draws no photo and no line art: the slot is empty
      const o = beatXf(b, f); if (o.skip) continue;
      let cr = b.shot.credit?.(f);
      if (cr == null) continue;
      for (const s of [].concat(cr)) if (s && !parts.includes(s)) parts.push(s);
    }
    const ce = $('credit');
    // photo credits first, then the sources of drawn beats, each once; a source is dropped only when the
    // line would run past two lines with the photo credits (a photo credit is never dropped)
    let list = [...parts.filter((q) => !/^Source:/.test(q)), ...parts.filter((q) => /^Source:/.test(q))];
    if (list.join(' · ').length > 64 * 2) { const ph = list.filter((q) => !/^Source:/.test(q)); list = ph.length ? ph : [list[0]]; }
    const txt = list.join(' · ');
    // every credit is its own element (the credit audit reads them back); a short one never wraps inside
    const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const html = list.map((q) => `<span data-c${q.length <= 52 ? ' style="white-space: nowrap"' : ''}>${esc(q)}</span>`).join(' · ');
    if (ce.__html !== html) { ce.innerHTML = html; ce.__html = html; }
    show(ce, !!txt);
  }

  // ================================================================ captions
  let CHUNKS = [];
  const GLUE = /^(a|an|the|to|of|on|by|set|in|into|and|or|is|it|its|from|that|almost|five|ever|at|for|with|as|than|very|no|our|their|his|her|this|these)$/i;
  const UNIT = /^(miles?|years?|points?|km|kilometers?|feet|ft|days?|hours?|minutes?|seconds?|percent|times|million|billion|thousand|meters?|kg|tons?|light-years?|degrees?|x)\b/i;
  function buildChunks() {
    const m = document.createElement('canvas').getContext('2d');
    m.font = `700 ${L.capPx}px 'Archivo'`;
    const wid = (ws) => m.measureText(ws.map((w) => w.text).join(' ')).width;
    const MAXW = L.capMaxW - 2 * L.capPadX;
    const segs = []; let cur = [];
    W.forEach((w, i) => {
      const prev = W[i - 1];
      const asideEdge = ASIDE && prev && ((w.f >= ASIDE.f0 && w.f < ASIDE.f1) !== (prev.f >= ASIDE.f0 && prev.f < ASIDE.f1));
      if (cur.length && prev && (asideEdge || (!prev.keep_with_next && (/[.?!:]$/.test(prev.text) || w.start - prev.end > 0.45)))) { segs.push(cur); cur = []; }
      cur.push(w);
    });
    if (cur.length) segs.push(cur);
    const chunks = [];
    for (const sg of segs) {
      const n = sg.length, best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(-1); best[0] = 0;
      for (let i = 1; i <= n; i++) for (let j = Math.max(0, i - L.capWords); j < i; j++) {
        const ws = sg.slice(j, i), w = wid(ws); if (w > MAXW || best[j] === Infinity) continue;
        let c = i === n ? 0.3 * ((MAXW - w) / 100) ** 2 : ((MAXW - w) / 100) ** 2;
        if (ws.length === 1 && n > 1) c += 40;
        if (i < n && /,$/.test(sg[i - 1].text)) c -= 12;
        if (ws.slice(0, -1).some((x) => /,$/.test(x.text))) c += 18;
        if (i < n && GLUE.test(sg[i - 1].text)) c += 30;
        if (i < n && /^(\d[\d.,]*)$/.test(sg[i - 1].text) && UNIT.test(sg[i].text)) c += 60;
        if (i < n && sg[i - 1].keep_with_next) c += 400;                 // never split a two-word name
        if (best[j] + c < best[i]) { best[i] = best[j] + c; from[i] = j; }
      }
      if (best[n] === Infinity) throw new Error('engine: a caption word is wider than the caption line: ' + sg.map((w) => w.text).join(' '));
      const lines = []; for (let i = n; i > 0; i = from[i]) lines.unshift(sg.slice(from[i], i));
      const Ln = lines.length, cb = new Array(Ln + 1).fill(Infinity), cf = new Array(Ln + 1).fill(-1); cb[0] = 0;
      for (let i = 1; i <= Ln; i++) for (let j = Math.max(0, i - 2); j < i; j++) {
        let c = i - j === 1 ? (Ln === 1 ? 0 : 10 + (lines[j].length === 1 ? 30 : 0)) : 0;
        if (i < Ln && lines[i - 1].slice(-1)[0].keep_with_next) c += 400;
        if (cb[j] + c < cb[i]) { cb[i] = cb[j] + c; cf[i] = j; }
      }
      const grp = []; for (let i = Ln; i > 0; i = cf[i]) grp.unshift(lines.slice(cf[i], i));
      for (const g of grp) chunks.push({ lines: g });
    }
    chunks.forEach((c) => { c.f0 = c.lines[0][0].f; c.lastW = c.lines[c.lines.length - 1].slice(-1)[0]; });
    chunks.forEach((c, j) => {
      const nxt = chunks[j + 1];
      c.f1 = !nxt ? LAST + 1 : nxt.f0 - c.lastW.fe > 30 ? c.lastW.fe + 24 : nxt.f0;
      c.rects = c.lines.map((ln, li) => [L.textX0, L.captionTop + li * (L.capLH + 2 * L.capPadY + L.capGap), Math.ceil(wid(ln)) + 2 * L.capPadX, L.capLH + 2 * L.capPadY]);
      c.aside = !!ASIDE && c.f0 >= ASIDE.f0 && c.f0 < ASIDE.f1;
      c.el = document.createElement('div'); c.el.style.cssText = `display:none;flex-direction:column;align-items:flex-start;gap:${L.capGap}px`;
      if (c.aside) { c.el.className = 'aside'; if (c.f1 > ASIDE.end) c.f1 = ASIDE.end; }
      c.lineEls = c.lines.map((ln) => {
        const le = document.createElement('div'); le.className = 'line';
        ln.forEach((w, q) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = (q ? ' ' : '') + w.text; le.appendChild(s); w.el = s; });
        c.el.appendChild(le); return le;
      });
      $('caps').appendChild(c.el);
    });
    CHUNKS = chunks;
  }
  const chunkAt = (f) => CHUNKS.find((c) => f >= c.f0 && f < c.f1) ?? null;
  // caption line rectangles at f (only lines that have a word on screen)
  function captionRects(f) {
    const c = chunkAt(f); if (!c) return [];
    return c.rects.filter((r, li) => c.lines[li][0].f <= f);
  }
  function renderCaptions(f) {
    for (const c of CHUNKS) {
      const on = f >= c.f0 && f < c.f1; show(c.el, on, 'flex'); if (!on) continue;
      let lastW = null;
      c.lines.forEach((ln, li) => {
        let any = false;
        ln.forEach((w) => { const v = f >= w.f; w.el.style.display = v ? 'inline' : 'none'; w.el.classList.remove('on'); if (v) { lastW = w; any = true; } });
        c.lineEls[li].style.display = any ? 'block' : 'none';
      });
      if (lastW) lastW.el.classList.add('on');
    }
  }

  // ================================================================ the cat (v3 actor)
  // He is a small presenter inside the explainer: moves anchored to words, a tool in his paw, one opening
  // pose per Short (already in motion on frame 0), and at most one fourth-wall aside.
  const CAT = { actor: null, on: [], list: [], moves: [], uses: [], opening: null, loopFrom: null, firstOn: null };
  const catSafe = L.catSafe;
  // the cat's clock: in a loop ending the last frames show the opening pose arriving (times before 0), so the
  // cut back to frame 0 is continuous
  const catT = (f) => (CAT.loopFrom != null && f >= CAT.loopFrom ? (f - NF) / FPS : f / FPS);
  function subjectsAt(f) {
    const R = [];
    for (const b of visible(f)) { const o = beatXf(b, f); if (o.skip) continue; for (const r of b.shot.subjects?.(f) ?? []) R.push(r); }
    return R;
  }
  function anchorsAt(f, beatId) {
    const bs = beatId ? BEATS.filter((b) => b.id === beatId) : visible(f).slice().reverse();
    for (const b of bs) { const a = b.shot.anchors?.(f); if (a) return { b, a }; }
    return { b: null, a: {} };
  }
  const centerOf = (r) => (r.length === 2 ? r : [r[0] + r[2] / 2, r[1] + r[3] / 2]);
  // resolve a target spec to a point; mode 'stand' (feet anchor) or 'look' (a point to look or point at)
  function target(spec, f, mode, scale) {
    if (spec == null) return null;
    if (Array.isArray(spec)) return mode === 'stand' ? fitStand(spec, f, scale) : spec;
    const s = String(spec);
    if (s === 'camera') return null;
    if (s === 'dot') return dotAt(f);
    if (s.startsWith('caption')) {
      const fr = s.includes(':') ? Number(s.split(':')[1]) : 0.5;
      const ff = mode === 'stand' ? f + 6 : f;
      const r = (chunkAt(ff) ?? chunkAt(f) ?? CHUNKS[0]).rects[0];
      return mode === 'stand' ? [clamp(r[0] + r[2] * fr, L.capClamp[0], L.capClamp[1]), r[1]] : centerOf(r);
    }
    if (s === 'left' || s === 'right' || s === 'center') {
      const x = L.catX[s];
      return mode === 'stand' ? fitStand([x, L.floor], f, scale) : [x, L.lookY];
    }
    if (s.startsWith('el:')) {
      let nm = s.slice(3), bid = null, frac = 0.5;
      if (nm.includes(':')) { frac = Number(nm.split(':')[1]); nm = nm.split(':')[0]; }
      if (nm.includes('.')) [bid, nm] = nm.split('.');
      const { a } = anchorsAt(f, bid);
      const r = a[nm];
      if (!r) throw new Error(`engine: cat target "${s}" at frame ${f}: the shot on screen has no element "${nm}" (it has: ${Object.keys(a).join(', ') || 'none'})`);
      if (mode === 'stand') return r.length === 2 ? r : [r[0] + r[2] * frac, r[1]];
      return centerOf(r);
    }
    throw new Error('engine: unknown cat target ' + s);
  }
  function fitStand(p, f, scale) {
    const fa = f + 12;
    const caps = captionRects(fa).map((r) => [r[0] + 6, r[1] + 40, r[2] - 12, r[3] - 40]);
    const probe = new M_actor.Actor({ scale, safe: catSafe, frame: [WID, HEI] });
    return probe.fit(p, { avoid: [...caps, ...subjectsAt(fa)], safe: catSafe });
  }
  // ---- opening poses: each is a move already in progress on frame 0 (it starts before 0), so the first
  // frame is never a cat intro and the loop's last frames can show the same move arriving.
  // c: { to (standing spot), side (-1 left, 1 right), cap (the first caption box), subject, headline, K }
  const OPENINGS = {
    peek: (c) => ({ list: [{ t: -0.32, do: 'enter', how: 'pop', box: c.cap, at: c.side < 0 ? 0.18 : 0.82 }] }),
    tether: (c) => ({ list: [{ t: -0.7, do: 'enter', how: 'drop', to: c.to, fall: 0.62 }] }),
    dot_ride: (c) => ({ start: [c.side < 0 ? -140 : WID + 140, c.to[1]], list: [{ t: -0.95, do: 'scoot', to: [c.to[0] - c.side * 140, c.to[1]], ride: 1.1 }] }),
    jump: (c) => ({ list: [{ t: -1.3, do: 'enter', how: 'skid', from: c.side < 0 ? 'left' : 'right', to: c.to, slide: 0.5 }, { t: -0.26, do: 'bounce', count: 3 }] }),
    magnifier: (c) => ({ list: [{ t: -1.1, do: 'enter', how: 'drop', to: c.to, fall: 0.4 }, { t: -1.1, do: 'hold', tool: 'magnifier' }, { t: -0.22, do: 'use', at: c.subject, dur: 2.4, face: 'curious' }] }),
    zero_g: (c) => ({ list: [{ t: -0.78, do: 'enter', how: 'float', from: c.side < 0 ? 'left' : 'right', to: [c.to[0] - c.side * 150, c.to[1]], dur: 2.5, spin: c.side < 0 ? -4 : 4 }] }),
    stride: (c) => ({ start: [c.side < 0 ? -130 : WID + 130, c.to[1]], list: [{ t: -1.2, do: 'walk', to: [c.to[0] - c.side * 110, c.to[1]], dur: 1.75, face: 'happy' }] }),
    point_up: (c) => ({ list: [{ t: -1.5, do: 'enter', how: 'pop', box: c.cap, at: c.side < 0 ? 0.18 : 0.82 }, { t: -1.5, do: 'hold', tool: 'pointer' }, { t: -0.2, do: 'use', at: [c.to[0] + c.side * 30, L.contentTop + 50], dur: 2.2, face: 'excited' }] }),
    jet: (c) => ({ start: [c.side < 0 ? -220 : WID + 220, c.to[1] - 150], list: [{ t: -0.85, do: 'fly', to: [c.to[0] - c.side * 60, c.to[1]], height: 130 }] }),
    skid: (c) => ({ list: [{ t: -0.42, do: 'enter', how: 'skid', from: c.side < 0 ? 'left' : 'right', to: c.to }] }),
  };
  const HELD = new Set(['hold', 'use', 'draw']);
  function buildCat() {
    const spec = PLAN.cat; if (!spec) return;
    const K = spec.scale ?? 0.34;
    const TL = [];
    let start;
    // ---- the opening pose
    const op = spec.opening ? (typeof spec.opening === 'string' ? { pose: spec.opening } : spec.opening) : null;
    if (op) {
      const mk = OPENINGS[op.pose];
      if (!mk) throw new Error(`engine: unknown opening pose "${op.pose}" (have: ${Object.keys(OPENINGS).join(', ')})`);
      const toSpec = op.to ?? 'right';
      const to = target(toSpec, 0, 'stand', K), a0 = anchorsAt(0).a;
      const side = to[0] < WID / 2 ? -1 : 1;
      const cap0 = (chunkAt(2) ?? CHUNKS[0]).rects[0];
      const o = mk({ to, side, K, cap: ENDING === 'loop' ? [cap0[0], cap0[1], cap0[2], HEI - cap0[1]] : cap0, subject: centerOf(a0.subject ?? [L.cx, L.cy]), headline: a0.headline ? centerOf(a0.headline) : null });
      for (const e of o.list) TL.push({ ...e, scale: e.scale ?? K, __opening: true });
      start = o.start;
      CAT.opening = op.pose;
    }
    const actor = new M_actor.Actor({ scale: K, seed: spec.seed ?? 7, safe: catSafe, frame: [WID, HEI], ...(start ? { start } : {}) });
    // ---- the director's moves
    let holding = op && TL.some((e) => e.do === 'hold') ? TL.find((e) => e.do === 'hold').tool : null;
    const moves = [...spec.moves].map((m) => ({ m, f: A(m.at) })).sort((a, b) => a.f - b.f);
    for (const { m, f } of moves) {
      const t = f / FPS;
      const { at: _a, target: tg, to, box, along, do: d, until, tool, ...rest } = m;
      const sc = m.scale ?? K;
      const untilF = until != null ? (W.find((w) => w.f === A(until))?.fe ?? A(until)) : null;
      if (d === 'hold') { TL.push({ t, do: 'hold', tool, hand: m.hand ?? 'R' }); holding = tool; continue; }
      if (d === 'drop') { TL.push({ t, do: 'drop' }); holding = null; continue; }
      if (d === 'use' || d === 'draw') {
        const tl2 = tool ?? holding ?? (d === 'draw' ? 'marker' : 'pointer');
        if (tl2 !== holding) { TL.push({ t: t - 0.1, do: 'hold', tool: tl2, hand: 'R' }); holding = tl2; }
      }
      if (d === 'draw') {
        // he flies along with the marker tip on the point being drawn (the shot's "<id>_head" anchor)
        const nm = String(tg), head = nm.startsWith('el:') ? nm + '_head' : nm;
        const dur = untilF != null ? Math.max(0.4, (untilF - f) / FPS) : (m.dur ?? 1.5);
        const pathAt = (lt) => { const ff = f + lt * FPS; try { return target(head, ff, 'look', sc); } catch (e) { return target(tg, ff, 'look', sc); } };
        TL.push({ t, do: 'trace', path: pathAt, dur, scale: sc });
        CAT.uses.push({ t0: t, t1: t + dur, at: pathAt, trace: true });
        continue;
      }
      if (d === 'aside') {
        // in 0.2 s, hold, and back in 0.1 s, so he is gone on the frame of the next word
        const hold = Math.max(0.4, (ASIDE.end - 2 - f) / FPS - 0.3);
        TL.push({ t, do: 'aside', hold, back: 0.1, to: m.to ?? L.asideTo, close: m.scale ?? 0.92, tap: m.tap ?? 2 });
        continue;
      }
      const e = { t, do: d, ...rest };
      if (to != null) e.to = d === 'exit' ? to : target(to, f, 'stand', sc);
      if (tg !== undefined) {
        if (m.follow) { e.at = (lt) => target(tg, f + lt * FPS, 'look', sc); } else e.at = target(tg, f, 'look', sc);
      }
      if (d === 'use') {
        if (untilF != null) e.dur = Math.max(0.5, (untilF - f) / FPS);
        CAT.uses.push({ t0: t, t1: t + (e.dur ?? 1.2), at: e.at });
      }
      if (d === 'enter' && m.how === 'pop') {
        const r = typeof box === 'string' && box.startsWith('el:') ? null : (chunkAt(f + 2) ?? chunkAt(f) ?? CHUNKS[0]).rects[0];
        e.box = r ? (ENDING === 'loop' ? [r[0], r[1], r[2], HEI - r[1]] : r) : target(box, f, 'look', sc); e.at = along ?? 0.2;
      }
      if (d === 'enter' && !e.to && m.how !== 'pop') e.to = target('left', f, 'stand', sc);
      if (d === 'exit') holding = null;
      TL.push(e);
    }
    const stress = new Set((PLAN.stress ?? []).map((s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')));
    TL.push({ t: 0, do: 'say', words: W.map((w) => ({ w: w.text, s: w.start, e: w.end, stress: stress.has(w.key) })) });
    if (!TL.some((q) => q.do === 'expr')) TL.push({ t: -3, do: 'expr', expr: 'curious' });
    actor.timeline(TL);
    CAT.actor = actor; CAT.list = TL;
    for (const e of TL) if (e.__opening && e.do === 'use') CAT.uses.push({ t0: e.t, t1: e.t + (e.dur ?? 1.2), at: e.at });
    const gone = (tt) => { if (!actor.render(tt)) return true; const b = actor.box(tt); return b[0] > WID || b[0] + b[2] < 0 || b[1] > HEI || b[1] + b[3] < 0; };
    // ---- loop ending: the last frames replay the opening's arrival (times before 0)
    if (ENDING === 'loop' && op) {
      let first = -1; while (first > -120 && !gone((first - 1) / FPS)) first--;
      CAT.firstOn = first;
      const lb = BEATS[BEATS.length - 1];
      CAT.loopFrom = Math.max(NF + first, lb.spec.shot.type === 'loop' ? lb.T0 + Math.ceil(lb.tr.N * 0.6) : NF + first);
    }
    // ---- on-screen windows, by scanning every frame on the cat's clock
    CAT.on = [];
    let open = null;
    for (let f = 0; f < NF; f++) {
      const on = !gone(catT(f)), split = CAT.loopFrom != null && f === CAT.loopFrom;
      if (open != null && (!on || split)) { CAT.on.push([open, f - 1]); open = null; }
      if (on && open == null) open = f;
    }
    if (open != null) CAT.on.push([open, LAST]);
    const nameOf = (m) => (m.do === 'enter' || m.do === 'exit' ? `${m.do} ${m.how ?? (m.do === 'enter' ? 'skid' : 'zip')}` : HELD.has(m.do) && (m.tool || m.do !== 'hold') ? (m.do === 'hold' ? `hold ${m.tool}` : m.do) : m.do);
    CAT.moves = [...new Set([...(op ? [`open ${op.pose}`] : []), ...spec.moves.filter((m) => !['expr', 'look', 'say', 'drop'].includes(m.do)).map(nameOf)])];
  }
  const catOn = (f) => CAT.on.some(([a, b]) => f >= a - 1 && f <= b + 1);
  // ---- tools: the prop in his paw, drawn by the page from the rig's key points
  const TOOLS = { ...(typeof CAT_TOOLS === 'object' ? CAT_TOOLS : {}), ...(PLAN.tools ?? {}) };
  const TOK = { ink: C.ink, paper: C.paper, amber: C.amber, muted: C.muted, series: C.series };
  const toolSvgCache = {};
  function toolBody(name) {
    if (toolSvgCache[name]) return toolSvgCache[name];
    const T = TOOLS[name]; if (!T) throw new Error(`engine: unknown cat tool "${name}" (have: ${Object.keys(TOOLS).join(', ')})`);
    const svg = String(T.svg).replace(/(stroke|fill)="(ink|paper|amber|muted|series)"/g, (_, a, c) => `${a}="${TOK[c]}"`);
    return (toolSvgCache[name] = svg);
  }
  function toolSvg(tt) {
    const A2 = CAT.actor, hd = A2.holdAt(tt);
    if (!(hd.w > 0.02) || !hd.tool) return '';
    const T = TOOLS[hd.tool], H = A2.hand(tt, hd.hand);
    if (H.paw[0] < -400 || H.paw[0] > WID + 400) return '';
    const u = CAT.uses.find((q) => tt >= q.t0 && tt <= q.t1 + 0.05);
    const tgt = u ? (typeof u.at === 'function' ? u.at(Math.max(0, tt - u.t0)) : u.at) : null;
    let ang = Math.atan2(H.paw[1] - H.elbow[1], H.paw[0] - H.elbow[0]);
    let sc = ((T.size ?? 150) / 100) * (H.k / 0.34), stretch = 1;
    const grip = T.grip ?? [50, 85], tip = T.tip ?? [50, 5], len = Math.hypot(tip[0] - grip[0], tip[1] - grip[1]) * sc;
    if (tgt && u.trace) { ang = Math.atan2(tgt[1] - H.paw[1], tgt[0] - H.paw[0]); stretch = clamp(Math.hypot(tgt[0] - H.paw[0], tgt[1] - H.paw[1]) / Math.max(1, len), 0.7, 1.5); }
    const deg = (ang * 180) / Math.PI + 90 + (T.angle ?? 0);
    const r3 = (v) => Math.round(v * 100) / 100;
    let out = '';
    if (hd.tool === 'flashlight' && tgt && !u.trace) {
      // the beam: a flat translucent wedge from the lamp toward the target (no glow, no gradient)
      const hx = H.paw[0] + Math.cos(ang) * len, hy = H.paw[1] + Math.sin(ang) * len, d = Math.max(60, Math.hypot(tgt[0] - hx, tgt[1] - hy)), a2 = Math.atan2(tgt[1] - hy, tgt[0] - hx);
      const wv = clamp01((tt - u.t0 - 0.12) / 0.12), hw = 0.2;
      const p = (aa, rr) => `${r3(hx + Math.cos(aa) * rr)},${r3(hy + Math.sin(aa) * rr)}`;
      if (wv > 0) out += `<polygon points="${r3(hx)},${r3(hy)} ${p(a2 - hw, d * 1.08 * wv)} ${p(a2 + hw, d * 1.08 * wv)}" fill="${C.paper}" opacity="0.2"/>`;
    }
    out += `<g opacity="${r3(Math.min(1, hd.w * 1.5))}" transform="translate(${r3(H.paw[0])} ${r3(H.paw[1])}) rotate(${r3(deg)}) scale(${r3(sc * (0.5 + 0.5 * hd.w))} ${r3(sc * stretch * (0.5 + 0.5 * hd.w))}) translate(${-grip[0]} ${-grip[1]})">`
      + `<g fill="${C.ink}" stroke="${C.paper}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${toolBody(hd.tool)}</g></g>`;
    // his fist over the grip, so the paw reads as holding it
    out += `<circle cx="${r3(H.paw[0])}" cy="${r3(H.paw[1])}" r="${r3(30 * H.k)}" fill="${C.ink}" stroke="${C.paper}" stroke-width="${r3(Math.max(1.6, 9 * H.k))}"/>`;
    return out;
  }
  function renderCat(f) {
    const svg = $('cat');
    if (!CAT.actor || !catOn(f)) { show(svg, false); return 1; }
    const t = catT(f), bl = CAT.actor.blur(t);
    const g = M_actor.motionBlur((tt) => CAT.actor.render(tt) + toolSvg(tt), t, bl.n, bl.shutter * 0.5, FPS);
    show(svg, !!g); svg.innerHTML = g;
    return bl.n;
  }
  function lintCat() {
    const hits = [], A2 = CAT.actor; if (!A2) return { windows: [], framesOn: 0, share: 0, hits, moves: [], opening: null, loopFrom: null };
    const problems = [];
    for (const [a, b] of CAT.on) for (let f = a; f <= Math.min(b, LAST); f++) {
      if (cutinAt(f)) continue;                                    // the overlay cat is hidden during a cut-in
      // caption words: the line box minus its padding; photo subjects and numbers: the shots' subject rects
      const caps = captionRects(f).map((r) => [r[0] + 16, r[1] + 8, r[2] - 32, r[3] - 16]);
      const subj = subjectsAt(f);
      const t = catT(f);
      const e = A2._rootEntry(t);
      const inMove = e && t - e.t0 < e.dur;
      const moving = inMove && (e.a.do === 'enter' || e.a.do === 'exit' || e.a.do === 'aside' || e.a.__opening);
      const transit = inMove && ['hop', 'walk', 'scoot', 'swing', 'fly', 'float', 'skid', 'trace'].includes(e.a.do);
      for (const h of A2.lint(t, t, [...caps, ...subj], { tol: 8 })) {
        const kind = h.rect === 'safe' ? 'safe' : h.rect < caps.length ? 'caption' : 'subject';
        hits.push({ frame: f, kind, during: e ? (e.a.do + (e.a.how ? ' ' + e.a.how : '')) : null, exempt: !!moving || (kind === 'safe' && !!transit), transit: !!transit && kind === 'subject', overlap: h.overlap ?? null });
      }
    }
    // a loop ending replays the opening from loopFrom: he must be out of frame on his real clock by then
    if (CAT.loopFrom != null) {
      const still = []; for (let f = CAT.loopFrom - 1; f < NF; f++) { const tt = f / FPS; if (A2.render(tt)) { const b = A2.box(tt); if (!(b[0] > WID || b[0] + b[2] < 0 || b[1] > HEI || b[1] + b[3] < 0)) still.push(f); } }
      if (still.length) problems.push(`the cat is still on screen on frames ${still[0]} to ${still[still.length - 1]} while his opening pose returns for the loop (from frame ${CAT.loopFrom}); give him an "exit" that finishes before frame ${CAT.loopFrom}`);
      const lb = BEATS[BEATS.length - 1];
      if (NF + CAT.firstOn < CAT.loopFrom) problems.push(`the loop beat is too short for the "${CAT.opening}" opening: his arrival takes ${-CAT.firstOn} frames and the loop beat settles at frame ${CAT.loopFrom} (of ${NF}); start the loop beat at least ${-CAT.firstOn + lb.tr.N} frames before the end`);
    }
    // his share of the runtime: the overlay cat's frames plus the cut-in frames (his face fills the frame)
    const onF = new Uint8Array(NF);
    for (const [a, b] of CAT.on) for (let f = a; f <= Math.min(b, LAST); f++) onF[f] = 1;
    for (const c of CUTINS) for (let f = c.f0; f < Math.min(c.f1, NF); f++) onF[f] = 1;
    const on = onF.reduce((s, x) => s + x, 0);
    return { windows: CAT.on, framesOn: on, share: +(on / NF).toFixed(3), hits, moves: CAT.moves, opening: CAT.opening, loopFrom: CAT.loopFrom, firstOn: CAT.firstOn, problems,
      cutins: CUTINS.map((c) => ({ frame: c.f0, face: c.face, seconds: +c.dur.toFixed(3), end: c.f1, take: c.take, ground: c.ground, beat: c.beat.id, k: c.k, mouthReach: c.reach })),
      aside: ASIDE ? { f0: ASIDE.f0, f1: ASIDE.f1, end: ASIDE.end, seconds: +((ASIDE.f1 - ASIDE.f0) / FPS).toFixed(2) } : null };
  }

  // ================================================================ sound cues (curated)
  const PRI = { cutin: 86, wordmark_echo: 100, next_card_in: 90, reveal_hit: 88, number_slam: 80, chip_in: 72, hard_cut: 70, echo_land: 62, reveal: 60, cat_in: 55, impact: 50, scene_move: 45, cat_chirp: 44, riser: 30, glitch: 25, cat_out: 20 };
  function cues() {
    const raw = [];
    const c = (frame, type, note, extra = {}) => raw.push({ frame: Math.round(frame), fps: FPS, t: +(Math.round(frame) / FPS).toFixed(3), type, note, ...extra });
    for (const b of BEATS) {
      if (b.i > 0) {
        if (b.tr.type === 'cut' && b.spec.shot.type !== 'next') c(b.w, 'hard_cut', `hard cut on "${W.find((w) => w.f === b.w)?.text ?? ''}" into ${b.id}`);
        else if (b.tr.type === 'push') c(b.T0, 'hard_cut', `${b.prev.id} leaves ${b.tr.dir ?? 'up'}, ${b.id} arrives`, { sfx: 'whoosh_short', pri: 46 });
        else if (b.tr.type === 'iris' || b.tr.type === 'morph') c(b.T0 + 2, 'scene_move', `${b.prev.id} ${b.tr.type === 'iris' ? 'irises' : 'shrinks'} into the dot, ${b.id} opens`, { gain_db: -1, pri: 42 });
      }
      for (const q of b.shot.cues?.() ?? []) c(q.frame, q.type, `${b.id}: ${q.note}`, { ...(q.sfx ? { sfx: q.sfx } : {}), ...(q.gain_db != null ? { gain_db: q.gain_db } : {}), ...(q.pri ? { pri: q.pri } : {}) });
      // a declared reveal: a swell that peaks on the word and a hit on it (with the punch-in zoom)
      if (b.reveal != null) {
        const wd = W.find((w) => w.f === b.reveal)?.text ?? '';
        if (b.reveal > 34) c(b.reveal, 'reveal', `${b.id}: swell into the reveal on "${wd}"`, { pri: 87, pair: 1 });
        c(b.reveal, 'reveal_hit', `${b.id}: reveal on "${wd}" (punch-in zoom)`, { pair: 1 });
      }
    }
    for (const ci of CUTINS) c(ci.f0, 'cutin', `the reaction cut-in (${ci.face}, ${ci.dur.toFixed(2)} s)`, { sfx: 'pop' });
    for (const n of NEXTS) c(n.a, 'chip_in', 'the next dated event appears');
    for (const ch of CHIPS) { c(ch.a, 'chip_in', 'signal delay chip'); c(ch.a + ch.echo, 'echo_land', 'chip echo ring lands', { gain_db: -2 }); }
    if (CAT.actor) {
      const ent = CAT.list.filter((q) => q.do === 'enter' && q.t >= 0).sort((a, b) => a.t - b.t);
      if (ent[0]) c(Math.round(ent[0].t * FPS) + 6, 'cat_in', 'the cat enters (' + (ent[0].how ?? 'skid') + ')');
      const chirp = CAT.list.find((q) => ['thumbs', 'sign', 'what', 'gasp'].includes(q.do) && q.t >= 0);
      if (chirp && !ASIDE) c(Math.round(chirp.t * FPS) + 4, 'cat_chirp', 'the cat reacts (' + chirp.do + ')');
      if (ASIDE) { c(ASIDE.f0, 'cat_chirp', 'the cat leans into the lens (fourth-wall aside)', { pri: 75 }); c(ASIDE.end - 2, 'hard_cut', 'the aside snaps back', { sfx: 'whoosh_short', gain_db: -2, pri: 60 }); }
      for (const q of CAT.list.filter((x) => (x.do === 'use' || x.do === 'push') && x.t >= 0)) c(Math.round(q.t * FPS) + 3, 'chip_in', `the cat ${q.do === 'use' ? 'uses his tool' : 'pushes'}`, { sfx: 'tick', pri: 38 });
    }
    if (ENDING === 'next') c(WM, 'wordmark_echo', 'wordmark dot, then its echo ring 12 frames later (sonic logo)');
    // curate: 12 to 18 cues per 35 s, at least 0.3 s apart, by priority
    const maxN = Math.min(18, Math.max(6, Math.floor((18 * NF) / (35 * FPS)))), minGap = 9;
    const sorted = raw.map((q) => ({ ...q, p: q.pri ?? PRI[q.type] ?? 30 })).sort((a, b) => b.p - a.p || a.frame - b.frame);
    const keep = [];
    for (const q of sorted) {
      if (keep.length >= maxN) break;
      if (keep.some((x) => Math.abs(x.frame - q.frame) < minGap && !(x.pair && q.pair))) continue;
      if (ENDING !== 'next' && q.frame > NF - 8 && q.type !== 'reveal_hit') continue;      // nothing new starts on the loop point or on a chapter's last frames
      keep.push(q);
    }
    return keep.sort((a, b) => a.frame - b.frame).map(({ p, pri, pair, ...q }) => q);
  }

  // ================================================================ checks (run by the builder in a headless browser)
  function settledFrames() {
    const out = [];
    for (const b of BEATS) {
      const a = b.T0 + b.tr.N + 8, z = (b.next ? b.next.T0 : NF) - 2;
      for (let f = a; f < z; f += 5) out.push({ f, b });
    }
    return out;
  }
  function checkLayout() {
    const problems = [];
    TXT.on = true;
    for (const { f, b } of settledFrames()) {
      TXT.list = [];
      drawPicture(tctx, f);
      for (const r of TXT.list) {
        if (r.moving) continue;
        const x0 = r.kind === 'giant' || r.kind === 'headline' ? L.giantX : L.textX0;
        if (r.x < x0 - 2 || r.x1 > L.textX1 + 2 || r.y < L.textY0 || r.y1 > L.textY1) problems.push({ frame: f, beat: b.id, kind: r.kind, rect: [r.x, r.y, r.x1, r.y1].map(Math.round) });
      }
    }
    TXT.on = false;
    return problems;
  }
  // fill check (the owner's "empty bottom half"): split the band y 640 to 1150 into 24 px rows; a row is
  // used when anything but plain ink is drawn in it (line art counts) or the cat stands in it.
  function checkFill() {
    const out = [];
    for (const { f, b } of settledFrames()) {
      drawPicture(tctx, f);
      const B0 = L.fillBand[0], BH = L.fillBand[1] - L.fillBand[0];
      const d = tctx.getImageData(0, B0, WID, BH).data;
      const cb = CAT.actor && catOn(f) ? CAT.actor.box(f / FPS) : null;
      let rows = 0, empty = 0;
      for (let y0 = 0; y0 < BH; y0 += 24) {
        rows++;
        let used = cb && y0 + B0 + 24 >= cb[1] && y0 + B0 <= cb[1] + cb[3];
        for (let y = y0; y < Math.min(BH, y0 + 24) && !used; y += 3) for (let x = 0; x < WID; x += 3) {
          const i = (y * WID + x) * 4;
          if (Math.abs(d[i] - 11) > 10 || Math.abs(d[i + 1] - 11) > 10 || Math.abs(d[i + 2] - 12) > 10) { used = true; break; }
        }
        if (!used) empty++;
      }
      out.push({ frame: f, beat: b.id, emptyShare: +(empty / rows).toFixed(3) });
    }
    return out;
  }

  // rhythm: mean luminance change per frame of the picture layer (108 x 192), sampled every `step` frames.
  // The build uses it for "the first frame is already moving" and for the longest static hold of the picture.
  function pictureMotion(step = 3, audit = null) {
    const SW = WID / 10, SH = HEI / 10;
    const sm = document.createElement('canvas'); sm.width = SW; sm.height = SH;
    const sg = sm.getContext('2d', { willReadFrequently: true });
    let prev = null; const out = [];
    for (let f = 0; f < NF; f += step) {
      if (audit) { DRAWN.on = true; DRAWN.photos = new Map(); DRAWN.beats = 0; DRAWN.cutin = false; }
      drawPicture(tctx, f); sg.drawImage(tmp, 0, 0, SW, SH);
      if (audit) { DRAWN.on = false; auditFrame(f, audit); }
      const d = sg.getImageData(0, 0, SW, SH).data, cur = new Uint8Array(SW * SH);
      for (let i = 0; i < cur.length; i++) cur[i] = (d[4 * i] * 77 + d[4 * i + 1] * 150 + d[4 * i + 2] * 29) >> 8;
      if (prev) { let sum = 0; for (let i = 0; i < cur.length; i++) sum += Math.abs(cur[i] - prev[i]); out.push({ f, d: +(sum / cur.length / step).toFixed(4), cat: catOn(f) ? 1 : 0 }); }
      prev = cur;
      drawPicture(tctx, f + 0.5);        // the motion blur draws between frames too: a sub-frame time that throws must fail the build
    }
    return out;
  }
  // credit audit, one frame: every image drawn on this frame (a full-frame photo, a lens, a lens inside a hero
  // shot, the loop beat's photo, a sourced graphic; transitions included) must have its exact credit as one of
  // the credit slot's entries on the same frame; a frame that draws no image must show a "Source: ..." entry.
  // It reads what was drawn (the registry filled by the drawing code) and what the slot shows (the DOM).
  function auditFrame(f, A2) {
    renderChrome(f);
    const ce = $('credit'), shown = ce.style.display !== 'none' ? [...ce.querySelectorAll('[data-c]')].map((q) => q.textContent) : [];
    const ex = (o) => { if (A2.examples.length < 8) A2.examples.push({ frame: f, ...o, slot: shown.join(' · ') || null }); };
    if (new Set(shown).size !== shown.length) { A2.duplicateFrames++; }
    if (DRAWN.cutin) {
      // a cut-in frame draws no photo and no line art: the slot must not claim one
      A2.cutinFrames++;
      if (shown.length) { A2.cutinMisses++; ex({ asset: null, credit: null, cutin: true }); }
    } else if (DRAWN.photos.size) {
      A2.photoFrames++;
      // a photo needs its exact credit as an entry; a sourced graphic (the bars' icons) may carry the "icons " label the bars shot gives it
      for (const [asset, { credit, kind }] of DRAWN.photos) if (!shown.includes(credit) && !(kind === 'graphic' && shown.includes('icons ' + credit))) { A2.photoMisses++; ex({ asset, credit }); }
    } else if (DRAWN.beats) {
      A2.sourceFrames++;
      if (!shown.some((q) => /^Source: \S/.test(q))) { A2.sourceMisses++; ex({ asset: null, credit: null }); }
    } else A2.emptyFrames++;
  }
  function frameScan() {
    const A2 = { photoFrames: 0, photoMisses: 0, sourceFrames: 0, sourceMisses: 0, emptyFrames: 0, duplicateFrames: 0, cutinFrames: 0, cutinMisses: 0, examples: [] };
    const motion = pictureMotion(1, A2);
    return { motion, creditAudit: A2 };
  }

  // ================================================================ frame
  let lastN = 1;
  function renderAt(t) {
    const f = Math.min(LAST, Math.max(0, Math.round(t * FPS)));
    lastN = renderPicture(f);
    renderChrome(f);
    renderCaptions(f);
    const ci = cutinAt(f);
    lastN = Math.max(lastN, ci ? renderCutin(f, ci) : renderCat(f));
  }

  return {
    FPS, WID, HEI, LONG, C, L, NF, LAST, WM, W, A, Ao, IMG, BEATS, SHOTS, CAT, CHIPS, NEXTS, ENDING, ASIDE, BEAT, TOOLS, tint, mixHex, punchIn, pictureMotion, frameScan, regPhoto, catT, anchorsAt, drawPicture,
    enter, move, exitE, clamp01, clamp, lerp, elerp, k, spring, sp, punch, countU, slam, rng,
    markup, plain, FONT, CAP, wrapHook, giantWidth, monoWidth, headlineWidth, drawGiant, drawMono, drawHeadline, mctx,
    track, dot, ring, line, inkDisc, polyLen, polyAt, polySlice, smooth, photo, photoPt, frameCam, frameX, frameY, buildLayers,
    setupBeats, setupChrome, buildChunks, buildCat, setupCutins, CUTINS, cutinAt, measureFonts, renderAt, cues, lintCat, checkLayout, checkFill,
    captionRects, chunkAt, chipOn, dotAt, visible, pIn, pOut, imgPromises, regText,
    get CHUNKS() { return CHUNKS; }, setBlurCap: (fn) => { BLUR_CAP = fn; }, lastSamples: () => lastN,
    captionsAt: renderCaptions,
  };
})();
