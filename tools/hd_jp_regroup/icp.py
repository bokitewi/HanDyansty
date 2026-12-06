import numpy as np, pickle
from scipy.spatial import cKDTree
vc=np.load('vc.npy'); mc=np.load('mc.npy')
vland,vo,mland,mo=pickle.load(open('lands.pkl','rb'))
def pts(land,o):
    ys,xs=np.nonzero(land); return np.c_[xs+o[1],ys+o[0]].astype(float)
vp=pts(vland,vo); mp=pts(mland,mo)
s=np.sqrt(len(mp)/len(vp)); print('scale',s)
cv=vp.mean(0); cm=mp.mean(0)
def feat(P,deg):
    x,y=P[:,0],P[:,1]
    cols=[np.ones_like(x)]
    for d in range(1,deg+1):
        for i in range(d+1): cols.append(x**(d-i)*y**i)
    return np.stack(cols,1)
# normalize vanilla coords
nv=lambda P:(P-cv)/400.0
A=None
cur=lambda P: (P-cv)*s+cm
best=None
for deg in [1]*6+[2]*6+[3]*8+[4]*15+[5]*10:
    Pv=cur(vc)
    tm=cKDTree(mc); d1,i1=tm.query(Pv)
    tv=cKDTree(Pv); d2,i2=tv.query(mc)
    thr=np.percentile(np.r_[d1,d2],85)
    src=np.r_[vc[d1<thr], vc[i2[d2<thr]]]
    dst=np.r_[mc[i1[d1<thr]], mc[d2<thr]]
    F=feat(nv(src),deg)
    cx=np.linalg.lstsq(F,dst[:,0],rcond=None)[0]; cy=np.linalg.lstsq(F,dst[:,1],rcond=None)[0]
    cur=(lambda cx,cy,deg:(lambda P: np.c_[feat(nv(P),deg)@cx, feat(nv(P),deg)@cy]))(cx,cy,deg)
    print(deg,'median',np.median(np.r_[d1,d2]).round(2),'p90',np.percentile(np.r_[d1,d2],90).round(2))
pickle.dump((cv,cx,cy,deg),open('xform.pkl','wb'))
