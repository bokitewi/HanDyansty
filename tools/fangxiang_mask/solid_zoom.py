import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
out, zx, zz, zs = a[0], float(a[1]), float(a[2]), float(a[3])
dirs = a[4:] or ["0,-1,0"]
o = next(x for x in bpy.data.objects if x.type == 'MESH')
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'SINGLE'
sc.display.shading.single_color = (0.7, 0.7, 0.7)
sc.render.resolution_x = 700; sc.render.resolution_y = 700
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = zs; cd.clip_end = 1e6
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
for i, ds in enumerate(dirs):
    dv = Vector([float(x) for x in ds.split(",")]).normalized()
    tgt = Vector((zx, -1000, zz))
    cam.location = tgt + dv * 20000
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{out}_{i}.png"
    bpy.ops.render.render(write_still=True)
