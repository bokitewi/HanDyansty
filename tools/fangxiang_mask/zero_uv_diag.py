import bpy, sys, importlib
pdx = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_blender.blender_import_export")
p = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
pdx.import_meshfile(p, imp_mesh=True, imp_skel=False, imp_locs=False)
o = next(x for x in bpy.data.objects if x.type == 'MESH')
me = o.data; me.calc_loop_triangles(); uv = me.uv_layers[0].data
for t in me.loop_triangles:
    a, b, c = (uv[l].uv for l in t.loops)
    ar = abs((b - a).cross(c - a)) / 2
    if ar < 5e-9:
        print("ZUV area_uv %.2e area3d %.4f" % (ar, t.area), "uv", [tuple(round(x, 5) for x in u) for u in (a, b, c)], "pos", [tuple(round(x, 2) for x in me.vertices[i].co) for i in t.vertices])
