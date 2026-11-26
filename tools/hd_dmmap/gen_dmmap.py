# 大梦春秋 III（工坊 3828404105）特殊建筑映射进汉晋春秋（2026-11-25）
# 依据 placements.json（落点，已含冲突避让与史实修正）+ content.json（中英文本）+ content_ja_ko.json（日韩文本）生成：
#   common/buildings/zz_hd_dmmap_buildings.txt         新矿井(1.21 原版通用矿模板)/名山/津渡/关隘
#   common/buildings/00_China_special_buildings.txt    原地重写 jiaodong_golden_mines_01~04、xuzhou_iron_mines_01~04
#   common/districts/zz_hd_dmmap_districts.txt         district 包装
#   history/provinces/*.txt                            在落点地块条目里插入 special_district_slot（空槽）
#   localization/<lang>/zz_hd_dmmap_buildings_l_<lang>.yml  新键；已存在的同名键原地改值
# 可重复运行（幂等）。游戏运行时不要跑。
# 用法：python tools/hd_dmmap/gen_dmmap.py
import json, os, re, glob, sys, importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.abspath(os.path.join(HERE, '..', '..'))
VANILLA = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
DM = 'D:/SteamLibrary/steamapps/workshop/content/1158310/3828404105'
BOM = '\ufeff'

def rd(p):
    with open(p, encoding='utf-8-sig') as f: return f.read()
def wr(p, s, bom=True):
    """已存在的文件保留原有换行（CRLF/LF）与 BOM 有无；新文件 LF + BOM"""
    nl = '\n'
    if os.path.exists(p):
        raw = open(p, 'rb').read()
        bom = raw.startswith(b'\xef\xbb\xbf')
        if b'\r\n' in raw: nl = '\r\n'
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline=nl) as f: f.write((BOM if bom else '') + s)

def blocks_of(text):
    """顶层 key = { ... } -> (start, end, body)；跳过 # 注释里的括号"""
    out = {}
    for m in re.finditer(r'^([A-Za-z_0-9]+)\s*=\s*\{', text, re.M):
        i = m.end(); d = 1
        while d and i < len(text):
            c = text[i]
            if c == '#':
                j = text.find('\n', i); i = len(text) if j < 0 else j; continue
            if c == '{': d += 1
            elif c == '}': d -= 1
            i += 1
        out.setdefault(m.group(1), (m.start(), i, text[m.start():i]))
    return out

P = json.load(open(os.path.join(HERE, 'placements.json'), encoding='utf-8'))
C = json.load(open(os.path.join(HERE, 'content.json'), encoding='utf-8'))
JK = {}
if os.path.exists(os.path.join(HERE, 'content_ja_ko.json')):
    JK = json.load(open(os.path.join(HERE, 'content_ja_ko.json'), encoding='utf-8'))
else:
    print('警告：缺 content_ja_ko.json，日韩用英文顶替')

# ---------- 1.21 字段迁移表（复用 tools/migrate_121_tokens.py） ----------
spec = importlib.util.spec_from_file_location('m121', os.path.join(MOD, 'tools', 'migrate_121_tokens.py'))
m121 = importlib.util.module_from_spec(spec)
_argv = sys.argv; sys.argv = [sys.argv[0]]
try: spec.loader.exec_module(m121)
finally: sys.argv = _argv
def migrate(s):
    for pat, rep in m121.PAT: s = pat.sub(rep, s)
    return s

# ---------- 矿井：1.21 原版通用矿模板 ----------
VT = blocks_of(rd(VANILLA + '/common/buildings/special_buildings/00_special_mines.txt'))
TPL = {'copper': 'generic_copper_mines', 'silver': 'generic_silver_mines', 'gold': 'generic_gold_mines'}
def mine_chain(base, mineral):
    src = TPL.get(mineral, 'generic_copper_mines')
    src_good = {'generic_copper_mines': 'copper', 'generic_silver_mines': 'silver', 'generic_gold_mines': 'gold'}[src]
    out = []
    for lv in range(1, 5):
        b = VT[f'{src}_0{lv}'][2]
        b = b.replace(f'{src}_0', f'{base}_0')
        b = b.replace(f'trade_good_{src_good}_production_add', f'trade_good_{mineral}_production_add')
        b = b.replace(f'flag = special_mine_{src_good}', f'flag = special_mine\n\tflag = special_mine_{mineral}')
        out.append(b)
    return '\n\n'.join(out)

