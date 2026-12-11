# -*- coding: utf-8 -*-
"""550 始兴起兵剧本头衔静态校验（2026-12-09，由 tools/hd_466/validate_466.py 改造）。不启动游戏，只按文件实算。

用法：python -X utf8 tools/hd_550/validate_550.py [--no-replay]（要 numpy、PIL，不能加 -I）
输出：tools/hd_550/validate_550_report.md

一、开局日 550.2.2（读 history/titles 全部文件，按文件名序、文件内先后取各头衔当日的 holder / liege / government）：
  1. 每个头衔的持有者已在 history/characters 定义，且当日在世（已出生、未死亡）
  2. liege 指向的头衔当日有持有者
  3. 同一持有者的各头衔，主君（liege 头衔的持有者，指向自己的不算）一致
  4. 封臣头衔等级低于 liege 头衔
  5. 有地县（landed_titles 里带男爵领省份、非 landless）全部有持有者
  6. 顶层势力的连通块：省份按 provinces.png 逐像素相邻，排除海、河、湖、不可通行地块，加上 adjacencies.csv 的跨越；
     按县连通。每个顶层势力（沿 liege 链到 liege = 0 的持有者）取首府县所在块为主块，其余块逐个列出（飞地）。
二、重放比对：tools/hd_550/baseline_before/（改动前冻结的 history/titles、history/characters、common/landed_titles）
  与当前文件，分别重放其余 13 个开局日，所有头衔的 holder、liege、government 逐项比对。
  三、新人物：hd_550_ 史实人物列出生卒，标出 528 开局时是否在世；另列 550 开局在世而无地的 528 虚构郡守、首领。
  四、全库人物引用（father / mother / killer / 配偶 / 头衔持有者）指向未定义人物的，与改动前比对，只报新增。
  五、顶层势力（liege = 0）及县数；断言 h_china 持有者是萧纲且为顶层、侯景是其封臣；元善见、元宝炬为顶层。
"""
import os, re, sys, json, glob, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from geo import ROOT, load_titles, load_hist, load_chars, alive, val, load_zh, dk
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
D = (550, 2, 2)
OTHER = ['22.11.13', '89.1.30', '190.1.1', '218.1.1', '253.3.1', '263.9.20', '304.11.20',
         '346.12.10', '370.2.13', '404.3.24', '466.1.9', '528.5.18', '617.6.23']
RANK = {'h': 5, 'e': 4, 'k': 3, 'd': 2, 'c': 1, 'b': 0}
REPORT = os.path.join(HERE, 'validate_550_report.md')
BASE = os.path.join(HERE, 'baseline_before')


def county_provinces(lt_dir):
    import pdx
    cp = collections.defaultdict(list)

    def walk(items, cur):
        for k, o, v in items:
            if not isinstance(v, list):
                if k == 'province' and cur and v.isdigit():
                    cp[cur].append(int(v))
                continue
            walk(v, k if (k and k.startswith('c_')) else cur)
    for f in sorted(glob.glob(lt_dir + '/*.txt')):
        walk(pdx.load(f), None)
    return cp


def ranges(key):
    s = set()
    for line in open(ROOT + '/map_data/default.map', encoding='utf-8-sig', errors='ignore'):
        m = re.match(r'^\s*(\w+)\s*=\s*(RANGE|LIST)\s*\{([^}]*)\}', line)
        if not m or m.group(1) not in key:
            continue
        nums = [int(x) for x in m.group(3).split() if x.lstrip('-').isdigit()]
        if m.group(2) == 'RANGE' and len(nums) == 2:
            s.update(range(nums[0], nums[1] + 1))
        else:
            s.update(nums)
    return s


