# -*- coding: utf-8 -*-
"""2026-12-03 日南新地块：把越南中部沿海一段 1x 荒地（7115）细化为日南郡 5 县 13 男爵领。

用法：在 mod 根目录运行  python tools/hd_rinan/gen_rinan.py
可重跑：已写过的条目跳过；第一次运行把原文件备份到 docs/日南新地块_备份_20261203/。

用户拍板（2026-12-03）：
- 范围 = 用户截图里的暗红沿海带（配准后约 4.2 万像素，全在 1x 上；北端另并入隔开成懽/可当的 589 蓝线 304 像素）。
- 划分 = EU5 地点投影定县界（锚点为 mod 中与 EU5 同名的交州/海南地块），每块内用高度梯度+噪声的
  Dijkstra 分水岭细切成男爵领，见 rinan_partition.npz（ids：7760–7772，x0/y0 为左上角）。
- 名称 = 晋代九德郡、日南郡县名，自北而南 九德/越裳/比景/朱吾/西卷；全部挂新建日南郡 d_rinan（交州之下）。
- 开局持有：本脚本不写头衔历史；改由 tools/hd_jpfill/gen_jpfill.py 给 12 个开局各补一位九真越虚构首领
  hd_jpfill_<开局>_rinan（独立部落，持日南郡并直领 5 县），之后重跑 tools/hd_popclean/gen_protect.py。
  （用户先选无主，后得知无主会报 "doesn't have a holder after history"、日本补全已因此改补首领，改选此法。）
自定（报告里列明）：文化信仰照抄成懽 6711（jiuzhenyue / baiyuefanlin）；县治 tribal_holding + province_size = 1，
其余 none；地形按平均高度（≥30 hills，否则 jungle；九德沿海平原 plains、横山 hills）；冬季照抄 6711；
县产品按邻县与丛林规则手定。
"""
import os, re, shutil
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
HERE = os.path.dirname(os.path.abspath(__file__))
BACKUP = 'docs/日南新地块_备份_20261203'
TAG = '2026-12-03 日南新地块'
SRC = 6711  # 成懽，照抄文化/信仰/冬季

# (id, 定义名, 简中, 英, 日, 韩, 地形)
BAR = [
    (7760, 'Rinan_Jiude',     '九德', 'Jiude',     '九徳', '구덕', 'plains'),
    (7761, 'Rinan_Puyang',    '浦阳', 'Puyang',    '浦陽', '포양', 'hills'),
    (7762, 'Rinan_Duxiao',    '都洨', 'Duxiao',    '都洨', '도효', 'hills'),
    (7763, 'Rinan_Yueshang',  '越裳', 'Yueshang',  '越裳', '월상', 'jungle'),
    (7764, 'Rinan_Yangsui',   '阳遂', 'Yangsui',   '陽遂', '양수', 'hills'),
    (7765, 'Rinan_Nanling',   '南陵', 'Nanling',   '南陵', '남릉', 'hills'),
    (7766, 'Rinan_Bijing',    '比景', 'Bijing',    '比景', '비경', 'jungle'),
    (7767, 'Rinan_Hengshan',  '横山', 'Hengshan',  '横山', '횡산', 'hills'),
    (7768, 'Rinan_Lingjiang', '灵江', 'Lingjiang', '霊江', '영강', 'jungle'),
    (7769, 'Rinan_Zhuwu',     '朱吾', 'Zhuwu',     '朱吾', '주오', 'hills'),
    (7770, 'Rinan_Ousu',      '区粟', 'Ousu',      '区粟', '구속', 'jungle'),
    (7771, 'Rinan_Xijuan',    '西卷', 'Xijuan',    '西巻', '서권', 'jungle'),
    (7772, 'Rinan_Shouling',  '寿泠', 'Shouling',  '寿泠', '수령', 'jungle'),
]
B = {b[0]: b for b in BAR}
# 县键 -> 男爵领（首个为县治）、县产品
COUNTY = [
    ('c_rinan_jiude',    [7760, 7761, 7762], ['rice', 'fish', 'salt']),
    ('c_rinan_yueshang', [7763, 7764, 7765], ['rice', 'fish', 'salt']),   # 过半 hills，按文件头规则不出木材
    ('c_rinan_bijing',   [7766, 7767, 7768], ['fish', 'salt', 'wood']),
    ('c_rinan_zhuwu',    [7769, 7770],       ['incense', 'ivory', 'fish']),  # hills/jungle 打平，不出木材
    ('c_rinan_xijuan',   [7771, 7772],       ['rice', 'incense', 'ivory', 'fish']),
]
DUCHY = ('d_rinan', 'c_rinan_xijuan', '日南', 'Rinan', '日南', '일남')
CAPS = {bars[0] for _, bars, _ in COUNTY}
NEWIDS = [b[0] for b in BAR]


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


