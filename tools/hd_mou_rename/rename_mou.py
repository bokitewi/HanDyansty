# -*- coding: utf-8 -*-
"""给名为「某」的人物按文化词库补名，并去掉 historical_character 特质（2026-11-29）。

用户裁决（2026-11-29）：
- 范围：history/characters 里名字本地化为「某」的人物（Mou_67D0、Yin_67D0、uuii_book_*_mou_name、hd_name_*_mou 等），不含「某氏」。
- 取名：按人物文化的 name_list（男/女分开）抽，固定种子（sha1(人物ID)），可复现。
- 避重名：同一王朝（家族归到其王朝）内不重名；不与父母、兄弟姐妹、子女同名（比较中文字，不比键名）。
- 名字直接用词库已有键（简中、英文都有本地化的才用），不新建本地化键。
- 去掉 historical_character（history 与 hbirth 出场模板同步）；不补人口清理保护。
- 结果写 mou_renames.csv，供 tools/hd_oe_import/import_oe.py 重跑时沿用。

用法：python tools/hd_mou_rename/rename_mou.py [--apply]
不带 --apply 只算名单、写 CSV 不改文件。写文件时逐文件现读现改，只动目标人物的名字行和特质行，保留换行符与 BOM。
"""
import csv
import hashlib
import json
import os
import random
import re
import sys
from collections import Counter, defaultdict

MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GAME = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
HERE = os.path.dirname(os.path.abspath(__file__))
CSV_OUT = os.path.join(HERE, 'mou_renames.csv')
TEMPLATES = os.path.join(MOD, 'common/scripted_character_templates/zz_hd_hbirth_templates.txt')
APPLY = '--apply' in sys.argv
os.chdir(MOD)


# ------------------------------------------------------------ 本地化
LOCPAT = re.compile(r'^\s*([\w\.\-]+):\d*\s*"(.*)"\s*(#.*)?$')


def load_loc(lang):
    d = {}
    roots = [os.path.join(GAME, 'localization', lang), os.path.join(MOD, 'localization', lang),
             os.path.join(MOD, 'localization', 'replace', lang)]
    for root in roots:  # 后读的覆盖先读的
        for dp, _, fn in os.walk(root):
            if 'replace' in dp and root != roots[2]:
                continue
            for f in sorted(fn):
                if not f.endswith('.yml'):
                    continue
                for line in open(os.path.join(dp, f), encoding='utf-8-sig', errors='replace'):
                    m = LOCPAT.match(line)
                    if m:
                        d[m.group(1)] = m.group(2)
    return d


ZH = load_loc('simp_chinese')
EN = load_loc('english')


def zh(key):
    return ZH.get(key, key)


def is_mou(key):
    return key == '某' or ZH.get(key, '').strip() == '某'


# ------------------------------------------------------------ 通用块解析
def strip_comment(s):
    return s.split('#')[0]


def top_blocks(text):
    """顶层 key = { ... }，返回 {key: body}（已去注释）。"""
    t = re.sub(r'#[^\n]*', '', text)
    res, depth, key, start = {}, 0, None, 0
    for m in re.finditer(r'([\w\.\-:]+)\s*=\s*\{|\{|\}', t):
        if m.group(0) == '}':
            depth -= 1
            if depth == 0 and key:
                res[key] = t[start:m.start()]
                key = None
        else:
            if depth == 0 and m.group(1):
                key, start = m.group(1), m.end()
            depth += 1
    return res


def merged_files(sub):
    out = {}
    g = os.path.join(GAME, sub)
    if os.path.isdir(g):
        for f in os.listdir(g):
            out[f] = os.path.join(g, f)
    for f in os.listdir(os.path.join(MOD, sub)):
        out[f] = os.path.join(MOD, sub, f)
    return {k: v for k, v in out.items() if k.endswith('.txt')}


# ------------------------------------------------------------ 文化词库
CULT2NL = {}
for p in merged_files('common/culture/cultures').values():
    for k, b in top_blocks(open(p, encoding='utf-8-sig').read()).items():
        CULT2NL[k] = re.findall(r'name_list\s*=\s*(\w+)', b)


def inner_block(b, key):
    m = re.search(r'\b' + key + r'\s*=\s*\{', b)
    if not m:
        return ''
    depth, j = 1, m.end()
    while depth:
        depth += {'{': 1, '}': -1}.get(b[j], 0)
        j += 1
    return b[m.end():j - 1]


NAMELISTS = {}
for p in merged_files('common/culture/name_lists').values():
    for k, b in top_blocks(open(p, encoding='utf-8-sig').read()).items():
        d = {}
        for sex in ('male_names', 'female_names'):
            inner = re.sub(r'\d+\s*=\s*\{', ' ', inner_block(b, sex)).replace('{', ' ').replace('}', ' ')
            d[sex] = re.findall(r'"?([^\s="]+)"?', inner)
        NAMELISTS[k] = d


