// hero.js: shared drawing for the full-frame hero diagrams (orbit, scale, cutaway, gauge, graph).
// The diagram is the star of the frame: it fills the stage (x 0 to 1080, y 300 to 1150), with confident
// strokes (6 to 10 px), bodies filled in flat color, and labels in IBM Plex Mono that the engine places so
// they never collide and never leave the safe zone (text x 80 to 900, y 260 to 1150).
// Motion principles used by every hero shot: things draw in on the word that names them and settle with a
// small overshoot; one continuous camera; nothing is drawn that the shot list did not give.
E.H = (() => {
  const { C, sp, k, enter, move, clamp, clamp01, lerp, elerp, track, drawMono, monoWidth, FONT, mctx } = E;
  // short: x 0 to 1080, y 300 to 1150 (text x 80 to 900). long: x 0 to 1920, y 140 to 790 (text x 96 to 1824)
  const STAGE = { x0: 0, x1: E.WID, y0: E.L.stageY0, y1: E.L.stageY1, cx: E.L.cx, cy: E.LONG ? 465 : 725, tx0: E.L.textX0, tx1: E.L.textX1 };
  const W = { hero: 8, line: 6, thin: 4, hair: 3 };
  const col = (name, dflt = C.amber) => ({ amber: C.amber, paper: C.paper, muted: C.muted, series: C.series, second: C.second, ink: C.ink, fill: C.fill, fill2: C.fill2 }[name] ?? dflt);
  // 0 -> 1 with a small overshoot (the house "settle"): df frames since the start
  const pop = (df, zeta = 0.5, fr = 3) => (df <= 0 ? 0 : sp(df, zeta, fr));
  const settle = (df, zeta = 0.6, fr = 2.4) => (df <= 0 ? 0 : sp(df, zeta, fr));
  function stroke(g, pts, w = W.line, color = C.amber, o = {}) {
    if (g.__probe || pts.length < 2) return;
    g.save(); g.globalAlpha *= o.alpha ?? 1; g.strokeStyle = color; g.lineWidth = w; g.lineCap = o.cap ?? 'round'; g.lineJoin = 'round'; if (o.dash) g.setLineDash(o.dash);
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (o.close) g.closePath(); g.stroke(); g.restore();
  }
  function poly(g, pts, fill, strokeColor = null, w = W.line) {
    if (g.__probe || pts.length < 3) return;
    g.save(); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (strokeColor) { g.strokeStyle = strokeColor; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); } g.restore();
  }
  // a flat filled body with an outline; the outline keeps its width at every camera scale
  function disc(g, x, y, r, fill, strokeColor = null, w = W.hero, o = {}) {
    if (track(g, x, y)) return;
    if (r <= 0.2) return;
    g.save(); g.globalAlpha *= o.alpha ?? 1; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (strokeColor) { g.strokeStyle = strokeColor; g.lineWidth = Math.min(w, Math.max(1.5, r * 0.6)); if (o.dash) g.setLineDash(o.dash); g.stroke(); }
    g.restore();
  }
  function arc(g, x, y, r, a0, a1, w, color, o = {}) {
    if (g.__probe || r <= 0.2 || a1 <= a0) return;
    g.save(); g.globalAlpha *= o.alpha ?? 1; g.strokeStyle = color; g.lineWidth = w; g.lineCap = o.cap ?? 'round'; if (o.dash) g.setLineDash(o.dash);
    g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.restore();
  }
  // an arrow with a filled head; len under 6 px draws nothing
  function arrow(g, x0, y0, x1, y1, w = W.line, color = C.amber, o = {}) {
    if (g.__probe) return;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); if (len < 6) return;
    const ux = dx / len, uy = dy / len, hl = Math.min(o.head ?? w * 3.2, len * 0.7), hw = hl * 0.62;
    g.save(); g.globalAlpha *= o.alpha ?? 1; g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - ux * hl * 0.8, y1 - uy * hl * 0.8); g.stroke();
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - ux * hl - uy * hw, y1 - uy * hl + ux * hw); g.lineTo(x1 - ux * hl + uy * hw, y1 - uy * hl - ux * hw); g.closePath(); g.fill();
    g.restore();
  }
  // ---- labels: mono, uppercase, on an ink box; an optional value line in amber under the name
  const LPX = 34, LH = 54;
  const labelSize = (L) => {
    const w1 = monoWidth(L.text, LPX, 'label') + 24, w2 = L.value ? monoWidth(L.value, LPX, 'label') + 24 : 0;
    return [Math.max(w1, w2), L.value ? LH * 2 - 6 : LH];
  };
  function drawLabel(g, L, x, y, f) {
    // (x, y) = top-left of the label block; it pops in from 8 px along its leader with a small overshoot
    const [w, h] = labelSize(L), df = f - L.f0, u = pop(df, 0.55, 3.4);
    if (u <= 0.01) return null;
    const moving = df < 9;
    g.save();
    if (moving) { const cx = x + w / 2, cy = y + h / 2, s = 0.82 + 0.18 * u; g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); }
    const pm = g.__moving; if (moving) g.__moving = true;
    drawMono(g, L.text, x, y, { px: LPX, kind: 'label', padX: 12, padY: 6, color: L.color ?? C.paper });
    if (L.value) drawMono(g, L.value, x, y + LH - 6, { px: LPX, kind: 'label', padX: 12, padY: 6, color: L.valueColor ?? C.amber });
    g.__moving = pm; g.restore();
    return [x, y, w, h];
  }
  const overlap = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
  const SIDES = { right: [1, 0], left: [-1, 0], above: [0, -1], below: [0, 1], ne: [0.72, -0.72], nw: [-0.72, -0.72], se: [0.72, 0.72], sw: [-0.72, 0.72] };
  // where a label block of size [w, h] goes for an anchor [x, y, r]: the first side (in order of preference)
  // that stays inside the text zone and clear of the rectangles in `avoid`; returns { x, y, side }
  function place(anchor, size, o = {}) {
    const [ax, ay, ar = 0] = anchor, [w, h] = size, gap = o.gap ?? 22;
    const b = o.bounds ?? [STAGE.tx0, STAGE.y0, STAGE.tx1 - STAGE.tx0, STAGE.y1 - STAGE.y0];
    const order = o.prefer ?? ['right', 'left', 'above', 'below', 'ne', 'nw', 'se', 'sw'];
    let best = null;
    order.forEach((side, i) => {
      const [sx, sy] = SIDES[side], d = ar + gap;
      let x = ax + sx * d + (sx > 0.5 ? 0 : sx < -0.5 ? -w : sx > 0 ? 0 : sx < 0 ? -w : -w / 2);
      let y = ay + sy * d + (sy > 0.5 ? 0 : sy < -0.5 ? -h : sy > 0 ? 0 : sy < 0 ? -h : -h / 2);
      const x0 = x, y0 = y;
      x = clamp(x, b[0], b[0] + b[2] - w); y = clamp(y, b[1], b[1] + b[3] - h);
      const r = [x, y, w, h];
      let cost = i * 40 + (Math.abs(x - x0) + Math.abs(y - y0)) * 3;
      for (const a of o.avoid ?? []) cost += overlap(r, a) * 0.6;
      // the block must not sit on its own anchor
      cost += overlap(r, [ax - ar, ay - ar, 2 * ar, 2 * ar]) * 0.4;
      if (!best || cost < best.cost) best = { x, y, side, cost, dx: x - ax, dy: y - ay };
    });
    return best;
  }
  // a set of labels for one shot. add({ id, text, value, f0, fu, anchor: (f) => [x, y, r], prefer, color, leader })
  // layout() fixes each label's side once (at the frame it appears, against the labels already up), so a label
  // never jumps; while its anchor moves it follows with the same offset, clamped into the text zone.
  function Labels(o = {}) {
    const list = [];
    const api = {
      list,
      add(L) { list.push({ leader: true, ...L }); return api; },
      layout(obstacles = () => []) {
        list.sort((a, b) => a.f0 - b.f0);
        for (const L of list) {
          const fq = L.f0 + (L.settle ?? 10), an = L.anchor(fq), size = labelSize(L);
          const avoid = [...obstacles(fq)];
          for (const M of list) { if (M === L || M.off == null || M.f0 > L.f0 || (M.fu != null && M.fu <= L.f0)) continue; const a2 = M.anchor(fq), s2 = labelSize(M); avoid.push([a2[0] + M.off[0] - 6, a2[1] + M.off[1] - 6, s2[0] + 12, s2[1] + 12]); }
          const p = place(an, size, { prefer: L.prefer, avoid, gap: L.gap, bounds: o.bounds });
          L.off = [p.dx, p.dy]; L.side = p.side; L.size = size;
        }
        return api;
      },
      rectAt(L, f) {
        const an = L.anchor(f), b = o.bounds ?? [STAGE.tx0, STAGE.y0, STAGE.tx1 - STAGE.tx0, STAGE.y1 - STAGE.y0];
        return [clamp(an[0] + L.off[0], b[0], b[0] + b[2] - L.size[0]), clamp(an[1] + L.off[1], b[1], b[1] + b[3] - L.size[1]), L.size[0], L.size[1]];
      },
      on: (L, f) => f >= L.f0 && !(L.fu != null && f >= L.fu),
      draw(g, f) {
        for (const L of list) {
          if (!api.on(L, f) || !L.off) continue;
          const r = api.rectAt(L, f), an = L.anchor(f);
          if (L.leader && !g.__probe) {
            // a short leader from the anchor's edge to the nearest point of the block
            const px = clamp(an[0], r[0], r[0] + r[2]), py = clamp(an[1], r[1], r[1] + r[3]);
            const d = Math.hypot(px - an[0], py - an[1]), ar = an[2] ?? 0;
            if (d > ar + 12) { const ux = (px - an[0]) / d, uy = (py - an[1]) / d, u = clamp01((f - L.f0) / 5); stroke(g, [[an[0] + ux * (ar + 5), an[1] + uy * (ar + 5)], [lerp(an[0] + ux * (ar + 5), px, u), lerp(an[1] + uy * (ar + 5), py, u)]], W.hair, L.leaderColor ?? C.muted, { cap: 'butt' }); }
          }
          drawLabel(g, L, r[0], r[1], f);
        }
      },
      rects: (f) => list.filter((L) => api.on(L, f) && L.off).map((L) => api.rectAt(L, f)),
      cues: () => list.filter((L) => L.cue !== false).map((L) => ({ frame: L.f0, type: 'chip_in', sfx: 'tick', note: `label "${L.text}"`, pri: 34 })),
    };
    return api;
  }
  // a camera made of keys: each key eases in (design-system "move") over `frames`; zoom moves on a log scale
  // so a pull-back reads as one continuous move. keys: [{ f, frames, x, y, z }] (any of x, y, z)
  function camAt(keys, f, base) {
    let c = { ...base };
    for (const q of keys) { const u = k(f, q.f, q.frames ?? 30, move); if (u <= 0) continue; c = { x: lerp(c.x, q.x ?? c.x, u), y: lerp(c.y, q.y ?? c.y, u), z: elerp(c.z, q.z ?? c.z, u) }; }
    return c;
  }
  // a photo inside a circle (the "lens"): the asset's focus box fills the circle; an amber ring around it
  function lens(g, P, x, y, r, o = {}) {
    if (track(g, x, y)) return;
    if (x + r < 0 || x - r > E.WID || y + r < 0 || y - r > E.HEI) return;       // out of frame: nothing is drawn, no credit is owed
    if (r < 6) { E.dot(g, x, y, Math.max(2, r), C.amber); return; }
    g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = C.ink; g.fill(); g.clip();
    const cam = E.frameCam(P, o.focus ?? P.focus, x, y, o.fill ?? 0.95, 1, r * 2, r * 2, false);
    const s = Math.max(cam.s, (2 * r) / P.w, (2 * r) / P.h) * (1 + (o.push ?? 0));
    // keep the image over the whole circle (never an ink edge inside the lens)
    let cx = cam.x, cy = cam.y;
    const left = cx - cam.ax * P.w * s, top = cy - cam.ay * P.h * s;
    cx += -Math.max(0, left - (x - r)) + Math.max(0, x + r - (left + P.w * s));
    cy += -Math.max(0, top - (y - r)) + Math.max(0, y + r - (top + P.h * s));
    E.photo(g, P, { ...cam, x: cx, y: cy, s });
    g.restore();
    E.ring(g, x, y, r, o.ringW ?? 6, 1, null, o.ringColor ?? C.amber);
  }
  const fmtNum = (v) => Math.round(v).toLocaleString('en-US');
  return { STAGE, W, col, pop, settle, stroke, poly, disc, arc, arrow, Labels, labelSize, drawLabel, place, camAt, lens, fmtNum, LPX, LH };
})();
