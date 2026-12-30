"""Headless bake and export.

  blender -b --factory-startup -P blender/bake.py -- <workDir> <high|low> <stage> <atlas px> <samples>

stage all     unwrap, then bake colour and light for both atlases, then metal
      colour  bake only the surface colour of the atlases, with the existing UVs (after changing colours or materials)
      metal   bake light for the vertex-lit parts and export the GLB, with the existing UVs
      save    only refresh world.blend
low takes its concrete meshes and UVs from the high version and only needs `metal`.
Light is baked without surface colour, so recolouring never needs a new light bake.
"""
import bpy, bmesh, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
import build_world, shading

work, version, stage, size, samples = sys.argv[sys.argv.index("--") + 1:][:5]; size, samples = int(size), int(samples); HIGH = version == "high"
UNWRAP, COLOUR, LIGHT, METAL = stage == "all", stage in ("all", "colour"), stage == "all", stage in ("all", "metal"); BAKE_ATLAS = COLOUR or LIGHT
ATLAS_A = ("tower", "crown", "structure")
T0 = time.time(); say = lambda *a: print("BAKE", round(time.time() - T0), *a, flush=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S = bpy.context.scene; build_world.build(True, S, keep_hidden=not UNWRAP)
if not HIGH:
    # The light version takes its concrete from the full one
    keep = {o["group"]: o.data.copy() for o in bpy.data.collections[build_world.COLLECTION].objects if o["kind"] == "atlas"}
    for me in keep.values(): me.use_fake_user = True
    build_world.build(False, S, keep_hidden=True)
    for o in bpy.data.collections[build_world.COLLECTION].objects:
        if o["kind"] == "atlas": o.data = keep[o["group"]]
shading.materials(); shading.cycles(S, samples)
objs = list(bpy.data.collections[build_world.COLLECTION].objects); atlas = [o for o in objs if o["kind"] == "atlas"]; vertex = [o for o in objs if o["kind"] in ("metal", "figure", "echo")]
sets = {"a": [o for o in atlas if o["group"] in ATLAS_A], "b": [o for o in atlas if o["group"] not in ATLAS_A]}


def select(items):
    bpy.ops.object.select_all(action="DESELECT")
    for o in items: o.select_set(True)
    bpy.context.view_layer.objects.active = items[0]


def use_reference(items):
    """Swap in the exact meshes that were unwrapped and baked, keeping only today's colours.
    Booleans may order corners differently from run to run, so a rebuilt mesh cannot be trusted to fit old UVs."""
    with bpy.data.libraries.load(f"{work}/reference.blend") as (src, dst): dst.meshes = [o.name for o in items]
    for o, ref in zip(items, dst.meshes):
        now = o.data; co = np.empty(len(now.vertices) * 3, np.float32); now.vertices.foreach_get("co", co); co = np.round(co.reshape(-1, 3), 3); t = np.empty(len(now.vertices) * 4, np.float32); now.color_attributes["tint"].data.foreach_get("color", t); t = t.reshape(-1, 4)
        key = lambda C, p: (tuple(sorted(map(tuple, (C[list(p.vertices)] + 0.0).tolist()))), tuple(int(round(c * 2)) for c in p.normal))
        look = {key(co, p): t[p.vertices[0]] for p in now.polygons}; rc = np.empty(len(ref.vertices) * 3, np.float32); ref.vertices.foreach_get("co", rc); rc = np.round(rc.reshape(-1, 3), 3); out = np.zeros((len(ref.vertices), 4), np.float32); miss = 0
        for p in ref.polygons:
            c = look.get(key(rc, p))
            if c is None: miss += 1; mid = rc[list(p.vertices)].mean(0); c = t[int(((co - mid) ** 2).sum(1).argmin())]
            out[list(p.vertices)] = c
        for a in ("tint", "local"):
            if a in ref.attributes: ref.attributes.remove(ref.attributes[a])
        ref.attributes.new("local", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [c for v in ref.vertices for c in v.co]); ref.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", out.ravel())
        kinds = [m.name.split(".")[0] for m in ref.materials]
        for i, k in enumerate(kinds): ref.materials[i] = bpy.data.materials[k]
        o.data = ref; say("reference", o["group"], "faces", len(ref.polygons), "matched by position", miss)


# ---- UVs ----------------------------------------------------------------------------------------
def weight(o, face, kind):
    """Texture density by how much a surface is seen: front, sides and tops matter most."""
    n = (o.matrix_world.to_3x3() @ face.normal).normalized()
    w = 1.0
    if n.y > .6: w = .5
    if n.z < -.6: w = .4
    if kind == "rock": w *= .55
    if kind == "check" or o["group"].startswith("module"): w *= .7
    return w


def scale_islands(o):
    b = bmesh.new(); b.from_mesh(o.data); uv = b.loops.layers.uv.active; b.faces.ensure_lookup_table(); parent = list(range(len(b.faces)))
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for e in b.edges:
        if len(e.link_loops) != 2: continue
        l, k = e.link_loops
        if (l[uv].uv - k.link_loop_next[uv].uv).length < 1e-5 and (l.link_loop_next[uv].uv - k[uv].uv).length < 1e-5: parent[find(l.face.index)] = find(k.face.index)
    isl = {}
    for f in b.faces: isl.setdefault(find(f.index), []).append(f)
    names = [m.name[2:] for m in o.data.materials]
    for faces in isl.values():
        area = sum(f.calc_area() for f in faces); flat = 0
        for f in faces:
            q = [l[uv].uv for l in f.loops]; flat += abs(sum(q[i - 1].x * q[i].y - q[i].x * q[i - 1].y for i in range(len(q)))) / 2
        big = max(faces, key=lambda f: f.calc_area()); k = math.sqrt(area / max(flat, 1e-9)) * weight(o, big, names[big.material_index]) * .01
        for f in faces:
            for l in f.loops: l[uv].uv *= k
    b.to_mesh(o.data); b.free(); return len(isl)


if UNWRAP:
    for k, items in sets.items():
        for o in items: o.data.uv_layers.new(name="UVMap")
        select(items); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT")
        n = sum(scale_islands(o) for o in items)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, rotate_method="CARDINAL", scale=True, margin_method="FRACTION", margin=.0022, shape_method="AABB"); bpy.ops.object.mode_set(mode="OBJECT")
        used = 0; world = 0
        for o in items:
            uv = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
            for p in o.data.polygons: q = uv[list(p.loop_indices)]; used += abs(np.sum(np.roll(q[:, 0], 1) * q[:, 1] - q[:, 0] * np.roll(q[:, 1], 1))) / 2
        say("uv", k, "islands", n, "fill", round(float(used), 3))
    bpy.data.libraries.write(f"{work}/reference.blend", {o.data for o in atlas})
