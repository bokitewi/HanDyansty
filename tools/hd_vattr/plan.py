# -*- coding: utf-8 -*-
import pickle, collections, sys, re, os
sys.stdout.reconfigure(encoding='utf-8')
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
exec(open(os.path.join(MOD,'tools/hd_dupcheck/audit.py'),encoding='utf-8').read().split('# ---------- localization')[0])
TR = {}
for f in os.listdir(MOD+'/common/traits'):
    p = os.path.join(MOD,'common/traits',f)
    if not f.endswith('.txt'): continue
    for k, body, ln, cm in parse_top(read(p)):
        if not isinstance(body, list): continue
        d = {'category': None, 'opp': set(), 'group': None, 'level': None}
        for kk, vv, _ in body:
            if kk == 'category' and isinstance(vv, str): d['category'] = vv
            if kk == 'group' and isinstance(vv, str): d['group'] = vv
            if kk == 'opposites' and isinstance(vv, list): d['opp'] = {x for _, x, _ in vv if isinstance(x, str)}
        TR[k] = d
def cat(t):
    d = TR.get(t, {}); c = d.get('category')
    if t.startswith('education_'): return 'education'
    return c
def grp(t):
    d = TR.get(t, {})
    return d.get('group') or t
cands = pickle.load(open('cands.pkl','rb'))
def plan(m, v):
    have = list(m['traits']); add = []; skip = []
    hs = set(have)
    for t in v['traits']:
        if t in hs: continue
        c = cat(t)
        npers = sum(1 for x in have + add if cat(x) == 'personality')
        allt = have + add
        if any(t in TR.get(x, {}).get('opp', set()) or x in TR.get(t, {}).get('opp', set()) for x in allt):
            skip.append((t, '相反')); continue
        if any(grp(x) == grp(t) and x != t for x in allt) and grp(t) != t:
            skip.append((t, '同组已有')); continue
        if c == 'education' and any(cat(x) == 'education' for x in allt):
            skip.append((t, '已有教育')); continue
        if c == 'personality' and npers >= 3:
            skip.append((t, '性格满3')); continue
        add.append(t)
    return add, skip
st = collections.Counter(); sk = collections.Counter(); addc = collections.Counter()
for o in cands:
    m, v = o['m'], o['v']
    empty = not (set(m['traits']) - {'historical_character'}) and not m['skills']
    add, skip = plan(m, v)
    o['add'], o['skip'], o['empty'] = add, skip, empty
    st[('空' if empty else '部分') + ('/有可加' if add else '/无可加')] += 1
    for t, r in skip: sk[r] += 1
    for t in add: addc[cat(t)] += 1
print(st); print('跳过原因', sk); print('新增按类别', addc)
print('skills', [(o['m']['id'], o['v']['skills'], o['m']['skills']) for o in cands if o['v']['skills']])
print('dtraits', [(o['m']['id'], o['v']['dtraits']) for o in cands if o['v']['dtraits']])
pickle.dump(cands, open('cands.pkl','wb'))
