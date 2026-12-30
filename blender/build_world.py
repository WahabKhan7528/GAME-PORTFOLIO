"""Builds the hero diorama: a concrete tower around an escapement wheel, floating and half finished.

Units are metres, front is -Y, main deck top is z = 0. Run inside Blender:
    import sys; sys.path.insert(0, r"<project>/blender"); import build_world; build_world.build(hi=True)
"""
import bpy, bmesh, importlib, math, random
from math import sin, cos, pi, radians
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
import world_lib
importlib.reload(world_lib)
from world_lib import *

COLLECTION = "World"
MECH = 1.09                                # scale of the mechanism; it is drawn at 1.4 m radius
WHEEL = Vector((-.65, 1.95, 8.7))         # wheel centre
OPEN_Z, OPEN_R = 8.95, 1.95               # opening in the tower
TURBINE = Vector((-.65, 3.55, OPEN_Z))     # fan behind the wheel, on the axis of the opening
ANCHOR = WHEEL + Vector((0, 0, 1.77 * MECH))
MAST = Vector((-5.1, 3.5, 13.7))
SLEW = 212                                 # crane heading, degrees
L1, L2, TOP = 3.6, 6.6, 12.6               # floor levels

# Groups whose object origin is not the world origin, with the parent they move with
ORIGIN = {"wheel": WHEEL, "anchor": ANCHOR, "turbine": TURBINE, "jib": MAST, "load": Vector((5.9, 0, -.25)),
          "windsock": Vector((10.12, 1.86, L1 + 2.55)), "drift": Vector((0, 0, -7)),
          "figure": Vector((.6, -3.2, 0)), "echo_a": Vector((6.2, -2.9, 1.8)), "echo_b": Vector((-3.35, -.95, L1))}
PARENT = {"load": "jib"}


def pill(o=0, seg=20):
    """Tower plan: square end to the left, semicircular drum to the right, grown by o."""
    p = [(-2.8 - o, 1.0 - o)]
    for i in range(seg + 1):
        a = -pi / 2 + pi * i / seg; p.append((1.5 + (1.5 + o) * cos(a), 2.5 + (1.5 + o) * sin(a)))
    return p + [(-2.8 - o, 4.0 + o)]


def on_drum(deg, z, out=0):
    a = radians(deg); return At(1.5 + (1.5 + out) * cos(a), 2.5 + (1.5 + out) * sin(a), z, rz=deg + 90)


# ---- base ---------------------------------------------------------------------------------------
def base():
    rng = random.Random(4)
    hatch, gone = (4, 1), {(0, 0), (6, 4)}
    for i in range(7):
        for j in range(5):
            if (i, j) in gone or (i, j) == hatch: continue
            x, y = -7 + 2 * i, -5 + 2 * j
            cbox("floor", x + .02, x + 1.98, y + .02, y + 1.98, -.28, 0, .03)
    # Edge channel under the slabs, broken where slabs are missing
    for a, c in (((-5, -4.9), (6.95, -4.9)), ((6.9, -4.95), (6.9, 3)), ((-6.9, -3), (-6.9, 4.95)), ((-6.95, 4.9), (5, 4.9)), ((-4.95, -5), (-4.95, -2.9)), ((-7, -2.95), (-4.9, -2.95))):
        for z in (-.33, -.62): beam("dark", (*a, z), (*c, z), .2 if z > -.5 else .26, .09)
        beam("dark", (*a, -.47), (*c, -.47), .05, .3)
        L = (Vector(c) - Vector(a)).length
        for i in range(1, int(L / 1)): p = Vector(a).lerp(Vector(c), i / int(L / 1)); box("dark", p.x - .11, p.x + .11, p.y - .11, p.y + .11, -.6, -.34)
    # Column terrain below: one metre cells hanging deeper towards the tower
    def depth(i, j):
        x, y = -6.5 + i, -4.5 + j
        if not (0 <= i < 14 and 0 <= j < 10) or (i < 2 and j < 2) or (i > 11 and j > 7): return 0
        r = math.hypot((x + .2) / 7.9, (y - .9) / 5.9)
        d = 1.0 + 7.4 * max(0, 1 - r) ** 1.25 + 1.5 * noise.noise(Vector((x * .43 + 7, y * .43, 2.7))) + rng.choice((-.5, 0, 0, .5))
        if (i, j) in ((8, 2), (9, 2), (8, 3), (9, 3)): d = 3.5
        return max(.9 if r < 1.02 else .7, round(d * 2) / 2 + .2)
    D = {(i, j): depth(i, j) for i in range(-1, 15) for j in range(-1, 11)}
    for (i, j), d in D.items():
        if not d: continue
        x, y = -7 + i, -5 + j; s = .5; top = -s if (i, j) not in ((8, 2), (9, 2), (8, 3), (9, 3)) else -2.9
        poly("rock", [(x, y, -d), (x, y + 1, -d), (x + 1, y + 1, -d), (x + 1, y, -d)], [(0, 1, 2, 3)])
        if top < -1: poly("rock", [(x, y, top), (x + 1, y, top), (x + 1, y + 1, top), (x, y + 1, top)], [(0, 1, 2, 3)])
        for (di, dj), (a, c) in {(0, -1): ((0, 0), (1, 0)), (1, 0): ((1, 0), (1, 1)), (0, 1): ((1, 1), (0, 1)), (-1, 0): ((0, 1), (0, 0))}.items():
            n = D.get((i + di, j + dj), 0); lo, up = -d, -max(n, s)
            if d > n: poly("rock", [(x + a[0], y + a[1], lo), (x + c[0], y + c[1], lo), (x + c[0], y + c[1], up), (x + a[0], y + a[1], up)], [(0, 1, 2, 3)])
    # Service hatch: walls, light and a ladder down
    for x0, x1, y0, y1 in ((.98, 1.06, -3, -1), (2.94, 3.02, -3, -1), (1, 3, -1.06, -.98), (1, 3, -3.02, -2.94)): box("conc", x0, x1, y0, y1, -2.9, -.02)
    with At(2, -1.06, 0): ladder(-2.9, .9)
    with At(1.06, -2, -1.5, rz=90): box("steel", -.4, .4, -.06, 0, -.1, .1); poly("glow", [(-.36, -.065, -.06), (.36, -.065, -.06), (.36, -.065, .06), (-.36, -.065, .06)], [(0, 1, 2, 3)])
    LIGHTS.append((Vector((1.3, -2, -1.5)), Vector((1, 0, -.4)), 90, 160))
    rail([(1.6, -.98, 0), (1.02, -.98, 0), (1.02, -3.0, 0), (2.98, -3.0, 0), (2.98, -.98, 0), (2.4, -.98, 0)])
    # Broken corner: reinforcement and cut pipes
    TINT.append({"steel": "#8C4A2C"})
    for i in range(9): beam("steel", (-5.0, -4.85 + i * .22, -.15), (-5.3 - rng.random() * .45, -4.85 + i * .22 + rng.uniform(-.06, .06), -.15 - rng.random() * .1), .028)
    for i in range(8): beam("steel", (-6.85 + i * .24, -3.0, -.15), (-6.85 + i * .24 + rng.uniform(-.06, .06), -3.3 - rng.random() * .45, -.15 - rng.random() * .1), .028)
    TINT.pop()
    # Services slung under the edge
    TINT.append({"steel": C["copper"]})
    pipe([(-4.6, -5.12, -.75), (2.2, -5.12, -.75), (2.2, -5.12, -2.1), (2.2, -3.6, -2.1)], .09); TINT[-1] = {"steel": C["blue"]}; pipe([(-4.6, -5.3, -.62), (6.0, -5.3, -.62), (6.0, -5.3, -1.6), (6.0, -4.2, -1.6)], .055)
    TINT[-1] = {"steel": C["rail"]}
    pipe([(7.12, -4.4, -.8), (7.12, 1.8, -.8), (7.12, 1.8, -2.4), (6.2, 1.8, -2.4)], .08)
    TINT.pop()
    # Hanging lines and an inspection platform under the mass
    for x, y, a, l in ((-1.9, .4, -5.2, 2.4), (2.3, .9, -5.4, 2.6), (-3.2, 1.4, -5.6, 2.2), (2.8, .3, -5.2, 2.9), (-4.6, -.8, -3.4, 1.6), (4.6, 1.2, -4.0, 2.0)):
        beam("steel", (x, y, a + 1.5), (x, y, a - l), .025); lathe_at = At(x, y, a - l - .12)
        with lathe_at: lathe("steel", [(.03, 0), (.06, .04), (.05, .14)], hi(8, 5))
    # The core: the tower's counterpart below, where the facility continues
    cx, cy = .1, 1.5
    lathe("conc", [(1.0, -9.3), (1.45, -9.0), (1.45, -8.3), (1.3, -8.25), (1.3, -7.75), (1.55, -7.7), (1.55, -7.2), (1.9, -6.9), (1.9, -4.6)], 28, cx, cy)
    lathe("dark", [(.5, -9.9), (.75, -9.75), (.75, -9.25), (.9, -9.2)], 20, cx, cy)
    lathe("glow", [(1.31, -8.12), (1.31, -7.88)], hi(28, 16), cx, cy); lathe("glow", [(.3, -9.96), (.45, -9.93), (.45, -9.8)], hi(16, 10), cx, cy)
    for i in range(10):
        a = 2 * pi * i / 10
        with At(cx, cy, 0, rz=math.degrees(a)): box("conc", 1.35, 1.62, -.09, .09, -8.95, -7.1); LIGHTS.append((Vector((cx + 1.62 * cos(a + .31), cy + 1.62 * sin(a + .31), -8.0)), Vector((cos(a + .31), sin(a + .31), .5)), 22, 170))
    LIGHTS.append((Vector((cx, cy, -10.1)), Vector((0, 0, -1)), 40, 170))
    for a in (200, 250, 300, 340): pipe([(cx + 1.98 * cos(radians(a)), cy + 1.98 * sin(radians(a)), -4.0), (cx + 1.98 * cos(radians(a)), cy + 1.98 * sin(radians(a)), -6.7), (cx + 1.5 * cos(radians(a)), cy + 1.5 * sin(radians(a)), -7.4)], .07)
    with At(3.2, -4.4, -2.55):
        grating(-1.5, 1.5, -.55, .55, 0); rail([(-1.5, .5, 0), (-1.5, -.5, 0), (1.5, -.5, 0), (1.5, .5, 0)])
        for x in (-1.4, 1.4): beam("steel", (x, -.5, 0), (x, -.5, 2.0), .05); beam("steel", (x, .5, 0), (x, .5, 1.6), .05)
        with At(1.2, .4, 0, rz=180): lamp(1.6, .4, 45, base=False)
    # Deck markings: a player spawn point and a dashed edge line
    with Group("base"):
        p = "paint"; cx, cy = .6, -3.2
        flat = lambda pts: poly(p, [(x, y, .004) for x, y in pts], [tuple(range(len(pts)))])
        n = 40; TINT.append({"paint": C["accent"]})
        for i in range(n):
            if i % 10 in (0, 9): continue
            a, c = 2 * pi * i / n, 2 * pi * (i + 1) / n
            # Ring sits left of the hatch
            flat([(cx - 1.2 + r * cos(t), cy - .2 + r * sin(t)) for r, t in ((.62, a), (.72, a), (.72, c), (.62, c))])
        for i in range(4): a = pi / 2 * i; flat([(cx - 1.2 + cos(a) * r - sin(a) * s, cy - .2 + sin(a) * r + cos(a) * s) for r, s in ((.5, -.05), (.86, -.05), (.86, .05), (.5, .05))])
        TINT.pop()
        for i in range(12): x = -4.8 + i * .98; flat([(x, -4.72), (x + .55, -4.72), (x + .55, -4.64), (x, -4.64)])
        for i in range(5): y = -4.4 + i * .98; flat([(6.64, y), (6.72, y), (6.72, y + .55), (6.64, y + .55)])


