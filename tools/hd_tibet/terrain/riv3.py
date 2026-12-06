import numpy as np,pickle
from PIL import Image
from scipy import ndimage
from irparse import parse_default
Image.MAX_IMAGE_PIXELS=None
R='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/'
RSUP=120;LDUP=60;MINLEN=10;EXT=25
full=Image.open(R+'map_data/rivers.png');PAL=full.getpalette()
c0=np.asarray(full)[1200:5200,0:6400].astype(np.int16);c=c0.copy()
H,W=c.shape
ids=np.load('ck_ids.npy')[1200:5200,0:6400];inT=np.load('inT.npy');excl=np.load('excl_window.npy');irs=np.load('ir_hm_proj.npy')
cls=parse_default(R+'map_data/default.map')
imp=np.zeros(int(ids.max())+1,bool)
for i,s in cls.items():
    if i<len(imp) and 'impassable_mountains' in s: imp[i]=True
z=np.load(R+'tools/hd_tibet/tibet_partition.npz');P=z['ids'];x0,y0=int(z['x0']),int(z['y0'])
Wp=np.zeros(ids.shape,np.int32);Wp[y0-1200:y0-1200+P.shape[0],x0:x0+P.shape[1]]=P
rep=inT&(imp[ids]|(Wp>0))&(irs>=0)&~excl
np.save('rep.npy',rep)
modr=(c0<=16);dmod=ndimage.distance_transform_edt(~modr)
N4=((-1,0),(1,0),(0,-1),(0,1))
def inb(p): return 0<=p[0]<H and 0<=p[1]<W
def isr(v): return v<=16
S=pickle.load(open('ir_strands.pkl','rb'))
stat={'runs':0,'merge':0,'water':0,'end':0,'short':0,'dup_px':0}
def draw(run,vals):
    """run: [(y,x)] 目标点（窗口整数坐标），上游->下游"""
    own=[];ownset=set();k=0
    # 找起点
    while k<len(run):
        p=run[k]
        if inb(p) and c[p]==255 and not any(inb((p[0]+dy,p[1]+dx)) and (isr(c[p[0]+dy,p[1]+dx]) or c[p[0]+dy,p[1]+dx]==254) for dy,dx in N4): break
        k+=1
    if k>=len(run): return
    cur=run[k];c[cur]=0;own.append(cur);ownset.add(cur);endt='end'
    fails=0
    for j in range(k+1,len(run)):
        t=run[j]
        if t in ownset or max(abs(t[0]-cur[0]),abs(t[1]-cur[1]))<2 and j<len(run)-1: continue
        while cur!=t:
            dy,dx=t[0]-cur[0],t[1]-cur[1]
            moves=[(int(np.sign(dy)),0),(0,int(np.sign(dx)))]
            if abs(dx)>abs(dy): moves=moves[::-1]
            moves=[m for m in moves if m!=(0,0)]
            done=False
            for my_,mx_ in moves:
                q=(cur[0]+my_,cur[1]+mx_)
                if not inb(q) or c[q]!=255 or q in ownset: continue
                nb=[(q[0]+a_,q[1]+b_) for a_,b_ in N4 if (q[0]+a_,q[1]+b_)!=cur and inb((q[0]+a_,q[1]+b_))]
                if any(n_ in ownset for n_ in nb): continue
                rn=[n_ for n_ in nb if isr(c[n_])]
                if rn:
                    if any(c[n_]<=2 for n_ in rn): continue
                    c[q]=1;own.append(q);endt='merge';done='stop';break
                c[q]=min(max(vals[j],3),15);own.append(q);ownset.add(q);cur=q
                if any(c[n_]==254 for n_ in nb): endt='water';done='stop'
                else: done=True
                break
            if done=='stop' or not done: break
        if done=='stop': break
        if not done:
            fails+=1
            if fails>6: break
        else: fails=0
    # 末端离其他河流 EXT 像素内：继续走过去汇入
    if endt=='end' and len(own)>=4:
        y,x=cur;y0_,y1_,x0_,x1_=max(y-EXT,0),min(y+EXT+1,H),max(x-EXT,0),min(x+EXT+1,W)
        sub=c[y0_:y1_,x0_:x1_];cand=np.argwhere((sub>=3)&(sub<=16))
        cand=[(int(a_+y0_),int(b_+x0_)) for a_,b_ in cand if (int(a_+y0_),int(b_+x0_)) not in ownset]
        if cand:
            t=min(cand,key=lambda p:(p[0]-y)**2+(p[1]-x)**2)
            for _ in range(3*EXT):
                dy,dx=t[0]-cur[0],t[1]-cur[1]
                moves=[m for m in [(int(np.sign(dy)),0),(0,int(np.sign(dx)))] if m!=(0,0)]
                if abs(dx)>abs(dy): moves=moves[::-1]
                step=None
                for my_,mx_ in moves:
                    q=(cur[0]+my_,cur[1]+mx_)
                    if not inb(q) or c[q]!=255 or q in ownset: continue
                    nb=[(q[0]+a_,q[1]+b_) for a_,b_ in N4 if (q[0]+a_,q[1]+b_)!=cur and inb((q[0]+a_,q[1]+b_))]
                    if any(n_ in ownset for n_ in nb) or any(c[n_]==254 for n_ in nb): continue
                    rn=[n_ for n_ in nb if isr(c[n_])]
                    if rn and any(c[n_]<=2 for n_ in rn): continue
                    step=(q,bool(rn));break
                if step is None: break
                q,hit=step
                if hit: c[q]=1;own.append(q);endt='merge';break
                c[q]=c[cur] if c[cur]>=3 else 3;own.append(q);ownset.add(q);cur=q
    if len(own)<MINLEN and endt!='merge' or len(own)<4:
        for p in own: c[p]=255
        stat['short']+=1;return
    stat['runs']+=1;stat[endt]+=1