TOUCH = [
    'map_data/provinces.png', 'map_data/definition.csv', 'map_data/climate.txt',
    'map_data/geographical_regions/dm_visual_region.txt',
    'common/landed_titles/01_landed_titles.txt',
    'common/province_terrain/00_province_terrain.txt', 'common/province_terrain/01_province_properties.txt',
    'common/province_terrain/zz_county_painter.txt',
    'common/flavorization/WJ_peerage_title_suffixes.txt',
    'common/trade/county_potential_trade_goods/county_potential_trade_goods.txt',
    'localization/english/custom_localization/zz_tr_WJ_peerage_title_suffixes_l_english.yml',
    'localization/japanese/custom_localization/WJ_peerage_title_suffixes_l_japanese.yml',
    'localization/korean/custom_localization/WJ_peerage_title_suffixes_l_korean.yml',
    'localization/simp_chinese/custom_localization/WJ_peerage_title_suffixes_l_simp_chinese.yml',
] + ['gfx/map/map_object_data/%s.txt' % k for k in (
    'activities', 'building_locators', 'combat_locators', 'other_stack_locators',
    'player_stack_locators', 'siege_locators', 'special_building_locators')]
if not os.path.isdir(BACKUP):
    for p in TOUCH:
        d = os.path.join(BACKUP, os.path.dirname(p))
        os.makedirs(d, exist_ok=True)
        shutil.copy2(p, os.path.join(BACKUP, p))
    print('backup ->', BACKUP)

# ---------- 0. 颜色：省份颜色避开 definition 与全图现有颜色；头衔颜色随机
defs = {}
for line in open('map_data/definition.csv', encoding='utf-8'):
    q = line.strip().split(';')
    if len(q) >= 5 and q[0].isdigit():
        defs[int(q[0])] = (int(q[1]), int(q[2]), int(q[3]))
img = np.array(Image.open('map_data/provinces.png').convert('RGB'))
H = img.shape[0]
rng = np.random.default_rng(20261203)
if all(i in defs for i in NEWIDS):
    PCOL = {i: defs[i] for i in NEWIDS}
else:
    key = (img[..., 0].astype(np.int32) << 16) | (img[..., 1].astype(np.int32) << 8) | img[..., 2]
    used = set(np.unique(key).tolist()) | {(r << 16) | (g << 8) | b for r, g, b in defs.values()}
    PCOL = {}
    for i in NEWIDS:
        while True:
            c = tuple(int(v) for v in rng.integers(20, 236, 3))
            k = (c[0] << 16) | (c[1] << 8) | c[2]
            if k not in used:
                used.add(k); PCOL[i] = c; break
TCOL = {t: tuple(int(v) for v in rng.integers(40, 220, 3)) for t in [DUCHY[0]] + [c for c, _, _ in COUNTY]}

