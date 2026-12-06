import re,glob,pickle,sys
sys.path.insert(0,'.')
from lt import *
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
H={}; where={}
for f in glob.glob(MOD+'history/provinces/*.txt'):
    s=open(f,encoding='utf-8-sig',errors='replace').read()
    for m in re.finditer(r'(?m)^(\d+)\s*=\s*\{',s):
        j=m.end();d=1
        while d: d+=(s[j]=='{')-(s[j]=='}'); j+=1
        body=s[m.end():j-1]
        flat=re.sub(r'\{[^{}]*\}','',re.sub(r'#[^\n]*','',body))
        h=re.search(r'\bholding\s*=\s*(\w+)',flat)
        p=int(m.group(1))
        if h: H[p]=h.group(1); where.setdefault(p,[]).append(f.split('/')[-1])
pickle.dump((H,where),open('holdings.pkl','wb'))
nc=0;ex=[]
for f in glob.glob(MOD+'common/landed_titles/*.txt'):
    for n in walk(parse(open(f,encoding='utf-8-sig',errors='replace').read())):
        if n.key.startswith('c_'):
            ps=[int(b.province) for b in n.kids if b.province]
            for p in ps[1:]:
                if H.get(p)=='tribal_holding': nc+=1; ex.append((n.key,p))
print('non-capital tribal',nc,ex[:10])
multi=[p for p,w in where.items() if len(w)>1]; print('multi-def provinces',len(multi))
