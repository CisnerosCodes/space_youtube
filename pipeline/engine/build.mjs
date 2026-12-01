// build.mjs: turns a director's shot list into one self-contained anim.html (the render contract:
// window.renderAt(t), a pure function of t, 30 fps, 1080 x 1920) and out/cues.json for lab/sound/mix.py.
//
// usage: node pipeline/engine/build.mjs <short_dir> [--no-check] [--allow-lint]
//   "style": "classic" (the house style and the default: this file, runtime/ and shots/) or "anime" (the
//   archive: lib/build_anime.mjs and anime/, only when the shot list says "style": "anime")
//   reads  <short_dir>/shotlist.json, <short_dir>/captions.json (pipeline/engine/align_captions.mjs output),
//          the image files named in shotlist.assets (paths relative to <short_dir>), the fact table in "facts"
//   writes <short_dir>/anim.html, <short_dir>/out/cues.json, <short_dir>/out/build_report.json,
//          out/loop_first.png and out/loop_last.png (loop ending), and a clean custom cat tool into
//          pipeline/engine/tools_library/<name>.json
//
// Steps: validate the shot list against the narration (specific errors, nothing written on failure);
// prepare images (WebP, at most 3200 px, inlined); assemble the page from runtime/ and shots/ plus the
// v3 mascot bundle and the inlined fonts; then open it in headless Chromium to run the checks:
// boot errors, every frame of the picture drawn once (a frame that throws fails the build), the cat lint (caption words, photo subjects, safe zone), the cat's share of the runtime and
// number of different moves, text inside the safe zone, empty bottom halves, the curated cue list, and for
// a loop ending the rhythm and loop checks (the first frame is moving, the longest static hold of the
// picture, the length on the 120 BPM beat grid, the tail after the last word, and the loop similarity of
// the last frame against frame 0). Exit 1 when a check fails (anim.html is still written so stills can be
// looked at).
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { validate, validateTool, endingOf, SERIES_COLORS } from './lib/validate.mjs';
import { heroChecks } from './lib/validate_hero.mjs';
import { launch, newPage } from './lib/browser.mjs';
import { bundle } from '../../lab/mascot/v3/build/bundle.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = process.argv.slice(2);
const shortDir = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const noCheck = args.includes('--no-check'), allowLint = args.includes('--allow-lint');
const LOOP_MIN_SIMILARITY = 0.97;      // tuned on shorts/2026-11-30-iss-falling (see README, "Loop check")
const t0 = Date.now();

function fail(title, list) {
  console.error(`build FAILED: ${title}`);
  for (const e of list) console.error('  - ' + e);
  process.exit(1);
}

// ---------------------------------------------------------------- read and validate
const slPath = path.join(shortDir, 'shotlist.json');
if (!existsSync(slPath)) fail('no shot list', [`${slPath} does not exist`]);
let shotlist;
try { shotlist = JSON.parse(readFileSync(slPath, 'utf8')); } catch (e) { fail('shotlist.json is not valid JSON', [e.message]); }
// style: "classic" is the house style and the default; "anime" (the archive) only when the shot list says so.
const style = shotlist.style ?? 'classic';
if (!['anime', 'classic'].includes(style)) fail('unknown style', [`style: must be "classic" or "anime" (got ${JSON.stringify(shotlist.style)})`]);
if (style === 'anime') {
  const { buildAnime } = await import('./lib/build_anime.mjs');
  process.exit(await buildAnime(shortDir, { ...shotlist, style: 'anime' }, { noCheck, slPath }));
}
const capPath = path.resolve(shortDir, shotlist.captions ?? 'captions.json');
if (!existsSync(capPath)) fail('no captions', [`${capPath} does not exist; run pipeline/engine/align_captions.mjs first`]);
const captions = JSON.parse(readFileSync(capPath, 'utf8'));

