# 汉代官服（玄衣朱缘）: mask = official_robe_01 mask + white hem band in B; palette = 玄/朱/白.
# usage: python make_textures.py <stage_dir> <zmap.npz>
import subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

MOD = Path(r"E:\documents\Paradox Interactive\Crusader Kings III\mod")
TEXCONV = MOD / "tools/third_party/DirectXTex/may2026/bin/texconv.exe"
SRC_MASK = MOD / "HanJIn_Clothes/gfx/models/portraits/m_clothes/hd_eastern_han/official_robe_01/m_clothes_sec_hd_eastern_han_official_robe_01_masks.dds"
STAGE = Path(sys.argv[1]); STAGE.mkdir(parents=True, exist_ok=True)
HEM = 6.0  # 白色中衣下摆露边高度（袍长约 155）

subprocess.run([str(TEXCONV), "-nologo", "-y", "-ft", "png", "-m", "1", "-o", str(STAGE), str(SRC_MASK)], check=True, capture_output=True)
m = np.array(Image.open(STAGE / (SRC_MASK.stem + ".png")).convert("RGBA"))
d = np.load(sys.argv[2]); z = d["zmap"]; zmin = float(d["zmin"])
assert z.shape == m.shape[:2], (z.shape, m.shape)
cov = np.isfinite(z)
band = cov & (z < zmin + HEM)
# pad 3 px into the empty gutter only, never into another island
grown = ndimage.binary_dilation(band, iterations=3) & ~cov
band_all = band | grown
assert not (band & (m[..., 1] > 128)).any()
m[band_all, 2] = 255
png = STAGE / "m_clothes_sec_hd_han_guanfu_01_masks.png"
Image.fromarray(m, "RGBA").save(png)
subprocess.run([str(TEXCONV), "-nologo", "-y", "-f", "BC3_UNORM", "-sepalpha", "-m", "0", "-o", str(STAGE), str(png)], check=True, capture_output=True)
print("mask", STAGE / png.with_suffix(".dds").name, "band", int(band.sum()), "pad", int(grown.sum()))

# palette 16 x N: cols 0-3 R(衣身 玄, 暗纹锦需深浅三色), 4-7 G(缘边/腰带 朱), 8-11 B(中衣领/下摆 白), 12-15 A(未用, 同玄)
rows = [
    ((38, 26, 25), (27, 18, 18), (52, 35, 32)),
    ((34, 24, 24), (24, 16, 17), (47, 32, 30)),
    ((42, 28, 26), (30, 20, 19), (57, 38, 34)),
    ((36, 25, 23), (26, 17, 16), (50, 34, 30)),
]
reds = [(178, 44, 30), (168, 40, 28), (186, 50, 32), (172, 46, 31)]
whites = [(242, 238, 230), (238, 234, 225), (245, 242, 235), (240, 236, 228)]
pal = np.zeros((len(rows), 16, 4), np.uint8); pal[..., 3] = 255
for y, (x0, xd, xl) in enumerate(rows):
    pal[y, 0:4, :3] = (x0, xd, xl, x0)
    pal[y, 4:8, :3] = reds[y]
    pal[y, 8:12, :3] = whites[y]
    pal[y, 12:16, :3] = x0
# 游戏按 BGRA 读调色板（原版均为 B8G8R8A8），写成 R8G8B8A8 会红蓝互换
ppng = STAGE / "hd_han_guanfu_palette.png"
Image.fromarray(pal, "RGBA").save(ppng)
subprocess.run([str(TEXCONV), "-nologo", "-y", "-f", "B8G8R8A8_UNORM", "-m", "5", "-o", str(STAGE), str(ppng)], check=True, capture_output=True)
print("palette", STAGE / "hd_han_guanfu_palette.dds")

# flat preview texture (UV0) for Blender: R->玄, G->朱, B->白 layered in channel order
f = m.astype(float) / 255
c = np.zeros(m.shape[:2] + (3,)); c[:] = np.array(rows[0][0]) / 255
for ch, col in ((1, reds[0]), (2, whites[0])):
    a = f[..., ch:ch + 1]; c = c * (1 - a) + np.array(col) / 255 * a
Image.fromarray((c * 255).astype(np.uint8)).save(STAGE / "preview_tex.png")
