import numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
R='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/'
M='D:/SteamLibrary/steamapps/workshop/content/859580/2501265160/'
d=np.load('map.npz');mx,my,inh=d['mx'],d['my'],d['inh']
ck=np.asarray(Image.open(R+'map_data/heightmap.png'))[1200:5200,0:6400].astype(np.float32)
ir=np.asarray(Image.open(M+'map_data/heightmap.png')).astype(np.float32)
irs=cv2.remap(ir,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=-1)
np.save('ir_hm_proj.npy',irs.astype(np.float32))
inT=np.load('inT.npy')
print('ck hm range',ck.min(),ck.max(),'ir range',ir.min(),ir.max())
for name,m in [('inT',inT),('hull-not-inT',inh&~inT&(irs>=0))]:
    a,b=ck[m],irs[m]
    print(name,m.sum(),'ck pct',np.percentile(a,[1,10,50,90,99]).round(1),'ir pct',np.percentile(b,[1,10,50,90,99]).round(1),'corr',np.corrcoef(a,b)[0,1].round(3))
# fit linear on hull outside inT, land(ck>25)
m=inh&~inT&(irs>=0)&(ck>25)
a,b=ck[m][::50],irs[m][::50]
A=np.c_[b,np.ones_like(b)];k=np.linalg.lstsq(A,a,rcond=None)[0];print('lin fit ck = %.3f*ir + %.2f'%tuple(k))
qs=np.linspace(1,99,13);print('quantile pairs',list(zip(np.percentile(b,qs).round(1),np.percentile(a,qs).round(1))))
