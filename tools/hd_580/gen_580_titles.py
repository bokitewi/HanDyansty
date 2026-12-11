# -*- coding: utf-8 -*-
"""580 杨坚辅政剧本头衔历史生成器（2026-12-09，由 tools/hd_550/gen_550_titles.py 改造；虚构郡守改名照 tools/hd_466/gen_466_titles.py）。

输入：
  tools/hd_580/base_528_titles.txt   528 剧本头衔文件（底稿，2026-12-09 原样冻结，与 tools/hd_550 的那份逐字相同；生成器从不读自己的输出）
  tools/hd_580/changes_580.txt       580 改动表（写法见该文件开头）
  history/titles/zz_hd_617_titles.txt 617 头衔文件：键检查用（580 夹在 550 与 617 之间，撤销要保护的是 617）
  history/titles/*.txt               除 zz_hd_580_* 以外的全部头衔历史：取 580.6.22 的有效值，供撤销与「必须清空」检查
  history/characters/*.txt           人物生卒、家族（世族头衔重算用）
  common/landed_titles/*.txt         头衔层级、首府
输出：
  history/titles/zz_hd_580_titles.txt   只写 580.6.23；h/e/k/d 写 holder、liege、government，县与世族只写 holder、liege；不写 de_jure_liege
  history/titles/zz_hd_580_undo.txt     只写 580.6.24：580 文件写过的每个头衔、每个键，逐字写回 580.6.22 的有效值
  tools/hd_580/gen_580_report.txt        改动清单、世族重算结果、撤销键清单

撤销规则（照 550）：撤销不能删键。580 写了而 580.6.22 没有值的键：
  holder → 撤销写 holder = 0；liege / government → 必须是 617 文件本身就写的键（617 开局会覆盖），否则报错。
与 550 的不同：底稿里的虚构郡守、首领 hd_528_gov_* / hd_528_chief_* 一律改名为 hd_580_gov_* / hd_580_chief_*（照 466），
  人物由 tools/hd_580/gen_580_chars.py 新建（生于 550.3–564.6、卒于 590–616）；GOV 也新建 hd_580_gov_<郡>。
  人物文件生成之前，这批人的在世检查跳过；生成之后重跑，一并检查。
用法：python -I -X utf8 tools/hd_580/gen_580_titles.py
"""
import os, re, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from geo import ROOT, load_titles, load_chars, load_hist, val, alive, load_zh

DATE, UNDO_DATE = '580.6.23', '580.6.24'
D, PRE = (580, 6, 23), (580, 6, 22)
BASE = os.path.join(HERE, 'base_528_titles.txt')
CHANGES = os.path.join(HERE, 'changes_580.txt')
OUT = os.path.join(ROOT, 'history', 'titles', 'zz_hd_580_titles.txt')
UNDO = os.path.join(ROOT, 'history', 'titles', 'zz_hd_580_undo.txt')
REPORT = os.path.join(HERE, 'gen_580_report.txt')
OWN = ('zz_hd_580_titles.txt', 'zz_hd_580_undo.txt')
F617 = os.path.join(ROOT, 'history', 'titles', 'zz_hd_617_titles.txt')
RANK = {'h': 5, 'e': 4, 'k': 3, 'd': 2, 'c': 1, 'b': 0}
NF_PREFIX = ('c_hd_nf_', 'c_hd184_nf_', 'c_WJ_nf_', 'c_nf_')
# 家族庄园 c_nf_fb_*（zzzz_hd_fb_estates.txt 按开局立、次日清）：580 不立（这次没有放行任何新庄园头衔），本文件不碰
NF_SKIP = set()
PRIMARY = {'henan_yuwen_118': 'h_china', 'hd_hi_yangjian': 'k_yongzhou', 'xifang_yuchi_031': 'k_sizhou', 'henei_sima_407': 'd_anlu',
           'wang_qian_4': 'k_uuii_yizhou', 'li_mu_2': 'k_uuii_bingzhou', 'han_150': 'k_uuii_youzhou', '1406860': 'e_jiangdong',
           '1402608': 'd_nanjun', 'ashina_007': 'e_mongolia', 'hd_hi_shetu': 'd_xiwuhuan', 'gao_bao_ning': 'd_changli',
           'ashina_054': 'd_gobi_altai', 'hd_528_kualv': 'k_tuyuhun', 'korean_go_goguryeo_3': 'k_uuii_goguryeo_region',
           'korean_buyeo_19': 'k_uuii_mahan_region', 'Jincheng_qu_008': 'd_kara_khoja', 'hd_580_chief_jianning': 'k_uuii_ningzhou'}
