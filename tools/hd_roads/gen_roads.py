# -*- coding: utf-8 -*-
"""汉晋春秋 · CK3 1.21 路网生成器

产出：
  common/roads/road_types/00_base_roads.txt   陆路：史实道路(1级) + 州治干道 + 郡治网(0级)
  common/roads/road_types/02_sea_roads.txt    水路：沿海海路 + 内河航线(spline_asset_id = 1)
  docs/路网/生成报告.md、docs/路网/预览_*.png

两个文件和原版同名，所以会盖掉原版那套按原版省份 ID 写的路线。
用法：python tools/hd_roads/gen_roads.py [--dry]
     --dry 只出报告和预览，不写 road_types。
"""
import collections
import csv
import glob
import heapq
import math
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
VANILLA = r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game"
OUT_LAND = os.path.join(MOD, "common/roads/road_types/00_base_roads.txt")
OUT_SEA = os.path.join(MOD, "common/roads/road_types/02_sea_roads.txt")
DOC_DIR = os.path.join(MOD, "docs/路网")

# ---------------------------------------------------------------- 参数
TERRAIN_COST = {
    "plains": 1.0, "farmlands": 1.0, "floodplains": 1.05, "steppe": 1.05, "oasis": 1.0,
    "drylands": 1.1, "forest": 1.3, "taiga": 1.4, "hills": 1.5, "terraced_hills": 1.4,
    "wetlands": 1.5, "jungle": 1.7, "desert": 1.6, "mountains": 2.2, "desert_mountains": 2.5,
}
RIVER_CROSS_PENALTY = 0.6      # 过河(经河道省)额外代价，乘以相邻省中位距离
STRAIT_PENALTY = 1.0           # 海峡渡口额外代价
RIVER_CROSS_MAXDIST = 3.5      # 过河两岸省心距上限，乘以相邻省中位距离
MIN_CONTACT = 3                # 两省接触像素边少于此数视为杂点相邻，不修路
CSV_MAXDIST = 6.0              # adjacencies.csv 渡口两端省心距上限（排除远距离"传送"式连接）
SPANNER_LAND = 1.15            # 郡治网冗余剪枝：已有路网绕行不超过直连代价的 1.15 倍就不再修
SPANNER_TRUNK = 1.10           # 州治干道剪枝
SPANNER_SEA = 1.25             # 水路剪枝
DETOUR_RATIO = 2.5             # 路线实际长度超过两端直线距离的这么多倍，算被山水逼着绕路
DETOUR_SPANNER = 1.8           # 绕路的候选：已有路网绕行不超过 1.8 倍就不修
SEA_K_NEAREST = 6              # 每个港口最多连最近的几个港口
SEA_MAX_WATER_STEPS = 9        # 一条水路最多经过多少个水域省
HIST_SEG_MAX = 12              # 史实道路按途经点切段，每段尽量不超过这么多省
TRUNK_SEG_MAX = 15             # 州治干道按沿途集市切段，每段尽量不超过这么多省
EXTRA_START_DATES = {(184, 1, 1)}   # 书签以外也算进去的开局日期
# 1.21 规定：每条路的首尾两省都必须是"集市首府"（开局时法理郡的治所），否则 error.log 报
# "isn't trade market location"。集市按开局法理郡定，各剧本不同，所以端点只用所有开局日期里都是集市首府的郡治。

