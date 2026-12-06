import re,glob,os,sys
from collections import Counter,defaultdict
sys.path.insert(0,'.')
from lt import *
M=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
R=parse(open(M+'common/landed_titles/00_e_uuii_fusang.txt',encoding='utf-8-sig').read())
jc={n.key for n in walk(R) if n.key.startswith('c_')}
ev=defaultdict(list)
for fi,f in enumerate(sorted(glob.glob(M+'history/titles/*.txt'))):
    s=re.sub(r'#[^\n]*','',open(f,encoding='utf-8-sig').read())
    for m in re.finditer(r'(?m)^(c_\w+)\s*=\s*\{',s):
        if m.group(1) not in jc: continue
        j=m.end();d=1
        while d: d+=(s[j]=='{')-(s[j]=='}'); j+=1
        for dm in re.finditer(r'(-?\d+)\.(\d+)\.(\d+)\s*=\s*\{([^{}]*)\}',s[m.end():j]):
            h=re.search(r'holder\s*=\s*(\w+)',dm.group(4))
            if h: ev[m.group(1)].append(((int(dm.group(1)),int(dm.group(2)),int(dm.group(3))),fi,h.group(1)))
for T in [(22,11,13),(89,1,30),(190,1,1),(218,1,1),(253,3,1),(263,9,20),(304,11,20),(346,12,10),(370,2,13),(404,3,24),(531,7,1),(617,6,23)]:
    cnt=Counter(); none=[]
    for c in jc:
        l=[e for e in ev.get(c,[]) if e[0]<=T]
        if not l: none.append(c); continue
        cnt[max(l)[2]]+=1
    print(T,'最多',cnt.most_common(2),'无主县',len(none),none[:6])
