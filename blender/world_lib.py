"""Small modelling kit used by build_world.py.

Every primitive writes into a bmesh chosen by the current group and a surface kind, through a
matrix stack. All primitives are closed and wound outwards, so normals never need recalculating.

Surface kinds
  atlas   conc floor dark plate paint check rock   -> unique UVs, light baked to a texture
  vertex  steel bright glass extra figure echo     -> light baked to vertex colours
  glow                                             -> unlit; vertex attribute "lum" is brightness
  _body _cut                                       -> scratch, consumed by carve()
"""
import bpy, bmesh, math
from math import sin, cos, pi, radians
from mathutils import Matrix, Vector

ATLAS = ("conc", "floor", "dark", "plate", "paint", "check", "rock")
VERTEX = ("steel", "bright", "glass", "extra")


def lin(h):
    """sRGB hex to linear RGB."""
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v)


# One vivid accent, royal blue opposite it, brass for the mechanism, and natural colours for everything else
C = dict(accent="#FF5A1F", blue="#1C4FCB", navy="#1B2A5C", cream="#D8CFBC", brass="#D9A03C", brass_dk="#8A5F24", copper="#B8683A", wood="#B07F4C", wood_dk="#7A5232",
         red="#B23A26", yellow="#E9A71F", rail="#8D959B", white="#DADCD8", graphite="#2B3036", steel="#CBD0D4", denim="#2F4566", skin="#B87C57", hair="#1B1412", boot="#3A2A20",
         leaf1="#5E8A34", leaf2="#8AAB3F", leaf3="#3F6B2C", screen="#9CC4FF", terracotta="#A8583A", echo="#B9D2FF")
DEFAULT = dict(conc="#B3ADA2", floor="#8E9092", dark="#2C3036", plate="#55606A", paint="#E9E4D8", check="#1445B8", rock="#626670", steel="#39424B", bright="#C2C6C9", glass="#101C24",
               glow="#FFC27A", extra=C["leaf1"], figure=C["white"], echo=C["echo"])
TINT = [{}]     # stack of {kind: hex or (hex, pattern)}; pattern 1 = awning stripes


class Tint:
    """Colour everything of the given kinds inside the block: with Tint(plate=C["blue"]): ..."""
    def __init__(self, **kinds): self.k = kinds
    def __enter__(self): TINT.append({**TINT[-1], **self.k})
    def __exit__(self, *_): TINT.pop()


def tint_of(kind):
    t = TINT[-1].get(kind) or DEFAULT.get(kind, "#FFFFFF")
    return (*lin(t[0]), t[1]) if isinstance(t, tuple) else (*lin(t), 0)

B = {}          # (group, kind) -> bmesh
LIGHTS = []     # practical lights for the bake: (world position, direction, watts, cone degrees)
MS = [Matrix()]
STATE = {"group": "base", "hi": True}


def reset(hi=True):
    for b in B.values():
        b.free()
    B.clear()
    LIGHTS.clear()
    MS[:] = [Matrix()]; TINT[:] = [{}]
    STATE.update(group="base", hi=hi)


def hi(a, b):
    """Detail switch. Only for vertex and glow kinds: atlas geometry is shared by both versions."""
    return a if STATE["hi"] else b


class Group:
    def __init__(self, name): self.name = name
    def __enter__(self): self.old, STATE["group"] = STATE["group"], self.name
    def __exit__(self, *_): STATE["group"] = self.old


class At:
    def __init__(self, x=0, y=0, z=0, rz=0, rx=0, ry=0):
        self.m = (Matrix.Translation((x, y, z)) @ Matrix.Rotation(radians(rz), 4, "Z")
                  @ Matrix.Rotation(radians(rx), 4, "X") @ Matrix.Rotation(radians(ry), 4, "Y"))
    def __enter__(self): MS.append(MS[-1] @ self.m)
    def __exit__(self, *_): MS.pop()


