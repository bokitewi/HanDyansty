# -*- coding: utf-8 -*-
"""580 杨坚辅政剧本人物文件生成器（2026-12-09，由 tools/hd_466/gen_466_chars.py 改造）。

输入：
  tools/hd_580/hist_chars_580.txt        8 个史实新人物（手写，逐条注明依据），原样放在输出文件前半
  history/titles/zz_hd_580_titles.txt    取全部 hd_580_gov_* / hd_580_chief_* 持有者
  history/characters/*.txt               照抄同郡 528 虚构人物的文化、礼制；名字从同文化的虚构人物名字池里取
输出：
  history/characters/zz_hd_580_characters.txt

虚构人物规则（docs/580三方之乱剧本_计划.md 3.3）：生于 550.3.1–564.6.1（550.2.2 以后、580.6.23 已满 16 岁；按儒略日均匀取），
卒于 590–616（617.6.23 以前），不漏进 550 与 617。文化、礼制优先照抄 hd_528_<同名>，其次本郡首府县省份，再次 528 底稿里该郡持有者；
宁州爨氏首领挂 jianning_cuan_dyn（照 528 的爨瓒）。种子只看人物 ID，重跑结果不变。
用法：python -I -X utf8 tools/hd_580/gen_580_chars.py
"""
import os, re, sys, glob, hashlib, collections
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'history', 'characters', 'zz_hd_580_characters.txt')
HIST = os.path.join(HERE, 'hist_chars_580.txt')
TITLES = os.path.join(ROOT, 'history', 'titles', 'zz_hd_580_titles.txt')
BASE528 = os.path.join(HERE, 'base_528_titles.txt')
POOL_RE = re.compile(r'^hd_(nbc404|nbc346|370|304|528|466)_(gov|chief)_\w+$')
DYN_OVERRIDE = {'hd_580_chief_jianning': 'jianning_cuan_dyn'}   # 宁州爨氏（照 528 的爨瓒 hd_528_cuan_zan）


def jdn(y, m, d):
    a = (14 - m) // 12; y2 = y + 4800 - a; m2 = m + 12 * a - 3
    return d + (153 * m2 + 2) // 5 + 365 * y2 + y2 // 4 - 32083


def jcal(j):
    c = j + 32082; d = (4 * c + 3) // 1461; e = c - 1461 * d // 4; m = (5 * e + 2) // 153
    return d - 4800 + m // 10, m + 3 - 12 * (m // 10), e - (153 * m + 2) // 5 + 1


def h(s, k=0):
    return int(hashlib.md5(f'{s}#{k}'.encode('utf-8')).hexdigest(), 16)


def blocks():
    res = {}
    for f in sorted(glob.glob(ROOT + '/history/characters/*.txt')):
        if os.path.basename(f) == os.path.basename(OUT):
            continue
        txt = open(f, encoding='utf-8-sig', errors='replace').read()
        for m in re.finditer(r'^(\w+) = \{\n(.*?)\n\}', txt, re.M | re.S):
            body = m.group(2)
            d = {}
            for k in ('name', 'culture', 'rite', 'religion'):
                mm = re.search(r'^\s*' + k + r'\s*=\s*"?([\w.]+)"?', body, re.M)
                if mm:
                    d[k] = mm.group(1)
            res[m.group(1)] = d
    return res


