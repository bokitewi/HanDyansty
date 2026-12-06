import numpy as np, pickle
from scipy import ndimage
from scipy.spatial import cKDTree
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
M,V=pickle.load(open('seas.pkl','rb'))
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
def provs(T,pred):
    return {int(v['province']) for b,v in T.items() if b.startswith('b_') and 'province' in v and pred(b)}
mi=np.load('mod_ids.npy'); vi=np.load('van_ids.npy')
# vanilla: Japan = e_japan + k_hitakami (vanilla) ; mod: fusang
vJ=provs(vT,lambda b: anc(vT,b,'e_')=='e_japan' or anc(vT,b,'k_')=='k_hitakami')
mJ=provs(mT,lambda b: anc(mT,b,'e_')=='e_uuii_fusang' and anc(mT,b,'k_')!='k_aynumosir')
print(len(vJ),len(mJ))
def coast(ids,J,sea,win):
    y0,y1,x0,x1=win
    sub=ids[y0:y1,x0:x1]
    land=np.isin(sub,list(J))
    # include unowned land pixels inside Japan (impassable) : fill holes of land within the island
    seam=np.isin(sub,list(sea))
    near=ndimage.binary_dilation(land,iterations=40)
    landall=(~seam)&(sub>0)&near
    lab,n=ndimage.label(landall)
    keep=np.unique(lab[land]); keep=keep[keep>0]
    landall=np.isin(lab,keep)
    er=landall&~ndimage.binary_erosion(landall)
    ys,xs=np.nonzero(er)
    return np.c_[xs+x0,ys+y0].astype(float), landall,(y0,x0)
def bbox(ids,J,pad=60):
    m=np.isin(ids,list(J)); ys,xs=np.nonzero(m)
    return max(ys.min()-pad,0),min(ys.max()+pad,ids.shape[0]),max(xs.min()-pad,0),min(xs.max()+pad,ids.shape[1])
vc,vland,vo=coast(vi,vJ,V['sea_zones']|V.get('impassable_seas',set()),bbox(vi,vJ))
mc,mland,mo=coast(mi,mJ,M['sea_zones']|M.get('impassable_seas',set()),bbox(mi,mJ))
print(len(vc),len(mc))
np.save('vc.npy',vc);np.save('mc.npy',mc)
pickle.dump((vland,vo,mland,mo),open('lands.pkl','wb'))