# ---------- 1. provinces.png：只改原为 1x(10,10,10) 或 589(0,0,255) 的像素
z = np.load(os.path.join(HERE, 'rinan_partition.npz'))
ids, x0, y0 = z['ids'], int(z['x0']), int(z['y0'])
win = img[y0:y0 + ids.shape[0], x0:x0 + ids.shape[1]]
todo = ids > 0
cur = {i: (np.all(win == PCOL[i], axis=2) & (ids == i)).sum() for i in NEWIDS}
if sum(cur.values()) < todo.sum():
    ok = np.all(win == (10, 10, 10), axis=2) | np.all(win == (0, 0, 255), axis=2)
    for i in NEWIDS:
        ok |= np.all(win == PCOL[i], axis=2)
    assert ok[todo].all(), '目标像素里有非 1x/589 的颜色'
    for i in NEWIDS:
        win[ids == i] = PCOL[i]
    Image.fromarray(img).save('map_data/provinces.png')
    print('provinces.png painted', int(todo.sum()))

# ---------- 2. definition.csv
p = 'map_data/definition.csv'
s = open(p, encoding='utf-8', newline='').read()
add = ''.join('%d;%d;%d;%d;%s;x;\n' % (i, *PCOL[i], B[i][1]) for i in NEWIDS if i not in defs)
if add:
    assert max(defs) == NEWIDS[0] - 1, max(defs)
    open(p, 'w', encoding='utf-8', newline='').write(s + add)
print('definition +', add.count('\n'))

# ---------- 3. landed_titles：d_rinan 插在 d_jiuzhen 块之后（同属 k_uuii_jiaozhou）
p = 'common/landed_titles/01_landed_titles.txt'
s = load(p)
if not re.search(r'(?m)^\s*d_rinan\s*=', s):
    m = re.search(r'(?m)^(\t*)d_jiuzhen\s*=\s*\{', s)
    ind = m.group(1)
    j = m.end(); d = 1
    while d:
        d += (s[j] == '{') - (s[j] == '}'); j += 1
    eol = s.index('\n', j) + 1
    t = ind
    out = ['%sd_rinan = {  # %s：晋九德郡、日南郡五县（tools/hd_rinan）' % (t, TAG),
           '%s\tcolor = { %d %d %d }' % (t, *TCOL['d_rinan']),
           '%s\tcapital = %s' % (t, DUCHY[1]), '',
           '%s\tcan_be_named_after_dynasty = no' % t]
    for ck, bars, _ in COUNTY:
        out.append('%s\t%s = {' % (t, ck))
        out.append('%s\t\tcolor = { %d %d %d }' % (t, *TCOL[ck]))
        for i in bars:
            out += ['%s\t\tb_uuii_p_%d = {' % (t, i),
                    '%s\t\t\tcolor = { %d %d %d }' % (t, *PCOL[i]),
                    '%s\t\t\tprovince = %d' % (t, i),
                    '%s\t\t}' % t]
        out.append('%s\t}' % t)
    out.append('%s}' % t)
    s = s[:eol] + '\n'.join(out) + '\n' + s[eol:]
    wr(p, s)
print('landed_titles ok')

# ---------- 4. 省份历史
src = None
for f in sorted(os.listdir('history/provinces')):
    t = load(os.path.join('history/provinces', f))
    m = re.search(r'(?m)^%d\s*=\s*\{([^{}]*)\}' % SRC, t)
    if m:
        src = m.group(1)
assert src
kv = {k: re.search(r'(?m)^\s*%s\s*=\s*(\S+)' % k, src).group(1) for k in ('culture', 'rite')}
out = ['# %s（生成器 tools/hd_rinan/gen_rinan.py）：文化信仰照抄成懽 %d；县治 tribal_holding，余为空地' % (TAG, SRC), '']
for ck, bars, _ in COUNTY:
    out.append('## %s' % ck)
    for i in bars:
        cap = i in CAPS
        out.append('%d = {  # %s%s' % (i, B[i][2], '（县治）' if cap else ''))
        if cap:
            out.append('\tprovince_size = 1\t# hd_ss')
        out.append('\tculture = %s' % kv['culture'])
        out.append('\trite = %s' % kv['rite'])
        out.append('\tholding = %s' % ('tribal_holding' if cap else 'none'))
        out.append('}')