else: use_reference(atlas)
if HIGH: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), "world.blend"), compress=True)


# ---- bake ---------------------------------------------------------------------------------------
images = {}
if BAKE_ATLAS:
    for k in sets: images[k] = bpy.data.images.new("atlas_" + k, size, size, alpha=True, float_buffer=True, is_data=True)


def target(k):
    """Point every atlas material at one image."""
    for o in sets[k]:
        for i, m in enumerate(o.data.materials):
            t = m.node_tree; n = t.nodes.get("Target") or t.nodes.new("ShaderNodeTexImage"); n.name = "Target"; n.image = images[k]; t.nodes.active = n


def bake_atlas(name, passes, spp):
    S.cycles.samples = spp
    for k, items in sets.items():
        im = images[k]; im.pixels.foreach_set(np.zeros(size * size * 4, np.float32)); target(k)
        for o in items:
            select([o]); bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes, target="IMAGE_TEXTURES", margin=0, use_clear=False)
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); np.save(f"{work}/{name}_{k}.npy", a.reshape(size, size, 4)); say("atlas", name, k)


if COLOUR: bake_atlas("albedo", {"COLOR"}, 8)
if not METAL: say("done"); sys.exit()


# The kit's own materials read the "tint" attribute, which the copies do not have
PLAIN = bpy.data.materials.new("probe"); PLAIN.use_nodes = True; next(n for n in PLAIN.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (.3, .3, .3, 1)


def probe(o):
    """Beams end inside other beams, so light sampled at their corners is black. Bake on a copy whose faces are
    shrunk towards their centres and lifted a little; corner i of the copy belongs to corner i of the original."""
    me = o.data; n = len(me.loops); vi = np.empty(n, np.int32); me.loops.foreach_get("vertex_index", vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)[vi]
    for p in me.polygons: i = list(p.loop_indices); co[i] += (np.array(p.center) - co[i]) * .38 + np.array(p.normal) * .004
    m = bpy.data.meshes.new("probe"); m.from_pydata(co.tolist(), [], [list(p.loop_indices) for p in me.polygons]); m.materials.append(PLAIN)
    for s in shading.STATES: m.color_attributes.new(s, "FLOAT_COLOR", "CORNER")
    q = bpy.data.objects.new("probe", m); S.collection.objects.link(q); q.matrix_world = o.matrix_world; return q


probes = {o.name: probe(o) for o in vertex}
for s in shading.STATES:
    shading.light(s, S)
    if LIGHT: bake_atlas(s, {"DIRECT", "INDIRECT"}, samples)
    S.cycles.samples = samples * 3
    for q in probes.values(): q.data.color_attributes.active_color = q.data.color_attributes[s]
    select(list(probes.values())); bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS"); say("vertex", s)


# ---- vertex light clean-up ----------------------------------------------------------------------
SCALE = np.array((1.2, 5.0, 1.2), np.float32)    # same as in pack.py and src/three/world/materials.ts


def add_colour(me, name, rgb):
    """Corner colour stored as a square root, which keeps precision in the darks at 8 bits. The shader squares it."""
    col = np.ones((len(rgb), 4), np.float32); col[:, :3] = np.sqrt(np.clip(rgb, 0, 1)); a = me.color_attributes.new(name, "FLOAT_COLOR", "CORNER"); a.data.foreach_set("color", col.ravel())


def first(me, name):
    me.color_attributes.active_color = me.color_attributes[name]; me.color_attributes.render_color_index = me.color_attributes.active_color_index


def finish(o):
    """Share light between corners of one smooth vertex, repair vertices buried in other parts, pack to RGB."""
    me = o.data; n = len(me.loops); C = np.empty((n, 3), np.float32)
    for i, s in enumerate(shading.STATES):
        a = np.empty(n * 4, np.float32); probes[o.name].data.color_attributes[s].data.foreach_get("color", a); C[:, i] = a.reshape(-1, 4)[:, :3].mean(1)
    vi = np.empty(n, np.int32); me.loops.foreach_get("vertex_index", vi); nr = np.empty(n * 3, np.float32); me.corner_normals.foreach_get("vector", nr)
    key = np.concatenate([vi[:, None], np.round(nr.reshape(-1, 3) * 12).astype(np.int32)], 1); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); m = inv.max() + 1
    mean = np.stack([np.bincount(inv, C[:, c], m) / np.bincount(inv, minlength=m) for c in range(3)], 1)
    starts = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get("loop_start", starts); poly = np.searchsorted(starts, np.arange(n), "right") - 1
    for _ in range(2):
        dark = mean[:, 2] < .02 if o["kind"] == "metal" else np.zeros(m, bool)
        ok = ~dark[inv]; pc = np.maximum(np.bincount(poly, ok, len(starts)), 1e-6); pm = np.stack([np.bincount(poly, mean[inv, c] * ok, len(starts)) / pc for c in range(3)], 1)
        fill = np.stack([np.bincount(inv, pm[poly, c], m) / np.bincount(inv, minlength=m) for c in range(3)], 1); mean[dark] = fill[dark] * .7
    if o["group"] in ("wheel", "turbine"):   # these turn, so its light must not depend on angle
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)[vi]; nn = nr.reshape(-1, 3)
        ring = np.stack([np.round(np.hypot(co[:, 0], co[:, 2]) * 8), np.round(co[:, 1] * 12), np.round(nn[:, 1] * 2)], 1); _, ri = np.unique(ring, axis=0, return_inverse=True); ri = ri.ravel()
        out = np.stack([(np.bincount(ri, mean[inv, c]) / np.bincount(ri))[ri] for c in range(3)], 1)
    else: out = mean[inv]
    t = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes["tint"].data.foreach_get("color", t); me.color_attributes.remove(me.color_attributes["tint"])
    add_colour(me, "light", out / SCALE); add_colour(me, "surface", t.reshape(-1, 4)[vi, :3]); first(me, "light")
    return [round(float(np.percentile(out[:, c], 99)), 2) for c in range(3)]


