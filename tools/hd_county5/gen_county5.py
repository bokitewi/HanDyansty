# -*- coding: utf-8 -*-
"""开局县持有上限 5：除 190 外各剧本开局时，一人直领超过 5 县的，把多出的县交给虚构县令（原主封臣）。

原因：这些剧本开局县集中在少数郡守/君主手里，AI 头几年批量分封，统治者翻倍、引擎补议会廷臣、批量建家族头衔，
导致前几年很卡（190 开局县本就分散，所以不卡）。见 docs/开局县持有上限5_生成报告.md。

用法：python -I tools/hd_county5/gen_county5.py [mod 根目录] [--check]
输出：
  history/titles/zzzzz_hd_county5_titles.txt        各剧本开局日条目 + 开局次日撤销条目
  history/characters/zz_hd_county5_fill_characters.txt  虚构县令（hd_fill_c5_<剧本>_ 前缀；hbirth 生成器已排除 hd_fill_）
  docs/开局县持有上限5_生成报告.md

规则（用户 2026-11-28 拍板）：
  - 每人最多 5 县；原主留「首府县 + 按相邻跳数最近的 4 县」。
  - 其余县按法理郡分组，每组不超过 5 县、尽量相连、组间大小均匀，每组一位虚构县令。
  - 县令是原主封臣：县 liege 写原主持有的法理郡，否则法理州/国，否则原条目的 liege（若归原主），否则原主最高头衔。
  - 人物照 190 占位人物：无王朝；文化、礼制取原主；名字取既有占位人物名字池；卒年设在下一个剧本开局前。
  - 开局之后的历史不执行：开局次日把改过的字段逐个恢复成本文件以外的有效值，免得漏到后面的剧本
    （原数据在 (开局, 次日] 内本身已有该字段条目的不写撤销）。
  - 文件名 zzzzz_ 排在所有剧本头衔文件之后，同日条目以本文件为准。
"""
import sys, os, re, glob, json, hashlib, collections

ROOT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
CHECK_ONLY = '--check' in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'hd190'))
import pdx

OUT_TITLES = 'zzzzz_hd_county5_titles.txt'
OUT_CHARS = 'zz_hd_county5_fill_characters.txt'
LIMIT = 5
# (开局日, 标签, 下一个开局日——人物卒于其前一天)
SCENARIOS = [
    ('22.11.13', 's22', '89.1.30'),
    ('89.1.30', 's89', '184.1.1'),
    ('218.1.1', 's218', '253.3.1'),
    ('253.3.1', 's253', '263.9.20'),
    ('263.9.20', 's263', '304.11.20'),
    ('304.11.20', 's304', '346.12.10'),
    ('346.12.10', 's346', '370.2.13'),
    ('370.2.13', 's370', '404.3.24'),
    ('404.3.24', 's404', '466.1.9'),
    ('466.1.9', 's466', '528.5.18'),   # 2026-12-09 466 义嘉剧本插入：404 的下一开局改为 466
    ('528.5.18', 's528', '550.2.2'),   # 2026-12-09 550 始兴起兵剧本插入：528 的下一开局改为 550
    ('550.2.2', 's550', '580.6.23'),   # 2026-12-09 580 杨坚辅政剧本插入：550 的下一开局改为 580
    ('580.6.23', 's580', '617.6.23'),
    ('617.6.23', 's617', '700.1.1'),
]
NF_PREFIX = ('c_hd_nf_', 'c_hd184_nf_', 'c_WJ_nf_', 'c_nf_')
TIER_RANK = {'h': 5, 'e': 4, 'k': 3, 'd': 2, 'c': 1, 'b': 0}


def dk(s):
    m = re.match(r'^(-?\d+)\.(\d+)\.(\d+)$', s or '')
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def dstr(d):
    return f'{d[0]}.{d[1]}.{d[2]}'


def next_day(d):
    return (d[0], d[1], d[2] + 1)   # 各开局日都不在月末


def prev_day(d):
    y, m, dd = d
    if dd > 1:
        return (y, m, dd - 1)
    if m > 1:
        return (y, m - 1, 28)
    return (y - 1, 12, 31)