def main():
    sys.path.insert(0, HERE)
    from geo import load_zh
    zh = load_zh()
    chars = blocks()
    sys.path.insert(0, HERE)
    from geo import load_titles
    parent, _tier, capital, _ll = load_titles(ROOT + '/common/landed_titles')
    import pdx
    cprov = {}
    def walk(items, cur):
        for k, o, v in items:
            if not isinstance(v, list):
                if k == 'province' and cur and v.isdigit():
                    cprov.setdefault(cur, v)
                continue
            walk(v, k if (k and k.startswith('c_')) else cur)
    for f in sorted(glob.glob(ROOT + '/common/landed_titles/*.txt')):
        walk(pdx.load(f), None)
    pcul = {}
    for f in sorted(glob.glob(ROOT + '/history/provinces/*.txt')):
        txt = re.sub(r'#[^\n]*', '', open(f, encoding='utf-8-sig', errors='replace').read())
        for m in re.finditer(r'^(\d+)\s*=\s*\{(.*?)^\}', txt, re.M | re.S):
            cu = re.search(r'\bculture\s*=\s*(\w+)', m.group(2))
            ri = re.search(r'\b(?:rite|religion)\s*=\s*(\w+)', m.group(2))
            if cu and ri:
                pcul[m.group(1)] = {'culture': cu.group(1), 'rite': ri.group(1)}
    # 底稿里各郡的持有者
    base_holder = {}
    for p in (BASE528,):
        for line in open(p, encoding='utf-8-sig'):
            m = re.match(r'^(d_\w+) = \{ [\d.]+ = \{ holder = (\S+)', line)
            if m and m.group(2) != '0':
                base_holder.setdefault(m.group(1), []).append(m.group(2))
    ids = sorted(set(re.findall(r'holder = (hd_580_(?:gov|chief)_\w+)', open(TITLES, encoding='utf-8-sig').read())))
    pool = collections.defaultdict(list)
    for cid, d in chars.items():
        if POOL_RE.match(cid) and d.get('culture') and d.get('name'):
            pool[d['culture']].append(d['name'])
    for k in pool:
        pool[k] = sorted(set(pool[k]))
    out = [open(HIST, encoding='utf-8').read().rstrip('\n'), '',
           '# ======== 虚构郡守、首领（tools/hd_580/gen_580_chars.py 生成，勿手改） ========',
           '# 生于 550.3.1–564.6.1、卒于 590–616：只在 580 开局在世（已成年），不漏进 550（550.2.2）与 617（617.6.23）。',
           '']
    src_rep = collections.Counter()
    used = collections.defaultdict(set)
    for cid in ids:
        m = re.match(r'^hd_580_(gov|chief)_(\w+)$', cid)
        kind, key = m.group(1), m.group(2)
        src = None
        for cand in (f'hd_528_{kind}_{key}', f'hd_528_gov_{key}', f'hd_528_chief_{key}'):
            if cand in chars and chars[cand].get('culture'):
                src = cand
                break
        if not src:
            # 本郡首府县县治省份的文化、礼制（history/provinces）
            cap = capital.get('d_' + key)
            pv = cprov.get(cap)
            if pv in pcul:
                src = 'prov:%s' % pv
                chars[src] = dict(pcul[pv], name=None)
        if not src:
            for hh in base_holder.get('d_' + key, []):
                if hh in chars and chars[hh].get('culture'):
                    src = hh
                    break
        if not src:
            raise SystemExit('找不到文化来源: ' + cid)
        src_rep['同郡虚构人物' if src.endswith('_' + key) else '首府省份' if src.startswith('prov:') else '其他'] += 1
        c = chars[src]
        cul = c['culture']
        rite = c.get('rite') or c.get('religion')
        names = pool.get(cul) or ([c['name']] if c.get('name') else pool['han'])   # 无同文化名字池（如滇）时取汉名池
        nm = names[h(cid) % len(names)]
        k = 1
        while nm in used[cul] and k < 50 and len(names) > len(used[cul]):
            nm = names[h(cid, k) % len(names)]
            k += 1
        used[cul].add(nm)
        j0, j1 = jdn(550, 3, 1), jdn(564, 6, 1)
        by, bm, bd = jcal(j0 + h(cid, 101) % (j1 - j0 + 1))
        dy = 590 + h(cid, 104) % 27
        dm, dd = 1 + h(cid, 105) % 12, 1 + h(cid, 106) % 28
        label = zh.get('d_' + key, key)
        how = f'照本郡首府省份 {src[5:]}' if src.startswith('prov:') else f'照 {src}'
        out.append(f'# {label}{"首领" if kind == "chief" else "郡守"}（虚构；文化、礼制{how}）')
        out.append(f'{cid} = {{')
        out.append(f'\tname = "{nm}"')
        if cid in DYN_OVERRIDE:
            out.append(f'\tdynasty = {DYN_OVERRIDE[cid]}')
        out.append(f'\tculture = {cul}')
        out.append(f'\trite = {rite}')
        out.append(f'\t{by}.{bm}.{bd} = {{ birth = yes }}')
        out.append(f'\t{dy}.{dm}.{dd} = {{ death = yes }}')
        out.append('}')
        out.append('')
    open(OUT, 'w', encoding='utf-8-sig', newline='\n').write('\n'.join(out).rstrip('\n') + '\n')
    print('written', OUT, len(ids), 'fictional;', dict(src_rep))


main()
