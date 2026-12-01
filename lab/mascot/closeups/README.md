# Close-ups: giving the cat a face you can read

The owner's note (Dec 1, 2026): the cat still feels like he is missing personality; he wants him close enough that his face takes up the screen, "not like the anime one". These are mockups of eight ways to do that in the classic v1 look: flat line art, black ground, paper and amber on ink, the same echo-mark eyes, the same headset and jacket, never mirrored. No speed lines, no manga bursts, no cel shading, no katakana. Every frame is drawn by code from the v3 rig (through a close-up fork, see below), so any of these can be built by the engine.

All lines on screen are from the Nov 30 ISS Short (`shorts/2026-11-30-iss-falling/script.md`) or its long-form chapter, so the captions are real narration. Photos are the Short's NASA images (`img/float.jpg`, `img/station.jpg`), credited "NASA" in the credit slot.

![sheet](mockups.png)

## What is here

| Path | What it is |
|---|---|
| `mockups.png` | The sheet: every idea as a Short frame (top) and a long-form frame (below), ranked, with its name and one line |
| `stills/<idea>_short.png`, `stills/<idea>_long.png` | Every idea at 1080 x 1920 and at 1920 x 1080 (16 stills) |
| `anim/reaction_cutin.mp4` | Test 1, 3.0 s: the diagram shot, a hard cut to the reaction, the cut back |
| `anim/too_close.mp4` | Test 2, 2.8 s: he leans into the lens, taps the glass twice with a pressed paw, snaps back |
| `anim/side_eye.mp4` | Test 3, 2.8 s: the eyes snap to the floating astronaut, the head follows, a brow twitch, then a look to the lens |
| `anim/*.contact.png` | Every 30th frame of each test |
| `rig/close.mjs` | A close-up fork of `lab/mascot/v3/rig/catA.mjs` (the v3 rig itself is unchanged) |
| `src/scenes.js` | The eight scenes, each a pure function of time for both formats |
| `src/frame.js` | The page runtime: photos, the SVG art, kicker, captions and credit in the house chrome |
| `build/page.mjs`, `build/stills.mjs`, `build/sheet.mjs` | Build the pages, the stills and the sheet |
| `pages/*.html` | The built pages (self-contained, fonts inlined, `window.renderAt(t)`) |

Rebuild:

```sh
cd lab/mascot/closeups
node build/stills.mjs                    # all pages and stills (or a filter: node build/stills.mjs reaction)
node build/sheet.mjs                     # mockups.png
node ../../ultra/render_fast.mjs pages/reaction_short.html 3.0 30 anim/reaction_cutin.mp4 --workers=3
node ../../ultra/render_fast.mjs pages/tooclose_short.html 2.8 30 anim/too_close.mp4 --workers=3
node ../../ultra/render_fast.mjs pages/sideeye_short.html 2.8 30 anim/side_eye.mp4 --workers=3
```

Each test renders in under 10 s with three workers. The MP4s are 1080 x 1920, 30 fps, H.264, no audio stream.

## The ideas, ranked

