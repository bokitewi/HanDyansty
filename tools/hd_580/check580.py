# -*- coding: utf-8 -*-
"""580 杨坚辅政剧本第三步（史实节点）静态自查。在 mod 根目录运行：python -X utf8 tools/hd_580/check580.py

由 tools/hd_550/check550.py 改造。查：
  1. 580 新文件与改过的共用文件：花括号配平、UTF-8 BOM、无 CRLF
  2. 580 文件里引用的 scripted effect / trigger（*_effect、*_trigger、hd_580_*）都有定义（mod 或原版）；hd_580_ 定义无重名
  3. 事件 ID 无重复；被引用的 hd_580.xxxx 事件都存在；on_action 引用都有定义
  4. character:ID、ID = 参数在 history/characters 有定义；title:X 在 landed_titles 有定义；特质、修正存在
  5. 死因：death_reason = / REASON = 都是原版或 mod 定义过的死因（不许用库里那个非原版的 death_murder）
  6. 本地化：事件标题/正文/选项、决议五段、custom_tooltip / custom_description（含 NOT_）、修正、兵名、历史事件列表行，简中、英文都有；概念链接存在
  7. 年号键 SG_nianhao_<键> 简中、英文都有本地化，且登记在 WJ_tianjia_era_names.txt
  8. 带 days / years 的全局变量（白名单：改元效果里年号登记惯例 SG_nianhao_$KEY$ years = 100）
  9. 所有 death = 写法列出（供人工确认都是节点结果）
 10. 只写不读的全局变量：在 varsink 里登记了没有；历史事件列表读的变量在 580 文件里设过
 11. 禅位仪式分发里有 sui580 一行
 12. 硬规则：不新建头衔、不调 hd_court_usurp_common_effect、不直接调别的剧本专属效果；心跳调解锁效果；设了 hd_580_s7_done 与 hd_hev_hi_yangjian
"""
import glob, os, re, sys, collections

ROOT = os.getcwd()
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'

