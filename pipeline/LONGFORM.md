# Long-form runbook

How one long-form Downlink Cat video is made. The rules are in `PLAYBOOK.md` (Long-form, Packaging, Monetization); this file is the procedure. A long-form video is a set of chapters, and each chapter is made exactly like a Short (`pipeline/RUNBOOK.md`, steps 2 to 8) with two differences in its shot list: `"format": "long"` (1920 x 1080) and `"ending": "cut"` (no loop). `pipeline/longform.py` joins the chapters, writes the description with chapter marks, and runs the gate.

Why this exists: Shorts views alone are very unlikely to reach a paying tier on YouTube, and Shorts descriptions cannot carry clickable links. Long-form watch time is the realistic path to income, and the long-form description is where a newsletter or one honest product link can live (`research/monetization.md`).

## The two formats

| | This Week in Space | Deep dive |
|---|---|---|
| When | Sunday, weekly, from now | Midweek, after 4 long-forms, only if average view duration holds |
| Length | 8 to 12 minutes | 10 to 14 minutes (under 15 until the channel is phone-verified) |
| Built from | That week's Shorts research (`shorts/<date>-*/`: script, fact table, images) plus 2 or 3 stories that did not get a Short, plus one explained segment from the backlog | One backlog topic marked `"long_form": true`, chosen from whichever Short did best that week |
| Story key | `weekly:<year>-w<week>` | `deep:<topic id>` |

## Episode structure (This Week in Space)

| Chapter | Length | What it does |
|---|---|---|
| 1. Cold open | 20 to 35 s | The hook repeats the title's promise, says what is coming (the 3 or 4 stories by their most surprising fact, not their names) and gives a reason to stay: the best payoff is held for the last chapter and named as a question here. |
| 2 to 4 (or 5). News chapters | 60 to 110 s each | One story each: setup, tension, payoff. Each ends on an open loop into the next ("...which is exactly the problem the next spacecraft is flying into"). Strongest story second, second strongest last. |
| The explained chapter | 150 to 240 s | The week's explainer, longer and deeper than its Short: the mechanism, one thing the Short had no room for, and the payoff promised in the cold open. |
| Close | 15 to 25 s | Close every loop that is still open in one line each, name next week's real dated event (Launch Library 2 or a source page; never invented), and stop. No "like and subscribe" speech; the end screen does that. |

