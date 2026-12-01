# Downlink Cat render engine

The daily pipeline cannot hand-build a 1,000-line page per Short. This engine turns a declarative shot list (written each day by a director model, see `DIRECTOR.md`) into one self-contained `anim.html` that keeps the render contract (`window.renderAt(t)`, a pure function of t, 30 fps, 1080 x 1920).

## Styles

| `"style"` | What it is | Code |
|---|---|---|
| `"classic"` (the house style since Nov 30, 2026, and the default) | Black Full Bleed ground, amber Telemetry type, real photos with credits, big numbers, full-frame hero diagrams (`orbit`, `scale`, `cutaway`, `gauge`, `graph`), and the small line-drawn Night Shift cat (the v3 rig) as a presenter with tools. Shorts loop: no outro, the last frame runs into the first. | `build.mjs`, `lib/validate.mjs`, `lib/validate_hero.mjs`, `runtime/`, `shots/`, `tools_library/`, `schema.json` |
| `"anime"` (archive) | The cel-shaded look of `lab/ultra/anime/` (house style Oct 20 to Nov 29, 2026). It builds unchanged, only when a shot list says `"style": "anime"`. | `lib/build_anime.mjs`, `lib/validate_anime.mjs`, `anime/*.js`, `schema_anime.json` |

A shot list without `"style"` builds as classic.

# Classic (house style)

## Daily use

```sh
# 1. captions: script words, voice timings (fails loudly when they disagree)
node pipeline/engine/align_captions.mjs <short>/script.md <short>/voice.words.json <short>/captions.json [--alias heard=script]
# 2. the director writes <short>/shotlist.json (DIRECTOR.md, Part A), then:
node pipeline/engine/build.mjs <short>                   # anim.html, out/cues.json, out/build_report.json, out/loop_first.png, out/loop_last.png
pipeline/engine/tools/stills.sh <short> 0,41,80,...      # stills at the QA frames the build prints + out/qa_sheet.png
node pipeline/engine/tools/inspect.mjs <short> 230,249   # which rectangles the cat touches on those frames
node pipeline/engine/tools/check_sync.mjs <short>        # caption sync (2-frame tolerance)
# 3. render (streamed into ffmpeg, parallel workers, no frame folder), mix, check, clean up
node lab/ultra/render_fast.mjs <short>/anim.html <seconds> 30 <short>/out/video.mp4 --workers=4 \
 && python3 lab/sound/mix.py --voice <short>/voice.mp3 --bed lab/sound/beds/<bed>.wav --cues <short>/out/cues.json --out <short>/out/mix.m4a \
      --video <short>/out/video.mp4 --mux <short>/out/final.mp4 --bed-under 18 --loop --report <short>/out/mix.report.json \
 && python3 pipeline/engine/tools/rhythm.py <short>/out/final.mp4 --loop --json <short>/out/rhythm.json
python3 -I pipeline/engine/tools/loop_join.py <short>/out/final.mp4 <short>/out/loop_join.png     # the last 4 and the first 4 frames in one strip
rm -rf <short>/out/video.mp4 <short>/out/mix.m4a <short>/out/stills <short>/out/build
```

`<seconds>` is the build report's `seconds`. Chain the three steps with `&&`: a failed render must not be mixed (when a worker fails, `render_fast.mjs` stops the others, deletes every part file, writes no video and exits 1; leftover parts of an earlier run are removed before it starts). A Short that ends on the NEXT card (`"ending": "next"`) is mixed without `--loop`. The beds' `.wav` files are not in git: run `lab/sound/prep_beds.py`, or decode the conformed `.mp3` (`ffmpeg -i lab/sound/beds/<bed>.mp3 -c:a pcm_s24le lab/sound/beds/<bed>.wav`; same timing, one lossy generation).

## Files

