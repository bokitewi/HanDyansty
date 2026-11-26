import bpy, sys, importlib
from mathutils import Vector
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
args = sys.argv[sys.argv.index("--") + 1:]
mesh, tex, out = args[:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
pdx.import_meshfile(mesh, imp_mesh=True, imp_skel=False, imp_locs=False)
img = bpy.data.images.load(tex)
m = bpy.data.materials.new("m"); m.use_nodes = True
nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = img
uvn = nt.nodes.new("ShaderNodeUVMap")
bsdf = nt.nodes["Principled BSDF"]; nt.links.new(t.outputs[0], bsdf.inputs[0]); nt.links.new(uvn.outputs[0], t.inputs[0])
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.modifiers.clear(); uvn.uv_map = o.data.uv_layers[0].name
        print("UV layers", [u.name for u in o.data.uv_layers])
        o.data.materials.clear(); o.data.materials.append(m)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x = 500; sc.render.resolution_y = 900
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = 200
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, 0, 95))
for n, d in {"front": (0.25, -1, 0.1), "side": (-1, -0.3, 0.1), "back": (-0.2, 1, 0.1)}.items():
    dv = Vector(d).normalized(); cam.location = tgt + dv * 300
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{out}_{n}.png"; bpy.ops.render.render(write_still=True)
