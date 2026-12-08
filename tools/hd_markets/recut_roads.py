# -*- coding: utf-8 -*-
"""汉晋春秋 · 按大市场重切路网

1.21 规定每条路首尾两省都必须是「市场首府」。市场从「一郡一个」合并成 tools/hd_markets/markets.txt 的
大市场后，市场首府只剩几十个，原来以 310 个郡治为端点的道路大多不再合法。本脚本沿现有道路已经走过的
「相邻省对」把路重新拼接、切段成「市场首府 → 市场首府」，不新增任何省对，所以
gfx/map/spline_network/spline_network.splnet 不用重新生成。

源文件快照：
  第一次运行时把 common/roads/road_types/00_base_roads.txt、02_sea_roads.txt（gen_roads.py 的产出）
  以及两个丝路道路名单文件原样复制到 tools/hd_markets/roads_src/，以后每次都从快照重切，
  分区表改了可以反复重跑，不会越切越少。
  ※ 以后若重跑了 tools/hd_roads/gen_roads.py，要先删掉 tools/hd_markets/roads_src/ 再跑本脚本。

产出：
  common/roads/road_types/00_base_roads.txt、02_sea_roads.txt（覆盖写）
  common/roads/road_modifiers/00_road_modifiers.txt 里丝路两组的 type 名单
  common/scripted_effects/10_dlc_tgp_silk_road_scripted_effects.txt 里 tgp_silk_road_refresh_road_modifiers_effect（起止标记之间）
  docs/市场分区/道路重切报告.md
用法：python tools/hd_markets/recut_roads.py [--dry]
  --dry 只出报告，不写游戏文件（快照照建）。
"""
import collections
import heapq
import os
import re
import shutil
import sys
import time

sys.dont_write_bytecode = True      # 不在 tools/ 下留 __pycache__
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "hd_roads"))


def _import_gen_markets():
    """gen_markets.py 可能正被别的代理改写，碰上临时语法错误就等一会儿再试"""
    for i in range(12):
        try:
            import gen_markets  # noqa
            return gen_markets
        except (SyntaxError, IndentationError, ImportError, NameError) as e:
            print(f"import gen_markets 失败（{e}），30 秒后重试……", flush=True)
            sys.modules.pop("gen_markets", None)
            time.sleep(30)
    raise SystemExit("import gen_markets 连续失败")


GM = _import_gen_markets()
import gen_roads as G  # noqa: E402
import check_splnet as CS  # noqa: E402

MOD = G.MOD
SRC_DIR = os.path.join(HERE, "roads_src")
ROAD_DIR = os.path.join(MOD, "common/roads/road_types")
LAND_FN, SEA_FN = "00_base_roads.txt", "02_sea_roads.txt"
RMOD_PATH = os.path.join(MOD, "common/roads/road_modifiers/00_road_modifiers.txt")
EFF_PATH = os.path.join(MOD, "common/scripted_effects/10_dlc_tgp_silk_road_scripted_effects.txt")
SPLNET = os.path.join(MOD, "gfx/map/spline_network/spline_network.splnet")
REPORT = os.path.join(MOD, "docs/市场分区/道路重切报告.md")

GEN_ROADS_MARK = "由 tools/hd_roads/gen_roads.py 生成"
SELF_MARK = "由 tools/hd_markets/recut_roads.py"
# 同一对首府之间多出来的走法，除「含独有 tier-1 边」外，是否也按「经过其它保留路段都不经过的省」保留。
# 用户本意是「沿用现有路线」，只按 tier-1 规则去重会丢约 23% 的道路覆盖省，所以默认 True：
# 多留一批近似平行的路，换回绝大部分覆盖。改 False 则只按 tier-1 规则保留，详见报告。
KEEP_NEW_PROVINCE_ALTS = True
# 新路段进丝路主线/支线名单的门槛：至少这么大比例的边来自原主线/支线名单里的源道路。
# 原来用「一半以上」，冯翊、河东那几条只借了一段崤函道也被算进支线·东段；提高到 80%，只让真正沿丝路走的路进名单。
SILK_SHARE = 0.8
SEA_K_NEAREST = 4          # 每个港口连最近的几个港口
SEA_MAX_LEN = 40           # 一条水路最多多少个省（含两端港口）
EFF_BEGIN = "# ==== 以下由 tools/hd_markets/recut_roads.py 自动重写（丝路道路名单），勿手改 ===="
EFF_END = "# ==== 以上由 tools/hd_markets/recut_roads.py 自动重写 ===="
MODCHECK_HEAD = "# ── 本体完整性自检标记（hd_modcheck"

errors_fatal = []


def log(*a):
    print(*a, flush=True)


# ================================================================ 文件读写
def read_text(path):
    raw = open(path, "rb").read()
    bom = raw.startswith(b"\xef\xbb\xbf")
    txt = raw.decode("utf-8-sig")
    crlf = "\r\n" in txt
    return txt.replace("\r\n", "\n"), bom, crlf


def write_text(path, txt, bom=True, crlf=False):
    if crlf:
        txt = txt.replace("\n", "\r\n")
    data = txt.encode("utf-8")
    if bom:
        data = b"\xef\xbb\xbf" + data
    with open(path, "wb") as f:
        f.write(data)


def split_modcheck(txt):
    """hd_modcheck 埋在文件末尾的自检标记块：拆出来原样搬回"""
    i = txt.find(MODCHECK_HEAD)
    if i < 0:
        return txt, ""
    j = txt.rfind("\n", 0, i) + 1
    return txt[:j], txt[j:]


