#!/usr/bin/env python3
"""loop_join.py: the loop point of a rendered Short as one strip, for rhythm rule 10 ("play the last 3 s into
the first 3 s; if the join is visible, re-edit"). The last N frames and the first N frames side by side, in
playing order, with frame labels and a mark on the join.

usage: python3 -I pipeline/engine/tools/loop_join.py <video.mp4> <out.png> [n=4] [width=270]"""
import sys, subprocess, json
from PIL import Image, ImageDraw, ImageFont
vid, out = sys.argv[1], sys.argv[2]
opts = dict(a.split('=', 1) for a in sys.argv[3:] if '=' in a)
n, w = int(opts.get('n', 4)), int(opts.get('width', 270))
h = w * 16 // 9
total = int(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', vid], capture_output=True, text=True, check=True).stdout.strip())
frames = list(range(total - n, total)) + list(range(0, n))
sel = '+'.join(f'eq(n\\,{f})' for f in sorted(set(frames)))
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', vid, '-vf', f"select='{sel}',scale={w}:{h}:flags=lanczos", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
got = sorted(set(frames))
imgs = {f: Image.frombytes('RGB', (w, h), raw[i * w * h * 3:(i + 1) * w * h * 3]) for i, f in enumerate(got)}
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', max(14, w // 12))
except Exception: font = ImageFont.load_default()
gap = 14
sheet = Image.new('RGB', (len(frames) * w + gap, h + 44), (40, 40, 40))
dr = ImageDraw.Draw(sheet)
for i, f in enumerate(frames):
    x = i * w + (gap if i >= n else 0)
    sheet.paste(imgs[f], (x, 44))
    dr.text((x + 6, 8), f'frame {f}' + (' (last)' if f == total - 1 else ' (first)' if f == 0 else ''), fill=(255, 255, 255), font=font)
dr.rectangle([n * w, 0, n * w + gap - 1, h + 44], fill=(255, 0, 255))
sheet.save(out)
print(out, f'{n} last frames ({total - n} to {total - 1}) | {n} first frames (0 to {n - 1}); the magenta bar is the loop point')
