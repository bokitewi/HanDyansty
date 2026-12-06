import numpy as np, pickle, re
from collections import Counter, defaultdict
from scipy.optimize import linear_sum_assignment
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
res=pickle.load(open('stats.pkl','rb'))
assign,keymap0,first=pickle.load(open('match.pkl','rb'))
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
frozen={r[1] for r in res.values() if not r[1].startswith('c_uuii')}
vcount=Counter(anc(vT,b,'c_') for b in vT if b.startswith('b_') and 'province' in vT[b])
frac=lambda p,c: res[p][5].get(c,0)/res[p][4]
A=dict(assign)
A[4336]='c_owari'; A[4327]='c_owari'
caps=set(first.values())
def cur():
    d=defaultdict(list)
    for p,c in A.items(): d[c].append(p)
    for p,r in res.items():
        if r[1] in frozen: d[r[1]].append(p)
    return d
moves=[]
changed=True
while changed:
    changed=False
    by=cur()
    for t in sorted(by, key=lambda c:len(by[c])):
        if len(by[t])!=1 or vcount[t]<2: continue
        best=None
        for p,c in A.items():
            if c==t or p in caps: continue
            if len(by[c])<3: continue
            f=frac(p,t)
            if f>=0.05 and (best is None or f>best[0]): best=(f,p,c)
        if best:
            f,p,c=best; A[p]=t; moves.append((p,mL.get(res[p][0]),vL[c],'->',vL[t],round(f,2))); changed=True; break
A[4387]='c_sagami'; moves.append((4387,'东贺美','武藏','->','相模','贺美首府随键'))
for m in moves: print('调剂',m)
by=cur()
# county key matching (redo with final A)
olds=sorted({r[1] for r in res.values() if r[1].startswith('c_uuii')})
targets=sorted(set(A.values())-frozen)
W=np.zeros((len(olds),len(targets)))
for p,c in A.items():
    if c in frozen: continue
    W[olds.index(res[p][1]),targets.index(c)]+=1
for i,o in enumerate(olds):
    c=A.get(first[o])
    if c in targets: W[i,targets.index(c)]+=10
W[olds.index('c_uuii_p_4336'),targets.index('c_owari')]+=10
r_,c_=linear_sum_assignment(-W)
keymap={targets[j]:olds[i] for i,j in zip(r_,c_) if W[i,j]>0}
# dominant donor per new county
donor={}
for t in targets:
    cnt=Counter(res[p][1] for p in by[t] if p in A)
    donor[t]=max(cnt.items(), key=lambda kv:(kv[1], kv[0]==keymap.get(t)))[0]
# duchies
newduchy={t:anc(vT,t,'d_') for t in targets}
oldd=['d_chuyun_xiematai','d_jingji','d_dadao','d_xiematai','d_duima','d_zhongbu']
vd=sorted(set(newduchy.values()))
yam=[d for d in vd if anc(vT,d,'k_')=='k_yamato']
W2=np.zeros((len(oldd),len(yam)))
for p,c in A.items():
    od=anc(mT,res[p][1],'d_'); nd=newduchy.get(c)
    if od in oldd and nd in yam: W2[oldd.index(od),yam.index(nd)]+=1
dcap={}
for od in oldd:
    capc=mT[od].get('capital'); cp=first.get(capc)
    nd=newduchy.get(A.get(cp)) if cp else None
    dcap[od]=(capc,nd)
    if nd in yam: W2[oldd.index(od),yam.index(nd)]+=10
r_,c_=linear_sum_assignment(-W2)
dkey={yam[j]:oldd[i] for i,j in zip(r_,c_) if W2[i,j]>=1}
print('--- 公国')
for od in oldd: print(od,mL.get(od),'首府县',dcap[od][0],mL.get(dcap[od][0]),'-> 原版公国',vL.get(dcap[od][1]),'| 键给',[vL.get(k) for k,v in dkey.items() if v==od] or '退役')
print('--- 伯爵领')
rows=[]
for t in sorted(targets,key=lambda t:(anc(vT,t,'k_'),newduchy[t],t)):
    rows.append((anc(vT,t,'k_'),vL.get(newduchy[t]),dkey.get(newduchy[t],newduchy[t]),vL.get(t),keymap.get(t,t),len(by[t]),vcount[t],mL.get(donor[t]),donor[t]))
    print(*rows[-1])
for t in sorted(frozen):
    extra=[p for p in by[t] if p in A]
    if extra: print('冻结县增补',vL.get(t),t,len(by[t]),'van',vcount[t],'from',Counter(mL.get(res[p][1]) for p in extra))
retired=[o for o in olds if o not in keymap.values()]
print('退役县键',[(o,mL.get(o)) for o in retired])
pickle.dump(dict(A=A,keymap=keymap,donor=donor,dkey=dkey,newduchy=newduchy,targets=targets,frozen=frozen,first=first,by=dict(by)),open('plan.pkl','wb'))
