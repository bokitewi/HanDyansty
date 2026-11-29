# 省份临水数据：每个省份是否挨着海域、可通航大河省份、湖泊（default.map 的 sea_zones / river_provinces / lakes）
# 用于「不沿海、不沿河的县不出鱼」（2026-11-28 拍板）。改了 provinces.png、definition.csv 或 default.map 后重跑：
#   python water.py   → data/province_water.json
import os, re, json
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.abspath(os.path.join(HERE, '..', '..'))
MD = os.path.join(MOD, 'map_data')

im = np.array(Image.open(os.path.join(MD, 'provinces.png')).convert('RGB')).astype(np.int32)
key = (im[..., 0] << 16) | (im[..., 1] << 8) | im[..., 2]
del im
c2id = {}
for row in open(os.path.join(MD, 'definition.csv'), encoding='utf-8-sig', errors='ignore'):
    p = row.strip().split(';')
    if len(p) < 4 or not p[0].isdigit(): continue
    c2id[(int(p[1]) << 16) | (int(p[2]) << 8) | int(p[3])] = int(p[0])
u, inv = np.unique(key, return_inverse=True)
pid = np.array([c2id.get(int(x), 0) for x in u], dtype=np.int32)[inv].reshape(key.shape)
del key, inv

dm = open(os.path.join(MD, 'default.map'), encoding='utf-8-sig').read()
def plist(name):
    s = set()
    for m in re.finditer(name + r'\s*=\s*(RANGE|LIST)\s*\{([^}]*)\}', dm):
        v = list(map(int, m.group(2).split()))
        s |= set(range(v[0], v[1] + 1)) if m.group(1) == 'RANGE' else set(v)
    return s
SEA, RIVER, LAKE = plist('sea_zones'), plist('river_provinces'), plist('lakes')

adj = {}
for a, b in ((pid[:, :-1], pid[:, 1:]), (pid[:-1, :], pid[1:, :])):
    m = a != b
    for x, y in np.unique(np.stack([a[m], b[m]], 1), axis=0):
        x, y = int(x), int(y)
        adj.setdefault(x, set()).add(y); adj.setdefault(y, set()).add(x)

out = {}
for p, nb in adj.items():
    if p in SEA or p in RIVER or p in LAKE or p == 0: continue
    f = [k for k, S in (('sea', SEA), ('river', RIVER), ('lake', LAKE)) if nb & S]
    if f: out[p] = f
json.dump(out, open(os.path.join(HERE, 'data', 'province_water.json'), 'w', encoding='utf-8'), sort_keys=True)
print('sea', len(SEA), 'river', len(RIVER), 'lake', len(LAKE), '-> provinces touching water:', len(out))
