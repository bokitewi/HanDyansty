# -*- coding: utf-8 -*-
"""CK3 本地化键哈希冲突离线校验。

算法：CK3 (pdx_localize.cpp) 用 MurmurHash3_x86_32、种子 0、键名原样（区分大小写）
的 UTF-8 字节，按有符号 32 位整数报告。已用 error.log 里的 11 组冲突反推验证
（例：MOD_ACCOLADE_GLORY_GAIN_MULT 与 c_uuii_p_1803_adj 都是 361257575）。

范围：原版 game/localization + 本 mod（及 --extra-mod 给出的其他 mod，按给出顺序后加载）。
同一相对路径的文件后加载者整文件覆盖先加载者；同名键视为覆盖、不算冲突。
按语言分别计算（游戏只加载当前语言）。

用法：
  python tools/hd_loc_hash/check_loc_hash.py                 # 全语言校验，有冲突退出码 1
  python tools/hd_loc_hash/check_loc_hash.py --lang simp_chinese
  python tools/hd_loc_hash/check_loc_hash.py --key 新键名 [--key 另一个]   # 查新键会不会撞
  python tools/hd_loc_hash/check_loc_hash.py --selftest       # 用日志里的 11 组验证算法
  --vanilla <原版 game 目录>  --mod <mod 目录>  --extra-mod <目录>（可多次）
"""
import argparse, os, re, struct, sys
from collections import defaultdict

DEFAULT_VANILLA = r"D:\SteamLibrary\steamapps\common\Crusader Kings III\game"
DEFAULT_MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
M = 0xFFFFFFFF


def murmur3_32(data, seed=0):
    c1, c2 = 0xCC9E2D51, 0x1B873593
    h = seed
    n = len(data) // 4
    for i in range(n):
        k = struct.unpack_from("<I", data, i * 4)[0]
        k = (k * c1) & M; k = ((k << 15) | (k >> 17)) & M; k = (k * c2) & M
        h ^= k; h = ((h << 13) | (h >> 19)) & M; h = (h * 5 + 0xE6546B64) & M
    tail = data[n * 4:]
    k = 0
    if len(tail) >= 3: k ^= tail[2] << 16
    if len(tail) >= 2: k ^= tail[1] << 8
    if len(tail) >= 1:
        k ^= tail[0]
        k = (k * c1) & M; k = ((k << 15) | (k >> 17)) & M; k = (k * c2) & M
        h ^= k
    h ^= len(data)
    h ^= h >> 16; h = (h * 0x85EBCA6B) & M; h ^= h >> 13; h = (h * 0xC2B2AE35) & M; h ^= h >> 16
    return h - (1 << 32) if h >= 1 << 31 else h


def loc_hash(key):
    return murmur3_32(key.encode("utf-8"))


SELFTEST = [
    ("MOD_ACCOLADE_GLORY_GAIN_MULT", "c_uuii_p_1803_adj", 361257575),
    ("coronation_type_normal_desc", "k_uuii_p_5608", 207250434),
    ("lost_duel_desc_third_perspective_2", "dynn_WJ_hanjin_078_26", 153847305),
    ("laamp_base_learning_contract_events.4025.desc.01", "Mingdegui_name", -1503767864),
    ("hunt.8580.t", "WJ_nickname_han_nick_the_silent_desc", -1522670673),
    ("HD_PARTY_POWER_DOMAIN", "hdvm_757F", 1466514297),
    ("king_viceroyalty_male_byzantine_group", "b_uuii_p_1437", 1600179125),
    ("azure_winged_magpie", "b_uuii_p_5277_adj", -346551956),
    ("Sinach", "b_uuii_p_5964_adj", 1811493979),
    ("b_illanz", "k_uuii_p_6223_adj", -1088660787),
    ("c_uuii_p_4352", "qi8", -1719574267),
]

HEADER_RE = re.compile(r"^\ufeff?\s*l_([a-z_]+)\s*:")
KEY_RE = re.compile(r'^\s*([^#\s"][^:\s"]*)\s*:\s*\d*\s*"')


def scan_root(root, tag, files):
    """files: {(lang, relpath_lower): (tag, abspath)}，后扫的覆盖先扫的。"""
    locdir = os.path.join(root, "localization")
    if not os.path.isdir(locdir):
        return
    for dp, _, fns in os.walk(locdir):
        for fn in fns:
            if not fn.lower().endswith(".yml"):
                continue
            p = os.path.join(dp, fn)
            try:
                with open(p, "r", encoding="utf-8-sig", errors="replace") as f:
                    first = ""
                    for line in f:
                        if line.strip() and not line.lstrip().startswith("#"):
                            first = line
                            break
            except OSError:
                continue
            m = HEADER_RE.match(first)
            if not m:
                continue
            rel = os.path.relpath(p, locdir).replace("\\", "/").lower()
            files[(m.group(1), rel)] = (tag, p)


def collect(roots):
    files = {}
    for root, tag in roots:
        scan_root(root, tag, files)
    keys = defaultdict(dict)  # lang -> key -> (tag, path)
    for (lang, rel), (tag, p) in files.items():
        with open(p, "r", encoding="utf-8-sig", errors="replace") as f:
            next(f, None)
            for line in f:
                m = KEY_RE.match(line)
                if m:
                    keys[lang][m.group(1)] = (tag, p)
    return keys


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--vanilla", default=DEFAULT_VANILLA)
    ap.add_argument("--mod", default=DEFAULT_MOD)
    ap.add_argument("--extra-mod", action="append", default=[])
    ap.add_argument("--lang", action="append")
    ap.add_argument("--key", action="append", default=[])
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()

    bad = 0
    for x, y, h in SELFTEST:
        if not (loc_hash(x) == loc_hash(y) == h):
            print("算法自检失败:", x, y, loc_hash(x), loc_hash(y), h); bad = 1
    if a.selftest:
        print("算法自检", "通过（11/11 组与日志一致）" if not bad else "失败")
        return bad
    if bad:
        return 2

    roots = [(a.vanilla, "原版"), (a.mod, "mod")] + [(r, os.path.basename(r.rstrip("\\/"))) for r in a.extra_mod]
    keys = collect(roots)
    langs = a.lang or sorted(keys)
    total = 0
    for lang in langs:
        byhash = defaultdict(list)
        for k, src in keys.get(lang, {}).items():
            byhash[loc_hash(k)].append((k, src))
        if a.key:
            for nk in a.key:
                hits = [k for k, _ in byhash.get(loc_hash(nk), []) if k != nk]
                if hits:
                    print(f"[{lang}] 新键 {nk} 与 {hits} 同哈希 {loc_hash(nk)}"); total += 1
            continue
        for h, lst in sorted(byhash.items()):
            if len(lst) > 1:
                total += 1
                desc = "  /  ".join(f"{k} ({t}: {os.path.relpath(p, a.mod if t == 'mod' else a.vanilla)})" for k, (t, p) in lst)
                print(f"[{lang}] 哈希 {h}: {desc}")
        print(f"[{lang}] 键数 {len(keys.get(lang, {}))}")
    print("冲突总数:", total)
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
