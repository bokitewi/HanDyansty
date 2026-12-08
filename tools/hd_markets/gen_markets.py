# -*- coding: utf-8 -*-
"""汉晋春秋 · 贸易市场分区生成器

1.21 的贸易市场由引擎开局时按法理郡生成，一郡一市场。本工具按 tools/hd_markets/markets.txt
把若干郡并成一个市场。

流程：读分区表 → 算县→市场 → 校验 → （生成游戏文件）→ 写报告、出预览。
手法：on_game_start 最后一步用 set_de_jure_liege_title 把成员县的法理上级改成「市场首府郡」，引擎随后（大厅期间）
      按法理郡生成合并后的大市场；出大厅（on_game_start_after_lobby）第一步再改回真实法理郡，市场保持合并状态。

用法：
  python tools/hd_markets/gen_markets.py --preview   只校验、写报告、出预览图，不碰游戏文件
  python tools/hd_markets/gen_markets.py             校验 + 写游戏文件 + 写报告 + 出预览图
  python tools/hd_markets/gen_markets.py --dry       只校验并打印将要写什么，一个字节都不落盘
校验 1（郡归属）、校验 2（首府）有问题，有市场缺英文名，或两个 on_action 文件名排序不对时，拒绝写游戏文件。

产出（游戏文件）：
  common/scripted_effects/zz_hd_markets_generated_effects.txt       合并、恢复、日志自检
  common/scripted_triggers/zz_hd_markets_triggers.txt               总开关（不存在或含旧开关名时才写）
  common/on_action/000_hd_markets_on_actions.txt                    after_lobby 最先恢复 + 第 5 天复查（另在手写的 game_start.txt 里也有调用）
  common/on_action/zzzzzzzzzzzzzzz_hd_markets_merge_on_actions.txt  on_game_start 最后合并
  common/defines/zz_hd_markets_trade.txt                            贸易路线长度
  common/customizable_localization/zz_hd_markets_custom_loc.txt     市场名按首府郡取地区名
  localization/simp_chinese/replace/zz_hd_markets_l_simp_chinese.yml
  localization/english/replace/zz_hd_markets_l_english.yml
旧产出（重跑时删除）：history/titles/zzzzzz_hd_markets_dejure.txt、common/on_action/zz_hd_markets_on_actions.txt
产出（文档）：docs/市场分区/分区表.md、docs/市场分区/预览_*.png
"""
import collections
import glob
import math
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hd_roads"))
import gen_roads as G  # noqa: E402  （gen_roads 的 main 有 __name__ 保护，import 无副作用）

Image.MAX_IMAGE_PIXELS = None
MOD = G.MOD
TABLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "markets.txt")
EN_NAMES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "market_names_en.txt")
DOC_DIR = os.path.join(MOD, "docs/市场分区")
FONT_PATHS = ["C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/simhei.ttf"]

FULL_WIDTH = 4000          # 全图宽度（像素）
LOCAL_WIDTH = 3200         # 局部图宽度
# 局部图：文件名 -> 市场名列表（范围按这些市场的省份包围盒自动算）
LOCAL_VIEWS = [
    ("预览_中原.png", ["河洛", "河东", "河内", "颍川", "陈", "汝南", "梁", "陈留", "濮阳", "山阳", "东平",
                    "齐", "胶东", "平原", "彭城", "琅琊", "广陵", "邺", "信都", "常山", "中山"]),
    ("预览_江南.png", ["寿春", "庐江", "建业", "吴", "会稽", "东阳", "豫章", "庐陵", "建安",
                    "南阳", "襄阳", "江夏", "江陵", "武陵", "长沙", "零陵"]),
    ("预览_扶桑朝鲜.png", ["九州", "四国", "大和", "山阴山阳", "关东", "日高见", "北海道",
                      "弁辰", "百济", "马韩", "沃沮", "高句丽", "乐浪"]),
]
# 区分度高的柔和色
PALETTE = [
    (141, 211, 199), (255, 255, 179), (190, 186, 218), (251, 128, 114), (128, 177, 211),
    (253, 180, 98), (179, 222, 105), (252, 205, 229), (204, 235, 197), (215, 185, 145),
    (188, 128, 189), (166, 206, 227), (244, 165, 130), (200, 200, 120), (153, 216, 160),
    (230, 170, 200),
]
COL_NOMARKET = (205, 205, 205)
COL_WATER = (200, 225, 245)
COL_BLOCK = (165, 160, 150)       # 不可通行山地等
COL_VOID = (255, 255, 255)
COL_MKT_BORDER = (40, 30, 30)
COL_DUCHY_BORDER = (60, 60, 60)


def log(*a):
    print(*a, flush=True)


# ================================================================ 读分区表
def load_market_table(path=TABLE):
    """返回 (markets, exceptions, errors)
    markets: [{name, group, cap, members[], line}]，按表中顺序
    exceptions: [(县键, 市场名, 行号)]
    errors: 格式错误列表"""
    markets, exceptions, errors = [], [], []
    group = ""
    for ln, raw in enumerate(open(path, encoding="utf-8-sig"), 1):
        s = raw.strip()
        m = re.match(r"^#{4,}\s*(.*?)\s*#{4,}\s*$", s)
        if m:
            group = m.group(1)
            continue
        s = s.split("#", 1)[0].strip()
        if not s:
            continue
        if s.startswith("@"):
            f = s[1:].split()
            if len(f) != 2:
                errors.append(f"第 {ln} 行：县级例外格式不对：{s}")
                continue
            exceptions.append((f[0], f[1], ln))
            continue
        f = [x.strip() for x in s.split("|")]
        if len(f) != 3 or not f[0] or not f[1]:
            errors.append(f"第 {ln} 行：市场行格式不对：{s}")
            continue
        markets.append({"name": f[0], "group": group, "cap": f[1], "members": f[2].split(), "line": ln})
    return markets, exceptions, errors


