# 第二版：基于 chars.json 去噪、父亲校验、姓氏变体、影响分级、保留建议
import os, re, json, csv
from collections import defaultdict, Counter

D = os.path.dirname(os.path.abspath(__file__))
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
CH = json.load(open(os.path.join(D, 'chars.json'), encoding='utf-8'))
CJK = r'[\u3400-\u9fff\U00020000-\U0002ffff]'

# 姓氏变体 -> 规范形
SURVAR = {'元': '拓跋', '秃发': '拓跋', '赫连': '刘', '毌丘': '毋丘', '铁弗': '刘'}
SURS = sorted(set(c['sur'] for c in CH.values() if c['sur']) | set(SURVAR), key=len, reverse=True)
FAKE_PREFIX = ('hd_fill_', 'wj_184_county_', 'hd_fictional_', 'hd_fallback_', 'hd_popclean')
FAKE_FILES = ('zz_hd_hole_fill_characters.txt', 'WJ_184_distributed_county_holders.txt',
              'zz_hd_fictional_county_holders_184.txt', 'zz_hd_fictional_administrators_184.txt',
              'zz_hd_fallback_county_holders_184.txt')
GENERIC = re.compile(r'之[子女孙兄弟妻母父]|某|□|口|失考|无名|unnamed|氏$|公主|县主|郡主|皇后|贵人|夫人|太后|昭仪|婕妤|嫔$|妃$')


def canon(a, sur_hint=''):
    for s in ([sur_hint] if sur_hint else []) + SURS:
        if s and a.startswith(s):
            return SURVAR.get(s, s) + a[len(s):]
    return a


def fake(c):
    return c['id'].startswith(FAKE_PREFIX) or c['file'] in FAKE_FILES


def own_sur(c):
    return [s for s in (c['sur'], c['hsur']) if s]


def aliases(c):
    out = {}
    sur = own_sur(c)
    surv = set(sur) | {k for k, v in SURVAR.items() if v in sur or SURVAR.get(sur[0] if sur else '') == v} | {SURVAR.get(s, s) for s in sur}
    def add(a, how):
        a = a.replace('-', '')
        if len(a) < 2 or GENERIC.search(a):
            return
        if surv and not any(a.startswith(s) and len(a) > len(s) for s in surv):
            return
        out.setdefault(canon(a), how)
    if c['full'] and c['given'] and not GENERIC.search(c['given']):
        add(c['full'], '本名')
    texts = [c['comment']] + c['prev']
    stop = re.compile(r'[A-Za-z(（\[]')
    for t in texts:
        t = t or ''
        for m in re.finditer(r'【(' + CJK + r'+)[（(]?', t):
            add(m.group(1), '书头')
        for m in re.finditer(r'字(' + CJK + r'{1,3})', t):
            for s in sur[:1]:
                add(s + m.group(1), '字')
        for m in re.finditer(r'(?:courtesy name|[A-Z][a-z]+ name|\bor|\balso|赐名|本名|一名|小字)\s*(' + CJK + r'{2,6})', t):
            g = m.group(1)
            add(g if any(g.startswith(s) for s in surv) else (sur[0] + g if sur else g), '注释别名')
        head = stop.split(t, 1)[0]
        for seg in re.split(r'[\s/／、，,;；|]+', head):
            if GENERIC.search(seg) or '?' in seg or '？' in seg:
                continue
            seg = re.sub(r'[^\u3400-\u9fff\U00020000-\U0002ffff]', '', seg)
            if not seg:
                continue
            ss = next((s for s in sorted(surv, key=len, reverse=True) if seg.startswith(s)), None)
            if ss and seg.count(ss) > 1:
                parts = [ss + x for x in seg.split(ss) if x]
            else:
                parts = [seg]
            for x in parts:
                if ss is None or len(x) <= len(ss) + 3:
                    add(x, '注释名')
    return out


for c in CH.values():
    c['al'] = aliases(c) if not fake(c) else {}
    c['ph'] = (c['src'] == 'book' and c.get('birth') and c['birth'][1:] == [7, 1] and c.get('death')
               and c['death'][0] - c['birth'][0] == 65)