# ================================================================ 快照
def ensure_snapshot():
    os.makedirs(SRC_DIR, exist_ok=True)
    for fn in (LAND_FN, SEA_FN):
        snap = os.path.join(SRC_DIR, fn)
        live = os.path.join(ROAD_DIR, fn)
        if os.path.exists(snap):
            head = read_text(snap)[0][:400]
            if GEN_ROADS_MARK not in head:
                raise SystemExit(f"快照 {snap} 的文件头不是 gen_roads.py 的产出，请删掉快照目录后再确认源文件")
            continue
        head = read_text(live)[0][:400]
        if SELF_MARK in head:
            raise SystemExit(f"{live} 已经是本脚本的产出，但快照 {snap} 不存在：无法重切。"
                             "请先重跑 tools/hd_roads/gen_roads.py（或从 git 取回 gen_roads 的版本）再运行本脚本。")
        if GEN_ROADS_MARK not in head:
            raise SystemExit(f"{live} 文件头不是 gen_roads.py 的产出，不敢拿来当快照")
        shutil.copyfile(live, snap)
        log(f"已建快照 {os.path.relpath(snap, MOD)}")
    for live in (RMOD_PATH, EFF_PATH):
        snap = os.path.join(SRC_DIR, os.path.basename(live))
        if os.path.exists(snap):
            continue
        txt = read_text(live)[0]
        if EFF_BEGIN in txt or "recut_roads.py 自动重写" in txt:
            raise SystemExit(f"{live} 已被本脚本改写过，但快照 {snap} 不存在，读不出原丝路名单")
        shutil.copyfile(live, snap)
        log(f"已建快照 {os.path.relpath(snap, MOD)}")


# ================================================================ 解析源道路
BLOCK_RX = re.compile(r"^([a-z0-9_]+) = \{\n(.*?)^\}", re.S | re.M)
SEC_RX = re.compile(r"^#{6,}\s*(.*?)\s*#{6,}\s*$", re.M)


def parse_roads(path, pname):
    txt = read_text(path)[0]
    secs = [(m.start(), m.group(1)) for m in SEC_RX.finditer(txt)]
    roads = []
    for m in BLOCK_RX.finditer(txt):
        body = m.group(2)
        sec = ""
        for pos, name in secs:
            if pos < m.start():
                sec = name
        labels = re.findall(r"^\t# (.*)$", body, re.M)
        tier = int(re.search(r"^\ttier = (\d+)", body, re.M).group(1))
        sm = re.search(r"^\tspline_asset_id = (\d+)", body, re.M)
        pm = re.search(r"^\tprovinces = \{\n(.*?)^\t\}", body, re.S | re.M)
        provs = []
        for pl in pm.group(1).splitlines():
            mm = re.match(r"^\s*(\d+)(?:\s*#\s*(.*))?$", pl)
            if not mm:
                continue
            p = int(mm.group(1))
            provs.append(p)
            if mm.group(2) and p not in pname:
                pname[p] = mm.group(2).strip()
        roads.append(dict(key=m.group(1), label=labels[0] if labels else "", tier=tier,
                          sid=int(sm.group(1)) if sm else 0, provs=provs, sec=sec))
    return roads


def ekey(a, b):
    return (a, b) if a < b else (b, a)


def route_name(r):
    """史实道路源路的路名（去掉括注），非史实道路返回 None"""
    if not r["key"].startswith("hd_hist_"):
        return None
    m = re.match(r"^(.*?)\s*第\d+段：", r["label"])
    n = m.group(1) if m else r["label"]
    return re.sub(r"（[^）]*）", "", n).strip()


# ================================================================ 图搜索
def dijkstra_k(adj, start, K, banned, interior_ok=None, max_len=None):
    """从 start 出发找 K 里的省（不含 start）。代价：跳数优先，同跳数多走 tier-1 边。
    banned 里的省不进；interior_ok(p) 为假的省只能当终点（是 K 时）不能穿过。
    返回 {k: (cost, path)}，path 从 start 到 k。"""
    best = {start: (0, (start,))}
    pq = [(0, (start,))]
    done = set()
    found = {}
    while pq:
        c, path = heapq.heappop(pq)
        n = path[-1]
        if n in done:
            continue
        done.add(n)
        if n != start and n in K:
            found[n] = (c, list(path))
            continue                      # 到首府即止，不穿过
        if n != start and interior_ok is not None and not interior_ok(n):
            continue
        if max_len is not None and len(path) >= max_len:
            continue
        for m, w in adj.get(n, ()):
            if m in done or m in banned:
                continue
            nc = c + w
            np_ = path + (m,)
            if m not in best or (nc, np_) < best[m]:
                best[m] = (nc, np_)
                heapq.heappush(pq, (nc, np_))
    return found


def nearest(found):
    if not found:
        return None
    k = min(found, key=lambda q: (found[q][0], q))
    return found[k][1]


