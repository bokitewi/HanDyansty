# 2026-11-26 乐浪/带方新画 13 个地块注册为男爵领，并入切出来源的伯爵领。
# 用法：在 mod 根目录运行 python tools/hd_lelang_baronies/gen_lelang_baronies.py
# 可重跑：已存在的条目会跳过；新文件整份覆盖。备份见 docs/乐浪新男爵领_备份_20261126/
# 名称：用户定“参照原版 CK3 或 EU5 对应位置的名称”（新5 不用“西京”改“甑山”）；英/日/韩名照抄原版对应词条。
# 文化/信仰/地形/冬季/气候照抄切出来源省份，holding = none。
import re, glob, os
import numpy as np
from PIL import Image
from scipy import ndimage

V = "D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
E = "D:/SteamLibrary/steamapps/common/Europa Universalis V/game/"

# (id, rgb, 伯爵领, 来源省份, 定义名, 简中名, 原版来源 ('ck3', key) / ('eu5', key))
NEW = [
    (7747, (136, 202, 142), 'c_uuii_p_3416', 3416, 'Lelang_Gaeju',      '价州', ('eu5', 'gaeju')),
    (7748, (68, 56, 92),    'c_uuii_p_3422', 3422, 'Lelang_Sunju',      '顺州', ('eu5', 'sunju')),
    (7749, (60, 129, 66),   'c_hunmi',       3415, 'Lelang_Tonghae',    '通海', ('ck3', 'b_Goryeo_Bukgye_Tonghae')),
    (7750, (100, 81, 141),  'c_uuii_p_3422', 3422, 'Lelang_Seongcheon', '成川', ('eu5', 'seongcheon')),
    (7751, (72, 222, 86),   'c_rangan',      3414, 'Lelang_Jeungsan',   '甑山', ('eu5', 'jeungsan')),
    (7752, (41, 118, 48),   'c_suicheng',    3412, 'Lelang_Yonggang',   '龙冈', ('ck3', 'b_Goryeo_Bukgye_Yonggang')),
    (7753, (115, 62, 223),  'c_chaoxian1',   3413, 'Lelang_Tosan',      '兔山', ('ck3', 'b_Goryeo_Seohae_Tosan')),
    (7754, (72, 60, 97),    'c_chaoxian1',   3413, 'Lelang_Junghwa',    '中和', ('eu5', 'junghwa')),
    (7755, (133, 142, 58),  'c_uuii_p_3411', 3411, 'Lelang_Samhwa',     '三和', ('ck3', 'b_Goryeo_Bukgye_Samhwa')),
    (7756, (152, 88, 160),  'c_uuii_p_3408', 3408, 'Daifang_Pungju',    '丰州', ('ck3', 'b_Goryeo_Seohae_Pungju')),
    (7757, (134, 23, 149),  'c_daifang',     3409, 'Daifang_Bongju',    '凤州', ('ck3', 'b_Goryeo_Seohae_Bongju')),
    (7758, (70, 27, 76),    'c_daifang',     3409, 'Daifang_Jaeryeong', '载宁', ('eu5', 'jaeryeong')),
    (7759, (66, 30, 71),    'c_zhaoming',    3406, 'Daifang_Cheongsong', '青松', ('ck3', 'b_Goryeo_Seohae_Cheongsong')),
]
PARENTS = sorted({n[3] for n in NEW})
TAG = 'hd_lelang_baronies'


def rd(p):
    return open(p, encoding='utf-8-sig').read()


def wr(p, s, bom=True, crlf=False):
    if crlf:
        s = s.replace('\r\n', '\n').replace('\n', '\r\n')
    open(p, 'w', encoding='utf-8-sig' if bom else 'utf-8', newline='').write(s)


def has_bom(p):
    return open(p, 'rb').read(3) == b'\xef\xbb\xbf'


def is_crlf(p):
    return b'\r\n' in open(p, 'rb').read(20000)


# ---------- 1. definition.csv
p = 'map_data/definition.csv'
s = open(p, encoding='utf-8', newline='').read()
ids = {int(l.split(';')[0]) for l in s.splitlines() if l[:1].isdigit()}
add = ''.join('%d;%d;%d;%d;%s;x;\n' % (i, *rgb, dn) for i, rgb, c, par, dn, zh, src in NEW if i not in ids)
if add:
    assert max(ids) == NEW[0][0] - 1, max(ids)
    open(p, 'w', encoding='utf-8', newline='').write(s + add)
print('definition +', add.count('\n'))

