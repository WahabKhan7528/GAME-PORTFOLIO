"""python blender/clouds.py <outFile.avif> [preview.png]     (needs numpy, scipy and Pillow with AVIF)

Computes four storm clouds as real density volumes, lights them, and flattens them into one 1024 x 768 image.
The site draws each cloud as a flat card, so the cost at runtime is one texture read.
  R  sunlight from the upper left     G  lightning inside the cloud     B  ambient     A  density
R, G and B are stored as square roots and squared again in the shader.
"""
import sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from scipy import ndimage as nd

CW, CH, CD = 256, 192, 120                    # volume cells per cloud, drawn at twice that size
X, Y, Z = np.meshgrid(*(np.linspace(a, b, n, dtype=np.float32) for a, b, n in ((-1.33, 1.33, CW), (1, -1, CH), (-.62, .62, CD))), indexing="ij"); STEP = 2.66 / CW


def noise(rng, cells, octaves=4):
    out = np.zeros(X.shape, np.float32); amp = 1; total = 0
    for o in range(octaves):
        n = [max(3, int(c * cells * 2 ** o)) for c in (2.66, 2, 1.24)]; g = rng.random([k + 2 for k in n]).astype(np.float32)
        for axis, (k, size) in enumerate(zip(n, X.shape)):     # linear interpolation, one axis at a time
            at = np.linspace(.5, k + .5, size); lo = at.astype(int); f = (at - lo).astype(np.float32).reshape([-1 if a == axis else 1 for a in range(3)]); f = f * f * (3 - 2 * f); g = g.take(lo, axis) * (1 - f) + g.take(lo + 1, axis) * f
        out += amp * g; total += amp; amp *= .5
    return out / total


def cloud(seed):
    rng = np.random.default_rng(seed); d = np.full(X.shape, 9., np.float32); base = -.42
    # Overlapping puffs: wide and low at the ends, tall in the middle
    for i in range(30):
        x = rng.normal(0, .43); x = np.clip(x, -.92, .92); h = (1 - abs(x) ** 1.6) * rng.uniform(.25, 1); r = rng.uniform(.17, .3) * (1.12 - .55 * abs(x)); y = base + .1 + h * .78 * rng.random() ** .8; z = rng.normal(0, .16)
        s = np.sqrt((X - x) ** 2 + ((Y - y) * 1.06) ** 2 + (Z - z) ** 2) - r; k = .09; m = np.clip(.5 + .5 * (d - s) / k, 0, 1); d = d * (1 - m) + s * m - k * m * (1 - m)
    big, fine = noise(rng, 2.6, 4), noise(rng, 8, 3); billow = 1 - np.abs(2 * big - 1)
    d += (.5 - billow) * .3 + (fine - .5) * .16 + .02
    dens = np.clip(-d / .11, 0, 1); dens *= np.clip((Y - base - (big - .5) * .22) / .12, 0, 1)
    # Ragged haze under the flat base, where the rain leaves
    haze = np.clip(1 - np.abs(X) / .8, 0, 1) * np.clip(1 - np.abs(Y - base + .1) / .22, 0, 1) * np.clip(1 - np.abs(Z) / .3, 0, 1) * np.clip(big * 2 - .75, 0, 1); dens = np.maximum(dens, haze * .1).astype(np.float32)
    half = dens[::2, ::2, ::2]
    def through(direction, k, steps, stride):
        """How much light survives on its way in. Light is soft, so half resolution is enough."""
        t = np.zeros_like(half)
        for i in range(1, steps + 1): t += nd.shift(half, [-c * i * stride / 2 for c in (direction[0], -direction[1], direction[2])], order=1, mode="constant", prefilter=False)
        return nd.zoom(np.exp(-t * k * stride * STEP), 2, order=1)
    sun = through((-.72, .6, .35), 5.5, 16, 5); sky = through((0, 1, 0), 3.2, 12, 6)
    px, py = rng.uniform(-.25, .25), -.12; dist = np.sqrt((X - px) ** 2 + (Y - py) ** 2 + (Z + .05) ** 2); flash = np.exp(-dist * 3.1) * 1.5 * (.45 + .9 * billow)
    a = 1 - np.exp(-dens * 26 * STEP); T = np.cumprod(np.concatenate([np.ones(X.shape[:2] + (1,), np.float32), 1 - a[:, :, ::-1]], 2), 2)[:, :, :-1]; w = (a[:, :, ::-1] * T); alpha = w.sum(2)
    ch = [(w * c[:, :, ::-1]).sum(2) / np.maximum(alpha, 1e-3) for c in (sun, flash, .22 + .78 * sky)]
    edge = np.clip(np.minimum(1.33 - abs(X[:, :, 0]), 1 - abs(Y[:, :, 0])) / .08, 0, 1); alpha = alpha * edge
    im = np.stack([np.sqrt(np.clip(c, 0, 1)) for c in ch] + [np.clip(alpha, 0, 1)], -1).transpose(1, 0, 2)
    return Image.fromarray((im * 255 + .5).astype("uint8"), "RGBA").resize((512, 384), Image.LANCZOS)


if __name__ == "__main__":
    atlas = Image.new("RGBA", (1024, 768))
    with ProcessPoolExecutor(4) as pool:
        for i, im in enumerate(pool.map(cloud, (3, 8, 14, 21))): atlas.paste(im, (i % 2 * 512, i // 2 * 384))
    atlas.save(sys.argv[1], quality=62, subsampling="4:4:4", speed=4)
    if len(sys.argv) > 2:
        a = np.asarray(atlas).astype(np.float32) / 255; c = a[..., :3] ** 2; day = c[..., :1] * np.array([1, .95, .87]) * .5 + c[..., 2:] * np.array([.62, .78, 1]) * .16; lit = day + c[..., 1:2] * np.array([.6, .8, 1.3]) * 1.6
        f = lambda x: (np.clip(1 - np.exp(-x * 1.5), 0, 1) ** (1 / 2.2) * a[..., 3:] + .067 * (1 - a[..., 3:])) * 255
        Image.fromarray(np.concatenate([f(day), f(lit)], 1).astype("uint8")).save(sys.argv[2])