# ================================================================ 地图与头衔
class World:
    """一次读入地图、头衔、本地化，算出县/郡/省份的基础关系"""

    def __init__(self):
        log("读取省份图……")
        self.pid, pairs, self.cent, self.defined = G.load_map()
        self.H, self.W = self.pid.shape
        self.pairs = {k: v for k, v in pairs.items() if k[0] > 0 and k[1] > 0}
        self.sets = G.load_default_map()
        self.adjcsv = G.load_adjacencies()
        log("读取头衔与本地化……")
        self.parent, self.cap, self.bar_prov, self.first_bar, self.order = G.load_titles()
        self.loc = G.load_loc()
        P = self.parent
        # 县 -> 省份（男爵领顺序）
        self.c_provs = collections.defaultdict(list)
        self.prov_c = {}
        for t in self.order:
            if t.startswith("b_") and t in self.bar_prov:
                c = P.get(t)
                if c and c.startswith("c_"):
                    self.c_provs[c].append(self.bar_prov[t])
                    self.prov_c[self.bar_prov[t]] = c
        # 县 -> 基础法理郡（只收有省份的县）
        self.c_d = {c: P[c] for c in self.c_provs if P.get(c) and P[c].startswith("d_")}
        self.d_cs = collections.defaultdict(list)
        for c in self.order:
            if c in self.c_d:
                self.d_cs[self.c_d[c]].append(c)
        self.all_titles = set(P)
        # 陆地/水域（同 gen_roads.main）
        s = self.sets
        self.SEA = (s["sea_zones"] - s["impassable_seas"] - {589}) & self.defined
        self.RIVER = s["river_provinces"] & self.defined
        self.BLOCK = s["impassable_mountains"] | s["lakes"] | s["impassable_seas"]
        self.WATERALL = (s["sea_zones"] | s["river_provinces"] | s["lakes"] | s["impassable_seas"]) & self.defined
        self.LAND = {p for p in self.prov_c if p in self.defined and p not in self.BLOCK
                     and p not in self.SEA and p not in self.RIVER}
        # 县形心
        acc = collections.defaultdict(lambda: [0.0, 0.0, 0])
        for p, c in self.prov_c.items():
            if p in self.cent:
                a = acc[c]
                a[0] += self.cent[p][0]
                a[1] += self.cent[p][1]
                a[2] += 1
        self.c_cent = {c: (a[0] / a[2], a[1] / a[2]) for c, a in acc.items() if a[2]}

    def zh(self, t):
        return self.loc.get(t) or t

    def county_adjacency(self):
        """县相邻：像素接触 >= MIN_CONTACT，加 adjacencies.csv（同 duchy_geo.py）"""
        adj = collections.defaultdict(set)
        for (a, b), n in self.pairs.items():
            ca, cb = self.prov_c.get(a), self.prov_c.get(b)
            if ca and cb and ca != cb and n >= G.MIN_CONTACT and ca in self.c_d and cb in self.c_d:
                adj[ca].add(cb)
                adj[cb].add(ca)
        for a, b, _kind, _thr in self.adjcsv:
            ca, cb = self.prov_c.get(a), self.prov_c.get(b)
            if ca and cb and ca != cb and ca in self.c_d and cb in self.c_d:
                adj[ca].add(cb)
                adj[cb].add(ca)
        return adj

    def province_adjacency(self):
        """陆地省邻接图（照 gen_roads.main 的陆路图：像素接触 + adjacencies.csv 海峡/大河 + 经单个河道省过河），不加权"""
        cent, LAND = self.cent, self.LAND
        nb = collections.defaultdict(set)
        for (a, b), n in self.pairs.items():
            if n >= G.MIN_CONTACT:
                nb[a].add(b)
                nb[b].add(a)

        def dist(a, b):
            (x1, y1), (x2, y2) = cent[a], cent[b]
            return math.hypot(x1 - x2, y1 - y2)

        ll = [dist(a, b) for (a, b), n in self.pairs.items() if n >= G.MIN_CONTACT and a in LAND and b in LAND]
        MED = float(np.median(ll))
        adj = collections.defaultdict(set)

        def add(a, b):
            adj[a].add(b)
            adj[b].add(a)

        for (a, b), n in self.pairs.items():
            if n >= G.MIN_CONTACT and a in LAND and b in LAND:
                add(a, b)
        for a, b, typ, _thr in self.adjcsv:
            if a in LAND and b in LAND and typ in ("sea", "river_large") and dist(a, b) <= G.CSV_MAXDIST * MED:
                add(a, b)
        pid, H, W = self.pid, self.H, self.W

        def line_hits(a, b, r):
            (x1, y1), (x2, y2) = cent[a], cent[b]
            for k in range(1, 40):
                t = k / 40
                x, y = int(x1 + (x2 - x1) * t), int(y1 + (y2 - y1) * t)
                if 0 <= y < H and 0 <= x < W and pid[y, x] == r:
                    return True
            return False

        for r in self.RIVER:
            banks = [p for p in nb[r] if p in LAND]
            for i, a in enumerate(banks):
                for b in banks[i + 1:]:
                    if b in nb[a]:
                        continue
                    if dist(a, b) <= G.RIVER_CROSS_MAXDIST * MED and line_hits(a, b, r):
                        add(a, b)
        return adj


# ================================================================ 县 -> 市场
def assign_counties(world, markets, exceptions):
    """返回 county -> 市场名。县级例外优先，其余按基础法理郡；郡重复出现时取第一次出现的市场。"""
    d_m = {}
    for mk in markets:
        for d in mk["members"]:
            d_m.setdefault(d, mk["name"])
    names = {mk["name"] for mk in markets}
    c_m = {}
    for c, d in world.c_d.items():
        if d in d_m:
            c_m[c] = d_m[d]
    for c, mname, _ln in exceptions:
        if c in world.c_d and mname in names:
            c_m[c] = mname
    return c_m


# ================================================================ 校验
def validate(world, markets, exceptions, c_m, fmt_errors):
    """返回 dict，含各项校验结果（文本行列表）和统计数据"""
    zh = world.zh
    R = {}
    by_name = {mk["name"]: mk for mk in markets}
    # ---- 1. 郡归属
    v1 = list(fmt_errors)
    seen = collections.defaultdict(list)
    for mk in markets:
        for d in mk["members"]:
            seen[d].append(mk["name"])
    name_cnt = collections.Counter(mk["name"] for mk in markets)
    for n, k in name_cnt.items():
        if k > 1:
            v1.append(f"市场名重复：{n}（{k} 次）")
    for d, ms in seen.items():
        if len(ms) > 1:
            v1.append(f"郡重复出现：{zh(d)}（{d}）出现在 {'、'.join(ms)}")
    for d, ms in seen.items():
        if d not in world.all_titles:
            v1.append(f"郡键不存在：{d}（在 {'、'.join(ms)}）")
        elif not d.startswith("d_"):
            v1.append(f"成员不是郡级头衔：{d}（在 {'、'.join(ms)}）")
        elif d not in world.d_cs:
            v1.append(f"郡下没有带省份的县：{zh(d)}（{d}，在 {'、'.join(ms)}）")
    missing = [d for d in world.order if d in world.d_cs and d not in seen]
    R["missing"] = missing
    exc_seen = collections.Counter(c for c, _, _ in exceptions)
    for c, mname, ln in exceptions:
        if c not in world.all_titles:
            v1.append(f"第 {ln} 行例外：县键不存在 {c}")
        elif c not in world.c_d:
            v1.append(f"第 {ln} 行例外：{c} 不是带省份、有基础法理郡的县")
        if mname not in by_name:
            v1.append(f"第 {ln} 行例外：市场名不存在 {mname}")
        if exc_seen[c] > 1:
            v1.append(f"第 {ln} 行例外：{c} 重复写了 {exc_seen[c]} 次")
        if c in world.c_d and mname in by_name:
            d = world.c_d[c]
            own = seen.get(d, [None])[0]
            if own == mname:
                v1.append(f"第 {ln} 行例外：{zh(c)}（{c}）所在郡 {zh(d)} 本来就属于 {mname}，例外多余")
    R["v1"] = v1
    # ---- 2. 首府
    v2 = []
    cap_prov, cap_county = {}, {}
    for mk in markets:
        n, d = mk["name"], mk["cap"]
        if d not in mk["members"]:
            v2.append(f"{n}：首府郡 {zh(d)}（{d}）不在成员郡里")
        c = world.cap.get(d)
        if d not in world.all_titles:
            v2.append(f"{n}：首府郡 {d} 不存在")
            continue
        if not c:
            v2.append(f"{n}：首府郡 {zh(d)}（{d}）没有写 capital")
            continue
        if c not in world.all_titles:
            v2.append(f"{n}：首府郡 {zh(d)} 的 capital {c} 不存在")
            continue
        if world.c_d.get(c) != d:
            v2.append(f"{n}：首府郡 {zh(d)} 的 capital {zh(c)}（{c}）基础法理郡是 {world.c_d.get(c) or world.parent.get(c)}，不是 {d}")
        if c_m.get(c) != n:
            v2.append(f"{n}：首府县 {zh(c)}（{c}）按例外算下来归 {c_m.get(c)}，不在本市场")
        fb = world.first_bar.get(c)
        p = world.bar_prov.get(fb) if fb else None
        if p is None:
            v2.append(f"{n}：首府县 {zh(c)}（{c}）没有带 province 的男爵领")
            continue
        cap_prov[n], cap_county[n] = p, c
        if p not in world.LAND:
            v2.append(f"{n}：首府省 {p}（{zh(c)}）不是可通行陆地省，跳数无法计算")
    R["v2"], R["cap_prov"], R["cap_county"] = v2, cap_prov, cap_county
    # ---- 3. 连通性
    cadj = world.county_adjacency()
    R["cadj"] = cadj
    m_cs = collections.defaultdict(list)
    for c in world.order:
        if c in c_m:
            m_cs[c_m[c]].append(c)
    R["m_cs"] = m_cs
    v3 = []
    for mk in markets:
        cs = m_cs.get(mk["name"], [])
        sset, left, comps = set(cs), set(cs), []
        for c0 in cs:
            if c0 not in left:
                continue
            comp, q = [], [c0]
            left.discard(c0)
            while q:
                c = q.pop()
                comp.append(c)
                for n2 in cadj.get(c, ()):
                    if n2 in left:
                        left.discard(n2)
                        q.append(n2)
            comps.append(comp)
        if len(comps) > 1:
            oi = {c: i for i, c in enumerate(cs)}
            for comp in comps:
                comp.sort(key=oi.get)      # 按县顺序列出，保证报告可重复
            comps.sort(key=lambda x: (-len(x), oi[x[0]]))
            parts = []
            for comp in comps:
                ds = sorted({world.c_d[c] for c in comp}, key=world.order.index)
                parts.append(f"[{len(comp)}县：{'、'.join(zh(c) for c in comp)}｜郡：{'、'.join(zh(d) for d in ds)}]")
            v3.append(f"{mk['name']}：{len(comps)} 块 " + " ".join(parts))
    R["v3"] = v3
    # ---- 4. 规模
    stats = []
    for mk in markets:
        cs = m_cs.get(mk["name"], [])
        stats.append((mk["name"], len(cs), sum(len(world.c_provs[c]) for c in cs)))
    R["stats"] = stats
    # ---- 5. 相邻市场跳数
    m_adj = collections.defaultdict(set)
    for c, ns in cadj.items():
        for n2 in ns:
            a, b = c_m.get(c), c_m.get(n2)
            if a and b and a != b:
                m_adj[a].add(b)
                m_adj[b].add(a)
    R["m_adj"] = m_adj
    padj = world.province_adjacency()
    hops = {}
    for a in sorted(m_adj):
        if a not in cap_prov:
            continue
        src = cap_prov[a]
        dist = {src: 0}
        q = collections.deque([src])
        while q:
            u = q.popleft()
            for w in padj.get(u, ()):
                if w not in dist:
                    dist[w] = dist[u] + 1
                    q.append(w)
        for b in m_adj[a]:
            if a < b and b in cap_prov:
                hops[(a, b)] = dist.get(cap_prov[b])
    R["hops"] = hops
    return R


