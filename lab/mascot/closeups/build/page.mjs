// page.mjs: builds one self-contained HTML page per (scene, format) for the close-up mockups.
// Each page runs from file:// with no network: the v3 rig bundle (M_core, M_cat, M_actor), the close-up
// fork (M_close), the scene code (src/scenes.js), Archivo and IBM Plex Mono inlined, and photos loaded
// from the repo by relative path. Every page exposes window.renderAt(t) (a pure function of t), so the
// same page gives the stills (build/shot.mjs at one t) and the animated tests (lab/ultra/render_fast.mjs).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '../../v3/build/bundle.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const REPO = path.resolve(ROOT, '../../..');

export function closeBundle() {
  const src = readFileSync(path.join(ROOT, 'rig/close.mjs'), 'utf8');
  const imps = [...src.matchAll(/^import\s*\{([\s\S]*?)\}\s*from\s*'[^']*core\.mjs';?/gm)];
  const pre = imps.map((m) => `const { ${m[1].replace(/\s+/g, ' ').trim()} } = M_core;`).join('\n');
  const exps = [...src.matchAll(/^export\s+(?:const|function|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  const body = src.replace(/^import\s*\{[\s\S]*?\}\s*from\s*'[^']+';?/gm, '').replace(/^export\s+/gm, '');
  return `const M_close = (() => {\n${pre}\n${body}\nreturn { ${exps.join(', ')} };\n})();\n`;
}

const font = (f) => `url(data:font/woff2;base64,${readFileSync(path.join(REPO, 'pipeline/engine/anime/fonts', f)).toString('base64')}) format('woff2')`;
const FONTS = `@font-face{font-family:'Archivo';src:${font('archivo.woff2')};font-weight:100 900;font-stretch:62% 125%;font-style:normal;font-display:block}`
  + `@font-face{font-family:'IBM Plex Mono';src:${font('plexmono-500.woff2')};font-weight:500;font-style:normal;font-display:block}`;

export function buildPage(scene, fmt) {
  const long = fmt === 'long', W = long ? 1920 : 1080, H = long ? 1080 : 1920;
  // house chrome positions from pipeline/engine/runtime/core.js (L for short and long)
  const L = long
    ? { kx: 96, ky: 58, capTop: 820, capPx: 62, capLH: 68, padX: 14, padY: 6, gap: 6, credBottom: 1026, kPx: 24 }
    : { kx: 80, ky: 246, capTop: 1196, capPx: 90, capLH: 96, padX: 16, padY: 8, gap: 8, credBottom: 1498, kPx: 28 };
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>closeup ${scene} ${fmt}</title>
<style>
${FONTS}
:root { --ink: #0B0B0C; --paper: #F2EFE8; --amber: #F5B83D; --muted: #8C8A85; }
html, body { margin: 0; background: var(--ink); }
#stage { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: var(--ink); color: var(--paper); font-family: 'Archivo', sans-serif; }
.layer { position: absolute; left: 0; top: 0; }
#photos img { position: absolute; display: none; }
.mono { font-family: 'IBM Plex Mono', monospace; font-weight: 500; }
.box { background: var(--ink); }
#caps { position: absolute; left: ${L.kx}px; top: ${L.capTop}px; display: flex; flex-direction: column; align-items: flex-start; gap: ${L.gap}px; }
.line { padding: ${L.padY}px ${L.padX}px; background: rgba(11,11,12,0.88); font-weight: 700; font-stretch: 100%; font-size: ${L.capPx}px; line-height: ${L.capLH}px; white-space: nowrap; }
.w { color: var(--paper); }
.w.on { color: var(--amber); }
.aside { transform: rotate(-2deg); transform-origin: 0 50%; }
.aside .line { background: var(--paper); }
.aside .w { color: var(--ink); }
.aside .w.on { color: var(--ink); box-shadow: inset 0 -${long ? 7 : 10}px 0 var(--amber); }
#kicker { position: absolute; left: ${L.kx}px; top: ${L.ky}px; display: flex; align-items: center; gap: 12px; padding: 8px 16px 8px 12px; font-size: ${L.kPx}px; line-height: 36px; text-transform: uppercase; white-space: nowrap; }
#credit { position: absolute; left: ${L.kx}px; bottom: ${H - L.credBottom}px; display: none; padding: 6px 12px; font-size: 24px; line-height: 28px; }
</style></head>
<body><div id="stage">
<div id="photos" class="layer" style="width:${W}px;height:${H}px"></div>
<svg id="art" class="layer" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:hidden"></svg>
<div class="mono box" id="kicker"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 14 A9 9 0 1 0 23 14 A9 9 0 1 0 5 14 M14 1 V27 M1 14 H27" fill="none" stroke="#F5B83D" stroke-width="3"></path></svg><span id="kText"></span></div>
<div id="caps"></div>
<div class="mono box" id="credit"></div>
<svg id="top" class="layer" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:hidden"></svg>
</div>
<script>
${bundle().js}
${closeBundle()}
const FMT = { name: '${fmt}', long: ${long}, W: ${W}, H: ${H} };
window.SD = { size: [${W}, ${H}] };
${readFileSync(path.join(ROOT, 'src/scenes.js'), 'utf8')}
${readFileSync(path.join(ROOT, 'src/frame.js'), 'utf8')}
mount(${JSON.stringify(scene)});
</script>
</body></html>`;
  mkdirSync(path.join(ROOT, 'pages'), { recursive: true });
  const out = path.join(ROOT, 'pages', `${scene}_${fmt}.html`);
  writeFileSync(out, html);
  return out;
}
