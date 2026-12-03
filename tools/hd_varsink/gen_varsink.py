# -*- coding: utf-8 -*-
"""
hd_varsink 生成器：压制 error.log 里 jomini_effect.cpp 的
  「X 'name' is set but is never used」/「X 'name' is used but is never set」提示。

背景（2026-11-30 日志 19:20 局）：这份约 2,460 条的清单在每次读档、存档、重载时
都会被引擎整份重刷一遍（那一局刷了 37 次，共 90,506 条），直接把 error.log 顶到
10 万上限。引擎行为改不了，只能缩小清单本身。

做法照抄原版 events/error_suppression_events.txt：孤儿隐藏事件（orphan = yes，
永不触发，但引擎静态校验时算作“已用”），在里面
  - 对「设了没用」的名字写一次读取（has_variable / has_global_variable / flag 比较 / exists scope）
  - 对「用了没设」的名字写一次设置（set_variable / set_global_variable / save_scope_as ...）
事件从不执行，所以对游戏逻辑零影响。

分诊规则：
  1. 名字在原版脚本里出现（原版名字）：只收「原版里那份文件被本 mod 清空/替换掉」导致的
     （例：本 mod 清空了 frankokratia、temujin、历史人物效果等西方内容）；其余原版自报的不管。
  2. 本 mod 自有、设了没用：全部收（加只读占位）。
  3. 本 mod 自有、用了没设：只收三类——
       a. 回退查找族：wj_hchar_*、hd_hb_p_*（读取前都有 has_global_variable / ?= / exists 保护）
       b. 纯清理：只出现在 remove_* / clear_*_list 里
       c. 界面提供：名字出现在 gui/*.gui（AddScope/MakeScopeFlag 等，引擎看不到）
     其余可能是真 bug，不收，写进 report。

用法：
  python tools/hd_varsink/gen_varsink.py <error.log 快照路径>
输出：
  events/zz_hd_varsink_events.txt（utf-8-bom）
  tools/hd_varsink/report.txt（各组前后条数、未收名单）

累积：收进占位的名字记在 tools/hd_varsink/names.tsv，重跑时并入（占位生效后新日志不会再报它们）。
自动剔除：旧名单方向与新日志相反的（真实 set/读取被删，占位反过来报错）、名字在 mod 和原版里都已不存在的。
重跑只需：python tools/hd_varsink/gen_varsink.py <新 error.log 快照>（别直接读游戏开着时的 logs 目录）。
"""
import os
import re
import sys
import collections

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.normpath(os.path.join(HERE, '..', '..'))
VANILLA = r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game"
OUT = os.path.join(MOD, 'events', 'zz_hd_varsink_events.txt')
REPORT = os.path.join(HERE, 'report.txt')
NAMES = os.path.join(HERE, 'names.tsv')   # 累积名单：类别\t名字\tSET/USED\t收录类别

LOG_RE = re.compile(r"jomini_effect\.cpp:\d+\]: (\w[\w ]*?) '([^']*)' is (set but is never used|used but is never set)")
TOK = re.compile(r'[A-Za-z_][A-Za-z0-9_]*')
VALID = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')

GLOBAL_OPS = {'set_global_variable', 'has_global_variable', 'global_var:', 'remove_global_variable',
              'change_global_variable', 'clear_global_variable_list', 'add_to_global_variable_list',
              'has_global_variable_list', 'is_target_in_global_variable_list'}
LOCAL_OPS = {'set_variable', 'has_variable', 'var:', 'remove_variable', 'change_variable',
             'add_character_flag', 'has_character_flag', 'remove_character_flag',
             'clear_variable_list', 'add_to_variable_list', 'has_variable_list', 'is_target_in_variable_list'}
LIST_OPS = {'clear_variable_list', 'add_to_variable_list', 'has_variable_list', 'is_target_in_variable_list',
            'clear_global_variable_list', 'add_to_global_variable_list', 'has_global_variable_list',
            'is_target_in_global_variable_list'}
CLEANUP_OPS = {'remove_variable', 'remove_global_variable', 'remove_character_flag',
               'clear_variable_list', 'clear_global_variable_list'}
FALLBACK_FAMILIES = re.compile(r'^(wj_hchar_|hd_hb_p_)')


def read(p):
    return open(p, encoding='utf-8-sig', errors='replace').read()


