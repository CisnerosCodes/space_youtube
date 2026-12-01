// validate.mjs: checks a shot list against the schema and the narration, with specific errors
// ("beats[3] (id 'old_record').shot.number.value: must be a number"), and resolves every word anchor
// to a frame. Used by build.mjs; it never guesses: an anchor that is missing or ambiguous is an error.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const SERIES = ['LAUNCH DAY', 'JUST DISCOVERED', 'HOW DOES THAT WORK', 'BY THE NUMBERS', 'WHAT IF', 'SPACE HISTORY'];
// one flat color per series (kicker mark, hook accent, secondary diagram strokes); each is at least 7:1 on ink
export const SERIES_COLORS = { 'LAUNCH DAY': '#FF7A45', 'JUST DISCOVERED': '#6FD3EE', 'HOW DOES THAT WORK': '#F5B83D', 'BY THE NUMBERS': '#B6E04C', 'WHAT IF': '#B79CFF', 'SPACE HISTORY': '#D9C7A0' };
export const HERO_SHOTS = ['orbit', 'scale', 'cutaway', 'gauge', 'graph'];
export const SHOT_TYPES = ['hook', 'photo', 'lens', 'count', 'bars', 'diagram', 'points', 'fact', ...HERO_SHOTS, 'next', 'loop'];
export const HOOK_TYPES = ['question', 'number', 'midthought', 'reveal'];
export const OPENINGS = ['peek', 'tether', 'dot_ride', 'jump', 'magnifier', 'zero_g', 'stride', 'point_up', 'jet', 'skid'];
export const ENDINGS = ['loop', 'next', 'cut'];
export const FORMATS = ['short', 'long'];
// the shots that are laid out for the landscape frame (format "long"); the others are refused there
export const LONG_SHOTS = ['hook', 'photo', 'lens', 'count', 'bars', 'fact', ...HERO_SHOTS];
// a shot list without "ending" ends on the NEXT card when its last beat is one (older Shorts), else it loops
// (a long-form chapter, format "long", always ends on a cut)
export const endingOf = (S) => S.ending ?? (S.format === 'long' ? 'cut' : S.beats?.[S.beats.length - 1]?.shot?.type === 'next' ? 'next' : 'loop');
export const TRANSITIONS = ['push', 'iris', 'morph', 'cut'];
export const DIRS = ['up', 'down', 'left', 'right'];
export const CAT_MOVES = ['enter', 'exit', 'hop', 'walk', 'scoot', 'swing', 'fly', 'float', 'skid'];
export const CAT_GESTURES = ['point', 'what', 'facepalm', 'shrug', 'thumbs', 'sign', 'card', 'bounce', 'gasp', 'nod', 'listen', 'tilt', 'wave', 'emote', 'idle', 'use', 'push', 'lean'];
export const CAT_TOOL_MOVES = ['hold', 'drop', 'draw', 'aside'];
export const CAT_TRACKS = ['expr', 'look'];
export const ENTER_HOW = ['skid', 'drop', 'float', 'pop'];
export const EXIT_HOW = ['zip', 'float', 'jet', 'tether'];
export const EXPRESSIONS = ['neutral', 'curious', 'excited', 'shocked', 'sad', 'skeptical', 'angry', 'happy', 'wink', 'keen', 'wow', 'doh', 'meh', 'focus', 'relief', 'dizzy'];
// the reaction cut-in (a beat's "cutin"): the close-up faces of the rig (core.mjs CLOSEUP_FACES) and the grounds
export const CUTIN_FACES = ['jawdrop', 'stunned', 'delighted', 'deadpan'];
export const CUTIN_GROUNDS = ['amber', 'ink', 'series'];
export const CUTIN_MAX_S = 1.2, CUTIN_MIN_S = 0.5;
export const GLYPHS = ['dish', 'dome', 'rocket', 'rover', 'spiral', 'blob', 'planet', 'binary'];
const ANCHOR_KEYS = new Set(['start', 'end', 'at', 'land', 'until', 'exit_at', 'mute_at', 'image_at', 'date_at', 'by_at', 'data_at', 'text_at', 'label_at', 'value_at', 'depart', 'arrive', 'from_at', 'closest_at']);
const ANCHOR_ARRAYS = new Set(['punch', 'pulse', 'headline_at']);
const BANNED_TEXT = [/not\s+to\s+scale/i, /^\s*diagram\b/i, /\bprogress\b/i];
const FPS = 30;
// keys whose strings are drawn on screen (checked for filler labels and for numbers without a source)
const TEXT_KEYS = new Set(['label', 'text', 'data', 'headline', 'lines', 'sub', 'by', 'unit', 'title', 'x_label', 'y_label', 'date', 'prefix', 'suffix', 'caption', 'name']);
// number tokens of a text: "4,000°F" -> ["4000"], "MID-70s" -> ["70"], "FRI 23 OCT" -> ["23"]
// (a decimal loses its trailing zeros, so the narration's "28.10" and a shot's value 28.1 are the same number)
export const numbersIn = (s) => (String(s).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').match(/\d+(?:\.\d+)?/g) || []).map((x) => x.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''));

// The text of a fact table that may put numbers on screen: only the Claim and Quote cells of its fact rows
// (table rows whose last cell is a URL). Notes, judgment calls, headings, line numbers and the URLs themselves
// do not count, so a number that is only mentioned in passing ("the page also gives 88.8") cannot reach the screen.
export function factCells(md) {
  const out = []; let cols = null;
  for (const line of String(md).split(/\r?\n/)) {
    if (!/^\s*\|/.test(line)) { if (line.trim()) cols = cols; continue; }
    const cells = line.trim().replace(/^\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;                                   // the header rule
    const last = cells[cells.length - 1];
    if (!/^<?https?:\/\/\S+>?$/.test(last) && !/^\[[^\]]*\]\(https?:\/\/[^)]+\)$/.test(last)) {
      // a header row names the columns; any other row without a URL is not a fact row
      const ci = cells.findIndex((c) => /^claim$/i.test(c)), qi = cells.findIndex((c) => /^quote$/i.test(c));
      if (ci >= 0 || qi >= 0) cols = [ci, qi].filter((i) => i >= 0);
      continue;
    }
    const use = cols ?? cells.map((_, i) => i).slice(1, -1);                                  // no header: every cell between the first and the URL
    for (const i of use) if (cells[i]) out.push(cells[i]);
  }
  return out;
}

