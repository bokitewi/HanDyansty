# 本地化重复键清理（2026-11-25）：读 logs/error.log 的 Duplicate localization key 报错，逐条处理本mod一侧。
#   - 与原版同文 → 删本mod那行（原版已提供）
#   - 与原版不同：
#       人名键（键尾为 Unicode 码位，如 Hong_9E3F）→ 哪边与码位一致留哪边；本mod对 → 挪进 replace 覆盖；原版对 → 删本mod行
#       其他键（界面/官名等本mod有意改写）→ 挪进 replace 覆盖
#   - 两边都是本mod文件且同文 → 删第二个文件里的；不同文 → 只列报告
# 用法：python tools/dedupe_loc_keys.py [--apply]
import re, os, sys
MOD = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
VANILLA = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
LOG = os.path.join(os.path.dirname(os.path.dirname(MOD)), 'logs', 'error.log')
APPLY = '--apply' in sys.argv
LINE = re.compile(r'^[ \t]*([\w\.\-]+):\d*[ \t]*"(.*)"[^"]*$')

def is_mod(p): return os.path.exists(os.path.join(MOD, p))
_c = {}
def values(path):
    full = os.path.join(MOD, path) if is_mod(path) else os.path.join(VANILLA, path)
    if full not in _c:
        d = {}
        if os.path.exists(full):
            for l in open(full, encoding='utf-8-sig', errors='replace'):
                m = LINE.match(l.rstrip('\r\n'))
                if m: d.setdefault(m.group(1), m.group(2))
        _c[full] = d
    return _c[full]

def expected_name(k):
    parts = re.findall(r'_([0-9A-F]{4,5})(?=_|$)', k)
    if not parts or not re.match(r'^[A-Za-z]+(_[0-9A-F]{4,5})+$', k): return None
    try: return ''.join(chr(int(h, 16)) for h in parts)
    except ValueError: return None

dups = []
for l in open(LOG, encoding='utf-8', errors='replace'):
    m = re.search(r"Key '([^']+)' is defined in both '([^']+)' and '([^']+)'", l)
    if m: dups.append(m.groups())

delete = {}   # mod file -> set(keys)
move = {}     # lang -> [(key, value, from_file)]
report = []; stat = {}
def act(kind): stat[kind] = stat.get(kind, 0) + 1
for k, a, b in dups:
    ma, mb = is_mod(a), is_mod(b)
    va, vb = values(a).get(k), values(b).get(k)
    if ma and mb:
        if va == vb: delete.setdefault(b, set()).add(k); act('本mod互重同文→删后者')
        else: report.append(f'本mod互重且不同文，未动：{k} | {a}「{va}」 | {b}「{vb}」'); act('本mod互重不同文→未动')
        continue
    if not (ma or mb):
        report.append(f'两边都不在本mod：{k} {a} {b}'); continue
    modf, vanf = (a, b) if ma else (b, a)
    mv, vv = values(modf).get(k), values(vanf).get(k)
    if mv == vv:
        delete.setdefault(modf, set()).add(k); act('与原版同文→删本mod行'); continue
    exp = expected_name(k)
    lang = re.search(r'_l_(\w+)\.yml$', modf).group(1)
    if exp is not None:
        if mv == exp:
            move.setdefault(lang, []).append((k, mv, modf)); delete.setdefault(modf, set()).add(k); act('人名本mod对→挪 replace')
        elif vv == exp:
            delete.setdefault(modf, set()).add(k); act('人名原版对→删本mod行')
        else:
            # 码位为繁体、本mod写对应简体的情况（如 蘊之→蕴之，原版误作 芸之）：以本mod为准
            move.setdefault(lang, []).append((k, mv, modf)); delete.setdefault(modf, set()).add(k)
            report.append(f'人名两边都与码位不符，按本mod覆盖：{k} 期望「{exp}」 本mod「{mv}」 原版「{vv}」'); act('人名都不符→按本mod挪 replace')
    else:
        move.setdefault(lang, []).append((k, mv, modf)); delete.setdefault(modf, set()).add(k); act('本mod改写→挪 replace')
        report.append(f'挪 replace 覆盖原版：{k} 本mod「{mv}」 原版「{vv}」（{modf}）')

for kk, v in stat.items(): print(kk, v)
for r in report: print(' ', r)
if APPLY:
    for f, keys in delete.items():
        p = os.path.join(MOD, f); raw = open(p, 'rb').read()
        bom = raw.startswith(b'\xef\xbb\xbf'); crlf = b'\r\n' in raw
        lines = raw.decode('utf-8-sig').replace('\r\n', '\n').split('\n')
        out = [l for l in lines if not ((m := LINE.match(l)) and m.group(1) in keys)]
        s = '\n'.join(out)
        if crlf: s = s.replace('\n', '\r\n')
        open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + s.encode('utf-8'))
    for lang, items in move.items():
        p = os.path.join(MOD, 'localization', lang, 'replace', f'zz_hd_dedupe_overrides_l_{lang}.yml')
        os.makedirs(os.path.dirname(p), exist_ok=True)
        old = []
        if os.path.exists(p):
            old = [l for l in open(p, encoding='utf-8-sig').read().split('\n')[1:] if l.strip()]
        have = {LINE.match(l).group(1) for l in old if LINE.match(l)}
        new = [f' {k}:0 "{v}"  # 自 {f}' for k, v, f in items if k not in have]
        open(p, 'w', encoding='utf-8-sig', newline='\n').write(f'l_{lang}:\n' + '\n'.join(old + new) + '\n')
    print('已写入：删行', sum(len(v) for v in delete.values()), '处，挪 replace', sum(len(v) for v in move.values()), '条')
