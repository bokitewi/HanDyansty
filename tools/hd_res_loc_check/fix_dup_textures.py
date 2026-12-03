# -*- coding: utf-8 -*-
"""消除 gfx/models 下同名 dds（2026-11-30 日志修复）。

规则（每个重名文件名一组）：
  基准副本：组里若有原版路径上的文件（原版本身，或 mod 对原版同路径的覆盖），以它为准；
           否则以当前 log 里的 previous path（引擎实际生效的那份）为准。基准保留原名原位置。
  与基准内容相同的副本：删除（引擎按文件名全局查找，引用照旧解析到基准）。
  与基准内容不同的副本：同内容合并成一份，改名 hd_<原名主干>_<md5前8位>.dds（留在第一个副本的目录），
           同内容其余副本删除；这些副本所在目录里的 .asset 中对旧名的引用改成新名。
只动 HanDyansty / HanJIn_Clothes 的文件；原版与创意工坊 mod 不动。

用法：
  python fix_dup_textures.py --log D:/Temp/hd_dup_tex.tsv            # 干跑，打印计划
  python fix_dup_textures.py --log D:/Temp/hd_dup_tex.tsv --apply    # 执行，删改前备份到 D:/Temp/hd_dup_tex_backup
hd_dup_tex.tsv：error.log 里 Duplicate texture 行抽出的「文件名\\tcurrent\\tprevious」。
"""
import json
import os
import re
import shutil
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_res_loc as C  # noqa: E402

BACKUP = 'D:/Temp/hd_dup_tex_backup'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    apply = '--apply' in sys.argv
    log = sys.argv[sys.argv.index('--log') + 1]
    winner = {}
    for ln in open(log, encoding='utf-8'):
        name, cur, prev = ln.rstrip('\n').split('\t')
        winner[name.lower()] = prev.lower()
    roots = dict(C.ROOTS)
    groups = C.check_dup_textures()
    asset_eff = C.effective('gfx', ('.asset',))
    plan = {'delete': [], 'rename': [], 'asset_edits': defaultdict(list), 'groups': {}}
    for name, lst in sorted(groups.items()):
        files = [dict(owner=o, rel=r, full=f, md5=C.md5(f)) for o, r, f in lst]
        base = None
        for f in files:
            if f['owner'] == 'vanilla' or os.path.exists(os.path.join(C.GAME, f['rel'])):
                base = f
        if base is None:
            w = winner.get(name)
            base = next((f for f in files if f['rel'].lower() == w), None)
        if base is None:
            raise SystemExit(f'找不到基准：{name}')
        variants = defaultdict(list)
        for f in files:
            if f is base:
                continue
            if f['owner'] not in C.OURS:
                raise SystemExit(f'非本组 mod 的副本须改动，停止：{name} {f}')
            if f['md5'] == base['md5']:
                plan['delete'].append(f)
            else:
                variants[f['md5']].append(f)
        plan['groups'][name] = dict(base=base['owner'] + ':' + base['rel'],
                                    same=[f['rel'] for f in files if f is not base and f['md5'] == base['md5']],
                                    variants={})
        stem, ext = os.path.splitext(os.path.basename(lst[0][1]))
        for md5, vs in variants.items():
            new = f'hd_{stem}_{md5[:8]}{ext.lower()}'
            if new.lower().startswith('hd_hd_'):
                new = new[3:]
            keep = vs[0]
            newrel = os.path.dirname(keep['rel']) + '/' + new
            plan['rename'].append(dict(keep, new_rel=newrel))
            for f in vs[1:]:
                plan['delete'].append(f)
            plan['groups'][name]['variants'][new] = [f['rel'] for f in vs]
            # 这些副本所在目录里的 .asset 改引用
            dirs = {os.path.dirname(f['rel']).lower() for f in vs}
            for rel_l, (owner, full, rel) in asset_eff.items():
                if os.path.dirname(rel_l) in dirs:
                    if owner not in C.OURS:
                        raise SystemExit(f'需改非本组 mod 的 asset：{rel}')
                    plan['asset_edits'][full].append((os.path.basename(lst[0][1]), new))
    print(f"删除 {len(plan['delete'])}，改名 {len(plan['rename'])}，改 asset {len(plan['asset_edits'])}")
    out = dict(plan, asset_edits={k: v for k, v in plan['asset_edits'].items()})
    with open('D:/Temp/hd_dup_tex_plan.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    if not apply:
        return
    os.makedirs(BACKUP, exist_ok=True)

    def backup(full):
        for owner, root in roots.items():
            if os.path.normcase(full).startswith(os.path.normcase(os.path.normpath(root)) + os.sep):
                dst = os.path.join(BACKUP, owner, os.path.relpath(full, root))
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if not os.path.exists(dst):
                    shutil.copy2(full, dst)
                return
        raise SystemExit(f'未知根目录：{full}')

    for full, edits in plan['asset_edits'].items():
        backup(full)
        raw = open(full, 'rb').read()
        txt = raw.decode('utf-8')
        n = 0
        for old, new in edits:
            # 只替换引号内的裸文件名（不含路径）
            pat = re.compile(r'"' + re.escape(old) + r'"', re.I)
            txt, k = pat.subn('"' + new + '"', txt)
            n += k
        if n == 0:
            print('  （无引用，未改）', full)
            continue
        open(full, 'wb').write(txt.encode('utf-8'))
        print(f'  改 {n} 处引用：{full}')
    for r in plan['rename']:
        backup(r['full'])
        root = roots[r['owner']]
        os.replace(r['full'], os.path.join(root, r['new_rel']))
    for f in plan['delete']:
        backup(f['full'])
        os.remove(f['full'])
    print('完成；备份在', BACKUP)


if __name__ == '__main__':
    main()
