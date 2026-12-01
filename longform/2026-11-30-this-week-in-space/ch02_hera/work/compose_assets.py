#!/usr/bin/env python3
"""compose_assets.py <dir with the downloaded originals> <out img dir>

Builds the chapter's images from the downloaded originals. Only crop, scale (Lanczos), placement on a black
16:9 canvas (a matte, like a pillarbox) and an edge feather to black are used; no pixel of a picture is
repainted. Screen coordinates below are in the 1920 x 1080 frame; canvases are written at 3200 x 1800.
"""
import sys, glob
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
K = 3200 / 1920                      # canvas pixels per screen pixel
CW, CH = 3200, 1800

def canvas():
    return Image.new('RGB', (CW, CH), (0, 0, 0))

def feather_mask(w, h, px, sides='lrtb'):
    """white mask with a linear ramp to black of px pixels on the given sides"""
    m = np.ones((h, w), np.float32)
    r = np.linspace(0, 1, max(2, px), dtype=np.float32)
    if 'l' in sides: m[:, :px] *= r[None, :]
    if 'r' in sides: m[:, w - px:] *= r[::-1][None, :]
    if 't' in sides: m[:px, :] *= r[:, None]
    if 'b' in sides: m[h - px:, :] *= r[::-1][:, None]
    return Image.fromarray((m * 255).astype(np.uint8), 'L')

def place(cv, im, box_src, x, y, scale, feather=0, sides='lrtb'):
    """crop box_src (px of the original) from im, scale it by `scale` screen px per source px, and put its
    top-left corner at screen (x, y)"""
    c = im.crop(box_src)
    w, h = round(c.width * scale * K), round(c.height * scale * K)
    c = c.resize((w, h), Image.LANCZOS)
    mask = feather_mask(w, h, round(feather * K), sides) if feather else None
    cv.paste(c, (round(x * K), round(y * K)), mask)
    return (x, y, w / K, h / K)

def save(cv, name, q=90):
    cv.save(f'{OUT}/{name}.jpg', quality=q, subsampling=0)
    print(name, cv.size)

def rgb(p):
    im = Image.open(p)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, (0, 0, 0, 255)); im = Image.alpha_composite(bg, im)
    return im.convert('RGB')

# ---- NASA DRACO (NASA/Johns Hopkins APL), 1041 x 1041 each
d_both = rgb(f'{SRC}/nasa_both_dart.png')
d_dim = rgb(f'{SRC}/nasa_all_dimorphos.png')
d_close = rgb(f'{SRC}/nasa_penultimate_dart.png')
d_final = rgb(f'{SRC}/nasa_final_dart.png')

# A. dimorphos_2022: the whole of Dimorphos 11 s before impact, on the right; the square's edges feathered to black
cv = canvas()
s = 0.837
print('A', place(cv, d_dim, (0, 0, 1041, 1041), 1030, -19, s, feather=110, sides='lrb'))
save(cv, 'dimorphos_2022')

# B. impact_2s and J. boulders_2022: the originals, full bleed (the engine covers the frame)
d_close.save(f'{OUT}/impact_2s.jpg', quality=92, subsampling=0); print('impact_2s', d_close.size)
d_dim.save(f'{OUT}/boulders_2022.jpg', quality=92, subsampling=0); print('boulders_2022', d_dim.size)

# D. pair_2022: Didymos and Dimorphos 2.5 minutes before impact, in the right half
cv = canvas()
s = 1.3
x0, y0 = 1060 - 0.02 * 1041 * s, 140 - 0.48 * 1041 * s
# source rows from 0.36 down; columns 0 to 0.66
print('D', place(cv, d_both, (0, round(0.36 * 1041), round(0.66 * 1041), 1041), x0, y0 + 0.36 * 1041 * s, s, feather=40, sides='lt'))
save(cv, 'pair_2022')

# E. last_frame: DART's final, partial image as a square panel on the right
cv = canvas()
print('E', place(cv, d_final, (0, 0, 1041, 1041), 1130, 130, 640 / 1041))
save(cv, 'last_frame')

# ---- ESA Hera AFC (ESA), 1020 x 1020
afc = rgb(f'{SRC}/402769_afc.png')
# H. pair_hera: both asteroids in the right half (pair box x 0.225..0.62, y 0.165..0.585 of the frame)
cv = canvas()
s = 1.5
bx = (round(0.14 * 1020), round(0.08 * 1020), round(0.72 * 1020), round(0.68 * 1020))
print('H', place(cv, afc, bx, 1150 - (0.225 - 0.14) * 1020 * s, 130 - (0.165 - 0.08) * 1020 * s, s))
save(cv, 'pair_hera')
# Q. pair_hera_far: the same frame small and centred (the last picture of the chapter)
cv = canvas()
s = 0.9
bx = (round(0.05 * 1020), round(0.02 * 1020), round(0.80 * 1020), round(0.76 * 1020))
# pair centre in the frame is about (0.42, 0.375); put it at screen (960, 440)
print('Q', place(cv, afc, bx, 960 - (0.42 - 0.05) * 1020 * s, 440 - (0.375 - 0.02) * 1020 * s, s))
save(cv, 'pair_hera_far')
# I. dimorphos_hera: Dimorphos alone, enlarged 8 times, centre at screen (1440, 460)
cv = canvas()
s = 8
cx, cy, half = 260, 196, 62
print('I', place(cv, afc, (cx - half, cy - half, cx + half, cy + half), 1440 - half * s, 460 - half * s, s))
save(cv, 'dimorphos_hera')

# K. tumble_strip: six frames of ESA's animation, each cropped around Dimorphos (80 x 80 px) and enlarged
fs = sorted(glob.glob(f'{SRC}/gif/orbit_*.png'))
def dim_center(a):
    b = a.copy(); b[:60, :330] = 0; b[250:480, 290:545] = 0
    ys, xs = np.nonzero(b > 40)
    return int(round(xs.mean())), int(round(ys.mean()))
cv = canvas()
idx = [0, 44, 88, 131, 175, 219]
tile, gap = 300, 12                                   # screen px
x = (1920 - (6 * tile + 5 * gap)) / 2
for n, i in enumerate(idx):
    im = Image.open(fs[i]).convert('RGB'); a = np.array(im.convert('L'))
    cx, cy = dim_center(a)
    place(cv, im, (cx - 40, cy - 40, cx + 40, cy + 40), x + n * (tile + gap), 470 - tile / 2, tile / 80)
print('K tiles from frames', idx, 'x0', x)
save(cv, 'tumble_strip')

# ---- originals that are already wide: scaled to at most 3200 px
for name, f in [('dart_art', 'nasa_PIA25329.jpg'), ('hera_art', '273425_approach.png'), ('hera_ground', '394605_ground.jpg'),
                ('boulder_trails', '402773_boulders.png'), ('cubesats_art', '177314_cubesats.png'), ('radar_art', '402326_juventas.png')]:
    im = rgb(f'{SRC}/{f}')
    if max(im.size) > 3200:
        r = 3200 / max(im.size); im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    im.save(f'{OUT}/{name}.jpg', quality=90 if name != 'boulder_trails' else 88, subsampling=0); print(name, im.size)
