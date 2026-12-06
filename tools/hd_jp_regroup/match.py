import numpy as np, pickle, re
from collections import Counter, defaultdict
from scipy.optimize import linear_sum_assignment
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
res=pickle.load(open('stats.pkl','rb'))
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
s=open(MOD+'common/landed_titles/00_e_uuii_fusang.txt',encoding='utf-8-sig').read()
first={}
for m in re.finditer(r'(c_uuii_p_\d+)\s*=\s*\{\s*color\s*=\s*\{[^}]*\}\s*b_\w+\s*=\s*\{\s*color\s*=\s*\{[^}]*\}\s*province\s*=\s*(\d+)',s):
    first[m.group(1)]=int(m.group(2))
allowed={c for c in (anc(vT,b,'c_') for b in vT if b.startswith('b_')) if anc(vT,c,'k_') in ('k_yamato','k_azuma')}
frozen={r[1] for r in res.values() if not r[1].startswith('c_uuii')}
# reassign with allowed restriction
assign={}
for p,r in res.items():
    if not r[1].startswith('c_uuii'): continue
    cnt=Counter({k:v for k,v in r[5].items() if k in allowed})
    assign[p]=cnt.most_common(1)[0][0]
olds=sorted({r[1] for r in res.values() if r[1].startswith('c_uuii')})
targets=sorted(set(assign.values())-frozen)
W=np.zeros((len(olds),len(targets)))
for p,c in assign.items():
    if c in frozen: continue
    W[olds.index(res[p][1]),targets.index(c)]+=1
for i,o in enumerate(olds):
    cap=first[o]; c=assign.get(cap)
    if c in targets: W[i,targets.index(c)]+=10
r_,c_=linear_sum_assignment(-W)
keymap={}
for i,j in zip(r_,c_):
    if W[i,j]>0: keymap[targets[j]]=olds[i]
for o in olds:
    cap=first[o]; capc=assign[cap]
    kept=[t for t,k in keymap.items() if k==o]
    print(o,mL.get(o),'首府',cap,'->',vL.get(capc),'| 键给',[vL.get(t) for t in kept] or '退役')
print('vanilla-key counties new:',[vL.get(t) for t in targets if t not in keymap])
pickle.dump((assign,keymap,first),open('match.pkl','wb'))