def hseed(s):
    return int(hashlib.md5(s.encode('utf-8')).hexdigest(), 16)


############################################################
# 1. 读数据
############################################################
parent, tier, capital = {}, {}, {}
county_prov = {}   # 县 -> 首个男爵领（县治）省份


def walk(items, par):
    for k, o, v in items:
        if not isinstance(v, list):
            continue
        if k and re.match(r'^[hekdcb]_', k):
            tier[k] = k[0]
            if par:
                parent[k] = par
            for ck, co, cv in v:
                if ck == 'capital' and not isinstance(cv, list):
                    capital[k] = cv
                if ck == 'province' and not isinstance(cv, list) and k[0] == 'b' and par and par[0] == 'c':
                    county_prov.setdefault(par, int(cv)) if cv.isdigit() else None
            walk(v, k)
        else:
            walk(v, par)


for f in sorted(glob.glob(ROOT + '/common/landed_titles/*.txt')):
    walk(pdx.load(f), None)


def dejure(c, t):
    p = parent.get(c)
    while p and tier.get(p) != t:
        p = parent.get(p)
    return p


# 头衔历史：title -> field -> [(date, order, value, file)]；order 用于同日比较（文件名序、文件内先后）
hist = collections.defaultdict(lambda: collections.defaultdict(list))
seq = 0
for f in sorted(glob.glob(ROOT + '/history/titles/*.txt')):
    base = os.path.basename(f)
    if base == OUT_TITLES:
        continue
    for k, o, v in pdx.load(f):
        if not (k and isinstance(v, list)):
            continue
        for dkey, do, dv in v:
            d = dk(dkey) if dkey else None
            if d is None or not isinstance(dv, list):
                continue
            for ek, eo, ev in dv:
                if ek in ('holder', 'liege', 'government') and not isinstance(ev, list):
                    seq += 1
                    hist[k][ek].append((d, seq, ev, base))


def val(t, field, cut):
    best = None
    for e in hist.get(t, {}).get(field, ()):
        if e[0] <= cut and (best is None or (e[0], e[1]) > (best[0], best[1])):
            best = e
    return best[2] if best else None


def has_entry_between(t, field, lo, hi):
    return any(lo < e[0] <= hi for e in hist.get(t, {}).get(field, ()))


chars = {}
for f in sorted(glob.glob(ROOT + '/history/characters/*.txt')):
    base = os.path.basename(f)
    if base == OUT_CHARS:
        continue
    for k, o, v in pdx.load(f):
        if not (k and isinstance(v, list)):
            continue
        c = {'file': base}
        births, deaths = [], []
        for ek, eo, ev in v:
            if ek in ('culture', 'rite', 'religion', 'faith', 'name') and not isinstance(ev, list):
                c[ek] = ev.strip('"')
            elif ek and dk(ek) and isinstance(ev, list):
                for bk, bo, bv in ev:
                    if bk == 'birth':
                        births.append(dk(ek))
                    elif bk == 'death':
                        deaths.append(dk(ek))
        if births:
            c['birth'] = min(births)
        if deaths:
            c['death'] = min(deaths)
        chars[k] = c


# 省份文化（含按开局日期的改动）
prov_cult = collections.defaultdict(list)   # id -> [(date, seq, culture)]
_ps = 0
for f in sorted(glob.glob(ROOT + '/history/provinces/*.txt')):
    for k, o, v in pdx.load(f):
        if not (k and k.isdigit() and isinstance(v, list)):
            continue
        for ek, eo, ev in v:
            _ps += 1
            if ek == 'culture' and not isinstance(ev, list):
                prov_cult[int(k)].append(((-9999, 1, 1), _ps, ev))
            elif ek and dk(ek) and isinstance(ev, list):
                for bk, bo, bv in ev:
                    if bk == 'culture' and not isinstance(bv, list):
                        _ps += 1
                        prov_cult[int(k)].append((dk(ek), _ps, bv))


def county_culture(c, cut):
    ev = [e for e in prov_cult.get(county_prov.get(c), ()) if e[0] <= cut]
    return max(ev)[2] if ev else None