# ---- lower buildings ----------------------------------------------------------------------------
def structure():
    # Workshop block with a real room behind the opening
    box("_body", -7, -2.75, -1.6, 4.6, 0, 3.35)
    box("_cut", -6.55, -4.05, -2.2, 1.1, .1, 2.65)
    with At(-3.4, -1.6, .02): door()
    for i, y in enumerate((-.4, 1.2, 2.8)):
        with At(-7, y, 1.3, rz=-90): window(1.0, 1.0, 2, 1, .7 if i == 1 else 0)
    with Tint(conc=C["cream"]): carve("conc")
    cbox("conc", -7.14, -2.6, -1.78, 4.72, 3.33, L1, .05, bottom=True)
    x0, x1 = -6.55, -4.05
    box("steel", x0, x0 + .08, -1.62, -1.5, .1, 2.65); box("steel", x1 - .08, x1, -1.62, -1.5, .1, 2.65)
    for i in range(hi(7, 3)): z = 2.65 - (i + 1) * (.5 / hi(7, 3)); box("steel", x0 + .08, x1 - .08, -1.56 + (i % 2) * .015, -1.54 + (i % 2) * .015, z, z + .5 / hi(7, 3) - .008)
    # Inside: strip lights, bench, shelves, screen
    for y in (-.8, .3): box("steel", -6.2, -4.4, y - .06, y + .06, 2.56, 2.64); poly("glow", [(-6.15, y + .05, 2.555), (-4.45, y + .05, 2.555), (-4.45, y - .05, 2.555), (-6.15, y - .05, 2.555)], [(0, 1, 2, 3)])
    LIGHTS.append((Vector((-5.3, -.3, 2.45)), Vector((0, -.25, -1)), 230, 165))
    with Tint(plate=C["wood"]): box("plate", -6.45, -5.0, .55, 1.05, .92, 1.0)
    for x in (-6.4, -5.05): box("steel", x - .03, x + .03, .6, 1.0, .1, .92)
    box("steel", -6.05, -5.5, .85, .9, 1.02, 1.42)
    with Tint(glow=C["screen"]): poly("glow", [(-6.02, .845, 1.05), (-5.53, .845, 1.05), (-5.53, .845, 1.39), (-6.02, .845, 1.39)], [(0, 1, 2, 3)], [.7] * 4)
    for z in (.5, 1.1, 1.7): box("steel", -4.75, -4.1, .5, 1.05, z, z + .04)
    for x, z, s in ((-4.6, .54, .3), (-4.28, .54, .22), (-4.55, 1.14, .2), (-4.3, 1.14, .32), (-4.5, 1.74, .34)):
        with Tint(plate=C[{.54: "accent", 1.14: "blue", 1.74: "wood"}[z]]): box("plate", x - s / 2, x + s / 2, .62, .95, z, z + s)
    with At(-5.3, -1.64, 2.98), Tint(plate=(C["accent"], 1)): awning(3.1, 1.05, .34)
    with At(-3.4, -1.6, 2.75): awning(1.25, .6, .2)
    # Roof sign
    with At(-6.65, -1.62, L1), Tint(glow="#FF6A2A", plate=C["graphite"]):
        for i in range(5): beam("steel", (i * .66, 0, 0), (i * .66, 0, 1.12), .05); beam("steel", (i * .66, .02, .95), (i * .66, .7, 0), .04)
        for z in (.2, 1.08): beam("steel", (-.06, 0, z), (2.7, 0, z), .05)
        def bars(x, rects):
            for a, c, z0, z1 in rects: box("plate", x + a, x + c, -.13, -.03, .27 + z0, .27 + z1); poly("glow", [(x + a + .02, -.135, .27 + z0 + .02), (x + c - .02, -.135, .27 + z0 + .02), (x + c - .02, -.135, .27 + z1 - .02), (x + a + .02, -.135, .27 + z1 - .02)], [(0, 1, 2, 3)])
        w, h, t = .5, .74, .13
        bars(.02, [(0, t, 0, h), (t, w, h - t, h), (t, w * .85, h / 2 - t / 2, h / 2 + t / 2), (t, w, 0, t)])
        bars(.69, [(0, t, 0, h), (t, w, h - t, h), (t, w, 0, t)])
        bars(1.36, [(0, t, 0, h), (w - t, w, 0, h), (t, w - t, h / 2 - t / 2, h / 2 + t / 2)])
        bars(2.03, [(0, t, 0, h), (w - t, w, 0, h), (t, w - t, h - t, h), (t, w - t, 0, t)])
    LIGHTS.append((Vector((-5.4, -2.0, 4.2)), Vector((0, -1, -.6)), 60, 160))
    rail([(-2.72, -1.68, L1), (-3.85, -1.68, L1)]); rail([(-7.02, .1, L1), (-7.02, -1.68, L1), (-6.8, -1.68, L1)])

    # Upper block, set back, with the crane on its roof
    box("_body", -6.7, -3.45, 1.25, 4.45, L1 - .05, 6.36)
    with At(-6.05, 1.25, L1): door(lit=1)
    with At(-4.45, 1.25, L1 + .95): window(1.35, 1.0, 3, 1, .9, blind=.35)
    for y, l in ((2.1, 1), (3.5, 0)):
        with At(-6.7, y, 4.6, rz=-90): window(.8, 1.0, 1, 2, l)
    with At(-3.45, 1.9, 4.5, rz=90): box("_cut", -.3, .3, -.5, .15, 0, .9)
    with Tint(conc="#A6A9AB"): carve("conc")
    cbox("conc", -6.84, -3.3, 1.08, 4.6, 6.34, L2, .05, bottom=True)
    cbox("conc", -5.85, -4.35, 2.75, 4.25, L2, L2 + .28, .05)

    # Raised deck on round columns
    slab = [(3.0, .0), (6.7, .0), (7.0, .3), (7.0, 4.6), (3.0, 4.6)]
    prism("conc", slab, 3.22, L1, top=.04, bottom=.04)
    for a, c in (((3.4, .32), (6.75, .32)), ((6.68, .35), (6.68, 4.45)), ((3.4, 4.3), (6.75, 4.3)), ((3.4, 2.3), (6.75, 2.3))): beam("conc", (*a, 3.08), (*c, 3.08), .3, .34)
    for x, y in ((4.3, .45), (6.55, .45), (6.55, 2.3), (6.55, 4.25), (4.3, 4.25)):
        lathe("conc", [(.34, 0), (.34, .12), (.23, .2), (.23, 2.65), (.36, 2.92), (.36, 2.95)], 18, x, y)
    box("conc", 3.9, 6.4, 4.1, 4.3, 0, 2.95)
    with At(5.2, 4.1, .7): louver(1.6, 1.3, 9)
    LIGHTS.append((Vector((5.2, 2.2, 2.75)), Vector((0, 0, -1)), 110, 165)); box("steel", 4.6, 5.8, 2.14, 2.26, 2.8, 2.88)
    poly("glow", [(4.65, 2.25, 2.795), (5.75, 2.25, 2.795), (5.75, 2.15, 2.795), (4.65, 2.15, 2.795)], [(0, 1, 2, 3)])
    # Cabin on the deck
    box("_body", 4.35, 6.7, 2.35, 4.4, L1 - .05, 5.92)
    with At(4.95, 2.35, L1): door(.85, 2.0, lit=.8)
    with At(6.05, 2.35, L1 + .95): window(.95, .95, 2, 1, 1, blind=.2)
    with At(6.7, 3.4, L1 + .95, rz=90): window(1.1, .95, 2, 1, .85)
    with Tint(conc=C["cream"]): carve("conc")
    cbox("conc", 4.2, 6.86, 2.18, 4.55, 5.9, 6.08, .04, bottom=True)
    # Main stair: two flights with solid parapets
    r = 1.8 / 9
    with At(3.35, -3.45, 0): stair_concrete(9, .25, r, 1.2)
    cbox("conc", 5.55, 6.85, -3.55, -2.2, 1.52, 1.8, .03); box("conc", 5.75, 6.65, -3.35, -2.4, 0, 1.52)
    with At(6.8, -2.2, 1.8, rz=90): stair_concrete(9, .245, r, 1.15)
    for y in (-3.55, -2.25): prism_y("conc", [(3.3, 0), (3.6, 0), (5.6, 1.45), (5.6, 2.85), (3.3, 1.02)], y, y + .12)
    box("conc", 5.6, 6.95, -3.6, -3.48, 1.45, 2.82); box("conc", 6.83, 6.95, -3.48, -2.2, 1.45, 2.82)
    with At(0, 0, 0, rz=90):
        for x in (6.83, 5.55): prism_y("conc", [(-2.2, 1.45), (0, 3.2), (0, 4.62), (-2.2, 2.82)], -x - .12, -x)