// the cat's tools: built in (runtime/tools.js), the library (tools_library/*.json), and the shot list's own
const builtinTools = new Function(readFileSync(path.join(HERE, 'runtime/tools.js'), 'utf8') + '\nreturn CAT_TOOLS;')();
const libDir = path.join(HERE, 'tools_library');
const libTools = {};
if (existsSync(libDir)) for (const f of readdirSync(libDir).filter((x) => x.endsWith('.json'))) {
  try {
    const t = JSON.parse(readFileSync(path.join(libDir, f), 'utf8')), nm = f.replace(/\.json$/, ''), errs = [];
    validateTool(nm, t, (p, m) => errs.push(`${p}: ${m}`), `tools_library/${f}`);
    if (errs.length) console.warn(`warning: ${errs[0]} (library tool ignored)`); else libTools[nm] = t;
  } catch (e) { console.warn(`warning: tools_library/${f} is not valid JSON (ignored)`); }
}
for (const nm of Object.keys(shotlist.tools ?? {})) if (builtinTools[nm]) fail('a custom tool uses a built-in name', [`tools.${nm}: "${nm}" is a built-in tool; choose another name`]);
const { errors, warnings, anchors } = validate(shotlist, captions, shortDir, {
  bedsJson: path.join(ROOT, 'lab/sound/beds/beds.json'), toolNames: [...Object.keys(builtinTools), ...Object.keys(libTools)], heroChecks,
});
for (const w of warnings) console.warn('warning: ' + w);
if (errors.length) fail(`${errors.length} problem${errors.length > 1 ? 's' : ''} in ${path.relative(process.cwd(), slPath)}`, errors);
const ending = endingOf(shotlist);
const format = shotlist.format === 'long' ? 'long' : 'short';
const SIZE = format === 'long' ? [1920, 1080] : [1080, 1920];
const usedTools = new Set((shotlist.cat?.moves ?? []).map((m) => m.tool).filter(Boolean));
const customTools = { ...Object.fromEntries(Object.entries(libTools).filter(([nm]) => usedTools.has(nm))), ...(shotlist.tools ?? {}) };