# 由其他生成器（日本补全 jpfill、乐浪新县）按开局逐一写持有者的头衔：本文件不碰
OTHER_GEN = ('zz_hd_nbc_jpfill_titles.txt', 'zz_hd_lelang_new_counties.txt')
LINE = re.compile(r'^(\S+) = \{ 528\.5\.18 = \{ (.*?) \} \}(.*)$')
FICT = re.compile(r'^hd_528_(gov|chief)_(\w+)$')
NEWFICT = ('hd_580_gov_', 'hd_580_chief_', 'hd_jpfill_580_')
# 无地世族的主君（所仕之国）。表外：528 底稿主君为 e_jiangdong 的（南朝士族）仍取 e_jiangdong（陈），其余取首府县所在势力
NOBLE_LIEGE = {
    'c_nf_beizu_lu': 'h_china',         # 卢熙裕，范阳卢氏仕周（首府扶黎落在高宝宁的昌黎）
    'c_nf_henan_yuan': 'h_china',       # 元景安，齐亡入周（底稿主君 e_jiangdong 是 528 投梁的元氏）
    'c_nf_xiangxian_liu': 'h_china',    # 刘臻，江陵陷后入周，仕周、隋
    'c_nf_taishan_yang': 'h_china',     # 羊烈，仕北齐，齐亡入周（首府建业落在陈）
    'c_hd_nf_pengcheng_liu': 'h_china', # 刘斌，河北人（后为窦建德中书舍人），仕周
}


def parse_fields(s):
    toks = s.split()
    f = collections.OrderedDict()
    for i in range(0, len(toks), 3):
        if toks[i + 1] != '=':
            raise ValueError(s)
        f[toks[i]] = toks[i + 2]
    return f


def rename(h):
    if h is None:
        return h
    m = FICT.match(h)
    if m:
        return f'hd_580_{m.group(1)}_{m.group(2)}'
    return re.sub(r'^hd_jpfill_528_', 'hd_jpfill_580_', h)


