import numpy as np, sys
from PIL import Image
def project(p,t,u,x0,x1,y0,y1,step):
    xs=np.arange(x0,x1,step); ys=np.arange(y1,y0,-step)
    A=p[t[:,0]];B=p[t[:,1]];C=p[t[:,2]]
    # 2D barycentric in xy for all tris, pick min z (front=-z)
    out_uv=np.full((len(ys),len(xs),2),np.nan); out_z=np.full((len(ys),len(xs)),np.inf); out_tri=np.full((len(ys),len(xs)),-1)
    for ti in range(len(t)):
        a,b,c=A[ti],B[ti],C[ti]
        mnx=min(a[0],b[0],c[0]);mxx=max(a[0],b[0],c[0]);mny=min(a[1],b[1],c[1]);mxy=max(a[1],b[1],c[1])
        ix=np.where((xs>=mnx)&(xs<=mxx))[0]; iy=np.where((ys>=mny)&(ys<=mxy))[0]
        if len(ix)==0 or len(iy)==0: continue
        X,Y=np.meshgrid(xs[ix],ys[iy])
        d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-12: continue
        l1=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d
        l2=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d
        l3=1-l1-l2
        ins=(l1>=0)&(l2>=0)&(l3>=0)
        z=l1*a[2]+l2*b[2]+l3*c[2]
        sub_z=out_z[np.ix_(iy,ix)]
        upd=ins&(z<sub_z)
        if not upd.any(): continue
        uv=l1[...,None]*u[t[ti,0]]+l2[...,None]*u[t[ti,1]]+l3[...,None]*u[t[ti,2]]
        sz=sub_z.copy(); sz[upd]=z[upd]; out_z[np.ix_(iy,ix)]=sz
        su=out_uv[np.ix_(iy,ix)]; su[upd]=uv[upd]; out_uv[np.ix_(iy,ix)]=su
        st=out_tri[np.ix_(iy,ix)]; st[upd]=ti; out_tri[np.ix_(iy,ix)]=st
    return out_uv,out_z,out_tri
def sample(img,uv):
    H,W=img.shape[:2]; ok=~np.isnan(uv[...,0])
    out=np.zeros(uv.shape[:2]+img.shape[2:],img.dtype)
    out[ok]=img[(np.clip(uv[ok][:,1],0,.9999)*H).astype(int),(np.clip(uv[ok][:,0],0,.9999)*W).astype(int)]
    return out