// ---------------------------------------------------------------- custom cat tools
// A tool is line art in a 100 x 100 box, drawn pointing up: { svg, grip: [x, y], size (px), angle (deg), tip: [x, y] }.
// The drawing may use only path, line, polyline, polygon, circle, ellipse, rect and g, and only the token
// colors. Anything else (script, text, images, links, styles) is refused.
const TOOL_ELEMENTS = new Set(['path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect', 'g']);
const TOOL_COLORS = new Set(['ink', 'paper', 'amber', 'muted', 'series', 'none']);
const NUM_RE = /^-?\d+(\.\d+)?$/;
const TOOL_ATTRS = {
  d: (v) => /^[MmLlHhVvCcSsQqTtAaZz0-9eE\s,.+-]+$/.test(v), points: (v) => /^[0-9\s,.+-]+$/.test(v),
  transform: (v) => /^((translate|rotate|scale)\(\s*-?[\d.]+(\s*[, ]\s*-?[\d.]+){0,2}\s*\)\s*)+$/.test(v),
  'stroke-dasharray': (v) => /^[\d.\s,]+$/.test(v), 'stroke-linecap': (v) => ['round', 'butt', 'square'].includes(v), 'stroke-linejoin': (v) => ['round', 'miter', 'bevel'].includes(v),
  stroke: (v) => TOOL_COLORS.has(v), fill: (v) => TOOL_COLORS.has(v),
};
for (const a of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'stroke-width', 'opacity']) TOOL_ATTRS[a] = (v) => NUM_RE.test(v);
export function validateTool(name, t, err, p = `tools.${name}`) {
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const pt = (v) => Array.isArray(v) && v.length === 2 && v.every(isNum) && v.every((x) => x >= -20 && x <= 120);
  if (!/^[a-z][a-z0-9_]{1,23}$/.test(name)) err(p, `the tool name "${name}" must be 2 to 24 lowercase letters, digits or underscores`);
  if (!t || typeof t !== 'object' || Array.isArray(t)) { err(p, 'must be an object { svg, grip, size, angle }'); return; }
  for (const k of Object.keys(t)) if (!['svg', 'grip', 'size', 'angle', 'tip', 'note'].includes(k)) err(`${p}.${k}`, 'is not a tool field (use svg, grip, size, angle, tip, note)');
  if (!pt(t.grip)) err(`${p}.grip`, 'is required: [x, y] in the 100 x 100 box, the point that sits in his paw');
  if (t.tip != null && !pt(t.tip)) err(`${p}.tip`, 'must be [x, y] in the 100 x 100 box, the working end');
  if (!isNum(t.size) || t.size < 60 || t.size > 320) err(`${p}.size`, 'is required: the on-screen length of the 100-unit box, 60 to 320 px (at cat scale 0.34)');
  if (t.angle != null && (!isNum(t.angle) || Math.abs(t.angle) > 180)) err(`${p}.angle`, 'must be -180 to 180 degrees');
  if (typeof t.svg !== 'string' || !t.svg.trim()) { err(`${p}.svg`, 'is required: the drawing, using path, line, polyline, polygon, circle, ellipse, rect and g'); return; }
  if (t.svg.length > 3000) err(`${p}.svg`, `is ${t.svg.length} characters; keep a tool under 3000 (it is a small prop)`);
  const tagRe = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?:\s+[A-Za-z][A-Za-z0-9-]*="[^"<>]*")*)\s*(\/?)>/g;
  let m, last = 0, depth = 0, shapes = 0;
  while ((m = tagRe.exec(t.svg))) {
    if (t.svg.slice(last, m.index).trim()) { err(`${p}.svg`, `text outside tags is not allowed: "${t.svg.slice(last, m.index).trim().slice(0, 30)}"`); return; }
    last = m.index + m[0].length;
    const [, close, el, attrs, self] = m;
    if (!TOOL_ELEMENTS.has(el)) { err(`${p}.svg`, `<${el}> is not allowed; a tool uses only ${[...TOOL_ELEMENTS].join(', ')}`); return; }
    if (close) { if (el !== 'g') { err(`${p}.svg`, `</${el}>: only <g> has a closing tag; write shapes as <${el} ... />`); return; } depth--; continue; }
    if (el === 'g') { if (!self) depth++; } else { if (!self) { err(`${p}.svg`, `<${el}> must close itself: <${el} ... />`); return; } shapes++; }
    for (const am of attrs.matchAll(/([A-Za-z][A-Za-z0-9-]*)="([^"]*)"/g)) {
      const [, an, av] = am;
      if (!TOOL_ATTRS[an]) { err(`${p}.svg`, `attribute "${an}" on <${el}> is not allowed (no style, href, class, id or event attributes)`); return; }
      if (!TOOL_ATTRS[an](av.trim())) { err(`${p}.svg`, `${an}="${av}" on <${el}> is not valid${an === 'stroke' || an === 'fill' ? ': colors are ink, paper, amber, muted, series or none' : ''}`); return; }
    }
  }
  if (t.svg.slice(last).trim()) { err(`${p}.svg`, `cannot read "${t.svg.slice(last).trim().slice(0, 30)}"; write plain shapes such as <path d="..." />`); return; }
  if (depth !== 0) err(`${p}.svg`, 'unbalanced <g> tags');
  if (!shapes) err(`${p}.svg`, 'has no shapes');
  if (shapes > 40) err(`${p}.svg`, `has ${shapes} shapes; keep a tool to 40 or fewer`);
}

export const wordKey = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

