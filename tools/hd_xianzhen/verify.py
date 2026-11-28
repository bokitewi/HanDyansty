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


for f in sorted(B.rglob("*.mesh")):
    reset()
    ms, rig = import_pdx(f, skel=True)
    rep[f.name] = {"shapes": info(ms), "bones": len(rig.data.bones) if rig else 0}
    if f.name.endswith("_bs_fat.mesh"):
        base = f.with_name(f.name.replace("_bs_fat", ""))
        reset(); b, _ = import_pdx(base, skel=False); bi = info(b)
        m, _ = import_pdx(f, skel=False); mi = info(m)
        same = {k.split("-")[0]: (bi[k]["verts"], bi[k]["tris"]) for k in bi} == {k.split("-")[0]: (mi[k]["verts"], mi[k]["tris"]) for k in mi}
        bn = sorted(k for k in bi); mn = sorted(k for k in mi)
        d = max(float(np.abs(np.array([list(v.co) for v in x.data.vertices]) - np.array([list(v.co) for v in y.data.vertices])).max()) for x, y in zip(sorted(b, key=lambda o: o.name), sorted(m, key=lambda o: o.name)))
        rep[f.name]["vs_base"] = {"topology_equal": same, "base_shapes": bn, "bs_shapes": mn, "max_delta": d}
    print("CHECK", f.name, json.dumps(rep[f.name], ensure_ascii=False)[:600], flush=True)
dump(S / "verify_report.json", rep)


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


TH = B / "hd_xianzhen_helmet"
for sex, pre, eyez in (("male", "m", 47.14), ("female", "f", 44.12)):
    for variant in ("mask", "open"):
        reset()
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        hm, r1 = import_pdx(G / f"{sex}_head/{sex}_head.mesh", skel=False); plain(hm[0], f"{sex}_head_02_diffuse.png")
        em, r2 = import_pdx(G / f"{sex}_head/{sex}_eyes.mesh", skel=False); plain(em[0], "male_eyes_diffuse.png")
        ms, rig = import_pdx(TH / f"{pre}_headgear_hd_xianzhen_{variant}.mesh", skel=False)
        for o in ms:
            key = "shell" if "_shell" in o.name else "plume" if "_plume" in o.name else "mask"
            pbr(o, TH, "hd_xianzhen_" + key)
        c = Vector((0, 0, eyez + 10)); sc, cam = scene(c, 58)
        for vn, d in [("front", (0, -1, 0.05)), ("side", (1, 0, 0.05)), ("q34", (.7, -1, .25))]:
            cam.location = c + Vector(d).normalized() * 200; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = str(OUT / f"{pre}_{variant}_{vn}.png"); bpy.ops.render.render(write_still=True)
        print("RENDER", sex, variant, flush=True)
TS = B / "hd_jietou_dadao"
for kind in ("portrait", "court"):
    reset()
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    ms, _ = import_pdx(TS / f"hd_jietou_dadao_{kind}.mesh", skel=False); pbr(ms[0], TS, "hd_jietou_dadao_main")
    P = np.array([list(v.co) for v in ms[0].data.vertices]); c = Vector(((P.min(0) + P.max(0)) / 2).tolist())
    if kind == "portrait":
        sc, cam = scene(c, 200, 1400, 500); views = [("top", (0.0005, 0, 1)), ("q", (.5, 0, 1))]
    else:
        sc, cam = scene(c, 200, 500, 1400); views = [("front", (0, -1, 0.0005)), ("q", (.6, -1, 0.2))]
    for vn, d in views:
        cam.location = c + Vector(d).normalized() * 400
        up = 'Y' if kind == "portrait" else 'Y'
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Z' if kind == "court" else 'X').to_euler()
        sc.render.filepath = str(OUT / f"dao_{kind}_{vn}.png"); bpy.ops.render.render(write_still=True)
print("VERIFY_OK")
