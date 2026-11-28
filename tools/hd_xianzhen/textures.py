"""TW3K (bjmy 陷阵营) -> CK3 portrait/artifact textures (PNG staging).
CK3: normal x=G y=A B=0; properties R=0 G=40/255 B=metal A=roughness. TW3K: normal x=A y=G; surface G=roughness, R=metal.
2026-11-26: the png/ inputs are texconv-linearized decodes of *_UNORM_SRGB sources, so srgb() below restores the stored
texels; the DDS step must NOT use -srgbi (it re-linearized them and darkened the deployed files).  TW3K y has the opposite
sense to CK3 storage, so A = 1 - TW_G (measured on the deployed shell/mask/dao normals and on TW3K sources)."""
import json, sys, os
import numpy as np
from PIL import Image
S = sys.argv[1]; SRC = os.path.join(S, "png"); OUT = os.path.join(S, "tex_png"); os.makedirs(OUT, exist_ok=True)
def load(n): return np.asarray(Image.open(os.path.join(SRC, n + ".png")).convert("RGBA")).astype(np.float32) / 255
def save(a, n): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, n + ".png"))
def res(a, w, h):
    return np.stack([np.asarray(Image.fromarray((np.clip(a[..., c], 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255 for c in range(4)], -1)
def srgb(x): return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.clip(x, 0, 1), 1 / 2.4) - 0.055)
def hsv(rgb):
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn + 1e-6; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, np.where(mx > 1e-4, (mx - mn) / (mx + 1e-6), 0), mx
def ramp(x, a, b): return np.clip((x - a) / (b - a), 0, 1)
def normal(n):
    x = n[..., 3] * 2 - 1; y = -(n[..., 1] * 2 - 1)   # TW Y sense -> CK3 storage (A = 1 - G)
    L = np.sqrt(x * x + y * y); k = np.where(L > 0.95, 0.95 / (L + 1e-6), 1.0); x *= k; y *= k
    o = np.zeros_like(n); o[..., 0] = x * .5 + .5; o[..., 1] = x * .5 + .5; o[..., 2] = 0; o[..., 3] = y * .5 + .5
    return o
def props(metal, rough):
    o = np.zeros(metal.shape + (4,), np.float32); o[..., 1] = 40 / 255; o[..., 2] = metal; o[..., 3] = rough; return o
rep = {}
def build(key, diff, nrm, surf, metal_fn, rough_rng, target, crop=None, size=None, alpha=False):
    D, N, M = load(diff), load(nrm), load(surf)
    H, W = D.shape[:2]
    N = res(N, W, H) if N.shape[:2] != (H, W) else N
    M = res(M, W, H) if M.shape[:2] != (H, W) else M
    if crop:
        x0, x1 = int(crop[0] * W), int(np.ceil(crop[1] * W))
        D, N, M = D[:, x0:x1], N[:, x0:x1], M[:, x0:x1]
    if size:
        D, N, M = res(D, *size), res(N, *size), res(M, *size)
    rgb = srgb(D[..., :3])
    metal = metal_fn(rgb, M)
    sel = metal > 0.5
    lum = rgb @ np.array([.299, .587, .114])
    med = float(np.median(lum[sel])) if sel.any() else 0.5
    g = float(np.clip(target / max(med, 1e-3), 1.0, 2.6)) if target else 1.0
    out = D.copy(); out[..., :3] = np.clip(rgb * (1 + (g - 1) * metal[..., None]), 0, 1)
    if not alpha: out[..., 3] = 1.0
    rough = np.clip(M[..., 1], *rough_rng)
    save(out, key + "_diffuse"); save(normal(N), key + "_normal"); save(props(metal, rough), key + "_properties")
    rep[key] = {"size": list(out.shape[:2][::-1]), "metal_frac": float(sel.mean()), "metal_median_lum": med, "gain": g,
                "rough_mean": float(rough.mean()), "alpha_min": float(D[..., 3].min())}
def steel_bronze(rgb, M):
    h, s, v = hsv(rgb)
    steel = (1 - ramp(s, 0.22, 0.38)) * ramp(v, 0.03, 0.08)
    bronze = ramp(s, 0.30, 0.45) * ((h > 25) & (h < 70)) * ramp(v, 0.15, 0.30)
    return np.clip(np.maximum(steel * 0.85, bronze * 0.9), 0, 0.9)
def mask_steel(rgb, M):
    h, s, v = hsv(rgb); return 0.85 * ramp(v, 0.03, 0.08) * (1 - ramp(s, 0.35, 0.55))
def none(rgb, M): return np.zeros(rgb.shape[:2], np.float32)
def dao(rgb, M):
    h, s, v = hsv(rgb)
    grey = (1 - ramp(s, 0.18, 0.32)) * ramp(v, 0.04, 0.10)
    return np.clip(np.maximum(M[..., 0] / 0.35, grey), 0, 1) * 0.9 * (M[..., 1] < 0.97)
build("shell", "xianzhenkui2_diffuse", "xianzhenkui_normal", "xianzhenkui2_gloss_map", steel_bronze, (0.30, 0.90), 0.50, alpha=True)
build("mask", "bmj_diffuse", "bmj_normal", "bmj_gloss_map", mask_steel, (0.30, 0.90), 0.50)
build("plume", "Hanyumao_diffuse", "Hanyumao_normal", "Hanyumao_gloss_map", none, (0.70, 0.90), None, crop=(0.0, 0.2656), size=(256, 512), alpha=True)
build("dao", "Han2h_dao03_diffuse", "Han2h_dao03_normal", "Han2h_dao03_material_map", dao, (0.25, 0.95), 0.55)
json.dump(rep, open(os.path.join(OUT, "texture_report.json"), "w"), indent=1)
print(json.dumps(rep, indent=1))
