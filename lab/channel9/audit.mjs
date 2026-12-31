// audit.mjs <page.html> <out.json>: replays every frame of a Channel 9 page at a tiny size and records the words the
// overlay draws in each one, so report.py can measure captions, the source label and the hook from the page itself.
import { launch } from '../../pipeline/engine/lib/browser.mjs';
import { writeFileSync } from 'node:fs';
const [, , page, out] = process.argv, FPS = 30;
const b = await launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 200, height: 200 } });
await p.addInitScript(() => {
  window.__drawn = [];
  const f = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { if (this.canvas.parentNode === document.body) window.__drawn.push(String(s)); return f.call(this, s, ...a); };
});
await p.goto('file://' + page + '?w=54');
await p.evaluate(() => window.ready);
const res = await p.evaluate(async (FPS) => {
  const frames = [], n = Math.round(DUR * FPS);
  for (let i = 0; i < n; i++) { window.__drawn = []; await frame(i / FPS);
    // an SVG page (lab/giant-cat) draws <text>: read what is in the picture; a caption's lines count as one phrase
    const S = document.getElementById('S');
    if (S) for (const e of S.querySelectorAll('g[data-cap], text')) if (e.tagName === 'g') window.__drawn.push([...e.children].map((l) => l.textContent).join(' ')); else if (!e.closest('g[data-cap]')) window.__drawn.push(e.textContent);
    frames.push(window.__drawn); }
  return { fps: FPS, seconds: DUR, captions: CAPS.map((c) => c[1]).filter(Boolean), facts: window.FACTS, credits: window.CREDITS || [], lines: META.channel.L.map((l) => ({ text: l.text, w: l.w })), frames };
}, FPS);
await b.close();
writeFileSync(out, JSON.stringify(res));
console.log(`${res.frames.length} frames audited`);
