# Assets: close (ch07_close, This Week in Space, week ending Nov. 30, 2026)

Six image files. Five are copied unchanged (same bytes) from the chapters that tell each story; one (`pair_hera_left.jpg`) is chapter 2's small view of the two asteroids moved on its black canvas for the end screen. No new image was downloaded. Every credit is the one recorded in the source chapter's `assets.md`, which copied it from the image's own page or library record on 2026-11-30; `factcheck.md` has `visual` rows with the same quotes and URLs as those chapters (14 of 14 quotes matched the live pages when this chapter was built).

## The terms of ESA's Hera images (from `ch02_hera/assets.md`, kept to here)

The three ESA files all come from ESA image 402769, published with ESA's article of 25 Nov. 2026. Its image page prints "Credits ESA" and no licence line; its record names ESA's "Terms and conditions of use of images and videos available on the ESA website" (https://www.esa.int/terms-and-conditions/terms-and-conditions-for-images-and-videos), which allows use "for educational, editorial or informational purposes" free of charge, requires the ESA credit, and forbids commercial use without ESA's written authorisation. They are used here under those informational-use terms, in an unmonetized informational video. **Commercial use (a monetized or sponsored video, merchandise) would need ESA's written authorisation.** The credit on screen and in the description is exactly `ESA`. The last picture of the episode is one of these images, so the end screen sits over an ESA image: keep sponsored or commercial elements off it.

## The images

| File | From | Source id | What it shows (from its page or record) | Credit | Terms | Size | Used for |
|---|---|---|---|---|---|---|---|
| `img/pair_hera.jpg` | `ch02_hera/img/` | ESA 402769, https://www.esa.int/media/didymos-and-dimorphos-with-dart-impact-site-visible | "This Hera Asteroid Framing Camera image shows Dimorphos in orbit around Didymos, with the crater caused by the 2022 DART impact clearly visible." A crop on a black canvas. | ESA | ESA terms page (above) | 3200 x 1800 | "That is the week." |
| `img/dimorphos_hera.jpg` | `ch02_hera/img/` | ESA 402769 | Dimorphos alone, cropped from the same image and enlarged 8 times (Lanczos) by ch02_hera: "The impact appears to have flattened one side of Dimorphos, leaving a crater that seems as wide as the impacted face of the asteroid". | ESA | as above | 3200 x 1800 | "A crater the size of a sports stadium on an asteroid." A ring around the flattened face. |
| `img/casa.jpg` | `ch03_webb/img/` | STScI-01M6PRXJ9A7S81CH1C9SJP1MB0 | "Dust In Cassiopeia A (MIRI Image)": Webb's mid-infrared image of the supernova remnant. | Image: NASA, ESA, CSA, STScI, Tea Temim (Columbia University), Rick Arendt (UMBC), Dan Milisavljevic (Purdue University); Image Processing: Joseph DePasquale (STScI) | NASA media | 2898 x 2645 | "A star that changed in its last hours." |
| `img/station_wide.jpg` | `shorts/2026-11-30-iss-falling/img/` | iss066e081311 | The International Space Station from Crew Dragon Endeavour, Nov. 8, 2021, Earth's surface behind it. | NASA | NASA media guidelines | 3200 x 2133 | "And a space station that keeps falling, and never hits the ground." (Chapter 6 ends on the other photo of the same flyaround.) |
| `img/cleanroom.jpg` | `ch04_clipper/img/` | PIA26061 | Europa Clipper in the main clean room of JPL's Spacecraft Assembly Facility, Jan. 19, 2024. | NASA/JPL-Caltech (record: secondary creator) | NASA media guidelines | 3200 x 2457 | "What is next: Europa Clipper passes Earth on Thursday, December 3." A real photo of the spacecraft; the artist's concept of the flyby is not used here. |
| `img/pair_hera_left.jpg` | made here from `ch02_hera/img/pair_hera_far.jpg` | ESA 402769 | The same Hera image, small: both asteroids. | ESA | as above | 3200 x 1800 | The last picture (19.3 s to the end): Hera's move to around 13 km, then the sign-off. |

Changes made: `work/compose_assets.py` moves chapter 2's small, centred picture 451 px to the left and 262 px down on the same black 3200 x 1800 canvas. Nothing is scaled, rotated, mirrored or repainted; every pixel outside the picture was already pure black. Dimorphos is at x 0.266 to 0.294, y 0.376 to 0.412 and Didymos at x 0.338 to 0.454, y 0.546 to 0.732 of the new file.

## The last 8 seconds (for the end screen)

From 19.3 s to the end the picture is one image on a black ground. Upper left (x 96 to 1,100, y 150 to 390): first `13 KM` with the line `HERA · DECEMBER: AROUND 13 KM`, then from 25.1 s the show's name, `THIS WEEK IN SPACE` / `ON DOWNLINK CAT`. The cat stands at the left (x 180 to 330), waving from 25.1 s. The two asteroids sit between x 500 and 900, y 390 to 800. The right half (x 960 to 1920) is black, and the lower third holds only the captions and the credit.

## On screen

Numbers and dates (narration or fact table): THU 03 DEC (Europa Clipper's pass: "Thursday, Dec. 3"); 13 KM and DECEMBER: AROUND 13 KM ("In December, the spacecraft is scheduled to approach to around 13 km"). Nothing else.

Text: A CRATER THE SIZE OF A SPORTS STADIUM; A STAR THAT CHANGED, POSSIBLY IN ITS LAST HOURS (the source says "possibly just hours"; the narration of this chapter leaves the word out); KEEPS FALLING, NEVER HITS THE GROUND; EUROPA CLIPPER PASSES EARTH THU 03 DEC; 13 KM; HERA · DECEMBER: AROUND 13 KM; THIS WEEK IN SPACE ON DOWNLINK CAT.

Hook: none (a close; the first beat is a photo). Cat opening: `zero_g`. Reveals: "never" and "Thursday,". Fourth wall: none.

Credit slot: `work/credit_fit.py` (a copy of `ch03_webb/work/credit_fit.py`) must be run on `anim.html` after every build and before stills or a render: `python3 -I work/credit_fit.py anim.html`. The Webb beat's own caption is one line, but the captions before and after it are two lines and overlap the Webb credit for a few frames of each transition without the rule.
