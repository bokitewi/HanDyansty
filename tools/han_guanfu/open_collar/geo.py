import sys, numpy as np, os, shutil
from bl_ext.user_default.io_pdx_mesh import pdx_data
ZC=-2.5
def sstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def delta(p, K):
    x,y,z=p[:,0],p[:,1],p[:,2]
    dx,dz=x,z-ZC; r=np.hypot(dx,dz)+1e-9; th=np.arctan2(dx,-dz)
    front=np.clip(np.cos(th),0,1)
    w=sstep(K['y0'],K['y1'],y)*(1-sstep(K['r0'],K['r1'],r))
    dr=(K['rad']+K['radf']*front)*w
    dy=(-(y-K['y0'])*K['comp']-K['drop']*front**K['fp'])*w
    d=np.zeros_like(p)
    d[:,0]=dx/r*dr; d[:,2]=dz/r*dr; d[:,1]=dy
    return d,w
def normals(p,t,n_old,w):
    # face-weighted, welded by position
    key={}; wid=np.zeros(len(p),int)
    for i,q in enumerate(np.round(p,3)):
        wid[i]=key.setdefault(tuple(q),len(key))
    fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    acc=np.zeros((len(key),3))
    for k in range(3): np.add.at(acc,wid[t[:,k]],fn)
    vn=acc[wid]; vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
    # keep orientation consistent with old normal (double-sided / split verts)
    flip=(vn*n_old).sum(1)<0; vn[flip]*=-1
    # only per-vertex (unwelded) face normal for verts where welded disagrees strongly
    out=n_old.copy(); m=w>1e-3
    # blend: rotate old normal by the change of the face-average normal (preserves split/hard normals)
    acc_old=np.zeros((len(key),3))
    return vn, m
def run(src_dir, dst_dir, base, K):
    os.makedirs(dst_dir,exist_ok=True)
    root=pdx_data.read_meshfile(os.path.join(src_dir,base+".mesh"))
    mesh=list(root.find('object'))[0].find('mesh')
    p0=np.array(mesh.get('p')).reshape(-1,3); t=np.array(mesh.get('tri')).reshape(-1,3)
    D,w=delta(p0,K)
    print("moved verts",(w>1e-3).sum(),"max |d|",np.abs(D).max(0))
    files=[base]+[base+"_bs_"+s for s in ("dwarf","fat","gaunt","infant","musc","old")]
    for f in files:
        rr=pdx_data.read_meshfile(os.path.join(src_dir,f+".mesh"))
        mm=list(rr.find('object'))[0].find('mesh')
        p=np.array(mm.get('p')).reshape(-1,3)
        assert p.shape==p0.shape,(f,p.shape)
        # bs files: same delta scaled by how much that bs's local frame matches (simple add)
        pn=p+D
        n_old=np.array(mm.get('n')).reshape(-1,3)
        # recompute normals from old & new geometry; apply the rotation old->new face-avg normal to old normals
        a_old,_=normals(p,t,n_old,w); a_new,m=normals(pn,t,n_old,w)
        nn=n_old.copy()
        for i in np.where(m)[0]:
            u=a_old[i]; v=a_new[i]; c=np.cross(u,v); s=np.linalg.norm(c); cth=float(u@v)
            if s<1e-8: continue
            k=c/s; ang=np.arctan2(s,cth); vec=n_old[i]
            nn[i]=vec*np.cos(ang)+np.cross(k,vec)*np.sin(ang)+k*(k@vec)*(1-np.cos(ang))
        nn/=np.linalg.norm(nn,axis=1,keepdims=True)
        mm.set('p',pn.astype(np.float32).ravel().tolist()); mm.set('n',nn.astype(np.float32).ravel().tolist())
        ta=mm.get('ta')
        if ta is not None:
            ta=np.array(ta).reshape(-1,4); T=ta[:,:3]
            T=T-(T*nn).sum(1,keepdims=True)*nn; T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-12
            ta[:,:3]=T; mm.set('ta',ta.astype(np.float32).ravel().tolist())
        # bounds
        aabb=mm.find('aabb')
        if aabb is not None:
            aabb.set('min',pn.min(0).tolist()); aabb.set('max',pn.max(0).tolist())
        bs=mm.get('boundingsphere')
        if bs is not None:
            ctr=(pn.min(0)+pn.max(0))/2; rad=float(np.linalg.norm(pn-ctr,axis=1).max()); mm.set('boundingsphere',ctr.tolist()+[rad])
        pdx_data.write_meshfile(os.path.join(dst_dir,f+".mesh"),rr)
        print("wrote",f)
if __name__=="__main__":
    a=sys.argv[sys.argv.index("--")+1:]
    import json
    run(a[0],a[1],a[2],json.loads(a[3]))
