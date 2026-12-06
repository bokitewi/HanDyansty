import numpy as np, pickle, sys, colorsys
from PIL import Image, ImageDraw, ImageFont
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
def render(tag,T,L,emps,out,scale,pad=40):
    ids=np.load(tag+'_ids.npy')
    p2c={};p2d={}
    for b,v in T.items():
        if b.startswith('b_') and 'province' in v and anc(T,b,'e_') in emps:
            p=int(v['province']); p2c[p]=anc(T,b,'c_'); p2d[p]=anc(T,b,'d_')
    mask=np.isin(ids,list(p2c))
    ys,xs=np.nonzero(mask)
    y0,y1,x0,x1=max(ys.min()-pad,0),ys.max()+pad,max(xs.min()-pad,0),xs.max()+pad
    sub=ids[y0:y1,x0:x1]
    counties=sorted(set(p2c.values()))
    cidx={c:i+1 for i,c in enumerate(counties)}
    lut=np.zeros(sub.max()+1,np.int32); dl=np.zeros(sub.max()+1,np.int32)
    duchies=sorted(set(p2d.values()));didx={d:i+1 for i,d in enumerate(duchies)}
    for p,c in p2c.items():
        if p<len(lut): lut[p]=cidx[c]; dl[p]=didx[p2d[p]]
    C=lut[sub]; D=dl[sub]
    rng=np.random.RandomState(3)
    pal=np.zeros((len(counties)+1,3),np.uint8); pal[0]=(40,60,90)
    for c,i in cidx.items():
        h=(didx[anc(T,c,'d_')]*0.137)%1
        r,g,b=colorsys.hsv_to_rgb(h,0.35+0.3*rng.rand(),0.75+0.2*rng.rand()); pal[i]=(r*255,g*255,b*255)
    img=pal[C].copy()
    # other land grey
    other=(C==0)&(sub>0)
    img[other]=(110,110,110)
    def edges(A):
        e=np.zeros(A.shape,bool); e[:-1]|=A[:-1]!=A[1:]; e[:,:-1]|=A[:,:-1]!=A[:,1:]; return e
    img[edges(sub)&(C>0)]=(img[edges(sub)&(C>0)]*0.8).astype(np.uint8)
    img[edges(C)]=(20,20,20)
    img[edges(D)&(C>0)]=(200,0,0)
    im=Image.fromarray(img)
    im=im.resize((int(im.width*scale),int(im.height*scale)),Image.NEAREST)
    dr=ImageDraw.Draw(im); f=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',13)
    for c,i in cidx.items():
        yy,xx=np.nonzero(C==i)
        if len(xx)==0: continue
        k=np.argmin((xx-xx.mean())**2+(yy-yy.mean())**2)
        x,y=xx[k]*scale,yy[k]*scale
        nb=sum(1 for v in p2c.values() if v==c)
        t='%s%d'%(L.get(c,c[2:]),nb)
        dr.text((x-len(t)*6,y-7),t,fill=(0,0,0),font=f,stroke_width=2,stroke_fill=(255,255,255))
    im.save(out); print(out,im.size,(x0,y0,x1,y1))
render('mod',mT,mL,{'e_uuii_fusang'},'mod_japan.png',float(sys.argv[1]))
render('van',vT,vL,{'e_japan','e_tartaria','e_mongolia'} if False else {'e_japan'},'van_japan.png',float(sys.argv[2]))
