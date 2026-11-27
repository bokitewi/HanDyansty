import re, sys
MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
ev = MOD + r"\events\zz_hd_nuo_imperial_events_b.txt"
raw = open(ev, "rb").read()
if not raw.startswith(b"\xef\xbb\xbf"):
    open(ev, "wb").write(b"\xef\xbb\xbf" + raw); print("BOM added to events")
txt = open(ev, encoding="utf-8-sig").read()
# brace balance ignoring comments
depth = 0; mn = 0
for ln, line in enumerate(txt.splitlines(), 1):
    code = line.split("#", 1)[0]
    for ch in code:
        if ch == "{": depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0: print("negative at", ln); sys.exit(1)
print("brace depth end:", depth)
# top-level blocks
top = re.findall(r"^(\S+) = \{", txt, re.M)
print("top-level:", top)
code = "\n".join(l.split("#", 1)[0] for l in txt.splitlines())
refs = set(re.findall(r"\b(hd_nuo_imperial\.\d{4}\.[A-Za-z_.]+)", code))
refs = {r.rstrip(".") for r in refs}
locs = {}
for lang, path in (("zh", r"\localization\simp_chinese\zz_hd_nuo_imperial_b_l_simp_chinese.yml"), ("en", r"\localization\english\zz_hd_nuo_imperial_b_l_english.yml")):
    b = open(MOD + path, "rb").read()
    print(lang, "BOM", b.startswith(b"\xef\xbb\xbf"))
    keys = {}
    for line in b.decode("utf-8-sig").splitlines()[1:]:
        m = re.match(r'^ ([\w.]+):0 "(.*)"$', line)
        if m:
            keys[m.group(1)] = m.group(2)
            if '"' in m.group(2): print("quote in", m.group(1))
        elif line.strip() and not line.strip().startswith("#"):
            print("bad line", lang, line[:60])
    locs[lang] = keys
print("missing zh:", sorted(refs - set(locs["zh"])))
print("missing en:", sorted(refs - set(locs["en"])))
print("zh-en diff:", set(locs["zh"]) ^ set(locs["en"]))
print("unused:", sorted(set(locs["zh"]) - refs))
# other framework refs used
print("framework/scripted refs:", sorted(set(re.findall(r"\b(hd_[a-z_]+_(?:trigger|effect))\b", code))))