# ================================================================ 报告
def write_report(world, markets, exceptions, c_m, R, path):
    zh = world.zh
    L = ["# 汉晋春秋 · 市场分区表（预览）", "",
         "由 `tools/hd_markets/gen_markets.py` 按 `tools/hd_markets/markets.txt` 生成，勿手改。`--preview` 只出本报告和预览图；不带参数时同时生成游戏文件，结果见文末「生成结果」。", ""]
    stat = {n: (k, p) for n, k, p in R["stats"]}
    exc_by_m = collections.defaultdict(list)
    for c, mname, _ in exceptions:
        exc_by_m[mname].append(c)
    group = None
    for mk in markets:
        if mk["group"] != group:
            group = mk["group"]
            L += ["", f"### {group}", "", "| 市场名 | 首府郡 | 市场首府 | 成员郡 | 县数 |", "|---|---|---|---|---|"]
        n, d = mk["name"], mk["cap"]
        c = R["cap_county"].get(n)
        capcell = f"{zh(c)}（{R['cap_prov'][n]}）" if c else "—"
        mem = "、".join(zh(x) for x in mk["members"])
        extra = []
        for x in exc_by_m.get(n, []):
            extra.append(f"+{zh(x)}县")
        for x, mname, _ in exceptions:
            if world.c_d.get(x) in mk["members"] and mname != n:
                extra.append(f"−{zh(x)}县")
        if extra:
            mem += "（" + "、".join(extra) + "）"
        L.append(f"| {n} | {zh(d)}（`{d}`） | {capcell} | {mem} | {stat[n][0]} |")
    L += ["", "## 校验 1：郡归属", ""]
    L += [f"- {x}" for x in R["v1"]] or ["- 无问题"]
    L += ["", f"未归入任何市场的有县郡：{len(R['missing'])} 个", ""]
    if R["missing"]:
        bk = collections.defaultdict(list)
        for d in R["missing"]:
            bk[world.parent.get(d) or "（无上级）"].append(d)
        for k, ds in bk.items():
            L.append(f"- {zh(k)}（{k}）：" + "、".join(f"{zh(d)}（{d}，{len(world.d_cs[d])}县）" for d in ds))
    L += ["", "## 校验 2：首府", ""]
    L += [f"- {x}" for x in R["v2"]] or ["- 无问题"]
    L += ["", "## 校验 3：连通性（只报告，海岛/隔河属正常）", ""]
    L += [f"- {x}" for x in R["v3"]] or ["- 全部连通"]
    L += ["", "## 校验 4：规模", ""]
    st = R["stats"]
    L.append(f"市场总数 {len(st)}，入市场县 {sum(k for _, k, _ in st)}，入市场省份 {sum(p for _, _, p in st)}。")
    srt = sorted(st, key=lambda x: (-x[1], -x[2]))
    L += ["", "县数最多 10 个：" + "；".join(f"{n} {k}县/{p}省" for n, k, p in srt[:10]),
          "", "县数最少 10 个：" + "；".join(f"{n} {k}县/{p}省" for n, k, p in srt[::-1][:10]), "",
          "全部：", "", "| 市场 | 县 | 省 |", "|---|---|---|"]
    L += [f"| {n} | {k} | {p} |" for n, k, p in st]
    L += ["", "## 校验 5：相邻市场首府间陆路跳数", ""]
    L += hop_summary(R)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")


def hop_summary(R):
    hops = R["hops"]
    vals = sorted(v for v in hops.values() if v is not None)
    none = sorted(k for k, v in hops.items() if v is None)
    L = [f"相邻市场对 {len(hops)} 对，可达 {len(vals)} 对，陆路不可达 {len(none)} 对。"]
    if vals:
        L.append(f"跳数：最小 {vals[0]}，中位 {np.median(vals):g}，90 分位 {np.percentile(vals, 90):g}，最大 {vals[-1]}。")
        dist = collections.Counter(vals)
        L.append("分布：" + "，".join(f"{k}跳×{dist[k]}" for k in sorted(dist)))
    if none:
        L.append("陆路不可达：" + "；".join(f"{a}—{b}" for a, b in none))
    top = sorted(((v, k) for k, v in hops.items() if v is not None), reverse=True)[:15]
    L += ["", "跳数最大 15 对：", ""]
    L += [f"- {a}—{b}：{v} 跳" for v, (a, b) in top]
    return L


def print_console(world, R):
    zh = world.zh
    log("\n==== 校验 1：郡归属 ====")
    for x in R["v1"] or ["无问题"]:
        log(" ", x)
    log(f"  未归入任何市场的有县郡 {len(R['missing'])} 个：" + "、".join(f"{zh(d)}({d})" for d in R["missing"]))
    log("\n==== 校验 2：首府 ====")
    for x in R["v2"] or ["无问题"]:
        log(" ", x)
    log("\n==== 校验 3：连通性 ====")
    for x in R["v3"] or ["全部连通"]:
        log(" ", x)
    log("\n==== 校验 4：规模 ====")
    st = R["stats"]
    log(f"  市场 {len(st)} 个，县 {sum(k for _, k, _ in st)}，省 {sum(p for _, _, p in st)}")
    srt = sorted(st, key=lambda x: (-x[1], -x[2]))
    log("  最多：" + "；".join(f"{n} {k}/{p}" for n, k, p in srt[:10]))
    log("  最少：" + "；".join(f"{n} {k}/{p}" for n, k, p in srt[::-1][:10]))
    log("\n==== 校验 5：相邻市场跳数 ====")
    for x in hop_summary(R):
        log(" ", x)


# ================================================================ 预览图
def color_markets(markets, m_adj):
    """贪心着色：度数大的先上色，避开相邻市场已用色，同等条件选用得最少的色"""
    names = [mk["name"] for mk in markets]
    order = sorted(names, key=lambda n: -len(m_adj.get(n, ())))
    col, used = {}, collections.Counter()
    for n in order:
        bad = {col[x] for x in m_adj.get(n, ()) if x in col}
        # 二阶邻居也尽量避开
        bad2 = {col[y] for x in m_adj.get(n, ()) for y in m_adj.get(x, ()) if y in col and y != n}
        cand = [i for i in range(len(PALETTE)) if i not in bad and i not in bad2] or \
               [i for i in range(len(PALETTE)) if i not in bad] or list(range(len(PALETTE)))
        i = min(cand, key=lambda k: (used[k], k))
        col[n] = i
        used[i] += 1
    return {n: PALETTE[i] for n, i in col.items()}


