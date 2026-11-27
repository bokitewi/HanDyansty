# 2026-11-25 乐浪郡重划：12 个新县的开局归属 = 各剧本中所在郡（d_lelang / d_daifang）的持有者
# 规则：*_titles、*_undo 等剧本文件都只取该郡每个日期的非零 holder（县不能写 holder = 0）。
# 184 开局另照抄原属县的 change_prosperity_level（1.21 前为 change_development_level）。重跑会整份覆盖输出文件。
import re, glob, os
NEW = {'c_hunmi':'d_lelang','c_suicheng':'d_lelang','c_loufang':'d_lelang','c_ledu':'d_lelang','c_beishui':'d_lelang',
       'c_rangan':'d_lelang','c_chaoxian1':'d_lelang','c_zhaoming':'d_daifang','c_daifang':'d_daifang','c_hanzi':'d_daifang',
       'c_haimin':'d_daifang','c_tixi':'d_daifang'}
PARENT = {'c_beishui':'c_uuii_p_3416','c_chaoxian1':'c_uuii_p_3410','c_daifang':'c_uuii_p_3408','c_haimin':'c_uuii_p_3347',
          'c_hanzi':'c_uuii_p_3408','c_hunmi':'c_uuii_p_3416','c_ledu':'c_uuii_p_3422','c_loufang':'c_uuii_p_3422',
          'c_rangan':'c_uuii_p_3411','c_suicheng':'c_uuii_p_3411','c_tixi':'c_uuii_p_3410','c_zhaoming':'c_uuii_p_3408'}
OUT = 'history/titles/zz_hd_lelang_new_counties.txt'
def blocks(text, key):
    for m in re.finditer(r'(?m)^%s\s*=\s*\{' % key, text):
        i = m.end(); depth = 1
        while depth:
            c = text[i]; depth += (c == '{') - (c == '}'); i += 1
        yield text[m.end():i-1]
def dated(body):
    for m in re.finditer(r'(\d+\.\d+\.\d+)\s*=\s*\{([^{}]*)\}', body):
        yield m.group(1), m.group(2)
entries = {d: [] for d in set(NEW.values())}
dev = {}
for f in sorted(glob.glob('history/titles/*.txt')):
    if os.path.basename(f) == os.path.basename(OUT): continue
    t = open(f, encoding='utf-8-sig').read()
    t = re.sub(r'#[^\n]*', '', t)
    undo = '_undo' in f
    for d in entries:
        for b in blocks(t, d):
            for date, body in dated(b):
                h = re.search(r'\bholder\s*=\s*(\S+)', body)
                if not h: continue
                h = h.group(1)
                # 县头衔 holder = 0 会被当成销毁（error.log: "is given a null holder"），undo 也不抄 0；
                # 与原有各县一致：撤销文件只撤主君，县持有人留到下一剧本条目覆盖（2026-11-26 修）
                if h == '0': continue
                entries[d].append((tuple(map(int, date.split('.'))), date, h, os.path.basename(f)))
    if f.endswith('00_uuii_184_start.txt'):
        for c, p in PARENT.items():
            for b in blocks(t, p):
                m = re.search(r'change_(?:development|prosperity)_level\s*=\s*(-?\d+)', b)
                if m: dev[c] = m.group(1)
lines = ['﻿# 自动生成：tools/gen_lelang_new_counties.py（2026-11-25 乐浪郡重划新县开局归属，勿手改）', '']
for c, d in NEW.items():
    lines.append('%s = {' % c)
    for key, date, h, src in sorted(set(entries[d])):
        extra = ' change_prosperity_level = %s' % dev[c] if (date.startswith('184.') and c in dev) else ''
        lines.append('\t%s = { holder = %s%s }  # 照 %s（%s）' % (date, h, extra, d, src))
    lines.append('}')
    lines.append('')
open(OUT, 'w', encoding='utf-8', newline='\r\n').write('\n'.join(lines))
print("written", OUT)
