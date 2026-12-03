# -*- coding: utf-8 -*-
"""资源与中文本地化离线检查（2026-11-30 日志修复）。

检查三类问题，对应 error.log 里的：
  1. pdxassetutil  Duplicate texture 'x.dds' found        —— gfx/models 下同名 dds（按文件名全局查找，互相遮蔽）
  2. gfx_dds_loader Expected more data in the texture mipmaps —— DDS 头声明的 mip 链比数据长
  3. pdx_localize / localization_reader                    —— 简中 yml 重键、断行、引号、BOM

用法:
  python tools/hd_res_loc_check/check_res_loc.py            # 汇总 + 列出问题，有问题时退出码 1
  python tools/hd_res_loc_check/check_res_loc.py --json OUT  # 另存明细 JSON（贴图分组含哈希与 .asset 引用）

加载顺序按本 playset：原版 → HanDyansty → HanJIn_Clothes → 营造法式(3680914955) → 3842999833。
同相对路径的文件后加载者覆盖先加载者（不算重名）；只报告至少涉及本组两个 mod 之一的项目。
"""
import hashlib
import json
import os
import re
import struct
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.normpath(os.path.join(HERE, '..', '..'))
MODDIR = os.path.dirname(MOD)
# --mod-root DIR：用别处的 HanDyansty 副本（如 git archive HEAD 解出的基线）代替本目录
if '--mod-root' in sys.argv:
    MOD = sys.argv[sys.argv.index('--mod-root') + 1]
GAME = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
WS = r'D:/SteamLibrary/steamapps/workshop/content/1158310'
ROOTS = [
    ('vanilla', GAME),
    ('HanDyansty', MOD),
    ('HanJIn_Clothes', os.path.join(MODDIR, 'HanJIn_Clothes')),
    ('ws3680914955', os.path.join(WS, '3680914955')),
    ('ws3842999833', os.path.join(WS, '3842999833')),
]
OURS = {'HanDyansty', 'HanJIn_Clothes'}


def walk(root, sub, exts):
    base = os.path.join(root, sub)
    if not os.path.isdir(base):
        return
    for dp, dns, fns in os.walk(base):
        for fn in fns:
            if fn.lower().endswith(exts):
                full = os.path.join(dp, fn)
                yield os.path.relpath(full, root).replace('\\', '/'), full


def effective(sub, exts):
    """相对路径 -> (所有者, 绝对路径)，后加载覆盖先加载。"""
    eff = {}
    for owner, root in ROOTS:
        for rel, full in walk(root, sub, exts):
            eff[rel.lower()] = (owner, full, rel)
    return eff


def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


# ---------------------------------------------------------------- 1 重名贴图
def check_dup_textures():
    eff = effective('gfx/models', ('.dds',))
    groups = defaultdict(list)
    for rel_l, (owner, full, rel) in eff.items():
        groups[os.path.basename(rel_l)].append((owner, rel, full))
    dups = {k: v for k, v in groups.items() if len(v) > 1 and any(o in OURS for o, _, _ in v)}
    return dups


def asset_refs(names):
    """在 gfx 下所有生效 .asset 里找引用了这些贴图名的文件。"""
    eff = effective('gfx', ('.asset',))
    refs = defaultdict(list)
    pat = re.compile(r'"([^"\s]+\.dds)"', re.I)
    for rel_l, (owner, full, rel) in eff.items():
        try:
            txt = open(full, encoding='utf-8-sig', errors='replace').read()
        except OSError:
            continue
        for m in set(x.lower() for x in pat.findall(txt)):
            b = os.path.basename(m)
            if b in names:
                refs[b].append((owner, rel))
    return refs


# ---------------------------------------------------------------- 2 DDS mip 长度
BC = {b'DXT1': 8, b'DXT3': 16, b'DXT5': 16, b'ATI1': 8, b'ATI2': 16, b'BC4U': 8, b'BC5U': 16}