for o in vertex: finish(o)
for q in probes.values(): bpy.data.objects.remove(q)
assert min(np.mean([c.color[:3] for c in o.data.color_attributes["light"].data]) for o in vertex if o["kind"] == "figure") > .1, "vertex light is black"
for o in objs:
    me = o.data
    if o["kind"] == "glow":
        n = len(me.vertices); lum = np.empty(n, np.float32); me.attributes["lum"].data.foreach_get("value", lum); t = np.empty(n * 4, np.float32); me.color_attributes["tint"].data.foreach_get("color", t)
        vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", vi); add_colour(me, "light", (t.reshape(-1, 4)[:, :3] * lum[:, None])[vi]); me.color_attributes.remove(me.color_attributes["tint"]); first(me, "light")
    if o["kind"] == "atlas": me.color_attributes.remove(me.color_attributes["tint"])


# ---- export -------------------------------------------------------------------------------------
plain = {n: bpy.data.materials.new(n) for n in ("atlas_a", "atlas_b", "metal", "glow", "figure", "echo")}
nodes = {}
for g in sorted({o["group"] for o in objs}):
    e = bpy.data.objects.new(g, None); S.collection.objects.link(e); nodes[g] = e; e.matrix_world = next(o for o in objs if o["group"] == g).matrix_world
bpy.context.view_layer.update()
for g, p in build_world.PARENT.items(): m = nodes[g].matrix_world.copy(); nodes[g].parent = nodes[p]; nodes[g].matrix_world = m
bpy.context.view_layer.update()
for o in objs:
    m = o.matrix_world.copy(); o.parent = nodes[o["group"]]; o.matrix_world = m; me = o.data
    for a in [a.name for a in me.attributes if a.name in ("lum", "local")]: me.attributes.remove(me.attributes[a])
    name = o["kind"] if o["kind"] != "atlas" else "atlas_a" if o["group"] in ATLAS_A else "atlas_b"
    me.materials.clear(); me.materials.append(plain[name]); me.polygons.foreach_set("material_index", np.zeros(len(me.polygons), np.int32))
select(objs + list(nodes.values()))
bpy.ops.export_scene.gltf(filepath=f"{work}/{version}.glb", export_format="GLB", use_selection=True, export_apply=False, export_animations=False, export_cameras=False, export_lights=False,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=True, export_active_vertex_color_when_no_material=True, export_extras=False, export_yup=True)
say("exported", version)
