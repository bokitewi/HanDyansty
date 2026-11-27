# Build the 方相氏 mask textures from the purchased 4K diffuse.
#  1. main eye islands -> gold (sclera bright gold, iris ring deep gold, black rings kept, red socket kept)
#  2. forehead third eye -> round green plate (gold outline kept), then two small painted eyes copied from
#     the front projection of the (already narrowed) main eyes, scaled down
#  3. properties: R0 G0 B=metal (gold) A=roughness ; normal: flat (R=G=128, A=128, B=0)
# Usage: python -P tex_build.py <prep_tris.npz> <src.jpg> <analysis.json> <tex_params.json> <out_dir> <texconv>
import sys, os, json, subprocess
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raster import uv_to_px, raster

tris_p, src_p, ana_p, prm_p, out, texconv = sys.argv[1:7]
os.makedirs(out, exist_ok=True)
d = np.load(tris_p); ana = json.load(open(ana_p)); P = json.load(open(prm_p))
UV, POS, ISL = d["uv"], d["pos"], d["isl"]
src = Image.open(src_p).convert("RGB")
W, H = src.size
img = np.asarray(src, np.float32)
hsv = np.asarray(src.convert("HSV"), np.float32)
hh = hsv[..., 0] * (360.0 / 255); ss = hsv[..., 1] / 255; vv = hsv[..., 2] / 255
lum = img @ np.array([0.299, 0.587, 0.114], np.float32)

def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ texel -> island map (prep geometry)
idx, bary, _ = raster(uv_to_px(UV, W, H), W, H)
tisl = np.where(idx >= 0, ISL[np.maximum(idx, 0)], -1)
metal = np.zeros((H, W), np.float32)
rough = np.full((H, W), P["rough_base"], np.float32)

