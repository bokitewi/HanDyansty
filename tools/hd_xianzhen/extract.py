import sys
from pathlib import Path
sys.path.insert(0, r"E:\documents\Paradox Interactive\Crusader Kings III\mod\tools")
import tw3k_vmd_closure_extract as x
GAME = Path(r"D:\SteamLibrary\steamapps\common\Total War THREE KINGDOMS\data")
W = Path(r"D:\SteamLibrary\steamapps\workshop\content\779340")
x.PACKS = [("bjmy_weapons", W/"1835352612/@_bjmy_China_Historic_Weapons.pack"),
           ("bjmy_hero", W/"2817218465/@_bjmy_China_Historic_Models_Hero.pack"),
           ("bjmy_donghan", W/"2816800994/@_bjmy_China_Historic_Models_DongHan.pack")]
for name in ["data.pack", "data_bl.pack", "data_ep.pack", "data_yt.pack", "data_yt_bl.pack", "data_mh.pack",
             "data_dlc06.pack", "data_dlc07.pack", "variants.pack", "variants_bl.pack", "variants_dds.pack",
             "variants_dds_bl.pack", "models.pack", "models2.pack", "fast.pack", "fast_bl.pack"]:
    x.PACKS.append(("v_" + name[:-5], GAME / name))
x.main()