# 史实道路：途经点写"郡名/县名"；郡名本地化缺失时写郡头衔键
HIST_ROUTES = [
    ("xiaohan", "崤函道（驰道·长安至洛阳）", ["京兆/长安", "京兆/新丰", "弘农/华阴", "弘农/潼关", "弘农/弘农", "弘农/函谷关", "河南/新安", "河南/洛阳"]),
    ("chidao_dong", "驰道·东方大道（洛阳至临淄）", ["河南/洛阳", "河南/巩", "河南/虎牢关", "荣阳/荣阳", "陈留/陈留", "顿丘/定陶", "山阳/昌邑", "东平/无盐", "济北/卢", "济南/东平陵", "齐/临淄"]),
    ("chidao_yanzhao", "驰道·燕赵道（洛阳至蓟）", ["河南/洛阳", "河内/河阳", "河内/怀", "汲/朝歌", "魏/邺城", "襄/邯郸", "赵/柏人", "赵/高邑", "常山/真定", "中山/卢奴", "涿/涿", "广阳/蓟"]),
    ("xuhuai", "徐淮道（荥阳至下邳）", ["荣阳/荣阳", "陈留/陈留", "梁/睢阳", "彭城/彭城", "下邳/下邳"]),  # 淮河下游在本图是海域省，陆路过不去，淮阴、广陵交给水路
    ("zhidao", "秦直道（云阳至九原）", ["下北地/云阳", "上/枸邑", "雕阴/雕阴", "上/肤施", "拓跋/九原"]),
    # 本图黄河蒲津段是海域省，只有弘农—芮城一带能渡，故走陕津（茅津）北上
    ("fenjin", "汾晋道（陕津至晋阳）", ["弘农/陕", "d_hedong/大阳", "d_hedong/安邑", "平阳/平阳", "太原/晋阳"]),
    # 平城不是郡治（不是集市首府），续到代郡郡治高柳收尾
    ("yanmen", "雁门道（晋阳经平城至代）", ["太原/晋阳", "新兴/原平", "新兴/广武", "雁门/阴馆", "雁门/平城", "代/高柳"]),
    ("jingxing", "井陉道", ["常山/真定", "常山/井泾", "乐平/上艾", "武乡/榆次", "太原/晋阳"]),
    ("taihang", "太行道（天井关道）", ["河内/野王", "建兴/天井关", "建兴/高都", "上党/长子"]),
    ("banghai", "傍海道（蓟至辽东）", ["广阳/蓟", "渔阳/渔阳", "右北平/无终", "d_liaoxi/肥如", "d_liaoxi/临渝", "辽东/辽队"]),
    ("baoxie", "褒斜道", ["扶风/郿", "汉中/褒斜道", "汉中/褒中", "汉中/南郑"]),
    ("tangluo", "傥骆道", ["始平/周至", "汉中/傥骆道", "汉中/成固", "汉中/南郑"]),
    ("ziwu", "子午道", ["京兆/杜陵", "魏兴/子午道", "魏兴/西城", "汉中/成固"]),
    ("chencang", "陈仓道（故道）", ["扶风/陈仓", "扶风/散关", "武都/两当", "武都/沮", "汉中/阳平关", "汉中/沔阳"]),
    ("jinniu", "金牛道（石牛道）", ["汉中/南郑", "汉中/沔阳", "汉中/阳平关", "梓潼/葭萌", "梓潼/剑阁", "梓潼/梓潼", "梓潼/涪城", "梓潼/绵竹", "新都/雒城", "蜀/成都"]),
    ("micang", "米仓道", ["汉中/南郑", "巴西/米仓道", "巴西/阆中"]),
    ("wuguan", "武关道", ["京兆/长安", "京兆/蓝田", "上洛/上洛", "上洛/商", "上洛/武关", "南乡/析", "南乡/丹水", "南阳/宛城"]),
    ("jingxiang", "荆襄道（宛至江陵）", ["南阳/宛城", "新野/新野", "襄阳/襄阳", "襄阳/宜城", "南/当阳", "南/江陵"]),
    ("hexi", "陇关道·河西道（长安至敦煌）", ["京兆/长安", "咸阳/咸阳", "扶风/雍", "平凉/汧", "陇山/陇关", "陇山/陇", "天水/冀", "襄武/襄武", "陇西/狄道", "金城/允吾", "武威/姑臧", "张掖/觻得", "酒泉/禄福", "敦煌/敦煌"]),
    ("huizhong", "回中道", ["扶风/雍", "平凉/汧", "安定/萧关", "安定/朝那", "安定/临泾"]),
    ("wuchi", "五尺道", ["犍为/僰道", "朱提/朱提", "建宁/味", "建宁/滇池"]),
    ("lingguan", "灵关道（西夷道）", ["蜀/成都", "蜀/临邛", "汉嘉/严道", "邛都/邛都", "越嶲/会无", "云南/弄栋", "d_yongchang/楪榆"]),
    ("xianggui", "湘桂道（新道·经灵渠）", ["长沙/长沙", "衡阳/湘南", "衡阳/衡阳", "营阳/泉陵", "d_lingling/零陵", "d_lingling/洮阳", "始安/始安", "始安/荔浦", "临贺/广信", "苍梧/高要", "南海/番禺"]),
    ("hengpu", "横浦道（大庾岭道）", ["豫章/南昌", "庐陵/西昌", "南康/赣", "南康/南野", "桂阳/浈阳", "桂阳/曲江", "南海/番禺"]),
    ("jianghuai", "江淮道（寿春至建业）", ["寿春/寿春", "六安/合肥", "历阳/历阳", "丹阳/建业"]),
    ("jiangnan", "江南驰道（建业至会稽）", ["丹阳/建业", "毗陵/毗陵", "吴/吴", "吴/钱塘", "会稽/山阴"]),
]


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- 读地图
def load_map():
    im = np.array(Image.open(os.path.join(MOD, "map_data/provinces.png")).convert("RGB")).astype(np.uint32)
    code = (im[:, :, 0] << 16) | (im[:, :, 1] << 8) | im[:, :, 2]
    col2id = {}
    defined = set()
    for line in open(os.path.join(MOD, "map_data/definition.csv"), encoding="latin-1"):
        f = line.split(";")
        try:
            i = int(f[0])
            col2id[(int(f[1]) << 16) | (int(f[2]) << 8) | int(f[3])] = i
            if i > 0:
                defined.add(i)
        except (ValueError, IndexError):
            pass
    u, inv = np.unique(code, return_inverse=True)
    ids = np.array([col2id.get(int(c), -1) for c in u], dtype=np.int32)
    pid = ids[inv].reshape(code.shape)
    pairs = collections.Counter()      # (a,b) -> 接触像素边数
    for a, b in ((pid[:, :-1], pid[:, 1:]), (pid[:-1, :], pid[1:, :])):
        m = a != b
        lo = np.minimum(a[m], b[m]).astype(np.int64)
        hi = np.maximum(a[m], b[m]).astype(np.int64)
        u, c = np.unique(lo * 100000 + hi, return_counts=True)
        for k, v in zip(u.tolist(), c.tolist()):
            pairs[divmod(k, 100000)] += v
    H, W = pid.shape
    flat = pid.ravel()
    ok = flat > 0
    cnt = np.bincount(flat[ok])
    yy, xx = np.divmod(np.arange(flat.size, dtype=np.int64), W)
    sx = np.bincount(flat[ok], weights=xx[ok])
    sy = np.bincount(flat[ok], weights=yy[ok])
    cent = {i: (sx[i] / cnt[i], sy[i] / cnt[i]) for i in range(len(cnt)) if cnt[i] > 0}
    return pid, pairs, cent, defined


def load_default_map():
    dm = open(os.path.join(MOD, "map_data/default.map"), encoding="utf-8-sig").read()
    dm = re.sub(r"#[^\n]*", "", dm)
    sets = collections.defaultdict(set)
    for m in re.finditer(r"(\w+)\s*=\s*(RANGE|LIST|list)\s*\{([^}]*)\}", dm):
        nums = [int(x) for x in re.findall(r"\d+", m.group(3))]
        if m.group(2) == "RANGE":
            nums = list(range(nums[0], nums[1] + 1))
        sets[m.group(1)].update(nums)
    return sets


