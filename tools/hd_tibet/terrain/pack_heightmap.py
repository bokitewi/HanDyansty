# -*- coding: utf-8 -*-
"""写入新高度图并重新打包 packed_heightmap.png / indirection_heightmap.png / heightmap.heightmap（2026-12-04 西藏地形）。

用法（mod 根目录）：python tools/hd_tibet/terrain/pack_heightmap.py <新窗口高度 .npy> <y0> <x0>
  .npy 为 float 高度窗口，写入 heightmap.png[y0:, x0:]。

打包格式（对原文件逐像素反推并验证）：
- heightmap 按 32×32 分格（indirection 每像素一格），RGBA = (R, G, 2^L, L)，L = 压缩级 0..4。
- L 级瓦片边长 p = 32/2^L + 1；采样点 行 = ty*32 + j*2^L - 1，列 = tx*32 + i*2^L（越界夹到边）。
- 图集自下而上：L 级区域起点 level_offsets[L].y；瓦片左上（自上而下坐标）= (R*p, H - (LO[L] + (G+1)*p))。
- 0 级每行 162 块（图集宽 5346），其余级每行 256 块；只有全 0 的空瓦片共用（第 4 级，empty_tile_offset）。

做法：未改动的格子原样搬旧瓦片和级别（保留原打包里与 png 的细微差异）；
改动过的格子重新采样，取双线性插值误差 ≤ TOL 的最高压缩级。
"""
import os, re, sys, shutil
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.chdir(ROOT)
MD = 'map_data/'
BACKUP = 'docs/西藏导入_备份_20261204/map_data/'
TOL = 2.0
FILES = ['heightmap.png', 'packed_heightmap.png', 'indirection_heightmap.png', 'heightmap.heightmap']
os.makedirs(BACKUP, exist_ok=True)
for f in FILES:
    if not os.path.exists(BACKUP + f):
        shutil.copy2(MD + f, BACKUP + f)
        print('backup', f)

# ---------- 1. 高度图：始终以备份原图为底，可重跑
src = Image.open(BACKUP + 'heightmap.png')
old = np.asarray(src).copy()
new = old.copy()
win = np.load(sys.argv[1]); y0, x0 = int(sys.argv[2]), int(sys.argv[3])
new[y0:y0 + win.shape[0], x0:x0 + win.shape[1]] = np.clip(np.round(win), 0, 255).astype(np.uint8)
changed = new != old
print('heightmap changed px', int(changed.sum()))
Image.fromarray(new, 'L').save(MD + 'heightmap.png', dpi=src.info.get('dpi', (72, 72)))

