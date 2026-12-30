"""Procedural bake materials and the three light states.

key      hard sun from the upper left        -> red channel
lamps    windows, lamps, signs, wheel ring   -> green channel
ambient  dome plus a broad rim from behind   -> blue channel
The site mixes the channels live, so each state is rendered on its own.
"""
import bpy, math
from mathutils import Vector
from world_lib import ATLAS, C, lin

STATES = ("key", "lamps", "ambient")
SUN = Vector((-.60, -.52, .61)).normalized()      # towards the light
RIM = Vector((.80, .50, .33)).normalized()


class Nodes:
    def __init__(self, m): self.t = m.node_tree
    def new(self, kind, out=0, **inputs):
        n = self.t.nodes.new(kind)
        for k, v in inputs.items():
            if k.startswith("_"): setattr(n, k[1:], v)
            else: self.set(n.inputs[int(k[1:]) if k[0] == "i" and k[1:].isdigit() else k.replace("__", " ")], v)
        return n.outputs[out]
    def set(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, sock)
        elif isinstance(v, (int, float)) and hasattr(sock.default_value, "__len__"): sock.default_value = [v] * 3 + [1] * (len(sock.default_value) - 3)
        else: sock.default_value = v[:len(sock.default_value)] if hasattr(v, "__len__") else v
    def m(self, op, a, b=0.0, c=0.0): return self.new("ShaderNodeMath", _operation=op, i0=a, i1=b, i2=c)
    def mix(self, a, b, f): return self.m("ADD", self.m("MULTIPLY", a, self.m("SUBTRACT", 1.0, f)), self.m("MULTIPLY", b, f))
    def remap(self, v, a, b, lo, hi): return self.new("ShaderNodeMapRange", i0=v, i1=a, i2=b, i3=lo, i4=hi)
    def mul(self, *v):
        r = v[0]
        for x in v[1:]: r = self.m("MULTIPLY", r, x)
        return r
    def vec(self, x, y, z=0.0): return self.new("ShaderNodeCombineXYZ", i0=x, i1=y, i2=z)
    def noise(self, vec, scale, detail=3.0): return self.new("ShaderNodeTexNoise", Vector=vec, Scale=scale, Detail=detail)