# 父亲别名
def father_alias(c):
    f = c.get('father')
    if f and f in CH:
        return set(CH[f]['al']) | {('ID', f)}
    return set()


idx = defaultdict(set)
for c in CH.values():
    for a in c['al']:
        idx[a].add(c['id'])

STARTS = [(22, 11, 13), (89, 1, 30), (184, 1, 1), (190, 1, 1), (218, 1, 1), (253, 3, 1), (263, 9, 20), (304, 11, 20),
          (346, 12, 10), (370, 2, 13), (404, 3, 24), (531, 7, 1), (617, 6, 23)]


def alive(c, d):
    b, de = c.get('birth'), c.get('death')
    return b and tuple(b) <= d and (not de or tuple(de) > d)


HBS = set(re.findall(r'(?m)^hd_hb_s_(.+?)_effect = \{', open(MOD + '/common/scripted_effects/zz_hd_hbirth_generated_effects.txt', encoding='utf-8-sig').read()))
pairs = {}
for a_name, ids in idx.items():
    if len(ids) < 2 or len(ids) > 15:
        continue
    ids = sorted(ids)
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            pairs.setdefault((ids[i], ids[j]), set()).add(a_name)

rows = []
for (x, y), names in pairs.items():
    a, b = CH[x], CH[y]
    if a['src'] == 'other' and b['src'] == 'other':
        continue
    if a['female'] != b['female']:
        continue
    if a.get('father') == y or b.get('father') == y or a.get('father') == x or b.get('father') == x \
            or a.get('mother') in (x, y) or b.get('mother') in (x, y):
        continue
    diff = abs(a['by'] - b['by']) if a['by'] is not None and b['by'] is not None else None
    fuzzy = a['ph'] or b['ph']
    tol = 30 if fuzzy else 10
    if diff is None or diff > tol:
        continue
    fa, fb = father_alias(a), father_alias(b)
    if fa and fb:
        fstate = '同父' if (fa & fb) else '父不同'
    else:
        fstate = '一方无父'
    same_full = bool(a['full']) and canon(a['full']) == canon(b['full'])
    how = sorted({a['al'].get(n, '') + '/' + b['al'].get(n, '') for n in names})
    spouse = bool(set(a.get('spouses') or []) & set(b.get('spouses') or []))
    mother = a.get('mother') and a.get('mother') == b.get('mother')
    same_src = a['src'] == b['src'] and a['file'] == b['file']
    # 分级
    if fstate == '父不同':
        if not (same_full and diff <= 2 and not fuzzy):
            continue
        grade = 'D'
        why = '父亲不同，仅同名同生年'
    elif same_src and not same_full:
        grade = 'D'
        why = '同文件同父、本名不同，只有字号/别名重合（可能是兄弟）'
    elif fuzzy:
        grade = 'C' if a['src'] == b['src'] == 'book' else 'B?'
        why = 'UUII book 生卒为估算（卒=生+65）'
    else:
        strong = fstate == '同父' or spouse or mother
        if same_full and (diff <= 5 or strong):
            grade = 'AB'
        elif not same_full and strong and diff <= 10:
            grade = 'AB'
        elif same_full and diff <= 10:
            grade = 'D'
        else:
            grade = 'D'
        why = ''
    both_starts = [f'{d[0]}' for d in STARTS if alive(a, d) and alive(b, d)]
    if not both_starts and a['id'] in HBS and b['id'] in HBS:
        both_starts = ['生成器']
    rows.append(dict(a=a, b=b, names=names, how=how, diff=diff, fstate=fstate, spouse=spouse, mother=bool(mother),
                     same_full=same_full, grade=grade, why=why, starts=both_starts, fuzzy=fuzzy))

# 合并 AB -> A/B 按开局同在世
for r in rows:
    if r['grade'] == 'AB':
        r['grade'] = 'A' if r['starts'] else 'B'
    elif r['grade'] == 'B?':
        r['grade'] = 'A' if r['starts'] else 'B'
        r['why'] = r['why']

