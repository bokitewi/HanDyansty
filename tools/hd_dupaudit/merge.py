# 同人合并（2026-11-26 用户裁决：A+B 全并；保留本 mod 原有条目并补资料；book 估算生卒一并处理）
# 用法：python merge.py            空跑，输出 merge_plan.csv
#       python merge.py --apply    执行
import os, re, sys, json, csv
from collections import defaultdict

D = os.path.dirname(os.path.abspath(__file__))
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
APPLY = '--apply' in sys.argv
CH = json.load(open(os.path.join(D, 'chars.json'), encoding='utf-8'))
GRADES = tuple(sys.argv[sys.argv.index('--grades') + 1].split(',')) if '--grades' in sys.argv else ('A', 'B')
# 已在前一轮删掉的 ID 不再参与
GONE = set()
for fn in ('merge_plan_AB.csv',):
    fp = os.path.join(D, fn)
    if os.path.exists(fp):
        GONE |= {r['删除'] for r in csv.DictReader(open(fp, encoding='utf-8-sig'))}
rows = [r for r in csv.DictReader(open(os.path.join(D, 'pairs2.csv'), encoding='utf-8-sig')) if r['级别'] in GRADES and r['A_ID'] not in GONE and r['B_ID'] not in GONE]

# ---------------------------------------------------------------- 分组
par = {}
def find(x):
    par.setdefault(x, x)
    while par[x] != x:
        par[x] = par[par[x]]
        x = par[x]
    return x
refs = {}
for r in rows:
    a, b = r['A_ID'], r['B_ID']
    par[find(a)] = find(b)
    refs[a] = int(r['A_引用']) + int(r['A_生成器认亲'])
    refs[b] = int(r['B_引用']) + int(r['B_生成器认亲'])
groups = defaultdict(list)
for x in list(par):
    groups[find(x)].append(x)

PRI = {'other': 0, 'book': 1, 'oe': 2}
def ph(c):
    b, d = c.get('birth'), c.get('death')
    return c['src'] == 'book' and b and b[1:] == [7, 1] and d and d[0] - b[0] == 65
MERGE = {}   # 删 -> 留
for g in groups.values():
    keep = min(g, key=lambda i: (PRI[CH[i]['src']], not CH[i].get('father'), ph(CH[i]), -refs.get(i, 0), i))
    for i in g:
        if i != keep:
            MERGE[i] = keep

def m(x):
    seen = set()
    while x in MERGE and x not in seen:
        seen.add(x)
        x = MERGE[x]
    return x

# ---------------------------------------------------------------- 文本工具
def load(p):
    b = open(p, 'rb').read()
    return b.decode('utf-8-sig'), b.startswith(b'\xef\xbb\xbf')
def save(p, t, bom):
    if APPLY:
        open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t.encode('utf-8'))

def block_span(t, key):
    mm = re.search(r'(?m)^' + re.escape(key) + r'\s*=\s*\{', t)
    if not mm:
        return None
    j = t.index('{', mm.start())
    depth = 0
    while True:
        c = t[j]
        if c == '#':
            j = t.index('\n', j); continue
        if c == '"':
            j = t.index('"', j + 1)
        elif c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return mm.start(), j + 1
        j += 1

def remove_block(t, key, comment_re):
    sp = block_span(t, key)
    if not sp:
        return t, False
    s, e = sp
    while e < len(t) and t[e] in ' \t':
        e += 1
    if t.startswith('\r\n', e): e += 2
    elif t.startswith('\n', e): e += 1
    if comment_re:
        ls = t.rfind('\n', 0, s - 1) + 1
        if re.fullmatch(comment_re, t[ls:s].rstrip('\r\n')):
            s = ls
    return t[:s] + t[e:], True

# ---------------------------------------------------------------- 资料并入
FILE = {i: os.path.normpath(os.path.join(MOD, 'history/characters', CH[i]['file'])) for i in CH}
def body(i, texts):
    t = texts[FILE[i]][0]
    sp = block_span(t, i)
    return t[sp[0]:sp[1]] if sp else ''

texts = {}
def get(p):
    p = os.path.normpath(p)
    if p not in texts:
        texts[p] = list(load(p))
    return texts[p]

