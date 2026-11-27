# Match 新唐书地理志 rows to mod counties
import csv, collections, json, os, re
import placematch as pm
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
F = pm._F
DAO = {
    '关内道': {'west_china_region', 'north_china_region', 'mongolia_region'},
    '河南道': {'north_china_region', 'east_china_region'},
    '河东道': {'north_china_region', 'mongolia_region'},
    '河北道': {'north_china_region', 'manchuria_region'},
    '山南道': {'west_china_region', 'east_china_region', 'north_china_region'},
    '陇右道': {'west_china_region', 'xinjiang_region', 'khorasan_region', 'tibet_region'},
    '淮南道': {'east_china_region', 'north_china_region'},
    '江南道': {'east_china_region', 'south_china_region', 'west_china_region'},
    '剑南道': {'west_china_region', 'south_china_region', 'tibet_region'},
    '岭南道': {'south_china_region', 'indochina_region', 'east_china_region'},
}

def cands(name, dao, zhou=''):
    regs = DAO.get(dao, set())
    out = collections.Counter()
    n = pm.norm(name)
    for cand in {name, n, n + '县', n + '州'}:
        for ck, w in pm.eu5w.get(cand, {}).items():
            if not regs or F[ck]['region'] in regs: out[ck] += 1 + w
    for ck in pm.by_bar.get(n, ()):
        if not regs or F[ck]['region'] in regs: out[ck] += 2
    return out

def match_row(r):
    dao = r['道']
    zhou = r['州/郡'].split('/')[0]
    x = r['县']
    if x.startswith('（'):
        # 州-level: 郡名(天宝) -> mod 郡(duchy) capital / barony; else 州名 via EU5
        jun = r['州/郡'].split('/')[1] if '/' in r['州/郡'] else ''
        jn = re.sub(r'郡$', '', jun)
        c = collections.Counter()
        if jn:
            regs = DAO.get(dao, set())
            duc = [ck for ck in pm._C if pm.duchy_of[ck] == jn and (not regs or F[ck]['region'] in regs)]
            if duc:
                caps = json.load(open(os.path.join(SCR, 'duchy_capitals.json')))
                dk = pm._C[duc[0]]['chain'][-1]
                c[caps.get(dk, duc[0]) if caps.get(dk) in pm._C else duc[0]] += 5
            for ck in pm.by_bar.get(jn, ()):
                if not regs or F[ck]['region'] in regs: c[ck] += 3
        if not c:
            name = re.sub(r'(州|府)$', '', zhou)
            c = cands(name + '州', dao) + cands(name, dao)
        how = 'zhou'
    else:
        c = cands(x, dao); how = 'xian'
    if not c: return [], how + ':none'
    best = c.most_common(1)[0][0]
    return [best], how + (':uniq' if len(c) == 1 else ':best')

if __name__ == '__main__':
    rows = list(csv.DictReader(open(os.path.join(SCR, '../research/R2_tang_zhi.tsv'), encoding='utf-8'), delimiter='\t'))
    st = collections.Counter(); res = []
    for r in rows:
        cs, how = match_row(r)
        st[(r['类别'], how)] += 1
        res.append(dict(r, county=cs[0] if cs else '', how=how))
    print(st)
    json.dump(res, open(os.path.join(SCR, 'tang_matched.json'), 'w'), ensure_ascii=False)
    C = pm._C
    for r in res[:400:25]:
        print(r['道'], r['州/郡'], r['县'], r['ck3_key'], '->', r['county'], C[r['county']]['name'] if r['county'] else '', C[r['county']]['chain_names'][-1] if r['county'] else '', r['how'])
