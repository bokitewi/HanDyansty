# -*- coding: utf-8 -*-
"""
2026-11-26 定居点规模（1.21 settlement size）离线分配生成器。

规则（用户拍板）：
  - 只改县首府地产（县头衔下第一个男爵领），只按 184.1.1 的历史数据算一条，
    以不带日期的 `province_size = N` 写在省份历史块顶层，所有剧本共用。
  - 从 0 起算，结果夹在 1~10（保底 1 级）。
  - 繁荣度每 6 点 +1（向下取整）。
  - 县持有者为郡国制（celestial_government）且为郡治（公国级首府县）+1。
  - 县持有者为郡国制且为州治（王国级首府县）+1，与郡治叠加。
  - 霸权级头衔持有者的首都县 +1。
  - 成都+2 长安+3 洛阳+4 临淄+2 南阳(宛城)+3 寿春+1 邯郸+2。
  - 首府地形 mountains / desert_mountains -2；
    farmlands / floodplains 且繁荣度 > 10 +1。

写法：在原有省份块的首行插入 `province_size = N  # hd_ss`（只改已存在且有地产的块）。
可重复运行：先删掉所有带 `# hd_ss` 标记的行再写。其他生成器重写 history/provinces 后须重跑本脚本。

用法：python -I tools/hd_settlement_size/gen_settlement_size.py [--dry]
"""
import collections
import glob
import os
import re
import sys

MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATE = (184, 1, 1)
MARK = "# hd_ss"
NAMED = {
    "c_uuii_p_4282": 2,  # 成都
    "c_uuii_p_867": 3,   # 长安
    "c_luoyang": 4,      # 洛阳
    "c_uuii_p_2221": 2,  # 临淄
    "c_uuii_p_1733": 3,  # 南阳（宛城）
    "c_uuii_p_1961": 1,  # 寿春
    "c_uuii_p_1191": 2,  # 邯郸
}
TIER = {"h": 5, "e": 4, "k": 3, "d": 2, "c": 1, "b": 0}


def read(p):
    with open(p, "rb") as f:
        raw = f.read()
    bom = raw.startswith(b"\xef\xbb\xbf")
    return raw.decode("utf-8-sig", errors="replace"), bom


def nocomment(t):
    return re.sub(r"#[^\n]*", "", t)


def block_end(t, i):
    """t[i-1] 为 '{'，返回匹配 '}' 之后的位置。"""
    depth = 1
    n = len(t)
    while depth and i < n:
        c = t[i]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        i += 1
    return i


def dkey(s):
    a = [int(x) for x in s.split(".")]
    return tuple(a + [1] * (3 - len(a)))


# ---------- 头衔层级 ----------
TOK = re.compile(r"([A-Za-z0-9_\.]+)\s*=\s*\{|\}|([A-Za-z0-9_]+)\s*=\s*([A-Za-z0-9_\.]+)")
county = {}           # c -> {d,k,prov}
capital = {}          # 头衔 -> 首府县
for p in sorted(glob.glob(os.path.join(MOD, "common", "landed_titles", "*.txt"))):
    t = nocomment(read(p)[0])
    stack = []
    for m in TOK.finditer(t):
        if m.group(1):
            stack.append(m.group(1))
            name = m.group(1)
            if name.startswith("c_") and name not in county:
                chain = [s for s in stack[:-1] if re.match(r"^[hekd]_", s)]
                d = next((s for s in reversed(chain) if s.startswith("d_")), None)
                k = next((s for s in reversed(chain) if s.startswith("k_")), None)
                county[name] = {"d": d, "k": k, "prov": None}
        elif m.group(0) == "}":
            if stack:
                stack.pop()
        elif stack:
            key, val, cur = m.group(2), m.group(3), stack[-1]
            if key == "capital" and re.match(r"^[hekd]_", cur):
                capital[cur] = val
            elif key == "province" and cur.startswith("b_") and len(stack) >= 2 and stack[-2].startswith("c_"):
                c = stack[-2]
                if c in county and county[c]["prov"] is None:
                    county[c]["prov"] = int(val)

# ---------- 地形 ----------
terrain = {}
for p in sorted(glob.glob(os.path.join(MOD, "common", "province_terrain", "*.txt"))):
    for m in re.finditer(r"^\s*(\d+)\s*=\s*([a-z_]+)", nocomment(read(p)[0]), re.M):
        terrain[int(m.group(1))] = m.group(2)

# ---------- 历史头衔：184.1.1 的持有人、政体、繁荣度 ----------
ENTRY = re.compile(r"(\d+\.\d+\.\d+)\s*=\s*\{")
title_events = collections.defaultdict(list)   # 头衔 -> [(date, order, holder, gov, pros_delta)]
order = 0
for p in sorted(glob.glob(os.path.join(MOD, "history", "titles", "*.txt"))):
    t = nocomment(read(p)[0])
    for m in re.finditer(r"^([hekdcb]_[A-Za-z0-9_]+)\s*=\s*\{", t, re.M):
        title = m.group(1)
        end = block_end(t, m.end())
        body = t[m.end():end - 1]
        i = 0
        while True:
            em = ENTRY.search(body, i)
            if not em:
                break
            eend = block_end(body, em.end())
            eb = body[em.end():eend - 1]
            i = eend
            date = dkey(em.group(1))
            if date > DATE:
                continue
            eb_top = re.sub(r"\{[^{}]*\}", "", eb)  # 去掉 effect 等嵌套块
            eb_top = re.sub(r"\{[^{}]*\}", "", eb_top)
            h = re.findall(r"\bholder\s*=\s*([A-Za-z0-9_]+)", eb_top)
            g = re.findall(r"\bgovernment\s*=\s*([A-Za-z0-9_]+)", eb_top)
            pr = sum(int(v) for v in re.findall(r"change_prosperity_level\s*=\s*(-?\d+)", eb_top))
            order += 1
            title_events[title].append((date, order, h[-1] if h else None, g[-1] if g else None, pr))