plan = []
for rm, kp in sorted(MERGE.items()):
    kp = m(kp)
    for i in (rm, kp):
        get(FILE[i])
    rb, kb = body(rm, texts), body(kp, texts)
    add = []
    note = []
    def has(key, b):
        return re.search(r'(?m)^\s*' + key + r'\s*=', b)
    for key in ('father', 'mother'):
        v = CH[rm].get(key)
        if v and not has(key, kb):
            v2 = m(v)
            if v2 != kp and v2 in CH:
                add.append(f'\t{key} = {v2}')
                note.append(f'补{key}')
    # 配偶
    kb_sp = {m(x) for x in re.findall(r'add_spouse\s*=\s*"?([\w\-\.]+)', kb)}
    for d, s in re.findall(r'(\d+\.\d+\.\d+)\s*=\s*\{[^{}]*?add_spouse\s*=\s*"?([\w\-\.]+)', rb):
        s2 = m(s)
        if s2 not in kb_sp and s2 != kp and s2 in CH:
            add.append(f'\t{d} = {{ add_spouse = {s2} }}')
            kb_sp.add(s2)
            note.append('补配偶')
    # 生卒：保留方是 book 估算而删除方不是
    newkb = kb
    if ph(CH[kp]) and not ph(CH[rm]) and CH[rm].get('birth'):
        b = '.'.join(map(str, CH[rm]['birth']))
        newkb, n1 = re.subn(r'(-?\d+\.\d+\.\d+)(\s*=\s*\{\s*birth\s*=\s*yes\s*\})', b + r'\2', newkb, count=1)
        if CH[rm].get('death'):
            d = '.'.join(map(str, CH[rm]['death']))
            newkb, n2 = re.subn(r'(-?\d+\.\d+\.\d+)(\s*=\s*\{\s*death\s*=\s*yes\s*\})', d + r'\2', newkb, count=1)
        note.append('生卒改用删除方')
    if add:
        k = newkb.rstrip()
        assert k.endswith('}')
        newkb = k[:-1].rstrip() + '\n' + f'\t# 2026-11-26 并入同人 {rm}\n' + '\n'.join(add) + '\n}'
    if newkb != kb:
        p = FILE[kp]
        t = texts[p][0]
        sp = block_span(t, kp)
        texts[p][0] = t[:sp[0]] + newkb + t[sp[1]:]
    plan.append(dict(删除=rm, 删除名=CH[rm]['full'] or '(无名)', 删除来源=CH[rm]['src'], 删除文件=CH[rm]['file'],
                     保留=kp, 保留名=CH[kp]['full'] or '(无名)', 保留来源=CH[kp]['src'], 保留文件=CH[kp]['file'],
                     并入='、'.join(note)))

# 删除块
for rm in MERGE:
    p = FILE[rm]
    t = texts[p][0]
    t, ok = remove_block(t, rm, r'(#####\s*【.*】|#\s*Source\d?:.*)')
    assert ok, rm
    texts[p][0] = t

# ---------------------------------------------------------------- 引用改指向
NUM = re.compile(r'^\d+[a-z]?$')
rep_count = defaultdict(int)
alt = '|'.join(sorted((re.escape(x) for x in MERGE), key=len, reverse=True))
END = r'(?=["\s}#\)]|$)'
pat_any = re.compile(r'(=\s*"?|character:|global_var:hd_hb_p_|has_global_variable\s*=\s*hd_hb_p_)(' + alt + r')' + END, re.M)
pat_char = re.compile(r'(character:)(' + alt + r')' + END, re.M)
GEN_FILES = ('zz_hd_hbirth_generated_effects.txt', 'zz_hd_hbirth_generated_on_actions.txt', 'zz_hd_hbirth_templates.txt')
for root in ('history', 'common', 'events'):
    for dp, _, fs in os.walk(os.path.join(MOD, root)):
        for f in fs:
            if not f.endswith('.txt') or f in GEN_FILES:
                continue
            p = os.path.normpath(os.path.join(dp, f))
            tt = texts.get(p)
            raw = tt[0] if tt else load(p)[0]
            if not any(x in raw for x in ()):  # 占位
                pass
            hist = root == 'history' or 'bookmarks' in dp
            def sub(mo):
                x = mo.group(2)
                if NUM.match(x) and not hist and mo.group(1) != 'character:':
                    return mo.group(0)
                rep_count[f] += 1
                return mo.group(1) + m(x)
            new = (pat_any if True else pat_char).sub(sub, raw)
            if new != raw:
                if p not in texts:
                    texts[p] = list(load(p))
                texts[p][0] = new

