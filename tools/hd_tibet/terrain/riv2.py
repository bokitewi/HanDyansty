import numpy as np,pickle,cv2
from PIL import Image
from scipy import ndimage
from scipy.interpolate import RBFInterpolator
from collections import deque,defaultdict
from irparse import parse_default
Image.MAX_IMAGE_PIXELS=None
R='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/'
M='D:/SteamLibrary/steamapps/workshop/content/859580/2501265160/'
RSUP=120;LDUP=60;MINLEN=10
a=np.asarray(Image.open(M+'map_data/rivers.png')).astype(np.int16)
H,W=a.shape
d=np.load('map.npz');mx,my=d['mx'],d['my'];inT=np.load('inT.npy')
xs=mx[inT];ys=my[inT];bx0,bx1,by0,by1=int(xs.min())-60,int(xs.max())+60,int(ys.min())-60,int(ys.max())+60
riv=(a<=16);riv[:by0]=0;riv[by1:]=0;riv[:,:bx0]=0;riv[:,bx1:]=0
water=(a==254)
N4=((-1,0),(1,0),(0,-1),(0,1))
def nbs(p):
    y,x=p
    for dy,dx in N4:
        q=(y+dy,x+dx)
        if 0<=q[0]<H and 0<=q[1]<W and riv[q]: yield q
def touchw(p):
    y,x=p;return any(water[y+dy,x+dx] for dy,dx in N4 if 0<=y+dy<H and 0<=x+dx<W)
lab,n=ndimage.label(riv)
strands=[]
objs=ndimage.find_objects(lab)
for k in range(1,n+1):
    sl=objs[k-1];yy,xx=np.where(lab[sl]==k);pix=[(y+sl[0].start,x+sl[1].start) for y,x in zip(yy,xx)]
    if len(pix)<MINLEN: continue
    S=set(pix)
    deg={p:sum(1 for _ in nbs(p)) for p in pix}
    ends=[p for p in pix if deg[p]<=1]
    wends=[p for p in ends if touchw(p)]
    if wends: root=max(wends,key=lambda p:a[p])
    elif ends: root=max(ends,key=lambda p:(a[p],-p[0]))
    else: root=max(pix,key=lambda p:a[p])
    # BFS 树：parent 指向下游
    par={root:None};dist={root:0};q=deque([root])
    while q:
        u=q.popleft()
        for v in nbs(u):
            if v not in par: par[v]=u;dist[v]=dist[u]+1;q.append(v)
    ch=defaultdict(int)
    for v,u in par.items():
        if u is not None: ch[u]+=1
    leaves=[p for p in par if ch[p]==0 and p!=root]
    leaves.sort(key=lambda p:-dist[p])
    claimed={}
    for L in leaves:
        path=[];u=L;end='end'
        while u is not None:
            if u in claimed: end='merge';break
            path.append(u);u=par[u]
        if u is None and touchw(path[-1]): end='water'
        if len(path)<3: continue
        sid=len(strands)
        for p in path: claimed[p]=sid
        strands.append({'ir':path,'vals':[int(max(a[p],3)) for p in path],'end':end,'into':claimed.get(u) if end=='merge' else None,'comp':k})
print('strands',len(strands),'ends',{e:sum(s['end']==e for s in strands) for e in('merge','water','end')},'px',sum(len(s['ir']) for s in strands))
f=np.load('fit.npz');inv=RBFInterpolator(f['PA'],f['PB'],kernel='thin_plate_spline',smoothing=2000,degree=1)
allp=np.array([(x,y) for s in strands for (y,x) in s['ir']],float);ck=inv(allp);i=0
for s in strands:
    m=len(s['ir']);s['ck']=ck[i:i+m]-[0,1200];i+=m   # 窗口坐标 (x, y-1200)
pickle.dump(strands,open('ir_strands.pkl','wb'))
