# -*- coding: utf-8 -*-
"""按当前 provinces.png 重算定位点（7 个 map_object_data 文件）。

用法（mod 根目录）：
  python tools/hd_locators/regen_locators.py [--ids 1,2,3 | --ids-file f.txt] [--box x0,y0,x1,y1] [--dry]
- 目标 = 指定省份（可再用 --box 限定其像素重心在框内）∪ 所有落在自己省外的定位点（3×3 邻域内无本省像素）。
- 位置：省内最大内切点（距离变换），各类定位点再按固定偏移错开，吸附到离省界 ≥2 像素处；高度 y 保持原值（都是 0，引擎贴地）。
- 坐标：x = 像素列，z = 图高 - 像素行。
2026-12-06 西藏改图后首次使用（tools/hd_tibet 的 gen_tibet.py 同一算法）。
"""
import argparse, os, re
import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
OFF = {'activities': (-8, 0), 'building_locators': (0, 0), 'combat_locators': (-4, -7),
       'other_stack_locators': (4, -7), 'player_stack_locators': (-4, 7), 'siege_locators': (8, 0),
       'special_building_locators': (4, 7)}
ap = argparse.ArgumentParser()
ap.add_argument('--ids'); ap.add_argument('--ids-file'); ap.add_argument('--box'); ap.add_argument('--dry', action='store_true')
A = ap.parse_args()

defs = {}
for l in open('map_data/definition.csv', encoding='utf-8'):
    q = l.strip().split(';')
    if len(q) >= 4 and q[0].isdigit():
        defs[int(q[0])] = (int(q[1]), int(q[2]), int(q[3]))
lut = {(r << 16) | (g << 8) | b: i for i, (r, g, b) in defs.items()}
a = np.asarray(Image.open('map_data/provinces.png').convert('RGB')).astype(np.int32)
k = (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2]
del a
u, inv = np.unique(k, return_inverse=True)
ids = np.array([lut.get(int(x), 0) for x in u], np.int32)[inv].reshape(k.shape)
del k, inv
H, W = ids.shape
objs = ndimage.find_objects(ids)

want = set()
if A.ids:
    want |= {int(x) for x in A.ids.split(',') if x.strip()}
if A.ids_file:
    want |= {int(x) for x in re.findall(r'\d+', open(A.ids_file, encoding='utf-8').read())}
if A.box and want:
    bx0, by0, bx1, by1 = map(int, A.box.split(','))
    keep = set()
    for i in want:
        if i - 1 < len(objs) and objs[i - 1] is not None:
            sl = objs[i - 1]; cy = (sl[0].start + sl[0].stop) / 2; cx = (sl[1].start + sl[1].stop) / 2
            if bx0 <= cx <= bx1 and by0 <= cy <= by1:
                keep.add(i)
    want = keep

PAT = re.compile(r'(\{\s*id=(\d+)\s*position=\{\s*)([-\d.]+)(\s+[-\d.]+\s+)([-\d.]+)(\s*\})')
cache = {}


def place(i, kind):
    if (i, kind) in cache:
        return cache[i, kind]
    sl = objs[i - 1]
    ys = slice(max(sl[0].start - 3, 0), min(sl[0].stop + 3, H))
    xs = slice(max(sl[1].start - 3, 0), min(sl[1].stop + 3, W))
    m = ids[ys, xs] == i
    dt = ndimage.distance_transform_edt(m)
    r, c = np.unravel_index(np.argmax(dt), dt.shape)
    thr = 2 if dt.max() >= 2 else dt.max()
    yy, xx = np.where(dt >= thr)
    dx, dz = OFF[kind]
    j = np.argmin((xx - (c + dx)) ** 2 + (yy - (r - dz)) ** 2)
    cache[i, kind] = (int(xx[j] + xs.start), int(yy[j] + ys.start))
    return cache[i, kind]


def inside(i, x, z):
    c = min(max(int(round(x)), 0), W - 1); r = min(max(H - int(round(z)), 0), H - 1)
    return (ids[max(r - 1, 0):r + 2, max(c - 1, 0):c + 2] == i).any()


total = {}
for kind in OFF:
    p = 'gfx/map/map_object_data/%s.txt' % kind
    raw = open(p, 'rb').read()
    bom = raw[:3] == b'\xef\xbb\xbf'
    s = raw.decode('utf-8-sig')
    st = {'target': 0, 'outside_fixed': 0, 'no_pixels': []}

    def rep(m):
        i = int(m.group(2)); x = float(m.group(3)); z = float(m.group(5))
        exists = 0 < i <= len(objs) and objs[i - 1] is not None
        out = not exists or not inside(i, x, z)
        if not exists:
            if out:
                st['no_pixels'].append(i)
            return m.group(0)
        if i in want or out:
            st['target' if i in want else 'outside_fixed'] += 1
            px, py = place(i, kind)
            return '%s%.6f%s%.6f%s' % (m.group(1), px, m.group(4), H - py, m.group(6))
        return m.group(0)
    s2 = PAT.sub(rep, s)
    total[kind] = st
    if s2 != s and not A.dry:
        open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + s2.encode('utf-8'))
    print(kind, st['target'], 'targets,', st['outside_fixed'], 'outside fixed, no-pixel ids', st['no_pixels'])