# ---- tower --------------------------------------------------------------------------------------
def tower():
    p = lambda o, z: [(x, y, z) for x, y in pill(o)]
    profile = [(.42, 0), (.42, 2.75), (.0, 3.25), (0, 6.18), (-.07, 6.22), (-.07, 6.34), (0, 6.38), (0, 11.12), (-.07, 11.16), (-.07, 11.28), (0, 11.32), (0, TOP)]
    loft("_body", [p(o, z) for o, z in profile])
    circle = [(WHEEL.x + OPEN_R * cos(2 * pi * i / 72), OPEN_Z + OPEN_R * sin(2 * pi * i / 72)) for i in range(72)]
    prism_y("_cut", circle, 0, 5)
    box("_cut", -1.55, .25, -.2, 1.35, .02, 2.72)                                   # entrance portal
    for x in (-2.35, -1.95): box("_cut", x, x + .18, .5, 1.22, 3.75, 5.85)           # slits either side
    for x in (.75, 1.15): box("_cut", x, x + .18, .5, 1.22, 3.75, 5.85)
    for i in range(6): box("_cut", -2.3 + i * .62, -2.3 + i * .62 + .34, .5, 1.2, 11.62, 12.12)
    for y in (1.7, 3.0): box("_cut", -3.4, -2.6, y, y + .3, 7.4, 10.6)
    carve("conc")
    for x, l in ((-2.35, 1), (-1.95, 0), (.75, 0), (1.15, 1)): pane(x + .01, x + .17, 3.76, 5.84, 1.19, l)
    for i, l in enumerate((0, 1, 1, 0, 1, 0)): pane(-2.29 + i * .62, -2.29 + i * .62 + .32, 11.63, 12.11, 1.17, l)
    LIGHTS.append((Vector((-1.6, .9, 4.8)), Vector((0, -1, -.2)), 22, 160))
    # Portal: deep frame, double door, canopy
    with At(-.65, 1.35, 0), Tint(plate=C["blue"], bright=C["brass"]):
        for x in (-.9, .78): box("dark", x, x + .12, -.78, -.02, .02, 2.72)
        box("dark", -.9, .9, -.78, -.02, 2.6, 2.72)
        for x in (-.76, .02): box("plate", x, x + .74, -.1, -.03, .03, 2.45); box("steel", x + .06, x + .68, -.125, -.1, .15, 1.0); pane(x + .14, x + .6, 1.2, 2.2, -.105, .9)
        box("bright", -.1, -.06, -.16, -.12, .9, 1.4); box("bright", .06, .1, -.16, -.12, .9, 1.4)
        poly("glow", [(-.7, -.25, 2.595), (.7, -.25, 2.595), (.7, -.4, 2.595), (-.7, -.4, 2.595)], [(0, 1, 2, 3)])
    LIGHTS.append((Vector((-.65, .95, 2.5)), Vector((0, -.35, -1)), 170, 150))
    cbox("conc", -1.95, .65, -.55, .62, 2.82, 3.0, .04, bottom=True)
    for x in (-1.8, .5): beam("steel", (x, -.45, 2.98), (x, .98, 3.75), .035)
    cbox("conc", -1.9, .6, -.7, .6, 0, .16, .03); cbox("conc", -1.75, .45, -.4, .6, .16, .32, .03)
    # Steel housing and lined tunnel around the wheel
    cx = WHEEL.x; TINT.append({"plate": "#3B4148", "bright": C["brass"], "glow": "#9CC8FF"})
    annulus("plate", cx, OPEN_Z, OPEN_R - .1, OPEN_R + .26, .84, 1.02, 72); annulus("plate", cx, OPEN_Z, OPEN_R - .1, OPEN_R + .04, .74, .86, 72)
    annulus("dark", cx, OPEN_Z, OPEN_R - .06, OPEN_R - .005, 1.0, 4.0, 72)
    for y in (1.35, 2.75, 3.5): annulus("plate", cx, OPEN_Z, OPEN_R - .13, OPEN_R - .04, y, y + .09, 72)
    annulus("glow", cx, OPEN_Z, OPEN_R - .085, OPEN_R - .06, 3.0, 3.18, hi(72, 36)); annulus("plate", cx, OPEN_Z, OPEN_R - .1, OPEN_R + .2, 3.98, 4.12, 48)
    for i in range(28):
        a = 2 * pi * (i + .5) / 28; x, z = cx + (OPEN_R + .15) * cos(a), OPEN_Z + (OPEN_R + .15) * sin(a)
        if STATE["hi"]: tube("bright", [(x, .84, z), (x, .79, z)], .035, 6)
    for i in range(12): a = 2 * pi * i / 12; LIGHTS.append((Vector((cx + 1.6 * cos(a), 3.0, OPEN_Z + 1.6 * sin(a))), Vector((-cos(a), -.55, -sin(a))), 58, 170))
    TINT.pop()
    # Bearing bridge behind the wheel
    for z in (WHEEL.z - .2, WHEEL.z + .2): beam("steel", (cx - 1.88, 2.95, z), (cx + 1.88, 2.95, z), .1, .12)
    for i in range(7): x = cx - 1.5 + i * .5; beam("steel", (x, 2.95, WHEEL.z - .2), (x + .25, 2.95, WHEEL.z + .2), .05)
    with At(cx, 2.9, WHEEL.z, rx=90): lathe("steel", [(.26, -.12), (.26, .1), (.16, .16), (.16, .5)], hi(16, 8))
    beam("steel", (cx - .5, 2.6, ANCHOR.z + .17), (cx + .5, 2.6, ANCHOR.z + .17), .08, .1); beam("steel", (cx, 1.2, ANCHOR.z), (cx, 2.7, ANCHOR.z), .07)
    # Projecting windows stacked up the drum
    for deg, z, w, l in ((-28, 4.15, 1.55, 1), (-52, 7.5, 1.4, 1), (-12, 8.9, 1.5, .8), (-40, 10.35, 1.2, 0), (24, 4.9, 1.4, .7), (30, 10.0, 1.4, 1)):
        with on_drum(deg, z, -.12):
            h = 1.15; d = .5
            for a, c, y0, y1, z0, z1 in ((-w / 2, w / 2, -d, .15, -.12, .0), (-w / 2, w / 2, -d, .15, h, h + .1), (-w / 2, -w / 2 + .09, -d, .15, 0, h), (w / 2 - .09, w / 2, -d, .15, 0, h)): box("conc", a, c, y0, y1, z0, z1)
            with At(0, -d, 0): window(w - .18, h, 3, 1, l, rec=.16, cut=False, sill=False, blind=.25 if l == 1 else 0)
            with At(0, -d, h + .16): awning(w + .2, .4, .2)
            for x in (-w / 2 + .12, w / 2 - .12): beam("steel", (x, -d + .06, -.12), (x, .06, -.55), .05)
    # Wall washers under the balcony and over the entrance
    for x in (-1.35, .05):
        with At(x, 1.0, 5.55): box("steel", -.13, .13, -.2, 0, 0, .14); poly("glow", [(-.1, -.03, -.004), (.1, -.03, -.004), (.1, -.17, -.004), (-.1, -.17, -.004)], [(0, 1, 2, 3)])
        LIGHTS.append((Vector((x, .84, 5.5)), Vector((0, .22, -1)), 42, 110))
    with At(-.65, 1.0, 3.95):
        with Tint(plate=C["brass_dk"]): box("plate", -.62, .62, -.05, 0, 0, .8)
        box("dark", -.55, .55, -.06, -.05, .07, .73)
        for a, c in (((-.44, .2), (-.32, .6)), ((-.32, .6), (-.2, .2)), ((-.39, .34), (-.25, .34)), ((-.14, .6), (-.07, .2)), ((-.07, .2), (0, .5)), ((0, .5), (.07, .2)), ((.07, .2), (.14, .6)), ((.24, .2), (.24, .6)), ((.25, .37), (.42, .6)), ((.29, .43), (.43, .2))):
            beam("paint", (a[0], -.066, a[1]), (c[0], -.066, c[1]), .055, .012, up=(0, 1, 0))
    # Uplights on the balcony aimed at the wheel
    for x in (-2.35, 1.05):
        with At(x, .1, L2, rz=0): box("steel", -.14, .14, -.08, .08, .02, .2); poly("glow", [(-.11, -.05, .204), (.11, -.05, .204), (.11, .06, .204), (-.11, .06, .204)], [(0, 1, 2, 3)])
        LIGHTS.append((Vector((x, .1, L2 + .3)), Vector((WHEEL.x - x, 1.5, 2.0)), 150, 95))
    # Services on the face and the drum
    for i, (x, r, z0) in enumerate(((1.62, .055, L2), (1.78, .04, 3.4), (1.92, .055, 3.4))):
        a = math.asin(min(1, max(-1, (x - 1.5) / 1.5))); y = 2.5 - 1.5 * cos(a) - .09
        with Tint(steel=C[("copper", "rail", "blue")[i]]): pipe([(x, y, z0), (x, y, TOP - .05)], r)
    with on_drum(62, 3.3, .02): ladder(0, TOP - 3.2, cage=True)
    with on_drum(-70, 3.3, .02): ac_unit(.9, .4, .65)
    with At(-2.8, 2.35, 7.0, rz=-90):
        for i in range(3): pipe([(-.25 + i * .2, -.08, 0), (-.25 + i * .2, -.08, 5.4)], .05)