# ---------- 2. landed_titles：插到所属伯爵领块末尾
p = 'common/landed_titles/01_landed_titles.txt'
s = rd(p).replace('\r\n', '\n')
for i, rgb, c, par, dn, zh, src in NEW:
    key = 'b_uuii_p_%d' % i
    if re.search(r'\b%s\s*=' % key, s):
        continue
    m = re.search(r'(?m)^(\t*)%s\s*=\s*\{' % c, s)
    assert m, c
    ind = m.group(1)
    j = m.end(); d = 1
    while d:
        d += (s[j] == '{') - (s[j] == '}'); j += 1
    close = s.rfind('\n', 0, j - 1) + 1  # 伯爵领闭括号所在行首
    blk = ('%s\t%s = {\n%s\t\tcolor = { %d %d %d }\n%s\t\tprovince = %d\n%s\t}\n\n'
           % (ind, key, ind, *rgb, ind, i, ind))
    s = s[:close] + blk + s[close:]
wr(p, s, crlf=True)
print('landed_titles ok')

# ---------- 3. 省份历史：照抄来源省份文化/信仰（去掉 holding）
hist = {}
for f in glob.glob('history/provinces/*.txt'):
    if TAG in f:
        continue
    t = rd(f)
    for par in PARENTS:
        for m in re.finditer(r'(?m)^%d\s*=\s*\{' % par, t):
            j = m.end(); d = 1
            while d:
                d += (t[j] == '{') - (t[j] == '}'); j += 1
            hist.setdefault(par, []).append(t[m.end():j - 1])
out = ['# 2026-11-26 乐浪/带方新男爵领（生成器 tools/hd_lelang_baronies/gen_lelang_baronies.py）：文化信仰照抄切出来源省份，空地', '']
for i, rgb, c, par, dn, zh, src in NEW:
    assert len(hist.get(par, [])) == 1, (par, len(hist.get(par, [])))
    body = re.sub(r'#[^\n]*', '', hist[par][0])
    lines = ['%d = {  # %s，切自 %d' % (i, zh, par)]
    for k in ('culture', 'religion', 'rite', 'faith'):
        m = re.search(r'(?m)^\s*%s\s*=\s*(\S+)' % k, body)
        if m:
            lines.append('\t%s = %s' % (k, m.group(1)))
    lines.append('\tholding = none')
    for dm in re.finditer(r'(\d+\.\d+\.\d+)\s*=\s*\{([^{}]*)\}', body):
        kv = [x for x in re.findall(r'(\w+\s*=\s*\S+)', dm.group(2)) if not x.startswith('holding')]
        if kv:
            lines.append('\t%s = { %s }' % (dm.group(1), ' '.join(kv)))
    lines.append('}')
    out += lines
wr('history/provinces/zz_hd_lelang_new_baronies_provinces.txt', '\n'.join(out) + '\n')
print('history ok')

# ---------- 4. 地形 / 冬季属性
p = 'common/province_terrain/00_province_terrain.txt'
crlf = is_crlf(p)
s = rd(p).replace('\r\n', '\n')
terr = dict(re.findall(r'(?m)^(\d+)\s*=\s*(\w+)', s))
add = ''.join('%d=%s\n' % (i, terr[str(par)]) for i, rgb, c, par, dn, zh, src in NEW if str(i) not in terr)
if add:
    s = s.rstrip('\n') + '\n' + add
    wr(p, s, crlf=crlf)
for p in ('common/province_terrain/01_province_properties.txt', 'common/province_terrain/zz_county_painter.txt'):
    crlf = is_crlf(p)
    s = rd(p).replace('\r\n', '\n')
    add = ''
    for i, rgb, c, par, dn, zh, src in NEW:
        if re.search(r'(?m)^%d\s*=' % i, s):
            continue
        m = re.search(r'(?m)^%d\s*=\s*\{([^}]*)\}' % par, s)
        add += '%d = {%s}\n' % (i, m.group(1))
    if add:
        wr(p, s.rstrip('\n') + '\n' + add, crlf=crlf)
print('terrain ok')

# ---------- 5. 气候、美术分区：加进来源省份所在的列表
def add_to_lists(p, pat):
    bom = has_bom(p)
    s = rd(p)
    def rep(m):
        nums = m.group(2).split()
        have = set(nums)
        extra = [str(i) for i, rgb, c, par, dn, zh, src in NEW if str(par) in have and str(i) not in have]
        if not extra:
            return m.group(0)
        return m.group(1) + m.group(2).rstrip() + ' ' + ' '.join(extra) + ' ' + m.group(3)
    s2 = re.sub(pat, rep, s)
    wr(p, s2, bom=bom)
add_to_lists('map_data/climate.txt', r'(\w+\s*=\s*\{)([^}]*)(\})')
add_to_lists('map_data/geographical_regions/dm_visual_region.txt', r'(provinces\s*=\s*\{)([^}]*)(\})')
print('climate/visual ok')

# ---------- 6. 本地化（简中/英/日/韩）
def load_loc(paths):
    d = {}
    for f in paths:
        for line in open(f, encoding='utf-8-sig', errors='replace'):
            m = re.match(r'\s*([\w\-]+):\d*\s*"([^"]*)"', line)
            if m and m.group(1) not in d:
                d[m.group(1)] = m.group(2)
    return d
