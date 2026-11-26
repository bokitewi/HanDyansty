# Small numpy triangle rasterizer shared by the texture scripts.
import numpy as np

def uv_to_px(uv, W, H):
    """Blender UV (v up) -> pixel coords (x right, y down), pixel centres at integer+0.5."""
    return np.stack([uv[..., 0] * W, (1.0 - uv[..., 1]) * H], -1)

def raster(tris_px, W, H, tri_ids=None, eps=1e-4):
    """tris_px: (T,3,2) pixel coords. Returns (tri index map int32 -1 empty, bary (H,W,3) float32, count map)."""
    idx = np.full((H, W), -1, np.int32)
    bary = np.zeros((H, W, 3), np.float32)
    cnt = np.zeros((H, W), np.uint8)
    ids = np.arange(len(tris_px)) if tri_ids is None else tri_ids
    for t, k in zip(tris_px, ids):
        x0 = max(int(np.floor(t[:, 0].min())), 0); x1 = min(int(np.ceil(t[:, 0].max())), W - 1)
        y0 = max(int(np.floor(t[:, 1].min())), 0); y1 = min(int(np.ceil(t[:, 1].max())), H - 1)
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = t
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-12:
            continue
        w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
        w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
        w2 = 1 - w0 - w1
        m = (w0 >= -eps) & (w1 >= -eps) & (w2 >= -eps)
        if not m.any():
            continue
        sl = (slice(y0, y1 + 1), slice(x0, x1 + 1))
        idx[sl][m] = k
        cnt[sl][m] = np.minimum(cnt[sl][m] + 1, 255)
        b = np.stack([w0, w1, w2], -1)
        bary[sl][m] = b[m]
    return idx, bary, cnt

def interp(idx, bary, attr):
    """attr: (T,3,C) per-corner attribute -> (H,W,C) interpolated (zeros where idx<0)."""
    H, W = idx.shape
    out = np.zeros((H, W, attr.shape[-1]), np.float32)
    m = idx >= 0
    a = attr[idx[m]]                       # (N,3,C)
    out[m] = (a * bary[m][..., None]).sum(1)
    return out

def dilate_fill(img, valid, iters=8):
    """Push colours outward from valid pixels into invalid ones (mip-safe padding)."""
    img = img.copy(); valid = valid.copy()
    for _ in range(iters):
        acc = np.zeros_like(img); n = np.zeros(valid.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sv = np.roll(valid, (dy, dx), (0, 1)); si = np.roll(img, (dy, dx), (0, 1))
            acc[sv] += si[sv]; n[sv] += 1
        new = (~valid) & (n > 0)
        img[new] = acc[new] / n[new][..., None]
        valid = valid | new
    return img
