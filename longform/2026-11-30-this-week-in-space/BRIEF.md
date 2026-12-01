# Chapter build brief: This Week in Space, week ending Nov. 30, 2026

The first long-form episode of Downlink Cat. It is made of seven chapters; each chapter is its own folder here and is built like a Short, in the landscape format. The lead session wrote and fact-checked every script, recorded and verified the narration, tightened it and aligned the captions. A chapter builder does the picture and the sound for one chapter (or two short ones).

## What is already in your chapter folder (do not change these)
`script.md` (the narration; its Voice notes line is for the voice model, not for you), `factcheck.md` (every claim with its exact quote and source; all quotes matched the live pages on Nov. 30), `voice.mp3`, `voice.words.json`, `voice.json` (verified), `captions.json`. The narration, the voice and the captions are final: never rewrite, re-voice or re-time them. If you believe a line is wrong, say so in your report.

## Read first
1. `PLAYBOOK.md`: Hard rules, House animation style, Long-form.
2. `pipeline/engine/DIRECTOR.md` Part A, especially A10 (long format), and `pipeline/engine/README.md`, "Long format" (zones, which shots work in landscape, the chapter command sequence).
3. The worked long-format shot list: `longform/2026-11-30-pilot/ch01_iss/shotlist.json`, and its contact sheet `longform/2026-11-30-pilot/ch01_iss/out/contact_full.png` (look at it with the Read tool).
4. `pipeline/RUNBOOK.md` step 4 (assets and credits) and the "Learned" notes under step 7.

## What you produce in the chapter folder
- `img/` and `assets.md`: real images that show what the narration says, each with its exact credit. Add a `visual` row to `factcheck.md` for every image (what it shows, quoted from the image's own page or library record, with that URL), then `python3 pipeline/quotecheck.py <chapter>` must still match every row.
- `shotlist.json`: `"style": "classic"`, `"format": "long"`, `"ending": "cut"`, `"facts": "factcheck.md"`, the series named in `script.md`, and the bed assigned to your chapter below.
- A clean build (`node pipeline/engine/build.mjs <chapter>` ends with `build OK`), QA stills looked at with the Read tool (at most 3 rounds; a round is one build plus one look), `node pipeline/engine/tools/check_sync.mjs <chapter>`.
- Render with `--workers=2` (other chapters render at the same time on a 4-core machine), mix with `--chapter` and your bed (`lab/sound/beds/<bed>.wav` already exists), then `python3 pipeline/engine/tools/rhythm.py <chapter>/out/final.mp4 --max-hold 6 --json <chapter>/out/rhythm.json`. Chain render, mix and rhythm with `&&`.
- `out/final.mp4`, `out/build_report.json`, `out/cues.json`, `out/mix.report.json`, `out/rhythm.json`, `out/caption_sync.json`, `out/contact_full.png` (the renderer's `video.contact.png`, renamed).
- `metadata.json` for the chapter: `{"title": ..., "description": "<one sentence>\n\nSources:\n<the URLs from script.md, one per line>\n\nCredits:\n<one line per image: what it is (id): exact credit>\n\nNarration: AI voice. Music: AI-generated (Google Lyria). Mascot: original animation.", "format": "long", "series": ...}`. The episode's description is assembled from these Sources and Credits lines.
- Delete intermediates when done (`out/video.mp4`, `out/mix.m4a`, `out/stills`, `out/build`, downloaded originals). Do not commit, push or upload anything. Do not edit engine code, other chapters, or any file outside your chapter folder; if the engine has a bug that blocks you, work around it in the shot list and describe the bug in your report.

## Picture standards for long-form
- A real image or a labeled diagram is on screen at all times, and the picture changes every 3 to 5 seconds (a new image, a camera key, a mark, a number landing, a diagram step). No static hold longer than 6 seconds; `rhythm.py` on the render is the judge.
- Use the landscape frame: photos fill the whole 16:9 frame; diagrams sit wide; numbers and headlines keep the left half with a lens or diagram beside them.
- Real photos first. NASA images: credit from the page or the library record (photographer, else secondary creator, else NASA). ESA images: only with ESA's credit line exactly as the image page gives it, and only when that page states the terms of use; record the terms in `assets.md`. An artist's concept may be used only with a visible on-screen label that says so (for example a label or chip reading ARTIST'S CONCEPT) plus its exact credit. Never an AI-generated image. Never a photo that does not show what is being said: use a diagram or a number instead.
- Every number, date and label on screen comes from the narration or the Claim and Quote cells of `factcheck.md`. The build refuses others. Times spoken loosely in the narration ("a little after three in the afternoon") go on screen exactly as the table gives them (3:14 P.M. EST).
- In landscape, only the photo hook, photo, gauge and the cannon diagram have run in a finished chapter. The other shots (count with a lens, bars, fact, scale, cutaway, graph, the flyby and transfer diagrams) were only looked at once: use them where they fit, look hard at their stills, and replace one that looks thin or broken with photos and numbers.
- The cat is the host: small, on the caption floor, pointing at the thing named, reacting on the reveals, using a tool that fits. On screen 25 to 60 percent of the chapter. No fourth-wall aside in this episode.
- Reveals: mark the two or three biggest moments of your chapter with `"reveal"` so they get the punch-in and the sound hit.
- Do not narrow a focus box to silence the cat lint; move the cat. Look at frame 0 first: it must already be a finished, moving picture.

## Chapters, series and beds
| Folder | What it is | Series (kicker) | Bed |
|---|---|---|---|
| `ch01_open` | Cold open (31 s): the promise and what is coming | JUST DISCOVERED | bedI_darkpulse |
| `ch02_hera` | The crater DART left on Dimorphos, seen by ESA's Hera (101 s) | JUST DISCOVERED | bedD_tense |
| `ch03_webb` | Webb reads the dust of Cassiopeia A (78 s) | JUST DISCOVERED | bedE_arp |
| `ch04_clipper` | Europa Clipper's Earth flyby on Thursday, Dec. 3 (90 s) | LAUNCH DAY | bedG_cinepulse |
| `ch05_cargo` | Two cargo ships for the space station (68 s) | LAUNCH DAY | bedF_house |
| `ch06_falling` | Explained: why the space station never lands (128 s) | HOW DOES THAT WORK | bedA_pluck |
| `ch07_close` | Close (28 s): the week in one breath, what is next | JUST DISCOVERED | bedB_lofi |

Source pages already fetched as text (with each page's image list at the end) are in `research/` in this folder.

## Your report
The outcome (build OK or what failed); length, longest static hold, loudness, credit audit counts, caption sync; every image used with its credit and where the credit came from; anything in the narration you think is wrong; engine bugs you hit; the weakest 5 seconds of your chapter; and the path of its contact sheet.
