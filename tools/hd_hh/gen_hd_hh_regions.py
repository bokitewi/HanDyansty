# -*- coding: utf-8 -*-
"""黄河局势：生成 map_data/geographical_regions/hd_hh_regions.txt。

用法（在 mod 根目录）：python tools/hd_hh/gen_hd_hh_regions.py
- hd_hh_area_region：黄泛区（三段并集，引用三段区域）
- hd_hh_flood_north/mid/south：各段与沿河县（yellow_river_region）的交集，灾难相在此生成洪水
- yellow_loess_midstream：中游黄土高原 8 郡（谭其骧假说）
改了三段区域、yellow_river_region 或郡县归属后重跑。设计见 docs/黄河局势_设计.md。
"""
import glob
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'map_data', 'geographical_regions', 'hd_hh_regions.txt')
SEGMENTS = ['yellow_influence_north', 'yellow_influence_mid', 'yellow_influence_south']
MIDSTREAM = ['d_shangjun', 'd_shangjun_sili', 'd_xihe', 'd_xihe_sili', 'd_beidi', 'd_beidi_bingzhou',
             'd_anding', 'd_shuofang']


def strip_comments(t):
    return re.sub(r'#[^\n]*', '', t)


def duchy_counties():
    d2c = {}
    for f in glob.glob(os.path.join(ROOT, 'common', 'landed_titles', '*.txt')):
        t = strip_comments(open(f, encoding='utf-8-sig', errors='ignore').read())
        stack = []
        for m in re.finditer(r'([A-Za-z0-9_]+)\s*=\s*\{|\{|\}', t):
            if m.group(0) == '}':
                if stack:
                    stack.pop()
                continue
            stack.append(m.group(1))
            if m.group(1) and m.group(1).startswith('c_'):
                ds = [x for x in stack[:-1] if x and x.startswith('d_')]
                if ds:
                    d2c.setdefault(ds[-1], set()).add(m.group(1))
    return d2c


def regions(names):
    out = {}
    for f in glob.glob(os.path.join(ROOT, 'map_data', 'geographical_regions', '*.txt')):
        if os.path.abspath(f) == OUT:
            continue
        t = strip_comments(open(f, encoding='utf-8-sig', errors='ignore').read())
        for m in re.finditer(r'^(\w+)\s*=\s*\{', t, re.M):
            if m.group(1) not in names:
                continue
            i = m.end()
            dep = 1
            j = i
            while dep:
                if t[j] == '{':
                    dep += 1
                elif t[j] == '}':
                    dep -= 1
                j += 1
            body = t[i:j - 1]
            ds = re.search(r'duchies\s*=\s*\{([^}]*)\}', body)
            cs = re.search(r'counties\s*=\s*\{([^}]*)\}', body)
            out[m.group(1)] = (ds.group(1).split() if ds else [], cs.group(1).split() if cs else [])
    return out


def main():
    d2c = duchy_counties()
    regs = regions(set(SEGMENTS + ['yellow_river_region']))
    missing = [n for n in SEGMENTS + ['yellow_river_region'] if n not in regs]
    if missing:
        raise SystemExit('缺少区域：%s' % missing)

    def expand(name):
        dl, cl = regs[name]
        s = set(cl)
        for d in dl:
            if d not in d2c:
                raise SystemExit('%s 引用了未知郡 %s' % (name, d))
            s |= d2c[d]
        return s

    river = expand('yellow_river_region')
    seg = {n: expand(n) for n in SEGMENTS}
    union = set().union(*seg.values())
    outside = sorted(river - union)
    if outside:
        print('警告：以下沿河县不在任何一段黄泛区：', outside)
    for d in MIDSTREAM:
        if d not in d2c:
            raise SystemExit('中游郡不存在：%s' % d)

    def key(c):
        return int(re.sub(r'\D', '', c) or 0)

    lines = ['# 生成器产物：tools/hd_hh/gen_hd_hh_regions.py，勿手改。黄河局势设计见 docs/黄河局势_设计.md', '']
    # 三段原版区域互有重叠县，直接引用 regions 会报 multiple entries for the province，故展开成去重县表
    lines.append('# 黄泛区：%s 三段并集（%d 县，已去重）' % (' '.join(SEGMENTS), len(union)))
    lines.append('hd_hh_area_region = {')
    lines.append('\tcounties = { %s }' % ' '.join(sorted(union, key=key)))
    lines.append('}')
    lines.append('')
    for n, tag in zip(SEGMENTS, ['north', 'mid', 'south']):
        cs = sorted(river & seg[n], key=key)
        lines.append('# %s 与沿河县的交集（%d 县）：灾难相在此生成洪水' % (n, len(cs)))
        lines.append('hd_hh_flood_%s = {' % tag)
        lines.append('\tcounties = { %s }' % ' '.join(cs))
        lines.append('}')
        lines.append('')
    mid_cnt = sum(len(d2c[d]) for d in MIDSTREAM)
    lines.append('# 中游黄土高原（谭其骧假说，%d 县）' % mid_cnt)
    lines.append('yellow_loess_midstream = {')
    lines.append('\tduchies = { %s }' % ' '.join(MIDSTREAM))
    lines.append('}')
    lines.append('')
    open(OUT, 'w', encoding='utf-8-sig', newline='\n').write('\n'.join(lines))
    print('写入', OUT)
    for n in SEGMENTS:
        print(n, len(seg[n]), '县；沿河', len(river & seg[n]))
    print('黄泛区并集', len(union), '沿河县', len(river), '中游', mid_cnt)


if __name__ == '__main__':
    main()
