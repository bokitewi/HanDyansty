import os
import re, glob, os, collections, json
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')

def blocks(t):
    for m in re.finditer(r'^([A-Za-z_0-9]+)\s*=\s*\{', t, re.M):
        i = m.end(); d = 1
        while d and i < len(t):
            c = t[i]; d += (c == '{') - (c == '}'); i += 1
        yield m.group(1), t[m.end():i]

def load_defs(sub):
    out = {}
    # vanilla first, mod overrides by file name: approximate by key override
    for root in (VAN, MOD):
        for f in glob.glob(os.path.join(root, sub, '**', '*.txt'), recursive=True):
            t = open(f, encoding='utf-8-sig', errors='ignore').read()
            for name, body in blocks(t):
                out[name] = (os.path.basename(f), body)
    return out

bdefs = load_defs('common/buildings')
ddefs = load_defs('common/districts')

def bgoods(b):
    """建筑产出（_add）或放大（_mult，原版特殊矿）的产品，以及 special_mine 标记。"""
    if b not in bdefs: return [], []
    body = bdefs[b][1]
    return sorted(set(re.findall(r'trade_good_(\w+?)_production_(?:add|mult)', body))), re.findall(r'flag\s*=\s*(special_mine\w*)', body)

placed = []
for f in glob.glob(os.path.join(MOD, 'history/provinces/*.txt')):
    t = open(f, encoding='utf-8-sig', errors='ignore').read()
    for pid, body in blocks(t):
        for d in re.findall(r'special_district_slot\s*=\s*(\w+)', body):
            prim = re.findall(r'primary_building\s*=\s*(\w+)', ddefs.get(d, ('', ''))[1])
            blds = re.findall(r'\b(\w+)\b', ' '.join(re.findall(r'buildings\s*=\s*\{([^}]*)\}', ddefs.get(d, ('', ''))[1])))
            g, fl = set(), set()
            for b in prim + blds:
                gg, ff = bgoods(b); g |= set(gg); fl |= set(ff)
            placed.append(dict(prov=int(pid) if pid.isdigit() else pid, district=d, primary=prim, goods=sorted(g), flags=sorted(fl), file=os.path.basename(f)))

for p in placed:
    if p['goods'] or p['flags']:
        print(p['prov'], p['district'], p['goods'], p['flags'])
print(len(placed), 'special districts placed')
json.dump(placed, open(os.path.join(SCR, 'special_districts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
