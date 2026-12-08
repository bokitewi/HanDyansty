# -*- coding: utf-8 -*-
"""按《三国人物阵营表_新版九大阵营分类》新增 mod 中缺失的人物（2026-12-06，前缀 hd_ff_）。

数据：同目录 people.json（每人：生卒、父母、配偶、家族、文化、礼仪、表中特质）。
输出：
  history/characters/zz_hd_ff_characters.txt              人物历史
  common/dynasties/zz_hd_ff_dynasties.txt                 新姓王朝（桥、凉、环、吾、留、帛）
  common/dynasty_houses/zz_hd_ff_houses.txt               无亲属可挂的人物各自一个家族
  localization/{simp_chinese,english}/zz_hd_ff_l_*.yml    名字与新王朝名
  common/scripted_character_templates/zz_hd_ff_templates.txt  按年出场模板（184 年及以后出生者）
  common/scripted_effects/zz_hd_ff_hbirth_effects.txt     按年出场单人效果
并在 hd_hb 生成文件里插入：年度桶 hd_hb_c<年>、月度排期 hd_hb_o_<年>_<月> 各一行（行尾 # hd_ff），
以及把被引用为父亲/配偶的出场人物的完成标记 hd_hb_d_<id> 改成指针 hd_hb_p_<id>。
可重复运行：已插入的行不再重复插入。

注意：若以后恢复并重跑 tools/hd_hbirth/gen_hbirth.py，它会从 history 读到 hd_ff_ 人物并自己生成
模板与效果，届时要删掉本工具的 zz_hd_ff_templates.txt 与 zz_hd_ff_hbirth_effects.txt，避免重复定义。
"""
import json, os, re, glob, sys

MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = lambda *a: os.path.join(MOD, *a)
people = json.load(open(os.path.join(os.path.dirname(__file__), 'people.json'), encoding='utf-8'))
ids = {p['id']: p for p in people}
LF = '\n'

PROF = {  # diplomacy martial stewardship intrigue learning prowess
    'WAR': (5, 12, 5, 5, 4, 13), 'HERO': (6, 15, 5, 5, 4, 20), 'HEROINE': (7, 9, 5, 6, 5, 13),
    'MIN': (9, 4, 11, 8, 11, 4), 'GEN': (9, 11, 8, 7, 9, 9), 'EUN': (7, 3, 8, 13, 5, 3),
    'FAM': (8, 2, 7, 7, 6, 2), 'ROY': (7, 7, 7, 6, 7, 6), 'MYS': (6, 2, 5, 7, 16, 3),
    'REB': (6, 10, 5, 8, 4, 12), 'MAN': (4, 11, 3, 5, 3, 15),
}
SK = ('diplomacy', 'martial', 'stewardship', 'intrigue', 'learning', 'prowess')
FAITH = {'jingxue': 'confucian_faith', 'taipingdao': 'hd_han_taoism_faith', 'shangqing': 'shangqing_faith',
         'mahayana': 'mahayana_faith', 'dab_qhuas': 'dab_qhuas'}


def read(path):
    raw = open(path, 'rb').read()
    return raw.startswith(b'\xef\xbb\xbf'), raw.decode('utf-8-sig')


def write(path, text, bom=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + text.encode('utf-8'))


# ---------- 读现有人物（只取需要的父母/配偶）与王朝名键 ----------
need = set()
for p in people:
    for k in ('father', 'mother', 'spouse'):
        if p[k] and p[k] not in ids:
            need.add(p[k])
hist = {}
for f in glob.glob(P('history', 'characters', '*.txt')):
    if f.endswith('zz_hd_ff_characters.txt'):
        continue
    t = read(f)[1]
    for m in re.finditer(r'(?m)^([A-Za-z0-9_\.]+)\s*=\s*\{', t):
        if m.group(1) in need:
            seg = t[m.end():m.end() + 3000]
            g = lambda k: (re.search(r'(?m)^\s*' + k + r'\s*=\s*"?([A-Za-z0-9_]+)', seg) or [None, None])[1]
            b = re.search(r'(\d+)\.\d+\.\d+\s*=\s*\{\s*birth', seg)
            hist[m.group(1)] = dict(house=g('dynasty_house'), dyn=g('dynasty'), culture=g('culture'),
                                    birth=int(b.group(1)) if b else None)
missing = need - set(hist)
if missing:
    sys.exit('找不到人物：%s' % missing)
