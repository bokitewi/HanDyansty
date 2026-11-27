# Body-space render of a full outfit. specs "path|mode|space": mode skin/hair/tex or img=<png>; space body/head
import bpy, sys, importlib
from mathutils import Vector, Matrix
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
OFF = Matrix.Translation((0, -5.89, 114.77))
bpy.ops.wm.read_factory_settings(use_empty=True)
def flat(name, col):
    m = bpy.data.materials.new(name); m.diffuse_color = col; return m
mats = {"skin": flat("skin", (0.78, 0.62, 0.52, 1)), "hair": flat("hair", (0.05, 0.04, 0.035, 1))}
def imgmat(path):
    m = bpy.data.materials.new(path); m.use_nodes = True
    n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path)
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    m.node_tree.links.new(n.outputs["Color"], b.inputs["Base Color"])
    return m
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
        if mode.startswith("img="):
            o.data.materials.clear(); o.data.materials.append(imgmat(mode[4:]))
        elif mode.startswith("imgs="):
            paths = mode[5:].split(";")
            print("SLOTS", o.name, len(o.data.materials), [m.name for m in o.data.materials])
            for k, pth in enumerate(paths):
                if k < len(o.data.materials):
                    o.data.materials[k] = imgmat(pth)
        elif mode != "tex":
            o.data.materials.clear(); o.data.materials.append(mats[mode])
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x = 520; sc.render.resolution_y = 760
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = 120
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, -4, 112))
for n, d in {"front": (0.0, -1, 0.06), "three": (-0.7, -0.75, 0.15), "side": (-1, -0.05, 0.06), "back": (0.35, 1, 0.15)}.items():
    dv = Vector(d).normalized()
    cam.location = tgt + dv * 400
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{out}_{n}.png"
    bpy.ops.render.render(write_still=True)
