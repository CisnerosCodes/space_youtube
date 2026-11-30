The six series marks, 28 x 28, always on `ink` inside the series kicker: `launch-day.svg` (upward triangle), `just-discovered.svg` (four-point diamond), `how-does-that-work.svg` (circle with a crosshair, stroked), `by-the-numbers.svg` (three ascending bars), `what-if.svg` (one line that forks into two, stroked), `space-history.svg` (an hourglass).

The files are single-ink `amber` (#F5B83D), the brand accent. In a Short the render engine draws the same paths in the series color, one flat color per series, so the first frames of consecutive Shorts differ. The series color is used for the kicker mark, the accent word of the hook text, and secondary diagram strokes; captions, the wordmark and the echo mark stay amber.

| Series | File | Series color | Contrast on `ink` (#0B0B0C) |
|---|---|---|---|
| LAUNCH DAY | `launch-day.svg` | flame `#FF7A45` | 7.6:1 |
| JUST DISCOVERED | `just-discovered.svg` | ice `#6FD3EE` | 11.5:1 |
| HOW DOES THAT WORK | `how-does-that-work.svg` | amber `#F5B83D` | 11.1:1 |
| BY THE NUMBERS | `by-the-numbers.svg` | lime `#B6E04C` | 12.9:1 |
| WHAT IF | `what-if.svg` | violet `#B79CFF` | 8.6:1 |
| SPACE HISTORY | `space-history.svg` | sand `#D9C7A0` | 11.8:1 |

Every series color reaches at least 7:1 on `ink` (WCAG relative luminance), so none of the six needed adjusting. The colors live in `pipeline/engine/runtime/core.js` (`SERIES_COLOR`) and `pipeline/engine/lib/validate.mjs` (`SERIES_COLORS`); the mark paths live in `core.js` (`SERIES_MARK`).
