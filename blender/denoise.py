"""Headless: blender -b --factory-startup -P blender/denoise.py -- <workDir>
Grows baked islands into the gutters, denoises the light passes, and writes one light and one colour array per atlas."""
import bpy, sys, numpy as np
work = sys.argv[sys.argv.index("--") + 1]


def grow(a, mask, n):
    a = a * mask[..., None]; m = mask.astype(np.float32)
    for _ in range(n):
        s = np.zeros_like(a); w = np.zeros_like(m)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): s += np.roll(a, (dy, dx), (0, 1)); w += np.roll(m, (dy, dx), (0, 1))
        new = (m == 0) & (w > 0); a[new] = s[new] / w[new][..., None]; m[new] = 1
    return a


def image(name, a):
    h, w, _ = a.shape; im = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True); p = np.ones((h, w, 4), np.float32); p[..., :3] = a; im.pixels.foreach_set(p.ravel()); im.update(); path = f"{work}/{name}.exr"
    im.filepath_raw = path; im.file_format = "OPEN_EXR"; im.save(); return bpy.data.images.load(path)


def denoise(a, name):
    s = bpy.context.scene; h, w, _ = a.shape; g = bpy.data.node_groups.new("Denoise", "CompositorNodeTree"); g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    src, dn, out = (g.nodes.new(t) for t in ("CompositorNodeImage", "CompositorNodeDenoise", "NodeGroupOutput"))
    src.image = image(name + "_noisy", a); g.links.new(src.outputs[0], dn.inputs["Image"]); g.links.new(dn.outputs[0], out.inputs[0])
    s.compositing_node_group = g; r = s.render; r.use_compositing = True; r.engine = "BLENDER_WORKBENCH"; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"; r.filepath = f"{work}/{name}_clean.exr"; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath); p = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(p); return p.reshape(h, w, 4)[..., :3]


if not bpy.context.scene.camera: c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); bpy.context.scene.collection.objects.link(c); bpy.context.scene.camera = c
for k in "ab":
    al = np.load(f"{work}/albedo_{k}.npy"); mask = al[..., 3] > 0; np.save(f"{work}/colour_{k}.npy", grow(al[..., :3], mask, 10)); out = np.zeros(mask.shape + (3,), np.float32)
    for i, st in enumerate(("key", "lamps", "ambient")):
        light = grow(np.load(f"{work}/{st}_{k}.npy")[..., :3], mask, 10); clean = denoise(light, f"{st}_{k}"); out[..., i] = np.maximum(clean.mean(-1), 0)
        print("DENOISE", k, st, "changed", round(float(np.abs(clean - light)[mask].mean()), 4), "mean", round(float(light[mask].mean()), 4), flush=True)
    np.save(f"{work}/light_{k}.npy", out)