def bm(kind):
    key = (STATE["group"], kind)
    if key not in B:
        b = bmesh.new()
        b.verts.layers.float.new("lum"); b.verts.layers.float_color.new("tint")
        B[key] = b
    return B[key]


def poly(kind, verts, faces, lum=None):
    b = bm(kind); m = MS[-1]; layer = b.verts.layers.float["lum"]; paint = b.verts.layers.float_color["tint"]; colour = tint_of(kind)
    vs = [b.verts.new(m @ Vector(v)) for v in verts]
    for i, v in enumerate(vs):
        v[layer] = 1.0 if lum is None else lum[i]
        v[paint] = colour
    for f in faces:
        b.faces.new([vs[i] for i in f])


def loft(kind, rings, cap0=True, cap1=True, lum=None):
    n = len(rings[0]); verts = [p for r in rings for p in r]; faces = []
    for k in range(len(rings) - 1):
        a, c = k * n, (k + 1) * n
        faces += [(a + i, a + (i + 1) % n, c + (i + 1) % n, c + i) for i in range(n)]
    if cap0: faces.append(tuple(range(n))[::-1])
    if cap1: faces.append(tuple(range(len(verts) - n, len(verts))))
    poly(kind, verts, faces, lum)


# ---- solids -------------------------------------------------------------------------------------
def box(kind, x0, x1, y0, y1, z0, z1, fade=None):
    lum = None if fade is None else [fade] * 4 + [1.0] * 4
    loft(kind, [[(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)] for z in (z0, z1)], lum=lum)


def offset(pts, d):
    """Grow (d > 0) or shrink a counter-clockwise polygon."""
    out = []; n = len(pts)
    for i in range(n):
        p, q, r = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        a, c = (q - p).normalized(), (r - q).normalized()
        n1, n2 = Vector((a.y, -a.x)), Vector((c.y, -c.x))
        out.append(tuple(q + (n1 + n2) * (d / max(.2, 1 + n1.dot(n2)))))
    return out


def prism(kind, pts, z0, z1, top=0, bottom=0):
    rings = []
    if bottom: rings.append([(x, y, z0) for x, y in offset(pts, -bottom)])
    rings += [[(x, y, z0 + bottom) for x, y in pts], [(x, y, z1 - top) for x, y in pts]]
    if top: rings.append([(x, y, z1) for x, y in offset(pts, -top)])
    loft(kind, rings)


def cbox(kind, x0, x1, y0, y1, z0, z1, c=.04, bottom=False):
    """Box with chamfered uprights and top."""
    prism(kind, [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)],
          z0, z1, top=c, bottom=c if bottom else 0)


def prism_y(kind, pts, y0, y1):
    """Polygon in x,z (counter-clockwise from the front) extruded along y."""
    loft(kind, [[(x, y, z) for x, z in pts] for y in (y1, y0)])


def lathe(kind, profile, n=16, x=0, y=0):
    """Profile of (radius, z) from bottom to top. Radii must be above zero."""
    loft(kind, [[(x + r * cos(2 * pi * i / n), y + r * sin(2 * pi * i / n), z) for i in range(n)] for r, z in profile])


def annulus(kind, cx, cz, r0, r1, y0, y1, n=48, a0=0, a1=2 * pi, lum=None):
    p = lambda r, a, y: (cx + r * cos(a), y, cz + r * sin(a))
    whole = abs(a1 - a0 - 2 * pi) < 1e-6; m = n if whole else n + 1
    verts = [p(r, a0 + (a1 - a0) * i / n, y) for i in range(m) for r, y in ((r0, y0), (r1, y0), (r1, y1), (r0, y1))]
    faces = []
    for i in range(n):
        a, c = i * 4, ((i + 1) % m) * 4
        faces += [(a, a + 1, c + 1, c), (a + 1, a + 2, c + 2, c + 1), (a + 2, a + 3, c + 3, c + 2), (a + 3, a, c, c + 3)]
    if not whole: faces += [(3, 2, 1, 0), tuple(range(n * 4, n * 4 + 4))]
    poly(kind, verts, faces, None if lum is None else [lum] * len(verts))


