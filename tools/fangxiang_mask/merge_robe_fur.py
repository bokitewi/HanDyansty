# 方相氏玄衣自带大皮草斗篷：把原版中华道袍（TGP）与原版大皮草斗篷（FP1 nob_03）合成一个 .mesh。
# 同一形状节点下两个子网格：index 0 = 道袍（pattern 着色器，走实体的玄色调色板），index 1 = 斗篷（普通着色器，烘好的熊皮棕贴图）。
# 体型形变取两边并集；某一边没有该形变时用它的原形状补位，子网格顺序与本体一致。
# Usage: blender -b --python merge_robe_fur.py -- <out_dir>
import sys, os, copy, importlib
pd = importlib.import_module("bl_ext.user_default.io_pdx_mesh.pdx_data")
OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
G = "D:/SteamLibrary/steamapps/common/Crusader Kings III/game/gfx/models/portraits/"

SETS = {
    "m": dict(name="m_clothes_hd_fangxiang_xuanyi",
              robe=G + "m_clothes/tgp_chinese/taoist_priest_01/m_clothes_rel_tgp_taoist_priest_01",
              fur=G + "m_furs/fp1/nob_03/m_furs_secular_fp1_nob_03",
              # attribute -> (robe bs suffix or None [vanilla male robe has its body shapes disabled], fur bs suffix)
              shapes={"bs_body_infant_1": ("infant", None, "infant"), "bs_body_fat_1": ("fat", None, "fat"),
                      "bs_body_gaunt_1": ("gaunt", None, "gaunt"), "bs_body_muscular_1": ("muscular", None, "muscular"),
                      "bs_body_old_1": ("old", None, "old"), "bs_body_dwarf_1": ("dwarf", None, "dwarf")}),
    "f": dict(name="f_clothes_hd_fangxiang_xuanyi",
              robe=G + "f_clothes/tgp_chinese/taoist_priest_01/f_clothes_rel_tgp_taoist_priest_01",
              fur=G + "f_furs/fp1/nob_03/f_furs_secular_fp1_nob_03",
              shapes={"bs_body_infant_1": ("infant", "infant", "infant"), "bs_body_fat_1": ("fat", "fat", "fat"),
                      "bs_body_gaunt_1": ("gaunt", "gaunt", "gaunt"), "bs_body_muscular_1": ("muscular", "musc", "muscular"),
                      "bs_body_old_1": ("old", "old", "old"), "bs_body_dwarf_1": ("dwarf", "dwarf", "dwarf"),
                      "bs_body_pregnant_1": ("pregnant", "pregnant", None),
                      "bs_body_breast_size_min": ("bust_min", "bust_min", None),
                      "bs_body_breast_size_max": ("bust_max", "bust_max", "bust_max"),
                      "bs_cloak_offset": ("cloak_offset", None, "offset")}),
}

def shape_of(root):
    return root.find("object")[0]
def strip_skin(mesh):
    m = copy.deepcopy(mesh)
    sk = m.find("skin")
    if sk is not None:
        m.remove(sk)
    return m

report = {}
for g, S in SETS.items():
    robe = pd.read_meshfile(S["robe"] + ".mesh"); fur = pd.read_meshfile(S["fur"] + ".mesh")
    rs, fs = shape_of(robe), shape_of(fur)
    rmesh, fmesh = rs.findall("mesh"), fs.findall("mesh")
    assert len(rmesh) == 1 and len(fmesh) == 1
    rskel, fskel = rs.find("skeleton"), fs.find("skeleton")
    # ---- skeleton union by bone name; fur skin indices remapped to the merged skeleton
    rbones = sorted(list(rskel), key=lambda b: b.get("ix")[0])
    merged = {b.tag: b.get("ix")[0] for b in rbones}
    fix2name = {b.get("ix")[0]: b.tag for b in fskel}
    new_bones = []
    for b in sorted(list(fskel), key=lambda b: b.get("ix")[0]):
        if b.tag in merged:
            continue
        nb = copy.deepcopy(b)
        nb.set("ix", [len(merged)])
        if nb.get("pa") is not None:
            nb.set("pa", [merged[fix2name[b.get("pa")[0]]]])
        merged[b.tag] = len(merged); new_bones.append(nb)
    for nb in new_bones:
        rskel.append(nb)
    fm = copy.deepcopy(fmesh[0])
    skin = fm.find("skin")
    skin.set("ix", [merged[fix2name[i]] if i >= 0 else i for i in skin.get("ix")])
    # ---- base: robe submesh 0, fur submesh 1 (inserted right after the robe mesh, before the skeleton)
    kids = list(rs)
    rs.insert(kids.index(rmesh[0]) + 1, fm)
    base_path = os.path.join(OUT, S["name"] + ".mesh")
    pd.write_meshfile(base_path, robe)
    # ---- blend shapes
    made = []
    for attr, (suffix, rbs, fbs) in S["shapes"].items():
        bs_root = copy.deepcopy(robe)
        bsh = shape_of(bs_root)
        for el in list(bsh):
            bsh.remove(el)
        bsh.tag = S["name"] + "_bs_" + suffix + "Shape"
        rpart = shape_of(pd.read_meshfile(f"{S['robe']}_bs_{rbs}.mesh")).findall("mesh")[0] if rbs else strip_skin(rmesh[0])
        fpart = shape_of(pd.read_meshfile(f"{S['fur']}_bs_{fbs}.mesh")).findall("mesh")[0] if fbs else strip_skin(fmesh[0])
        for part, ref in ((rpart, rmesh[0]), (fpart, fmesh[0])):
            assert len(part.get("p")) == len(ref.get("p")), (attr, len(part.get("p")), len(ref.get("p")))
            bsh.append(strip_skin(part))
        p = os.path.join(OUT, f"{S['name']}_bs_{suffix}.mesh")
        pd.write_meshfile(p, bs_root)
        made.append((attr, suffix, "robe" if rbs else "-", "fur" if fbs else "-"))
    # ---- verify by re-reading
    chk = shape_of(pd.read_meshfile(base_path))
    sub = [(len(m.get("p")) // 3, len(m.get("tri")) // 3) for m in chk.findall("mesh")]
    print("MERGED", g, chk.tag, sub, "bones", len(chk.find("skeleton")), "added bones", len(new_bones), "blendshapes", made)
    for attr, suffix, *_ in made:
        bsub = [(len(m.get("p")) // 3, len(m.get("tri")) // 3) for m in shape_of(pd.read_meshfile(os.path.join(OUT, f"{S['name']}_bs_{suffix}.mesh"))).findall("mesh")]
        print("   BS", suffix, bsub, "OK" if bsub == sub else "MISMATCH")
print("MERGE_DONE")