1. **Reaction cut-in** (strong). A hard cut, right after a reveal, to his face filling the frame for about one second on a flat amber ground: four frames of anticipation (a small squash, the lids drop), then the jaw drops, the head stretches, the eyes grow and the pupil shrinks to a pin; a smaller second pop at 0.6 s is the double take ("per *hour*?"); then a hard cut back to the diagram. Use it once per Short, on the one number or fact that should land hardest ("17,500 miles per hour"), always after the reveal, never instead of it.
2. **Side-eye** (strong). The claim or the subject sits on one side (here, the astronaut who appears to have no gravity), his face fills the other side, and his eyes slide to it, lids flat, one brow up, the head following four frames later; then the eyes come back to the lens for a beat. Use it on a misconception line ("Many people think gravity does not exist up there"); it works over photos, which is where most Short beats live, and it is the best of all eight in long-form.
3. **Too close to the lens** (strong). The fourth-wall aside pushed further: he leans in until one huge disc eye and his nose fill the screen, the ring eye squinting, and taps the glass with a paw pressed flat against it (pads visible, a flat amber ring on each tap), then snaps back to his place. Use it as the version of the existing aside (`"do": "aside"`), on the same lines and under the same rules (once every two weeks, at most 3 s, never a fact).
4. **Eyes only** (good, needs care). An extreme close-up where the eyes, brows and nose fill the frame: the echo mark, alive. The lids narrow on the punchline and snap open. Use it as a half-second punctuation beat after a short, dry line ("It never lands."); it ties the mascot to the logo, but it carries one expression only (suspicion) and loses the mouth, so used twice in a video it would feel like a gimmick.
5. **Deadpan to camera** (good, depends on the voice). Straight into the lens, flat lids, one brow up, a flat mouth, no motion at all except one slow blink. Use it on the dry aside lines ("Do not say zero gravity."); the still reads, but the effect depends on the read of the line and on holding still long enough, which an automated edit tends to cut.
6. **The headset** (useful, the weakest drawing). He presses the viewer-left ear cup with his paw as amber signal arcs arrive, and his eyes widen at the news. Use it as a cold open for a news Short ("The space station is falling.") or for "this just came in"; the idea is on-brand (Downlink), but the raised arm becomes a long stretched sleeve in close-up and needs a proper close-up arm.
7. **Split frame** (functional, low personality). His face in one panel and the diagram in the other, his eyes following the moving station around the orbit with the head lagging. Use it in long-form, where the left third of a 16:9 frame works well; in a Short the caption band (y 1196 to 1430) and the Shorts buttons on the right leave only a strip for the diagram, so I put his face in the top half instead of the bottom and the diagram beside the captions, and it is still cramped.
8. **Thinking** (weak). Paw on chin, eyes up and to the side, mouth pushed to one corner, three rising dots and a ring holding a tiny version of the next diagram (Newton's cannon on its mountain). Use it on a setup question; but the thought bubble is a stock trope, the face cannot fill the frame because the bubble needs the room, and the paw-to-chin pose took the most fiddling. I would not build it.

**Dropped: smug / proud.** The half-lidded smug face is already what the existing aside does, so a separate smug close-up added nothing new; its best moment (the payoff) is better served by the reaction cut-in or the deadpan. Side-eye took its place.

### What a phone shows

At thumbnail size (about 190 px wide on the sheet) the reaction cut-in, side-eye, too close, eyes only and deadpan read at a glance: one face, one expression. The headset reads as "listening" but the arm is noise. Split frame and thinking read as a small cat with a diagram, which is what the videos already do.

## What changed in the drawing (the close-up fork)

`rig/close.mjs` is `catA.mjs` with what a full-screen face needed. Nothing in `lab/mascot/v3/` or `pipeline/engine/` was edited.

| Addition | Why |
|---|---|
| `jaw` (the chin drops, the lower face stretches) and `mouth.H` (mouth depth) | A real jaw drop; the rig's open mouth was capped by the chin |
| `hsq` (head squash and stretch about the neck top) | Anticipation squash and the stretch on the pop |
| `eyeSL`, `eyeSR` (per-eye scale) | One eye bigger: inspecting the lens, the double take |
| pupils `pin` and `big` | Pupils shrinking to a point in shock; a wide soft pupil up close |
| `mouth.flat` | A flat, unimpressed line (the cat "w" mouth reads as content, not deadpan) |
| `cheek` (a squash line under the eye) | Tried for the squint; it read as a second frown at close range, so no still uses it |
| `fx: 'sweat'` | One paper drop at the temple; built, not used in a still |
| `opt.lk` (keyline multiplier) | At 2 to 5 times his usual size the outer paper keyline is too heavy; close-ups use 0.5 to 0.8 of it, the face lines keep their weights |
| `headXf` with squash, `eyes2` | The head transform and the eyes, forked from `core.mjs` to carry the above |

The pressed paw on the glass and the signal arcs are drawn by the scenes, not the rig.

## What the engine would need

### Reaction cut-in (recommended first)

Built on Dec 1, 2026: a beat's `"cutin"` in the classic engine (`pipeline/engine/README.md`, The cat; `DIRECTOR.md` A7), with the rig channels merged into `lab/mascot/v3/rig/` (this fork is kept only so the mockup pages rebuild as they were). First use: the cannon beat of `shorts/2026-11-30-iss-falling/`. The list below is the plan as it was written.

- **A new beat-level cut, `"do": "cutin"`**: `{ "at": "hour", "do": "cutin", "face": "jawdrop", "for": 1.0 }`. For that window the frame shows the close-up instead of the current shot; the shot's own clock keeps running underneath, so the cut back lands on the diagram where it would have been. Captions, kicker and credit stay. It is a hard cut both ways, which the design system already asks for.
- **The rig additions above**, merged into `catA.mjs` and `core.mjs` instead of living in a fork (about 120 lines; every existing call keeps its look because every new channel defaults to off), plus two close-up faces in `EXPR` (`jawdrop`, `doubletake`) and a `closeup(t, face, frame)` placement helper that puts the eye line at y 790 in a Short (480 in long-form) so the mouth always ends above the caption band.
- **The amber ground** breaks the "black ground" rule on purpose: it is what makes the cut read as a different camera at a glance. It needs an explicit exception in `PLAYBOOK.md` (cut-ins only), or the series color as the ground.
- **Rules and gates**: at most one cut-in per Short, at most 1.2 s, never in the first 2 s (so first frames still differ from Short to Short, which was the real problem with the anime build) and never on the reveal word itself. `PLAYBOOK.md` currently says "never a full-frame head"; the owner's note changes that, and the playbook should say so in his words. The cat-share check (25 to 60%) should count cut-in frames.
- **Render cost**: none worth measuring. A close-up frame is the same SVG as the small cat at a larger scale, and it replaces the diagram for those frames.

### Side-eye

- **A gesture, `"do": "sideeye", "at": <subject>`**: the eyes snap to the target in 2 frames, the lids drop over 6, the head follows 4 frames later on a spring, a brow twitch on the hold, and an optional `"back": true` look to the lens before it ends. The engine already knows where the subject is (`subjects()` and the photo `focus` rect), so the target is free.
- **A close framing for the actor**: scale about 1.75 (Short) placed on the side opposite the subject. The current rule "he never covers the subject of a photo" must then be checked against his head, not his bounding box: `lint` and `fit` use rectangles today, and at this size the rectangle would forbid every framing. A head circle plus a body rectangle is enough.
- **Photo framing**: the photo has to be placed so the subject sits clear of the kicker and of his ears. In the mockup this took three tries by hand; the engine would place it from the `focus` rect.
- Render cost: the same as a photo beat.

### Too close to the lens

This is an upgrade of the existing `aside` move, not a new one: a `close` scale of about 4.4 instead of 0.95, the `jaw`/per-eye channels for the inspecting squint, and the pressed paw as a prop the move draws (about 20 lines). Its rules do not change.

## What I would try first in the next Short

One reaction cut-in on the biggest number, and nothing else new. It is the cheapest to build (one beat type, the rig channels, one placement helper), it has an obvious place in every explainer (each one has a reveal), and it is easy to measure: compare the retention curve around the reveal and the comment count against the last ten Shorts. If it works, the next step is side-eye on a misconception line, then the too-close version of the next scheduled aside.

## Honest weaknesses

- The compositions were placed by hand, per format. The engine would need rules, and the first version of those rules will produce worse frames than these.
- In the Short, the caption band sits over his chin and collar in every close-up. The mouth stays above it only because each scene was framed for it; a jaw drop deeper than about 130 units would go under the captions.
- At the most extreme brow lift the brows sit on the headset band, which reads but is not pretty.
- The lower third of most Short close-ups is jacket and sleeves. It is honest (he is a whole cat), but it is busy under the captions; a darker jacket fill or a tighter crop would help.
- The split-frame diagram on the Short runs close to the Shorts buttons on the right edge. None of these were checked under the real Shorts overlay.
- The fork duplicates `catA.mjs`. It should be merged into the rig, not kept.
