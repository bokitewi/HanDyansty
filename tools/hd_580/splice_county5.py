# -*- coding: utf-8 -*-
"""县上限 5 生成器的定点并回（2026-12-09，580 杨坚辅政剧本第一步；由 tools/hd_550/splice_county5.py 改造）。

背景：tools/hd_county5/gen_county5.py 原样重跑时，各开局段都因基线漂移与现产物不一致（见 docs/528河阴剧本_计划.md 14.6），
直接覆盖会改到其余开局。所以用 HD_COUNTY5_OUT 输出到临时目录，只并回 580 段：
  history/titles/zzzzz_hd_county5_titles.txt
      在「550.2.3 撤销」节之后、「617.6.23 开局」节之前插入新输出的「580.6.23 开局」「580.6.24 撤销」两节；
      若旧文件已有 580 两节（重跑），整段换成新输出的。另核对新旧两份的 550 两节逐字相同（只报告）。
  history/characters/zz_hd_county5_fill_characters.txt
      删旧的 hd_fill_c5_s580_* 人物，加新输出里的 s580 人物；
      s550 县令：卒年上限从 617.6.22 变为 580.6.22，只改卒年行（新旧两份同 ID 的卒年不同才改），其余逐字不动。
其余各节、其余人物逐字不动。编码、换行符照旧文件。
用法：python -I -X utf8 tools/hd_580/splice_county5.py <HD_COUNTY5_OUT 目录> [--write]
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
NEW = sys.argv[1]
T = ROOT + '/history/titles/zzzzz_hd_county5_titles.txt'
C = ROOT + '/history/characters/zz_hd_county5_fill_characters.txt'
H580, H617 = '######## 580.6.23 开局 ########', '######## 617.6.23 开局 ########'
H550 = '######## 550.2.2 开局 ########'


def rd(p):
    raw = open(p, 'rb').read()
    bom = raw.startswith(b'\xef\xbb\xbf')
    t = raw.decode('utf-8-sig')
    return t.replace('\r\n', '\n'), ('\r\n' if b'\r\n' in raw else '\n'), bom


old_t, nl_t, bom_t = rd(T)
new_t, _, _ = rd(NEW + '/zzzzz_hd_county5_titles.txt')
j = old_t.index(H617)
i = old_t.index(H580) if H580 in old_t else j
a, b = new_t.index(H580), new_t.index(H617)
sec550_old = old_t[old_t.index(H550):i]
sec550_new = new_t[new_t.index(H550):a]
print('550 两节新旧逐字相同：', sec550_old == sec550_new)
out_t = old_t[:i] + new_t[a:b] + old_t[j:]
# 自检：580 段以外逐字不变
assert out_t.replace(new_t[a:b], '', 1) == old_t[:i] + old_t[j:]

old_c, nl_c, bom_c = rd(C)
new_c, _, _ = rd(NEW + '/zz_hd_county5_fill_characters.txt')
blk = re.compile(r'^(hd_fill_c5_(s\d+)_\w+) = \{\n.*?\n\}\n', re.S | re.M)
new_blocks = {m.group(1): m.group(0) for m in blk.finditer(new_c)}
removed = [m.group(1) for m in blk.finditer(old_c) if m.group(2) == 's580']
death_fix = []


def sub(m):
    cid, tag, body = m.group(1), m.group(2), m.group(0)
    if tag == 's580':
        return ''
    if tag == 's550' and cid in new_blocks:
        od = re.search(r'^\t([\d.]+) = \{ death = yes \}$', body, re.M)
        nd = re.search(r'^\t([\d.]+) = \{ death = yes \}$', new_blocks[cid], re.M)
        if od and nd and od.group(1) != nd.group(1):
            death_fix.append((cid, od.group(1), nd.group(1)))
            return body.replace(od.group(0), nd.group(0))
    return body


out_c = blk.sub(sub, old_c)
added = [b_ for cid, b_ in new_blocks.items() if cid.startswith('hd_fill_c5_s580_')]
if not out_c.endswith('\n'):
    out_c += '\n'
out_c += ''.join(added)
s550_old = sum(1 for m in blk.finditer(old_c) if m.group(2) == 's550')
s550_new = sum(1 for k in new_blocks if k.startswith('hd_fill_c5_s550_'))
print('titles: 旧 580 段', old_t[i:j].count('\n'), '行 -> 新 580 段', new_t[a:b].count('\n'), '行')
print('chars: 删旧 s580', len(removed), '人，加 s580', len(added), '人；s550 卒年改', len(death_fix), '人；s550 人数 旧', s550_old, '新输出', s550_new)
for x in death_fix[:20]:
    print('  卒年', x)
if '--write' in sys.argv:
    open(T, 'w', encoding='utf-8-sig' if bom_t else 'utf-8', newline=nl_t).write(out_t)
    open(C, 'w', encoding='utf-8-sig' if bom_c else 'utf-8', newline=nl_c).write(out_c)
    print('written')
