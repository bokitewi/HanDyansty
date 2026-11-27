# Workbench (flat texture) previews of a mask .blend with a given diffuse png; optional zoom region.
# Usage: blender -b <mask.blend> --python preview_tex.py -- <diffuse.png> <out_prefix> [zoom_x zoom_z zoom_size]
import bpy, sys, os
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]
tex, pre = argv[0], argv[1]
zoom = [float(a) for a in argv[2:5]] if len(argv) >= 5 else None
o = next(x for x in bpy.data.objects if x.type == 'MESH')
img = bpy.data.images.load(tex)
m = bpy.data.materials.new("prev"); m.use_nodes = True
n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img
bsdf = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
m.node_tree.links.new(n.outputs["Color"], bsdf.inputs["Base Color"])
o.data.materials.clear(); o.data.materials.append(m)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = 900; sc.render.resolution_y = 900
M = o.matrix_world
pts = [M @ v.co for v in o.data.vertices]
mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
ctr = (mn + mx) / 2; size = max(mx - mn)
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.clip_end = size * 20
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
views = {"front": (0, -1, 0), "q34": (0.7, -1, 0.35), "side": (-1, 0, 0.05)}
for name, dv in views.items():
    dv = Vector(dv).normalized()
    cd.ortho_scale = size * 1.1
    cam.location = ctr + dv * size * 3
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{pre}_{name}.png"
    bpy.ops.render.render(write_still=True)
if zoom:
    cd.ortho_scale = zoom[2]
    tgt = Vector((zoom[0], ctr.y, zoom[1]))
    cam.location = tgt + Vector((0, -1, 0)) * size * 3
    cam.rotation_euler = Vector((0, 1, 0)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{pre}_zoom.png"
    bpy.ops.render.render(write_still=True)
