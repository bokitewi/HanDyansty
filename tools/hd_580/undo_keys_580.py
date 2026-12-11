# -*- coding: utf-8 -*-
"""580 撤销键清单（2026-12-09）：列出 580 写过的每个键，分三类：
  A. 580.6.22 无值（「原来没有」）的键：holder 撤销写 0；liege / government 必须由 617 同键覆盖（生成器已断言为 0 个）
  B. 617 文件不写、只靠撤销文件写回的键（617 开局读到的是撤销写回值）
  C. 617 文件同键覆盖的键
用法：python -I -X utf8 tools/hd_580/undo_keys_580.py  → tools/hd_580/undo_keys_580_report.txt"""
import os, re, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from geo import ROOT, load_hist, val, load_zh
T = os.path.join(ROOT, 'history', 'titles')
def rd(fn, date):
    d = {}
    for line in open(os.path.join(T, fn), encoding='utf-8-sig'):
        m = re.match(r'^(\S+) = \{ ' + re.escape(date) + r' = \{ (.*?) \} \}', line)
        if m:
            t = m.group(2).split()
            d[m.group(1)] = {t[i]: t[i + 2] for i in range(0, len(t), 3)}
    return d
zh = load_zh()
w = rd('zz_hd_580_titles.txt', '580.6.23')
u = rd('zz_hd_580_undo.txt', '580.6.24')
k617 = rd('zz_hd_617_titles.txt', '617.6.23')
hist = load_hist(T, skip=('zz_hd_580_titles.txt', 'zz_hd_580_undo.txt'))
A, B, C = [], [], []
for t, f in w.items():
    for k, v in f.items():
        pv = val(hist, t, k, (580, 6, 22))
        if pv is None:
            A.append((t, k, v, u[t].get(k), k in k617.get(t, {})))
        if k in k617.get(t, {}):
            C.append((t, k))
        else:
            B.append((t, k, v, u[t].get(k)))
out = [f'580 文件写了 {len(w)} 个头衔、{sum(len(f) for f in w.values())} 个键；撤销文件 {len(u)} 个头衔。', '']
out.append(f'== A. 580.6.22 无值（原来没有）的键 {len(A)} 个 ==')
for t, k, v, uv, c in A:
    out.append(f'{t}（{zh.get(t, "")}） {k} = {v} → 撤销写 {uv}；617 同键覆盖：{"是" if c else "否（holder = 0 与无条目等价）"}')
out.append('')
out.append(f'== B. 617 文件不写、靠撤销写回的键 {len(B)} 个（617 读到撤销写回值，与改动前相同；开局重放结果见 validate_580_report.md） ==')
by = collections.Counter(k for _, k, _, _ in B)
out.append('按键：' + '、'.join(f'{k} {n}' for k, n in by.items()))
for t, k, v, uv in B:
    if not t.startswith('c_'):
        out.append(f'{t}（{zh.get(t, "")}） {k}: 580 = {v} → 撤销 = {uv}')
out.append(f'（县级 {sum(1 for x in B if x[0].startswith("c_"))} 个键从略）')
out.append('')
out.append(f'== C. 617 同键覆盖的键 {len(C)} 个 ==')
open(os.path.join(HERE, 'undo_keys_580_report.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
print('\n'.join(out[:3]), len(A), len(B), len(C))