def crown():
    """Observation deck and control room on top of the tower."""
    prism("conc", pill(1.0, 28), TOP, TOP + .26, top=.05, bottom=.06); prism("dark", pill(.55, 28), TOP - .16, TOP, 0, 0)
    z0 = TOP + .26
    edge = pill(.9, 28)
    rail([(x, y, z0) for x, y in edge], closed=True, step=1.05)
    # Brackets under the overhang
    ring = pill(0, 9); ring = ring[:1] + [(-1.35, 1), (.1, 1)] + ring[1:] + [(.1, 4), (-1.35, 4)]
    outer = pill(.86, 9); outer = outer[:1] + [(-1.35, .14), (.1, .14)] + outer[1:] + [(.1, 4.86), (-1.35, 4.86)]
    for (x, y), (u, v) in zip(ring[:-3] + ring[-2:], outer[:-3] + outer[-2:]): beam("steel", (x, y, TOP - 1.15), (u, v, TOP - .04), .07, .13); beam("steel", (x, y, TOP - 1.35), (x, y, TOP - .1), .07)
    # Control room: sill wall, continuous glazing, lintel
    zc = z0 + 2.45
    prism("conc", pill(-.38), z0, z0 + .72); prism("conc", pill(-.38), zc - .5, zc); prism("dark", pill(-.75), z0 + .7, zc - .48)
    g = pill(-.44, 9); face = [(g[0][0] + (g[1][0] - g[0][0]) * i / 5, g[0][1]) for i in range(5)] + g[1:]; face.append((g[-1][0], g[0][1] + (g[-1][1] - g[0][1]) * .5)); face.append(face[0])
    lit = [1, 1, 0, 1, 1, 0, 1, 1, .8, 0, 1, 0, 0, 0, 0, 1, 1]
    for i, (a, c) in enumerate(zip(face, face[1:])):
        z1, z2 = z0 + .72, zc - .5; l = lit[i % len(lit)]
        v = [(*a, z1), (*c, z1), (*c, z2), (*a, z2)]
        poly("glow" if l else "glass", v, [(0, 1, 2, 3)], [.4 * l, .4 * l, l, l] if l else None); beam("steel", (*a, z1), (*a, z2), .07)
        if l and i < 11: m = (Vector(a) + Vector(c)) / 2; n = Vector((c[1] - a[1], a[0] - c[0])).normalized(); LIGHTS.append((Vector((*(m + n * .12), z1 + .7)), Vector((*n, -.5)), 20, 160))
        if l and STATE["hi"] and i % 3 != 1:
            d = Vector((c[1] - a[1], a[0] - c[0])).normalized() * .015
            for k in range(4): z = z2 - .06 - k * .07; beam("steel", (a[0] + d.x, a[1] + d.y, z), (c[0] + d.x, c[1] + d.y, z), .012, .035)
    beam("steel", (*g[0], z0 + .75), (*g[1], z0 + .75), .09, .05)
    prism("conc", pill(-.02), zc, zc + .2, top=.05, bottom=.05); prism("dark", pill(-.3), zc + .2, zc + .24); zr = zc + .24
    with At(-1.9, 1.0 + .06, z0), Tint(plate=C["blue"]): box("plate", -.4, .4, -.02, .05, 0, 2.0)
    # Roof plant
    with At(-1.7, 3.2, zr): ac_unit(1.3, .7, .75)
    with At(-.1, 3.35, zr): ac_unit(1.0, .5, .6)
    cbox("plate", 1.2, 2.0, 2.7, 3.4, zr, zr + .3, .03); beam("steel", (1.25, 2.72, zr + .32), (1.95, 2.72, zr + .32), .05)
    for x, h in ((.75, .5), (.95, .8)): lathe("steel", [(.07, zr), (.07, zr + h), (.13, zr + h + .02), (.13, zr + h + .1), (.03, zr + h + .16)], hi(10, 6), x, 3.4)
    with Tint(steel=C["accent"]): lattice((.35, 2.3, zr), (.35, 2.3, zr + 3.2), .42, .16, hi(8, 5), .035, .02)
    beam("steel", (.35, 2.3, zr + 3.2), (.35, 2.3, zr + 4.4), .035)
    for z, w in ((2.4, .8), (2.8, .6), (3.6, .45)): beam("steel", (.35 - w / 2, 2.3, zr + z), (.35 + w / 2, 2.3, zr + z), .025)
    for x, y in ((-2.3, 1.4), (2.3, 2.5), (-1.6, 3.9)): cable((.35, 2.3, zr + 3.1), (x, y, zr), .05, .01)
    with At(.35, 2.3, zr + 4.4), Tint(glow="#FF3A1A"): poly("glow", [(-.05, -.05, 0), (.05, -.05, 0), (.05, .05, 0), (-.05, .05, 0), (0, 0, .14)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])
    with At(2.0, 1.85, zr, rz=35):
        beam("steel", (0, 0, 0), (0, 0, .75), .08); n = hi(18, 10)
        with At(0, -.08, .95, rx=62), Tint(bright=C["white"]):
            lathe("bright", [(.05, -.02), (.3, .05), (.52, .2), (.55, .25), (.53, .25), (.3, .08), (.04, .02)], n)
            for i in range(3): a = 2 * pi * i / 3; beam("steel", (.5 * cos(a), .5 * sin(a), .22), (0, 0, .58), .015)
            box("steel", -.05, .05, -.05, .05, .55, .66)
    # Lamps around the rail
    for x, y, rz in ((-3.6, .2, 215), (-.65, .1, -90), (1.5 + 2.4 * cos(radians(-50)), 2.5 + 2.4 * sin(radians(-50)), -50), (3.9, 2.5, 0), (-3.6, 4.8, 145)):
        with At(x, y, z0, rz=rz): lamp(2.0, .5, 60, base=False)