def county_adjacency(cp):
    cache = os.path.join(HERE, '_adj550_cache.json')
    if os.path.exists(cache):
        return {k: set(v) for k, v in json.load(open(cache, encoding='utf-8')).items()}
    im = np.asarray(Image.open(ROOT + '/map_data/provinces.png').convert('RGB'))
    key = (im[:, :, 0].astype(np.uint32) << 16) | (im[:, :, 1].astype(np.uint32) << 8) | im[:, :, 2].astype(np.uint32)
    pairs = set()
    for a, b in ((key[:, :-1], key[:, 1:]), (key[:-1, :], key[1:, :])):
        m = a != b
        lo = np.minimum(a[m], b[m]).astype(np.uint64)
        hi = np.maximum(a[m], b[m]).astype(np.uint64)
        pairs.update(np.unique((lo << np.uint64(32)) | hi).tolist())
    color2id = {}
    for line in open(ROOT + '/map_data/definition.csv', encoding='utf-8-sig', errors='ignore'):
        p = line.strip().split(';')
        if len(p) >= 4 and p[0].isdigit():
            try:
                color2id[(int(p[1]) << 16) | (int(p[2]) << 8) | int(p[3])] = int(p[0])
            except ValueError:
                pass
    blocked = ranges({'sea_zones', 'river_provinces', 'lakes', 'impassable_mountains', 'impassable_seas'})
    p2c = {p: c for c, ps in cp.items() for p in ps}
    adj = collections.defaultdict(set)

    def link(a, b):
        ca, cb = p2c.get(a), p2c.get(b)
        if ca and cb and ca != cb and a not in blocked and b not in blocked:
            adj[ca].add(cb)
            adj[cb].add(ca)
    for code in pairs:
        a, b = color2id.get(code >> 32), color2id.get(code & 0xFFFFFFFF)
        if a is not None and b is not None:
            link(a, b)
    for line in open(ROOT + '/map_data/adjacencies.csv', encoding='utf-8-sig', errors='ignore'):
        p = line.split(';')
        if len(p) > 2 and p[0].strip().isdigit() and p[1].strip().isdigit():
            link(int(p[0]), int(p[1]))
    json.dump({k: sorted(v) for k, v in adj.items()}, open(cache, 'w', encoding='utf-8'))
    return adj


def state(hist, titles, date):
    st = {}
    for t in titles:
        h = val(hist, t, 'holder', date)
        if h is None:
            continue
        st[t] = (h, val(hist, t, 'liege', date), val(hist, t, 'government', date))
    return st


