# Transform: mod pixel -> EU5 pixel, with polynomial + smoothed residual correction.
import json, os, numpy as np
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
DEG = 4

def design(P, deg=DEG):
    x, y = P[:, 0] / 10000.0, P[:, 1] / 10000.0
    cols = [np.ones_like(x)]
    for d in range(1, deg + 1):
        for i in range(d + 1):
            cols.append(x ** (d - i) * y ** i)
    return np.stack(cols, 1)

class Warp:
    def __init__(self, sigma=250.0, extra=None):
        self.coef = np.load(os.path.join(SCR, 'align_coef.npy'))
        cp = json.load(open(os.path.join(SCR, 'align_cp.json'), encoding='utf-8'))
        if extra: cp = cp + extra
        self.cpP = np.array([[c['mx'], c['my']] for c in cp])
        Q = np.array([[c['ex'], c['ey']] for c in cp])
        self.res = Q - design(self.cpP) @ self.coef
        self.sigma = sigma

    def __call__(self, P, chunk=200000):
        P = np.asarray(P, dtype=np.float64)
        out = design(P) @ self.coef
        # gaussian-weighted residual correction (shrink to 0 when far from cps)
        for s in range(0, len(P), chunk):
            p = P[s:s + chunk]
            d2 = ((p[:, None, :] - self.cpP[None, :, :]) ** 2).sum(-1) if len(self.cpP) * len(p) < 4e7 else None
            if d2 is None:
                # fallback: loop over cps in batches
                num = np.zeros((len(p), 2)); den = np.zeros(len(p))
                for c0 in range(0, len(self.cpP), 100):
                    dd = ((p[:, None, :] - self.cpP[None, c0:c0 + 100, :]) ** 2).sum(-1)
                    w = np.exp(-dd / (2 * self.sigma ** 2))
                    num += w @ self.res[c0:c0 + 100]; den += w.sum(1)
            else:
                w = np.exp(-d2 / (2 * self.sigma ** 2))
                num = w @ self.res; den = w.sum(1)
            out[s:s + chunk] += num / (den[:, None] + 0.5)
        return out
