# 466 人物库直接修订（docs/466义嘉剧本_人物库修订清单.md 第一节）。按人物块定点改，原值不符即停。
# 用法：python -I -X utf8 tools/hd_466/fix_chardb_466.py [--write]
import re, sys

WRITE = '--write' in sys.argv
OE = 'history/characters/zz_hd_oe_characters.txt'
EA = 'history/characters/east_asian_han_born_after_200.txt'


def load(f):
    raw = open(f, 'rb').read()
    return raw.startswith(b'\xef\xbb\xbf'), raw.decode('utf-8-sig')


def span(t, cid):
    m = re.search(r'(?m)^%s\s*=\s*\{' % re.escape(cid), t)
    assert m, cid
    j = m.end(); d = 1
    while d:
        d += (t[j] == '{') - (t[j] == '}'); j += 1
    return m.start(), j


def sub_in(t, cid, old, new):
    a, b = span(t, cid)
    body = t[a:b]
    assert body.count(old) == 1, (cid, old, body.count(old))
    return t[:a] + body.replace(old, new) + t[b:]


def delete(t, cid):
    a, b = span(t, cid)
    # 连同块后的换行一起删
    while b < len(t) and t[b] in '\r\n':
        b += 1
        if t[b - 1] == '\n':
            break
    return t[:a] + t[b:]


log = []
bom, t = load(OE)
# 1. 王僧朗诸子错挂乐浪王超（OE 导入按同名并人所致）：父亲改回 langya_wang_175（王超字僧朗）
for cid in ('oe_langya_wang_078', 'oe_langya_wang_080', 'oe_langya_wang_102', 'oe_langya_wang_107'):
    t = sub_in(t, cid, 'father = lelang_wang_004', 'father = langya_wang_175')
    log.append('%s father lelang_wang_004 -> langya_wang_175' % cid)
t = sub_in(t, 'oe_chenjun_xie_060', 'add_spouse = lelang_wang_004', 'add_spouse = langya_wang_175')
log.append('oe_chenjun_xie_060 add_spouse lelang_wang_004 -> langya_wang_175')
# 2. 拓跋濬补父亲拓跋晃
a, b = span(t, '1415013')
assert 'father' not in t[a:b]
nl = '\r\n' if '\r\n' in t[:5000] else '\n'
t = sub_in(t, '1415013', '\tdynasty = 1029300' + nl, '\tdynasty = 1029300' + nl + '\tfather = 1415012' + nl)
log.append('1415013 + father = 1415012')
# 3. 新罗重复：删 korean_gim_150（=1900222 慈悲）、korean_gim_151（=1900226 炤知）
for cid in ('korean_gim_151', 'korean_gim_150'):
    t = delete(t, cid)
    log.append('删 %s' % cid)
assert not re.search(r'\bkorean_gim_15[01]\b', t)
out = [(OE, bom, t)]

bom2, t2 = load(EA)
# 4. 冯熙：改入长乐冯氏，补父冯朗
t2 = sub_in(t2, 'feng_xi_2', 'dynasty_house="uuii_book_house_5e8bbe19911d"',
            'dynasty_house = house_changle_feng' + ('\r\n' if '\r\n' in t2[:5000] else '\n') + '\tfather = beiyan_0013')
log.append('feng_xi_2 house -> house_changle_feng, + father = beiyan_0013')
out.append((EA, bom2, t2))

print('\n'.join(log))
if WRITE:
    for f, b, s in out:
        open(f, 'wb').write((b'\xef\xbb\xbf' if b else b'') + s.encode('utf-8'))
    print('已写入')
