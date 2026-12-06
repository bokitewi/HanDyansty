# 定稿分区：IR 西藏陆地省 + 走廊 + IR 荒地/不可通行 → 新省份标签（窗口 y0=1200,x0=0）
import sys,json;sys.path.insert(0,'.')
from irparse import *
from scipy import ndimage
from collections import Counter,defaultdict
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/'
ccls=parse_default(C+'default.map');icls=parse_default(M+'default.map');areas=parse_areas(M+'areas.txt')
ck=np.load('ck_ids.npy')[1200:5200,0:6400].astype(np.int32);P=np.load('P.npy');inT=np.load('inT.npy')
d=np.load('corr.npz');lab=d['lab'];X0,Y0,X1,Y1=[int(v) for v in d['box']]
NM=int(ck.max())+1
imp=np.zeros(NM,bool);water=np.zeros(NM,bool)
for i,s in ccls.items():
    if i<NM:
        if 'impassable_mountains' in s: imp[i]=True
        if s&{'sea_zones','lakes','impassable_seas','river_provinces'}: water[i]=True
def kind(i):
    c=icls.get(int(i),set())
    for k in['lakes','wasteland','impassable_terrain','uninhabitable']:
        if k in c:return k
    return 'land'
NP=int(P.max())+1
K=np.array([kind(i) for i in range(NP)])
A=inT&imp[ck]
new=np.zeros(ck.shape,np.int32)
new[A&(K[P]=='land')&(P>0)]=P[A&(K[P]=='land')&(P>0)]+100000
sub=new[Y0-1200:Y1-1200,X0:X1];m=(lab>=0)&(sub==0)&imp[ck[Y0-1200:Y1-1200,X0:X1]];sub[m]=lab[m]+200000
wm=A&np.isin(K[P],['wasteland','impassable_terrain'])&(new==0);new[wm]=P[wm]+100000
lk=A&(K[P]=='lakes')&(new==0)
small=lk
_,(iy,ix)=ndimage.distance_transform_edt(new==0,return_indices=True)
new[small]=new[iy[small],ix[small]]
def group(v):
    if v>=200000: return 'L'
    return 'L' if K[v-100000]=='land' else 'I'
def neighbours(mask,arr):
    ring=ndimage.binary_dilation(mask,np.ones((3,3),bool))&~mask
    return arr[ring]
np.save("new0.npy",new)
# 组件清理
for it in range(3):
    changed=0
    for v in np.unique(new[new>0]).tolist():
        m=new==v;l,n=ndimage.label(m)
        if n<=1: continue
        sz=ndimage.sum(m,l,range(1,n+1));big=int(np.argmax(sz))+1
        sl=ndimage.find_objects(l)
        for q in range(1,n+1):
            if q==big: continue
            ys,xs=sl[q-1];ys=slice(max(ys.start-2,0),ys.stop+2);xs=slice(max(xs.start-2,0),xs.stop+2)
            fr=(l[ys,xs]==q);nb=neighbours(fr,new[ys,xs]);nb=nb[(nb>0)&(nb!=v)]
            same=[x for x in nb.tolist() if group(x)==group(v)]
            if same: tgt=Counter(same).most_common(1)[0][0]
            elif group(v)=='L' and len(nb): tgt=Counter(nb.tolist()).most_common(1)[0][0]
            else: tgt=0
            new[ys,xs][fr]=tgt;changed+=1
    print('iter',it,'fragments',changed)
sz=Counter(new[new>0].tolist())
land=sorted([(v,n) for v,n in sz.items() if group(v)=='L' and v<200000],key=lambda t:t[1])
print('IR land count',len(land),'smallest',land[:12])
print('corr',sorted([(v-200000,n) for v,n in sz.items() if v>=200000]))
print('imp',sorted([(v-100000,n) for v,n in sz.items() if group(v)=='I']))
np.save('new.npy',new)
