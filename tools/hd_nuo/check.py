# -*- coding: utf-8 -*-
"""大傩/傩仪静态自查（不进游戏）。python -X utf8 tools/hd_nuo/check.py
检查：大括号配平、BOM、事件池引用、本地化键（事件引用→中英都有；中英键集一致）、
脚本效果/触发器引用存在、半角双引号、修正/好感修正/宝物键。"""
import os, re, glob, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GAME = r'D:\SteamLibrary\steamapps\common\Crusader Kings III\game'
P = lambda *a: os.path.join(ROOT, *a)
err = []

script_files = (glob.glob(P('common', 'activities', 'activity_types', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'scripted_effects', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'scripted_triggers', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'script_values', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'modifiers', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'opinion_modifiers', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'artifacts', 'templates', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('common', 'on_action', 'zz_hd_nuo_*.txt')) +
                glob.glob(P('events', 'zz_hd_nuo_*.txt')))
loc_zh = glob.glob(P('localization', 'simp_chinese', 'zz_hd_nuo*_l_simp_chinese.yml'))
loc_en = glob.glob(P('localization', 'english', 'zz_hd_nuo*_l_english.yml'))


def strip_comments(t):
    out = []
    for line in t.split('\n'):
        q = False
        res = ''
        for ch in line:
            if ch == '"':
                q = not q
            if ch == '#' and not q:
                break
            res += ch
        out.append(res)
    return '\n'.join(out)


texts = {}
for f in script_files:
    raw = open(f, 'rb').read()
    t = raw.decode('utf-8-sig')
    texts[f] = strip_comments(t)
    if not raw.startswith(b'\xef\xbb\xbf'):
        err.append(f'无 BOM: {os.path.relpath(f, ROOT)}')
    depth = 0
    for i, line in enumerate(texts[f].split('\n'), 1):
        depth += line.count('{') - line.count('}')
        if depth < 0:
            err.append(f'括号提前闭合: {os.path.relpath(f, ROOT)}:{i}')
            depth = 0
    if depth != 0:
        err.append(f'括号不配平 {depth}: {os.path.relpath(f, ROOT)}')


def load_loc(files):
    d = {}
    for f in files:
        raw = open(f, 'rb').read()
        if not raw.startswith(b'\xef\xbb\xbf'):
            err.append(f'yml 无 BOM: {os.path.relpath(f, ROOT)}')
        lines = raw.decode('utf-8-sig').split('\n')
        if not lines[0].startswith('l_'):
            err.append(f'yml 首行不对: {os.path.relpath(f, ROOT)}')
        for i, line in enumerate(lines[1:], 2):
            if not line.strip() or line.strip().startswith('#'):
                continue
            m = re.match(r'^ ([A-Za-z0-9_.\-]+):\d* "(.*)"\s*$', line)
            if not m:
                err.append(f'yml 行格式: {os.path.relpath(f, ROOT)}:{i}: {line[:60]}')
                continue
            key, val = m.groups()
            if '"' in val:
                err.append(f'半角双引号: {os.path.relpath(f, ROOT)}:{i} {key}')
            if key in d:
                err.append(f'重复键: {key} ({os.path.relpath(f, ROOT)})')
            d[key] = val
    return d


zh = load_loc(loc_zh)
en = load_loc(loc_en)
for key in sorted(set(zh) - set(en)):
    err.append(f'英文缺键: {key}')
for key in sorted(set(en) - set(zh)):
    err.append(f'中文缺键: {key}')

alltext = '\n'.join(texts.values())

# 事件定义
ev_def = set(re.findall(r'^(hd_nuo(?:_imperial|_local)?\.\d{4})\s*=\s*\{', alltext, re.M))
# 池/触发引用
for ref in set(re.findall(r'\b(hd_nuo(?:_imperial|_local)?\.\d{4})\b', alltext)):
    if ref not in ev_def:
        err.append(f'事件未定义: {ref}')
for ns in ['hd_nuo_imperial', 'hd_nuo_local']:
    for t in range(1, 6):
        for i in range(1, 6):
            eid = f'{ns}.{t}00{i}'
            if ns == 'hd_nuo_local' and t == 5:
                continue
            if eid not in ev_def:
                err.append(f'缺事件: {eid}')

# 本地化键引用
loc_refs = set()
for f, t in texts.items():
    if not os.path.basename(f).startswith('zz_hd_nuo') or '\\events\\' not in f and '/events/' not in f:
        pass
    for m in re.finditer(r'\b(?:title|desc|name|custom_tooltip|text)\s*=\s*([A-Za-z0-9_.]+)', t):
        v = m.group(1)
        if v.startswith(('hd_nuo', 'activity_hd_nuo')) and ('.' in v or v.endswith(('_tt', '_desc', '_name'))):
            loc_refs.add(v)
for v in sorted(loc_refs):
    if '$' in v:
        continue
    if v not in zh:
        err.append(f'本地化缺键（中）: {v}')
# 带参数的 tooltip
for v in [5, 10, 15, 25]:
    for d in ['up', 'down']:
        if f'hd_nuo_score_{d}_{v}_tt' not in zh:
            err.append(f'缺 hd_nuo_score_{d}_{v}_tt')

# 效果/触发器定义
defs = set(re.findall(r'^([a-z0-9_]+)\s*=\s*\{', alltext, re.M))
defs |= set(re.findall(r'^scripted_(?:effect|trigger)\s+([a-z0-9_]+)\s*=', alltext, re.M))
ext_defs = set()
for sub in ['scripted_effects', 'scripted_triggers', 'script_values']:
    for base in [P('common', sub), os.path.join(GAME, 'common', sub)]:
        for f in glob.glob(os.path.join(base, '*.txt')):
            try:
                ext_defs |= set(re.findall(r'^([A-Za-z0-9_]+)\s*=', open(f, encoding='utf-8-sig', errors='ignore').read(), re.M))
            except Exception:
                pass
for name in sorted(set(re.findall(r'\b(hd_nuo_[a-z0-9_$A-Z]+_(?:effect|trigger|value))\b', alltext))):
    if '$' in name:
        continue
    if name not in defs and name not in ext_defs:
        err.append(f'未定义: {name}')
for name in ['hd_grant_fangxiangshi_effect', 'hd_remove_fangxiangshi_effect', 'select_and_move_to_pool_effect', 'has_education_learning_trigger']:
    if name not in ext_defs:
        err.append(f'外部未定义: {name}')

# 修正引用
mods = set(re.findall(r'^([a-z0-9_]+)\s*=\s*\{', open(P('common', 'modifiers', 'zz_hd_nuo_modifiers.txt'), encoding='utf-8-sig').read(), re.M))
for m in set(re.findall(r'modifier\s*=\s*(hd_nuo_[a-z0-9_]+)', alltext)):
    if m.endswith('_opinion'):
        continue
    if m not in mods:
        err.append(f'修正未定义: {m}')
for m in mods:
    if m not in zh:
        err.append(f'修正缺名: {m}')
    if m + '_desc' not in zh:
        err.append(f'修正缺描述: {m}')

# 特质引用
traits = set()
for f in glob.glob(os.path.join(GAME, 'common', 'traits', '*.txt')) + glob.glob(P('common', 'traits', '*.txt')):
    traits |= set(re.findall(r'^([a-z0-9_]+)\s*=\s*\{', open(f, encoding='utf-8-sig', errors='ignore').read(), re.M))
for tr in set(re.findall(r'(?:has_trait|trait)\s*=\s*([a-z0-9_]+)', alltext)):
    if tr not in traits:
        err.append(f'特质不存在: {tr}')

# 背景
bgs = set()
for f in glob.glob(os.path.join(GAME, 'common', 'event_backgrounds', '*.txt')) + glob.glob(P('common', 'event_backgrounds', '*.txt')):
    bgs |= set(re.findall(r'^([a-z0-9_]+)\s*=\s*\{', open(f, encoding='utf-8-sig', errors='ignore').read(), re.M))
for b in set(re.findall(r'reference\s*=\s*([a-z0-9_]+)', alltext)):
    if b not in bgs:
        err.append(f'背景不存在: {b}')

# 好感修正
ops = set()
for f in glob.glob(os.path.join(GAME, 'common', 'opinion_modifiers', '*.txt')) + glob.glob(P('common', 'opinion_modifiers', '*.txt')):
    ops |= set(re.findall(r'^([a-z0-9_]+)\s*=\s*\{', open(f, encoding='utf-8-sig', errors='ignore').read(), re.M))
for o in set(re.findall(r'modifier\s*=\s*([a-z0-9_]+_opinion)\b', alltext)):
    if o not in ops:
        err.append(f'好感修正不存在: {o}')

# 动画（只检查事件文件里的 portrait animation）
anims = set()
for f in glob.glob(os.path.join(GAME, 'gfx', 'portraits', 'portrait_animations', '*.txt')):
    anims |= set(re.findall(r'^\s*([a-z0-9_]+)\s*=\s*\{', open(f, encoding='utf-8-sig', errors='ignore').read(), re.M))
used = set(re.findall(r'animation\s*=\s*([a-z0-9_]+)', alltext))
used |= set(w for grp in re.findall(r'\banimation\s*=\s*\{([a-z0-9_ \t]*)\}', alltext) for w in grp.split())
known_ok = set(re.findall(r'animation\s*=\s*([a-z0-9_]+)', '\n'.join(open(f, encoding='utf-8-sig', errors='ignore').read() for f in glob.glob(os.path.join(GAME, 'events', '**', '*.txt'), recursive=True)[:400])))
for a in sorted(used):
    if a not in anims and a not in known_ok:
        err.append(f'动画可疑（原版事件未见）: {a}')

print(f'事件 {len(ev_def)}，中文键 {len(zh)}，英文键 {len(en)}')
if err:
    print('\n'.join(err))
    sys.exit(1)
print('OK')
