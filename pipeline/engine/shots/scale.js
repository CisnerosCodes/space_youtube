// scale.js: size comparison by one continuous zoom-out. Objects are circles on one baseline, each drawn at
// its true relative size (flat color, or a real photo in a lens with its credit). Each new object dwarfs
// the last while the camera pulls back; an optional "how many fit" fill pours small circles into a big one
// while a counter climbs to the sourced number.
// spec: { objects: [{ id, label, value (text under the name, from the facts), d (true diameter, any one unit),
//                     color: 'series' | 'amber' | 'paper' | 'muted', image (asset), at }],   smallest first
//         fill: { of: id, with: id, count (the sourced number), at, land, label (text beside the counter) } }
E.SHOTS.scale = (spec, b) => {
  const { A, Ao, C, L, IMG, k, lerp, elerp, enter, move, clamp, clamp01, track, rng } = E;
  const H = E.H, ST = H.STAGE;
  const defAt = b.i === 0 ? 0 : b.T0 + Math.round(b.tr.N * 0.5);
  const hasChip = !!b.spec.chip || !!b.spec.next;
  const O = spec.objects.map((o, i) => ({ ...o, i, f0: i === 0 ? Ao(o.at, defAt) : A(o.at), P: o.image ? IMG[o.image] : null }));
  // world: every object sits on the baseline y = 0; each is placed to the right of the one before it
  let x = 0;
  O.forEach((o, i) => { const gap = i ? o.d * 0.1 + O[i - 1].d * 0.25 : 0; o.x = i ? x + gap + o.d / 2 : 0; x = o.x + o.d / 2; o.y = -o.d / 2; });
  const F = spec.fill ? { ...spec.fill, f0: A(spec.fill.at), f1: A(spec.fill.land), big: O.find((o) => o.id === spec.fill.of), small: O.find((o) => o.id === spec.fill.with) } : null;
  const num = F ? NumberBlock({ value: F.count, style: 'count', at: F.at, land: F.land, data: F.label ?? null }, b, { top: hasChip ? L.giantTopChip : L.giantTop, countLinear: true, maxSize: 220 }) : null;
  // camera stages: at stage i the newest object spans SPAN px and sits right of centre; the one before it
  // stays in view on its left. During the fill the big object fills the stage under the counter.
  const stageTop = () => (num ? num.st.bottom + 40 : ST.y0 + 30);
  const camFor = (i, filling) => {
    const o = O[i], top = filling ? stageTop() : ST.y0 + 110, bot = ST.y1 - 40;
    if (E.LONG) {
      // landscape: the counter keeps the left column, so the big circle fills the height on the right two thirds
      const t2 = ST.y0 + (filling ? 10 : 90), b2 = ST.y1 - 30, sp2 = Math.min(600, b2 - t2);
      return { z: sp2 / o.d, x: o.x, y: o.y, sx: filling ? 1320 : i === 0 ? ST.cx : ST.cx + 160, sy: (t2 + b2) / 2 + (filling ? 0 : 20) };
    }
    const span = Math.min(filling ? 560 : 600, bot - top), z = span / o.d;
    return { z, x: o.x, y: o.y, sx: filling || i === 0 ? 540 : 600, sy: (top + bot) / 2 + (filling ? 0 : 30) };
  };
  const keys = [];
  function layout() {
    num?.layout?.();
    keys.length = 0;
    O.forEach((o, i) => { if (i) keys.push({ f: o.f0 - 8, frames: 30, ...camFor(i, false) }); });
    if (F) keys.push({ f: F.f0 - 10, frames: 26, ...camFor(F.big.i, true) });
    keys.sort((a, c) => a.f - c.f);
    // the fill: spots on a hex grid inside the big circle, filled from the bottom up
    if (F) {
      const n = Math.min(F.count, spec.fill.dots ?? 900), R = F.big.d / 2, area = Math.PI * R * R * 0.86, cell = Math.sqrt(area / n / 0.866), pts = [], r = rng(11);
      for (let row = 0, yy = R - cell * 0.6; yy > -R; yy -= cell * 0.866, row++) for (let xx = -R + (row % 2 ? cell / 2 : 0); xx < R; xx += cell) if (Math.hypot(xx, yy) < R - cell * 0.62) pts.push([xx + (r() - 0.5) * cell * 0.16, yy + (r() - 0.5) * cell * 0.16, r()]);
      pts.sort((p, q) => q[1] - p[1] + (p[2] - q[2]) * cell * 1.5);
      F.pts = pts; F.cell = cell;
    }
    labels.layout((f) => (num && num.on(f) ? [num.rect()] : []));
  }
  const base = camFor(0, false);
  function cam(f) {
    let c = { ...base };
    for (const q of keys) { const u = k(f, q.f, q.frames, move); if (u <= 0) continue; c = { x: lerp(c.x, q.x, u), y: lerp(c.y, q.y, u), z: elerp(c.z, q.z, u), sx: lerp(c.sx, q.sx, u), sy: lerp(c.sy, q.sy, u) }; }
    // one continuous camera: a slow pull-back runs under the keys, so the frame never stands still
    c.z *= 1 - 0.035 * clamp01((f - b.T0) / Math.max(1, b.end - b.T0));
    return c;
  }
  let CAM = base;
  const S = (wx, wy) => [CAM.sx + (wx - CAM.x) * CAM.z, CAM.sy + (wy - CAM.y) * CAM.z];
  const at = (o, f) => { const c0 = CAM; CAM = cam(f); const q = S(o.x, o.y), r = (o.d / 2) * CAM.z; CAM = c0; return [q[0], q[1], r]; };
  const labels = H.Labels();
  // a name sits above its object; when the object is the big one in view its top is near the top of the stage
  // and the name sits just inside it; a small object gets its name beside it with a leader
  O.forEach((o) => { if (o.label) labels.add({ text: o.label, value: o.value ?? null, f0: o.f0 + 6, fu: F && F.big === o ? F.f0 - 6 : null, settle: 34, gap: 16, prefer: o.prefer ?? ['above', 'nw', 'ne', 'left', 'right'],
    anchor: (f) => { const q = at(o, f); return q[2] > 150 ? [q[0], Math.max(q[1] - q[2], ST.y0 + 96) + 2, 0] : [q[0], q[1], q[2] + 2]; } }); });
  const colorOf = (o) => H.col(o.color, o.i % 2 ? C.amber : C.second);
  function drawObj(g, o, f) {
    const q = S(o.x, o.y), u = o.i === 0 && b.i === 0 ? 1 : H.settle(f - o.f0, 0.55, 2.6), r = (o.d / 2) * CAM.z * u;
    if (f < o.f0 || r < 0.3) { track(g, q[0], q[1]); return; }
    if (o.P && r > 5) H.lens(g, o.P, q[0], q[1] + (o.d / 2) * CAM.z * (1 - u), r, { fill: o.fill ?? 0.95 });
    else {
      const col = colorOf(o);
      H.disc(g, q[0], q[1] + (o.d / 2) * CAM.z * (1 - u), Math.max(r, 2.2), E.tint(col, 0.3), col, H.W.hero);
    }
  }
  function drawFill(g, f) {
    if (!F || f < F.f0 || g.__probe) return;
    const frac = clamp01((f - F.f0) / Math.max(1, F.f1 - F.f0)), n = F.pts.length, c = S(F.big.x, F.big.y), z = CAM.z, col = colorOf(F.small), rr = Math.max(2, F.cell * 0.4 * z);
    g.save(); g.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const t = (frac * n - i) / (n * 0.05 + 6);          // each dot falls into its spot over a short window
      if (t <= 0) break;
      const p = F.pts[i], u = Math.min(1, t), drop = (1 - enter(u)) * 140;
      g.beginPath(); g.arc(c[0] + p[0] * z, c[1] + p[1] * z - drop, rr, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  function draw(g, f) {
    CAM = cam(f);
    // the baseline every object stands on
    const y0 = S(0, 0)[1];
    if (y0 > ST.y0 && y0 < ST.y1 + 60 && !(F && f >= F.f0 - 4)) H.stroke(g, [[0, y0 + 5], [E.WID, y0 + 5]], H.W.hair, C.muted, { cap: 'butt' });
    for (const o of O) drawObj(g, o, f);
    drawFill(g, f);
    if (F && f >= F.f0) { const q = S(F.big.x, F.big.y); E.ring(g, q[0], q[1], (F.big.d / 2) * CAM.z, H.W.hero, 1, null, colorOf(F.big)); }
    labels.draw(g, f);
    num?.draw(g, f);
  }
  const newest = (f) => { let o = O[0]; for (const q of O) if (f >= q.f0) o = q; return o; };
  return {
    layout, draw, drawsIn: true,
    dotIn: (f) => at(O[0], Math.max(f, b.T0)).slice(0, 2), dotOut: (f) => at(newest(f), f).slice(0, 2), focus: (f) => at(newest(f), f).slice(0, 2),
    credit: (f) => { CAM = cam(f); return [b.spec.source ? `Source: ${b.spec.source}` : null, ...O.filter((o) => o.P && f >= o.f0 && (o.d / 2) * CAM.z > 5 && S(o.x, o.y)[0] + (o.d / 2) * CAM.z > 0 && S(o.x, o.y)[0] - (o.d / 2) * CAM.z < E.WID).map((o) => o.P.credit)].filter(Boolean); },
    subjects: (f) => [...labels.rects(f), ...(num && num.on(f) ? [num.rect()] : []), ...O.filter((o) => f >= o.f0).map((o) => { const q = at(o, f), r = Math.min(q[2], 400) * 0.62; return [q[0] - r, q[1] - r, 2 * r, 2 * r]; })],
    anchors: (f) => { const a = {}; for (const o of O) { const q = at(o, f); a[o.id] = [q[0] - q[2], q[1] - q[2], 2 * q[2], 2 * q[2]]; } const n2 = at(newest(f), f); a.subject = [n2[0] - n2[2], n2[1] - n2[2], 2 * n2[2], 2 * n2[2]]; if (num) a.number = num.rect(); return a; },
    cues: () => [
      ...O.slice(1).map((o) => ({ frame: o.f0 - 4, type: 'scene_move', note: `the camera pulls back: ${o.label ?? o.id} dwarfs the last`, pri: 52 })),
      ...O.slice(1).map((o) => ({ frame: o.f0 + 4, type: 'impact', note: `${o.label ?? o.id} settles`, gain_db: -2, pri: 40 })),
      ...(F ? [{ frame: F.f0, type: 'riser', sfx: (F.f1 - F.f0) > 45 ? 'riser_2s' : 'riser_1s', note: 'the fill pours in', pri: 50 }, ...num.cues().map((q) => ({ ...q, frame: F.f1 }))] : []),
      ...labels.cues(),
    ],
  };
};
