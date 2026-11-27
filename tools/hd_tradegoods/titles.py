# Parse mod landed titles -> county info; localization names; EU5 location info
import re, os, glob, json
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
EU5 = r'D:/SteamLibrary/steamapps/common/Europa Universalis V/game'
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')

tok = re.compile(r'#[^\n]*|"[^"]*"|[{}=]|[^\s{}=#"]+')

def parse_titles(text):
    toks = [t for t in tok.findall(text) if not t.startswith('#')]
    counties = {}
    stack = []  # (title)
    i = 0; depth_titles = []
    depth = 0
    title_at_depth = {}
    while i < len(toks):
        t = toks[i]
        if t == '{':
            depth += 1; i += 1; continue
        if t == '}':
            title_at_depth.pop(depth, None)
            depth -= 1; i += 1; continue
        if i + 2 < len(toks) and toks[i + 1] == '=' and toks[i + 2] == '{' and re.match(r'^[ekdcbh]_', t):
            title_at_depth[depth + 1] = t
            i += 3; depth += 1
            continue
        if t == 'province' and i + 2 < len(toks) and toks[i + 1] == '=':
            # owner barony = innermost title
            chain = [title_at_depth[d] for d in sorted(title_at_depth) if d <= depth]
            bar = chain[-1] if chain else None
            cty = next((x for x in reversed(chain) if x.startswith('c_')), None)
            if cty:
                c = counties.setdefault(cty, dict(baronies=[], chain=[x for x in chain if x[0] in 'ekd']))
                c['baronies'].append((bar, int(toks[i + 2])))
            i += 3; continue
        i += 1
    return counties

counties = {}
for f in sorted(glob.glob(os.path.join(MOD, 'common/landed_titles/*.txt'))):
    t = open(f, encoding='utf-8-sig', errors='ignore').read()
    for k, v in parse_titles(t).items():
        v['file'] = os.path.basename(f)
        counties[k] = v
print('counties with provinces', len(counties), 'baronies', sum(len(v['baronies']) for v in counties.values()))

# localization (simp_chinese) for c_/b_/d_/k_ keys
loc = {}
loc_en = {}
for lang, dst in (('simp_chinese', loc), ('english', loc_en)):
    fs = sorted(glob.glob(os.path.join(MOD, 'localization/**/*.yml'), recursive=True))
    fs = [f for f in fs if lang in f]
    fs.sort(key=lambda f: ('replace' in f, f))
    for f in fs:
        for line in open(f, encoding='utf-8-sig', errors='ignore'):
            m = re.match(r'\s*([cbdke]_[A-Za-z0-9_\-]+):\d*\s*"(.*)"', line)
            if m: dst[m.group(1)] = m.group(2)
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
for lang, dst in (('simp_chinese', loc), ('english', loc_en)):
    for f in glob.glob(os.path.join(VAN, 'localization', lang, '*.yml')):
        for line in open(f, encoding='utf-8-sig', errors='ignore'):
            m = re.match(r'\s*([cbdke]_[A-Za-z0-9_\-]+):\d*\s*"(.*)"', line)
            if m and m.group(1) not in dst: dst[m.group(1)] = m.group(2)
for k, v in counties.items():
    v['name'] = loc.get(k, '')
    v['bnames'] = [loc.get(b, '') for b, _ in v['baronies']]
    v['bnames_en'] = [loc_en.get(b, '') for b, _ in v['baronies']]
    v['name_en'] = loc_en.get(k, '')
    v['chain_names'] = [loc.get(x, '') for x in v['chain']]
json.dump(counties, open(os.path.join(SCR, 'mod_counties.json'), 'w'), ensure_ascii=False)

# EU5 location info
tpl = {}
for line in open(os.path.join(EU5, 'in_game/map_data/location_templates.txt'), encoding='utf-8-sig'):
    m = re.match(r'\s*([A-Za-z0-9_]+)\s*=\s*\{(.*)\}', line)
    if not m: continue
    d = dict(re.findall(r'(\w+)\s*=\s*([\w\.]+)', m.group(2)))
    tpl[m.group(1)] = d
zh = {}
for f in glob.glob(os.path.join(EU5, 'main_menu/localization/simp_chinese/**/*.yml'), recursive=True):
    for line in open(f, encoding='utf-8-sig', errors='ignore'):
        m = re.match(r'\s*([A-Za-z0-9_]+):\d*\s*"(.*)"', line)
        if m and m.group(1) in tpl and m.group(1) not in zh: zh[m.group(1)] = m.group(2)
# hierarchy
d = open(os.path.join(EU5, 'in_game/map_data/definitions.txt'), encoding='utf-8-sig').read()
toks = [t for t in tok.findall(d) if not t.startswith('#')]
path = []; hier = {}
i = 0
while i < len(toks):
    t = toks[i]
    if i + 2 < len(toks) and toks[i + 1] == '=' and toks[i + 2] == '{':
        path.append(t); i += 3; continue
    if t == '}':
        path.pop(); i += 1; continue
    if t in ('=', '{') or t in ('yes', 'no'): i += 1; continue
    if t in tpl: hier[t] = list(path)
    i += 1
for k in tpl:
    tpl[k]['zh'] = zh.get(k, '')
    tpl[k]['hier'] = hier.get(k, [])
json.dump(tpl, open(os.path.join(SCR, 'eu5_locs.json'), 'w'), ensure_ascii=False)
print('eu5 locs', len(tpl), 'zh', len(zh), 'hier', len(hier))
