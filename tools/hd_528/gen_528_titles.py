# -*- coding: utf-8 -*-
"""528 河阴剧本头衔历史生成器（2026-12-09）。

输入：
  tools/hd_528/base_531_titles.txt  531 剧本头衔文件（底稿，2026-12-09 改名后原样冻结；生成器从不读自己的输出）
  tools/hd_528/changes_528.txt       528 改动表（SWAP / SET / GONE，写法见该文件开头）
  history/characters/*.txt           人物生卒、家族（世族头衔重算用）
  common/landed_titles/*.txt         头衔层级、首府
输出：
  history/titles/zz_hd_528_titles.txt   只写 528.5.18 一个日期；h/e/k/d 写 holder、liege、government，县与世族只写 holder、liege；不写 de_jure_liege
  tools/hd_528/gen_528_report.txt        改动清单与世族重算结果

做法：
  1. 底稿逐行读入，日期 531.7.1 → 528.5.18，持有者按 SWAP 换人。
  2. SET 改头衔的持有者/主君/政体。郡改持有者时，底稿里由旧郡守直领、liege 指向本郡的县跟着换人。
  3. 世族头衔节：交给本族（有 dynasty_house 取家族，否则取王朝）在 528.5.18 在世最年长的成年男子；
     主君：持有者有地取其最高头衔；仍是 531 的同一人则沿用 531 的主君（主君头衔若已换主人照样有效）；否则取头衔首府所在势力的顶层头衔。
     找不到合适的人就移入「清空旧持有者」节。
  4. 朝鲜手补的 c_hdkr_* 条目及其行尾注释原样保留（只改日期与持有者）。
  5. GONE 名单里的人若仍持有任何头衔，报错退出。
用法：python tools/hd_528/gen_528_titles.py
"""
import os, re, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from geo import ROOT, load_titles, load_chars, alive, dk

DATE = '528.5.18'
D = (528, 5, 18)
BASE = os.path.join(HERE, 'base_531_titles.txt')
CHANGES = os.path.join(HERE, 'changes_528.txt')
OUT = os.path.join(ROOT, 'history', 'titles', 'zz_hd_528_titles.txt')
REPORT = os.path.join(HERE, 'gen_528_report.txt')
RANK = {'h': 5, 'e': 4, 'k': 3, 'd': 2, 'c': 1, 'b': 0}
NF_PREFIX = ('c_hd_nf_', 'c_hd184_nf_', 'c_WJ_nf_', 'c_nf_')
PRIMARY = {'hd_528_xiao_yan': 'e_jiangdong', '1415581': 'h_china'}   # 同级多头衔者的主头衔
LIEGE_MAP_531 = {'k_uuii_sili': 'h_china'}   # 531 世族主君里含义变了的头衔（尔朱天光的司隶 → 528 归天子）

LINE = re.compile(r'^(\S+) = \{ 531\.7\.1 = \{ (.*?) \} \}(.*)$')


def parse_fields(s):
    f = collections.OrderedDict()
    toks = s.split()
    i = 0
    while i + 2 < len(toks) + 1 and i < len(toks):
        if toks[i + 1] != '=':
            raise ValueError(s)
        f[toks[i]] = toks[i + 2]
        i += 3
    return f


