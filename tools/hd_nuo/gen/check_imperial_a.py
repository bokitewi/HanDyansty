import re, os
MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
ev = os.path.join(MOD, r"events\zz_hd_nuo_imperial_events_a.txt")
zh = os.path.join(MOD, r"localization\simp_chinese\zz_hd_nuo_imperial_a_l_simp_chinese.yml")
en = os.path.join(MOD, r"localization\english\zz_hd_nuo_imperial_a_l_english.yml")
for p in (ev, zh, en):
    b = open(p, "rb").read()
    print(os.path.basename(p), "BOM", b[:3] == b"\xef\xbb\xbf")
t = open(ev, encoding="utf-8-sig").read()
# brace balance ignoring comments
depth = 0; mind = 0
for ln, line in enumerate(t.splitlines(), 1):
    s = line.split("#", 1)[0]
    for c in s:
        if c == "{": depth += 1
        elif c == "}":
            depth -= 1
            if depth < 0: print("negative at", ln); depth = 0
print("brace depth end", depth)
# top-level blocks
refs = set(re.findall(r"\b(?:name|title|desc)\s*=\s*(hd_nuo_imperial\.[0-9a-z_.]+)", t))
def keys(p):
    d = {}
    for line in open(p, encoding="utf-8-sig"):
        m = re.match(r'^ ([^\s#:]+):0 "(.*)"\s*$', line)
        if m: d[m.group(1)] = m.group(2)
        elif line.strip() and not line.startswith("l_") and not line.strip().startswith("#"):
            print("BAD LINE", p, line[:60])
    return d
kz, ke = keys(zh), keys(en)
print("zh", len(kz), "en", len(ke), "same set", set(kz) == set(ke))
print("refs missing in zh:", sorted(refs - set(kz)))
print("loc keys unreferenced:", sorted(set(kz) - refs))
for d in (kz, ke):
    for k, v in d.items():
        for b in '"$[]#§':
            if b in v: print("BAD CHAR", b, k)
# events defined
print("events:", re.findall(r"^(hd_nuo_imperial\.\d+) = \{", t, re.M))
# setup first line in immediate
for m in re.finditer(r"immediate = \{\n\t\t(.*)", t):
    if "hd_nuo_event_setup_effect" not in m.group(1): print("immediate first line not setup:", m.group(1))
# options without ai_chance
for ev_m in re.finditer(r"option = \{(.*?)\n\t\}", t, re.S):
    if "ai_chance" not in ev_m.group(1): print("option without ai_chance")