holder_of = {}
gov_of_title = {}
pros = collections.defaultdict(int)
for title, evs in title_events.items():
    evs.sort()
    for date, _, h, g, pr in evs:
        if h is not None:
            holder_of[title] = h
        if g is not None:
            gov_of_title[title] = g
        pros[title] += pr
holder_of = {k: v for k, v in holder_of.items() if v not in ("0", "none")}

held = collections.defaultdict(list)
for title, h in holder_of.items():
    held[h].append(title)


def char_gov(ch):
    best = None
    for title in held.get(ch, []):
        g = gov_of_title.get(title)
        if g:
            tr = TIER.get(title[0], 0)
            if best is None or tr > best[0]:
                best = (tr, g)
    return best[1] if best else None


def char_capital(ch):
    titles = sorted(held.get(ch, []), key=lambda x: -TIER.get(x[0], 0))
    counties = {x for x in titles if x.startswith("c_")}
    for x in titles:
        cap = capital.get(x)
        if cap and cap in counties:
            return cap
    return sorted(counties)[0] if counties else None


hegemony_caps = {}
for title, h in holder_of.items():
    if title.startswith("h_"):
        hegemony_caps[title] = (h, char_capital(h))

# ---------- 省份历史块与地产 ----------
prov_blocks = {}   # pid -> (file, holding)
HEAD = re.compile(r"^(\d+)\s*=\s*\{", re.M)
for p in sorted(glob.glob(os.path.join(MOD, "history", "provinces", "*.txt"))):
    t = nocomment(read(p)[0])
    for m in HEAD.finditer(t):
        pid = int(m.group(1))
        end = block_end(t, m.end())
        body = t[m.end():end - 1]
        hold = None
        top = re.sub(r"(\d+\.\d+\.\d+)\s*=\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", "", body)
        hm = re.findall(r"\bholding\s*=\s*([a-z_]+)", top)
        if hm:
            hold = hm[-1]
        for em in re.finditer(r"(\d+\.\d+\.\d+)\s*=\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}", body):
            if dkey(em.group(1)) <= DATE:
                hm = re.findall(r"\bholding\s*=\s*([a-z_]+)", em.group(2))
                if hm:
                    hold = hm[-1]
        prov_blocks[pid] = (p, hold)

# ---------- 计算 ----------
result = {}   # pid -> (level, county, detail)
for c, info in county.items():
    pid = info["prov"]
    if pid is None or pid not in prov_blocks:
        continue
    if prov_blocks[pid][1] in (None, "none"):
        continue
    pr = pros.get(c, 0)
    lv = pr // 6 if pr >= 0 else 0
    detail = [f"繁荣{pr}->{lv}"]
    h = holder_of.get(c)
    celestial = h is not None and char_gov(h) == "celestial_government"
    if celestial and info["d"] and capital.get(info["d"]) == c:
        lv += 1; detail.append("郡治+1")
    if celestial and info["k"] and capital.get(info["k"]) == c:
        lv += 1; detail.append("州治+1")
    if any(cap == c for _, cap in hegemony_caps.values()):
        lv += 1; detail.append("霸权首都+1")
    if c in NAMED:
        lv += NAMED[c]; detail.append(f"名城+{NAMED[c]}")
    ter = terrain.get(pid)
    if ter in ("mountains", "desert_mountains"):
        lv -= 2; detail.append("山地-2")
    if pr > 10 and ter in ("farmlands", "floodplains"):
        lv += 1; detail.append("农田+1")
    lv = max(1, min(10, lv))
    result[pid] = (lv, c, ",".join(detail), ter, h, celestial)

# ---------- 报告 ----------
dist = collections.Counter(v[0] for v in result.values())
print("县首府（有地产）:", len(result))
print("等级分布:", sorted(dist.items()))
print("郡国制持有县:", sum(1 for v in result.values() if v[5]))
print("霸权首都:", hegemony_caps)
for c in NAMED:
    pid = county[c]["prov"]
    print(" ", c, pid, result.get(pid))
print("最高 12:")
for pid, v in sorted(result.items(), key=lambda kv: -kv[1][0])[:12]:
    print("  ", pid, v)

if "--dry" in sys.argv:
    sys.exit(0)

# ---------- 写入（就地插入，保留 BOM 与换行） ----------
by_file = collections.defaultdict(dict)
for pid, v in result.items():
    by_file[prov_blocks[pid][0]][pid] = v[0]
files = sorted(set(v[0] for v in prov_blocks.values()))
changed = 0
for p in files:
    text, bom = read(p)
    nl = "\r\n" if "\r\n" in text else "\n"
    lines = text.split(nl)
    lines = [ln for ln in lines if MARK not in ln]
    want = by_file.get(p, {})
    out = []
    for ln in lines:
        out.append(ln)
        m = re.match(r"^(\d+)\s*=\s*\{\s*$", ln)
        if m and int(m.group(1)) in want:
            out.append(f"\tprovince_size = {want[int(m.group(1))]}\t{MARK}")
        elif m is None and re.match(r"^(\d+)\s*=\s*\{", ln) and int(re.match(r"^(\d+)", ln).group(1)) in want:
            print("单行块未处理:", p, ln)
    new = nl.join(out)
    if new != text:
        with open(p, "wb") as f:
            f.write((b"\xef\xbb\xbf" if bom else b"") + new.encode("utf-8"))
        changed += 1
print("写入文件:", changed, "省份:", sum(len(v) for v in by_file.values()))