# 引用计数（保留建议）
ids_needed = {r['a']['id'] for r in rows} | {r['b']['id'] for r in rows}
cnt = Counter()
hbp = Counter()
srcs = []
for root in ('history', 'common', 'events'):
    for dp, _, fs in os.walk(os.path.join(MOD, root)):
        for f in fs:
            if not f.endswith('.txt'):
                continue
            p = os.path.join(dp, f)
            t = open(p, encoding='utf-8-sig', errors='replace').read()
            t = re.sub(r'#[^\n]*', '', t)
            gen = 'hbirth' in f
            for m in re.finditer(r'[\w\-\.]+', t):
                w = m.group(0)
                if gen:
                    if w.startswith('hd_hb_p_') and w[8:] in ids_needed:
                        hbp[w[8:]] += 1
                    continue
                if w in ids_needed:
                    cnt[w] += 1
for r in rows:
    for k in ('a', 'b'):
        c = r[k]
        c['_refs'] = max(cnt[c['id']] - 1, 0)  # 扣掉定义本身
        c['_hbp'] = hbp[c['id']]
    a, b = r['a'], r['b']
    score = lambda c: (c['_refs'] + c['_hbp'], c['src'] != 'book', len(c.get('traits', [])))
    keep = a if score(a) >= score(b) else b
    r['keep'] = keep['id']

order = {'A': 0, 'B': 1, 'C': 2, 'D': 3}
rows.sort(key=lambda r: (order[r['grade']], r['a']['src'] + r['b']['src'], r['diff']))


def fmt(c):
    return dict(ID=c['id'], 来源=c['src'], 姓名=c['full'] or '(无名)', 生卒=f"{c['by']}-{c['dy']}",
                父=(CH[c['father']]['full'] if c.get('father') in CH else (c.get('father') or '')),
                文件=c['file'], 引用=c['_refs'], 生成器认亲=c['_hbp'], 注释=(c['comment'] or ' | '.join(c['prev']))[:100])


out = []
for n, r in enumerate(rows, 1):
    A, B = fmt(r['a']), fmt(r['b'])
    row = {'序号': n, '级别': r['grade'], '依据': r['why'] or ('同姓名' if r['same_full'] else '别名') + ('·' + r['fstate']) +
           ('·同配偶' if r['spouse'] else '') + ('·同母' if r['mother'] else ''),
           '命中名': '/'.join(sorted(r['names'])), '生年差': r['diff'], '同在世开局': ' '.join(r['starts']),
           '建议保留': r['keep']}
    row.update({'A_' + k: v for k, v in A.items()})
    row.update({'B_' + k: v for k, v in B.items()})
    out.append(row)
with open(os.path.join(D, 'pairs2.csv'), 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(out[0].keys()))
    w.writeheader()
    w.writerows(out)

stat = Counter((r['grade'], '-'.join(sorted([r['a']['src'], r['b']['src']]))) for r in rows)
noname = [c for c in CH.values() if not c.get('name')]
json.dump({'n': len(rows), 'grade': Counter(r['grade'] for r in rows), 'detail': {f'{k[0]} {k[1]}': v for k, v in sorted(stat.items())},
           'noname_total': len(noname), 'noname_by_src': Counter(c['src'] for c in noname)},
          open(os.path.join(D, 'stat2.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
with open(os.path.join(D, 'dump2.txt'), 'w', encoding='utf-8') as fh:
    for r in out:
        fh.write(f"{r['序号']}. [{r['级别']}] {r['依据']} 差{r['生年差']} 名:{r['命中名']} 开局:{r['同在世开局']} 留:{r['建议保留']}\n"
                 f"   A {r['A_ID']}[{r['A_来源']}] {r['A_姓名']} {r['A_生卒']} 父:{r['A_父']} {r['A_文件'][:26]} 引{r['A_引用']}/{r['A_生成器认亲']} #{r['A_注释'][:50]}\n"
                 f"   B {r['B_ID']}[{r['B_来源']}] {r['B_姓名']} {r['B_生卒']} 父:{r['B_父']} {r['B_文件'][:26]} 引{r['B_引用']}/{r['B_生成器认亲']} #{r['B_注释'][:50]}\n")
with open(os.path.join(D, 'noname.txt'), 'w', encoding='utf-8') as fh:
    for c in noname:
        fh.write(f"{c['id']}\t{c['src']}\t{c['file']}\t{c['by']}-{c['dy']}\t{(c['comment'] or '')[:60]}\n")


