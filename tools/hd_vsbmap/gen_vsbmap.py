# 原版特殊建筑映射进汉晋春秋（2026-11-26）
# 只放本 mod 还没有的原版特殊地区；用原版自己的建筑与地区定义，不新写定义。
# 依据 placements.json（落点已人工核定，见 docs/原版特殊建筑映射_记录.md）：
#   history/provinces/*.txt                      在落点省份条目里插入 special_district_slot；
#                                                prebuild=always 写不带日期的 districts，prebuild=日期 写带日期的 districts
#   gfx/map/map_object_data/special_building_locators.txt   缺定位点的落点补一个（取省内最靠近质心的像素）
#   TK 重复定义删除（TK_DELETE 列的 17 处）：tk_special_buildings.txt / WJ_121_landmarks.txt 的块 + 各语言本地化键
# 可重复运行（幂等）。游戏运行时拒绝运行。
# 用法：python tools/hd_vsbmap/gen_vsbmap.py
import json, os, re, glob, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.abspath(os.path.join(HERE, '..', '..'))
VANILLA = 'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
TAG = '# 原版映射'

TK_DELETE = ['TK_20_20_DaYanTa', 'TK_20_23_BaiLuDongShuYuan', 'TK_20_23_MaoShanShuYuan', 'TK_20_23_ShiGuShuYuan',
             'TK_20_23_CuLaiShuYuan', 'TK_20_23_LiZeShuYuan', 'TK_20_21_KaiFengHuangCheng', 'TK_20_10_QianLing',
             'TK_20_37_BiLanDu', 'TK_20_21_GongShanCheng', 'TK_20_20_HuangLongSi', 'TK_20_20_YiShiShenGong',
             'TK_20_20_YanDaoShenShe', 'TK_20_37_BoDuoGang', 'TK_20_22_ShiGangPingYuan', 'TK_20_83_ZuoDuJinKuang',
             'TK_20_85_HeTianYuShiKuang']
TKP = re.compile('(?:' + '|'.join(TK_DELETE) + r')(?![A-Za-z])')


def game_running():
    try:
        out = subprocess.run(['tasklist', '/FI', 'IMAGENAME eq ck3.exe'], capture_output=True, text=True).stdout
        return 'ck3.exe' in out.lower()
    except Exception:
        return False


def rd_raw(p):
    raw = open(p, 'rb').read()
    bom = raw.startswith(b'\xef\xbb\xbf')
    nl = '\r\n' if b'\r\n' in raw else '\n'
    t = raw.decode('utf-8-sig').replace('\r\n', '\n')
    return t, bom, nl


def wr_raw(p, t, bom, nl):
    data = t.replace('\n', nl).encode('utf-8')
    if bom: data = b'\xef\xbb\xbf' + data
    open(p, 'wb').write(data)


def block_end(t, i):
    d = 1
    while d and i < len(t):
        c = t[i]
        if c == '#':
            j = t.find('\n', i); i = len(t) if j < 0 else j; continue
        if c == '"':
            j = t.find('"', i + 1); i = len(t) if j < 0 else j + 1; continue
        d += (c == '{') - (c == '}'); i += 1
    return i


def check_defs(P):
    """落点里的地区必须在原版里有定义（本 mod 未遮蔽 special_districts.txt 以外的原版地区文件）"""
    keys = set()
    shadow = {os.path.basename(f) for f in glob.glob(MOD + '/common/districts/*.txt')}
    for f in glob.glob(VANILLA + '/common/districts/*.txt') + glob.glob(MOD + '/common/districts/*.txt'):
        if f.startswith(VANILLA) and os.path.basename(f) in shadow: continue
        keys |= set(re.findall(r'^([A-Za-z_0-9]+)\s*=\s*\{', open(f, encoding='utf-8-sig', errors='ignore').read(), re.M))
    bad = [p['district'] for p in P if p['district'] not in keys]
    if bad: sys.exit('缺地区定义：%s' % bad)


def do_history(P):
    want = {p['pid']: p for p in P}
    done = set()
    for f in sorted(glob.glob(MOD + '/history/provinces/*.txt')):
        t, bom, nl = rd_raw(f)
        changed = False
        for pid, p in want.items():
            m = re.search(r'^%d\s*=\s*\{' % pid, t, re.M)
            if not m: continue
            if pid in done: sys.exit('省份 %d 在多个文件里有条目' % pid)
            done.add(pid)
            end = block_end(t, m.end())
            body = t[m.end():end - 1]
            d = p['district']
            add_head = ''
            if not re.search(r'special_district_slot\s*=\s*%s\b' % d, body):
                add_head += '\n\tspecial_district_slot = %s\t%s：%s（2026-11-26）' % (d, TAG, p['name'])
            pb = p.get('prebuild')
            add_tail = ''
            if pb and not re.search(r'type\s*=\s*%s\b' % d, body):
                line = 'districts = { district = { type = %s level = %d } }' % (d, p.get('level', 1))
                if pb == 'always':
                    add_head += '\n\t' + line
                else:
                    add_tail = '\t%s = { %s }\t%s\n' % (pb, line, TAG)
            if not (add_head or add_tail): continue
            # 插在 "{" 之后（同行注释保留在原位）
            eol = t.find('\n', m.end())
            head_pos = m.end() if t[m.end():eol].strip() == '' else eol
            if t[m.end():eol].strip().startswith('#'): head_pos = eol
            new = t[:head_pos] + add_head + t[head_pos:end - 1]
            if add_tail:
                if not new.endswith('\n'): new += '\n'
                new += add_tail
            t = new + t[end - 1:]
            changed = True
            print('history', os.path.basename(f), pid, d, '预建' if pb else '')
        if changed: wr_raw(f, t, bom, nl)
    miss = set(want) - done
    if miss: sys.exit('找不到省份条目：%s' % sorted(miss))


