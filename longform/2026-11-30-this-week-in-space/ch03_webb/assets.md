# Assets: Webb reads the dust of Cassiopeia A

All three images are from the NASA science article of Nov. 23, 2026, "NASA's Webb Shows How Supernova Dust Chronicles Star Evolution" (https://science.nasa.gov/missions/webb/nasas-webb-shows-how-supernova-dust-chronicles-star-evolution/), downloaded at original size from `assets.science.nasa.gov/content/dam/science/missions/webb/science/2026/11/STScI-<id>.jpg`. NASA media; no ESA terms apply. Credits are copied from the line the page prints under each image (the page's lead image repeats the first credit with "(Columbia)" in place of "(Columbia University)"; the line under the image itself is used).

Credit A (MIRI image and its north-up version):
`Image: NASA, ESA, CSA, STScI, Tea Temim (Columbia University), Rick Arendt (UMBC), Dan Milisavljevic (Purdue University); Image Processing: Joseph DePasquale (STScI)`

Credit B (Spitzer and Webb comparison):
`Image: NASA, ESA, CSA, STScI, Tea Temim (Columbia University), Rick Arendt (UMBC), Dan Milisavljevic (Purdue University); Image Processing: Joseph DePasquale (STScI), Alyssa Pagan (STScI)`

| File | Id | What it shows | Credit | Size | Notes for the director |
|---|---|---|---|---|---|
| `img/casa.jpg` | STScI-01M6PRXJ9A7S81CH1C9SJP1MB0 | "Dust In Cassiopeia A (MIRI Image)": Webb's mid-infrared image of the hot dust of the supernova remnant Cassiopeia A. Orange filaments in an irregular ring, green filaments through and around it, light blue pockets at the upper right and lower left. | A | 2898 x 2645 (original) | Shot list assets `casa` (focus: the bright shell, x 0.50 to 0.88, y 0.12 to 0.46) and `casa_whole` (focus: the whole remnant, for the lens and the pull-back). A 16:9 frame shows the full width and 62% of the height, so the whole remnant is only seen in the lens. Other structures: top filaments x 0.31 to 0.47, y 0.02 to 0.20; bottom arc x 0.27 to 0.68, y 0.74 to 0.92; right arc x 0.62 to 0.86, y 0.50 to 0.72; green centre x 0.34 to 0.68, y 0.44 to 0.74; outer green clouds x 0.60 to 0.96, y 0.03 to 0.53. Kept at 1.26 screen pixels per image pixel or less. |
| `img/casa_north.jpg` | STScI-01M6PSJMR4QPJFZT3R0V745FPY | "Dust In Cassiopeia A, North Up (MIRI)": the same image rotated so north is up, a diamond with black corners (the corners are part of the released image). | A | 3200 x 3166 (from 3914 x 3872) | Asset `north`. The ring is x 0.20 to 0.80, y 0.20 to 0.82; a 16:9 frame at full width shows almost the whole remnant, so this is the wide view. |
| `img/compare_webb.jpg` | STScI-01M6PT7EF5KH628JM4PR035F5T | "Dust in Cassiopeia A (Spitzer and Webb)", right half: the Webb view of the remnant with a white box on one region, and above it the enlarged pullout of that region, with the word "Webb" printed in it. | B | 2552 x 3200 (crop x 2552 to 5104, y 0 to 3200 of the 5104 x 3725 original, not resized) | Asset `webbcol`. Pullout x 0.035 to 0.935, y 0.055 to 0.465; the printed word "Webb" x 0.055 to 0.18, y 0.065 to 0.105 (the pullout framing starts below it so the kicker does not half-cover it); the white box x 0.41 to 0.595, y 0.61 to 0.695. The Spitzer half is not shown: the narration does not mention Spitzer, and its printed label would sit under the kicker. |
| `img/compare.jpg` | STScI-01M6PT7EF5KH628JM4PR035F5T | The whole Spitzer and Webb comparison. | B | 3200 x 2335 (from 5104 x 3725) | Not used in the shot list; kept for the thumbnail or a later cut. |

What the page does and does not locate:
- The page does not say where the silica region or the carbon region is ("Two of the targets were inside Cas A's reverse-shocked region"). So `SILICA DUST` and `CARBON DUST` are headline text over a wide, slowly pushing view, with no ring, mark or camera move toward any place.
- The page does not identify any single clump, and a solar-system-sized clump is far smaller than anything a ring could honestly mark in the pullout, so the clumps line is headline text over the pullout, with no ring.
- The white box in the comparison is the region of the pullout; the page does not say which of the three targets it is, so it carries no label.

Text allowed on screen (narration or fact table): Cassiopeia A; the dust is a record; hydrogen, helium, heavier elements, heavier again, iron core; a massive star; reading the inside of a star; dust clumps the size of a solar system; silica dust, carbon dust; evidence of a shell merger; layers mixed; the star, before the explosion; "we think, in the hours leading up to core collapse" (the quote row); hours, leading up to the collapse, for a star. No numbers are on screen.

Dated event: none on screen. The handover line says Thursday; the date (Dec. 3) is only in the judgment calls, not in a fact row, so there is no next-event chip.

Hook: type `reveal`; on-screen text "What an explosion left behind" (5 words).
Reveals: "record." (The dust is a record), "shell" (evidence of a shell merger), "Hours." (Hours. For a star.).

Credit slot: `work/credit_fit.py` must be run on `anim.html` after every build (see its header): the engine's credit slot wraps these credits to two and three lines, which covers the second caption line.
