# 全人物同人检查：重点 OE（zz_hd_oe_characters.txt）与 UUII book（name 键 uuii_book_*）
import os, re, sys, json, csv, ctypes
from collections import defaultdict, Counter

MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
GAME = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
OUT = os.path.dirname(os.path.abspath(__file__))

TOKEN = re.compile(r'"[^"]*"|[{}]|[<>!]?=|[^\s{}=<>"#]+|#[^\n]*')


def parse(text):
    toks = [t for t in TOKEN.findall(text) if not t.startswith('#')]
    pos = 0

    def block():
        nonlocal pos
        items = []
        while pos < len(toks):
            t = toks[pos]
            if t == '}':
                pos += 1
                return items
            if t == '{':
                pos += 1
                items.append((None, block()))
                continue
            if pos + 1 < len(toks) and toks[pos + 1] in ('=', '>=', '<=', '!=', '>', '<'):
                key = t
                pos += 2
                if pos < len(toks) and toks[pos] == '{':
                    pos += 1
                    items.append((key, block()))
                else:
                    items.append((key, toks[pos].strip('"') if pos < len(toks) else ''))
                    pos += 1
            else:
                items.append((None, t.strip('"')))
                pos += 1
        return items
    return block()


def read(p):
    return open(p, encoding='utf-8-sig', errors='replace').read()


def walk(d, ext='.txt'):
    if not os.path.isdir(d):
        return
    for dp, _, fs in os.walk(d):
        for f in sorted(fs):
            if f.endswith(ext):
                yield os.path.join(dp, f)


def top(paths):
    d = {}
    for p in paths:
        for k, v in parse(read(p)):
            if k and k not in d:
                d[k] = v
    return d


def date(s):
    m = re.fullmatch(r'(-?\d+)\.(\d+)\.(\d+)', s or '')
    return tuple(int(x) for x in m.groups()) if m else None


def sv(items, key):
    for k, v in items:
        if k == key and isinstance(v, str):
            return v
    return None


_k32 = ctypes.WinDLL('kernel32')
_T2S = {}


def t2s(s):
    out = []
    for ch in s or '':
        if ch not in _T2S:
            r = ch
            if ord(ch) < 0x10000:
                buf = ctypes.create_unicode_buffer(4)
                if _k32.LCMapStringEx('zh-CN', 0x02000000, ch, 1, buf, 4, None, None, 0) == 1:
                    r = buf.value[:1]
            _T2S[ch] = r
        out.append(_T2S[ch])
    return ''.join(out)


def mod_then_game(rel):
    files = {os.path.basename(p): p for p in walk(os.path.join(MOD, rel))}
    for p in walk(os.path.join(GAME, rel)):
        files.setdefault(os.path.basename(p), p)
    return list(files.values())


DYN = top(mod_then_game('common/dynasties'))
HOUSE = top(mod_then_game('common/dynasty_houses'))
# 被遮蔽的原版定义也用于取姓
for k, v in top(walk(os.path.join(GAME, 'common/dynasties'))).items():
    DYN.setdefault(k, v)
for k, v in top(walk(os.path.join(GAME, 'common/dynasty_houses'))).items():
    HOUSE.setdefault(k, v)

LOCRE = re.compile(r'^\s*([\w\.\-\']+):\d*\s*"(.*)"\s*(#.*)?$')
ZH = {}
for b in [os.path.join(GAME, 'localization/simp_chinese'), os.path.join(MOD, 'localization/simp_chinese'),
          os.path.join(MOD, 'localization/replace/simp_chinese')]:
    for p in walk(b, '.yml'):
        for l in read(p).split('\n'):
            m = LOCRE.match(l)
            if m:
                ZH[m.group(1)] = m.group(2)


def loc(k):
    v = ZH.get(k, '') if k else ''
    for _ in range(3):
        mm = re.search(r'\$([\w\.]+)\$', v)
        if not mm:
            break
        v = v.replace(mm.group(0), ZH.get(mm.group(1), ''))
    return v


def norm(s):
    s = t2s((s or '').strip())
    return s[:-1] if len(s) > 1 and s.endswith('氏') else s