# ---- steel circulation --------------------------------------------------------------------------
def walkways():
    # Balcony in front of the wheel
    prism("conc", [(-2.75, -.35), (1.35, -.35), (1.6, -.1), (1.6, 1.02), (-2.75, 1.02)], L2 - .24, L2, top=.04, bottom=.04)
    for x in (-2.4, -.65, 1.1): prism("conc", [(x - .1, -.1), (x + .1, -.1), (x + .1, 1.02), (x - .1, 1.02)], L2 - .5, L2 - .22); prism("conc", [(x - .1, .45), (x + .1, .45), (x + .1, 1.02), (x - .1, 1.02)], L2 - .85, L2 - .5)
    rail([(-2.7, -.28, L2), (1.32, -.28, L2), (1.54, -.06, L2), (1.54, .95, L2)])
    # Steel flight up the front of the upper block to a landing beside the balcony
    n = 15; run = .185
    with At(-6.5, .12, L1): stair_steel(n, run, (L2 - L1) / n, .95, rails=(True, False))
    x0 = -6.5 + n * run
    grating(x0, -2.75, .12, 1.07, L2); rail([(x0, .15, L2), (-2.75, .15, L2)])
    for x in (x0 + .1, -2.95): beam("steel", (x, .2, L1), (x, .2, L2 - .15), .08)
    beam("steel", (x0 + .1, .2, L1 + .2), (-2.95, .2, L2 - .3), .045)
    # Rails on the upper roof and the raised deck
    rail([(x0 - .1, 1.16, L2), (-6.76, 1.16, L2), (-6.76, 4.52, L2), (-3.38, 4.52, L2)])
    rail([(5.5, .07, L1), (3.2, .07, L1)]); rail([(6.95, .4, L1), (6.95, .82, L1)]); rail([(6.95, 2.18, L1), (6.95, 4.5, L1), (3.4, 4.5, L1)])
    # Bridge out to a lookout with a windsock
    rail([(10.3, .95, L1), (10.3, 2.05, L1)]); beam("steel", (10.12, 1.86, L1), (10.12, 1.86, L1 + 2.85), .055)
    grating(7.0, 10.3, .95, 2.05, L1)
    for y in (.95, 2.05):
        rail([(7.0, y, L1), (10.3, y, L1)])
        beam("steel", (7.0, y, L1 - .85), (9.6, y, L1 - .85), .08)
        for i in range(5): x = 7.0 + i * .65; beam("steel", (x, y, L1 - .12), (x + .325, y, L1 - .85), .05); beam("steel", (x + .325, y, L1 - .85), (x + .65, y, L1 - .12), .05)
    for x in (7.3, 8.6): beam("steel", (x, .95, L1 - .85), (x, 2.05, L1 - .85), .05)
    beam("steel", (7.0, 1.5, 1.4), (8.9, 1.5, L1 - .85), .1); box("steel", 6.96, 7.06, 1.2, 1.8, 1.1, 1.7)


# ---- the mechanism ------------------------------------------------------------------------------
@coloured(bright=C["brass"], steel=C["brass_dk"])
def wheel():
    x, y, z = WHEEL; y0, y1 = y - .1, y + .1; T = 18
    annulus("bright", x, z, .98, 1.13, y0, y1, hi(72, 40)); annulus("steel", x, z, 1.03, 1.08, y0 - .025, y1 + .025, hi(72, 36)); annulus("bright", x, z, .44, .52, y0 + .03, y1 - .03, hi(40, 24))
    q = lambda r, a: (x + r * cos(a), z + r * sin(a))
    for i in range(T):
        a = 2 * pi * i / T; d = 2 * pi / T
        prism_y("bright", [q(1.11, a), q(1.27, a + d * .3), q(1.4, a + d * .43), q(1.4, a + d * .55), q(1.24, a + d * .55), q(1.11, a + d * .62)], y0 + .02, y1 - .02)
    for i in range(6):
        a = 2 * pi * i / 6; c, s = cos(a), sin(a); f = lambda r, w: (x + r * c - w * s, z + r * s + w * c)
        prism_y("bright", [f(.2, -.12), f(1.0, -.055), f(1.0, .055), f(.2, .12)], y0 + .04, y1 - .04)
        if STATE["hi"]:
            for r in (.48, 1.055): p = f(r, 0); tube("steel", [(p[0], y0, p[1]), (p[0], y0 - .035, p[1])], .03, 6)
    with At(x, y, z, rx=90): lathe("bright", [(.09, -.3), (.2, -.28), (.24, -.13), (.24, .13), (.2, .26), (.12, .3), (.12, .42), (.05, .44)], hi(28, 12))
    for i in range(12): a = 2 * pi * i / 12; prism_y("steel", [q(.2, a), q(.36, a + .06), q(.36, a + .2), q(.2, a + .3)], y + .22, y + .32)