def setup(kind):
    """Base colour comes from the "tint" attribute written by the modelling kit; the nodes add age, wear and paint."""
    m = bpy.data.materials["W_" + kind]; m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = Nodes(m)
    out = t.nodes.new("ShaderNodeOutputMaterial"); at = t.nodes.new("ShaderNodeAttribute"); at.attribute_name = "tint"; tint, pattern = at.outputs["Color"], at.outputs["Alpha"]
    if kind == "glow":
        lum = N.new("ShaderNodeAttribute", 2, _attribute_name="lum"); e = N.new("ShaderNodeEmission", Color=tint, Strength=N.m("MULTIPLY", lum, 3.0)); t.links.new(e, out.inputs[0]); return
    if kind not in ATLAS:
        t.links.new(N.new("ShaderNodeBsdfDiffuse", Color=tint), out.inputs[0]); return
    rgb = lambda h: (*lin(h), 1)
    mixc = lambda a, b, f: N.new("ShaderNodeMix", 2, _data_type="RGBA", i0=f, i6=a, i7=b)
    scale = lambda c, f: N.new("ShaderNodeVectorMath", _operation="SCALE", i0=c, i3=f)
    geo = t.nodes.new("ShaderNodeNewGeometry"); P, TN = geo.outputs["Position"], geo.outputs["True Normal"]
    if kind == "check": P = N.new("ShaderNodeAttribute", 1, _attribute_name="local")
    ps = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(P, ps.inputs[0]); x, y, z = ps.outputs
    ns = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(TN, ns.inputs[0]); ax, az = N.m("ABSOLUTE", ns.outputs[0]), N.m("ABSOLUTE", ns.outputs[2])
    side, flat = N.m("GREATER_THAN", ax, .72), N.m("GREATER_THAN", az, .7); wall = N.m("SUBTRACT", 1.0, flat)
    u, v = N.mix(x, y, side), N.mix(z, y, flat)
    between = lambda s, a, b: N.m("MULTIPLY", N.m("GREATER_THAN", s, a), N.m("LESS_THAN", s, b))
    within = lambda x0, x1, y0, y1, z0, z1: N.mul(between(x, x0, x1), between(y, y0, y1), between(z, z0, z1))
    # Worn edges: where a rounded normal disagrees with the face normal
    bev = N.new("ShaderNodeBevel", Radius=.045 if kind in ("conc", "floor", "rock", "check") else .02, _samples=6)
    dot = N.new("ShaderNodeVectorMath", 1, _operation="DOT_PRODUCT", i0=bev, i1=TN)
    grain = N.noise(P, 9.0, 5.0); worn = N.remap(dot, .995, .86, 0.0, 1.0); edge = N.m("MULTIPLY", worn, N.remap(grain, .38, .58, .25, 1.0))
    big = N.noise(P, .5, 4.0); fine = N.remap(grain, .25, .75, .9, 1.1); chips = N.m("MULTIPLY", N.remap(N.noise(P, 3.4, 6.0), .36, .42, 0.0, 1.0), N.m("SUBTRACT", 1.0, N.m("MULTIPLY", edge, .9)))
    if kind == "conc":
        bricks = N.new("ShaderNodeTexBrick", _offset=0.0, Vector=N.vec(N.m("ADD", u, .25), v), Color1=.9, Color2=1.1, Mortar=.5, Scale=1.0, Mortar__Size=.011, Mortar__Smooth=.2, Brick__Width=1.2, Row__Height=1.2)
        streak = N.noise(N.vec(N.m("MULTIPLY", u, 3.2), N.m("MULTIPLY", v, .22)), 1.0, 4.0)
        fu = N.m("SUBTRACT", N.m("FRACT", N.m("DIVIDE", N.m("ADD", u, .25), .6)), .5); fv = N.m("SUBTRACT", N.m("FRACT", N.m("DIVIDE", v, .6)), .5)
        d = N.m("MULTIPLY", N.m("SQRT", N.m("ADD", N.m("MULTIPLY", fu, fu), N.m("MULTIPLY", fv, fv))), .6)
        hole = N.m("MULTIPLY", N.m("LESS_THAN", d, .026), wall); run = N.mix(N.remap(streak, .35, .65, .72, 1.1), 1.0, flat)
        # Paint: a band under the observation deck, a dado on the workshop, rings on the deck columns, striped barriers
        c = tint; paint = N.mul(fine, N.remap(big, .3, .7, .85, 1.1))
        c = mixc(c, scale(rgb(C["accent"]), paint), N.mul(within(-3.0, 3.1, .85, 4.15, 11.36, 12.42), wall, chips))
        c = mixc(c, scale(rgb(C["white"]), paint), N.mul(within(-3.0, 3.1, .85, 4.15, 11.29, 11.36), wall, chips))
        c = mixc(c, scale(rgb(C["blue"]), paint), N.mul(within(-7.1, -2.7, -1.7, 4.7, .0, 1.08), wall, chips))
        c = mixc(c, scale(rgb(C["white"]), paint), N.mul(within(-7.1, -2.7, -1.7, 4.7, 1.08, 1.17), wall, chips))
        c = mixc(c, scale(rgb(C["accent"]), paint), N.mul(within(3.9, 7.0, .1, 4.6, .85, 1.35), wall, chips))
        stripe = N.m("GREATER_THAN", N.m("FRACT", N.m("DIVIDE", N.m("ADD", x, z), .42)), .5); block = N.mul(within(-3.85, -1.85, -3.3, -2.7, .1, .76), chips)
        c = mixc(c, scale(mixc(rgb(C["white"]), rgb(C["accent"]), stripe), paint), block)
        # Rusty runs and a green tinge where water collects
        c = mixc(c, scale(rgb("#7A4B2C"), 1.0), N.mul(N.remap(streak, .6, .74, 0.0, .5), N.remap(big, .45, .62, 0.0, 1.0), wall))
        c = mixc(c, scale(rgb("#5C6B3E"), 1.0), N.mul(N.remap(N.noise(P, 1.1, 5.0), .56, .72, 0.0, .5), N.remap(z, 1.6, -.2, 0.0, 1.0)))
        c = scale(c, N.mul(bricks, N.remap(big, .3, .7, .78, 1.18), run, fine, N.m("SUBTRACT", 1.0, N.m("MULTIPLY", hole, .62)), N.m("ADD", 1.0, N.m("MULTIPLY", edge, .45))))
    elif kind == "floor":
        damp = N.noise(P, .75, 5.0); crack = N.new("ShaderNodeTexVoronoi", _feature="DISTANCE_TO_EDGE", Vector=P, Scale=.42); crack = N.mul(N.m("LESS_THAN", crack, .007), N.m("GREATER_THAN", big, .5))
        c = mixc(scale(rgb("#4E565E"), 1.0), tint, N.remap(damp, .38, .58, 0.0, 1.0)); c = mixc(c, scale(rgb("#6B5A45"), 1.0), N.remap(N.noise(P, 1.7, 4.0), .58, .74, 0.0, .55))
        c = scale(c, N.mul(fine, N.m("SUBTRACT", 1.0, N.m("MULTIPLY", crack, .6)), N.m("ADD", 1.0, N.m("MULTIPLY", edge, .55))))
    elif kind == "rock":
        lay = N.noise(N.vec(N.m("MULTIPLY", u, .5), N.m("MULTIPLY", v, 5.0)), 1.0, 3.0)
        c = mixc(tint, scale(rgb("#7D6A56"), 1.0), N.remap(lay, .44, .6, 0.0, .8)); c = mixc(c, scale(rgb("#55683F"), 1.0), N.mul(N.remap(big, .5, .64, 0.0, .7), N.remap(z, -2.6, -.6, 0.0, 1.0)))
        c = scale(c, N.mul(N.remap(big, .3, .7, .62, 1.25), fine, N.m("ADD", 1.0, N.m("MULTIPLY", edge, .9))))
    elif kind == "check":
        # Parts that are not built yet: blueprint blue with a white half-metre grid and white edges
        def grid(a, step, half): return N.m("LESS_THAN", N.m("ABSOLUTE", N.m("SUBTRACT", N.m("FRACT", N.m("ADD", N.m("DIVIDE", N.m("ADD", a, .98), step), .5)), .5)), half / step)
        lines = N.m("MAXIMUM", grid(u, .49, .013), grid(v, .49, .013)); small = N.m("MAXIMUM", grid(u, .1225, .005), grid(v, .1225, .005))
        c = mixc(scale(tint, N.remap(big, .3, .7, .85, 1.12)), rgb("#F2F5FF"), N.m("MAXIMUM", N.m("MULTIPLY", lines, .72), N.m("MAXIMUM", N.m("MULTIPLY", small, .13), N.m("MULTIPLY", worn, .85))))
    elif kind == "paint":
        c = mixc(rgb("#6E7072"), tint, N.remap(grain, .36, .48, .25, 1.0))
    else:
        streak = N.noise(N.vec(N.m("MULTIPLY", u, 6.0), N.m("MULTIPLY", v, .6)), 1.0, 3.0); c = tint
        if kind == "plate":
            stripe = N.m("MULTIPLY", N.m("GREATER_THAN", N.m("FRACT", N.m("DIVIDE", N.m("ADD", u, .02), .5)), .5), N.m("GREATER_THAN", pattern, .5)); c = mixc(c, rgb(C["cream"]), stripe)
            c = mixc(c, rgb("#6E3B20"), N.mul(N.remap(N.noise(P, 2.3, 6.0), .55, .68, 0.0, .75), N.remap(streak, .4, .6, .3, 1.0)))
        else:
            hazard = N.m("GREATER_THAN", N.m("FRACT", N.m("DIVIDE", N.m("ADD", N.m("ADD", x, y), z), .56)), .5); c = mixc(c, rgb(C["yellow"]), N.mul(hazard, between(z, -.385, -.275), chips))
        c = mixc(c, rgb("#A9ADB0"), N.m("MULTIPLY", edge, .55)); c = scale(c, N.mul(N.remap(big, .3, .7, .82, 1.18), N.remap(streak, .35, .65, .85, 1.1), fine))
    args = {} if kind == "paint" else {"Normal": bev}
    t.links.new(N.new("ShaderNodeBsdfDiffuse", Color=c, **args), out.inputs[0])


