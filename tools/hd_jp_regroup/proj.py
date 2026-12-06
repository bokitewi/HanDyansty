import numpy as np, pickle
from scipy import ndimage
cv,cx,cy,deg,cm,ix,iy=pickle.load(open('xform2.pkl','rb'))
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
vland,vo,mland,mo=pickle.load(open('lands.pkl','rb'))
vi=np.load('van_ids.npy')
def feat(P,deg):
    x,y=P[:,0],P[:,1]; cols=[np.ones_like(x)]
    for d in range(1,deg+1):
        for i in range(d+1): cols.append(x**(d-i)*y**i)
    return np.stack(cols,1)
inv=lambda P: np.c_[feat((P-cm)/1000,6)@ix, feat((P-cm)/1000,6)@iy]
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
vb={int(v['province']):b for b,v in vT.items() if b.startswith('b_') and 'province' in v and (anc(vT,b,'e_')=='e_japan' or anc(vT,b,'k_')=='k_hitakami')}
# vanilla label within window: nearest Japan barony province
y0,x0=vo; H,W=vland.shape
sub=vi[y0:y0+H,x0:x0+W]
isJ=np.isin(sub,list(vb))
_,(iy_,ix_)=ndimage.distance_transform_edt(~isJ,return_indices=True)
near=sub[iy_,ix_]
ys,xs=np.nonzero(mland)
P=np.c_[xs+mo[1],ys+mo[0]].astype(float)
Q=np.rint(inv(P)).astype(int)
qx=np.clip(Q[:,0]-x0,0,W-1); qy=np.clip(Q[:,1]-y0,0,H-1)
lab=np.zeros(mland.shape,np.int32); lab[ys,xs]=near[qy,qx]
np.save('vproj.npy',lab)
pickle.dump(vb,open('vb.pkl','wb'))
print('done',len(np.unique(lab)))
