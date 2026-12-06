import numpy as np, pickle, colorsys
from PIL import Image, ImageDraw, ImageFont
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
P=pickle.load(open('plan.pkl','rb')); res=pickle.load(open('stats.pkl','rb'))
vland,vo,mland,mo=pickle.load(open('lands.pkl','rb')); lab=np.load('vproj.npy'); vb=pickle.load(open('vb.pkl','rb'))
mi=np.load('mod_ids.npy'); H,W=mland.shape; msub=mi[mo[0]:mo[0]+H,mo[1]:mo[1]+W]
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
p2c={}
for p,r in res.items(): p2c[p]=P['A'].get(p,r[1])
cs=sorted(set(p2c.values())); ci={c:i+1 for i,c in enumerate(cs)}
lut=np.zeros(msub.max()+1,np.int32); dl=np.zeros(msub.max()+1,np.int32)
ds=sorted({anc(vT,c,'d_') for c in cs}); di={d:i+1 for i,d in enumerate(ds)}
for p,c in p2c.items(): lut[p]=ci[c]; dl[p]=di[anc(vT,c,'d_')]
C=lut[msub]; D=dl[msub]
pal=np.zeros((len(cs)+1,3),np.uint8); pal[0]=(90,100,120)
rng=np.random.RandomState(5)
for c,i in ci.items():
    h=(di[anc(vT,c,'d_')]*0.29)%1; r,g,b=colorsys.hsv_to_rgb(h,0.3+0.25*rng.rand(),0.8+0.15*rng.rand()); pal[i]=(r*255,g*255,b*255)
img=pal[C]; img[(C==0)&(msub>0)&mland]=(120,120,120)
def edges(A):
    e=np.zeros(A.shape,bool); e[:-1]|=A[:-1]!=A[1:]; e[:,:-1]|=A[:,:-1]!=A[:,1:]; return e
img[edges(msub)&(C>0)]=(img[edges(msub)&(C>0)]*0.85).astype(np.uint8)
vlut=np.zeros(lab.max()+1,np.int32); vcs=sorted({anc(vT,b,'c_') for b in vb.values()}); vci={c:i+1 for i,c in enumerate(vcs)}
for p,b in vb.items(): vlut[p]=vci[anc(vT,b,'c_')]
VC=vlut[lab]*mland
ve=edges(VC)&(C>0)
img[ve]=(255,255,255)
img[edges(C)]=(0,0,0)
img[edges(D)&((C>0)|(np.roll(C,1,0)>0))]=(200,0,0)
im=Image.fromarray(img); dr=ImageDraw.Draw(im); f=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',15)
for c,i in ci.items():
    yy,xx=np.nonzero(C==i)
    k=np.argmin((xx-xx.mean())**2+(yy-yy.mean())**2)
    n=sum(1 for v in p2c.values() if v==c)
    t='%s%d'%(vL.get(c,c),n)
    dr.text((xx[k]-len(t)*7,yy[k]-8),t,fill=(0,0,0),font=f,stroke_width=2,stroke_fill=(255,255,255))
im.crop((0,500,1868,1800)).save('preview_new.png')
