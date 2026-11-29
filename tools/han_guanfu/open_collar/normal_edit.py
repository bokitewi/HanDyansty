import numpy as np, sys
from PIL import Image
from scipy import ndimage
from common import load
K=float(sys.argv[1]) if len(sys.argv)>1 else 1.5
d=np.load("gf.npz"); p=d["0_p"].reshape(-1,3); t=d["0_tri"].reshape(-1,3); n=d["0_n"].reshape(-1,3); ta=d["0_ta"].reshape(-1,4); u=d["0_u0"].reshape(-1,2)
b=np.load("bake1024.npz"); pos,tri=b["pos"],b["tri"]
isl_t=np.load("tri_island.npy"); isl=np.where(tri>=0,isl_t[np.maximum(tri,0)],-1)
H,W=tri.shape
new=np.array(Image.open("new_masks.png").convert("RGBA")).astype(float)/255
old=np.array(Image.open("m_clothes_sec_hd_han_guanfu_01_masks.png").convert("RGBA")).astype(float)/255
cov=np.load("cov.npy")
nm=np.array(Image.open("m_clothes_sec_hd_han_guanfu_01_normal.png").convert("RGBA")).astype(float)
nx=nm[...,1]/255*2-1; ny=-(nm[...,3]/255*2-1)
# height: red band raised 1, white collar 0.6 (layered), black 0
def height(m): return m[...,1]*1.0+m[...,2]*0.6
h=ndimage.gaussian_filter(height(new),0.7)
h0=ndimage.gaussian_filter(height(old),0.7)
# per-triangle frames and jacobian (pixel space)
ti=np.maximum(tri,0); ok=tri>=0
P=p[t]; Q=u[t]*[W,H]
dP=np.stack([P[:,1]-P[:,0],P[:,2]-P[:,0]],-1)          # (nt,3,2)
dQ=np.stack([Q[:,1]-Q[:,0],Q[:,2]-Q[:,0]],-1)          # (nt,2,2)
det=np.linalg.det(dQ); good=np.abs(det)>1e-9
iQ=np.zeros_like(dQ); iQ[good]=np.linalg.inv(dQ[good])
J=dP@iQ                                                # (nt,3,2): dP/dqx, dP/dqy
N=n[t].mean(1); N/=np.linalg.norm(N,axis=1,keepdims=True)
T=ta[t][:,:,:3].mean(1); T-= (T*N).sum(1,keepdims=True)*N; T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9
w=np.sign(ta[t][:,:,3].mean(1)); Bt=np.cross(N,T)*w[:,None]
def grad(hh):
    gx=np.zeros_like(hh); gy=np.zeros_like(hh)
    same_r=np.zeros_like(ok); same_r[:,:-1]=ok[:,:-1]&ok[:,1:]&(isl[:,:-1]==isl[:,1:])
    same_d=np.zeros_like(ok); same_d[:-1,:]=ok[:-1,:]&ok[1:,:]&(isl[:-1,:]==isl[1:,:])
    fr=np.zeros_like(hh); fr[:,:-1]=np.where(same_r[:,:-1],hh[:,1:]-hh[:,:-1],0)
    fd=np.zeros_like(hh); fd[:-1,:]=np.where(same_d[:-1,:],hh[1:,:]-hh[:-1,:],0)
    br=np.zeros_like(hh); br[:,1:]=fr[:,:-1]; bd=np.zeros_like(hh); bd[1:,:]=fd[:-1,:]
    cr=same_r.astype(float); cl=np.zeros_like(cr); cl[:,1:]=cr[:,:-1]
    cd_=same_d.astype(float); cu=np.zeros_like(cd_); cu[1:,:]=cd_[:-1,:]
    gx=(fr+br)/np.maximum(cr+cl,1); gy=(fd+bd)/np.maximum(cd_+cu,1)
    Jt=J[ti]                                            # (H,W,3,2)
    JtJ=np.einsum('hwki,hwkj->hwij',Jt,Jt)
    det=JtJ[...,0,0]*JtJ[...,1,1]-JtJ[...,0,1]**2
    inv=np.stack([np.stack([JtJ[...,1,1],-JtJ[...,0,1]],-1),np.stack([-JtJ[...,1,0],JtJ[...,0,0]],-1)],-2)/np.where(np.abs(det)>1e-12,det,1)[...,None,None]
    gq=np.stack([gx,gy],-1)
    g3=np.einsum('hwki,hwij,hwj->hwk',Jt,inv,gq)       # 3D surface gradient (per unit length)
    return g3
g_new=grad(h); g_old=grad(h0)
# region: changed texels dilated
reg=ndimage.binary_dilation(cov>0,iterations=3)&ok
wreg=ndimage.gaussian_filter(reg.astype(float),1.5)*reg
# remove old relief where old band edge no longer exists: smooth base normal in region where old height gradient was strong but new is not
g_on=np.linalg.norm(g_old,axis=-1); g_nn=np.linalg.norm(g_new,axis=-1)
stale=reg&(ndimage.maximum_filter(g_on,5)>0.05)&(ndimage.maximum_filter(g_nn,5)<0.05)
def mblur(a,mask,s):
    num=ndimage.gaussian_filter(np.where(mask,a,0),s); den=ndimage.gaussian_filter(mask.astype(float),s)
    return np.where(den>1e-3,num/np.maximum(den,1e-3),a)
nxb=nx.copy(); nyb=ny.copy()
for I in np.unique(isl[stale]):
    mk=(isl==I)
    bx=mblur(nx,mk,3.0); by=mblur(ny,mk,3.0)
    s=stale&mk; ws=ndimage.gaussian_filter(stale.astype(float),1.0)[s]
    nxb[s]=nx[s]*(1-ws)+bx[s]*ws; nyb[s]=ny[s]*(1-ws)+by[s]*ws
# add new relief (only where new edges, not where identical to old)
dg=g_new-g_old
T3=T[ti]; B3=Bt[ti]
ax=-K*(dg*T3).sum(-1); ay=-K*(dg*B3).sum(-1)
# 限幅 0.45；UV 接缝 1 像素内不加（雅可比在接缝处不可靠）
mag=np.hypot(ax,ay); sc=np.minimum(1,0.45/np.maximum(mag,1e-9)); ax*=sc; ay*=sc
border=np.zeros_like(ok)
for sh in ((0,1),(0,-1),(1,0),(-1,0)):
    nb=np.roll(np.roll(isl,sh[0],0),sh[1],1); border|=ok&(nb!=isl)
border=ndimage.binary_dilation(border,iterations=1)
ax[border]=0; ay[border]=0
nx2=np.where(reg,nxb+ax*wreg,nx); ny2=np.where(reg,nyb+ay*wreg,ny)
l=np.sqrt(nx2**2+ny2**2); f=np.where(l>0.95,0.95/np.maximum(l,1e-9),1); nx2*=f; ny2*=f
np.savez("ndiag.npz",ax=ax,ay=ay,reg=reg,wreg=wreg,isl=isl,ok=ok)
out=nm.copy()
out[...,1]=np.clip((nx2+1)/2*255+.5,0,255); out[...,3]=np.clip((-ny2+1)/2*255+.5,0,255)
out[...,0]=np.where(reg,out[...,1],nm[...,0])   # R mirrors G in source? keep consistent
Image.fromarray(out.astype(np.uint8),"RGBA").save("new_normal.png")
print("region",reg.sum(),"stale",stale.sum(),"max add",np.abs(ax[reg]).max(),np.abs(ay[reg]).max())