heritage = {}
for f in sorted(glob.glob(ROOT + '/common/culture/cultures/*.txt')):
    for k, o, v in pdx.load(f):
        if k and isinstance(v, list):
            for ek, eo, ev in v:
                if ek == 'heritage' and not isinstance(ev, list):
                    heritage[k] = ev


def alive(h, cut):
    c = chars.get(h)
    if not c or 'birth' not in c or c['birth'] > cut:
        return False
    return not (c.get('death') and c['death'] <= cut)


# 名字池：同 190 生成器——既有占位人物的名字，只取本地化里有的键，排除史实人物用过的名字
FILLER_RE = re.compile(r'^(hd_fictional_|hd_fill_|hd_fallback_holder_|wj_184_county_|hd_\w*gov_)')
loc_text = {}
for f in glob.glob(ROOT + '/localization/**/*.yml', recursive=True):
    if 'simp_chinese' not in f.replace(os.sep, '/'):
        continue
    try:
        t = open(f, encoding='utf-8-sig').read()
    except Exception:
        continue
    for m in re.finditer(r'^\s*([A-Za-z0-9_]+):\d*\s+"([^"]*)"', t, re.M):
        loc_text.setdefault(m.group(1), m.group(2))
hist_name_keys = {c['name'] for cid, c in chars.items() if c.get('name') and not FILLER_RE.match(cid)}
hist_name_text = {loc_text[k] for k in hist_name_keys if k in loc_text and len(loc_text[k]) >= 2}
name_pool = collections.defaultdict(set)
any_pool = collections.defaultdict(set)
for cid, c in chars.items():
    n, cu = c.get('name'), c.get('culture')
    if not (n and cu and n in loc_text):
        continue
    any_pool[cu].add(n)
    if FILLER_RE.match(cid) and n not in hist_name_keys and loc_text.get(n) not in hist_name_text:
        name_pool[cu].add(n)
name_pool = {k: sorted(v) for k, v in name_pool.items()}
any_pool = {k: sorted(v) for k, v in any_pool.items()}
default_pool = name_pool.get('yanzhou') or ['qi']
prev_names = {}
_prev = ROOT + '/history/characters/' + OUT_CHARS
if os.path.exists(_prev):
    for k, o, v in pdx.load(_prev):
        if k and isinstance(v, list):
            for ek, eo, ev in v:
                if ek == 'name' and not isinstance(ev, list):
                    prev_names[k] = ev.strip('"')

# 相邻（陆路，可跨一个河湖省份）：重算到本目录，不动 hd190 的缓存
ADJ = HERE + '/_adj_cache.json'
if not os.path.exists(ADJ) or '--readj' in sys.argv:
    import province_adjacency as pa
    pa.HERE = HERE
    pa.main(ROOT)
adj = json.load(open(ADJ, encoding='utf-8'))
land = {c: set(v) | set(adj['county'].get(c, ())) for c, v in adj['county_land'].items()}


def bfs(src, allowed=None, maxd=60):
    dist = {src: 0}
    q = collections.deque([src])
    while q:
        x = q.popleft()
        if dist[x] >= maxd:
            continue
        for y in land.get(x, ()):
            if y in dist or (allowed is not None and y not in allowed):
                continue
            dist[y] = dist[x] + 1
            q.append(y)
    return dist


############################################################
# 2. 逐剧本拆分
############################################################
new_entries = collections.OrderedDict()   # (date, title) -> {'holder','liege'}
undo_entries = collections.OrderedDict()
fillers = {}
report = []
warn = []
gov_n = collections.Counter()
colliege = set()   # (剧本, 原主, 郡)：县令与原主同为该郡封臣


