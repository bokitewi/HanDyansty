# Korea/Japan (and anything else): mod barony -> vanilla CK3 county potentials via key-matched geometric warp
import json, re, glob, os, sys, collections, random, numpy as np
from scipy import ndimage
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR); sys.path.insert(0, SCR)
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from titles import parse_titles
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
C = json.load(open('mod_counties.json'))
ms = np.load('mod_stats.npz'); vs = np.load('van_stats.npz')
vc = {}
for f in glob.glob(os.path.join(VAN, 'common/landed_titles/*.txt')):
    vc.update(parse_titles(open(f, encoding='utf-8-sig', errors='ignore').read()))
vb = {b: (ck, pid) for ck, v in vc.items() for b, pid in v['baronies']}
vp2c = {pid: ck for ck, v in vc.items() for b, pid in v['baronies']}
t = open(os.path.join(VAN, 'common/trade/county_potential_trade_goods/county_potential_trade_goods.txt'), encoding='utf-8-sig').read()
pot = collections.defaultdict(list)
for g, cs in re.findall(r'(trade_good_\w+)\s*=\s*\{\s*counties\s*=\s*\{([^}]*)\}', t):
    for c in cs.split(): pot[c].append(g[11:])

FEAT = json.load(open('county_feat.json'))
KJC = {ck for ck, f in FEAT.items() if f['region'] in ('korea_region', 'japan_region')}
KJ = {'KJ'}
def region(v):
    return v['chain'][0] if v['chain'] else ''
_ck_of = {id(v): ck for ck, v in C.items()}
pairs = []
for ck, v in C.items():
    for b, pid in v['baronies']:
        if b in vb and ms['cnt'][pid] > 0:
            vpid = vb[b][1]
            if vpid < len(vs['cnt']) and vs['cnt'][vpid] > 0:
                pairs.append((ms['cx'][pid], ms['cy'][pid], vs['cx'][vpid], vs['cy'][vpid], region(v)))
P = np.array([p[:2] for p in pairs]); Q = np.array([p[2:4] for p in pairs]); R = [p[4] for p in pairs]
print('key pairs', len(P), collections.Counter(R).most_common(12))

def design(P, deg):
    x, y = P[:, 0] / 10000.0, P[:, 1] / 10000.0
    cols = [np.ones_like(x)]
    for d in range(1, deg + 1):
        for i in range(d + 1):
            cols.append(x ** (d - i) * y ** i)
    return np.stack(cols, 1)

# fit only on KJ + neighbouring (andong/gaogouli/youyan) points
sel = np.array([r in {'e_uuii_chaoxian', 'e_uuii_fusang', 'e_andong', 'e_gaogouli', 'e_youyan'} for r in R])
Ps, Qs = P[sel], Q[sel]
inl = np.ones(len(Ps), bool)
for deg, th in ((1, 80), (2, 40), (3, 25), (3, 15), (3, 10)):
    coef, *_ = np.linalg.lstsq(design(Ps[inl], deg), Qs[inl], rcond=None)
    r = np.linalg.norm(design(Ps, deg) @ coef - Qs, axis=1)
    inl = r < th
    print(deg, th, inl.sum(), '/', len(Ps), 'median', np.median(r[inl]))
cpP, res = Ps[inl], (Qs - design(Ps, 3) @ coef)[inl]
def warp(X, sigma=150.0):
    out = design(X, 3) @ coef
    num = np.zeros_like(out); den = np.zeros(len(X))
    for c0 in range(0, len(cpP), 200):
        dd = ((X[:, None, :] - cpP[None, c0:c0 + 200, :]) ** 2).sum(-1)
        w = np.exp(-dd / (2 * sigma ** 2)); num += w @ res[c0:c0 + 200]; den += w.sum(1)
    return out + num / (den[:, None] + 0.5)

vlab = np.load('van_lab1.npy')
vland = np.zeros(vlab.max() + 2, bool)
for pid in vp2c: vland[pid] = True
bad = ~vland[np.maximum(vlab, 0)] | (vlab < 0)
# crop for east asia
Qall = warp(np.array([[ms['cx'][pid], ms['cy'][pid]] for ck, v in C.items() if ck in KJC for b, pid in v['baronies'] if ms['cnt'][pid] > 0]))
x0, y0 = (Qall.min(0) - 200).astype(int); x1, y1 = (Qall.max(0) + 200).astype(int)
crop = vlab[y0:y1, x0:x1]; badc = bad[y0:y1, x0:x1]
dist, (iy, ix) = ndimage.distance_transform_edt(badc, return_indices=True)
near = crop[iy, ix]
mlab = np.load('mod_lab2.npy')
H, W = mlab.shape
kjp = {pid: ck for ck, v in C.items() if ck in KJC for b, pid in v['baronies']}
flat = mlab.ravel(); m = np.isin(flat, list(kjp))
ys, xs = np.divmod(np.nonzero(m)[0], W)
X = np.stack([xs * 2 + 1, ys * 2 + 1], 1).astype(float)
Y = warp(X)
ex = np.clip(Y[:, 0].astype(int) - x0, 0, x1 - x0 - 1); ey = np.clip(Y[:, 1].astype(int) - y0, 0, y1 - y0 - 1)
vp = near[ey, ex]; dd = dist[ey, ex]
bvotes = collections.defaultdict(collections.Counter)
for pid, v, d in zip(flat[m].tolist(), vp.tolist(), dd.tolist()):
    bvotes[pid][vp2c.get(v)] += 1.0 if d == 0 else 0.5
out = {}
for pid, ck in kjp.items():
    tot = sum(bvotes[pid].values()) or 1
    out[pid] = dict(county=ck, vcounties={k: round(x / tot, 3) for k, x in bvotes[pid].most_common(4)})
json.dump(out, open('kj_barony_vanilla.json', 'w'), ensure_ascii=False)
json.dump({k: v for k, v in pot.items()}, open('vanilla_pot.json', 'w'))
# county summary: goods weighted by barony share
cty = {}
for ck, v in C.items():
    if ck not in KJC: continue
    g = collections.Counter(); vcs = collections.Counter()
    for b, pid in v['baronies']:
        for vck, w in out.get(pid, {}).get('vcounties', {}).items():
            vcs[vck] += w
            for x in pot.get(vck, []): g[x] += w
    cty[ck] = dict(name=v['name'], vcs=dict(vcs.most_common(4)), goods=dict(g.most_common()))
json.dump(cty, open('kj_county_vanilla.json', 'w'), ensure_ascii=False)
for k in list(cty)[:8]: print(k, cty[k])
