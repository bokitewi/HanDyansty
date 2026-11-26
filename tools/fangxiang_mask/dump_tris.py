# Dump every loop triangle of the (single) mask mesh: UVs, world positions, source polygon island id.
# Usage: blender -b <file.blend> --python dump_tris.py -- <face_island.json or -> <out.npz>
import bpy, sys, json
import numpy as np
argv = sys.argv[sys.argv.index("--") + 1:]
fi_path, out = argv[0], argv[1]
o = next(x for x in bpy.data.objects if x.type == 'MESH')
me = o.data
me.calc_loop_triangles()
M = o.matrix_world
uv = me.uv_layers.active.data
fi = json.load(open(fi_path)) if fi_path != "-" else None
pid_attr = me.attributes.get("isl")
T = len(me.loop_triangles)
U = np.zeros((T, 3, 2), np.float32); P = np.zeros((T, 3, 3), np.float32); I = np.zeros(T, np.int32)
co = [M @ v.co for v in me.vertices]
for k, t in enumerate(me.loop_triangles):
    for j in range(3):
        U[k, j] = uv[t.loops[j]].uv
        P[k, j] = co[t.vertices[j]]
    if pid_attr is not None:
        I[k] = pid_attr.data[t.polygon_index].value
    elif fi is not None:
        I[k] = fi[str(t.polygon_index)]
    else:
        I[k] = -1
np.savez_compressed(out, uv=U, pos=P, isl=I)
print("DUMPED", T)
