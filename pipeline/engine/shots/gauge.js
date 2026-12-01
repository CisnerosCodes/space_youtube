// gauge.js: a vertical scale (linear or log) with markers that drop in and settle on their values. The
// column fills to the newest marker, so every new value is a visible move; the camera can travel along
// the scale (the range changes, the ticks slide). Ticks carry no numbers: the only numbers are the
// markers' own, from the facts.
// spec: { title, scale: 'linear' | 'log', range: [min, max], ticks (count), fill: true,
//         markers: [{ label, text (the value as it reads, in giant type), sub (a mono line under it), value, at, color }],
//         camera: [{ at, range: [min, max], frames }], side: 'left' | 'right' (where the rail stands) }
E.SHOTS.gauge = (spec, b) => {
  const { A, Ao, C, k, lerp, enter, move, clamp, clamp01, track, drawMono, monoWidth, headlineWidth, drawHeadline, CAP } = E;
  const H = E.H, ST = H.STAGE;
  const defAt = b.i === 0 ? 0 : b.T0 + Math.round(b.tr.N * 0.5);
  const log = spec.scale === 'log';
  const M = spec.markers.map((m, i) => ({ ...m, i, f0: A(m.at) }));
  const left = (spec.side ?? 'left') === 'left';
  const railX = E.LONG ? (left ? 470 : 1450) : left ? 190 : 890, railW = E.LONG ? 170 : 150, y0 = ST.y0 + (spec.title ? 96 : 40), y1 = ST.y1 - 30;
  const camKeys = (spec.camera ?? []).map((c) => ({ ...c, f: A(c.at), frames: c.frames ?? 30 }));
  const tr = (v) => (log ? Math.log10(Math.max(1e-12, v)) : v);
  function range(f) {
    let r = spec.range.map(tr);
    for (const q of camKeys) { const u = k(f, q.f, q.frames, move); if (u > 0) r = [lerp(r[0], tr(q.range[0]), u), lerp(r[1], tr(q.range[1]), u)]; }
    return r;
  }
  const Y = (v, f) => { const r = range(f); return lerp(y1, y0, (tr(v) - r[0]) / (r[1] - r[0])); };
  // the level the column shows: it springs from each marker's value to the next
  function level(f) {
    let v = null;
    for (const m of M) { if (f < m.f0) break; const u = H.settle(f - m.f0, 0.5, 2.2); v = v == null ? tr(m.value) : lerp(v, tr(m.value), u); }
    return v;
  }
  const GAP = 84;                                           // from the rail to the label blocks
  const textPx = (m) => Math.min(spec.text_size ?? (E.LONG ? 290 : 230), Math.floor((100 * (left ? ST.tx1 - (railX + railW / 2 + GAP) - 12 : railX - railW / 2 - GAP - ST.tx0 - 12)) / Math.max(1, headlineWidth(m.text ?? '', 100))));
  // long format: the stage is 650 px tall, so the giant value also has to fit its share of the height
  const fitH = (m, px) => (E.LONG ? Math.min(px, Math.floor((((y1 - y0 + 40) / M.length) - 24 - H.LH - (m.sub ? 44 : 0) - 18) / CAP.headline)) : px);
  function blockOf(m) {
    const px = m.text ? fitH(m, textPx(m)) : 0, hText = m.text ? CAP.headline * px + 18 : 0, w = Math.max(monoWidth(m.label, H.LPX, 'label') + 24, m.text ? headlineWidth(m.text, px) : 0, m.sub ? monoWidth(m.sub, 26, 'label') + 24 : 0);
    return { px, w, h: H.LH + hText + (m.sub ? 44 : 0), hText };
  }
  function layout() {
    // label blocks: half way between their marker's height and an even slot down the stage, so close values
    // still fill the frame; then pushed apart so they never collide. A leader ties each block to its marker.
    const fq = Math.max(...M.map((m) => m.f0)) + 30, n = M.length;
    const ord = [...M].sort((a, c) => Y(a.value, fq) - Y(c.value, fq));
    ord.forEach((m, i) => { m.blk = blockOf(m); const slot = lerp(y0, y1, (i + 0.6) / (n + 0.6)); m.by = (Y(m.value, fq) + slot) / 2 - m.blk.h / 2; });
    for (let it = 0; it < 40; it++) for (let i = 0; i + 1 < ord.length; i++) { const a = ord[i], c = ord[i + 1], ov = a.by + a.blk.h + 40 - c.by; if (ov > 0) { a.by -= ov / 2; c.by += ov / 2; } }
    for (const m of ord) m.by = clamp(m.by, y0 - 20, ST.y1 - m.blk.h - 6);
    for (let i = 0; i + 1 < ord.length; i++) { const a = ord[i], c = ord[i + 1]; if (a.by + a.blk.h + 24 > c.by) c.by = a.by + a.blk.h + 24; }
    for (const m of M) m.bx = left ? railX + railW / 2 + GAP : clamp(railX - railW / 2 - GAP - m.blk.w, ST.tx0, ST.tx1);
  }
  function draw(g, f) {
    const uIn = b.i === 0 ? 1 : k(f, defAt, 14, enter);
    if (track(g, railX, (y0 + y1) / 2)) return;
    if (uIn <= 0) return;
    const r = range(f), top = lerp(y1, y0, uIn);
    // the rail
    g.save();
    g.fillStyle = C.fill2; g.fillRect(railX - railW / 2, top, railW, y1 - top);
    const lv = level(f);
    if (lv != null && spec.fill !== false) {
      const ly = clamp(lerp(y1, y0, (lv - r[0]) / (r[1] - r[0])), y0, y1);
      g.fillStyle = H.col(spec.color, C.series); g.fillRect(railX - railW / 2, ly, railW, y1 - ly);
    }
    g.strokeStyle = C.paper; g.lineWidth = H.W.line; g.lineJoin = 'miter'; g.strokeRect(railX - railW / 2, top, railW, y1 - top);
    // ticks (no numbers): they slide when the camera travels along the scale
    const n = spec.ticks ?? 10, span = r[1] - r[0], step = (tr(spec.range[1]) - tr(spec.range[0])) / n;
    g.strokeStyle = C.muted; g.lineWidth = H.W.thin;
    for (let i = Math.floor((r[0] - tr(spec.range[0])) / step) - 1; i <= Math.ceil((r[1] - tr(spec.range[0])) / step) + 1; i++) {
      const v = tr(spec.range[0]) + i * step, ty = lerp(y1, y0, (v - r[0]) / span); if (ty < top - 1 || ty > y1 + 1) continue;
      const tx = left ? railX - railW / 2 - 12 : railX + railW / 2 + 12, len = i % 5 === 0 ? 34 : 20;
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + (left ? -len : len), ty); g.stroke();
    }
    g.restore();
    if (spec.title && uIn > 0.6) drawMono(g, spec.title, left ? clamp(railX + railW / 2 + GAP, ST.tx0, ST.tx1) : ST.tx0, ST.y0 + 26, { px: H.LPX, kind: 'label', padX: 12, padY: 6, color: C.muted });
    // markers: each drops in from above the rail and settles on its value with a small overshoot
    for (const m of M) {
      if (f < m.f0) continue;
      const u = H.settle(f - m.f0, 0.45, 2.6), yv = Y(m.value, f), my = lerp(yv - 220, yv, u), col = H.col(m.color, C.amber), dir = left ? 1 : -1, ex = railX + dir * (railW / 2 + 6);
      if (my < ST.y0 - 30) continue;
      // the pointer: a triangle on the rail and a line to the block
      H.poly(g, [[ex, my], [ex + dir * 34, my - 20], [ex + dir * 34, my + 20]], col);
      // the leader: out from the rail, then down (or up) to the block
      const by = m.by + (my - yv), bxEdge = left ? m.bx - 10 : m.bx + m.blk.w + 10, bmid = by + Math.min(m.blk.h / 2, H.LH / 2 + 2), kx = ex + dir * 52;
      H.stroke(g, [[ex + dir * 30, my], [kx, my], [kx, bmid], [bxEdge, bmid]], H.W.thin, col, { cap: 'butt' });
      // the marker line across the rail
      H.stroke(g, [[railX - railW / 2, my], [railX + railW / 2, my]], H.W.line, col, { cap: 'butt' });
      const moving = f - m.f0 < 16;
      const pm = g.__moving; if (moving) g.__moving = true;
      drawMono(g, m.label, m.bx, by, { px: H.LPX, kind: 'label', padX: 12, padY: 6 });
      if (m.text) drawHeadline(g, m.text, m.bx + 12, by + H.LH + 10, { px: m.blk.px, color: col, accent: col });
      if (m.sub) drawMono(g, m.sub, m.bx, by + H.LH + m.blk.hText + 4, { px: 26, kind: 'label', padX: 12, padY: 6, color: C.muted });
      g.__moving = pm;
    }
  }
  const mRect = (m, f) => { const yv = Y(m.value, f), u = H.settle(f - m.f0, 0.45, 2.6), my = lerp(yv - 220, yv, u); return [m.bx, m.by + (my - yv), m.blk.w, m.blk.h]; };
  const newest = (f) => { let q = null; for (const m of M) if (f >= m.f0) q = m; return q; };
  const pt = (m, f) => [railX + (left ? 1 : -1) * (railW / 2 + 20), Y(m.value, f)];
  return {
    layout, draw, drawsIn: true,
    dotIn: (f) => (newest(f) ? pt(newest(f), f) : [railX, y1]), dotOut: (f) => (newest(f) ? pt(newest(f), f) : [railX, y1]), focus: (f) => (newest(f) ? pt(newest(f), f) : [railX, (y0 + y1) / 2]),
    credit: () => (b.spec.source ? `Source: ${b.spec.source}` : null),
    subjects: (f) => [[railX - railW / 2 - 40, y0, railW + 80, y1 - y0], ...M.filter((m) => f >= m.f0).map((m) => mRect(m, f))],
    anchors: (f) => { const a = { rail: [railX - railW / 2, y0, railW, y1 - y0], subject: [railX - railW / 2, y0, railW, y1 - y0] }; M.forEach((m, i) => { a['marker' + i] = pt(m, f); if (m.id) a[m.id] = pt(m, f); }); return a; },
    cues: () => [...M.map((m, i) => ({ frame: m.f0 + 5, type: m.text ? 'number_slam' : 'impact', note: `marker ${i + 1} settles (${m.label}${m.text ? ' ' + m.text : ''})`, gain_db: -2, pri: m.text ? 70 : 44 })),
      ...camKeys.map((q) => ({ frame: q.f, type: 'scene_move', note: 'the camera travels along the scale', pri: 44 }))],
  };
};
