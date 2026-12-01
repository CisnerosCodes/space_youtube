// graph.js: a line that draws in step with a small diagram above it, so the viewer sees what makes the
// line move. kind 'transit': a planet crosses its star and the brightness line dips (the dip is computed
// from the overlap of the two discs, not drawn by hand). kind 'curve': the line follows the given points
// while two bodies above move apart or together by the same amount.
// spec: { kind: 'transit' | 'curve', from_at, until (the words the motion starts and ends on),
//         star: { label }, planet: { label, ratio (planet radius / star radius) },            transit
//         points: [[x, y], ...], a: { label, r }, b: { label, r }, link: 'distance',          curve
//         x_label, y_label, marks: [{ at, label, value }] (a label on the line where it is on that word) }
E.SHOTS.graph = (spec, b) => {
  const { A, Ao, C, k, lerp, enter, move, clamp, clamp01, track, dot, drawMono, monoWidth } = E;
  const H = E.H, ST = H.STAGE;
  const defAt = b.i === 0 ? 0 : b.T0 + Math.round(b.tr.N * 0.5);
  const kind = spec.kind ?? 'transit';
  const f0 = Ao(spec.from_at, defAt + 10), f1 = Ao(spec.until, b.end - 10);
  const U = (f) => clamp01((f - f0) / Math.max(1, f1 - f0));
  // panels: the diagram above, the graph below
  // short: the diagram above the graph. long: side by side (the diagram on the left, the graph on the right)
  const D = E.LONG ? { x0: 96, x1: 900, y0: ST.y0 + 60, y1: ST.y1 - 80 } : { x0: 80, x1: 1000, y0: ST.y0 + 30, y1: ST.y0 + 380 };
  const G = E.LONG ? { x0: 1040, x1: 1800, y0: ST.y0 + 110, y1: ST.y1 - 70 } : { x0: 150, x1: 960, y0: ST.y0 + 470, y1: ST.y1 - 64 };
  // ---- the curve y(u), sampled; and what the diagram shows at u
  const N = 240, ys = [];
  let diagram;
  if (kind === 'transit') {
    const Rs = 150, ratio = clamp(spec.planet?.ratio ?? 0.2, 0.05, 0.6), Rp = Rs * ratio, cx = (D.x0 + D.x1) / 2, cy = (D.y0 + D.y1) / 2, travel = Rs + Rp + 120;
    const px = (u) => cx - travel + 2 * travel * u;
    const overlap = (d) => { // area of the planet's disc that covers the star's disc
      if (d >= Rs + Rp) return 0; if (d <= Rs - Rp) return Math.PI * Rp * Rp;
      const a1 = Math.acos((d * d + Rp * Rp - Rs * Rs) / (2 * d * Rp)), a2 = Math.acos((d * d + Rs * Rs - Rp * Rp) / (2 * d * Rs));
      return Rp * Rp * a1 + Rs * Rs * a2 - 0.5 * Math.sqrt(Math.max(0, (-d + Rp + Rs) * (d + Rp - Rs) * (d - Rp + Rs) * (d + Rp + Rs)));
    };
    for (let i = 0; i <= N; i++) ys.push(1 - overlap(Math.abs(px(i / N) - cx)) / (Math.PI * Rs * Rs));
    diagram = {
      draw(g, f) {
        const u = U(f), ui = b.i === 0 ? 1 : H.settle(f - defAt, 0.6, 2.6);
        H.disc(g, cx, cy, Rs * ui, C.amber, null);
        // the planet: an ink disc with a series outline, so it reads both on the star and on the ground
        const x = px(u), up = b.i === 0 ? 1 : H.pop(f - (defAt + 6), 0.5, 3);
        H.disc(g, x, cy, Rp * up, C.ink, C.second, H.W.line);
        track(g, x, cy);
      },
      labels: [spec.star?.label ? { text: spec.star.label, anchor: () => [cx, cy, Rs], prefer: ['ne', 'above', 'right'] } : null, spec.planet?.label ? { text: spec.planet.label, anchor: (f) => [px(U(f)), cy, Rp + 4], prefer: ['below', 'above'] } : null].filter(Boolean),
      head: (f) => [px(U(f)), cy],
    };
  } else {
    const pts = spec.points, xs = pts.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    for (let i = 0; i <= N; i++) { const x = lerp(x0, x1, i / N); let j = 1; while (j < pts.length - 1 && pts[j][0] < x) j++; const t = (x - pts[j - 1][0]) / Math.max(1e-9, pts[j][0] - pts[j - 1][0]); ys.push(lerp(pts[j - 1][1], pts[j][1], clamp01(t))); }
    const yMin = Math.min(...ys), yMax = Math.max(...ys), ra = spec.a?.r ?? 110, rb = spec.b?.r ?? 34, cy = (D.y0 + D.y1) / 2, ax = D.x0 + ra + 20;
    const sep = (u) => lerp(ra + rb + 60, D.x1 - rb - 20 - ax, (ys[Math.round(u * N)] - yMin) / Math.max(1e-9, yMax - yMin));
    diagram = {
      draw(g, f) {
        const u = U(f), ui = b.i === 0 ? 1 : H.settle(f - defAt, 0.6, 2.6), bx = ax + sep(u);
        H.stroke(g, [[ax, cy], [bx, cy]], H.W.hair, C.muted, { dash: [10, 12], cap: 'butt' });
        H.disc(g, ax, cy, ra * ui, C.fill, C.amber, H.W.hero);
        H.disc(g, bx, cy, rb * ui, E.tint(C.second, 0.3), C.second, H.W.line);
        track(g, bx, cy);
      },
      labels: [spec.a?.label ? { text: spec.a.label, anchor: () => [ax, cy, ra], prefer: ['below', 'above'] } : null, spec.b?.label ? { text: spec.b.label, anchor: (f) => [ax + sep(U(f)), cy, rb + 4], prefer: ['above', 'below'] } : null].filter(Boolean),
      head: (f) => [ax + sep(U(f)), cy],
    };
  }
  const yLo = Math.min(...ys), yHi = Math.max(...ys), pad = (yHi - yLo || 1) * 0.35;
  const GX = (u) => lerp(G.x0 + 20, G.x1 - 20, u), GY = (y) => lerp(G.y1 - 30, G.y0 + 30, (y - (yLo - pad)) / (yHi - yLo + 2 * pad));
  const yAt = (u) => { const q = clamp01(u) * N, i = Math.min(N - 1, Math.floor(q)); return lerp(ys[i], ys[i + 1], q - i); };
  const head = (f) => [GX(U(f)), GY(yAt(U(f)))];
  const labels = H.Labels();
  for (const l of diagram.labels) labels.add({ ...l, f0: defAt + 10, leader: false, gap: 12 });
  for (const m of spec.marks ?? []) { const fm = A(m.at); labels.add({ text: m.label, value: m.value ?? null, f0: fm, prefer: m.prefer ?? ['below', 'se', 'sw', 'above'], anchor: () => { const h = head(fm); return [h[0], h[1], 16]; } }); }
  function layout() { labels.layout(() => []); }
  function draw(g, f) {
    const ui = b.i === 0 ? 1 : k(f, defAt, 14, enter);
    diagram.draw(g, f);
    if (ui > 0 && !g.__probe) {
      // axes: an L in paper; the labels name what the axes are (no numbers on them)
      H.stroke(g, [[G.x0, lerp(G.y1, G.y0, ui)], [G.x0, G.y1], [lerp(G.x0, G.x1, ui), G.y1]], H.W.line, C.paper, { cap: 'square' });
    }
    if (ui > 0.7) {
      if (spec.y_label) drawMono(g, spec.y_label, G.x0 - 70, G.y0 - 62, { px: 26, kind: 'label', padX: 10, padY: 5, color: C.muted });
      if (spec.x_label) drawMono(g, spec.x_label, (E.LONG ? G.x1 : 900) - monoWidth(spec.x_label, 26, 'label') - 20, G.y1 + 12, { px: 26, kind: 'label', padX: 10, padY: 5, color: C.muted });
    }
    const u = U(f);
    if (f >= f0 && !g.__probe) {
      const pts = []; for (let i = 0; i <= Math.floor(u * N); i++) pts.push([GX(i / N), GY(ys[i])]); pts.push(head(f));
      H.stroke(g, pts, H.W.hero, C.amber);
      // the link between the two: a thin dashed line from the thing above to the point being drawn
      const dh = diagram.head(f), gh = head(f);
      if (u < 1) H.stroke(g, E.LONG ? [[dh[0] + 60, dh[1]], [gh[0] - 24, gh[1]]] : [[dh[0], D.y1 + 10], [gh[0], gh[1] - 20]], H.W.hair, C.muted, { dash: [8, 10], cap: 'butt' });
    }
    const gh = f >= f0 ? head(f) : [GX(0), GY(ys[0])];
    if (ui > 0.5) { H.disc(g, gh[0], gh[1], 17, C.ink, null); dot(g, gh[0], gh[1], 12, C.amber); } else track(g, gh[0], gh[1]);
    labels.draw(g, f);
  }
  return {
    layout, draw, drawsIn: true,
    dotIn: (f) => head(Math.max(f, f0)), dotOut: (f) => head(f), dot: (f) => head(f), focus: (f) => head(f),
    credit: () => (b.spec.source ? `Source: ${b.spec.source}` : null),
    subjects: (f) => [[D.x0 + 200, D.y0 + 40, D.x1 - D.x0 - 400, D.y1 - D.y0 - 80], ...labels.rects(f)],
    anchors: (f) => ({ subject: [D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0], diagram: [D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0], graph: [G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0], head: head(f), line_head: head(f), body: diagram.head(f) }),
    cues: () => [{ frame: f0, type: 'riser', sfx: f1 - f0 > 45 ? 'riser_2s' : 'riser_1s', note: 'the line starts to draw', pri: 46 }, { frame: f1, type: 'impact', note: 'the line lands', gain_db: -2, pri: 48 }, ...labels.cues()],
  };
};
