# -*- coding: utf-8 -*-
import pickle, collections, sys, opencc
sys.stdout.reconfigure(encoding='utf-8')
cc = opencc.OpenCC('t2s')
D = pickle.load(open('chars.pkl', 'rb')); M, V = D['MODC'], D['VAN']
for c in M + V: c['full'] = cc.convert(c['surname'] + c['given'])
def generic(c):
    g = cc.convert(c['given'])
    return (not g) or g in ('某', '某氏', '氏') or g.endswith('某') or (c['female']=='yes' and g.endswith('氏')) or g.isascii()
mb = collections.defaultdict(list); vb = collections.defaultdict(list)
for c in M:
    if c['birth'] and c['surname'] and not generic(c): mb[(c['full'], c['female'])].append(c)
for c in V:
    if c['birth'] and c['surname'] and not generic(c): vb[(c['full'], c['female'])].append(c)
res = []  # (m, v, tier)
for k, vs in vb.items():
    ms = mb.get(k, [])
    if not ms: continue
    for v in vs:
        cand = sorted(ms, key=lambda m: abs(m['birth'][0]-v['birth'][0]))
        d0 = abs(cand[0]['birth'][0]-v['birth'][0])
        tie = len(cand) > 1 and abs(cand[1]['birth'][0]-v['birth'][0]) == d0
        m = cand[0]
        dd = abs(m['death'][0]-v['death'][0]) if m['death'] and v['death'] else 999
        if tie: continue
        if d0 <= 15: tier = 'A'
        elif d0 <= 30 and (len(ms) == 1 and len(vs) == 1 or dd <= 10): tier = 'B'
        else: continue
        res.append((m, v, tier, d0))
# 一个 mod 人物只取最近的原版
best = {}
for r in res:
    i = id(r[0])
    if i not in best or r[3] < best[i][3]: best[i] = r
res = list(best.values())
print(collections.Counter(t for _,_,t,_ in res))
has = lambda v: bool(v['traits'] or v['skills'] or v['dtraits'])
print('with vanilla traits', collections.Counter(t for m,v,t,_ in res if has(v)))
for m,v,t,d in res:
    if t=='B' and has(v): print(m['id'], m['full'], m['birth'][0], m['death'][0] if m['death'] else '', '|', v['id'], v['birth'][0], v['death'][0] if v['death'] else '', v['traits'][:4])
pickle.dump(res, open('matches.pkl', 'wb'))