# ---------- 名山/津渡：大梦原数值迁 1.21 ----------
DMB = {}
for f in glob.glob(DM + '/common/buildings/*.txt'):
    for k, v in blocks_of(rd(f)).items(): DMB.setdefault(k, v[2])
ICON = {'icon_building_caravanserai.dds': 'old_buildings/caravanserai.dds'}
FERRY = {'fenglingdu_01', 'pujindu_01', 'longmendu_01'}
WA_POT = 'can_construct_potential = {\n\t\tbuilding_requirement_tribal = no\n\t\tscope:holder = { culture = { has_cultural_pillar = heritage_wa } }\n\t}'
WA_EN = 'is_enabled = {\n\t\tscope:holder = { culture = { has_cultural_pillar = heritage_wa } }\n\t}'
def replace_sub(b, key, new):
    """替换块内 key = { ... }（首个）"""
    m = re.search(r'\b' + key + r'\s*=\s*\{', b)
    if not m:
        return b
    i = m.end(); d = 1
    while d: d += {'{': 1, '}': -1}.get(b[i], 0); i += 1
    return b[:m.start()] + new + b[i:]
def special_block(k):
    b = DMB[k]
    b = re.sub(r'^[ \t]*type\s*=\s*special[ \t]*\r?\n', '', b, flags=re.M)
    b = migrate(b)
    b = re.sub(r'\btax_mult\b', 'commerce_tax_mult' if k in FERRY else 'all_tax_mult', b)
    b = re.sub(r'\bmonthly_income\b', 'monthly_civic_tax', b)
    def icon(m):
        n = m.group(1)
        if n in ICON: return f'type_icon = "{ICON[n]}"'
        return 'type_icon = "special_buildings/' + re.sub(r'^icon_structure_', '', n) + '"'
    b = re.sub(r'type_icon\s*=\s*"([^"]+)"', icon, b)
    if k in ('ame_no_mihashira_01', 'ama_no_iwato_01', 'tenson_descent_01'):
        b = replace_sub(b, 'can_construct_potential', WA_POT)
        b = replace_sub(b, 'is_enabled', WA_EN)
    b = b.replace('    ', '\t')
    return b

# ---------- 关隘：本mod四级 hd_pass 模板 ----------
PASSF = rd(MOD + '/common/buildings/zz_hd_pass_special_buildings.txt')
def pass_lines(tpl_prov, prov):
    ls = [l for l in PASSF.splitlines() if re.match(rf'hd_pass_p_{tpl_prov}_0[1-4] = ', l)]
    assert len(ls) == 4, tpl_prov
    return '\n\n'.join(l.replace(f'hd_pass_p_{tpl_prov}_', f'hd_pass_p_{prov}_') for l in ls)
MAJOR = {'linjin_01'}  # 大梦 fort_level>=3 → 大关档（同箕关 1064）；其余同栾古关 3449

# ---------- 组装 ----------
buildings, districts, slots, loc = [], [], [], {}   # loc: key -> {lang: text}
CAVE = 'gfx/interface/illustrations/event_scenes/fp3_cave.dds'
MOUNT = 'gfx/interface/illustrations/event_scenes/mountains.dds'
RIVER = 'gfx/interface/illustrations/event_scenes/bp3_riverside.dds'
CORR = 'gfx/interface/illustrations/event_scenes/tgp_chinese_corridor_day.dds'
def dist_block(name, prim, bg):
    return f'{name} = {{\n\tprimary_building = {prim}\n\ttype = special\n\tbackground = {{ reference = "{bg}" }}\n}}'
def L(key, zh, en, ja=None, ko=None):
    loc[key] = {'simp_chinese': zh, 'english': en, 'japanese': ja if ja is not None else en, 'korean': ko if ko is not None else en}
def jk(group, k, f):
    return JK.get(group, {}).get(k, {}).get(f)

