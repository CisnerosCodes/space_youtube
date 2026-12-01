// orbit.js: bodies and craft that move the way gravity moves them. The paths are computed (two-body
// motion, Kepler timing), never drawn by hand, so cause is visibly followed by effect: a faster shot lands
// farther, a craft that passes behind a moving planet leaves faster, a transfer arrives where the planet
// will be. One continuous camera; the craft (or the cannonball) is the persistent amber dot.
//
// spec: { mode: 'cannon' | 'flyby' | 'transfer', camera: [{ at, zoom, center: 'planet' | 'cannon' | 'ball' |
//           [wx, wy], screen: [sx, sy], frames }], labels: [{ text, value, at, until, on: 'planet' | 'ball' |
//           'cannon' | 'mountain' | 'landing0' | 'sun' | 'inner' | 'outer' | [wx, wy], prefer: [sides] }],
//         number: NumberBlock spec (a giant number from the narration), arrow: false (hide the speed arrow),
//         lens: { image, at, until, r, pos: [sx, sy] } (a real photo in a lens, tied to the craft) }
// World units are pixels at zoom 1, origin at the main body's centre, y down.
//   cannon:   planet: { label, r }, mountain: { h, at }, cannon: { at }, period (frames of one orbit),
//             shots: [{ at, speed (1 = the speed of a circular orbit at the muzzle; under 1 lands) }],
//             fall: { at, until } (the pull toward the centre and the straight line the ball would take),
//             become: { at, glyph: 'station' } (the ball becomes a craft)
//   flyby:    planet: { label, r }, closest_at (the word of the closest approach), rate (sim frames per frame);
//             the craft passes behind the moving planet and leaves faster (a gravity assist)
//   transfer: sun: { label, r }, inner: { label, r, orbit }, outer: { label, r, orbit }, depart, arrive
E.SHOTS.orbit = (spec, b) => {
  const { A, Ao, C, L, FPS, k, lerp, elerp, enter, move, clamp, clamp01, sp, IMG, track, dot, ring, NF } = E;
  const H = E.H, ST = H.STAGE;
  const mode = spec.mode ?? 'cannon';
  const hasChip = !!b.spec.chip || !!b.spec.next;
  const num = spec.number ? NumberBlock({ exit_at: null, ...spec.number }, b, { top: hasChip ? L.giantTopChip : L.giantTop, maxSize: 240 }) : null;
  const defAt = b.i === 0 ? 0 : b.T0 + Math.round(b.tr.N * 0.5);
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the world of each mode
  // every mode gives: bodies(f) -> [{ id, x, y, r, fill, stroke, label }], craft(f) -> { x, y, vx, vy, on }
  // (world units and units per frame), trails(f) -> [{ pts, color, w, dash }], extra(g, f, S, z) for mode art
  let world;
  if (mode === 'cannon') {
    const R = spec.planet?.r ?? 250, hM = spec.mountain?.h ?? 70, period = spec.period ?? 170;
    const r0 = R + hM + 16;                                   // the muzzle's distance from the centre
    const vC = (TAU * r0) / period, GM = vC * vC * r0;        // circular speed at the muzzle, and the pull that gives it
    const mAt = Ao(spec.mountain?.at, defAt), cAt = Ao(spec.cannon?.at, mAt + 6);
    const phi0 = Math.atan2(14, r0);                         // the muzzle's angle from the top of the planet
    const shots = (spec.shots ?? []).map((s, i) => {
      const f0 = A(s.at), v = (s.speed ?? 1) * vC;
      // integrate the flight (RK4, quarter-frame steps) until it meets the ground or closes its orbit
      const pts = []; let x = 14, y = -r0, vx = v, vy = 0, landed = null;
      const acc = (px, py) => { const d = Math.hypot(px, py); return [(-GM * px) / d ** 3, (-GM * py) / d ** 3]; };
      const a = 1 / (2 / r0 - (v * v) / GM), closed = a > 0 && s.speed >= 1 - 1e-6;
      const T = closed ? TAU * Math.sqrt((a * a * a) / GM) : 1e9, maxF = Math.min(closed ? Math.ceil(T) + 2 : 900, 1400), hh = 0.25;
      for (let i2 = 0; i2 <= maxF / hh; i2++) {
        if (i2 % 4 === 0) pts.push([x, y, vx, vy]);
        const k1 = acc(x, y), k2 = acc(x + vx * hh / 2, y + vy * hh / 2), k3 = k2, k4 = acc(x + vx * hh, y + vy * hh);
        const ax = (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6, ay = (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6;
        x += vx * hh + 0.5 * ax * hh * hh; y += vy * hh + 0.5 * ay * hh * hh; vx += ax * hh; vy += ay * hh;
        if (Math.hypot(x, y) <= R + 2) { const d = Math.hypot(x, y); pts.push([(x / d) * (R + 2), (y / d) * (R + 2), 0, 0]); landed = pts.length - 1; break; }
      }
      // the angle travelled around the centre so far (unwrapped), for the camera that rides with the ball
      { let acc2 = 0; pts[0][4] = 0; for (let q = 1; q < pts.length; q++) { let da = Math.atan2(pts[q][0], -pts[q][1]) - Math.atan2(pts[q - 1][0], -pts[q - 1][1]); if (da < -Math.PI) da += TAU; if (da > Math.PI) da -= TAU; acc2 += da; pts[q][4] = acc2; } }
      const exact = Math.abs((s.speed ?? 1) - 1) < 1e-6;      // the circular orbit is drawn exactly (no drift)
      const at = (df) => {
        if (df <= 0) return pts[0];
        if (exact) { const th = -Math.PI / 2 + phi0 + (vC / r0) * df, rr = Math.hypot(14, r0); return [rr * Math.cos(th), rr * Math.sin(th), -vC * Math.sin(th), vC * Math.cos(th), (vC / r0) * df]; }
        let t = df, turns = 0; if (closed && landed == null) { turns = Math.floor(df / T); t = df % T; }
        const i0 = Math.min(pts.length - 1, Math.floor(t)), i1 = Math.min(pts.length - 1, i0 + 1), u = t - Math.floor(t);
        const o = [0, 1, 2, 3, 4].map((q) => lerp(pts[i0][q], pts[i1][q], u)); o[4] += turns * TAU; return o;
      };
      return { ...s, i, f0, pts, at, landed, landF: landed != null ? f0 + landed : null, closed, T: exact ? period : T, exact };
    });
    const fallAt = spec.fall ? A(spec.fall.at) : null, fallTo = Ao(spec.fall?.until, null);
    const cur = (f) => { let c = null; for (const s of shots) if (f >= s.f0) c = s; return c; };
    world = {
      R, shots, cannonPt: [0, -r0 - 4], mountainPt: [0, -R - hM * 0.5], vRef: vC,
      bodies: () => [{ id: 'planet', x: 0, y: 0, r: R, fill: C.fill, stroke: C.amber, label: spec.planet?.label }],
      craft: (f) => { const s = cur(f); if (!s) return { x: 14, y: -r0, vx: 0, vy: 0, on: false, phi: phi0 }; const p = s.at(f - s.f0), fl = s.landF != null && f >= s.landF; return { x: p[0], y: p[1], vx: fl ? 0 : p[2], vy: fl ? 0 : p[3], on: true, landed: fl, shot: s, phi: phi0 + (p[4] ?? 0) }; },
      trails: (f) => shots.filter((s) => f >= s.f0).map((s) => {
        const df = f - s.f0, n = Math.min(s.exact ? Math.ceil(s.T) + 1 : s.pts.length - 1, Math.floor(df)), pts = [];
        const stepN = s.exact ? 2 : 1;
        for (let q = 0; q <= n; q += stepN) { const p = s.at(q); pts.push([p[0], p[1]]); }
        if (!(s.landF != null && f >= s.landF) && df < (s.exact || s.closed ? s.T + 1 : 1e9)) { const p = s.at(df); pts.push([p[0], p[1]]); } else if (s.exact || (s.closed && s.landF == null)) pts.push(pts[0]);
        const live = s === cur(f);
        return { pts, color: s.closed && s.landF == null ? C.amber : live ? C.paper : C.muted, w: live ? H.W.hero : H.W.line, dash: null };
      }).concat((() => {
        // the newest stretch of the live path, heavier, so the eye follows the ball
        const s = cur(f); if (!s || (s.landF != null && f >= s.landF)) return [];
        const df = f - s.f0, pts = []; for (let q = Math.max(0, df - 26); q < df; q += 2) { const p = s.at(q); pts.push([p[0], p[1]]); } const p = s.at(df); pts.push([p[0], p[1]]);
        return pts.length > 1 ? [{ pts, color: C.paper, w: 13 }] : [];
      })()),
      extra(g, f, S, z) {
        // the mountain (drawn with the planet's fill so it reads as part of it) and the cannon on its top
        const um = H.settle(f - mAt, 0.6, 2.6);
        if (um > 0.01) {
          const hw = hM * 0.8, ang = Math.asin(Math.min(0.99, hw / R)), by = -R * Math.cos(ang) + 3;
          const apex = S(0, -R - hM * um), l = S(-hw, by), r = S(hw, by);
          H.poly(g, [l, apex, r], C.fill, null);
          H.stroke(g, [l, apex, r], H.W.hero, C.amber);
        }
        const uc = H.pop(f - cAt, 0.5, 3.2);
        if (uc > 0.01 && !g.__probe) {
          // recoil: the barrel kicks back on each shot and comes forward again
          let kick = 0; for (const s of shots) { const d = f - s.f0; if (d >= 0 && d < 14) kick = Math.max(kick, (1 - d / 14) * (d < 2 ? d / 2 : 1)); }
          const base = S(0, -R - hM), zz = Math.max(1.25, Math.min(2.6, z * 1.3)) * uc;
          g.save(); g.translate(base[0], base[1]); g.rotate(CAM.rot ?? 0); g.scale(zz, zz);
          g.fillStyle = C.paper; g.strokeStyle = C.ink; g.lineWidth = 3;
          g.save(); g.translate(-kick * 9, 0); g.beginPath(); g.rect(-16, -30, 46, 14); g.fill(); g.stroke(); g.beginPath(); g.rect(26, -32, 6, 18); g.fill(); g.stroke(); g.restore();
          g.fillStyle = C.amber; g.beginPath(); g.arc(-2 - kick * 5, -11, 11, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = C.ink; g.beginPath(); g.arc(-2 - kick * 5, -11, 3.5, 0, TAU); g.fill();
          g.restore();
          // the muzzle ring: a flat ring that opens and thins (no flash)
          for (const s of shots) { const d = f - s.f0; if (d >= 0 && d < 10) { const cr = Math.cos(CAM.rot ?? 0), sr = Math.sin(CAM.rot ?? 0), mx = 44 * zz, my = -23 * zz; ring(g, base[0] + mx * cr - my * sr, base[1] + mx * sr + my * cr, (6 + 26 * enter(d / 10)) * zz, Math.max(1.5, 6 * (1 - d / 10)), 1, null, C.paper); } }
        }
        // where each shot met the ground: a ring that opens once, then a small mark that stays
        for (const s of shots) if (s.landF != null && f >= s.landF) {
          const p = s.pts[s.landed], q = S(p[0], p[1]), d = f - s.landF;
          if (d < 14) ring(g, q[0], q[1], 10 + 44 * enter(d / 14), Math.max(1.5, 6 * (1 - d / 14)), 1, null, C.paper);
          dot(g, q[0], q[1], 7, s === cur(f) ? C.amber : C.muted);
        }
        // the fall: the straight line the ball would take with no gravity, and the pull that bends it
        if (fallAt != null && f >= fallAt && !(fallTo != null && f >= fallTo)) {
          const c = world.craft(f); if (c.on && !c.landed) {
            const u = clamp01((f - fallAt) / 8), sv = Math.hypot(c.vx, c.vy) || 1, q = S(c.x, c.y), d = Math.hypot(c.x, c.y) || 1;
            const tv = SV(c.vx / sv, c.vy / sv), dn = SV(-c.x / d, -c.y / d);
            H.stroke(g, [q, [q[0] + tv[0] * 230 * u, q[1] + tv[1] * 230 * u]], H.W.thin, C.muted, { dash: [12, 12], cap: 'butt' });
            H.arrow(g, q[0] + dn[0] * 22, q[1] + dn[1] * 22, q[0] + dn[0] * 112 * u, q[1] + dn[1] * 112 * u, H.W.line, C.second);
          }
        }
      },
      anchor(on, f, S) {
        if (on === 'cannon') return [...S(0, -r0 - 6), 26];
        if (on === 'mountain') return [...S(-hM * 0.4, -R - hM * 0.45), 8];
        const m = /^landing(\d+)$/.exec(on); if (m && shots[+m[1]]?.landed != null) { const p = shots[+m[1]].pts[shots[+m[1]].landed]; return [...S(p[0], p[1]), 12]; }
        return null;
      },
      cues: () => [
        ...shots.map((s, i) => ({ frame: s.f0, type: 'impact', note: `the cannon fires (shot ${i + 1}, ${s.speed ?? 1} of orbital speed)`, pri: 56 })),
        ...shots.filter((s) => s.landF != null).map((s, i) => ({ frame: s.landF, type: 'chip_in', sfx: 'tick', note: `shot ${i + 1} lands`, pri: 40 })),
        ...(fallAt != null ? [{ frame: fallAt, type: 'chip_in', sfx: 'tick', note: 'the pull toward the centre shows', pri: 36 }] : []),
      ],
    };
  } else if (mode === 'flyby') {
    // a planet moving along its orbit and a craft that passes it; computed in the Sun's frame (the planet
    // keeps a steady velocity over this short stretch), so the craft's speed really changes
    // the craft passes behind the planet (on its trailing side) and leaves about 1.9 times faster: a gravity assist
    const R = spec.planet?.r ?? 34, GM = 3000;
    const P0 = [300, -40], V = [-2.8, 0], c0 = [60, 312], cv = [1.2, -3.2];
    const N = 420, pts = []; let x = c0[0], y = c0[1], vx = cv[0], vy = cv[1], minD = 1e9, tMin = 0;
    for (let i = 0; i <= N * 10; i++) {
      const t = i / 10, dx = x - (P0[0] + V[0] * t), dy = y - (P0[1] + V[1] * t), d = Math.hypot(dx, dy);
      if (i % 10 === 0) pts.push([x, y, vx, vy]);
      if (d < minD) { minD = d; tMin = t; }
      vx += ((-GM * dx) / d ** 3) * 0.1; vy += ((-GM * dy) / d ** 3) * 0.1; x += vx * 0.1; y += vy * 0.1;
    }
    const rate = spec.rate ?? 0.7, fC = A(spec.closest_at ?? b.spec.start);
    const T = (f) => (f - fC) * rate + tMin;
    const at = (t) => { if (t <= 0) return [c0[0] + cv[0] * t, c0[1] + cv[1] * t, cv[0], cv[1]]; const i0 = Math.min(N - 1, Math.floor(t)), u = Math.min(1, t - i0); return [0, 1, 2, 3].map((q) => lerp(pts[i0][q], pts[i0 + 1][q], u)); };
    const fStart = Math.max(b.T0, Math.ceil(fC - (tMin + 60) / rate));
    world = {
      R, vRef: Math.hypot(cv[0], cv[1]) * rate, closestF: fC,
      bodies: (f) => { const t = T(f); return [{ id: 'planet', x: P0[0] + V[0] * t, y: P0[1] + V[1] * t, r: R, fill: C.fill, stroke: C.second, label: spec.planet?.label, vx: V[0] * rate, vy: V[1] * rate }]; },
      craft: (f) => { const p = at(T(f)); return { x: p[0], y: p[1], vx: p[2] * rate, vy: p[3] * rate, on: f >= fStart }; },
      trails: (f) => {
        const t1 = T(f), t0 = T(fStart), pre = [], post = [];
        for (let t = t0; t < Math.min(t1, tMin); t += 2) { const p = at(t); pre.push([p[0], p[1]]); }
        const pm = at(Math.min(t1, tMin)); pre.push([pm[0], pm[1]]);
        if (t1 > tMin) { for (let t = tMin; t < t1; t += 2) { const p = at(t); post.push([p[0], p[1]]); } const p = at(t1); post.push([p[0], p[1]]); }
        return [{ pts: pre, color: C.paper, w: H.W.line }, ...(post.length > 1 ? [{ pts: post, color: C.amber, w: H.W.hero }] : [])];
      },
      extra(g, f, S) {
        // the planet's own path (dashed, the way it is going) and its speed arrow, so the trade is visible
        const t = T(f), p = [P0[0] + V[0] * t, P0[1] + V[1] * t], a = S(p[0] + 700, p[1]), z2 = S(p[0] - 700, p[1]);
        H.stroke(g, [a, z2], H.W.hair, C.muted, { dash: [10, 14], cap: 'butt' });
        const q = S(p[0], p[1]); H.arrow(g, q[0] - (R + 14), q[1], q[0] - (R + 14) - 70, q[1], H.W.thin, C.second);
      },
      anchor: () => null,
      cues: () => [{ frame: fC, type: 'scene_move', note: 'closest approach: the path bends', pri: 58 }],
    };
  } else {
    // transfer: two circular orbits and a craft on the half ellipse between them (Hohmann), on Kepler timing
    const r1 = spec.inner?.orbit ?? 170, r2 = spec.outer?.orbit ?? 310, fD = A(spec.depart), fA = A(spec.arrive);
    const a = (r1 + r2) / 2, e = (r2 - r1) / (r2 + r1), Tt = Math.max(20, fA - fD), GM = (Math.PI * Math.PI * a * a * a) / (Tt * Tt);
    const w1 = Math.sqrt(GM / r1 ** 3), w2 = Math.sqrt(GM / r2 ** 3), th0 = ((spec.depart_deg ?? 200) * Math.PI) / 180;
    // angles run counterclockwise on screen (y down, so the sign is flipped when drawing)
    const P = (r, th) => [r * Math.cos(th), -r * Math.sin(th)];
    const inner = (f) => th0 + w1 * (f - fD), outer = (f) => th0 + Math.PI + w2 * (f - fA);
    const ell = (f) => {
      // Kepler's equation for the mean anomaly M = pi * (f - fD) / Tt, perihelion at th0
      const M = Math.PI * clamp01((f - fD) / Tt); let Ea = M; for (let i = 0; i < 12; i++) Ea -= (Ea - e * Math.sin(Ea) - M) / (1 - e * Math.cos(Ea));
      const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(Ea / 2), Math.sqrt(1 - e) * Math.cos(Ea / 2)), r = a * (1 - e * Math.cos(Ea));
      return P(r, th0 + nu);
    };
    const pos = (f) => (f <= fD ? P(r1, inner(f)) : f >= fA ? P(r2, outer(f)) : ell(f));
    world = {
      R: spec.sun?.r ?? 44, vRef: w1 * r1, fD, fA,
      bodies: (f) => [
        { id: 'sun', x: 0, y: 0, r: spec.sun?.r ?? 44, fill: C.amber, stroke: null, label: spec.sun?.label },
        { id: 'inner', x: P(r1, inner(f))[0], y: P(r1, inner(f))[1], r: spec.inner?.r ?? 17, fill: C.fill, stroke: C.second, label: spec.inner?.label },
        { id: 'outer', x: P(r2, outer(f))[0], y: P(r2, outer(f))[1], r: spec.outer?.r ?? 14, fill: C.fill, stroke: C.second, label: spec.outer?.label },
      ],
      craft: (f) => { const p = pos(f), q = pos(f + 0.5), o = pos(f - 0.5); return { x: p[0], y: p[1], vx: q[0] - o[0], vy: q[1] - o[1], on: f >= fD - 1 && f <= fA + 2 }; },
      trails: (f) => { if (f <= fD) return []; const pts = []; for (let q = fD; q < Math.min(f, fA); q += 1) pts.push(ell(q)); pts.push(ell(Math.min(f, fA))); return [{ pts, color: C.amber, w: H.W.hero }]; },
      extra(g, f, S, z) {
        // the two orbits, drawing in as the beat opens
        const u = k(f, defAt, 20, enter), c = S(0, 0);
        H.arc(g, c[0], c[1], r1 * z, -Math.PI / 2, -Math.PI / 2 + TAU * u, H.W.thin, C.muted);
        H.arc(g, c[0], c[1], r2 * z, -Math.PI / 2, -Math.PI / 2 + TAU * k(f, defAt + 6, 20, enter), H.W.thin, C.muted);
      },
      under: true,
      anchor: () => null,
      cues: () => [{ frame: fD, type: 'impact', note: 'the craft departs', pri: 56 }, { frame: fA, type: 'impact', note: 'the craft arrives where the planet is', pri: 58 }],
    };
  }

  // ---------------------------------------------------------------- camera
  const camKeys = (spec.camera ?? []).map((c) => ({ ...c, f: Ao(c.at, defAt), frames: c.frames ?? 30 }));
  const base = { x: 0, y: mode === 'flyby' ? -40 : 0, z: 1, sx: ST.cx, sy: ST.cy + (mode === 'cannon' ? 30 : 0), rot: 0 };
  const centerOfKey = (c, f) => {
    if (Array.isArray(c.center)) return c.center;
    if (c.center === 'ball' || c.center === 'craft') { const q = world.craft(f); return [q.x, q.y]; }
    if (c.center === 'cannon') return world.cannonPt ?? [0, 0];
    if (c.center === 'planet' || c.center === 'sun') { const bd = world.bodies(f)[0]; return [bd.x, bd.y]; }
    return null;
  };
  function cam(f) {
    let c = { ...base };
    for (const q of camKeys) {
      // a key at or before the beat's first frame is where the camera starts (no move)
      const u = q.f <= b.T0 + 1 ? 1 : k(f, q.f, q.frames, move); if (u <= 0) continue;
      const ctr = centerOfKey(q, f) ?? [c.x, c.y], sc = q.screen ?? [c.sx, c.sy];
      // roll: the camera rides with the ball, "down" always toward the centre, so the ground curves away under it
      const rot = q.roll ? -(world.craft(f).phi ?? 0) : TAU * Math.round(c.rot / TAU);
      c = { x: lerp(c.x, ctr[0], u), y: lerp(c.y, ctr[1], u), z: elerp(c.z, q.zoom ?? c.z, u), sx: lerp(c.sx, sc[0], u), sy: lerp(c.sy, sc[1], u), rot: lerp(c.rot, rot, u) };
    }
    // one continuous camera: a slow push runs under the keys, so the frame never stands still
    c.z *= 1 + (spec.drift ?? 0.05) * clamp01((f - b.T0) / Math.max(1, b.end - b.T0));
    return c;
  }
  // ---------------------------------------------------------------- become, lens, labels
  const becomeAt = spec.become ? A(spec.become.at) : null;
  const LN = spec.lens ? { ...spec.lens, P: IMG[spec.lens.image], f0: A(spec.lens.at), fu: Ao(spec.lens.until, null), r: spec.lens.r ?? 210, pos: spec.lens.pos ?? (E.LONG ? [1500, 430] : [720, 880]) } : null;
  const lensR = (f) => (!LN || f < LN.f0 ? 0 : LN.r * H.pop(f - LN.f0, 0.6, 2.4) * (LN.fu != null ? 1 - k(f, LN.fu, 8, move) : 1));
  const lensC = (f) => { const u = clamp01(H.pop(f - LN.f0, 0.7, 2.2)), q = screenCraft(f); return [lerp(q[0], LN.pos[0], u), lerp(q[1], LN.pos[1], u)]; };
  let CAM = base;
  const S = (wx, wy) => { const dx = (wx - CAM.x) * CAM.z, dy = (wy - CAM.y) * CAM.z, r = CAM.rot ?? 0; if (!r) return [CAM.sx + dx, CAM.sy + dy]; const cr = Math.cos(r), sr = Math.sin(r); return [CAM.sx + dx * cr - dy * sr, CAM.sy + dx * sr + dy * cr]; };
  const SV = (vx, vy) => { const r = CAM.rot ?? 0, cr = Math.cos(r), sr = Math.sin(r); return [vx * cr - vy * sr, vx * sr + vy * cr]; };   // a world direction on screen
  const screenCraft = (f) => { const c0 = CAM; CAM = cam(f); const q = world.craft(f), p = S(q.x, q.y); CAM = c0; return p; };
  const labels = H.Labels();
  for (const l of spec.labels ?? []) {
    labels.add({ text: l.text, value: l.value ?? null, f0: Ao(l.at, defAt + 8), fu: Ao(l.until, null), prefer: l.prefer, color: l.color ? H.col(l.color) : undefined,
      anchor: (f) => {
        const c0 = CAM; CAM = cam(f);
        let out;
        if (Array.isArray(l.on)) out = [...S(l.on[0], l.on[1]), 6];
        else if (l.on === 'ball' || l.on === 'craft') { const q = world.craft(f); out = [...S(q.x, q.y), 22]; }
        else { const bd = world.bodies(f).find((x) => x.id === l.on); out = bd ? [...S(bd.x, bd.y), bd.r * CAM.z + 4] : world.anchor(l.on, f, S); }
        CAM = c0;
        return out ?? [ST.cx, ST.cy, 0];
      } });
  }
  // body names given on the bodies themselves ("planet": { "label": "EARTH" }) sit inside a big body, beside a small one
  const autoNames = [];
  function layout() {
    num?.layout?.();
    const f1 = defAt + 14;
    CAM = cam(f1);
    for (const bd of world.bodies(f1)) {
      if (!bd.label) continue;
      if (bd.r * CAM.z >= 90) autoNames.push(bd.id);
      else labels.add({ text: bd.label, f0: defAt + 6, leader: false, gap: 10, prefer: ['below', 'above', 'right', 'left'], anchor: (f) => { const c0 = CAM; CAM = cam(f); const q = world.bodies(f).find((x) => x.id === bd.id), o = [...S(q.x, q.y), q.r * CAM.z + 2]; CAM = c0; return o; } });
    }
    labels.layout((f) => [...(num && num.on(f) ? [num.rect()] : []), ...(LN && lensR(f) > 20 ? [[LN.pos[0] - LN.r, LN.pos[1] - LN.r, 2 * LN.r, 2 * LN.r]] : [])]);
  }
  // a small generic station (a truss, two pairs of panels, a module): an icon, not a portrait of a real craft
  function station(g, x, y, ang, s) {
    if (g.__probe) return;
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
    g.strokeStyle = C.paper; g.lineWidth = 5; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-36, 0); g.lineTo(36, 0); g.stroke();
    g.fillStyle = C.amber; for (const px of [-40, -24, 16, 32]) { g.fillRect(px, -24, 9, 19); g.fillRect(px, 5, 9, 19); }
    g.fillStyle = C.paper; g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.rect(-6, -15, 12, 30); g.fill(); g.stroke();
    g.restore();
  }
  function draw(g, f) {
    CAM = cam(f);
    const z = CAM.z, bodies = world.bodies(f), c = world.craft(f);
    if (world.under) world.extra(g, f, S, z);
    for (const bd of bodies) {
      const q = S(bd.x, bd.y), u = b.i === 0 ? 1 : H.settle(f - defAt, 0.62, 2.6);
      H.disc(g, q[0], q[1], bd.r * z * u, bd.fill, bd.stroke, H.W.hero);
      if (bd.id === 'planet' && bd.r * z * u > 60 && spec.globe !== false && !g.__probe) {
        // a turning globe: meridians sweep across the disc (flat lines, no shading), so the planet is alive
        const rr = bd.r * z * u - 5, ph = f * 0.011, colG = E.tint(C.series, 0.44);
        g.save(); g.translate(q[0], q[1]); g.rotate(CAM.rot ?? 0); g.strokeStyle = colG; g.lineWidth = 3.5; g.lineCap = 'butt';
        for (let i = 0; i < 6; i++) { const lam = ph + (i * Math.PI) / 3, sx2 = Math.sin(lam); if (Math.cos(lam) < 0.04) continue; g.beginPath(); g.ellipse(0, 0, Math.max(0.5, Math.abs(sx2) * rr), rr, 0, sx2 > 0 ? -Math.PI / 2 : Math.PI / 2, sx2 > 0 ? Math.PI / 2 : (3 * Math.PI) / 2); g.stroke(); }
        for (const lat of [-0.5, 0, 0.5]) { const yy = lat * rr, hw = Math.sqrt(rr * rr - yy * yy); g.beginPath(); g.moveTo(-hw, yy); g.lineTo(hw, yy); g.stroke(); }
        g.restore();
        E.track(g, q[0] + rr * Math.sin(ph), q[1]);
      }
      if (autoNames.includes(bd.id) && u > 0.9 && !g.__probe) {
        // the name sits inside a big body, in the series tint (it is part of the drawing, not a tag)
        E.FONT.label(g, 34); g.fillStyle = E.tint(C.series, 0.62); g.textBaseline = 'middle';
        const tw = g.measureText(String(bd.label).toUpperCase()).width; const tx = E.clamp(q[0] - tw / 2, ST.tx0, ST.tx1 - tw), ty = E.clamp(q[1] + bd.r * z * 0.42, ST.y0 + 30, ST.y1 - 30);
        if (Math.hypot(tx + tw / 2 - q[0], ty - q[1]) < bd.r * z - 30) { g.fillText(String(bd.label).toUpperCase(), tx, ty); E.regText(g, tx, ty - 17, tw, 34, 'label'); }
      }
    }
    if (!world.under) world.extra(g, f, S, z);
    for (const t of world.trails(f)) H.stroke(g, t.pts.map((p) => S(p[0], p[1])), t.w, t.color, { dash: t.dash });
    if (c.on) {
      const q = S(c.x, c.y), v = Math.hypot(c.vx, c.vy);
      // the speed arrow: its length follows the speed (100 px at the reference speed)
      const vd = v > 1e-3 ? SV(c.vx / v, c.vy / v) : [1, 0];
      if (spec.arrow !== false && v > 1e-3 && !c.landed) { const len = clamp((v / world.vRef) * 100, 0, 260), au = clamp01((f - (c.shot?.f0 ?? defAt)) / 6); H.arrow(g, q[0] + vd[0] * 20, q[1] + vd[1] * 20, q[0] + vd[0] * (30 + len * au), q[1] + vd[1] * (30 + len * au), H.W.hero, C.amber, { head: 30 }); }
      const br = clamp(11 * Math.sqrt(z), 12, 20);
      if (becomeAt != null && f >= becomeAt) {
        const u = H.pop(f - becomeAt, 0.45, 3);
        ring(g, q[0], q[1], br + 60 * enter(clamp01((f - becomeAt) / 14)), Math.max(0.1, 6 * (1 - (f - becomeAt) / 14)), f - becomeAt < 14 ? 1 : 0);
        station(g, q[0], q[1], Math.atan2(vd[1], vd[0]), clamp(1.15 * Math.sqrt(z), 1, 1.8) * u);
        track(g, q[0], q[1]);
      } else if (!c.landed) { H.disc(g, q[0], q[1], br + 4, C.ink, null); dot(g, q[0], q[1], br, C.amber); }
    } else { const q = S(c.x, c.y); track(g, q[0], q[1]); }
    if (LN) {
      const r = lensR(f);
      if (r > 1) {
        const lc = lensC(f), q = S(c.x, c.y), d = Math.hypot(lc[0] - q[0], lc[1] - q[1]) || 1;
        // the tether: the lens shows what is inside the craft it is tied to
        if (d > r + 20) H.stroke(g, [[q[0] + ((lc[0] - q[0]) / d) * 22, q[1] + ((lc[1] - q[1]) / d) * 22], [lc[0] - ((lc[0] - q[0]) / d) * r, lc[1] - ((lc[1] - q[1]) / d) * r]], H.W.hair, C.paper, { cap: 'butt' });
        H.lens(g, LN.P, lc[0], lc[1], r, { fill: LN.fill ?? 0.9, push: 0.04 * clamp01((f - LN.f0) / 120) });
      }
    }
    labels.draw(g, f);
    num?.draw(g, f);
  }
  const bodyRects = (f) => { CAM = cam(f); return world.bodies(f).map((bd) => { const q = S(bd.x, bd.y), r = bd.r * CAM.z * (bd.r * CAM.z > 120 ? 0.62 : 1); return [q[0] - r, q[1] - r, 2 * r, 2 * r]; }); };
  const craftPt = (f) => screenCraft(f);
  return {
    layout, draw, drawsIn: true,
    dotIn: (f) => craftPt(Math.max(f, b.T0)), dotOut: (f) => craftPt(f), dot: (f) => (world.craft(f).on ? craftPt(f) : null), focus: (f) => craftPt(f),
    credit: (f) => [LN && lensR(f) >= 6 ? LN.P.credit : null, b.spec.source ? `Source: ${b.spec.source}` : null].filter(Boolean),
    subjects: (f) => [...bodyRects(f).filter((r) => r[2] < 150), ...labels.rects(f), ...(num && num.on(f) ? [num.rect()] : []), ...(LN && lensR(f) > 20 ? (() => { const lc = lensC(f), r = lensR(f); return [[lc[0] - r, lc[1] - r, 2 * r, 2 * r]]; })() : [])],
    anchors: (f) => {
      CAM = cam(f);
      const a = { ball: craftPt(f), craft: craftPt(f) };
      for (const bd of world.bodies(f)) { const q = S(bd.x, bd.y), r = bd.r * CAM.z; a[bd.id] = [q[0] - r, q[1] - r, 2 * r, 2 * r]; }
      a.subject = a.planet ?? a.sun;
      if (world.cannonPt) { a.cannon = S(world.cannonPt[0], world.cannonPt[1]); a.mountain = S(world.mountainPt[0], world.mountainPt[1]); }
      (world.shots ?? []).forEach((s, i) => { if (s.landed != null) a['landing' + i] = S(s.pts[s.landed][0], s.pts[s.landed][1]); });
      if (num) a.number = num.rect();
      if (LN) { const lc = lensC(f), r = Math.max(1, lensR(f)); a.lens = [lc[0] - r, lc[1] - r, 2 * r, 2 * r]; }
      return a;
    },
    cues: () => [
      ...(num ? num.cues() : []), ...world.cues(), ...labels.cues(),
      ...(becomeAt != null ? [{ frame: becomeAt, type: 'impact', note: 'the ball becomes the craft', pri: 54 }] : []),
      ...(LN ? [{ frame: LN.f0, type: 'scene_move', note: 'a photo lens opens from the craft', gain_db: -2, pri: 50 }] : []),
      ...camKeys.filter((q) => q.f > b.T0 + 1).map((q) => ({ frame: q.f, type: 'scene_move', note: 'the camera moves', gain_db: -3, pri: 33 })),
    ],
  };
};
