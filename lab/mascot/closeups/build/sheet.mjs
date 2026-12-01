// sheet.mjs: the overview sheet (mockups.png). Every Short still on top, its long-form still below, the idea's
// name and one line under each, in the order of the ranking in README.md.
// usage: node build/sheet.mjs   (after build/stills.mjs)
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../../../../pipeline/engine/lib/browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '../../..');
const IDEAS = [
  ['reaction', 'Reaction cut-in', '1 s hard cut on the reveal: jaw drop, pin pupils, a double take'],
  ['sideeye', 'Side-eye', 'eyes snap to the claim, the head follows, then a look to the lens'],
  ['tooclose', 'Too close to the lens', 'the aside, pushed: one huge eye, a paw pressed on the glass'],
  ['eyes', 'Eyes only', 'the echo mark as a face: narrowing on the punchline'],
  ['deadpan', 'Deadpan to camera', 'flat lids, one brow, a flat mouth; nothing moves'],
  ['downlink', 'The headset', 'paw on the ear cup as the news arrives; the cold open'],
  ['split', 'Split frame', 'his face in one panel, his eyes on the diagram'],
  ['think', 'Thinking', 'paw on chin, eyes up, the next diagram as a thought'],
];
const font = (f) => `url(data:font/woff2;base64,${readFileSync(path.join(REPO, 'pipeline/engine/anime/fonts', f)).toString('base64')}) format('woff2')`;
const W = 380, GAP = 24, PAD = 56;
const cols = IDEAS.map(([k, name, line], i) => `
  <div class="col">
    <img class="s" src="../stills/${k}_short.png">
    <img class="l" src="../stills/${k}_long.png">
    <div class="name"><span class="num">${String(i + 1).padStart(2, '0')}</span> ${name}</div>
    <div class="line">${line}</div>
  </div>`).join('');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Archivo';src:${font('archivo.woff2')};font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:'IBM Plex Mono';src:${font('plexmono-500.woff2')};font-weight:500}
html,body{margin:0;background:#0B0B0C;color:#F2EFE8}
#sheet{padding:${PAD}px;width:${IDEAS.length * W + (IDEAS.length - 1) * GAP}px}
.head{display:flex;align-items:baseline;gap:28px;margin-bottom:36px}
.kick{font-family:'IBM Plex Mono';font-size:26px;letter-spacing:2px;color:#F2EFE8}
.dots{display:inline-block;width:22px;height:22px;border-radius:50%;background:#F5B83D;margin-right:8px;vertical-align:-3px}
.ring{display:inline-block;width:14px;height:14px;border-radius:50%;border:4px solid #F5B83D;margin-right:14px;vertical-align:-3px}
h1{font-family:'Archivo';font-weight:800;font-stretch:112%;font-size:64px;margin:0;line-height:1}
h1 b{color:#F5B83D;font-weight:800}
.row{display:flex;gap:${GAP}px}
.col{width:${W}px}
.s{width:${W}px;height:${Math.round((W * 1920) / 1080)}px;display:block;outline:1px solid #2a2a2a}
.l{width:${W}px;height:${Math.round((W * 1080) / 1920)}px;display:block;margin-top:12px;outline:1px solid #2a2a2a}
.name{font-family:'Archivo';font-weight:700;font-size:30px;margin-top:18px;line-height:1.1}
.num{color:#F5B83D;font-family:'IBM Plex Mono';font-weight:500;font-size:24px;margin-right:6px}
.line{font-family:'IBM Plex Mono';font-size:18px;line-height:26px;color:#B9B6AE;margin-top:8px}
.foot{font-family:'IBM Plex Mono';font-size:18px;color:#8C8A85;margin-top:30px}
</style></head><body><div id="sheet">
<div class="head"><span class="kick"><span class="dots"></span><span class="ring"></span>DOWNLINK CAT · MASCOT CLOSE-UPS · DEC 1, 2026</span></div>
<div class="head" style="margin-top:-18px"><h1>Close-ups: <b>personality in the face</b></h1></div>
<div class="row">${cols}</div>
<div class="foot">Ranked best to weakest. Top: the Short frame (1080 x 1920). Below: the same idea in long-form (1920 x 1080). Lines are from the Nov 30 ISS Short and chapter; photos NASA. lab/mascot/closeups/</div>
</div></body></html>`;
const file = path.join(ROOT, 'pages', 'sheet.html');
writeFileSync(file, html);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' });
await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => null))); });
const el = await page.$('#sheet');
await el.screenshot({ path: path.join(ROOT, 'mockups.png') });
await browser.close();
console.log('wrote mockups.png');
