# -*- coding: utf-8 -*-
"""2026-12-04 西藏导入：把 IR mod 2501265160 的西藏、喜马拉雅九区投影到本 mod，外加滇藏、川藏两条茶马古道走廊。

用法：在 mod 根目录运行  python tools/hd_tibet/gen_tibet.py
可重跑：已写过的条目跳过；第一次运行把原文件备份到 docs/西藏导入_备份_20261204/。
输入（同目录，由 build_data.py 等离线脚本生成，见 README 段落）：
  tibet_partition.npz  ids = 新省份编号（0 = 不改），x0/y0 = 窗口左上角（provinces.png 像素坐标）
  tibet_data.json      省份/县/郡/王国的键、四语名、地形、文化、产品

用户拍板（2026-12-04）：
- 范围 = IR tibet_region + himalayan_region 九区陆地省（去掉 IR 无人区 uninhabitable），只画在本 mod 的不可通行山地像素上；
  IR 荒地/不可通行（22 块）按 IR 形状导入为新的不可通行省。
- 东侧两条走廊：滇藏（遂久/姑复 → 芒康 → 邦达 → 波密，邦达分支到昌都）、川藏（严道/汉嘉 → 理塘 → 巴塘 → 芒康），
  沿途单线，每一步只有一个男爵领。
- 头衔 = 3~4 省一县；e_tibet 下新设象雄、发羌两王国。
  同日二次拍板（merge_duchies.py 已改 tibet_data.json）：12 郡并为 4 郡——
  象雄王国：象雄（象雄+苏伐剌拏瞿呾罗+波伦）、羌塘（羌塘+珠穆朗玛+藏）；
  发羌王国：拉萨（拉萨+雅砻+苏毗）、白狼（走廊白狼+摩沙+槃木，不再挂益州/宁州）。
- 名称 = IR 简中名照用；走廊名自拟（报告列出供改）。
- 文化：象雄/羌塘/苏伐剌拏瞿呾罗 zhangzhung；苏毗/拉萨/雅砻 sumpa；藏/珠穆朗玛 tsangpa；波伦（吉尔吉特）照抄最近邻省莎车；
  走廊 qiang；信仰 old_bon（波伦照抄邻省 mahayana）。
- 开局：本脚本不写头衔历史；由 tools/hd_jpfill/gen_jpfill.py 给每郡补一位虚构首领，之后重跑 tools/hd_popclean/gen_protect.py。
自定（报告里列明）：县治 tribal_holding + province_size = 1，其余 none；地形按坡度（≥1.5 山地、≥1.0 丘陵，
否则拉萨/雅砻/藏为平原、其余草原）；冬季/气候/美术分区照抄青海最高的 2788（severe_winter）；不可通行美术分区照抄 7115；
县产品按区手定，再按产品文件头的地形规则过滤替换。
"""
import json, os, re, shutil
from collections import Counter
import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
HERE = os.path.dirname(os.path.abspath(__file__))
BACKUP = 'docs/西藏导入_备份_20261204'
TAG = '2026-12-04 西藏导入'
SRC = 2788        # 气候、冬季、美术分区照抄（青海最高县，severe_winter）
SRC_IMP = 7115    # 不可通行省的美术分区照抄

DATA = json.load(open(os.path.join(HERE, 'tibet_data.json'), encoding='utf-8'))
PROV = DATA['provinces']
PB = {p['id']: p for p in PROV}
LAND = [p['id'] for p in PROV if p['kind'] == 'land']
IMP = [p['id'] for p in PROV if p['kind'] == 'imp']
NEWIDS = [p['id'] for p in PROV]
COUNTY = DATA['counties']
DUCHY = DATA['duchies']
KING = DATA['kingdoms']
CAPS = {c['bars'][0] for c in COUNTY}
CORR_DUCHY_AFTER = {d['key']: d['after'] for d in DUCHY if d.get('after')}


def rd(p):
    return open(p, encoding='utf-8-sig', newline='').read()


def has_bom(p):
    return open(p, 'rb').read(3) == b'\xef\xbb\xbf'


def wr(p, s, like=None):
    """按原文件的 BOM/换行写回。s 内部一律用 \\n。"""
    like = like or p
    bom = has_bom(like) if os.path.exists(like) else True
    crlf = os.path.exists(like) and b'\r\n' in open(like, 'rb').read(200000)
    if crlf:
        s = s.replace('\r\n', '\n').replace('\n', '\r\n')
    open(p, 'w', encoding='utf-8-sig' if bom else 'utf-8', newline='').write(s)


