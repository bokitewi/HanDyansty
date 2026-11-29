import numpy as np
from PIL import Image
from proj import project, sample
def frames(d):
    p=d["0_p"].reshape(-1,3); t=d["0_tri"].reshape(-1,3); n=d["0_n"].reshape(-1,3); ta=d["0_ta"].reshape(-1,4); u=d["0_u0"].reshape(-1,2)
    return p,t,n,ta,u
def shade(npz, normal_png, out, mask_png=None, x0=-24,x1=24,y0=108,y1=158,step=0.1, L=(-0.4,0.5,-0.75)):
    d=np.load(npz); p,t,n,ta,u=frames(d)
    uvp,z,tri=project(p,t,u,x0,x1,y0,y1,step)
    ok=tri>=0; ti=np.maximum(tri,0)
    # per-pixel barycentric-free: average vertex frames of triangle
    N=n[t[ti]].mean(-2); T=ta[t[ti]][...,:3].mean(-2); w=np.sign(ta[t[ti]][...,3].mean(-1))
    N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; T=T-(T*N).sum(-1,keepdims=True)*N; T/=np.linalg.norm(T,axis=-1,keepdims=True)+1e-9
    B=np.cross(N,T)*w[...,None]
    nm=np.array(Image.open(normal_png).convert("RGBA")).astype(float)/255
    s=sample(nm,uvp)
    nx=s[...,1]*2-1; ny=-(s[...,3]*2-1); nz=np.sqrt(np.clip(1-nx*nx-ny*ny,0,1))
    W=nx[...,None]*T+ny[...,None]*B+nz[...,None]*N
    L=np.array(L); L=L/np.linalg.norm(L)
    sh=np.clip((W*L).sum(-1),0,1)
    img=np.zeros(sh.shape+(3,))
    base=np.array([.75,.75,.75])
    if mask_png:
        mk=np.array(Image.open(mask_png).convert("RGBA")).astype(float)/255; ms=sample(mk,uvp)
        col=np.zeros(sh.shape+(3,)); col[:]=(.25,.2,.2)
        for ch,cc in ((1,(.75,.2,.15)),(2,(.95,.93,.9))):
            a=ms[...,ch:ch+1]; col=col*(1-a)+np.array(cc)*a
        base=col
    img=base*(0.15+0.85*sh[...,None])
    img[~ok]=(0.1,0.25,0.1)
    Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)).save(out)
