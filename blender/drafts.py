"""python blender/drafts.py <folder with the pictures from scripts/pictures.mjs>   (needs numpy and Pillow with AVIF)
Turns the ink-on-paper captures into light lines on nothing, for the loader. Crops match `draft` in director.ts."""
import sys, os, numpy as np
from PIL import Image
src = sys.argv[1]
for name, centre, width in (("wide", .5 + .16, .96), ("tall", .5, .62)):
    a = np.asarray(Image.open(f"{src}/draft-{name}.png").convert("L")).astype(np.float32); h, w = a.shape; half = round(width * h / 2); c = round(centre * w); a = a[:, c - half:c + half]
    alpha = np.clip((229 - a) / (229 - 20), 0, 1); alpha[alpha < .03] = 0
    im = np.zeros(a.shape + (4,), np.uint8); im[..., :3] = 163; im[..., 3] = (alpha * 255 + .5).astype(np.uint8); im = Image.fromarray(im, "RGBA")
    if name == "tall": im = im.resize((im.width * 2 // 3, im.height * 2 // 3), Image.LANCZOS)     # phones show it small
    im.save(f"public/images/draft-{name}.avif", quality=30, speed=3); im.save(f"public/images/draft-{name}.webp", quality=30, method=6, alpha_quality=60)
    print(name, im.size, [os.path.getsize(f"public/images/draft-{name}.{e}") for e in ("avif", "webp")])