def turbine():
    """Drives the thrust. Local to its own centre, turning about y."""
    n = 13; k = hi(5, 3)
    for i in range(n):
        a = 2 * pi * i / n; rings = []
        for j in range(k + 1):
            t = j / k; r = .3 + 1.42 * t; pitch = radians(62 - 34 * t); w = .2 + .09 * t; th = .022 - .012 * t; lean = a + .22 * t
            er, et = Vector((cos(lean), 0, sin(lean))), Vector((-sin(lean), 0, cos(lean))); ax = Vector((0, 1, 0)); d = et * cos(pitch) + ax * sin(pitch); m = er.cross(d)
            rings.append([er * r + d * w * p + m * th * q for p, q in ((-1, 0), (0, -1), (1, 0), (0, 1))])
        loft("bright", rings)
    with At(rx=90): lathe("bright", [(.2, -.24), (.33, -.2), (.32, .05), (.24, .26), (.12, .4), (.02, .46)], hi(24, 12))


@coloured(bright=C["steel"], steel="#6A737B")
def anchor():
    x, y, z = WHEEL + Vector((0, 0, 1.77)); cx, cz = WHEEL.x, WHEEL.z; y0, y1 = y - .08, y + .08
    q = lambda r, deg: (cx + r * cos(radians(deg)), cz + r * sin(radians(deg)))
    k = 14; a0, a1 = 42, 138
    top = [q(1.68 - .1 * abs(i / k * 2 - 1), a0 + (a1 - a0) * i / k) for i in range(k + 1)]; low = [q(1.5, a0 + (a1 - a0) * i / k) for i in range(k + 1)]
    prism_y("bright", low[::-1][::-1] and (top[:1] + top[1:] + low[::-1]), y0, y1)
    for s, a in ((1, a0), (-1, a1)): prism_y("bright", [q(1.6, a), q(1.6, a + s * 7), q(1.3, a + s * 5.5), q(1.36, a + s * 1.5)] if s > 0 else [q(1.36, a - 1.5), q(1.3, a - 5.5), q(1.6, a - 7), q(1.6, a)], y0 - .01, y1 + .01)
    prism_y("bright", [(x - .16, z - .16), (x + .16, z - .16), (x + .1, z + .1), (x - .1, z + .1)], y0, y1)
    with At(x, y, z, rx=90): lathe("steel", [(.1, -.14), (.13, -.12), (.13, .12), (.1, .14)], hi(20, 10))
    # Pendulum behind the wheel
    TINT[-1]["bright"] = C["brass"]
    beam("bright", (x, y + .46, z), (x, y + .46, z - 2.55), .045, .02); beam("steel", (x, y, z), (x, y + .5, z), .06)
    with At(x, y + .46, z - 2.68, rx=90): lathe("bright", [(.1, -.09), (.26, -.05), (.3, 0), (.26, .05), (.1, .09)], hi(32, 16))


# ---- crane --------------------------------------------------------------------------------------
@coloured(steel=C["accent"])
def crane():
    x, y, z = MAST
    lattice((x, y, L2 + .28), (x, y, z - .35), .95, .95, 7, .1, .05)
    for a in (-1, 1):
        for b in (-1, 1): beam("steel", (x + a * .47, y + b * .47, L2 + 1.1), (x + a * .72, y + b * .72, L2 + .28), .07)
    box("steel", x - .55, x + .55, y - .55, y + .55, z - .35, z - .22); lathe("steel", [(.5, z - .22), (.5, z - .05), (.42, z - .02)], hi(24, 12), x, y)
    with At(x + .48, y, L2 + .3, rz=90): ladder(0, z - L2 - .8, .4)


def cables():
    """A part of its own, so it can disappear when the buildings it connects are moved apart."""
    x, y, _ = MAST
    cable((x - .2, y - .5, 9.4), (-6.6, -1.5, L1 + 1.1), .35); cable((-2.9, 1.2, 11.9), (x + .45, y - .4, 10.6), .3); cable((-2.9, 1.1, 11.6), (-6.6, -1.55, L1 + 1.1), .9)
    cable((3.0, 2.2, 11.4), (5.2, 3.2, 8.4), .4); cable((3.0, 2.6, 11.2), (6.5, 4.3, 6.1), .7)


@coloured(steel=C["accent"], plate=C["accent"])
def jib():
    """Local to the mast top, pointing along +x. The website turns this node to slew the crane."""
    n = 11; b = .72; h = .85; s = .42
    for y in (-s, s): beam("steel", (-3.1, y, 0), (n * b + .3, y, 0), .085)
    beam("steel", (0, 0, h), (n * b, 0, h * .8), .08); beam("steel", (-3.0, 0, .55), (0, 0, h), .06)
    top = lambda x: (x, 0, h - h * .2 * x / (n * b))
    for i in range(n):
        for y in (-s, s): beam("steel", (i * b, y, 0), top(i * b + b / 2), .038); beam("steel", top(i * b + b / 2), ((i + 1) * b, y, 0), .038)
        if STATE["hi"]: beam("steel", (i * b, -s, 0), ((i + 1) * b, s, 0), .03)
        beam("steel", (i * b, -s, 0), (i * b, s, 0), .04)
    for i in range(5): x = -3 + i * .7; beam("steel", (x, -s, 0), (x, s, 0), .04)
    box("steel", -1.9, 0, -s, s, .03, .05)
    # Tower head and tie rods
    for a in (-.36, .36):
        for y in (-.36, .36): beam("steel", (a, y, 0), (0, 0, 2.5), .075)
    for t in (.35, .65): w = .36 * (1 - t); [beam("steel", p, q, .035) for p, q in (((-w, -w, 2.5 * t), (w, -w, 2.5 * t)), ((w, -w, 2.5 * t), (w, w, 2.5 * t)), ((w, w, 2.5 * t), (-w, w, 2.5 * t)), ((-w, w, 2.5 * t), (-w, -w, 2.5 * t)))]
    for p in ((3.2, 0, .83), (6.6, 0, .74), (-2.9, -s, .05), (-2.9, s, .05)): beam("steel", (0, 0, 2.48), p, .03)
    for i in range(3): cbox("conc", -3.05 + i * .42, -2.68 + i * .42, -.5, .5, -.95, .3, .03)
    cbox("plate", -1.6, -.75, -.32, .32, .05, .65, .03)
    # Cab
    with At(.62, -.82, -.55):
        cbox("plate", -.42, .42, -.42, .38, 0, .5, .03); box("plate", -.44, .44, -.44, .4, 1.25, 1.33)
        for x in (-.4, .4):
            for y in (-.4, .36): beam("steel", (x, y, .5), (x, y, 1.25), .05)
        poly("glow", [(-.38, -.39, .5), (.38, -.39, .5), (.38, -.39, 1.25), (-.38, -.39, 1.25)], [(0, 1, 2, 3)], [.35, .35, .9, .9])
        poly("glow", [(.39, -.38, .5), (.39, .34, .5), (.39, .34, 1.25), (.39, -.38, 1.25)], [(0, 1, 2, 3)], [.35, .35, .9, .9]); poly("glass", [(-.39, .34, .5), (-.39, -.38, .5), (-.39, -.38, 1.25), (-.39, .34, 1.25)], [(0, 1, 2, 3)])
    LIGHTS.append((MS[-1] @ Vector((.62, -1.4, .3)), MS[-1].to_3x3() @ Vector((0, -1, -.6)), 20, 160))
    with At(n * b + .25, 0, .1), Tint(glow="#FF3A1A"): poly("glow", [(-.05, -.05, 0), (.05, -.05, 0), (.05, .05, 0), (-.05, .05, 0), (0, 0, .14)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])
    # Trolley
    box("steel", 5.55, 6.25, -.36, .36, -.16, -.06)
    for x in (5.65, 6.15):
        for y in (-s, s): lathe_y = At(x, y, -.1, rx=90)


