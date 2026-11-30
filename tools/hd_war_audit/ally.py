import re,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
exec(open('realms.py',encoding='utf-8').read().split("print('independent")[0])
rel=t[t.index('\nrelations={'):t.index('\nschemes={')]
indep=set(cnt)
big=[h for h,n in cnt.most_common(40)]
allies=collections.defaultdict(set); truces=collections.defaultdict(set)
for blk in rel.split('\n {\n')[1:]:
    f=re.search(r'first=(\d+)',blk); s=re.search(r'second=(\d+)',blk)
    if not f or not s: continue
    a,b=f.group(1),s.group(1)
    if 'alliances=' in blk: allies[a].add(b); allies[b].add(a)
print('independent-independent alliances:',sum(1 for a in indep for b in allies[a] if b in indep)//2)
print('total alliance pairs',sum(len(v) for v in allies.values())//2)
for h in big[:30]:
    al=[ (names.get(b,'?'),cnt.get(b,0)) for b in allies[h] if b in indep]
    print(cnt[h], names.get(h,'?'), 'allies:', al)
