"""Backgrounds for the blurred takes on thumbnail A (run from this folder: python3 work/compose.py).
The asteroid in ch02_hera/img/dimorphos_2022.jpg (NASA/Johns Hopkins APL, DART's DRACO camera) is placed on black
at a fixed size and spot; one copy sharp, one fully blurred, one with a blurred circle over its middle."""
from PIL import Image, ImageFilter, ImageDraw
src = Image.open('../ch02_hera/img/dimorphos_2022.jpg').convert('RGB')
cx, cy, R = 2372, 692, 640          # the asteroid in the source (from a threshold bounding box)
def place(img, tx, ty, tr):
    s = tr / R
    big = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    bg = Image.new('RGB', (1280, 720), (0, 0, 0))
    bg.paste(big, (round(tx - cx * s), round(ty - cy * s)))
    return bg
T = (1010, 470, 215)                 # centre and radius in the thumbnail: below and right of the headline
place(src, *T).save('work/bg_sharp.jpg', quality=92)
place(src.filter(ImageFilter.GaussianBlur(42)), *T).save('work/bg_blur_full.jpg', quality=92)
mask = Image.new('L', src.size, 0)
ImageDraw.Draw(mask).ellipse((cx - 330, cy - 330, cx + 330, cy + 330), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(25))
place(Image.composite(src.filter(ImageFilter.GaussianBlur(40)), src, mask), *T).save('work/bg_blur_patch.jpg', quality=92)
