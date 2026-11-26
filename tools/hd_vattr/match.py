# -*- coding: utf-8 -*-
import pickle, collections, opencc
cc = opencc.OpenCC('t2s')
D = pickle.load(open('chars.pkl', 'rb')); M, V = D['MODC'], D['VAN']
def full(c): return cc.convert(c['surname'] + c['given'])
for c in M + V: c['full'] = full(c)
vb = collections.defaultdict(list)
for c in V:
    if c['surname'] and c['given']: vb[(c['full'], c['female'])].append(c)
SKIPT = {'historical_character'}
matches = []; amb = 0
for m in M:
    if not m['birth'] or not m['surname']: continue
    cands = [v for v in vb.get((m['full'], m['female']), []) if abs(v['birth'][0] - m['birth'][0]) <= 15]
    if not cands: continue
    if len(cands) > 1:
        amb += 1
        cands.sort(key=lambda v: abs(v['birth'][0] - m['birth'][0]))
        if abs(cands[0]['birth'][0]-m['birth'][0]) == abs(cands[1]['birth'][0]-m['birth'][0]): continue
    matches.append((m, cands[0]))
print('matches', len(matches), 'ambiguous', amb)
vt = sum(1 for m, v in matches if v['traits'] or v['skills'])
print('vanilla has traits/skills', vt)
mt0 = sum(1 for m, v in matches if (v['traits'] or v['skills']) and not (set(m['traits']) - SKIPT) and not m['skills'])
print('mod has none (only historical_character)', mt0)
mpart = sum(1 for m, v in matches if (set(v['traits']) - set(m['traits'])) and (set(m['traits']) - SKIPT))
print('mod partial, vanilla has extra traits', mpart)
db = collections.Counter(abs(v['birth'][0]-m['birth'][0]) for m, v in matches); print(sorted(db.items())[:20])
# 每个 mod ID 多次匹配？每个原版多次被匹配？
vc = collections.Counter(v['id'] for m, v in matches); print('vanilla matched by >1 mod chars', sum(1 for x in vc.values() if x > 1))
import random; random.seed(1)
for m, v in random.sample(matches, 12):
    print(m['id'], m['full'], m['birth'][0], m['traits'], '|', v['id'], v['full'], v['birth'][0], v['traits'], v['skills'])
pickle.dump(matches, open('matches.pkl', 'wb'))
