# Build label rasters + centroids for mod provinces and EU5 locations
import re, os, glob, json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
EU5 = r'D:/SteamLibrary/steamapps/common/Europa Universalis V/game'
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')

def label_raster(png, color2id, ds):
    im = np.asarray(Image.open(png).convert('RGB'))
    h, w, _ = im.shape
    code = (im[:, :, 0].astype(np.int64) << 16) | (im[:, :, 1].astype(np.int64) << 8) | im[:, :, 2].astype(np.int64)
    del im
    keys = np.array(sorted(color2id), dtype=np.int64)
    vals = np.array([color2id[k] for k in sorted(color2id)], dtype=np.int32)
    flat = code.ravel()
    idx = np.searchsorted(keys, flat)
    idx[idx >= len(keys)] = 0
    ok = keys[idx] == flat
    lab = np.where(ok, vals[idx], -1).astype(np.int32).reshape(h, w)
    del code, flat, idx, ok
    # stats on full res
    n = vals.max() + 1
    ys, xs = np.indices((h, w), dtype=np.int32) if False else (None, None)
    cnt = np.bincount(lab.ravel() + 1, minlength=n + 1)[1:]
    yy = np.repeat(np.arange(h, dtype=np.float64), w)
    sy = np.bincount(lab.ravel() + 1, weights=yy, minlength=n + 1)[1:]
    del yy
    xx = np.tile(np.arange(w, dtype=np.float64), h)
    sx = np.bincount(lab.ravel() + 1, weights=xx, minlength=n + 1)[1:]
    del xx
    with np.errstate(invalid='ignore', divide='ignore'):
        cx = sx / cnt; cy = sy / cnt
    small = lab[::ds, ::ds].copy()
    return small, cnt, cx, cy, (w, h)

# ---- mod
defs = {}
for line in open(os.path.join(MOD, 'map_data/definition.csv'), encoding='utf-8-sig', errors='ignore'):
    p = line.strip().split(';')
    if len(p) < 4 or not p[0].isdigit(): continue
    pid, r, g, b = int(p[0]), int(p[1]), int(p[2]), int(p[3])
    if pid == 0: continue
    defs[(r << 16) | (g << 8) | b] = pid
small, cnt, cx, cy, size = label_raster(os.path.join(MOD, 'map_data/provinces.png'), defs, 2)
np.save(os.path.join(SCR, 'mod_lab2.npy'), small)
np.savez(os.path.join(SCR, 'mod_stats.npz'), cnt=cnt, cx=cx, cy=cy, size=np.array(size))
print('mod', size, (cnt > 0).sum())

# ---- eu5
named = {}
for f in glob.glob(os.path.join(EU5, 'in_game/map_data/named_locations/*.txt')):
    for line in open(f, encoding='utf-8-sig', errors='ignore'):
        m = re.match(r'\s*([A-Za-z0-9_]+)\s*=\s*([0-9A-Fa-f]{6})', line)
        if m: named[m.group(1)] = int(m.group(2), 16)
names = sorted(named)
c2id = {named[n]: i for i, n in enumerate(names)}
json.dump(names, open(os.path.join(SCR, 'eu5_names.json'), 'w'))
small, cnt, cx, cy, size = label_raster(os.path.join(EU5, 'in_game/map_data/locations.png'), c2id, 2)
np.save(os.path.join(SCR, 'eu5_lab2.npy'), small)
np.savez(os.path.join(SCR, 'eu5_stats.npz'), cnt=cnt, cx=cx, cy=cy, size=np.array(size))
print('eu5', size, (cnt > 0).sum(), len(names))
