# 方相氏整套服装：原版「中华道袍」(TGP m/f_clothes_rel_tgp_taoist_priest_01) 换玄色调色板 + 原版「大皮草斗篷」
# (FP1 male/female_furs_secular_fp1_nobility_03，原版毛色)。不拷贝任何原版文件：新实体按名字引用原版网格。
# 写入：HanJIn_Clothes（调色板、变体、实体、配饰、编辑器条目、旗标规则）；HanDyansty + HanJin（服装基因 252、本地化）。
# 可重复运行：已有的部分跳过；基因与编辑器文件每次读当前内容后按字节插入，不改原有换行。
# Usage: python -P install_clothes.py <mods_root> <texconv.exe>
import sys, os, re, subprocess, tempfile
import numpy as np
from PIL import Image
ROOT, TEXCONV = sys.argv[1], sys.argv[2]
C = os.path.join(ROOT, "HanJIn_Clothes")
TPL = "hd_fangxiang_xuanyi_clothes"
ACC_M, ACC_F = "m_clothes_hd_fangxiang_xuanyi", "f_clothes_hd_fangxiang_xuanyi"
VAR = "hd_fangxiang_xuanyi"
FLAG = "hd_fangxiangshi"
XUAN = (44, 24, 26)                   # 玄色：黑中透暗红（调色板与底色直接相乘，底色约 0.93）
log = []

def write_new(p, text, bom=True):
    if os.path.exists(p):
        return False
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8-sig" if bom else "utf-8", newline="\n").write(text)
    log.append("new " + os.path.relpath(p, ROOT)); return True
def insert_after_bytes(p, pattern, text, marker):
    b = open(p, "rb").read()
    if marker.encode("utf-8") in b:
        log.append("skip (present) " + os.path.relpath(p, ROOT)); return
    m = re.search(pattern, b, re.S)
    if not m:
        raise SystemExit("anchor not found in " + p)
    nl = b"\r\n" if m.group(0).endswith(b"\r\n") else b"\n"
    open(p, "wb").write(b[:m.end()] + text.encode("utf-8").replace(b"\n", nl) + b[m.end():])
    log.append("inserted into " + os.path.relpath(p, ROOT))

