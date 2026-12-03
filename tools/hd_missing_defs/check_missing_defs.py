# -*- coding: utf-8 -*-
"""1.21 缺失定义离线检查（2026-11-30 日志修复）。

用法：
    python -I tools/hd_missing_defs/check_missing_defs.py [--rev HEAD] [--keys 头衔键清单.txt]
  --rev：按某个提交的 mod 文件检查（git show），用于对比修复前；默认读工作区。
  --keys：日志里 "Failed to fetch a valid landed title" 的键清单（每行一个）；缺省时用内置提取规则从
          title:xxx 引用里找汉晋 landed_titles 不存在的键。

检查项：
  1. 汉晋自有/同名覆盖文件里（common、events、tests 下 .txt），未注释的 title:<键> 都能在汉晋 landed_titles 解析。
     原版独有文件（汉晋未覆盖）按用户 2026-11-30 决定不新建覆盖，只统计不判失败；
     WJ_121_native_helpers.txt 为逐字原版副本（tests/compat_121.cjs 约束），同样只统计。
  2. 00_clothing_triggers.txt 的 faith:/rite:/religion: 引用都在汉晋宗教定义里。
  3. 加载集里 is_performing_council_task 的任务都有定义；各任务 monthly_on_action 都有 on_action 定义。
  4. NAdministrative 总督效率：MIN > 0（引擎要求）且 MIN <= MAX。
返回码：0 全部通过；1 有失败。
"""
import os
import re
import subprocess
import sys

sys.stdout.reconfigure(encoding='utf-8')
MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GAME = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
args = sys.argv[1:]
REV = args[args.index('--rev') + 1] if '--rev' in args else None
KEYS = args[args.index('--keys') + 1] if '--keys' in args else None
NATIVE_COPY = {'common/scripted_triggers/WJ_121_native_helpers.txt',
               'common/script_values/WJ_121_native_helpers.txt',
               'common/scripted_effects/WJ_121_native_helpers.txt'}

if REV:
    listing = subprocess.run(['git', '-C', MOD, 'ls-tree', '-r', '--name-only', REV],
                             capture_output=True, text=True, encoding='utf-8').stdout.split('\n')
    MOD_FILES = {p for p in listing if p.endswith('.txt')}
else:
    MOD_FILES = set()
    for sub in ('common', 'events', 'tests', 'history'):
        for d, _, fs in os.walk(os.path.join(MOD, sub)):
            for f in fs:
                if f.endswith('.txt'):
                    MOD_FILES.add(os.path.relpath(os.path.join(d, f), MOD).replace(os.sep, '/'))


_cat = None


