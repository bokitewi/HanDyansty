# Fit mod-map -> EU5-map transform from name-matched control points (RANSAC + polynomial)
import json, re, os, random, numpy as np
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR)
C = json.load(open('mod_counties.json'))
E = json.load(open('eu5_locs.json'))
names = json.load(open('eu5_names.json'))
ms = np.load('mod_stats.npz'); es = np.load('eu5_stats.npz')
eidx = {n: i for i, n in enumerate(names)}

REG = {'east_asia', 'central_asia', 'south_east_asia', 'north_asia'}
eu = []
for k, v in E.items():
    if len(v['hier']) > 1 and v['hier'][1] in REG and k in eidx:
        i = eidx[k]
        if es['cnt'][i] > 0:
            eu.append((k, v['zh'], es['cx'][i], es['cy'][i]))

def norm_zh(s):
    s = re.sub(r'[（(].*?[)）]', '', s).strip()
    for suf in ('县', '州', '府', '城', '镇', '卫', '所', '郡', '军', '寨', '堡', '关'):
        if s.endswith(suf) and len(s) >= 3:
            return s[:-1]
    return s

def norm_en(s):
    return re.sub(r'[^a-z]', '', s.lower())

by_zh = {}; by_en = {}
for k, zh, x, y in eu:
    for z in {zh, norm_zh(zh)}:
        if z: by_zh.setdefault(z, []).append((k, x, y))
    by_en.setdefault(norm_en(re.sub(r'\d+$', '', k)), []).append((k, x, y))

pairs = []
for ck, cv in C.items():
    for (b, pid), zh, en in zip(cv['baronies'], cv['bnames'], cv['bnames_en']):
        if pid >= len(ms['cnt']) or ms['cnt'][pid] == 0: continue
        mx, my = ms['cx'][pid], ms['cy'][pid]
        if not np.isfinite(mx): continue
        cands = []
        if zh and len(zh) >= 2:
            cands += [(c, 'zh') for c in by_zh.get(zh, [])]
        if en:
            n = norm_en(en)
            if len(n) >= 5: cands += [(c, 'en') for c in by_en.get(n, [])]
        for (k, x, y), how in cands:
            pairs.append((mx, my, x, y, b, k, how, zh))
print('candidate pairs', len(pairs))
P = np.array([[p[0], p[1]] for p in pairs]); Q = np.array([[p[2], p[3]] for p in pairs])

def design(P, deg):
    x, y = P[:, 0] / 10000.0, P[:, 1] / 10000.0
    cols = [np.ones_like(x)]
    for d in range(1, deg + 1):
        for i in range(d + 1):
            cols.append(x ** (d - i) * y ** i)
    return np.stack(cols, 1)

def fit(P, Q, deg):
    A = design(P, deg)
    coef, *_ = np.linalg.lstsq(A, Q, rcond=None)
    return coef

def apply(coef, P, deg):
    return design(P, deg) @ coef

random.seed(1)
best = None
n = len(P)
for it in range(20000):
    s = random.sample(range(n), 3)
    try:
        coef = fit(P[s], Q[s], 1)
    except Exception:
        continue
    r = np.linalg.norm(apply(coef, P, 1) - Q, axis=1)
    inl = r < 60
    c = inl.sum()
    if best is None or c > best[0]:
        best = (c, inl)
print('affine ransac inliers', best[0])
inl = best[1]
for deg, th in ((2, 50), (3, 35), (3, 25), (4, 20), (4, 15)):
    coef = fit(P[inl], Q[inl], deg)
    r = np.linalg.norm(apply(coef, P, deg) - Q, axis=1)
    inl = r < th
    print('deg', deg, 'th', th, 'inliers', inl.sum(), 'median resid', np.median(r[inl]))
np.save('align_coef.npy', coef)
json.dump(dict(deg=4), open('align_meta.json', 'w'))
# also store inlier control points for local (TPS-like) correction
cp = [dict(mx=pairs[i][0], my=pairs[i][1], ex=pairs[i][2], ey=pairs[i][3], b=pairs[i][4], k=pairs[i][5], zh=pairs[i][7]) for i in np.where(inl)[0]]
json.dump(cp, open('align_cp.json', 'w'), ensure_ascii=False)
# coverage check: bounding boxes
print('mod cp bbox', P[inl].min(0), P[inl].max(0))
