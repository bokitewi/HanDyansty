# -*- coding: utf-8 -*-
"""离线复核 rename_mou.py 的结果：无「某」名、无历史特质、新名在词库、ID 未增减、模板一致。"""
import csv, os, re, subprocess, sys
from collections import Counter
sys.argv = [sys.argv[0]]  # 只复用解析与词库，不写文件
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'rename_mou.py'), encoding='utf-8').read()
src = src.split('TARGETS = sorted(')[0]
g = {'__file__': os.path.join(here, 'rename_mou.py'), '__name__': 'verify'}
exec(compile(src, 'rename_mou.py', 'exec'), g)
ALL, BY_FILE, is_mou, pool_for, zh, parse_chars = g['ALL'], g['BY_FILE'], g['is_mou'], g['pool_for'], g['zh'], g['parse_chars']
rows = list(csv.DictReader(open(os.path.join(here, 'mou_renames.csv'), encoding='utf-8-sig')))
bad = Counter()
left = [c['id'] for c in ALL.values() if c['name'] and is_mou(c['name'])]
bad['仍名为某'] = len(left)
for r in rows:
    c = ALL.get(r['id'])
    if not c:
        bad['人物消失'] += 1; continue
    if c['name'] != r['new_name']:
        bad['名字不符'] += 1
    if r['new_name'] not in pool_for(r['culture'], r['female'] == 'yes'):
        bad['不在词库'] += 1
    lines = open(os.path.join('history/characters', c['file']), encoding='utf-8-sig', newline='').read().splitlines()[c['start']:c['end'] + 1]
    if any('historical_character' in l.split('#')[0] for l in lines):
        bad['仍有历史特质'] += 1
# ID 数量与 git 索引版本对比
for f in sorted({r['file'] for r in rows}):
    old = subprocess.run(['git', 'show', ':history/characters/' + f], capture_output=True).stdout.decode('utf-8-sig')
    tmp = os.path.join(here, '_tmp_old.txt'); open(tmp, 'w', encoding='utf-8', newline='').write(old)
    a = Counter(c['id'] for c in parse_chars(tmp)); b = Counter(c['id'] for c in BY_FILE[f])
    os.remove(tmp)
    if a != b:
        bad['ID 增减:' + f] += 1
# 父母引用悬空（只查目标人物及其子女）
ids = set(ALL)
tid = {r['id'] for r in rows}
for c in ALL.values():
    if c['id'] in tid or c['father'] in tid or c['mother'] in tid:
        for k in ('father', 'mother'):
            if c[k] and c[k] not in ids:
                bad['父母悬空(含旧问题)'] += 1
# 模板
t = open('common/scripted_character_templates/zz_hd_hbirth_templates.txt', encoding='utf-8-sig').read()
blocks = g['top_blocks'](t)
new = {r['id']: r['new_name'] for r in rows}
for k, b in blocks.items():
    m = re.search(r'\bname\s*=\s*"?([^\s"]+)', b)
    if m and is_mou(m.group(1)):
        bad['模板仍名为某'] += 1
    hid = k[len('hd_hb_t_'):]
    if hid in new:
        if not m or m.group(1) != new[hid]:
            bad['模板名与 history 不一致'] += 1
        if 'historical_character' in b:
            bad['模板仍有历史特质'] += 1
print('复核', len(rows), '人；问题：', {k: v for k, v in bad.items() if v} or '无')
