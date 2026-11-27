# Reshape the purchased mask into the 方相氏 mask (source units, before fitting to a head).
#  1. bake the world matrix, store the source UV island id per face ("isl")
#  2. delete the five-skull crown (islands below), fill the 5 holes with relaxed patches, UVs into plain band green
#  3. flatten the third eye (it is repainted later as a green plate carrying two small painted eyes)
#  4. main eyes (islands 27 / 28): narrower and longer, outer corner raised; UVs untouched (iris squashes with them)
#  5. recalc normals outward, save .blend
# Usage: blender -b src_import.blend --python prep_mask.py -- <face_island.json> <prep_params.json> <out.blend>
import bpy, bmesh, sys, json, math
from mathutils import Vector, kdtree
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]
FI, PARAMS, OUT = argv[:3]
prm = json.load(open(PARAMS))
fi = json.load(open(FI))
obj = next(o for o in bpy.data.objects if o.type == 'MESH')
me = obj.data
me.transform(obj.matrix_world)
obj.matrix_world.identity()

bm = bmesh.new(); bm.from_mesh(me)
bm.faces.ensure_lookup_table()
L_ISL = bm.faces.layers.int.new("isl")
for f in bm.faces:
    f[L_ISL] = fi[str(f.index)]
uvl = bm.loops.layers.uv.active

# ------------------------------------------------------------------ 2. skulls
SKULL = set(prm["skull_islands"])
dele = [f for f in bm.faces if f[L_ISL] in SKULL]
bmesh.ops.delete(bm, geom=dele, context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')

def boundary_loops(bm):
    seen = set(); loops = []
    for e in bm.edges:
        if not e.is_boundary or e.index in seen:
            continue
        # walk the loop in order
        start = e.verts[0]; prev = None; v = start; order = []; ecur = e
        while True:
            order.append(v); seen.add(ecur.index)
            nxt = ecur.other_vert(v)
            cand = [x for x in nxt.link_edges if x.is_boundary and x.index not in seen]
            v = nxt
            if v == start or not cand:
                break
            ecur = cand[0]
        loops.append(order)
    return loops

bm.edges.index_update()
holes = [lp for lp in boundary_loops(bm) if len(lp) >= 20]
print("STAT skull holes", len(holes), [len(h) for h in holes])
G = prm["green_uv"]                       # u0, v0, u1, v1 of a plain green square in the band texture
gc = Vector(((G[0] + G[2]) / 2, (G[1] + G[3]) / 2)); gsz = min(G[2] - G[0], G[3] - G[1])
K = 4                                      # interior rings per patch
patch_faces = []
for hk, lp in enumerate(holes):
    n = len(lp)
    c = sum((v.co for v in lp), Vector()) / n
    rings = [lp]
    for j in range(1, K + 1):
        t = j / (K + 1)
        rings.append([bm.verts.new(v.co.lerp(c, t)) for v in lp])
    cv = bm.verts.new(c)
    new_faces = []
    for j in range(K):
        a, b = rings[j], rings[j + 1]
        for i in range(n):
            i2 = (i + 1) % n
            new_faces.append(bm.faces.new((a[i], a[i2], b[i2], b[i])))
    last = rings[K]
    for i in range(n):
        new_faces.append(bm.faces.new((last[i], last[(i + 1) % n], cv)))
    interior = [v for r in rings[1:] for v in r] + [cv]
    # relax interior (boundary fixed): harmonic membrane
    for _ in range(300):
        newpos = {}
        for v in interior:
            nb = [e.other_vert(v).co for e in v.link_edges]
            newpos[v] = sum(nb, Vector()) / len(nb)
        for v, p in newpos.items():
            v.co = p
    # planar UV projection into the green square
    pts = np.array([v.co[:] for v in lp]); cc = pts.mean(0)
    _, _, vt = np.linalg.svd(pts - cc)
    e1, e2 = Vector(vt[0]), Vector(vt[1])
    allv = set(v for f in new_faces for v in f.verts)
    ext = max(max(abs((v.co - Vector(cc)).dot(e1)), abs((v.co - Vector(cc)).dot(e2))) for v in allv)
    s_uv = 0.45 * gsz / ext
    for f in new_faces:
        f[L_ISL] = 900 + hk
        f.smooth = True
        for e in f.edges:
            e.smooth = True
        for l in f.loops:
            q = l.vert.co - Vector(cc)
            l[uvl].uv = (gc.x + q.dot(e1) * s_uv, gc.y + q.dot(e2) * s_uv)
    patch_faces += new_faces
print("STAT patch faces", len(patch_faces))

# ------------------------------------------------------------------ 3. flatten the third eye
TE = prm["third_eye"]; tcx, tcz = TE["x"], TE["z"]
R_IN, R_OUT, R_FIT = prm["flatten_r_in"], prm["flatten_r_out"], prm["flatten_fit_r"]
fore = set(v for f in bm.faces if f[L_ISL] == TE["island"] for v in f.verts)
# local frame of the (steeply sloped) forehead: fit a plane to the ring around the eye, height along its normal
ring = [v.co.copy() for v in fore if R_OUT <= math.hypot(v.co.x - tcx, v.co.z - tcz) < R_FIT]
rc = np.array([p[:] for p in ring]); c0 = rc.mean(0)
_, _, vt = np.linalg.svd(rc - c0)
N = Vector(vt[2]); N = N if N.y < 0 else -N            # outward = toward the viewer (-Y)
E1 = Vector((1, 0, 0)) - N * N.x; E1.normalize(); E2 = N.cross(E1)
near = [v for v in fore if abs(v.co.x - tcx) < 200 and abs(v.co.z - tcz) < 200]
C = sum((v.co for v in near), Vector()) / len(near)
def to_l(p):
    q = p - C
    return q.dot(E1), q.dot(E2), q.dot(N)
def from_l(a, b, h):
    return C + E1 * a + E2 * b + N * h
def feats(a, b):
    a = a / 1000.0; b = b / 1000.0
    return [1, a, b, a * a, b * b, a * b, a * a * b, b * b * a, b ** 3, a ** 4]
A, bb = [], []
loc = {v: to_l(v.co) for v in fore}
for v, (a, b, h) in loc.items():
    r = math.hypot(a, b)
    if R_OUT <= r < R_FIT:
        A.append(feats(a, b)); bb.append(h)
coef = np.linalg.lstsq(np.array(A), np.array(bb), rcond=None)[0]
fit_h = lambda a, b: float(np.dot(feats(a, b), coef))
inner = [v for v, (a, b, h) in loc.items() if math.hypot(a, b) < R_IN]
inner_set = set(inner)
# untangle the collapsed eyeball / socket walls: harmonic relaxation in the tangent plane, boundary fixed
ab = {v: [loc[v][0], loc[v][1]] for v in fore}
for _ in range(prm.get("flatten_relax_iters", 200)):
    new = {}
    for v in inner:
        nb = [e.other_vert(v) for e in v.link_edges]
        ps = [ab[u] if u in ab else list(to_l(u.co)[:2]) for u in nb]
        new[v] = [sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)]
    ab.update(new)
