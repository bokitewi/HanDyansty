# 测试用：生成「一键建成全部特殊建筑并升到最高级」的控制台事件（2026-11-25）
# 依据：
#   history/provinces/*.txt 里的 special_district_slot 与预建 districts（本 mod replace_path，只读 mod）
#   佛教东传生成效果里写死省份的特殊地区（common/scripted_effects/zz_hd_fo_*.txt）
#   开局/决议脚本里运行时补的槽位（丝路四市、太学）——见 EXTRA
#   common/districts（mod 覆盖原版同名键）→ primary_building
#   common/buildings（mod 覆盖原版同名键）→ next_building 链，取最末一级
# 输出：events/test_events/zz_hd_sbtest_events.txt
# 游戏里用法：控制台 event hd_sbtest.1
# 增删特殊建筑/槽位后重跑：python tools/hd_sbtest/gen_sbtest.py
import os, re, glob

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.abspath(os.path.join(HERE, '..', '..'))
VANILLA = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
YF = 'D:/SteamLibrary/steamapps/workshop/content/1158310/3680914955'  # 营造法式（必需依赖）
OUT = os.path.join(MOD, 'events', 'test_events', 'zz_hd_sbtest_events.txt')

# 运行时才开的槽位：(省份写法, 地区键)
EXTRA = [
    ('title:c_uuii_p_867.title_province', 'changan_market_01_district'),
    ('title:c_uuii_p_6454.title_province', 'WJ_121_uuii_loulan_market_01_district'),
    ('title:c_uuii_p_6152.title_province', 'WJ_121_khotan_market_01_district'),
    ('title:c_uuii_p_5024.title_province', 'WJ_121_uuii_dayuan_market_01_district'),
    ('title:b_uuii_p_785.title_province', 'WJ_121_TK_HD_TaiXue_lv1_district'),  # 太学（洛阳）
]

def rd(p):
    with open(p, encoding='utf-8-sig', errors='replace') as f:
        return f.read()

def strip_comments(t):
    return re.sub(r'#[^\n]*', '', t)

def top_blocks(text):
    text = strip_comments(text)
    out = []
    for m in re.finditer(r'^([A-Za-z_0-9.\-]+)\s*=\s*\{', text, re.M):
        i = m.end(); d = 1
        while d and i < len(text):
            c = text[i]
            if c == '{': d += 1
            elif c == '}': d -= 1
            i += 1
        out.append((m.group(1), text[m.end():i - 1]))
    return out

def load_defs(sub):
    """原版 + 营造法式 + mod，同文件名 mod 整份覆盖，同键后加载者胜（按文件名排序近似加载顺序）"""
    files = {}
    for root in (VANILLA, YF, MOD):
        for p in glob.glob(os.path.join(root, sub, '**', '*.txt'), recursive=True):
            rel = os.path.relpath(p, os.path.join(root, sub)).replace('\\', '/')
            files[rel] = p
    defs = {}
    for rel in sorted(files, key=lambda r: os.path.basename(r)):
        for k, body in top_blocks(rd(files[rel])):
            defs[k] = body
    return defs

def field(body, name):
    m = re.search(r'\b' + name + r'\s*=\s*([A-Za-z_0-9]+)', body)
    return m.group(1) if m else None

districts = load_defs('common/districts')
buildings = load_defs('common/buildings')

def is_special(dkey):
    return dkey in districts and field(districts[dkey], 'type') == 'special' and not dkey.startswith('hd_sbtest_')

# 槽位：按文件名顺序，后者覆盖前者
#   special_district_slot = X 以及历史里预建的 districts = { district = { type = X } }（X 为特殊地区）
slots = {}
src = {}
def put(pid, dkey, where):
    if pid in slots and slots[pid] != dkey:
        print(f'省份 {pid} 槽位被覆盖：{slots[pid]}（{src[pid]}）→ {dkey}（{where}）')
    slots[pid] = dkey
    src[pid] = where
for p in sorted(glob.glob(os.path.join(MOD, 'history', 'provinces', '*.txt')), key=os.path.basename):
    for pid, body in top_blocks(rd(p)):
        if not pid.isdigit():
            continue
        for m in re.finditer(r'\bspecial_district_slot\s*=\s*([A-Za-z_0-9]+)', body):
            put(pid, m.group(1), os.path.basename(p))
        for m in re.finditer(r'\btype\s*=\s*([A-Za-z_0-9]+_district)\b', body):
            if is_special(m.group(1)) and pid not in slots:
                put(pid, m.group(1), os.path.basename(p) + '（预建）')

# 运行时脚本里写死省份的特殊地区（佛教东传等生成效果）：province:N = { ... add_special_district = X }
RUNTIME_FILES = glob.glob(os.path.join(MOD, 'common', 'scripted_effects', 'zz_hd_fo_*.txt'))
for p in RUNTIME_FILES:
    t = strip_comments(rd(p))
    for m in re.finditer(r'province:(\d+)\s*=\s*\{', t):
        i = m.end(); d = 1
        while d and i < len(t):
            d += (t[i] == '{') - (t[i] == '}'); i += 1
        k = re.search(r'add_special_district(?:_slot)?\s*=\s*([A-Za-z_0-9]+)', t[m.end():i])
        if k and m.group(1) not in slots:
            put(m.group(1), k.group(1), os.path.basename(p))

