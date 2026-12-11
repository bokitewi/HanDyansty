# -*- coding: utf-8 -*-
"""于义两份同人合并（2026-12-09，580 剧本第一步追加；总控决定，照 550 于谨/苏绰去重先例）。
留 1416227（OE，于谨 1416120 一系，生卒已按隋书改为 534–583），删 han_182（integrated_s2，530–587 hypothetical）。
han_182 的特质 education_martial_3 迁到 1416227；其子 han_244、han_222、han_90039 父亲改 1416227。
han_182 无配偶、无头衔与脚本引用（hbirth 产物另行定点并回）。原值不符即停。
用法：python -X utf8 tools/hd_580/merge_yuyi_580.py [--write]"""
import re, sys
S2 = 'history/characters/zz_hd_integrated_s2_characters.txt'
OE = 'history/characters/zz_hd_oe_characters.txt'
def rd(p):
    raw = open(p, 'rb').read()
    return raw.decode('utf-8-sig'), raw.startswith(b'\xef\xbb\xbf'), b'\r\n' in raw
def wr(p, t, bom, crlf):
    t = t.replace('\r\n', '\n')
    if crlf: t = t.replace('\n', '\r\n')
    open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t.encode('utf-8'))
s2, b1, c1 = rd(S2); oe, b2, c2 = rd(OE)
nl = '\r\n' if c1 else '\n'
m = re.search(r'(?m)^han_182 = \{\r?\n.*?^\}\r?\n', s2, re.S)
assert m and 'father = 1416120' in m.group(0) and '530.1.1' in m.group(0), '原值不符'
s2 = s2[:m.start()] + s2[m.end():]
for kid in ('han_244', 'han_222', 'han_90039'):
    k = re.search(r'(?m)^' + kid + r' = \{.*?^\}', s2, re.S)
    assert k and k.group(0).count('father = han_182') == 1, kid
    s2 = s2[:k.start()] + k.group(0).replace('father = han_182', 'father = 1416227 # 2026-12-09 原 han_182（于义重复，已并入 1416227）') + s2[k.end():]
assert 'han_182' not in re.sub(r'#[^\n]*', '', s2)
nl2 = '\r\n' if c2 else '\n'
a = '\tfather = 1416120' + nl2 + '\ttrait = historical_character' + nl2 + '\t534.1.1'
blk = re.search(r'(?m)^1416227 = \{.*?^\}', oe, re.S)
assert blk and blk.group(0).count(a) == 1
nb = blk.group(0).replace(a, '\tfather = 1416120' + nl2 + '\ttrait = historical_character' + nl2 + '\ttrait = education_martial_3 # 2026-12-09 自 han_182 迁入' + nl2 + '\t534.1.1')
oe = oe[:blk.start()] + nb + oe[blk.end():]
print('删 han_182；改 3 子女父亲；1416227 加 education_martial_3')
if '--write' in sys.argv:
    wr(S2, s2, b1, c1); wr(OE, oe, b2, c2); print('已写入')