| Path | What it is |
|---|---|
| `schema.json` | The shot list format (JSON Schema). |
| `lib/validate.mjs`, `lib/validate_hero.mjs` | Shot list checks with specific errors (`beats[3] (id 'cannon').shot.shots[0].speed: must be 0.2 to 1.6`); resolves every word anchor to a frame; the numbers check; the custom tool check. |
| `lib/browser.mjs` | Finds Playwright (`lab/motion-ab-test/node_modules` or the global package) and Chromium (`/opt/pw-browsers/chromium`) for the build and the tools. |
| `build.mjs` | Validates, prepares images (WebP, at most 3200 px, inlined), inlines the fonts (Archivo, IBM Plex Mono 500, from `anime/fonts/`), assembles the page, then checks it in headless Chromium. |
| `align_captions.mjs` | The caption aligner (numbers, ordinals, aliases, split tokens, two-word names; fails on disagreement). |
| `runtime/page.html`, `runtime/core.js`, `runtime/boot.js` | The page: timing and the two endings, series colors, transitions, the amber dot, motion blur, reveals, chrome (kicker, chip, next event, credit), captions and the aside caption style, the cat (opening poses, tools, the aside, the loop clock), cues, checks. |
| `runtime/tools.js` | The cat's built-in tools (line art in a 100 x 100 box). |
| `tools_library/<name>.json` | Custom cat tools saved by clean builds (`clicker.json`: the firing remote from the proof Short). |
| `shots/*.js` | The shot library (below). `shots/hero.js` holds the shared drawing for the hero diagrams: strokes, flat bodies, arrows, the label placer, lenses. |
| `tools/` | `stills.sh`, `stills.mjs` (stills at chosen frames + a sheet), `sheet.py` (contact sheets), `inspect.mjs` (what the cat touches), `check_sync.mjs` (caption sync), `profile.mjs` (render cost per beat), `compare.py` (two videos side by side), `rhythm.py` (static holds in a rendered video), `loop_join.py` (the loop point as one strip). |
| `examples/openings.png`, `examples/tools.png` | Frame 0 of the proof Short with each of the ten opening poses; the ten tools (nine built in and the custom `clicker`) in his paw. |
| `examples/hero_shots/` | A fixture with every hero shot, the loop ending, three tools and the `draw` move (pilot 2's narration; not a Short). |
| `examples/p3/`, `examples/p2/` | The older proofs (ending `next`): pilot 3 rebuilt from a shot list, and pilot 2's Webb story. They are the regression checks. |
| `DIRECTOR.md` | Instructions for the director model. |

## The shot list in brief

```json
{ "version": 1, "style": "classic", "ending": "loop", "series": "HOW DOES THAT WORK", "title": "The Station Is Falling", "bed": "bedA_pluck",
  "facts": "factcheck.md", "fourth_wall": true,
  "hook": { "type": "reveal", "text": "The space station is falling right now", "lines": ["THE SPACE", "STATION IS", "*FALLING*", "RIGHT NOW"] },
  "assets": { "station": { "file": "img/station.jpg", "credit": "NASA", "focus": [0.41, 0.52, 0.17, 0.42] } },
  "tools": { "clicker": { "svg": "<rect x=\"31\" y=\"42\" width=\"38\" height=\"54\"/>...", "grip": [50, 86], "tip": [50, 6], "size": 150 } },
  "beats": [
    { "id": "hook", "start": "The#1", "shot": { "type": "hook", "image": "station", "frame": "right", "push": 0.06, "drift": "down" } },
    { "id": "gravity", "start": "Up", "transition": { "type": "push", "dir": "up" }, "source": "NASA", "reveal": "90",
      "shot": { "type": "gauge", "range": [0, 100], "markers": [ { "label": "At the station: about", "text": "90%", "value": 90, "at": "90" } ] } },
    { "id": "cannon", "start": "Newton's", "hit": true, "transition": { "type": "cut" }, "source": "NASA", "reveal": "never",
      "shot": { "type": "orbit", "mode": "cannon", "shots": [ { "at": "Fire#1", "speed": 0.6 }, { "at": "proper", "speed": 1 } ] } },
    { "id": "loop", "start": "which", "transition": { "type": "iris" }, "shot": { "type": "loop", "text_at": "exact" } } ],
  "cat": { "scale": 0.3, "opening": { "pose": "peek", "to": "left" },
           "moves": [ { "at": "tall", "do": "hold", "tool": "clicker" }, { "at": "Fire#1", "do": "use", "target": "el:cannon" },
                      { "at": "do#2", "do": "aside", "until": "it#1" }, { "at": "It#6", "do": "exit", "how": "jet", "to": "up" } ] } }
```

- **Endings.** `"loop"` (the default unless the last beat is a NEXT card): no NEXT card, no wordmark hold, no sonic-logo tail. The last beat is `{ "type": "loop" }`: it draws beat 0's shot at the frame `f - frames` (frames before 0), so the hook's push runs through the loop point and frame `frames - 1` is followed by frame 0 with no jump; the hook text lands again on `text_at`; the cat's opening pose arrives again on the same clock. The length is the first whole beat at 120 BPM (15 frames) at or after the last word plus 3 frames (and after the audio's own end when that is within 0.4 s of the last word), so the tail after the last word is under 0.9 s. `"next"`: the older ending (the narration, the NEXT card, the wordmark and a 48-frame hold for the sonic logo).
- **Hook.** `hook.type` (`question`, `number`, `midthought`, `reveal`) and `hook.text` (4 to 8 words; drawn as the hook's headline, the `*accent*` word in the series color).
- **Series color.** One flat color per series (flame `#FF7A45`, ice `#6FD3EE`, amber `#F5B83D`, lime `#B6E04C`, violet `#B79CFF`, sand `#D9C7A0`; each at least 7:1 on ink) for the kicker mark, the hook accent and secondary diagram strokes. Amber stays the brand accent.
- **Beats** are ordered and anchored to words: `start` is the word the beat lands on. Anchors are `"word"`, `"word#2"`, `"word@end"`, `"word+4f"`, or a frame number.
- **Reveals.** `"reveal": "<word>"` on a beat: a punch-in zoom (7% in 3 frames, settling over about 0.8 s, about the shot's focus) and two cues on the word (`reveal`: `swell_reveal` peaking on it; `reveal_hit`: `impact_big`).
- **A dated upcoming event.** `"next": { "text", "date": "DDD DD MMM", "at" }` on any beat but the hook, shown in the chip slot. The date must be in the fact table.
- **Transitions**: `push`, `iris`, `morph`, `cut` (only on a hit word). Overlaps are 6 to 16 frames, centred on the start word.
- **Text** uses `*accent*` and `_muted_` markup. Drawn beats name their `source`; photos carry their asset's credit automatically, on every frame any of the photo shows (lenses included).
- **Numbers.** With `"facts"` (and always when the ending is `loop`), every number in on-screen text must be in the narration or in a Claim or Quote cell of a fact row of the fact table (a table row whose last cell is a URL). Notes, judgment calls, line numbers and URLs do not count: a number the fact file only mentions in passing is refused.
- **The cat**: `opening` (one of `peek`, `tether`, `dot_ride`, `jump`, `magnifier`, `zero_g`, `stride`, `point_up`, `jet`, `skid`: a move already in progress on frame 0), moves anchored to words, tools (`hold`, `drop`, `use`, `draw`), `push`, `lean`, and at most one `aside`. Targets are `caption`, `left`, `right`, `center`, `dot`, `el:<name>` (an element of the shot on screen), or `[x, y]`.
- **The reaction cut-in**: `"cutin": { "at": "<word>", "face": "jawdrop", "for": 1.0, "ground": "amber" }` on a beat: a hard cut to the cat's face filling the frame, then a hard cut back (see The cat).
- No pixel layout is needed: layout is fixed by the design system (kicker y 246, chip y 302, giant numbers from y 314, the stage y 300 to 1150, captions y 1160 to 1440, credit bottom y 1498, text inside x 80 to 900). Diagrams use their own world units.

## Long format (chapters of a long-form video)

`"format": "long"` at the top of a shot list builds a 1920 x 1080, 30 fps page: one chapter of a long-form video (`pipeline/LONGFORM.md`; `pipeline/longform.py` joins the chapters). The default is `"short"` (1080 x 1920), and nothing about a Short changes. A chapter is built exactly like a Short, with these differences.

**The landscape zones** (designed for a TV or a laptop, not a stretched phone frame; a 5% margin all round):

| Zone | Where (1920 x 1080) | Notes |
|---|---|---|
| Text safe zone | x 96 to 1824, y 54 to 1026 | The layout check holds picture text (labels, numbers, headlines) inside x 96 to 1824, y 54 to 812. |
| Kicker | top left: x 96, y 58 | The series mark and name; the chip or next-event slot under it at y 112. |
| Stage | the full frame for photos; x 0 to 1920, y 140 to 790 for diagrams | A photo is a true 16:9 full frame. A hero diagram usually takes the right two thirds or the centre, with the cat beside it. |
| Giant number, headline | from x 96, y 150; at most 860 px (number) or 1,000 px (headline) wide | They keep to the left half, so the picture keeps the right. A lens sits beside a number, not under it. |
| Captions | one or two lines along the lower third: x 96, y 820 to 986 | Archivo 700 at 62 px (90 in a Short), up to 8 words and 1,340 px a line, left aligned; long-form viewers also listen. |
| Credit slot | bottom left: x 96, bottom edge at y 1026 | Under the captions; up to 1,300 px wide. |
| The cat | on the caption floor (y 820), scale 0.28 to 0.36 | About the same pixel height as in a Short (about 330 px), so he reads smaller in the frame; safe zone x 50 to 1870, y 50 to 850. The aside close-up sits right of centre (feet at x 1500). |

**What differs from a Short**

- **Ending:** `"ending": "cut"` (the only ending in the long format, and only valid there). No loop beat, no NEXT card, no logo: the chapter ends 0.3 s after its last word, on its last picture. The beat grid does not apply.
- **Beats:** the first beat need not be a hook, and one beat is enough. `hook` (the top-level `"hook"`) and the cat's `"opening"` are optional; when given they work as in a Short (the opening is not replayed at the end).
- **Shots:** `hook` (with a photo), `photo`, `lens`, `count` (with a lens photo), `bars`, `fact` (without line art) and the five hero shots are laid out for the landscape frame. `diagram`, `points`, `next`, `loop`, a line-art hook, a count over line art and a fact card with line art are refused by validation with a message that names the shot.
- **Rhythm:** a visual change every 3 to 5 s; the build fails when the picture holds still for more than 6 s (3 s in a Short), and `tools/rhythm.py` takes `--max-hold 6`. The first-frame, beat-grid and loop checks do not apply.
- **Everything else runs unchanged:** the cat lint, his share (25 to 60%) and 8 moves, the credit audit, the numbers check, caption sync, text in the safe zone, the aside rules. The build report carries `format` (`"long"` or `"short"`) and `size`.
- **Sound:** `mix.py --chapter` (below).

**The chapter command sequence** (from the repo root; stop at the first command that exits non-zero):

```sh
node pipeline/engine/align_captions.mjs <chapter>/script.md <chapter>/voice.words.json <chapter>/captions.json
node pipeline/engine/build.mjs <chapter>
pipeline/engine/tools/stills.sh <chapter> <QA frames printed by the build>
node pipeline/engine/tools/check_sync.mjs <chapter>
node lab/ultra/render_fast.mjs <chapter>/anim.html <seconds from build_report.json> 30 <chapter>/out/video.mp4 --workers=4
python3 lab/sound/mix.py --voice <chapter>/voice.mp3 --bed lab/sound/beds/<bed>.wav --cues <chapter>/out/cues.json --out <chapter>/out/mix.m4a --video <chapter>/out/video.mp4 --mux <chapter>/out/final.mp4 --bed-under 18 --chapter --report <chapter>/out/mix.report.json
python3 pipeline/engine/tools/rhythm.py <chapter>/out/final.mp4 --max-hold 6 --json <chapter>/out/rhythm.json
rm -rf <chapter>/out/video.mp4 <chapter>/out/mix.m4a <chapter>/out/stills <chapter>/out/build
```

Then, for the episode: `python3 pipeline/longform.py assemble <episode>` and `python3 pipeline/longform.py check <episode>`. The renderer, `stills.mjs`, `check_sync.mjs` and `inspect.mjs` take the frame size from the page (`window.SD.size`), so the same commands render 1920 x 1080 for a long-format page; `sheet.py` tiles follow the frames' shape. The pilot is `longform/2026-11-30-pilot/ch01_iss/` (the proof Short's narration in the landscape frame).

## The hero diagrams

Full-frame diagrams for explainers: strokes of 6 to 10 px, bodies filled in flat color (tints of the series color on ink), labels in IBM Plex Mono 34 px placed by the engine (each label takes the first side of its anchor that is clear of the labels already up, the number and the lens, and stays inside x 80 to 900; a label follows its anchor without jumping). Things draw in on their word and settle with a small overshoot; one continuous camera (log-scale zoom, a slow push under the keys). Everything is a pure function of the frame.

| Type | What it does | For |
|---|---|---|
| `orbit` | Bodies and craft on computed paths (two-body motion, Kepler timing), a trail, a speed arrow whose length follows the speed, labels, an optional giant number and photo lens. `cannon`: Newton's cannonball, shots at fractions of orbital speed from a mountain (under 1 lands, 1 circles the planet), the pull and the straight-line path (`fall`), a rolling camera that rides with the ball, the ball becoming a station. `flyby`: a craft passes behind a moving planet and leaves about 1.9 times faster. `transfer`: a Hohmann half ellipse between two orbits, arriving where the outer planet will be. | Gravity assists, why the station does not fall, a transfer to Mars |
| `scale` | Circles on one baseline at their true relative sizes (flat color, or a real photo in a lens with its credit); each new object arrives while the camera pulls back; `fill` pours small circles into a big one while a counter climbs to the sourced number. | How big the Sun is, the Great Red Spot against Earth |
| `cutaway` | A body opens into concentric layers, one per word, the wedge widening each time; a label and optional value per layer in a column beside it; an optional real photo on the uncut part. | Inside Jupiter, the Sun's layers, a heat shield, a spacesuit |
| `gauge` | A vertical scale (linear or log): the column fills to the newest marker, markers drop in and settle on their values with a label, a giant value and a mono line; the camera can travel along the scale. Ticks carry no numbers. | Temperatures, distances, strengths |
| `graph` | A line that draws in step with a small diagram above it. `transit`: a planet crosses its star and the brightness dips (computed from the overlap). `curve`: given points, with two bodies that move apart as the line rises. | An exoplanet transit, the Moon drifting away |
| `loop` | The last beat of a Short that loops: the hook's picture, text and cat opening come back and run into frame 0. | Every new Short |

One worked snippet per shot is in `DIRECTOR.md` (A4); `examples/hero_shots/shotlist.json` builds all of them.

## The older shot library

| Type | What it does | From |
|---|---|---|
| `hook` | Beat 0. A photo (or line art) with the series kicker and a giant headline or number; anything anchored in the first 6 frames is drawn finished on frame 0. | all pilots |
| `photo` | Full-bleed photo pushing 3 to 7% as one plane (parallax layers only with `"layers"`, off by default since Dec 1, 2026: the owner found the swelling middle hard on the eyes), optional drift, punch-ins on hit words, camera keys to a new framing, ring marks with labels, an optional number on an ink box. | p1, p2, p3 |
| `lens` | A photo inside an amber-ringed circle on ink; it grows out of the dot and shrinks back into it. | p1, p2, p3 |
| `count` | A giant number (spring count-up that never shows zero, slam, or odometer roll) with a lens photo or line art under it, so the frame stays full. | all pilots |
| `bars` | Comparison bars on one scale growing at one speed (the shorter stops first), icons riding the fronts, giant count-ups per row; or a `race` of many rows. | p3 |
| `diagram` | Amber line art that draws in: paths (dashed, route: dashed behind the dot and solid ahead), circles, orbits, markers, rings with pulses, spacecraft squares, labels, glyphs (dish, dome, rocket, rover, spiral galaxy, dwarf blob, planet, binary star), hazards revealed by a view fan; a camera with keys or following the dot. | p1, p2, p3 |
| `points` | A count shown as exactly that many points (20, then 600,000) bursting out of each other, with a photo lens per stage. | p3 |
| `fact` | A claim from the source, line by line in headline type beside an amber rule, with its attribution and optional line art. | p2 (the "very unlikely" beat) |
| `next` | The NEXT card: `NEXT ON <SERIES>` kicker, headline, date (or none), lines, optional line art, the pointer box, and the DOWNLINK CAT wordmark whose echo-mark ring lands 12 frames after the dot with the sonic logo. | all pilots |
| chip | Beat-level: the signal delay chip (cuts in 4 frames after its word; the echo ring lands the real delay later when it is short, else 24 frames). | p1, p3 |
| the amber dot | The persistent actor: every shot names where the dot is when it enters and leaves (a photo's subject or its last ring mark, a lens centre, a bar icon, a diagram's dot); iris and morph transitions carry the dot between them, and diagrams move it along paths. | all pilots |

## The cat

- **Small presenter.** Scale 0.28 to 0.36 in a Short that loops; on screen 25 to 60% of the runtime; at least 8 different moves.
- **Opening pose** (`cat.opening`): `peek`, `tether`, `dot_ride`, `jump`, `magnifier`, `zero_g`, `stride`, `point_up`, `jet`, `skid`. Each is a move that starts before frame 0, so the first frame is already moving; in a loop ending the last frames replay its arrival on a clock that runs into frame 0. Recorded in the build report.
- **Tools** (`runtime/tools.js`): `pointer`, `magnifier`, `wrench`, `clipboard`, `telescope`, `flashlight` (a flat beam to the target while in use), `ruler`, `thermometer`, `marker`. `hold` puts one in his paw (it follows the paw and forearm from the rig's key points, drawn by the page over the rig), `drop` or an exit removes it, `use` aims it at a target, `draw` flies him along a path with the marker tip on the point being drawn (the shot's `<id>_head` anchor; the graph's `line_head` today).
- **Custom tools**: `"tools": { "<name>": { "svg", "grip", "tip", "size", "angle" } }`, line art in a 100 x 100 box. Only `path`, `line`, `polyline`, `polygon`, `circle`, `ellipse`, `rect`, `g`; colors are the tokens `ink`, `paper`, `amber`, `muted`, `series`, `none`; no script, text, image, link, style or event attribute; at most 40 shapes, 3,000 characters, size 60 to 320 px. A tool that builds cleanly is written to `tools_library/<name>.json` and can then be used by name.
- **The fourth-wall aside** (`"do": "aside"`, only with `"fourth_wall": true`): he comes up to the lens (scale about 0.92), half-lidded, taps the glass twice (an amber ring where the paw meets the screen); the picture dims by 30%; the caption for those words is on paper, tilted 2 degrees; everything snaps back on the next word. Once per Short, at most 3 s, never on beat 0, never on a reveal word.
- **The reaction cut-in** (a beat's `"cutin": { "at", "face", "for", "ground" }`): for `for` seconds (0.5 to 1.2, default 1.0) the picture is a flat ground (`amber`, the default, `ink` or `series`) and the cat layer shows his face filling the frame: the eye line at y 790 in a Short (y 480 in long-form), up to 1.9 px per rig unit but sized so the open mouth, overshoot included, ends at least 24 px above the caption band (the build measures the drawn mouth on every frame and reports the scale). Faces: `jawdrop`, `stunned`, `delighted`, `deadpan` (`EXPR` in `core.mjs`). The rig's `cutin()` performs it: a 2-frame squash, the face springing in with a small overshoot, one double take at about 55% of the duration, a small tremble on the hold for the shocked faces. The beat's shot keeps its clock underneath, so the cut back lands where it would have been; the overlay cat is hidden (never two cats); captions, the kicker and chips stay on top; the credit slot is empty (no photo and no line art is drawn); a `cutin` cue (`pop`, -12 dB) plays on the cut. The cut-in frames count toward his share. At most one per Short (two per long-form chapter), never in the first 2 s, never on the hook or the loop beat, never on or over a reveal word (a beat's `reveal`, or a giant number's `at` word), never over the aside, inside its beat. The amber ground is the one exception to the black ground (`design-system/README.md`, The mascot).
- **Close-up rig channels** (Dec 1, 2026, merged from `lab/mascot/closeups/rig/close.mjs` into `core.mjs` and `catA.mjs`; all off by default, so every earlier drawing is byte for byte the same): `jaw` (the chin drops), `hsq` (head squash and stretch about the neck top), `eyeSL` / `eyeSR` (per-eye size), pupils `pin` and `big`, `mouth.H` (depth) and `mouth.flat`, `draw(s, { lk })` (a thinner outer keyline for close-ups), `mouthOnly(s)`; in `actor.mjs`, `cutinState(lt, face, dur)`, `cutin(lt, face, { cx, eyeY, k, dur })`, `cutinMouth()` and `cutinTake()`.
- **Rig additions** (`lab/mascot/v3/rig/actor.mjs`): the `hold` track and `holdAt(t)`, `hand(t, side)` (paw, elbow, shoulder in frame pixels), gestures `use`, `push`, `lean`, moves `aside` and `trace`; `catA.mjs` `keyPoints` now also returns the elbows.

## Checks the build runs

Validation refuses (before anything is written): an anchor that is missing or ambiguous; a hook that is not first; a last beat that is not the loop beat (ending `loop`) or the NEXT card (ending `next`); a hook type outside the four, a hook text outside 4 to 8 words; a hard cut without a hit word; overlaps outside 6 to 16 frames; a push outside 3 to 7%; a photo without credit or focus; a drawn beat without `source`; a reveal outside its beat; a `next` event with a date that is not `DDD DD MMM` or not in the fact table; filler labels; a number on screen that is in neither the narration nor the fact table; hero shot errors (a cannon shot speed outside 0.2 to 1.6, scale objects not ascending, cutaway layers not shrinking, a gauge marker without a value, graph points not increasing); a cat scale outside its range, a missing or unknown opening pose, an unknown tool, a custom tool that breaks the rules above, an aside without `"fourth_wall": true`, a second aside, an aside over 3 s, on beat 0 or on a reveal word, a cat that has not exited before the loop beat, fewer than 8 different moves; a cut-in with an unknown field, face or ground, longer than 1.2 s (or under 0.5 s), in the first 2 s, on the hook or the loop beat, on a reveal word or over one, outside its beat, over the aside, or more than one per Short (two per chapter).

In headless Chromium: boot errors; every frame of the picture drawn once, and once between frames (a frame that throws fails the build); the cat lint per frame (caption words and the shots' subject rectangles; entrances, exits, the opening and the aside are exempt; crossings during travel are notes); the cat's share (25 to 60% in a loop Short, 40 to 60% in the older ones; cut-in frames count) and his 8 different moves; text inside x 80 to 900 and y 240 to 1160 on settled frames; empty bands in y 640 to 1150 (a note); the cue count (12 to 18 per 35 s; a note); and the **credit audit**, on every frame, measured from what is drawn and what the slot shows: the drawing code registers every image it draws (a full-frame photo, a lens, a lens inside a hero shot, the loop beat's photo, a sourced graphic; transitions included), and each one's exact credit must be an entry of the credit slot on the same frame ("Source: NASA" does not count as the credit "NASA"); a frame that draws no image must show a `Source: ...` entry; a reaction cut-in frame draws neither, and its slot must be empty. The slot lists photo credits first, then sources, each once (`NASA · Source: NASA` when a lens photo sits inside a diagram). For a loop Short also:

- **First frame moving**: the picture changes by at least 0.03 (mean luminance change per frame, 0 to 255, at 108 x 192) over frames 0 to 6.
- **No static hold of the picture over 3 s** (the same measure, under 0.03). `tools/rhythm.py` repeats the check on the rendered video, cat and captions included.
- **Beat grid and tail**: the length is a multiple of 15 frames; the tail after the last word is at most 0.9 s.
- **Loop check**: frame 0 and the last frame are screenshot with the captions hidden (they differ at the join by design) and compared at 135 x 240: `similarity` is the Pearson correlation of the two frames' RGB values (1.0 = identical; two nearly flat frames fall back to 1 minus the mean absolute difference over 255). The build also measures the mean absolute change of three consecutive steps: last-but-one to last frame, last frame to frame 0, frame 0 to frame 1. The join passes at similarity 0.97 or more, or at 0.93 or more when the step across the join is no larger than 1.6 times the larger neighbour plus 0.2 (something moving fast across the loop point, such as a cat entrance). Tuned on `shorts/2026-11-30-iss-falling`: 0.9996 with steps 0.48 / 0.50 / 0.52; with each of the ten opening poses the same Short measures 0.98 to 0.9996 (lowest: `jet`, the cat flying across the join, 0.98 with steps 2.2 / 2.0 / 1.8; `examples/openings.png` shows frame 0 of all ten); unrelated frames of the same Short measure under 0.1 against frame 0, and the proof's own join measures 0.96 when the captions are left in (which is why they are hidden).

## The build report (`out/build_report.json`)

| Field | Meaning |
|---|---|
| `style`, `format`, `size`, `ending`, `series`, `seriesColor`, `bed` | As built (`format` is `short` or `long`, `size` is `[1080, 1920]` or `[1920, 1080]`, `ending` is `loop`, `next` or `cut`). |
| `frames`, `seconds`, `buildSeconds` | Length (pass `seconds` to the renderer). |
| `hook` | `{ type, text, lines }` or null. |
| `cat.opening` | The opening pose name, or null. |
| `cat.cutins` | `[{ frame, face, seconds, end, take, ground, beat, scale, mouthReach }]`: each reaction cut-in (first frame, face, length, the frame after it, the double-take frame, the ground, its beat, the close-up scale in px per rig unit and how far the mouth reaches below the eye line in rig units). |
| `cat.share`, `cat.framesOn`, `cat.windows`, `cat.moves`, `cat.tools`, `cat.customTools`, `cat.savedToLibrary`, `cat.loopFrom`, `cat.hits`, `cat.hardHits`, `cat.exemptHits` | The cat's share of the runtime, his on-screen windows, different moves, the tools he holds, custom tools defined and saved, the frame his opening returns on. |
| `fourthWall` | true when the Short carries an aside. `aside`: `{ f0, f1, end, seconds }` or null. |
| `creditAudit` | `{ photoFrames, photoMisses, sourceFrames, sourceMisses, examples: [{ frame, asset, credit, slot }], emptyFrames, duplicateFrames }`, plus `cutinFrames` and `cutinMisses` when the Short has a cut-in. Any miss count above zero fails the build. |
| `loop` | null for ending `next`; else `{ similarity, firstFrame, lastFrame, threshold, meanAbsDiff, stepBefore, stepAcross, stepAfter, continuous, ok, firstPng, lastPng, captions }`. |
| `rhythm` | `{ firstFrameMoving, firstFrameMotion, pictureHoldMaxS, pictureHoldAtFrame, pictureHoldLimitS, stillThreshold, meanPictureMotion, reveals: [{ beat, frame, word }], lastWordEndS, tailS, beats120, onBeatGrid }`. |
| `next` | `[{ beat, text, date }]`: the dated events shown. |
| `beats`, `chunks`, `cues`, `problems`, `notes`, `warnings`, `qaFrames` | Beat timings (with each beat's `reveal` frame), caption chunks (`aside` marks the aside's), the cue count, failed checks, notes, validation warnings, the frames to look at. |

## Sound (`lab/sound/mix.py --loop`)

No sonic logo, no fade in and no fade out on the bed. The bed starts on a beat at the start of its loop region (a stretch of 16 or 32 beats that repeats seamlessly), so the loop point lands on the beat; when the Short is a whole number of bars the bed's bar phase is kept across the loop point, and when it is a multiple of the loop region the bed itself loops with no jump (`loop_details.bed_jump_beats` is 0). `beds.json` does not record downbeats, so a start on a bar line cannot be checked from it. Its last 40 ms are crossfaded into the 40 ms that come just before its first sample, the duck is keyed by the voice wrapped around the loop point, and SFX tails that run past the end ring on at the start. The report says `"loop": true` and gives `head_silence_s` and `tail_silence_s` (ffmpeg silencedetect at -45 dB on the final file; more than 0.4 s at either end exits 2) and `loop_details` (`bed_start_s`, `bed_loop_beats`, `bed_jump_beats`, `beats_120bpm`, `whole_bars`, `tail_after_voice_s`). New cue types: `reveal_hit` (`impact_big`, -9 dB) and `cutin` (`pop`, -12 dB, on the first frame of a reaction cut-in).

**`--chapter`** (one chapter of a long-form video): no sonic logo and no NEXT hold; the bed starts on a beat at the start of its loop region and runs at its level from the first sample to the last (no fade in, no fade out); the whole mix gets a 12 ms edge fade at each end, only so that chapters joined back to back do not click; the mix is exactly as long as the video; the same -14 LUFS target. The report says `"chapter": true` and gives `head_silence_s` and `tail_silence_s` (more than 0.4 s at either end exits 2). A chapter mix uses `--voice --bed --cues --out --video --mux --bed-under 18 --chapter --report`. Every chapter of an episode uses the same bed; each chapter's bed starts again at the same point, so the music restarts at a chapter join (a hard cut on the beat, not a continuous bed).

## Render time

Classic pages render through `lab/ultra/render_fast.mjs` (frames streamed into ffmpeg as JPEG quality 95, x264 crf 16, parallel browser workers, no frame folder): the 40 s proof Short (1,200 frames) takes about 70 to 76 s with 4 workers on this machine (4 cores), against about 11 minutes for a 34 s Short on the old PNG-per-frame path. Sampled frames match PNG stills of the same page at 37 to 42 dB PSNR (mean absolute difference 1.5 to 2.4 levels of 255). The build with every check takes about 20 s.

# Anime (archive)

Kept so the Shorts made between Oct 20 and Nov 29, 2026 rebuild. Build one with `"style": "anime"` in its shot list; nothing below is used for new Shorts.

## Anime: daily use

```sh
node pipeline/engine/align_captions.mjs <short>/script.md <short>/voice.words.json <short>/captions.json [--alias heard=script]
# the director writes <short>/shotlist.json with "style": "anime" (DIRECTOR.md, Part C), then:
node pipeline/engine/build.mjs <short>                       # anim.html, out/cues.json, out/build_report.json, out/caption_sync.json
pipeline/engine/tools/stills.sh <short> <QA frames>          # stills at beat and line boundaries + out/qa_sheet.png
node lab/ultra/render_fast.mjs <short>/anim.html <seconds> 30 <short>/out/video.mp4 --workers=3
python3 lab/ultra/anime/tools/pse.py <short>/out/video.mp4 --json <short>/out/pse.json   # flashes and motion per second
python3 lab/sound/mix.py --voice <short>/voice.mp3 --bed lab/sound/beds/<bed>.wav --cues <short>/out/cues.json \
  --out <short>/out/mix.m4a --video <short>/out/video.mp4 --mux <short>/out/final.mp4 --bed-under 18 --report <short>/out/mix.report.json
python3 lab/ultra/anime/tools/strip.py <short>/out/final.mp4 <short>/out/lines.png <line-boundary frames> 6 0.25
```

`<seconds>` is the build report's `seconds` (the narration, then 48 frames for the sonic logo).

A short example (from `examples/artemis_anime/shotlist.json`):

```json
{ "version": 1, "style": "anime", "series": "HOW DOES THAT WORK", "title": "Artemis II Heat Shield", "bed": "bedD_tense",
  "facts": "factcheck.md", "stress": ["39", "4,000", "nine", "103."], "impacts": ["39", "4,000", "186", "nine", "103."],
  "assets": { "splash": { "file": "img/splash.jpg", "credit": "NASA/Josh Valcarcel", "focus": [0.12, 0.12, 0.76, 0.72] } },
  "beats": [
    { "id": "hook", "start": "Orion#1", "shot": { "type": "hook", "image": "splash", "frame": "full", "overlay": "focus",
        "keys": [{ "at": "39", "zoom": 3.0, "focus": [0.4, 0.66, 0.2, 0.2], "frames": 8 }] },
      "chips": [{ "at": "39+6f", "lines": ["MAX VELOCITY:", { "t": "39 TIMES THE SPEED OF SOUND", "c": "amber" }] }],
      "sfx": [{ "text": "ゴゴゴ", "at": 0, "for": 36, "pos": [690, 560] }] },
    { "id": "cabin", "start": "and", "transition": { "type": "whip", "dir": "up" }, "source": "NASA",
      "shot": { "type": "craft", "craft": "crew-capsule", "bg": "limb", "plasma": { "at": "and" }, "window": "cool", "rot": -0.5 } },
    { "id": "shock", "start": "Fahrenheit.", "hit": true, "transition": { "type": "smash" },
      "shot": { "type": "react", "who": "ns", "bg": "cyan", "faces": [{ "at": "Fahrenheit.", "expr": "shock" }] } },
    { "id": "how", "start": "How?#1", "source": "NASA", "shot": { "type": "band", "style": 1, "words": ["How?#1", "How?#1"] } },
    { "id": "nextband", "start": "NASA#2", "source": "NASA", "shot": { "type": "band", "style": "next", "label": "NEXT", "stamp": { "text": "FRI 23 OCT", "at": "updates" } } },
    { "id": "moonplans", "start": "Moon", "source": "NASA", "shot": { "type": "next", "scene": "moon", "stamp": { "text": "FRI 23 OCT", "at": "Friday," } } },
    { "id": "end", "start": "Follow", "transition": { "type": "whip", "dir": "up" }, "shot": { "type": "end", "downlink": "Downlink", "cat": "Cat" } } ],
  "cast": { "ns": { "moves": [
    { "at": "cabin", "do": "enter", "place": "right", "how": "pop" }, { "at": "mid-70s.", "do": "nod" },
    { "at": "Outside,-14f", "do": "exit", "how": "down" } ] } } }
```

## Anime: files

| Path | What it is |
|---|---|
| `lib/build_anime.mjs` | Validates, prepares images (WebP, at most 2400 px, alpha kept), inlines fonts and `anime/*.js` into `anim.html`, then renders every frame headless and runs the checks below. |
| `lib/validate_anime.mjs` | Shot list checks with specific errors: anchors, beat order and lengths, hard cuts only on a hit or an impact, band words, sources for drawn beats, assets with credit and focus, numbers on screen against the narration and the fact table, filler labels, katakana only in SFX, dates as `DDD DD MMM`, impact frames (at most 3 per second, 10 frames apart), the cast's visits and moves. |
| `anime/core.js`, `util.js` | From the hand-built entry: seeded noise, easing, line boil, cel fills, focus and speed lines, shake, stars; anchors, lip sync, blinks, and the per-frame registries (text boxes, photos drawn, illustrations drawn, caption boxes) the checks read. |
| `anime/chars.js`, `actor.js` | Night Shift (anime design: head with expressions, bust, two-bone sleeve arms, paws, from behind) and Pho; the director rig (moves anchored to words, places, gestures, expressions, look, lip sync, travel with whip pans). |
| `anime/props.js`, `props2.js`, `props3.js` | Generic drawn craft (rocket, slim rocket, probe, rover, satellite, capsule, crew capsule with heat shield, reentry fireball, parachutes), drawn Earth, Mars, Moon, Earth's limb, Phobos ground, sky, sea, clouds and flames, tags, canister, manga bursts. |
| `anime/text.js` | Kinetic captions (automatic chunks, emphasis lettering, ink-exact fit, the fitPop clamp), bands, chips, the auto credit slot, kicker with step pips, katakana SFX with safe-zone fit, slam text, the wordmark. |
| `anime/shots.js`, `shots2.js` | The shot library (below). |
| `anime/runtime.js`, `boot.js`, `page.html` | Beats, transitions (whip with motion blur, smash, iris, cut, band wipes), shake, impact frames, actors, the UI layer, sound cues, QA hooks (`window.AQ`). |
| `anime/fonts/` | Archivo (roman, italic), IBM Plex Mono 500/600, Dela Gothic One (Latin, kana and full-width slices from Google Fonts, SIL Open Font License). |
| `examples/artemis_anime/` | Proof: the Artemis II heat shield Short rebuilt in anime from a shot list (`out/final.mp4`, `out/contact_full.png`). |
| `examples/mmx_anime/` | The MMX kit (`lab/ultra/kit/`) rebuilt from a shot list (stills check; uses the hand-built entry's masked cutouts). |

## Anime: shot library

| Type | What it does |
|---|---|
| `hook` | Beat 0: a real photo that slams in (1.32x to 1x in 9 frames) with focus lines; `keys` zoom onto the subject on the hit word. |
| `photo` | A real photo: `full` (cover, handheld sway), `panel` (tilted cel frame), `circle` (lens with amber ring, slow turn, optional `scan`), `cutout` (PNG alpha), `monitor` (on Night Shift's screen, him over the shoulder, optional pull-back). `marks` ring a point on a word. |
| `number` | A giant number slams in on its word (Dela Gothic, paper and ink outline, red drop, shine; clamped inside the safe zone) over a backdrop, a drawn craft (`art`) or a lens photo. |
| `craft` | A generic drawn spacecraft on a drawn backdrop with actions (reentry fireball, parachutes, splash, liftoff with cel billows, engine burn, coring arm) and `keys` moves; smears on fast moves. |
| `compare` | Two photos or craft in lenses or panels; each value lands as a manga burst on its word (`tone: "bad"` in red). |
| `diagram` | Paths drawing in on words, a craft riding a path (oriented along it, the fireball on hot segments), hot segments, stop markers, labels, rings, bodies, the Earth's limb backdrop (rotating), camera keys and drift. |
| `react` | Night Shift close-up (expressions, a paw thrust at the camera) or Pho (expressions, reticle, the piece outline), on speed, focus, red, cyan or ray backgrounds. |
| `band` | STEP / NEXT eyecatch band (four entry styles and NEXT) carrying the narration words or a label, numeral, step pips, date stamp, Night Shift's face. |
| `next` | The NEXT scene (Moon, rocket on a pad, Earth, Mars, or a photo) with its chip and the date slam. |
| `end` | The end card: salute, the echo mark from his eyes into the wordmark, DOWNLINK and CAT on their words, pulses on the sonic logo, a wink. |

## Anime: checks the build runs (on every frame)

Boot and render errors; caption sync (every word drawn within 2 frames of its spoken start, banded words included); caption bounds with the pop (x 80 to 900, y 260 to 1500); text at rest in the same box (chips, labels, slams, bursts, tags, stamps, band words, SFX, the wordmark, credits; text that is entering, leaving, popping or shaking is exempt); the credit audit (a real photo on screen without its exact credit, or a drawn illustration without an "Illustration" credit, fails); the flash limit (at most 3 impact frames per second). Notes: Night Shift's share of the runtime, his number of overlay moves, frames where an overlay covers a quarter of a photo subject, credits with 3 or more lines.

## Anime: render time

Build and every-frame checks: about 15 s for 34 s. Render with `lab/ultra/render_fast.mjs --workers=3`: about 65 s for the 34 s Artemis proof (1,016 frames); mix about 25 s. No frame folder on disk.
