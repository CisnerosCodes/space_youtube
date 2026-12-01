// browser.mjs: one place that finds Playwright and Chromium for the engine and its tools.
// Playwright: lab/motion-ab-test/node_modules when that folder is installed, else the global package.
// Chromium: /opt/pw-browsers/chromium (a link to the installed build); older images kept a versioned path.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../..');
const CHROME_PATHS = [process.env.DOWNLINK_CHROME, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].filter(Boolean);
export const CHROME = CHROME_PATHS.find((p) => existsSync(p)) ?? null;

export async function playwright() {
  const local = path.join(ROOT, 'lab/motion-ab-test/node_modules/playwright/index.mjs');
  if (existsSync(local)) return import(pathToFileURL(local).href);
  const req = createRequire(import.meta.url);
  for (const base of [undefined, '/opt/node-tools/node_modules', '/usr/lib/node_modules', '/usr/local/lib/node_modules']) {
    try { const p = base ? createRequire(base + '/')('playwright') : req('playwright'); return p; } catch { /* try the next place */ }
  }
  throw new Error('Playwright was not found (looked in lab/motion-ab-test/node_modules and the global node_modules). Do not run "playwright install"; install the package or set NODE_PATH.');
}

// launch({ args }) -> browser; newPage(browser) -> a 1080 x 1920 page
export async function launch(opt = {}) {
  const { chromium } = await playwright();
  return chromium.launch(CHROME ? { executablePath: CHROME, ...opt } : opt);
}
// a page at the frame size: 1080 x 1920 (a Short) unless a size is given
export const newPage = (browser, size = [1080, 1920]) => browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
// after the page has loaded: take the frame size the page itself reports (window.SD.size; 1920 x 1080 for the long
// format) and make the viewport match, so screenshots are exactly one frame. Returns [width, height].
export async function fitViewport(page) {
  const size = await page.evaluate(() => (window.SD && window.SD.size) || null);
  if (size && (size[0] !== page.viewportSize().width || size[1] !== page.viewportSize().height)) await page.setViewportSize({ width: size[0], height: size[1] });
  return size ?? [page.viewportSize().width, page.viewportSize().height];
}
