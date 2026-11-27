# Body-space render: specs "path|mode|space" with space body or head (head space -> body: + bn_sp_thoracic offset)
import bpy, sys, importlib
from mathutils import Vector, Matrix
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
OFF = Matrix.Translation((0, -5.89, 114.77))
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, col):
    m = bpy.data.materials.new(name); m.diffuse_color = col; return m
mats = {"skin": mat("skin", (0.78, 0.62, 0.52, 1)), "hair": mat("hair", (0.05, 0.04, 0.035, 1)), "white": mat("white", (0.85, 0.84, 0.82, 1))}
for spec in args[1:]:
    path, mode, space = spec.split("|")
    b = set(bpy.data.objects)
    pdx.import_meshfile(path, imp_mesh=True, imp_skel=False, imp_locs=False)
    for o in bpy.data.objects:
        if o in b or o.type != 'MESH':
            continue
        o.modifiers.clear()
        if space == "head":
            o.data.transform(OFF)
        if mode != "tex":
            o.data.materials.clear(); o.data.materials.append(mats[mode])
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x = 520; sc.render.resolution_y = 560
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = 62
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, -6, 150))
for n, d in {"front": (0.0, -1, 0.08), "three": (-0.7, -0.75, 0.2), "side": (-1, -0.05, 0.08), "back": (0.4, 1, 0.3)}.items():
    dv = Vector(d).normalized()
    cam.location = tgt + dv * 300
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{out}_{n}.png"
    bpy.ops.render.render(write_still=True)
