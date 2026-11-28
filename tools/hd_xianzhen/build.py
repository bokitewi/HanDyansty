"""Build CK3 陷阵盔 (m/f x mask/open) + 截头大刀 (portrait/court) from bjmy 陷阵营 TW3K parts.
blender -b --factory-startup --python build.py
Uniform scale + translation (eye-slit aligned), rigid head / neck weights, bs_fat from head fat morph."""
import bpy, sys, json, math
import numpy as np
from pathlib import Path
from types import SimpleNamespace
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, r"E:\documents\Paradox Interactive\Crusader Kings III\mod\tools")
from hd_tw3k_common import import_pdx, reset, rmv2mod, pdx, dump

S = Path(r"D:\Temp\claude\a0326a8cf90d9153\8920cf31-1e20-464b-9cc0-8eda6c2aa90f\scratchpad\jtdd")
SRC = S / "out/files/variantmeshes/_variantmodels"
G = Path(r"D:\SteamLibrary\steamapps\common\Crusader Kings III\game\gfx\models\portraits")
OUT = S / "build"; OUT.mkdir(exist_ok=True)
HEL = "character/human/male/chinese/components/bjmy/helmets/"
FIT = {"male": (1.14, -4.25, 47.1367), "female": (1.14 * 3.286068 / 3.6, -4.0, 44.1157)}
EYE_TW_Z = 162.8
PLUME_U = 0.2656
KEEP = {"head_root", "bn_h_neck_1", "bn_h_neck_2", "bn_h_head"}
REPORT = {"helmets": {}, "sword": {}}


def coords(o):
    a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", a); return a.reshape(-1, 3)


def set_coords(o, P):
    o.data.vertices.foreach_set("co", np.asarray(P, dtype=np.float64).ravel()); o.data.update()


def import_tw(rel):
    before = set(bpy.data.objects)
    rmv2mod.import_file(bpy.context, str(SRC / rel), {"import_lods": "FIRST", "build_materials": False, "create_attach_empties": False,
                                                       "attach_armature": False, "global_scale": 100.0})
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == "MESH"]
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    assert len(ms) == 1, (rel, len(ms))
    o = ms[0]
    mw = o.matrix_world.copy(); o.parent = None
    P = coords(o); P = np.array([list(mw @ Vector(p)) for p in P]); o.matrix_world = Matrix.Identity(4); set_coords(o, P)
    for m in list(o.modifiers): o.modifiers.remove(m)
    for g in list(o.vertex_groups): o.vertex_groups.remove(g)
    while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
    for a in [a.name for a in o.data.attributes if a.name == "Colour"]:
        o.data.attributes.remove(o.data.attributes[a])
    return o


def tri_stats(o):
    o.data.calc_loop_triangles(); return len(o.data.vertices), len(o.data.loop_triangles)


def uv_fix(o, plume=False):
    me = o.data; l = me.uv_layers[0]
    uv = np.empty(len(l.data) * 2); l.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    me.calc_loop_triangles(); moved = 0
    for t in me.loop_triangles:
        idx = list(t.loops); tile = np.floor(uv[idx].mean(0))
        if tile.any(): moved += 1
        uv[idx] = uv[idx] - tile
    if plume:
        uv[:, 0] = uv[:, 0] / PLUME_U
    assert uv.min() > -1e-3 and uv.max() < 1 + 1e-3, (o.name, uv.min(0), uv.max(0))
    l.data.foreach_set("uv", uv.ravel()); return moved


def material(name, shader, prefix, tdir):
    m = SimpleNamespace(shader=[shader], diff=[prefix + "_diffuse.dds"], n=[prefix + "_normal.dds"], spec=[prefix + "_properties.dds"])
    mat = pdx.create_shader(m, name, str(tdir)); mat.name = name; return mat


def rigid(o, bone="bn_h_head"):
    g = o.vertex_groups.new(name=bone); g.add(range(len(o.data.vertices)), 1.0, "REPLACE")


def transfer_weights(o, ref):
    mod = o.modifiers.new("wt", "DATA_TRANSFER"); mod.object = ref; mod.use_vert_data = True
    mod.data_types_verts = {"VGROUP_WEIGHTS"}; mod.vert_mapping = "POLYINTERP_NEAREST"
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.datalayout_transfer(modifier=mod.name, data_type="VGROUP_WEIGHTS", use_delete=False, layers_select_src="ALL", layers_select_dst="NAME")
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # keep only head/neck bones; anything else folds into bn_h_head
    head = o.vertex_groups.get("bn_h_head") or o.vertex_groups.new(name="bn_h_head")
    gi = {g.index: g.name for g in o.vertex_groups}
    rows = []
    for v in o.data.vertices:
        w = {}
        for e in v.groups:
            n = gi[e.group]; n = n if n in KEEP else "bn_h_head"
            w[n] = w.get(n, 0) + e.weight
        if sum(w.values()) < 1e-6: w = {"bn_h_head": 1.0}
        top = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x[1] for x in top)
        rows.append([(n, x / s) for n, x in top])
    for g in list(o.vertex_groups): o.vertex_groups.remove(g)
    groups = {}
    for i, r in enumerate(rows):
        for n, x in r:
            if n not in groups: groups[n] = o.vertex_groups.new(name=n)
            groups[n].add([i], x, "REPLACE")
    return sorted(groups)