def materials():
    from build_world import KINDS
    for k in KINDS:
        if "W_" + k in bpy.data.materials: setup(k)


def light(state, scene):
    """Leave only one state's lights on."""
    old = bpy.data.collections.get("BakeLights")
    if old:
        for o in list(old.objects): bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    col = bpy.data.collections.new("BakeLights"); scene.collection.children.link(col)
    def add(name, kind, **kw):
        l = bpy.data.lights.new(name, kind); o = bpy.data.objects.new(name, l); col.objects.link(o)
        for k, v in kw.items(): setattr(l, k, v)
        return o
    w = bpy.data.worlds.get("Bake") or bpy.data.worlds.new("Bake"); scene.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputWorld"); bg = t.nodes.new("ShaderNodeBackground"); t.links.new(bg.outputs[0], out.inputs[0]); bg.inputs[1].default_value = 0
    aim = lambda o, d: setattr(o, "rotation_euler", (-d).to_track_quat("-Z", "Y").to_euler())
    if state == "key": aim(add("Sun", "SUN", energy=math.pi, angle=.012), SUN)
    if state == "ambient":
        aim(add("Rim", "SUN", energy=math.pi * .55, angle=.35), RIM)
        class W: node_tree = t
        N = Nodes(W); tc = t.nodes.new("ShaderNodeTexCoord"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(tc.outputs["Generated"], sp.inputs[0])
        t.links.new(N.remap(sp.outputs[2], -.7, 1.0, .1, 1.0), bg.inputs[0]); bg.inputs[1].default_value = .8
    if state == "lamps":
        L = scene["lights"]
        for i in range(0, len(L), 8):
            p, d, watts, cone = Vector(L[i:i + 3]), Vector(L[i + 3:i + 6]).normalized(), L[i + 6], L[i + 7]
            o = add("Lamp", "SPOT", energy=watts, spot_size=math.radians(min(cone, 175)), spot_blend=.9, shadow_soft_size=.07); o.location = p; aim(o, -d)
    g = next(n for n in bpy.data.materials["W_glow"].node_tree.nodes if n.type == "EMISSION"); mul = g.inputs[1].links[0].from_node; mul.inputs[1].default_value = 3.0 if state == "lamps" else 0


def cycles(scene, samples, bounces=4):
    scene.render.engine = "CYCLES"; c = scene.cycles; c.device = "CPU"; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.max_bounces = bounces; c.diffuse_bounces = bounces; c.glossy_bounces = 0; c.transmission_bounces = 0; c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4; c.use_light_tree = True