p = 'history/provinces/zz_hd_rinan_provinces.txt'
wr(p, '\n'.join(out) + '\n', like='history/provinces/zz_hd_lelang_new_baronies_provinces.txt')
print('history ok')

# ---------- 5. 地形 / 冬季
p = 'common/province_terrain/00_province_terrain.txt'
s = load(p)
have = set(re.findall(r'(?m)^(\d+)\s*=', s))
add = ''.join('%d=%s\n' % (i, B[i][6]) for i in NEWIDS if str(i) not in have)
if add:
    wr(p, s.rstrip('\n') + '\n' + add)
for p in ('common/province_terrain/01_province_properties.txt', 'common/province_terrain/zz_county_painter.txt'):
    s = load(p)
    m = re.search(r'(?m)^%d\s*=\s*\{([^}]*)\}' % SRC, s)
    add = ''.join('%d = {%s}\n' % (i, m.group(1)) for i in NEWIDS if not re.search(r'(?m)^%d\s*=' % i, s))
    if add:
        wr(p, s.rstrip('\n') + '\n' + add)
print('terrain ok')

# ---------- 6. 气候、美术分区：加进含 6711 的列表
def add_to_lists(p, pat):
    s = rd(p)
    def rep(m):
        nums = m.group(2).split()
        if str(SRC) not in nums:
            return m.group(0)
        extra = [str(i) for i in NEWIDS if str(i) not in nums]
        if not extra:
            return m.group(0)
        return m.group(1) + m.group(2).rstrip() + ' ' + ' '.join(extra) + ' ' + m.group(3)
    s2 = re.sub(pat, rep, s)
    if s2 != s:
        open(p, 'w', encoding='utf-8-sig' if has_bom(p) else 'utf-8', newline='').write(s2)
add_to_lists('map_data/climate.txt', r'(\w+\s*=\s*\{)([^}]*)(\})')
add_to_lists('map_data/geographical_regions/dm_visual_region.txt', r'(provinces\s*=\s*\{)([^}]*)(\})')
print('climate/visual ok')

# ---------- 7. 本地化（四语）
LANG = {'simp_chinese': 2, 'english': 3, 'japanese': 4, 'korean': 5}
DL = {'simp_chinese': 2, 'english': 3, 'japanese': 4, 'korean': 5}
for lang, col in LANG.items():
    lines = ['l_%s:' % lang, ' # %s（tools/hd_rinan/gen_rinan.py）' % TAG]
    lines.append(' %s: "%s"' % (DUCHY[0], DUCHY[DL[lang]]))
    lines.append(' %s_adj: "%s"' % (DUCHY[0], DUCHY[DL[lang]]))
    for ck, bars, _ in COUNTY:
        n = B[bars[0]][col]
        lines.append(' %s: "%s"' % (ck, n))
        lines.append(' %s_adj: "%s"' % (ck, n))
    for i in NEWIDS:
        lines.append(' b_uuii_p_%d: "%s"' % (i, B[i][col]))
        lines.append(' b_uuii_p_%d_adj: "%s"' % (i, B[i][col]))
    p = 'localization/%s/zz_hd_rinan_l_%s.yml' % (lang, lang)
    open(p, 'w', encoding='utf-8-sig', newline='').write('\n'.join(lines) + '\n')
print('loc ok')

# ---------- 8. 爵号后缀（flavorization + 四语 custom_localization）
TIT = [('county', ck) for ck, _, _ in COUNTY] + [('duchy', DUCHY[0])]
p = 'common/flavorization/WJ_peerage_title_suffixes.txt'
s = load(p)
add = ''.join('WJ_peer_suffix_%s = { type = title tier = %s priority = 901 governments = { celestial_government } '
              'titles = { %s } flavourization_rules = { top_liege = no } }\n' % (k, tier, k)
              for tier, k in TIT if 'WJ_peer_suffix_%s ' % k not in s)
