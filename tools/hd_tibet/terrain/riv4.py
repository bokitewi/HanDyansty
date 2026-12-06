import numpy as np
from scipy import ndimage
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
R='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/'
EXTW,EXTR=100,160
c=np.load('riv_window_new.npy');H,W=c.shape
c0=np.asarray(Image.open(R+'map_data/rivers.png'))[1200:5200,0:6400].astype(np.int16)
N4=((-1,0),(1,0),(0,-1),(0,1))
def inb(p): return 0<=p[0]<H and 0<=p[1]<W
new=(c<=16)&(c0>16)
lab,n=ndimage.label(c<=16)
r=c<=16;pad=np.pad(r,1);deg=pad[:-2,1:-1].astype(int)+pad[2:,1:-1]+pad[1:-1,:-2]+pad[1:-1,2:]
pw=np.pad(c==254,1);nw=pw[:-2,1:-1]|pw[2:,1:-1]|pw[1:-1,:-2]|pw[1:-1,2:]
ends=[tuple(p) for p in np.argwhere(new&(deg==1)&(c>=3)&~nw)]
st={'water':0,'merge':0,'kept':0}
def walk(cur,t,comp):
    own={cur};path=[];prev=None
    # 取本河上一格，避免回头
    for a_,b_ in N4:
        q=(cur[0]+a_,cur[1]+b_)
        if inb(q) and c[q]<=16: prev=q
    val=int(c[cur]);x=cur
    for _ in range(4*max(EXTW,EXTR)):
        dy,dx=t[0]-x[0],t[1]-x[1]
        moves=[m for m in [(int(np.sign(dy)),0),(0,int(np.sign(dx)))] if m!=(0,0)]
        if abs(dx)>abs(dy): moves=moves[::-1]
        step=None
        for a_,b_ in moves:
            q=(x[0]+a_,x[1]+b_)
            if not inb(q) or c[q]!=255 or q in own: continue
            nb=[(q[0]+u,q[1]+v) for u,v in N4 if (q[0]+u,q[1]+v)!=x and inb((q[0]+u,q[1]+v))]
            if any(p in own or p==prev for p in nb): continue
            rn=[p for p in nb if c[p]<=16]
            if rn and (any(c[p]<=2 for p in rn) or any(lab[p]==comp for p in rn)): continue
            step=(q,'merge' if rn else ('water' if any(c[p]==254 for p in nb) else None));break
        if step is None: return None
        q,kind=step;path.append((q,kind));own.add(q);x=q
        if kind: return path
    return None
wat=(c==254);dw,iw=ndimage.distance_transform_edt(~wat,return_indices=True)
for e in ends:
    comp=lab[e];done=False
    # 先找水面
    if dw[e]<=EXTW:
        t=(int(iw[0][e]),int(iw[1][e]));p=walk(e,t,comp)
        if p and p[-1][1]=='water':
            for q,k in p: c[q]=c[e]
            st['water']+=1;done=True
    if not done:
        y,x=e;sub=c[max(y-EXTR,0):y+EXTR+1,max(x-EXTR,0):x+EXTR+1];lb=lab[max(y-EXTR,0):y+EXTR+1,max(x-EXTR,0):x+EXTR+1]
        cand=np.argwhere((sub>=3)&(sub<=16)&(lb!=comp))
        if len(cand):
            cand=cand+[max(y-EXTR,0),max(x-EXTR,0)]
            t=tuple(cand[np.argmin(((cand-[y,x])**2).sum(1))])
            p=walk(e,t,comp)
            if p and p[-1][1]=='merge':
                for q,k in p[:-1]: c[q]=c[e]
                c[p[-1][0]]=1;st['merge']+=1;done=True
    if not done: st['kept']+=1
print('dead ends',len(ends),st)
np.save('riv_window_new2.npy',c)
def check(a):
    r=a<=16;pad=np.pad(r,1)
    deg=pad[:-2,1:-1].astype(int)+pad[2:,1:-1]+pad[1:-1,:-2]+pad[1:-1,2:]
    sp=np.pad((a==1)|(a==2),1);hasp=sp[:-2,1:-1]|sp[2:,1:-1]|sp[1:-1,:-2]|sp[1:-1,2:]
    pw=np.pad(a==254,1);nw=pw[:-2,1:-1]|pw[2:,1:-1]|pw[1:-1,:-2]|pw[1:-1,2:]
    return {'src_bad':int(((a==0)&(deg!=1)).sum()),'merge_bad':int(((a==1)&(deg<2)).sum()),
            'junction_unmarked':int((r&(a>=3)&(deg>=3)&~hasp).sum()),'isolated':int((r&(deg==0)).sum()),
            'water_midcourse':int((r&(a>=3)&(deg>=2)&nw).sum()),'src_touch_water':int(((a==0)&nw).sum())}
print('before',check(c0));print('after ',check(c))
rep=np.load('rep.npy');ch=c!=c0;print('changed',int(ch.sum()),'outside rep',int((ch&~rep).sum()))
