// stills.mjs <anim.html> <outDir> <frames,comma,list> [--no-captions]: renders those frames as PNG files
// (<outDir>/<frame, 4 digits>.png). The page must expose window.renderAt(t); window.__ready is awaited.
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launch, newPage, fitViewport } from '../lib/browser.mjs';
const [file, outDir, list] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!list) { console.error('usage: node stills.mjs anim.html outDir 0,30,60'); process.exit(1); }
const noCaps = process.argv.includes('--no-captions');
mkdirSync(outDir, { recursive: true });
const browser = await launch();
const page = await newPage(browser);
page.on('pageerror', (e) => console.error('pageerror:', e.message));
await page.goto(pathToFileURL(path.resolve(file)).href + '?t=0', { waitUntil: 'load' });
await page.evaluate(async () => { await document.fonts.ready; if (window.__ready) await window.__ready; });
await fitViewport(page);            // 1920 x 1080 for a long-format page
for (const f of list.split(',').map(Number)) {
  await page.evaluate(({ t, noCaps }) => { if (noCaps && window.SD?.hideCaptions) window.SD.hideCaptions(true); const r = window.renderAt(t); return r && r.then ? r : null; }, { t: f / 30, noCaps });
  await page.screenshot({ path: path.join(outDir, `${String(f).padStart(4, '0')}.png`) });
}
await browser.close();
console.log(`wrote ${list.split(',').length} stills to ${outDir}`);