export function validate(shotlist, captions, shortDir, { bedsJson, toolNames = [], heroChecks = null } = {}) {
  const errors = [], warnings = [];
  const err = (p, m) => errors.push(`${p}: ${m}`);
  const warn = (p, m) => warnings.push(`${p}: ${m}`);
  const S = shotlist;
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const isStr = (x) => typeof x === 'string' && x.length > 0;
  const beatName = (i) => `beats[${i}]${S.beats?.[i]?.id ? ` (id '${S.beats[i].id}')` : ''}`;

  // ---------------------------------------------------------------- words and anchors
  const W = captions.words.map((w, i) => ({ i, text: w.text, key: wordKey(w.text), f: Math.round(w.start * FPS), fe: Math.round(w.end * FPS) }));
  const anchors = {};
  function resolveAnchor(p, a) {
    if (typeof a === 'number') { if (!Number.isInteger(a) || a < 0) err(p, `a frame number must be a whole number of at least 0 (got ${a})`); return a; }
    if (!isStr(a)) { err(p, `must be a word from the narration (got ${JSON.stringify(a)})`); return null; }
    if (a in anchors) return anchors[a];
    const m = /^(.+?)(?:#(\d+))?(@end)?(?:([+-]\d+)f)?$/.exec(a.trim());
    if (!m) { err(p, `cannot read anchor "${a}" (write "word", "word#2", "word@end" or "word+4f")`); return null; }
    const [, word, nth, atEnd, off] = m;
    const key = wordKey(word);
    if (!key) { err(p, `anchor "${a}" has no letters or digits`); return null; }
    const occ = W.filter((w) => w.key === key);
    if (!occ.length) {
      const near = W.filter((w) => w.key.startsWith(key.slice(0, 3)) || key.startsWith(w.key.slice(0, 3))).slice(0, 4).map((w) => `"${w.text}" (word ${w.i})`);
      err(p, `"${word}" is not a word of the narration${near.length ? `; close: ${near.join(', ')}` : ''}`);
      return null;
    }
    let w;
    if (nth) {
      w = occ[Number(nth) - 1];
      if (!w) { err(p, `"${word}" occurs ${occ.length} time(s); "#${nth}" does not exist`); return null; }
    } else {
      if (occ.length > 1) { err(p, `"${word}" occurs ${occ.length} times (words ${occ.map((o) => o.i).join(', ')}); write "${word}#1" to "${word}#${occ.length}"`); return null; }
      w = occ[0];
    }
    const fr = (atEnd ? w.fe : w.f) + (off ? Number(off) : 0);
    anchors[a] = Math.max(0, fr);
    return anchors[a];
  }
  function walkAnchors(node, p) {
    if (Array.isArray(node)) { node.forEach((x, i) => walkAnchors(x, `${p}[${i}]`)); return; }
    if (!isObj(node)) return;
    for (const [kk, v] of Object.entries(node)) {
      const q = `${p}.${kk}`;
      if (ANCHOR_KEYS.has(kk) && (typeof v === 'string' || typeof v === 'number')) resolveAnchor(q, v);
      else if (ANCHOR_ARRAYS.has(kk) && Array.isArray(v)) v.forEach((x, i) => (x == null ? null : resolveAnchor(`${q}[${i}]`, x)));
      else walkAnchors(v, q);
    }
  }

  // ---------------------------------------------------------------- top level
  if (S.version !== 1) err('version', 'must be 1');
  if (!SERIES.includes(S.series)) err('series', `must be one of ${SERIES.map((s) => `"${s}"`).join(', ')} (got ${JSON.stringify(S.series)})`);
  if (!isStr(S.title)) err('title', 'a short page title (2 to 4 words) is required');
  if (!isStr(S.bed)) err('bed', 'the music bed name is required (for example "bedF_house")');
  else if (bedsJson) {
    const beds = JSON.parse(readFileSync(bedsJson, 'utf8'));
    const list = Array.isArray(beds) ? beds : beds.beds ?? []; const names = list.map((b) => b.id ?? b.name);
    if (!names.some((n) => n === S.bed || String(n).startsWith(S.bed))) err('bed', `"${S.bed}" is not in lab/sound/beds/beds.json (have: ${names.join(', ')})`);
  }
  const ending = endingOf(S);
  if (S.ending != null && !ENDINGS.includes(S.ending)) err('ending', `must be "loop" (no outro, the last frame runs into the first), "next" (the NEXT card) or "cut" (a long-form chapter); got ${JSON.stringify(S.ending)}`);
  if (S.format != null && !FORMATS.includes(S.format)) err('format', `must be "short" (1080 x 1920, the default) or "long" (1920 x 1080, a chapter of a long-form video); got ${JSON.stringify(S.format)}`);
  const long = S.format === 'long', cut = ending === 'cut';
  if (cut && !long) err('ending', '"cut" is only for long-form chapters: it needs "format": "long" (a Short ends on "loop")');
  if (long && !cut) err('ending', `a long-form chapter ("format": "long") ends on "cut" (it simply ends about 0.3 s after its last word); "${ending}" is not built for the landscape frame`);
  const loop = ending === 'loop';
  // the hook: its type and the on-screen text hook (rhythm rules 2 and 3)
  if (S.hook == null) { if (loop) err('hook', 'is required: { "type": "question" | "number" | "midthought" | "reveal", "text": "6 to 8 words that open a question" }'); }
  else if (!isObj(S.hook)) err('hook', 'must be an object { type, text }');
  else {
    if (!HOOK_TYPES.includes(S.hook.type)) err('hook.type', `must be one of ${HOOK_TYPES.join(', ')} (got ${JSON.stringify(S.hook.type)})`);
    if (!isStr(S.hook.text)) err('hook.text', 'is required: the on-screen text hook, 6 to 8 words that open a question (never a label)');
    else {
      const n = S.hook.text.replace(/[*_]/g, '').trim().split(/\s+/).length;
      if (n < 4 || n > 8) err('hook.text', `has ${n} words; the on-screen hook is 4 to 8 words (6 to 8 is the target)`);
      if (S.hook.lines != null) {
        if (!Array.isArray(S.hook.lines) || !S.hook.lines.length || S.hook.lines.length > 4 || !S.hook.lines.every(isStr)) err('hook.lines', 'must be 1 to 4 lines of text');
        else if (wordKey(S.hook.lines.join(' ')) !== wordKey(S.hook.text)) err('hook.lines', `must be the hook text split into lines ("${S.hook.text}"), with *word* for the accent`);
      }
    }
  }
  if (S.fourth_wall != null && typeof S.fourth_wall !== 'boolean') err('fourth_wall', 'must be true or false');
  // facts: the fact table whose numbers may appear on screen (with the narration's own numbers)
  const factText = [captions.words.map((w) => w.text).join(' ')];
  for (const fpath of [].concat(S.facts ?? [])) {
    const fp = path.resolve(shortDir, fpath);
    if (!existsSync(fp)) { err('facts', `file not found: ${fp}`); continue; }
    const cells = factCells(readFileSync(fp, 'utf8'));
    if (!cells.length) warn('facts', `${fpath} has no fact rows (table rows with a Claim, a Quote and a URL in the last cell); only the narration's numbers can appear on screen`);
    factText.push(...cells);
  }
  const checkNums = loop || cut || S.facts != null;
  if ((loop || cut) && !S.facts) warn('facts', 'no fact table given ("facts": "factcheck.md"); numbers on screen are checked against the narration only');
  const knownNums = new Set(numbersIn(factText.join(' ')));
  const numCheck = (p, t) => { if (!checkNums || t == null) return; for (const n of numbersIn(t)) if (!knownNums.has(n)) err(p, `the number ${n} in "${t}" is not in the narration or in a Claim or Quote cell of the fact table; every number on screen needs a source`); };
  // custom cat tools
  if (S.tools != null) { if (!isObj(S.tools)) err('tools', 'must be an object of named tools'); else for (const [nm, t] of Object.entries(S.tools)) validateTool(nm, t, err); }
  const knownTools = new Set([...toolNames, ...Object.keys(isObj(S.tools) ? S.tools : {})]);
  if (S.stress != null && !Array.isArray(S.stress)) err('stress', 'must be a list of narration words');
  for (const [i, s] of (S.stress ?? []).entries()) if (!W.some((w) => w.key === wordKey(s))) err(`stress[${i}]`, `"${s}" is not a word of the narration`);

  // ---------------------------------------------------------------- assets
  const assets = S.assets ?? {};
  if (!isObj(assets)) err('assets', 'must be an object of named images');
  for (const [name, a] of Object.entries(assets)) {
    const p = `assets.${name}`;
    if (!isObj(a)) { err(p, 'must be an object { file, credit, focus }'); continue; }
    if (!isStr(a.file)) err(`${p}.file`, 'is required (a path relative to the Short folder)');
    else if (!existsSync(path.resolve(shortDir, a.file))) err(`${p}.file`, `file not found: ${path.resolve(shortDir, a.file)}`);
    if (!isStr(a.credit)) err(`${p}.credit`, 'is required: the credit exactly as the source gives it (for example "NASA/JPL-Caltech")');
    const kind = a.kind ?? 'photo';
    if (!['photo', 'graphic'].includes(kind)) err(`${p}.kind`, 'must be "photo" or "graphic"');
    if (kind === 'photo') {
      if (!Array.isArray(a.focus) || a.focus.length !== 4 || !a.focus.every(isNum)) err(`${p}.focus`, 'is required for a photo: [x, y, w, h] of the subject, as fractions 0..1 of the image');
      else if (a.focus.some((v) => v < 0 || v > 1) || a.focus[0] + a.focus[2] > 1.001 || a.focus[1] + a.focus[3] > 1.001) err(`${p}.focus`, 'must lie inside the image (fractions 0..1)');
    }
    if (a.crop != null && !(Array.isArray(a.crop) && a.crop.length === 4 && a.crop.every(isNum))) err(`${p}.crop`, 'must be [x, y, w, h] in pixels of the file');
  }
  const assetRef = (p, name, { photo = false } = {}) => {
    if (!isStr(name)) { err(p, 'must name an asset'); return; }
    if (!assets[name]) { err(p, `asset "${name}" is not in assets (have: ${Object.keys(assets).join(', ') || 'none'})`); return; }
    if (photo && (assets[name].kind ?? 'photo') !== 'photo') warn(p, `asset "${name}" is a graphic, not a photo`);
  };
  const textCheck = (p, t) => { if (typeof t !== 'string') return; if (BANNED_TEXT.some((re) => re.test(t.replace(/[*_]/g, '')))) err(p, `"${t}" is a filler label; on-screen text carries facts only (no "not to scale", no "DIAGRAM" tags)`); };
  // every string drawn on screen under a beat: filler labels and numbers without a source
  // ("value" as a string is a value shown under a label; the signal delay chip's value is computed and carries its own source)
  function walkText(node, p, key, parent) {
    if (typeof node === 'string') { if (TEXT_KEYS.has(key) || (key === 'value' && parent !== 'chip')) { textCheck(p, node); numCheck(p, node); } return; }
    if (Array.isArray(node)) { node.forEach((x, i) => walkText(x, `${p}[${i}]`, key, parent)); return; }
    if (isObj(node)) for (const [kk, v] of Object.entries(node)) walkText(v, `${p}.${kk}`, kk, key);
  }

  // ---------------------------------------------------------------- number blocks, diagrams
  function checkNumber(p, n) {
    if (!isObj(n)) { err(p, 'must be an object { value, at, data }'); return; }
    if (n.text == null && !isNum(n.value)) err(`${p}.value`, 'must be a number (or give "text" for a non-numeric slam such as "1/1000")');
    if (n.text == null && isNum(n.value)) numCheck(`${p}.value`, String(n.value));
    if (n.style === 'roll' && isNum(n.from)) numCheck(`${p}.from`, String(n.from));
    if (n.text != null && !isStr(n.text)) err(`${p}.text`, 'must be a string');
    if (n.style != null && !['count', 'slam', 'roll'].includes(n.style)) err(`${p}.style`, 'must be "count", "slam" or "roll"');
    if (n.style === 'roll' && !isNum(n.from)) err(`${p}.from`, 'a roll needs the value it rolls from');
    if (n.style === 'roll' && n.land == null) err(`${p}.land`, 'a roll needs the word it lands on');
    if (isNum(n.value) && n.value <= 0 && n.style !== 'slam') err(`${p}.value`, 'a count-up must be above zero (it never shows zero)');
    if (n.data != null) {
      const ds = typeof n.data === 'string' ? [{ text: n.data }] : n.data;
      if (!Array.isArray(ds)) err(`${p}.data`, 'must be a string or a list of { at, text }');
      else ds.forEach((d, i) => { if (!isStr(d.text)) err(`${p}.data[${i}].text`, 'is required'); textCheck(`${p}.data[${i}].text`, d.text); });
    }
  }
  function checkDiagram(p, d, { requireSome = true } = {}) {
    if (!isObj(d)) { err(p, 'must be an object { elements, dot, camera }'); return; }
    if (d.region != null && !['full', 'left', 'right'].includes(d.region)) err(`${p}.region`, 'must be "full", "left" or "right"');
    if (d.size != null && !(Array.isArray(d.size) && d.size.length === 2 && d.size.every(isNum))) err(`${p}.size`, 'must be [width, height] in diagram units');
    const els = d.elements ?? [];
    if (requireSome && !els.length) err(`${p}.elements`, 'a diagram needs at least one element');
    const ids = new Set();
    els.forEach((e, i) => {
      const q = `${p}.elements[${i}]`;
      const kinds = ['path', 'circle', 'ellipse', 'marker', 'ring', 'craft', 'label', 'glyph', 'hazards', 'fan'].filter((kk) => e[kk] != null);
      if (kinds.length !== 1) { err(q, `must have exactly one of path, circle, ellipse, marker, ring, craft, label, glyph, hazards, fan (has ${kinds.join(', ') || 'none'})`); return; }
      const kd = kinds[0];
      if (e.id) { if (ids.has(e.id)) err(`${q}.id`, `"${e.id}" is used twice`); ids.add(e.id); }
      const pt = (v) => Array.isArray(v) && v.length === 2 && v.every(isNum);
      if (kd === 'path' && !(Array.isArray(e.path) && e.path.length >= 2 && e.path.every(pt))) err(`${q}.path`, 'must be a list of at least two [x, y] points');
      if (kd === 'path' && e.style && !['solid', 'dashed', 'thin', 'route'].includes(e.style)) err(`${q}.style`, 'must be "solid", "dashed", "thin" or "route"');
      if (kd === 'circle' && !(Array.isArray(e.circle) && e.circle.length === 3 && e.circle.every(isNum))) err(`${q}.circle`, 'must be [cx, cy, r]');
      if (kd === 'ellipse' && !(Array.isArray(e.ellipse) && e.ellipse.length >= 4 && e.ellipse.every(isNum))) err(`${q}.ellipse`, 'must be [cx, cy, rx, ry, deg]');
      if ((kd === 'marker' || kd === 'craft') && !pt(e[kd])) err(`${q}.${kd}`, 'must be [x, y]');
      if (kd === 'ring' && !(Array.isArray(e.ring) && e.ring.length === 3 && e.ring.every(isNum))) err(`${q}.ring`, 'must be [x, y, r]');
      if (kd === 'label') { if (!isStr(e.label)) err(`${q}.label`, 'must be text'); if (!pt(e.pos)) err(`${q}.pos`, 'must be [x, y]'); textCheck(`${q}.label`, e.label); if (e.label && e.label.length > 30) warn(`${q}.label`, 'long label; keep diagram labels to a few words'); }
      if (kd === 'glyph') { if (!GLYPHS.includes(e.glyph)) err(`${q}.glyph`, `must be one of ${GLYPHS.join(', ')}`); if (!pt(e.pos)) err(`${q}.pos`, 'must be [x, y]'); }
      if (kd === 'hazards' && !(Array.isArray(e.hazards) && e.hazards.length === 4)) err(`${q}.hazards`, 'must be [x, y, w, h], the area the rocks are scattered in');
      if (kd === 'fan' && !isNum(e.fan)) err(`${q}.fan`, 'must be the range in diagram units');
    });
    if (d.dot) {
      const ks = d.dot.keys;
      if (!Array.isArray(ks) || !ks.length) err(`${p}.dot.keys`, 'must be a list of { at, u } or { at, pos }');
      else {
        if (d.dot.path && !els.some((e) => e.id === d.dot.path && e.path)) err(`${p}.dot.path`, `no path element has id "${d.dot.path}"`);
        ks.forEach((kq, i) => { if (d.dot.path ? !isNum(kq.u) : !(Array.isArray(kq.pos) && kq.pos.length === 2)) err(`${p}.dot.keys[${i}]`, d.dot.path ? 'needs u (0..1 along the path)' : 'needs pos [x, y]'); });
      }
    }
  }

  // ---------------------------------------------------------------- beats
  if (!Array.isArray(S.beats) || S.beats.length < (cut ? 1 : 3)) err('beats', cut ? 'at least one beat is required' : `at least three beats are required (a hook, a story beat, the ${loop ? 'loop beat' : 'NEXT card'})`);
  const beats = S.beats ?? [];
  const ids = new Set();
  beats.forEach((b, i) => {
    const p = beatName(i);
    if (!isObj(b)) { err(p, 'must be an object'); return; }
    if (!isStr(b.id)) err(`${p}.id`, 'is required (a short name)'); else { if (ids.has(b.id)) err(`${p}.id`, `"${b.id}" is used twice`); ids.add(b.id); }
    if (b.start == null) err(`${p}.start`, 'is required: the narration word the beat lands on');
    const sh = b.shot;
    if (!isObj(sh)) { err(`${p}.shot`, 'is required'); return; }
    if (!SHOT_TYPES.includes(sh.type)) { err(`${p}.shot.type`, `must be one of ${SHOT_TYPES.join(', ')} (got ${JSON.stringify(sh.type)})`); return; }
    if (long && !LONG_SHOTS.includes(sh.type)) { err(`${p}.shot.type`, `"${sh.type}" is not laid out for the landscape frame ("format": "long"); use one of ${LONG_SHOTS.join(', ')}`); return; }
    if (long && sh.type === 'hook' && !sh.image) err(`${p}.shot`, 'in the long format a hook needs a photo ("image"); line-art hooks ("elements") are not laid out for the landscape frame');
    if (long && sh.type === 'count' && !sh.image) err(`${p}.shot`, 'in the long format a count needs a lens photo ("image"); for a number over line art put "number" on a hero shot (orbit) or use a gauge');
    if (long && sh.type === 'fact' && sh.art) err(`${p}.shot.art`, 'line art under a fact card is not laid out for the landscape frame; leave "art" out');
    if (i === 0 && sh.type !== 'hook' && !cut) err(`${p}.shot.type`, 'the first beat must be a "hook"');
    if (i > 0 && sh.type === 'hook') err(`${p}.shot.type`, 'only the first beat can be a hook');
    if (cut) {
      if (sh.type === 'next' || sh.type === 'loop') err(`${p}.shot.type`, `a chapter that ends on "cut" has no ${sh.type === 'next' ? 'NEXT card' : 'loop beat'}: it ends on its last picture`);
    } else if (!loop) {
      if (i === beats.length - 1 && sh.type !== 'next') err(`${p}.shot.type`, 'the last beat must be the NEXT card ("next") when the ending is "next"');
      if (i < beats.length - 1 && sh.type === 'next') err(`${p}.shot.type`, 'the NEXT card must be the last beat');
      if (sh.type === 'loop') err(`${p}.shot.type`, 'a "loop" beat needs "ending": "loop"');
    } else {
      if (sh.type === 'next') err(`${p}.shot.type`, 'a Short that loops has no NEXT card: end on the payoff with { "shot": { "type": "loop" } }, and put a dated event on a beat as "next": { text, date, at }');
      if (i === beats.length - 1 && sh.type !== 'loop') err(`${p}.shot.type`, 'the last beat must be the loop beat ({ "type": "loop" }): the hook picture comes back and runs into frame 0');
      if (i < beats.length - 1 && sh.type === 'loop') err(`${p}.shot.type`, 'the loop beat must be the last beat');
    }
    // beat-level: a reveal word (punch-in zoom and a sound hit), a dated upcoming event
    if (b.reveal != null) { if (typeof b.reveal !== 'string' && typeof b.reveal !== 'number') err(`${p}.reveal`, 'must be the narration word the reveal lands on'); else resolveAnchor(`${p}.reveal`, b.reveal); }
    if (b.next != null) {
      const n = b.next;
      if (!isObj(n)) err(`${p}.next`, 'must be { text, date, at }');
      else {
        if (!isStr(n.text)) err(`${p}.next.text`, 'is required: the name of the upcoming event (for example "EUROPA CLIPPER FLYBY")');
        else if (n.text.length > 30) err(`${p}.next.text`, `is ${n.text.length} characters; keep it to 30 so it fits one line with the date`);
        if (!(isStr(n.date) && /^[A-Z]{3} \d{1,2} [A-Z]{3}$/.test(n.date))) err(`${p}.next.date`, 'must be "DDD DD MMM" (for example "THU 03 DEC") from Launch Library 2 or the source; never invent one (leave "next" out when no dated event exists)');
        else {
          // the date itself must be in the fact table or the narration (day and month together), never invented
          const [, dd, mon] = /^[A-Z]{3} (\d{1,2}) ([A-Z]{3})$/.exec(n.date), day = String(Number(dd));
          const re = new RegExp(`\\b${mon}[a-z]*\\.?,?\\s+0?${day}\\b|\\b0?${day}(st|nd|rd|th)?\\s+(of\\s+)?${mon}`, 'i');
          if (!re.test(factText.join(' '))) err(`${p}.next.date`, `"${n.date}" is not in the narration or the fact table (looked for "${mon[0] + mon.slice(1).toLowerCase()} ${day}"); a dated event needs its source`);
        }
        if (b.chip) err(`${p}.next`, 'a beat carries a signal delay chip or a next event, not both (they share one slot)');
        if (i === 0) err(`${p}.next`, 'the next event belongs on a payoff beat, not on the hook');
      }
    }
    // the reaction cut-in: { at, face, for, ground } (timing rules are checked with the cat, below)
    if (b.cutin != null) {
      const c = b.cutin, q2 = `${p}.cutin`;
      if (!isObj(c)) err(q2, 'must be { "at": "<word>", "face": "jawdrop", "for": 1.0, "ground": "amber" }');
      else {
        for (const kk of Object.keys(c)) if (!['at', 'face', 'for', 'ground', 'note'].includes(kk)) err(`${q2}.${kk}`, 'is not a cut-in field (use at, face, for, ground)');
        if (c.at == null) err(`${q2}.at`, 'is required: the word the cut lands on (the word after the reveal lands)');
        if (!CUTIN_FACES.includes(c.face)) err(`${q2}.face`, `must be one of ${CUTIN_FACES.join(', ')} (got ${JSON.stringify(c.face)})`);
        if (c.for != null && (!isNum(c.for) || c.for < CUTIN_MIN_S || c.for > CUTIN_MAX_S)) err(`${q2}.for`, `the cut-in lasts ${CUTIN_MIN_S} to ${CUTIN_MAX_S} s (got ${JSON.stringify(c.for)}); about 1 s reads as a reaction, longer stalls the explainer`);
        if (c.ground != null && !CUTIN_GROUNDS.includes(c.ground)) err(`${q2}.ground`, `must be one of ${CUTIN_GROUNDS.join(', ')} (got ${JSON.stringify(c.ground)})`);
        if (i === 0) err(q2, 'never on the hook: the first frames show the hook, not the cat');
        if (loop && i === beats.length - 1) err(q2, 'never on the loop beat: the hook picture comes back there and runs into frame 0');
      }
    }
    // transition
    const t = b.transition;
    if (i === 0 && t != null) err(`${p}.transition`, 'the hook has no transition (frame 0 is a finished composition)');
    if (i > 0) {
      if (t != null && !isObj(t)) err(`${p}.transition`, 'must be { type, dir, frames }');
      const ty = t?.type ?? 'morph';
      if (!TRANSITIONS.includes(ty)) err(`${p}.transition.type`, `must be one of ${TRANSITIONS.join(', ')}`);
      if (ty === 'push' && t.dir != null && !DIRS.includes(t.dir)) err(`${p}.transition.dir`, `must be one of ${DIRS.join(', ')}`);
      if (t?.frames != null && (!Number.isInteger(t.frames) || t.frames < 6 || t.frames > 16)) err(`${p}.transition.frames`, 'shots overlap by 6 to 16 frames');
      if (ty === 'cut' && b.hit !== true) err(`${p}.transition`, 'a hard cut is only allowed on a hit word: set "hit": true when the start word is one (for example "Liftoff" or "Next")');
    }
    // credits and sources
    const lineArt = ['diagram', 'bars', 'fact', 'next', 'points', ...HERO_SHOTS].includes(sh.type) || (sh.type === 'count' && !sh.image) || (sh.type === 'hook' && !sh.image);
    if (lineArt && !isStr(b.source)) err(`${p}.source`, `a ${sh.type} beat needs the source of its facts for the credit slot (for example "NASA"); it shows as "Source: NASA"`);
    if (b.source && /^source:/i.test(b.source)) warn(`${p}.source`, 'write only the source name; the engine adds "Source: "');
    // chip
    if (b.chip != null) {
      const c = b.chip;
      if (!isObj(c)) err(`${p}.chip`, 'must be { body, value, source, at, until }');
      else {
        if (!isStr(c.body)) err(`${p}.chip.body`, 'is required (for example "MARS")');
        if (!isStr(c.value)) err(`${p}.chip.value`, 'is required, computed from a real distance for the story date (for example "12 min 59 s")');
        if (!isStr(c.source)) err(`${p}.chip.source`, 'is required: where the light time was computed (for example "JPL Horizons, 2026-10-15")');
      }
    }
    // shot parameters
    const q = `${p}.shot`;
    if ((sh.type === 'photo' || (sh.type === 'hook' && sh.image))) {
      assetRef(`${q}.image`, sh.image, { photo: true });
      if (sh.push != null && (!isNum(sh.push) || sh.push < 0.03 || sh.push > 0.07)) err(`${q}.push`, 'photos push 3 to 7% (0.03 to 0.07)');
      if (sh.frame != null && !['left', 'center', 'right'].includes(sh.frame)) err(`${q}.frame`, 'must be "left", "center" or "right" (where the subject sits)');
      if (sh.y != null && !['top', 'center', 'bottom'].includes(sh.y)) err(`${q}.y`, 'must be "top", "center" or "bottom"');
      (sh.marks ?? []).forEach((m, j) => { if (!(Array.isArray(m.point) && m.point.length === 2)) err(`${q}.marks[${j}].point`, 'must be [x, y] as fractions of the image'); textCheck(`${q}.marks[${j}].label`, m.label); });
      (sh.camera ?? []).forEach((c, j) => { if (c.at == null) err(`${q}.camera[${j}].at`, 'is required'); if (c.focus != null && !(Array.isArray(c.focus) && c.focus.length === 4)) err(`${q}.camera[${j}].focus`, 'must be [x, y, w, h] fractions of the image'); });
    }
    if (sh.type === 'hook') {
      if (!sh.number && !(Array.isArray(sh.headline) && sh.headline.length) && !isStr(S.hook?.text)) err(q, 'the hook needs a giant number ("number"), a headline ("headline": ["LINE", ...]) or the top-level hook text on frame 0');
      if (!sh.image && !(sh.elements ?? []).length) err(q, 'the hook needs a photo ("image") or line art ("elements")');
      if (!sh.image) checkDiagram(q, sh);
    }
    if (Array.isArray(sh.headline)) { if (sh.headline.length > (sh.type === 'next' ? 4 : 3)) err(`${q}.headline`, `at most ${sh.type === 'next' ? 4 : 3} lines`); sh.headline.forEach((h, j) => textCheck(`${q}.headline[${j}]`, h)); }
    if (sh.number) checkNumber(`${q}.number`, sh.number);
    if (sh.type === 'lens') { assetRef(`${q}.image`, sh.image, { photo: true }); if (sh.side != null && !['left', 'center', 'right'].includes(sh.side)) err(`${q}.side`, 'must be "left", "center" or "right"'); }
    if (sh.type === 'count') {
      if (!sh.number) err(`${q}.number`, 'a count beat needs its number');
      if (!sh.image && !sh.diagram) err(q, 'a count beat must fill the frame under the number: give "image" (a lens photo) or "diagram" (line art)');
      if (sh.image) assetRef(`${q}.image`, sh.image, { photo: true });
      if (sh.diagram) checkDiagram(`${q}.diagram`, sh.diagram);
    }
    if (sh.type === 'diagram') checkDiagram(q, sh);
    if (sh.type === 'bars') {
      if (!Array.isArray(sh.rows) || sh.rows.length < 2) err(`${q}.rows`, 'a comparison needs at least two rows');
      else sh.rows.forEach((r, j) => {
        if (!isNum(r.value) || r.value <= 0) err(`${q}.rows[${j}].value`, 'must be a number above zero');
        if (r.icon != null) assetRef(`${q}.rows[${j}].icon`, r.icon);
        textCheck(`${q}.rows[${j}].label`, r.label); textCheck(`${q}.rows[${j}].data`, r.data);
        if (!(sh.race ?? sh.rows.length > 4) && r.at == null) err(`${q}.rows[${j}].at`, 'each bar starts on a word');
      });
    }
    if (sh.type === 'points') {
      if (!Array.isArray(sh.stages) || sh.stages.length !== 2) err(`${q}.stages`, 'needs exactly two stages (a small count, then the big one)');
      else sh.stages.forEach((s, j) => {
        if (!isNum(s.value) || s.value < 1) err(`${q}.stages[${j}].value`, 'must be a whole number of at least 1');
        if (s.at == null) err(`${q}.stages[${j}].at`, 'is required');
        if (s.image) assetRef(`${q}.stages[${j}].image`, s.image, { photo: true });
      });
      if (sh.stages?.[0]?.value > 400) err(`${q}.stages[0].value`, 'the first stage draws its points one by one: at most 400');
      if (sh.stages?.[1]?.value > 1000000) err(`${q}.stages[1].value`, 'at most 1,000,000 points are drawn');
    }
    if (sh.type === 'fact') {
      if (!Array.isArray(sh.lines) || !sh.lines.length) err(`${q}.lines`, 'needs at least one { at, text } line');
      else sh.lines.forEach((l, j) => { if (!isStr(l.text)) err(`${q}.lines[${j}].text`, 'is required'); textCheck(`${q}.lines[${j}].text`, l.text); });
      if (sh.art) checkDiagram(`${q}.art`, sh.art);
    }
    if (sh.type === 'next') {
      if (!Array.isArray(sh.headline) || !sh.headline.length) err(`${q}.headline`, 'the NEXT card needs a headline (1 to 4 lines naming the next event)');
      if (sh.date !== null && !(isStr(sh.date) && /^[A-Z]{3} \d{1,2} [A-Z]{3}$/.test(sh.date))) err(`${q}.date`, 'must be "DDD DD MMM" (for example "MON 19 OCT") from Launch Library 2 or the source, or null when no dated event exists; never invent one');
      if (!isObj(sh.pointer) || !isStr(sh.pointer.text)) err(`${q}.pointer.text`, 'is required (for example "*Follow* Downlink Cat" or "This week in space · Sunday")');
      (sh.lines ?? []).forEach((l, j) => textCheck(`${q}.lines[${j}].text`, l.text));
      if (sh.art) checkDiagram(`${q}.art`, sh.art);
    }
    if (HERO_SHOTS.includes(sh.type) && heroChecks?.[sh.type]) heroChecks[sh.type](q, sh, { err, warn, isNum, isStr, isObj, assetRef, checkNumber, textCheck, numCheck, beat: b });
    walkText(b, p, null);
  });
  if (isObj(S.hook)) { numCheck('hook.text', S.hook.text); textCheck('hook.text', S.hook.text); }
  beats.forEach((b, i) => walkAnchors(b, beatName(i)));

  // beat order and lengths
  const starts = beats.map((b) => (b && b.start != null ? anchors[b.start] ?? (typeof b.start === 'number' ? b.start : null) : null));
  for (let i = 1; i < starts.length; i++) {
    if (starts[i] == null || starts[i - 1] == null) continue;
    if (starts[i] <= starts[i - 1]) err(`${beatName(i)}.start`, `starts at frame ${starts[i]}, not after ${beatName(i - 1)} (frame ${starts[i - 1]})`);
    else if (starts[i] - starts[i - 1] < 24) err(`${beatName(i)}.start`, `only ${starts[i] - starts[i - 1]} frames after the previous beat; a beat needs at least 24 frames (0.8 s) to read`);
    else if (starts[i] - starts[i - 1] > 240) warn(`${beatName(i - 1)}`, `runs ${((starts[i] - starts[i - 1]) / FPS).toFixed(1)} s; give it inner moves (camera keys, marks, a count) so the picture changes at least every 1.5 s`);
  }
  if (beats[0] && starts[0] != null && starts[0] > 12) warn(`${beatName(0)}.start`, 'the hook should start on the first word');

  // reveals sit inside their beat; a loop beat is long enough to bring the hook back
  const NFest = (() => { const lw = W[W.length - 1]; const e = Math.max(lw.fe + 3, Math.min(Math.ceil(captions.duration * FPS - 1e-6), lw.fe + 12)); return loop ? 15 * Math.ceil(e / 15) : cut ? lw.fe + 9 : Math.max(Math.ceil(captions.duration * FPS - 1e-6), lw.fe + 51); })();
  const revealFrames = [];
  beats.forEach((b, i) => {
    if (!isObj(b) || b.reveal == null) return;
    const rf = typeof b.reveal === 'number' ? b.reveal : anchors[b.reveal]; if (rf == null) return;
    const a0 = starts[i], a1 = starts[i + 1] ?? NFest;
    if (a0 != null && (rf < a0 || rf >= a1)) err(`${beatName(i)}.reveal`, `"${b.reveal}" (frame ${rf}) is outside this beat (frames ${a0} to ${a1 - 1}); put the reveal on the beat it belongs to`);
    revealFrames.push(rf);
  });
  if (loop && beats.length) {
    const li = beats.length - 1, ls = starts[li];
    if (ls != null && NFest - ls < 24) err(`${beatName(li)}.start`, `the loop beat starts ${NFest - ls} frames before the end; give the hook picture at least 24 frames (0.8 s) to come back`);
    if (ls != null && NFest - ls > 150) warn(`${beatName(li)}`, `the loop beat runs ${((NFest - ls) / FPS).toFixed(1)} s; the payoff should be the last thing said, with the hook picture back for about 1 to 3 s`);
    if (revealFrames.length === 0) warn('beats', 'no beat declares a "reveal": every reveal gets a punch-in zoom and a sound hit (rhythm rule 5)');
  }

  // ---------------------------------------------------------------- the cat
  const cat = S.cat;
  if (!isObj(cat)) err('cat', 'the cat timeline is required ({ scale, opening, moves: [...] })');
  else {
    if (cat.scale != null && (!isNum(cat.scale) || cat.scale < (loop || cut ? 0.28 : 0.2) || cat.scale > (loop || cut ? 0.36 : 0.45))) err('cat.scale', loop || cut ? 'must be 0.28 to 0.36: he is a small presenter inside the explainer (0.34 is about 375 px tall)' : 'must be 0.2 to 0.45 (pixels per rig unit; 0.34 is about 375 px tall)');
    // the opening pose (recorded in the build report; the publish gate refuses a repeat of the previous Short's)
    const op = cat.opening == null ? null : typeof cat.opening === 'string' ? { pose: cat.opening } : cat.opening;
    if (cat.opening == null) { if (loop) err('cat.opening', `is required: the cat's first pose, one of ${OPENINGS.join(', ')} (never the previous Short's)`); }
    else if (!isObj(op) || !OPENINGS.includes(op.pose)) err('cat.opening', `must be one of ${OPENINGS.join(', ')} (or { "pose": ..., "to": "left" | "right" | [x, y] }); got ${JSON.stringify(cat.opening)}`);
    else if (op.to != null && !(Array.isArray(op.to) || ['left', 'right', 'center'].includes(op.to) || /^caption(:[0-9.]+)?$/.test(op.to))) err('cat.opening.to', 'must be "left", "right", "center", "caption:0.3" or [x, y]');
    if (!Array.isArray(cat.moves) || !cat.moves.length) err('cat.moves', 'must be a list of moves');
    else {
      const asides = [];
      cat.moves.forEach((m, i) => {
        const p = `cat.moves[${i}]`;
        if (m.at == null) err(`${p}.at`, 'is required: the word the move starts on');
        const all = [...CAT_MOVES, ...CAT_GESTURES, ...CAT_TOOL_MOVES, ...CAT_TRACKS];
        if (!all.includes(m.do)) { err(`${p}.do`, `"${m.do}" is not a move; use one of ${all.join(', ')}`); return; }
        if (m.do === 'enter' && !ENTER_HOW.includes(m.how ?? 'skid')) err(`${p}.how`, `an entrance is one of ${ENTER_HOW.join(', ')}`);
        if (m.do === 'exit' && !EXIT_HOW.includes(m.how ?? 'zip')) err(`${p}.how`, `an exit is one of ${EXIT_HOW.join(', ')}`);
        if (['hop', 'walk', 'scoot', 'swing', 'fly', 'float', 'skid'].includes(m.do) && m.to == null && m.around == null) err(`${p}.to`, `"${m.do}" needs a destination ("to": "caption", "left", "right", "el:<name>", "dot" or [x, y])`);
        if (['point', 'use', 'push', 'draw'].includes(m.do) && m.target == null) err(`${p}.target`, `a ${m.do} needs a target ("el:subject", "el:<element id>", "dot", [x, y], ...)`);
        if (m.do === 'sign' && !isStr(m.text)) err(`${p}.text`, 'a sign needs its text (a number from the narration)');
        if (m.do === 'sign') { numCheck(`${p}.text`, m.text); numCheck(`${p}.sub`, m.sub); }
        if (m.do === 'expr' && !EXPRESSIONS.includes(m.expr)) err(`${p}.expr`, `must be one of ${EXPRESSIONS.join(', ')}`);
        if (m.do === 'exit' && m.how === 'zip' && m.to != null && !['left', 'right', 'up'].includes(m.to)) err(`${p}.to`, 'a zip exit goes "left", "right" or "up"');
        if (m.do === 'hold' && !isStr(m.tool)) err(`${p}.tool`, `a hold needs the tool's name (one of ${[...knownTools].join(', ')}, or a custom tool defined under "tools")`);
        if (m.tool != null && !knownTools.has(m.tool)) err(`${p}.tool`, `"${m.tool}" is not a tool; use one of ${[...knownTools].join(', ')}, or define it under "tools": { "${m.tool}": { svg, grip, size, angle } }`);
        if (m.scale != null && m.do !== 'aside' && (loop || cut) && (!isNum(m.scale) || m.scale < 0.28 || m.scale > 0.36)) err(`${p}.scale`, 'must be 0.28 to 0.36');
        if (m.do === 'aside') {
          asides.push({ m, i });
          if (m.until == null) err(`${p}.until`, 'an aside needs the last word of the line he says to the viewer');
          if (m.scale != null && (!isNum(m.scale) || m.scale < 0.6 || m.scale > 1.2)) err(`${p}.scale`, 'the aside close-up is 0.6 to 1.2');
        }
        const tg = [m.to, m.target];
        for (const t of tg) if (typeof t === 'string' && !/^(caption(:[0-9.]+)?|left|right|center|up|dot|camera|el:[\w.-]+(:[0-9.]+)?)$/.test(t)) err(p, `target "${t}" is not one of caption, caption:0.3, left, right, center, dot, camera, el:<name>`);
      });
      walkAnchors(cat.moves, 'cat.moves');
      // the fourth-wall aside: once, only when the shot list says so, at most 3 s, never on the hook or a reveal
      if (asides.length && S.fourth_wall !== true) err(`cat.moves[${asides[0].i}].do`, 'an "aside" is only allowed when the shot list says "fourth_wall": true (about one Short every two weeks)');
      if (asides.length > 1) err(`cat.moves[${asides[1].i}].do`, 'at most one aside per Short');
      if (S.fourth_wall === true && !asides.length) warn('fourth_wall', 'is true but the cat has no "aside" move');
      for (const { m, i } of asides) {
        const f0 = anchors[m.at] ?? m.at, uw = W.find((w) => w.f === (anchors[m.until] ?? m.until)), f1 = uw ? uw.fe : (anchors[m.until] ?? m.until);
        if (typeof f0 !== 'number' || typeof f1 !== 'number') continue;
        if (f1 <= f0) err(`cat.moves[${i}].until`, `"${m.until}" is not after "${m.at}"`);
        if (f1 - f0 > 90) err(`cat.moves[${i}].until`, `the aside runs ${((f1 - f0) / FPS).toFixed(2)} s (frames ${f0} to ${f1}); at most 3 s`);
        if (starts[1] != null && f0 < starts[1]) err(`cat.moves[${i}].at`, `the aside starts on frame ${f0}, during the hook (beat 0 ends at frame ${starts[1]}); never on beat 0`);
        const hit = revealFrames.find((rf) => rf >= f0 - 2 && rf <= f1 + 2);
        if (hit != null) err(`cat.moves[${i}].at`, `a reveal word (frame ${hit}) falls inside the aside (frames ${f0} to ${f1}); never on the reveal word`);
      }
      // order: entrances and exits alternate (an opening pose counts as the first entrance)
      const ee = cat.moves.filter((m) => m.do === 'enter' || m.do === 'exit').map((m) => ({ m, f: anchors[m.at] ?? m.at })).sort((a, b) => a.f - b.f);
      ee.forEach((x, i) => { if (i && x.m.do === ee[i - 1].m.do) err('cat.moves', `two ${x.m.do === 'enter' ? 'entrances' : 'exits'} in a row (at "${ee[i - 1].m.at}" and "${x.m.at}"); he must ${x.m.do === 'enter' ? 'exit' : 'enter'} in between`); });
      if (ee.length && ee[0].m.do !== (op ? 'exit' : 'enter')) err('cat.moves', op ? 'the opening pose already puts him on screen: his first entrance or exit must be an "exit"' : 'the first entrance/exit must be an entrance');
      if (loop && op && ee.length && ee[ee.length - 1].m.do !== 'exit') err('cat.moves', 'the Short loops: his last entrance or exit must be an "exit", before the loop beat brings the opening pose back');
      const distinct = new Set([...(op ? [`open ${op.pose}`] : []), ...cat.moves.filter((m) => ![...CAT_TRACKS, 'drop'].includes(m.do)).map((m) => (m.do === 'enter' || m.do === 'exit' ? `${m.do} ${m.how ?? ''}` : m.do === 'hold' ? `hold ${m.tool}` : m.do))]);
      if (distinct.size < 8) err('cat.moves', `only ${distinct.size} different moves (${[...distinct].join(', ')}); use at least 8 (entrances, travels, reactions, tools)`);
    }
  }
  // ---------------------------------------------------------------- the reaction cut-in (timing)
  // At most one per Short (two per long-form chapter), at most 1.2 s, never in the first 2 s, never on a reveal
  // word (it follows the reveal: the word after the number lands) and never over one, inside its beat, never
  // over the fourth-wall aside or another cut-in.
  const cutins = [];
  beats.forEach((b, i) => {
    if (!isObj(b) || !isObj(b.cutin) || b.cutin.at == null) return;
    const f0 = typeof b.cutin.at === 'number' ? b.cutin.at : anchors[b.cutin.at];
    if (f0 == null) return;
    const dur = isNum(b.cutin.for) ? b.cutin.for : 1;
    cutins.push({ i, f0, f1: f0 + Math.round(dur * FPS), p: `${beatName(i)}.cutin` });
  });
  const maxCutins = long ? 2 : 1;
  if (cutins.length > maxCutins) err(`${cutins[maxCutins].p}`, `at most ${maxCutins} cut-in${maxCutins > 1 ? 's' : ''} per ${long ? 'chapter' : 'Short'} (found ${cutins.length}: beats ${cutins.map((c) => c.i).join(', ')}); keep it for the one number or fact that should land hardest`);
  // the reveal words: each beat's "reveal" and the word each giant number lands on ("number.at")
  const revealWords = [];
  beats.forEach((b, i) => {
    if (!isObj(b)) return;
    if (b.reveal != null) { const rf = typeof b.reveal === 'number' ? b.reveal : anchors[b.reveal]; if (rf != null) revealWords.push({ f: rf, what: `the reveal "${b.reveal}" of ${beatName(i)}` }); }
    const nb = b.shot?.number;
    if (isObj(nb) && nb.at != null) { const rf = typeof nb.at === 'number' ? nb.at : anchors[nb.at]; if (rf != null) revealWords.push({ f: rf, what: `the number of ${beatName(i)} (on "${nb.at}")` }); }
  });
  const asideWin = (() => {
    const m = isObj(cat) && Array.isArray(cat.moves) ? cat.moves.find((x) => x && x.do === 'aside') : null; if (!m) return null;
    const f0 = anchors[m.at] ?? m.at, uw = W.find((w) => w.f === (anchors[m.until] ?? m.until)), f1 = uw ? uw.fe : (anchors[m.until] ?? m.until);
    return typeof f0 === 'number' && typeof f1 === 'number' ? [f0, f1 + 4] : null;
  })();
  for (const c of cutins) {
    if (c.f0 < 60) err(`${c.p}.at`, `starts at frame ${c.f0} (${(c.f0 / FPS).toFixed(2)} s); never in the first 2 s (the first frames show the hook)`);
    const a0 = starts[c.i], a1 = starts[c.i + 1] ?? NFest;
    if (a0 != null && (c.f0 < a0 || c.f1 > a1)) err(`${c.p}.at`, `the cut-in (frames ${c.f0} to ${c.f1 - 1}) must sit inside its beat (frames ${a0} to ${a1 - 1}): it covers that beat's shot, which keeps running underneath`);
    for (const r of revealWords) {
      const w = W.find((x) => x.f === r.f), next = w ? W[w.i + 1] : null;
      if (w && c.f0 >= w.f && c.f0 < Math.max(w.fe, w.f + 1)) err(`${c.p}.at`, `lands on ${r.what} itself (frame ${r.f}); the cut-in follows the reveal, never replaces it: put it on the word after it lands${next ? ` ("${next.text}")` : ''}`);
      else if (r.f > c.f0 && r.f < c.f1) err(`${c.p}.for`, `the cut-in (frames ${c.f0} to ${c.f1 - 1}) would hide ${r.what} at frame ${r.f}; it follows the reveal, never covers it`);
    }
    if (asideWin && c.f0 < asideWin[1] && c.f1 > asideWin[0]) err(`${c.p}.at`, `overlaps the fourth-wall aside (frames ${asideWin[0]} to ${asideWin[1]}); keep them apart`);
    for (const d of cutins) if (d !== c && d.i > c.i && c.f0 < d.f1 && c.f1 > d.f0) err(`${d.p}.at`, `overlaps the cut-in of ${beatName(c.i)}`);
    if (!revealWords.some((r) => r.f <= c.f0 && c.f0 - r.f <= 120)) warn(`${c.p}.at`, 'no reveal or number lands in the 4 s before this cut-in; it works best one word after the biggest number lands');
  }

  return { errors, warnings, anchors, words: W, ending, numbersKnown: knownNums };

}