if add:
    wr(p, s.rstrip('\n') + '\n' + add)
for p in TOUCH[10:14]:
    s = load(p)
    add = ''.join(' WJ_peer_suffix_%s:0 "[GetTitleByKey(\'%s\').Custom(\'WJ_Peer%sSuffix\')]"\n'
                  % (k, k, tier.capitalize()) for tier, k in TIT if 'WJ_peer_suffix_%s:' % k not in s)
    if add:
        wr(p, s.rstrip('\n') + '\n' + add)
print('peerage ok')

# ---------- 9. 县产品
p = 'common/trade/county_potential_trade_goods/county_potential_trade_goods.txt'
s = load(p)
for good in sorted({g for _, _, gs in COUNTY for g in gs}):
    cs = [ck for ck, _, gs in COUNTY if good in gs]
    m = re.search(r'(?m)^trade_good_%s = \{\n\tcounties = \{\n' % good, s)
    assert m, good
    j = s.index('\n\t}', m.end())
    if re.search(r'\b%s\b' % cs[0], s[m.end():j]):
        continue
    s = s[:j] + '\n\t\t%s\t# %s，手定' % (' '.join(cs), TAG) + s[j:]
wr(p, s)
print('trade goods ok')

# ---------- 10. 定位器
a = np.array(Image.open('map_data/provinces.png').convert('RGB')).astype(np.int32)
X0, X1, Y0, Y1 = x0 - 20, x0 + ids.shape[1] + 20, y0 - 20, y0 + ids.shape[0] + 20
k = (a[Y0:Y1, X0:X1, 0] << 16) | (a[Y0:Y1, X0:X1, 1] << 8) | a[Y0:Y1, X0:X1, 2]
OFF = {'activities': (-8, 0), 'building_locators': (0, 0), 'combat_locators': (-4, -7),
       'other_stack_locators': (4, -7), 'player_stack_locators': (-4, 7), 'siege_locators': (8, 0),
       'special_building_locators': (4, 7)}
cache = {}
def prep(pid):
    if pid not in cache:
        c = PCOL[pid]
        m = k == ((c[0] << 16) | (c[1] << 8) | c[2])
        cache[pid] = (m, ndimage.distance_transform_edt(m))
    return cache[pid]
def place(pid, kind):
    m, dt = prep(pid)
    r, c = np.unravel_index(np.argmax(dt), dt.shape)
    dx, dz = OFF[kind]
    tx, ty = c + dx, r - dz
    ys, xs = np.where(dt >= 2)
    j = np.argmin((xs - tx) ** 2 + (ys - ty) ** 2)
    return xs[j] + X0, H - (ys[j] + Y0)
ENTRY = ('\t\t{\n\t\t\tid=%d\n\t\t\tposition={ %.6f 0.000000 %.6f }\n\t\t\trotation={ 0.000000 0.000000 0.000000 1.000000 }\n'
         '\t\t\tscale={ 1.000000 1.000000 1.000000 }\n\t\t}\n')
for kind in OFF:
    p = 'gfx/map/map_object_data/%s.txt' % kind
    s = rd(p)
    have = set(map(int, re.findall(r'id=(\d+)', s)))
    add = ''.join(ENTRY % ((i,) + place(i, kind)) for i in NEWIDS if i not in have)
    if add:
        j = s.rstrip().rfind('}')
        j = s.rstrip()[:j].rstrip().rfind('}')
        s = s[:j].rstrip('\t') + add + '\t' + s[j:]
        open(p, 'w', encoding='utf-8-sig' if has_bom(p) else 'utf-8', newline='').write(s)
print('locators ok')