def load():
    """Hangs from the trolley. Its origin is the suspension point, so it can swing."""
    for x in (-.12, .12): beam("steel", (x, 0, 0), (x, 0, -4.1), .02)
    with Tint(steel=C["yellow"]): box("steel", -.2, .2, -.09, .09, -4.45, -4.05)
    lathe("steel", [(.05, -4.75), (.09, -4.68), (.09, -4.5), (.05, -4.44)], hi(10, 6))
    z = -6.0
    for x in (-.46, .46):
        for y in (-.85, .85): beam("steel", (0, 0, -4.7), (x, y, z), .02); box("steel", x - .05, x + .05, y - .05, y + .05, z - .02, z + .06)
    # A bundle of steel sections
    for row, xs in ((0, (-.36, -.12, .12, .36)), (1, (-.24, 0, .24))):
        for i, x in enumerate(xs):
            zz = z - .08 - (1 - row) * .24; L = 1.75 - .12 * ((i + row) % 3)
            with Tint(steel=("#8E979E", "#A65A33", "#7C868E")[(i + row) % 3]):
                for q in (-.095, .095): box("steel", x - .1, x + .1, -L, L, zz + q - .012, zz + q + .012)
                box("steel", x - .012, x + .012, -L, L, zz - .09, zz + .09)
    for y in (-.85, .85):
        with Tint(steel=C["yellow"]): box("steel", -.5, .5, y - .04, y + .04, z + .03, z + .06); box("steel", -.5, -.47, y - .04, y + .04, z - .45, z + .03); box("steel", .47, .5, y - .04, y + .04, z - .45, z + .03)


def windsock():
    """At the end of the bridge. Shows the wind going from the front of the tower to the back."""
    n = hi(12, 7); m = 5
    for i in range(m):
        rings = []
        for t in (i / m, (i + 1) / m): r = .24 - .11 * t; rings.append([(r * cos(-2 * pi * k / n), 1.45 * t, -.16 * t * t + r * sin(-2 * pi * k / n)) for k in range(n)])
        with Tint(extra=C["accent"] if i % 2 == 0 else C["white"]): loft("extra", rings)


def drifting():
    with Group("drift"):
        rng = random.Random(11)
        for x, y, z, s in ((-2.2, -1.4, -1.0, 1), (1.6, -2.2, -.4, .5), (3.6, -.6, .4, 1), (-4.4, -2.0, 1.2, .5), (.3, .6, -2.6, .5), (5.6, 1.0, 1.6, .5)):
            with At(x, y, z, rz=rng.uniform(-14, 14), rx=rng.uniform(-9, 9)): cbox("rock", -s / 2, s / 2, -s / 2, s / 2, -s / 2, s / 2 + .5 * (s > .6), .04, bottom=True)


def props():
    put = lambda x, y, z=0, rz=0: At(x, y, z, rz=rz)
    for x, y, z, r, s, h in ((-6.2, -2.55, 0, 6, .85, .85), (-6.25, -2.5, .85, -14, .55, .5), (-5.3, -2.9, 0, 20, .6, .55), (4.9, 1.2, 0, 8, .9, .9), (4.95, 1.25, .9, -10, .6, .55), (5.9, 1.5, 0, 30, .7, .6), (3.9, 1.1, L1, 12, .6, .6)):
        with put(x, y, z, r):
            if s in (.55, .7):
                with Tint(plate=C["blue"], steel=C["navy"]): crate(s, h)
            else: crate(s, h)
    for x, y, c in ((-3.95, -2.05, "yellow"), (-3.35, -2.45, "red"), (5.1, 3.3, "blue"), (5.75, 3.4, "yellow")):
        with put(x, y), Tint(plate=C[c]): barrel()
    with put(2.35, -4.3, 0, 24): spool()
    with put(-4.45, -3.75, 0, 12), Tint(dark=C["wood_dk"], plate=C["wood"]):
        for y in (-.35, 0, .35): box("dark", -.6, .6, y - .05, y + .05, 0, .1)
        for i in range(5): box("plate", -.6 + i * .25, -.6 + i * .25 + .2, -.45, .45, .1, .13)
        for i in range(3): beam("bright", (-.5, -.3 + i * .12, .19), (.5, -.3 + i * .12, .19), .1)
        for i in range(2): beam("bright", (-.45, -.24 + i * .12, .29), (.55, -.24 + i * .12, .29), .1)
    # Lamps on the plaza
    for x, y, rz in ((-3.1, -4.45, 60), (3.05, -4.5, 120), (6.6, -4.4, 150)):
        with put(x, y, 0, rz): lamp(3.3, .8, 210)
    # Plant and services on the buildings
    with put(-4.0, 4.1, L2, 90): ac_unit()
    with At(-2.75, .1, 1.6, rz=90): louver(.9, .8, 6)
    with At(7.0 - .3, 2.75, 5.0, rz=90): ac_unit(.8, .38, .6)
    TINT.append({"steel": C["copper"]})
    pipe([(-2.62, -1.95, .1), (-2.62, -1.95, 3.0), (-2.62, -1.95, 3.9), (-2.62, 1.0, 3.9), (-2.62, 1.0, 6.2)], .055)
    TINT.pop(); pipe([(-7.12, -.9, .1), (-7.12, -.9, 3.2)], .06); pipe([(6.82, 2.9, L1), (6.82, 2.9, 5.0)], .04)
    with At(-7.14 + .14, 3.9, 1.0, rz=-90): louver(.8, 1.2, 8)
    with At(-7.0, 2.0, .1, rz=-90): ac_unit()
    for x, y in ((1.0, -3.55), (.75, -2.7), (3.0, -3.75)):
        with put(x, y), Tint(paint=C["accent"]): lathe("paint", [(.13, .03), (.1, .14), (.075, .28), (.035, .46), (.015, .48)], 10); box("dark", -.17, .17, -.17, .17, 0, .035)
    # Water tank on the cabin
    with put(5.35, 3.35, 6.08), Tint(plate="#C9CCCE"):
        for i in range(4): a = pi / 4 + pi / 2 * i; beam("steel", (.62 * cos(a), .62 * sin(a), 0), (.55 * cos(a), .55 * sin(a), .75), .07)
        for i in range(4): a, c = pi / 4 + pi / 2 * i, pi / 4 + pi / 2 * (i + 1); beam("steel", (.62 * cos(a), .62 * sin(a), .08), (.56 * cos(c), .56 * sin(c), .68), .03)
        lathe("plate", [(.72, .72), (.78, .76), (.78, 1.3), (.8, 1.32), (.8, 1.38), (.78, 1.4), (.78, 1.95), (.8, 1.97), (.8, 2.03), (.4, 2.3), (.14, 2.36), (.14, 2.44), (.03, 2.46)], 24)
        with At(0, -.8, .1): ladder(0, 2.0, .36)
        pipe([(.5, .3, .75), (.5, .3, .2), (1.1, .3, .2), (1.1, .3, -.1)], .045)
    # Bench and a low barrier by the entrance
    with put(1.6, .1, 0, 0): box("conc", -.6, .6, -.2, .2, .36, .44); box("conc", -.5, -.38, -.18, .18, 0, .36); box("conc", .38, .5, -.18, .18, 0, .36)
    for x, rz in ((-2.35, 8), (-3.3, -5)):
        with put(x, -3.0, 0, rz): prism_y("conc", [(-.42, 0), (.42, 0), (.42, .1), (.42, .72), (-.42, .72), (-.42, .1)], -.1, .1); box("conc", -.46, .46, -.2, .2, 0, .1)


def figures():
    with Group("figure"):
        with At(rz=40): figure()
    for g, r in (("echo_a", 60), ("echo_b", 25)):
        with Group(g):
            with At(rz=r): figure("echo")