# ================================================================ 主流程
def main():
    dry = "--dry" in sys.argv
    table = GM.TABLE
    report_path = REPORT
    if "--markets" in sys.argv:
        # 试算：用别的分区表，只出报告（写在该分区表旁边），不写游戏文件
        table = os.path.abspath(sys.argv[sys.argv.index("--markets") + 1])
        dry = True
        report_path = table + ".道路重切报告.md"
    ensure_snapshot()

    # ---------------- 市场与首府
    markets, exceptions, fmt_errors = GM.load_market_table(table)
    if fmt_errors:
        raise SystemExit("分区表格式错误：\n" + "\n".join(fmt_errors))
    world = GM.World()
    zh = world.zh
    c_m = GM.assign_counties(world, markets, exceptions)
    mk_by = {mk["name"]: mk for mk in markets}
    m_index = {mk["name"]: i for i, mk in enumerate(markets)}
    cap_prov, cap_county = {}, {}
    for mk in markets:
        d = mk["cap"]
        c = world.cap.get(d)
        fb = world.first_bar.get(c) if c else None
        p = world.bar_prov.get(fb) if fb else None
        if p is None:
            raise SystemExit(f"市场 {mk['name']}：首府郡 {d} 推不出首府省")
        if p not in world.LAND:
            raise SystemExit(f"市场 {mk['name']}：首府省 {p} 不是可通行陆地")
        cap_prov[mk["name"]], cap_county[mk["name"]] = p, c
    K = set(cap_prov.values())
    if len(K) != len(markets):
        raise SystemExit("有两个市场的首府省相同")
    prov_m = {p: n for n, p in cap_prov.items()}
    for mk in markets:
        if not re.match(r"^d_[a-z0-9_]+$", mk["cap"].lower()):
            raise SystemExit(f"首府郡键含非法字符：{mk['cap']}")
    log(f"市场 {len(markets)} 个，市场首府省 {len(K)} 个")
    WATER = world.SEA | world.RIVER

    def mlabel(p):
        n = prov_m[p]
        return f"{n}（{zh(cap_county[n])}）"

    def mshort(p):
        return mk_by[prov_m[p]]["cap"][2:].lower()

    # ---------------- 源道路
    pname = {}
    land_src = parse_roads(os.path.join(SRC_DIR, LAND_FN), pname)
    sea_src = parse_roads(os.path.join(SRC_DIR, SEA_FN), pname)
    src_by = {r["key"]: r for r in land_src + sea_src}
    log(f"源陆路 {len(land_src)} 条（tier-1 {sum(r['tier'] >= 1 for r in land_src)}），源水路 {len(sea_src)} 条")

    # ================================================================ 陆路
    E = {}            # 边 -> {"src": set, "tier": int}
    for r in land_src:
        for a, b in zip(r["provs"], r["provs"][1:]):
            e = E.setdefault(ekey(a, b), {"src": set(), "tier": 0})
            e["src"].add(r["key"])
            e["tier"] = max(e["tier"], r["tier"])
    adj = collections.defaultdict(list)
    for (a, b), e in E.items():
        w = 1000 - (1 if e["tier"] >= 1 else 0)
        adj[a].append((b, w))
        adj[b].append((a, w))
    for n in adj:
        adj[n].sort()
    land_nodes = set(adj)
    K_off = sorted((p for p in K if p not in land_nodes), key=lambda p: m_index[prov_m[p]])
    log(f"不在现有陆路上的市场首府 {len(K_off)} 个")

    cache = {}

    def find(start, banned):
        key = (start, frozenset(banned))
        if key not in cache:
            cache[key] = nearest(dijkstra_k(adj, start, K, banned))
        return cache[key]

    # 史实道路、州治干道原本是一整条路在沿途郡治处切开的（键尾 _01 _02 …），先按原顺序拼回整条再重切，
    # 免得旧郡治处的断点让史实走向被就近首府拆散
    units = []             # (键列表, 省份序列)
    chains = collections.OrderedDict()
    for r in land_src:
        m = re.match(r"^(hd_(?:hist|trunk)_.+)_(\d\d)_road$", r["key"])
        if m:
            chains.setdefault(m.group(1), []).append((int(m.group(2)), r))
        else:
            units.append(([r["key"]], list(r["provs"])))
    for base, lst in chains.items():
        lst.sort(key=lambda x: x[0])
        cur_k, cur = None, None
        for _, r in lst:
            if cur is not None and cur[-1] == r["provs"][0]:
                cur += r["provs"][1:]
                cur_k.append(r["key"])
            else:
                if cur is not None:
                    units.append((cur_k, cur))
                cur_k, cur = [r["key"]], list(r["provs"])
        units.append((cur_k, cur))
    log(f"源陆路拼接后 {len(units)} 条")
    # 拼回整条后成了「进去再原路出来」折返的边（旧路为凑旧郡治端点而走的回头路）
    loop_edges = set()
    for ks, s in units:
        es = {ekey(a, b) for a, b in zip(s, s[1:])}
        t = G.erase_loops(s)
        loop_edges |= es - {ekey(a, b) for a, b in zip(t, t[1:])}
    old_ends = {r["provs"][0] for r in land_src + sea_src} | {r["provs"][-1] for r in land_src + sea_src}
    K_new = sorted((p for p in K if p not in old_ends), key=lambda p: m_index[prov_m[p]])

    trimmed = []           # (源道路键, 被剪掉的死胡同省份)

    def extend_tail(full, ks):
        """把序列尾端接到最近的市场首府（不走本路已有的省）。尾端是死胡同、不回头就到不了首府时，
        从尾往回找最靠后的、能另走他路到首府的省，从那里接出去，尾巴那一截剪掉。"""
        if full[-1] in K:
            return full
        rset = set(full)
        for idx in range(len(full) - 1, -1, -1):
            if full[idx] in K:
                trimmed.append((ks, full[idx + 1:]))
                return full[:idx + 1]
            p = find(full[idx], rset - {full[idx]})
            if p:
                if idx < len(full) - 1:
                    trimmed.append((ks, full[idx + 1:]))
                return full[:idx + 1] + p[1:]
        return None

    raw_segs = []          # (seq, 源道路键)
    dropped_src = []
    for ks, s in units:
        r = {"key": ks[0]}
        full = extend_tail(list(s)[::-1], ks)
        if full is not None:
            full = extend_tail(full[::-1], ks)
        if full is None:
            dropped_src.extend(ks)
            continue
        # 先在首府处切段再逐段去环，免得「进去再原路出来」的首府被去环剪掉
        cuts = [i for i, p in enumerate(full) if p in K]
        for i, j in zip(cuts, cuts[1:]):
            seg = G.erase_loops(full[i:j + 1])
            if len(seg) >= 2 and seg[0] != seg[-1]:
                raw_segs.append((seg, ks[0]))

    # 统一方向（市场表顺序靠前的在前），去重
    def orient(seg):
        a, b = prov_m[seg[0]], prov_m[seg[-1]]
        return tuple(seg) if m_index[a] < m_index[b] else tuple(seg[::-1])

    uniq = {}
    for seg, k in raw_segs:
        t = orient(seg)
        uniq.setdefault(t, set()).add(k)
    log(f"切出路段 {len(raw_segs)}，去重后 {len(uniq)}")

    def edges_of(seq):
        return [ekey(a, b) for a, b in zip(seq, seq[1:])]

    def h1(seq):
        return sum(1 for e in edges_of(seq) if E[e]["tier"] >= 1)

    by_pair = collections.defaultdict(list)
    for t in uniq:
        by_pair[(t[0], t[-1])].append(t)
    chosen = {}          # 对 -> [seq...]（按编号顺序）
    for pr in sorted(by_pair, key=lambda x: (m_index[prov_m[x[0]]], m_index[prov_m[x[1]]])):
        cs = by_pair[pr]
        best = min(cs, key=lambda s: (-h1(s), len(s), s))
        short = min(cs, key=lambda s: (len(s), -h1(s), s))
        chosen[pr] = [best] + ([short] if short != best else [])
    covered = set(e for lst in chosen.values() for s in lst for e in edges_of(s) if E[e]["tier"] >= 1)
    rest = [s for pr, cs in by_pair.items() for s in cs if s not in chosen[pr]]
    extra_n = 0
    while True:
        cand = []
        for s in rest:
            new = sum(1 for e in set(edges_of(s)) if E[e]["tier"] >= 1 and e not in covered)
            if new:
                cand.append((-new, -h1(s), len(s), s))
        if not cand:
            break
        cand.sort()
        s = cand[0][3]
        rest.remove(s)
        chosen[(s[0], s[-1])].append(s)
        covered.update(e for e in edges_of(s) if E[e]["tier"] >= 1)
        extra_n += 1
    # 只作参考（不进产出）：若再按「含其它保留路段都不经过的省」补留，能多留几条、多覆盖几省
    pc = set(p for lst in chosen.values() for s in lst for p in s)
    rest2 = list(rest)
    what_if = [0, 0]
    while True:
        cand = sorted((-len(set(s) - pc), len(s), s) for s in rest2 if set(s) - pc)
        if not cand:
            break
        s = cand[0][2]
        rest2.remove(s)
        if KEEP_NEW_PROVINCE_ALTS:
            chosen[(s[0], s[-1])].append(s)
        what_if[0] += 1
        what_if[1] += len(set(s) - pc)
        pc |= set(s)

    land_new = []
    for pr in sorted(chosen, key=lambda x: (m_index[prov_m[x[0]]], m_index[prov_m[x[1]]])):
        a, b = pr
        for n, s in enumerate(chosen[pr], 1):
            es = edges_of(s)
            n1 = h1(s)
            tier = 1 if n1 * 2 > len(es) else 0
            rc = collections.Counter()
            for e in es:
                for rn in sorted({route_name(src_by[k]) for k in E[e]["src"]} - {None}):
                    rc[rn] += 1
            names = sorted(rc, key=lambda x: (-rc[x], x))
            if names:
                names = [x for x in names if rc[x] >= 2] or names[:1]
            lab = f"{mlabel(a)} → {mlabel(b)}"
            if names:
                lab += "，沿" + "、".join(names)
            key = f"hd_mk_{mshort(a)}_to_{mshort(b)}_{n:02d}_road"
            land_new.append(dict(key=key, tier=tier, sid=0, provs=list(s), label=lab, h1=n1))
    log(f"新陆路 {len(land_new)} 条（多走法补充保留 {extra_n} 条），tier-1 {sum(r['tier'] for r in land_new)}")

    # ================================================================ 水路
    WE = set()
    for r in sea_src:
        for a, b in zip(r["provs"], r["provs"][1:]):
            WE.add(ekey(a, b))
    wadj = collections.defaultdict(list)
    for a, b in sorted(WE):
        wadj[a].append((b, 1))
        wadj[b].append((a, 1))
    for n in wadj:
        wadj[n].sort()
    src_ends = set()
    for r in sea_src:
        src_ends.add(r["provs"][0])
        src_ends.add(r["provs"][-1])
    ports = sorted((p for p in K if p in src_ends), key=lambda p: m_index[prov_m[p]])
    PORTS = set(ports)
    log(f"港口（市场首府且是源水路端点）{len(ports)} 个")

    sea_cands = {}       # 对 -> (seq, kind_src_label)
    kept_direct = []
    for r in sea_src:
        s = r["provs"]
        if s[0] in K and s[-1] in K:
            t = orient(s)
            if (t[0], t[-1]) not in sea_cands:
                sea_cands[(t[0], t[-1])] = t
                kept_direct.append(r["key"])
    direct_pairs = set(sea_cands)
    paths = {}
    for p in ports:
        found = dijkstra_k(wadj, p, PORTS, set(), interior_ok=lambda x: x in WATER, max_len=SEA_MAX_LEN)
        found = {q: v for q, v in found.items() if len(v[1]) <= SEA_MAX_LEN}
        paths[p] = found
        near = sorted(found, key=lambda q: (found[q][0], mk_by[prov_m[q]]["cap"]))[:SEA_K_NEAREST]
        for q in near:
            a, b = (p, q) if m_index[prov_m[p]] < m_index[prov_m[q]] else (q, p)
            if (a, b) in sea_cands:
                continue
            sea_cands[(a, b)] = None
    for (a, b) in list(sea_cands):
        if sea_cands[(a, b)] is None:
            sea_cands[(a, b)] = tuple(paths[a][b][1])
    seqs = sorted(set(sea_cands.values()), key=lambda s: (m_index[prov_m[s[0]]], m_index[prov_m[s[-1]]], len(s), s))
    seqs = [s for s in seqs if not any(o != s and G.contains_run(list(o), list(s)) for o in seqs)]
    water_new = []
    cnt = collections.Counter()
    for s in seqs:
        a, b = s[0], s[-1]
        river = all(x in world.RIVER for x in s[1:-1])
        kind = "river" if river else "sea"
        cnt[(a, b)] += 1
        key = f"hd_mk_{kind}_{mshort(a)}_to_{mshort(b)}_{cnt[(a, b)]:02d}_road"
        lab = ("内河航线" if river else "海路") + f"：{mlabel(a)} → {mlabel(b)}"
        water_new.append(dict(key=key, tier=0, sid=1, provs=list(s), label=lab, kind=kind))
    port_deg = collections.Counter()
    for r in water_new:
        port_deg[r["provs"][0]] += 1
        port_deg[r["provs"][-1]] += 1
    log(f"新水路 {len(water_new)} 条（保留源路 {len(kept_direct)}）")

    # ================================================================ 硬校验
    errs = []
    keys = collections.Counter(r["key"] for r in land_new + water_new)
    for k, n in keys.items():
        if n > 1:
            errs.append(f"重复键 {k}")
        if not re.match(r"^[a-z0-9_]+$", k):
            errs.append(f"键含非法字符 {k}")
    for r in land_new + water_new:
        s = r["provs"]
        if len(s) < 2:
            errs.append(f"{r['key']} 少于 2 省")
        if s[0] not in K or s[-1] not in K:
            errs.append(f"{r['key']} 端点不是市场首府")
        if any(p in K for p in s[1:-1]):
            errs.append(f"{r['key']} 中间经过市场首府")
        if len(set(s)) != len(s):
            errs.append(f"{r['key']} 省份重复")
        pool = E if r["sid"] == 0 else WE
        for a, b in zip(s, s[1:]):
            if ekey(a, b) not in pool:
                errs.append(f"{r['key']} 新增了省对 {a}-{b}")
        if r["sid"] == 0:
            for i, p in enumerate(s):
                if p in world.RIVER and (i in (0, len(s) - 1) or s[i - 1] in world.RIVER or s[i + 1] in world.RIVER):
                    errs.append(f"{r['key']} 河道省用法不对 {p}")
                if 0 < i < len(s) - 1 and p not in world.LAND and p not in world.RIVER:
                    errs.append(f"{r['key']} 陆路经过非陆地 {p}")
        else:
            for p in s[1:-1]:
                if p not in WATER:
                    errs.append(f"{r['key']} 水路经过非水域 {p}")
        for p in s:
            if p not in pname:
                errs.append(f"{r['key']} 省 {p} 没有名字注释")
    if errs:
        log("硬校验失败，不写文件：")
        for e in errs[:60]:
            log("  ", e)
        raise SystemExit(1)
    log("硬校验通过")

    # ================================================================ 丝路名单
    silk = silk_lists(land_new, water_new, E, src_by)

    # ================================================================ 样条
    spl = spline_gap(land_src, land_new)

    # ================================================================ 写文件
    def block(r):
        lines = [f"{r['key']} = {{", f"\t# {r['label']}", f"\ttier = {r['tier']}"]
        if r["sid"]:
            lines.append(f"\tspline_asset_id = {r['sid']}")
        lines.append("\tprovinces = {")
        for p in r["provs"]:
            lines.append(f"\t\t{p} # {pname[p]}")
        lines += ["\t}", "}", ""]
        return "\n".join(lines)

    head = ("# 汉晋春秋路网，由 tools/hd_markets/recut_roads.py 从 tools/hd_markets/roads_src/ 的快照"
            "（tools/hd_roads/gen_roads.py 的产出）重切，端点为 tools/hd_markets/markets.txt 的 "
            f"{len(markets)} 个市场首府；勿手改。\n"
            "# 只用快照里已有的相邻省对，gfx/map/spline_network/spline_network.splnet 无需重新生成。\n"
            "# 与原版同名，用来盖掉原版那套按原版省份 ID 写的路线。\n\n")
    land_txt = head + f"########## 史实道路为主（开局 1 级）##########\n\n" + \
        "\n".join(block(r) for r in land_new if r["tier"] >= 1)
    land_txt += "\n########## 其余陆路 ##########\n\n" + "\n".join(block(r) for r in land_new if r["tier"] < 1)
    sea_txt = head + "########## 沿海海路 ##########\n\n" + "\n".join(block(r) for r in water_new if r["kind"] == "sea")
    sea_txt += "\n########## 内河航线 ##########\n\n" + "\n".join(block(r) for r in water_new if r["kind"] == "river")
    if not dry:
        for fn, txt in ((LAND_FN, land_txt), (SEA_FN, sea_txt)):
            path = os.path.join(ROAD_DIR, fn)
            old, bom, crlf = read_text(path)
            _, tail = split_modcheck(old)
            write_text(path, txt + tail, bom=True, crlf=False)
        apply_silk(silk)
        log("已写入 road_types 与丝路名单")

    # ================================================================ 报告
    rep = report(world, markets, c_m, cap_prov, prov_m, m_index, mlabel, pname, K_off, land_src, sea_src,
                 land_new, water_new, E, src_by, dropped_src, ports, port_deg, kept_direct, silk, spl,
                 extra_n, len(raw_segs), len(uniq), trimmed, what_if, loop_edges, K_new)
    os.makedirs(os.path.dirname(report_path), exist_ok=True)
    with open(report_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(rep)
    log(f"报告已写 {report_path}" + ("（--dry：未写游戏文件）" if dry else ""))


# ================================================================ 丝路
def parse_type_list(txt, block_name):
    m = re.search(r"^" + block_name + r" = \{\n\ttype = \{\n(.*?)^\t\}", txt, re.S | re.M)
    if not m:
        raise SystemExit(f"00_road_modifiers.txt 里找不到 {block_name} 的 type 名单")
    return re.findall(r"^\t\t([a-z0-9_]+)", m.group(1), re.M), m.span(1)


def silk_lists(land_new, water_new, E, src_by):
    rtxt = read_text(os.path.join(SRC_DIR, os.path.basename(RMOD_PATH)))[0]
    etxt = read_text(os.path.join(SRC_DIR, os.path.basename(EFF_PATH)))[0]
    main_keys, _ = parse_type_list(rtxt, "silk_road_road_modifiers")
    branch_keys, _ = parse_type_list(rtxt, "silk_road_branch_road_modifiers")
    m = re.search(r"^tgp_silk_road_refresh_road_modifiers_effect = \{\n(.*?)^\}", etxt, re.S | re.M)
    if not m:
        raise SystemExit("丝路效果快照里找不到 tgp_silk_road_refresh_road_modifiers_effect")
    region_of, group_of, groups = {}, {}, []
    cur = None
    for ln in m.group(1).splitlines():
        cm = re.match(r"^\t# (.*)$", ln)
        if cm:
            cur = cm.group(1)
            continue
        lm = re.match(r"^\ttgp_silk_road_refresh_road_modifier_effect = \{ FROM = (\d+) TO = (\d+) REGION = (\d+) \}\s*#\s*(.*)$", ln)
        if lm:
            reg = int(lm.group(3))
            for k in lm.group(4).split():
                region_of[k] = reg
                group_of[k] = cur
            if cur not in groups:
                groups.append(cur)
    for k in main_keys + branch_keys:
        if k not in region_of:
            raise SystemExit(f"丝路名单里的 {k} 在效果快照里找不到 REGION")
    MAIN, BR = set(main_keys), set(branch_keys)
    order = {k: i for i, k in enumerate(main_keys + branch_keys)}
    out = {"main": [], "branch": []}
    multi_region = []
    below = []           # 过半但不到门槛、没进名单的
    for r in land_new:
        es = [ekey(a, b) for a, b in zip(r["provs"], r["provs"][1:])]
        nm = sum(1 for e in es if E[e]["src"] & MAIN)
        nb = sum(1 for e in es if E[e]["src"] & BR)
        if nm >= SILK_SHARE * len(es):
            lst, pool, share = "main", MAIN, nm / len(es)
        elif nb >= SILK_SHARE * len(es):
            lst, pool, share = "branch", BR, nb / len(es)
        else:
            if max(nm, nb) * 2 > len(es):
                below.append((r["key"], r["label"], "主线" if nm >= nb else "支线", max(nm, nb) / len(es)))
            continue
        rc = collections.Counter()
        gc = collections.Counter()
        for e in es:
            ks = sorted(E[e]["src"] & pool, key=lambda k: order[k])
            if ks:
                rc[region_of[ks[0]]] += 1
                gc[group_of[ks[0]]] += 1
        reg = min(rc, key=lambda x: (-rc[x], x))
        grp = min(gc, key=lambda x: (-gc[x], groups.index(x)))
        if len(rc) > 1:
            multi_region.append((r["key"], dict(rc)))
        srcs = sorted({k for e in es for k in E[e]["src"] & pool}, key=lambda k: order[k])
        out[lst].append(dict(key=r["key"], provs=r["provs"], region=reg, group=grp, srcs=srcs, label=r["label"], share=share))
    # 认路：同时经过 FROM、TO 两省的路
    allr = land_new + water_new
    listed = {x["key"] for x in out["main"] + out["branch"]}

    def matched(a, b):
        return sorted(r["key"] for r in allr if a in r["provs"] and b in r["provs"])

    lines = []           # (lst, group, FROM, TO, REGION, [keys])
    collateral = {}
    for lst in ("main", "branch"):
        for x in out[lst]:
            s = x["provs"]
            fr, to = s[0], s[-1]
            ms = matched(fr, to)
            if any(k not in listed for k in ms):
                # 先以首端为 FROM、在内部找本路独有的 TO；不行再以尾端为 FROM；再不行任取两个内部省
                cands = [(s[0], p) for p in s[1:-1]] + [(s[-1], p) for p in s[-2:0:-1]] +                         [(p, q) for i, p in enumerate(s[1:-1], 1) for q in s[i + 1:-1]]
                for a, b in cands:
                    if matched(a, b) == [x["key"]]:
                        fr, to = a, b
                        break
                ms = matched(fr, to)
            for k in ms:
                if k not in listed:
                    collateral.setdefault(k, set()).add(x["key"])
            x["from"], x["to"] = fr, to
            hit = next((ln for ln in lines if ln[2] == fr and ln[3] == to and ln[4] == x["region"]), None)
            if hit:
                hit[5].append(x["key"])
            else:
                lines.append([lst, x["group"], fr, to, x["region"], [x["key"]]])
    return dict(main=out["main"], branch=out["branch"], lines=lines, groups=groups, collateral=collateral,
                multi_region=multi_region, old_main=main_keys, old_branch=branch_keys, below=below,
                old_regions={(("main" if k in MAIN else "branch"), group_of[k], region_of[k]) for k in main_keys + branch_keys})


def apply_silk(silk):
    # ---- 00_road_modifiers.txt：两组 type 名单
    txt, bom, crlf = read_text(RMOD_PATH)
    for blk, lst in (("silk_road_road_modifiers", "main"), ("silk_road_branch_road_modifiers", "branch")):
        _, (i, j) = parse_type_list(txt, blk)
        body = [f"\t\t# 由 tools/hd_markets/recut_roads.py 按源道路名单自动重写，勿手改"]
        grp = None
        for x in sorted(silk[lst], key=lambda x: (silk["groups"].index(x["group"]), silk[lst].index(x))):
            if x["group"] != grp:
                grp = x["group"]
                body.append(f"\t\t# {grp}")
            body.append(f"\t\t{x['key']} # {x['label']}")
        txt = txt[:i] + "\n".join(body) + "\n" + txt[j:]
    write_text(RMOD_PATH, txt, bom=bom, crlf=crlf)
    # ---- 丝路效果
    txt, bom, crlf = read_text(EFF_PATH)
    if EFF_BEGIN in txt:
        i = txt.index(EFF_BEGIN)
        j = txt.index(EFF_END, i) + len(EFF_END) + 1
    else:
        i = txt.index("# 要与 common/roads/road_modifiers/00_road_modifiers.txt")
        m = re.compile(r"^tgp_silk_road_refresh_road_modifiers_effect = \{\n.*?^\}\n", re.S | re.M).search(txt, i)
        j = m.end()
    L = [EFF_BEGIN,
         "# 要与 common/roads/road_modifiers/00_road_modifiers.txt 里 silk_road_road_modifiers、silk_road_branch_road_modifiers 两组名单保持一致；",
         "# 两处都由 tools/hd_markets/recut_roads.py 按道路重切结果自动重写。"]
    col = silk["collateral"]
    if col:
        L.append("# 已知连带：这里按「同时经过 FROM、TO 两省」认路，下列非丝路道路因同时经过某行的 FROM、TO，也会跟着挂上阶段修正——")
        for k in sorted(col):
            L.append(f"# {k}（与 {'、'.join(sorted(col[k]))} 同起讫）")
        L.append("# 它们不在道路修正名单里，只多吃临时修正。")
    else:
        L.append("# 这里按「同时经过 FROM、TO 两省」认路；FROM、TO 取路段两端的市场首府（有同起讫的别的路时 TO 改取本路独有的省），目前没有连带认到的非丝路道路。")
    L.append("tgp_silk_road_refresh_road_modifiers_effect = {")
    for lst, title in (("main", "主线"), ("branch", "支线")):
        grp = None
        for ln in sorted((x for x in silk["lines"] if x[0] == lst), key=lambda x: silk["groups"].index(x[1])):
            if ln[1] != grp:
                grp = ln[1]
                L.append(f"\t# {grp}")
            L.append(f"\ttgp_silk_road_refresh_road_modifier_effect = {{ FROM = {ln[2]} TO = {ln[3]} REGION = {ln[4]} }} # {' '.join(ln[5])}")
    L += ["}", EFF_END, ""]
    txt = txt[:i] + "\n".join(L) + txt[j:]
    write_text(EFF_PATH, txt, bom=bom, crlf=crlf)


# ================================================================ 样条
def spline_gap(land_src, land_new):
    if not os.path.exists(SPLNET) or os.path.getsize(SPLNET) < 1000:
        return None
    top = CS.parse(SPLNET)
    pairkeys = set()
    for _, item in top[1525][1]:
        d = {k[1]: v for k, v in item if isinstance(k, tuple)}
        ns = [x[0][1] for x in d[1527][1]]
        a, b = ns[0], ns[-1]
        if a < 0x10000000 and b < 0x10000000 and a % 100 == 0 and b % 100 == 0:
            pairkeys.add(ekey(a // 100, b // 100))

    def gap(roads):
        occ, uniq = 0, set()
        allp = set()
        for r in roads:
            for a, b in zip(r["provs"], r["provs"][1:]):
                allp.add(ekey(a, b))
                if ekey(a, b) not in pairkeys:
                    occ += 1
                    uniq.add(ekey(a, b))
        return occ, len(uniq), len(allp), sum(len(r["provs"]) - 1 for r in roads)
    return dict(before=gap(land_src), after=gap(land_new))


# ================================================================ 报告
def report(world, markets, c_m, cap_prov, prov_m, m_index, mlabel, pname, K_off, land_src, sea_src,
           land_new, water_new, E, src_by, dropped_src, ports, port_deg, kept_direct, silk, spl,
           extra_n, n_raw, n_uniq, trimmed, what_if, loop_edges, K_new):
    zh = world.zh
    L = ["# 道路重切报告", "",
         "由 `tools/hd_markets/recut_roads.py` 生成：从 `tools/hd_markets/roads_src/` 的快照（gen_roads.py 的产出）"
         "沿现有道路的相邻省对重新拼接、切段，端点改为 `tools/hd_markets/markets.txt` 的市场首府。不新增省对，样条无需重新生成。",
         "", "以后若重跑了 `tools/hd_roads/gen_roads.py`，要先删掉 `tools/hd_markets/roads_src/` 再跑本脚本。", ""]
    # ---- 总数
    t1_src = sum(r["tier"] >= 1 for r in land_src)
    L += ["## 总数", "",
          "| | 旧（快照） | 新 |", "|---|---|---|",
          f"| 陆路 | {len(land_src)} | {len(land_new)} |",
          f"| 其中 tier 1 | {t1_src} | {sum(r['tier'] >= 1 for r in land_new)} |",
          f"| 水路 | {len(sea_src)} | {len(water_new)} |",
          f"| 其中内河航线 | {sum(r['key'].endswith('_river_road') for r in sea_src)} | {sum(r['kind'] == 'river' for r in water_new)} |",
          "", f"陆路切出路段 {n_raw} 段，去掉正反相同的后 {n_uniq} 段；每对首府保留史实边最多与跳数最短各一条，"
          f"另因含独有 tier-1 边补留 {extra_n} 条。", ""]
    # ---- 市场首府与陆路
    L += ["## 市场首府与陆路", "", f"市场 {len(markets)} 个，市场首府省 {len(cap_prov)} 个。", ""]
    L += [f"不是旧路网端点（即原来不是所有剧本共有的郡治集市）的市场首府 {len(K_new)} 个"
          "——在市场合并真正落进游戏之前，这些省开局不是市场首府，以它们为端点的路会报 isn't trade market location："
          + ("、".join(f"{mlabel(p)}（{p}）" for p in K_new) if K_new else "无"), ""]
    if K_off:
        L.append(f"不在现有陆路上的市场首府 {len(K_off)} 个（接不上陆路）：")
        L.append("")
        for p in K_off:
            L.append(f"- {mlabel(p)}，省 {p}")
    else:
        L.append("所有市场首府都在现有陆路上。")
    if dropped_src:
        L += ["", "首尾无法接到任何市场首府而整条丢弃的源陆路：" + "、".join(f"`{k}`" for k in dropped_src)]
    new_provs = {p for r in land_new for p in r["provs"]}
    old_provs = {p for r in land_src for p in r["provs"]}
    lost = collections.OrderedDict()
    for ks, ps in trimmed:
        for p in ps:
            if p not in new_provs:
                lost.setdefault(p, ks[0])
    L += ["", f"源陆路经过的省 {len(old_provs)} 个，新陆路经过 {len(new_provs)} 个，"
          f"不再有路经过的 {len(old_provs - new_provs)} 个（死胡同被剪掉的，或只在被去重掉的平行走法上的）。",
          "", ("已按 KEEP_NEW_PROVINCE_ALTS = True 采用" if KEEP_NEW_PROVINCE_ALTS else "参考（未采用，开关 KEEP_NEW_PROVINCE_ALTS）") + f"：若同一对首府之间的其余走法，只要经过「其它保留路段都不经过的省」也保留，"
          f"多留 {what_if[0]} 条、多覆盖 {what_if[1]} 个省。"]
    if lost:
        by = collections.OrderedDict()
        for p, k in lost.items():
            by.setdefault(k, []).append(p)
        L += ["", "其中源路端头是死胡同（不原路折回就到不了别的市场首府）而剪掉、且别的新路也不经过的省：", ""]
        for k, ps in by.items():
            L.append(f"- `{k}` 一带：" + "、".join(f"{p} {pname[p]}" for p in ps))
    # ---- tier-1 覆盖
    t1_edges = {e for e, v in E.items() if v["tier"] >= 1}
    new_edges = {ekey(a, b) for r in land_new for a, b in zip(r["provs"], r["provs"][1:])}
    unc = t1_edges - new_edges
    L += ["", "## 史实道路（tier-1）边覆盖", "",
          f"源 tier-1 边 {len(t1_edges)} 条，被新路覆盖 {len(t1_edges) - len(unc)} 条，未覆盖 {len(unc)} 条。",
          f"源陆路全部相邻省对 {len(E)} 个，新陆路用到 {len(new_edges)} 个。", ""]
    if unc:
        bysrc = collections.defaultdict(list)
        for e in sorted(unc):
            for k in sorted(E[e]["src"]):
                if src_by[k]["tier"] >= 1:
                    bysrc[k].append(e)
        L.append(f"其中 {len(unc & loop_edges)} 条是旧路为凑旧郡治端点「进去再原路出来」的折返（拼回整条去环后自然消失，不算丢走向），"
                 f"{len(unc - loop_edges)} 条是死胡同支线（不原路折回就到不了别的市场首府，不新增省对就保不住）。")
        L.append("")
        L.append("未覆盖的 tier-1 边（按源道路；【折返】/【死胡同】）：")
        L.append("")
        for k in sorted(bysrc):
            L.append(f"- `{k}`（{src_by[k]['label']}）：" + "；".join(
                f"{'【折返】' if (a, b) in loop_edges else '【死胡同】'}{a} {pname[a]}—{b} {pname[b]}" for a, b in bysrc[k]))
    # ---- 每市场陆路数
    deg = collections.Counter()
    for r in land_new:
        deg[r["provs"][0]] += 1
        deg[r["provs"][-1]] += 1
    iso = [mk["name"] for mk in markets if deg[cap_prov[mk["name"]]] == 0]
    L += ["", "## 各市场连出的陆路条数", "", "| 市场 | 首府 | 陆路 | 水路 |", "|---|---|---|---|"]
    for mk in markets:
        p = cap_prov[mk["name"]]
        L.append(f"| {mk['name']} | {zh(world.cap[mk['cap']])}（{p}） | {deg[p]} | {port_deg.get(p, 0)} |")
    L += ["", f"没有陆路的市场 {len(iso)} 个：" + ("、".join(iso) if iso else "无")]
    # ---- 相邻市场直达
    cadj = world.county_adjacency()
    m_adj = set()
    for c, ns in cadj.items():
        for n2 in ns:
            a, b = c_m.get(c), c_m.get(n2)
            if a and b and a != b:
                m_adj.add(tuple(sorted((a, b), key=lambda x: m_index[x])))
    direct = {tuple(sorted((prov_m[r["provs"][0]], prov_m[r["provs"][-1]]), key=lambda x: m_index[x])) for r in land_new}
    wdirect = {tuple(sorted((prov_m[r["provs"][0]], prov_m[r["provs"][-1]]), key=lambda x: m_index[x])) for r in water_new}
    miss = sorted(m_adj - direct, key=lambda x: (m_index[x[0]], m_index[x[1]]))
    L += ["", "## 相邻市场（有县相邻）之间的直达陆路", "",
          f"相邻市场对 {len(m_adj)} 对，有直达陆路 {len(m_adj & direct)} 对，没有 {len(miss)} 对"
          f"（其中有直达水路的 {sum(1 for x in miss if x in wdirect)} 对）。", ""]
    if miss:
        L.append("没有直达陆路的相邻市场对：" + "；".join(f"{a}—{b}" + ("（有水路）" if (a, b) in wdirect else "") for a, b in miss))
    # ---- 水路
    L += ["", "## 水路", "",
          f"港口（市场首府且是源水路端点）{len(ports)} 个：" + "、".join(mlabel(p) for p in ports), "",
          f"源水路首尾都是市场首府而直接保留的 {len(kept_direct)} 条（改用新键名）：" +
          ("、".join(f"`{k}`" for k in kept_direct) if kept_direct else "无"), "",
          f"其余按「中间只走水域省、每港口连最近 {SEA_K_NEAREST} 个、总长不超过 {SEA_MAX_LEN} 省」重连。新水路共 {len(water_new)} 条。", ""]
    noconn = [p for p in ports if port_deg.get(p, 0) == 0]
    L.append("没连上水路的港口：" + ("、".join(mlabel(p) for p in noconn) if noconn else "无"))
    # ---- 丝路
    L += ["", "## 丝路道路加成名单", "",
          f"旧主线 {len(silk['old_main'])} 条、旧支线 {len(silk['old_branch'])} 条 → 新主线 {len(silk['main'])} 条、新支线 {len(silk['branch'])} 条。",
          f"判定：新路段至少 {SILK_SHARE:.0%} 的边来自旧主线名单里的源道路 → 主线；否则至少 {SILK_SHARE:.0%} 来自旧支线名单 → 支线（常量 SILK_SHARE）。"
          "REGION 取贡献边最多的旧路的 REGION。", ""]
    for lst, title in (("main", "主线"), ("branch", "支线")):
        L.append(f"{title}：")
        L.append("")
        for x in silk[lst]:
            L.append(f"- `{x['key']}`（{x['label']}）占比 {x['share']:.0%}，REGION = {x['region']}，FROM {x['from']} TO {x['to']}；源：" + "、".join(x["srcs"]))
        L.append("")
    if silk["below"]:
        L.append(f"过半但不到 {SILK_SHARE:.0%}、没进名单的：")
        L.append("")
        for k, lab, which, sh in silk["below"]:
            L.append(f"- `{k}`（{lab}）{which}占比 {sh:.0%}")
        L.append("")
    now = {(x_l, x["group"], x["region"]) for x_l in ("main", "branch") for x in silk[x_l]}
    gone = sorted(silk["old_regions"] - now, key=lambda t: (t[0] != "main", t[1]))
    L.append("原有分组中一条路都不剩的：" + ("；".join(f"{'主线' if a == 'main' else '支线'}「{g}」REGION {r}" for a, g, r in gone) if gone else "无"))
    if any(r == 6778 for _, _, r in gone):
        L += ["", "西段（REGION 6778，疏勒）说明：疏勒现在不是市场首府，于阗→大宛并成一条后按边数多数取了南道 6152；"
              "大宛以西的 `dawan_to_yuni_road` 是死胡同（无首府可接），被剪掉。",
              "试算（2026-12-06，用 `--markets` 指定临时分区表，把 d_shule 从于阗拆成独立市场「疏勒」，真表未改）："
              "主线「疏勒以西」自动恢复——`hd_mk_shule_to_dawan_01_road` 占比 100%、REGION 6778；"
              "另多出 疏勒→于阗（主线，REGION 6152）、疏勒→龟兹（主线，REGION 6454）。"
              "支线「大宛以西」仍然一条不剩（死胡同问题与疏勒无关）。"]
    L.append("")
    if silk["multi_region"]:
        L.append("横跨多个 REGION 的路段：" + "；".join(f"`{k}` {v}" for k, v in silk["multi_region"]))
        L.append("")
    if silk["collateral"]:
        L.append("同时经过某行 FROM、TO 而被连带认到的非丝路道路：" + "；".join(f"`{k}`" for k in sorted(silk["collateral"])))
    else:
        L.append("没有被连带认到的非丝路道路。")
    # ---- 样条
    L += ["", "## 样条（gfx/map/spline_network/spline_network.splnet）", ""]
    if spl:
        b, a = spl["before"], spl["after"]
        L += ["| | 旧陆路 | 新陆路 |", "|---|---|---|",
              f"| 相邻省对（去重） | {b[2]} | {a[2]} |",
              f"| 缺样条的省对（去重） | {b[1]} | {a[1]} |",
              f"| 逐路累计相邻省对 | {b[3]} | {a[3]} |",
              f"| 逐路累计缺样条次数（check_splnet.py [2] 的口径） | {b[0]} | {a[0]} |", "",
              "新路只用快照里的省对，去重缺口不会增加；逐路累计数随路条数变化。缺口是历史遗留，样条要进游戏重新生成才能补。"]
    else:
        L.append("mod 内没有可读的 splnet，未比对。")
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