REWRITE = {}   # 00_China_special_buildings.txt 原地重写
LN = C['level_name']
for x in P:
    cat, key, prov = x['cat'], x['key'], x['prov']
    if cat == 'MINE':
        base = key[:-3]; c = C['mine'][base]; g = c['mineral']
        text = mine_chain(base, g)
        dname = f'WJ_121_{base}_01_district'
        if base in ('xuzhou_iron_mines',):  # jiaodong_golden_mines 已并入原版胶东采矿点（2026-11-26）
            for blk in re.split(r'\n\n(?=\w+ = \{)', text):
                REWRITE[re.match(r'(\w+) =', blk).group(1)] = blk
        else:
            buildings.append(f'# {c["zh"]}（大梦 {x["dmname"]} → 本mod {prov} {x["pname"]}）\n' + text)
            districts.append(dist_block(dname, base + '_01', CAVE))
            L(f'building_type_{base}_01', c['zh'], c['en'], jk('mine', base, 'ja'), jk('mine', base, 'ko'))
            L(f'building_type_{base}_01_desc', c['zh_desc'], c['en_desc'], jk('mine', base, 'ja_desc'), jk('mine', base, 'ko_desc'))
            L(dname, f'$building_type_{base}_01$', f'$building_type_{base}_01$', f'$building_type_{base}_01$', f'$building_type_{base}_01$')
            jln = JK.get('level_name', {})
            for lv in range(4):
                nm = {'simp_chinese': LN['zh'][lv].format(n=c['zh']), 'english': LN['en'][lv].format(n=c['en'])}
                nm['japanese'] = jln['ja'][lv].format(n=jk('mine', base, 'ja')) if jln and jk('mine', base, 'ja') else nm['english']
                nm['korean'] = jln['ko'][lv].format(n=jk('mine', base, 'ko')) if jln and jk('mine', base, 'ko') else nm['english']
                loc[f'building_{base}_0{lv+1}'] = nm
                if lv == 0:
                    ref = f'$building_type_{base}_01_desc$'
                    loc[f'building_{base}_01_desc'] = {l: ref for l in ('simp_chinese', 'english', 'japanese', 'korean')}
                else:
                    ld = C['level_desc'][g]; jl = JK.get('level_desc', {}).get(g, {})
                    loc[f'building_{base}_0{lv+1}_desc'] = {'simp_chinese': ld['zh'][lv-1], 'english': ld['en'][lv-1],
                        'japanese': (jl.get('ja') or ld['en'])[lv-1], 'korean': (jl.get('ko') or ld['en'])[lv-1]}
        slots.append((prov, dname, c['zh']))
    elif cat in ('NAT', 'FERRY'):
        c = C['special'][key]
        buildings.append(f'# {c["zh"]}（大梦 {x["dmname"]} → 本mod {prov} {x["pname"]}）\n' + special_block(key))
        bg = RIVER if (cat == 'FERRY' or key in ('dayeze', 'zhaowang_return_01')) else MOUNT
        dname = f'WJ_121_{key}_district'
        districts.append(dist_block(dname, key, bg))
        for kk, f in ((f'building_{key}', ''), (f'building_type_{key}', '')):
            L(kk, c['zh'], c['en'], jk('special', key, 'ja'), jk('special', key, 'ko'))
        L(f'building_{key}_desc', c['zh_desc'], c['en_desc'], jk('special', key, 'ja_desc'), jk('special', key, 'ko_desc'))
        r = f'$building_{key}_desc$'; L(f'building_type_{key}_desc', r, r, r, r)
        r = f'$building_{key}$'; L(dname, r, r, r, r)
        slots.append((prov, dname, c['zh']))
    elif cat == 'PASS':
        c = C['pass'][key]
        buildings.append(f'# {c["zh"]}（大梦 {x["dmname"]} → 本mod {prov} {x["pname"]}）\n' + pass_lines(1064 if key in MAJOR else 3449, prov))
        dname = f'WJ_121_hd_pass_p_{prov}_01_district'
        districts.append(dist_block(dname, f'hd_pass_p_{prov}_01', CORR))
        for lv in range(1, 5):
            L(f'building_hd_pass_p_{prov}_0{lv}', c['zh'], c['en'], jk('pass', key, 'ja'), jk('pass', key, 'ko'))
            if lv == 1:
                L(f'building_hd_pass_p_{prov}_01_desc', c['zh_desc'], c['en_desc'], jk('pass', key, 'ja_desc'), jk('pass', key, 'ko_desc'))
            else:
                r = f'$building_hd_pass_p_{prov}_01_desc$'; L(f'building_hd_pass_p_{prov}_0{lv}_desc', r, r, r, r)
        r = f'$building_hd_pass_p_{prov}_01$'; L(dname, r, r, r, r)
        slots.append((prov, dname, c['zh']))
    elif cat == 'TK':
        slots.append((prov, f'WJ_121_{key}_district', key))

