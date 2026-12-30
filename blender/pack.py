"""python blender/pack.py <workDir> <outDir>   (needs numpy and Pillow with AVIF)

Writes two images per atlas and version:
  light   the three light states in R, G and B. The channels are unrelated data, so chroma stays at full resolution.
          Divided by SCALE and stored as a square root; the shader reverses both.
  colour  ordinary sRGB surface colour.
"""
import sys, os, numpy as np
from PIL import Image
work, out = sys.argv[1:3]; SCALE = (1.2, 5.0, 1.2)
for k in "ab":
    light = np.load(f"{work}/light_{k}.npy")[::-1]; colour = np.clip(np.load(f"{work}/colour_{k}.npy")[::-1], 0, 1)
    print(k, "light p99.5", [round(float(np.percentile(light[..., c][light[..., 2] > 0], 99.5)), 2) for c in range(3)])
    L = Image.fromarray((np.sqrt(np.clip(light / np.array(SCALE), 0, 1)) * 255 + .5).astype("uint8"))
    S = Image.fromarray((np.where(colour < .0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-6) ** (1 / 2.4) - .055) * 255 + .5).astype("uint8"))
    for version, div in (("high", 1), ("low", 2)):
        for name, im, q, chroma in (("light", L, 66, "4:4:4"), ("colour", S, 70, "4:2:0")):
            size = im.size[0] // div; p = f"{out}/{name}-{k}-{version}.avif"; (im if div == 1 else im.resize((size, size), Image.LANCZOS)).save(p, quality=q, subsampling=chroma, speed=4); print(os.path.basename(p), size, os.path.getsize(p))

# For browsers without AVIF: the small version only, as JPEG and WebP
for k in "ab":
    for name, chroma, q in (("light", 0, 90), ("colour", 2, 84)):
        p = f"{out}/{name}-{k}-low.jpg"; Image.open(f"{out}/{name}-{k}-low.avif").convert("RGB").save(p, quality=q, subsampling=chroma, optimize=True); print(os.path.basename(p), os.path.getsize(p))
if os.path.exists(f"{out}/clouds.avif"): Image.open(f"{out}/clouds.avif").save(f"{out}/clouds.webp", quality=88, exact=True); print("clouds.webp", os.path.getsize(f"{out}/clouds.webp"))
