# Blender: rasterise map1 triangles of the robe onto the mask grid, write per-texel height (z) map + coverage.
# usage: blender -b --factory-startup -P bake_hem_band.py -- <mesh> <W> <H> <out.npz>
import bpy, sys, importlib, numpy as np
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
mesh, W, H, out = sys.argv[sys.argv.index("--") + 1:][:4]
W, H = int(W), int(H)
bpy.ops.wm.read_factory_settings(use_empty=True)
pdx.import_meshfile(mesh, imp_mesh=True, imp_skel=False, imp_locs=False)
o = [o for o in bpy.data.objects if o.type == 'MESH'][0]
me = o.data; me.calc_loop_triangles()
uvl = me.uv_layers[0].data
co = np.array([v.co for v in me.vertices])
zmap = np.full((H, W), np.inf, np.float32)
for t in me.loop_triangles:
    P = np.array([[uvl[l].uv.x * W - 0.5, (1 - uvl[l].uv.y) * H - 0.5] for l in t.loops])
    Z = np.array([co[v][2] for v in t.vertices])
    x0, y0 = np.floor(P.min(0)).astype(int); x1, y1 = np.ceil(P.max(0)).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, W - 1), min(y1, H - 1)
    if x1 < x0 or y1 < y0: continue
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    a, b, c = P
    d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(d) < 1e-12: continue
    l0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d
    l1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d
    l2 = 1 - l0 - l1
    eps = -0.02
    inside = (l0 >= eps) & (l1 >= eps) & (l2 >= eps)
    z = l0 * Z[0] + l1 * Z[1] + l2 * Z[2]
    sub = zmap[y0:y1 + 1, x0:x1 + 1]
    upd = inside & (z < sub)
    sub[upd] = z[upd]
np.savez(out, zmap=zmap, zmin=co[:, 2].min(), zmax=co[:, 2].max())
print("BAKE done zmin", co[:, 2].min(), "covered", np.isfinite(zmap).sum())
