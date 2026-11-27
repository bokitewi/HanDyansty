# Copy official_robe_01 -> han_guanfu_01 (geometry unchanged), new mask, new variation + palette.
import shutil, sys
from pathlib import Path
CLO = Path(r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanJIn_Clothes")
STAGE = Path(sys.argv[1])
OLD, NEW = "hd_eastern_han_official_robe_01", "hd_han_guanfu_01"
src = CLO / "gfx/models/portraits/m_clothes/hd_eastern_han/official_robe_01"
dst = CLO / "gfx/models/portraits/m_clothes/hd_eastern_han/han_guanfu_01"
if dst.exists():
    raise SystemExit(f"refuse to overwrite {dst}")
dst.mkdir(parents=True)
for f in src.iterdir():
    if f.suffix == ".mesh" or (f.suffix == ".dds" and not f.name.endswith("_masks.dds")):
        shutil.copy2(f, dst / f.name.replace(OLD, NEW))
shutil.copy2(STAGE / f"m_clothes_sec_{NEW}_masks.dds", dst / f"m_clothes_sec_{NEW}_masks.dds")
asset = (src / f"m_clothes_sec_{OLD}.asset").read_text(encoding="utf-8")
shape = f'"m_clothes_sec_{OLD}Shape"'
assert asset.count(shape) == 1
asset = asset.replace(shape, "@@SHAPE@@").replace("official_robe_01/", "han_guanfu_01/").replace(OLD, NEW).replace("@@SHAPE@@", shape)
assert asset.count('variation = "m_clothes_sec_tgp_korean_nobility_01"') == 1
asset = asset.replace('variation = "m_clothes_sec_tgp_korean_nobility_01"', 'variation = "hd_han_guanfu_m_01"')
(dst / f"m_clothes_sec_{NEW}.asset").write_text(asset, encoding="utf-8", newline="\n")
pal_dir = CLO / "gfx/portraits/accessory_variations/hd_han_guanfu"
pal_dir.mkdir(parents=True, exist_ok=True)
shutil.copy2(STAGE / "hd_han_guanfu_palette.dds", pal_dir / "hd_han_guanfu_palette.dds")
var = CLO / "gfx/portraits/accessory_variations/hd_han_guanfu.txt"
if var.exists():
    raise SystemExit(f"refuse to overwrite {var}")
var.write_text('''\ufeff# 汉代官服（玄衣朱缘）：东汉官员长袍 official_robe_01 原纹理（朝鲜暗纹锦+素绸），调色板换玄/朱/白。
# 调色板列：0-3 衣身（玄，三档深浅显暗纹）4-7 领缘/袖缘/腰带（朱）8-11 中衣领与下摆露边（白）12-15 未用
variation = {
	name = "hd_han_guanfu_m_01"
	pattern = {
		weight = 1
		r = { textures = "tgp_korean_brocade_03" layout = "plain_fabric_layout" }
		g = { textures = "western_silk_plain_02" layout = "plain_fabric_layout" }
		b = { textures = "western_silk_plain_01" layout = "plain_fabric_layout" }
		a = { textures = "tgp_korean_brocade_03" layout = "plain_fabric_layout" }
	}
	pattern = {
		weight = 1
		r = { textures = "tgp_korean_brocade_01" layout = "plain_fabric_layout" }
		g = { textures = "western_silk_plain_02" layout = "plain_fabric_layout" }
		b = { textures = "western_silk_plain_01" layout = "plain_fabric_layout" }
		a = { textures = "tgp_korean_brocade_03" layout = "plain_fabric_layout" }
	}
	color_palette = { weight = 1 texture = "gfx/portraits/accessory_variations/hd_han_guanfu/hd_han_guanfu_palette.dds" }
}
''', encoding="utf-8", newline="\n")
for f in sorted(dst.iterdir()): print(f.name, f.stat().st_size)
print(asset)
