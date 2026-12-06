import sys,json,glob,re;sys.path.insert(0,'.')
from irparse import *
from collections import Counter,defaultdict,deque
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/'
ccls=parse_default(C+'default.map');icls=parse_default(M+'default.map');areas=parse_areas(M+'areas.txt')
ck=np.load('ck_ids.npy')[1200:5200,0:6400].astype(np.int32);new=np.load('new.npy')
comp=np.where(new>0,new,ck)
pairs=Counter()
for a,b in[(comp[:,:-1],comp[:,1:]),(comp[:-1,:],comp[1:,:])]:
    m=a!=b
    for x,y in zip(a[m].tolist(),b[m].tolist()): pairs[(min(x,y),max(x,y))]+=1
adj=defaultdict(dict)
for (a,b),n in pairs.items(): adj[a][b]=n;adj[b][a]=n
def ckind(i):
    s=ccls.get(i,set())
    if s&{'sea_zones','lakes','impassable_seas','river_provinces'}: return 'water'
    if 'impassable_mountains' in s or i==0: return 'imp'
    return 'land'
def nkind(v):
    if v>=200000: return 'corr'
    if v>=100000: return 'irland' if not icls.get(v-100000) else 'irimp'
    return 'mod'+ckind(v)
NEW=sorted(np.unique(new[new>0]).tolist())
out={'touch_modland':{},'touch_water':{}}
for v in NEW:
    if nkind(v)=='irimp': continue
    ml=[(u,n) for u,n in adj[v].items() if u<100000 and ckind(u)=='land']
    mw=[(u,n) for u,n in adj[v].items() if u<100000 and ckind(u)=='water']
    if ml: out['touch_modland'][v]=ml
    if mw: out['touch_water'][v]=mw
print('touch mod land',out['touch_modland'])
print('touch water',out['touch_water'])
# 被整块抹掉的 mod 省份
full=np.load('ck_ids.npy');tot=np.bincount(full.ravel().astype(np.int64))
rep=np.bincount(ck[new>0].ravel(),minlength=len(tot))
gone=[(i,int(tot[i]),int(rep[i])) for i in np.nonzero(rep)[0] if rep[i]>=tot[i]]
print('touched mod ids',[(int(i),int(tot[i]),int(rep[i])) for i in np.nonzero(rep)[0]],'GONE',gone)
# 连通
pas=lambda v:nkind(v) in('irland','corr','modland')
L=[v for v in NEW if nkind(v) in('irland','corr')]
seen={L[0]};q=deque([L[0]])
while q:
    x=q.popleft()
    for u in adj[x]:
        if u not in seen and nkind(u) in('irland','corr'): seen.add(u);q.append(u)
print('disconnected new land',[v for v in L if v not in seen])
json.dump({str(k):{str(u):n for u,n in d.items()} for k,d in adj.items() if k in set(NEW)},open('newadj.json','w'))
