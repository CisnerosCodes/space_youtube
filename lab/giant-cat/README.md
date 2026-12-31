# Giant cat

Drawing and sound code of the giant cat style trial (`PLAYBOOK.md`, Style trials). One folder per Short.

- `epN/lib.js` (from ep2 on): what the films share: helpers, captions, labels and the frame loop.
- `epN/film.js`: the shot list, captions, credits and the cat, drawn as SVG over real NASA photos.
- `epN/sound.py`: every sound (numpy); it writes `meta.js`, the word times the picture follows, and `voice_stem.wav`.
- `epN/say.py`: the voice lines and their directions.
- `epN/r.mjs`: `node r.mjs q 0,1,2` draws stills, `node r.mjs f 0 4` (0 to 3 in parallel) draws the frames, about a minute.
- The reports come from `lab/channel9/report.py --style giant-cat` and `lab/channel9/voice_check.py`.

The code ran in `/tmp/gc`, `/tmp/g2` and `/tmp/g3`, with fonts and photos in `a/` and voice takes in `v/`, so those paths are in it.
