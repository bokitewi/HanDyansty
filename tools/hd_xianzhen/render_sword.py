"""Round-trip PDX re-import audit + preview renders with final DDS."""
import bpy, sys, json
import numpy as np
from pathlib import Path
from mathutils import Vector
sys.path.insert(0, r"E:\documents\Paradox Interactive\Crusader Kings III\mod\tools")
from hd_tw3k_common import import_pdx, reset, dump
S = Path(r"D:\Temp\claude\a0326a8cf90d9153\8920cf31-1e20-464b-9cc0-8eda6c2aa90f\scratchpad\jtdd")
B = S / "build"; OUT = S / "renders_final"; OUT.mkdir(exist_ok=True)
G = Path(r"D:\SteamLibrary\steamapps\common\Crusader Kings III\game\gfx\models\portraits")
rep = {}


def info(objs):
    r = {}
    for o in objs:
        o.data.calc_loop_triangles()
        mats = [m.name for m in o.data.materials]
        sh = None
        if o.data.materials:
            m = o.data.materials[0]; sh = m.get("shader") or (m.get(m.keys()[0]) if m.keys() else None)
        idx = o.data.get("meshindex")
        maxinf = max((len([e for e in v.groups if e.weight > 1e-6]) for v in o.data.vertices), default=0)
        r[o.name] = {"verts": len(o.data.vertices), "tris": len(o.data.loop_triangles), "groups": sorted(g.name for g in o.vertex_groups)[:8],
                     "ngroups": len(o.vertex_groups), "max_inf": maxinf, "materials": mats, "meshindex": idx, "uv_layers": len(o.data.uv_layers)}
    return r


# ------------------------------------------------------------- renders
def pbr(o, tdir, prefix):
    m = bpy.data.materials.new(prefix); m.use_nodes = True; nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    d = nt.nodes.new('ShaderNodeTexImage'); d.image = bpy.data.images.load(str(tdir / (prefix + "_diffuse.dds")))
    pr = nt.nodes.new('ShaderNodeTexImage'); pr.image = bpy.data.images.load(str(tdir / (prefix + "_properties.dds"))); pr.image.colorspace_settings.name = 'Non-Color'
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(pr.outputs['Color'], sep.inputs[0])
    nt.links.new(d.outputs['Color'], p.inputs['Base Color']); nt.links.new(d.outputs['Alpha'], p.inputs['Alpha'])
    nt.links.new(sep.outputs['Blue'], p.inputs['Metallic']); nt.links.new(pr.outputs['Alpha'], p.inputs['Roughness'])
    o.data.materials.clear(); o.data.materials.append(m)


def plain(o, rgb):
    m = bpy.data.materials.new("p"); m.use_nodes = True; nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(str(S / "png" / rgb), check_existing=True)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color']); o.data.materials.clear(); o.data.materials.append(m)


def scene(center, scale, w=700, h=900):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.view_settings.view_transform = 'AgX'
    wd = bpy.data.worlds.new("w"); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.55, .58, .62, 1); bg.inputs[1].default_value = .8; sc.world = wd
    for loc, pw in [((-3, -4, 5), 500), ((4, -2, 2), 300), ((1, 4, 4), 500)]:
        d = bpy.data.lights.new('l', 'AREA'); d.energy = pw * (scale / 2) ** 2; d.size = scale
        o = bpy.data.objects.new('l', d); sc.collection.objects.link(o); o.location = center + Vector(loc) * scale / 4
        o.rotation_euler = (center - o.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = scale
    return sc, cam


TS = B / "hd_jietou_dadao"
for kind in ("portrait", "court"):
    reset()
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    ms, _ = import_pdx(TS / f"hd_jietou_dadao_{kind}.mesh", skel=False); pbr(ms[0], TS, "hd_jietou_dadao_main")
    P = np.array([list(v.co) for v in ms[0].data.vertices]); c = Vector(((P.min(0) + P.max(0)) / 2).tolist())
    sc, cam = scene(c, 200, 400, 1400)
    d = (0, 0, 1) if kind == "portrait" else (0, -1, 0)
    cam.location = c + Vector(d) * 400
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y' if kind == "portrait" else 'Z').to_euler()
    sc.render.filepath = str(OUT / f"dao_{kind}.png"); bpy.ops.render.render(write_still=True)
print("SW_OK")