Rhythm: the Shorts rules without the loop (`PLAYBOOK.md`, Rhythm and loop). A visual change every 3 to 5 seconds; a labeled diagram or a real image on screen at all times; the cat is the host (he opens the episode, hands over between chapters, and uses a tool on each chapter's main diagram). The fourth-wall aside follows the same 10-day gap as the Shorts and counts against it.

## Procedure

`E=longform/<date>-<slug>` is the episode folder; each chapter is a folder inside it (`ch01_open`, `ch02_<story>`, ...).

1. **Plan.** `python3 pipeline/plan.py` (the channel read). List the week's Shorts and their fact tables. Pick the 3 or 4 news stories and the explained topic. A story that had a Short reuses its `factcheck.md` rows and adds new ones for everything the longer script adds.
2. **Outline first.** Write `$E/outline.md`: the title (under 60 characters, no date), the promise, each chapter's one payoff, and the open loop that ends each chapter. Check that every loop opened is closed by a later line. Only then write scripts.
3. **Per chapter**, as in the daily runbook: `script.md` (news chapters 160 to 300 words, the explained chapter 400 to 650; about 2.7 words a second), `factcheck.md` and `python3 pipeline/quotecheck.py`, assets with credits, `python3 pipeline/voice.py`, `python3 pipeline/tighten.py --max-pause 0.5 --keep 0.35` (long-form breathes a little more), captions, the shot list with `"format": "long"` and `"ending": "cut"`, build, QA stills, render, mix with `--chapter` in place of `--loop` (the same music bed for the whole episode, so name it once in `episode.json` and use it in every chapter), and `rhythm.py --max-hold 6`. Each chapter's `metadata.json` carries its own Sources and Credits; `longform.py` merges them.
4. **Assemble.** Write `$E/episode.json` (see `pipeline/longform.py`), then `python3 pipeline/longform.py assemble $E`. It writes `out/final.mp4`, `out/chapters.json` and `metadata.json` with the chapter marks.
5. **Thumbnails.** Three variants, 1280 x 720, in `$E/thumbs/`: a real photo or the hero diagram, at most 4 large words, readable at 320 x 180, nothing in the bottom-right corner. `thumbnails.set` returns 403 until the channel is phone-verified; until then the owner sets one by hand in Studio.
6. **Gate.** `python3 pipeline/longform.py check $E`. Exit 1 names what failed (chapters, quotes fetched now, video size and length, title, loudness, repeat). Fix and rerun; never weaken a check.
7. **Upload.** `python3 pipeline/longform.py upload $E --publish-at <Sunday 12:00 pm New York in UTC>`: private with a scheduled publish time, as with Shorts.
8. **After it is public** (owner, in Studio, until an API route is confirmed): set each of that week's Shorts' "Related video" to this video; add an end screen (latest Short playlist and subscribe); pin a comment with the sources.

## Links in the description

`pipeline/links.json` holds the newsletter address, the profile links and the affiliate disclosure line. Everything in it is empty until the owner sets an account up, and an empty value adds nothing. An episode may carry one product pick (`episode.json`: `"links": {"affiliate": {"label": ..., "url": ...}}`): one specific, relevant thing (the book about the mission in the explained chapter), never a generic store link, always followed by the disclosure line. Limits that do not move: no NASA insignia on anything, no wording that suggests NASA or ESA endorsement, no ESA images in a sponsored segment, no meteorite sellers, no eclipse glasses outside the American Astronomical Society list.

## Status (Dec 1, 2026)

- **The first episode is built and passed the gate:** `longform/2026-11-30-this-week-in-space/` ("The crater humans left on an asteroid", 8:43, seven chapters, 82 narration quotes plus the image rows all matched against the live pages). It has not been uploaded; the owner watches it first. It speaks of Europa Clipper's flyby as coming on Thursday, Dec. 3, so it should go out before then.
- How it was made: the lead session wrote and fact-checked all seven scripts and recorded, verified and captioned the narration; one builder per chapter did the picture and sound from `BRIEF.md` in that folder (a good template for the next episode); `pipeline/longform.py assemble` joined them.
- Videos and git: the renderer's chapter files run near 9 Mbit/s (a 100 s chapter is over GitHub's 100 MB limit). `assemble` encodes each chapter once to `out/chapter.mp4` (kept in git, 18 to 59 MB each) and joins those without re-encoding, so the episode (`out/final.mp4`, 277 MB, not in git) can be rebuilt from a fresh checkout in seconds.
- The engine builds `"format": "long"` with `"ending": "cut"` (`pipeline/engine/README.md`, "Long format"; `pipeline/engine/DIRECTOR.md`, A10). A chapter is mixed with `lab/sound/mix.py ... --chapter` and measured with `pipeline/engine/tools/rhythm.py --max-hold 6`.
- Known gaps, found while building the episode:
  - A long credit (Webb's is 165 characters) wraps to two or three lines in the landscape credit slot and covers the bottom of a two-line caption. The Webb chapter, the cold open and the close work around it with `work/credit_fit.py` (a CSS rule added to the built page before rendering); the engine should size the slot from the credit's line count.
  - Sound cues are capped at 18 per chapter whatever its length, so long chapters have fewer hits than intended.
  - The word "progress" is refused in on-screen text (the filler-label rule), so the spacecraft Progress cannot be named in a label.
  - The renderer's own contact sheet covers only the first 36 seconds; the chapters made theirs from the final file.
  - Each chapter has its own music bed, so the music changes at every chapter join (a hard cut on a beat).
  - The flyby diagram draws Earth small for most of the pass; a cat `point` at `"camera"` crashes the page; the reveal punch-in pushes a left headline a few pixels outside the text margin for a few frames.
  - Rendering several chapters at once on this machine was killed for memory twice; render two at a time at most.
  - Thumbnails: three variants are in `thumbs/` (made by `thumbs/make_thumbs.mjs`); setting one through the API needs the channel to be phone-verified.
- ESA images (the Hera chapter, the cold open, the close, thumbnail B) are used under ESA's informational-use terms with the credit "ESA". A monetized or sponsored video would need ESA's written authorisation.
