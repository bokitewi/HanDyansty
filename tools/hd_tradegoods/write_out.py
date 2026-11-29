# Write county_potential_trade_goods.txt from a result json + validate
import json, os, sys, collections
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR)
RAW35 = ['grain', 'millet', 'rice', 'fish', 'fruit', 'oil', 'honey', 'tea', 'horses', 'cattle', 'silver', 'gold', 'iron',
         'copper', 'wine', 'gems', 'amber', 'ivory', 'jade', 'wood', 'hemp', 'wool', 'cotton', 'flax', 'furs', 'sugar',
         'spices', 'ceramics', 'silk', 'incense', 'medicaments', 'stone', 'salt', 'alum', 'dyes']
# vanilla file order
ORDER = ['alum', 'medicaments', 'horses', 'amber', 'honey', 'cattle', 'copper', 'cotton', 'dyes', 'fish', 'flax', 'fruit',
         'furs', 'gems', 'gold', 'grain', 'hemp', 'incense', 'iron', 'ivory', 'jade', 'millet', 'oil', 'rice', 'salt',
         'silk', 'silver', 'spices', 'stone', 'sugar', 'wine', 'wood', 'wool', 'tea', 'ceramics']

def write(res, path, header):
    C = json.load(open('mod_counties.json', encoding='utf-8'))
    bad = [ck for ck in res if ck not in C and not res[ck].get('extra')]
    assert not bad, bad
    by = collections.defaultdict(list)
    for ck in sorted(res):
        r = res[ck]
        for g in ([r['main']] if r['main'] else []) + r['sec']:
            assert g in RAW35, (ck, g)
            by[g].append(ck)
    lines = ['\ufeff' + header.rstrip() + '\n']
    for g in ORDER:
        cs = by.get(g, [])
        lines.append(f'trade_good_{g} = {{\n\tcounties = {{\n')
        for i in range(0, len(cs), 12):
            lines.append('\t\t' + ' '.join(cs[i:i + 12]) + '\n')
        lines.append('\t}\n}\n\n')
    open(path, 'w', encoding='utf-8').write(''.join(lines))
    mc = collections.Counter(r['main'] for r in res.values())
    sizes = collections.Counter(bool(r['main']) + len(r['sec']) for r in res.values())
    missing = [ck for ck in C if ck not in res]
    return dict(mains={g: mc[g] for g in RAW35}, short=[g for g in RAW35 if mc[g] < 11], sizes=dict(sizes), missing=len(missing))

if __name__ == '__main__':
    res = json.load(open(sys.argv[1], encoding='utf-8'))
    print(write(res, sys.argv[2], '# test'))