// ---------------------------------------------------------------- images
const outDir = path.join(shortDir, 'out');
const cacheDir = path.join(outDir, 'build');
mkdirSync(cacheDir, { recursive: true });
const used = new Set();
(function collect(node) {
  if (Array.isArray(node)) node.forEach(collect);
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { if (['image', 'icon'].includes(k) && typeof v === 'string') used.add(v); else collect(v); }
})(shotlist.beats);
const IMAGES = {};
for (const name of used) {
  const a = shotlist.assets?.[name];
  if (!a) fail('an image is not in assets', [`"${name}" is used by a beat but "assets" has no such entry`]);
  const src = path.resolve(shortDir, a.file);
  const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', src]).toString().trim();
  const [w, h] = probe.split('x').map(Number);
  const MAX = 3200, sc = Math.min(1, MAX / Math.max(w, h));
  let file = src, mime = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' }[path.extname(src).toLowerCase()];
  if (sc < 1 || !mime) {
    const key = createHash('md5').update(src + statSync(src).mtimeMs + MAX).digest('hex').slice(0, 10);
    file = path.join(cacheDir, `${name}_${key}.webp`);
    if (!existsSync(file)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', `scale=${Math.round(w * sc)}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '90', file]);
    mime = 'image/webp';
  }
  IMAGES[name] = {
    src: `data:${mime};base64,` + readFileSync(file).toString('base64'),
    credit: a.credit, focus: a.focus ?? null, kind: a.kind ?? 'photo',
    crop: a.crop ? a.crop.map((v) => v * sc) : null,
  };
}

// ---------------------------------------------------------------- assemble the page
const { js: rig, info: rigInfo } = bundle();
const read = (p) => readFileSync(path.join(HERE, p), 'utf8');
// fonts are inlined (the page needs no network): Archivo (variable width 62 to 125) and IBM Plex Mono 500
const font = (f) => `url(data:font/woff2;base64,${readFileSync(path.join(HERE, 'anime/fonts', f)).toString('base64')}) format('woff2')`;
const fonts = [
  `@font-face{font-family:'Archivo';src:${font('archivo.woff2')};font-weight:100 900;font-stretch:62% 125%;font-style:normal;font-display:block}`,
  `@font-face{font-family:'IBM Plex Mono';src:${font('plexmono-500.woff2')};font-weight:500;font-style:normal;font-display:block}`,
].join('\n  ');
const SHOT_FILES = ['number', 'hero', 'photo', 'bars', 'diagram', 'points', 'cards', 'orbit', 'scale', 'cutaway', 'gauge', 'graph', 'loop'];
const runtime = [read('runtime/tools.js'), read('runtime/core.js'), ...SHOT_FILES.map((f) => read(`shots/${f}.js`)), read('runtime/boot.js')].join('\n');
const PLAN = { ...shotlist, style: 'classic', format, ending, anchors, tools: customTools };
let html = read('runtime/page.html');
const put = (key, val) => { if (!html.includes(key)) throw new Error('placeholder missing: ' + key); html = html.replace(key, () => val); };
put('__TITLE__', String(shotlist.title).replace(/[<&]/g, ''));
put('__BUILDINFO__', `shotlist ${path.basename(slPath)}, captions ${path.basename(capPath)} (${captions.duration} s), ending ${ending}, mascot v3 ${rigInfo}, ${new Date().toISOString().slice(0, 10)}`);
put('/*__FONTS__*/', fonts);
put('/*__PLAN__*/null', JSON.stringify(PLAN));
put('/*__CAPTIONS__*/null', JSON.stringify(captions));
put('/*__IMAGES__*/null', JSON.stringify(IMAGES));
put('/*__RIG__*/', rig);
put('/*__RUNTIME__*/', runtime);
const htmlPath = path.join(shortDir, 'anim.html');
writeFileSync(htmlPath, html);
console.log(`wrote ${path.relative(process.cwd(), htmlPath)} (${(html.length / 1e6).toFixed(2)} MB; ${shotlist.beats.length} beats, ${Object.keys(IMAGES).length} images, format ${format} ${SIZE.join(' x ')}, ending ${ending})`);
if (noCheck) process.exit(0);

// ---------------------------------------------------------------- checks in headless Chromium
const browser = await launch();
const page = await newPage(browser, SIZE);
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(e.message));
await page.goto(pathToFileURL(htmlPath).href + '?t=0', { waitUntil: 'load' });
const res = await page.evaluate(async () => {
  try { await window.__ready; } catch (e) { return { boot: String(e && e.stack || e) }; }
  if (window.__bootError) return { boot: window.__bootError };
  const lint = window.SD.lintCat(), scan = window.SD.frameScan();
  return {
    NF: window.SD.NF, beats: window.SD.BEATS, cues: window.CUES, lint, ending: window.SD.ending, lastWordEnd: window.SD.lastWordEnd,
    layout: window.SD.checkLayout(), fill: window.SD.checkFill(), motion: scan.motion, creditAudit: scan.creditAudit,
    chunks: window.SD.CHUNKS.map((c) => ({ f0: c.f0, f1: c.f1, aside: !!c.aside, text: c.lines.map((l) => l.map((w) => w.text).join(' ')).join(' / ') })),
  };
});
if (res.boot || consoleErrors.length) { await browser.close(); fail('the page did not start', [res.boot, ...consoleErrors].filter(Boolean)); }

