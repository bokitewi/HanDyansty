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
bsdf = nt.nodes["Principled BSDF"]; nt.links.new(t.outputs[0], bsdf.inputs[0])
lo=Vector((1e9,)*3); hi=Vector((-1e9,)*3)
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.modifiers.clear(); o.data.materials.clear(); o.data.materials.append(m)
        for v in o.data.vertices:
            p=o.matrix_world@v.co; lo=Vector(map(min,lo,p)); hi=Vector(map(max,hi,p))
print("BBOX",tuple(lo),tuple(hi))
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x = 700; sc.render.resolution_y = 700
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
for n,(tz,sc_,d) in {"full":(95,200,(0,-1,0.05)),"chest":(140,60,(0,-1,0.15)),"chest34":(140,60,(0.5,-1,0.15))}.items():
    cd.ortho_scale=sc_; tgt=Vector((0,0,tz)); dv=Vector(d).normalized(); cam.location=tgt+dv*300
    cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f"{out}_{n}.png"; bpy.ops.render.render(write_still=True)
