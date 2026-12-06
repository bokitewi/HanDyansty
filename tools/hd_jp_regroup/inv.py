import numpy as np, pickle
from scipy import ndimage
cv,cx,cy,deg=pickle.load(open('xform.pkl','rb'))
vland,vo,mland,mo=pickle.load(open('lands.pkl','rb'))
def feat(P,deg):
    x,y=P[:,0],P[:,1]; cols=[np.ones_like(x)]
    for d in range(1,deg+1):
        for i in range(d+1): cols.append(x**(d-i)*y**i)
    return np.stack(cols,1)
fwd=lambda P: np.c_[feat((P-cv)/400,deg)@cx, feat((P-cv)/400,deg)@cy]
dl=ndimage.binary_dilation(vland,iterations=25)
ys,xs=np.nonzero(dl[::2,::2]); V=np.c_[xs*2+vo[1],ys*2+vo[0]].astype(float)
Mp=fwd(V); cm=Mp.mean(0)
G=feat((Mp-cm)/1000,6)
ix=np.linalg.lstsq(G,V[:,0],rcond=None)[0]; iy=np.linalg.lstsq(G,V[:,1],rcond=None)[0]
inv=lambda P: np.c_[feat((P-cm)/1000,6)@ix, feat((P-cm)/1000,6)@iy]
e=np.abs(inv(Mp)-V); print('inv err median/p99/max',np.median(e,0),np.percentile(e,99,0),e.max(0))
pickle.dump((cv,cx,cy,deg,cm,ix,iy),open('xform2.pkl','wb'))
