import numpy as np,cv2
from scipy.interpolate import RBFInterpolator
d=np.load('matches.npz');PA,PB=d['PA'].astype(float),d['PB'].astype(float)
M,inl=cv2.estimateAffine2D(PA.astype(np.float32),PB.astype(np.float32),ransacReprojThreshold=80,maxIters=50000)
keep=inl.ravel()==1
for it in range(6):
    f=RBFInterpolator(PB[keep],PA[keep],kernel='thin_plate_spline',smoothing=2000,degree=1)  # CK3->IR
    r=np.hypot(*(f(PB)-PA).T)  # in IR px
    thr=max(3*np.median(r[keep]),2.0)
    keep=r<thr
    print(it,keep.sum(),'med %.2f p90 %.2f IRpx'%(np.median(r[keep]),np.percentile(r[keep],90)))
np.savez('fit.npz',PA=PA[keep],PB=PB[keep])
# leave-one-out style check: holdout 10%
rng=np.random.default_rng(0);idx=np.nonzero(keep)[0];rng.shuffle(idx);h=idx[:len(idx)//10];t=idx[len(idx)//10:]
g=RBFInterpolator(PB[t],PA[t],kernel='thin_plate_spline',smoothing=2000,degree=1)
rr=np.hypot(*(g(PB[h])-PA[h]).T);print('holdout med %.2f p90 %.2f IRpx'%(np.median(rr),np.percentile(rr,90)))
print('CK3 bbox of pts',PB[keep].min(0),PB[keep].max(0))