# ------------------------------------------------------------------ palette (16 x 4, every column 玄)
pal = os.path.join(C, "gfx/portraits/accessory_variations/hd_fangxiang/hd_fangxiang_xuanyi_palette.dds")
if not os.path.exists(pal):
    os.makedirs(os.path.dirname(pal), exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        png = os.path.join(td, "hd_fangxiang_xuanyi_palette.png")
        a = np.zeros((4, 16, 4), np.uint8); a[..., :3] = XUAN; a[..., 3] = 255
        Image.fromarray(a, "RGBA").save(png)
        r = subprocess.run([TEXCONV, "-nologo", "-y", "-f", "B8G8R8A8_UNORM", "-m", "1", "-o", os.path.dirname(pal), png], capture_output=True, text=True)
        if r.returncode:
            raise SystemExit(r.stdout + r.stderr)
    log.append("new palette")

# ------------------------------------------------------------------ variation (pattern layout copied from vanilla m_clothes_rel_tgp_taoist_priest_01)
write_new(os.path.join(C, "gfx/portraits/accessory_variations/hd_fangxiang_xuanyi.txt"), f"""# 2026-11-25 方相氏玄衣：原版中华道袍的花纹布局不变，调色板 16 列全部换成玄色 {XUAN}。
variation = {{
	name = "{VAR}"
	pattern = {{
		weight = 1
		r = {{ textures = "western_silk_plain_01" layout = "plain_fabric_layout" }}
		g = {{ textures = "western_silk_plain_01" layout = "plain_fabric_layout" }}
		b = {{ textures = "tgp_hemp_01" layout = "small_trim_layout" }}
		a = {{ textures = "tgp_hemp_01" layout = "small_trim_layout" }}
	}}
	color_palette = {{ weight = 1 texture = "gfx/portraits/accessory_variations/hd_fangxiang/hd_fangxiang_xuanyi_palette.dds" }}
}}
""")

# ------------------------------------------------------------------ entities: reuse the vanilla pdxmesh by name (male has no active body shapes in vanilla)
MASK = "gfx/models/portraits/m_clothes/tgp_chinese/taoist_priest_01/m_clothes_rel_tgp_taoist_priest_01_masks.dds"
FEM_ATTR = "\n".join(f'\tattribute = {{ name = "{n}" blend_shape = "f_clothes_rel_tgp_taoist_priest_01_bs_{s}" }}' for n, s in (
    ("bs_body_infant_1", "infant"), ("bs_body_fat_1", "fat"), ("bs_body_gaunt_1", "gaunt"), ("bs_body_muscular_1", "musc"),
    ("bs_body_old_1", "old"), ("bs_body_dwarf_1", "dwarf"), ("bs_body_pregnant_1", "pregnant"),
    ("bs_body_breast_size_min", "bust_min"), ("bs_body_breast_size_max", "bust_max")))
def ent(name, mesh, attrs=""):
    return f"""entity = {{
	name = "{name}_entity"
	pdxmesh = "{mesh}"
{attrs}
	game_data = {{
		portrait_entity_user_data = {{
			portrait_accessory = {{
				pattern_mask = "{MASK}"
				variation = "{VAR}"
			}}
		}}
	}}
}}
"""
write_new(os.path.join(C, "gfx/models/portraits/m_clothes/hd_fangxiang/hd_fangxiang_xuanyi.asset"),
          "# 2026-11-25 fangxiangshi black robe: vanilla TGP taoist robe meshes referenced by name, only the variation (palette) changes.\n\n"
          + ent(ACC_M, "m_clothes_rel_tgp_taoist_priest_01_mesh") + "\n" + ent(ACC_F, "f_clothes_rel_tgp_taoist_priest_01_mesh", FEM_ATTR), bom=False)

# ------------------------------------------------------------------ accessories
write_new(os.path.join(C, "gfx/portraits/accessories/hd_fangxiang_clothes.txt"), f"""# 2026-11-25 方相氏玄衣（原版中华道袍换玄色调色板），标签同原版道袍
{ACC_M} = {{
	set_tags = "shrink_arms,shrink_chest,shrink_belly"
	entity = {{ required_tags = "" shared_pose_entity = torso entity = {ACC_M}_entity }}
}}

{ACC_F} = {{
	set_tags = "shrink_arms,shrink_chest,shrink_belly"
	entity = {{ required_tags = "" shared_pose_entity = torso entity = {ACC_F}_entity }}
}}
""")

# ------------------------------------------------------------------ clothes gene template 252 (both mods), after hd_xiaofu_clothes
GENE = (f"\n\t\t\t# 2026-11-25 方相氏玄衣（原版中华道袍换玄色）\n\t\t\t{TPL} = {{\n\t\t\t\tindex = 252\n"
        f"\t\t\t\tmale = {{ 1 = {ACC_M} }}\n\t\t\t\tfemale = {{ 1 = {ACC_F} }}\n\t\t\t\tboy = male\n\t\t\t\tgirl = female\n\t\t\t}}\n")
for mod in ("HanDyansty", "HanJin"):
    p = os.path.join(ROOT, mod, "common/genes/05_genes_special_accessories_clothes.txt")
    if re.search(rb"index = 252\b", open(p, "rb").read()) and TPL.encode() not in open(p, "rb").read():
        raise SystemExit(mod + ": clothes index 252 already used")
    insert_after_bytes(p, rb"\t\t\thd_xiaofu_clothes = \{.*?\n\t\t\t\}\r?\n", GENE, TPL + " = {")

# ------------------------------------------------------------------ editor entry (dm_custom_clothes, after the Zhang Jiao robe)
p = os.path.join(C, "gfx/portraits/portrait_modifiers/dm_custom_clothes.txt")
insert_after_bytes(p, rb"\tadd_accessory_modifiers = \{\r?\n\t\tgene = clothes\r?\n\t\ttemplate = hd_zhang_jiao_yellow_clothes\r?\n.*?\r?\n\t\}\r?\n",
                   f"\n\tadd_accessory_modifiers = {{\n\t\tgene = clothes\n\t\ttemplate = {TPL}\n\t}}\n", "template = " + TPL)

# ------------------------------------------------------------------ flag rule: clothes + cloak groups appended to the mask rule file
p = os.path.join(C, "gfx/portraits/portrait_modifiers/07_zz_hd_fangxiangshi_mask.txt")
PRESERVE = ("outfit_tags = { beggar_rags hajj_clothes mena_stealth jester_outfit mena_stealth_hood spectacles_outfit spouse_outfit "
            "western_stealth western_stealth_hood imaginary_friend_adult imaginary_friend_child nightgown no_clothes no_headgear }")
RULE = f"""
# 2026-11-25 方相氏整套服装：玄衣（原版中华道袍换玄色）+ 原版大皮草斗篷（原版毛色）。与面具同用旗标 {FLAG}、priority 10。
hd_fangxiangshi_clothes = {{
	usage = game
	selection_behavior = max
	priority = 10

	hd_fangxiangshi_preserve_event_clothes = {{
		dna_modifiers = {{ }}
		{PRESERVE}
		weight = {{ base = 0 }}
	}}
	hd_fangxiangshi_xuanyi_male = {{
		dna_modifiers = {{
			accessory = {{ mode = add gene = clothes template = {TPL} accessory = {ACC_M} type = male }}
		}}
		weight = {{ base = 0 modifier = {{ add = 100 has_character_flag = {FLAG} is_female = no }} }}
	}}
	hd_fangxiangshi_xuanyi_female = {{
		dna_modifiers = {{
			accessory = {{ mode = add gene = clothes template = {TPL} accessory = {ACC_F} type = female }}
		}}
		weight = {{ base = 0 modifier = {{ add = 100 has_character_flag = {FLAG} is_female = yes }} }}
	}}
}}

hd_fangxiangshi_cloak = {{
	usage = game
	selection_behavior = max
	priority = 10

	hd_fangxiangshi_preserve_event_cloak = {{
		dna_modifiers = {{ }}
		{PRESERVE}
		weight = {{ base = 0 }}
	}}
	hd_fangxiangshi_fur_cloak_male = {{
		dna_modifiers = {{
			accessory = {{ mode = add gene = cloaks template = fp1_cloak accessory = male_furs_secular_fp1_nobility_03 type = male }}
		}}
		weight = {{ base = 0 modifier = {{ add = 100 has_character_flag = {FLAG} is_female = no }} }}
	}}
	hd_fangxiangshi_fur_cloak_female = {{
		dna_modifiers = {{
			accessory = {{ mode = add gene = cloaks template = fp1_cloak accessory = female_furs_secular_fp1_nobility_03 type = female }}
		}}
		weight = {{ base = 0 modifier = {{ add = 100 has_character_flag = {FLAG} is_female = yes }} }}
	}}
}}
"""
t = open(p, "rb").read()
if b"hd_fangxiangshi_clothes = {" not in t:
    nl = b"\r\n" if b"\r\n" in t else b"\n"
    open(p, "wb").write(t.rstrip(b"\r\n") + nl + RULE.encode("utf-8").replace(b"\n", nl))
    log.append("flag rule extended")

# ------------------------------------------------------------------ localization (editor name), both mods, 4 languages
LOC = {"simp_chinese": "方相氏玄衣", "english": "Fangxiangshi Black Robe", "japanese": "方相氏の玄衣", "korean": "방상시 현의"}
for mod in ("HanDyansty", "HanJin"):
    for lang, text in LOC.items():
        write_new(os.path.join(ROOT, mod, "localization", lang, f"hd_fangxiang_clothes_l_{lang}.yml"),
                  f"l_{lang}:\n" + "".join(f' PORTRAIT_MODIFIER_chinese_clothes_{a}:0 "{text}"\n' for a in (ACC_M, ACC_F)))
print("\n".join(log)); print("INSTALL_CLOTHES_DONE")