def surname_of(dyn, house):
    if house and house in HOUSE:
        n = sv(HOUSE[house], 'name')
        hn = norm(loc(n)) if n else ''
        dyn = sv(HOUSE[house], 'dynasty') or dyn
    else:
        hn = ''
    dn = ''
    if dyn and dyn in DYN:
        n = sv(DYN[dyn], 'name')
        if n:
            dn = norm(loc(n))
    return dn or hn, hn


CJK = r'[\u3400-\u9fff\U00020000-\U0002ffff]'
# ---------------------------------------------------------------- 人物
CH = {}
for p in walk(os.path.join(MOD, 'history/characters')):
    f = os.path.basename(p)
    raw = read(p)
    lines = raw.split('\n')
    comm = {}
    for i, l in enumerate(lines):
        m = re.match(r'^\s*([\w\-\.]+)\s*=\s*\{(.*)$', l)
        if not m or l.startswith(('\t', ' ')):
            continue
        cid = m.group(1)
        c = ''
        mm = re.search(r'#\s*(.*)$', m.group(2))
        if mm:
            c = mm.group(1)
        # 上方的 ##### 【X】 或 # 注释
        j = i - 1
        prev = []
        while j >= 0 and lines[j].strip().startswith('#') and len(prev) < 2:
            prev.append(lines[j].strip().lstrip('#').strip())
            j -= 1
        comm[cid] = (c, prev)
    for cid, body in parse(raw):
        if not cid or not isinstance(body, list) or cid in CH:
            continue
        c = dict(id=cid, file=f, traits=[])
        for k, v in body:
            if k is None:
                continue
            d = date(k)
            if d and isinstance(v, list):
                for kk, vv in v:
                    if kk == 'birth' and 'birth' not in c:
                        c['birth'] = d
                    elif kk == 'death' and 'death' not in c:
                        c['death'] = d
                    elif kk == 'add_spouse':
                        c.setdefault('spouses', []).append(vv)
            elif k == 'trait':
                c['traits'].append(v)
            elif isinstance(v, str):
                c.setdefault(k, v)
        c['comment'], c['prev'] = comm.get(cid, ('', []))
        CH[cid] = c

for c in CH.values():
    c['given'] = norm(loc(c.get('name')))
    c['sur'], c['hsur'] = surname_of(c.get('dynasty'), c.get('dynasty_house'))
    c['full'] = c['sur'] + c['given'] if c['given'] else ''
    c['female'] = c.get('female') == 'yes'
    c['src'] = 'oe' if c['file'] == 'zz_hd_oe_characters.txt' else (
        'book' if (c.get('name') or '').startswith('uuii_book_') else 'other')
    c['by'] = c['birth'][0] if c.get('birth') else None
    c['dy'] = c['death'][0] if c.get('death') else None

# 别名
STOP = re.compile(r'[A-Za-z(（\[]')


def aliases(c):
    out = set()
    sur = c['sur']
    if c['full']:
        out.add(c['full'])
    if c['hsur'] and c['given']:
        out.add(c['hsur'] + c['given'])
    texts = [c['comment']] + c['prev']
    for t in texts:
        t = t2s(t or '')
        # 【X】 头
        for m in re.finditer(r'【(' + CJK + r'+)】', t):
            out.add(m.group(1).replace('-', ''))
        # 字X
        for m in re.finditer(r'字(' + CJK + r'{1,3})', t):
            if sur:
                out.add(sur + m.group(1))
        # courtesy name / Xianbei name / or
        for m in re.finditer(r'(?:courtesy name|[A-Z][a-z]+ name|\bor|\balso)\s+(' + CJK + r'{2,6})', t):
            out.add(m.group(1))
        # 句首中文段（第一个英文/括号前），按姓切分
        head = STOP.split(t, 1)[0]
        for seg in re.split(r'[\s/／、，,;；|]+', head):
            seg = re.sub(r'[^\u3400-\u9fff\U00020000-\U0002ffff]', '', seg)
            if not seg:
                continue
            if sur and len(sur) <= len(seg) and seg.count(sur) > 1:
                parts = [sur + x for x in seg.split(sur) if x]
            else:
                parts = [seg]
            for x in parts:
                if 2 <= len(x) <= len(sur) + 3:
                    out.add(x)
    out = {a for a in out if a and len(a) >= 2 and not a.startswith('某') and '某' not in a}
    # 只保留以本人姓开头的别名（防注释里提到别人），【】头与 courtesy 例外已由姓前缀保证大多情形
    if sur:
        out = {a for a in out if a.startswith(sur) or (c['hsur'] and a.startswith(c['hsur']))}
    return out