def main():
    parent, tier, capital, landless = load_titles(ROOT + '/common/landed_titles')
    chars = load_chars(ROOT + '/history/characters')
    zh = load_zh()
    hist = load_hist(ROOT + '/history/titles', skip=OWN)
    pre = lambda t, f: val(hist, t, f, PRE)
    rep = []

    # ---- 底稿 ----
    entry = collections.OrderedDict()   # title -> [fields, tail]
    base_text = open(BASE, encoding='utf-8-sig').read().replace('\r\n', '\n')
    for raw in base_text.split('\n'):
        m = LINE.match(raw)
        if m:
            entry[m.group(1)] = [parse_fields(m.group(2)), m.group(3)]
    base = {t: dict(e[0]) for t, e in entry.items()}
    base528_keys = {t: set(e[0]) for t, e in entry.items()}

    # ---- 改动表 ----
    cmds = []
    for raw in open(CHANGES, encoding='utf-8').read().split('\n'):
        s = raw.split('#', 1)[0].split()
        if s:
            cmds.append(s)
    swaps = {s[1]: s[2] for s in cmds if s[0] == 'SWAP'}
    named = set(swaps.values())

    # 1. 改名与 SWAP（只换持有者）
    for t, (f, tail) in entry.items():
        h = f.get('holder')
        if h in swaps:
            f['holder'] = swaps[h]
        else:
            f['holder'] = rename(h)

    covered = set()

    def need(t, add=False):
        if t not in tier:
            raise SystemExit('头衔不存在: ' + t)
        if t not in entry:
            if not add:
                raise SystemExit('底稿没有此头衔: ' + t)
            entry[t] = [collections.OrderedDict(), f' # {zh.get(t, "")}' if zh.get(t) else '']
            base[t] = {}
            base528_keys[t] = set()
            rep.append(f'底稿没有、新写入的头衔 {t}（{zh.get(t, "")}）')

    def set_title(t, h, lg, gov=None):
        need(t, add=True)
        f = entry[t][0]
        f['holder'] = h
        f['liege'] = lg
        if gov:
            f['government'] = gov
        covered.add(t)

    def move_duchy(d, h, lg, gov=None):
        need(d)
        if tier[d] != 'd':
            raise SystemExit('不是郡: ' + d)
        old = base[d].get('holder')
        set_title(d, h, lg, gov)
        moved = []
        for c, (cf, _) in entry.items():
            if tier.get(c) == 'c' and not c.startswith(NF_PREFIX) and base[c].get('liege') == d and base[c].get('holder') == old:
                cf['holder'] = h
                moved.append(c)
        rep.append(f'郡 {d}（{zh.get(d, "")}）: {old} -> {h}  主君 {lg}；随郡换人的县 {len(moved)}')

    for s in cmds:
        op = s[0]
        if op == 'SWAP':
            continue
        if op == 'SET':
            set_title(s[1], s[2], s[3], s[4] if len(s) > 4 else None)
            named.add(s[2])
            rep.append(f'SET {s[1]}（{zh.get(s[1], "")}）: {base[s[1]].get("holder")} -> {s[2]}  主君 {s[3]}')
        elif op == 'DUCHY':
            move_duchy(s[1], s[2], s[3], s[4] if len(s) > 4 else None)
            named.add(s[2])
        elif op in ('GOV', 'CHIEF'):
            for d in s[2:]:
                bh = base.get(d, {}).get('holder') or ''
                kind = 'chief' if (op == 'CHIEF' or bh.startswith('hd_528_chief_')) else 'gov'
                move_duchy(d, f'hd_580_{kind}_{d[2:]}', s[1])
        elif op == 'CLEAR':
            for t in s[1:]:
                need(t)
                entry[t][0] = collections.OrderedDict([('holder', '0')])
                covered.add(t)
                rep.append(f'CLEAR {t}（{zh.get(t, "")}）')
        elif op == 'KEEP':
            for t in s[1:]:
                need(t)
                covered.add(t)
        else:
            raise SystemExit('改动表无法识别: ' + ' '.join(s))

    # 2. 覆盖检查：底稿里有持有者的 h/e/k/d 都必须被改动表覆盖
    miss = [t for t, (f, _) in entry.items() if tier.get(t) in 'hekd' and base[t].get('holder') not in (None, '0') and t not in covered]
    if miss:
        raise SystemExit('改动表没覆盖的头衔: ' + ' '.join(miss))

    # ---- 世族头衔 ----
    held = collections.defaultdict(list)
    for t, (f, _) in entry.items():
        h = f.get('holder')
        if h and h != '0' and not t.startswith(NF_PREFIX):
            held[h].append(t)

    def top_title(h):
        if h in PRIMARY:
            return PRIMARY[h]
        ts = held.get(h)
        return max(ts, key=lambda x: (RANK[tier[x]], x)) if ts else None

    def realm_top(t):
        for _ in range(12):
            lg = entry[t][0].get('liege') if t in entry else None
            if not lg or lg == '0':
                return t
            t = lg
        return t

    fam = collections.defaultdict(list)
    for cid, c in chars.items():
        k = c.get('dynasty_house') or c.get('dynasty')
        if k:
            fam[k].append(cid)
    nf_titles = set(t for t in entry if t.startswith(NF_PREFIX))
    for t in tier:
        if t.startswith(NF_PREFIX) and pre(t, 'holder') not in (None, '0'):
            nf_titles.add(t)
    nf_titles -= NF_SKIP
    nf_rows = []
    for t in sorted(nf_titles):
        b528 = base.get(t, {}).get('holder')
        b_pre = pre(t, 'holder')
        keys = []
        for src in (b528, b_pre):
            if src and src != '0' and src in chars:
                k = chars[src].get('dynasty_house') or chars[src].get('dynasty')
                if k and k not in keys:
                    keys.append(k)
        cands = sorted({x for k in keys for x in fam.get(k, [])
                        if alive(chars, x, D) and not chars[x]['female']
                        and (D[0] - chars[x]['birth'][0]) - ((D[1], D[2]) < chars[x]['birth'][1:]) >= 16},
                       key=lambda x: (chars[x]['birth'], x))
        if t not in entry:
            entry[t] = [collections.OrderedDict(), f' # {zh.get(t, "")}' if zh.get(t) else '']
            base528_keys[t] = set()
        f = entry[t][0]
        if not cands:
            entry[t][0] = collections.OrderedDict([('holder', '0')])
            nf_rows.append((t, b528, b_pre, '0', None, '本族（%s）580 年无在世成年男子' % '/'.join(keys)))
            continue
        h = cands[0]
        tt = top_title(h)
        if tt:
            lg, why = tt, '持有者有地，取其主头衔'
        elif t in NOBLE_LIEGE:
            lg, why = NOBLE_LIEGE[t], '手定'
        elif base.get(t, {}).get('liege') == 'e_jiangdong':
            lg, why = 'e_jiangdong', '南朝士族，仕建康'
        else:
            cap = capital.get(t)
            cap = cap if cap in entry else None
            rt = realm_top(cap) if cap else None
            lg = top_title(entry[rt][0].get('holder')) if rt else None
            why = f'首府 {cap}（{zh.get(cap, "")}）所在势力'
            if not lg:
                lg, why = 'h_china', '首府无主，取天子'
        entry[t][0] = collections.OrderedDict([('holder', h), ('liege', lg)])
        nf_rows.append((t, b528, b_pre, h, lg, why))
        covered.add(t)

    # ---- 580.6.22 仍有持有者、底稿又没写的头衔：清空 ----
    other_gen = set()
    for fn in OTHER_GEN:
        for line in open(os.path.join(ROOT, 'history', 'titles', fn), encoding='utf-8-sig'):
            m = re.match(r'^([a-z]_\w+) = \{', line)
            if m:
                other_gen.add(m.group(1))
    extra, kept_alive = [], []
    for t in tier:
        if t in entry or t in other_gen:
            continue
        ph = pre(t, 'holder')
        if ph not in (None, '0') and alive(chars, ph, D):
            kept_alive.append((t, ph))
            continue
        if ph not in (None, '0'):
            entry[t] = [collections.OrderedDict([('holder', '0')]), f' # {zh.get(t, "")}' if zh.get(t) else '']
            base528_keys[t] = set()
            extra.append((t, ph))

    # ---- 底稿里本来就是清空（holder = 0）、580.6.22 也无持有者的：不写 ----
    drop = [t for t, (f, _) in entry.items() if f.get('holder') == '0' and pre(t, 'holder') in (None, '0')]
    for t in drop:
        del entry[t]

    # ---- 持有者白名单 ----
    bad = []
    for t, (f, _) in entry.items():
        h = f.get('holder')
        if h in (None, '0') or h.startswith(NEWFICT) or h in named:
            continue
        if t.startswith(NF_PREFIX):
            continue   # 世族持有者由本族重算得出
        bad.append((t, h))
    if bad:
        raise SystemExit('持有者不在白名单（应 SWAP 或在改动表点名）: %r' % bad[:40])

    # ---- 在世检查：全部持有者 580.6.23 在世 ----
    # 虚构郡守、首领：人物文件还没生成时跳过（首次运行），生成后一并检查；jpfill 580 首领由 jpfill 生成器另建，校验脚本再查
    dead = [(t, f.get('holder')) for t, (f, _) in entry.items() if f.get('holder') not in (None, '0')
            and not f.get('holder').startswith('hd_jpfill_580_')
            and not (f.get('holder').startswith(NEWFICT) and f.get('holder') not in chars)
            and not alive(chars, f.get('holder'), D)]
    if dead:
        raise SystemExit('持有者 580.6.23 不在世或未定义: %r' % dead[:60])

    # ---- 键检查：liege / government 写了而 580.6.22 没有值的，必须是 617 文件本身写的键 ----
    k617 = collections.defaultdict(set)
    for line in open(F617, encoding='utf-8-sig'):
        m = re.match(r'^(\S+) = \{ 617\.6\.23 = \{ (.*?) \} \}', line)
        if m:
            toks = m.group(2).split()
            k617[m.group(1)].update(toks[i] for i in range(0, len(toks), 3))
    nokey = []
    for t, (f, _) in entry.items():
        for k in ('liege', 'government'):
            if k in f and pre(t, k) is None:
                if k not in k617.get(t, set()):
                    nokey.append((t, k, f[k]))
    if nokey:
        raise SystemExit('写了 580.6.22 没有、617 文件也不写的键（撤销不掉，会漏进 617）: %r' % nokey[:40])

    # ---- 输出 ----
    def section(t, f):
        if f.get('holder') == '0':
            return 6
        if t.startswith(NF_PREFIX):
            return 5
        return {'h': 0, 'e': 1, 'k': 2, 'd': 3, 'c': 4}[tier[t]]
    heads = ['######## 霸权 ########', '######## 帝国 ########', '######## 州 ########', '######## 郡 ########',
             '######## 县 ########',
             '######## 世族头衔（交给本族 580.6.23 在世最年长的成年男子；主君：有地者取本人主头衔，无地南朝士族取 e_jiangdong，其余取首府所在之国） ########',
             '######## 清空旧持有者 ########']
    groups = collections.defaultdict(list)
    for t, (f, tail) in entry.items():
        groups[section(t, f)].append(t)
    out = ['# 580 年剧本「杨坚辅政」头衔历史。由 tools/hd_580/gen_580_titles.py 生成，勿手改：改 tools/hd_580/changes_580.txt 后重跑。',
           '# 底稿是 528 剧本的头衔文件（tools/hd_580/base_528_titles.txt）；计划见 docs/580三方之乱剧本_计划.md 第 4.2、12 节。',
           '# 只写 580.6.23 一个日期（周大象二年五月己酉之次日）。580 夹在 550 与 617 之间，次日由 zz_hd_580_undo.txt 逐字撤销，免得漏进 617。',
           '# 每个有持有者的头衔都显式写 holder 与 liege（独立写 0）；不写任何 de_jure_liege。末尾一节清空仍挂着旧持有者的头衔。']
    undo = ['# 580 剧本头衔条目的撤销：开局次日 580.6.24 把 zz_hd_580_titles.txt 写过的每个头衔、每个键逐字恢复成 580.6.22 的有效值。',
            '# 开局之后的历史不执行，580 开局读不到本文件；617 开局重放时 580 条目在此撤销，再由 617 头衔文件覆盖。',
            '# 580.6.22 没有持有者的头衔写 holder = 0。由 tools/hd_580/gen_580_titles.py 生成，勿手改。计划见 docs/580三方之乱剧本_计划.md。',
            '']
    new_keys = []
    for i, hd in enumerate(heads):
        ts = groups.get(i, [])
        if not ts:
            continue
        out.append(hd)
        for t in ts:
            f, tail = entry[t]
            out.append(f'{t} = {{ {DATE} = {{ ' + ' '.join(f'{k} = {v}' for k, v in f.items()) + f' }} }}{tail}')
            uf = []
            for k in f:
                pv = pre(t, k)
                if pv is None:
                    if k == 'holder':
                        pv = '0'
                    else:
                        new_keys.append((t, k, f[k]))
                        continue
                uf.append(f'{k} = {pv}')
            undo.append(f'{t} = {{ {UNDO_DATE} = {{ ' + ' '.join(uf) + f' }} }}{tail}')
        out.append('')
    while out and out[-1] == '':
        out.pop()
    open(OUT, 'w', encoding='utf-8-sig', newline='\r\n').write('\n'.join(out) + '\n')
    open(UNDO, 'w', encoding='utf-8-sig', newline='\r\n').write('\n'.join(undo) + '\n')

    rep.append('')
    rep.append('== 世族头衔 ==')
    for t, b5, bp, h, lg, why in nf_rows:
        chg = '' if h in (b5, bp) else '  （换人）'
        rep.append(f'{t}（{zh.get(t, "")}）: 528 {b5} / 580.6.22 {bp} -> {h}  主君 {lg}  [{why}]{chg}')
    rep.append('')
    rep.append(f'== 底稿未写、580.6.22 仍有持有者而补清空的头衔 {len(extra)} ==')
    for t, ph in extra:
        rep.append(f'{t}（{zh.get(t, "")}）: {ph} -> 0')
    rep.append('')
    rep.append(f'== 580.6.22 持有者 580 年仍在世、底稿未写而沿用的头衔 {len(kept_alive)} ==')
    for t, ph in kept_alive:
        rep.append(f'{t}（{zh.get(t, "")}）: {ph}')
    rep.append(f'（另有 {len(other_gen)} 个头衔由日本补全、乐浪新县生成器按开局写持有者，本文件不碰）')
    rep.append('')
    rep.append(f'== 580 写了、580.6.22 没有的 liege / government 键 {len(new_keys)}（都由 617 文件同键覆盖，撤销文件不写） ==')
    for t, k, v in new_keys:
        rep.append(f'{t}（{zh.get(t, "")}）: {k} = {v}')
    rep.append('')
    rep.append(f'== 底稿清空、580.6.22 也无持有者而不写的 {len(drop)} ==')
    rep.append(' '.join(drop))
    open(REPORT, 'w', encoding='utf-8', newline='\n').write('\n'.join(rep) + '\n')
    print('written', OUT, len(entry), 'titles; new keys', len(new_keys), '; extra clears', len(extra), '; dropped', len(drop))


main()