class Renderer:
    def __init__(self, world, markets, c_m, R):
        self.w, self.markets, self.c_m, self.R = world, markets, c_m, R
        n = int(world.pid.max()) + 1
        self.mnames = [mk["name"] for mk in markets]
        midx = {m: i for i, m in enumerate(self.mnames)}
        self.didx = {d: i for i, d in enumerate(world.d_cs)}
        self.lut_m = np.full(n, -1, np.int32)       # 省 -> 市场序号
        self.lut_d = np.full(n, -1, np.int32)       # 省 -> 郡序号
        self.lut_cls = np.zeros(n, np.uint8)        # 0 无定义 1 陆地 2 水域 3 阻隔
        for p in world.defined:
            if p < n:
                self.lut_cls[p] = 3 if p in world.BLOCK else 1
        for p in world.WATERALL:
            if p < n:
                self.lut_cls[p] = 2
        for p, c in world.prov_c.items():
            if p >= n:
                continue
            if c in c_m:
                self.lut_m[p] = midx[c_m[c]]
            if c in world.c_d:
                self.lut_d[p] = self.didx[world.c_d[c]]
                if self.lut_cls[p] == 0:
                    self.lut_cls[p] = 1
        # 着色用的「相邻」：县相邻之外，再把县形心相距很近的市场也算上（隔海峡、隔河的也要分得开色）
        cadj = collections.defaultdict(set, {k: set(v) for k, v in R["m_adj"].items()})
        cs = [c for c in world.c_cent if c in c_m]
        xy = np.array([world.c_cent[c] for c in cs])
        mi = np.array([midx[c_m[c]] for c in cs])
        near = world.W * 0.012
        for i in range(len(cs)):
            dd = np.hypot(xy[:, 0] - xy[i, 0], xy[:, 1] - xy[i, 1])
            for j in np.nonzero((dd < near) & (mi != mi[i]))[0]:
                a, b = self.mnames[mi[i]], self.mnames[mi[j]]
                cadj[a].add(b)
                cadj[b].add(a)
        cmap = color_markets(markets, cadj)
        self.mcol = np.array([cmap[m] for m in self.mnames], np.uint8)
        # 省包围盒（在 1/4 降采样上算，误差 4 像素）
        S = 4
        sp = world.pid[::S, ::S]
        flat = sp.ravel()
        ok = flat > 0
        ids = flat[ok]
        yy, xx = np.divmod(np.nonzero(ok)[0], sp.shape[1])
        big = 1 << 30
        self.bx0 = np.full(n, big, np.int64)
        self.by0 = np.full(n, big, np.int64)
        self.bx1 = np.full(n, -1, np.int64)
        self.by1 = np.full(n, -1, np.int64)
        np.minimum.at(self.bx0, ids, xx * S)
        np.minimum.at(self.by0, ids, yy * S)
        np.maximum.at(self.bx1, ids, xx * S + S)
        np.maximum.at(self.by1, ids, yy * S + S)
        self.fonts = {}

    def font(self, size):
        if size not in self.fonts:
            for fp in FONT_PATHS:
                if os.path.exists(fp):
                    self.fonts[size] = ImageFont.truetype(fp, size)
                    break
            else:
                self.fonts[size] = ImageFont.load_default()
        return self.fonts[size]

    def bbox_of_markets(self, names, pad=0.03):
        sel = set(names)
        ps = [p for p, c in self.w.prov_c.items() if self.c_m.get(c) in sel and p < len(self.bx0) and self.bx1[p] >= 0]
        x0 = int(min(self.bx0[p] for p in ps))
        y0 = int(min(self.by0[p] for p in ps))
        x1 = int(max(self.bx1[p] for p in ps))
        y1 = int(max(self.by1[p] for p in ps))
        px, py = int((x1 - x0) * pad) + 20, int((y1 - y0) * pad) + 20
        return (max(0, x0 - px), max(0, y0 - py), min(self.w.W, x1 + px), min(self.w.H, y1 + py))

    def render(self, box, width, path, duchy_labels=False, mfont=22, dfont=13):
        w = self.w
        x0, y0, x1, y1 = box
        sc = width / (x1 - x0)
        height = int(round((y1 - y0) * sc))
        xs = np.clip((x0 + (np.arange(width) + 0.5) / sc).astype(np.int64), 0, w.W - 1)
        ys = np.clip((y0 + (np.arange(height) + 0.5) / sc).astype(np.int64), 0, w.H - 1)
        sub = w.pid[np.ix_(ys, xs)]
        sub = np.where(sub > 0, sub, 0)
        m = self.lut_m[sub]
        d = self.lut_d[sub]
        cls = self.lut_cls[sub]
        img = np.zeros((height, width, 3), np.uint8)
        img[:] = COL_VOID
        img[cls == 1] = COL_NOMARKET
        img[cls == 3] = COL_BLOCK
        img[cls == 2] = COL_WATER
        inm = m >= 0
        img[inm] = self.mcol[m[inm]]
        land = (cls == 1) | (cls == 3) | inm

        def edges(a, valid):
            e = np.zeros(a.shape, bool)
            h = (a[:, 1:] != a[:, :-1]) & valid[:, 1:] & valid[:, :-1]
            v = (a[1:, :] != a[:-1, :]) & valid[1:, :] & valid[:-1, :]
            e[:, 1:] |= h
            e[1:, :] |= v
            return e

        # 郡界：细的半透明
        de = edges(d, (d >= 0)) & inm
        a = 0.35
        img[de] = (img[de] * (1 - a) + np.array(COL_DUCHY_BORDER) * a).astype(np.uint8)
        # 市场界：市场与市场、市场与非市场陆地之间，加粗
        me = edges(m, land)
        th = max(2, int(round(width / 1600)))
        thick = me.copy()
        for _ in range(th - 1):
            t = thick.copy()
            t[1:, :] |= thick[:-1, :]
            t[:, 1:] |= thick[:, :-1]
            thick = t
        img[thick] = COL_MKT_BORDER
        im = Image.fromarray(img)
        dr = ImageDraw.Draw(im)

        def tr(x, y):
            return (x - x0) * sc, (y - y0) * sc

        def inside(x, y):
            return 0 <= x < width and 0 <= y < height

        def label_point(cs):
            pts = [w.c_cent[c] for c in cs if c in w.c_cent]
            if not pts:
                return None
            mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
            return min(pts, key=lambda p: (p[0] - mx) ** 2 + (p[1] - my) ** 2)

        def text(x, y, s, size, fill, sw):
            f = self.font(size)
            dr.text((x, y), s, font=f, fill=fill, anchor="mm", stroke_width=sw, stroke_fill=(255, 255, 255))

        # 郡名
        if duchy_labels:
            for dd, cs in w.d_cs.items():
                if not any(c in self.c_m for c in cs):
                    continue
                lp = label_point(cs)
                if lp is None:
                    continue
                x, y = tr(*lp)
                if inside(x, y):
                    text(x, y + mfont * 0.9, w.zh(dd), dfont, (70, 50, 40), 2)
        # 首府点 + 市场名
        R = self.R
        for mk in self.markets:
            n = mk["name"]
            cs = R["m_cs"].get(n, [])
            if n in R["cap_prov"]:
                p = R["cap_prov"][n]
                if p in w.cent:
                    x, y = tr(*w.cent[p])
                    r = max(4, int(width / 800))
                    if inside(x, y):
                        dr.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255), outline=(0, 0, 0), width=2)
            lp = label_point(cs)
            if lp is None:
                continue
            x, y = tr(*lp)
            if inside(x, y):
                text(x, y - mfont * 0.6, n, mfont, (20, 20, 20), 3)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im.save(path)
        log(f"  已写 {os.path.relpath(path, MOD)}（{width}×{height}）")


