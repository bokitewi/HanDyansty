import sys,json;sys.path.insert(0,'.')
from irparse import *
import cv2
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/'
ccls=parse_default(C+'default.map');icls=parse_default(M+'default.map')
cj=json.load(open('corr.json',encoding='utf-8'));Wp=cj['W']
X0,Y0,X1,Y1=3500,3600,5200,4800;H,W=Y1-Y0,X1-X0
ck=np.load('ck_ids.npy')[Y0:Y1,X0:X1];P=np.load('P.npy')[Y0-1200:Y1-1200,X0:X1];inT=np.load('inT.npy')[Y0-1200:Y1-1200,X0:X1]
imp=np.zeros(ck.max()+1,bool);water=np.zeros(ck.max()+1,bool)
for i,s in ccls.items():
    if i<=ck.max():
        if 'impassable_mountains' in s: imp[i]=True
        if s&{'sea_zones','lakes','impassable_seas','river_provinces'}: water[i]=True
irland=np.zeros(P.max()+1,bool)
for i in np.unique(P):
    if i and not icls.get(int(i)): irland[i]=True
carve=imp[ck]&~water[ck]&~(inT&irland[P])
# routes, ordered for numbering: 滇藏 (丽江->波密), 昌都支线 (邦达->昌都), 川藏 (康定->芒康)
routes=[[(4552,4610),Wp['丽江'],Wp['中甸'],Wp['德钦'],Wp['芒康'],Wp['左贡'],Wp['邦达'],Wp['八宿'],Wp['波密'],(3785,3990)],
        [Wp['邦达'],Wp['昌都']],
        [(5000,4075),Wp['康定'],Wp['雅江'],Wp['理塘'],Wp['巴塘'],Wp['芒康']]]
line=np.zeros((H,W),np.uint8)
for r in routes: cv2.polylines(line,[np.array([(x-X0,y-Y0) for x,y in r],np.int32)],False,1,1)
dist=ndimage.distance_transform_edt(line==0)
hm=np.asarray(Image.open(C+'heightmap.png').convert('L'))[Y0:Y1,X0:X1].astype(np.float32)
rel=hm-cv2.GaussianBlur(hm,(0,0),20);rel/=rel.std()
def nz(seed,sig):
    a=cv2.GaussianBlur(np.random.default_rng(seed).standard_normal((H,W)).astype(np.float32),(0,0),sig);return a/a.std()
HW=float(sys.argv[1]) if len(sys.argv)>1 else 46
thr=HW+13*nz(31,28)+6*nz(32,8)+3*nz(33,3)-8*np.clip(rel,-2,2)
thr=np.maximum(thr,22+6*nz(34,5))
mask=(dist<thr)&carve
l,n=ndimage.label(mask);sz=ndimage.sum(mask,l,range(1,n+1));mask=l==(np.argmax(sz)+1)
# seeds on centerline every L px, junctions forced
L=float(sys.argv[2]) if len(sys.argv)>2 else 95
seeds=[];junc=[tuple(Wp['芒康']),tuple(Wp['邦达'])]
for j in junc: seeds.append((j[0]-X0,j[1]-Y0))
def sample(r,skip_end_near_junc=True):
    pts=np.array([(x-X0,y-Y0) for x,y in r],float)
    seg=np.hypot(*np.diff(pts,axis=0).T);tot=seg.sum();cum=np.r_[0,np.cumsum(seg)]
    nseg=max(1,int(round(tot/L)));out=[]
    for k in range(nseg):
        s=(k+0.5)*tot/nseg;i=np.searchsorted(cum,s)-1;i=min(max(i,0),len(seg)-1);t=(s-cum[i])/seg[i]
        out.append(pts[i]+(pts[i+1]-pts[i])*t)
    return out
for r in routes:
    for p in sample(r):
        if min(np.hypot(p[0]-sx,p[1]-sy) for sx,sy in seeds)>0.6*L: seeds.append((p[0],p[1]))