def walk(root, dirs, exts):
    for d in dirs:
        for dp, dn, fn in os.walk(os.path.join(root, d)):
            for f in fn:
                if f.endswith(exts):
                    p = os.path.join(dp, f)
                    yield os.path.relpath(p, root).replace(os.sep, '/'), p


def main(logpath):
    entries = collections.Counter()
    for line in open(logpath, encoding='utf-8', errors='replace'):
        m = LOG_RE.search(line)
        if m:
            entries[(m.group(1), m.group(2), 'SET' if m.group(3).startswith('set') else 'USED')] += 1
    # 累积名单：上次收进占位的名字（占位生效后新日志里不会再报，所以必须沿用）
    old = {}
    if os.path.exists(NAMES):
        for line in open(NAMES, encoding='utf-8'):
            p = line.rstrip('\n').split('\t')
            if len(p) == 4:
                old[(p[0], p[1], p[2])] = p[3]
    names = {k[1] for k in entries} | {k[1] for k in old}

    # 原版：每个名字出现在哪些文件
    vfiles = collections.defaultdict(set)
    for rel, p in walk(VANILLA, ['common', 'events', 'history'], ('.txt',)):
        t = re.sub(r'#[^\n]*', '', read(p))
        for x in set(TOK.findall(t)) & names:
            vfiles[x].add(rel)
    rp = [l.split('"')[1] for l in open(os.path.join(MOD, 'descriptor.mod'), encoding='utf-8')
          if l.startswith('replace_path')]

    # 本 mod：每个名字的出现位置与写法
    forms = collections.defaultdict(collections.Counter)
    in_gui = set()
    in_mod = set()
    templates = set()   # 带 $参数$ 的拼名模板，如 hd_j16_$KEY$_skip
    TPL = re.compile(r'[A-Za-z0-9_]*\$[A-Za-z0-9_]+\$[A-Za-z0-9_$]*')
    for rel, p in walk(MOD, ['common', 'events', 'history', 'gui'], ('.txt', '.gui')):
        if rel == 'events/zz_hd_varsink_events.txt':
            continue
        t = read(p)
        for m in TPL.findall(t):
            lit = re.sub(r'\$[A-Za-z0-9_]+\$', '', m)
            if len(lit) >= 4:
                templates.add('^' + re.sub(r'\\\$[A-Za-z0-9_]+\\\$', r'\\w+', re.escape(m)) + '$')
        toks = set(TOK.findall(t)) & names
        if not toks:
            continue
        in_mod |= toks
        if rel.startswith('gui/'):
            in_gui |= toks
            continue
        for line in t.split('\n'):
            line = line.split('#', 1)[0]
            for n in set(TOK.findall(line)) & toks:
                for m in re.finditer(r'(\w+)\s*=\s*(?:\{\s*name\s*=\s*)?' + re.escape(n) + r'\b', line):
                    forms[n][m.group(1)] += 1
                for m in re.finditer(r'(\w+):' + re.escape(n) + r'\b', line):
                    forms[n][m.group(1) + ':'] += 1

    modcache = {}

    def mod_has(rel, n):
        if rel not in modcache:
            p = os.path.join(MOD, rel)
            modcache[rel] = read(p) if os.path.exists(p) else None
        t = modcache[rel]
        if t is None:
            return None
        return re.search(r'\b' + re.escape(n) + r'\b', t) is not None

    def stubbed(n):
        out = []
        for f in vfiles.get(n, ()):
            h = mod_has(f, n)
            if h is False or (h is None and os.path.dirname(f) in rp):
                out.append(f)
        return out

    take = {}       # key -> group label
    skipped = {}    # key -> reason
    # 反转：旧名单靠「读」占位的名字，新日志报「用了没设」（真 set 被删了），或反之 -> 两边都不要
    inverted = set()
    for (kind, n, typ) in old:
        opp = 'USED' if typ == 'SET' else 'SET'
        if (kind, n, opp) in entries:
            inverted.add((kind, n))
    tpl_re = [re.compile(x) for x in templates]

    def alive(n):
        return n in in_mod or n in vfiles or any(r.match(n) for r in tpl_re)

    dropped_old = []
    for k, lab in old.items():
        if k in entries:
            continue
        if (k[0], k[1]) in inverted:
            dropped_old.append((k, '反转（真实 set/读取已删）'))
        elif not alive(k[1]):
            dropped_old.append((k, '名字已不存在'))
        else:
            take[k] = lab
    for k in entries:
        kind, n, typ = k
        if (kind, n) in inverted:
            skipped[k] = '占位反转：旧占位与新日志方向相反，已撤下占位'
            continue
        if not VALID.match(n):
            skipped[k] = '名字不是合法标识符'
            continue
        if n in vfiles:
            st = stubbed(n)
            if st:
                take[k] = 'vanilla_stubbed'
            else:
                skipped[k] = '原版自报（原版文件未被本 mod 清空）'
            continue
        if typ == 'SET':
            take[k] = 'mod_set_unused'
            continue
        f = set(forms.get(n, {}))
        if FALLBACK_FAMILIES.match(n):
            take[k] = 'mod_used_fallback'
        elif f and f <= CLEANUP_OPS:
            take[k] = 'mod_used_cleanup'
        elif n in in_gui:
            take[k] = 'mod_used_gui'
        else:
            skipped[k] = '本 mod 用了没设，可能是真 bug（写法：%s）' % (','.join(sorted(f)) or '动态拼名/未找到')

    def scope_of(n):
        f = set(forms.get(n, {}))
        g, l = bool(f & GLOBAL_OPS), bool(f & LOCAL_OPS)
        lst = bool(f & LIST_OPS)
        if not g and not l:
            g = l = True
        return g, l, lst

    reads_g, reads_l, reads_gl, reads_ll = [], [], [], []
    sets_g, sets_l, sets_gl, sets_ll = [], [], [], []
    flag_reads, flag_sets, et_reads, et_sets, lt_sets = [], [], [], [], []
    for k in sorted(take, key=lambda x: (x[0], x[1])):
        kind, n, typ = k
        if kind == 'Variable':
            g, l, lst = scope_of(n)
            if typ == 'SET':
                if lst:
                    if g: reads_gl.append(n)
                    if l: reads_ll.append(n)
                else:
                    if g: reads_g.append(n)
                    if l: reads_l.append(n)
            else:
                if lst:
                    if g: sets_gl.append(n)
                    if l: sets_ll.append(n)
                else:
                    if g: sets_g.append(n)
                    if l: sets_l.append(n)
        elif kind == 'Flag':
            (flag_reads if typ == 'SET' else flag_sets).append(n)
        elif kind == 'Event target':
            (et_reads if typ == 'SET' else et_sets).append(n)
        elif kind == 'List target':
            if typ == 'USED':
                lt_sets.append(n)
            else:
                skipped[k] = '列表目标设了没用（未实现）'
        else:
            skipped[k] = '未知类别'

    def chunk(lst, size=200):
        for i in range(0, len(lst), size):
            yield lst[i:i + size]

    L = []
    w = L.append
    w('# 本文件由 tools/hd_varsink/gen_varsink.py 生成，勿手改；日志变了重跑生成器。')
    w('# 作用：压制 error.log 的 "set but is never used / used but is never set" 提示（见生成器说明）。')
    w('# 仿原版 events/error_suppression_events.txt：孤儿隐藏事件，永不触发，对游戏逻辑零影响。')
    w('')
    w('namespace = hd_varsink')
    w('')
    w('# 设了没用 -> 只读占位')
    w('hd_varsink.0001 = {')
    w('\thidden = yes')
    w('\torphan = yes')
    w('\timmediate = {')
    for op, lst in (('has_global_variable', reads_g), ('has_variable', reads_l),
                    ('has_global_variable_list', reads_gl), ('has_variable_list', reads_ll)):
        for ch in chunk(lst):
            w('\t\tif = {')
            w('\t\t\tlimit = {')
            w('\t\t\t\tOR = {')
            for n in ch:
                w('\t\t\t\t\t%s = %s' % (op, n))
            w('\t\t\t\t}')
            w('\t\t\t}')
            w('\t\t}')
    if et_reads:
        for ch in chunk(et_reads):
            w('\t\tif = {')
            w('\t\t\tlimit = {')
            w('\t\t\t\tOR = {')
            for n in ch:
                w('\t\t\t\t\texists = scope:%s' % n)
            w('\t\t\t\t}')
            w('\t\t\t}')
            w('\t\t}')
    for ch in chunk(flag_reads + ['hd_varsink_dummy']):
        w('\t\tif = {')
        w('\t\t\tlimit = {')
        w('\t\t\t\tOR = {')
        for n in ch:
            w('\t\t\t\t\tvar:hd_varsink_dummy ?= flag:%s' % n)
        w('\t\t\t\t}')
        w('\t\t\t}')
        w('\t\t}')
    w('\t}')
    w('}')
    w('')
    w('# 用了没设 -> 设置占位（事件永不触发，不会真的设上）')
    w('hd_varsink.0002 = {')
    w('\thidden = yes')
    w('\torphan = yes')
    w('\timmediate = {')
    w('\t\tset_variable = { name = hd_varsink_dummy value = flag:hd_varsink_dummy }')
    for n in sets_g:
        w('\t\tset_global_variable = %s' % n)
    for n in sets_l:
        w('\t\tset_variable = %s' % n)
    for n in sets_gl:
        w('\t\tadd_to_global_variable_list = { name = %s target = root }' % n)
    for n in sets_ll:
        w('\t\tadd_to_variable_list = { name = %s target = root }' % n)
    for n in flag_sets:
        w('\t\tset_variable = { name = hd_varsink_dummy value = flag:%s }' % n)
    for n in et_sets:
        w('\t\tsave_scope_as = %s' % n)
    for n in lt_sets:
        w('\t\tadd_to_list = %s' % n)
    w('\t}')
    w('}')
    with open(OUT, 'w', encoding='utf-8-sig', newline='\n') as fh:
        fh.write('\n'.join(L) + '\n')
    with open(NAMES, 'w', encoding='utf-8', newline='\n') as fh:
        for k in sorted(take):
            fh.write('%s\t%s\t%s\t%s\n' % (k[0], k[1], k[2], take[k]))

    # 报告
    def pat(n):
        p = re.sub(r'\d+', 'N', n)
        return re.sub(r'^(wj_hchar|hd_hb_p|had_cid|hd_hev|nick_SanGong|WJ_ty_bd|WJ_council|WJ_minister|wj_ty|WJ_ty|hd_hi|hd_jN|WJ_dead)_.*', r'\1_*', p)
    total = sum(entries.values())
    g_take = collections.Counter()
    g_all = collections.Counter()
    for k, v in entries.items():
        key = (k[0], pat(k[1]), k[2])
        g_all[key] += v
        if k in take:
            g_take[key] += v
    by_label = collections.Counter()
    for k, lab in take.items():
        by_label[lab] += entries[k]
    R = []
    R.append('日志：%s' % logpath)
    R.append('提示总条数 %d，唯一名 %d；收进占位 %d 个名字 / 日志条数 %d；未收 %d 个名字 / %d 条' % (
        total, len(entries), len(take), sum(entries[k] for k in take), len(skipped), sum(entries[k] for k in skipped)))
    R.append('沿用旧名单 %d 名；从旧名单剔除 %d 名' % (sum(1 for k in take if k in old and k not in entries), len(dropped_old)))
    for k, why in dropped_old:
        R.append('  剔除 %s\t%s\t%s\t%s' % (k[0], k[1], k[2], why))
    R.append('')
    R.append('按收录类别：')
    for lab, v in by_label.most_common():
        R.append('  %-20s %6d 条  %4d 名' % (lab, v, sum(1 for k in take if take[k] == lab)))
    R.append('')
    R.append('按模式（前 60）：前 -> 后')
    for key, v in g_all.most_common(60):
        R.append('  %6d -> %6d  %s' % (v, v - g_take[key], key))
    R.append('')
    R.append('未收名单（原因）：')
    by_reason = collections.defaultdict(list)
    for k, why in skipped.items():
        by_reason[why.split('（')[0]].append((k, why, entries[k]))
    for r, lst in sorted(by_reason.items(), key=lambda x: -sum(e[2] for e in x[1])):
        R.append('== %s：%d 名 / %d 条' % (r, len(lst), sum(e[2] for e in lst)))
        for k, why, v in sorted(lst, key=lambda e: (e[0][0], e[0][1])):
            R.append('  %s\t%s\t%s\t%d\t%s' % (k[0], k[1], k[2], v, why))
    with open(REPORT, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('\n'.join(R) + '\n')
    print('\n'.join(R[:12]))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else r"D:/Temp/hd_log_snapshot_2026-11-30_1920/error.log")