def render_previews(world, markets, c_m, R):
    log("\n绘制预览图……")
    rd = Renderer(world, markets, c_m, R)
    allnames = [mk["name"] for mk in markets if R["m_cs"].get(mk["name"])]
    rd.render(rd.bbox_of_markets(allnames, pad=0.02), FULL_WIDTH, os.path.join(DOC_DIR, "预览_全图.png"),
              duchy_labels=False, mfont=22)
    for fn, names in LOCAL_VIEWS:
        names = [n for n in names if R["m_cs"].get(n)]
        if not names:
            log(f"  {fn}：列表里的市场都不存在，跳过")
            continue
        rd.render(rd.bbox_of_markets(names), LOCAL_WIDTH, os.path.join(DOC_DIR, fn),
                  duchy_labels=True, mfont=34, dfont=17)


# ================================================================ 生成游戏文件
GEN_HEADER = "由 tools/hd_markets/gen_markets.py 生成，勿手改；改分区请改 markets.txt 后重跑"
OLD_HISTORY = "history/titles/zzzzzz_hd_markets_dejure.txt"   # 旧版开局临时法理（2026-12-06 起不再用）
OUT_EFFECTS = "common/scripted_effects/zz_hd_markets_generated_effects.txt"
OUT_TRIGGERS = "common/scripted_triggers/zz_hd_markets_triggers.txt"
OUT_ONACTION = "common/on_action/000_hd_markets_on_actions.txt"                       # 须排 on_action 目录第一
OUT_ONACTION_MERGE = "common/on_action/zzzzzzzzzzzzzzz_hd_markets_merge_on_actions.txt"  # 须排 on_action 目录最后
# 旧版产出，重跑时删除
OLD_OUTPUTS = ["common/on_action/zz_hd_markets_on_actions.txt", OLD_HISTORY]
OUT_DEFINES = "common/defines/zz_hd_markets_trade.txt"
OUT_CUSTOMLOC = "common/customizable_localization/zz_hd_markets_custom_loc.txt"
OUT_LOC_ZH = "localization/simp_chinese/replace/zz_hd_markets_l_simp_chinese.yml"
OUT_LOC_EN = "localization/english/replace/zz_hd_markets_l_english.yml"

FOLD_DATE = (2, 1, 1)           # 早于此日期的县级法理条目并入「最初法理」（须不晚于最早书签）
MAX_TRADE_ROUTE_LENGTH = 22     # 原版 10；合并后相邻市场首府陆路跳数中位 12、90 分位 21
DAY_CHECK = 5                   # 开局后第几天复查市场
CUSTOM_FULL = "HdMarketName"
CUSTOM_SHORT = "HdMarketShortName"
KEY_FULL = "hd_market_name_"
KEY_SHORT = "hd_market_short_"
KEY_FULL_FALLBACK = "hd_market_name_fallback"
KEY_SHORT_FALLBACK = "hd_market_short_fallback"
OLD_TRIGGER_NAME = "hd_markets_restore_before_lobby_trigger"   # 旧开关名；触发器文件里还有它就重写一次


def fmt_date(d):
    return f"{d[0]}.{d[1]}.{d[2]}"


def load_en_names(path=EN_NAMES):
    """返回 ({市场名: 英文}, 错误列表)"""
    names, errors = {}, []
    if not os.path.exists(path):
        return names, [f"找不到英文名文件 {os.path.relpath(path, MOD)}"]
    for ln, raw in enumerate(open(path, encoding="utf-8-sig"), 1):
        s = raw.split("#", 1)[0].strip()
        if not s:
            continue
        if "=" not in s:
            errors.append(f"market_names_en.txt 第 {ln} 行格式不对：{s}")
            continue
        k, v = (x.strip() for x in s.split("=", 1))
        if not k or not v or '"' in v:
            errors.append(f"market_names_en.txt 第 {ln} 行格式不对：{s}")
            continue
        if k in names:
            errors.append(f"market_names_en.txt 第 {ln} 行：{k} 重复")
        names[k] = v
    return names, errors


def load_dejure_history_files(exclude=()):
    """history/titles 里县级 de_jure_liege 变动（排除 exclude 里的文件名）：
    county -> [(日期, 新法理上级, 文件名, 全局顺序号)]，按文件加载顺序（文件名排序）读。
    分词照 gen_roads.load_dejure_history。"""
    hist = collections.defaultdict(list)
    seq = 0
    for f in sorted(glob.glob(os.path.join(MOD, "history/titles/*.txt"))):
        fn = os.path.basename(f)
        if fn in exclude:
            continue
        toks = re.findall(r'#[^\n]*|"[^"]*"|[{}=]|[^\s{}=#]+', open(f, encoding="utf-8-sig", errors="replace").read())
        stack, pending, i = [], None, 0
        while i < len(toks):
            t = toks[i]
            if t.startswith("#"):
                i += 1
                continue
            if t == "{":
                stack.append(pending)
                pending = None
                i += 1
                continue
            if t == "}":
                if stack:
                    stack.pop()
                i += 1
                continue
            if i + 1 < len(toks) and toks[i + 1] == "=":
                v = toks[i + 2] if i + 2 < len(toks) else None
                if v == "{":
                    pending = t
                    i += 2
                    continue
                if t == "de_jure_liege" and len(stack) >= 2 and stack[0] and stack[0].startswith("c_"):
                    m = re.match(r"^(\d+)\.(\d+)\.(\d+)$", stack[-1] or "")
                    if m:
                        hist[stack[0]].append((tuple(int(x) for x in m.groups()), v, fn, seq))
                        seq += 1
                i += 3
                continue
            i += 1
    for c in hist:
        hist[c].sort(key=lambda e: (e[0], e[3]))
    return hist


def plan_dejure(world, markets, c_m, hist):
    """算出开局要合并的县。真实法理 = landed_titles 基础法理 + history/titles 县级 de_jure_liege 变动。
    返回 rows: [{c, cap, segs:[(起始日期或 None, 真实郡)], branches:[(起, 止, 真实郡)]}]，按县顺序。
    branches 只收「真实郡 ≠ 首府郡」的日期段（起含、止不含，None 表示不限）；合并与恢复都按它生成，
    所以两边的县集合与日期分支天然一致。没有任何这种段的县不进 rows。"""
    cap_of = {mk["name"]: mk["cap"] for mk in markets}
    rows = []
    for c in world.order:
        if c not in c_m:
            continue
        cap = cap_of[c_m[c]]
        initial = world.c_d[c]
        later = []                      # [(日期, 值)]，同日只留最后加载的那条
        for d, v, _fn, _ in hist.get(c, []):
            if d < FOLD_DATE:
                initial = v
            elif later and later[-1][0] == d:
                later[-1] = (d, v)
            else:
                later.append((d, v))
        segs = [(None, initial)]
        for d, v in later:
            if v != segs[-1][1]:
                segs.append((d, v))
        branches = []
        for i, (d, v) in enumerate(segs):
            if v == cap:
                continue
            nxt = segs[i + 1][0] if i + 1 < len(segs) else None
            branches.append((d, nxt, v))
        if branches:
            rows.append({"c": c, "cap": cap, "segs": segs, "branches": branches})
    return rows


