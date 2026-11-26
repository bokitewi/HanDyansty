# 合并后核查：残留引用、括号配平、婚姻重复、头衔持有人生卒
import os, re, csv, json, sys
D = os.path.dirname(os.path.abspath(__file__))
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
plan = list(csv.DictReader(open(os.path.join(D, 'merge_plan.csv'), encoding='utf-8-sig')))
RM = {r['删除'] for r in plan}
KEEP = {r['保留'] for r in plan}
alt = '|'.join(sorted(map(re.escape, RM), key=len, reverse=True))
pat = re.compile(r'(?<![\w\-\.])(' + alt + r')(?![\w\-\.])')
left = {}
bal = []
for root in ('history', 'common', 'events'):
    for dp, _, fs in os.walk(os.path.join(MOD, root)):
        for f in fs:
            if not f.endswith('.txt'):
                continue
            p = os.path.join(dp, f)
            t = open(p, encoding='utf-8-sig', errors='replace').read()
            nc = re.sub(r'#[^\n]*', '', t)
            for mo in pat.finditer(nc):
                x = mo.group(1)
                ctx = nc[max(0, mo.start() - 30):mo.end() + 5].replace('\n', ' ')
                # 数字 ID 只在明显的人物上下文算残留
                if x.isdigit() and not re.search(r'(father|mother|add_spouse|killer|holder|character:|history_id|employer|ID)\s*[=:]?\s*"?$', nc[max(0, mo.start() - 25):mo.start()]):
                    continue
                left.setdefault(os.path.relpath(p, MOD), []).append(ctx)
            if 'history' in dp or 'hbirth' in f:
                t2 = re.sub(r'"[^"\n]*"', '""', nc)
                d = mn = 0
                for c in t2:
                    if c == '{': d += 1
                    elif c == '}':
                        d -= 1; mn = min(mn, d)
                if d or mn:
                    bal.append((os.path.relpath(p, MOD), d, mn))

# 人物生卒
births = {}
for dp, _, fs in os.walk(os.path.join(MOD, 'history/characters')):
    for f in fs:
        t = open(os.path.join(dp, f), encoding='utf-8-sig', errors='replace').read()
        for mo in re.finditer(r'(?ms)^([\w\-\.]+)\s*=\s*\{(.*?)^\}', t):
            b = re.search(r'(-?\d+)\.(\d+)\.(\d+)\s*=\s*\{\s*birth\s*=', mo.group(2))
            dd = re.search(r'(-?\d+)\.(\d+)\.(\d+)\s*=\s*\{[^{}]*death\s*=', mo.group(2))
            births[mo.group(1)] = (tuple(map(int, b.groups())) if b else None, tuple(map(int, dd.groups())) if dd else None)
# 保留方作为头衔持有人的日期
bad_hold = []
for dp, _, fs in os.walk(os.path.join(MOD, 'history/titles')):
    for f in fs:
        t = open(os.path.join(dp, f), encoding='utf-8-sig', errors='replace').read()
        t = re.sub(r'#[^\n]*', '', t)
        for mo in re.finditer(r'(-?\d+)\.(\d+)\.(\d+)\s*=\s*\{[^{}]*?holder\s*=\s*"?([\w\-\.]+)', t):
            h = mo.group(4)
            if h in KEEP and h in births:
                d = tuple(map(int, mo.groups()[:3]))
                b, de = births[h]
                if (b and d < b) or (de and d >= de):
                    bad_hold.append((f, h, d, b, de))
# 婚姻重复
dup = []
for dp, _, fs in os.walk(os.path.join(MOD, 'history/characters')):
    for f in fs:
        t = open(os.path.join(dp, f), encoding='utf-8-sig', errors='replace').read()
        for mo in re.finditer(r'(?ms)^([\w\-\.]+)\s*=\s*\{(.*?)^\}', t):
            sp = re.findall(r'add_spouse\s*=\s*"?([\w\-\.]+)', re.sub(r'#[^\n]*', '', mo.group(2)))
            if mo.group(1) in KEEP and len(sp) != len(set(sp)):
                dup.append((f, mo.group(1), sp))
json.dump(dict(left=left, unbalanced=bal, bad_holder=bad_hold, dup_spouse=dup), open(os.path.join(D, 'verify.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('left files', len(left), 'refs', sum(map(len, left.values())), 'unbalanced', bal, 'bad_holder', len(bad_hold), 'dup', len(dup))