def main():
    out = ['# 550 始兴起兵剧本头衔静态校验报告', '', '由 tools/hd_550/validate_550.py 生成。未进游戏。', '']
    sub = lambda n: {'landed_titles': ROOT + '/common/landed_titles', 'titles': ROOT + '/history/titles', 'characters': ROOT + '/history/characters'}[n]
    parent, tier, capital, landless = load_titles(sub('landed_titles'))
    zh = load_zh()
    chars = load_chars(sub('characters'))
    hist = load_hist(sub('titles'))
    cp = county_provinces(ROOT + '/common/landed_titles')
    st = state(hist, tier, D)
    holder = {t: s[0] for t, s in st.items() if s[0] and s[0] != '0'}
    nm = lambda t: f'{t}（{zh.get(t, "")}）'

    errs = collections.defaultdict(list)
    for t, h in holder.items():
        if h not in chars:
            errs['1 持有者未定义'].append(f'{nm(t)} {h}')
        elif not alive(chars, h, D):
            errs['1 持有者开局日不在世'].append(f'{nm(t)} {h} 生{chars[h].get("birth")} 卒{chars[h].get("death")}')
    for t, h in holder.items():
        lg = st[t][1]
        if lg and lg != '0':
            if lg not in tier:
                errs['2 liege 头衔不存在'].append(f'{nm(t)} -> {lg}')
            elif lg not in holder:
                errs['2 liege 头衔无持有者'].append(f'{nm(t)} -> {nm(lg)}')
            elif RANK[tier[lg]] <= RANK[tier[t]]:
                errs['4 封臣头衔不低于主君头衔'].append(f'{nm(t)} -> {nm(lg)}')
    lords = collections.defaultdict(set)
    for t, h in holder.items():
        lg = st[t][1]
        lh = holder.get(lg) if lg and lg != '0' else None
        if lh != h:
            lords[h].add(lh)
    for h, s in lords.items():
        if len(s) > 1:
            ts = sorted(t for t in holder if holder[t] == h)
            errs['3 同一持有者主君不一致'].append(f'{h}: 主君 {sorted(map(str, s))}；头衔 ' + ' '.join(f'{t}->{st[t][1]}' for t in ts))
    landed_c = [c for c in cp if c in tier and c not in landless]
    for c in sorted(landed_c):
        if c not in holder:
            errs['5 有地县无持有者'].append(nm(c))
    out.append('## 一、开局日 550.2.2')
    out.append('')
    out.append(f'头衔有持有者 {len(holder)} 个；有地县 {len(landed_c)} 个。')
    for k in ['1 持有者未定义', '1 持有者开局日不在世', '2 liege 头衔不存在', '2 liege 头衔无持有者',
              '3 同一持有者主君不一致', '4 封臣头衔不低于主君头衔', '5 有地县无持有者']:
        v = errs.get(k, [])
        out.append(f'- 检查 {k}：{len(v)} 处')
        for x in v[:60]:
            out.append(f'  - {x}')
    out.append('')

    # 连通块
    adj = county_adjacency(cp)

    def top_of(t):
        seen = 0
        while seen < 12:
            lg = st.get(t, (None, None))[1]
            if not lg or lg == '0' or lg not in holder:
                return holder.get(t)
            t = lg
            seen += 1
        return holder.get(t)
    realm = collections.defaultdict(set)
    for c in landed_c:
        if c in holder:
            realm[top_of(c)].add(c)

    def comps(cs):
        cs = set(cs)
        seen, res = set(), []
        for c in sorted(cs):
            if c in seen:
                continue
            comp, q = {c}, [c]
            seen.add(c)
            while q:
                x = q.pop()
                for y in adj.get(x, ()):
                    if y in cs and y not in seen:
                        seen.add(y)
                        comp.add(y)
                        q.append(y)
            res.append(comp)
        return sorted(res, key=lambda z: (-len(z), sorted(z)[0]))

    def primary(h):
        ts = [t for t in holder if holder[t] == h]
        return max(ts, key=lambda x: (RANK[tier[x]], x in ('h_china', 'e_youyan', 'e_han', 'k_uuii_jingzhou', 'k_uuii_yizhou', 'k_uuii_jiaozhou', 'k_jiangzhou', 'k_xiangzhou', 'k_yingzhou', 'd_guiyang_guangzhou', 'd_qichun', 'd_wudou', 'k_uuii_ningzhou', 'k_otuken'), x)) if ts else None
    out.append('## 二、顶层势力连通块（飞地）')
    out.append('')
    out.append('主块 = 首府县所在块（无则取最大块）。下表只列有飞地的势力；每块列出所含郡与县数。')
    out.append('')
    n_realm = 0
    for top in sorted(realm, key=lambda h: -len(realm[h])):
        cs = realm[top]
        cc = comps(cs)
        if len(cc) <= 1:
            continue
        n_realm += 1
        pt = primary(top)
        cap = capital.get(pt)
        while cap and tier.get(cap) != 'c':
            cap = capital.get(cap)
        main = next((z for z in cc if cap in z), cc[0])
        out.append(f'- **{top}**（{nm(pt)}，{len(cs)} 县，{len(cc)} 块）主块 {len(main)} 县')
        for z in cc:
            if z is main:
                continue
            ds = collections.Counter(parent.get(c) for c in z)
            out.append(f'  - 飞地 {len(z)} 县：' + '、'.join(f'{zh.get(d, d)}{n}' for d, n in ds.most_common()) +
                       '（' + '、'.join(zh.get(c, c) for c in sorted(z)[:12]) + ('…' if len(z) > 12 else '') + '）')
    out.append(f'\n有飞地的顶层势力 {n_realm} 个。\n')

    # 重放比对
    if '--no-replay' not in sys.argv:
        out.append('## 三、其余 13 个开局重放比对（改动前 / 改动后）')
        out.append('')
        b_parent, b_tier, _, _ = load_titles(BASE + '/landed_titles')
        b_hist = load_hist(BASE + '/titles')
        ren = lambda s: s
        all_t = set(tier) | set(b_tier)
        total = 0
        for ds in OTHER:
            d = dk(ds)
            a = {t: tuple(ren(x) for x in v) for t, v in state(b_hist, all_t, d).items()}
            b = state(hist, all_t, d)
            norm = lambda v: v and tuple(None if x in (None,) else x for x in v)
            diffs = []
            for t in sorted(set(a) | set(b)):
                va, vb = a.get(t), b.get(t)
                # 没有任何条目与「holder = 0」等价，不算差异
                if (va is None or va[0] == '0') and (vb is None or vb[0] == '0'):
                    continue
                if va != vb:
                    diffs.append((t, va, vb))
            total += len(diffs)
            out.append(f'- {ds}：{len(diffs)} 处差异')
            for t, va, vb in diffs[:40]:
                out.append(f'  - {nm(t)} 前 {va} → 后 {vb}')
            if len(diffs) > 40:
                out.append(f'  - ……另 {len(diffs) - 40} 处')
        out.append(f'\n合计 {total} 处。\n')
    # 五、顶层势力
    out.append('## 五、顶层势力与县数')
    out.append('')
    tops = sorted(realm, key=lambda h: -len(realm[h]))
    for h in tops:
        if len(realm[h]) >= 3:
            out.append(f'- {h}（{nm(primary(h))}）：{len(realm[h])} 县')
    small = [h for h in tops if len(realm[h]) < 3]
    out.append(f'- 另有 {len(small)} 个 3 县以下的顶层势力')
    def lord_of(t):
        lg = st.get(t, (None, None))[1]
        return holder.get(lg) if lg and lg != '0' else None
    checks = [
        ('h_china 持有者是萧纲 hd_528_xiao_gang', holder.get('h_china') == 'hd_528_xiao_gang'),
        ('h_china 为顶层（liege = 0）', st.get('h_china', (None, '?'))[1] in ('0', None)),
        ('侯景 hou_jing 持扬州，其主君是萧纲', holder.get('k_uuii_yangzhou') == 'hou_jing' and lord_of('k_uuii_yangzhou') == 'hd_528_xiao_gang'),
        ('元善见持 e_youyan 且为顶层', holder.get('e_youyan') == 'hd_528_yuan_shanjian' and st['e_youyan'][1] in ('0', None)),
        ('高洋是元善见封臣', lord_of('k_uuii_bingzhou') == 'hd_528_yuan_shanjian' and holder.get('k_uuii_bingzhou') == 'hd_528_gao_yang'),
        ('元宝炬持 e_han 且为顶层', holder.get('e_han') == 'hd_528_yuan_baoju' and st['e_han'][1] in ('0', None)),
        ('宇文泰是元宝炬封臣', lord_of('k_yongzhou') == 'hd_528_yuan_baoju' and holder.get('k_yongzhou') == 'han_135'),
        ('萧詧独立据襄阳', holder.get('d_xiangyang') == '1402600' and st['d_xiangyang'][1] in ('0', None)),
        ('陈霸先独立持始兴、苍梧', holder.get('d_guiyang_guangzhou') == '1406821' and holder.get('d_cangwu') == '1406821' and st['d_guiyang_guangzhou'][1] in ('0', None)),
        ('土门持金山，为阿那瓌封臣', holder.get('d_gobi_altai') == 'hd_hi_tumen' and lord_of('d_gobi_altai') == 'a_na_gui'),
    ]
    for k, ok in checks:
        out.append(f'- 断言 {k}：{"通过" if ok else "失败"}')
    out.append('')
    # 三、新人物生卒
    out.append('## 六、新人物生卒')
    out.append('')
    hist_new = []
    for cid, c in chars.items():
        if not cid.startswith('hd_550_'):
            continue
        b, d = c.get('birth'), c.get('death')
        hist_new.append(f'{cid} 生{b} 卒{d}' + ('（528 开局在世）' if b and b <= (528, 5, 18) and (not d or d > (528, 5, 18)) else '')
                        + ('' if alive(chars, cid, D) else '（550 开局不在世！）'))
    out.append(f'史实新人物 {len(hist_new)} 人：')
    out += [f'  - {x}' for x in sorted(hist_new)]
    fict = [x for x in chars if re.match(r'^hd_528_(gov|chief)_', x)]
    held_set = set(holder.values())
    landless = sorted(x for x in fict if alive(chars, x, D) and x not in held_set)
    out.append(f'528 虚构郡守、首领 {len(fict)} 人，550 开局在世 {sum(1 for x in fict if alive(chars, x, D))} 人，其中无地 {len(landless)} 人：' + '、'.join(landless))
    out.append('')
    # 四、悬空引用
    def dangling(char_dir, title_dir):
        ids = set()
        refs = []
        for f in sorted(glob.glob(char_dir + '/*.txt')):
            txt = open(f, encoding='utf-8-sig', errors='replace').read()
            txt = re.sub(r'#[^\n]*', '', txt)
            for m in re.finditer(r'^(\S+)\s*=\s*\{', txt, re.M):
                ids.add(m.group(1))
            for m in re.finditer(r'\b(father|mother|killer|add_spouse|add_matrilineal_spouse|real_father)\s*=\s*([\w.]+)', txt):
                refs.append((os.path.basename(f), m.group(1), m.group(2)))
        for f in sorted(glob.glob(title_dir + '/*.txt')):
            txt = re.sub(r'#[^\n]*', '', open(f, encoding='utf-8-sig', errors='replace').read())
            for m in re.finditer(r'\bholder\s*=\s*([\w.]+)', txt):
                refs.append((os.path.basename(f), 'holder', m.group(1)))
        return set((a, b, c) for a, b, c in refs if c not in ids and c != '0' and not c.startswith('scope:'))
    now = dangling(ROOT + '/history/characters', ROOT + '/history/titles')
    before = dangling(BASE + '/characters', BASE + '/titles')
    newd = sorted(now - before)
    out.append('## 七、指向未定义人物的引用')
    out.append('')
    out.append(f'改动前 {len(before)} 处，改动后 {len(now)} 处，新增 {len(newd)} 处')
    out += [f'  - {a} {b} = {c}' for a, b, c in newd[:60]]
    out.append('')
    open(REPORT, 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
    print('\n'.join(l for l in out if not l.startswith('  - ')))


main()