const problems = [], notes = [];
const loop = ending === 'loop';
const NF = res.NF;
// ---- the loop: frame 0 against the last frame (captions hidden: they differ at the join by design), and the
// size of the step across the loop point against the steps on either side of it (the drift must not jump)
let loopReport = null;
if (loop) {
  const shot = async (f, file) => { await page.evaluate((t) => { window.SD.hideCaptions(true); window.renderAt(t); }, f / 30); await page.screenshot({ path: file }); };
  const small = (file) => execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=135:240:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 });
  const firstPng = path.join(outDir, 'loop_first.png'), lastPng = path.join(outDir, 'loop_last.png');
  const tmpA = path.join(cacheDir, 'loop_a.png'), tmpB = path.join(cacheDir, 'loop_b.png');
  await shot(NF - 2, tmpA); await shot(NF - 1, lastPng); await shot(0, firstPng); await shot(1, tmpB);
  await page.evaluate(() => window.SD.hideCaptions(false));
  const [pa, pl, pf, pb] = [tmpA, lastPng, firstPng, tmpB].map(small);
  const mad = (x, y) => { let s = 0; for (let i = 0; i < x.length; i++) s += Math.abs(x[i] - y[i]); return s / x.length; };
  // similarity: Pearson correlation of the two downscaled frames (135 x 240, RGB), 1.0 = identical; a pair of
  // nearly flat frames falls back to 1 - mean absolute difference / 255
  const corr = (x, y) => {
    let mx = 0, my = 0; for (let i = 0; i < x.length; i++) { mx += x[i]; my += y[i]; } mx /= x.length; my /= y.length;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    if (sxx / x.length < 4 || syy / x.length < 4) return 1 - mad(x, y) / 255;
    return Math.max(0, sxy / Math.sqrt(sxx * syy));
  };
  loopReport = {
    similarity: +corr(pl, pf).toFixed(4), firstFrame: 0, lastFrame: NF - 1, threshold: LOOP_MIN_SIMILARITY, meanAbsDiff: +mad(pl, pf).toFixed(3),
    stepBefore: +mad(pa, pl).toFixed(3), stepAcross: +mad(pl, pf).toFixed(3), stepAfter: +mad(pf, pb).toFixed(3),
    firstPng: path.relative(shortDir, firstPng), lastPng: path.relative(shortDir, lastPng), captions: 'hidden for the comparison', pngSize: '540 x 960 (half size)',
  };
  // the join passes when the two frames match (similarity at least 0.97), or, when something on screen is moving
  // fast across the loop point (a cat entrance in progress), when they nearly match (at least 0.93) and the step
  // across the join is no larger than the motion on either side of it
  // keep the two frames for the reviewer at half size (the full-size screenshots are 3 MB each)
  for (const f of [firstPng, lastPng]) { const t = f.replace(/\.png$/, '.half.png'); execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', f, '-vf', 'scale=540:960:flags=lanczos', t]); renameSync(t, f); }
  const sideMax = Math.max(loopReport.stepBefore, loopReport.stepAfter);
  loopReport.continuous = loopReport.stepAcross <= 1.6 * sideMax + 0.2;
  loopReport.ok = loopReport.similarity >= LOOP_MIN_SIMILARITY || (loopReport.similarity >= 0.93 && loopReport.continuous);
  if (!loopReport.ok) problems.push(`the loop is visible: the last frame (${NF - 1}) matches frame 0 with similarity ${loopReport.similarity} (at least ${LOOP_MIN_SIMILARITY}); look at out/loop_last.png and out/loop_first.png. The loop beat must bring the whole hook composition back (picture, hook text, the cat's opening pose) before the last frame`);
  const side = Math.max(0.05, (loopReport.stepBefore + loopReport.stepAfter) / 2);
  if (loopReport.stepAcross > 3 * side + 0.4) notes.push(`the step across the loop point (${loopReport.stepAcross}) is larger than the steps before (${loopReport.stepBefore}) and after it (${loopReport.stepAfter}); something still jumps at the join`);
}
await browser.close();