def life():
    """Plants and washing. Vertex kinds only: adding to this never invalidates the baked atlases."""
    rng = random.Random(21)
    for x in (-1.95, .55):
        with At(x, -.33, L2 + .62): planter(rng, 1.0)
    for deg, z in ((-28, 4.15), (-12, 8.9), (24, 4.9)):
        with on_drum(deg, z, .4):
            with At(0, 0, -.36): planter(rng, 1.15, .2, .18, 16, .3, .3)
    with At(6.05, 2.32, L1 + .66): planter(rng, .95, .2, .18, 14, .2, .2)
    for deg in (-62, -20):
        a = radians(deg)
        with At(1.5 + 2.44 * cos(a), 2.5 + 2.44 * sin(a), TOP + .9, rz=deg + 90): planter(rng, .9, .2, .18, 14, .25, .2)
    with At(-4.6, -1.8, L1 - .02): foliage(rng, .3, 1.85, -.05, .05, 0, 46, .1, .85)
    with At(-6.4, 1.05, L2 - .02): foliage(rng, -.4, .5, -.05, .05, 0, 26, .09, .7)
    with At(7.02, 3.6, L1 - .05): foliage(rng, -.05, .06, -.7, .7, 0, 40, .1, 1.1)
    # Washing line between the drum and the tank
    a, c = Vector((2.95, 1.9, 7.35)), Vector((4.85, 2.95, 7.2)); cable(a, c, .12, .012); d = (c - a).normalized()
    for t, w, h, col in ((.14, .34, .5, "accent"), (.36, .3, .42, "cream"), (.56, .38, .55, "denim"), (.8, .3, .4, "blue")):
        p = a.lerp(c, t) - Vector((0, 0, .12 * 4 * t * (1 - t))); q = d * w / 2; n = Vector((-d.y, d.x, 0)) * .012
        with Tint(extra=C.get(col)): loft("extra", [[p - q - n - Vector((0, 0, h)), p + q - n - Vector((0, 0, h)), p + q + n - Vector((0, 0, h)), p - q + n - Vector((0, 0, h))], [p - q - n, p + q - n, p + q + n, p - q + n]])


# ---- assembly -----------------------------------------------------------------------------------
KINDS = ATLAS + VERTEX + ("glow", "figure", "echo")


def material(kind):
    name = "W_" + kind; m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name); m.use_nodes = True
        v = lin(DEFAULT[kind]); m.diffuse_color = (*v, 1)
        p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); p.inputs["Base Color"].default_value = (*v, 1); p.inputs["Roughness"].default_value = .8
        if kind == "glow": p.inputs["Emission Color"].default_value = (1, 1, 1, 1); p.inputs["Emission Strength"].default_value = 4
    return m


def drop_hidden(b, tree, m):
    """Remove faces that lie entirely inside another solid. They would waste texture space."""
    dead = []; rng = random.Random(1); rot = m.to_3x3()
    for f in b.faces:
        vs = [v.co for v in f.verts]; n = (rot @ f.normal).normalized(); c = f.calc_center_median(); pts = [c] + [c.lerp(v, .9) for v in vs]
        if f.calc_area() > .15:
            for _ in range(min(60, int(f.calc_area() * 12))):
                i = rng.randrange(1, len(vs) - 1); r1, r2 = sorted((rng.random(), rng.random())); pts.append(vs[0] * r1 + vs[i] * (r2 - r1) + vs[i + 1] * (1 - r2))
        for q in pts:
            o = m @ q + n * .012; hit, hn, _, _ = tree.ray_cast(o, (n + Vector((.013, .021, .017))).normalized())
            if hit is None or hn.dot(n) <= 0: break
        else: dead.append(f)
    bmesh.ops.delete(b, geom=dead, context="FACES")
    return len(dead)


def build(hi=True, scene=None, keep_hidden=False):
    """keep_hidden leaves faces inside other solids in place; the bake uses it to look colours up."""
    scene = scene or bpy.context.scene
    old = bpy.data.collections.get(COLLECTION)
    if old:
        for o in list(old.all_objects): bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
    reset(hi)
    world_lib.VERTEX = VERTEX
    for g, f in (("base", base), ("structure", structure), ("tower", tower), ("crown", crown), ("walkways", walkways), ("crane", crane), ("props", props), ("cables", cables), ("greens", life)):
        with Group(g): f()
    mast = Matrix.Translation(MAST) @ Matrix.Rotation(radians(SLEW), 4, "Z"); frame = {}
    for g, f in (("wheel", wheel), ("anchor", anchor)):
        with Group(g): f()
    with Group("jib"):
        MS.append(mast); n = len(LIGHTS); jib(); MS.pop()
    with Group("load"): load()
    with Group("turbine"): turbine()
    with Group("windsock"): windsock()
    drifting(); figures()
    # wheel and anchor were drawn in world space, jib in world space through `mast`; bring all to local space
    for (g, k), b in B.items():
        if g in ("wheel", "anchor"): b.transform(Matrix.Diagonal((MECH, 1, MECH, 1)) @ Matrix.Translation(-(WHEEL + Vector((0, 0, 1.77 * (g == "anchor"))))))
        if g == "jib": b.transform(mast.inverted())
    world = {g: Matrix.Translation(ORIGIN[g]) for g in ORIGIN}; world["jib"] = mast; world["load"] = mast @ Matrix.Translation(ORIGIN["load"])
    col = bpy.data.collections.new(COLLECTION); scene.collection.children.link(col)
    # Hidden face removal against everything except glow and glass
    verts, faces = [], []
    for (g, k), b in B.items():
        if k in ("glow", "glass", "figure", "echo", "extra", "paint"): continue
        m = world.get(g, Matrix()); base_i = len(verts); b.verts.index_update(); verts += [m @ v.co for v in b.verts]; faces += [[base_i + v.index for v in f.verts] for f in b.faces]
    tree = BVHTree.FromPolygons(verts, faces); removed = 0
    for (g, k), b in B.items():
        if k in ATLAS and k != "paint" and not keep_hidden: b.normal_update(); removed += drop_hidden(b, tree, world.get(g, Matrix()))
    # One object per group and pipeline: atlas, metal, glow
    out = {}
    for (g, k), b in sorted(B.items(), key=lambda i: i[0]):
        kind = "atlas" if k in ATLAS else k if k in ("glow", "figure", "echo") else "metal"
        me, slots = out.setdefault((g, kind), (bmesh.new(), []))
        if not slots: me.verts.layers.float.new("lum"); me.verts.layers.float_color.new("tint")
        slots.append(k); i = len(slots) - 1; tmp = bpy.data.meshes.new("tmp"); b.to_mesh(tmp); start = len(me.faces); me.from_mesh(tmp); bpy.data.meshes.remove(tmp); me.faces.ensure_lookup_table()
        for f in me.faces[start:]: f.material_index = i; f.smooth = True
    objs = {}
    for (g, kind), (b, slots) in out.items():
        me = bpy.data.meshes.new(f"{g}_{kind}"); b.to_mesh(me); b.free(); me.set_sharp_from_angle(angle=radians(38))
        for s in slots: me.materials.append(material(s))
        o = bpy.data.objects.new(me.name, me); col.objects.link(o); objs.setdefault(g, []).append(o); o["group"] = g; o["kind"] = kind
        o.matrix_world = world.get(g, Matrix())
        at = me.attributes.new("local", "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", [c for v in me.vertices for c in v.co])
    tris = {}
    for o in col.objects: o.data.calc_loop_triangles(); tris[o["kind"]] = tris.get(o["kind"], 0) + len(o.data.loop_triangles)
    area = sum(p.area for o in col.objects if o["kind"] == "atlas" for p in o.data.polygons)
    scene["lights"] = [c for p, d, w, a in LIGHTS for c in (*p, *d, w, a)]
    print("tris", tris, "total", sum(tris.values()), "| objects", len(col.objects), "| hidden faces removed", removed, "| atlas area m2", round(area), "| lights", len(LIGHTS))
    return col