def make_filler(cid, holder, S, nxt, gcounty):
    hc = chars.get(holder, {})
    culture = hc.get('culture') or 'yanzhou'
    # 原主与本县同属汉文化体系（heritage_chinese）时取本县地域文化（豫州/冀州等），礼制仍随原主
    cc = county_culture(gcounty, S)
    if cc and cc in name_pool and heritage.get(cc) == 'heritage_chinese' and heritage.get(culture) == 'heritage_chinese':
        culture = cc
    rite = hc.get('rite') or 'jingxue'
    pool = name_pool.get(culture) or any_pool.get(culture) or default_pool
    pool = [n for n in pool if n != hc.get('name')] or pool
    name = prev_names.get(cid) or pool[hseed(cid) % len(pool)]
    y = S[0] - 22 - hseed(cid + 'y') % 26
    if y == 0:
        y = -1   # 避开公元 0 年
    birth = (y, 1 + hseed(cid + 'm') % 12, 1 + hseed(cid + 'd') % 28)
    death = (birth[0] + 58 + hseed(cid + 'x') % 18, 1 + hseed(cid + 'n') % 12, 1 + hseed(cid + 'e') % 28)
    lim = prev_day(nxt)
    if death > lim:
        death = lim
    if death <= (S[0] + 1, S[1], S[2]):
        death = (S[0] + 1, S[1], S[2]) if (S[0] + 1, S[1], S[2]) <= lim else lim
    fillers[cid] = dict(name=name, culture=culture, rite=rite, birth=birth, death=death,
                        holder=holder, scn=dstr(S))