def coloured(**kinds):
    """Default colours for a piece of equipment. An outer Tint for the same kind wins."""
    def wrap(f):
        def g(*a, **k):
            with Tint(**{key: v for key, v in kinds.items() if key not in TINT[-1]}): return f(*a, **k)
        return g
    return wrap


# ---- linear members -----------------------------------------------------------------------------
def _frame(t, up=(0, 0, 1)):
    up = Vector(up)
    if abs(t.dot(up)) > .98: up = Vector((0, 1, 0))
    u = up.cross(t).normalized()
    return u, t.cross(u)


def beam(kind, a, c, w, h=None, up=(0, 0, 1)):
    a, c = Vector(a), Vector(c); h = h or w; u, v = _frame((c - a).normalized(), up)
    loft(kind, [[p + u * sx * w / 2 + v * sy * h / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (a, c)])


def tube(kind, pts, r, n=8):
    P = [Vector(p) for p in pts]; rings = []; u = None
    for i, p in enumerate(P):
        t = ((P[i + 1] - p).normalized() if i < len(P) - 1 else Vector()) + ((p - P[i - 1]).normalized() if i else Vector())
        t.normalize()
        if u is None: u, _ = _frame(t)
        u = (u - t * u.dot(t)).normalized(); v = t.cross(u)
        rings.append([p + u * r * cos(2 * pi * k / n) + v * r * sin(2 * pi * k / n) for k in range(n)])
    loft(kind, rings)


def fillet(pts, rad, seg=4):
    P = [Vector(p) for p in pts]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        d = min(rad, (b - a).length * .49, (c - b).length * .49)
        s, e = b + (a - b).normalized() * d, b + (c - b).normalized() * d
        for i in range(seg + 1):
            t = i / seg
            out.append(s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t)
    return out + [P[-1]]


def pipe(pts, r=.05, kind="steel", clamps=True):
    path = fillet(pts, r * 4, hi(4, 2)); tube(kind, path, r, hi(10, 5))
    if clamps and STATE["hi"]:
        for a, c in zip(pts, pts[1:]):
            a, c = Vector(a), Vector(c); L = (c - a).length
            for i in range(1, int(L / 1.1) + 1):
                p = a.lerp(c, i * 1.1 / L); d = (c - a).normalized() * .03
                if (c - p).length > r * 5: tube(kind, [p - d, p + d], r * 1.45, 10)


@coloured(steel="#15181B")
def cable(a, c, sag=.5, r=.014):
    a, c = Vector(a), Vector(c); n = hi(12, 6)
    tube("steel", [a.lerp(c, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, 3)


@coloured(steel=C["rail"])
def rail(pts, h=1.05, step=1.15, closed=False, toe=True, mid=2):
    P = [Vector(p) for p in pts]
    if closed: P.append(P[0].copy())
    runs = [[P[0]]]
    for i in range(1, len(P)):
        runs[-1].append(P[i])
        if i < len(P) - 1 and (P[i] - P[i - 1]).normalized().dot((P[i + 1] - P[i]).normalized()) < .8: runs.append([P[i]])
    n = hi(8, 4); mid = hi(mid, 1); up = Vector((0, 0, 1))
    for k, r in enumerate(runs):
        lens = [(c - a).length for a, c in zip(r, r[1:])]; L = sum(lens); m = max(1, round(L / step))
        for j in range(m + 1):
            if j == m and (closed or k < len(runs) - 1): continue
            d = L * j / m; q = r[-1]
            for a, c, l in zip(r, r[1:], lens):
                if d <= l + 1e-6: q = a.lerp(c, min(1, d / l)); break
                d -= l
            beam("steel", q, q + up * h, .045)
            if STATE["hi"]: box("steel", q.x - .07, q.x + .07, q.y - .07, q.y + .07, q.z, q.z + .02)
        for a, c in zip(r, r[1:]):
            tube("steel", [a + up * h, c + up * h], .032, n)
            for i in range(mid): tube("steel", [a + up * h * (i + 1) / (mid + 1), c + up * h * (i + 1) / (mid + 1)], .016, hi(5, 3))
            if toe: beam("steel", a + up * .07, c + up * .07, .015, .12)


def lattice(a, c, s0, s1, bays, chord=.075, web=.04):
    """Square lattice mast from a to c, section s0 at the start and s1 at the end."""
    a, c = Vector(a), Vector(c); u, v = _frame((c - a).normalized(), (0, 1, 0))
    def corner(t, k):
        s = (s0 + (s1 - s0) * t) / 2; sx, sy = ((-1, -1), (1, -1), (1, 1), (-1, 1))[k % 4]
        return a.lerp(c, t) + u * s * sx + v * s * sy
    for k in range(4): beam("steel", corner(0, k), corner(1, k), chord)
    for i in range(bays):
        t0, t1 = i / bays, (i + 1) / bays
        for k in range(4):
            beam("steel", corner(t0, k + i % 2), corner(t1, k + 1 - i % 2), web)
            if STATE["hi"]: beam("steel", corner(t1, k), corner(t1, k + 1), web)


# ---- openings -----------------------------------------------------------------------------------
# Wall-local frame: x along the wall, z up, the wall face at y = 0 and the outside at y < 0.
def carve(kind):
    """Subtract the group's _cut solids from its _body and store the result as `kind`."""
    g = STATE["group"]; objs = []
    for part in ("_body", "_cut"):
        b = B.pop((g, part)); me = bpy.data.meshes.new(part); b.to_mesh(me); b.free()
        o = bpy.data.objects.new(part, me); bpy.context.scene.collection.objects.link(o); objs.append(o)
    m = objs[0].modifiers.new("cut", "BOOLEAN"); m.operation = "DIFFERENCE"; m.object = objs[1]; m.solver = "EXACT"; m.use_self = True
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(objs[0].evaluated_get(dg)); me.materials.clear()
    b = bm(kind); n = len(b.verts); b.from_mesh(me); bpy.data.meshes.remove(me); b.verts.ensure_lookup_table(); paint = b.verts.layers.float_color["tint"]; colour = tint_of(kind)
    for v in b.verts[n:]: v[paint] = colour
    for o in objs:
        d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)


def pane(x0, x1, z0, z1, y, lit):
    v = [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]
    if lit: poly("glow", v, [(0, 1, 2, 3)], [lit * .38, lit * .38, lit, lit])
    else: poly("glass", v, [(0, 1, 2, 3)])


def window(w, h, nx=2, nz=1, lit=1.0, rec=.22, cut=True, blind=0, sill=True, lights=True):
    if cut: box("_cut", -w / 2, w / 2, -.5, rec, 0, h)
    f = .055; y0, y1 = rec - .13, rec - .01
    for x in (-w / 2, w / 2 - f): box("steel", x, x + f, y0, y1, 0, h)
    for z in (0, h - f): box("steel", -w / 2 + f, w / 2 - f, y0, y1, z, z + f)
    for i in range(1, nx): x = -w / 2 + w * i / nx; box("steel", x - .02, x + .02, y0 + .03, y1, f, h - f)
    for i in range(1, nz): z = h * i / nz; box("steel", -w / 2 + f, w / 2 - f, y0 + .03, y1, z - .02, z + .02)
    pane(-w / 2 + .01, w / 2 - .01, .01, h - .01, rec - .03, lit)
    if blind:
        n = hi(int(blind * h / .07), 1)
        for i in range(n):
            z = h - f - (i + 1) * blind * (h - 2 * f) / n
            box("steel", -w / 2 + f, w / 2 - f, rec - .06, rec - .04, z + .008, z + blind * (h - 2 * f) / n)
    if sill: box("conc", -w / 2 - .06, w / 2 + .06, -.07, rec - .02, -.07, 0)
    if lit and lights: LIGHTS.append((MS[-1] @ Vector((0, -.12, h * .55)), MS[-1].to_3x3() @ Vector((0, -1, -.35)), 26 * w * h * lit, 150))


@coloured(plate=C["blue"])
def awning(w, d=.55, drop=.28, z=0):
    """Sloping canopy whose back edge sits on the wall at height z."""
    loft("plate", [[(-w / 2, -d, z - drop + t), (w / 2, -d, z - drop + t), (w / 2, 0, z + t), (-w / 2, 0, z + t)] for t in (0, .045)])
    for x in (-w / 2 + .06, w / 2 - .06): beam("steel", (x, 0, z - drop - .12), (x, -d + .08, z - drop + .03), .025)


def louver(w, h, n=7, depth=.09):
    box("dark", -w / 2, w / 2, -.02, 0, 0, h); f = .05
    for x in (-w / 2, w / 2 - f): box("steel", x, x + f, -depth, 0, 0, h)
    for z in (0, h - f): box("steel", -w / 2, w / 2, -depth, 0, z, z + f)
    m = hi(n, n // 2)
    for i in range(m):
        z = f + (h - 2 * f) * (i + .5) / m; beam("steel", (-w / 2 + f, -depth / 2, z), (w / 2 - f, -depth / 2, z), .1, .012, up=(0, .75, .65))


@coloured(plate=C["blue"], bright=C["brass"])
def door(w=.95, h=2.1, rec=.25, cut=True, lit=.9):
    if cut: box("_cut", -w / 2, w / 2, -.5, rec, 0, h)
    box("plate", -w / 2 + .05, w / 2 - .05, rec - .08, rec - .02, 0, h - .05)
    for x in (-w / 2, w / 2 - .05): box("steel", x, x + .05, rec - .16, rec - .01, 0, h)
    box("steel", -w / 2, w / 2, rec - .16, rec - .01, h - .05, h)
    for z0, z1 in ((.15, .95), (1.1, h - .2)): box("plate", -w / 2 + .15, w / 2 - .15, rec - .1, rec - .08, z0, z1)
    box("bright", w / 2 - .2, w / 2 - .14, rec - .16, rec - .1, .98, 1.08)
    if lit:
        box("steel", -.22, .22, -.2, 0, h + .2, h + .3); poly("glow", [(-.19, -.03, h + .195), (.19, -.03, h + .195), (.19, -.18, h + .195), (-.19, -.18, h + .195)], [(0, 1, 2, 3)])
        LIGHTS.append((MS[-1] @ Vector((0, -.16, h + .15)), MS[-1].to_3x3() @ Vector((0, -.3, -1)), 38 * lit, 130))


# ---- circulation --------------------------------------------------------------------------------
# Stairs run along local +x with their width along +y, starting at z = 0.
def stair_concrete(n, run, rise, w, thick=.28):
    L, H = n * run, n * rise; pts = [(0, 0), (thick, 0), (L, H - thick), (L, H)]
    for i in range(n - 1, -1, -1): pts += [(i * run, (i + 1) * rise)] + ([(i * run, i * rise)] if i else [])
    prism_y("conc", pts, 0, w)


def stair_steel(n, run, rise, w, rails=(True, True)):
    L, H = n * run, n * rise
    for y in (.03, w - .03): beam("steel", (0, y, .02), (L, y, H - .02), .04, .24)
    for i in range(n): box("steel", i * run - .02, (i + 1) * run + .02, .05, w - .05, (i + 1) * rise - .035, (i + 1) * rise)
    for on, y in zip(rails, (.03, w - .03)):
        if on: rail([(0, y, .05), (L, y, H + .05)], h=1.0, toe=False)


def grating(x0, x1, y0, y1, z):
    """Walkway floor with its top at z."""
    for y in (y0, y1): beam("steel", (x0, y, z - .09), (x1, y, z - .09), .05, .18)
    m = max(1, round((x1 - x0) / 1.0))
    for i in range(m + 1): x = x0 + (x1 - x0) * i / m; beam("steel", (x, y0, z - .08), (x, y1, z - .08), .05, .12)
    if STATE["hi"]:
        k = int((x1 - x0) / .11)
        for i in range(k): x = x0 + (x1 - x0) * (i + .5) / k; box("steel", x - .02, x + .02, y0, y1, z - .035, z)
        for y in (y0 + (y1 - y0) / 3, y0 + (y1 - y0) * 2 / 3): box("steel", x0, x1, y - .012, y + .012, z - .03, z - .004)
    else: box("steel", x0, x1, y0, y1, z - .035, z)


@coloured(steel=C["rail"])
def ladder(z0, z1, w=.45, cage=False):
    for x in (-w / 2, w / 2): beam("steel", (x, -.14, z0), (x, -.14, z1), .045)
    n = hi(int((z1 - z0) / .3), int((z1 - z0) / .6))
    for i in range(n): z = z0 + (z1 - z0) * (i + .5) / n; tube("steel", [(-w / 2, -.14, z), (w / 2, -.14, z)], .015, hi(6, 3))
    if cage:
        m = int((z1 - z0 - 2.1) / .75) + 1
        arc = [(.36 * cos(a), -.14 - .62 * sin(a)) for a in [pi * i / 8 for i in range(9)]]
        for i in range(m):
            z = z0 + 2.1 + i * .75
            for a, c in zip(arc, arc[1:]): beam("steel", (*a, z), (*c, z), .02, .045)
        for a in arc[2:7:2]: beam("steel", (*a, z0 + 2.1), (*a, z0 + 2.1 + (m - 1) * .75), .03)


# ---- equipment ----------------------------------------------------------------------------------
@coloured(steel=C["graphite"])
def lamp(h=3.0, arm=.7, watts=90, base=True):
    tube("steel", fillet([(0, 0, 0), (0, 0, h), (arm, 0, h + .1)], .3, hi(5, 2)), .035, hi(8, 5))
    if base: lathe("steel", [(.13, 0), (.13, .05), (.06, .12), (.05, .5)], hi(10, 6))
    box("steel", arm - .12, arm + .34, -.11, .11, h + .05, h + .15)
    poly("glow", [(arm - .09, .09, h + .045), (arm + .31, .09, h + .045), (arm + .31, -.09, h + .045), (arm - .09, -.09, h + .045)], [(0, 1, 2, 3)])
    LIGHTS.append((MS[-1] @ Vector((arm + .11, 0, h)), MS[-1].to_3x3() @ Vector((0, 0, -1)), watts, 135))


@coloured(plate=C["white"])
def ac_unit(w=.95, d=.42, h=.75):
    """Stands with its back to y = 0."""
    cbox("plate", -w / 2, w / 2, -d, 0, .08, .08 + h, .03)
    for x in (-w / 2 + .1, w / 2 - .1): box("steel", x - .03, x + .03, -d, 0, 0, .08)
    cz = .08 + h / 2; r = h * .38
    annulus("steel", -.1, cz, r - .02, r + .02, -d - .03, -d, hi(20, 8)); poly("glass", [(-.1 + r * cos(2 * pi * i / 12), -d - .004, cz + r * sin(2 * pi * i / 12)) for i in range(12)], [tuple(range(12))])
    for i in range(hi(4, 2)): a = pi * i / hi(4, 2); beam("steel", (-.1 - r * cos(a), -d - .02, cz - r * sin(a)), (-.1 + r * cos(a), -d - .02, cz + r * sin(a)), .014)
    for i in range(hi(5, 0)): box("steel", w / 2 - .18, w / 2 - .05, -d - .012, -d, .2 + i * .12, .24 + i * .12)


@coloured(plate=C["wood"], steel=C["wood_dk"])
def crate(s=.8, h=None):
    h = h or s; t = .07; e = .02
    cbox("plate", -s / 2 + e, s / 2 - e, -s / 2 + e, s / 2 - e, .02, h - .02, .015)
    for x in (-1, 1):
        for y in (-1, 1): beam("steel", (x * (s / 2 - t / 2), y * (s / 2 - t / 2), 0), (x * (s / 2 - t / 2), y * (s / 2 - t / 2), h), t)
    for z in (t / 2, h - t / 2):
        for q in (-1, 1):
            beam("steel", (-s / 2, q * (s / 2 - t / 2), z), (s / 2, q * (s / 2 - t / 2), z), t); beam("steel", (q * (s / 2 - t / 2), -s / 2, z), (q * (s / 2 - t / 2), s / 2, z), t)
    if STATE["hi"]:
        for q in (-1, 1): beam("steel", (-s / 2 + t, q * (s / 2 - .02), t), (s / 2 - t, q * (s / 2 - .02), h - t), .05, .03)


@coloured(plate=C["red"])
def barrel(h=.9, r=.29):
    lathe("plate", [(r - .02, 0), (r, .03), (r, h * .32), (r + .015, h * .34), (r, h * .36), (r, h * .65), (r + .015, h * .67), (r, h * .69), (r, h - .03), (r - .03, h), (r - .05, h - .025)], 14)


@coloured(plate=C["wood"], dark="#20242A")
def spool(r=.55, w=.6):
    """Cable drum lying on its rim, axle along y."""
    with At(0, 0, r):
        for y in (-w / 2, w / 2 - .06): annulus("plate", 0, 0, .1, r, y, y + .06, 20)
        annulus("dark", 0, 0, .09, r * .72, -w / 2 + .05, w / 2 - .05, 18)


def figure(kind="figure"):
    """A person 1.75 m tall, facing -y, in a padded jacket with a small backpack. Echoes use one colour."""
    s = hi(12, 8); one = kind == "echo"; col = lambda name: Tint() if one else Tint(**{kind: C.get(name, name)})
    oval = lambda rows, n=s, x=0: loft(kind, [[(x + a * cos(2 * pi * i / n), y + b * sin(2 * pi * i / n), z) for i in range(n)] for a, b, y, z in rows])
    for x in (-.1, .1):
        with col("boot"): oval([(.062, .125, -.03, 0), (.066, .13, -.03, .05), (.06, .085, 0, .11), (.062, .07, .005, .2)], hi(8, 6), x)
        with col("denim"): oval([(.07, .078, .005, .18), (.068, .075, .005, .45), (.085, .095, 0, .86)], hi(8, 6), x)
    with col("accent"):
        oval([(.19, .13, 0, .78), (.215, .15, 0, .82), (.21, .145, 0, .98), (.225, .15, 0, 1.0), (.215, .145, 0, 1.16), (.23, .15, 0, 1.18), (.225, .14, 0, 1.34), (.17, .115, .005, 1.43), (.1, .1, .01, 1.47)])
        oval([(.115, .1, .035, 1.41), (.13, .105, .045, 1.46), (.105, .085, .05, 1.5)])
        for q in (-1, 1): oval([(.06, .07, .015, 1.27), (.064, .076, .012, 1.34), (.05, .068, .008, 1.395), (.022, .04, .005, 1.42)], hi(10, 6), q * .205); tube(kind, [(q * .205, .014, 1.36), (q * .245, .02, 1.26), (q * .272, .024, 1.18), (q * .295, .02, 1.08), (q * .285, -.052, .89)], .06, hi(8, 5))
    with col("#C9481A"): oval([(.217, .152, 0, .8), (.217, .152, 0, .835)])
    with col("skin"):
        for q in (-1, 1): oval([(.03, .035, -.06, .8), (.042, .045, -.062, .85), (.036, .04, -.055, .91)], hi(7, 5), q * .283)
        oval([(.055, .055, .005, 1.42), (.052, .055, 0, 1.52)], hi(8, 6))
        oval([(.045, .055, -.012, 1.5), (.075, .09, -.012, 1.54), (.086, .102, -.008, 1.61), (.084, .1, -.004, 1.68), (.06, .075, 0, 1.735)])
        if STATE["hi"]:
            loft(kind, [[(-.014, -.105, 1.585), (.014, -.105, 1.585), (.008, -.1, 1.635), (-.008, -.1, 1.635)], [(-.008, -.13, 1.592), (.008, -.13, 1.592), (.004, -.112, 1.63), (-.004, -.112, 1.63)]])
            for q in (-1, 1): oval([(.012, .02, .005, 1.585), (.016, .025, .005, 1.61), (.01, .018, .005, 1.64)], 5, q * .09)
    with col("hair"):
        oval([(.088, .07, .045, 1.56), (.097, .085, .035, 1.64), (.099, .108, .006, 1.695), (.085, .1, .004, 1.75), (.045, .06, .006, 1.785)])
        if STATE["hi"]: oval([(.05, .04, -.055, 1.7), (.07, .055, -.055, 1.735), (.04, .035, -.045, 1.775)], 8)
    with col("navy"): oval([(.13, .06, .2, .98), (.15, .075, .205, 1.04), (.15, .075, .205, 1.3), (.12, .06, .195, 1.38)], 8)
    with col("graphite"):
        for q in (-1, 1): tube(kind, [(q * .11, .14, 1.37), (q * .115, -.05, 1.45), (q * .12, -.14, 1.3), (q * .13, -.12, 1.05), (q * .14, .1, 1.02)], .014, 4)


# ---- greenery and cloth (vertex kinds only, so the baked atlases are untouched) -----------------
def foliage(rng, x0, x1, y0, y1, z, n, size=.12, droop=0, flowers=0):
    """Low-poly leaf clusters filling a box; droop lets them hang."""
    b = bm("extra"); paint = b.verts.layers.float_color["tint"]; lum = b.verts.layers.float["lum"]
    for i in range(hi(n, n // 2)):
        flower = rng.random() < flowers; q = size * (rng.uniform(.3, .4) if flower else rng.uniform(.7, 1.25)); d = rng.random() ** 1.5 * droop
        c = Vector((rng.uniform(x0, x1), rng.uniform(y0, y1), z + rng.uniform(0, size) + (size * .8 if flower else 0) - d))
        m = MS[-1] @ Matrix.Translation(c) @ Matrix.Rotation(rng.uniform(0, 6), 4, "Z") @ Matrix.Rotation(rng.uniform(-.6, .6), 4, "X") @ Matrix.Diagonal((q * 1.15, q, q * .8, 1))
        vs = bmesh.ops.create_icosphere(b, subdivisions=1, radius=1, matrix=m)["verts"]; h = C["accent"] if flower else C[rng.choice(("leaf1", "leaf1", "leaf2", "leaf3"))]; t = (*lin(h), 0)
        for v in vs: v[paint] = t; v[lum] = 1


def planter(rng, w=.9, d=.22, h=.2, n=16, droop=.2, flowers=.25):
    """Box hung on a rail or under a window, back at y = 0."""
    with Tint(extra=C["terracotta"]): prism("extra", [(-w / 2, -d), (w / 2, -d), (w / 2, 0), (-w / 2, 0)], 0, h, bottom=.03)
    foliage(rng, -w / 2 + .05, w / 2 - .05, -d - .02, -.02, h - .02, n, .1, droop, flowers)