def dds_problem(path):
    with open(path, 'rb') as f:
        b = f.read()
    if len(b) < 128 or b[:4] != b'DDS ':
        return None  # PNG 等改扩展名的文件引擎按内容识别，不属本项
    h, w = struct.unpack_from('<II', b, 12)
    mips = struct.unpack_from('<I', b, 28)[0] or 1
    fourcc = b[84:88]
    off = 128
    if fourcc == b'DX10':
        return None  # 本组无此类，跳过
    if fourcc in BC:
        bs = BC[fourcc]

        def size(ww, hh):
            return max(1, (ww + 3) // 4) * max(1, (hh + 3) // 4) * bs
    elif fourcc == b'\0\0\0\0':
        bpp = struct.unpack_from('<I', b, 88)[0]

        def size(ww, hh):
            return ww * hh * bpp // 8
    else:
        return None
    def chain(w0, h0):
        t, ww, hh = 0, w0, h0
        for _ in range(mips):
            t += size(ww, hh)
            ww, hh = max(1, ww // 2), max(1, hh // 2)
        return t
    need = chain(w, h)
    # 引擎实测（gfx_dds_loader）：块压缩图先把首级边长补齐到 4 的倍数再逐级减半推算 mip 链。
    # 70x70 DXT5 7 级：标准 6992 字节，补齐 72x72 推算 7072 → 报 Expected more data；
    # 原版 85x86 / 1707x621 两种算法恰好相等，不报。
    if fourcc in BC:
        need = max(need, chain((w + 3) // 4 * 4, (h + 3) // 4 * 4))
    have = len(b) - off
    if have < need:
        return f'数据 {have} < 引擎推算 mip 链 {need}（{w}x{h} {fourcc.decode(errors="replace")} mips={mips}）'
    return None


def check_dds():
    out = []
    for owner, root in ROOTS:
        if owner not in OURS:
            continue
        for rel, full in walk(root, 'gfx', ('.dds',)):
            p = dds_problem(full)
            if p:
                out.append((owner, rel, p))
    return out


# ---------------------------------------------------------------- 3 简中 yml
# 引擎（localization_reader）规则：键名不得含 $ [ ] 等；键后须有冒号；值以 " 开头并在同一行内以 " 收尾。
KEYSTART = re.compile(r'^\s*([^\s:"#$\[\]]+):(\d*)\s*"(.*)$')


def parse_yml(full):
    """返回 (keys[(key, lineno)], problems[str])。"""
    probs = []
    raw = open(full, 'rb').read()
    if not raw.startswith(b'\xef\xbb\xbf'):
        probs.append('缺 UTF-8 BOM')
    try:
        txt = raw.decode('utf-8-sig')
    except UnicodeDecodeError as e:
        return [], [f'非 UTF-8：{e}']
    lines = txt.splitlines()
    keys = []
    header = False
    for i, ln in enumerate(lines, 1):
        s = ln.strip()
        if not s or s.startswith('#'):
            continue
        if not header:
            if re.match(r'^l_simp_chinese:\s*(#.*)?$', s):
                header = True
                continue
            probs.append(f'第{i}行 缺 l_simp_chinese: 表头')
            header = True
            continue
        m = KEYSTART.match(ln)
        if m:
            keys.append((m.group(1), i))
            if '"' not in m.group(3):
                probs.append(f'第{i}行 引号未闭合/值断行：{s[:60]}')
        else:
            probs.append(f'第{i}行 非键值行（会被当键名解析）：{s[:60]}')
    return keys, probs


def check_loc():
    eff = {}
    for owner, root in ROOTS:
        for rel, full in walk(root, 'localization', ('.yml',)):
            r = rel.lower()
            if '/simp_chinese/' not in r and not r.startswith('localization/simp_chinese'):
                continue
            eff[r] = (owner, full, rel)
    syntax, defs = [], defaultdict(list)
    for r, (owner, full, rel) in eff.items():
        keys, probs = parse_yml(full)
        if owner in OURS:
            for p in probs:
                syntax.append((owner, rel, p))
        rep = '/replace/' in r
        for k, ln in keys:
            defs[(k, rep)].append((owner, rel, ln))
    dups = []
    for (k, rep), lst in defs.items():
        files = {x[1] for x in lst}
        if len(lst) > 1 and any(o in OURS for o, _, _ in lst):
            dups.append((k, 'replace' if rep else 'normal', lst, len(files) == 1))
    return syntax, dups


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    js = None
    if '--json' in sys.argv:
        js = sys.argv[sys.argv.index('--json') + 1]
    tex = check_dup_textures()
    n_tex_pairs = sum(len(v) - 1 for v in tex.values())
    dds = check_dds()
    syn, dups = check_loc()
    print(f'[1] 重名贴图：{len(tex)} 组，{n_tex_pairs} 条（对应 log Duplicate texture 条数）')
    for name, lst in sorted(tex.items()):
        print(f'  {name}: ' + ' | '.join(f'{o}:{r}' for o, r, _ in lst))
    print(f'[2] DDS mip 长度问题：{len(dds)}')
    for o, r, p in dds:
        print(f'  {o}:{r} — {p}')
    print(f'[3a] 简中 yml 语法问题：{len(syn)}')
    for o, r, p in syn:
        print(f'  {o}:{r} — {p}')
    normal = [d for d in dups if d[1] == 'normal']
    info = [d for d in dups if d[1] != 'normal']
    print(f'[3b] 简中重键（非 replace 目录，引擎报 Duplicate localization key）：{len(normal)}')
    for k, kind, lst, same in sorted(normal):
        print(f'  {k}{"（同文件内）" if same else ""}: ' + ' | '.join(f'{o}:{r}:{ln}' for o, r, ln in lst))
    print(f'[info] replace 目录内重复（引擎不报，不计入合计）：{len(info)}')
    for k, kind, lst, same in sorted(info):
        print(f'  {k} [{kind}{"，同文件内" if same else ""}]: ' + ' | '.join(f'{o}:{r}:{ln}' for o, r, ln in lst))
    if js:
        refs = asset_refs(set(tex))
        detail = {name: {'files': [{'owner': o, 'rel': r, 'md5': md5(f)} for o, r, f in lst],
                         'asset_refs': refs.get(name, [])} for name, lst in tex.items()}
        with open(js, 'w', encoding='utf-8') as f:
            json.dump({'textures': detail, 'dds': dds, 'yml_syntax': syn,
                       'yml_dups': [(k, kind, lst) for k, kind, lst, _ in dups]}, f, ensure_ascii=False, indent=1)
    total = n_tex_pairs + len(dds) + len(syn) + len(normal)
    print(f'合计 {total}')
    return 1 if total else 0


if __name__ == '__main__':
    sys.exit(main())
