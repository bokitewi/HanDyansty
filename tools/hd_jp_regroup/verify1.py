import sys,re,glob,pickle
sys.path.insert(0,'.')
from lt import *
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
H={}
import os
for f in glob.glob('out/history/provinces/*.txt')+glob.glob(r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/history/provinces/*.txt"):
    if 'HanDyansty' in f and os.path.exists('out/history/provinces/'+os.path.basename(f)): continue
    s=open(f,encoding='utf-8-sig').read()
    for m in re.finditer(r'(?m)^(\d+)\s*=\s*\{',s):
        j=m.end();d=1
        while d: d+=(s[j]=='{')-(s[j]=='}'); j+=1
        flat=re.sub(r'\{[^{}]*\}','',re.sub(r'#[^\n]*','',s[m.end():j-1]))
        h=re.search(r'\bholding\s*=\s*(\w+)',flat)
        if h: H[int(m.group(1))]=h.group(1)
R=parse(open('out/common/landed_titles/00_e_uuii_fusang.txt',encoding='utf-8-sig').read())
bad=0
for k in R.kids[0].kids:
    if k.key not in ('k_uuii_yamatai_region','k_azuma'): continue
    for d in k.kids:
        for c in d.kids:
            ps=[int(b.province) for b in c.kids]
            hs=[H.get(p,'?') for p in ps]
            ok=hs[0]!='none' and all(h=='none' for h in hs[1:])
            if not ok: bad+=1
            print('OK ' if ok else 'BAD',d.key,c.key,vL.get(c.key) or mL.get(c.key),list(zip(ps,[h[:6] for h in hs])))
print('bad',bad)