def do_locators(P):
    from PIL import Image
    import numpy as np
    Image.MAX_IMAGE_PIXELS = None
    f = MOD + '/gfx/map/map_object_data/special_building_locators.txt'
    t, bom, nl = rd_raw(f)
    have = set(int(x) for x in re.findall(r'\bid\s*=\s*(\d+)', t))
    need = [p['pid'] for p in P if p['pid'] not in have]
    if not need: return
    color = {}
    for line in open(MOD + '/map_data/definition.csv', encoding='utf-8-sig', errors='ignore'):
        q = line.strip().split(';')
        if len(q) >= 4 and q[0].isdigit(): color[int(q[0])] = (int(q[1]), int(q[2]), int(q[3]))
    a = np.asarray(Image.open(MOD + '/map_data/provinces.png').convert('RGB'))
    H = a.shape[0]
    add = ''
    for pid in need:
        r, g, b = color[pid]
        ys, xs = np.nonzero((a[..., 0] == r) & (a[..., 1] == g) & (a[..., 2] == b))
        cx, cy = xs.mean(), ys.mean()
        k = int(np.argmin((xs - cx) ** 2 + (ys - cy) ** 2))
        x, y = float(xs[k]), float(ys[k])
        add += ('\t\t{\n\t\t\tid=%d\n\t\t\tposition={ %.6f 0.000000 %.6f }\n\t\t\trotation={ -0.000000 0.000000 -0.000000 1.000000 }\n'
                '\t\t\tscale={ 1.000000 1.000000 1.000000 }\n\t\t}\n') % (pid, x, H - y)
        print('locator', pid, x, H - y)
    m = re.search(r'instances\s*=\s*\{', t)
    end = block_end(t, m.end())
    t = t[:end - 1].rstrip('\t') + add + '\t' + t[end - 1:]
    wr_raw(f, t, bom, nl)


def do_tk_delete():
    for rel in ('common/buildings/tk_special_buildings.txt', 'common/districts/WJ_121_landmarks.txt'):
        f = os.path.join(MOD, rel)
        t, bom, nl = rd_raw(f)
        n = 0
        while True:
            m = next((m for m in re.finditer(r'^([A-Za-z_0-9]+)\s*=\s*\{', t, re.M) if TKP.search(m.group(1))), None)
            if not m: break
            end = block_end(t, m.end())
            # 连同块前紧挨着的注释行与块后的空行一起删
            s = m.start()
            while True:
                ps = t.rfind('\n', 0, s - 1) + 1 if s > 0 else 0
                if s > 0 and t[ps:s - 1].lstrip().startswith('#') and TKP.search(t[ps:s - 1]): s = ps
                else: break
            e = end
            while e < len(t) and t[e] in ' \t': e += 1
            if t[e:e + 1] == '\n': e += 1
            while t[e:e + 1] == '\n' and t[s - 2:s] == '\n\n': e += 1
            t = t[:s] + t[e:]; n += 1
        if n:
            wr_raw(f, t, bom, nl); print('tk 删块', rel, n)
    # 本地化：删键名属于这 17 处的行
    for f in glob.glob(MOD + '/localization/**/*.yml', recursive=True):
        t, bom, nl = rd_raw(f)
        lines = t.split('\n'); keep = []; n = 0
        for ln in lines:
            m = re.match(r'^\s*#?\s*([A-Za-z0-9_\.\-]+):\d*\s', ln)
            if m and TKP.search(m.group(1)): n += 1; continue
            keep.append(ln)
        if n:
            wr_raw(f, '\n'.join(keep), bom, nl); print('tk 删本地化', os.path.relpath(f, MOD), n)


def check_refs():
    """删完后：脚本、事件、本地化 $引用$ 里不应再出现这 17 处"""
    bad = []
    for sub in ('common', 'events', 'gui', 'history', 'localization', 'gfx/map/map_object_data'):
        for f in glob.glob(os.path.join(MOD, sub, '**', '*.*'), recursive=True):
            if not f.endswith(('.txt', '.yml', '.gui')): continue
            t = open(f, encoding='utf-8-sig', errors='ignore').read()
            if TKP.search(t): bad.append(os.path.relpath(f, MOD))
    if bad: print('警告：仍有引用', bad)


if __name__ == '__main__':
    if game_running(): sys.exit('ck3.exe 正在运行，不写文件')
    P = json.load(open(os.path.join(HERE, 'placements.json'), encoding='utf-8'))
    check_defs(P)
    do_history(P)
    do_locators(P)
    do_tk_delete()
    check_refs()
