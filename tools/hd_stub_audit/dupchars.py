"""历史人物重复 ID 检查（按引擎实际加载模型：replace_path 不递归子目录）。

用法（在本目录）：
  python -I dupchars.py                         # 当前 descriptor.mod
  python -I dupchars.py --descriptor 某.mod     # 换描述符（例如 git show HEAD:descriptor.mod 存到临时目录）
  python -I dupchars.py --van 夹具/van --mod 夹具/mod --descriptor 夹具/descriptor.mod
退出码：有重复 ID 时为 1。
"""
import os, re, sys, argparse
sys.path.insert(0, os.path.dirname(__file__))
from audit import VAN, MOD, load_replace, replaced

SUB = 'history/characters'
TOK = re.compile(r'#[^\n]*|"[^"]*"|\{|\}|([A-Za-z0-9_\-\.]+)\s*=\s*\{')


def effective_files(sub, replace, van=VAN, mod=MOD):
    """{相对路径: (来源, 绝对路径)}；mod 同名文件遮蔽原版，原版文件只在其所在目录被 replace_path 声明时屏蔽。"""
    files = {}
    for tag, root in (('van', van), ('mod', mod)):
        base = os.path.join(root, sub)
        for dp, dn, fn in os.walk(base):
            for f in fn:
                if not f.endswith('.txt'):
                    continue
                ab = os.path.join(dp, f)
                rel = os.path.relpath(ab, root).replace(os.sep, '/')
                if tag == 'van' and replaced(rel, replace):
                    continue
                files[rel] = (tag, ab)
    return files


def top_ids(path):
    t = open(path, encoding='utf-8-sig', errors='replace').read()
    d, out = 0, []
    for m in TOK.finditer(t):
        s = m.group(0)
        if s[0] in '#"':
            continue
        if s == '{':
            d += 1
        elif s == '}':
            d = max(d - 1, 0)
        else:
            if d == 0:
                out.append((m.group(1), t.count('\n', 0, m.start()) + 1))
            d += 1
    return out


def duplicates(files):
    seen = {}
    for rel in sorted(files):
        tag, ab = files[rel]
        for k, ln in top_ids(ab):
            seen.setdefault(k, []).append(f'{tag}:{rel}:{ln}')
    return {k: v for k, v in seen.items() if len(v) > 1}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--descriptor')
    ap.add_argument('--van', default=VAN)
    ap.add_argument('--mod', default=MOD)
    ap.add_argument('--show', type=int, default=20)
    a = ap.parse_args(argv)
    replace = load_replace(a.descriptor or os.path.join(a.mod, 'descriptor.mod'))
    files = effective_files(SUB, replace, a.van, a.mod)
    vdirs = sorted({r.rsplit('/', 1)[0] for r, (t, _) in files.items() if t == 'van'})
    dup = duplicates(files)
    print('有效文件', len(files), '仍读入的原版目录', vdirs)
    print('重复人物 ID', len(dup))
    for k in list(dup)[:a.show]:
        print(' ', k, ' | '.join(dup[k]))
    return 1 if dup else 0


if __name__ == '__main__':
    sys.exit(main())
