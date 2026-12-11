# -*- coding: utf-8 -*-
"""550 人物库直接修订（2026-12-09，550 始兴起兵剧本第一步；写法照 tools/hd_466/fix_chardb_466.py）。
清单与理由见 docs/550侯景之乱剧本_人物库修订清单.md 第一节。按人物块定点改，原值不符即停（assert）。
  1 于谨：删 han_115（integrated_s2 重复），留 1416120（OE，鲜卑，开局头衔用它）；han_115 的子女父亲改 1416120，
    00_sili 两处 killer = han_115 改 1416120
  2 苏绰、苏威：删 han_157（生年 517 错）、han_216（苏威重复，生年 547 错）；留 wugong_su_100 / wugong_su_102；
    wugong_su_102 父亲由 wugong_su_099（苏协）改为 wugong_su_100（苏绰），han_216 之子 han_304（苏夔）父亲改 wugong_su_102
  3 真兴王：删 korean_gim_97，留 1900234（开局头衔用它）；korean_gim_97 的两个儿子父亲改 1900234
  4 杨坚 hd_hi_yangjian 补 father = 247730（杨忠）；家族键 hongnong_yang 不动
  5 高欢直系（按父亲链）凡 dynasty = bohai_gao_dyn 的，改 dynasty_house = hd_s2_bohai_gao
  6 宇文泰直系（按父亲链）凡 dynasty = henan_yuwen_dyn 的，改 dynasty_house = beizhou_yuwen
用法：python -X utf8 tools/hd_550/fix_chardb_550.py [--write]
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
    # 连同块前紧挨的「# Source2: ...」注释行与块后的换行一起删
    pre = t.rfind('\n', 0, a - 1) + 1
    if a > 0 and t[pre:a].lstrip().startswith('# Source2:'):
        a = pre
    while b < len(t) and t[b] in '\r\n':
        b += 1
        if t[b - 1] == '\n':
            break
    put(f, t[:a] + t[b:])


def nl(f):
    return '\r\n' if '\r\n' in load(f)[:5000] else '\n'


log = []
ch = load_chars(ROOT + '/history/characters')


def kids(p):
    return sorted(k for k, c in ch.items() if c.get('father') == p)


def where(cid):
    return CD + ch[cid]['file']


# 1 于谨
for k in kids('han_115'):
    sub_in(where(k), k, 'father = han_115', 'father = 1416120')
    log.append('%s 父 han_115 -> 1416120' % k)
t = load(SILI)
assert t.count('killer = han_115') == 2
put(SILI, t.replace('killer = han_115', 'killer = 1416120'))
log.append('00_sili.txt 两处 killer = han_115 -> 1416120')
delete(S2, 'han_115'); log.append('删 han_115')

# 2 苏绰、苏威
assert kids('han_157') == ['han_216'] and kids('han_216') == ['han_304'], (kids('han_157'), kids('han_216'))
sub_in(S2, 'han_304', 'father = han_216', 'father = wugong_su_102'); log.append('han_304 父 han_216 -> wugong_su_102')
sub_in(OE, 'wugong_su_102', 'father = wugong_su_099', 'father = wugong_su_100'); log.append('wugong_su_102 父 wugong_su_099 -> wugong_su_100')
delete(S2, 'han_216'); log.append('删 han_216')
delete(S2, 'han_157'); log.append('删 han_157')

# 3 真兴王
for k in kids('korean_gim_97'):
    sub_in(where(k), k, 'father = korean_gim_97', 'father = 1900234')
    log.append('%s 父 korean_gim_97 -> 1900234' % k)
delete(OE, 'korean_gim_97'); log.append('删 korean_gim_97')

# 4 杨坚补父
a, b = span(load(HI), 'hd_hi_yangjian')
assert 'father' not in load(HI)[a:b]
sub_in(HI, 'hd_hi_yangjian', '\tdynasty_house = hongnong_yang' + nl(HI),
       '\tdynasty_house = hongnong_yang' + nl(HI) + '\tfather = 247730 # 杨忠（2026-12-09 550 剧本补）' + nl(HI))
log.append('hd_hi_yangjian + father = 247730')


# 5、6 直系改家族
def desc(root):
    out, st = [], [root]
    while st:
        p = st.pop()
        for k in kids(p):
            out.append(k); st.append(k)
    return sorted(out)


moved = {}
for root, dyn, house in (('hd_hi_gaohuan', 'bohai_gao_dyn', 'hd_s2_bohai_gao'), ('han_135', 'henan_yuwen_dyn', 'beizhou_yuwen')):
    n = 0
    for k in desc(root):
        c = ch[k]
        if c.get('dynasty_house') == house:
            continue
        assert c.get('dynasty') == dyn and not c.get('dynasty_house'), (k, c.get('dynasty'), c.get('dynasty_house'))
        sub_in(where(k), k, r'(?m)^(\s*)dynasty\s*=\s*%s\b' % dyn, r'\1dynasty_house = %s' % house, regex=True)
        moved.setdefault(root, []).append(k); n += 1
    log.append('%s 直系 %d 人 %s -> 家族 %s' % (root, n, dyn, house))

print('\n'.join(log))
for r, l in moved.items():
    print(r, ' '.join(l))
if WRITE:
    for f, (bom, s) in files.items():
        open(os.path.join(ROOT, f), 'wb').write((b'\xef\xbb\xbf' if bom else b'') + s.encode('utf-8'))
    print('已写入', list(files))