# 去重婚姻、去自娶
dup_sp = 0
for p in list(texts):
    if os.sep + 'characters' not in p.replace('/', os.sep):
        continue
    t = texts[p][0]
    out = []
    for mo in re.finditer(r'(?ms)^([\w\-\.]+)\s*=\s*\{.*?^\}', t):
        pass
    # 逐块处理受影响的人：保留方与配偶
    texts[p][0] = t
touched = {m(k) for k in MERGE.values()}
for v in list(touched):
    pass
for p in list(texts):
    t = texts[p][0]
    if 'history' not in p:
        continue
    def fix_block(mo):
        global dup_sp
        b = mo.group(0)
        cid = mo.group(1)
        seen = set()
        lines = b.split('\n')
        keep = []
        for l in lines:
            s = re.search(r'add_spouse\s*=\s*"?([\w\-\.]+)', l)
            if s and re.fullmatch(r'\s*-?\d+\.\d+\.\d+\s*=\s*\{\s*add_spouse\s*=\s*"?[\w\-\.]+"?\s*\}\s*(#.*)?', l):
                tgt = s.group(1)
                if tgt in seen or tgt == cid:
                    dup_sp += 1
                    continue
                seen.add(tgt)
            keep.append(l)
        return '\n'.join(keep)
    texts[p][0] = re.sub(r'(?ms)^([\w\-\.]+)\s*=\s*\{.*?^\}', fix_block, t)

# ---------------------------------------------------------------- 生成器
gen_e = os.path.normpath(os.path.join(MOD, 'common/scripted_effects/zz_hd_hbirth_generated_effects.txt'))
gen_o = os.path.normpath(os.path.join(MOD, 'common/on_action/zz_hd_hbirth_generated_on_actions.txt'))
gen_t = os.path.normpath(os.path.join(MOD, 'common/scripted_character_templates/zz_hd_hbirth_templates.txt'))
gen_rm = 0
for p in (gen_e, gen_o, gen_t):
    get(p)
for rm in MERGE:
    t, ok = remove_block(texts[gen_e][0], f'hd_hb_s_{rm}_effect', r'# -?\d+ 生')
    texts[gen_e][0] = t; gen_rm += ok
    t, ok = remove_block(texts[gen_t][0], f'hd_hb_t_{rm}', None)
    texts[gen_t][0] = t
    for p in (gen_e, gen_o):
        texts[p][0] = re.sub(r'(?m)^[ \t]*hd_hb_s_' + re.escape(rm) + r'_effect\s*=\s*yes[ \t]*\r?\n', '', texts[p][0])
gpat = re.compile(r'hd_hb_p_(' + alt + r')' + r'(?![\w\-\.])')
texts[gen_e][0], ngp = gpat.subn(lambda mo: 'hd_hb_p_' + m(mo.group(1)), texts[gen_e][0])
gpat2 = re.compile(r'(ID\s*=\s*)(' + alt + r')' + END)
gpat3 = re.compile(r'(character:)(' + alt + r')' + END)
texts[gen_e][0], _ = gpat3.subn(lambda mo: mo.group(1) + m(mo.group(2)), texts[gen_e][0])
texts[gen_e][0], ngi = gpat2.subn(lambda mo: mo.group(1) + m(mo.group(2)), texts[gen_e][0])

# ---------------------------------------------------------------- 输出
changed = []
for p, (t, bom) in texts.items():
    orig = load(p)[0]
    if t != orig:
        changed.append(p)
        save(p, t, bom)
with open(os.path.join(D, 'merge_plan.csv'), 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(plan[0].keys()))
    w.writeheader(); w.writerows(plan)
json.dump(dict(apply=APPLY, groups=len(groups), removed=len(MERGE), sizes=sorted((len(g) for g in groups.values()), reverse=True)[:10],
               big=[[ (i, CH[i]['full']) for i in g] for g in groups.values() if len(g) > 2],
               refs=dict(rep_count), dup_spouse_removed=dup_sp, gen_effects_removed=gen_rm, gen_parent_remap=ngp, gen_id_remap=ngi,
               changed=[os.path.relpath(p, MOD) for p in changed]),
          open(os.path.join(D, 'merge_summary.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('done', APPLY, len(MERGE), len(changed))