dyn_name = {}
for f in glob.glob(P('common', 'dynasties', '*.txt')):
    for m in re.finditer(r'(?m)^([A-Za-z0-9_]+)\s*=\s*\{[^{}]*?name\s*=\s*"?([A-Za-z0-9_]+)', read(f)[1]):
        dyn_name[m.group(1)] = m.group(2)

# ---------- 家族与文化 ----------
short = lambda pid: pid[len('hd_ff_'):]
new_dyns, new_houses = [], []
for p in people:  # 先处理非 house_of（父亲可能是本批人物）
    d = p['dyn']
    if not d:
        p['house'] = None
    elif d[0] == 'house':
        p['house'] = d[1]
    elif d[0] == 'newhouse':
        if d[1] not in dyn_name:
            sys.exit('王朝不存在：%s' % d[1])
        p['house'] = 'hd_ff_house_' + short(p['id'])
        new_houses.append((p['house'], dyn_name[d[1]], d[1]))
    elif d[0] == 'newdyn':
        dk = 'hd_ff_dyn_' + d[1]
        new_dyns.append((dk, 'dynn_hd_ff_' + d[1], d[2], d[3]))
        p['house'] = 'hd_ff_house_' + short(p['id'])
        new_houses.append((p['house'], 'dynn_hd_ff_' + d[1], dk))
for p in people:
    if p['dyn'] and p['dyn'][0] == 'house_of':
        f = p['father']
        p['house'] = ids[f]['house'] if f in ids else hist[f]['house']
        if not p['house']:
            sys.exit('父亲没有家族：%s' % f)
    if not p['culture']:
        f = p['father']
        p['culture'] = ids[f]['culture'] if f in ids else (hist[f]['culture'] or 'han')

# ---------- history ----------
H = ['# 按《三国人物阵营表_新版九大阵营分类》新增的缺失人物（2026-12-06，tools/hd_faction_fill/gen_faction_fill.py 生成，勿手改）', '']
for p in people:
    full = (p['sur'] or '') + p['given']
    H.append('# %s —— 表第%s行：%s / %s / %s' % (full, '、'.join(map(str, p['rows'])), *p['table']))
    H.append('%s = {' % p['id'])
    H.append('\tname = "hd_ff_name_%s"' % short(p['id']))
    if p['female']:
        H.append('\tfemale = yes')
    if p['house']:
        H.append('\tdynasty_house = "%s"' % p['house'])
    for k in ('father', 'mother'):
        if p[k]:
            H.append('\t%s = "%s"' % (k, p[k]))
    H.append('\tculture = "%s"' % p['culture'])
    H.append('\trite = "%s"' % p['rite'])
    for k, v in zip(SK, PROF[p['prof']]):
        H.append('\t%s = %d' % (k, v))
    H.append('\thealth = 5.5')
    H.append('\ttrait = historical_character')
    for t in p['traits']:
        H.append('\ttrait = %s' % t)
    H.append('\t%s = { birth = yes }' % p['birth'])
    if p['spouse']:
        H.append('\t%s = { add_spouse = %s }' % (p['marry'], p['spouse']))
    if p['reason']:
        H.append('\t%s = { death = { death_reason = %s } }' % (p['death'], p['reason']))
    else:
        H.append('\t%s = { death = yes }' % p['death'])
    H.append('}')
write(P('history', 'characters', 'zz_hd_ff_characters.txt'), LF.join(H) + LF)

# ---------- 王朝 / 家族 ----------
D = ['# 阵营表新增人物所需新姓王朝（2026-12-06 hd_ff）']
for dk, nk, zh, en in new_dyns:
    D += ['%s = { # %s' % (dk, zh), '\tname = "%s"' % nk, '\tculture = "han"', '}']
write(P('common', 'dynasties', 'zz_hd_ff_dynasties.txt'), LF.join(D) + LF)
HS = ['# 阵营表新增人物各自的家族（无已知亲属可挂；2026-12-06 hd_ff）']
for hk, nk, dk in new_houses:
    HS += ['%s = {' % hk, '\tname = "%s"' % nk, '\tdynasty = %s' % dk, '}']
write(P('common', 'dynasty_houses', 'zz_hd_ff_houses.txt'), LF.join(HS) + LF)

# ---------- 本地化 ----------
zh = ['l_simp_chinese:']
en = ['l_english:']
for p in people:
    k = 'hd_ff_name_' + short(p['id'])
    zh.append(' %s:0 "%s"' % (k, p['given']))
    en.append(' %s:0 "%s"' % (k, p['given_en']))
