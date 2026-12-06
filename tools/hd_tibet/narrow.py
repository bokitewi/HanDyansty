import json,numpy as np,cv2
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
d=np.load('corr_v1.npz');lab=d['lab'].copy();X0,Y0,X1,Y1=d['box'];cj=json.load(open('corr.json',encoding='utf-8'))
DROP=[3,5,8,32,39,44,46]
lab[np.isin(lab,DROP)]=-1
H,W=lab.shape
line=np.zeros((H,W),np.uint8)
for r in cj['routes']:
    cv2.polylines(line,[np.array([(x-X0,y-Y0) for x,y in r],np.int32)],False,1,1)
dist=ndimage.distance_transform_edt(line==0)
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/'
hm=np.asarray(Image.open(C+'heightmap.png').convert('L'))[Y0:Y1,X0:X1].astype(np.float32)
rel=hm-cv2.GaussianBlur(hm,(0,0),20);rel/=rel.std()          # >0 ridge, <0 valley
def nz(seed,sig):
    a=cv2.GaussianBlur(np.random.default_rng(seed).standard_normal((H,W)).astype(np.float32),(0,0),sig);return a/a.std()
thr=78+24*nz(21,30)+10*nz(22,9)+4*nz(23,3)-14*np.clip(rel,-2,2)
keep=(lab>=0)&(dist<thr)
# always keep a spine along route so chain never breaks
spine=dist<(36+10*nz(24,6)+5*nz(25,2))
keep|=spine&(lab>=0)
lab2=np.where(keep,lab,-1)
# per-province: keep largest connected piece
for k in np.unique(lab2[lab2>=0]):
    m=lab2==k;l,n=ndimage.label(m)
    if n>1:
        sz=ndimage.sum(m,l,range(1,n+1));lab2[m&(l!=np.argmax(sz)+1)]=-1
# whole corridor: drop pieces not connected to main body
l,n=ndimage.label(lab2>=0);sz=ndimage.sum(lab2>=0,l,range(1,n+1));lab2[(lab2>=0)&(l!=np.argmax(sz)+1)]=-1
s=np.bincount(lab2[lab2>=0])
s=s[s>0];print('provinces',len(s),'median',int(np.median(s)),'min',s.min(),'max',s.max(),'px',(lab2>=0).sum(),'before',(d['lab']>=0).sum())
np.savez_compressed('corr.npz',lab=lab2,seeds=d['seeds'],box=d['box'])
