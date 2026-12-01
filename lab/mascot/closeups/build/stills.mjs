// stills.mjs: builds the pages and screenshots stills in one browser.
// usage: node build/stills.mjs [filter]      (filter: a substring of "scene_fmt", e.g. "reaction" or "_long")
// The list of stills (scene, format, t) is STILLS below; each goes to stills/<scene>_<fmt>.png.
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { launch } from '../../../../pipeline/engine/lib/browser.mjs';
import { buildPage } from './page.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STILLS = [
  // [scene, format, t]
  ['reaction', 'short', 1.75], ['reaction', 'long', 1.75],
  ['deadpan', 'short', 1.0], ['deadpan', 'long', 1.0],
  ['tooclose', 'short', 1.12], ['tooclose', 'long', 1.12],
  ['split', 'short', 0.9], ['split', 'long', 0.9],
  ['eyes', 'short', 1.6], ['eyes', 'long', 1.6],
  ['sideeye', 'short', 1.4], ['sideeye', 'long', 1.4],
  ['think', 'short', 2.0], ['think', 'long', 2.0],
  ['downlink', 'short', 1.9], ['downlink', 'long', 1.9],
];
const filter = process.argv[2];
const list = STILLS.filter(([s, f]) => !filter || `${s}_${f}`.includes(filter));
const browser = await launch();
for (const [scene, fmt, t] of list) {
  const file = buildPage(scene, fmt);
  const size = fmt === 'long' ? [1920, 1080] : [1080, 1920];
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error(scene, fmt, 'pageerror:', e.message));
  await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' });
  await page.evaluate(async (tt) => { await document.fonts.ready; if (window.__ready) await window.__ready; window.renderAt(tt); }, t);
  await page.waitForTimeout(50);
  const out = path.join(ROOT, 'stills', `${scene}_${fmt}.png`);
  await page.screenshot({ path: out });
  console.log('wrote', path.relative(ROOT, out), 't =', t);
  await page.close();
}
await browser.close();