# ---------- 2. 读旧打包
HH, WW = new.shape
TY, TX = HH // 32, WW // 32
oind = np.asarray(Image.open(BACKUP + 'indirection_heightmap.png')).astype(int)
opk = np.asarray(Image.open(BACKUP + 'packed_heightmap.png'))
OH = opk.shape[0]
hmtxt = open(BACKUP + 'heightmap.heightmap', encoding='utf-8-sig').read()
OLO = [int(b) for a, b in re.findall(r'\{\s*(\d+)\s+(\d+)\s*\}', re.search(r'level_offsets=\{(.*)\}\s*\n', hmtxt).group(1))]
ex, ey = map(int, re.search(r'empty_tile_offset=\{\s*(\d+)\s+(\d+)\s*\}', hmtxt).group(1, 2))
P = [32 // 2 ** L + 1 for L in range(5)]
ROWCAP = [162, 256, 256, 256, 256]


def old_tile(R, G, L):
    p = P[L]
    yt = OH - (OLO[L] + (G + 1) * p)
    return opk[yt:yt + p, R * p:R * p + p].copy()


def samp(h, ty, tx, L):
    s = 2 ** L; p = P[L]
    r = np.clip(ty * 32 + np.arange(p) * s - 1, 0, HH - 1)
    c = np.clip(tx * 32 + np.arange(p) * s, 0, WW - 1)
    return h[r[:, None], c[None, :]]


def upsample(t):
    p = t.shape[0]
    g = np.arange(33) / 32 * (p - 1)
    i0 = np.minimum(np.floor(g).astype(int), p - 2); f = g - i0
    t = t.astype(np.float32)
    return (t[i0][:, i0] * (1 - f)[:, None] * (1 - f)[None, :] + t[i0 + 1][:, i0] * f[:, None] * (1 - f)[None, :]
            + t[i0][:, i0 + 1] * (1 - f)[:, None] * f[None, :] + t[i0 + 1][:, i0 + 1] * f[:, None] * f[None, :])


# 格子是否受改动影响（采样足迹：行 ty*32-1..ty*32+31，列 tx*32..tx*32+32）
cp = np.pad(changed, ((1, 1), (0, 1)))
cellchg = np.zeros((TY, TX), bool)
for ty in range(TY):
    rows = cp[ty * 32:ty * 32 + 33]
    for tx in range(TX):
        cellchg[ty, tx] = rows[:, tx * 32:tx * 32 + 33].any()
print('cells changed', int(cellchg.sum()), 'of', TY * TX)

# ---------- 3. 每格瓦片
tiles = {}       # (ty,tx) -> (L, tile | 'EMPTY')
EMPTY = old_tile(ex, ey, 4)
assert (EMPTY == 0).all()
for ty in range(TY):
    for tx in range(TX):
        R, G, S, L = oind[ty, tx]
        if not cellchg[ty, tx]:
            tiles[ty, tx] = (L, 'EMPTY' if (L == 4 and R == ex and G == ey) else old_tile(R, G, L))
            continue
        t0 = samp(new, ty, tx, 0)
        if not t0.any():
            tiles[ty, tx] = (4, 'EMPTY'); continue
        best = 0
        for L2 in range(1, 5):
            if np.abs(upsample(samp(new, ty, tx, L2)) - t0).max() <= TOL:
                best = L2
            else:
                break
        tiles[ty, tx] = (best, samp(new, ty, tx, best).astype(np.uint8))

# ---------- 4. 排图集
order = {L: [] for L in range(5)}
for (ty, tx), (L, t) in tiles.items():
    if not isinstance(t, str):
        order[L].append((ty, tx))
cnt = {L: len(order[L]) + (1 if L == 4 else 0) for L in range(5)}
rows = {L: -(-cnt[L] // ROWCAP[L]) for L in range(5)}
assert all(rows[L] <= 256 for L in range(5)), rows
LO = [0] * 5
for L in range(1, 5):
    LO[L] = LO[L - 1] + rows[L - 1] * P[L - 1]
NH = LO[4] + rows[4] * P[4]
NW = max(ROWCAP[L] * P[L] for L in range(5))
pk = np.zeros((NH, NW), np.uint8)
ind = np.zeros((TY, TX, 4), np.uint8)


def put(L, k, t):
    R, G = k % ROWCAP[L], k // ROWCAP[L]; p = P[L]
    yt = NH - (LO[L] + (G + 1) * p)
    pk[yt:yt + p, R * p:R * p + p] = t
    return R, G


for L in range(5):
    for k, (ty, tx) in enumerate(order[L]):
        R, G = put(L, k, tiles[ty, tx][1])
        ind[ty, tx] = (R, G, 2 ** L, L)
eR, eG = put(4, len(order[4]), EMPTY)
for (ty, tx), (L, t) in tiles.items():
    if isinstance(t, str):
        ind[ty, tx] = (eR, eG, 16, 4)
print('tiles per level', cnt, 'rows', rows, 'LO', LO, 'atlas', (NW, NH), 'empty at', (eR, eG))

dpi = Image.open(BACKUP + 'packed_heightmap.png').info.get('dpi', (72, 72))
Image.fromarray(pk, 'L').save(MD + 'packed_heightmap.png', dpi=dpi)
Image.fromarray(ind, 'RGBA').save(MD + 'indirection_heightmap.png', dpi=dpi)
s = re.sub(r'level_offsets=\{.*\}', 'level_offsets={ %s }' % ' '.join('{ 0 %d }' % v for v in LO), hmtxt)
s = re.sub(r'empty_tile_offset=\{[^}]*\}', 'empty_tile_offset={ %d %d }' % (eR, eG), s)
crlf = b'\r\n' in open(BACKUP + 'heightmap.heightmap', 'rb').read()
open(MD + 'heightmap.heightmap', 'w', encoding='utf-8-sig', newline='\r\n' if crlf else '\n').write(s)
print(s)

# ---------- 5. 回读校验
pk2 = np.asarray(Image.open(MD + 'packed_heightmap.png')); ind2 = np.asarray(Image.open(MD + 'indirection_heightmap.png')).astype(int)
lo2 = [int(b) for a, b in re.findall(r'\{\s*(\d+)\s+(\d+)\s*\}', re.search(r'level_offsets=\{(.*)\}', open(MD + 'heightmap.heightmap', encoding='utf-8-sig').read()).group(1))]
H2 = pk2.shape[0]
bad_same = bad_new = 0; errs = []
for ty in range(TY):
    for tx in range(TX):
        R, G, S, L = ind2[ty, tx]; p = P[L]
        assert S == 2 ** L
        yt = H2 - (lo2[L] + (G + 1) * p)
        t = pk2[yt:yt + p, R * p:R * p + p]
        if not cellchg[ty, tx]:
            oR, oG, _, oL = oind[ty, tx]
            if oL != L or not (t == old_tile(oR, oG, oL)).all():
                bad_same += 1
        else:
            e = np.abs(upsample(t) - samp(new, ty, tx, 0)).max(); errs.append(e)
            if e > TOL + 1e-6:
                bad_new += 1
print('verify: unchanged cells differing', bad_same, '| changed cells over tol', bad_new, '| changed max err', max(errs) if errs else 0)