def split_groups(counties, n_max):
    """法理郡内分组：组数 ceil(n/5)，组大小均匀，从外缘县起按相邻扩展。"""
    rest = set(counties)
    k = -(-len(rest) // n_max)
    groups = []
    while rest:
        size = -(-len(rest) // k)
        k -= 1
        # 种子：剩余县中相邻剩余县最少的（外缘），同数按名字
        seed = min(sorted(rest), key=lambda c: len(land.get(c, set()) & rest))
        d_in = bfs(seed, allowed=rest)
        d_all = bfs(seed)
        order = sorted(rest, key=lambda c: (d_in.get(c, 999), d_all.get(c, 999), c))
        g = order[:size]
        groups.append(g)
        rest -= set(g)
    return groups


for sd, tag, nd in SCENARIOS:
    S, NXT = dk(sd), dk(nd)
    S1 = next_day(S)
    held = collections.defaultdict(list)    # holder -> counties
    titles_of = collections.defaultdict(list)
    for t in tier:
        h = val(t, 'holder', S)
        if not h or h == '0':
            continue
        titles_of[h].append(t)
        if tier[t] == 'c' and not t.startswith(NF_PREFIX):
            held[h].append(t)
    scn_new = 0
    scn_rows = []
    for h in sorted(held, key=lambda x: (-len(held[x]), x)):
        cs = sorted(held[h])
        if len(cs) <= LIMIT:
            continue
        if not alive(h, S):
            warn.append(f'{sd} {h} 持 {len(cs)} 县但开局时不在世/无人物，跳过')
            continue
        mine = set(titles_of[h])
        csset = set(cs)
        # 首府县：最高头衔的首府（须自持），否则其他自持头衔的首府，否则相邻自持县最多的县
        tops = sorted((t for t in mine if tier[t] != 'c'), key=lambda t: (-TIER_RANK[tier[t]], t))
        cap = None
        for t in tops:
            if capital.get(t) in csset:
                cap = capital[t]
                break
        if not cap:
            cap = max(cs, key=lambda c: (len(land.get(c, set()) & csset), c))
        dist = bfs(cap)
        capd = dejure(cap, 'd')
        keep = sorted(cs, key=lambda c: (dist.get(c, 999), dejure(c, 'd') != capd, c))[:LIMIT]
        give = [c for c in cs if c not in keep]
        # 原主最高的非霸权头衔（作为县令 liege 的兜底）
        top_nh = next((t for t in tops if tier[t] != 'h'), tops[0] if tops else None)
        by_duchy = collections.defaultdict(list)
        for c in give:
            by_duchy[dejure(c, 'd') or 'none'].append(c)
        n_people = 0
        for dj in sorted(by_duchy):
            for g in split_groups(by_duchy[dj], LIMIT):
                lgs = {}
                for c in g:
                    base_l = val(c, 'liege', S)
                    lg = None
                    for cand in (dejure(c, 'd'), dejure(c, 'k'), dejure(c, 'e')):
                        if cand and cand in mine:
                            lg = cand
                            break
                    if not lg and base_l and base_l != '0' and val(base_l, 'holder', S) == h and tier.get(base_l) != 'c':
                        lg = base_l
                    if not lg:
                        lg = top_nh
                    if not lg and base_l and base_l != '0' and tier.get(base_l) != 'c':
                        # 原主自己只是别人郡下的县级封臣（如 304 平阳虚构郡守在司马腾的平阳郡下）：县令与原主同挂该郡
                        lg = base_l
                        colliege.add((sd, h, base_l))
                    if not lg:
                        # 原主是只有县的独立统治者：县令无处可挂，这些县仍留原主（不拆成独立小国）
                        warn.append(f'{sd} {c} 原主 {h} 是独立县级统治者，无上级头衔可挂，此县留原主')
                        continue
                    lgs[c] = lg
                g = [c for c in g if c in lgs]
                if not g:
                    continue
                gcap = capital.get(dj) if capital.get(dj) in g else sorted(g)[0]
                cid = f'hd_fill_c5_{tag}_{gcap}'
                make_filler(cid, h, S, NXT, gcap)
                n_people += 1
                for c in g:
                    lg = lgs[c]
                    e = {'holder': cid}
                    if lg:
                        e['liege'] = lg
                    # 原县有政体条目的（89/263/304/617 等县级写了 government），县令照写同值，与底板相同不需撤销
                    bg = val(c, 'government', S)
                    if bg:
                        e['government'] = bg
                        gov_n[sd] += 1
                    new_entries[(sd, c)] = e
                    # 撤销：开局次日恢复本文件以外的有效值
                    u = {}
                    if not has_entry_between(c, 'holder', S, S1):
                        u['holder'] = val(c, 'holder', S)
                    if lg and not has_entry_between(c, 'liege', S, S1):
                        u['liege'] = val(c, 'liege', S) or '0'
                    if u:
                        undo_entries[(dstr(S1), c)] = u
        scn_new += n_people
        scn_rows.append((h, len(cs), cap, n_people))
    report.append((sd, scn_new, scn_rows))

############################################################
# 3. 自检：每个剧本开局时持有人县数、撤销后与原值一致
############################################################
def eff(t, field, cut):
    """含本文件条目后的有效值（本文件同日最后）。"""
    best_d, best_v = None, None
    for e in hist.get(t, {}).get(field, ()):
        if e[0] <= cut and (best_d is None or (e[0], e[1]) > best_d):
            best_d, best_v = (e[0], e[1]), e[2]
    for tbl in (new_entries, undo_entries):
        for (d, tt), ent in tbl.items():
            if tt == t and field in ent and dk(d) <= cut:
                key = (dk(d), 10 ** 12)
                if best_d is None or key > best_d:
                    best_d, best_v = key, ent[field]
    return best_v


problems = []
checks = [dk(s) for s, _, _ in SCENARIOS] + [(184, 1, 1), (190, 1, 1)]
touched = {t for (_, t) in new_entries}
for cut in checks:
    is_scn = any(dk(s) == cut for s, _, _ in SCENARIOS)
    cnt = collections.Counter()
    for t in touched:
        for fld in ('holder', 'liege'):
            a = eff(t, fld, cut)
            b = val(t, fld, cut)
            if (a or '0') != (b or '0') and not ((dstr(cut), t) in new_entries):
                problems.append(f'{dstr(cut)} {t}.{fld} 漏改：{b} -> {a}')
    if is_scn:
        for t in tier:
            if tier[t] == 'c' and not t.startswith(NF_PREFIX):
                h = eff(t, 'holder', cut)
                if h and h != '0':
                    cnt[h] += 1
        over = [(h, n) for h, n in cnt.items() if n > LIMIT and alive(h, cut)]
        if over:
            problems.append(f'{dstr(cut)} 仍超过 {LIMIT} 县：{sorted(over, key=lambda x: -x[1])[:5]}')

############################################################
# 4. 输出
############################################################
def fmt(t, d, e):
    parts = [f'{k} = {e[k]}' for k in ('holder', 'liege', 'government') if k in e]
    return f'{t} = {{ {d} = {{ {" ".join(parts)} }} }}'


lines = ['\ufeff# 开局县持有上限 5（除 190 外各剧本）。由 tools/hd_county5/gen_county5.py 生成，勿手改。',
         '# 一人直领超过 5 县的，原主留首府县+最近 4 县，其余每组不超过 5 县交给虚构县令（原主封臣）。',
         '# 开局之后的历史不执行：每个剧本开局次日的条目把改过的字段恢复成本文件以外的有效值，免得漏到后面的剧本。', '']
for sd, tag, nd in SCENARIOS:
    S1 = dstr(next_day(dk(sd)))
    lines.append(f'######## {sd} 开局 ########')
    for (d, t), e in new_entries.items():
        if d == sd:
            lines.append(fmt(t, d, e))
    lines.append(f'######## {S1} 撤销 ########')
    for (d, t), e in undo_entries.items():
        if d == S1:
            lines.append(fmt(t, d, e))
    lines.append('')

clines = ['\ufeff# 开局县持有上限 5 的虚构县令。由 tools/hd_county5/gen_county5.py 生成，勿手改。',
          '# hd_fill_ 前缀：hbirth 生成器已排除。名字取自既有占位人物的名字池；卒年在下一个剧本开局前。', '']
for cid in sorted(fillers):
    c = fillers[cid]
    clines += [f'{cid} = {{', f'\tname = "{c["name"]}"', f'\tculture = {c["culture"]}', f'\trite = {c["rite"]}',
               f'\t{dstr(c["birth"])} = {{ birth = yes }}', f'\t{dstr(c["death"])} = {{ death = yes }}', '}', '']

rep = ['# 开局县持有上限 5 生成报告', '', '由 tools/hd_county5/gen_county5.py 生成。', '',
       '| 剧本 | 新增县令 | 被拆的原主数 |', '|---|---|---|']
for sd, n, rows in report:
    rep.append(f'| {sd} | {n} | {len(rows)} |')
rep += ['', f'合计新增 {len(fillers)} 人；改动县条目 {len(new_entries)}；撤销条目 {len(undo_entries)}。', '']
for sd, n, rows in report:
    rep.append(f'## {sd}')
    rep.append('')
    rep.append('| 原主 | 原直领县 | 首府县 | 分出县令 |')
    rep.append('|---|---|---|---|')
    for h, nc, cap, np_ in rows:
        rep.append(f'| {h} | {nc} | {cap} | {np_} |')
    rep.append('')
if colliege:
    rep += ['## 县令与原主同挂上级郡（原主本身只是县级封臣）', ''] + [f'- {a} {b} → {c}' for a, b, c in sorted(colliege)] + ['']
if warn:
    rep += ['## 警告', ''] + [f'- {w}' for w in warn] + ['']
if problems:
    rep += ['## 自检问题', ''] + [f'- {p}' for p in problems[:200]] + ['']

for sd, n, rows in report:
    print(sd, '新增', n, '原主', len(rows), '最大', rows[0][:2] if rows else '')
print('带政体条目', dict(gov_n))
print('合计新增', len(fillers), '条目', len(new_entries), '撤销', len(undo_entries))
for w in warn[:20]:
    print('警告:', w)
for p in problems[:30]:
    print('问题:', p)
print('问题总数', len(problems))
if CHECK_ONLY:
    sys.exit(0)
# 2026-11-30：环境变量 HD_COUNTY5_OUT 指定输出目录（只算不写 mod，用于比对后定点并回）
_OD = os.environ.get('HD_COUNTY5_OUT')
open((_OD or ROOT + '/history/titles') + '/' + OUT_TITLES, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
open((_OD or ROOT + '/history/characters') + '/' + OUT_CHARS, 'w', encoding='utf-8', newline='\n').write('\n'.join(clines))
open((_OD or ROOT + '/docs') + '/开局县持有上限5_生成报告.md', 'w', encoding='utf-8', newline='\n').write('\n'.join(rep) + '\n')
print('written')
