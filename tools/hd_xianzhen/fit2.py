import bpy, sys, json, itertools
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, r"E:\documents\Paradox Interactive\Crusader Kings III\mod\tools")
from hd_tw3k_common import import_pdx, reset, rmv2mod
S = Path(r"D:\Temp\claude\a0326a8cf90d9153\8920cf31-1e20-464b-9cc0-8eda6c2aa90f\scratchpad\jtdd")
G = Path(r"D:\SteamLibrary\steamapps\common\Crusader Kings III\game\gfx\models\portraits")
H = S/"out/files/variantmeshes/_variantmodels/character/human/male/chinese/components/bjmy/helmets"
def rm(p):
    before=set(bpy.data.objects)
    rmv2mod.import_file(bpy.context, str(p), {"import_lods":"FIRST","build_materials":False,"create_attach_empties":False,"attach_armature":False,"global_scale":100.0})
    return [o for o in bpy.data.objects if o not in before and o.type=="MESH"]
def tris(objs):
    V=[];T=[]
    for o in objs:
        o.data.calc_loop_triangles(); off=len(V)
        V += [tuple(o.matrix_world@v.co) for v in o.data.vertices]
        T += [tuple(off+i for i in t.vertices) for t in o.data.loop_triangles]
    return np.array(V), T
out={}
for sex in ["male","female"]:
    reset()
    hm,_=import_pdx(G/f"{sex}_head/{sex}_head.mesh")
    HP=np.array([list(hm[0].matrix_world@v.co) for v in hm[0].data.vertices])
    em,_=import_pdx(G/f"{sex}_head/{sex}_eyes.mesh")
    EP=np.array([list(em[0].matrix_world@v.co) for v in em[0].data.vertices]); R=EP[EP[:,0]>0]
    ecx=float(R[:,0].mean()); eyez=float(R[:,2].mean()); print(sex,"eye center",ecx,eyez,float(R[:,1].min()))
    HP=HP[HP[:,2]>eyez-14]  # skull+face above upper lip-ish/jaw
    c=np.array([0.0,-1.0,eyez-2.0])
    reset()
    hel=rm(H/"xianzhenkui.rigid_model_v2"); msk=rm(H/"bmj.rigid_model_v2")
    VH,TH=tris(hel); VM,TM=tris(msk)
    res=[]
    s0=ecx/3.6
    for s in [s0*k for k in (1.0,1.03,1.06,1.09,1.12)]:
        for ty in np.arange(-4,2.01,0.25):
            for tz in [0.0]:
                # base map: tw (x,y,z) -> s*(x,y,z) + T ; T z chosen so tw z 162 -> eyez
                T=np.array([0, ty, eyez - 162.8*s + tz])
                vh=VH*s+T; vm=VM*s+T
                bh=BVHTree.FromPolygons([tuple(v) for v in vh],TH); bm=BVHTree.FromPolygons([tuple(v) for v in vm],TM)
                cl=[];pen=0;miss=0
                for v in HP[::3]:
                    d=v-c; L=np.linalg.norm(d); dn=Vector(d/L)
                    best=None
                    for b in (bh,bm):
                        loc,n,i,dist=b.ray_cast(Vector(c),dn)
                        if loc is not None and (best is None or dist<best): best=dist
                    if best is None: miss+=1; continue
                    k=best-L; cl.append(k)
                cl=np.array(cl)
                res.append([round(s,2),ty,tz,int((cl<0).sum()),int((cl<0.6).sum()),round(float(np.percentile(cl,5)),2),round(float(np.median(cl)),2),miss,len(cl)])
    res.sort(key=lambda r:(r[0],r[1]))
    out[sex]=res
    print(sex, *res[:12], sep="\n")
Path(S/"fit.json").write_text(json.dumps(out,indent=1))
