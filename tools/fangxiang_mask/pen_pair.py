import bpy, sys, importlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
MASK, HEAD = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(p):
    b = set(bpy.data.objects); pdx.import_meshfile(p, imp_mesh=True, imp_skel=False, imp_locs=False)
    return next(o for o in bpy.data.objects if o not in b and o.type == 'MESH')
m = imp(MASK); h = imp(HEAD)
mv = [m.matrix_world @ v.co for v in m.data.vertices]
m.data.calc_loop_triangles()
bvh = BVHTree.FromPolygons(mv, [tuple(t.vertices) for t in m.data.loop_triangles])
D = [Vector((1, 0.013, 0.021)).normalized(), Vector((0.011, 0.017, 1)).normalized(), Vector((-0.7, 0.31, -0.64)).normalized()]
def cross(p, d):
    n = 0; q = p
    for _ in range(60):
        hit = bvh.ray_cast(q + d * 1e-4, d, 300)
        if hit[0] is None: break
        n += 1; q = hit[0]
    return n
pen = 0; near = 1e9; poke = 0
for v in h.data.vertices:
    p = h.matrix_world @ v.co
    if p.y > 4 or p.z < 28: continue
    if sum(cross(p, d) % 2 for d in D) >= 2:
        pen += 1; continue
    fwd = bvh.ray_cast(p + Vector((0, -1e-4, 0)), Vector((0, -1, 0)), 200)
    if fwd[0] is None:
        hb = bvh.ray_cast(p + Vector((0, 1e-4, 0)), Vector((0, 1, 0)), 4)
        if hb[0] is not None and hb[1].y < 0: poke += 1; continue
    near = min(near, bvh.find_nearest(p)[3])
print("PAIR", MASK.split("/")[-1], "inside_solid", pen, "poke_through", poke, "min_gap %.3f" % near)