const L = res.lint;
const ranges = (fs) => { const out = []; for (const f of fs) { const r = out[out.length - 1]; if (r && f <= r[1] + 1) r[1] = f; else out.push([f, f]); } return out.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', '); };
const hard = L.hits.filter((h) => !h.exempt && !h.transit && h.kind !== 'safe');
const transitHits = L.hits.filter((h) => !h.exempt && h.transit);
if (transitHits.length) notes.push(`cat crosses a subject mid-travel (hop, walk, skid...) on ${new Set(transitHits.map((h) => h.frame)).size} frames: ${ranges([...new Set(transitHits.map((h) => h.frame))])}; look at these stills`);
const byKind = {};
for (const h of hard) (byKind[h.kind] ??= []).push(h.frame);
for (const [kind, fs] of Object.entries(byKind)) (allowLint ? notes : problems).push(`cat covers a ${kind === 'caption' ? 'caption line' : 'photo subject or number'} on ${fs.length} frames: ${ranges(fs)} (move him with "to", or choose another spot; frames during entrances and exits are exempt)`);
const safeHits = L.hits.filter((h) => !h.exempt && h.kind === 'safe');
if (safeHits.length) notes.push(`cat leaves the safe zone on ${safeHits.length} frames outside entrances and exits: ${ranges(safeHits.map((h) => h.frame))}`);
for (const pr of L.problems ?? []) problems.push(pr);
const shareMin = loop || ending === 'cut' ? 0.25 : 0.4;
if (L.share < shareMin || L.share > 0.6) problems.push(`cat on screen ${(L.share * 100).toFixed(1)}% of the runtime (${L.framesOn} of ${NF} frames); the target is ${shareMin * 100} to 60%. Windows: ${L.windows.map((w) => w.join('-')).join(', ')}`);
if (L.moves.length < 8) problems.push(`cat uses ${L.moves.length} different moves (${L.moves.join(', ')}); at least 8`);
const lay = res.layout;
if (lay.length) {
  const g = {}; for (const p of lay) (g[`${p.beat} ${p.kind}`] ??= []).push(p);
  const zone = format === 'long' ? 'x 96 to 1824 / y 54 to 812' : 'x 80 to 900 / y 240 to 1160';
  for (const [k2, ps] of Object.entries(g)) problems.push(`text outside ${zone} in beat ${k2.split(' ')[0]} (${k2.split(' ')[1]}): frames ${ranges(ps.map((p) => p.frame))}, e.g. ${JSON.stringify(ps[0].rect)}`);
}
// ---- credit audit: every image drawn on a frame has its exact credit in the slot on that frame; a frame of
// line art shows its source (measured in the page from what is drawn and what the slot shows)
const CA = res.creditAudit;
const creditAudit = { photoFrames: CA.photoFrames, photoMisses: CA.photoMisses, sourceFrames: CA.sourceFrames, sourceMisses: CA.sourceMisses, examples: CA.examples, emptyFrames: CA.emptyFrames, duplicateFrames: CA.duplicateFrames,
  ...(CA.cutinFrames ? { cutinFrames: CA.cutinFrames, cutinMisses: CA.cutinMisses } : {}) };
if (CA.photoMisses) problems.push(`credit audit: a photo is on screen without its exact credit on ${CA.photoMisses} frame${CA.photoMisses > 1 ? 's' : ''}, first at frame ${CA.examples.find((e) => e.asset)?.frame} (asset "${CA.examples.find((e) => e.asset)?.asset}", credit "${CA.examples.find((e) => e.asset)?.credit}"; the slot shows ${JSON.stringify(CA.examples.find((e) => e.asset)?.slot)})`);
if (CA.sourceMisses) problems.push(`credit audit: ${CA.sourceMisses} frame${CA.sourceMisses > 1 ? 's' : ''} of line art show no "Source: ..." line, first at frame ${CA.examples.find((e) => !e.asset)?.frame}; give the beat a "source"`);
if (CA.cutinMisses) problems.push(`credit audit: the credit slot shows an entry on ${CA.cutinMisses} cut-in frame${CA.cutinMisses > 1 ? 's' : ''}, where no photo and no line art is drawn (first at frame ${CA.examples.find((e) => e.cutin)?.frame})`);
if (CA.duplicateFrames) notes.push(`the credit slot repeats an entry on ${CA.duplicateFrames} frames`);
const emptyB = {};
for (const x of res.fill) if (x.emptyShare > 0.4) (emptyB[x.beat] ??= []).push(x.frame);
for (const [b, fs] of Object.entries(emptyB)) notes.push(`beat ${b}: more than 40% of the band ${format === 'long' ? 'y 330 to 790' : 'y 640 to 1150'} is empty (no picture, no line art, no cat) on frames ${ranges(fs)} (fill the frame: a larger lens, a lower diagram, the cat)`);
const cueMin = Math.round((12 * NF) / (35 * 30)), cueMax = Math.round((18 * NF) / (35 * 30));
if (res.cues.length < cueMin || res.cues.length > cueMax) notes.push(`${res.cues.length} cues; ${cueMin} to ${cueMax} expected for ${(NF / 30).toFixed(1)} s`);

