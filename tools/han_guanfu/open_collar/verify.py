import sys, numpy as np, os
from bl_ext.user_default.io_pdx_mesh import pdx_data
a=sys.argv[sys.argv.index("--")+1:]; old,new=a
base="m_clothes_sec_hd_han_guanfu_01"
for s in [""]+["_bs_"+k for k in ("dwarf","fat","gaunt","infant","musc","old")]:
    ro=pdx_data.read_meshfile(os.path.join(old,base+s+".mesh")); rn=pdx_data.read_meshfile(os.path.join(new,base+s+".mesh"))
    mo=list(ro.find('object'))[0].find('mesh'); mn=list(rn.find('object'))[0].find('mesh')
    res=[]
    for k in ("tri","u0","u1"):
        res.append(k+("=" if mo.get(k)==mn.get(k) else "DIFF"))
    so,sn=mo.find('skin'),mn.find('skin')
    if so is not None:
        res.append("skin"+("=" if all(so.get(k)==sn.get(k) for k in so.keys()) else "DIFF"))
    po=np.array(mo.get('p')).reshape(-1,3); pn=np.array(mn.get('p')).reshape(-1,3)
    nn=np.array(mn.get('n')).reshape(-1,3)
    res.append(f"moved={(np.linalg.norm(pn-po,axis=1)>1e-4).sum()} maxd={np.linalg.norm(pn-po,axis=1).max():.2f} |n|={np.abs(np.linalg.norm(nn,axis=1)-1).max():.1e} nan={np.isnan(pn).any() or np.isnan(nn).any()}")
    print("CHK",s or "base"," ".join(res), [c.tag for c in mn], list(mn.keys())==list(mo.keys()))
