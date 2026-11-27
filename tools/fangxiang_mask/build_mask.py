# Fit the reshaped 方相氏 mask onto one CK3 head, add the dark mouth backing, skin it, build bs_fat, export.
# Usage: blender -b prep.blend --python build_mask.py -- <head.mesh> <head_bs_fat.mesh> <build.json> <out_dir>
# build.json: {"name", "scale", "ty", "tz", "dark_box_uv", "gap", "mouth_box": [x0,x1,z0,z1], ...}
import bpy, bmesh, sys, os, json, math, copy, importlib
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
pd = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_data")
HEAD, HEADBS, CFG, OUT = sys.argv[sys.argv.index("--") + 1:][:4]
C = json.load(open(CFG))
NAME = C["name"]
os.makedirs(OUT, exist_ok=True)

mask = next(o for o in bpy.data.objects if o.type == 'MESH')
for o in list(bpy.data.objects):
    if o != mask:
        bpy.data.objects.remove(o, do_unlink=True)
s, ty, tz = C["scale"], C["ty"], C["tz"]
mask.data.transform(Matrix.Translation((0, ty, tz)) @ Matrix.Scale(s, 4))
mask.matrix_world.identity()

def imp(path, skel):
    before = set(bpy.data.objects)
    pdx.import_meshfile(path, imp_mesh=True, imp_skel=skel, imp_locs=False)
    return [o for o in bpy.data.objects if o not in before]
hobjs = imp(HEAD, True)
rig = next(o for o in hobjs if o.type == 'ARMATURE')
head = next(o for o in hobjs if o.type == 'MESH')
bsobj = next(o for o in imp(HEADBS, False) if o.type == 'MESH')
assert len(bsobj.data.vertices) == len(head.data.vertices), "head / bs_fat vertex count mismatch"
HM = head.matrix_world
hv = [HM @ v.co for v in head.data.vertices]
hdelta = [(bsobj.matrix_world @ b.co) - a for a, b in zip(hv, bsobj.data.vertices)]
head.data.calc_loop_triangles()
htris = [tuple(t.vertices) for t in head.data.loop_triangles]
hbvh = BVHTree.FromPolygons(hv, htris)
gname = {g.index: g.name for g in head.vertex_groups}
hw = [{gname[g.group]: g.weight for g in v.groups if g.weight > 1e-4} for v in head.data.vertices]
print("STAT head", len(hv), "fat delta max %.3f" % max(d.length for d in hdelta))

# ------------------------------------------------------------------ bone remap (rigid mask: no jaw / lip / eye / nose bones)
ALLOWED = set(C["allowed_bones"])
bones = rig.data.bones
def remap(b):
    x = bones.get(b)
    while x is not None and x.name not in ALLOWED:
        x = x.parent
    return x.name if x is not None else C["fallback_bone"]
REMAP = {b.name: remap(b.name) for b in bones}

# ------------------------------------------------------------------ dark mouth backing: where head skin is visible through the mask
mv = [v.co.copy() for v in mask.data.vertices]
mbvh = BVHTree.FromPolygons(mv, [tuple(p.vertices) for p in mask.data.polygons])
x0, x1, z0, z1 = C["mouth_box"]
STEP = C["sheet_step"]; GAP = C["gap"]
views = []
for yaw, pitch in ((0, 0), (15, 0), (-15, 0), (25, 0), (-25, 0), (0, 10), (0, -10)):
    d = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ Matrix.Rotation(math.radians(pitch), 3, 'X') @ Vector((0, -1, 0))
    views.append(d.normalized())                 # direction from the head toward the camera
nx = int(round((x1 - x0) / STEP)) + 1; nz = int(round((z1 - z0) / STEP)) + 1
grid = {}
vis = set()
for i in range(nx):
    for k in range(nz):
        x = x0 + i * STEP; z = z0 + k * STEP
        h = hbvh.ray_cast(Vector((x, -60, z)), Vector((0, 1, 0)), 120)
        if h[0] is None:
            continue
        p = h[0]
        grid[(i, k)] = p
        for d in views:
            if mbvh.ray_cast(p + d * 1e-3, d, 80)[0] is None:
                vis.add((i, k)); break
DIL = C["sheet_dilate"]
keep = set()
for (i, k) in vis:
    for di in range(-DIL, DIL + 1):
        for dk in range(-DIL, DIL + 1):
            if (i + di, k + dk) in grid:
                keep.add((i + di, k + dk))
# cap depth: just behind the last mask surface on the line of sight (teeth / tongue backs, inner wall around
# the hole), so the cap seals the mouth tunnel; open cells are filled harmonically; never closer than GAP to the face
CAPB = C["cap_behind"]
capy = {}
for key in keep:
    p = grid[key]
    q = Vector((p.x, -60, p.z)); last = None
    for _ in range(30):
        h = mbvh.ray_cast(q + Vector((0, 1e-4, 0)), Vector((0, 1, 0)), 120)
        if h[0] is None or h[0].y > p.y:
            break
        last = h[0].y; q = h[0]
    if last is not None:
        capy[key] = last + CAPB
