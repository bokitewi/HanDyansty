# Fit the reshaped mask (prep.blend, source units, face -Y) onto a CK3 head.
# For each candidate scale: z offset puts the mask eyes at (head eye z + eye_dz); y offset is the smallest
# push-back that keeps every front-facing head vertex behind the inner shell by >= clearance (multi-direction rays).
# Usage: blender -b prep.blend --python fit_head.py -- <head.mesh> <cands.json> <out_dir> <tag>
import bpy, sys, os, json, math, importlib
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
HEAD, CANDS, OUT, TAG = sys.argv[sys.argv.index("--") + 1:][:4]
os.makedirs(OUT, exist_ok=True)
cands = json.load(open(CANDS))
mask = next(o for o in bpy.data.objects if o.type == 'MESH')
before = set(bpy.data.objects)
pdx.import_meshfile(HEAD, imp_mesh=True, imp_skel=True, imp_locs=False)
new = [o for o in bpy.data.objects if o not in before]
rig = next(o for o in new if o.type == 'ARMATURE')
head = next(o for o in new if o.type == 'MESH')
head.modifiers.clear()
eyeb = rig.data.bones["bn_h_eye_l_main"]
EYE_Z = (rig.matrix_world @ eyeb.head_local).z
hw = [head.matrix_world @ v.co for v in head.data.vertices]
hn = [(head.matrix_world.to_3x3() @ v.normal).normalized() for v in head.data.vertices]
HTOP = max(p.z for p in hw)
print("HEAD", TAG, "eye z %.2f top %.2f" % (EYE_Z, HTOP))
mw = [v.co.copy() for v in mask.data.vertices]
polys = [tuple(p.vertices) for p in mask.data.polygons]
MAIN_EYE_Z = cands["mask_eye_z"]
flap_x = cands["flap_inner_x"]

def build_bvh(s, ty, tz):
    vs = [Vector((p.x * s, p.y * s + ty, p.z * s + tz)) for p in mw]
    return BVHTree.FromPolygons(vs, polys), vs

DIRS = []
for ax, ang in ((None, 0), ('Z', 30), ('Z', -30), ('X', 25), ('X', -25), ('Z', 55), ('Z', -55)):
    d = Vector((0, -1, 0))
    if ax:
        d = Matrix.Rotation(math.radians(ang), 3, ax) @ d
    DIRS.append(d.normalized())

PAR_DIRS = [Vector((1, 0.013, 0.021)).normalized(), Vector((0.011, 0.017, 1)).normalized(), Vector((-0.7, 0.31, -0.64)).normalized()]
def crossings(bvh, p, d):
    n = 0; q = p
    for _ in range(40):
        hit = bvh.ray_cast(q + d * 1e-4, d, 200.0)
        if hit[0] is None:
            break
        n += 1; q = hit[0]
    return n
def inside_solid(bvh, p):
    return sum(crossings(bvh, p, d) % 2 for d in PAR_DIRS) >= 2

def check(s, ty, tz, verbose=False):
    bvh, vs = build_bvh(s, ty, tz)
    pen = 0; minc = 1e9; worst = None; covered = 0; front = 0
    fwd = Vector((0, -1, 0)); back = Vector((0, 1, 0))
    for p, n in zip(hw, hn):
        if p.y > 4.0 or p.z < 28.0:
            continue
        need = cands["clear_scalp"] if p.z > EYE_Z + cands["scalp_above_eye"] else cands["clear_face"]
        isfront = p.y < -5.0 and abs(p.x) < 6.5 and p.z > 34
        front += isfront
        hf = bvh.ray_cast(p + fwd * 1e-4, fwd, 200.0)
        if isfront and hf[0] is not None:
            covered += 1
        bad = inside_solid(bvh, p)
        if not bad and hf[0] is None:
            hb = bvh.ray_cast(p + back * 1e-4, back, 4.0)
            bad = hb[0] is not None and hb[1].dot(back) < 0      # mask surface right behind: poked through
        if bad:
            pen += 1
            if verbose and pen < 8:
                print("   pen at", [round(c, 2) for c in p])
            continue
        loc, nrm, idx, dist = bvh.find_nearest(p)
        margin = dist - need
        if margin < minc:
            minc = margin; worst = (tuple(round(c, 2) for c in p), round(dist, 3))
    return pen, minc, worst, covered / max(front, 1)

def solve_ty(s, tz, iters=14):
    lo, hi = cands["ty_front"], cands["ty_back"]       # lo = far in front (safe), hi = far back
    pen, minc, _, _ = check(s, lo, tz)
    if pen or minc < 0:
        return None
    for _ in range(iters):
        mid = (lo + hi) / 2
        pen, minc, _, _ = check(s, mid, tz)
        if pen == 0 and minc >= 0:
            lo = mid
        else:
            hi = mid
    return lo

res = []
for s in cands["scales"]:
    best = None
    for dz in cands["eye_dz"]:
        tz = EYE_Z + dz - MAIN_EYE_Z * s
        ty = solve_ty(s, tz, 10)
        print("  try s", s, "eye_dz", dz, "ty", None if ty is None else round(ty, 2))
        if ty is not None and (best is None or ty > best[1] + 0.05):
            best = (dz, ty, tz)
    if best is None:
        print("SCALE", s, "no safe placement"); continue
    dz, _, tz = best
    lo = solve_ty(s, tz, 18)
    pen, minc, worst, cov = check(s, lo, tz, True)
    bvh, vs = build_bvh(s, lo, tz)
    xs = [v.x for v in vs]; ys = [v.y for v in vs]; zs = [v.z for v in vs]
    r = {"scale": s, "eye_dz": dz, "ty": lo, "tz": tz, "pen": pen, "margin": minc, "worst": worst, "front_cover": round(cov, 3),
         "bounds": [[round(min(xs), 2), round(min(ys), 2), round(min(zs), 2)], [round(max(xs), 2), round(max(ys), 2), round(max(zs), 2)]]}
    # how deep the side flaps sink into the head (head vertices inside flap x-range and behind flap front)
    res.append(r)
    print("FIT", json.dumps(r))
json.dump({"tag": TAG, "eye_z": EYE_Z, "head_top": HTOP, "fits": res}, open(os.path.join(OUT, f"fit_{TAG}.json"), "w"), indent=1)

# previews: head grey + mask textured, for each fit
tex = cands["preview_tex"]
img = bpy.data.images.load(tex)
mm = bpy.data.materials.new("mask"); mm.use_nodes = True
tn = mm.node_tree.nodes.new("ShaderNodeTexImage"); tn.image = img
bsdf = next(x for x in mm.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
mm.node_tree.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
mask.data.materials.clear(); mask.data.materials.append(mm)
hm = bpy.data.materials.new("skin"); hm.diffuse_color = (0.75, 0.55, 0.45, 1)
head.data.materials.clear(); head.data.materials.append(hm)
for o in new:
    if o.type == 'MESH' and o != head:
        o.hide_render = True
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = 500; sc.render.resolution_y = 600
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = 40; cd.clip_end = 1000
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, 0, 45))
for r in res:
    s, ty, tz = r["scale"], r["ty"], r["tz"]
    mask.matrix_world = Matrix.Translation((0, ty, tz)) @ Matrix.Scale(s, 4)
    for name, dv in {"front": (0, -1, 0.05), "q34": (-0.7, -0.75, 0.15), "side": (-1, 0, 0.05)}.items():
        dv = Vector(dv).normalized()
        cam.location = tgt + dv * 300
        cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(OUT, f"{TAG}_s{s}_{name}.png")
        bpy.ops.render.render(write_still=True)
print("FIT_DONE")
