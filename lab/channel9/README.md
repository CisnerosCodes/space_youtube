# Channel 9

The drawing and sound code of the Channel 9 style trial (`PLAYBOOK.md`, Style trials). One folder per Short.

- `epN/main.js`: the 3D sets, the drawn characters, the shot list and the captions (three.js, bundled with esbuild).
- `epN/sound.py`: every sound, made with numpy; it also writes `meta.js`, the word times the picture follows.
- `epN/r.mjs`: renders frames (`node r.mjs 1080 i 3` for i = 0, 1, 2 in parallel, about 5 minutes for 37 seconds).
- `say.py`: the voice lines and their directions.
- `audit.mjs`, `report.py`: measure the finished Short and write the reports the publish gate reads.
- `voice_check.py`: checks that every word can be understood, on the voice alone and in the finished mix.

The code was written in a scratch folder (`/tmp/c9`, with fonts in `a/` and voice takes in `v/`), so those paths are in it.
Voice takes are not kept here. The finished videos are too large for this repository; YouTube has them.
