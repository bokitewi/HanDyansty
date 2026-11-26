# 烘焙方相氏玄衣里斗篷部分的熊皮棕底色：原版 fp1 nob_03 毛皮底色 × 调色板颜色（按着色器顺序 R→G→B→A 逐层 lerp）。
# 斗篷子网格用普通 portrait_attachment 着色器，法线 / 属性贴图直接按文件名引用原版（属性 R=G=B=0，只有 A 粗糙度）。
# Usage: python -P bake_bearfur.py <out_dir> <texconv.exe> [preview_png]
import sys, os, subprocess, tempfile
import numpy as np
from PIL import Image
OUT, TEXCONV = sys.argv[1], sys.argv[2]
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None
G = "D:/SteamLibrary/steamapps/common/Crusader Kings III/game/gfx/models/portraits/m_furs/fp1/nob_03/m_furs_secular_fp1_nob_03_"
# R = 毛皮（覆盖全部）：原版棕色行 (179,131,86) 压暗成熊皮棕；G/B/A = 原版棕色行第 4/8/12 列（皮带、皮革、饰件）
COLS = [(130, 92, 62), (79, 79, 79), (173, 137, 81), (140, 60, 14)]
NAME = "hd_fangxiang_bearfur_diffuse"
d = np.asarray(Image.open(G + "diffuse.dds").convert("RGBA"), np.float32) / 255
m = np.asarray(Image.open(G + "masks.dds").convert("RGBA").resize(d.shape[1::-1]), np.float32) / 255
col = np.ones(d.shape[:2] + (3,), np.float32)
for i, c in enumerate(COLS):
    col = col * (1 - m[..., i:i + 1]) + (np.array(c, np.float32) / 255) * m[..., i:i + 1]
res = np.dstack([np.clip(d[..., :3] * col, 0, 1), np.ones(d.shape[:2], np.float32)])
img = Image.fromarray((res * 255 + 0.5).astype(np.uint8), "RGBA")
os.makedirs(OUT, exist_ok=True)
with tempfile.TemporaryDirectory() as td:
    png = os.path.join(td, NAME + ".png"); img.save(png)
    r = subprocess.run([TEXCONV, "-nologo", "-y", "-f", "BC1_UNORM", "-m", "0", "-o", OUT, png], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stdout + r.stderr)
if PREVIEW:
    img.convert("RGB").save(PREVIEW)
b = open(os.path.join(OUT, NAME + ".dds"), "rb").read()
print("BAKED", NAME, len(b), b[84:88], "mean rgb", (res[..., :3].mean((0, 1)) * 255).round(1))
