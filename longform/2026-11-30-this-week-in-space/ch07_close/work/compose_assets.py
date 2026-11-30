#!/usr/bin/env python3
"""Makes img/pair_hera_left.jpg for the last picture of the close (ch07_close).

Source: ../ch02_hera/img/pair_hera_far.jpg (made by ch02_hera/work/compose_assets.py from ESA image 402769: Hera's Asteroid
Framing Camera frame of Didymos and Dimorphos, small and centred on a black 3200 x 1800 canvas).

What this does: moves the picture 451 px to the left and 262 px down on the same black canvas, so the two
asteroids sit in the left half of the frame, under the show's name. YouTube's end screen covers the right half
of the last seconds. Nothing is scaled, rotated, mirrored or repainted; every pixel outside the picture was
already pure black (checked below), and the result is saved as JPEG at quality 95.

usage (from the chapter folder): python3 -I work/compose_assets.py
"""
from PIL import Image
import numpy as np

DX, DY = -451, 262
src = Image.open('../ch02_hera/img/pair_hera_far.jpg').convert('RGB')
a = np.asarray(src)
ys, xs = np.where(a.max(axis=2) > 0)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
assert x0 + DX >= 0 and y1 + DY <= a.shape[0], 'the picture would leave the canvas'
out = np.zeros_like(a)
out[y0 + DY:y1 + DY, x0 + DX:x1 + DX] = a[y0:y1, x0:x1]
assert int(out.astype(np.int64).sum()) == int(a.astype(np.int64).sum()), 'pixels were lost'
Image.fromarray(out).save('img/pair_hera_left.jpg', quality=95, subsampling=0)
print('picture box', (x0, y0, x1, y1), '->', (x0 + DX, y0 + DY, x1 + DX, y1 + DY), 'of', a.shape[1], 'x', a.shape[0])
