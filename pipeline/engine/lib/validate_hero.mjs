// validate_hero.mjs: checks for the hero diagram shots (orbit, scale, cutaway, gauge, graph). Every error
// names the field. Text on screen is also checked by the caller (filler labels, numbers without a source).
const pt = (v) => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x));
const COLORS = ['amber', 'paper', 'muted', 'series', 'second'];
const SIDES = ['right', 'left', 'above', 'below', 'ne', 'nw', 'se', 'sw'];
export const heroChecks = {
  orbit(q, sh, c) {
    const { err, isNum, isStr, isObj, assetRef, checkNumber } = c;
    const mode = sh.mode ?? 'cannon';
    if (!['cannon', 'flyby', 'transfer'].includes(mode)) { err(`${q}.mode`, 'must be "cannon" (shots from a mountain: why things stay in orbit), "flyby" (a gravity assist) or "transfer" (a craft between two orbits)'); return; }
    if (mode === 'cannon') {
      if (!Array.isArray(sh.shots) || !sh.shots.length) err(`${q}.shots`, 'a cannon needs its shots: [{ at, speed }] (speed 1 is the speed of a circular orbit; under 1 lands)');
      else sh.shots.forEach((s, i) => {
        if (s.at == null) err(`${q}.shots[${i}].at`, 'is required: the word the shot is fired on');
        if (!isNum(s.speed) || s.speed <= 0.2 || s.speed > 1.6) err(`${q}.shots[${i}].speed`, 'must be 0.2 to 1.6 (1 = orbital speed; 0.6 lands near, 0.85 far, 1 circles the planet)');
      });
      if (sh.planet?.r != null && (!isNum(sh.planet.r) || sh.planet.r < 120 || sh.planet.r > 340)) err(`${q}.planet.r`, 'must be 120 to 340 (pixels at zoom 1)');
      if (sh.mountain?.h != null && (!isNum(sh.mountain.h) || sh.mountain.h < 30 || sh.mountain.h > 140)) err(`${q}.mountain.h`, 'must be 30 to 140');
      if (sh.period != null && (!isNum(sh.period) || sh.period < 60 || sh.period > 600)) err(`${q}.period`, 'the frames one orbit takes: 60 to 600');
      if (sh.fall != null && (!isObj(sh.fall) || sh.fall.at == null)) err(`${q}.fall.at`, 'is required: the word the pull toward the centre shows on');
      if (sh.become != null && (!isObj(sh.become) || sh.become.at == null)) err(`${q}.become.at`, 'is required: the word the ball becomes the craft on');
      if (sh.become?.glyph != null && sh.become.glyph !== 'station') err(`${q}.become.glyph`, 'must be "station"');
    }
    if (mode === 'flyby') {
      if (sh.closest_at == null) err(`${q}.closest_at`, 'is required: the word of the closest approach (the path bends there)');
      if (sh.pass != null && sh.pass !== 'behind') err(`${q}.pass`, 'only "behind" is built (the craft passes behind the planet and gains speed); a pass ahead of the planet, which loses speed, is not available yet');
      if (sh.rate != null && (!isNum(sh.rate) || sh.rate < 0.3 || sh.rate > 2)) err(`${q}.rate`, 'must be 0.3 to 2');
    }
    if (mode === 'transfer') {
      if (sh.depart == null) err(`${q}.depart`, 'is required: the word the craft leaves the inner orbit on');
      if (sh.arrive == null) err(`${q}.arrive`, 'is required: the word it reaches the outer orbit on');
      for (const kk of ['inner', 'outer']) if (sh[kk]?.orbit != null && (!isNum(sh[kk].orbit) || sh[kk].orbit < 90 || sh[kk].orbit > 400)) err(`${q}.${kk}.orbit`, 'must be 90 to 400 (pixels at zoom 1)');
      if ((sh.inner?.orbit ?? 170) >= (sh.outer?.orbit ?? 310)) err(`${q}.outer.orbit`, 'the outer orbit must be larger than the inner one');
    }
    (sh.camera ?? []).forEach((k2, i) => {
      if (k2.zoom != null && (!isNum(k2.zoom) || k2.zoom < 0.4 || k2.zoom > 4)) err(`${q}.camera[${i}].zoom`, 'must be 0.4 to 4');
      if (k2.center != null && !pt(k2.center) && !['planet', 'sun', 'cannon', 'ball', 'craft'].includes(k2.center)) err(`${q}.camera[${i}].center`, 'must be "planet", "cannon", "ball" or [x, y] in world units');
      if (k2.screen != null && !pt(k2.screen)) err(`${q}.camera[${i}].screen`, 'must be [x, y] in screen pixels (where the center sits)');
      if (k2.roll != null && typeof k2.roll !== 'boolean') err(`${q}.camera[${i}].roll`, 'must be true or false (true: the camera rides with the ball, the ground curving away under it)');
      if (k2.roll && mode !== 'cannon') err(`${q}.camera[${i}].roll`, 'the rolling camera is for the cannon mode');
    });
    (sh.labels ?? []).forEach((l, i) => {
      if (!isStr(l.text)) err(`${q}.labels[${i}].text`, 'is required');
      if (l.on == null || (!pt(l.on) && !isStr(l.on))) err(`${q}.labels[${i}].on`, 'is required: "planet", "ball", "cannon", "mountain", "landing0", "sun", "inner", "outer" or [x, y]');
      if (l.prefer != null && !(Array.isArray(l.prefer) && l.prefer.every((s) => SIDES.includes(s)))) err(`${q}.labels[${i}].prefer`, `must be a list of ${SIDES.join(', ')}`);
    });
    if (sh.number) checkNumber(`${q}.number`, sh.number);
    if (sh.lens) { if (!isObj(sh.lens)) err(`${q}.lens`, 'must be { image, at, r, pos }'); else { assetRef(`${q}.lens.image`, sh.lens.image, { photo: true }); if (sh.lens.at == null) err(`${q}.lens.at`, 'is required'); if (sh.lens.pos != null && !pt(sh.lens.pos)) err(`${q}.lens.pos`, 'must be [x, y] in screen pixels'); if (sh.lens.r != null && (!isNum(sh.lens.r) || sh.lens.r < 80 || sh.lens.r > 320)) err(`${q}.lens.r`, 'must be 80 to 320'); } }
  },
  scale(q, sh, c) {
    const { err, warn, isNum, isStr, isObj, assetRef, numCheck } = c;
    if (!Array.isArray(sh.objects) || sh.objects.length < 2) { err(`${q}.objects`, 'a size comparison needs at least two objects, smallest first: [{ id, label, d, at }]'); return; }
    const ids = new Set();
    sh.objects.forEach((o, i) => {
      const p = `${q}.objects[${i}]`;
      if (!isStr(o.id)) err(`${p}.id`, 'is required'); else { if (ids.has(o.id)) err(`${p}.id`, `"${o.id}" is used twice`); ids.add(o.id); }
      if (!isNum(o.d) || o.d <= 0) err(`${p}.d`, 'is required: the true diameter, as a number in one unit for every object (it sets the drawn size, it is not shown)');
      if (i && isNum(o.d) && isNum(sh.objects[i - 1].d) && o.d < sh.objects[i - 1].d * 1.3) err(`${p}.d`, `must be at least 1.3 times the object before it (${sh.objects[i - 1].d}); list objects smallest first`);
      if (i && isNum(o.d) && isNum(sh.objects[i - 1].d) && o.d > sh.objects[i - 1].d * 400) warn(`${p}.d`, 'is more than 400 times the object before it; the smaller one will be under a pixel wide');
      if (i && o.at == null) err(`${p}.at`, 'is required: the word the object appears on');
      if (o.image != null) assetRef(`${p}.image`, o.image, { photo: true });
      if (o.color != null && !COLORS.includes(o.color)) err(`${p}.color`, `must be one of ${COLORS.join(', ')}`);
    });
    if (sh.fill != null) {
      const f = sh.fill;
      if (!isObj(f)) { err(`${q}.fill`, 'must be { of, with, count, at, land }'); return; }
      for (const kk of ['of', 'with']) if (!ids.has(f[kk])) err(`${q}.fill.${kk}`, `must be the id of an object (have: ${[...ids].join(', ')})`);
      if (!isNum(f.count) || f.count < 2) err(`${q}.fill.count`, 'is required: the sourced number of small objects that fit'); else numCheck(`${q}.fill.count`, String(f.count));
      if (f.at == null) err(`${q}.fill.at`, 'is required'); if (f.land == null) err(`${q}.fill.land`, 'is required: the word the counter lands on');
    }
  },
  cutaway(q, sh, c) {
    const { err, isNum, isStr, assetRef } = c;
    if (!Array.isArray(sh.layers) || sh.layers.length < 2 || sh.layers.length > 6) { err(`${q}.layers`, 'a cutaway needs 2 to 6 layers, outermost first: [{ label, r, at }]'); return; }
    sh.layers.forEach((l, i) => {
      const p = `${q}.layers[${i}]`;
      if (!isStr(l.label)) err(`${p}.label`, 'is required');
      if (l.at == null) err(`${p}.at`, 'is required: the word that names the layer');
      if (!isNum(l.r) || l.r <= 0 || l.r > 1) err(`${p}.r`, 'is required: the outer radius of the layer as a fraction of the body (1 = the surface)');
      if (i === 0 && l.r !== 1) err(`${p}.r`, 'the outermost layer starts at the surface: r must be 1');
      if (i && isNum(l.r) && isNum(sh.layers[i - 1].r) && l.r >= sh.layers[i - 1].r) err(`${p}.r`, `must be smaller than the layer outside it (${sh.layers[i - 1].r})`);
      if (l.color != null && !COLORS.includes(l.color)) err(`${p}.color`, `must be one of ${COLORS.join(', ')}`);
    });
    if (sh.body?.image != null) assetRef(`${q}.body.image`, sh.body.image, { photo: true });
    if (sh.side != null && !['left', 'right'].includes(sh.side)) err(`${q}.side`, 'must be "left" or "right" (where the body sits; the labels take the other side)');
    if (sh.wedge != null && !(Array.isArray(sh.wedge) && sh.wedge.length === 2 && sh.wedge.every(isNum) && sh.wedge[1] > sh.wedge[0] && sh.wedge[1] - sh.wedge[0] <= 170)) err(`${q}.wedge`, 'must be [fromDeg, toDeg], clockwise from the right, at most 170 degrees wide');
  },
  gauge(q, sh, c) {
    const { err, isNum, isStr } = c;
    if (sh.scale != null && !['linear', 'log'].includes(sh.scale)) err(`${q}.scale`, 'must be "linear" or "log"');
    const okR = (r) => Array.isArray(r) && r.length === 2 && r.every(isNum) && r[1] > r[0] && (sh.scale !== 'log' || r[0] > 0);
    if (!okR(sh.range)) err(`${q}.range`, `is required: [min, max] of the scale${sh.scale === 'log' ? ' (above zero for a log scale)' : ''}`);
    if (!Array.isArray(sh.markers) || !sh.markers.length || sh.markers.length > 5) { err(`${q}.markers`, 'a gauge needs 1 to 5 markers: [{ label, text, value, at }]'); return; }
    sh.markers.forEach((m, i) => {
      const p = `${q}.markers[${i}]`;
      if (!isStr(m.label)) err(`${p}.label`, 'is required (what the marker is)');
      if (!isNum(m.value)) err(`${p}.value`, 'is required: where the marker sits on the scale (a number; the text shown is "text")');
      else if (okR(sh.range) && (m.value < sh.range[0] || m.value > sh.range[1]) && !(sh.camera ?? []).length) err(`${p}.value`, `${m.value} is outside the range ${JSON.stringify(sh.range)}`);
      if (m.at == null) err(`${p}.at`, 'is required: the word the marker drops in on');
      if (m.text != null && !isStr(m.text)) err(`${p}.text`, 'must be the value as it reads (for example "ABOUT 90%")');
      if (m.color != null && !COLORS.includes(m.color)) err(`${p}.color`, `must be one of ${COLORS.join(', ')}`);
    });
    (sh.camera ?? []).forEach((k2, i) => { if (k2.at == null) err(`${q}.camera[${i}].at`, 'is required'); if (!okR(k2.range)) err(`${q}.camera[${i}].range`, 'must be [min, max]'); });
    if (sh.side != null && !['left', 'right'].includes(sh.side)) err(`${q}.side`, 'must be "left" or "right"');
  },
  graph(q, sh, c) {
    const { err, isNum, isStr } = c;
    const kind = sh.kind ?? 'transit';
    if (!['transit', 'curve'].includes(kind)) { err(`${q}.kind`, 'must be "transit" (a planet crosses its star, the brightness dips) or "curve" (points you give, with two bodies that move apart)'); return; }
    if (kind === 'transit' && sh.planet?.ratio != null && (!isNum(sh.planet.ratio) || sh.planet.ratio < 0.05 || sh.planet.ratio > 0.6)) err(`${q}.planet.ratio`, 'the planet radius over the star radius: 0.05 to 0.6');
    if (kind === 'curve') {
      if (!Array.isArray(sh.points) || sh.points.length < 2 || !sh.points.every(pt)) err(`${q}.points`, 'is required: at least two [x, y] points, x increasing');
      else if (sh.points.some((p, i) => i && p[0] <= sh.points[i - 1][0])) err(`${q}.points`, 'x must increase from point to point');
    }
    (sh.marks ?? []).forEach((m, i) => { if (m.at == null) err(`${q}.marks[${i}].at`, 'is required'); if (!isStr(m.label)) err(`${q}.marks[${i}].label`, 'is required'); });
  },
};
