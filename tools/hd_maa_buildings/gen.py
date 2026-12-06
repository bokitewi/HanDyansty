# -*- coding: utf-8 -*-
"""兵种接入建筑（hd_mb）生成器。

用法：python tools/hd_maa_buildings/gen.py [原版 game 目录]

做四件事（全部内存里算好、全部断言通过后才落盘）：
1. 军事区划 / 部落军事区划建筑：原版文件同路径复制到模组，指定 trade_good_need 的 modifiers
   里加 character_modifier = { <兵种大类>_max_size_add = 1 }；armed_clans 另加一条无文化参数的马需求。
2. 兵种：原版 10 个文件生成同路径副本，模组自有 6 个文件原地修改；
   非豁免兵种 max 改 1（行尾注释 # hd_mb 原值 N；新插入的行带 # hd_mb 新增），
   有 can_recruit 的在其内部首行加 hd_mb_unlock_<大类>_trigger = yes。
3. common/scripted_triggers/hd_mb_generated_triggers.txt：豁免兵种列表触发器。
4. docs/兵种接入建筑/兵种处理清单.md。

可重复运行：原版来源的输出每次从原版重新生成；模组自有文件靠 # hd_mb 标记与已存在的触发器判重。
"""
import difflib
import os
import re
import sys

DEFAULT_VAN = r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game"
MOD = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
VAN = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_VAN

GEN_HEADER = "# 由 tools/hd_maa_buildings/gen.py 自原版生成（兵种接入建筑 hd_mb），勿手改；原版更新后重跑生成器"
BOM = "\ufeff"

CATEGORIES = ["skirmishers", "archers", "light_cavalry", "archer_cavalry", "heavy_infantry",
              "heavy_cavalry", "pikemen", "siege_weapon", "elephant_cavalry", "camel_cavalry", "gunpowder"]
EXEMPT_CATEGORIES = {"peasant_militia", "nomadic_horde"}


class GenError(Exception):
    pass


def fail(msg):
    raise GenError(msg)


# ---------------------------------------------------------------- 读写