// ---- rhythm (the machine-checkable rules): frame 0 is moving, no long static hold of the picture, the beat grid, the tail
const STILL = 0.03;                     // mean luminance change per frame (0..255, at 108 x 192) under which the picture is static
const m = res.motion;
let hold = { frames: 0, at: 0 }, run = 0, runAt = 0;
for (const x of m) { if (x.d < STILL) { if (!run) runAt = x.f - 1; run += 1; if (run > hold.frames) hold = { frames: run, at: runAt }; } else run = 0; }
const firstMotion = m.length ? Math.max(...m.slice(0, 6).map((x) => x.d)) : 0;
const reveals = res.beats.filter((b) => b.reveal != null).map((b) => ({ beat: b.id, frame: b.reveal, word: captions.words.find((w) => Math.round(w.start * 30) === b.reveal)?.text ?? null }));
const tailS = +((NF - res.lastWordEnd) / 30).toFixed(3);
const rhythm = {
  firstFrameMoving: firstMotion >= STILL, firstFrameMotion: +firstMotion.toFixed(3),
  pictureHoldMaxS: +(hold.frames / 30).toFixed(2), pictureHoldAtFrame: hold.at, pictureHoldLimitS: format === 'long' ? 6 : 3, stillThreshold: STILL,
  meanPictureMotion: +(m.reduce((s, x) => s + x.d, 0) / Math.max(1, m.length)).toFixed(3),
  reveals, lastWordEndS: +(res.lastWordEnd / 30).toFixed(3), tailS, beats120: NF / 15, onBeatGrid: NF % 15 === 0,
};
if (loop) {
  if (!rhythm.firstFrameMoving) problems.push(`the first frame is not moving (picture change ${rhythm.firstFrameMotion} per frame over frames 0 to 6; at least ${STILL}): open on a push or a drift in progress, never a still`);
  if (rhythm.pictureHoldMaxS > 3) problems.push(`the picture holds still for ${rhythm.pictureHoldMaxS} s from frame ${hold.at} (at most 3 s; a visual change every 1.5 to 2.5 s): add a camera key, an element that draws in, a new shot or a reveal`);
  if (!rhythm.onBeatGrid) problems.push(`the length (${NF} frames) is not a whole number of beats at 120 BPM (15 frames)`);
  if (tailS > 0.9) problems.push(`${tailS} s of tail after the last word (at most 0.9 s)`);
} else if (ending === 'cut') {
  // a long-form chapter: a visual change every 3 to 5 s, no static hold of the picture over 6 s; it ends about 0.3 s after its last word
  if (rhythm.pictureHoldMaxS > 6) problems.push(`the picture holds still for ${rhythm.pictureHoldMaxS} s from frame ${hold.at} (at most 6 s in the long format; a visual change every 3 to 5 s): add a camera key, an element that draws in, a new shot or a reveal`);
  if (tailS > 0.5) problems.push(`${tailS} s of tail after the last word (a chapter ends about 0.3 s after it)`);
} else if (rhythm.pictureHoldMaxS > 3) notes.push(`the picture holds still for ${rhythm.pictureHoldMaxS} s from frame ${hold.at}`);

