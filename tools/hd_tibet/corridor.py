import sys,json;sys.path.insert(0,'.')
from irparse import *
import cv2
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/'
ccls=parse_default(C+'default.map');icls=parse_default(M+'default.map')
ck=np.load('ck_ids.npy');P=np.load('P.npy');inT=np.load('inT.npy')   # P/inT in frame y0=1200,x0=0, 4000x6400
W={'丽江':(4528,4560),'中甸':(4461,4394),'德钦':(4341,4286),'芒康':(4318,4081),'左贡':(4190,4087),'邦达':(4090,4000),
   '八宿':(4043,4026),'波密':(3846,4063),'昌都':(4111,3838),'巴塘':(4440,4025),'理塘':(4606,4020),'雅江':(4730,4012),'康定':(4891,4003)}
routes=[[(4552,4610),W['丽江'],W['中甸'],W['德钦'],W['芒康'],W['左贡'],W['邦达'],W['八宿'],W['波密'],(3740,4075)],
        [W['邦达'],W['昌都']],
        [(5000,4075),W['康定'],W['雅江'],W['理塘'],W['巴塘'],W['芒康']]]
X0,Y0,X1,Y1=3500,3600,5200,4800
H,Wd=Y1-Y0,X1-X0
c=ck[Y0:Y1,X0:X1];p=P[Y0-1200:Y1-1200,X0:X1];t=inT[Y0-1200:Y1-1200,X0:X1]
imp=np.zeros(ck.max()+1,bool);water=np.zeros(ck.max()+1,bool)
for i,s in ccls.items():
    if i<=ck.max():
        if 'impassable_mountains' in s: imp[i]=True
        if s&{'sea_zones','lakes','impassable_seas','river_provinces'}: water[i]=True
irland=np.zeros(P.max()+1,bool)
for i in np.unique(p):
    s=icls.get(int(i),set())
    if i and not s: irland[i]=True
irl=t&irland[p]&(c==7115)
carve=imp[c]&~water[c]&~irl
# route buffer
line=np.zeros((H,Wd),np.uint8)
for r in routes:
    pts=np.array([(x-X0,y-Y0) for x,y in r],np.int32)
    cv2.polylines(line,[pts],False,1,1)
dist=ndimage.distance_transform_edt(line==0)
BUF=125
nz=cv2.GaussianBlur(np.random.default_rng(11).standard_normal((H,Wd)).astype(np.float32),(0,0),28)
nz/=nz.std();nz2=cv2.GaussianBlur(np.random.default_rng(12).standard_normal((H,Wd)).astype(np.float32),(0,0),7);nz2/=nz2.std()
mask=(dist<BUF+32*nz+8*nz2)&carve
# keep only components touching the route
lab,n=ndimage.label(mask);keep=np.unique(lab[(line==1)&mask]);mask=np.isin(lab,keep[keep>0])
print('corridor px',mask.sum())
# seeds: poisson-disk along mask
rng=np.random.default_rng(7);ys,xs=np.nonzero(mask);order=rng.permutation(len(xs))
R=88;seeds=[]
grid={}
for k in order:
    x,y=xs[k],ys[k]
    if dist[y,x]>BUF-30 or not mask[y,x]: continue
    gx,gy=x//R,y//R;ok=True
    for dx in(-1,0,1):
        for dy in(-1,0,1):
            for (sx,sy) in grid.get((gx+dx,gy+dy),()):
                if (sx-x)**2+(sy-y)**2<R*R: ok=False;break
    if ok: seeds.append((x,y));grid.setdefault((gx,gy),[]).append((x,y))
seeds=np.array(seeds,float);print('seeds',len(seeds))
# lloyd relax (euclid within mask)
for it in range(8):
    d2,idx=None,None
    from scipy.spatial import cKDTree
    tr=cKDTree(seeds);_,idx=tr.query(np.c_[xs,ys])
    for j in range(len(seeds)):
        m=idx==j
        if m.any():
            cx,cy=xs[m].mean(),ys[m].mean()
            # snap to mask
            if mask[int(cy),int(cx)]: seeds[j]=(cx,cy)