def load(p):
    return rd(p).replace('\r\n', '\n')


PEER_LOC = [
    'localization/english/custom_localization/zz_tr_WJ_peerage_title_suffixes_l_english.yml',
    'localization/japanese/custom_localization/WJ_peerage_title_suffixes_l_japanese.yml',
    'localization/korean/custom_localization/WJ_peerage_title_suffixes_l_korean.yml',
    'localization/simp_chinese/custom_localization/WJ_peerage_title_suffixes_l_simp_chinese.yml',
]
LOCATORS = ('activities', 'building_locators', 'combat_locators', 'other_stack_locators',
            'player_stack_locators', 'siege_locators', 'special_building_locators')
TOUCH = [
    'map_data/provinces.png', 'map_data/definition.csv', 'map_data/default.map', 'map_data/climate.txt',
    'map_data/geographical_regions/dm_visual_region.txt',
    'common/landed_titles/01_landed_titles.txt', 'common/landed_titles/02_hd_vanilla_e_tibet.txt',
    'common/province_terrain/00_province_terrain.txt', 'common/province_terrain/01_province_properties.txt',
    'common/province_terrain/zz_county_painter.txt',
    'common/flavorization/WJ_peerage_title_suffixes.txt',
    'common/trade/county_potential_trade_goods/county_potential_trade_goods.txt',
] + PEER_LOC + ['gfx/map/map_object_data/%s.txt' % k for k in LOCATORS]
if not os.path.isdir(BACKUP):
    for p in TOUCH:
        d = os.path.join(BACKUP, os.path.dirname(p))
        os.makedirs(d, exist_ok=True)
        shutil.copy2(p, os.path.join(BACKUP, p))
    print('backup ->', BACKUP)

# ---------- 0. 颜色
defs = {}
for line in open('map_data/definition.csv', encoding='utf-8'):
    q = line.strip().split(';')
    if len(q) >= 5 and q[0].isdigit():
        defs[int(q[0])] = (int(q[1]), int(q[2]), int(q[3]))
img = np.array(Image.open('map_data/provinces.png').convert('RGB'))
H = img.shape[0]
rng = np.random.default_rng(20261204)
if all(i in defs for i in NEWIDS):
    PCOL = {i: defs[i] for i in NEWIDS}
else:
    key = (img[..., 0].astype(np.int32) << 16) | (img[..., 1].astype(np.int32) << 8) | img[..., 2]
    used = set(np.unique(key).tolist()) | {(r << 16) | (g << 8) | b for r, g, b in defs.values()}
    del key
    PCOL = {}
    for i in NEWIDS:
        while True:
            c = tuple(int(v) for v in rng.integers(20, 236, 3))
            k = (c[0] << 16) | (c[1] << 8) | c[2]
            if k not in used:
                used.add(k); PCOL[i] = c; break
TCOL = {t: tuple(int(v) for v in rng.integers(40, 220, 3))
        for t in [k['key'] for k in KING] + [d['key'] for d in DUCHY] + [c['key'] for c in COUNTY]}

# ---------- 1. provinces.png：只改本 mod 不可通行山地的像素
imp_ids = set()
for line in open('map_data/default.map', encoding='utf-8-sig'):
    line = line.split('#')[0]
    m = re.match(r'\s*impassable_mountains\s*=\s*(RANGE|LIST)\s*\{([^}]*)\}', line)
    if m:
        n = list(map(int, m.group(2).split()))
        imp_ids |= set(range(n[0], n[1] + 1)) if m.group(1) == 'RANGE' else set(n)
z = np.load(os.path.join(HERE, 'tibet_partition.npz'))
ids, x0, y0 = z['ids'].astype(np.int32), int(z['x0']), int(z['y0'])
win = img[y0:y0 + ids.shape[0], x0:x0 + ids.shape[1]]
todo = ids > 0
lut = np.zeros((max(NEWIDS) + 1, 3), np.uint8)
for i in NEWIDS:
    lut[i] = PCOL[i]
