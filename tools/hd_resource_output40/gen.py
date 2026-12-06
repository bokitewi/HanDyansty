# -*- coding: utf-8 -*-
"""资源区划产出砍到 40%（四舍五入取整，最少 1）。

读原版 common/script_values/00_resource_building_values.txt，
找出原版 resource_district_buildings/*.txt 里所有 trade_good_*_production_add 引用的数值，
解析成原版实际数字后 ×0.4 取整写回；文件里其他引用这些名字的数值（如行会屠宰
guild_butchery_meat_output_per_need = tier_1_main_resource）改写为原版数字，保持不变。
输出到 mod 同路径覆盖原版文件。原版更新后重跑即可。

用法: python -I gen.py [原版 game 目录]
"""
import glob
import os
import re
import sys

GAME = sys.argv[1] if len(sys.argv) > 1 else r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game"
MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(GAME, "common/script_values/00_resource_building_values.txt")
OUT = os.path.join(MOD, "common/script_values/00_resource_building_values.txt")
FACTOR = 0.4

prod = re.compile(r"trade_good_\w+_production_add\s*=\s*([A-Za-z_]\w*)")
tok = re.compile(r"\b[A-Za-z_]\w*\b")
defre = re.compile(r"^([A-Za-z_]\w*)(\s*=\s*)([^#\r\n]*?)(\s*(#.*)?)$")

used = set()
for f in glob.glob(os.path.join(GAME, "common/buildings/resource_district_buildings/*.txt")):
    with open(f, encoding="utf-8-sig") as fh:
        for line in fh:
            m = prod.search(line.split("#")[0])
            if m:
                used.add(m.group(1))

with open(SRC, encoding="utf-8-sig") as fh:
    lines = fh.read().split("\n")

# 顶层简单定义：name = 数字 | 名字
defs = {}
for line in lines:
    m = defre.match(line.rstrip("\r"))
    if m:
        defs[m.group(1)] = m.group(3).strip()


def resolve(name, seen=()):
    rhs = defs.get(name)
    if rhs is None or name in seen:
        raise ValueError("无法解析: %s" % name)
    try:
        return float(rhs)
    except ValueError:
        if re.fullmatch(r"[A-Za-z_]\w*", rhs):
            return resolve(rhs, seen + (name,))
        raise ValueError("非简单定义: %s = %s" % (name, rhs))


def fmt(x):
    return str(int(x)) if float(x).is_integer() else repr(x)


missing = sorted(n for n in used if n not in defs)
if missing:
    sys.exit("原版产出数值未在文件顶层定义: %s" % missing)

out, changed, pinned = [], [], []
for line in lines:
    cr = "\r" if line.endswith("\r") else ""
    m = defre.match(line.rstrip("\r"))
    if not m:
        out.append(line)
        continue
    name, eq, rhs, tail = m.group(1), m.group(2), m.group(3).strip(), m.group(4) or ""
    if name in used:
        orig = resolve(name)
        new = max(1, int(orig * FACTOR + 0.5)) if orig > 0 else orig
        src = fmt(orig) if rhs == fmt(orig) else "%s = %s" % (rhs, fmt(orig))
        out.append("%s%s%s #汉晋春秋：资源区划产出40%%，原版 %s%s%s" % (name, eq, fmt(new), src, (" " + tail.strip()) if tail.strip() else "", cr))
        changed.append((name, orig, new))
    elif name == "minimum_produced_default":
        # 地图资源模型显示门槛同步 ×0.4，模型出现时机不变
        orig = resolve(name)
        out.append("%s%s%s #汉晋春秋：地图资源模型门槛随产出同步40%%，原版 %s%s" % (name, eq, fmt(max(1, int(orig * FACTOR + 0.5))), fmt(orig), cr))
    elif any(t in used for t in tok.findall(rhs)):
        orig = resolve(name)
        out.append("%s%s%s #汉晋春秋：钉死原版值（原为 %s），不随资源区划砍产出%s" % (name, eq, fmt(orig), rhs, cr))
        pinned.append((name, orig))
    else:
        out.append(line)

header = "#汉晋春秋：同路径覆盖原版。由 tools/hd_resource_output40/gen.py 生成，勿手改；原版更新后重跑。\r\n"
with open(OUT, "w", encoding="utf-8-sig", newline="") as fh:
    fh.write(header + "\n".join(out))

print("砍到 40%%: %d 项；钉死原版值: %d 项" % (len(changed), len(pinned)))
for n, o in pinned:
    print("  钉死", n, fmt(o))
