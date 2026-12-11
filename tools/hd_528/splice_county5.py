# -*- coding: utf-8 -*-
"""县上限 5 生成器的定点并回（2026-12-09，528 剧本第一步）。

背景：tools/hd_county5/gen_county5.py 原样重跑时，12 个开局段都会因地图与头衔改动而漂移（基线不一致），
直接覆盖会改到其余 11 个开局。所以用它的 HD_COUNTY5_OUT 模式输出到临时目录，只把 528 段并回：
  history/titles/zzzzz_hd_county5_titles.txt         旧「531.7.1 开局」「531.7.2 撤销」两节 → 新「528.5.18 开局」「528.5.19 撤销」两节
  history/characters/zz_hd_county5_fill_characters.txt  删 hd_fill_c5_s531_* 人物，加新输出里的 hd_fill_c5_s528_* 人物
其余各节、其余人物逐字不动。404 段的虚构县令卒年上限理论上随下一开局日改变，实测新旧两份的 s404 人物逐字相同，不用动。
第二次起（旧文件已是 528 段）同样适用：删旧的 s528 人物，换成新输出的。
用法：python tools/hd_528/splice_county5.py <HD_COUNTY5_OUT 目录> [--write]
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
NEW = sys.argv[1]
T = ROOT + '/history/titles/zzzzz_hd_county5_titles.txt'
C = ROOT + '/history/characters/zz_hd_county5_fill_characters.txt'


def rd(p):
    raw = open(p, 'rb').read()
    t = raw.decode('utf-8-sig')
    return t.replace('\r\n', '\n'), ('\r\n' if b'\r\n' in raw else '\n')


def section(text, start_hdr, end_hdr):
    i = text.index(start_hdr)
    j = text.index(end_hdr)
    return i, j


old_t, nl_t = rd(T)
new_t, _ = rd(NEW + '/zzzzz_hd_county5_titles.txt')
# 旧文件第一次并回前是 531 段，之后是 528 段（12-09 人物库修订后再并回一次）
OLD_HDR = '######## 531.7.1 开局 ########' if '######## 531.7.1 开局 ########' in old_t else '######## 528.5.18 开局 ########'
i, j = section(old_t, OLD_HDR, '######## 617.6.23 开局 ########')
a, b = section(new_t, '######## 528.5.18 开局 ########', '######## 617.6.23 开局 ########')
out_t = old_t[:i] + new_t[a:b] + old_t[j:]
assert '531.7.1' not in out_t and '531.7.2' not in out_t

old_c, nl_c = rd(C)
new_c, _ = rd(NEW + '/zz_hd_county5_fill_characters.txt')
blk = re.compile(r'^(hd_fill_c5_(s\d+)_\w+) = \{\n.*?\n\}\n', re.S | re.M)
removed = [m.group(1) for m in blk.finditer(old_c) if m.group(2) in ('s531', 's528')]
out_c = blk.sub(lambda m: '' if m.group(2) in ('s531', 's528') else m.group(0), old_c)
added = [m.group(0) for m in blk.finditer(new_c) if m.group(2) == 's528']
if not out_c.endswith('\n'):
    out_c += '\n'
out_c += ''.join(added)
print('titles: 旧段', old_t[i:j].count('\n'), '行 -> 528 段', new_t[a:b].count('\n'), '行')
print('chars: 删旧段', len(removed), '人，加 s528', len(added), '人')
if '--write' in sys.argv:
    open(T, 'w', encoding='utf-8-sig', newline=nl_t).write(out_t)
    open(C, 'w', encoding='utf-8-sig', newline=nl_c).write(out_c)
    print('written')
