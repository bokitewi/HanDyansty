# 1.21 建筑图标路径修正（2026-11-25）
# 1.21 原版把建筑图标挪到 gfx/interface/icons/building_types/<子目录>/ 并去掉 icon_structure_/icon_building_ 前缀，
# 本mod里指向旧文件名的 type_icon 全部找不到图。本工具按原版同名新文件改写 type_icon（只改该行，保留换行与 BOM）。
# 找不到的图标在 原版 / 本mod / HanJIn_Clothes 的 building_types 下都不存在时才处理。
# 用法：python tools/fix_121_building_icons.py [--apply]
import os, re, glob, sys
MOD = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
VANILLA = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
CLOTHES = os.path.join(os.path.dirname(MOD), 'HanJIn_Clothes')
APPLY = '--apply' in sys.argv
ROOTS = (VANILLA, MOD, CLOTHES)
PREFER = ('special_buildings/', 'regular_buildings/', 'great_buildings/', 'resource_buildings/', 'old_buildings/')

vroot = VANILLA + '/gfx/interface/icons/building_types'
idx = {}
for p in glob.glob(vroot + '/**/*.dds', recursive=True):
    idx.setdefault(os.path.basename(p).lower(), []).append(os.path.relpath(p, vroot).replace(os.sep, '/'))

def exists(ic):
    return any(os.path.exists(f'{r}/gfx/interface/icons/building_types/{ic}') for r in ROOTS)

def new_path(ic):
    b = os.path.basename(ic).lower()
    for c in (b, re.sub(r'^icon_structure_', '', b), re.sub(r'^icon_building_', '', b), re.sub(r'^icon_', '', b), re.sub(r'^ep\d_', '', b)):
        if c in idx:
            return sorted(idx[c], key=lambda s: next((i for i, p in enumerate(PREFER) if s.startswith(p)), 9))[0]
    return None

total = 0; unresolved = {}
for f in glob.glob(MOD + '/common/buildings/**/*.txt', recursive=True):
    raw = open(f, 'rb').read()
    bom = raw.startswith(b'\xef\xbb\xbf')
    t = raw[3:].decode('utf-8') if bom else raw.decode('utf-8')
    n = 0
    def sub(m):
        global n
        ic = m.group(2)
        if exists(ic): return m.group(0)
        np_ = new_path(ic)
        if not np_:
            unresolved[ic] = unresolved.get(ic, 0) + 1; return m.group(0)
        n += 1
        return f'{m.group(1)}"{np_}"'
    nt = re.sub(r'(type_icon\s*=\s*)"([^"]+)"', sub, t)
    if n:
        total += n
        print(f'{os.path.relpath(f, MOD)}: {n}')
        if APPLY:
            open(f, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + nt.encode('utf-8'))
print('共改', total, '处；未解决', unresolved, '' if APPLY else '（预演）')
