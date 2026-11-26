import re, os
MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
evs = ["events/zz_hd_nuo_imperial_events_c.txt", "events/zz_hd_nuo_local_events_a.txt"]
locs = ["localization/simp_chinese/zz_hd_nuo_c_l_simp_chinese.yml", "localization/english/zz_hd_nuo_c_l_english.yml"]
fw_locs = ["localization/simp_chinese/zz_hd_nuo_l_simp_chinese.yml", "localization/english/zz_hd_nuo_l_english.yml"]
for p in evs + locs:
    b = open(os.path.join(MOD, p), "rb").read()
    print(p, "BOM" if b.startswith(b"\xef\xbb\xbf") else "NO BOM")

def keys(p):
    ks = {}
    for line in open(os.path.join(MOD, p), encoding="utf-8-sig"):
        m = re.match(r'^ ([^\s:#]+):\d* "(.*)"\s*$', line)
        if m:
            ks[m.group(1)] = m.group(2)
        elif line.strip() and not line.startswith(("l_", " #")):
            print("BAD LINE", p, line[:80])
    return ks
zh = keys(locs[0]); en = keys(locs[1])
print("zh", len(zh), "en", len(en), "diff", set(zh) ^ set(en))
for k, v in list(zh.items()) + list(en.items()):
    if '"' in v: print("dq", k)
fwzh = keys(fw_locs[0]); fwen = keys(fw_locs[1])

used = set()
for p in evs:
    s = open(os.path.join(MOD, p), encoding="utf-8-sig").read()
    s_nc = "\n".join(l.split("#")[0] for l in s.splitlines())
    depth = 0; mind = 0
    for i, ch in enumerate(s_nc):
        if ch == "{": depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0: print("negative depth", p, i)
    print(p, "final depth", depth)
    for m in re.finditer(r'\b(?:name|title|desc|custom_tooltip)\s*=\s*([A-Za-z0-9_.]+)', s_nc):
        used.add(m.group(1))
    # scripted effect tooltips from framework
    for m in re.finditer(r'hd_nuo_score_(up|down)_effect = \{ VALUE = (\d+)', s_nc):
        used.add(f"hd_nuo_score_{m.group(1)}_{m.group(2)}_tt")
    for m in re.finditer(r'hd_nuo_popular_(up|down)_effect = \{ VALUE = (\d+)', s_nc):
        used.add(f"hd_nuo_popular_{m.group(1)}_{m.group(2)}_tt")
    for m in re.finditer(r'ITEM = (peach|reed)', s_nc):
        used.add(f"hd_nuo_promise_{m.group(1)}_tt")
    ids = re.findall(r'^(hd_nuo_\w+\.\d+) = \{', s, re.M)
    print("events:", ids)
    # option names per event unique
    for blk in re.split(r'\n(?=hd_nuo_\w+\.\d+ = \{)', s_nc):
        names = re.findall(r'name = (hd_nuo\S+)', blk)
        if len(names) != len(set(names)): print("dup option name", names)
used = {u for u in used if "." in u or u.startswith("hd_nuo")}
for u in sorted(used):
    inzh = u in zh or u in fwzh
    inen = u in en or u in fwen
    if not (inzh and inen):
        print("MISSING loc", u, inzh, inen)
unused = set(zh) - used
print("unused my keys", sorted(unused))
