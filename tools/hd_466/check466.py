# -*- coding: utf-8 -*-
"""466 义嘉剧本第三步（史实节点）静态自查。在 mod 根目录运行：python -X utf8 tools/hd_466/check466.py

查：
  1. 466 新文件与改过的共用文件：花括号配平、UTF-8 BOM、无 CRLF
  2. 466 文件里引用的 scripted effect / trigger（*_effect、*_trigger、hd_466_*）都有定义（mod 或原版）
  3. 事件 ID 无重复；被引用的 hd_466.xxxx 事件都存在
  4. character:ID 在 history/characters 有定义；title:X 在 landed_titles 有定义；has_trait 的特质存在；修正存在
  5. 本地化：事件标题/正文/选项、决议四段与效果提示、custom_tooltip / custom_description（含 NOT_）、修正、兵名、历史事件列表行，
     简中、英文都有
  6. 年号键 SG_nianhao_<键> 简中有本地化
  7. 带 days / years 的全局变量（白名单：改元效果里年号登记惯例 SG_nianhao_$KEY$ years = 100）
  8. 所有 death = 写法列出（供人工确认都是节点结果）
"""
import glob, os, re, sys, collections

ROOT = os.getcwd()
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'

F466 = [
    'common/scripted_effects/zz_hd_466_history_effects.txt',
    'common/scripted_effects/zz_hd_466_xiao_effects.txt',
    'common/scripted_triggers/zz_hd_466_triggers.txt',
    'common/decisions/zz_hd_466_decisions.txt',
    'common/on_action/zz_hd_466_history_on_actions.txt',
    'common/modifiers/zz_hd_466_modifiers.txt',
    'events/zz_hd_466_events.txt',
]
SHARED = [
    'common/scripted_effects/WJ_abdication_effects.txt',
    'common/scripted_guis/hd_hev_scripted_guis.txt',
    'gui/hd_hev_window.gui',
    'events/zz_hd_varsink_events.txt',
]
LOC = [
    'localization/simp_chinese/zz_hd_466_l_simp_chinese.yml',
    'localization/english/zz_hd_466_l_english.yml',
    'localization/simp_chinese/hd_hev_l_simp_chinese.yml',
    'localization/english/zz_tr_hd_hev_l_english.yml',
]

problems = 0


def bad(msg):
    global problems
    problems += 1
    print('  !!', msg)


def read(p):
    return open(p, 'rb').read().decode('utf-8-sig', errors='replace')


def strip(t):
    t = re.sub(r'#.*', '', t)
    return re.sub(r'"[^"\n]*"', '""', t)


print('== 1 花括号 / BOM / 换行')
for p in F466 + SHARED + LOC:
    raw = open(p, 'rb').read()
    if not raw.startswith(b'\xef\xbb\xbf'):
        bad('无 BOM ' + p)
    if b'\r' in raw:
        bad('含 CR ' + p)
    if p.endswith('.yml'):
        continue
    t = strip(read(p))
    if t.count('{') != t.count('}'):
        bad('不配平 %s %d/%d' % (p, t.count('{'), t.count('}')))
print('  文件', len(F466 + SHARED + LOC))

print('== 2 定义')
defs = set()
for base in [ROOT, VAN]:
    for folder in ['common/scripted_effects', 'common/scripted_triggers', 'common/on_action', 'common/modifiers',
                   'common/decisions', 'common/script_values', 'common/casus_belli_types', 'common/scripted_guis']:
        for p in glob.glob(os.path.join(base, folder, '**', '*.txt'), recursive=True):
            t = strip(read(p))
            for m in re.finditer(r'^([A-Za-z0-9_\.]+)\s*=\s*\{', t, re.M):
                defs.add(m.group(1))
# 本 mod 覆盖原版同名文件时原版那份不加载；这里只查名字有没有，够用
txt = {p: strip(read(p)) for p in F466}
ref_names = collections.Counter()
for p, t in txt.items():
    for m in re.finditer(r'\b([A-Za-z][A-Za-z0-9_]*_(?:effect|trigger))\s*=\s*(?:yes|no|\{)', t):
        ref_names[m.group(1)] += 1
    for m in re.finditer(r'\b(hd_466_[A-Za-z0-9_]*)\s*=\s*(?:yes|no)\b', t):
        ref_names[m.group(1)] += 1
