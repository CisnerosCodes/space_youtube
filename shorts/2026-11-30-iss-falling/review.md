# Review: The space station is falling right now

Made on Nov 30, 2026 as the first Short in the new format: Space Explained, the classic look, a loop ending, and the first fourth-wall aside. It was built by hand as the proof of the new engine, not by the daily run, and it has not been uploaded.

## Why this topic
The plan for the day allowed an explainer, and the backlog topic `iss-free-fall` has the cleanest surprise in the list: the station is not above gravity, it is falling and missing. The first choice was "how a gravity assist works" (it pairs with Europa Clipper's Dec. 3 flyby), but the channel ran four slingshot Shorts between Nov 12 and Nov 28, so a fifth would have been the repetition this change exists to stop.

## Script (106 words, 40.0 s)
> The space station is falling. Right now.
> Up there, gravity is still about 90 percent as strong.
> So why do astronauts float? Do not say zero gravity. I can hear you thinking it.
> Newton's answer: a cannon on a very tall mountain. Fire it, and the ball falls to Earth. Fire it faster, and it lands farther away.
> At the proper speed, the curve of its fall matches the curve of Earth. It keeps falling. It never lands.
> For the station, that speed is 17,500 miles per hour.
> The crew floats because everything is falling together, around the Earth,
> which is why, at this exact moment,

- Hook: reveal. On-screen hook text: "The space station is falling right now".
- Loop: "which is why, at this exact moment," runs into "The space station is falling. Right now."
- Fourth wall: "Do not say zero gravity. I can hear you thinking it." (2.8 s; the cat leans into the camera, the captions go to paper). It states no fact.

## Facts
`factcheck.md`: 16 rows, two NASA pages plus NASA's image library records; `pipeline/quotecheck.py` matched 16 of 16 against the live pages. Judgment calls are listed under the table (the rounder "about 90 percent" from the Grades 5-8 page rather than Glenn's 88.8; "never lands" for "never hits it").

## Voice
One take, verified (every content word heard as written). `pipeline/tighten.py` cut 1.64 s of dead air in 5 places, all inside silence: 41.58 s became 39.89 s. Caption alias: `%=percent`. Worth a listen: after tightening, a second transcription heard "gravity's still" where the script says "gravity is still"; the audio was not cut at that word, the pause before it is only shorter.

## Picture
- Hook: the station from Crew Dragon Endeavour (NASA), already pushing in on frame 0.
- A gauge for "about 90 percent" with the 200 to 250 miles label.
- The floating astronaut photo under the question, then the aside.
- Newton's cannon as the hero diagram (frames 352 to 870): three shots, each landing farther, then the one that goes all the way around; the cannonball becomes the station.
- 17,500 miles per hour with 28,000 km per hour as the data line.
- The loop beat returns to the hook photo. Build: loop similarity 0.9996. Measured again on `final.mp4` by the gate: 0.998, no silence at either end.
- The cat: opens peeking over the caption, holds the pointer, then a clicker (a new tool drawn for this Short and saved to the tool library). On screen 56.6% of the runtime, 12 different moves.

## Known weak spots
- The stretch from 12.5 to 13.5 s ("Newton's answer: a cannon") is the quietest part of the diagram: the Earth alone before the mountain rises.
- The floating-astronaut photo (2010) is soft at source.
- The build warns that the cannon beat runs 25.4 s; it has inner moves throughout, and the longest static hold measured on the video is 1.5 s (limit 3.0).
- Nobody has listened to the loop join. Play `out/loop_check.mp4` (the last 3 s into the first 3 s).

## Publishing
The series is How Does That Work, and so is the last Short on the channel (Nov 28), so the rotation gate refuses this Short for the next slot. It can go out after a Short of any other series.

## Cost
Voice $0.0097 (one take) plus about $0.0006 of transcription. Everything else ran locally.

## Self-review
Strongest: the payoff is visible, not told. The shots land farther and farther until one never comes down, and the loop line makes the first line mean more the second time. Weakest: the middle of the Short is one long diagram on black; a second real photo around 20 s would give the eye a change of texture.