LANGS = {'english': 'english', 'japanese': 'japanese', 'korean': 'korean'}
for lang in ('simp_chinese', 'english', 'japanese', 'korean'):
    ck = load_loc(glob.glob(V + 'localization/%s/**/*.yml' % lang, recursive=True))
    eu = load_loc(glob.glob(E + 'main_menu/localization/%s/**/*.yml' % lang, recursive=True))
    lines = ['l_%s:' % lang, ' # 2026-11-26 乐浪/带方新男爵领：名称取原版 CK3 / EU5 对应位置（tools/hd_lelang_baronies）']
    for i, rgb, c, par, dn, zh, (game, key) in NEW:
        if lang == 'simp_chinese':
            name = zh
        else:
            name = (ck if game == 'ck3' else eu).get(key)
            assert name, (lang, key)
        lines.append(' b_uuii_p_%d: "%s"' % (i, name))
        lines.append(' b_uuii_p_%d_adj: "%s"' % (i, name))
    os.makedirs('localization/%s' % lang, exist_ok=True)
    wr('localization/%s/zz_hd_lelang_new_baronies_l_%s.yml' % (lang, lang), '\n'.join(lines) + '\n')
print('loc ok')

# ---------- 7. 定位器：新省份补条目；来源省份落到新地块里的条目挪回本省
a = np.array(Image.open('map_data/provinces.png').convert('RGB')).astype(np.int32)
H = a.shape[0]
X0, X1, Y0, Y1 = 8350, 8750, 2250, 2800
k = (a[Y0:Y1, X0:X1, 0] << 16) | (a[Y0:Y1, X0:X1, 1] << 8) | a[Y0:Y1, X0:X1, 2]
col = {}
for line in open('map_data/definition.csv', encoding='utf-8'):
    q = line.strip().split(';')
    if len(q) >= 5 and q[0].isdigit():
        col[int(q[0])] = (int(q[1]) << 16) | (int(q[2]) << 8) | int(q[3])
OFF = {  # 相对 building 定位点的偏移 (dx, dz)，照 7700/7746 现成条目
    'activities': (-8, 0), 'building_locators': (0, 0), 'combat_locators': (-4, -7),
    'other_stack_locators': (4, -7), 'player_stack_locators': (-4, 7), 'siege_locators': (8, 0),
    'special_building_locators': (4, 7),
}
masks, dts = {}, {}
def prep(pid):
    if pid not in masks:
        m = k == col[pid]
        masks[pid] = m
        dts[pid] = ndimage.distance_transform_edt(m)
    return masks[pid], dts[pid]
def inside(pid, x, z):
    px, py = int(x) - X0, int(H - z) - Y0
    m, _ = prep(pid)
    return 0 <= py < m.shape[0] and 0 <= px < m.shape[1] and m[py, px]
def place(pid, kind):
    m, dt = prep(pid)
    r, c = np.unravel_index(np.argmax(dt), dt.shape)
    bx, bz = c + X0, H - (r + Y0)
    dx, dz = OFF[kind]
    x, z = bx + dx, bz + dz
    if inside(pid, x, z) and dt[int(H - z) - Y0, int(x) - X0] >= 2:
        return x, z
    # 退到离目标点最近、离边界≥2 的本省像素
    ys, xs = np.where(dt >= 2)
    tx, ty = x - X0, (H - z) - Y0
    j = np.argmin((xs - tx) ** 2 + (ys - ty) ** 2)
    return xs[j] + X0, H - (ys[j] + Y0)
ENTRY = ('\t\t{\n\t\t\tid=%d\n\t\t\tposition={ %.6f 0.000000 %.6f }\n\t\t\trotation={ 0.000000 0.000000 0.000000 1.000000 }\n'
         '\t\t\tscale={ 1.000000 1.000000 1.000000 }\n\t\t}\n')
moved = []
for kind in OFF:
    p = 'gfx/map/map_object_data/%s.txt' % kind
    s = rd(p)
    def fix(m):
        pid = int(m.group(2))
        if pid in PARENTS and not inside(pid, float(m.group(3)), float(m.group(5))):
            x, z = place(pid, kind)
            moved.append((kind, pid))
            return '%s{ %.6f %s %.6f }' % (m.group(1), x, m.group(4), z)
        return m.group(0)
    s = re.sub(r'(id=(\d+)\s*position=)\{\s*([\-\d.]+)\s+([\-\d.]+)\s+([\-\d.]+)\s*\}', fix, s)
    have = set(map(int, re.findall(r'id=(\d+)', s)))
    add = ''.join(ENTRY % ((i,) + place(i, kind)) for i, *_ in NEW if i not in have)
    if add:
        j = s.rstrip().rfind('}')          # 文件末 }
        j = s.rstrip()[:j].rstrip().rfind('}')  # instances 的 }
        s = s[:j].rstrip('\t') + add + '\t' + s[j:]
    wr(p, s)
print('locators ok, moved parents:', moved)