HEAD = '# 大梦春秋 III（工坊 3828404105）特殊建筑映射，tools/hd_dmmap/gen_dmmap.py 生成，勿手改\n'
wr(MOD + '/common/buildings/zz_hd_dmmap_buildings.txt', HEAD + '\n\n'.join(buildings) + '\n')
wr(MOD + '/common/districts/zz_hd_dmmap_districts.txt', HEAD + '\n\n'.join(districts) + '\n')

# 原地重写招远金矿/徐州铁矿
fp = MOD + '/common/buildings/00_China_special_buildings.txt'
t = rd(fp)
for k in sorted(REWRITE, key=lambda k: -blocks_of(t)[k][0]):
    s, e, _ = blocks_of(t)[k]
    t = t[:s] + REWRITE[k] + t[e:]
wr(fp, t)

# 地块历史插空槽
hist = {}
for f in sorted(glob.glob(MOD + '/history/provinces/*.txt')):
    for m in re.finditer(r'^(\d+)\s*=\s*\{', rd(f), re.M):
        hist.setdefault(int(m.group(1)), []).append(f)
missing, multi = [], []
byfile = {}
for prov, dname, nm in slots:
    fs = hist.get(prov)
    if not fs: missing.append((prov, dname, nm)); continue
    if len(fs) > 1: multi.append((prov, [os.path.basename(f) for f in fs]))
    byfile.setdefault(fs[-1], []).append((prov, dname, nm))
for f, items in byfile.items():
    t = rd(f)
    for prov, dname, nm in items:
        m = re.search(rf'^{prov}\s*=\s*\{{[^\n]*\n', t, re.M)
        blk_end = t.find('\n}', m.end())
        if f'special_district_slot = {dname}' in t[m.start():blk_end]: continue
        t = t[:m.end()] + f'\tspecial_district_slot = {dname}\n' + t[m.end():]
    wr(f, t)
if missing:
    body = HEAD + '\n'.join(f'# {nm}\n{p} = {{\n\tspecial_district_slot = {d}\n}}' for p, d, nm in missing) + '\n'
    wr(MOD + '/history/provinces/zz_hd_dmmap_province_slots.txt', body)

# 本地化：已存在的键原地改值，其余进新文件
# 1.21 键名：建筑等级名/描述用 X / X_desc（不带 building_ 前缀），building_type_X 不变
def k121(k):
    return k[len('building_'):] if k.startswith('building_') and not k.startswith('building_type_') else k
def v121(v):
    return re.sub(r'\$building_(?!type_)', '$', v)
loc = {k121(k): {l: v121(t) for l, t in v.items()} for k, v in loc.items()}

for lang in ('simp_chinese', 'english', 'japanese', 'korean'):
    done = set()
    for f in glob.glob(MOD + f'/localization/{lang}/**/*.yml', recursive=True) + glob.glob(MOD + f'/localization/replace/**/*_l_{lang}.yml', recursive=True):
        if os.path.basename(f).startswith('zz_hd_dmmap_'): continue
        t = rd(f)
        def sub(m):
            k = m.group(2)
            if k in loc:
                done.add(k); v = loc[k][lang].replace('"', '“')
                return f'{m.group(1)}{k}:{m.group(3)} "{v}"'
            return m.group(0)
        nt = re.sub(r'^([ \t]+)([\w\.\-]+):(\d*)[ \t]*"(?:[^"\\]|\\.)*"[^\n]*$', sub, t, flags=re.M)
        if nt != t: wr(f, nt)
    lines = [f'l_{lang}:', f' # 大梦春秋特殊建筑映射，tools/hd_dmmap/gen_dmmap.py 生成']
    for k, v in loc.items():
        if k in done: continue
        lines.append(f' {k}:0 "{v[lang].replace(chr(34), "“")}"')
    wr(MOD + f'/localization/{lang}/zz_hd_dmmap_buildings_l_{lang}.yml', '\n'.join(lines) + '\n')
    print(lang, '原地改', len(done), '新增', len(loc) - len(done))

print('建筑块', len(buildings), 'district', len(districts), '空槽', len(slots), '无地块条目→新文件', len(missing), '多文件地块', multi)
