import bpy, sys, importlib
from mathutils import Vector
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
a=sys.argv[sys.argv.index("--")+1:]
cloth,tex,out=a[0],a[1],a[2]; extra=a[4:]; HEADZ=float(a[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(path):
    before=set(bpy.data.objects); pdx.import_meshfile(path,imp_mesh=True,imp_skel=False,imp_locs=False)
    return [o for o in bpy.data.objects if o not in before and o.type=='MESH']
skin=bpy.data.materials.new("skin"); skin.use_nodes=True
si=bpy.data.images.new("si",4,4); si.pixels=[0.85,0.62,0.5,1]*16
sn=skin.node_tree.nodes.new("ShaderNodeTexImage"); sn.image=si; skin.node_tree.links.new(sn.outputs[0],skin.node_tree.nodes["Principled BSDF"].inputs[0])
for e in extra:
    for o in imp(e):
        o.modifiers.clear(); o.data.materials.clear(); o.data.materials.append(skin)
        if "head" in o.name: o.location.z+=HEADZ
img=bpy.data.images.load(tex)
m=bpy.data.materials.new("m"); m.use_nodes=True; nt=m.node_tree; t=nt.nodes.new("ShaderNodeTexImage"); t.image=img
nt.links.new(t.outputs[0],nt.nodes["Principled BSDF"].inputs[0])
for o in imp(cloth):
    o.modifiers.clear(); o.data.materials.clear(); o.data.materials.append(m)
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'
sc.display.shading.color_type='TEXTURE'; sc.display.shading.light='STUDIO'; sc.display.shading.show_cavity=True
sc.render.resolution_x=700; sc.render.resolution_y=700
cd=bpy.data.cameras.new("c"); cd.type='ORTHO'; cam=bpy.data.objects.new("c",cd); sc.collection.objects.link(cam); sc.camera=cam
for n,(tz,s,d) in {"f":(145,45,(0,-1,0.1)),"q":(145,45,(0.7,-1,0.15)),"s":(145,45,(1,0,0.05)),"top":(145,45,(0,-0.6,1))}.items():
    cd.ortho_scale=s; tg=Vector((0,0,tz)); dv=Vector(d).normalized(); cam.location=tg+dv*300
    cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f"{out}_{n}.png"; bpy.ops.render.render(write_still=True)