# terrain-cost geodesic assignment on 2x grid
hm=np.asarray(Image.open(C+'heightmap.png').convert('L'))[Y0:Y1,X0:X1].astype(np.float32)
hs=cv2.resize(hm,(Wd//2,H//2),interpolation=cv2.INTER_AREA);ms=cv2.resize(mask.astype(np.uint8),(Wd//2,H//2),interpolation=cv2.INTER_NEAREST).astype(bool)
gy_,gx_=np.gradient(cv2.GaussianBlur(hs,(0,0),1.5));slope=np.hypot(gx_,gy_)
noise=cv2.GaussianBlur(rng.random(hs.shape).astype(np.float32),(0,0),3);noise=(noise-noise.mean())/noise.std()
cost=1+0.6*slope/ (np.percentile(slope[ms],90)+1e-6)+0.15*noise
cost=np.clip(cost,0.3,None)
ids=-np.ones(hs.shape,int);ids[ms]=np.arange(ms.sum())
yy,xx=np.nonzero(ms);rows=[];cols=[];vals=[]
for dy,dx,wt in[(0,1,1),(1,0,1),(1,1,1.414),(1,-1,1.414)]:
    y2,x2=yy+dy,xx+dx;ok=(y2>=0)&(y2<ms.shape[0])&(x2>=0)&(x2<ms.shape[1])
    y2,x2,y1,x1=y2[ok],x2[ok],yy[ok],xx[ok];ok2=ms[y2,x2]
    a,b=ids[y1[ok2],x1[ok2]],ids[y2[ok2],x2[ok2]]
    w=wt*(cost[y1[ok2],x1[ok2]]+cost[y2[ok2],x2[ok2]])/2
    rows+= [a,b];cols+=[b,a];vals+=[w,w]
G=coo_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),shape=(ms.sum(),)*2).tocsr()
src=[]
for sx,sy in seeds:
    i2,j2=int(sy/2),int(sx/2)
    if ms[i2,j2]: src.append(ids[i2,j2])
    else:
        d=(yy-i2)**2+(xx-j2)**2;src.append(ids[yy[d.argmin()],xx[d.argmin()]])
D,pred,srcs=dijkstra(G,indices=src,min_only=True,return_predecessors=True)
lab2=-np.ones(hs.shape,int);lab2[ms]=np.array([src.index(s) if s>=0 else -1 for s in srcs]) if False else 0
# map source node -> seed index
s2k={s:k for k,s in enumerate(src)};lab2[ms]=np.vectorize(lambda s:s2k.get(s,-1))(srcs)
lab=cv2.resize(lab2.astype(np.float32),(Wd,H),interpolation=cv2.INTER_NEAREST).astype(int)
lab[~mask]=-1
# fill mask pixels missing label (resize edge) by nearest label
miss=mask&(lab<0)
if miss.any():
    _,(iy,ix)=ndimage.distance_transform_edt(lab<0,return_indices=True);lab[miss]=lab[iy[miss],ix[miss]]
# split disconnected fragments: keep largest component per label, merge others into neighbour
for k in range(len(seeds)):
    m=lab==k;l,nc=ndimage.label(m)
    if nc>1:
        sz=ndimage.sum(m,l,range(1,nc+1));big=np.argmax(sz)+1
        for q in range(1,nc+1):
            if q==big: continue
            fr=l==q;ring=cv2.dilate(fr.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)&~fr&(lab>=0)&(lab!=k)
            if ring.any(): lab[fr]=np.bincount(lab[ring]).argmax()
            else: lab[fr]=-1
sizes=np.bincount(lab[lab>=0],minlength=len(seeds))
print('province sizes: n',(sizes>0).sum(),'median',int(np.median(sizes[sizes>0])),'min',sizes[sizes>0].min(),'max',sizes.max())
# nearest waypoint names
names={}
for k,(sx,sy) in enumerate(seeds):
    best=None
    for nm,(x,y) in W.items():
        d=np.hypot(sx-(x-X0),sy-(y-Y0))
        if d<75 and (best is None or d<best[0]): best=(d,nm)
    names[k]=best[1] if best else ''
np.savez_compressed('corr.npz',lab=lab,seeds=seeds,box=np.array([X0,Y0,X1,Y1]))
json.dump({'names':names,'W':W,'routes':routes},open('corr.json','w',encoding='utf-8'),ensure_ascii=False)
