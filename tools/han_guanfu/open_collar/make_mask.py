import numpy as np, sys
from PIL import Image
from common import load
from bake import bake
from design2 import labels
d,p,t,u,c=load()
isl_t=np.load("tri_island.npy")
SS=2
try:
    b=np.load("bake_ss.npz"); pos,tri=b["pos"],b["tri"]
except Exception:
    pos,tri=bake(p,t,u,1024*SS,512*SS); np.savez("bake_ss.npz",pos=pos,tri=tri)
isl=np.where(tri>=0,isl_t[np.maximum(tri,0)],-1)
lab=labels(pos,isl)
m=np.array(Image.open("m_clothes_sec_hd_han_guanfu_01_masks.png").convert("RGBA")).astype(float)
H,W=m.shape[:2]
# supersampled per-channel coverage
G=np.zeros(lab.shape); B=np.zeros(lab.shape); setm=lab>0
G[lab==2]=255; B[lab==3]=255
def down(a): return a.reshape(H,SS,W,SS).mean((1,3))
cov=down(setm.astype(float))
Gd=down(G); Bd=down(B)
new=m.copy()
# where partially covered: blend with original
new[...,1]=np.where(cov>0,(Gd+(1-cov)*m[...,1]),m[...,1])
new[...,2]=np.where(cov>0,(Bd+(1-cov)*m[...,2]),m[...,2])
new=np.clip(new+.5,0,255).astype(np.uint8)
Image.fromarray(new).save("new_masks.png")
np.save("cov.npy",cov)
f=new.astype(float)/255
cc=np.zeros(f.shape[:2]+(3,)); cc[:]=(0.12,0.08,0.08)
for ch,col in ((1,(0.7,0.17,0.12)),(2,(0.95,0.93,0.9))):
    a=f[...,ch:ch+1]; cc=cc*(1-a)+np.array(col)*a
Image.fromarray((cc*255).astype(np.uint8)).save("prev_new.png")
print("changed texels",(cov>0).sum())