def weight_audit(o, rig):
    bones = set(rig.data.bones.keys()); gi = {g.index: g.name for g in o.vertex_groups}
    maxinf = 0; zero = 0; missing = set()
    for v in o.data.vertices:
        ws = [e for e in v.groups if e.weight > 1e-6]; maxinf = max(maxinf, len(ws))
        if abs(sum(e.weight for e in ws) - 1) > 1e-3: zero += 1
        missing |= {gi[e.group] for e in ws} - bones
    assert zero == 0 and not missing and maxinf <= 4, (o.name, zero, missing, maxinf)
    return maxinf


def bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-12: return (1.0, 0.0, 0.0)
    v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den
    return (1 - v - w, v, w)


class HeadFat:
    def __init__(self, sex):
        hm, _ = import_pdx(G / f"{sex}_head/{sex}_head.mesh", skel=False)
        self.base = coords(hm[0]); hm[0].data.calc_loop_triangles()
        self.tris = [tuple(t.vertices) for t in hm[0].data.loop_triangles]
        self.bvh = BVHTree.FromPolygons([Vector(p) for p in self.base], self.tris, all_triangles=True)
        fm, _ = import_pdx(G / f"{sex}_head/blendshapes/{sex}_bs_fat_1_head.mesh", skel=False)
        self.delta = coords(fm[0]) - self.base
        for o in hm + fm: bpy.data.objects.remove(o, do_unlink=True)

    def at(self, P):
        out = np.zeros_like(P)
        for i, p in enumerate(P):
            loc, n, ti, d = self.bvh.find_nearest(Vector(p)); t = self.tris[ti]
            f = bary(loc, *(Vector(self.base[k]) for k in t))
            out[i] = sum(self.delta[k] * fk for k, fk in zip(t, f))
        return out


def calibrate(sex, fat):
    pre = "m" if sex == "male" else "f"
    d = G / f"{pre}_headgear/tgp_chinese/war_nob_01"
    a, _ = import_pdx(d / f"{pre}_headgear_sec_tgp_chinese_war_nob_01_hi.mesh", skel=False)
    b, _ = import_pdx(d / f"{pre}_headgear_sec_tgp_chinese_war_nob_01_hi_bs_fat.mesh", skel=False)
    A = coords(a[0]); B = coords(b[0]); act = B - A
    for o in a + b: bpy.data.objects.remove(o, do_unlink=True)
    pred = fat.at(A)
    k = float((act * pred).sum() / max((pred * pred).sum(), 1e-9))
    resid = float(np.linalg.norm(act - k * pred, axis=1).mean()); mag = float(np.linalg.norm(act, axis=1).mean())
    return k, {"k": k, "vanilla_mean_delta": mag, "residual_mean": resid, "vanilla_max": float(np.linalg.norm(act, axis=1).max())}


def export(path, objs, rig, blend):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    if rig is not None: rig.select_set(True)
    pdx.export_meshfile(str(path), exp_mesh=True, exp_skel=rig is not None, exp_locs=False, exp_selected=True, as_blendshape=blend)


def export_bs(path, objs, deltas):
    dups = []; states = []
    for i, (o, D) in enumerate(zip(objs, deltas)):
        nm, dn = o.name, o.data.name; o.name = "__b%02d" % i; o.data.name = "__bd%02d" % i; states.append((o, nm, dn))
        d = o.copy(); d.data = o.data.copy(); bpy.context.collection.objects.link(d)
        d.name = nm; d.data.name = dn
        assert d.name == nm and d.data.name == dn
        for m in list(d.modifiers): d.modifiers.remove(m)
        set_coords(d, coords(o) + D); dups.append(d)
    export(path, dups, None, True)
    for d in dups: bpy.data.objects.remove(d, do_unlink=True)
    for me in list(bpy.data.meshes):
        if me.users == 0: bpy.data.meshes.remove(me)
    for o, nm, dn in states:
        o.name = nm; o.data.name = dn; assert o.name == nm and o.data.name == dn


def head_clearance(objs, sex, s):
    hm, _ = import_pdx(G / f"{sex}_head/{sex}_head.mesh", skel=False)
    HP = coords(hm[0]); bpy.data.objects.remove(hm[0], do_unlink=True)
    V = []; T = []
    for o in objs:
        o.data.calc_loop_triangles(); off = len(V); V += [tuple(p) for p in coords(o)]
        T += [tuple(off + i for i in t.vertices) for t in o.data.loop_triangles]
    bvh = BVHTree.FromPolygons([Vector(v) for v in V], T, all_triangles=True)
    c = Vector((0, -1.0, FIT[sex][2] - 2.0)); cl = []
    for v in HP[HP[:, 2] > FIT[sex][2] - 14]:
        d = Vector(v) - c; L = d.length; loc, n, i, dist = bvh.ray_cast(c, d.normalized())
        if loc is not None: cl.append(dist - L)
    cl = np.array(cl)
    return {"rays_hit": int(len(cl)), "penetrating": int((cl < 0).sum()), "under_0.6cm": int((cl < 0.6).sum()), "min": float(cl.min()), "p5": float(np.percentile(cl, 5))}