def main():
    parent, tier, capital, landless = load_titles(ROOT + '/common/landed_titles')
    chars = load_chars(ROOT + '/history/characters')

    # ---- 读底稿 ----
    lines = []   # 每项: ('raw', text) 或 ('t', title, fields, tail)
    section = None
    sec_of = {}
    base_text = open(BASE, encoding='utf-8-sig').read().replace('\r\n', '\n')
    # 底稿里引用了 jpfill 生成器的 531 首领（c_izu 交西坂东首领），jpfill 已改出 528 段，这里跟着改名
    base_text = re.sub(r'\bhd_jpfill_531_', 'hd_jpfill_528_', base_text)
    for raw in base_text.split('\n'):
        m = LINE.match(raw)
        if m:
            t, flds, tail = m.group(1), parse_fields(m.group(2)), m.group(3)
            lines.append(['t', t, flds, tail, section])
            sec_of[t] = section
        else:
            if raw.startswith('########'):
                section = raw
            lines.append(['raw', raw])
    entry = {l[1]: l for l in lines if l[0] == 't'}

    # ---- 改动表 ----
    swaps, sets, gone = {}, [], []
    for raw in open(CHANGES, encoding='utf-8').read().split('\n'):
        s = raw.split('#', 1)[0].split()
        if not s:
            continue
        if s[0] == 'SWAP':
            swaps[s[1]] = s[2]
        elif s[0] == 'SET':
            sets.append((s[1], s[2], s[3], s[4] if len(s) > 4 else None))
        elif s[0] == 'GONE':
            gone.append(s[1])
        else:
            raise SystemExit('改动表无法识别: ' + raw)
    rep = []
    base_holder = {t: e[2].get('holder') for t, e in entry.items()}

    # 1. SWAP
    for e in entry.values():
        h = e[2].get('holder')
        if h in swaps:
            e[2]['holder'] = swaps[h]

    # 2. SET
    for t, h, lg, gov in sets:
        if t not in tier:
            raise SystemExit('头衔不存在: ' + t)
        if t not in entry:
            raise SystemExit('底稿没有此头衔（本生成器只改不增）: ' + t)
        e = entry[t]
        old = base_holder.get(t)
        old_now = e[2].get('holder')
        e[2]['holder'] = h
        e[2]['liege'] = lg
        if gov:
            e[2]['government'] = gov
        rep.append(f'SET {t}: {old} -> {h}  liege {lg}')
        if tier[t] == 'd':
            moved = []
            for c, ce in entry.items():
                if tier.get(c) == 'c' and not c.startswith(NF_PREFIX) and ce[2].get('liege') == t \
                        and ce[2].get('holder') in (old, old_now):
                    ce[2]['holder'] = h
                    moved.append(c)
            rep.append(f'    随郡换人的县 {len(moved)}: ' + ' '.join(sorted(moved)))

    # 县里残留的「已离任」人物：交给所在郡的新持有者
    for c, ce in entry.items():
        if tier.get(c) == 'c' and not c.startswith(NF_PREFIX) and ce[2].get('holder') in gone:
            d = ce[2].get('liege')
            if d in entry and tier.get(d) == 'd':
                rep.append(f'县 {c} 原由 {ce[2]["holder"]} 直领 -> 交郡 {d} 的持有者 {entry[d][2]["holder"]}')
                ce[2]['holder'] = entry[d][2]['holder']
                ce[2].pop('government', None)

    # 528 持有的有地头衔（世族头衔不算）
    held = collections.defaultdict(list)
    for t, e in entry.items():
        h = e[2].get('holder')
        if h and h != '0' and not t.startswith(NF_PREFIX):
            held[h].append(t)

    def top_title(h):
        if h in PRIMARY:
            return PRIMARY[h]
        ts = held.get(h)
        return max(ts, key=lambda x: (RANK[tier[x]], x)) if ts else None

    def realm_top(t):
        seen = 0
        while seen < 10:
            lg = entry[t][2].get('liege') if t in entry else None
            if not lg or lg == '0':
                return t
            t = lg
            seen += 1
        return t

    # 3. 世族头衔
    fam = collections.defaultdict(list)
    for cid, c in chars.items():
        k = c.get('dynasty_house') or c.get('dynasty')
        if k:
            fam[k].append(cid)
    to_clear = []
    for t, e in list(entry.items()):
        if not (e[4] or '').startswith('######## 世族头衔'):
            continue
        old = base_holder[t]
        oc = chars.get(old, {})
        key = oc.get('dynasty_house') or oc.get('dynasty')
        cands = [x for x in fam.get(key, []) if alive(chars, x, D) and not chars[x]['female']
                 and (D[0] - chars[x]['birth'][0]) - ((D[1], D[2]) < chars[x]['birth'][1:]) >= 16]
        cands.sort(key=lambda x: (chars[x]['birth'], x != old, x))   # 同岁时优先沿用 531 的持有者
        if not cands:
            to_clear.append(t)
            rep.append(f'世族 {t}: 本族（{key}）528 年无在世成年男子，移入清空节（531 为 {old}）')
            continue
        h = cands[0]
        tt = top_title(h)
        if tt:
            lg = tt
        elif h == old:
            lg = LIEGE_MAP_531.get(e[2].get('liege'), e[2].get('liege'))
        else:
            cap = capital.get(t)
            lg = realm_top(cap) if cap in entry else e[2].get('liege')
            cap_h = entry.get(lg, [None, None, {}])[2].get('holder')
            lg = top_title(cap_h) or lg
        e[2]['holder'] = h
        e[2]['liege'] = lg
        rep.append(f'世族 {t}: {old} -> {h}  liege {lg}' + ('' if h == old else '  （换人）'))
    for t in to_clear:
        entry[t][2] = collections.OrderedDict([('holder', '0')])

    # 5. GONE 检查
    bad = [(t, e[2]['holder']) for t, e in entry.items() if e[2].get('holder') in gone]
    if bad:
        raise SystemExit('GONE 名单里的人仍持有头衔: %r' % bad[:20])

    # ---- 输出 ----
    out = ['# 528 年剧本「河阴之变」头衔历史。由 tools/hd_528/gen_528_titles.py 生成，勿手改：改 tools/hd_528/changes_528.txt 后重跑。',
           '# 底稿是 531 剧本的头衔文件（tools/hd_528/base_531_titles.txt）；计划见 docs/528河阴剧本_计划.md 第 4、13 节。',
           '# 只写 528.5.18 一个日期，晚于 404、早于 617，前面各开局都读不到；617 的清空节负责收回。',
           '# 每个有持有者的头衔都显式写 holder 与 liege（独立写 0）；不写任何 de_jure_liege。末尾一节清空仍挂着旧持有者的头衔。']
    # 清空节要追加的头衔
    clear_lines = []
    started = False
    for l in lines:
        if l[0] == 'raw':
            if not started:
                if l[1].startswith('########'):
                    started = True
                else:
                    continue
            if l[1].startswith('######## 清空旧持有者'):
                out.append(l[1])
                for t in to_clear:
                    out.append(f'{t} = {{ {DATE} = {{ holder = 0 }} }}' + entry[t][3])
                continue
            out.append(l[1])
            continue
        t, f, tail = l[1], l[2], l[3]
        if t in to_clear:
            continue
        body = ' '.join(f'{k} = {v}' for k, v in f.items())
        out.append(f'{t} = {{ {DATE} = {{ {body} }} }}{tail}')
    while out and out[-1] == '':
        out.pop()
    text = '\n'.join(out) + '\n'
    if '531.7.1' in text:
        raise SystemExit('输出里还有 531.7.1')
    open(OUT, 'w', encoding='utf-8-sig', newline='\r\n').write(text)  # 与 531 原文件一致：BOM + CRLF
    open(REPORT, 'w', encoding='utf-8', newline='\n').write('\n'.join(rep) + '\n')
    print('written', OUT, len(entry), 'titles;', len(rep), 'report lines')


main()
