import numpy as np, pickle
from collections import Counter, defaultdict
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
vland,vo,mland,mo=pickle.load(open('lands.pkl','rb'))
lab=np.load('vproj.npy'); vb=pickle.load(open('vb.pkl','rb'))
mi=np.load('mod_ids.npy'); M,V=pickle.load(open('seas.pkl','rb'))
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
H,W=mland.shape; msub=mi[mo[0]:mo[0]+H,mo[1]:mo[1]+W]
mb={int(v['province']):b for b,v in mT.items() if b.startswith('b_') and 'province' in v and anc(mT,b,'e_')=='e_uuii_fusang' and anc(mT,b,'k_') not in ('k_uuii_kunu_region','k_aynumosir')}
vc_of={p:anc(vT,b,'c_') for p,b in vb.items()}
res={}
for p,b in mb.items():
    m=(msub==p)
    cnt=Counter(vc_of.get(x) for x in lab[m])
    tot=m.sum(); (c,n)=cnt.most_common(1)[0]
    res[p]=(b,anc(mT,b,'c_'),c,n/tot,tot,cnt)
pickle.dump(res,open('stats.pkl','wb'))
bycounty=defaultdict(list)
for p,(b,mc,c,f,tot,cnt) in res.items(): bycounty[c].append(p)
straddle=[p for p,r in res.items() if r[3]<0.8]
print('mod baronies in scope',len(mb),'straddling(<80%)',len(straddle))
# vanilla counties in Honshu/Shikoku
vcs=sorted({c for c in vc_of.values() if anc(vT,c,'k_')!='k_tsukushi'})
print('vanilla counties honshu+shikoku',len(vcs))
z=[c for c in vcs if c not in bycounty]
print('vanilla counties with 0 mod baronies:',[vL.get(c,c) for c in z])
hist=Counter(len(bycounty[c]) for c in vcs); print('mod baronies per vanilla county hist',sorted(hist.items()))
# also unowned land in mod (impassable) inside japan
imp=set(np.unique(msub[mland]))-set(mb)-{0}
print('other mod provinces in mland:',len(imp), sorted(imp)[:40])
# vanilla baronies count
vbc=Counter(vc_of[p] for p in vb if vc_of[p] in vcs); print('vanilla baronies',sum(vbc.values()))
# which mod counties are vanilla-keyed (filled)
mcs=Counter(r[1] for r in res.values()); print('mod counties in scope',len(mcs))
