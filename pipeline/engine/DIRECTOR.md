# Director guide: writing a shot list

You are the director of one Downlink Cat Short. You receive a fact-checked script, its fact table, the images (with credits), and the word timings. You write `shotlist.json`; the engine (`pipeline/engine/build.mjs`) turns it into the video. You decide what the viewer sees on every word and how the cat acts. You never decide pixels the style already fixes, and you never add a fact the script and its fact table do not hold.

**Classic is the house style (Nov 30, 2026) and the engine's default.** Black Full Bleed ground, amber Telemetry type, real photos with credits, big numbers, full-frame hero diagrams, and the small line-drawn Night Shift cat as a presenter inside the explainer. Part A is the house style. Part B is the reference for the older classic shots. Part C is the anime archive: it still builds when a shot list says `"style": "anime"`, and it is not used for new Shorts.

# Part A: classic (house style)

Read first: `PLAYBOOK.md`, `design-system/README.md`, `design-system/Motion.md`, `pipeline/engine/README.md` (the shot library and the checks), `pipeline/engine/schema.json`, and two worked shot lists: `shorts/2026-11-30-iss-falling/shotlist.json` (an explainer that loops: a photo hook, a gauge, Newton's cannon as the `orbit` hero, a custom cat tool, an aside) and `pipeline/engine/examples/hero_shots/shotlist.json` (a fixture with every hero shot).

## A0. The rhythm and loop rules

These are the house rules. The build and `tools/rhythm.py` enforce the ones a machine can check (see A9); you are responsible for the rest.

```
RHYTHM AND LOOP RULES (Shorts, 30-45 s)
1. First frame is already moving. No title card, no logo, no cat intro.
2. Hook in the first second, as a question, a striking number, or a line that starts mid-thought. If the best line comes late, put 1-2 s of it at the very start, then cut back.
3. On-screen text hook: 6-8 words that open a question, never a label ("Voyager just crossed a line" beats "Voyager milestone").
4. Visual change every 1.5-2.5 s: a new image, diagram, zoom, or caption state. No static hold longer than 3 s.
5. Voice rhythm: fast through setup, a half-beat pause before each reveal, slow and punched on the payoff. Punch-in zoom and a sound hit on every reveal.
6. Structure: hook, then 2-3 beats of setup, tension, payoff each. Every beat ends pulling into the next one.
7. Cut every pause and every repeated point. Do not explain the same thing twice.
8. End on the payoff. No outro, no "follow for more", no fade.
9. Loop: the last spoken line must flow grammatically into the first line (last: "...and that is why it is still", first: "the farthest thing humans ever built"). The last frame must match the first frame's composition and color so the cut back is invisible. Music bed is continuous across the loop point.
10. Verify before upload: play the last 3 s into the first 3 s. If the join is audible or visible, re-edit.
```

## A1. Inputs

| Input | Where | What you take from it |
|---|---|---|
| Script | `<short>/script.md` (lines starting `> `) | The narration, the emphasis words, the series, the hook type and text, the loop line. |
| Fact table | `<short>/factcheck.md` (name it in `"facts"`) | Every number, label and date you put on screen. The build refuses a number that is in neither the narration nor a Claim or Quote cell of a fact row (a table row whose last cell is a URL); numbers that appear only in notes or judgment calls do not count. |
| Images | `<short>/img/` and `<short>/assets.md` | What each image shows and its credit; you must look at every image (Read tool) before using it. |
| Word timings | `<short>/captions.json` (made by `align_captions.mjs`) | The words you anchor to. List them with their frames: `python3 -c "import json;[print(i,w['text'],round(w['start']*30)) for i,w in enumerate(json.load(open('captions.json'))['words'])]"`. |
| Bed | `lab/sound/beds/beds.json` | Never the bed of the previous Short. |

## A2. The top of the shot list

```json
{ "version": 1, "style": "classic", "ending": "loop", "series": "HOW DOES THAT WORK", "title": "The Station Is Falling",
  "bed": "bedA_pluck", "facts": "factcheck.md", "fourth_wall": true,
  "hook": { "type": "reveal", "text": "The space station is falling right now", "lines": ["THE SPACE", "STATION IS", "*FALLING*", "RIGHT NOW"] },
  "stress": ["falling.", "90", "never", "17,500"], "assets": { ... }, "beats": [ ... ], "cat": { ... } }
```

- **`ending`**: `"loop"` for every new Short (it is the default when the last beat is not a NEXT card). `"next"` is the old NEXT card ending, kept for the older Shorts. `"cut"` is for long-form chapters only (`"format": "long"`, see A10).
- **`series`**: `LAUNCH DAY`, `JUST DISCOVERED`, `HOW DOES THAT WORK`, `BY THE NUMBERS`, `WHAT IF`, `SPACE HISTORY`. Each has one flat series color (flame, ice, amber, lime, violet, sand) that the engine uses for the kicker mark, the accent word of the hook and secondary diagram strokes. Amber stays the brand accent for captions and key numbers. You never pick colors by hex.
- **`hook`**: `type` is `question`, `number`, `midthought` or `reveal` (rule 2); `text` is the on-screen text hook, 4 to 8 words (6 to 8 is the target) that open a question, never a label (rule 3). `lines` (optional) splits the same words into 1 to 4 headline lines, with `*word*` for the accent; without it the engine balances the lines. The build report records the hook type and text, and the publish gate refuses a Short that repeats the previous Short's hook type.
- **`facts`**: the fact table. Every number on screen (labels, values, counters, signs, the next event's date) must appear in the narration or in this file.
- **`fourth_wall`**: `true` only when the script carries the aside line (about one Short every two weeks; see A7).
- **`tools`**: a custom cat tool, when no built-in one fits (see A7).

## A3. Cut the script into beats

- One beat per claim: 5 to 9 beats in 30 to 45 s. A beat starts on the word that names its subject (`"start": "Newton's"`), not on a filler word. A word that occurs more than once needs `#n` (`"Fire#2"`; the count ignores case and punctuation, and the builder lists the occurrences when you forget).
- Beat 0 is the `hook`, on the first word: a real photo of the subject (or line art when no photo shows it), already moving, with the hook text on it. No title card, no logo, no cat intro.
- The last beat is the loop beat: `{ "id": "loop", "start": "<first word of the last line>", "transition": { "type": "iris" }, "shot": { "type": "loop", "text_at": "<word>" } }`. The hook picture comes back and runs into frame 0; the hook text lands again on `text_at` (at least 18 frames before the end), so the last words of the narration are completed by the hook line on screen. Give the loop beat 1 to 3 s.
- Structure (rule 6): hook, then two or three beats of setup, tension and payoff. One long hero beat is fine (the proof Short's cannon beat runs 25 s) when it changes every 1.5 to 2.5 s from inside: shots fired, camera keys, labels, a number, a lens. The build fails when the picture holds still for more than 3 s.
- **Reveals** (rule 5): put `"reveal": "<word>"` on the beat that holds a reveal. The engine gives it a punch-in zoom (7% in 3 frames, settling over about 0.8 s) and two sound cues (a swell that peaks on the word and a hit on it). Use it on the two or three real reveals of the Short, not on every beat.
- **A dated upcoming event** (the old NEXT card content) goes on a payoff beat: `"next": { "text": "EUROPA CLIPPER FLYBY", "date": "THU 03 DEC", "at": "<word>" }`. The date format is `DDD DD MMM`, from Launch Library 2 or the story's source, and it must be in the fact table. No dated event: no `next` (never invent one).

## A4. Choose the shot for each beat

| The narration says... | Use | Notes |
|---|---|---|
| The first line (always) | `hook` | A photo that shows the subject, framed so the subject is clear of the top-left text; the hook text is drawn as the headline (or give `number` for a striking number). `push` 0.05 to 0.06 and a `drift` so frame 0 is in motion. |
| Something a real photo shows | `photo`, `lens` | See Part B. A photo must show what the narration says. |
| A number from the script | `count`, or `number` inside a hero shot | One giant number per beat; units and conversions on the `data` line. |
| How something moves under gravity: an orbit, a flyby, a transfer | `orbit` | The hero for "how does that work". Three modes: `cannon`, `flyby`, `transfer`. |
| How big something is | `scale` | A continuous zoom-out; each object dwarfs the last; optional "how many fit" fill with a counter. |
| What is inside something | `cutaway` | A body opens into layers, one per word. |
| How hot, how far, how strong: values on one scale | `gauge` | Markers drop in and settle on their values; the camera can travel along the scale. |
| Something that changes over time | `graph` | A line that draws in step with a small diagram above it. |
| Two to four quantities compared | `bars` | Part B. |
| A conclusion or quote from the team | `fact` | Part B. |
| The last line | `loop` | The hook picture returns. |

The hero diagrams (`orbit`, `scale`, `cutaway`, `gauge`, `graph`) fill the stage (y 300 to 1150) with strokes of 6 to 10 px, bodies filled in flat color, and labels in IBM Plex Mono that the engine places so they never collide and never leave the text zone (x 80 to 900). You give no pixel positions for labels: you say what a label is on (`"on": "planet"`) and, when you care, which sides it prefers (`"prefer": ["left", "nw"]`). Things draw in on the word that names them and settle with a small overshoot; the camera is one continuous move. Every hero beat needs `"source"` (it shows as `Source: NASA`).

### `orbit`: bodies and craft that move the way gravity moves them

The paths are computed (two-body motion, Kepler timing), never drawn by hand. The craft or cannonball is the persistent amber dot, with a speed arrow whose length follows its speed.

```json
{ "id": "cannon", "start": "Newton's", "hit": true, "transition": { "type": "cut" }, "source": "NASA", "reveal": "never",
  "shot": { "type": "orbit", "mode": "cannon", "period": 170,
    "planet": { "label": "Earth", "r": 250 }, "mountain": { "h": 78, "at": "answer:" }, "cannon": { "at": "cannon" },
    "shots": [ { "at": "Fire#1", "speed": 0.6 }, { "at": "Fire#2", "speed": 0.84 }, { "at": "proper", "speed": 1 } ],
    "fall": { "at": "curve#1", "until": "For" },
    "become": { "at": "station,#2", "glyph": "station" },
    "number": { "value": 17500, "style": "count", "at": "17,500", "land": "miles", "data": "MILES PER HOUR _·_ 28,000 KM PER HOUR", "exit_at": "The#7" },
    "lens": { "image": "float", "at": "crew", "r": 240, "pos": [800, 545] },
    "labels": [ { "text": "A very tall mountain", "on": "mountain", "at": "mountain.", "until": "At#1", "prefer": ["left", "nw"] },
                { "text": "Faster: farther", "on": "landing1", "at": "farther", "until": "the#4" } ],
    "camera": [ { "at": "Newton's", "zoom": 1.55, "center": "cannon", "screen": [430, 560] },
                { "at": "At#1", "zoom": 1.15, "center": "planet", "screen": [540, 738], "frames": 40 },
                { "at": "curve#1", "zoom": 2.1, "center": "ball", "screen": [540, 520], "roll": true, "frames": 40 },
                { "at": "It#5", "zoom": 1.15, "center": "planet", "screen": [540, 738], "frames": 34 } ] } }
```

- `mode: "cannon"` (Newton's cannonball: why the station does not fall). `shots[].speed` is a fraction of the speed of a circular orbit at the muzzle: under 1 the ball lands (0.6 near, 0.85 far), 1 circles the planet for good. `period` is the frames one orbit takes. `fall` shows the pull toward the centre and the straight line the ball would take without it. `become` turns the ball into a small generic station. A camera key with `"roll": true` rides with the ball, the ground curving away under it.
- `mode: "flyby"` (a gravity assist): a planet moving along its orbit and a craft that passes behind it and leaves about 1.9 times faster. `closest_at` is the word of the closest approach (the path bends there, and the trail turns amber); `rate` slows or speeds the encounter. The speed arrow grows because the speed really changes (the motion is computed in the Sun's frame). A pass ahead of the planet, which loses speed, is not built yet.
- `mode: "transfer"` (to Mars): `sun`, `inner` and `outer` with their `orbit` radii; the craft leaves on `depart` and arrives on `arrive`, on a Hohmann half ellipse with Kepler timing, where the outer planet will be.
- For every mode: `camera` keys (`zoom`, `center`: `"planet"`, `"cannon"`, `"ball"` or `[x, y]` in world units, `screen`: where that point sits on screen), `labels` (`on`: `"planet"`, `"ball"`, `"cannon"`, `"mountain"`, `"landing0"`, `"sun"`, `"inner"`, `"outer"` or `[x, y]`), `number` (a giant number from the narration), `lens` (a real photo in a lens tied to the craft, with its credit).

### `scale`: a size comparison by one continuous zoom-out

```json
{ "id": "sizes", "start": "Earth#1", "source": "NASA",
  "shot": { "type": "scale",
    "objects": [ { "id": "earth", "label": "Earth", "d": 1, "color": "series" },
                 { "id": "jupiter", "label": "Jupiter", "d": 11.2, "color": "amber", "at": "Jupiter" },
                 { "id": "sun", "label": "The Sun", "d": 109, "color": "amber", "at": "Sun" } ],
    "fill": { "of": "sun", "with": "earth", "count": 1300000, "at": "fit", "land": "million", "label": "EARTHS FIT INSIDE THE SUN" } } }
```

Objects are circles on one baseline, smallest first, each at its true relative size: `d` is the true diameter in one unit for all of them (it sets the drawn size and is never shown; put a sourced value in `value`). An object can be a real photo in a lens (`"image": "<asset>"`, credited while it shows). Each new object arrives on its word while the camera pulls back. `fill` pours small circles into a big one while a counter climbs to `count`, a number from the facts, landing on `land`.

### `cutaway`: a body opens into layers

```json
{ "id": "inside", "start": "Inside", "source": "NASA", "reveal": "core",
  "shot": { "type": "cutaway", "body": { "label": "Jupiter" },
    "layers": [ { "label": "Cloud tops", "r": 1, "at": "clouds" }, { "label": "Liquid hydrogen", "r": 0.86, "at": "liquid" },
                { "label": "Metallic hydrogen", "r": 0.62, "at": "metallic" }, { "label": "A fuzzy core", "r": 0.3, "at": "core" } ] } }
```

Two to six layers, outermost first; `r` is each layer's outer radius as a fraction of the body (the first is 1). Each layer swings open on its word, the wedge widens a little every time, and its label (with an optional `value` from the facts) joins a column beside the body. `body.image` puts a real photo on the uncut part. `side` chooses where the body sits (`"left"` by default; the labels take the other side).

### `gauge`: a vertical scale with markers that settle on their values

```json
{ "id": "gravity", "start": "Up", "transition": { "type": "push", "dir": "up", "frames": 12 }, "source": "NASA", "reveal": "90",
  "shot": { "type": "gauge", "title": "Earth's gravity", "range": [0, 100], "ticks": 20, "side": "right",
    "markers": [ { "label": "On the ground", "value": 100, "at": "Up", "color": "paper" },
                 { "label": "At the station: about", "text": "90%", "sub": "200 to 250 miles up", "value": 90, "at": "90" } ] } }
```

`value` places a marker on the scale and is never shown; `text` is the value as it reads, in giant type; `sub` is a mono line under it. The column fills to the newest marker, so every new value is a visible move. The ticks carry no numbers. `scale: "log"` for values that span many powers of ten; `camera: [{ "at": word, "range": [min, max] }]` travels along the scale (the ticks slide).

### `graph`: a line that draws with the thing that makes it move

```json
{ "id": "transit", "start": "When", "source": "NASA",
  "shot": { "type": "graph", "kind": "transit", "from_at": "crosses", "until": "dips.",
    "star": { "label": "Star" }, "planet": { "label": "Planet", "ratio": 0.22 },
    "y_label": "Brightness", "x_label": "Time", "marks": [ { "at": "dips.", "label": "The dip" } ] } }
```

`kind: "transit"`: a planet crosses its star and the brightness line dips; the dip is computed from the overlap of the two discs. `kind: "curve"`: you give `points` (`[x, y]`, x increasing) and two bodies `a` and `b` that move apart as the line rises (the Moon drifting away). The line draws between `from_at` and `until`. The axes carry names, never numbers; `marks` put a label on the line where it is on a word.

Rules that apply to every choice:
- **An image must show what the narration says.** A photo of a different rover, a different galaxy or a generic sky is wrong; use a hero diagram instead.
- **The diagram is the star of the frame.** Use the camera: start close on the thing being named, pull back for the whole picture, ride with the thing that moves. The build notes beats with empty bands; look at those stills.
- **Cause is visibly followed by effect**: the cat clicks and the cannon fires; the shot is faster and it lands farther; the marker drops and the column follows.
- **The payoff is a visible transformation**: the path closes into an orbit, the number lands, the layers open, the ball becomes the station.
- **Credits**: photos credit themselves (from `assets`), on every frame any of the photo shows, lenses included. A drawn beat needs `"source"`.
- Labels are facts only: names, units, places. No "not to scale", no "DIAGRAM", no fake readouts, no numbers on axes.

## A5. Transitions

- Vary them; never three of the same in a row. `frames` 10 to 14 is the default feel.
- `morph` when the next beat grows out of something on screen; `iris` from photo to photo, or from the amber dot of a diagram into a photo (the proof Short's loop beat irises out of the station); `push` for a change of place, with a direction that continues the motion.
- `cut` only on a hit word; set `"hit": true`.
- The amber dot carries across: every shot names where the dot is when it enters and leaves, and iris and morph move it between them.

## A6. Text, credits and truth

- Captions are automatic: every narration word, verbatim, on its frame, in the zone y 1160 to 1440.
- The hook text, the kicker, labels, values, counters, the next event: every string you write is checked for filler labels and for numbers without a source.
- Photos credit themselves. A hero diagram shows `Source: <source>`. The build audits every frame: each image drawn must have its exact credit in the slot on that frame, and a frame of line art must show its source (`creditAudit` in the build report; any miss fails the build).

## A7. The cat: a small presenter with tools

He is a guide and a reaction inside the explainer, never the source of a fact. He stays small (`"scale"` 0.28 to 0.36). The build fails when he is on screen for less than 25% or more than 60% of the runtime, or uses fewer than 8 different moves.

```json
"cat": { "scale": 0.3, "opening": { "pose": "peek", "to": "left" },
  "moves": [ { "at": "falling.#1", "do": "point", "target": "el:subject" },
             { "at": "Up", "do": "hold", "tool": "pointer" },
             { "at": "gravity#1", "do": "use", "target": "el:marker0" },
             { "at": "strong.", "do": "exit", "how": "zip", "to": "left" },
             { "at": "do#2", "do": "aside", "until": "it#1" },
             { "at": "very", "do": "enter", "how": "pop", "box": "caption", "along": 0.12 },
             { "at": "tall", "do": "hold", "tool": "clicker" },
             { "at": "Fire#1", "do": "use", "target": "el:cannon" },
             { "at": "It#6", "do": "exit", "how": "jet", "to": "up" } ] }
```

- **The opening pose** (`"opening"`): his first pose, a move already in progress on frame 0, so the first frame is never a cat intro. One of: `peek` (ears and eyes over the caption box), `tether` (dropping on a tether from the top), `dot_ride` (riding the amber dot in), `jump` (in the air, fists up), `magnifier` (holding the magnifier to the photo's subject), `zero_g` (upside down in zero-g), `stride` (walking in mid-stride), `point_up` (pointing up with the pointer), `jet` (flying in on the jet pack), `skid` (sliding in on the thruster board). `"to"` is where he ends up: `"left"`, `"right"`, or `[x, y]`. The build report records it (`cat.opening`), and the publish gate refuses a Short that repeats the previous Short's opening pose. The opening already puts him on screen, so his first `enter` or `exit` is an `exit`; and because the Short loops, he must be out of frame (an `exit` that has finished) before the loop beat, where the engine shows the opening arriving again.
- **Visits**: after the opening, two or three visits, each an entrance, reactions and an exit. Entrances `pop`, `drop`, `skid`, `float`; exits `zip`, `tether`, `float`, `jet`; travel `hop`, `walk`, `scoot`, `fly`, `swing`, `float`, `skid` (Part B has the details).
- **Reactions on the words they react to**: `point` at the thing named, `gasp` on the reveal, `what` on a question, `nod` and `listen` on explanations, `thumbs`, `bounce`, `shrug`, `wave`, `sign` (a number the narration just said), and `expr` for the mood.
- **Operating the diagram**: `push` (both paws thrust toward a target: he pushes the craft, a layer, a marker), `lean` (an elbow propped beside him), and the tools below. Time the move a few frames before the effect, so the effect follows the cause. Targets are elements of the shot on screen: `el:cannon`, `el:ball`, `el:planet`, `el:landing0`, `el:lens`, `el:number` (orbit); `el:<object id>` (scale); `el:layer0`, `el:wedge`, `el:body` (cutaway); `el:marker0`, `el:rail` (gauge); `el:line_head`, `el:body`, `el:graph` (graph); `el:subject` everywhere; or `dot`, `caption`, `left`, `right`, `[x, y]`.
- **Tools**: `{ "at": w, "do": "hold", "tool": "<name>" }` puts a prop in his paw; it follows his paw and forearm until `{ "do": "drop" }` or his exit. `{ "at": w, "do": "use", "target": ... }` aims the tool at the target with a wind-up and an overshoot (`"until"` holds it; `"jab": true` repeats a short thrust; `"follow": true` tracks a moving target). The library: `pointer` (a stick), `magnifier`, `wrench`, `clipboard`, `telescope`, `flashlight` (a flat beam reaches the target while he uses it), `ruler`, `thermometer`, `marker`. With the marker he can draw a diagram path: `{ "at": w, "do": "draw", "target": "el:<id>", "until": w2 }` flies him along with the marker tip on the point being drawn (the shot's `<id>_head`; today the graph's line: `"target": "el:line"`). After a `draw` he is in the air: give him a `float`, `fly` or `hop` back to a standing spot, or an exit.
- **No existing tool fits? Make one.** Define it in the shot list and use it by name:

```json
"tools": { "clicker": { "svg": "<line x1=\"50\" y1=\"42\" x2=\"50\" y2=\"10\" stroke-width=\"5\"/><circle cx=\"50\" cy=\"8\" r=\"6\" fill=\"amber\" stroke=\"amber\"/><rect x=\"31\" y=\"42\" width=\"38\" height=\"54\"/><circle cx=\"50\" cy=\"62\" r=\"10\" fill=\"amber\" stroke=\"paper\" stroke-width=\"4\"/>",
                         "grip": [50, 86], "tip": [50, 6], "size": 150, "angle": 0 } }
```

  Draw it in a 100 x 100 box, pointing up (the working end at the top). Use only `path`, `line`, `polyline`, `polygon`, `circle`, `ellipse`, `rect` and `g`; strokes and fills are the tokens `ink`, `paper`, `amber`, `muted`, `series` or `none` (the default is the house style: ink fill, paper stroke 5, round joins; amber for the working end). `grip` is the point in his paw, `tip` the working end that a `use` aims, `size` the on-screen length of the box in pixels at cat scale 0.34 (60 to 320), `angle` an extra rotation. The build refuses anything else: no script, no text, no images, no links, no style or event attributes, at most 40 shapes and 3,000 characters. When the Short builds cleanly the tool is saved to `pipeline/engine/tools_library/<name>.json`, and later Shorts use it by name with no definition. A tool carries no number and no label: it is a prop, never a fact.
- **The fourth-wall aside** (only with `"fourth_wall": true`): `{ "at": "<first word>", "do": "aside", "until": "<last word>" }`. He comes right up to the lens, large and low in the frame, half-lidded and smug, and taps the glass (a small ring where his paw meets the screen); the picture behind him dims by 30%; the caption for those words is drawn on paper instead of ink, slightly tilted, so it reads as him talking to you; everything snaps back on the next word. At most once per Short, at most 3 s, never on beat 0, never on a reveal word. The line states no fact. The build report records `fourthWall`.
- Never mirror him, never put him over caption words or a photo's subject, never let him hold a number that is not in the facts.

### Reaction cut-in

A hard cut to his face filling the frame for about one second, then a hard cut back. It is a beat field, not a cat move:

```json
{ "id": "cannon", "start": "Newton's", "reveal": "never",
  "cutin": { "at": "miles", "face": "jawdrop", "for": 1.0, "ground": "amber" },
  "shot": { "type": "orbit", "number": { "value": 17500, "at": "17,500", "land": "miles" } } }
```

- **When to use it**: once per Short (at most twice in a long-form chapter), on the biggest number or the most surprising fact, one word after it lands. The number must already be readable when the cut comes: in the example the count-up runs on "17,500" and the cut lands on "miles", so the viewer reads the number, then sees him react to it.
- **Faces**: `jawdrop` (the jaw drops, the pupils shrink to pins, the brows go up: the biggest number), `stunned` (wide eyes, a flat open mouth: a fact that is hard to believe), `delighted` (a big grin, the eyes curved up: good news), `deadpan` (flat lids, a flat mouth: a dry fact). `"for"` is 0.5 to 1.2 s (1.0 is the default). `"ground"` is `amber` (the default: it reads as a different camera at a glance), `ink` or `series`.
- **What happens**: a 2-frame squash on the cut, the face springs in with a small overshoot, one double take, then the cut back. The beat's shot keeps running on its clock underneath, so the cut back lands where it would have been. The overlay cat is hidden during the cut-in (never two cats); captions, the kicker and chips stay on top; the credit slot is empty (no photo is drawn); a `cutin` cue (`pop`) plays on the cut. The cut-in frames count toward his on-screen share.
- **When not to use it**: on solemn topics (a death, an accident, a loss), in the first 2 s, on the hook or the loop beat, on the reveal word itself or over it (a beat's `reveal` or a giant number's `at` word), over the fourth-wall aside, or as a second reaction in the same Short. The build refuses all of these except the topic, which is your call.
- **Photosensitivity**: the amber ground is a large brightness change both ways. Keep every other impact (a reveal hit, a hard cut, a number slam) out of the same second, and run `lab/ultra/anime/tools/pse.py` on the final video (at most 3 flashes in any second).

## A8. Banned

Starfields or particles, nebula gradients, glow, added lens flares, HUD rings, frosted glass, typewriter text, fade-and-slide-up everywhere, everything entering at once, centred layouts, a top progress bar, emoji, "not to scale" or other filler labels, invented dates, numbers not in the script or its fact table, numbers on axes, photos that do not show what is said, unlabelled AI imagery, a cat that sits still for a whole beat, hard cuts without a hit word, full-frame flashes (the reaction cut-in's flat ground is the one exception, once, under the rules in A7), an outro, a NEXT card, "follow for more", a fade at the end.

## A9. QA (required, at most 3 fix rounds)

1. `node pipeline/engine/build.mjs <short>`. Fix every validation error (they name the beat and the field) and every failed check. For a Short that loops the build checks, on top of the older checks: the hook type and the 4 to 8 word hook text; the first frame is moving; no static hold of the picture over 3 s; the length is a whole number of beats at 120 BPM and the tail after the last word is under 0.9 s; the loop (the last frame against frame 0 with captions hidden: similarity at least 0.97, or at least 0.93 with a step across the join no larger than the motion around it); the cat's share (25 to 60%), his 8 different moves, his exit before the loop beat; the aside rules; the cut-in rules; every number on screen against the narration and the fact table; every frame of the picture drawn once without an error.
2. Stills at every beat boundary: the build prints `QA frames` (beat boundaries, reveals, the aside, the last frame); render them with `pipeline/engine/tools/stills.sh <short> <frames>` and look at `out/qa_sheet.png` with the Read tool. For each still ask:
   - Does the picture show what is being said on that word?
   - Is the frame full? Would a viewer screenshot it? Is the diagram the star?
   - Is any text cut, crossing x 900, under the cat, or over the subject?
   - Is the credit right for what is on screen?
   - Is the cat doing something, clear of captions and subjects, with the right tool?
3. Lint details: `node pipeline/engine/tools/inspect.mjs <short> <frames>` prints the cat box and every caption and subject rectangle he touches.
4. Fix in the shot list, rebuild, look again. Stop after three rounds and write what is left in the Short's notes.
5. Render: `node lab/ultra/render_fast.mjs <short>/anim.html <seconds> 30 <short>/out/video.mp4 --workers=4` (`<seconds>` is the build report's `seconds`; about 70 s for a 40 s Short).
6. Mix: `python3 lab/sound/mix.py --voice <short>/voice.mp3 --bed lab/sound/beds/<bed>.wav --cues <short>/out/cues.json --out <short>/out/mix.m4a --video <short>/out/video.mp4 --mux <short>/out/final.mp4 --bed-under 18 --loop --report <short>/out/mix.report.json`. The report must say `"loop": true`, `head_silence_s` and `tail_silence_s` at most 0.4, -14 LUFS, true peak at or below -1.5 dBTP.
7. Rhythm: `python3 pipeline/engine/tools/rhythm.py <short>/out/final.mp4 --loop --json <short>/out/rhythm.json` (exit 1 when the picture holds still for more than 3 s).
8. The loop (rule 10): `python3 -I pipeline/engine/tools/loop_join.py <short>/out/final.mp4 <short>/out/loop_join.png` and look at it; then play the last 3 s into the first 3 s. If the join is audible or visible, re-edit.
9. A contact sheet of the final video, then delete the intermediates (`out/video.mp4`, `out/mix.m4a`, `out/stills/`, `out/build/`).

## A10. Long format (a chapter of a long-form video)

A long-form video is a set of chapters (`pipeline/LONGFORM.md`). You direct each chapter exactly like a Short, from its own script, fact table, captions and images, with `"format": "long"` and `"ending": "cut"` at the top of its shot list. The frame is 1920 x 1080, and it is a landscape layout, not a stretched phone frame.

- **The zones:** kicker top left; photos fill the whole 16:9 frame; diagrams use the stage (y 140 to 790), usually the right two thirds or the centre, with the cat beside them; a giant number or a headline keeps to the left half, and a lens sits beside the number; captions are one or two lines along the lower third (smaller than in a Short, up to 8 words a line); the credit slot is bottom left. Text stays inside x 96 to 1824, y 54 to 1026.
- **Use the width.** In `orbit`, place the camera with `"screen": [x, y]` in landscape pixels: the whole orbit sits well at `[1130, 470]` with zoom 0.88, leaving the left third to the cat; put a `lens` at about `[560, 455]` with the planet moved right. A `gauge` takes `"side": "right"` (the rail right of centre, the giant value to its left) or `"left"`. A `graph` puts its small diagram on the left and the line on the right. A `cutaway` body sits a third of the way in, its labels beside it.
- **The cat is the host.** He stays the same pixel size as in a Short, so he reads smaller: scale 0.28 to 0.36, on the caption floor, usually on the side the diagram leaves free (`"to": "left"`). An `"opening"` is optional. The aside works as in a Short and counts against the same gap.
- **Ending `"cut"`:** no loop beat and no NEXT card. The chapter ends 0.3 s after its last word, on its last picture; end the script on the line that pulls into the next chapter. The first beat need not be a `hook`.
- **Shots that work:** `hook` (with a photo), `photo`, `lens`, `count` (with a lens photo), `bars`, `fact` (without line art), `orbit`, `scale`, `cutaway`, `gauge`, `graph`. The build refuses `diagram`, `points`, `next` and `loop` in this format.
- **Rhythm:** a visual change every 3 to 5 s; the build fails on a static hold of the picture over 6 s. Reveals, the credit audit, the numbers check and the cat's limits are the same as in a Short.
- **Commands** (as A9, with three differences): mix with `--chapter` in place of `--loop`; run `python3 pipeline/engine/tools/rhythm.py <chapter>/out/final.mp4 --max-hold 6 --json <chapter>/out/rhythm.json`; there is no loop strip. The worked example is `longform/2026-11-30-pilot/ch01_iss/shotlist.json`.

# Part B: the older classic shots (reference)

These shots are part of the house style and are used inside Part A's Shorts (`hook`, `photo`, `lens`, `count`, `bars`, `fact`, `diagram`, `points`). The NEXT card (`next`) and `"ending": "next"` are kept only so the older Shorts rebuild.

## B0. Inputs (older Shorts)

| Input | Where | What you take from it |
|---|---|---|
| Script | `<short>/script.md` (lines starting `> `) | The narration, the emphasis words, the series, the facts. |
| Sources | the script's source list | Every number, label and date you put on screen. |
| Images | `<short>/img/` and their credits | What each image shows; you must look at every image (Read tool) before using it. |
| Word timings | `<short>/captions.json` (made by `align_captions.mjs`) | The words you anchor to. List them with their frames: `python3 -c "import json;[print(i,w['text'],round(w['start']*30)) for i,w in enumerate(json.load(open('captions.json'))['words'])]"`. |
| Next event | Launch Library 2 or the story's source | The NEXT card's headline and date. No dated event: `"date": null` and a pointer to "This week in space · Sunday". |
| Bed | `lab/sound/beds/beds.json` | Never the bed of the previous Short. |

## B1. Cut the script into beats

- One beat per claim, usually one per sentence: 6 to 9 beats in 30 to 40 s. A beat starts on the word that names its subject (`"start": "Opportunity#2"`), not on a filler word.
- The hook is beat 0 and starts on the first word. The NEXT card is the last beat and starts on the first word of the closing line ("Next", "MeerKAT", "Liftoff").
- The picture must change at least every 1.5 s. A beat longer than 2 s needs inner motion: a camera key, a ring mark, a number landing, a bar growing, line art drawing in, the dot travelling. The builder warns on beats over 8 s.
- Words that appear more than once need `#n` (`"the#2"`); the builder lists the occurrences when you forget.

## B2. Choose the shot for each beat

| The narration says... | Use | Notes |
|---|---|---|
| The first line (always) | `hook` | A photo that shows the subject, framed so the subject is clear of the top-left text; a giant number from the script, or a 1 to 3 line headline (`headline_size` 100 to 140 on busy photos). Anything at the first word is drawn finished on frame 0. No photo shows it (a radio burst, an orbit): line art (`elements`) instead of `image`. |
| Something a real photo shows | `photo` | `frame` puts the subject left, center or right; leave the other side for the cat. `push` 0.04 to 0.06. `marks` ring the exact thing the narration names, on its word. `camera` keys move to a new framing on a word ("found", "So"). |
| A number from the script, with an image of its subject | `count` with `image` | The lens sits under the number on the side away from the cat. `style: "slam"` for a stated value, `"count"` to count up, `"roll"` for an odometer between two close values (28.06 to 28.10). |
| A number with no photo of it | `count` with `diagram` | Line art that shows what the number is about (the path, the two sizes), never decoration. |
| Two to four quantities compared | `bars` | One scale, one speed: the shorter bar stops first. `data` repeats the script's words ("ALMOST 15 YEARS"). |
| "Every X ever" against many items | `bars` with `race: true` | Icons from a sourced graphic (`kind: "graphic"` with `crop`); no numbers you cannot source. |
| How something works, where something goes | `diagram` | The dot is the thing moving (`dot.path`, `dot.keys`); `camera: {"follow": "dot"}` for long paths; `region: "right"` keeps the left for the cat. |
| A count you can draw (points, samples) | `points` | The count on screen is the number of points drawn. |
| A conclusion or quote from the team | `fact` | Short lines (2 to 4 words each), the decisive word in `*amber*`, the attribution in `by`. |
| The closing line | `next` | Headline names the real next event; date `DDD DD MMM` or null; the pointer on "Follow". Optional `art`: a route to the destination, the dish, the rocket. |

Rules that apply to every choice:
- **An image must show what the narration says.** A photo of a different rover, a different galaxy or a generic sky is wrong; use line art instead.
- **Fill the frame.** Numbers sit at the top; something real fills y 640 to 1150 under them (a lens, line art, bars, the cat). The build notes beats with empty bands; look at those stills.
- **One giant number per beat**, from the script. Units and conversions go on the `data` line, in `_muted_`.
- **Credits**: photos credit themselves (from `assets`); a line-art beat needs `"source"` (it shows as `Source: NASA`). Copy credits exactly as the source gives them.
- **The chip** (`"chip"` on a beat) only on the beat about a body beyond Earth orbit, with a computed value and its `source` (JPL Horizons, the article). Never guess a light time.
- Labels are facts only: names, units, places. No "not to scale", no "DIAGRAM", no fake readouts.

## B3. Choose the transitions (the flow)

- Vary them; never three of the same in a row.
- `morph` when the next beat grows out of something on screen (a photo shrinks into the icon it becomes; a lens shrinks into a diagram's dot). The dot carries across: put the dot where it should land (a `mark` on the photo, the diagram's first `dot.keys` position, a bar row's icon with `dot_row`).
- `iris` from photo to photo or photo to lens: the old shot closes into the dot on its subject and the new one opens from it.
- `push` for a change of place or time, with a direction that continues the motion (the chart leaves `up` while the record-day photo rises; a photo drops in `down`).
- `cut` only on a hit word ("Liftoff", "Next"); set `"hit": true`. The NEXT card usually cuts.
- `frames` 10 to 14 is the default feel; 16 for a big scale change, 8 for a snap.

## B4. Choreograph the cat

He is a guide and a reaction, never the source of a fact. For a Short that ends on the NEXT card, aim for 45 to 55% of the runtime on screen (the build fails outside 40 to 60%); for a Short that loops the range is 25 to 60% (Part A). At least 8 different moves either way (12 or more is better).

- **Three or four visits**, each an entrance, two to four reactions or travels, and an exit. Enter on a beat change or a hit word; leave before a beat that needs the whole frame (a big photo subject, a full-width diagram).
- **Entrances**: `pop` from behind the caption (`"box": "caption"`, `along` 0.05 to 0.3), `drop` on a tether, `skid` on the thruster board, `float` in zero-g. **Exits**: `zip` (left, right, up), `tether`, `float`, `jet`. Vary them.
- **Travel**: `hop` onto an element (`"to": "el:dome:0.25"`), `walk` along a route, `scoot` on the amber dot, `fly`, `swing`, `float`. Travel happens between beats or on empty floor; the build notes when a hop crosses a subject in mid-air (look at those stills, then choose a lower path or a walk).
- **Reactions on the words they react to**: `gasp` on the surprising number, `point` at the thing named (`"target": "el:subject"`, `"el:row0"`, `"dot"`), `thumbs` on the record, `sign` holding a number the narration just said (`"text": "28.10", "sub": "MILES"`), `what` on a question, `shrug` on "nobody knows", `listen` and `nod` on explanations, `bounce` on good news, `wave` at the end.
- **Expressions** (`"do": "expr"`) follow the story's mood: curious at the hook, excited on records, skeptical on doubts, happy on the NEXT card.
- **Where he stands**: `left` or `right` on the caption floor, on top of the caption box (`caption`, `caption:0.3`), on an element (`el:<id>`), or a point. The builder fits standing spots clear of caption words and subjects. Put him on the side the shot leaves free (`frame: "right"` photo, cat `left`).
- **Scale** 0.34 (about 375 px) on story beats; 0.25 to 0.28 on the NEXT card so the card stays readable.
- Never mirror him, never put him over caption words, a photo's subject or a number, never in the top-left text column while a number is up.

## B5. Banned

Starfields or particles, nebula gradients, glow, added lens flares, HUD rings, frosted glass, typewriter text, fade-and-slide-up everywhere, everything entering at once, centred layouts, a top progress bar, emoji, "not to scale" or other filler labels, invented dates, numbers not in the script or its sources, photos that do not show what is said, unlabelled AI imagery, a cat that sits still for a whole beat, hard cuts without a hit word.

## B6. QA (older Shorts, ending "next")

1. `node pipeline/engine/build.mjs <short>`. Fix every validation error (they name the beat and the field) and every failed check.
2. Stills at every beat boundary: the build prints `QA frames`; render them with `pipeline/engine/tools/stills.sh <short> <frames>` and look at `out/qa_sheet.png` with the Read tool. Add the frame of every cat entrance, exit and hop, and every frame the build notes. For each still ask:
   - Does the picture show what is being said on that word?
   - Is the frame full (nothing large and empty under the number)?
   - Is any text cut, crossing x 900, under the cat, or over the subject?
   - Is the credit right for what is on screen?
   - Is the cat doing something, on the free side, clear of captions and subjects?
   - Does the transition read as one move (the dot, the push direction)?
3. Lint details: `node pipeline/engine/tools/inspect.mjs <short> <frames>` prints the cat box and every caption and subject rectangle he touches.
4. Fix in the shot list (move the cat, change `frame`, `side`, `region`, a `headline_size`, an anchor), rebuild, look again. Stop after three rounds and write what is left in the Short's notes.
5. Full render, then the contact sheet every 30 frames (`tools/sheet.py ... every=30`) and four mid-motion frames. Check caption sync on a few words (the caption word must appear within 2 frames of its spoken start; the engine schedules them from `captions.json`).
6. Mix with the bed (`lab/sound/mix.py --bed-under 18`, the cues in `out/cues.json`), check the report (-14 LUFS, true peak at or below -1.5 dBTP), delete `out/frames/`.

# Part C: anime (archive)

The anime style (`pipeline/engine/anime/`, `lib/build_anime.mjs`, `lib/validate_anime.mjs`, `schema_anime.json`) was the house style from Oct 20 to Nov 29, 2026. It is an archive: it still builds, unchanged, when a shot list says `"style": "anime"`, so the Shorts made with it can be rebuilt. Do not use it for new Shorts. The guide below is kept as it was written.

Read first (anime only): `pipeline/engine/README.md` (the anime shot library), `pipeline/engine/schema_anime.json`, and the two worked examples `pipeline/engine/examples/artemis_anime/shotlist.json` and `examples/mmx_anime/shotlist.json`. The hand-built reference is `lab/ultra/anime/`. Name the fact table in `"facts"`.

## C1. Cut the script into beats

- One beat per claim, usually one per sentence or half sentence: 10 to 16 beats in 30 to 40 s (the anime cuts faster than classic). A beat starts on the word that names its subject.
- Beat 0 is the `hook` on a real photo, on the first word. The NEXT beat (a `band` with `"style": "next"`, then a `next` scene) comes before the `end` card, which starts on "Follow".
- The picture changes at least every 1.5 s. A beat longer than 2 s needs inner moves: camera `keys`, a craft travelling (`keys`), a diagram `camera`, chips landing, Night Shift acting. The build warns at 5 s.
- Words that occur more than once need `#n`; anchors ignore case and punctuation when counting ("The#8", "It#3", "Mars,#2"). The builder lists the occurrences when you forget.
- Minimum beat length: 24 frames (16 after a band).

## C2. Choose the shot for each beat

| The narration says... | Shot | Notes |
|---|---|---|
| The first line | `hook` (a `photo` that slams in) | A real photo of the subject. `frame`: `full` (cover, with `overlay: "focus"` lines), `panel` (tilted cel frame), `circle` (lens), `cutout` (a PNG with alpha, such as a masked moon). A `keys` zoom onto the subject on the hit word. |
| Something a real photo shows | `photo` | `marks` ring the exact thing named, on its word; `scan` sweeps a lens; `monitor` puts the photo on Night Shift's screen with him over the shoulder (`pull: true` continues from a full-frame shot). |
| One number (speed, temperature, mass) | `number` | The number as it reads ("4,000°F"), slammed on its word over a drawn backdrop (`bg`) or an `art` craft, or a lens `image`. Units go on the chip. One per beat. |
| A spacecraft, rocket, rover, capsule doing something | `craft` | Generic drawn craft: `capsule`, `crew-capsule`, `rocket`, `rocket-slim`, `probe`, `rover`, `satellite`; backdrops `limb`, `sky`, `sea`, `pad`, `earth`, `mars`, `moon`, `phobos`, `plasma`; actions `plasma` (reentry fireball), `chutes`, `splash`, `liftoff`, `burn`, `arm`; `keys` move it on words. It is credited "Illustration · facts: <source>" automatically. |
| Two things compared (before and after, this mission and the last) | `compare` | `layout: "lens"` (two round lenses, the first starts big), `"stack"` or `"side"` panels; each item a photo (`image`, with its own `focus`) or a drawn `craft`; `value` lands as a manga burst on `value_at`; `tone: "bad"` makes it red. |
| How something works, where something goes | `diagram` | Paths that draw in on words (`color`, `dash`), a craft riding a path (`keys` with `u`), `heat` segments (the hot part of a path), `stop` markers, labels (facts only), rings, drawn bodies; a backdrop (`limb` for reentry); `camera` keys to keep it moving. |
| A surprising number, a twist | `react` | Night Shift close-up (`faces` with `expr`: `shock`, `grit`, `smirk`...) on `cyan`, `red`, `focus` or `rays`; `paw` thrusts a paw at the camera; or Pho (`who: "pho"`, with a `reticle` and the `piece` outline). |
| "Step one:", "How?" (a numbered plan, a question turn) | `band` | The narration words drawn on an eyecatch band (`words`), `num`, `step`/`steps` pips; styles 1 to 4 enter differently (left slide, drop and bounce with binoculars, red slam with grit and fist, rising ink band with a zooming numeral). Never the same style twice in a row. |
| The closing line | `band` style `next` (label "NEXT", `stamp` with the date) then `next` | The next event, drawn (`scene`: `moon`, `rocket`, `earth`, `mars`) or on a photo; a `chip` with its facts; the date slams on its word (`stamp`). Date format `DDD DD MMM` from the source; no dated event: no stamp. |
| "Follow Downlink Cat" | `end` | The echo mark flies out of Night Shift's eyes; DOWNLINK lands on "Downlink", CAT on "Cat". |

Beat-level extras on any beat: `chips` (mono fact tags, top-left from y 330, wipe in on `at`, out on `until`), `sfx` (katakana onomatopoeia: ドン, ゴゴゴ, ゴオッ, バシュッ, ズン, ガシッ, エッ!?; never Latin letters or numbers; the engine fits them inside the safe zone), `caption` (`y`, `size`, `maxY` when the picture needs the caption elsewhere, as on a monitor shot), `source` (the facts of every drawn beat), `impact` (an impact frame on a word).

## C3. Transitions

- `whip` (`dir`: up, down, left, right or a diagonal) for a change of place: both shots travel, speed lines, real motion blur. The default between unrelated shots.
- `smash` (a cut with a 1.22x zoom punch and a shake) on a hit word or an impact.
- `iris` (an amber ring opens the next shot from a point, `at`) when the next shot grows out of something on screen (into a screen, into a scope).
- `band` beats are their own wipe; the beat after a band has no transition.
- `cut` only with `"hit": true` or an impact frame on the start word.
- Never three of the same in a row. A beat of about 30 frames between two whips reads best.

## C4. Impact frames (photosensitivity)

- `impacts` (top level) lists the words that get ONE impact frame (the whole frame turned to ink on red for one frame). Use them on the 5 to 8 biggest hits of the Short: the hook number, the record, the result, the date.
- Hard limits the build enforces: at most 3 impact frames in any second, never two closer than 10 frames. Keep them about 2 s apart (the build warns under 1.5 s). After the render, `python3 lab/ultra/anime/tools/pse.py out/video.mp4` must report at most 3 flashes in any second (the reference reports 1).
- Do not put an impact frame on a whip or a band (they already flash).

## C5. Choreograph Night Shift (and Pho)

Night Shift is the anime heist-leader design: echo-mark eyes, headset, oversized jacket. He mouths the narration (lip sync on twos), blinks, bobs. He is a guide and a reaction, never the source of a fact. He appears in three ways:

1. **Shots that draw him**: `react` close-ups, band faces (styles 1, 2, 3, 4, next), the `monitor` over-the-shoulder, the `end` card.
2. **The overlay rig** (`cast.ns.moves`), like the v3 actor: moves anchored to words.
   - Visits: `enter` (`place`: `left`, `right`, `center`, `low-left`, `low-right`, `peek-right`, `peek-left`, `peek-right-low`, `peek-left-low`, `back`, or `[x, y, size]`; `how`: `pop`, `slide`, `drop`, `smear`) ... `exit` (`how`: `down`, `slide`, `zip`). `move` (`to` a place) travels between places.
   - Gestures (hold 36 frames or until the next): `point` (`target`: `el:subject`, `el:<element id>`, `el:mark0`, `el:craft`, `el:cap`, `el:moon`, `el:rocket`, `el:face`, `camera` or `[x, y]`), `pump` (fist pump), `fist` (both fists, grit), `salute`, `wave`, `shrug`, `think` (paw to chin), `gasp` (shock face, open paws), `nod`, `lean` (toward a target), `hold` (a tag with a fact, or `"prop": "canister"`), `wink`.
   - `expr` sets the face until the next: `neutral`, `smirk`, `grin`, `happy`, `proud`, `shock`, `grit`, `wink`, `curious`, `worried`, `focus`, `meh`. Gestures bring their own face when no `expr` comes after them.
   - `look` aims his eyes and head.
3. **Pho** (`cast.pho.moves`, optional): the grumpy drawn Phobos, only in stories about Phobos, Mars's moons or small bodies where a grumpy moon fits. Places `top-right`, `top-left`, `right`, `left`, `center`, `inset-right`, `inset-left` (a manga inset panel); `expr`: `grumpy`, `alarm`, `furious`, `flinch`; `shake`, `sweat`, `piece` (the dashed outline of the piece being taken). He is credited as an illustration. Do not invent other characters.

Rules of thumb (the build reports them): Night Shift on screen about half the runtime or more (the MMX rebuild 57%, the Artemis proof 65%; the build notes under 30%); 6 or more different overlay moves; react on the words he reacts to (gasp on the surprising number, pump on the date or the record, point at the thing named, think on "How?"); exit about 10 frames before a whip so he does not cover the cut; never over a photo's subject (the build notes frames where an overlay covers more than a quarter of a subject); never mirrored; never holding a number that is not in the facts; at most one Night Shift on screen (do not put an overlay visit on a `react` Night Shift beat).

## C6. Text, credits and truth

- Captions are automatic: every narration word, verbatim, popping in on its frame; `stress` words and numbers become emphasis lettering; chunks break at sentences, pauses, commas and beat starts, and fit inside x 80 to 900, y 260 to 1398 (two credit lines under them). The pop is clamped (fitPop) so no word ever leaves the safe zone.
- Credits are automatic: every real photo drawn on a frame puts its exact credit in the slot on that frame; every drawn craft, planet, diagram or Pho puts "Illustration · facts: <beat source>". You never write credits, only `assets.*.credit` exactly as the source gives it and `source` on drawn beats.
- Every number on screen (chips, labels, slams, bursts, tags, stamps) must appear in the narration or in the fact table named by `"facts"` (`factcheck.md`); the build refuses others.
- Labels are facts only. No "not to scale", no "DIAGRAM", no readouts or telemetry, no agency logos, no flags.

## C7. Banned in anime

- More than 3 flashes in any second; impact frames on a real photo for more than one frame; white full-frame flashes (use the amber stripe or a whip).
- AI-generated images or photos run through a model; painting detail into real photos (crop, scale, mask, pan, rotate and overlay lines only).
- A drawn craft that imitates a specific vehicle's markings, a logo or a flag (they are generic).
- Katakana with Latin letters or numbers; katakana or chips over the caption block (move them up).
- A photo that does not show what the narration says (use a `craft` or `diagram` beat instead).
- Night Shift as a source of facts, two Night Shifts on one frame, a hard cut without a hit, an empty frame held for more than 1.5 s.

## C8. QA (required, at most 3 fix rounds)

1. `node pipeline/engine/build.mjs <short>`: fix every validation error and every failed check. The build renders every frame headless and checks caption sync (2 frames), caption bounds with the pop, text at rest in the safe zone, the credit audit on every frame, and the flash limit.
2. Stills at every beat and line boundary: `pipeline/engine/tools/stills.sh <short> <the QA frames the build prints>` and look at the sheet with the Read tool. For each still: does the picture show what is said; is anything cut, crossing x 900, or under Night Shift; is the frame full and moving; is the credit right?
3. Render: `node lab/ultra/render_fast.mjs <short>/anim.html <seconds> 30 <short>/out/video.mp4 --workers=3` (about 65 s for 34 s). Then `python3 lab/ultra/anime/tools/pse.py <short>/out/video.mp4 --json <short>/out/pse.json`: at most 3 flashes in any second; per-second motion should stay above about 2 (the reference averages 6.9; the Artemis proof 6.5). A second under 2 needs camera keys or acting.
4. Mix with `lab/sound/mix.py --bed-under 18` and the build's `out/cues.json`; then look at the final MP4 at every line boundary (`python3 lab/ultra/anime/tools/strip.py out/final.mp4 out/lines.png <frames> 6 0.25`).
