// Three thumbnail variants for the episode (1280 x 720): a real image, at most 4 large words, readable at
// 320 x 180, nothing in the bottom-right corner (the duration badge). Run: node make_thumbs.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b64 = (p) => readFileSync(path.join(ROOT, p)).toString('base64');
const font = b64('lab/ultra/kinetic/fonts/archivo-vf.woff2');
const V = [
  // A: DART's own view of Dimorphos 11 seconds before it hit (the asteroid as it was), so the words say only that
  { out: 'thumb_a_asteroid.png', img: 'longform/2026-11-30-this-week-in-space/ch02_hera/img/dimorphos_2022.jpg', pos: '125% 135%', size: '92%', bg: '#000', fs: 118,
    lines: ['WE HIT', '<b>THIS ASTEROID</b>'], credit: 'NASA/Johns Hopkins APL' },
  // B: Hera's view of the flattened face, the picture the words describe (ESA image: informational use, credit ESA)
  { out: 'thumb_b_stadium.png', img: 'longform/2026-11-30-this-week-in-space/ch02_hera/img/dimorphos_hera.jpg', pos: '80% 110%', size: '100%', bg: '#000', fs: 112,
    lines: ['<b>STADIUM-SIZED</b>', 'CRATER'], credit: 'ESA' },
  { out: 'thumb_c_falling.png', img: 'shorts/2026-11-30-iss-falling/img/station_wide.jpg', pos: '70% 50%', size: 'cover',
    lines: ['IT IS', '<b>FALLING</b>'], credit: 'NASA', scrim: 0.3 },
];
const page = (v) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
html,body{margin:0;background:#0b0b0c}
.f{position:relative;width:1280px;height:720px;overflow:hidden;background:${v.bg ?? '#0b0b0c'} url(data:image/jpeg;base64,${b64(v.img)}) ${v.pos}/${v.size} no-repeat}
.s{position:absolute;inset:0;background:rgba(11,11,12,${v.scrim ?? 0})}
.t{position:absolute;left:48px;top:44px;white-space:nowrap;font:800 ${v.fs ?? 132}px/0.98 Archivo;font-stretch:112%;color:#f2efe8;text-transform:uppercase;letter-spacing:-1px}
.t div{display:table;background:rgba(11,11,12,.88);padding:6px 18px 2px;margin-bottom:10px}
.t b{color:#f5b83d;font-weight:800}
.k{position:absolute;left:48px;bottom:44px;font:800 34px/1 Archivo;font-stretch:125%;color:#f2efe8;background:#0b0b0c;padding:10px 16px}
.k i{display:inline-block;width:18px;height:18px;border-radius:50%;background:#f5b83d;margin-right:6px}
.k u{display:inline-block;width:12px;height:12px;border-radius:50%;border:4px solid #f5b83d;margin-right:12px}
.k span{color:#f5b83d}
</style><div class="f"><div class="s"></div><div class="t">${v.lines.map((l) => `<div>${l}</div>`).join('')}</div>
<div class="k"><i></i><u></u>THIS WEEK IN <span>SPACE</span></div></div>`;
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
for (const v of V) {
  await p.setContent(page(v), { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(HERE, v.out) });
  console.log(v.out, '(image credit: ' + v.credit + ')');
}
await browser.close();