tk = win[todo].astype(np.int32)
tk = (tk[:, 0] << 16) | (tk[:, 1] << 8) | tk[:, 2]
want = lut[ids[todo]].astype(np.int32)
want = (want[:, 0] << 16) | (want[:, 1] << 8) | want[:, 2]
if not (tk == want).all():
    c2id = {(r << 16) | (g << 8) | b: i for i, (r, g, b) in defs.items()}
    u = np.unique(tk[tk != want]).tolist()
    bad = [(k, c2id.get(k)) for k in u if c2id.get(k) not in imp_ids]
    assert not bad, '目标像素里有非不可通行山地的省份：%s' % bad[:10]
    win[todo] = lut[ids[todo]]
    Image.fromarray(img).save('map_data/provinces.png')
    print('provinces.png painted', int(todo.sum()))
del tk, want

# ---------- 2. definition.csv
p = 'map_data/definition.csv'
s = open(p, encoding='utf-8', newline='').read()
add = ''.join('%d;%d;%d;%d;%s;x;\n' % (i, *PCOL[i], PB[i]['defname']) for i in NEWIDS if i not in defs)
if add:
    assert max(defs) == NEWIDS[0] - 1, max(defs)
    open(p, 'w', encoding='utf-8', newline='').write(s + add)
print('definition +', add.count('\n'))

# ---------- 3. default.map：新不可通行省
p = 'map_data/default.map'
s = load(p)
miss = [i for i in IMP if i not in imp_ids]
if miss:
    last = list(re.finditer(r'(?m)^impassable_mountains\s*=.*\n', s))[-1]
    s = s[:last.end()] + 'impassable_mountains = LIST { %s }\t# %s（tools/hd_tibet）\n' % (' '.join(map(str, miss)), TAG) + s[last.end():]
    wr(p, s)
print('default.map impassable +', len(miss))


# ---------- 4. landed_titles
def block_end(s, start):
    j = s.index('{', start) + 1
    d = 1
    while d:
        d += (s[j] == '{') - (s[j] == '}'); j += 1
    return j


def duchy_lines(d, t):
    out = ['%s%s = {  # %s：%s（tools/hd_tibet）' % (t, d['key'], TAG, d['zh']),
           '%s\tcolor = { %d %d %d }' % (t, *TCOL[d['key']]),
           '%s\tcapital = %s' % (t, d['cap']), '',
           '%s\tcan_be_named_after_dynasty = no' % t]
    for ck in d['counties']:
        c = [x for x in COUNTY if x['key'] == ck][0]
        out.append('%s\t%s = {  # %s' % (t, ck, c['zh']))
        out.append('%s\t\tcolor = { %d %d %d }' % (t, *TCOL[ck]))
        for i in c['bars']:
            out += ['%s\t\tb_uuii_p_%d = {  # %s' % (t, i, PB[i]['zh']),
                    '%s\t\t\tcolor = { %d %d %d }' % (t, *PCOL[i]),
                    '%s\t\t\tprovince = %d' % (t, i),
                    '%s\t\t}' % t]
        out.append('%s\t}' % t)
    out.append('%s}' % t)
    return out


p = 'common/landed_titles/01_landed_titles.txt'
s = load(p)
for d in DUCHY:
    if d['key'] not in CORR_DUCHY_AFTER or re.search(r'(?m)^\s*%s\s*=' % d['key'], s):
        continue
    m = re.search(r'(?m)^(\t*)%s\s*=\s*\{' % CORR_DUCHY_AFTER[d['key']], s)
    eol = s.index('\n', block_end(s, m.start())) + 1
    s = s[:eol] + '\n'.join(duchy_lines(d, m.group(1))) + '\n' + s[eol:]
wr(p, s)
p = 'common/landed_titles/02_hd_vanilla_e_tibet.txt'
s = load(p)
if not re.search(r'(?m)^\s*k_hdtb_', s):
    m = re.search(r'(?m)^e_tibet\s*=\s*\{', s)
    j = block_end(s, m.start()) - 1          # e_tibet 的右括号
    out = ['']
    for k in KING:
        out += ['\t%s = {  # %s：%s（tools/hd_tibet）' % (k['key'], TAG, k['zh']),
                '\t\tcolor = { %d %d %d }' % TCOL[k['key']],
                '\t\tcapital = %s' % k['cap'], '',
                '\t\tcan_be_named_after_dynasty = no']
        for dk in k['duchies']:
            out += duchy_lines([d for d in DUCHY if d['key'] == dk][0], '\t\t')
        out.append('\t}')
    s = s[:j].rstrip('\n') + '\n' + '\n'.join(out) + '\n' + s[j:]
    wr(p, s)
print('landed_titles ok')

