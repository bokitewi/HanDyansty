# -*- coding: utf-8 -*-
import re, json, os
MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
EV = os.path.join(MOD, r"events\zz_hd_nuo_local_events_b.txt")
ZH = os.path.join(MOD, r"localization\simp_chinese\zz_hd_nuo_local_b_l_simp_chinese.yml")
EN = os.path.join(MOD, r"localization\english\zz_hd_nuo_local_b_l_english.yml")
SRC = os.path.join(MOD, r"tools\hd_nuo\data\local_events.json")
ok = True
def bad(*a):
    global ok; ok = False; print('ERR', *a)

for p in (EV, ZH, EN):
    raw = open(p, 'rb').read()
    if not raw.startswith(b'\xef\xbb\xbf'): bad('no BOM', p)
    if b'\r' in raw: print('note CR in', p)

ev = open(EV, encoding='utf-8-sig').read()
# 去注释后配平大括号
nocom = '\n'.join(l.split('#')[0] for l in ev.split('\n'))
depth = 0
for i, ch in enumerate(nocom):
    if ch == '{': depth += 1
    elif ch == '}':
        depth -= 1
        if depth < 0: bad('negative depth at', i)
if depth != 0: bad('brace depth', depth)
if '"' in nocom: bad('quote in event script')
# 每个事件块
blocks = re.findall(r'^(hd_nuo_local\.\d+) = \{', ev, re.M)
print('events:', blocks)

def load(p):
    D = {}
    lines = open(p, encoding='utf-8-sig').read().split('\n')
    assert lines[0] in ('l_simp_chinese:', 'l_english:'), lines[0]
    for l in lines[1:]:
        if not l.strip(): continue
        m = re.match(r'^ ([A-Za-z0-9_.]+):0 "(.*)"$', l)
        if not m: bad('bad line', p, l[:80]); continue
        k, v = m.groups()
        if k in D: bad('dup key', k)
        D[k] = v
        vv = v.replace('[hd_nuo_doctor.GetShortUIName]', '')
        for c in '"$[]#§':
            if c in vv: bad('illegal char', c, k)
    return D
zh = load(ZH); en = load(EN)
if set(zh) != set(en): bad('zh/en key diff', set(zh) ^ set(en))
refs = set(re.findall(r'\b(hd_nuo_local\.\d+\.[a-z_.]+)', nocom))
refs = {r.rstrip('.') for r in refs}
for r in sorted(refs - set(zh)): bad('ref missing loc', r)
for r in sorted(set(zh) - refs): bad('loc unused', r)

# 中文逐字比对 JSON
data = {e['id']: e for e in json.load(open(SRC, encoding='utf-8'))}
def esc(s): return s.replace('\n', '\\n')
for k, v in zh.items():
    m = re.match(r'(hd_nuo_local\.\d+)\.(.*)', k); eid, sub = m.groups()
    e = data[eid]; hv = e.get('host_is_chant_leader_variant')
    if sub == 't': assert v == esc(e['title']), k
    elif sub == 'desc': assert v == esc(e['body']), k
    elif sub == 'desc_hostlead': assert v == esc(hv['body']), k
    elif re.fullmatch(r'h[a-d]', sub):
        labs = [esc(o['label']) for o in hv['options']]
        if v not in labs: bad('host label mismatch', k)
    elif re.fullmatch(r'[a-d]', sub):
        labs = [esc(o['label']) for o in e['options']]
        if v not in labs: bad('label mismatch', k)
    else:
        print('derived/self:', k, v[:60] if len(v) < 60 else '…')
# 正文段落数
for k in zh:
    if '.desc' in k and zh[k].count('\\n\\n') != en[k].count('\\n\\n'): bad('para count', k)
print('OK' if ok else 'FAILED', len(zh), 'keys')