# ------------------------------------------------------------------ 1. gold main eyes
eyem = np.isin(tisl, P["eye_islands"])
eyem = np.asarray(Image.fromarray((eyem * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0  # cover edge texels
huew = sstep(18, 28, hh) * (1 - sstep(64, 74, hh))               # warm yellow band
bright = sstep(0.24, 0.36, vv)
w_iris = huew * bright * sstep(0.62, 0.72, ss) * sstep(0.45, 0.55, vv)
w_scl = huew * bright * (1 - sstep(0.62, 0.72, ss) * sstep(0.45, 0.55, vv))
w_iris *= eyem; w_scl *= eyem
m_s = w_scl > 0.5; m_i = w_iris > 0.5
ls = np.percentile(lum[m_s], 90); li = np.percentile(lum[m_i], 90)
print("gold: sclera texels", int(m_s.sum()), "lum p90 %.1f" % ls, "| iris texels", int(m_i.sum()), "lum p90 %.1f" % li)
def ramp(rel, stops):
    # piecewise-linear gradient map: stops = [(rel, [r,g,b]), ...]
    xs = np.array([s[0] for s in stops], np.float32); cs = np.array([s[1] for s in stops], np.float32)
    r = np.clip(rel, xs[0], xs[-1])
    out = np.zeros(rel.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(r, xs, cs[:, c])
    return out
scl_col = ramp(lum / ls, P["gold_ramp"])
iris_col = ramp(lum / li, P["iris_ramp"])
img = img * (1 - w_scl[..., None] - w_iris[..., None]) + scl_col * w_scl[..., None] + iris_col * w_iris[..., None]
metal = np.maximum(metal, w_scl + w_iris)
rough = rough * (1 - metal) + P["rough_gold"] * metal

# ------------------------------------------------------------------ 2a. forehead: third eye -> green plate
TCX, TCY = P["third_eye_texel"]; R_FILL, R_EDGE = P["fill_r_texel"], P["fill_edge_texel"]
yy, xx = np.mgrid[0:H, 0:W]
rt = np.hypot(xx + 0.5 - TCX, yy + 0.5 - TCY)
fore = tisl == P["forehead_island"]
near = fore & (rt < R_FILL + 120)
plate = near & (hh > 120) & (hh < 200) & (ss > 0.2) & (rt > R_FILL + 15)
pc = np.median(img[plate], 0)
print("plate green", pc.round(1), "texels", int(plate.sum()))
gx0, gy0, gx1, gy1 = ana["green_px"]
tile = lum[gy0:gy1, gx0:gx1]; tile = (tile - tile.mean()) / max(tile.mean(), 1)
th, tw = tile.shape
mott = tile[(yy % th), (xx % tw)]
fill_col = np.clip(pc[None, None] * (1 + 0.8 * mott)[..., None], 0, 255)
wf = (1 - sstep(R_FILL - R_EDGE, R_FILL, rt)) * fore
img = img * (1 - wf[..., None]) + fill_col * wf[..., None]
metal *= (1 - wf); rough = rough * (1 - wf) + P["rough_base"] * wf
# thin gold outline on the plate edge where it meets the beads (the Y-plate arms already carry one)
LW = P["outline_w_texel"]
line = np.clip(1 - np.abs(rt - (R_FILL - LW)) / LW, 0, 1) * fore
oc = np.array(P["outline_rgb"], np.float32)
img = img * (1 - line[..., None]) + oc * (0.75 + 0.25 * (1 + 0.8 * mott))[..., None] * line[..., None]

# ------------------------------------------------------------------ 2b. small painted eyes
# front-projection stamp of each main eye island with a depth test (smallest y = front)
def stamp(island, res):
    sel = ISL == island
    p = POS[sel]; u = UV[sel]
    x0, x1 = p[..., 0].min() - 10, p[..., 0].max() + 10
    z0, z1 = p[..., 2].min() - 10, p[..., 2].max() + 10
    Sw = int((x1 - x0) / res) + 1; Sh = int((z1 - z0) / res) + 1
    depth = np.full((Sh, Sw), np.inf, np.float32)
    suv = np.zeros((Sh, Sw, 2), np.float32); cov = np.zeros((Sh, Sw), bool)
    for t, tu in zip(p, u):
        q = np.stack([(t[:, 0] - x0) / res, (z1 - t[:, 2]) / res], -1)
        qx0 = max(int(np.floor(q[:, 0].min())), 0); qx1 = min(int(np.ceil(q[:, 0].max())), Sw - 1)
        qy0 = max(int(np.floor(q[:, 1].min())), 0); qy1 = min(int(np.ceil(q[:, 1].max())), Sh - 1)
        if qx1 < qx0 or qy1 < qy0:
            continue
        gx, gy = np.meshgrid(np.arange(qx0, qx1 + 1) + 0.5, np.arange(qy0, qy1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = q
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9:
            continue
        w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
        w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
        w2 = 1 - w0 - w1
        m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        dz = w0 * t[0, 1] + w1 * t[1, 1] + w2 * t[2, 1]
        sl = (slice(qy0, qy1 + 1), slice(qx0, qx1 + 1))
        better = m & (dz < depth[sl])
        depth[sl][better] = dz[better]
        uu = w0 * tu[0, 0] + w1 * tu[1, 0] + w2 * tu[2, 0]
        vv_ = w0 * tu[0, 1] + w1 * tu[1, 1] + w2 * tu[2, 1]
        suv[sl][better] = np.stack([uu, vv_], -1)[better]
        cov[sl] |= m
    return dict(x0=x0, z1=z1, res=res, uv=suv, cov=cov, Sw=Sw, Sh=Sh)

def bilinear(a, x, y):
    Hh, Ww = a.shape[:2]
    x = np.clip(x - 0.5, 0, Ww - 1.001); y = np.clip(y - 0.5, 0, Hh - 1.001)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    if a.ndim == 2:
        a = a[..., None]; sq = True
    else:
        sq = False
    r = (a[y0, x0] * ((1 - fx) * (1 - fy))[..., None] + a[y0, x0 + 1] * (fx * (1 - fy))[..., None]
         + a[y0 + 1, x0] * ((1 - fx) * fy)[..., None] + a[y0 + 1, x0 + 1] * (fx * fy)[..., None])
    return r[..., 0] if sq else r

# world x,z of every forehead texel near the plate
reg = fore & (rt < P["paint_r_texel"])
ri = np.nonzero(reg)
k_ = idx[ri]; b_ = bary[ri]
wx = (POS[k_, :, 0] * b_).sum(1); wz = (POS[k_, :, 2] * b_).sum(1)
base_rgb = img.copy(); base_metal = metal.copy()
K = P["small_scale"]; DX = P["small_dx"]; ZC = P["small_z"]
for side, isl_id in ((1, P["eye_right_island"]), (-1, P["eye_left_island"])):
    st = stamp(isl_id, 2.0)
    e = [v for v in json.load(open(P["prep_info"]))["eyes"].values() if v["s"] == side][0]
    # stamp centre = bbox centre of the deformed island in x,z
    sel = ISL == isl_id
    ecx = (POS[sel][..., 0].min() + POS[sel][..., 0].max()) / 2
    ecz = (POS[sel][..., 2].min() + POS[sel][..., 2].max()) / 2
    # texel (world) -> main eye world point
    mx = ecx + (wx - side * DX) / K
    mz = ecz + (wz - ZC) / K
    sx = (mx - st["x0"]) / st["res"]; sy = (st["z1"] - mz) / st["res"]
    inside = (sx >= 1) & (sx < st["Sw"] - 1) & (sy >= 1) & (sy < st["Sh"] - 1)
    covf = st["cov"].astype(np.float32)
    # soften coverage edge (antialias)
    covf = np.asarray(Image.fromarray((covf * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
    a = np.where(inside, bilinear(covf, sx, sy), 0)
    a = np.clip((a - 0.35) / 0.3, 0, 1)
    suv = bilinear(st["uv"], sx, sy)
    px = suv[:, 0] * W; py = (1 - suv[:, 1]) * H
    col = bilinear(base_rgb, px, py)
    met = bilinear(base_metal, px, py)
    tgt = (ri[0][inside], ri[1][inside])
    aa = a[inside][:, None]
    img[tgt] = img[tgt] * (1 - aa) + col[inside] * aa
    metal[tgt] = metal[tgt] * (1 - aa[:, 0]) + met[inside] * aa[:, 0]
    print("small eye", side, "painted texels", int((a > 0.5).sum()))
rough = P["rough_base"] * (1 - metal) + P["rough_gold"] * metal

# ------------------------------------------------------------------ 2c. dark throat swatch for the mouth backing (unused skull texels)
du0, dv0, du1, dv1 = P["dark_box_uv"]
bx0, by0, bx1, by1 = int(du0 * W), int((1 - dv1) * H), int(du1 * W), int((1 - dv0) * H)
used = (tisl[by0:by1, bx0:bx1] >= 0).sum()
print("dark swatch px", (bx0, by0, bx1, by1), "texels used by kept faces:", int(used))
if used:
    raise SystemExit("dark swatch overlaps kept faces")
dk = np.array(P["dark_rgb"], np.float32)
img[by0:by1, bx0:bx1] = dk * (1 + 0.25 * mott[by0:by1, bx0:bx1])[..., None]
metal[by0:by1, bx0:bx1] = 0
rough[by0:by1, bx0:bx1] = P["rough_dark"]
# ------------------------------------------------------------------ 2d. ear-cap gold rim swatch (unused skull texels; the cut caps map here)
if "rim_box_uv" in P:
    ru0, rv0, ru1, rv1 = P["rim_box_uv"]
    rx0, ry0, rx1, ry1 = int(ru0 * W), int((1 - rv1) * H), int(ru1 * W), int((1 - rv0) * H)
    cap_isl = set(P.get("cap_islands", []))
    blk = tisl[ry0:ry1, rx0:rx1]
    foreign = int(((blk >= 0) & ~np.isin(blk, list(cap_isl))).sum())
    print("rim swatch px", (rx0, ry0, rx1, ry1), "texels used by other faces:", foreign)
    if foreign:
        raise SystemExit("rim swatch overlaps kept faces")
    rc = np.array(P["rim_rgb"], np.float32)
    img[ry0:ry1, rx0:rx1] = rc * (1 + 0.35 * mott[ry0:ry1, rx0:rx1])[..., None]
    metal[ry0:ry1, rx0:rx1] = 0
    rough[ry0:ry1, rx0:rx1] = P["rough_base"]

# ------------------------------------------------------------------ outputs
NAME = P["name"]
stage = os.path.join(out, "png"); os.makedirs(stage, exist_ok=True)
full = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
full.save(os.path.join(stage, f"{NAME}_diffuse_4k.png"))
SD = P["diffuse_size"]; SP = P["props_size"]; SN = P["normal_size"]
full.resize((SD, SD), Image.LANCZOS).save(os.path.join(stage, f"{NAME}_diffuse.png"))
Bm = Image.fromarray(np.clip(metal * 255, 0, 255).astype(np.uint8)).resize((SP, SP), Image.LANCZOS)
Am = Image.fromarray(np.clip(rough, 0, 255).astype(np.uint8)).resize((SP, SP), Image.LANCZOS)
zero = Image.new("L", (SP, SP), 0)
Image.merge("RGBA", (zero, zero, Bm, Am)).save(os.path.join(stage, f"{NAME}_properties.png"))
g128 = Image.new("L", (SN, SN), 128)
Image.merge("RGBA", (g128, g128, Image.new("L", (SN, SN), 0), g128)).save(os.path.join(stage, f"{NAME}_normal.png"))
dbg = np.asarray(full, np.float32).copy()
dbg[metal > 0.5] = dbg[metal > 0.5] * 0.5 + np.array([0, 255, 255]) * 0.5
Image.fromarray(dbg.astype(np.uint8)).crop((TCX - 420, TCY - 320, TCX + 420, TCY + 320)).save(os.path.join(out, "dbg_forehead.png"))
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).crop((TCX - 420, TCY - 320, TCX + 420, TCY + 320)).save(os.path.join(out, "crop_forehead.png"))

def enc(nm, fmt, extra):
    cmd = [texconv, "-nologo", "-y", "-f", fmt, "-m", "0", *extra, "-o", out, os.path.join(stage, f"{NAME}_{nm}.png")]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stdout + r.stderr)
    dd = open(os.path.join(out, f"{NAME}_{nm}.dds"), "rb").read()
    print("DDS", nm, fmt, len(dd), dd[84:88])
enc("diffuse", "BC1_UNORM", ["-srgbi", "-srgbo"] if P.get("srgb") else [])
enc("properties", "BC3_UNORM", ["-sepalpha"])
enc("normal", "BC3_UNORM", ["-sepalpha"])
print("TEX_DONE")
