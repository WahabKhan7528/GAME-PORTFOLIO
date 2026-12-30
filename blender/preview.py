"""Fast Workbench previews for checking form. shots: {name: (camera location, target, lens or -ortho width)}"""
import bpy
from mathutils import Vector

SHOTS = {"hero": ((21, -34, 17), (-.6, .3, 4.6), 50), "left": ((-24, -30, 12), (-.8, .5, 4.4), 48), "front": ((-.2, -60, 4.6), (-.2, 0, 4.6), -27),
         "top": ((0, 0, 60), (0, .01, 0), -25), "wheel": ((5.5, -11, 11.5), (-.6, 1, 8.7), 42), "player": ((3.6, -8.6, 2.6), (.5, -3.0, 1.15), 62), "sign": ((1.5, -4, 5.6), (-.65, 1, 4.9), 45), "shop": ((-2, -13, 5), (-4.6, 0, 3), 40), "east": ((16, -11, 8.5), (4.6, 1, 3.2), 45)}


def render(out, names, scene=None, w=1100, h=1000):
    s = scene or bpy.context.scene; r = s.render; r.engine = "BLENDER_WORKBENCH"; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.film_transparent = False; r.image_settings.file_format = "JPEG"; r.image_settings.color_mode = "RGB"; r.image_settings.quality = 88
    d = s.display; d.shading.light = "STUDIO"; d.shading.color_type = "MATERIAL"; d.shading.show_shadows = True; d.shading.show_cavity = True; d.shading.cavity_type = "BOTH"
    d.shading.background_type = "VIEWPORT"; d.shading.background_color = (.02, .02, .02); d.render_aa = "8"; d.light_direction = (-.55, .45, .7); d.shading.shadow_intensity = .55
    for n in names:
        loc, target, lens = SHOTS[n]; o = bpy.data.objects.get("Preview") or bpy.data.objects.new("Preview", bpy.data.cameras.new("Preview"))
        if o.name not in s.collection.objects: s.collection.objects.link(o)
        o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        c = o.data; c.type = "ORTHO" if lens < 0 else "PERSP"; c.clip_end = 300
        if lens < 0: c.ortho_scale = -lens
        else: c.lens = lens
        s.camera = o; r.filepath = f"{out}/{n}.jpg"; bpy.ops.render.render(write_still=True, scene=s.name)