// ---- a custom tool that built cleanly goes into the library, so later Shorts can use it by name
const savedTools = [];
if (!problems.length && shotlist.tools) {
  mkdirSync(libDir, { recursive: true });
  for (const [nm, t] of Object.entries(shotlist.tools)) {
    const file = path.join(libDir, `${nm}.json`), body = JSON.stringify({ ...t, note: t.note ?? `from ${path.relative(ROOT, shortDir)} (${shotlist.title})` }, null, 1) + '\n';
    if (existsSync(file)) { const old = JSON.parse(readFileSync(file, 'utf8')); if (old.svg !== t.svg) notes.push(`tools_library/${nm}.json already holds a different drawing; it was left as it is (rename the tool to save this one)`); continue; }
    writeFileSync(file, body); savedTools.push(nm);
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, 'cues.json'), JSON.stringify(res.cues, null, 1));
const asideMove = (shotlist.cat?.moves ?? []).find((mv) => mv.do === 'aside');
const report = {
  built: new Date().toISOString(), shortDir: path.relative(ROOT, shortDir), style: 'classic', format, size: SIZE, ending,
  series: shotlist.series, seriesColor: SERIES_COLORS[shotlist.series] ?? null, bed: shotlist.bed,
  frames: NF, seconds: +(NF / 30).toFixed(3), buildSeconds: +((Date.now() - t0) / 1000).toFixed(1),
  hook: shotlist.hook ? { type: shotlist.hook.type, text: shotlist.hook.text, lines: shotlist.hook.lines ?? null } : null,
  fourthWall: !!asideMove, aside: L.aside ?? null,
  creditAudit,
  loop: loopReport, rhythm,
  next: shotlist.beats.filter((b) => b.next).map((b) => ({ beat: b.id, text: b.next.text, date: b.next.date })),
  beats: res.beats, chunks: res.chunks, cues: res.cues.length,
  cat: { opening: L.opening ?? null, share: L.share, framesOn: L.framesOn, windows: L.windows, moves: L.moves,
    tools: [...new Set((shotlist.cat?.moves ?? []).map((mv) => mv.tool).filter(Boolean))], customTools: Object.keys(shotlist.tools ?? {}), savedToLibrary: savedTools,
    cutins: (L.cutins ?? []).map((c) => ({ frame: c.frame, face: c.face, seconds: c.seconds, end: c.end, take: c.take, ground: c.ground, beat: c.beat, scale: c.k, mouthReach: c.mouthReach })),
    loopFrom: L.loopFrom ?? null, hits: L.hits.length, hardHits: hard.length, exemptHits: L.hits.filter((h) => h.exempt).length },
  problems, notes, warnings,
  qaFrames: [...new Set([...res.beats.flatMap((b) => [b.T0, b.word, Math.min(NF - 1, b.T0 + (b.transition.N || 0)), Math.round((b.word + b.T1) / 2), Math.max(0, b.T1 - 1)]), ...reveals.flatMap((r) => [r.frame, r.frame + 3]), ...(L.aside ? [L.aside.f0 + 8, Math.round((L.aside.f0 + L.aside.f1) / 2), L.aside.f1 + 3] : []), ...(L.cutins ?? []).flatMap((c) => [c.frame - 1, c.frame, c.frame + 2, c.take + 2, c.end - 1, c.end]), NF - 1])].filter((f) => f >= 0 && f < NF).sort((a, b) => a - b),
};
writeFileSync(path.join(outDir, 'build_report.json'), JSON.stringify(report, null, 1));
writeFileSync(path.join(outDir, 'cat_lint.json'), JSON.stringify(L, null, 1));
console.log(`${NF} frames (${(NF / 30).toFixed(2)} s); ${res.beats.length} beats; ${res.cues.length} cues -> out/cues.json`);
console.log(`cat: ${L.opening ? `opening "${L.opening}", ` : ''}${(L.share * 100).toFixed(1)}% on screen, ${L.moves.length} different moves (${L.moves.join(', ')}); lint ${hard.length} frames, ${L.hits.filter((h) => h.exempt).length} exempt (entrances/exits)`);
for (const c of L.cutins ?? []) console.log(`cut-in: "${c.face}" on ${c.ground}, frames ${c.frame} to ${c.end - 1} (${c.seconds} s, beat ${c.beat}), double take at frame ${c.take}, scale ${c.k} (mouth ${c.mouthReach} rig units below the eye line)`);
console.log(`credits: ${CA.photoFrames} frames with a photo (${CA.photoMisses} without its credit), ${CA.sourceFrames} frames of line art (${CA.sourceMisses} without a source)${CA.cutinFrames ? `, ${CA.cutinFrames} cut-in frames (${CA.cutinMisses} with a credit)` : ''}`);
if (loop) console.log(`loop: similarity ${loopReport.similarity} (frame ${NF - 1} against frame 0); steps before / across / after the join ${loopReport.stepBefore} / ${loopReport.stepAcross} / ${loopReport.stepAfter}; tail ${tailS} s; ${NF / 15} beats at 120 BPM`);
console.log(`rhythm: first frame motion ${rhythm.firstFrameMotion}; longest static hold of the picture ${rhythm.pictureHoldMaxS} s (frame ${hold.at}); ${reveals.length} reveal${reveals.length === 1 ? '' : 's'}${shotlist.hook ? `; hook "${shotlist.hook.type}"` : ''}`);
for (const sv of savedTools) console.log(`saved the custom tool "${sv}" to pipeline/engine/tools_library/${sv}.json`);
for (const n of notes) console.log('note: ' + n);
console.log('QA frames (beat boundaries): ' + report.qaFrames.join(','));
if (problems.length) fail(`${problems.length} check${problems.length > 1 ? 's' : ''} failed (anim.html was written; see out/build_report.json)`, problems);
console.log(`build OK in ${report.buildSeconds} s`);