unknown = [k for k in keep if k not in capy]
fill = {k: (sum(capy.values()) / max(len(capy), 1)) for k in unknown}
for _ in range(300):
    for k in unknown:
        nb = [(k[0] + 1, k[1]), (k[0] - 1, k[1]), (k[0], k[1] + 1), (k[0], k[1] - 1)]
        vals = [capy.get(n, fill.get(n)) for n in nb if n in keep]
        vals = [v for v in vals if v is not None]
        if vals:
            fill[k] = sum(vals) / len(vals)
capy.update(fill)
for _ in range(C["cap_smooth"]):
    new = {}
    for k in keep:
        nb = [(k[0] + 1, k[1]), (k[0] - 1, k[1]), (k[0], k[1] + 1), (k[0], k[1] - 1)]
        vals = [capy[n] for n in nb if n in capy]
        new[k] = 0.5 * capy[k] + 0.5 * sum(vals) / len(vals) if vals else capy[k]
    capy = new
for k in keep:
    capy[k] = min(capy[k], grid[k].y - GAP)
print("STAT mouth grid", len(grid), "visible", len(vis), "sheet verts", len(keep), "open cells filled", len(unknown),
      "cap y range %.2f..%.2f" % (min(capy.values()), max(capy.values())))
bm = bmesh.new(); bm.from_mesh(mask.data)
uvl = bm.loops.layers.uv.active
L_ISL = bm.faces.layers.int.get("isl")
du0, dv0, du1, dv1 = C["dark_box_uv"]
pad = 0.15 * (du1 - du0)
vmap = {}
for key in keep:
    p = grid[key]
    vmap[key] = bm.verts.new(Vector((p.x, capy[key], p.z)))
nf = 0
for (i, k) in keep:
    q = [(i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1)]
    if all(c in vmap for c in q):
        f = bm.faces.new([vmap[c] for c in reversed(q)])    # facing -Y (toward the viewer)
        f.smooth = True
        if L_ISL is not None:
            f[L_ISL] = 990
        for l, c in zip(f.loops, reversed(q)):
            fu = c[0] / max(nx - 1, 1); fv = c[1] / max(nz - 1, 1)
            l[uvl].uv = (du0 + pad + fu * (du1 - du0 - 2 * pad), dv0 + pad + fv * (dv1 - dv0 - 2 * pad))
        nf += 1
bmesh.ops.delete(bm, geom=[v for v in vmap.values() if not v.link_faces], context='VERTS')
for f in bm.faces:
    if f[L_ISL] == 990 and f.normal.y > 0:
        f.normal_flip()
bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
bm.to_mesh(mask.data); bm.free()
mask.data.update()
print("STAT mouth sheet quads", nf)

# ------------------------------------------------------------------ nearest-head sampling (weights + fat delta)
me = mask.data
nbr = [[] for _ in me.vertices]
for e in me.edges:
    a, b = e.vertices
    nbr[a].append(b); nbr[b].append(a)
W = []; D = []
for v in me.vertices:
    loc, nrm, ti, dist = hbvh.find_nearest(v.co)
    a, b, c = htris[ti]
    pa, pb, pc = hv[a], hv[b], hv[c]
    v0, v1, v2 = pb - pa, pc - pa, loc - pa
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01 or 1e-12
    wb = (d11 * d20 - d01 * d21) / den; wc = (d00 * d21 - d01 * d20) / den; wa = 1 - wb - wc
    acc = {}; dl = Vector()
    for w, vi in ((wa, a), (wb, b), (wc, c)):
        w = max(0.0, w)
        dl += hdelta[vi] * w
        for g, gw in hw[vi].items():
            t = REMAP.get(g, C["fallback_bone"])
            acc[t] = acc.get(t, 0) + w * gw
    tot = sum(acc.values()) or 1
    W.append({g: x / tot for g, x in acc.items()}); D.append(dl)
for _ in range(C["weight_smooth"]):
    NW = []
    for i, w in enumerate(W):
        acc = {g: 0.5 * x for g, x in w.items()}
        nn = nbr[i]
        for j in nn:
            for g, x in W[j].items():
                acc[g] = acc.get(g, 0) + 0.5 * x / len(nn)
        NW.append(acc if nn else w)
    W = NW
for _ in range(C["fat_smooth"]):
    D = [(D[i] * 0.5 + sum((D[j] for j in nbr[i]), Vector()) * (0.5 / len(nbr[i]))) if nbr[i] else D[i] for i in range(len(D))]
for b in bones:
    if b.name not in mask.vertex_groups:
        mask.vertex_groups.new(name=b.name)
for i, w in enumerate(W):
    top = sorted(w.items(), key=lambda kv: -kv[1])[:4]
    tot = sum(x for _, x in top) or 1
    for g, x in top:
        if x / tot > 1e-3:
            mask.vertex_groups[g].add([i], x / tot, 'REPLACE')
