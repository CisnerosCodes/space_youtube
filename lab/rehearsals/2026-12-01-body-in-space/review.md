# Review: What Six Months in Space Does to Your Bones

Rehearsal run for 2026-12-01 (made 2026-11-30, never uploaded; the gate ran with `--dry-run` only). Series What If, show Space Explained, story key `explainer:body-in-space`. 31.0 s, classic style, loop ending.

## Why this story

The plan (`pipeline/plan.py --date 2026-12-01`) allowed news only if a story cleared the bar, blocked How Does That Work, and said the fourth-wall aside runs today. Triage of six pages (Haiku, `research/2026-12-01/triage/haiku.md`):

| Candidate | Series | Story | Image | Insight | Fresh (72 h) | Bar |
|---|---|---|---|---|---|---|
| Hera's stadium-sized crater on Dimorphos (ESA, Nov 25) | Just Discovered | 5 | 5 | 5 | no, six days old | fails (a) |
| Cygnus XL / CRS-25 launch (NASA, Nov 29) | Launch Day | 3 | 4 | 3 | yes | fails (b), a routine resupply |
| Euclid's quasar record (ESA, Nov 24) | Just Discovered | 5 | 4 | 4 | no | fails (a) |
| Gaia data release livestream (ESA, Dec 2) | Just Discovered | 2 | 1 | 2 | dated event in 48 h | fails (b), (c) |
| Dragonfly gets its cameras (NASA, Nov 24) | Just Discovered | 2 | 5 | 3 | no | fails (a), (b) |

Nothing cleared the news bar, so the run took the explainer path with the first allowed topic in the plan: `body-in-space` (What If). The Hera story was the best of the week and was lost only to its age.

## Final script (97 words)

> One percent of your bone density. Every month.
> A typical space station mission lasts six months.
> Up there, without Earth's gravity, weight-bearing bones lose on average 1 to 1.5 percent of mineral density per month.
> I am a drawing. No bones. Anyway.
> Muscle goes too: without the proper diet and exercise, astronauts lose it faster than on Earth.
> Fluids shift upward to the head, which may put pressure on the eyes.
> The countermeasure? Aerobic and resistive exercise has been shown to keep bones and muscles strong.
> Which is why the crew works out, with this at stake:

Hook type: number. On-screen hook text: "What space takes from your bones". Loop: "...with this at stake: One percent of your bone density. Every month." Fourth wall: line 4.

## Facts

`factcheck.md`: 10 rows, one source page (NASA, "The Human Body in Space") and two NASA image records; `quotecheck.py` matched 10 of 10 quotes live (2026-11-30). Judgment calls are listed under the table. The ones a viewer could argue with:
- Line 1 gives the low end of the page's "on average 1% to 1.5%" and drops "weight-bearing" and "mineral"; line 3 and the gauge give the full figure.
- Line 8 ("which is why the crew works out") ties exercise to the bone loss a little more tightly than the page does.
- The gauge's third marker ("The month after: again") shows the same monthly step a second time. The page gives a rate per month; it does not say the loss is the same every month.
- The script is the session's. The Sonnet draft repeated the figure, added an unsourced line and did not loop; its one allowed retry was not spent.

## Voice

One take (Puck), verified with 0 differences, 32.58 s; `tighten.py` cut 1.72 s (9 cuts) to 30.78 s. Alias for voice: `percent=%`; for captions: `%=percent` (without it two words are interpolated). Captions: 97 of 97 words timed, 0 interpolated; caption sync within 0.5 frames.
For a listener to check: "1 to 1.5 percent" (heard as "1 to 1.5%"); whether "Anyway." closes the aside or runs into "Muscle goes too" (the transcript reads "Anyway, muscle goes too"); whether the last words stay open. The voice runs 3.1 words a second after tightening, faster than the runbook's 2.7.

## Picture and QA

Beats: hook photo (cycle, frames 0 to 164), gauge "Bone mineral density" (165 to 425, the aside at 371 to 425), body line diagram (426 to 698), resistive exercise photo (699 to 832), loop (833 to 929). Cat: opening `zero_g`, tools ruler and flashlight, 56.0% on screen, 11 different moves. Bed `bedC_chip`.

Three still rounds, then two more builds after `rhythm.py` failed the first render (a 4.5 s static hold on the body diagram at 14.5 s; the build's own check had said 2.2 s). Left unfixed:
- Frames 20 to 100: the cat stands in front of the astronaut's thumbs-up hand.
- Hook and loop: the framing is tight on his head and chest so the headline clears his face; the cycle itself is out of frame, so the photo shows an astronaut on the station, not the pedaling the credit describes.
- Frames 334 to 342: the third gauge label crosses the giant "1 TO 1.5%" while it drops in.
- Frames 426 to 698: the body diagram is thin amber line art with 24 px labels; on a phone the labels are hard to read and the figure is a stick figure. It is the weakest stretch.
- Frames 699 to 832: the resistive exercise photo is cropped to the arms, the bar and the head.
- The mix warns that 62 beats is not a whole number of bars: the bed's bar is cut 2 beats short at the loop point.

Measured on the finished file: loop similarity 0.9932 (gate; the build measured 0.9822 without captions), head and tail silence 0.0 s, longest static hold 1.5 s, -13.9 LUFS, true peak -2.3 dBTP, 1080 x 1920, 31.0 s, 33.4 MB. Credit audit: 408 photo frames, 522 line-art frames, 0 misses.

## Gate

`autopublish.py --dry-run --publish-at 2026-12-01T17:00:00Z`: passed on the first round, no failures. Nothing was uploaded.

## Costs and durations

| Step | Time | Cost |
|---|---|---|
| 0 plan | 1 s | |
| 1 research and triage | 2 min 45 s (research.py 76 s, pages 2 s, Haiku 14.5 s) | $0.0029 |
| 2 script | about 1 min (Sonnet 7.9 s) | $0.0323 |
| 3 fact check | about 3 min | |
| 4 assets | about 2 min | |
| 5 voice and tighten | 43 s | $0.0076 |
| 6 captions | 1 s | |
| 7 director, build, QA | about 9 min 30 s (7 builds, 6 still sets) | |
| 8 render, mix, measure | about 3 min (two renders of 63 s, two mixes of 11 s) | |
| 9 package | about 2 min | |
| 10 gate dry run | 3 s | |
| Total | about 22 min | $0.0428 |

## Self-review

Strongest: the hook frame (a real, smiling astronaut mid-workout, a clean two-line headline) and the gauge with the cat's ruler; the loop join is invisible.
Weakest: the body diagram at 14 to 23 s, a stick figure with small labels, where a Short about a body needed its best picture.