def pool_for(culture, female):
    sex = 'female_names' if female else 'male_names'
    seen, pool = set(), []
    for nl in CULT2NL.get(culture, []):
        for key in NAMELISTS.get(nl, {}).get(sex, []):
            z = ZH.get(key)
            if not z or key not in EN or '某' in z or z in seen:
                continue
            seen.add(z)
            pool.append(key)
    return pool


# ------------------------------------------------------------ 家族→王朝
HOUSE2DYN = {}
for p in merged_files('common/dynasty_houses').values():
    for k, b in top_blocks(open(p, encoding='utf-8-sig', errors='replace').read()).items():
        m = re.search(r'\bdynasty\s*=\s*"?([\w\.\-]+)', b)
        if m:
            HOUSE2DYN[k] = m.group(1)


# ------------------------------------------------------------ 人物解析
HEAD = re.compile(r'\s*([\w\-\.]+)\s*=\s*\{')


def parse_chars(path):
    lines = open(path, encoding='utf-8-sig', newline='').read().splitlines()
    out, depth, cur = [], 0, None
    for i, l in enumerate(lines):
        s = strip_comment(l)
        if depth == 0:
            m = HEAD.match(s)
            if m:
                cur = {'id': m.group(1), 'start': i, 'name': None, 'female': False, 'culture': None,
                       'dyn': None, 'house': None, 'father': None, 'mother': None}
        if depth == 1 and cur:
            for k in ('name', 'culture', 'dynasty', 'dynasty_house', 'father', 'mother', 'female'):
                m = re.match(r'\s*' + k + r'\s*=\s*"?([^\s"]+)"?', s)
                if m and m.group(1) != '{':
                    v = m.group(1)
                    if k == 'female':
                        cur['female'] = v == 'yes'
                    elif k == 'dynasty':
                        cur['dyn'] = v
                    elif k == 'dynasty_house':
                        cur['house'] = v
                    elif k == 'culture':
                        cur['culture'] = v.replace('culture:', '')
                    elif cur.get(k) is None:
                        cur[k] = v
        depth += s.count('{') - s.count('}')
        if depth == 0 and cur:
            cur['end'] = i
            out.append(cur)
            cur = None
    return out


CHAR_DIR = 'history/characters'
ALL = {}
BY_FILE = defaultdict(list)
for f in sorted(os.listdir(CHAR_DIR)):
    if not f.endswith('.txt'):
        continue
    for c in parse_chars(os.path.join(CHAR_DIR, f)):
        c['file'] = f
        ALL.setdefault(c['id'], c)
        BY_FILE[f].append(c)


def group_of(c):
    if c['dyn']:
        return c['dyn']
    if c['house']:
        return HOUSE2DYN.get(c['house'], 'house:' + c['house'])
    return None


children = defaultdict(set)
for c in ALL.values():
    for r in ('father', 'mother'):
        if c[r]:
            children[c[r]].add(c['id'])

GROUP_NAMES = defaultdict(set)
CUR_NAME = {}
for c in ALL.values():
    CUR_NAME[c['id']] = zh(c['name']) if c['name'] else ''
    g = group_of(c)
    if g and c['name'] and not is_mou(c['name']):
        GROUP_NAMES[g].add(zh(c['name']))


def kin(c):
    ks = set()
    for r in ('father', 'mother'):
        p = c[r]
        if p:
            ks.add(p)
            ks |= children[p]
    ks |= children[c['id']]
    ks.discard(c['id'])
    return ks


TARGETS = sorted((c for c in ALL.values() if c['name'] and is_mou(c['name'])), key=lambda c: c['id'])
rows, fallback = [], Counter()
for c in TARGETS:
    cul = c['culture'] or (ALL[c['father']]['culture'] if c['father'] in ALL else None) or 'han'
    pool = pool_for(cul, c['female'])
    if not pool:
        fallback[cul] += 1
        pool = pool_for('han', c['female'])
    rnd = random.Random(int(hashlib.sha1(c['id'].encode('utf-8')).hexdigest(), 16))
    order = pool[:]
    rnd.shuffle(order)
    g = group_of(c)
    banned = set(GROUP_NAMES[g]) if g else set()
    banned |= {CUR_NAME.get(k, '') for k in kin(c)}
    pick = next((k for k in order if zh(k) not in banned), order[0])
    CUR_NAME[c['id']] = zh(pick)
    if g:
        GROUP_NAMES[g].add(zh(pick))
    c['new'] = pick
    rows.append({'id': c['id'], 'file': c['file'], 'old_name': c['name'], 'new_name': pick, 'zh': zh(pick),
                 'en': EN.get(pick, ''), 'culture': cul, 'female': 'yes' if c['female'] else 'no',
                 'group': g or '', 'clash': 'yes' if zh(pick) in banned else ''})