seeds=np.array(seeds)
# geodesic assignment (2x grid) with terrain cost
S=2;hs=cv2.resize(hm,(W//S,H//S),interpolation=cv2.INTER_AREA);ms=cv2.resize(mask.astype(np.uint8),(W//S,H//S),interpolation=cv2.INTER_NEAREST).astype(bool)
gy_,gx_=np.gradient(cv2.GaussianBlur(hs,(0,0),1.5));slope=np.hypot(gx_,gy_)
nn=cv2.resize(nz(35,6),(W//S,H//S))
cost=np.clip(1+0.6*slope/(np.percentile(slope[ms],90)+1e-6)+0.15*nn,0.3,None)
ids=-np.ones(hs.shape,int);ids[ms]=np.arange(ms.sum());yy,xx=np.nonzero(ms)
rows=[];cols=[];vals=[]
for dy,dx,wt in[(0,1,1),(1,0,1),(1,1,1.414),(1,-1,1.414)]:
    y2,x2=yy+dy,xx+dx;ok=(y2>=0)&(y2<ms.shape[0])&(x2>=0)&(x2<ms.shape[1]);y2,x2,y1,x1=y2[ok],x2[ok],yy[ok],xx[ok];o2=ms[y2,x2]
    a,b=ids[y1[o2],x1[o2]],ids[y2[o2],x2[o2]];w=wt*(cost[y1[o2],x1[o2]]+cost[y2[o2],x2[o2]])/2
    rows+=[a,b];cols+=[b,a];vals+=[w,w]
G=coo_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),shape=(ms.sum(),)*2).tocsr()
src=[]
for sx,sy in seeds:
    i2,j2=int(sy/S),int(sx/S);d=(yy-i2)**2+(xx-j2)**2;src.append(ids[yy[d.argmin()],xx[d.argmin()]])
_,_,srcs=dijkstra(G,indices=src,min_only=True,return_predecessors=True)
s2k={s:k for k,s in enumerate(src)};lab2=-np.ones(hs.shape,int);lab2[ms]=[s2k.get(s,-1) for s in srcs]
lab=cv2.resize(lab2.astype(np.float32),(W,H),interpolation=cv2.INTER_NEAREST).astype(int);lab[~mask]=-1
miss=mask&(lab<0)
if miss.any():
    _,(iy,ix)=ndimage.distance_transform_edt(lab<0,return_indices=True);lab[miss]=lab[iy[miss],ix[miss]]
for k in range(len(seeds)):
    m=lab==k;l,nc=ndimage.label(m)
    if nc>1:
        sz=ndimage.sum(m,l,range(1,nc+1));big=np.argmax(sz)+1
        for q in range(1,nc+1):
            if q==big: continue
            fr=l==q;ring=cv2.dilate(fr.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)&~fr&(lab>=0)&(lab!=k)
            lab[fr]=np.bincount(lab[ring]).argmax() if ring.any() else -1
# adjacency among corridor provinces
pairs=set()
for a,b in[(lab[:,:-1],lab[:,1:]),(lab[:-1,:],lab[1:,:])]:
    m=(a!=b)&(a>=0)&(b>=0);pairs|={tuple(sorted(x)) for x in zip(a[m].tolist(),b[m].tolist())}
deg=np.zeros(len(seeds),int)
for a,b in pairs: deg[a]+=1;deg[b]+=1
bad=[(k,int(deg[k])) for k in range(len(seeds)) if deg[k]>(3 if k<2 else 2)]
sz=np.bincount(lab[lab>=0],minlength=len(seeds))
print('HW',HW,'L',L,'n',len(seeds),'median',int(np.median(sz)),'min',sz.min(),'max',sz.max(),'bad',bad)
# renumber along routes order: junctions keep, others order of seeds (already route-ordered)
names={}
for k,(sx,sy) in enumerate(seeds):
    best=None
    for nm_,(x,y) in Wp.items():
        d=np.hypot(sx-(x-X0),sy-(y-Y0))
        if d<60 and (best is None or d<best[0]): best=(d,nm_)
    names[k]=best[1] if best else ''
np.savez_compressed('corr.npz',lab=lab,seeds=seeds,box=np.array([X0,Y0,X1,Y1]))
cj['names']=names;json.dump(cj,open('corr.json','w',encoding='utf-8'),ensure_ascii=False)
json.dump({'pairs':sorted(pairs),'bad':bad},open('chain_adj.json','w'))