def read_mod(rel):
    global _cat
    if REV:
        # git cat-file --batch：一个进程读完所有文件，避免逐个 git show 太慢
        if _cat is None:
            _cat = subprocess.Popen(['git', '-C', MOD, 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        _cat.stdin.write((f'{REV}:{rel}' + chr(10)).encode('utf-8'))
        _cat.stdin.flush()
        head = _cat.stdout.readline().split()
        if len(head) < 3 or head[1] == b'missing':
            return ''
        b = _cat.stdout.read(int(head[2]))
        _cat.stdout.read(1)
    else:
        b = open(os.path.join(MOD, rel), 'rb').read()
    return b.decode('utf-8-sig', errors='replace').replace('\r\n', '\n')


def read_game(rel):
    return open(os.path.join(GAME, rel), 'rb').read().decode('utf-8-sig', errors='replace').replace('\r\n', '\n')


def strip_comments(t):
    return re.sub(r'#[^\n]*', '', t)


def replace_paths():
    return set(re.findall(r'replace_path="([^"]+)"', read_mod('descriptor.mod')))


def load_set(folder):
    """有效加载集：mod 同路径覆盖原版；replace_path 只替换该目录本身（不递归）。返回 {rel: ('mod'|'van')}"""
    rp = replace_paths()
    out = {}
    if os.path.isdir(os.path.join(GAME, folder)):
        for d, _, fs in os.walk(os.path.join(GAME, folder)):
            rd = os.path.relpath(d, GAME).replace(os.sep, '/')
            if rd in rp:
                continue
            for f in fs:
                if f.endswith('.txt'):
                    out[rd + '/' + f] = 'van'
    for p in MOD_FILES:
        if p.startswith(folder + '/'):
            out[p] = 'mod'
    return out


def text(rel, src):
    return read_mod(rel) if src == 'mod' else read_game(rel)


def defined_keys(folder, depth0=True):
    keys = set()
    for rel, src in load_set(folder).items():
        t = strip_comments(text(rel, src))
        pat = r'(?m)^([A-Za-z0-9_\.\-]+)\s*=\s*\{' if depth0 else r'(?m)^\s*([A-Za-z0-9_\.\-]+)\s*=\s*\{'
        keys.update(re.findall(pat, t))
    return keys


fails = []

# 1. 头衔
titles = defined_keys('common/landed_titles', depth0=False)
if KEYS:
    want = {l.strip() for l in open(KEYS, encoding='utf-8') if l.strip()}
else:
    want = None
mod_hits, van_hits, native_hits = {}, {}, {}
for folder in ('common', 'events', 'tests'):
    for rel, src in load_set(folder).items():
        if rel.startswith('common/landed_titles/'):
            continue
        for i, line in enumerate(text(rel, src).split('\n'), 1):
            code = line.split('#', 1)[0]
            for k in re.findall(r'\btitle:([a-z]_[a-z0-9_]+)', code):
                if k in titles or (want is not None and k not in want):
                    continue
                bucket = native_hits if rel in NATIVE_COPY else (mod_hits if src == 'mod' else van_hits)
                bucket.setdefault(rel, []).append((i, k))
n_mod = sum(len(v) for v in mod_hits.values())
print(f'[1] 汉晋自有/覆盖文件失效头衔引用：{n_mod} 处 / {len(mod_hits)} 文件')
for rel, v in sorted(mod_hits.items()):
    print(f'    {rel}: ' + ', '.join(f'{k}@{i}' for i, k in v[:6]) + (' …' if len(v) > 6 else ''))
print(f'    （只统计）原版逐字副本 WJ_121_native_helpers：{sum(len(v) for v in native_hits.values())} 处；'
      f'原版独有文件：{sum(len(v) for v in van_hits.values())} 处 / {len(van_hits)} 文件')
if n_mod:
    fails.append('失效头衔引用')

# 2. 服饰触发器的宗教引用
faiths = set()
rites = set()
religions = set()
for rel, src in load_set('common/religion/faith_types').items():
    faiths.update(re.findall(r'(?m)^([a-z0-9_]+)\s*=\s*\{', strip_comments(text(rel, src))))
for rel, src in load_set('common/religion/rite_types').items():
    rites.update(re.findall(r'(?m)^([a-z0-9_]+)\s*=\s*\{', strip_comments(text(rel, src))))
for rel, src in load_set('common/religion/religion_types').items():
    religions.update(re.findall(r'(?m)^([a-z0-9_]+)\s*=\s*\{', strip_comments(text(rel, src))))
ct = strip_comments(read_mod('common/scripted_triggers/00_clothing_triggers.txt'))
bad = sorted({f'faith:{k}' for k in re.findall(r'\bfaith:([a-z0-9_]+)', ct) if k not in faiths}
             | {f'rite:{k}' for k in re.findall(r'\brite:([a-z0-9_]+)', ct) if k not in rites}
             | {f'religion:{k}' for k in re.findall(r'\breligion:([a-z0-9_]+)', ct) if k not in religions})
print(f'[2] 服饰触发器宗教引用未解析：{bad or "无"}')
steppe = re.search(r'(?ms)^portrait_religious_steppe_trigger = \{.*?^\}', ct).group(0)
buddhist = re.search(r'(?ms)^portrait_religious_buddhist_trigger = \{.*?^\}', ct).group(0)
if 'rite = rite:old_bon' not in steppe or 'rite:old_bon' not in buddhist:
    bad.append('old_bon 礼仪未在草原/佛教分支互斥')
    print('    old_bon 礼仪未在草原（正判）/佛教（排除）分支互斥')
if bad:
    fails.append('服饰宗教引用')

# 3. 议会任务
tasks = set()
on_actions = set()
monthly = []
for rel, src in load_set('common/council_tasks').items():
    t = strip_comments(text(rel, src))
    tasks.update(re.findall(r'(?m)^([a-z0-9_]+)\s*=\s*\{', t))
    monthly += re.findall(r'monthly_on_action\s*=\s*([a-z0-9_]+)', t)
for rel, src in load_set('common/on_action').items():
    on_actions.update(re.findall(r'(?m)^([a-z0-9_]+)\s*=\s*\{', strip_comments(text(rel, src))))
used = {}
for folder in ('common', 'events'):
    for rel, src in load_set(folder).items():
        for k in re.findall(r'is_performing_council_task\s*=\s*([a-z0-9_]+)', strip_comments(text(rel, src))):
            used.setdefault(k, rel)
miss_t = sorted(k for k in used if k not in tasks)
miss_o = sorted(set(m for m in monthly if m not in on_actions))
print(f'[3] 未定义的议会任务：{[(k, used[k]) for k in miss_t] or "无"}；任务 monthly_on_action 未定义：{miss_o or "无"}')
if miss_t or miss_o:
    fails.append('议会任务')

# 4. 总督效率边界
d = strip_comments(read_mod('common/defines/00_defines.txt'))
mn = float(re.search(r'GOVERNOR_EFFICIENCY_MIN\s*=\s*(-?[\d.]+)', d).group(1))
mx = float(re.search(r'GOVERNOR_EFFICIENCY_MAX\s*=\s*(-?[\d.]+)', d).group(1))
ok = 0 < mn <= mx
print(f'[4] GOVERNOR_EFFICIENCY_MIN={mn} MAX={mx}：{"通过" if ok else "失败（须 0 < MIN <= MAX）"}')
if not ok:
    fails.append('总督效率边界')

print('结果：' + ('全部通过' if not fails else '失败 ' + '、'.join(fails)))
sys.exit(1 if fails else 0)