for s in S:
    sm=s['ck'].copy()
    if len(sm)>=7:
        k_=np.ones(5)/5;sm[2:-2,0]=np.convolve(s['ck'][:,0],k_,'valid');sm[2:-2,1]=np.convolve(s['ck'][:,1],k_,'valid')
    pts=np.round(sm[:,::-1]).astype(int)   # (y,x)
    ok=np.array([inb(tuple(p)) and rep[tuple(p)] for p in pts])
    near=np.array([inb(tuple(p)) and dmod[tuple(p)]<RSUP for p in pts])
    # 长段贴着本 mod 河流的视为重复，去掉
    lab,n=ndimage.label(near)
    for k in range(1,n+1):
        idx=np.where(lab==k)[0]
        L=np.abs(np.diff(s['ck'][idx],axis=0)).sum() if len(idx)>1 else 0
        if L>LDUP: ok[idx]=False;stat['dup_px']+=len(idx)
    lab,n=ndimage.label(ok)
    for k in range(1,n+1):
        idx=np.where(lab==k)[0]
        run=[];vals=[]
        for i in idx:
            p=tuple(pts[i])
            if not run or run[-1]!=p: run.append(p);vals.append(s['vals'][i])
        draw(run,vals)
print(stat)
added=(c!=c0);print('changed px',int(added.sum()),'outside rep',int((added&~rep).sum()))
np.save('riv_window_new.npy',c)
# 校验
def check(a):
    r=a<=16;pad=np.pad(r,1)
    deg=pad[:-2,1:-1].astype(int)+pad[2:,1:-1]+pad[1:-1,:-2]+pad[1:-1,2:]
    sp=np.pad((a==1)|(a==2),1);hasp=sp[:-2,1:-1]|sp[2:,1:-1]|sp[1:-1,:-2]|sp[1:-1,2:]
    return {'src_bad':int(((a==0)&(deg!=1)).sum()),'merge_bad':int(((a==1)&(deg<2)).sum()),
            'junction_unmarked':int((r&(a>=3)&(deg>=3)&~hasp).sum()),'isolated':int((r&(deg==0)).sum())}
print('before',check(c0));print('after ',check(c))
