import re,sys,collections,json,bisect
sys.stdout.reconfigure(encoding='utf-8')
exec(open('realms.py',encoding='utf-8').read().split("print('independent")[0])
adj=json.load(open(r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/tools/hd190/_adj_cache.json',encoding='utf-8'))['county']
owner={}
for i,(k,h,l) in titles.items():
    if k.startswith('c_') and h: owner[k]=titles[top(i)][1]
liv=t[c:d]
idx={m.group(1):m.start() for m in re.finditer(r'\n(\d+)=\{\n\tfirst_name',liv)}
keys=sorted(idx.values())
def body(cid):
    s=idx[cid]; j=bisect.bisect_right(keys,s); e=keys[j] if j<len(keys) else len(liv); return liv[s:e]
def strength(cid):
    if cid not in idx: return 0
    m=re.search(r'current_strength=(\d+)',body(cid)); return int(m.group(1)) if m else 0
nbr=collections.defaultdict(set)
for cty,ns in adj.items():
    a=owner.get(cty)
    for n in ns:
        b=owner.get(n)
        if a and b and a!=b: nbr[a].add(b)
S={}
for h,_ in cnt.most_common(30): S[h]=strength(h)
for h,n in cnt.most_common(25):
    s=S[h] or strength(h)
    out=[]
    for b in nbr[h]:
        if cnt.get(b,0)>=5:
            sb=S.get(b) or strength(b); S[b]=sb
            out.append(f"{names.get(b,'?')}({cnt[b]}县,{sb},{'OK' if sb<=1.2*s else 'X'})")
    print(f"{names.get(h,'?')} {n}县 兵{s}: "+' '.join(out))
