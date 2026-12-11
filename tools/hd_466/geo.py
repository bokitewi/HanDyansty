# -*- coding: utf-8 -*-
"""528 剧本工具共用：读头衔定义、中文名、头衔历史、人物。"""
import os, re, sys, glob, collections
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'hd190'))
import pdx

TIER_RANK = {'h': 5, 'e': 4, 'k': 3, 'd': 2, 'c': 1, 'b': 0}


def dk(s):
    m = re.match(r'^(-?\d+)\.(\d+)\.(\d+)$', s or '')
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def load_titles(lt_dir):
    parent, tier, capital, landless, cprov = {}, {}, {}, set(), {}
    def walk(items, par):
        for k, o, v in items:
            if not isinstance(v, list):
                if k == 'capital' and par:
                    capital[par] = v
                if k == 'landless' and v == 'yes' and par:
                    landless.add(par)
                if k == 'province' and par and par.startswith('b_'):
                    pass
                continue
            if k and re.match(r'^[hekdcb]_', k):
                tier[k] = k[0]
                if par:
                    parent.setdefault(k, par)
                walk(v, k)
            else:
                walk(v, par)
    for f in sorted(glob.glob(lt_dir + '/*.txt')):
        walk(pdx.load(f), None)
    return parent, tier, capital, landless


def load_zh(root=ROOT):
    zh = {}
    for f in glob.glob(root + '/localization/simp_chinese/**/*.yml', recursive=True) + glob.glob(root + '/localization/replace/simp_chinese/**/*.yml', recursive=True):
        for line in open(f, encoding='utf-8-sig', errors='replace'):
            m = re.match(r'^\s*([hekdcb]_[\w]+):\d*\s*"([^"]*)"', line)
            if m:
                zh.setdefault(m.group(1), m.group(2))
    return zh


def load_hist(titles_dir, skip=()):
    hist = collections.defaultdict(lambda: collections.defaultdict(list))
    seq = 0
    for f in sorted(glob.glob(titles_dir + '/*.txt')):
        if os.path.basename(f) in skip:
            continue
        for k, o, v in pdx.load(f):
            if not (k and isinstance(v, list)):
                continue
            for dkey, do, dv in v:
                d = dk(dkey)
                if d is None or not isinstance(dv, list):
                    continue
                for ek, eo, ev in dv:
                    if ek in ('holder', 'liege', 'government') and not isinstance(ev, list):
                        seq += 1
                        hist[k][ek].append((d, seq, ev))
    return hist


def val(hist, t, field, cut):
    best = None
    for e in hist.get(t, {}).get(field, ()):
        if e[0] <= cut and (best is None or (e[0], e[1]) > (best[0], best[1])):
            best = e
    return best[2] if best else None


def load_chars(chars_dir):
    chars = {}
    for f in sorted(glob.glob(chars_dir + '/*.txt')):
        base = os.path.basename(f)
        for k, o, v in pdx.load(f):
            if not (k and isinstance(v, list)):
                continue
            c = {'file': base, 'female': False}
            births, deaths = [], []
            for ek, eo, ev in v:
                if isinstance(ev, list):
                    if dk(ek):
                        for bk, bo, bv in ev:
                            if bk == 'birth':
                                births.append(dk(ek))
                            elif bk == 'death':
                                deaths.append(dk(ek))
                    continue
                ev = ev.strip('"')
                if ek in ('dynasty', 'dynasty_house', 'culture', 'name', 'father'):
                    c[ek] = ev
                if ek == 'female' and ev == 'yes':
                    c['female'] = True
            if births:
                c['birth'] = min(births)
            if deaths:
                c['death'] = min(deaths)
            chars[k] = c
    return chars


def alive(chars, cid, d):
    c = chars.get(cid)
    if not c or 'birth' not in c or c['birth'] > d:
        return False
    return not ('death' in c and c['death'] <= d)
