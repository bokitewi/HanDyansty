# 原版副本三方合并（2026-11-25 适配 1.21.0.3）
# 用法：python tools/vanilla_3way_merge.py <文件清单> <缓存目录> <输出目录>
# 对清单中每个与原版同路径的 mod 文件：从 jesec/ck3-mod-base 取多个旧版本，挑与 mod 差异最小者为底本，
# 用 git merge-file 把 mod 自改部分合到本机 1.21 原版上；结果写入输出目录，不直接改 mod。
import sys, os, re, subprocess, difflib, urllib.request, json
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
BASES = [('1.20.1.2','d4cbb838b565a9f380a4bbee3c78281099fe0576'),('1.20.0.2','9c97d375a15827fd24f3676731e57f2e93ca2a70'),
         ('1.19.0.6','3b2b243d957a12a5ec38d30295c5edfc12269cdf'),('1.18.4','a7d90e760bfc'),('1.18.2','27abc8e8321b'),
         ('1.17.1','872884ce57af'),('1.16.2.3','bc258c75cbda'),('1.15.0.2','419721243ccb'),('1.14.3','1a2cab7dd7cf'),('1.13.2','a154c37aa579')]
lst, cache, out = sys.argv[1:4]
def read(p):
    if not os.path.exists(p): return None
    b = open(p,'rb').read()
    return b.decode('utf-8-sig', errors='replace').replace('\r\n','\n').replace('\r','\n')
def fetch(ver, sha, f):
    p = os.path.join(cache, ver, f)
    if os.path.exists(p): return read(p) if os.path.getsize(p) else None
    os.makedirs(os.path.dirname(p), exist_ok=True)
    try:
        data = urllib.request.urlopen(f'https://raw.githubusercontent.com/jesec/ck3-mod-base/{sha}/base/game/{f}', timeout=60).read()
    except Exception:
        data = b''
    open(p,'wb').write(data)
    return read(p) if data else None
def norm(t): return [l for l in (re.sub(r'\s+',' ',re.sub(r'#.*','',x)).strip() for x in t.split('\n')) if l]
def dist(a, b):
    sm = difflib.SequenceMatcher(None, norm(a), norm(b), autojunk=False)
    return sum(max(i2-i1, j2-j1) for t,i1,i2,j1,j2 in sm.get_opcodes() if t != 'equal')
report = []
for f in open(lst, encoding='utf-8').read().split():
    mod = read(f); new = read(os.path.join(VAN, f))
    best = None
    for ver, sha in BASES:
        b = fetch(ver, sha, f)
        if b is None: continue
        d = dist(b, mod)
        if best is None or d < best[0]: best = (d, ver, b)
        if d == 0: break
    if best is None:
        report.append({'file': f, 'action': 'no_base'}); continue
    d, ver, base = best
    if d == 0:
        report.append({'file': f, 'action': 'delete', 'base': ver}); continue
    tmp = os.path.join(out, '_tmp'); os.makedirs(tmp, exist_ok=True)
    for n, t in (('mod', mod), ('base', base), ('new', new)):
        open(os.path.join(tmp, n), 'w', encoding='utf-8', newline='\n').write(t)
    r = subprocess.run(['git','merge-file','-p','-L','mod','-L','base_'+ver,'-L','vanilla_1.21',
                        os.path.join(tmp,'mod'), os.path.join(tmp,'base'), os.path.join(tmp,'new')], capture_output=True)
    merged = r.stdout.decode('utf-8')
    conflicts = merged.count('\n<<<<<<< mod') + merged.startswith('<<<<<<< mod')
    op = os.path.join(out, f); os.makedirs(os.path.dirname(op), exist_ok=True)
    open(op, 'w', encoding='utf-8', newline='\n').write(merged)
    report.append({'file': f, 'action': 'merge', 'base': ver, 'mod_edits': d, 'conflicts': conflicts})
json.dump(report, open(os.path.join(out, '_report.json'),'w',encoding='utf-8'), ensure_ascii=False, indent=1)
for r in report: print(r)
