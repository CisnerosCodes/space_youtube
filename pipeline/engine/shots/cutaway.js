// cutaway.js: a body opens into concentric layers, one layer per word. A wedge is cut out of the body; each
// layer swings open inside it on its word (the wedge widens a little every time, so the opening is a visible
// transformation) and gets a label and an optional value from the facts, in one column beside the body.
// spec: { body: { label, color, image (a real photo on the uncut part, with its credit) }, at,
//         layers: [{ label, value, r (outer radius, 1 = the surface; outermost first), at, color }],
//         wedge: [fromDeg, toDeg] (clockwise from the right; default [-58, 34]), side: 'left' | 'right' (where the body sits) }
E.SHOTS.cutaway = (spec, b) => {
  const { A, Ao, C, IMG, k, lerp, enter, move, clamp, clamp01, track } = E;
  const H = E.H, ST = H.STAGE;
  const defAt = b.i === 0 ? 0 : b.T0 + Math.round(b.tr.N * 0.5);
  const at0 = Ao(spec.at, defAt);
  const LY = spec.layers.map((l, i) => ({ ...l, i, f0: A(l.at) }));
  const left = (spec.side ?? 'left') === 'left';
  // short: the body fills the left (or right) of the portrait stage. long: it sits a third of the way in, the labels beside it
  const R = spec.r ?? (E.LONG ? 300 : 330), cx = E.LONG ? (left ? 560 : 1360) : left ? 60 + R : 1020 - R, cy = ST.cy + (E.LONG ? 0 : 20);
  const P = spec.body?.image ? IMG[spec.body.image] : null;
  const [w0, w1] = (spec.wedge ?? (left ? [-58, 34] : [146, 238])).map((d) => (d * Math.PI) / 180);
  const wMid = (w0 + w1) / 2, wHalf = (w1 - w0) / 2;
  // layer colors: flat shades from the series tint (outside) to amber and paper (the core)
  const ramp = [E.tint(C.series, 0.34), E.tint(C.series, 0.58), C.series === C.amber ? E.mixHex(C.amber, C.paper, 0.35) : C.series, C.amber, C.paper];
  LY.forEach((l, i) => { l.fill = l.color ? H.col(l.color) : ramp[Math.round((i / Math.max(1, LY.length - 1)) * (ramp.length - 1))]; l.r1 = (LY[i + 1]?.r ?? 0) * R; l.r0 = l.r * R; });
  // the wedge opens with the first layer and widens to its full angle by the last
  const openU = (f) => { let u = 0; LY.forEach((l, i) => { u += H.settle(f - l.f0, 0.55, 2.4) / LY.length; }); return u; };
  const labels = H.Labels({ bounds: left ? [Math.min(cx + R * 0.55, E.LONG ? 1e9 : 560), ST.y0, ST.tx1 - Math.min(cx + R * 0.55, E.LONG ? 1e9 : 560), ST.y1 - ST.y0] : undefined });
  // one label per layer, in a column on the open side: evenly spaced, so they cannot collide
  const colX = E.LONG ? (left ? cx + R + 90 : cx - R - 90) : left ? Math.min(cx + R + 26, 620) : 80;
  LY.forEach((l, i) => {
    const y = cy - R * 0.78 + (i + 0.5) * ((R * 1.56) / LY.length);
    l.ly = y;
    const ang = wMid + wHalf * 0.55 * ((i / Math.max(1, LY.length - 1)) * 2 - 1), rm = (l.r0 + l.r1) / 2;
    l.pt = [cx + Math.cos(ang) * rm, cy + Math.sin(ang) * rm];
  });
  function layout() {
    for (const l of LY) { const size = H.labelSize({ text: l.label, value: l.value }); l.size = size; l.lx = left ? clamp(colX, ST.tx0, ST.tx1 - size[0]) : clamp((E.LONG ? colX : cx - R - 26) - size[0], ST.tx0, ST.tx1 - size[0]); }
  }
  function sector(g, r0, r1, a0, a1, fill) {
    if (g.__probe || r0 <= r1 + 0.3 || a1 <= a0) return;
    g.beginPath(); g.arc(cx, cy, r0, a0, a1); if (r1 > 0.5) g.arc(cx, cy, r1, a1, a0, true); else g.lineTo(cx, cy); g.closePath(); g.fillStyle = fill; g.fill();
  }
  function draw(g, f) {
    const u0 = b.i === 0 ? 1 : H.settle(f - at0, 0.6, 2.6), s = 0.4 + 0.6 * u0;
    // each layer gives the body a small kick as it opens (cause, then effect)
    let kick = 0; for (const l of LY) { const d = f - l.f0; if (d >= 0 && d < 16) kick = Math.max(kick, 0.025 * Math.exp(-d / 5) * Math.cos(d * 0.9)); }
    const drift = 1 + 0.03 * clamp01((f - b.T0) / Math.max(1, b.end - b.T0));
    if (track(g, cx, cy)) return;
    if (f < at0 && b.i !== 0) return;
    g.save(); g.translate(cx, cy); g.scale(s * (1 + kick) * drift, s * (1 + kick) * drift); g.translate(-cx, -cy);
    const u = openU(f), half = wHalf * (0.5 + 0.5 * u), a0 = wMid - half, a1 = wMid + half, shell = E.tint(C.series, 0.26);
    // the uncut body
    if (P) H.lens(g, P, cx, cy, R, { ringW: H.W.hero }); else H.disc(g, cx, cy, R, shell, C.amber, H.W.hero);
    if (LY.some((l) => f >= l.f0)) {
      // the cut: ink first, then every layer that has opened, each sweeping in from the surface
      g.save(); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R + 8, a0, a1); g.closePath(); g.fillStyle = C.ink; g.fill(); g.restore();
      for (const l of LY) {
        if (f < l.f0) continue;
        const ul = H.settle(f - l.f0, 0.5, 2.8);
        sector(g, l.r0, lerp(l.r0, l.r1, ul), a0, a1, l.fill);
      }
      // the cut faces and the layer boundaries, in ink, so the layers read as separate
      g.strokeStyle = C.ink; g.lineWidth = 5;
      for (const l of LY) if (f >= l.f0 && l.r1 > 2) { g.beginPath(); g.arc(cx, cy, l.r1, a0, a1); g.stroke(); }
      g.strokeStyle = C.amber; g.lineWidth = H.W.line; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); g.lineTo(cx, cy); g.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); g.stroke();
    }
    g.restore();
    // labels: a leader from each layer to its line in the column
    for (const l of LY) {
      if (f < l.f0 + 3) continue;
      const lu = clamp01((f - l.f0 - 3) / 6), ex = left ? l.lx - 10 : l.lx + l.size[0] + 10, ey = l.ly;
      H.stroke(g, [l.pt, [lerp(l.pt[0], ex, lu), lerp(l.pt[1], ey, lu)]], H.W.hair, C.paper, { cap: 'butt' });
      E.dot(g, l.pt[0], l.pt[1], 6, C.paper);
      H.drawLabel(g, { text: l.label, value: l.value, f0: l.f0 + 5 }, l.lx, l.ly - l.size[1] / 2, f);
    }
    if (spec.body?.label && f >= at0 + 4) H.drawLabel(g, { text: spec.body.label, f0: at0 + 4 }, clamp(cx - H.labelSize({ text: spec.body.label })[0] / 2, ST.tx0, ST.tx1), Math.min(ST.y1 - 56, cy + R + 16), f);
  }
  const lrect = (l) => [l.lx, l.ly - l.size[1] / 2, l.size[0], l.size[1]];
  return {
    layout, draw, drawsIn: true,
    dotIn: () => [cx, cy], dotOut: () => [cx, cy], focus: () => [cx, cy],
    credit: () => [b.spec.source ? `Source: ${b.spec.source}` : null, P ? P.credit : null].filter(Boolean),
    // what the cat must not cover: the open wedge and the labels (he may stand in front of the uncut body)
    subjects: (f) => [(() => { const xs = [cx, cx + Math.cos(w0) * R, cx + Math.cos(w1) * R, cx + Math.cos(wMid) * R], ys = [cy, cy + Math.sin(w0) * R, cy + Math.sin(w1) * R, cy + Math.sin(wMid) * R]; return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; })(), ...LY.filter((l) => f >= l.f0 + 5).map(lrect)],
    anchors: (f) => { const a = { subject: [cx - R, cy - R, 2 * R, 2 * R], body: [cx - R, cy - R, 2 * R, 2 * R], wedge: [cx + Math.cos(wMid) * R * 0.75, cy + Math.sin(wMid) * R * 0.75] }; LY.forEach((l, i) => { a['layer' + i] = l.pt; if (l.id) a[l.id] = l.pt; }); return a; },
    cues: () => LY.map((l, i) => ({ frame: l.f0, type: 'impact', note: `layer ${i + 1} opens (${l.label})`, gain_db: i === LY.length - 1 ? 0 : -2, pri: i === LY.length - 1 ? 56 : 46 })),
  };
};
