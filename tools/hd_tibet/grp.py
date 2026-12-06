import json,random
from collections import defaultdict
adj={int(k):{int(u):n for u,n in d.items()} for k,d in json.load(open('newadj.json')).items()}
nm=json.load(open('names.json',encoding='utf-8'));prov={int(k):v for k,v in nm['prov'].items()}
by=defaultdict(list)
for i,v in prov.items():
    if v['area']: by[v['area']].append(i)
def part(nodes,seed_trials=4000):
    S=set(nodes);best=None
    A={n:{u-100000:w for u,w in adj[n+100000].items() if u-100000 in S} for n in nodes}
    for t in range(seed_trials):
        r=random.Random(t);un=set(nodes);gs=[]
        while un:
            st=min(un,key=lambda n:(sum(1 for u in A[n] if u in un),r.random()))
            g=[st];un.discard(st)
            left=len(un)+1
            tgt=4 if left%3 and left not in(5,) else 3
            tgt=r.choice([3,4]) if left>=7 else (left if left<=4 else (3 if left in (6,) else 4))
            while len(g)<tgt:
                cand={u for x in g for u in A[x] if u in un}
                if not cand: break
                c=max(cand,key=lambda u:(sum(A[u].get(x,0) for x in g)-0.3*sum(1 for v in A[u] if v in un)*50,r.random()))
                g.append(c);un.discard(c)
            gs.append(g)
        # merge small
        ch=True
        while ch:
            ch=False
            for g in sorted(gs,key=len):
                if len(g)<3:
                    nb=[h for h in gs if h is not g and any(u in A[x] for x in g for u in h)]
                    if nb:
                        h=min(nb,key=len);h+=g;gs.remove(g);ch=True;break
        pen=sum({1:9,2:4,3:0,4:0,5:2}.get(len(g),6) for g in gs)
        inner=sum(A[x].get(y,0) for g in gs for x in g for y in g)
        sc=(pen,-inner)
        if best is None or sc<best[0]: best=(sc,[sorted(g) for g in gs])
    return best
res={}
for a,ns in by.items():
    sc,gs=part(ns);res[a]=gs
    print(a,len(ns),sc,[len(g) for g in gs])
json.dump(res,open('groups.json','w'),indent=0)
