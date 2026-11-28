import bpy, sys
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, r"E:\documents\Paradox Interactive\Crusader Kings III\mod\tools")
from hd_tw3k_common import rmv2mod, reset
S = Path(r"D:\Temp\claude\a0326a8cf90d9153\8920cf31-1e20-464b-9cc0-8eda6c2aa90f\scratchpad\jtdd")
H = S/"out/files/variantmeshes/_variantmodels/character/human/male/chinese/components/bjmy/helmets"
reset()
rmv2mod.import_file(bpy.context, str(H/"bmj.rigid_model_v2"), {"import_lods":"FIRST","build_materials":False,"create_attach_empties":False,"attach_armature":False,"global_scale":100.0})
o=[x for x in bpy.data.objects if x.type=="MESH"][0]
bvh=BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
rows=[]
for z in np.arange(150,170.01,0.5):
    line=""
    for x in np.arange(-8,8.01,0.5):
        loc,n,i,d=bvh.ray_cast(Vector((x,-30,z)),Vector((0,1,0)))
        line += "#" if loc is not None else "."
    rows.append("%5.1f %s"%(z,line))
print("\n".join(rows[::-1]))