moved = 0
for v, (a0, b0, h0) in loc.items():
    r = math.hypot(a0, b0)
    if r >= R_OUT:
        continue
    if v in inner_set:
        a, b = ab[v]
        v.co = from_l(a, b, fit_h(a, b))
    else:
        t = 1 - (r - R_IN) / (R_OUT - R_IN)
        t = t * t * (3 - 2 * t)
        v.co = from_l(a0, b0, h0 + (fit_h(a0, b0) - h0) * t)
    moved += 1
print("STAT third eye flattened verts", moved, "inner", len(inner), "normal", [round(c, 3) for c in N])

# ------------------------------------------------------------------ 4. narrow / elongate the main eyes
SX, SZ, TILT, FALL = prm["eye_sx"], prm["eye_sz"], math.radians(prm["eye_tilt_deg"]), prm["eye_falloff"]
eye_info = {}
for k in prm["eye_islands"]:
    ev = set(v for f in bm.faces if f[L_ISL] == k for v in f.verts)
    xs = [v.co.x for v in ev]; zs = [v.co.z for v in ev]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    s = 1.0 if cx > 0 else -1.0          # outward = +s * x
    half = (max(xs) - min(xs)) / 2
    kd = kdtree.KDTree(len(ev))
    for i, v in enumerate(ev):
        kd.insert(v.co, i)
    kd.balance()
    def target(p):
        u = s * (p.x - cx); t = p.z - cz
        u2 = SX * u + (SX - 1) * half            # inner corner (u = -half) stays put
        t2 = SZ * t
        u3 = u2 * math.cos(TILT) - t2 * math.sin(TILT)
        t3 = u2 * math.sin(TILT) + t2 * math.cos(TILT)
        return Vector((cx + s * u3, p.y, cz + t3))
    cnt = 0
    for v in bm.verts:
        if v in ev:
            w = 1.0
        else:
            _, _, dist = kd.find(v.co)
            if dist >= FALL:
                continue
            w = 1 - dist / FALL
            w = w * w * (3 - 2 * w)
        v.co = v.co.lerp(target(v.co), w); cnt += 1
    eye_info[k] = {"cx": cx, "cz": cz, "half": half, "s": s, "moved": cnt}
print("STAT eyes", eye_info)