missing = sorted(n for n in ref_names if n not in defs and '$' not in n)
# 宏拼名：hd_466_y3_$WAY$_effect
for n in missing:
    bad('未定义 ' + n)
print('  引用', len(ref_names), '未定义', len(missing))
# 拼名展开检查
for w in ['submit', 'slain']:
    if 'hd_466_y3_%s_effect' % w not in defs:
        bad('未定义 hd_466_y3_%s_effect' % w)
# 466 定义重名
dd = collections.defaultdict(list)
for p in [x for f in ['scripted_effects', 'scripted_triggers', 'on_action', 'decisions', 'modifiers']
          for x in glob.glob('common/%s/**/*.txt' % f, recursive=True)]:
    t = strip(read(p))
    for m in re.finditer(r'^(hd_466_[A-Za-z0-9_\.]+)\s*=\s*\{', t, re.M):
        dd[m.group(1)].append(p)
for n, ps in dd.items():
    if len(ps) > 1 and not n.endswith('_decision'):
        bad('重名定义 %s %s' % (n, ps))

print('== 3 事件')
ev = strip(read('events/zz_hd_466_events.txt'))
ids = re.findall(r'^(hd_466\.\d+)\s*=\s*\{', ev, re.M)
for i, c in collections.Counter(ids).items():
    if c > 1:
        bad('事件重号 ' + i)
allev = set()
for p in glob.glob('events/**/*.txt', recursive=True):
    for m in re.finditer(r'^([A-Za-z0-9_]+\.\d+)\s*=\s*\{', strip(read(p)), re.M):
        allev.add(m.group(1))
for p, t in txt.items():
    for m in re.finditer(r'\b(hd_466\.\d+)\b', t):
        if m.group(1) not in allev:
            bad('事件不存在 %s（%s）' % (m.group(1), p))
print('  事件', len(ids))

print('== 4 人物 / 头衔 / 特质 / 修正')
chars = set()
for p in glob.glob('history/characters/**/*.txt', recursive=True):
    for m in re.finditer(r'^\s*"?([A-Za-z0-9_]+)"?\s*=\s*\{', read(p), re.M):
        chars.add(m.group(1))
titles = set()
for p in glob.glob('common/landed_titles/**/*.txt', recursive=True):
    for m in re.finditer(r'\b([hekdcb]_[A-Za-z0-9_]+)\s*=\s*\{', strip(read(p))):
        titles.add(m.group(1))
traits = set()
for base in [ROOT, VAN]:
    for p in glob.glob(os.path.join(base, 'common/traits/*.txt')):
        for m in re.finditer(r'^([A-Za-z0-9_]+)\s*=\s*\{', strip(read(p)), re.M):
            traits.add(m.group(1))
for p, t in txt.items():
    for m in re.finditer(r'character:([A-Za-z0-9_]+)', t):
        if '$' in m.group(0):
            continue
        if m.group(1) not in chars:
            bad('人物未定义 %s（%s）' % (m.group(1), p))
    for m in re.finditer(r'title:([A-Za-z0-9_]+)', t):
        if m.group(1) not in titles:
            bad('头衔未定义 %s（%s）' % (m.group(1), p))
    for m in re.finditer(r'has_trait\s*=\s*([A-Za-z0-9_]+)', t):
        if m.group(1) not in traits:
            bad('特质未定义 %s' % m.group(1))
    for m in re.finditer(r'add_trait\s*=\s*([A-Za-z0-9_]+)', t):
        if m.group(1) not in traits:
            bad('特质未定义 %s' % m.group(1))
    for m in re.finditer(r'modifier\s*=\s*(hd_[A-Za-z0-9_]+)', t):
        if m.group(1) not in defs:
            bad('修正未定义 %s' % m.group(1))
# hd_466_x1_pick_effect / hd_466_die_id_effect / hd_j16_lifespan_effect 的 ID 参数
for p, t in txt.items():
    for m in re.finditer(r'\bID\s*=\s*([A-Za-z0-9_]+)', t):
        if m.group(1) not in chars:
            bad('ID 人物未定义 %s（%s）' % (m.group(1), p))