def read_text(path):
    with open(path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8")
    bom = text.startswith(BOM)
    if bom:
        text = text[1:]
    nl = "\r\n" if "\r\n" in text else "\n"
    return text, bom, nl


def encode(text, bom):
    return ((BOM if bom else "") + text).encode("utf-8")


# ---------------------------------------------------------------- 解析

def strip_comments(text):
    """返回等长文本：注释替换为空格（引号内的 # 不算注释）。"""
    out = list(text)
    i, n = 0, len(text)
    in_q = False
    while i < n:
        c = text[i]
        if in_q:
            if c == '"':
                in_q = False
        elif c == '"':
            in_q = True
        elif c == '#':
            j = i
            while j < n and text[j] not in "\r\n":
                out[j] = " "
                j += 1
            i = j
            continue
        if c == "\n":
            in_q = False
        i += 1
    return "".join(out)


TOKEN_RE = re.compile(r'"[^"\n]*"|[{}]|[<>!=]=|[<>=]|[^\s{}=<>!"]+')


class Doc:
    def __init__(self, text):
        self.text = text
        self.clean = strip_comments(text)
        self.toks = [(m.group(0), m.start(), m.end()) for m in TOKEN_RE.finditer(self.clean)]
        self.match = {}
        stack = []
        for i, (t, _, _) in enumerate(self.toks):
            if t == "{":
                stack.append(i)
            elif t == "}":
                if not stack:
                    fail("花括号不配平（多余的 }）")
                self.match[stack.pop()] = i
        if stack:
            fail("花括号不配平（缺 }）")

    def entries(self, start=0, end=None):
        """[start, end) 范围内同一层的条目。
        返回 dict 列表：key, ki(键 token 序号), op, kind('scalar'/'block'/'bare'), vi(值 token 序号), close(块的 } 序号)"""
        if end is None:
            end = len(self.toks)
        res = []
        i = start
        while i < end:
            t = self.toks[i][0]
            if t == "{":
                # 无键匿名块
                c = self.match[i]
                res.append(dict(key=None, ki=i, op=None, kind="block", vi=i, close=c))
                i = c + 1
                continue
            if t == "}":
                fail("解析错误：意外的 } @%d" % self.toks[i][1])
            if i + 1 < end and self.toks[i + 1][0] in ("=", "<", ">", "<=", ">=", "!=", "=="):
                op = self.toks[i + 1][0]
                if i + 2 >= end:
                    fail("解析错误：%s 后缺值" % t)
                v = self.toks[i + 2][0]
                if v == "{":
                    c = self.match[i + 2]
                    res.append(dict(key=t, ki=i, op=op, kind="block", vi=i + 2, close=c))
                    i = c + 1
                else:
                    res.append(dict(key=t, ki=i, op=op, kind="scalar", vi=i + 2, close=None))
                    i += 3
            else:
                res.append(dict(key=t, ki=i, op=None, kind="bare", vi=i, close=None))
                i += 1
        return res

    def inner(self, e):
        return self.entries(e["vi"] + 1, e["close"])

    def val(self, e):
        return self.toks[e["vi"]][0]

    def pos(self, ti):
        return self.toks[ti][1]

    def end(self, ti):
        return self.toks[ti][2]

    # 行工具
    def line_start(self, p):
        return self.text.rfind("\n", 0, p) + 1

    def line_end(self, p):
        """行尾位置（不含 \\r\\n）"""
        q = self.text.find("\n", p)
        if q < 0:
            q = len(self.text)
        if q > 0 and self.text[q - 1] == "\r":
            q -= 1
        return q

    def indent_of(self, p):
        ls = self.line_start(p)
        m = re.match(r"[ \t]*", self.text[ls:])
        return m.group(0)


def apply_inserts(text, edits):
    """edits: (pos, end, newtext)；按位置倒序应用，禁止重叠。"""
    edits = sorted(edits, key=lambda e: (e[0], e[1]))
    for a, b in zip(edits, edits[1:]):
        if a[1] > b[0]:
            fail("内部错误：编辑区间重叠 @%d" % b[0])
    for p, q, s in reversed(edits):
        text = text[:p] + s + text[q:]
    return text


def check_balance(text, label):
    try:
        Doc(text)
    except GenError as ex:
        fail("%s：%s" % (label, ex))


def check_only_insertions(orig, new, label, allow_header=True):
    a = orig.splitlines()
    b = new.splitlines()
    if allow_header:
        if not b or b[0] != GEN_HEADER:
            fail("%s：首行不是生成器文件头" % label)
        b = b[1:]
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    added = 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue
        if tag != "insert":
            fail("%s：与原版相比出现非新增改动（%s 原第 %d-%d 行）" % (label, tag, i1 + 1, i2))
        added += j2 - j1
    return added


# ---------------------------------------------------------------- 建筑

def unit_indent(ind):
    return "\t"


def need_match_simple(doc, need, key, value):
    hits = [e for e in doc.inner(need) if e["key"] == key and e["kind"] == "scalar" and doc.val(e) == value]
    return bool(hits)


def get_scalar(doc, block, key):
    hits = [e for e in doc.inner(block) if e["key"] == key and e["kind"] == "scalar"]
    if len(hits) > 1:
        fail("块内 %s 出现多次" % key)
    return doc.val(hits[0]) if hits else None


def add_char_mods(doc, need, mods, nl, label):
    """在 need 的 modifiers 块里加 character_modifier 行。返回 edits。"""
    mb = [e for e in doc.inner(need) if e["key"] == "modifiers" and e["kind"] == "block"]
    if len(mb) != 1:
        fail("%s：需求块内 modifiers 不是恰好 1 个（%d）" % (label, len(mb)))
    mb = mb[0]
    cm = [e for e in doc.inner(mb) if e["key"] == "character_modifier" and e["kind"] == "block"]
    if len(cm) > 1:
        fail("%s：modifiers 内 character_modifier 多于 1 个" % label)
    if cm:
        cm = cm[0]
        existing = {e["key"] for e in doc.inner(cm)}
        mods = [m for m in mods if m not in existing]
        if not mods:
            return []
        cp = doc.pos(cm["close"])
        ls = doc.line_start(cp)
        if doc.text[ls:cp].strip():
            fail("%s：character_modifier 的 } 不在单独一行" % label)
        ind = doc.indent_of(doc.pos(cm["ki"])) + "\t"
        s = "".join("%s%s = 1%s" % (ind, m, nl) for m in mods)
        return [(ls, ls, s)]
    cp = doc.pos(mb["close"])
    ls = doc.line_start(cp)
    if doc.text[ls:cp].strip():
        fail("%s：modifiers 的 } 不在单独一行" % label)
    ind1 = doc.indent_of(doc.pos(mb["ki"])) + "\t"
    ind2 = ind1 + "\t"
    s = "%scharacter_modifier = {%s" % (ind1, nl)
    s += "".join("%s%s = 1%s" % (ind2, m, nl) for m in mods)
    s += "%s}%s" % (ind1, nl)
    return [(ls, ls, s)]


MIL_SPEC = [
    # (建筑线, 匹配列表[(key, value)], 修正列表, 期望条数)
    ("militia_camps", [("trade_good_category", "trade_category_base_metals")], ["skirmishers_max_size_add"], 1),
    ("archery_ranges", [("trade_good_category", "trade_category_base_metals")], ["archers_max_size_add"], 1),
    ("cavalry_stables", [("trade_good", "trade_good_horses")], ["light_cavalry_max_size_add"], 1),
    ("horse_archer_paddocks", [("trade_good", "trade_good_horses")], ["archer_cavalry_max_size_add"], 1),
    ("armorer", [("trade_good", "trade_good_iron")], ["heavy_infantry_max_size_add"], 1),
    ("heavy_cavalry_compound", [("trade_good", "trade_good_horses")], ["heavy_cavalry_max_size_add"], 1),
    ("mustering_grounds", [("trade_good", "trade_good_iron")], ["pikemen_max_size_add"], 1),
    ("siegecraft_academies", [("trade_good_category", "trade_category_carpentry_supplies")], ["siege_weapon_max_size_add"], 1),
    ("elephantry_barracks", [("trade_good", "trade_good_ivory")], ["elephant_cavalry_max_size_add"], 1),
    ("camelry_compound", [("trade_good", "trade_good_leather"), ("trade_good", "trade_good_hemp")], ["camel_cavalry_max_size_add"], 2),
    ("gunsmiths", [("trade_good", "trade_good_copper")], ["gunpowder_max_size_add"], 1),
]

TRIBAL_SPEC = [
    ("warrior_households", [("trade_good_category", "trade_category_fabrics")], ["skirmishers_max_size_add"], 1),
    ("hunter_lodgings", [("trade_good_category", "trade_category_carpentry_supplies")], ["archers_max_size_add"], 1),
    ("armed_clans", [("trade_good_category", "trade_category_carpentry_supplies")], ["pikemen_max_size_add"], 1),
    ("armed_clans", "HORSE", ["archer_cavalry_max_size_add", "light_cavalry_max_size_add", "heavy_cavalry_max_size_add"], 1),
    ("keen_weapons", [("trade_good", "trade_good_iron")], ["heavy_infantry_max_size_add"], 1),
]

HORSE_PARAM = "unlock_horse_archer_paddocks_building"


def process_building_file(rel, spec):
    src = os.path.join(VAN, rel)
    text, bom, nl = read_text(src)
    doc = Doc(text)
    top = [e for e in doc.entries() if e["kind"] == "block" and e["key"]]
    by_key = {}
    for e in top:
        if e["key"] in by_key:
            fail("%s：顶层键重复 %s" % (rel, e["key"]))
        by_key[e["key"]] = e
    edits = []
    stats = []
    for line, match, mods, expect in spec:
        levels = [k for k in by_key if re.fullmatch(re.escape(line) + r"_\d+", k)]
        if sorted(levels) != ["%s_%d" % (line, i) for i in range(1, 6)]:
            fail("%s：建筑线 %s 不是恰好 5 级（%s）" % (rel, line, levels))
        for lv in range(1, 6):
            key = "%s_%d" % (line, lv)
            b = by_key[key]
            needs = [e for e in doc.inner(b) if e["key"] == "trade_good_need" and e["kind"] == "block"]
            if match == "HORSE":
                hit = [n for n in needs if need_match_simple(doc, n, "trade_good", "trade_good_horses")
                       and get_scalar(doc, n, "culture_parameter") == HORSE_PARAM]
            else:
                hit = [n for n in needs if any(need_match_simple(doc, n, k, v) for k, v in match)]
            if len(hit) != expect:
                fail("%s：%s 匹配到的需求 %d 条，期望 %d" % (rel, key, len(hit), expect))
            if match != "HORSE" and line == "camelry_compound":
                tgs = sorted(get_scalar(doc, n, "trade_good") for n in hit)
                if tgs != ["trade_good_hemp", "trade_good_leather"]:
                    fail("%s：%s 骆驼需求不是皮革+麻（%s）" % (rel, key, tgs))
            for n in hit:
                edits += add_char_mods(doc, n, mods, nl, key)
            if match == "HORSE":
                n = hit[0]
                amount = get_scalar(doc, n, "amount")
                if amount is None:
                    fail("%s：马需求缺 amount" % key)
                times = get_scalar(doc, n, "can_be_filled_multiple_times")
                ind = doc.indent_of(doc.pos(n["ki"]))
                i1, i2, i3, i4 = ind + "\t", ind + "\t\t", ind + "\t\t\t", ind + "\t\t\t\t"
                s = "%strade_good_need = {%s" % (ind, nl)
                s += "%strade_good = trade_good_horses%s" % (i1, nl)
                s += "%samount = %s%s" % (i1, amount, nl)
                if times is not None:
                    s += "%scan_be_filled_multiple_times = %s%s" % (i1, times, nl)
                s += "%snot_culture_parameter = %s%s" % (i1, HORSE_PARAM, nl)
                s += "%smodifiers = {%s" % (i1, nl)
                s += "%scharacter_modifier = {%s" % (i2, nl)
                s += "%slight_cavalry_max_size_add = 1%s" % (i3, nl)
                s += "%sheavy_cavalry_max_size_add = 1%s" % (i3, nl)
                s += "%s}%s" % (i2, nl)
                s += "%s}%s" % (i1, nl)
                s += "%s}%s" % (ind, nl)
                cp = doc.pos(n["close"])
                le = doc.line_end(cp)
                if doc.clean[doc.end(n["close"]):le].strip():
                    fail("%s：马需求 } 后同行还有内容" % key)
                # 插在 } 所在行的换行之后
                after = le + len(nl) if doc.text[le:le + len(nl)] == nl else le
                edits.append((after, after, s if after != le else nl + s))
            stats.append((key, len(hit)))
    new = apply_inserts(text, edits)
    new = GEN_HEADER + nl + new
    check_balance(new, rel)
    added = check_only_insertions(text, new, rel)
    return dict(rel=rel, data=encode(new, bom), added=added, orig_lines=len(text.splitlines()),
                new=new)


# ---------------------------------------------------------------- 兵种

MARK_RE = re.compile(r"#\s*hd_mb\b")
ORIG_RE = re.compile(r"#\s*hd_mb\s*原值\s*(\S+)")


def process_maa_text(text, nl, label, source):
    """返回 (新文本, 兵种记录列表)"""
    doc = Doc(text)
    edits = []
    recs = []
    for e in doc.entries():
        if e["kind"] != "block":
            if e["key"] and e["key"].startswith("@"):
                continue
            fail("%s：顶层出现非块条目 %s" % (label, e["key"]))
        key = e["key"]
        inner = doc.inner(e)
        types = [x for x in inner if x["key"] == "type" and x["kind"] == "scalar"]
        if not types:
            fail("%s：顶层块 %s 无 type" % (label, key))
        if len(types) > 1:
            fail("%s：%s 有多个 type" % (label, key))
        tline = types[0]
        cat = doc.val(tline)
        sro = [x for x in inner if x["key"] == "special_recruit_only" and x["kind"] == "scalar"]
        rec = dict(key=key, source=source, file=label, cat=cat, orig_max=None)
        if (sro and doc.val(sro[-1]) == "yes") or key.startswith("accolade_maa_") or cat in EXEMPT_CATEGORIES:
            rec["mode"] = "exempt"
            maxes = [x for x in inner if x["key"] == "max" and x["kind"] == "scalar"]
            if maxes:
                rec["orig_max"] = doc.val(maxes[0])
            recs.append(rec)
            continue
        if cat not in CATEGORIES:
            fail("%s：兵种 %s 的大类 %s 不在 11 种之内" % (label, key, cat))
        # a. max
        maxes = [x for x in inner if x["key"] == "max"]
        if len(maxes) > 1:
            fail("%s：%s 有多个顶层 max" % (label, key))
        if maxes:
            m = maxes[0]
            if m["kind"] != "scalar" or m["op"] != "=":
                fail("%s：%s 的 max 不是 max = N 形式" % (label, key))
            vp, ve = doc.pos(m["vi"]), doc.end(m["vi"])
            le = doc.line_end(vp)
            raw_tail = doc.text[ve:le]
            cur = doc.val(m)
            if MARK_RE.search(raw_tail):
                om = ORIG_RE.search(raw_tail)
                rec["orig_max"] = om.group(1) if om else None
                if cur != "1":
                    fail("%s：%s 的 max 带 hd_mb 标记但值不是 1（%s）" % (label, key, cur))
            else:
                if doc.clean[ve:le].strip():
                    fail("%s：%s 的 max 行后面同行还有其他字段" % (label, key))
                rec["orig_max"] = cur
                edits.append((vp, ve, "1 # hd_mb 原值 %s" % cur))
        else:
            tp = doc.pos(tline["vi"])
            le = doc.line_end(tp)
            if le > doc.pos(e["close"]):
                fail("%s：%s 是单行块，无法在 type 行后插入 max" % (label, key))
            ind = doc.indent_of(doc.pos(tline["ki"]))
            edits.append((le, le, "%s%smax = 1 # hd_mb 新增" % (nl, ind)))
        # b. can_recruit
        crs = [x for x in inner if x["key"] == "can_recruit"]
        if len(crs) > 1:
            fail("%s：%s 有多个 can_recruit" % (label, key))
        trig = "hd_mb_unlock_%s_trigger" % cat
        if crs:
            cr = crs[0]
            if cr["kind"] != "block":
                fail("%s：%s 的 can_recruit 不是块" % (label, key))
            body = doc.clean[doc.pos(cr["vi"]):doc.end(cr["close"])]
            if re.search(r"\bhd_mb_unlock_\w+_trigger\b", body):
                if not re.search(r"\b%s\b" % trig, body):
                    fail("%s：%s 的 can_recruit 里有别的大类的 hd_mb 触发器" % (label, key))
            else:
                bp, be = doc.pos(cr["vi"]), doc.end(cr["vi"])
                le = doc.line_end(bp)
                if doc.clean[be:le].strip():
                    # 单行 can_recruit = { ... }
                    edits.append((be, be, " %s = yes" % trig))
                else:
                    ind = doc.indent_of(doc.pos(cr["ki"]))
                    unit = "\t" if ("\t" in ind or ind == "") else ind
                    edits.append((le, le, "%s%s%s%s = yes" % (nl, ind, unit, trig)))
            rec["mode"] = "cap_unlock"
        else:
            rec["mode"] = "cap_only"
        recs.append(rec)
    return apply_inserts(text, edits), recs


# ---------------------------------------------------------------- 主流程

def main():
    if not os.path.isdir(os.path.join(VAN, "common")):
        fail("原版目录不对：%s" % VAN)
    outputs = {}  # abs path -> bytes

    # 1. 建筑
    bstats = []
    for rel, spec in [
        ("common/buildings/regular_district_buildings/00_military_district_buildings.txt", MIL_SPEC),
        ("common/buildings/regular_district_buildings/00_tribal_military_district_buildings.txt", TRIBAL_SPEC),
    ]:
        r = process_building_file(rel, spec)
        outputs[os.path.join(MOD, rel)] = r["data"]
        bstats.append(r)

    # 2. 兵种
    van_dir = os.path.join(VAN, "common", "men_at_arms_types")
    mod_dir = os.path.join(MOD, "common", "men_at_arms_types")
    van_files = sorted(f for f in os.listdir(van_dir) if f.endswith(".txt"))
    mod_all = sorted(f for f in os.listdir(mod_dir) if f.endswith(".txt"))
    # 模组目录里由本生成器生成的原版副本，不算模组自有
    mod_own = []
    for f in mod_all:
        t, _, _ = read_text(os.path.join(mod_dir, f))
        if t.startswith(GEN_HEADER):
            if f not in van_files:
                fail("模组兵种目录里有生成器文件头的 %s，但原版已无此文件" % f)
            continue
        mod_own.append(f)
    overlap = set(van_files) & set(mod_own)
    if overlap:
        fail("原版与模组自有兵种文件同名：%s" % sorted(overlap))

    all_recs = []
    for f in van_files:
        text, bom, nl = read_text(os.path.join(van_dir, f))
        new, recs = process_maa_text(text, nl, f, "原版")
        new = GEN_HEADER + nl + new
        check_balance(new, f)
        check_only_insertions_or_max(text, new, f)
        outputs[os.path.join(mod_dir, f)] = encode(new, bom)
        all_recs += recs
    for f in mod_own:
        p = os.path.join(mod_dir, f)
        text, bom, nl = read_text(p)
        new, recs = process_maa_text(text, nl, f, "模组")
        check_balance(new, f)
        if new != text:
            outputs[p] = encode(new, bom)
        all_recs += recs

    seen = {}
    for r in all_recs:
        if r["key"] in seen:
            fail("兵种键重复：%s（%s 与 %s）" % (r["key"], seen[r["key"]], r["file"]))
        seen[r["key"]] = r["file"]

    # 3. 豁免触发器
    nl = "\r\n"
    exempt = [r["key"] for r in all_recs if r["mode"] == "exempt"]
    s = "# 由 tools/hd_maa_buildings/gen.py 生成，勿手改" + nl
    s += "# 兵团作用域：是否属于豁免兵种（专属兵、勋号兵等，不受自动裁撤影响）" + nl
    s += "hd_mb_regiment_exempt_trigger = {" + nl + "\tOR = {" + nl
    s += "".join("\t\tis_maa_type = %s%s" % (k, nl) for k in exempt)
    s += "\t}" + nl + "}" + nl
    check_balance(s, "hd_mb_generated_triggers.txt")
    outputs[os.path.join(MOD, "common", "scripted_triggers", "hd_mb_generated_triggers.txt")] = encode(s, True)

    # 4. 清单
    mode_name = {"exempt": "豁免", "cap_unlock": "设上限+加解锁", "cap_only": "仅设上限（革新解锁）"}
    md = ["# 兵种处理清单（兵种接入建筑 hd_mb）", "",
          "由 tools/hd_maa_buildings/gen.py 生成，勿手改。", "",
          "| 兵种键 | 来源 | 文件 | 大类 | 处理方式 | 原 max |",
          "|---|---|---|---|---|---|"]
    for r in all_recs:
        md.append("| %s | %s | %s | %s | %s | %s |" % (r["key"], r["source"], r["file"], r["cat"],
                                                       mode_name[r["mode"]], r["orig_max"] or ""))
    md += ["", "## 汇总", ""]
    for mkey in ["exempt", "cap_unlock", "cap_only"]:
        n = sum(1 for r in all_recs if r["mode"] == mkey)
        nv = sum(1 for r in all_recs if r["mode"] == mkey and r["source"] == "原版")
        md.append("- %s：%d（原版 %d，模组 %d）" % (mode_name[mkey], n, nv, n - nv))
    md.append("- 合计：%d" % len(all_recs))
    md.append("")
    md.append("### 按大类（非豁免）")
    md.append("")
    for c in CATEGORIES:
        n = sum(1 for r in all_recs if r["cat"] == c and r["mode"] != "exempt")
        md.append("- %s：%d" % (c, n))
    md.append("")
    outputs[os.path.join(MOD, "docs", "兵种接入建筑", "兵种处理清单.md")] = "\n".join(md).encode("utf-8")

    # 落盘
    changed = []
    for p, data in outputs.items():
        old = None
        if os.path.exists(p):
            with open(p, "rb") as f:
                old = f.read()
        if old == data:
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "wb") as f:
            f.write(data)
        changed.append(os.path.relpath(p, MOD))

    print("建筑文件：")
    for r in bstats:
        print("  %s：原 %d 行，新增 %d 行（含文件头 1 行），无非新增改动" % (r["rel"], r["orig_lines"], r["added"] + 1))
    for mkey in ["exempt", "cap_unlock", "cap_only"]:
        print("%s：%d" % (mode_name[mkey], sum(1 for r in all_recs if r["mode"] == mkey)))
    print("仅设上限（革新解锁）：" + ", ".join(r["key"] for r in all_recs if r["mode"] == "cap_only"))
    print("模组兵种原 max：" + ", ".join("%s→%s" % (r["key"], r["orig_max"]) for r in all_recs
                                       if r["source"] == "模组" and r["mode"] != "exempt" and r["orig_max"]))
    print("本次写入 %d 个文件：" % len(changed))
    for c in changed:
        print("  " + c)


def check_only_insertions_or_max(orig, new, label):
    """原版兵种副本：除文件头和插入行外，不应有改动（原版没有 max 行，故不应出现替换）。"""
    check_only_insertions(orig, new, label)


if __name__ == "__main__":
    try:
        main()
    except GenError as ex:
        print("错误：" + str(ex), file=sys.stderr)
        sys.exit(1)
