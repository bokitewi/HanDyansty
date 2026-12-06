import sys, pickle, re, os, copy
sys.path.insert(0,'.')
from lt import *
from collections import Counter
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
OUT='out/'
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
res=pickle.load(open('stats.pkl','rb')); P=pickle.load(open('plan.pkl','rb'))
A,keymap,dkey,frozen,first,by=P['A'],P['keymap'],P['dkey'],P['frozen'],P['first'],P['by']
raw=open(MOD+'common/landed_titles/00_e_uuii_fusang.txt',encoding='utf-8-sig').read()
R=parse(raw).kids[0]
V=parse(open(VAN+'common/landed_titles/01_japan.txt',encoding='utf-8-sig').read())
vnode={n.key:n for n in walk(V)}
mnode={n.key:n for n in walk(R)}
# barony node by province
bnode={int(n.province):n for n in walk(R) if n.province}
order=[int(n.province) for n in walk(R) if n.province]
vfrac=lambda p,c: res[p][5].get(c,0)/res[p][4]
# county -> provinces (final)
cprov={}
for c,ps in by.items(): cprov[c]=sorted(ps,key=order.index)
# choose capital barony
capital_of={}
oldcaps=set(first.values())
for c,ps in cprov.items():
    if c in frozen:
        capital_of[c]=[int(n.province) for n in mnode[c].kids][0]; continue
    k=keymap.get(c,c)
    if k in first and first[k] in ps: cap=first[k]
    else:
        oc=[p for p in ps if p in oldcaps]
        cap=max(oc or ps,key=lambda p:vfrac(p,c))
    capital_of[c]=cap
def county_node(vc):
    ps=cprov[vc]; k=keymap.get(vc,vc)
    if vc in frozen:
        n=mnode[vc]; have={int(b.province) for b in n.kids}
        for p in ps:
            if p not in have: n.kids.append(bnode[p])
        return n
    n=Node(k)
    n.color=mnode[k].color if k in mnode else vnode[vc].color
    cap=capital_of[vc]
    n.kids=[bnode[cap]]+[bnode[p] for p in ps if p!=cap]
    return n
def duchy_node(vd, existing=None):
    k=dkey.get(vd,vd)
    if existing: n=existing; n.kids=[]
    else:
        n=Node(k); n.color=mnode[k].color if k in mnode else vnode[vd].color; n.cbnad='no'
    for vc in vnode[vd].kids:
        if vc.key in cprov: n.kids.append(county_node(vc.key))
    vcap=vnode[vd].capital
    keys=[c.key for c in n.kids]
    capk=keymap.get(vcap,vcap) if vcap in cprov else None
    if not existing: n.capital=capk if capk in keys else keys[0]
    elif n.capital not in keys: print('WARN capital',k,n.capital)
    return n
yam=mnode['k_uuii_yamatai_region']; yam.capital='c_uuii_p_4237'
yam.kids=[duchy_node(d.key) for d in vnode['k_yamato'].kids if d.key.startswith('d_')]
az=mnode['k_azuma']
az.kids=[duchy_node(d.key, mnode[d.key]) for d in vnode['k_azuma'].kids if d.key.startswith('d_')]
R.capital='c_uuii_p_4237'
R.kids=[k for k in R.kids if k.key!='k_uuii_wa_region']
# sanity
allp=[int(n.province) for n in walk(R) if n.province]
assert len(allp)==len(set(allp)), 'dup province'
assert set(allp)==set(order), (set(order)-set(allp))
keys=[n.key for n in walk(R)]
assert len(keys)==len(set(keys))
os.makedirs(OUT+'common/landed_titles',exist_ok=True)
open(OUT+'common/landed_titles/00_e_uuii_fusang.txt','w',encoding='utf-8-sig',newline='\n').write('\n'.join(emit(R))+'\n\n')
pickle.dump(capital_of,open('capital_of.pkl','wb'))
for d in yam.kids+az.kids:
    print(d.key,vL.get(d.key,mL.get(d.key)),'cap',d.capital,'|',' '.join(f"{c.key}({len(c.kids)})" for c in d.kids))
