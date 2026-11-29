import numpy as np
from PIL import Image, ImageDraw
def load(fn="gf.npz", mask="m_clothes_sec_hd_han_guanfu_01_masks.png"):
    d=np.load(fn); p=d["0_p"].reshape(-1,3); t=d["0_tri"].reshape(-1,3); u=d["0_u0"].reshape(-1,2)
    m=np.array(Image.open(mask).convert("RGBA")).astype(float)/255
    H,W=m.shape[:2]; c=m[np.clip((u[:,1]*H).astype(int),0,H-1),np.clip((u[:,0]*W).astype(int),0,W-1)]
    return d,p,t,u,c
def plot(fn,p,t,sel,i,j,col,lo,hi,S=14,labels=False,flipx=False):
    w=int((hi[0]-lo[0])*S)+20; h=int((hi[1]-lo[1])*S)+20
    im=Image.new("RGB",(w,h),"white"); dr=ImageDraw.Draw(im)
    def P(v):
        x=v[i]; x=-x if flipx else x
        return (10+(x-lo[0])*S, 10+(hi[1]-v[j])*S)
    for tr in t:
        if sel[tr].all():
            q=[P(p[k]) for k in tr]; dr.polygon(q,outline=(170,170,170))
    for k in np.where(sel)[0]:
        x,y=P(p[k]); cc=tuple(int(255*a) for a in col[k]); dr.ellipse([x-3,y-3,x+3,y+3],fill=cc)
        if labels: dr.text((x+3,y-5),str(k),fill=(0,0,150))
    im.save(fn)
def colors(c):
    return np.where(c[:,1:2]>.5,[[.85,.1,.1]],np.where(c[:,2:3]>.5,[[.1,.5,1]],[[.25,.25,.25]]))