# ---------- 5. 省份历史（只写陆地）
out = ['# %s（生成器 tools/hd_tibet/gen_tibet.py）：县治 tribal_holding + hd_ss，余为空地' % TAG, '']
for c in COUNTY:
    out.append('## %s %s' % (c['key'], c['zh']))
    for i in c['bars']:
        b = PB[i]
        cap = i in CAPS
        out.append('%d = {  # %s%s' % (i, b['zh'], '（县治）' if cap else ''))
        if cap:
            out.append('\tprovince_size = 1\t# hd_ss')
        out.append('\tculture = %s' % b['culture'])
        out.append('\trite = %s' % b['rite'])
        out.append('\tholding = %s' % ('tribal_holding' if cap else 'none'))
        out.append('}')
wr('history/provinces/zz_hd_tibet_provinces.txt', '\n'.join(out) + '\n',
   like='history/provinces/zz_hd_rinan_provinces.txt')
print('history ok')

# ---------- 6. 地形 / 冬季（只写陆地）
p = 'common/province_terrain/00_province_terrain.txt'
s = load(p)
have = set(re.findall(r'(?m)^(\d+)\s*=', s))
add = ''.join('%d=%s\n' % (i, PB[i]['terrain']) for i in LAND if str(i) not in have)
if add:
    wr(p, s.rstrip('\n') + '\n# %s（tools/hd_tibet，按坡度）\n' % TAG + add)
for p in ('common/province_terrain/01_province_properties.txt', 'common/province_terrain/zz_county_painter.txt'):
    s = load(p)
    m = re.search(r'(?m)^%d\s*=\s*\{([^}]*)\}' % SRC, s)
    add = ''.join('%d = {%s}\n' % (i, m.group(1)) for i in LAND if not re.search(r'(?m)^%d\s*=' % i, s))
    if add:
        wr(p, s.rstrip('\n') + '\n' + add)
print('terrain ok')


# ---------- 7. 气候、美术分区
def add_to_lists(p, pat, src, new):
    s = rd(p)

    def rep(m):
        nums = m.group(2).split()
        if str(src) not in nums:
            return m.group(0)
        extra = [str(i) for i in new if str(i) not in nums]
        if not extra:
            return m.group(0)
        return m.group(1) + m.group(2).rstrip() + ' ' + ' '.join(extra) + ' ' + m.group(3)
    s2 = re.sub(pat, rep, s)
    if s2 != s:
        open(p, 'w', encoding='utf-8-sig' if has_bom(p) else 'utf-8', newline='').write(s2)


add_to_lists('map_data/climate.txt', r'(\w+\s*=\s*\{)([^}]*)(\})', SRC, LAND)
add_to_lists('map_data/geographical_regions/dm_visual_region.txt', r'(provinces\s*=\s*\{)([^}]*)(\})', SRC, LAND)
add_to_lists('map_data/geographical_regions/dm_visual_region.txt', r'(provinces\s*=\s*\{)([^}]*)(\})', SRC_IMP, IMP)
print('climate/visual ok')

# ---------- 8. 本地化（四语）
LANG = {'simp_chinese': 'zh', 'english': 'en', 'japanese': 'ja', 'korean': 'ko'}
for lang, col in LANG.items():
    lines = ['l_%s:' % lang, ' # %s（tools/hd_tibet/gen_tibet.py）' % TAG]
    for t in KING + DUCHY + COUNTY:
        lines.append(' %s: "%s"' % (t['key'], t[col]))
        lines.append(' %s_adj: "%s"' % (t['key'], t[col]))
    for i in LAND:
        lines.append(' b_uuii_p_%d: "%s"' % (i, PB[i][col]))
        lines.append(' b_uuii_p_%d_adj: "%s"' % (i, PB[i][col]))
    p = 'localization/%s/zz_hd_tibet_l_%s.yml' % (lang, lang)
    open(p, 'w', encoding='utf-8-sig', newline='').write('\n'.join(lines) + '\n')
print('loc ok')

# ---------- 9. 爵号后缀（县、郡；王国无此机制）
TIT = [('county', c['key']) for c in COUNTY] + [('duchy', d['key']) for d in DUCHY]
p = 'common/flavorization/WJ_peerage_title_suffixes.txt'
s = load(p)
add = ''.join('WJ_peer_suffix_%s = { type = title tier = %s priority = 901 governments = { celestial_government } '
              'titles = { %s } flavourization_rules = { top_liege = no } }\n' % (k, tier, k)
              for tier, k in TIT if 'WJ_peer_suffix_%s ' % k not in s)