for dk, nk, z, e in new_dyns:
    zh.append(' %s:0 "%s"' % (nk, z))
    en.append(' %s:0 "%s"' % (nk, e))
write(P('localization', 'simp_chinese', 'zz_hd_ff_l_simp_chinese.yml'), LF.join(zh) + LF)
write(P('localization', 'english', 'zz_hd_ff_l_english.yml'), LF.join(en) + LF)

# ---------- 按年出场 ----------
EFF = P('common', 'scripted_effects', 'zz_hd_hbirth_generated_effects.txt')
ONA = P('common', 'on_action', 'zz_hd_hbirth_generated_on_actions.txt')
ebom, etxt = read(EFF)
obom, otxt = read(ONA)
eL = etxt.splitlines(keepends=True)
oL = otxt.splitlines(keepends=True)
eol = lambda l: l[len(l.rstrip('\r\n')):] or LF


def block_range(lines, head_re):
    for i, l in enumerate(lines):
        if re.match(head_re, l):
            d = 0
            for j in range(i, len(lines)):
                c = lines[j].split('#', 1)[0]
                d += c.count('{') - c.count('}')
                if d <= 0:
                    return i, j
    return None


def spawn_year_of(pid):  # 已有出场人物：所在年度桶
    for m in re.finditer(r'(?ms)^hd_hb_c(\d+)_effect = \{(.*?)^\}', etxt):
        if 'hd_hb_s_%s_effect = yes' % pid in m.group(2):
            return int(m.group(1))
    return None


cyears = set(int(y) for y in re.findall(r'(?m)^hd_hb_c(\d+)_effect = \{', etxt))
ymonths = {}
for m in re.finditer(r'(?ms)^hd_hb_y(\d+)_effect = \{(.*?)^\}', etxt):
    ymonths[int(m.group(1))] = re.findall(r'on_action = (hd_hb_o_\d+_\d+)', m.group(2))
has_eff = lambda pid: re.search(r'(?m)^hd_hb_s_%s_effect = \{' % re.escape(pid), etxt) is not None

reg = [p for p in people if int(p['birth'].split('.')[0]) >= 184]
regids = {p['id'] for p in reg}
by = lambda p: int(p['birth'].split('.')[0])
spawn = {}
for p in reg:
    b, d = by(p), int(p['death'].split('.')[0])
    spawn[p['id']] = b if d - b < 16 else b + 16
for _ in range(3):  # 配偶须先出场，妻子推后到配偶出场次年
    for p in reg:
        s = p['spouse']
        if not s:
            continue
        sy = spawn.get(s) if s in regids else spawn_year_of(s)
        if sy is not None and sy >= spawn[p['id']]:
            spawn[p['id']] = sy + 1
report = []
for p in reg:
    y = spawn[p['id']]
    y0 = y
    while not (y in cyears and ymonths.get(y)):
        y += 1
    if y != y0:
        report.append('%s 出场年 %d → %d（该年无出场桶）' % (p['id'], y0, y))
    spawn[p['id']] = y

# 被引用为父母/配偶、但出场时只设完成标记 d 的人：改设指针 p
ptr_patch, d_marks = set(), set()
for p in reg:
    for k in ('father', 'mother', 'spouse'):
        r = p[k]
        if r and r not in ids and has_eff(r):
            i, j = block_range(eL, r'^hd_hb_s_%s_effect = \{' % re.escape(r))
            for k2 in range(i, j + 1):
                old = 'set_global_variable = { name = hd_hb_d_%s value = yes }' % r
                if ('hd_hb_p_%s value = this } # hd_ff 改指针' % r) in eL[k2]:
                    d_marks.add(r)
                if old in eL[k2]:
                    eL[k2] = eL[k2].replace(old, 'set_global_variable = { name = hd_hb_p_%s value = this } # hd_ff 改指针' % r)
                    ptr_patch.add(r)
                    d_marks.add(r)
has_ptr = lambda r: r in regids or (has_eff(r) and ('hd_hb_p_%s value = this' % r) in ''.join(eL))


def scope_lines(r, scope, ind):
    out = []
    if True:
        out.append('%scharacter:%s ?= { save_scope_as = %s }' % (ind, r, scope))
    if has_ptr(r):
        out.append('%sif = { limit = { has_global_variable = hd_hb_p_%s } global_var:hd_hb_p_%s = { save_scope_as = %s } }' % (ind, r, r, scope))
    return out


