# -*- coding: utf-8 -*-
# 解析 mod 与原版历史人物，按姓名+生年匹配，导出 pickle
import os, re, sys, pickle
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hd_dupcheck'))
import importlib.util
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
GAME = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
OUT = os.path.dirname(os.path.abspath(__file__))
# 只借用 audit.py 前半（解析/本地化/王朝），不跑人物部分
src = open(os.path.join(MOD, 'tools/hd_dupcheck/audit.py'), encoding='utf-8').read()
src = src.split('# ---------- characters')[0]
g = {'__file__': os.path.join(MOD, 'tools/hd_dupcheck/audit.py')}
exec(compile(src, 'audit_head', 'exec'), g)
parse_top, read, walk, loc, surname, date = g['parse_top'], g['read'], g['walk'], g['loc'], g['surname'], g['date']
DYN, HOUSE, LOC = g['DYN'], g['HOUSE'], g['LOC']

SK = ('diplomacy', 'martial', 'stewardship', 'intrigue', 'learning', 'prowess')
HEXN = re.compile(r'_([0-9A-Fa-f]{4,5})')

def given(nk):
    if not nk: return ''
    v = LOC.get(nk)
    if v: return loc(nk)
    hs = HEXN.findall(nk)
    if hs:
        try: return ''.join(chr(int(h, 16)) for h in hs)
        except Exception: pass
    return nk

def chars(path, fname):
    res = []
    for cid, body, ln, cm in parse_top(read(path)):
        if not isinstance(body, list): continue
        c = dict(id=cid, file=fname, line=ln, comment=cm.lstrip('#').strip(), birth=None, death=None,
                 female='no', traits=[], dtraits=[], skills={}, other={})
        for k, v, _ in body:
            if k is None: continue
            d = date(k)
            if d and isinstance(v, list):
                for kk, vv, _ in v:
                    if kk == 'birth' and c['birth'] is None: c['birth'] = d
                    elif kk == 'death' and c['death'] is None: c['death'] = d
                    elif kk == 'add_trait' and isinstance(vv, str): c['dtraits'].append((d, vv))
            elif k == 'trait' and isinstance(v, str): c['traits'].append(v)
            elif k in SK and isinstance(v, str): c['skills'][k] = v
            elif isinstance(v, str): c[k] = v
            else: c['other'][k] = v
        c['given'] = given(c.get('name'))
        c['surname'] = surname(c)
        res.append(c)
    return res

MODC = []
for f in sorted(os.listdir(os.path.join(MOD, 'history/characters'))):
    if f.endswith('.txt'):
        MODC += chars(os.path.join(MOD, 'history/characters', f), f)
VAN = []
for p in walk(os.path.join(GAME, 'history/characters')):
    rel = os.path.relpath(p, os.path.join(GAME, 'history/characters'))
    for c in chars(p, rel):
        if c['birth'] and c['birth'][0] <= 700: VAN.append(c)
pickle.dump(dict(MODC=MODC, VAN=VAN), open(os.path.join(OUT, 'chars.pkl'), 'wb'))
print('mod', len(MODC), 'vanilla<=700', len(VAN))