if add:
    wr(p, s.rstrip('\n') + '\n' + add)
for p in PEER_LOC:
    s = load(p)
    add = ''.join(' WJ_peer_suffix_%s:0 "[GetTitleByKey(\'%s\').Custom(\'WJ_Peer%sSuffix\')]"\n'
                  % (k, k, tier.capitalize()) for tier, k in TIT if 'WJ_peer_suffix_%s:' % k not in s)
    if add:
        wr(p, s.rstrip('\n') + '\n' + add)
print('peerage ok')

# ---------- 10. 县产品：按产品文件头的地形规则过滤（县地形 = 过半男爵领），缺的按候补补足 3 项
NO = {  # 地形 -> 不出的产品
    'mountains': {'cattle', 'grain', 'horses', 'wood'},
    'hills': {'horses', 'wood'},
    'steppe': {'wood'},
    'plains': {'stone', 'wood'},
}
SPARE = ['wool', 'medicaments', 'furs', 'salt', 'stone', 'millet']
subs = []
for c in COUNTY:
    t = Counter(PB[i]['terrain'] for i in c['bars']).most_common(1)[0][0]
    gs = [g for g in c['goods'] if g not in NO.get(t, set())]
    drop = [g for g in c['goods'] if g not in gs]
    for g in SPARE:
        if len(gs) >= 3:
            break
        if g not in gs and g not in NO.get(t, set()):
            gs.append(g)
    if drop:
        subs.append('%s(%s,%s): %s -> %s' % (c['key'], c['zh'], t, '/'.join(c['goods']), '/'.join(gs)))
    c['goods_final'] = gs
p = 'common/trade/county_potential_trade_goods/county_potential_trade_goods.txt'
s = load(p)
for good in sorted({g for c in COUNTY for g in c['goods_final']}):
    cs = [c['key'] for c in COUNTY if good in c['goods_final']]
    m = re.search(r'(?m)^trade_good_%s = \{\n\tcounties = \{\n' % good, s)
    assert m, good
    j = s.index('\n\t}', m.end())
    if re.search(r'\b%s\b' % cs[0], s[m.end():j]):
        continue
    s = s[:j] + '\n\t\t%s\t# %s，手定' % (' '.join(cs), TAG) + s[j:]
wr(p, s)
print('trade goods ok;', len(subs), 'substitutions')
for x in subs:
    print('  ', x)

# ---------- 11. 定位器（只给陆地；按省切片算距离变换，不缓存整窗）
OFF = {'activities': (-8, 0), 'building_locators': (0, 0), 'combat_locators': (-4, -7),
       'other_stack_locators': (4, -7), 'player_stack_locators': (-4, 7), 'siege_locators': (8, 0),
       'special_building_locators': (4, 7)}
objs = ndimage.find_objects(ids)
POS = {}
for i in LAND:
    sl = objs[i - 1]
    ys = slice(max(sl[0].start - 3, 0), sl[0].stop + 3)
    xs = slice(max(sl[1].start - 3, 0), sl[1].stop + 3)
    m = ids[ys, xs] == i
    dt = ndimage.distance_transform_edt(m)
    r, c = np.unravel_index(np.argmax(dt), dt.shape)
    yy, xx = np.where(dt >= 2)
    for kind, (dx, dz) in OFF.items():
        tx, ty = c + dx, r - dz
        j = np.argmin((xx - tx) ** 2 + (yy - ty) ** 2)
        POS[(i, kind)] = (xx[j] + xs.start + x0, H - (yy[j] + ys.start + y0))
ENTRY = ('\t\t{\n\t\t\tid=%d\n\t\t\tposition={ %.6f 0.000000 %.6f }\n\t\t\trotation={ 0.000000 0.000000 0.000000 1.000000 }\n'
         '\t\t\tscale={ 1.000000 1.000000 1.000000 }\n\t\t}\n')
for kind in OFF:
    p = 'gfx/map/map_object_data/%s.txt' % kind
    s = rd(p)
    have = set(map(int, re.findall(r'id=(\d+)', s)))
    add = ''.join(ENTRY % ((i,) + POS[(i, kind)]) for i in LAND if i not in have)
    if add:
        j = s.rstrip().rfind('}')
        j = s.rstrip()[:j].rstrip().rfind('}')
        s = s[:j].rstrip('\t') + add + '\t' + s[j:]
        open(p, 'w', encoding='utf-8-sig' if has_bom(p) else 'utf-8', newline='').write(s)
print('locators ok')