def _w(path, text):
    full = os.path.join(MOD, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8-sig", newline="\n") as f:
        f.write(text)


def pick_samples(world, markets, c_m, n=3, exclude=()):
    """挑日志自检用的样本县。挑法：
    候选市场 = 有「非首府成员郡」且该郡治所县（landed_titles 的 capital）仍归本市场的市场，按 markets.txt 顺序；
    把候选市场按表中顺序均分成 n 段，每段取第一个；样本县 = 该市场第一个符合条件的非首府成员郡的治所县。
    exclude：不当样本的县（真实法理被历史文件改动过的县，免得「真实郡」随开局日期变）。
    同时给出该市场首府郡的治所县（市场首府县），用于比对 trade_market_capital。
    返回 [(市场名, 样本县, 样本县所在郡, 首府县)]"""
    cands = []
    for mk in markets:
        capc = world.cap.get(mk["cap"])
        if not capc or c_m.get(capc) != mk["name"]:
            continue
        for d in mk["members"]:
            if d == mk["cap"]:
                continue
            c = world.cap.get(d)
            if c and c not in exclude and c_m.get(c) == mk["name"] and world.c_d.get(c) == d:
                cands.append((mk["name"], c, d, capc))
                break
    if len(cands) <= n:
        return cands
    out = []
    for i in range(n):
        out.append(cands[(i * len(cands)) // n])
    return out


def build_checks(world, samples, cap_of_capc, stage, ind):
    """样本县检查，每个样本县一行日志：
    market_exists = 样本县首府省的男爵领有 trade_market；
    merged = 该市场的 trade_market_capital 所在县 = 本市场首府县；
    dejure = 样本县当前法理郡是首府郡（hub）、真实郡（real）还是别的（other）。"""
    t = "\t" * ind
    L = []
    for mname, c, d, capc in samples:
        hub = cap_of_capc[capc]
        head = f"HD_MARKETS CHECK {stage} {c}"
        mk = f"title:{c}.title_province.barony.trade_market"
        L += [f"{t}# {mname}：{world.zh(d)}郡治所 {world.zh(c)}（真实郡 {d}），市场首府县 {world.zh(capc)}（{capc}，首府郡 {hub}）"]
        markets_branches = [
            ("if", f"{mk} ?= {{ trade_market_capital.county ?= title:{capc} }}", "market_exists=yes merged=yes"),
            ("else_if", f"exists = {mk}", "market_exists=yes merged=no"),
            ("else", None, "market_exists=no merged=no"),
        ]
        for kw, lim, txt in markets_branches:
            L.append(f"{t}{kw} = {{")
            if lim:
                L.append(f"{t}\tlimit = {{ {lim} }}")
            L += [f"{t}\tif = {{",
                  f"{t}\t\tlimit = {{ title:{c} = {{ de_jure_liege ?= title:{hub} }} }}",
                  f"{t}\t\tdebug_log = \"{head} {txt} dejure=hub\"",
                  f"{t}\t}}",
                  f"{t}\telse_if = {{",
                  f"{t}\t\tlimit = {{ title:{c} = {{ de_jure_liege ?= title:{d} }} }}",
                  f"{t}\t\tdebug_log = \"{head} {txt} dejure=real\"",
                  f"{t}\t}}",
                  f"{t}\telse = {{ debug_log = \"{head} {txt} dejure=other\" }}",
                  f"{t}}}"]
    return L


def _branch_lines(world, rows, target, ind):
    """target = "cap"（合并）或 "real"（恢复）"""
    t = "\t" * ind
    L = []
    for r in rows:
        c, br = r["c"], r["branches"]
        if len(br) == 1 and br[0][0] is None and br[0][1] is None:
            v = r["cap"] if target == "cap" else br[0][2]
            L.append(f"{t}title:{c} = {{ set_de_jure_liege_title = title:{v} }} # {world.zh(c)}")
            continue
        L.append(f"{t}# {world.zh(c)}：真实法理随开局日期变化（" + "；".join(
            (f"{fmt_date(d)} 起" if d else "最初") + f" {v}" for d, v in r["segs"]) + "）")
        for i, (lo, hi, real) in enumerate(br):
            conds = []
            if lo is not None:
                conds.append(f"game_start_date >= {fmt_date(lo)}")
            if hi is not None:
                conds.append(f"game_start_date < {fmt_date(hi)}")
            v = r["cap"] if target == "cap" else real
            L += [f"{t}{'if' if i == 0 else 'else_if'} = {{",
                  f"{t}\tlimit = {{ {' '.join(conds)} }}",
                  f"{t}\ttitle:{c} = {{ set_de_jure_liege_title = title:{v} }}",
                  f"{t}}}"]
    return L


def build_effects(world, rows, samples, cap_of_capc):
    smp = "；".join(f"{m} {world.zh(c)}（{c}，{world.zh(d)}郡治所，市场首府县 {world.zh(cc)}）" for m, c, d, cc in samples)
    L = [f"# {GEN_HEADER}", "#",
         "# 贸易市场合并（docs/市场分区/说明.md）。引擎在 on_game_start 跑完之后、on_game_start_after_lobby 之前（大厅期间）",
         "# 按那一刻的法理郡生成市场（2026-12-06 实测）。所以：",
         "#   1. on_game_start 最后一步（common/on_action/zzzzzzzzzzzzzzz_hd_markets_merge_on_actions.txt，文件名排最后）",
         "#      把成员县的法理上级改成「市场首府郡」（hd_markets_merge_dejure_effect），引擎随后生成合并后的大市场；",
         "#   2. on_game_start_after_lobby 第一步（common/on_action/000_hd_markets_on_actions.txt 与 game_start.txt 根 effect 开头，",
         "#      谁先到谁做）改回真实法理（hd_markets_restore_dejure_effect），市场保持合并状态。",
         "# 真实法理 = landed_titles 基础法理 + history/titles 县级 de_jure_liege 变动；随开局日期变化的县按 game_start_date 分支，",
         "#   合并与恢复的县集合与分支一一对应（只处理真实郡 ≠ 首府郡的日期段）。",
         "# 总开关 hd_markets_merge_enabled_trigger（common/scripted_triggers/zz_hd_markets_triggers.txt），no = 不合并。",
         "# 防重入全局变量：hd_markets_merged（已合并）、hd_markets_dejure_restored（已恢复）。",
         "#",
         "# 日志自检（debug.log 里搜 HD_MARKETS）：",
         "#   HD_MARKETS CHECK <阶段> <样本县> market_exists=yes/no merged=yes/no dejure=hub/real/other",
         "#     market_exists：样本县首府省所在男爵领是否已有贸易市场；merged：该市场的首府（trade_market_capital）所在县是否为本市场首府县；",
         "#     dejure：样本县当前法理郡是市场首府郡（hub）、真实郡（real）还是别的（other）。",
         "#     阶段：merge_before / merge_after（on_game_start 末尾）、restore_before / restore_after（after_lobby 最先）、"
         f"day{DAY_CHECK}（开局后第 {DAY_CHECK} 天）。",
         "#   HD_MARKETS MERGE done / HD_MARKETS RESTORE done；开关关闭时 HD_MARKETS MERGE disabled。",
         "#   期望：merge_after market_exists=no dejure=hub；restore_before market_exists=yes merged=yes dejure=hub；",
         f"#         restore_after 与 day{DAY_CHECK} merged=yes dejure=real。",
         "# 样本县挑法见 tools/hd_markets/gen_markets.py 的 pick_samples。本次样本：" + smp,
         "",
         "# on_game_start 末尾（common/on_action/zzzzzzzzzzzzzzz_hd_markets_merge_on_actions.txt）",
         "hd_markets_game_start_merge_effect = {",
         "\tif = {",
         "\t\tlimit = {",
         "\t\t\thd_markets_merge_enabled_trigger = yes",
         "\t\t\tNOT = { has_global_variable = hd_markets_merged }",
         "\t\t}"]
    L += build_checks(world, samples, cap_of_capc, "merge_before", 2)
    L += ["\t\thd_markets_merge_dejure_effect = yes",
          "\t\tdebug_log = \"HD_MARKETS MERGE done\""]
    L += build_checks(world, samples, cap_of_capc, "merge_after", 2)
    L += ["\t}",
          "\telse_if = {",
          "\t\tlimit = { hd_markets_merge_enabled_trigger = no }",
          "\t\tdebug_log = \"HD_MARKETS MERGE disabled\"",
          "\t}",
          "}", "",
          "# on_game_start_after_lobby 最先（common/on_action/000_hd_markets_on_actions.txt；game_start.txt 根 effect 开头也调，防重入）",
          "hd_markets_after_lobby_effect = {",
          "\tif = {",
          "\t\tlimit = {",
          "\t\t\thd_markets_merge_enabled_trigger = yes",
          "\t\t\thas_global_variable = hd_markets_merged",
          "\t\t\tNOT = { has_global_variable = hd_markets_dejure_restored }",
          "\t\t}"]
    L += build_checks(world, samples, cap_of_capc, "restore_before", 2)
    L += ["\t\thd_markets_restore_dejure_effect = yes",
          "\t\tdebug_log = \"HD_MARKETS RESTORE done\""]
    L += build_checks(world, samples, cap_of_capc, "restore_after", 2)
    L += [f"\t\t# 第 {DAY_CHECK} 天复查（延迟触发写法同 common/on_action/zz_hd_190_startup.txt 的 hd190_day10_check，已实测按时触发）",
          f"\t\ttitle:h_china = {{ trigger_event = {{ on_action = hd_markets_day{DAY_CHECK}_check days = {DAY_CHECK} }} }}",
          "\t}",
          "\telse_if = {",
          "\t\tlimit = {",
          "\t\t\thd_markets_merge_enabled_trigger = yes",
          "\t\t\tNOT = { has_global_variable = hd_markets_merged }",
          "\t\t\tNOT = { has_global_variable = hd_markets_restore_skip_logged }",
          "\t\t}",
          "\t\tset_global_variable = hd_markets_restore_skip_logged",
          "\t\tdebug_log = \"HD_MARKETS RESTORE skipped: not merged\"",
          "\t}",
          "}", "",
          f"# 开局后第 {DAY_CHECK} 天（common/on_action/000_hd_markets_on_actions.txt 的 hd_markets_day{DAY_CHECK}_check）",
          f"hd_markets_day{DAY_CHECK}_effect = {{"]
    L += build_checks(world, samples, cap_of_capc, f"day{DAY_CHECK}", 1)
    L += ["}", "",
          f"# 合并：{len(rows)} 个县改挂市场首府郡",
          "hd_markets_merge_dejure_effect = {",
          "\tif = {",
          "\t\tlimit = {",
          "\t\t\thd_markets_merge_enabled_trigger = yes",
          "\t\t\tNOT = { has_global_variable = hd_markets_merged }",
          "\t\t}",
          "\t\tset_global_variable = hd_markets_merged"]
    L += _branch_lines(world, rows, "cap", 2)
    L += ["\t}", "}", "",
          f"# 恢复：同样 {len(rows)} 个县改回真实法理郡",
          "hd_markets_restore_dejure_effect = {",
          "\tif = {",
          "\t\tlimit = {",
          "\t\t\thd_markets_merge_enabled_trigger = yes",
          "\t\t\thas_global_variable = hd_markets_merged",
          "\t\t\tNOT = { has_global_variable = hd_markets_dejure_restored }",
          "\t\t}",
          "\t\tset_global_variable = hd_markets_dejure_restored"]
    L += _branch_lines(world, rows, "real", 2)
    L += ["\t}", "}"]
    return "\n".join(L) + "\n"


TRIGGERS_TEXT = """# 由 tools/hd_markets/gen_markets.py 生成；之后生成器不再覆盖本文件（除非文件里还留着旧开关名），可以手改。
#
# 市场合并总开关（2026-12-06）：
#   always = yes（默认）：on_game_start 最后一步把成员县并进市场首府郡，引擎随后生成合并后的大市场，
#                出大厅（on_game_start_after_lobby）第一步改回真实法理。
#   always = no：完全不合并（合并与恢复效果都先判本开关），市场回到原版的一郡一个。
# 改了要开新档才生效（市场只在开局生成一次）。详见 docs/市场分区/说明.md。
hd_markets_merge_enabled_trigger = {
	always = yes
}
"""


def build_on_actions():
    return f"""# {GEN_HEADER}
#
# 出大厅后最先「恢复真实法理」。文件名以 000_ 开头，在 common/on_action 里排第一：
# 同名 on_action 的子项按文件名顺序执行（2026-12-06 debug.log 佐证）。
# 同样的调用也在 common/on_action/game_start.txt 的 on_game_start_after_lobby 根 effect 开头；包装效果自带防重入，谁先到谁做。
# 合并在 on_game_start 最后一步，见 {OUT_ONACTION_MERGE}。
on_game_start_after_lobby = {{
	on_actions = {{
		hd_markets_restore_dejure_after_lobby
	}}
}}

hd_markets_restore_dejure_after_lobby = {{
	effect = {{ hd_markets_after_lobby_effect = yes }}
}}

# 开局后第 {DAY_CHECK} 天复查（由 hd_markets_after_lobby_effect 在 title:h_china 上延迟触发）
hd_markets_day{DAY_CHECK}_check = {{
	effect = {{ hd_markets_day{DAY_CHECK}_effect = yes }}
}}
"""


def build_on_actions_merge():
    return f"""# {GEN_HEADER}
#
# on_game_start 的最后一步：把市场成员县并进市场首府郡，引擎随后（大厅期间）按法理郡生成合并后的大市场。
# 文件名须在 common/on_action 里排最后（同名 on_action 的子项按文件名顺序执行），生成器写文件前检查。
# 出大厅后由 {OUT_ONACTION} 改回真实法理。
on_game_start = {{
	on_actions = {{
		hd_markets_merge_on_game_start
	}}
}}

hd_markets_merge_on_game_start = {{
	effect = {{ hd_markets_game_start_merge_effect = yes }}
}}
"""


def build_defines():
    return f"""# {GEN_HEADER}
#
# 贸易路线最大长度。原版 10。
# 市场合并后（87 个）市场首府之间变远：相邻市场首府陆路跳数中位 12、90 分位 21（见 docs/市场分区/分区表.md 校验 5），
# 按 22 放宽，保证相邻市场之间基本都能开路线。用户尚未最终确认此数值。
NTrade = {{
	BASE_MAX_TRADE_ROUTE_LENGTH = {MAX_TRADE_ROUTE_LENGTH}
}}
"""


def build_custom_loc(markets):
    L = [f"# {GEN_HEADER}", "#",
         "# 市场名显示成 markets.txt 第一列的地区名。TRADE_MARKET_NAME / TRADE_MARKET_SHORT_NAME 里的 TITLE 是市场所在郡（合并后即首府郡），",
         "# 本地化覆盖在 localization/{simp_chinese,english}/replace/zz_hd_markets_l_*.yml。",
         "# 不在表里的郡（兜底）显示原版那种头衔名。", ""]
    for name, prefix, fb in ((CUSTOM_FULL, KEY_FULL, KEY_FULL_FALLBACK), (CUSTOM_SHORT, KEY_SHORT, KEY_SHORT_FALLBACK)):
        L += [f"{name} = {{", "\ttype = landed_title", ""]
        for mk in markets:
            L.append(f"\ttext = {{ trigger = {{ this = title:{mk['cap']} }} localization_key = {prefix}{mk['cap']} }} # {mk['name']}")
        L += ["", "\ttext = {", f"\t\tlocalization_key = {fb}", "\t\ttrigger = { always = no }", "\t\tfallback = yes", "\t}", "}", ""]
    return "\n".join(L)


def build_loc(markets, lang, en_names):
    if lang == "simp_chinese":
        L = ["l_simp_chinese:", f" # {GEN_HEADER}",
             " # 市场名按首府郡取地区名（common/customizable_localization/zz_hd_markets_custom_loc.txt）",
             f" TRADE_MARKET_NAME: \"[TITLE.Custom('{CUSTOM_FULL}')]\"",
             f" TRADE_MARKET_SHORT_NAME: \"[TITLE.Custom('{CUSTOM_SHORT}')]\"",
             f" {KEY_FULL_FALLBACK}: \"[ROOT.Title.GetAdjectiveNoTooltip]市场\"",
             f" {KEY_SHORT_FALLBACK}: \"[ROOT.Title.GetBaseNameNoTierNoTooltip]\""]
        for mk in markets:
            L.append(f" {KEY_FULL}{mk['cap']}: \"{mk['name']}市场\"")
            L.append(f" {KEY_SHORT}{mk['cap']}: \"{mk['name']}\"")
    else:
        L = ["l_english:", f" # {GEN_HEADER}",
             " # Market names follow the region names in tools/hd_markets/market_names_en.txt",
             f" TRADE_MARKET_NAME: \"[TITLE.Custom('{CUSTOM_FULL}')]\"",
             f" TRADE_MARKET_SHORT_NAME: \"[TITLE.Custom('{CUSTOM_SHORT}')]\"",
             f" {KEY_FULL_FALLBACK}: \"The [ROOT.Title.GetAdjectiveNoTooltip] Market\"",
             f" {KEY_SHORT_FALLBACK}: \"[ROOT.Title.GetBaseNameNoTierNoTooltip]\""]
        for mk in markets:
            en = en_names[mk["name"]]
            L.append(f" {KEY_FULL}{mk['cap']}: \"The {en} Market\" # {mk['name']}")
            L.append(f" {KEY_SHORT}{mk['cap']}: \"{en}\"")
    return "\n".join(L) + "\n"


def new_loc_keys(markets):
    ks = ["TRADE_MARKET_NAME", "TRADE_MARKET_SHORT_NAME", KEY_FULL_FALLBACK, KEY_SHORT_FALLBACK]
    for mk in markets:
        ks += [KEY_FULL + mk["cap"], KEY_SHORT + mk["cap"]]
    return ks


def generate(world, markets, c_m, dry):
    """生成游戏文件。返回 (rows, 结果摘要 dict)；有阻断错误时返回 (None, errors)。"""
    errors = []
    oa_dir = os.path.join(MOD, "common/on_action")
    oa_fn, oam_fn = os.path.basename(OUT_ONACTION), os.path.basename(OUT_ONACTION_MERGE)
    oa_all = sorted(set(os.listdir(oa_dir)) | {oa_fn, oam_fn})
    for key, nm in ((None, "按文件名"), (str.lower, "不区分大小写")):
        srt = sorted(oa_all, key=key)
        if srt[0] != oa_fn:
            errors.append(f"common/on_action 里 {oa_fn} 不是排第一（{nm}排序第一是 {srt[0]}）；请给 OUT_ONACTION 改名")
        if srt[-1] != oam_fn:
            errors.append(f"common/on_action 里 {oam_fn} 不是排最后（{nm}排序最后是 {srt[-1]}）；请给 OUT_ONACTION_MERGE 改名")
    bookmarks = G.load_bookmark_dates()
    if bookmarks and bookmarks[0] < FOLD_DATE:
        errors.append(f"最早书签 {fmt_date(bookmarks[0])} 早于 FOLD_DATE {fmt_date(FOLD_DATE)}；请调小 FOLD_DATE")
    en_names, en_err = load_en_names()
    errors += en_err
    miss = [mk["name"] for mk in markets if mk["name"] not in en_names]
    if miss:
        errors.append("market_names_en.txt 缺英文名：" + "、".join(miss))
    extra = sorted(set(en_names) - {mk["name"] for mk in markets})
    if extra:
        log("  提示：market_names_en.txt 里有表中不存在的市场（忽略）：" + "、".join(extra))
    if errors:
        return None, errors
    # 旧版的开局临时法理文件若还在，不能算进「真实法理」
    hist = load_dejure_history_files(exclude={os.path.basename(OLD_HISTORY)})
    rows = plan_dejure(world, markets, c_m, hist)
    samples = pick_samples(world, markets, c_m, exclude=set(hist))
    cap_of = {mk["name"]: mk["cap"] for mk in markets}
    cap_of_capc = {capc: cap_of[m] for m, _c, _d, capc in samples}
    files = [
        (OUT_EFFECTS, build_effects(world, rows, samples, cap_of_capc)),
        (OUT_ONACTION, build_on_actions()),
        (OUT_ONACTION_MERGE, build_on_actions_merge()),
        (OUT_DEFINES, build_defines()),
        (OUT_CUSTOMLOC, build_custom_loc(markets)),
        (OUT_LOC_ZH, build_loc(markets, "simp_chinese", en_names)),
        (OUT_LOC_EN, build_loc(markets, "english", en_names)),
    ]
    trig_path = os.path.join(MOD, OUT_TRIGGERS)
    trig_exists = os.path.exists(trig_path)
    trig_old = trig_exists and OLD_TRIGGER_NAME in open(trig_path, encoding="utf-8-sig").read()
    if not trig_exists or trig_old:
        files.append((OUT_TRIGGERS, TRIGGERS_TEXT))
    for path, text in files:
        if text.count("{") != text.count("}"):
            errors.append(f"{path}：花括号不配平（{{ {text.count('{')}，}} {text.count('}')}）")
    if errors:
        return None, errors
    log(f"\n==== 生成游戏文件{'（--dry，不落盘）' if dry else ''} ====")
    for path, text in files:
        n = text.count("\n")
        why = "（含旧开关名，重写）" if path == OUT_TRIGGERS and trig_old else ""
        log(f"  {'将写' if dry else '已写'} {path}（{n} 行）{why}")
        if not dry:
            _w(path, text)
    if trig_exists and not trig_old:
        log(f"  {OUT_TRIGGERS} 已存在，不覆盖")
    for old in OLD_OUTPUTS:
        if os.path.exists(os.path.join(MOD, old)):
            log(f"  {'将删' if dry else '已删'} 旧产出 {old}")
            if not dry:
                os.remove(os.path.join(MOD, old))
    log("  日志自检样本县：" + "；".join(f"{m} {world.zh(c)}（{c}）→ 首府县 {world.zh(cc)}（{cc}）" for m, c, _, cc in samples))
    caps = {r["cap"] for r in rows}
    varying = [r for r in rows if len(r["segs"]) > 1]
    log(f"  开局合并的县 {len(rows)} 个，涉及首府郡 {len(caps)} 个；真实法理随日期变化的县 {len(varying)} 个")
    return rows, {"caps": caps, "varying": varying, "samples": samples}


def append_gen_report(world, rows, info, path):
    zh = world.zh
    L = ["", "## 生成结果", "",
         "由 `python tools/hd_markets/gen_markets.py`（不带参数）生成游戏文件，文件清单与原理见 `docs/市场分区/说明.md`。", "",
         f"- 开局合并的县：{len(rows)} 个（`hd_markets_merge_dejure_effect` 在 on_game_start 末尾把它们改挂市场首府郡；"
         f"`hd_markets_restore_dejure_effect` 出大厅后把同样 {len(rows)} 个县改回真实法理郡，日期分支一一对应）",
         f"- 涉及的首府郡：{len(info['caps'])} 个",
         "- 日志自检样本县（debug.log 搜 HD_MARKETS）：" + "；".join(
             f"{m} {zh(c)}（`{c}`，{zh(d)}郡治所；市场首府县 {zh(cc)} `{cc}`）" for m, c, d, cc in info["samples"]),
         f"- 真实法理随开局日期变化的县：{len(info['varying'])} 个（只在真实郡 ≠ 首府郡的日期段合并/恢复）", ""]
    for r in info["varying"]:
        segs = "；".join(
            (f"{fmt_date(d)} 起" if d else "最初") + f" {zh(v)}（{v}）" for d, v in r["segs"])
        br = "、".join(
            ((f"{fmt_date(lo)} 起" if lo else "最初") + (f"至 {fmt_date(hi)} 前" if hi else ""))
            for lo, hi, _ in r["branches"])
        L.append(f"  - {zh(r['c'])}（{r['c']}，首府郡 {zh(r['cap'])}）：{segs}；需合并的开局日期段：{br}")
    with open(path, "a", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(L) + "\n")


# ================================================================ 主流程
def main():
    sys.stdout.reconfigure(encoding="utf-8")
    preview = "--preview" in sys.argv
    dry = "--dry" in sys.argv
    unknown = [a for a in sys.argv[1:] if a not in ("--preview", "--dry")]
    if unknown or (preview and dry):
        log("用法：python tools/hd_markets/gen_markets.py [--preview | --dry]")
        return 2
    markets, exceptions, fmt_errors = load_market_table()
    log(f"分区表：市场 {len(markets)} 个，县级例外 {len(exceptions)} 条")
    world = World()
    c_m = assign_counties(world, markets, exceptions)
    R = validate(world, markets, exceptions, c_m, fmt_errors)
    print_console(world, R)
    rows = None
    if not preview:
        if R["v1"] or R["v2"]:
            log("\n校验 1 或校验 2 有问题，拒绝写游戏文件。")
            return 1
        rows, info = generate(world, markets, c_m, dry)
        if rows is None:
            log("\n有错误，拒绝写游戏文件：")
            for e in info:
                log("  ", e)
            return 1
    if dry:
        log("\n--dry：报告与预览图也不写。")
        return 0
    rep = os.path.join(DOC_DIR, "分区表.md")
    write_report(world, markets, exceptions, c_m, R, rep)
    if rows is not None:
        append_gen_report(world, rows, info, rep)
    log(f"\n报告已写 docs/市场分区/分区表.md")
    render_previews(world, markets, c_m, R)
    return 0


if __name__ == "__main__":
    sys.exit(main())