entries = [(f'province:{pid}', d) for pid, d in sorted(slots.items(), key=lambda x: int(x[0]))]
_have = {d for _, d in entries}
entries += [(w, d) for w, d in EXTRA if d not in _have]

def chain_top(b):
    seen = [b]
    while True:
        body = buildings.get(seen[-1])
        if body is None:
            return seen, False
        nxt = field(body, 'next_building')
        if not nxt or nxt in seen:
            return seen, True
        seen.append(nxt)

# 为什么不用 add_building 逐级升：add_building 要过建筑自身的 can_construct / is_enabled
# （据点等级、文化创新/时代、非部落、信仰/文化、圣地……），条件不满足就报
# "cannot be constructed in district" 并且什么都不做。add_special_district 不查这些条件，
# 所以给每条多级链生成一个「测试用地区」：照抄原地区定义，只把 primary_building 换成最高级，
# 再按原版比萨斜塔的做法 remove_district_type 原地区 → add_special_district 测试地区。
TEST_DIST_OUT = os.path.join(MOD, 'common', 'districts', 'zz_hd_sbtest_districts.txt')
MAX_TRY = 3

lines = []
bad = []
test_districts = {}   # 测试地区键 -> (原地区键, 最高级建筑)
for where, dkey in entries:
    if dkey not in districts:
        bad.append(f'{where}: 地区 {dkey} 未定义'); continue
    prim = field(districts[dkey], 'primary_building')
    if not prim:
        bad.append(f'{where}: 地区 {dkey} 无 primary_building'); continue
    chain, ok = chain_top(prim)
    if not ok:
        bad.append(f'{where}: 建筑 {chain[-1]} 未定义（链 {" > ".join(chain)}）'); continue
    top = chain[-1]
    label = where.replace('province:', '').replace('title:', '').replace('.title_province', '')
    t = '\t\t\t'
    steps = len(chain) - 1
    # 原地区逐级升级：引擎自己判建造条件（can_building_be_upgraded），不满足就不动、不报错
    up_real = (f'{t}\tif = {{ limit = {{ province_has_district = {dkey} }} while = {{ count = {steps} special_district = {{ '
               f'random_district_building = {{ limit = {{ is_primary_building = yes can_building_be_upgraded = yes }} upgrade_this_building = yes }} }} }} }}\n'
               if steps else '')
    body = [
        f'{t}if = {{ limit = {{ has_special_district_slot = no }} add_special_district_slot = {dkey} }}\n',
        # 第一步：原地按正常条件建成并逐级升级
        f'{t}# 1 原地正常建造\n',
        f'{t}if = {{ limit = {{ has_special_district = no }} add_special_district = {dkey} }}\n',
        up_real[1:] if up_real else '',
        # 第二步：没到最高级 → 转换地产（无据点/部落/游牧改城市，据点主建筑升满）后再建
        f'{t}if = {{\t# 2 不满足建成条件：转换地产后再建\n',
        f'{t}\tlimit = {{ NOT = {{ has_building = {top} }} }}\n',
        f'{t}\tif = {{\n',
        f'{t}\t\tlimit = {{ OR = {{ has_holding = no has_holding_type = tribal_holding has_holding_type = herder_holding has_holding_type = nomad_holding }} }}\n',
        f'{t}\t\tset_holding_type = city_holding\n',
        f'{t}\t}}\n',
        f'{t}\twhile = {{ count = 8 holding_district ?= {{ random_district_building = {{ limit = {{ is_primary_building = yes can_building_be_upgraded = yes }} upgrade_this_building = yes }} }} }}\n',
        f'{t}\tif = {{ limit = {{ has_special_district = no }} add_special_district = {dkey} }}\n',
        up_real,
        f'{t}\tif = {{ limit = {{ has_building = {top} }} change_global_variable = {{ name = hd_sbtest_conv add = 1 }} }}\n',
        f'{t}}}\n',
        f'{t}if = {{ limit = {{ has_building = {top} }} change_global_variable = {{ name = hd_sbtest_real add = 1 }} }}\n',
    ]
    if top != prim:
        # 第三步：转换地产后仍不满足（创新/时代/信仰/文化等）→ 换测试用地区，失败重试
        tkey = f'hd_sbtest_{top}_district'
        test_districts[tkey] = (dkey, top)
        body += [
            f'{t}set_variable = {{ name = hd_sbtest_try value = 0 }}\n',
            f'{t}while = {{\t# 3 仍不满足：换测试用地区，失败重试，最多 {MAX_TRY} 次\n',
            f'{t}\tlimit = {{ NOT = {{ has_building = {top} }} var:hd_sbtest_try < {MAX_TRY} }}\n',
            f'{t}\tchange_variable = {{ name = hd_sbtest_try add = 1 }}\n',
            f'{t}\tif = {{ limit = {{ province_has_district = {dkey} }} remove_district_type = {dkey} }}\n',
            f'{t}\tif = {{ limit = {{ province_has_district = {tkey} }} remove_district_type = {tkey} }}\n',
            f'{t}\tif = {{ limit = {{ has_special_district = no }} add_special_district = {tkey} }}\n',
            f'{t}\tif = {{ limit = {{ has_building = {top} }} change_global_variable = {{ name = hd_sbtest_alt add = 1 }} }}\n',
            f'{t}}}\n',
            f'{t}remove_variable = hd_sbtest_try\n',
        ]
    body += [
        f'{t}if = {{\n',
        f'{t}\tlimit = {{ has_building = {top} }}\n',
        f'{t}\tchange_global_variable = {{ name = hd_sbtest_count add = 1 }}\n',
        f'{t}}}\n',
        f'{t}else = {{\n',
        f'{t}\tchange_global_variable = {{ name = hd_sbtest_fail add = 1 }}\n',
        f'{t}\tdebug_log = "hd_sbtest FAIL {label} {top}"\n',
        f'{t}}}\n',
    ]
    body = [b for b in body if b]
    lines.append(f'\t\t{where} ?= {{\t# {len(chain)} 级 {prim} > {top}\n' + ''.join(body) + '\t\t}\n')

