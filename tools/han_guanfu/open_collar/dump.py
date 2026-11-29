import sys, numpy as np
from bl_ext.user_default.io_pdx_mesh import pdx_data
args=sys.argv[sys.argv.index("--")+1:]
root=pdx_data.read_meshfile(args[0])
out={}
for si,shape in enumerate(root.find('object')):
    mesh=shape.find('mesh')
    print("SHAPE",si,shape.tag,[ (k, len(mesh.get(k)) if hasattr(mesh.get(k),'__len__') else mesh.get(k)) for k in mesh.keys()], [c.tag for c in mesh])
    for k in ('p','n','ta','tri','u0'):
        if mesh.get(k) is not None: out[f"{si}_{k}"]=np.array(mesh.get(k))
    sk=mesh.find('skin')
    if sk is not None:
        for k in sk.keys(): out[f"{si}_skin_{k}"]=np.array(sk.get(k)) if hasattr(sk.get(k),'__len__') else np.array([sk.get(k)])
np.savez(args[1],**out)
