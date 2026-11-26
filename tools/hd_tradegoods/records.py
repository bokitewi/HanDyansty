# Build per-county pre-Song record sets from 汉志 (R1) + 唐志 (R2)
import json, os, collections
import placematch as pm
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR)
C = pm._C
H = json.load(open('han_matched.json'))
T = json.load(open('tang_matched.json'))
# 郡-level Han rows -> 郡治 (Han seat) county
SEAT = {'河南郡': ('河南郡', '洛阳'), '太原郡': ('太原郡', '晋阳'), '山阳郡': ('山阳郡', '昌邑'), '泰山郡': ('泰山郡', '奉高'),
        '东平国': ('东平国', '无盐'), '桂阳郡': ('桂阳郡', '郴'), '丹扬郡': ('丹扬郡', '宛陵'), '涿郡': ('涿郡', '涿'),
        '千乘郡': ('千乘郡', '千乘'), '琅邪郡': ('城阳', '东武'), '广陵国': ('广陵国', '广陵'), '广汉郡': ('广汉郡', '雒'),
        '陇西郡': ('陇西郡', '狄道'), '南海郡': ('南海郡', '番禺'), '南郡': ('南郡', '江陵'), '庐江郡': ('庐江郡', '舒'),
        '九江郡': ('九江郡', '寿春')}
rec = collections.defaultdict(lambda: collections.defaultdict(list))  # ck -> good -> [tags]
unmatched = []
for r in H:
    g = r['ck3_key']
    if g in ('-', '?', ''): continue
    cs = r['counties']
    if r['县'].startswith('（'):
        if r['郡国'] in SEAT:
            cs, _ = pm.match2(*SEAT[r['郡国']])
    if not cs:
        unmatched.append((r['src'], r['郡国'], r['县'], g)); continue
    tag = ('han_office' if r['kind'] == '官署' else 'han_note') + ':' + r['text']
    rec[cs[0]][g].append(tag)
for r in T:
    if not r['county']: continue
    g = r['ck3_key']
    tag = ('tang_note' if r['类别'] == '县注' else 'tang_tribute') + ':' + r['原文片段']
    rec[r['county']][g].append(tag)
out = {ck: {g: tags for g, tags in d.items()} for ck, d in rec.items()}
json.dump(out, open('records.json', 'w'), ensure_ascii=False)
print('counties with records', len(out), 'unmatched han', len(unmatched), unmatched)
st = collections.Counter()
for ck, d in out.items():
    for g, tags in d.items():
        for t in set(x.split(':')[0] for x in tags): st[(g, t)] += 1
for g in sorted(set(k[0] for k in st)):
    print(g, {t: st[(g, t)] for t in ('han_office', 'han_note', 'tang_note', 'tang_tribute') if st[(g, t)]})
