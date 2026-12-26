# Shorts 2 and 3 (Dec 28 and 29, 2026)

One page draws both. `ep2.py` and `ep3.py` make the sound and write `m2.js` and `m3.js` (line times and mouth levels); `p2.html` and `p3.html` load them.
Bundle `main.js` with esbuild to `out.js`, then `EP=2 node r.mjs 1080 0 3` renders every third frame (run 0, 1 and 2 side by side).
Fix the work path in `r.mjs` first. Short 3 also needs `photo.js`: `window.PHOTO` set to NASA photo AS11-44-6642 as a data URL.
Fonts, images and voice takes come from ep1's setup in the parent README.
