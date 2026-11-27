# 方相氏玄衣 v2：衣服自带大皮草斗篷（熊皮棕）。在 install_clothes.py 之后运行。
#  - 拷入 merge_robe_fur.py 合成的 m_/f_clothes_hd_fangxiang_xuanyi(.mesh + _bs_*.mesh) 与 bake_bearfur.py 的熊皮棕贴图
#  - 重写我们自己的 hd_fangxiang_xuanyi.asset：子网格 0 = 道袍（pattern，玄色调色板），子网格 1 = 斗篷（普通着色器）
#  - 旗标规则的斗篷组改为 no_cloak（斗篷已在衣服里，避免叠两层）
# 配饰名、实体名、基因、编辑器条目都不变。可重复运行。
# Usage: python -P install_robe_fur.py <mods_root> <built_dir> <backup_dir>
import sys, os, re, shutil
ROOT, BUILT, BK = sys.argv[1:4]
C = os.path.join(ROOT, "HanJIn_Clothes")
DST = os.path.join(C, "gfx/models/portraits/m_clothes/hd_fangxiang")
ASSET = os.path.join(DST, "hd_fangxiang_xuanyi.asset")
RULE = os.path.join(C, "gfx/portraits/portrait_modifiers/07_zz_hd_fangxiangshi_mask.txt")
log = []
os.makedirs(BK, exist_ok=True)
for p in (ASSET, RULE):
    b = os.path.join(BK, os.path.basename(p))
    if os.path.exists(p) and not os.path.exists(b):
        shutil.copy2(p, b); log.append("backup " + os.path.basename(p))

M_SHAPES = ["infant", "fat", "gaunt", "muscular", "old", "dwarf"]
F_SHAPES = ["infant", "fat", "gaunt", "muscular", "old", "dwarf", "pregnant", "bust_min", "bust_max", "cloak_offset"]
ATTR = {"infant": "bs_body_infant_1", "fat": "bs_body_fat_1", "gaunt": "bs_body_gaunt_1", "muscular": "bs_body_muscular_1",
        "old": "bs_body_old_1", "dwarf": "bs_body_dwarf_1", "pregnant": "bs_body_pregnant_1",
        "bust_min": "bs_body_breast_size_min", "bust_max": "bs_body_breast_size_max", "cloak_offset": "bs_cloak_offset"}
files = ["hd_fangxiang_bearfur_diffuse.dds"]
for g, shapes in (("m", M_SHAPES), ("f", F_SHAPES)):
    n = f"{g}_clothes_hd_fangxiang_xuanyi"
    files += [n + ".mesh"] + [f"{n}_bs_{s}.mesh" for s in shapes]
for f in files:
    shutil.copy2(os.path.join(BUILT, f), os.path.join(DST, f))
log.append(f"copied {len(files)} files")

MASK = "gfx/models/portraits/m_clothes/tgp_chinese/taoist_priest_01/m_clothes_rel_tgp_taoist_priest_01_masks.dds"
def block(g, shapes):
    n = f"{g}_clothes_hd_fangxiang_xuanyi"
    shape = f"{g}_clothes_rel_tgp_taoist_priest_01Shape"
    bs = "\n".join(f'\tblend_shape = {{ id = "{n}_bs_{s}" type = "{n}_bs_{s}.mesh" }}' for s in shapes)
    at = "\n".join(f'\tattribute = {{ name = "{ATTR[s]}" blend_shape = "{n}_bs_{s}" }}' for s in shapes)
    return f"""pdxmesh = {{
	name = "{n}_mesh"
	file = "{n}.mesh"

{bs}

	# submesh 0: robe, pattern shader -> the entity's xuan palette
	meshsettings = {{
		name = "{shape}"
		index = 0
		texture_diffuse = "m_clothes_rel_tgp_taoist_priest_01_diffuse.dds"
		texture_normal = "m_clothes_rel_tgp_taoist_priest_01_normal.dds"
		texture_specular = "m_clothes_rel_tgp_taoist_priest_01_properties.dds"
		shader = "portrait_attachment_pattern"
		shader_file = "gfx/FX/jomini/portrait.shader"
	}}
	# submesh 1: fp1 nob_03 fur cloak, plain shader, baked bear-brown diffuse
	meshsettings = {{
		name = "{shape}"
		index = 1
		texture_diffuse = "hd_fangxiang_bearfur_diffuse.dds"
		texture_normal = "m_furs_secular_fp1_nob_03_normal.dds"
		texture_specular = "m_furs_secular_fp1_nob_03_properties.dds"
		shader = "portrait_attachment"
		shader_file = "gfx/FX/jomini/portrait.shader"
	}}
}}

entity = {{
	name = "{n}_entity"
	pdxmesh = "{n}_mesh"
{at}
	game_data = {{
		portrait_entity_user_data = {{
			portrait_accessory = {{
				pattern_mask = "{MASK}"
				variation = "hd_fangxiang_xuanyi"
			}}
		}}
	}}
}}
"""
text = ("# 2026-11-26 fangxiangshi black robe v2: vanilla TGP taoist robe + FP1 nob_03 fur cloak merged into one mesh\n"
        "# (tools/fangxiang_mask/merge_robe_fur.py). Robe keeps the xuan palette; the cloak uses a baked bear-brown diffuse.\n\n"
        + block("m", M_SHAPES) + "\n" + block("f", F_SHAPES))
open(ASSET, "w", encoding="utf-8", newline="\n").write(text)
log.append("asset rewritten")

# flag rule: cloak group -> no_cloak (the fur is part of the robe now)
t = open(RULE, "rb").read().decode("utf-8-sig")
if "hd_fangxiangshi_fur_cloak_male" in t:
    new = """	hd_fangxiangshi_no_extra_cloak = {
		dna_modifiers = {
			accessory = { mode = add gene = cloaks template = no_cloak range = { 0 1 } }
		}
		weight = { base = 0 modifier = { add = 100 has_character_flag = hd_fangxiangshi } }
	}
}
"""
    t2 = re.sub(r"\thd_fangxiangshi_fur_cloak_male = \{.*?\n\}\n?$", new, t, flags=re.S)
    assert t2 != t, "cloak entries not replaced"
    t2 = t2.replace("# 2026-11-25 方相氏整套服装：玄衣（原版中华道袍换玄色）+ 原版大皮草斗篷（原版毛色）。",
                    "# 2026-11-25 方相氏整套服装：玄衣（原版中华道袍换玄色）；2026-11-26 起大皮草斗篷（熊皮棕）已合进玄衣本身，斗篷组改为去掉其他斗篷。")
    open(RULE, "w", encoding="utf-8-sig", newline="\n").write(t2)
    log.append("flag rule: cloak group -> no_cloak")
print("\n".join(log)); print("INSTALL_ROBE_FUR_DONE")