BOM = '﻿'
text = BOM + f'''# 测试脚本（自动生成，勿手改）：tools/hd_sbtest/gen_sbtest.py
# 控制台：event hd_sbtest.1
# 把全部 {len(lines)} 个特殊建筑槽位建成并到最高级，每处三步：
#   1 原地按正常建造条件建原地区、逐级升级（引擎判条件，不满足不报错）；
#   2 没到最高级 → 转换地产：无据点/部落/游牧据点改城市，据点主建筑升满，再建再升；
#   3 仍不满足（文化创新、时代、信仰、文化等）→ 换测试用地区（主建筑即最高级），失败重试 {MAX_TRY} 次。
# 测试用地区在 common/districts/zz_hd_sbtest_districts.txt；仍失败的写进 game.log（搜 "hd_sbtest FAIL"）。
# 已有别的（非本槽位）特殊地区的地块无法通用拆除，会记为失败。

namespace = hd_sbtest

hd_sbtest.1 = {{
	type = character_event
	hidden = yes
	immediate = {{
		set_global_variable = {{ name = hd_sbtest_count value = 0 }}
		set_global_variable = {{ name = hd_sbtest_fail value = 0 }}
		set_global_variable = {{ name = hd_sbtest_real value = 0 }}
		set_global_variable = {{ name = hd_sbtest_conv value = 0 }}
		set_global_variable = {{ name = hd_sbtest_alt value = 0 }}
{''.join(lines)}		debug_log = "hd_sbtest done"
		send_interface_toast = {{
			title = hd_sbtest_done_toast
			custom_tooltip = hd_sbtest_done_toast_desc
		}}
	}}
}}
'''
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write(text)

# 测试用地区：照抄原定义，只换 primary_building
dparts = [BOM + '# 测试用（自动生成，勿手改）：tools/hd_sbtest/gen_sbtest.py\n'
          '# 仅供 event hd_sbtest.1 使用：主建筑直接为最高级，绕过逐级建造条件。\n\n']
for tkey, (dkey, top) in sorted(test_districts.items()):
    body = re.sub(r'\bprimary_building\s*=\s*[A-Za-z_0-9]+', f'primary_building = {top}', districts[dkey], count=1)
    dparts.append(f'{tkey} = {{{body}}}\n\n')
with open(TEST_DIST_OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write(''.join(dparts))

def gv(n): return "[GetGlobalVariable('hd_sbtest_" + n + "').GetValue|0]"
for lang, t, d, dn in (
        ('simp_chinese', '特殊建筑测试：已建成',
         f'已建成并到最高级 {gv("count")} / {len(lines)} 处：原地正常建成 {gv("real")}（其中转换地产后建成 {gv("conv")}），'
         f'换测试用地区 {gv("alt")}；失败 {gv("fail")} 处（见 game.log「hd_sbtest FAIL」）。', '（测试）'),
        ('english', 'Special building test: built',
         f'Built at max level: {gv("count")} / {len(lines)} — normal {gv("real")} (after holding conversion {gv("conv")}), '
         f'test district {gv("alt")}; failed {gv("fail")} (see game.log "hd_sbtest FAIL").', ' (test)')):
    p = os.path.join(MOD, 'localization', lang, f'zz_hd_sbtest_l_{lang}.yml')
    out = [f'l_{lang}:\n hd_sbtest_done_toast:0 "{t}"\n hd_sbtest_done_toast_desc:0 "{d}"\n']
    for tkey, (dkey, top) in sorted(test_districts.items()):
        out.append(f' {tkey}:0 "$building_type_{top}${dn}"\n')
        out.append(f' {tkey}_desc:0 "$building_type_{top}_desc$"\n')
    with open(p, 'w', encoding='utf-8-sig', newline='\n') as f:
        f.write(''.join(out))

print(f'写出 {OUT}：{len(lines)} 处；测试用地区 {len(test_districts)} 个')
for b in bad:
    print('跳过', b)