with open(CSV_OUT, 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)
print('目标人物', len(rows), '文化无词库改用汉词库', dict(fallback), '仍重名', sum(r['clash'] == 'yes' for r in rows))
print(Counter(r['file'] for r in rows).most_common())

if not APPLY:
    sys.exit(0)

# ------------------------------------------------------------ 写回
TRAIT_LINE = re.compile(r'^\s*(add_)?trait\s*=\s*"?historical_character"?\s*(#.*)?$')
TRAIT_INLINE = re.compile(r'\b(add_)?trait\s*=\s*"?historical_character"?')
NEW = {r['id']: r for r in rows}


def read_raw(path):
    raw = open(path, 'rb').read()
    bom = raw.startswith(b'\xef\xbb\xbf')
    text = raw[3:].decode('utf-8') if bom else raw.decode('utf-8')
    return bom, text


def write_raw(path, bom, text):
    data = text.encode('utf-8')
    open(path, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + data)


def edit_blocks(text, blocks, newname_of):
    """blocks: [(start, end, key)]，行号基于 splitlines。返回新文本与统计。"""
    lines = text.splitlines(keepends=True)
    drop, stat = set(), Counter()
    for start, end, key in blocks:
        new = newname_of(key)
        depth = 0
        for i in range(start, end + 1):
            l = lines[i]
            s = strip_comment(l)
            if depth == 1 and re.match(r'\s*name\s*=', s):
                m = re.match(r'(\s*name\s*=\s*)"?([^\s"#]+)"?', l)
                if m and is_mou(m.group(2)):
                    eol = l[len(l.rstrip('\r\n')):]
                    lines[i] = m.group(1) + '"' + new + '" # 原名「某」，2026-11-29 按词库补名' + eol
                    stat['name'] += 1
            if 'historical_character' in s:
                if TRAIT_LINE.match(l.rstrip('\r\n')):
                    drop.add(i)
                    stat['trait'] += 1
                else:
                    eol = l[len(l.rstrip('\r\n')):]
                    body = l.rstrip('\r\n')
                    code, _, cmt = body.partition('#')
                    code2 = TRAIT_INLINE.sub('', code)
                    if code2 != code:
                        lines[i] = code2.rstrip() + ((' #' + cmt) if cmt else '') + eol
                        stat['trait_inline'] += 1
            depth += s.count('{') - s.count('}')
    return ''.join(l for i, l in enumerate(lines) if i not in drop), stat


total = Counter()
for f in sorted({r['file'] for r in rows}):
    path = os.path.join(CHAR_DIR, f)
    bom, text = read_raw(path)  # 现读
    fresh = {c['id']: c for c in parse_chars(path)}
    blocks = []
    for r in rows:
        if r['file'] != f:
            continue
        c = fresh.get(r['id'])
        if not c or not c['name'] or not is_mou(c['name']):
            print('跳过（已变动）', f, r['id'])
            continue
        blocks.append((c['start'], c['end'], r['id']))
    new_text, stat = edit_blocks(text, blocks, lambda k: NEW[k]['new_name'])
    write_raw(path, bom, new_text)
    total.update(stat)
    print(f, dict(stat))

# hbirth 出场模板：hd_hb_t_<id>
bom, text = read_raw(TEMPLATES)
tlines = text.splitlines()
tblocks, unmatched, depth, cur = [], [], 0, None
for i, l in enumerate(tlines):
    s = strip_comment(l)
    if depth == 0:
        m = HEAD.match(s)
        if m:
            cur = [m.group(1), i, None]
    if depth == 1 and cur:
        m = re.match(r'\s*name\s*=\s*"?([^\s"]+)"?', s)
        if m:
            cur[2] = m.group(1)
    depth += s.count('{') - s.count('}')
    if depth == 0 and cur:
        if cur[2] and is_mou(cur[2]):
            hid = cur[0][len('hd_hb_t_'):] if cur[0].startswith('hd_hb_t_') else None
            if hid in NEW:
                tblocks.append((cur[1], i, hid))
            else:
                unmatched.append(cur[0])
        cur = None
new_text, stat = edit_blocks(text, tblocks, lambda k: NEW[k]['new_name'])
write_raw(TEMPLATES, bom, new_text)
print('模板', dict(stat), '未对上', len(unmatched), unmatched[:20])
print('history 合计', dict(total))
json.dump(unmatched, open(os.path.join(HERE, 'templates_unmatched.json'), 'w', encoding='utf-8'), ensure_ascii=False)