def load_adjacencies():
    out = []
    with open(os.path.join(MOD, "map_data/adjacencies.csv"), encoding="latin-1") as f:
        for row in csv.reader(f, delimiter=";"):
            try:
                out.append((int(row[0]), int(row[1]), row[2].strip(), int(row[3]) if row[3].strip() else -1))
            except (ValueError, IndexError):
                pass
    return out


def load_terrain():
    terr = {}
    for f in sorted(glob.glob(os.path.join(MOD, "common/province_terrain/*.txt"))):
        for m in re.finditer(r"^\s*(\d+)\s*=\s*([a-z_]+)\s*$", open(f, encoding="utf-8-sig").read(), re.M):
            terr[int(m.group(1))] = m.group(2)
    return terr


def load_titles():
    txt = ""
    for f in sorted(glob.glob(os.path.join(MOD, "common/landed_titles/*.txt"))):
        txt += open(f, encoding="utf-8-sig", errors="replace").read() + "\n"
    toks = re.findall(r'#[^\n]*|"[^"]*"|[{}=]|[^\s{}=#]+', txt)
    stack, parent, cap, bar_prov, order = [], {}, {}, {}, []
    pending, i = None, 0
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
            v = toks[i + 2]
            owner = next((s for s in reversed(stack) if s and re.match(r"^[ekdcb]_", s)), None)
            if v == "{":
                if re.match(r"^[ekdcb]_", t) and t not in parent:
                    parent[t] = owner
                    order.append(t)
                pending = t
                i += 2
                continue
            if t == "province" and owner and owner.startswith("b_"):
                bar_prov[owner] = int(v)
            if t == "capital" and owner and owner not in cap:
                cap[owner] = v
            i += 3
            continue
        i += 1
    first_bar = {}
    for t in order:
        if t.startswith("b_"):
            c = parent.get(t)
            if c and c not in first_bar:
                first_bar[c] = t
    return parent, cap, bar_prov, first_bar, order


def load_bookmark_dates():
    dates = set(EXTRA_START_DATES)
    for f in glob.glob(os.path.join(MOD, "common/bookmarks/bookmarks/*.txt")):
        for m in re.finditer(r"start_date\s*=\s*(\d+)\.(\d+)\.(\d+)", open(f, encoding="utf-8-sig").read()):
            dates.add(tuple(int(x) for x in m.groups()))
    return sorted(dates)


def load_dejure_history():
    """history/titles 里县的 de_jure_liege 变动：county -> [(日期, 新法理上级)]"""
    hist = collections.defaultdict(list)
    for f in sorted(glob.glob(os.path.join(MOD, "history/titles/*.txt"))):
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
                        hist[stack[0]].append((tuple(int(x) for x in m.groups()), v))
                i += 3
                continue
            i += 1
    return hist


def load_loc():
    d = {}
    pats = [os.path.join(VANILLA, "localization/simp_chinese/**/*.yml"),
            os.path.join(MOD, "localization/japanese/**/*.yml"),
            os.path.join(MOD, "localization/replace/japanese/**/*.yml"),
            os.path.join(MOD, "localization/simp_chinese/**/*.yml"),
            os.path.join(MOD, "localization/replace/simp_chinese/**/*.yml")]
    rx = re.compile(r'^\s*([bcdke]_[A-Za-z0-9_\-]+):\d*\s*"(.*)"\s*$', re.M)
    for p in pats:
        for f in sorted(glob.glob(p, recursive=True)):
            try:
                txt = open(f, encoding="utf-8-sig", errors="replace").read()
            except OSError:
                continue
            for m in rx.finditer(txt):
                v = m.group(2)
                if v and "[" not in v and "$" not in v:
                    d[m.group(1)] = v
    return d


# ---------------------------------------------------------------- 图搜索
def dijkstra(adj, sources, targets=None, limit=None):
    """sources: {node: start_cost}；返回 dist, prev(node->(prev_node, via))"""
    dist, prev = {}, {}
    pq = [(c, n) for n, c in sources.items()]
    heapq.heapify(pq)
    best = dict(sources)
    for n in sources:
        prev[n] = (None, None)
    remaining = set(targets) if targets else None
    while pq:
        c, n = heapq.heappop(pq)
        if n in dist:
            continue
        dist[n] = c
        if remaining is not None:
            remaining.discard(n)
            if not remaining:
                break
        if limit is not None and c > limit:
            break
        for m, w, via in adj.get(n, ()):
            nc = c + w
            if m not in dist and nc < best.get(m, 1e30):
                best[m] = nc
                prev[m] = (n, via)
                heapq.heappush(pq, (nc, m))
    return dist, prev


def unroll(prev, target):
    seq = []
    n = target
    while n is not None:
        p, via = prev[n]
        seq.append(n)
        if via is not None:
            seq.append(via)
        n = p
    seq.reverse()
    return seq


def spanner_ok(road_adj, a, b, cost, t):
    """已有路网上 a→b 的距离是否已不超过 t*cost（是则不必再修这条）"""
    if a not in road_adj or b not in road_adj:
        return False
    d, _ = dijkstra(road_adj, {a: 0.0}, targets=[b], limit=t * cost)
    return d.get(b, 1e30) <= t * cost


def add_road_edge(road_adj, a, b, cost):
    road_adj.setdefault(a, []).append((b, cost, None))
    road_adj.setdefault(b, []).append((a, cost, None))


def erase_loops(seq):
    """同一省出现两次时剪掉中间的回环（两端都与该省相邻，剪后仍合法）"""
    out, pos = [], {}
    for p in seq:
        if p in pos:
            cut = pos[p]
            for q in out[cut + 1:]:
                pos.pop(q, None)
            out = out[:cut + 1]
        else:
            pos[p] = len(out)
            out.append(p)
    return out