used = {}
for i, w in enumerate(W):
    g = max(w.items(), key=lambda kv: kv[1])[0]
    used[g] = used.get(g, 0) + 1
print("STAT dominant bones", used)
print("STAT fat delta on mask max %.3f mean %.3f" % (max(d.length for d in D), sum(d.length for d in D) / len(D)))

# ------------------------------------------------------------------ material, skin, names
mat = bpy.data.materials.new("PDXmat_" + NAME + "Shape")
mat["shader"] = C["shader"]
mat.use_nodes = True
nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
def teximg(fname):
    n = nt.nodes.new('ShaderNodeTexImage')
    img = bpy.data.images.new(fname, 4, 4); img.source = 'FILE'; img.filepath = os.path.join(OUT, fname)
    n.image = img
    return n
nt.links.new(teximg(C["tex"]["diffuse"]).outputs["Color"], bsdf.inputs["Base Color"])
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(teximg(C["tex"]["properties"]).outputs["Color"], sep.inputs["Color"])
nt.links.new(sep.outputs["Red"], bsdf.inputs["Roughness"])
nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(teximg(C["tex"]["normal"]).outputs["Color"], nm.inputs["Color"])
nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
me.materials.clear(); me.materials.append(mat)
for attr in [a.name for a in me.attributes if a.name == "isl"]:
    me.attributes.remove(me.attributes[attr])
uvname = me.uv_layers.active.name
me.uv_layers.active.name = "map1"
mod = mask.modifiers.new("skin", 'ARMATURE'); mod.object = rig
me.name = NAME + "Shape"; mask.name = NAME
for o in list(bpy.data.objects):
    if o not in (mask, rig):
        bpy.data.objects.remove(o, do_unlink=True)

# ------------------------------------------------------------------ stats
me.calc_loop_triangles()
uv = me.uv_layers["map1"].data
zero_uv = sum(1 for t in me.loop_triangles if abs((uv[t.loops[1]].uv - uv[t.loops[0]].uv).cross(uv[t.loops[2]].uv - uv[t.loops[0]].uv)) < 1e-10)
degen = sum(1 for t in me.loop_triangles if t.area < 1e-8)
co = [v.co for v in me.vertices]
bmin = [round(min(c[i] for c in co), 3) for i in range(3)]; bmax = [round(max(c[i] for c in co), 3) for i in range(3)]
print("STAT tris", len(me.loop_triangles), "verts", len(me.vertices), "bbox", bmin, bmax,
      "unweighted", sum(1 for v in me.vertices if not v.groups), "max_infl", max(len(v.groups) for v in me.vertices),
      "zero_area_uv", zero_uv, "degenerate", degen)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, NAME + ".blend"))

# ------------------------------------------------------------------ export base + bs_fat (same vertex order)
mesh_path = os.path.join(OUT, NAME + ".mesh")
pdx.export_meshfile(mesh_path, exp_mesh=True, exp_skel=True, exp_locs=False)
info, vids = pdx.get_mesh_info(mask, 0)
root = pd.read_meshfile(mesh_path)
obj_el = root.find("object")
shape = obj_el[0]
mesh_el = shape.find("mesh")
p = list(mesh_el.get("p"))
assert len(p) == 3 * len(vids), (len(p), len(vids))
newp = []
for k, vid in enumerate(vids):
    d = pdx.swap_coord_space(D[vid])
    newp += [float(p[3 * k] + d[0]), float(p[3 * k + 1] + d[1]), float(p[3 * k + 2] + d[2])]
bs_root = copy.deepcopy(root)
bobj = bs_root.find("object")
bshape = bobj[0]
bshape.tag = NAME + "_bs_fatShape"
bmesh_el = bshape.find("mesh")
bmesh_el.set("p", newp)
sk = bmesh_el.find("skin")
if sk is not None:
    bmesh_el.remove(sk)
skel = bshape.find("skeleton")
if skel is not None:
    bshape.remove(skel)
xs, ys, zs = newp[0::3], newp[1::3], newp[2::3]
aabb = bmesh_el.find("aabb")
aabb.set("min", [float(min(xs)), float(min(ys)), float(min(zs))]); aabb.set("max", [float(max(xs)), float(max(ys)), float(max(zs))])
cx, cy, cz = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, (max(zs) + min(zs)) / 2
rad = max(math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) for x, y, z in zip(xs, ys, zs))
bmesh_el.set("boundingsphere", [float(cx), float(cy), float(cz), float(rad)])
bs_path = os.path.join(OUT, NAME + "_bs_fat.mesh")
pd.write_meshfile(bs_path, bs_root)
chk = pd.read_meshfile(bs_path).find("object")[0]
cm = chk.find("mesh")
print("STAT bs_fat", chk.tag, "p", len(cm.get("p")), "tri", len(cm.get("tri")), "base p", len(p), "base tri", len(mesh_el.get("tri")))
print("BUILD_DONE")