for c in CH.values():
    c['alias'] = aliases(c)

json.dump({'n': len(CH), 'src': Counter(c['src'] for c in CH.values())}, sys.stdout, ensure_ascii=False)
print()

# book 日期分布（占位判断）
bd = Counter((c.get('birth'), c.get('death')) for c in CH.values() if c['src'] == 'book')
print('book top dates', bd.most_common(8))

idx = defaultdict(set)
for c in CH.values():
    for a in c['alias']:
        idx[a].add(c['id'])

PLACE = {((195, 7, 1), (260, 7, 1))}


def placeholder(c):
    # UUII book 生卒普遍是估算（卒=生+65，月日 7.1），按模糊处理
    return c['src'] == 'book' and c.get('birth') and c['birth'][1:] == (7, 1) and c.get('death') and c['death'][0] - c['birth'][0] == 65


def related(a, b):
    ids = {a['id'], b['id']}
    for x, y in ((a, b), (b, a)):
        if x.get('father') == y['id'] or x.get('mother') == y['id']:
            return True
    return False


pairs = {}
for a_name, ids in idx.items():
    if len(ids) < 2 or len(ids) > 12:
        continue
    ids = sorted(ids)
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            a, b = CH[ids[i]], CH[ids[j]]
            if a['src'] == 'other' and b['src'] == 'other':
                continue
            if a['female'] != b['female'] or related(a, b):
                continue
            ph = placeholder(a) or placeholder(b)
            if a['by'] is None or b['by'] is None:
                diff = None
            else:
                diff = abs(a['by'] - b['by'])
            if not ph and (diff is None or diff > 10):
                continue
            if ph and diff is not None and diff > 30:
                continue
            key = (a['id'], b['id'])
            pairs.setdefault(key, set()).add(a_name)

rows = []
for (x, y), names in pairs.items():
    a, b = CH[x], CH[y]
    same_full = a['full'] and a['full'] == b['full']
    ev = []
    if a.get('father') and a.get('father') == b.get('father'):
        ev.append('同父')
    if a.get('mother') and a.get('mother') == b.get('mother'):
        ev.append('同母')
    if set(a.get('spouses', [])) & set(b.get('spouses', [])):
        ev.append('同配偶')
    ph = placeholder(a) or placeholder(b)
    diff = abs(a['by'] - b['by']) if a['by'] is not None and b['by'] is not None else ''
    kind = '同姓名' if same_full else '别名'
    rows.append(dict(类型=kind, 占位生卒='是' if ph else '', 生年差=diff, 旁证='、'.join(ev),
                     命中名='/'.join(sorted(names)),
                     A_ID=x, A来源=a['src'], A姓名=a['full'], A生卒=f"{a['by']}-{a['dy']}", A文件=a['file'], A注释=(a['comment'] or ' | '.join(a['prev']))[:80],
                     B_ID=y, B来源=b['src'], B姓名=b['full'], B生卒=f"{b['by']}-{b['dy']}", B文件=b['file'], B注释=(b['comment'] or ' | '.join(b['prev']))[:80]))

rows.sort(key=lambda r: (r['类型'], r['占位生卒'], r['生年差'] if r['生年差'] != '' else 99))
with open(os.path.join(OUT, 'pairs.csv'), 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)
print('pairs', len(rows), Counter((r['类型'], r['占位生卒'], r['A来源'] + '-' + r['B来源']) for r in rows).most_common())
# 保存索引供后续查询
json.dump({k: {kk: (list(vv) if isinstance(vv, set) else vv) for kk, vv in v.items()} for k, v in CH.items()},
          open(os.path.join(OUT, 'chars.json'), 'w', encoding='utf-8'), ensure_ascii=False)

