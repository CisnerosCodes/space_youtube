#!/usr/bin/env python3
"""rhythm.py: the machine check for rhythm rule 4 ("a visual change every 1.5 to 2.5 s; no static hold
longer than 3 s"), run on the rendered video.

usage: python3 pipeline/engine/tools/rhythm.py <video.mp4> [--json out/rhythm.json] [--threshold 0.45]
                                                [--max-hold 3.0] [--loop]
  Shorts: --loop (the default limit, 3 s). Long-form chapters: --max-hold 6 (a visual change every 3 to 5 s).

How it measures (the house way, as lab/ultra/anime/tools/pse.py does for motion):
  * frames are decoded at a tenth of the frame (108 x 192 for a Short, 192 x 108 for the long format), gray; the motion of a frame is the mean absolute difference from the
    frame before it (0..255);
  * the motion energy of each 0.5 s window is the mean of its frames' motion;
  * a window is static when its energy is under the threshold; the longest run of static windows is the
    longest static hold. With --loop the run may wrap from the end of the video to its start.

Calibration of the threshold (0.45):
  * a truly static clip (one frame held, x264) measures 0.00 in every window;
  * a still picture with only caption words popping and the cat idling measures 0.05 to 0.35 (the last 2 s
    of the classic Artemis Short, shorts/2026-10-19-artemis-heat-shield/out/final.mp4: 0.05 to 0.19;
    its thin line-art beats at 16.5 to 20 s: 0.16 to 0.41, a 3.5 s hold, which is what the owner called weak);
  * a photo that pushes 5% over a beat measures 0.5 to 2; a hero diagram in motion 1 to 6; a transition 6 to 22.
  So 0.45 separates "only the captions are moving" from "the picture is moving".

Exit 1 when the longest static hold is over --max-hold seconds (3.0)."""
import sys, json, subprocess, argparse
import numpy as np

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('video'); ap.add_argument('--json'); ap.add_argument('--threshold', type=float, default=0.45)
ap.add_argument('--max-hold', type=float, default=3.0); ap.add_argument('--window', type=float, default=0.5)
ap.add_argument('--loop', action='store_true', help='the video loops: a hold may run from the end into the start')
a = ap.parse_args()

_wh = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', a.video], capture_output=True, text=True, check=True).stdout.strip().split('x')
W, H = (192, 108) if int(_wh[0]) > int(_wh[1]) else (108, 192)      # a tenth of the frame: 9:16 Shorts, 16:9 long format
fps_s = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', a.video], capture_output=True, text=True, check=True).stdout.strip()
num, den = (fps_s.split('/') + ['1'])[:2]
fps = float(num) / float(den)
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', a.video, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
n = len(fr)
if n < 2:
    sys.exit('rhythm.py: the video has fewer than two frames')
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))          # d[i]: frame i+1 against frame i
if a.loop:
    d = np.concatenate([d, [float(np.abs(fr[0] - fr[-1]).mean())]])   # the step across the loop point
wn = max(1, int(round(a.window * fps)))
wins = [float(d[i:i + wn].mean()) for i in range(0, len(d), wn)]
static = [e < a.threshold for e in wins]
# the longest run of static windows (wrapping when the video loops)
best, best_at, run, run_at = 0, 0, 0, 0
seq = static + static if a.loop and not all(static) else static
for i, s in enumerate(seq):
    if s:
        if run == 0:
            run_at = i
        run += 1
        if run > best:
            best, best_at = run, run_at
    else:
        run = 0
best = min(best, len(static))
hold_s = best * wn / fps
report = {
    'video': a.video, 'frames': n, 'fps': fps, 'seconds': round(n / fps, 3), 'window_s': wn / fps, 'threshold': a.threshold, 'loop': bool(a.loop),
    'longest_static_hold_s': round(hold_s, 2), 'longest_static_hold_at_s': round((best_at % len(static)) * wn / fps, 2), 'max_hold_s': a.max_hold,
    'mean_energy': round(float(np.mean(wins)), 3), 'median_energy': round(float(np.median(wins)), 3), 'min_energy': round(float(np.min(wins)), 3),
    'static_windows': int(sum(static)), 'windows': len(wins), 'static_share': round(sum(static) / len(wins), 3),
    'first_window_energy': round(wins[0], 3), 'first_frame_moving': bool(wins[0] >= a.threshold),
    'loop_step': round(float(d[-1]), 3) if a.loop else None,
    'energy_per_window': [round(e, 3) for e in wins],
    'ok': bool(hold_s <= a.max_hold),
}
if a.json:
    json.dump(report, open(a.json, 'w'), indent=1)
print(f"{n} frames, {n / fps:.2f} s | mean energy {report['mean_energy']} (median {report['median_energy']}, min {report['min_energy']}) | "
      f"static windows {report['static_windows']} of {len(wins)} (under {a.threshold})")
print(f"longest static hold {report['longest_static_hold_s']} s at {report['longest_static_hold_at_s']} s (limit {a.max_hold} s)"
      + (f" | step across the loop point {report['loop_step']}" if a.loop else '') + f" | first 0.5 s {report['first_window_energy']}")
print('per 0.5 s:', ' '.join(f'{i * wn / fps:g}:{e:.2f}' for i, e in enumerate(wins)))
if not report['ok']:
    print(f"rhythm FAILED: the picture holds still for {report['longest_static_hold_s']} s from {report['longest_static_hold_at_s']} s (at most {a.max_hold} s)", file=sys.stderr)
    sys.exit(1)