# ------------------------------------------------------------------ helmets
TEXD = OUT / "hd_xianzhen_helmet"; TEXD.mkdir(exist_ok=True)
for sex in ("male", "female"):
    pre = "m" if sex == "male" else "f"
    s, ty, eyez = FIT[sex]
    for variant in ("mask", "open"):
        reset()
        fat = HeadFat(sex)
        k, cal = calibrate(sex, fat)
        ref, rig = import_pdx(G / f"{pre}_headgear/tgp_chinese/war_nob_01/{pre}_headgear_sec_tgp_chinese_war_nob_01_hi.mesh", skel=True)
        ref = ref[0]
        asset = f"{pre}_headgear_hd_xianzhen_{variant}"
        parts = [("shell", "xianzhenkui.rigid_model_v2", "portrait_attachment_alpha_to_coverage"),
                 ("plume", "hanyumao.rigid_model_v2", "portrait_attachment_alpha_to_coverage")]
        if variant == "mask":
            parts.append(("mask", "bmj.rigid_model_v2", "portrait_attachment"))
        objs = []; rec = {"asset": asset, "fit": {"scale": s, "ty": ty, "eye_z": eyez}, "fat_calibration": cal, "shapes": {}}
        for key, f, shader in parts:
            o = import_tw(HEL + f)
            v0, t0 = tri_stats(o)
            P = coords(o); P = np.stack([P[:, 0] * s, P[:, 1] * s + ty, (P[:, 2] - EYE_TW_Z) * s + eyez], 1); set_coords(o, P)
            moved = uv_fix(o, plume=key == "plume")
            if key == "shell":
                bones = transfer_weights(o, ref)
            else:
                rigid(o); bones = ["bn_h_head"]
            shape = f"{asset}_{key}Shape"; o.name = shape; o.data.name = shape
            o.data.materials.clear(); o.data.materials.append(material("PDXmat_" + shape, shader, "hd_xianzhen_" + key, TEXD))
            pdx.set_mesh_index(o.data, 0)
            o.parent = rig; mod = o.modifiers.new("skin", "ARMATURE"); mod.object = rig
            maxinf = weight_audit(o, rig)
            assert tri_stats(o) == (v0, t0)
            rec["shapes"][shape] = {"source": f, "verts": v0, "tris": t0, "shader": shader, "uv_tris_shifted": moved, "bones": bones, "max_influences": maxinf}
            objs.append(o)
        bpy.data.objects.remove(ref, do_unlink=True)
        rec["head_clearance"] = head_clearance(objs, sex, s)
        export(TEXD / f"{asset}.mesh", objs, rig, True)
        deltas = [k * fat.at(coords(o)) for o in objs]
        rec["bs_fat_max_delta"] = float(max(np.linalg.norm(d, axis=1).max() for d in deltas))
        export_bs(TEXD / f"{asset}_bs_fat.mesh", objs, deltas)
        bpy.ops.wm.save_as_mainfile(filepath=str(TEXD / f"{asset}.blend"))
        REPORT["helmets"][asset] = rec
        print("HELMET_OK", asset, rec["head_clearance"], cal, flush=True)

# ------------------------------------------------------------------ sword
reset()
SWD = OUT / "hd_jietou_dadao"; SWD.mkdir(exist_ok=True)
GUARD_X = 15.0
for kind, shader, sfile in (("portrait", "portrait_attachment", "gfx/FX/jomini/portrait.shader"), ("court", "court", "gfx/FX/court_scene.shader")):
    reset()
    o = import_tw("props/chinese/rigid/Han2h_dao03fanqv.rigid_model_v2")
    v0, t0 = tri_stats(o); uv_fix(o)
    P = coords(o); x, y, z = P[:, 0] - GUARD_X, P[:, 1], P[:, 2]
    if kind == "portrait":   # blade -> -Y, edge width along X, guard at origin
        Q = np.stack([-y, x, z], 1)
    else:                    # hilt down, blade up, width along X, bottom at z=0
        Q = np.stack([-y, z, -x], 1); Q[:, 2] -= Q[:, 2].min()
    set_coords(o, Q)
    shape = f"hd_jietou_dadao_{kind}_mainShape"; o.name = shape; o.data.name = shape
    o.data.materials.clear(); o.data.materials.append(material("PDXmat_" + shape, shader, "hd_jietou_dadao_main", SWD))
    pdx.set_mesh_index(o.data, 0)
    assert tri_stats(o) == (v0, t0)
    export(SWD / f"hd_jietou_dadao_{kind}.mesh", [o], None, False)
    REPORT["sword"][kind] = {"verts": v0, "tris": t0, "min": Q.min(0).round(2).tolist(), "max": Q.max(0).round(2).tolist(), "shader": shader}
    print("SWORD_OK", kind, REPORT["sword"][kind], flush=True)

dump(OUT / "build_report.json", REPORT)
print("BUILD_OK")
