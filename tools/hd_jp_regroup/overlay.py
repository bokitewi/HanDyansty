import numpy as np, pickle, colorsys
from PIL import Image, ImageDraw, ImageFont
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
vland,vo,mland,mo=pickle.load(open('lands.pkl','rb'))
lab=np.load('vproj.npy'); vb=pickle.load(open('vb.pkl','rb'))
mi=np.load('mod_ids.npy')
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
H,W=mland.shape; msub=mi[mo[0]:mo[0]+H,mo[1]:mo[1]+W]
cs=sorted({anc(vT,b,'c_') for b in vb.values()}); ci={c:i+1 for i,c in enumerate(cs)}
lut=np.zeros(lab.max()+1,np.int32)
for p,b in vb.items():
    if p<len(lut): lut[p]=ci[anc(vT,b,'c_')]
C=lut[lab]*mland
pal=np.zeros((len(cs)+1,3),np.uint8); pal[0]=(90,100,120)
rng=np.random.RandomState(7)
for c,i in ci.items():
    r,g,b=colorsys.hsv_to_rgb(rng.rand(),0.35,0.92); pal[i]=(r*255,g*255,b*255)
img=pal[C]
def edges(A):
    e=np.zeros(A.shape,bool); e[:-1]|=A[:-1]!=A[1:]; e[:,:-1]|=A[:,:-1]!=A[:,1:]; return e
img[edges(msub)&mland]=(120,120,120)
img[edges(C)]=(0,0,0)
im=Image.fromarray(img); dr=ImageDraw.Draw(im); f=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',15)
for c,i in ci.items():
    yy,xx=np.nonzero(C==i)
    if len(xx)==0: continue
    k=np.argmin((xx-xx.mean())**2+(yy-yy.mean())**2)
    t=vL.get(c,c)
    dr.text((xx[k]-len(t)*7,yy[k]-8),t,fill=(0,0,0),font=f,stroke_width=2,stroke_fill=(255,255,255))
print(im.size, mo)
im.save('overlay_full.png')
# second version: add mod county borders red
res=pickle.load(open('stats.pkl','rb'))
mcs=sorted({r[1] for r in res.values()}); mci={c:i+1 for i,c in enumerate(mcs)}
lut2=np.zeros(msub.max()+1,np.int32)
for p,r in res.items(): lut2[p]=mci[r[1]]
MC=lut2[msub]
img2=img.copy()
e=edges(MC)&(np.maximum(MC,np.roll(MC,1,0))>0)
img2[e]=(220,0,0)
img2[edges(C)]=(0,0,0)
im2=Image.fromarray(img2); dr=ImageDraw.Draw(im2)
for c,i in ci.items():
    yy,xx=np.nonzero(C==i)
    if len(xx)==0: continue
    k=np.argmin((xx-xx.mean())**2+(yy-yy.mean())**2)
    t=vL.get(c,c)
    dr.text((xx[k]-len(t)*7,yy[k]-8),t,fill=(0,0,0),font=f,stroke_width=2,stroke_fill=(255,255,255))
im2.crop((0,500,1868,2295)).save('overlay_compare.png')