def contains_run(big, small):
    """small 是否为 big 的连续子序列（正向或反向）"""
    n = len(small)
    if n > len(big):
        return False
    for s in (small, small[::-1]):
        for i in range(len(big) - n + 1):
            if big[i:i + n] == s:
                return True
    return False


# ---------------------------------------------------------------- 主流程
def main():
    dry = "--dry" in sys.argv
    log("读取省份图……")
    pid, pairs, cent, defined = load_map()
    H, W = pid.shape
    sets = load_default_map()
    adjcsv = load_adjacencies()
    terr = load_terrain()
    parent, cap, bar_prov, first_bar, order = load_titles()
    loc = load_loc()
    prov_bar = {p: b for b, p in bar_prov.items()}

    # 589(lake_weiding) 是铺满外海、散落全图的填充海域，也是许多渡口的 Through，不拿来走水路
    SEA = (sets["sea_zones"] - sets["impassable_seas"] - {589}) & defined
    RIVER = sets["river_provinces"] & defined
    BLOCK = sets["impassable_mountains"] | sets["lakes"] | sets["impassable_seas"]
    WATER = SEA | RIVER
    LAND = {p for p in prov_bar if p in defined and p not in BLOCK and p not in WATER}
    log(f"陆地省 {len(LAND)}  海域 {len(SEA)}  河道 {len(RIVER)}")

    stray = [(a, b) for (a, b), c in pairs.items() if c < MIN_CONTACT and a > 0 and b > 0]
    pairs = {k for k, c in pairs.items() if c >= MIN_CONTACT}
    nb = collections.defaultdict(set)
    for a, b in pairs:
        if a > 0 and b > 0:
            nb[a].add(b)
            nb[b].add(a)

    def dist(a, b):
        (x1, y1), (x2, y2) = cent[a], cent[b]
        return math.hypot(x1 - x2, y1 - y2)

    def tc(p):
        return TERRAIN_COST.get(terr.get(p, "plains"), 1.3)

    ll = [dist(a, b) for a, b in pairs if a in LAND and b in LAND]
    MED = float(np.median(ll))
    log(f"相邻陆地省心距中位数 {MED:.1f}px")

    # 陆路图：像素相邻 + adjacencies.csv(海峡/大河) + 经单个河道省过河
    land_adj = collections.defaultdict(list)
    legal_pairs = set()          # 允许出现在道路里的相邻对（无序）

    def add_land(a, b, w, via=None):
        land_adj[a].append((b, w, via))
        land_adj[b].append((a, w, via))

    for a, b in pairs:
        if a in LAND and b in LAND:
            add_land(a, b, dist(a, b) * (tc(a) + tc(b)) / 2)
        if a > 0 and b > 0:
            legal_pairs.add((min(a, b), max(a, b)))
    strait_n = 0
    for a, b, typ, thr in adjcsv:
        if a in LAND and b in LAND and typ in ("sea", "river_large") and dist(a, b) <= CSV_MAXDIST * MED:
            pen = STRAIT_PENALTY * MED if typ == "sea" else RIVER_CROSS_PENALTY * MED
            add_land(a, b, dist(a, b) * (tc(a) + tc(b)) / 2 + pen)
            legal_pairs.add((min(a, b), max(a, b)))
            strait_n += 1
    def line_hits(a, b, r):
        """两省心连线是否真的穿过河道省 r（排除同岸两省借河道相连）"""
        (x1, y1), (x2, y2) = cent[a], cent[b]
        for k in range(1, 40):
            t = k / 40
            x, y = int(x1 + (x2 - x1) * t), int(y1 + (y2 - y1) * t)
            if 0 <= y < H and 0 <= x < W and pid[y, x] == r:
                return True
        return False

    cross_n = 0
    for r in RIVER:
        banks = [p for p in nb[r] if p in LAND]
        for i, a in enumerate(banks):
            for b in banks[i + 1:]:
                if b in nb[a]:
                    continue
                d = dist(a, b)
                if d <= RIVER_CROSS_MAXDIST * MED and line_hits(a, b, r):
                    add_land(a, b, d * (tc(a) + tc(b)) / 2 + RIVER_CROSS_PENALTY * MED, via=r)
                    cross_n += 1
    log(f"渡口/海峡边 {strait_n}，经河道省过河边 {cross_n}")

    # 头衔
    def zh(t):
        return loc.get(t) or t

    def cap_prov(t):
        while t and not t.startswith("c_"):
            t = cap.get(t)
        return bar_prov.get(first_bar.get(t)) if t else None

    def county_of(p):
        b = prov_bar.get(p)
        return parent.get(b) if b else None

    def up(p, lvl):
        t = prov_bar.get(p)
        while t and not t.startswith(lvl):
            t = parent.get(t)
        return t

    def pname(p):
        if p in prov_bar:
            c = county_of(p)
            bn, cn = zh(prov_bar[p]), zh(c)
            return cn if (bn == cn or bn.startswith("b_")) else f"{cn}·{bn}"
        if p in RIVER:
            return "河道"
        if p in SEA:
            return "海域"
        return "?"

    counties = [t for t in order if t.startswith("c_")]
    duchies = [d for d in order if d.startswith("d_") and any(parent.get(c) == d for c in counties)]
    kingdoms = [k for k in order if k.startswith("k_") and any(parent.get(d) == k for d in duchies)]
    # 集市首府：各开局日期按 history 的 de_jure_liege 推出法理郡，郡治所在县仍属本郡才算
    dates = load_bookmark_dates()
    dj_hist = load_dejure_history()

    def market_caps(date):
        members = collections.defaultdict(set)
        for c in counties:
            lg = parent.get(c)
            for dt, v in sorted(dj_hist.get(c, [])):
                if dt <= date:
                    lg = None if v in ("0", None) else v
            if lg:
                members[lg].add(c)
        out = set()
        for d, cs in members.items():
            cc = cap.get(d)
            if cc in cs:
                p = bar_prov.get(first_bar.get(cc))
                if p in LAND:
                    out.add(p)
        return out

    per_date = {dt: market_caps(dt) for dt in dates}
    MARKET = set.intersection(*per_date.values())
    log(f"开局日期 {len(dates)} 个；各剧本集市数 {min(len(v) for v in per_date.values())}~{max(len(v) for v in per_date.values())}，所有剧本共有 {len(MARKET)} 个")

    dcap_all = {d: cap_prov(d) for d in duchies}
    dcap = {d: p for d, p in dcap_all.items() if p in MARKET}
    unstable = [d for d in duchies if d not in dcap]
    kcap = {}
    for k in kingdoms:
        p = cap_prov(k)
        if p not in MARKET:                       # 州治不是集市首府时，改用州治所在郡的郡治
            p = dcap.get(up(p, "d_")) if p else None
        if p in MARKET:
            kcap[k] = p
    log(f"实有郡 {len(duchies)}，郡治在所有剧本都是集市首府的 {len(dcap)}；实有州 {len(kingdoms)}，可接干道 {len(kcap)}")

    # 单源最短路缓存
    sp_cache = {}

    def land_path(a, b):
        if a not in sp_cache:
            sp_cache[a] = dijkstra(land_adj, {a: 0.0})
        d, prev = sp_cache[a]
        if b not in d:
            return None, None
        return erase_loops(unroll(prev, b)), d[b]

    def nearest_market(p, avoid=()):
        """离 p 最近、且不在 avoid（路线已经过的省）里的集市首府，让延伸往外走而不是折回"""
        if p not in sp_cache:
            sp_cache[p] = dijkstra(land_adj, {p: 0.0})
        d, _ = sp_cache[p]
        return min((c, q) for q, c in d.items() if q in MARKET and q not in avoid)[1]

    def split_at_markets(s, maxlen):
        """在沿途集市首府处切段；相邻两个切点之间超长也只能整段保留"""
        cut = [i for i, p in enumerate(s) if p in MARKET and 0 < i < len(s) - 1]
        bounds, start, last = [], 0, 0
        for i in cut + [len(s) - 1]:
            if i - start + 1 > maxlen and last > start:
                bounds.append((start, last))
                start = last
            last = i
        bounds.append((start, len(s) - 1))
        return [s[i:j + 1] for i, j in bounds]

    # ------------------------------------------------ 史实道路
    county_by = collections.defaultdict(list)
    for c in counties:
        county_by[zh(c)].append(c)

    def resolve(w):
        dn, cn = w.split("/")
        cands = [c for c in county_by.get(cn, []) if (parent.get(c) == dn or zh(parent.get(c)) == dn)]
        if len(cands) != 1:
            raise SystemExit(f"史实道路途经点无法唯一定位：{w} -> {cands}")
        p = bar_prov.get(first_bar.get(cands[0]))
        if p not in LAND:
            raise SystemExit(f"史实道路途经点不是可通行陆地：{w}")
        return p

    roads = []   # dict(key, kind, tier, sid, provs, label)
    for rkey, rname, wps in HIST_ROUTES:
        pts = [resolve(w) for w in wps]
        legs = []
        for a, b in zip(pts, pts[1:]):
            seq, c = land_path(a, b)
            if seq is None:
                raise SystemExit(f"{rname}: {pname(a)} 到 {pname(b)} 不连通")
            legs.append(seq)
        full = legs[0] + [p for leg in legs[1:] for p in leg[1:]]
        # 首尾不是集市首府的，就近接到最近的集市首府
        if full[0] not in MARKET:
            full = land_path(nearest_market(full[0]), full[0])[0] + full[1:]
        if full[-1] not in MARKET:
            full = full + land_path(full[-1], nearest_market(full[-1]))[0][1:]
        # 先在集市处切段再逐段去环，免得"进去再原路出来"的郡治被去环剪掉
        segs = [erase_loops(s) for s in split_at_markets(full, HIST_SEG_MAX)]
        segs = [s for s in segs if len(s) >= 2 and s[0] != s[-1]]
        for i, s in enumerate(segs, 1):
            roads.append(dict(key=f"hd_hist_{rkey}_{i:02d}_road", kind="hist", tier=1, sid=0, provs=s,
                              label=f"{rname} 第{i}段：{pname(s[0])} → {pname(s[-1])}"))
    hist_seqs = [r["provs"] for r in roads]
    log(f"史实道路 {len(HIST_ROUTES)} 条，切成 {len(roads)} 段")

    # 史实道路先入路网图（端点之间按段代价）
    road_adj = {}

    def seq_cost(seq):
        c = 0.0
        for a, b in zip(seq, seq[1:]):
            c += dist(a, b) * (tc(a) + tc(b)) / 2 if (a in LAND and b in LAND) else dist(a, b)
        return c

    # 把史实道路每段拆到其经过的治所节点上，便于剪枝判断
    def add_seq_to_graph(seq):
        nodes = [i for i, p in enumerate(seq) if p in node_set or i in (0, len(seq) - 1)]
        for i, j in zip(nodes, nodes[1:]):
            add_road_edge(road_adj, seq[i], seq[j], seq_cost(seq[i:j + 1]))

    node_set = set(dcap.values()) | set(kcap.values())
    for s in hist_seqs:
        add_seq_to_graph(s)

    # ------------------------------------------------ 郡邻接
    def title_adj(level, members_cap):
        e = set()
        for a in LAND:
            ta = up(a, level)
            if ta not in members_cap:
                continue
            for b, _, _ in land_adj[a]:
                tb = up(b, level)
                if tb and tb != ta and tb in members_cap:
                    e.add(tuple(sorted((ta, tb))))
        return e

    duchy_edges = title_adj("d_", dcap)
    kingdom_edges = title_adj("k_", kcap)
    log(f"郡邻接 {len(duchy_edges)} 对，州邻接 {len(kingdom_edges)} 对")

    def gen(edges, caps, t, kind, keyfn, labelfn, tier=0):
        cands = []
        for ta, tb in edges:
            a, b = caps[ta], caps[tb]
            if a == b:
                continue
            seq, c = land_path(a, b)
            if seq is None:
                continue
            geo = [p for p in seq if p not in RIVER]
            ratio = sum(dist(x, y) for x, y in zip(geo, geo[1:])) / max(1.0, dist(a, b))
            cands.append((ratio > DETOUR_RATIO, c, ta, tb, seq))
        cands.sort(key=lambda x: (x[0], x[1]))   # 大绕路的放到最后，路网先成形
        out, pruned = [], 0
        for detour, c, ta, tb, seq in cands:
            a, b = seq[0], seq[-1]
            if spanner_ok(road_adj, a, b, c, DETOUR_SPANNER if detour else t):
                pruned += 1
                continue
            add_seq_to_graph(seq)
            out.append(dict(key=keyfn(ta, tb), kind=kind, tier=tier, sid=0, provs=seq, label=labelfn(ta, tb)))
        return out, pruned, len(cands)

    def short(t):
        return t.split("_", 1)[1].lower()

    # 州治干道：沿"相邻郡治"图找州治之间的最短链，每一跳是两郡治间的陆路，
    # 再把相邻几跳合并成不超过 TRUNK_SEG_MAX 省的一段，保证每段两端都是集市首府
    mk_adj, leg_of = collections.defaultdict(list), {}
    for ta, tb in duchy_edges:
        a, b = dcap[ta], dcap[tb]
        seq, c = land_path(a, b)
        if seq is None:
            continue
        geo = [p for p in seq if p not in RIVER]
        if sum(dist(x, y) for x, y in zip(geo, geo[1:])) > DETOUR_RATIO * max(1.0, dist(a, b)):
            continue                              # 被山水逼着大绕路的一跳不给干道用
        mk_adj[a].append((b, c, None))
        mk_adj[b].append((a, c, None))
        leg_of[(a, b)] = seq
        leg_of[(b, a)] = seq[::-1]
    tcands = []
    for ka, kb in kingdom_edges:
        a, b = kcap[ka], kcap[kb]
        if a == b:
            continue
        d, prev = dijkstra(mk_adj, {a: 0.0}, targets=[b])
        if b not in d:
            continue
        hops = [x for x in unroll(prev, b)]
        tcands.append((d[b], ka, kb, hops))
    tcands.sort()
    trunk, tp = [], 0
    for c, ka, kb, hops in tcands:
        if spanner_ok(road_adj, hops[0], hops[-1], c, SPANNER_TRUNK):
            tp += 1
            continue
        legs = [leg_of[(x, y)] for x, y in zip(hops, hops[1:])]
        segs, cur = [], None
        for leg in legs:
            if cur is None:
                cur = list(leg)
            elif len(cur) + len(leg) - 1 <= TRUNK_SEG_MAX:
                cur += leg[1:]
            else:
                segs.append(cur)
                cur = list(leg)
        segs.append(cur)
        segs = [erase_loops(s) for s in segs]
        segs = [s for s in segs if len(s) >= 2 and s[0] != s[-1]]
        base = f"hd_trunk_{short(ka)}_to_{short(kb)}"
        lab0 = f"州治干道：{zh(ka)}（{pname(hops[0])}）→ {zh(kb)}（{pname(hops[-1])}）"
        for n, s in enumerate(segs, 1):
            add_seq_to_graph(s)
            key = f"{base}_road" if len(segs) == 1 else f"{base}_{n:02d}_road"
            lab = lab0 if len(segs) == 1 else f"{lab0} 第{n}段：{pname(s[0])} → {pname(s[-1])}"
            trunk.append(dict(key=key, kind="trunk", tier=0, sid=0, provs=s, label=lab))
    tc_n = len(tcands)
    log(f"州治干道 候选 {tc_n}，修 {tc_n - tp}，剪 {tp}，切成 {len(trunk)} 段")
    duchy, dp, dc_n = gen(duchy_edges, dcap, SPANNER_LAND, "duchy",
                          lambda a, b: f"{short(a)}_to_{short(b)}_road",
                          lambda a, b: f"郡治：{zh(a)}（{pname(dcap[a])}）→ {zh(b)}（{pname(dcap[b])}）")
    log(f"郡治网 候选 {dc_n}，修 {len(duchy)}，剪 {dp}")

    # 被史实道路完全包含的普通路去掉
    def not_covered(r, pool):
        return not any(contains_run(s, r["provs"]) for s in pool)
    before = len(trunk) + len(duchy)
    trunk = [r for r in trunk if not_covered(r, hist_seqs)]
    duchy = [r for r in duchy if not_covered(r, hist_seqs + [x["provs"] for x in trunk])]
    log(f"与史实道路/干道完全重合而去掉 {before - len(trunk) - len(duchy)} 条")
    roads += trunk + duchy

    # 郡治连通性检查
    comp = {}
    for n0 in node_set:
        if n0 in comp:
            continue
        stack = [n0]
        comp[n0] = n0
        while stack:
            x = stack.pop()
            for y, _, _ in road_adj.get(x, ()):
                if y not in comp:
                    comp[y] = n0
                    stack.append(y)
    comps = collections.Counter(comp[n] for n in node_set)

    # ------------------------------------------------ 水路
    water_adj = collections.defaultdict(list)
    for a, b in pairs:
        if a in WATER and b in WATER:
            w = dist(a, b)
            water_adj[a].append((b, w, None))
            water_adj[b].append((a, w, None))
    # 港口只能是临水的集市首府（郡治）
    ports = {d: p for d, p in dcap.items() if any(x in WATER for x in nb[p])}
    log(f"港口 {len(ports)} 个（临水的郡治）")
    port_of = {p: d for d, p in ports.items()}
    sea_cands = {}
    for d, p in ports.items():
        src = {w: dist(p, w) for w in nb[p] if w in WATER}
        dd, prev = dijkstra(water_adj, src)
        found = []
        for d2, q in ports.items():
            if d2 == d:
                continue
            best = None
            for w in nb[q]:
                if w in dd:
                    c = dd[w] + dist(w, q)
                    if best is None or c < best[0]:
                        best = (c, w)
            if best:
                path = unroll(prev, best[1])
                if len(path) <= SEA_MAX_WATER_STEPS:
                    found.append((best[0], d2, [p] + path + [q]))
        found.sort(key=lambda x: x[0])
        for c, d2, seq in found[:SEA_K_NEAREST]:
            k = tuple(sorted((d, d2)))
            if k not in sea_cands or c < sea_cands[k][0]:
                sea_cands[k] = (c, seq if k[0] == d else seq[::-1])
    sea_road_adj = {}
    water_roads, wpruned = [], 0
    for (da, db), (c, seq) in sorted(sea_cands.items(), key=lambda kv: kv[1][0]):
        a, b = seq[0], seq[-1]
        if spanner_ok(sea_road_adj, a, b, c, SPANNER_SEA):
            wpruned += 1
            continue
        add_road_edge(sea_road_adj, a, b, c)
        mids = seq[1:-1]
        river_only = all(m in RIVER for m in mids)
        kind = "river" if river_only else "sea"
        key = f"{short(da)}_to_{short(db)}_{'river' if river_only else 'sea'}_road"
        lab = ("内河航线" if river_only else "海路") + f"：{zh(da)}（{pname(a)}）→ {zh(db)}（{pname(b)}）"
        water_roads.append(dict(key=key, kind=kind, tier=0, sid=1, provs=seq, label=lab))
    log(f"水路 候选 {len(sea_cands)}，修 {len(water_roads)}，剪 {wpruned}")

    # ------------------------------------------------ 校验
    errors = []
    keys = collections.Counter(r["key"] for r in roads + water_roads)
    for k, n in keys.items():
        if n > 1:
            errors.append(f"重复键 {k}")
        if not re.match(r"^[a-z0-9_]+$", k):
            errors.append(f"键含非法字符 {k}")
    for r in roads + water_roads:
        s = r["provs"]
        if len(s) < 2:
            errors.append(f"{r['key']} 少于 2 个省")
        if len(set(s)) != len(s):
            errors.append(f"{r['key']} 省份重复出现")
        for p in s:
            if p not in defined:
                errors.append(f"{r['key']} 省 {p} 不在 definition.csv")
        if s[0] not in LAND or s[-1] not in LAND:
            errors.append(f"{r['key']} 端点不是陆地县")
        if s[0] not in MARKET or s[-1] not in MARKET:
            errors.append(f"{r['key']} 端点不是所有剧本共有的集市首府")
        for a, b in zip(s, s[1:]):
            if (min(a, b), max(a, b)) not in legal_pairs:
                errors.append(f"{r['key']} {a}-{b} 不相邻")
        if r["sid"] == 0:
            for p in s[1:-1]:
                if p not in LAND and p not in RIVER:
                    errors.append(f"{r['key']} 陆路经过非陆地 {p}")
            for i, p in enumerate(s):
                if p in RIVER and (i == 0 or i == len(s) - 1 or s[i - 1] in RIVER or s[i + 1] in RIVER):
                    errors.append(f"{r['key']} 河道省用法不对 {p}")
        else:
            for p in s[1:-1]:
                if p not in WATER:
                    errors.append(f"{r['key']} 水路经过非水域 {p}")
    if errors:
        log("校验失败：")
        for e in errors[:50]:
            log("  ", e)
        raise SystemExit(1)
    log("校验通过")

    # ------------------------------------------------ 写文件
    def block(r):
        lines = [f"{r['key']} = {{", f"\t# {r['label']}", f"\ttier = {r['tier']}"]
        if r["sid"]:
            lines.append(f"\tspline_asset_id = {r['sid']}")
        lines.append("\tprovinces = {")
        for p in r["provs"]:
            lines.append(f"\t\t{p} # {pname(p)}")
        lines += ["\t}", "}", ""]
        return "\n".join(lines)

    head = ("# 汉晋春秋路网，由 tools/hd_roads/gen_roads.py 生成，请勿手改；改动请改生成器后重跑。\n"
            "# 与原版同名，用来盖掉原版那套按原版省份 ID 写的路线。\n"
            "# 每对相邻省都需要 gfx/map/spline_network/spline_network.splnet 里有样条，路线变了要重新生成样条。\n\n")
    land_txt = head + "########## 史实道路（开局 1 级）##########\n\n" + "\n".join(block(r) for r in roads if r["kind"] == "hist")
    land_txt += "\n########## 州治干道 ##########\n\n" + "\n".join(block(r) for r in roads if r["kind"] == "trunk")
    land_txt += "\n########## 郡治网 ##########\n\n" + "\n".join(block(r) for r in roads if r["kind"] == "duchy")
    sea_txt = head + "########## 沿海海路 ##########\n\n" + "\n".join(block(r) for r in water_roads if r["kind"] == "sea")
    sea_txt += "\n########## 内河航线 ##########\n\n" + "\n".join(block(r) for r in water_roads if r["kind"] == "river")
    outs = ((OUT_LAND, land_txt), (OUT_SEA, sea_txt))
    if "--outdir" in sys.argv:
        od = sys.argv[sys.argv.index("--outdir") + 1]
        outs = tuple((os.path.join(od, os.path.basename(p)), t) for p, t in outs)
        dry = False
    if not dry:
        for path, txt in outs:
            with open(path, "w", encoding="utf-8-sig", newline="\n") as f:
                f.write(txt)
        log("已写入 road_types")

    # ------------------------------------------------ 报告与预览
    os.makedirs(DOC_DIR, exist_ok=True)
    allr = roads + water_roads
    kinds = collections.Counter(r["kind"] for r in allr)
    lens = collections.defaultdict(list)
    for r in allr:
        lens[r["kind"]].append(len(r["provs"]))
    covered = set(p for r in roads for p in r["provs"] if p in LAND)
    cov_c = set(county_of(p) for p in covered)
    pair_set = set()
    for r in allr:
        for a, b in zip(r["provs"], r["provs"][1:]):
            pair_set.add((min(a, b), max(a, b)))
    rep = ["# 路网生成报告", "",
           f"- 史实道路：{len(HIST_ROUTES)} 条，切成 {kinds['hist']} 段，开局 1 级",
           f"- 州治干道：{kinds['trunk']} 条（候选 {tc_n}，冗余剪掉 {tp}）",
           f"- 郡治网：{kinds['duchy']} 条（候选 {dc_n}，冗余剪掉 {dp}）",
           f"- 沿海海路：{kinds['sea']} 条；内河航线：{kinds['river']} 条（港口 {len(ports)} 个，候选 {len(sea_cands)}，剪掉 {wpruned}）",
           f"- 陆路覆盖陆地省 {len(covered)}/{len(LAND)}，覆盖县 {len(cov_c)}/{len(counties)}",
           f"- 需要样条的相邻省对：{len(pair_set)}",
           f"- 治所路网连通块：{len(comps)}（>1 说明有岛屿或被山隔断的郡）",
           "", "## 长度分布（省份数）", ""]
    for k in ("hist", "trunk", "duchy", "sea", "river"):
        if lens[k]:
            L = sorted(lens[k])
            rep.append(f"- {k}: 平均 {sum(L)/len(L):.1f}，中位 {L[len(L)//2]}，最长 {L[-1]}")
    rep += ["", "## 最长的 15 条陆路", ""]
    for r in sorted(roads, key=lambda r: -len(r["provs"]))[:15]:
        rep.append(f"- {len(r['provs'])} 省 `{r['key']}` {r['label']}")
    if unstable:
        rep += ["", "## 不作道路端点的郡（某些剧本里郡治不在本郡或本郡无县，开局没有集市）", ""]
        rep.append("、".join(f"{zh(d)}（{d}）" for d in unstable))
    far_stray = [(a, b) for a, b in stray if a in LAND and b in LAND and dist(a, b) > 5 * MED]
    if far_stray:
        rep += ["", "## 地图杂点：两个相距很远的省因个别像素而相邻（游戏里也会当作相邻，建议修图）", ""]
        for a, b in far_stray:
            rep.append(f"- {a}（{pname(a)}）↔ {b}（{pname(b)}），省心相距 {dist(a, b):.0f}px")
    small = [n for n, c in comps.items() if c < 6]
    if small:
        rep += ["", "## 与主路网不连通的小块（陆路）", ""]
        for n0 in small:
            mem = [x for x in node_set if comp[x] == n0]
            rep.append("- " + "、".join(pname(x) for x in mem))
    with open(os.path.join(DOC_DIR, "生成报告.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(rep) + "\n")
    log("\n".join(rep))

    # 预览图
    S = 4
    small_pid = pid[::S, ::S]
    bg = np.zeros(small_pid.shape + (3,), dtype=np.uint8)
    bg[:] = (40, 40, 40)
    lut = np.zeros(int(pid.max()) + 1, dtype=np.uint8)
    for p in LAND:
        lut[p] = 1
    for p in SEA:
        lut[p] = 2
    for p in RIVER:
        lut[p] = 3
    for p in sets["lakes"]:
        if p < len(lut):
            lut[p] = 3
    cls = lut[np.clip(small_pid, 0, None)]
    bg[cls == 1] = (222, 214, 196)
    bg[cls == 2] = (150, 180, 210)
    bg[cls == 3] = (110, 160, 220)
    img = Image.fromarray(bg)
    dr = ImageDraw.Draw(img)
    style = {"duchy": ((150, 100, 50), 1), "trunk": ((230, 140, 20), 2), "hist": ((200, 20, 20), 3),
             "sea": ((20, 60, 160), 1), "river": ((0, 140, 160), 2)}
    for k in ("sea", "river", "duchy", "trunk", "hist"):
        col, wd = style[k]
        for r in allr:
            if r["kind"] != k:
                continue
            pts = [(cent[p][0] / S, cent[p][1] / S) for p in r["provs"]]
            dr.line(pts, fill=col, width=wd)
    for p in node_set:
        x, y = cent[p][0] / S, cent[p][1] / S
        dr.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(0, 0, 0))
    img.save(os.path.join(DOC_DIR, "预览_全图.png"))
    # 中原放大图
    hp = [p for s in hist_seqs for p in s]
    hx = [cent[p][0] / S for p in hp]
    hy = [cent[p][1] / S for p in hp]
    box = (int(max(0, min(hx) - 40)), int(max(0, min(hy) - 40)), int(min(W / S, max(hx) + 40)), int(min(H / S, max(hy) + 40)))
    img.crop(box).resize(((box[2] - box[0]) * 2, (box[3] - box[1]) * 2), Image.NEAREST).save(os.path.join(DOC_DIR, "预览_中原.png"))
    log("预览图已写入 docs/路网/")


if __name__ == "__main__":
    main()