F580 = [
    'common/scripted_effects/zz_hd_580_history_effects.txt',
    'common/scripted_effects/zz_hd_580_late_effects.txt',
    'common/scripted_triggers/zz_hd_580_triggers.txt',
    'common/decisions/zz_hd_580_decisions.txt',
    'common/on_action/zz_hd_580_history_on_actions.txt',
    'events/zz_hd_580_events.txt',
]
SHARED = [
    'common/scripted_effects/WJ_abdication_effects.txt',
    'common/scripted_guis/hd_hev_scripted_guis.txt',
    'gui/hd_hev_window.gui',
    'events/zz_hd_varsink_events.txt',
]
LOC = [
    'localization/simp_chinese/zz_hd_580_l_simp_chinese.yml',
    'localization/english/zz_hd_580_l_english.yml',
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
for p in F580 + SHARED + LOC:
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
print('  文件', len(F580 + SHARED + LOC))

print('== 2 定义')
defs = set()
for base in [ROOT, VAN]:
    for folder in ['common/scripted_effects', 'common/scripted_triggers', 'common/on_action', 'common/modifiers',
                   'common/decisions', 'common/script_values', 'common/casus_belli_types', 'common/scripted_guis']:
        for p in glob.glob(os.path.join(base, folder, '**', '*.txt'), recursive=True):
            t = strip(read(p))
            for m in re.finditer(r'^([A-Za-z0-9_\.]+)\s*=\s*\{', t, re.M):
                defs.add(m.group(1))
txt = {p: strip(read(p)) for p in F580}
ref_names = collections.Counter()
for p, t in txt.items():
    for m in re.finditer(r'\b([A-Za-z][A-Za-z0-9_]*_(?:effect|trigger))\s*=\s*(?:yes|no|\{)', t):
        ref_names[m.group(1)] += 1
    for m in re.finditer(r'\b(hd_580_[A-Za-z0-9_]*)\s*=\s*(?:yes|no)\b', t):
        ref_names[m.group(1)] += 1
missing = sorted(n for n in ref_names if n not in defs and '$' not in n)
for n in missing:
    bad('未定义 ' + n)
print('  引用', len(ref_names), '未定义', len(missing))
dd = collections.defaultdict(list)
for p in [x for f in ['scripted_effects', 'scripted_triggers', 'on_action', 'decisions', 'modifiers']
          for x in glob.glob('common/%s/**/*.txt' % f, recursive=True)]:
    t = strip(read(p))
    for m in re.finditer(r'^(hd_580_[A-Za-z0-9_\.]+)\s*=\s*\{', t, re.M):
        dd[m.group(1)].append(p)
for n, ps in dd.items():
    if len(ps) > 1 and not n.endswith('_decision'):
        bad('重名定义 %s %s' % (n, ps))
# 决议与效果同名（hd_580_x_decision 是决议，不与 scripted effect 冲突；但同一类里不许重）
print('  hd_580_ 定义', len(dd))

print('== 3 事件 / on_action')
ev = strip(read('events/zz_hd_580_events.txt'))
ids = re.findall(r'^(hd_580\.\d+)\s*=\s*\{', ev, re.M)
for i, c in collections.Counter(ids).items():
    if c > 1:
        bad('事件重号 ' + i)
allev = set()
for p in glob.glob('events/**/*.txt', recursive=True):
    for m in re.finditer(r'^([A-Za-z0-9_]+\.\d+)\s*=\s*\{', strip(read(p)), re.M):
        allev.add(m.group(1))
used_ev = set()
for p, t in txt.items():
    for m in re.finditer(r'\b(hd_580\.\d+)\b', t):
        used_ev.add(m.group(1))
        if m.group(1) not in allev:
            bad('事件不存在 %s（%s）' % (m.group(1), p))
for i in ids:
    if i not in used_ev - set() and not re.search(r'\b' + re.escape(i) + r'\b', '\n'.join(v for k, v in txt.items() if not k.startswith('events/'))) \
            and not re.search(r'id\s*=\s*' + re.escape(i), ev) and not re.search(r'trigger_event\s*=\s*' + re.escape(i), ev):
        bad('事件没人触发 ' + i)
onact = set()
for base in [ROOT, VAN]:
    for p in glob.glob(os.path.join(base, 'common/on_action/**/*.txt'), recursive=True):
        for m in re.finditer(r'^([A-Za-z0-9_]+)\s*=\s*\{', strip(read(p)), re.M):
            onact.add(m.group(1))
for p, t in txt.items():
    for m in re.finditer(r'on_action\s*=\s*([A-Za-z0-9_]+)', t):
        if m.group(1) not in onact:
            bad('on_action 未定义 %s（%s）' % (m.group(1), p))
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
nchar = ntitle = 0
for p, t in txt.items():
    for m in re.finditer(r'character:([A-Za-z0-9_]+)', t):
        nchar += 1
        if m.group(1) not in chars:
            bad('人物未定义 %s（%s）' % (m.group(1), p))
    for m in re.finditer(r'title:([A-Za-z0-9_]+)', t):
        ntitle += 1
        if m.group(1) not in titles:
            bad('头衔未定义 %s（%s）' % (m.group(1), p))
    for m in re.finditer(r'(?:has|add)_trait\s*=\s*([A-Za-z0-9_]+)', t):
        if m.group(1) not in traits:
            bad('特质未定义 %s' % m.group(1))
    for m in re.finditer(r'modifier\s*=\s*(hd_[A-Za-z0-9_]+)', t):
        if m.group(1) not in defs:
            bad('修正未定义 %s' % m.group(1))
    for m in re.finditer(r'\bID\s*=\s*([A-Za-z0-9_]+)', t):
        if m.group(1) not in chars:
            bad('ID 人物未定义 %s（%s）' % (m.group(1), p))
print('  character: %d 处，title: %d 处' % (nchar, ntitle))

print('== 5 死因')
reasons = set()
for base in [ROOT, VAN]:
    for p in glob.glob(os.path.join(base, 'common/deathreasons/*.txt')):
        for m in re.finditer(r'^([A-Za-z0-9_]+)\s*=\s*\{', strip(read(p)), re.M):
            reasons.add(m.group(1))
nr = 0
for p, t in txt.items():
    for m in re.finditer(r'\b(?:death_reason|REASON)\s*=\s*([A-Za-z0-9_\$]+)', t):
        r = m.group(1)
        if '$' in r:
            continue
        # increase_wounds_no_death_effect 的 REASON 是治疗类型（fight 等），不是死因
        if re.search(r'increase_wounds_no_death_effect\s*=\s*\{\s*REASON\s*=\s*' + r, t[max(0, m.start() - 60):m.end()]):
            continue
        nr += 1
        if r not in reasons:
            bad('死因未定义 %s（%s）' % (r, p))
        if r == 'death_murder':
            bad('用了非原版死因 death_murder（%s）' % p)
print('  死因引用', nr, '已知死因', len(reasons))

print('== 6 本地化')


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
raw = {p: read(p) for p in F580}
for p, t in raw.items():
    for m in re.finditer(r'\b(?:title|desc|name|text|selection_tooltip|confirm_text|custom_tooltip|NAME)\s*=\s*([A-Za-z][A-Za-z0-9_\.]*)', t):
        k = m.group(1)
        pre = t[max(0, m.start() - 40):m.start()]
        if 'variable' in pre:
            continue
        if re.match(r'hd_580\.\d+', k) or (k.startswith('hd_580_') and not k.endswith('_')):
            need.add(k)
for p, t in raw.items():
    for m in re.finditer(r'custom_description\s*=\s*\{\s*text\s*=\s*([A-Za-z0-9_]+)', t):
        need.add('NOT_' + m.group(1))
for m in re.finditer(r'^(hd_580_[a-z0-9_]+_decision)\s*=\s*\{', raw['common/decisions/zz_hd_580_decisions.txt'], re.M):
    for suf in ['', '_desc', '_tooltip', '_confirm', '_effect_tt']:
        need.add(m.group(1) + suf)
hev = read('common/scripted_guis/hd_hev_scripted_guis.txt')
for m in re.finditer(r'^(hd_hev_580_[a-z0-9]+)\s*=\s*\{', hev, re.M):
    need.add(m.group(1) + '_name')
    need.add(m.group(1) + '_tt')
need.add('hd_hev_grp_580_name')
for k in sorted(need):
    if k not in zh:
        bad('简中缺 ' + k)
    if k not in en:
        bad('英文缺 ' + k)
print('  需要键', len(need))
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
# 事件正文里取的作用域都在 immediate 存过
evraw = raw['events/zz_hd_580_events.txt']
saved = set(re.findall(r'save_scope_as\s*=\s*([A-Za-z0-9_]+)', evraw))
for p in LOC[:2]:
    for m in re.finditer(r'\[(hd_580_[A-Za-z0-9_]+)\.', read(p)):
        if m.group(1) not in saved:
            bad('本地化取的作用域事件里没存 %s' % m.group(1))

print('== 7 年号')
allzh = set()
allen = set()
for p in glob.glob('localization/simp_chinese/**/*.yml', recursive=True):
    allzh |= loc_keys(p)
for p in glob.glob('localization/english/**/*.yml', recursive=True):
    allen |= loc_keys(p)
eranames = read('common/customizable_localization/WJ_tianjia_era_names.txt')
eraremove = read('common/scripted_effects/WJ_tianjia_era_effects.txt')
for p, t in txt.items():
    for m in re.finditer(r'KEY\s*=\s*([a-z]+)\s', t):
        k = 'SG_nianhao_' + m.group(1)
        if k not in allzh:
            bad('年号简中缺 ' + k)
        if k not in allen:
            bad('年号英文缺 ' + k)
        if ('has_variable = %s ' % k) not in eranames and ('has_variable = %s}' % k) not in eranames:
            bad('年号未登记在 WJ_tianjia_era_names.txt ' + k)
        if ('remove_variable = %s' % k) not in eraremove:
            bad('年号不在 remove_all_NianHao 清除表 ' + k)
        print('  年号', m.group(1))

print('== 8 带时限的全局变量')
for p, t in raw.items():
    for i, line in enumerate(t.splitlines(), 1):
        if re.search(r'set_global_variable\s*=\s*\{[^}]*\b(days|years|months)\s*=', line):
            if 'SG_nianhao_$KEY$ years = 100' in line:
                print('  白名单（年号登记惯例）%s:%d' % (p, i))
            else:
                bad('带时限全局变量 %s:%d %s' % (p, i, line.strip()))

print('== 9 death 写法（人工确认均为节点结果）')
for p, t in raw.items():
    for i, line in enumerate(t.splitlines(), 1):
        s = line.strip()
        if re.search(r'\bdeath\s*=\s*\{', s) and not s.startswith('#'):
            print('  %s:%d %s' % (p, i, s))

print('== 10 全局变量读写')
setv = set()
for p, t in txt.items():
    for m in re.finditer(r'set_global_variable\s*=\s*(?:\{\s*name\s*=\s*)?([A-Za-z0-9_\$]+)', t):
        setv.add(m.group(1))
# 宏展开：hd_580_$KIND$_xxx、hd_580_$NODE$_xxx、hd_580_$VAR$_age、hd_nbc_$KIND$_active
kinds = set()
for p, t in txt.items():
    kinds |= set(re.findall(r'KIND\s*=\s*([a-z0-9]+580)\b', t))
# 禅位仪式的标记（WJ_ab_history_begin 的 KIND）不是战争场次
for p, t in txt.items():
    kinds -= set(re.findall(r'WJ_ab_history_begin\s*=\s*\{\s*KIND\s*=\s*([a-z0-9]+)', t))
nodes = set()
for p, t in txt.items():
    nodes |= set(re.findall(r'NODE\s*=\s*([a-z0-9]+)\b', t))
rising_nodes = set()
for p, t in txt.items():
    rising_nodes |= set(re.findall(r'hd_580_rising_end_effect\s*=\s*\{\s*NODE\s*=\s*([a-z0-9]+)', t))
agevars = set()
for p, t in txt.items():
    agevars |= set(re.findall(r'hd_580_age_effect\s*=\s*\{\s*VAR\s*=\s*([A-Za-z0-9_]+)', t))
exp = set()
for v in setv:
    if '$KIND$' in v:
        for k in kinds:
            exp.add(v.replace('$KIND$', k))
    elif '$NODE$' in v:
        # 起兵了结的结局变量（_court_won、_reb_won）只对起兵三节点展开
        ns = rising_nodes if v.endswith(('_court_won', '_reb_won')) else nodes
        for n in ns:
            exp.add(v.replace('$NODE$', n))
    elif '$VAR$' in v:
        for a in agevars:
            exp.add(v.replace('$VAR$', a))
    elif '$' not in v:
        exp.add(v)
# 读：mod 里除 varsink 以外任何地方出现 has_global_variable = x / global_var:x / exists = global_var:x
readers = ''
for p in glob.glob('common/**/*.txt', recursive=True) + glob.glob('events/**/*.txt', recursive=True) + glob.glob('gui/**/*.gui', recursive=True):
    if 'varsink' in p:
        continue
    readers += read(p) + '\n'
readset = set(re.findall(r'has_global_variable\s*=\s*([A-Za-z0-9_]+)', readers)) | set(re.findall(r'global_var:([A-Za-z0-9_]+)', readers))
# 宏读法：hd_580_$KIND$_x、$VAR$_age 等
macro_reads = set(re.findall(r'(?:has_global_variable\s*=\s*|global_var:)([A-Za-z0-9_]*\$[A-Z]+\$[A-Za-z0-9_]*)', readers))
for mr in macro_reads:
    for k in kinds | nodes | agevars:
        readset.add(mr.replace('$KIND$', k).replace('$NODE$', k).replace('$VAR$', k))
sink = read('events/zz_hd_varsink_events.txt')
unread = set(v for v in exp if v not in readset and not v.startswith('SG_nianhao_'))
# 宏按场次展开后引擎看到的是具体名字：只在拒禅、反抗等场次开的战争不进结局分发，它们的 _att/_foe/_side/_decided 实际无人读；
# hd_nbc_start_war_effect 给每个场次设的 hd_nbc_<场次>_active 由 580 在了结时清（读）；拒禅那一场不清
dispatch = set(re.findall(r'hd_580_war_end_kind_effect\s*=\s*\{\s*KIND\s*=\s*([a-z0-9]+)', txt['common/scripted_effects/zz_hd_580_history_effects.txt']))
for k in kinds - dispatch:
    for suf in ['att', 'foe', 'side', 'decided']:
        unread.add('hd_580_%s_%s' % (k, suf))
cleared = set(re.findall(r'hd_580_clear_nbc_active_effect\s*=\s*\{\s*KIND\s*=\s*([a-z0-9]+)', '\n'.join(txt.values())))
for k in kinds - cleared:
    unread.add('hd_nbc_%s_active' % k)
unread = sorted(unread)
for v in unread:
    if ('has_global_variable = %s\n' % v) not in sink:
        bad('只写不读、varsink 没登记 ' + v)
print('  580 设的全局变量 %d，只写不读 %d' % (len(exp), len(unread)))
for v in unread:
    print('   ', v)
for m in re.finditer(r'has_global_variable\s*=\s*(hd_580_[A-Za-z0-9_]+)', hev):
    if m.group(1) not in exp:
        bad('历史事件列表读的变量没人设 ' + m.group(1))

print('== 11 禅位分发')
ab = read('common/scripted_effects/WJ_abdication_effects.txt')
for f, e in [('sui580', 'hd_580_sui_effect_after_ritual')]:
    if ('flag:%s = { %s = yes }' % (f, e)) not in ab:
        bad('禅位分发缺 ' + f)

print('== 12 硬规则')
allt = '\n'.join(txt.values())
# 别的剧本专属的工具效果、条件不许直接调（人物 ID 如 hd_528_kualv 不算）
for bad_pat in [r'\bcreate_dynamic_title\b', r'\bhd_court_usurp_common_effect\b',
                r'\bhd_(?:528|466|550|617)_[A-Za-z0-9_]*_(?:effect|trigger)\b']:
    for p, t in txt.items():
        for m in re.finditer(bad_pat, t):
            bad('不许出现 %s（%s）' % (m.group(0), p))
if 'hd_580_lock_check_effect = yes' not in txt['common/scripted_effects/zz_hd_580_history_effects.txt']:
    bad('心跳没调 hd_580_lock_check_effect')
if 'set_global_variable = hd_580_s7_done' not in allt:
    bad('没有设 hd_580_s7_done')
if 'set_global_variable = hd_hev_hi_yangjian' not in allt:
    bad('受禅没有设 hd_hev_hi_yangjian')
print('  完')

print('\n合计问题', problems)
sys.exit(1 if problems else 0)
