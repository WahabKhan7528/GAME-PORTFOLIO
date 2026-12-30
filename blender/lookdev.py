"""Headless lighting test: blender -b --factory-startup -P blender/lookdev.py -- <outDir> <shot> <width> <samples>
Renders the three light states and mixes them the way the site will."""
import bpy, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from mathutils import Vector
import build_world, preview, shading

out, shot, width, samples = sys.argv[sys.argv.index("--") + 1:][:4]; width = int(width)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene; build_world.build(True, s); shading.materials(); shading.cycles(s, int(samples), 3)
loc, target, lens = preview.SHOTS[shot]; cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")); s.collection.objects.link(cam); s.camera = cam
cam.location = loc; cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); cam.data.clip_end = 300
if lens < 0: cam.data.type = "ORTHO"; cam.data.ortho_scale = -lens
else: cam.data.lens = lens
r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = width, int(width * .95), 100; r.film_transparent = True; s.cycles.use_denoising = True
r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_mode = "RGBA"; r.image_settings.color_depth = "32"
for state in shading.STATES:
    t = time.time(); shading.light(state, s); r.filepath = f"{out}/{shot}_{state}.exr"; bpy.ops.render.render(write_still=True); print("STATE", state, round(time.time() - t, 1), flush=True)
    im = bpy.data.images.load(r.filepath); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); np.save(f"{out}/{shot}_{state}.npy", a.reshape(im.size[1], im.size[0], 4)[::-1])
