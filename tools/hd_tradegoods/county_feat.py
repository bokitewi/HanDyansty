# Per-county EU5 features: location weights, region/area, raw shares, terrain shares
import json, os, collections
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR)
C = json.load(open('mod_counties.json'))
V = json.load(open('barony_votes.json'))
E = json.load(open('eu5_locs.json'))
out = {}
for ck, v in C.items():
    locw = collections.Counter()
    for _, pid in v['baronies']:
        x = V.get(str(pid))
        if not x or not x['locs']: continue
        tot = sum(x['locs'].values())
        for k, w in x['locs'].items():
            locw[k] += w / tot
    n = sum(locw.values()) or 1
    raw = collections.Counter(); reg = collections.Counter(); area = collections.Counter()
    veg = collections.Counter(); topo = collections.Counter(); clim = collections.Counter(); harbor = 0.0
    for k, w in locw.items():
        e = E[k]; w = w / n
        raw[e.get('raw_material', '')] += w
        reg[e['hier'][2]] += w; area[e['hier'][3]] += w
        veg[e.get('vegetation') or 'none'] += w; topo[e.get('topography')] += w; clim[e.get('climate')] += w
        if 'natural_harbor_suitability' in e: harbor += w
    out[ck] = dict(
        locs={k: round(w / n, 3) for k, w in locw.most_common(8)},
        raw={k: round(x, 3) for k, x in raw.most_common()},
        region=reg.most_common(1)[0][0] if reg else '', area=area.most_common(1)[0][0] if area else '',
        veg={k: round(x, 3) for k, x in veg.most_common()}, topo={k: round(x, 3) for k, x in topo.most_common()},
        clim={k: round(x, 3) for k, x in clim.most_common()}, harbor=round(harbor, 3))
json.dump(out, open('county_feat.json', 'w'), ensure_ascii=False)
print(collections.Counter(o['region'] for o in out.values()).most_common())
print('no locs', [k for k, o in out.items() if not o['locs']][:20])
