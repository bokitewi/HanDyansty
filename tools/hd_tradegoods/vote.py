# Per mod barony/county: EU5 raw-material area votes (factor-2 mod raster, water -> nearest land)
import json, os, sys, collections, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from warp import Warp
from scipy import ndimage
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR)
C = json.load(open('mod_counties.json', encoding='utf-8'))
E = json.load(open('eu5_locs.json', encoding='utf-8'))
names = json.load(open('eu5_names.json'))
mlab = np.load('mod_lab2.npy')  # factor 2
elab = np.load('eu5_lab2.npy')  # factor 2
NONLAND = {'ocean', 'coastal_ocean', 'inland_sea', 'deep_ocean', 'lakes', 'high_lakes', 'narrows', 'ocean_wasteland'}
etopo = np.array([E.get(n, {}).get('topography', '') for n in names])
eraw = np.array([E.get(n, {}).get('raw_material', '') for n in names])
good_loc = ~np.isin(etopo, list(NONLAND)) & (eraw != '')
# nearest-good-location index map on EU5 factor-2 raster (only east-asia crop for speed)
y0, y1, x0, x1 = 800, 2050, 5150, 7300
crop = elab[y0:y1, x0:x1]
bad = ~(crop >= 0) | ~good_loc[np.maximum(crop, 0)]
_, (iy, ix) = ndimage.distance_transform_edt(bad, return_indices=True)
near = crop[iy, ix]
dist = ndimage.distance_transform_edt(bad)

land = {pid: (ck, b) for ck, v in C.items() for b, pid in v['baronies']}
H, W = mlab.shape
warp = Warp()
votes = collections.defaultdict(collections.Counter)
locvotes = collections.defaultdict(collections.Counter)
far = collections.Counter()
step = 2  # sample every 2nd pixel of factor-2 raster -> factor 4 sampling, plus small provinces fully
ys, xs = np.mgrid[0:H, 0:W]
flat = mlab.ravel()
sel = np.isin(flat, list(land))
cnt = collections.Counter(flat[sel].tolist())
# sample: full for provinces with < 400 px at factor2, else every 2nd
dense = np.isin(flat, [p for p, c in cnt.items() if c < 400])
samp = sel & (dense | (((ys.ravel() % 2) == 0) & ((xs.ravel() % 2) == 0)))
P = np.stack([xs.ravel()[samp] * 2 + 1, ys.ravel()[samp] * 2 + 1], 1).astype(float)
Q = warp(P)
ex = (Q[:, 0] / 2).astype(int) - x0; ey = (Q[:, 1] / 2).astype(int) - y0
inside = (ex >= 0) & (ex < x1 - x0) & (ey >= 0) & (ey < y1 - y0)
print('outside crop', (~inside).sum())
ex = np.clip(ex, 0, x1 - x0 - 1); ey = np.clip(ey, 0, y1 - y0 - 1)
loc = near[ey, ex]; dd = dist[ey, ex]
pids = flat[samp]
for pid, l, d in zip(pids.tolist(), loc.tolist(), dd.tolist()):
    w = 1.0 if d == 0 else 0.5
    if d > 15: far[pid] += 1
    votes[pid][eraw[l]] += w
    locvotes[pid][names[l]] += w
out = {}
for pid, (ck, b) in land.items():
    out[pid] = dict(county=ck, barony=b, raw=dict(votes[pid]), locs=dict(locvotes[pid].most_common(6)), far=far[pid])
json.dump(out, open('barony_votes.json', 'w'), ensure_ascii=False)
# county-level
cty = {}
for ck, v in C.items():
    c = collections.Counter()
    for _, pid in v['baronies']:
        tot = sum(votes[pid].values()) or 1
        for r, x in votes[pid].items():
            c[r] += x / tot  # each barony equal weight
    cty[ck] = dict(c.most_common())
json.dump(cty, open('county_votes.json', 'w'), ensure_ascii=False)
main = collections.Counter(max(c, key=c.get) if c else '' for c in cty.values())
print('county main EU5 raw counts:'); print(main.most_common())
anyc = collections.Counter(r for c in cty.values() for r in c)
print('counties containing raw at all:'); print(anyc.most_common())
