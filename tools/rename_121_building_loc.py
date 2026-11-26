# 1.21 建筑本地化键改名（2026-11-25）
# 1.21 原版把建筑等级名/描述键从 building_X / building_X_desc 改成 X / X_desc（building_type_X 不变），旧键不再被读取。
# 本工具把本mod本地化里 building_<建筑键>[_desc] 原地改名为 <建筑键>[_desc]，并把文本中的 $building_<建筑键>[_desc]$ 引用同步改掉。
#   - 新键已存在且旧键只是指向它（或文字相同）→ 删掉旧行
#   - 新键已存在而文字不同 → 不动，列入报告
#   - 新键只在原版存在（本mod覆盖原版文字）→ 照改（mod 后加载覆盖原版），列入报告
# 用法：python tools/rename_121_building_loc.py [--apply]   不带 --apply 只出报告
import re, glob, os, sys
MOD = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
VANILLA = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
LANGS = ('simp_chinese', 'english', 'japanese', 'korean')
APPLY = '--apply' in sys.argv
LINE = re.compile(r'^([ \t]+)([\w\.\-]+):(\d*)([ \t]*)"(.*)"([^\n"]*)$')

def bkeys(root):
    s = set()
    for f in glob.glob(root + '/common/buildings/**/*.txt', recursive=True):
        s |= set(re.findall(r'^([A-Za-z_0-9]+)\s*=\s*\{', open(f, encoding='utf-8-sig', errors='replace').read(), re.M))
    return s
B = bkeys(MOD) | bkeys(VANILLA)

def target(k):
    """building_X / building_X_desc -> X / X_desc；非建筑键返回 None"""
    if not k.startswith('building_') or k.startswith('building_type_'):
        return None
    x = k[len('building_'):]
    if x in B: return x
    if x.endswith('_desc') and x[:-5] in B: return x
    return None

REF = re.compile(r'\$building_([\w\.\-]+?)\$')
def fix_refs(v):
    def r(m):
        t = target('building_' + m.group(1))
        return '$' + t + '$' if t else m.group(0)
    return REF.sub(r, v)

def lang_files(root, lang):
    return [f for f in glob.glob(root + '/localization/**/*.yml', recursive=True) if f'_l_{lang}.yml' in os.path.basename(f) or f'{os.sep}{lang}{os.sep}' in f or f'/{lang}/' in f.replace(os.sep, '/')]

def load(root, lang):
    d = {}
    for f in lang_files(root, lang):
        for line in open(f, encoding='utf-8-sig', errors='replace'):
            m = LINE.match(line.rstrip('\r\n'))
            if m: d.setdefault(m.group(2), m.group(5))
    return d

report = []
for lang in LANGS:
    mod = load(MOD, lang); van = load(VANILLA, lang)
    n_ren = n_del = n_ref = n_conf = n_van = 0
    for f in lang_files(MOD, lang):
        raw = open(f, 'rb').read()
        bom = raw.startswith(b'\xef\xbb\xbf'); crlf = b'\r\n' in raw
        text = raw.decode('utf-8-sig', errors='replace').replace('\r\n', '\n')
        out = []; changed = False
        for line in text.split('\n'):
            m = LINE.match(line)
            if not m:
                out.append(line); continue
            ind, k, num, sp, v, tail = m.groups()
            nv = fix_refs(v)
            if nv != v: n_ref += 1
            t = target(k)
            if t:
                if t in mod:
                    if mod[t] == v or v == f'${t}$' or fix_refs(v) == mod[t]:
                        n_del += 1; changed = True; continue
                    n_conf += 1; report.append(f'[{lang}] 冲突未改 {k} -> {t}: 旧「{v[:30]}」 新「{mod[t][:30]}」 ({os.path.relpath(f, MOD)})')
                    t = None
                elif t in van:
                    n_van += 1; report.append(f'[{lang}] 覆盖原版 {t}（{os.path.relpath(f, MOD)}）')
            if t:
                n_ren += 1; k = t
            nl = f'{ind}{k}:{num}{sp}"{nv}"{tail}'
            if nl != line: changed = True
            out.append(nl)
        if changed and APPLY:
            s = '\n'.join(out)
            if crlf: s = s.replace('\n', '\r\n')
            with open(f, 'wb') as fh: fh.write((b'\xef\xbb\xbf' if bom else b'') + s.encode('utf-8'))
    print(f'{lang}: 改名 {n_ren}，删冗余旧行 {n_del}，改引用 {n_ref}，冲突未改 {n_conf}，其中覆盖原版 {n_van}')
rp = os.path.join(MOD, 'docs', '1.21适配', '建筑本地化改名报告.txt')
if APPLY:
    open(rp, 'w', encoding='utf-8').write('\n'.join(report) + '\n')
    print('报告：', rp)
else:
    print('\n'.join(report[:40]))
    print('……共', len(report), '条（预演，未写入）')
