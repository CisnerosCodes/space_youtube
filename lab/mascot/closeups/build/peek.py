# peek.py: a quick review grid of stills (not a deliverable). usage: python3 build/peek.py out.jpg a.png b.png ...
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in files]
h = 960
ims = [im.resize((round(im.width * h / im.height), h)) for im in ims]
cols = min(4, len(ims))
rows = (len(ims) + cols - 1) // cols
w = max(im.width for im in ims)
g = Image.new('RGB', (cols * w + (cols - 1) * 10, rows * h + (rows - 1) * 10), (60, 60, 60))
for i, im in enumerate(ims):
    g.paste(im, ((i % cols) * (w + 10), (i // cols) * (h + 10)))
g.save(out, quality=88)