T = ['# 阵营表新增人物的按年出场模板（2026-12-06 hd_ff，gen_faction_fill.py 生成）']
E = ['# 阵营表新增人物的按年出场单人效果（2026-12-06 hd_ff，gen_faction_fill.py 生成）',
     '# 由 hd_hb_c<年>_effect 与 hd_hb_o_<年>_<月> 调用；出场后一律设指针 hd_hb_p_<id>。']
for p in reg:
    pid = p['id']
    age = 0 if spawn[pid] == by(p) else spawn[pid] - by(p)
    T += ['%s = {' % ('hd_hb_t_' + pid), '\tname = "hd_ff_name_%s"' % short(pid), '\tage = %d' % age,
          '\tgender = %s' % ('female' if p['female'] else 'male'), '\tdynasty = none',
          '\tculture = culture:%s' % p['culture'], '\tfaith = faith:%s' % FAITH[p['rite']], '\trite = rite:%s' % p['rite']]
    T += ['\t%s = %d' % (k, v) for k, v in zip(SK, PROF[p['prof']])]
    T += ['\thealth = 5.5', '\trandom_traits = no', '\ttrait = historical_character']
    T += ['\ttrait = %s' % t for t in p['traits']] + ['}']
    E.append('# %d 生，%d 出场' % (by(p), spawn[pid]))
    E.append('hd_hb_s_%s_effect = {' % pid)
    E.append('\tif = {')
    E.append('\t\tlimit = { NOR = { has_global_variable = hd_hb_p_%s has_global_variable = hd_hb_d_%s } }' % (pid, pid))
    if p['father']:
        E += scope_lines(p['father'], 'hd_hb_father', '\t\t')
    if p['mother']:
        E += scope_lines(p['mother'], 'hd_hb_mother', '\t\t')
    if p['house']:
        f = p['father']
        fh = (ids[f]['house'] if f in ids else hist[f]['house']) if f else None
        follow = ' save_scope_as = hd_hb_follow' if fh == p['house'] else ''
        E.append('\t\thouse:%s ?= { save_scope_as = hd_hb_house%s }' % (p['house'], follow))
    E.append('\t\thd_hb_spawn_effect = { ID = %s }' % pid)
    E.append('\t\tscope:hd_hb_person ?= {')
    E.append('\t\t\tset_global_variable = { name = hd_hb_p_%s value = this }' % pid)
    if p['spouse']:
        E += scope_lines(p['spouse'], 'hd_hb_spouse', '\t\t\t')
        E.append('\t\t\thd_hb_try_marry_effect = yes')
    E.append('\t\t}')
    E.append('\t\thd_hb_clear_effect = yes')
    E.append('\t}')
    marks = [pid] + sorted(r for r in d_marks if r in (p['father'], p['mother'], p['spouse']))
    E.append('\tif = { limit = { always = no } # 只供脚本检查登记守卫标记，永不执行')
    E += ['\t\tset_global_variable = { name = hd_hb_d_%s value = yes }' % r for r in marks]
    E.append('\t}')
    E.append('}')
write(P('common', 'scripted_character_templates', 'zz_hd_ff_templates.txt'), LF.join(T) + LF)
write(P('common', 'scripted_effects', 'zz_hd_ff_hbirth_effects.txt'), LF.join(E) + LF)

# 年度桶 / 月度排期插行
added = 0
for p in reg:
    pid, y = p['id'], spawn[p['id']]
    line = '\thd_hb_s_%s_effect = yes # hd_ff' % pid
    i, j = block_range(eL, r'^hd_hb_c%d_effect = \{' % y)
    if not any(('hd_hb_s_%s_effect = yes' % pid) in l for l in eL[i:j + 1]):
        eL.insert(j, line + eol(eL[j]))
        added += 1
    oname = ymonths[y][0]
    i, j = block_range(oL, r'^%s = \{' % oname)
    if not any(('hd_hb_s_%s_effect = yes' % pid) in l for l in oL[i:j + 1]):
        oL.insert(j, line + eol(oL[j]))
        added += 1
write(EFF, ''.join(eL), ebom)
write(ONA, ''.join(oL), obom)

print('人物 %d（其中按年出场 %d），新王朝 %d，新家族 %d，桶插行 %d，改指针 %s' % (
    len(people), len(reg), len(new_dyns), len(new_houses), added, sorted(ptr_patch)))
for x in report:
    print(x)
for p in reg:
    print('  %s %s 出场 %d' % (p['id'], (p['sur'] or '') + p['given'], spawn[p['id']]))