# ------------------------------------------------------------------ 4b. ears: cut the hanging lobes, elongate the tips upward
EAR = prm.get("ears")
if EAR:
    RIM = EAR["cap_uv"]                     # u0, v0, u1, v1 of a plain gold rim swatch for the cut caps
    for ear in EAR["sides"]:
        s = ear["side"]; ISL = set(ear["islands"])
        def ear_faces():
            return [f for f in bm.faces if f[L_ISL] in ISL]
        # ---- cut
        fs = ear_faces()
        geom = list(set(fs) | set(e for f in fs for e in f.edges) | set(v for f in fs for v in f.verts))
        zc = EAR["z_cut"]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-4, plane_co=(0, 0, zc), plane_no=(0, 0, 1), clear_inner=True)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        # the plane can graze existing vertices: collapse the resulting micro edges / zero-area slivers
        near_cut = [e for e in bm.edges if all(abs(v.co.z - zc) < 30 for v in e.verts)]
        bmesh.ops.dissolve_degenerate(bm, dist=EAR.get("cut_merge", 3.0), edges=near_cut)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        cut_edges = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z - zc) < 0.5 for v in e.verts)
                     and any(f[L_ISL] in ISL for f in e.link_faces)]
        before = set(bm.faces)
        bmesh.ops.holes_fill(bm, edges=cut_edges, sides=0)
        caps = [f for f in bm.faces if f not in before]
        bmesh.ops.poke(bm, faces=caps)                  # fan from the centre: no near-collinear sliver triangles
        caps = [f for f in bm.faces if f not in before]
        cv = list(set(v for f in caps for v in f.verts))
        cp = np.array([v.co[:] for v in cv]); cc = cp.mean(0)
        _, _, vt = np.linalg.svd(cp - cc)
        e1, e2 = vt[0], vt[1]
        q = {v: ((np.array(v.co[:]) - cc) @ e1, (np.array(v.co[:]) - cc) @ e2) for v in cv}
        ext = max(max(abs(a), abs(b)) for a, b in q.values()) or 1.0
        ru, rv = (RIM[0] + RIM[2]) / 2, (RIM[1] + RIM[3]) / 2
        rs = 0.45 * min(RIM[2] - RIM[0], RIM[3] - RIM[1]) / ext      # uniform scale: no UV slivers
        cap_id = ear["cap_island"]
        ISL.add(cap_id)                                 # caps belong to the ear for the deformations below
        for f in caps:
            f[L_ISL] = cap_id; f.smooth = True
            for l in f.loops:
                a, b = q[l.vert]
                l[uvl].uv = (ru + a * rs, rv + b * rs)
        # ---- weld (vertices shared with non-ear faces) stays fixed
        ev = set(v for f in ear_faces() for v in f.verts)
        weld = [v for v in ev if any(f[L_ISL] not in ISL for f in v.link_faces)]
        kd = kdtree.KDTree(len(weld))
        for i, v in enumerate(weld):
            kd.insert(v.co, i)
        kd.balance()
        wset = set(weld)
        def g(v):
            if v in wset:
                return 0.0
            d = kd.find(v.co)[2]
            t = min(1.0, d / EAR["weld_falloff"])
            return t * t * (3 - 2 * t)
        free = [v for v in ev if v not in wset]
        # ---- round the outer bottom corner (per-column remap of the lowest R)
        bot = [v for v in free if v.co.z < zc + 300]
        xo = max(s * v.co.x for v in bot)
        R = EAR["round_r"]; xcen = xo - R
        for v in free:
            u = s * v.co.x
            if u <= xcen or v.co.z > zc + R:
                continue
            zb = zc + R - math.sqrt(max(0.0, R * R - (u - xcen) ** 2))
            v.co.z = zb + (v.co.z - zc) * (zc + R - zb) / R
        # ---- tip: stretch the free upper part upward into a point, converging toward the tip axis
        XT, ZA, ZS, W, P, CONV = s * EAR["tip_x"], EAR["tip_z"], EAR["tip_start_z"], EAR["tip_half_w"], EAR["tip_pow"], EAR["tip_converge"]
        # ear top per x column (from current geometry)
        col = {}
        for v in ev:
            k = int(round(s * v.co.x / 40))
            col[k] = max(col.get(k, -1e9), v.co.z)
        def ztop(u):
            k = int(round(u / 40))
            for d in (0, 1, -1, 2, -2, 3, -3):
                if k + d in col:
                    return col[k + d]
            return max(col.values())
        H = ZA - ztop(abs(XT))
        moves = {}
        for v in free:
            u = s * v.co.x
            zt = ztop(u)
            if v.co.z <= ZS or zt <= ZS:
                continue
            b = min(1.0, (v.co.z - ZS) / (zt - ZS)); b = b * b * (3 - 2 * b)
            a = max(0.0, 1 - abs(u - abs(XT)) / W) ** P
            gw = g(v)
            dz = H * a * b * gw
            dx = (abs(XT) - u) * CONV * b * gw * min(1.0, a * 3)
            moves[v] = (s * dx, dz)
        for v, (dx, dz) in moves.items():
            v.co.x += dx; v.co.z += dz
        print("STAT ear", s, "cap faces", len(caps), "weld", len(weld), "free", len(free), "outer x %.0f" % xo, "tip H %.0f" % H)

# ------------------------------------------------------------------ 5. clean + normals
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
deg = [f for f in bm.faces if f.calc_area() < 1e-6]
print("STAT degenerate faces", len(deg))
bm.to_mesh(me); bm.free()
me.update()
# carry the island id as a face attribute for later dumps
bpy.ops.wm.save_as_mainfile(filepath=OUT)
json.dump({"eyes": eye_info}, open(OUT.replace(".blend", "_info.json"), "w"), indent=1)
print("PREP_DONE")