print('== 5 本地化')


def loc_keys(path):
    ks = set()
    for line in read(path).splitlines():
        m = re.match(r'\s*([A-Za-z0-9_\.\-]+):\d*\s*"', line)
        if m:
            ks.add(m.group(1))
    return ks


zh = loc_keys(LOC[0]) | loc_keys(LOC[2])
en = loc_keys(LOC[1]) | loc_keys(LOC[3])
need = set()
raw = {p: read(p) for p in F466}
for p, t in raw.items():
    for m in re.finditer(r'\b(?:title|desc|name|text|selection_tooltip|confirm_text|custom_tooltip|NAME)\s*=\s*([A-Za-z][A-Za-z0-9_\.]*)', t):
        k = m.group(1)
        pre = t[max(0, m.start() - 40):m.start()]
        if 'variable' in pre:
            continue
        if re.match(r'hd_466\.\d+', k) or (k.startswith('hd_466_') and not k.endswith('_')):
            need.add(k)
# custom_description 的否定键
for p, t in raw.items():
    for m in re.finditer(r'custom_description\s*=\s*\{\s*text\s*=\s*([A-Za-z0-9_]+)', t):
        need.add('NOT_' + m.group(1))
# 决议四段
for m in re.finditer(r'^(hd_466_[a-z0-9_]+_decision)\s*=\s*\{', raw['common/decisions/zz_hd_466_decisions.txt'], re.M):
    for suf in ['', '_desc', '_tooltip', '_confirm', '_effect_tt']:
        need.add(m.group(1) + suf)
# 修正
for m in re.finditer(r'^(hd_466_[a-z0-9_]+_modifier)\s*=\s*\{', raw['common/modifiers/zz_hd_466_modifiers.txt'], re.M):
    need.add(m.group(1))
    need.add(m.group(1) + '_desc')
# 历史事件列表
for m in re.finditer(r'^(hd_hev_466_[a-z0-9]+)\s*=\s*\{', read('common/scripted_guis/hd_hev_scripted_guis.txt'), re.M):
    need.add(m.group(1) + '_name')
    need.add(m.group(1) + '_tt')
need.add('hd_hev_grp_466_name')
for k in sorted(need):
    if k not in zh:
        bad('简中缺 ' + k)
    if k not in en:
        bad('英文缺 ' + k)
print('  需要键', len(need))
# 概念链接
concepts = set()
for base in [ROOT, VAN]:
    for p in glob.glob(os.path.join(base, 'common/game_concepts/*.txt')):
        t = strip(read(p))
        for m in re.finditer(r'^([A-Za-z0-9_]+)\s*=\s*\{', t, re.M):
            concepts.add(m.group(1))
        for m in re.finditer(r'alias\s*=\s*\{([^}]*)\}', t):
            concepts.update(m.group(1).split())
for p in LOC[:2]:
    for m in re.finditer(r'\[([A-Za-z0-9_]+)\|E\]', read(p)):
        if m.group(1) not in concepts:
            bad('概念不存在 %s（%s）' % (m.group(1), p))

print('== 6 年号')
for p, t in txt.items():
    for m in re.finditer(r'KEY\s*=\s*([a-z]+)\s', t):
        k = 'SG_nianhao_' + m.group(1)
        if k not in zh or k not in en:
            bad('年号本地化缺 ' + k)

print('== 7 带时限的全局变量')
for p, t in raw.items():
    for i, line in enumerate(t.splitlines(), 1):
        if re.search(r'set_global_variable\s*=\s*\{[^}]*\b(days|years|months)\s*=', line):
            if 'SG_nianhao_$KEY$ years = 100' in line:
                print('  白名单（年号登记惯例）%s:%d' % (p, i))
            else:
                bad('带时限全局变量 %s:%d %s' % (p, i, line.strip()))

print('== 8 death 写法（人工确认均为节点结果）')
for p, t in raw.items():
    for i, line in enumerate(t.splitlines(), 1):
        s = line.strip()
        if re.search(r'\bdeath\s*=\s*\{', s) and not s.startswith('#'):
            print('  %s:%d %s' % (p, i, s))

print('\n合计问题', problems)
sys.exit(1 if problems else 0)
