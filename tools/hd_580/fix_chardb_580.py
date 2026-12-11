# -*- coding: utf-8 -*-
"""580 人物库直接修订（2026-12-09，580 杨坚辅政剧本第一步；写法照 tools/hd_550/fix_chardb_550.py）。
清单与理由见 docs/580三方之乱剧本_人物库修订清单.md。按人物块定点改，原值不符即停（assert）。
  1 韦孝宽 han_141 卒 580.1.1 -> 580.12.17（大象二年十一月丁未）
  2 杨广 imperial_sui_2 生 566 -> 569；杨秀 247751 生 567 -> 573；连带杨楷 hongnong_yang_448 生 585 -> 587
  3 于义 1416227 519–568 -> 534–583
  4 杨坚 hd_hi_yangjian 及其父系后裔统一到 dynasty = sui_imperial_yang（杨忠与旁支不动）
用法：python -X utf8 tools/hd_580/fix_chardb_580.py [--write]
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import ROOT, load_chars

WRITE = '--write' in sys.argv
CD = 'history/characters/'
OE, S2, SILI, HI = CD + 'zz_hd_oe_characters.txt', CD + 'zz_hd_integrated_s2_characters.txt', CD + '00_sili.txt', CD + 'zz_hd_hi_added_characters.txt'
files = {}


def load(f):
    if f not in files:
        raw = open(os.path.join(ROOT, f), 'rb').read()
        files[f] = [raw.startswith(b'\xef\xbb\xbf'), raw.decode('utf-8-sig')]
    return files[f][1]


def put(f, t):
    files[f][1] = t


def span(t, cid):
    ms = list(re.finditer(r'(?m)^%s\s*=\s*\{' % re.escape(cid), t))
    assert len(ms) == 1, (cid, len(ms))
    m = ms[0]
    j = m.end(); d = 1
    while d:
        d += (t[j] == '{') - (t[j] == '}'); j += 1
    return m.start(), j


def sub_in(f, cid, old, new, regex=False):
    t = load(f)
    a, b = span(t, cid)
    body = t[a:b]
    if regex:
        n = len(re.findall(old, body))
        assert n == 1, (cid, old, n)
        body2 = re.sub(old, new, body)
    else:
        assert body.count(old) == 1, (cid, old, body.count(old))
        body2 = body.replace(old, new)
    put(f, t[:a] + body2 + t[b:])


def delete(f, cid):
    t = load(f)
    a, b = span(t, cid)
    put(f, t[:a] + t[b:])


def nl(f):
    return '\r\n' if '\r\n' in load(f)[:5000] else '\n'


log = []
ch = load_chars(ROOT + '/history/characters')


def kids(p):
    return sorted(k for k, c in ch.items() if c.get('father') == p)


def where(cid):
    return CD + ch[cid]['file']


def desc(root):
    out, st = [], [root]
    while st:
        p = st.pop()
        for k in kids(p):
            out.append(k); st.append(k)
    return sorted(out)


# 1 韦孝宽卒日：《周书·静帝纪》大象二年十一月「丁未，上柱国、郧国公韦孝宽薨」；十月癸丑朔（校勘记），十一月癸未朔前后，丁未 = 580.12.17
sub_in(where('han_141'), 'han_141', '\t580.1.1 = { death = yes }', '\t580.12.17 = { death = yes } # 大象二年十一月丁未（周书·静帝纪；2026-12-09 580 剧本改，原 580.1.1）')
log.append('han_141 韦孝宽 卒 580.1.1 -> 580.12.17')

# 2 杨广 566 -> 569（大业十四年崩，年五十）；杨秀 567 -> 573（隋书·庶人秀传，开皇元年立为越王时年方八九，取 573）
sub_in(where('imperial_sui_2'), 'imperial_sui_2', '\t566.1.1 = { birth = yes }', '\t569.1.1 = { birth = yes } # 2026-12-09 580 剧本改，原 566（隋书·炀帝纪：崩年五十）')
log.append('imperial_sui_2 杨广 生 566 -> 569')
sub_in(where('247751'), '247751', '\t567.1.1 = { birth = yes }', '\t573.1.1 = { birth = yes } # 2026-12-09 580 剧本改，原 567（杨勇 568 年生，杨秀为第四子）')
log.append('247751 杨秀 生 567 -> 573')
# 2a 连带：杨秀之子杨楷生 585 时父亲只有 12 岁（父母须 >=13），挪到 587
sub_in(where('hongnong_yang_448'), 'hongnong_yang_448', '\t585.1.1 = { birth = yes }', '\t587.1.1 = { birth = yes } # 2026-12-09 580 剧本连带改，原 585（父杨秀生年改 573）')
log.append('hongnong_yang_448 杨楷 生 585 -> 587（连带）')

# 3 于义：隋书卷三十九，开皇三年卒，年五十 -> 534–583
sub_in(where('1416227'), '1416227', '\t519.1.1 = { birth = yes }', '\t534.1.1 = { birth = yes } # 2026-12-09 580 剧本改，原 519（隋书·于义传：开皇三年卒，年五十）')
sub_in(where('1416227'), '1416227', '\t568.1.1 = { death = yes }', '\t583.1.1 = { death = yes } # 2026-12-09 580 剧本改，原 568')
log.append('1416227 于义 519–568 -> 534–583')

# 4 杨坚及其父系后裔统一到 sui_imperial_yang（617 剧本杨广所用；王朝定义 common/dynasties/05_tgp_dynasties.txt，无 house）
sub_in(where('hd_hi_yangjian'), 'hd_hi_yangjian', '\tdynasty_house = hongnong_yang' + nl(where('hd_hi_yangjian')),
       '\tdynasty = sui_imperial_yang # 2026-12-09 580 剧本改，原 dynasty_house = hongnong_yang' + nl(where('hd_hi_yangjian')))
moved = ['hd_hi_yangjian']
for k in desc('hd_hi_yangjian'):
    c = ch[k]
    if c.get('dynasty') == 'sui_imperial_yang':
        continue
    assert c.get('dynasty') == 'hongnong_yang_dyn' and not c.get('dynasty_house'), (k, c)
    sub_in(where(k), k, r'(?m)^(\s*)dynasty\s*=\s*hongnong_yang_dyn\b', r'\1dynasty = sui_imperial_yang', regex=True)
    moved.append(k)
log.append('杨坚父系 %d 人改 sui_imperial_yang: %s' % (len(moved), ' '.join(moved)))

print('\n'.join(log))
if WRITE:
    for f, (bom, s) in files.items():
        open(os.path.join(ROOT, f), 'wb').write((b'\xef\xbb\xbf' if bom else b'') + s.encode('utf-8'))
    print('已写入', list(files))
