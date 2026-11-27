# Analyse the source texture against the source triangles.
# Usage: python -P tex_analyze.py <src_tris.npz> <texture.jpg> <out_dir>
import sys, os, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raster import uv_to_px, raster, interp
d = np.load(sys.argv[1]); tex = sys.argv[2]; out = sys.argv[3]
os.makedirs(out, exist_ok=True)
img = np.asarray(Image.open(tex).convert("RGB"), np.float32)
H, W = img.shape[:2]
uv, pos, isl = d["uv"], d["pos"], d["isl"]
idx, bary, cnt = raster(uv_to_px(uv, W, H), W, H)
print("tex", W, H, "covered", (idx >= 0).mean().round(3), "overlap texels", int((cnt > 1).sum()))
tex_isl = np.where(idx >= 0, isl[np.maximum(idx, 0)], -1)
# overlap islands
ov = cnt > 1
if ov.any():
    # which islands overlap (approx: island of last writer)
    u, c = np.unique(tex_isl[ov], return_counts=True)
    print("overlap by last-writer island", dict(zip(u.tolist(), c.tolist())))

# ---- third eye: cream/yellow texels of island 5 near the forehead centre line
hsv = np.asarray(Image.fromarray(img.astype(np.uint8)).convert("HSV"), np.float32) / 255.0
hh, ss, vv = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
xz = interp(idx, bary, pos)            # world x,y,z per texel
m5 = tex_isl == 5
cream = m5 & (ss < 0.38) & (vv > 0.5) & (hh > 20) & (hh < 70)
yellow = m5 & (ss > 0.55) & (vv > 0.55) & (hh > 38) & (hh < 62)
eye = (cream | yellow) & (np.abs(xz[..., 0]) < 900)
ex, ez = xz[..., 0][eye], xz[..., 2][eye]
cx, cz = float(np.median(ex)), float(np.median(ez))
r = np.hypot(ex - cx, ez - cz)
R = float(np.percentile(r, 97))
print("third eye centre x %.0f z %.0f  R97 %.0f  n %d" % (cx, cz, R, eye.sum()))
# eye texels map for debug
dbg = img.copy()
dbg[eye] = [0, 255, 255]

# ---- main eye islands 27 / 28: UV boxes and colour classes
info = {"third_eye": {"x": cx, "z": cz, "r": R}}
for k in (27, 28):
    m = tex_isl == k
    ys, xs = np.nonzero(m)
    info[f"eye{k}"] = {"px_box": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())],
                       "x": float(np.median(xz[..., 0][m])), "z": float(np.median(xz[..., 2][m]))}
    dbg[m & (ss < 0.38) & (vv > 0.45)] = [255, 0, 255]

# ---- plain green square inside the band island (9) for the skull-hole patches
m9 = tex_isl == 9
g = m9 & (hh > 120) & (hh < 200) & (ss > 0.25)
lum = img.mean(-1)
best = None
S = 96                                    # square size in px
step = 16
for y in range(0, H - S, step):
    for x in range(0, W - S, step):
        blk = g[y:y + S, x:x + S]
        if blk.mean() < 0.999:
            continue
        var = lum[y:y + S, x:x + S].std()
        if best is None or var < best[0]:
            best = (var, x, y)
if best:
    var, x, y = best
    info["green_px"] = [x, y, x + S, y + S]
    info["green_uv"] = [x / W, 1 - (y + S) / H, (x + S) / W, 1 - y / H]
    info["green_rgb"] = img[y:y + S, x:x + S].reshape(-1, 3).mean(0).round(1).tolist()
    print("green square", info["green_px"], "std %.2f" % var, info["green_rgb"])
    dbg[y:y + S, x:x + 3] = [255, 255, 0]; dbg[y:y + S, x + S - 3:x + S] = [255, 255, 0]
    dbg[y:y + 3, x:x + S] = [255, 255, 0]; dbg[y + S - 3:y + S, x:x + S] = [255, 255, 0]
# texel density of the band island (uv area per world area)
def tri_area3(p):
    return 0.5 * np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
def tri_area2(u):
    a = u[:, 1] - u[:, 0]; b = u[:, 2] - u[:, 0]
    return 0.5 * np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])
s9 = isl == 9
info["band_uv_per_world"] = float(np.sqrt(tri_area2(uv[s9]).sum() / tri_area3(pos[s9]).sum()))
print("band uv/world", info["band_uv_per_world"])
json.dump(info, open(os.path.join(out, "analysis.json"), "w"), indent=1)
Image.fromarray(dbg.clip(0, 255).astype(np.uint8)).resize((2048, 2048)).save(os.path.join(out, "analysis_debug.png"))
np.save(os.path.join(out, "tex_isl.npy"), tex_isl.astype(np.int16))
