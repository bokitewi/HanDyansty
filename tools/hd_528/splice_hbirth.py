# -*- coding: utf-8 -*-
"""历史出场生成器（tools/hd_hbirth/gen_hbirth.py）的定点并回（2026-12-09，528 剧本第一步）。

背景：gen_hbirth.py 依赖的 docs/人物审查/人物总表.csv、同一人物多ID.csv 已在提交 0068a3ec 删除，
从 git 历史取回后原样重跑，与现产物相差约 7 万行（现产物有后加的 hd_ff 条目等手工并回内容），不能整份覆盖。
做法：生成器用 HD_HB_OUT_DIR 跑到临时目录，然后对现产物（三个文件）
  1. 标识符改名：hd_531_ → hd_528_（与全库改名一致）；
  2. 只把新建 6 人（hd_528_ge_rong 等）在新输出里的条目并入：
     属于本人的整块（hd_hb_t_<ID>、hd_hb_s_<ID>_effect）追加到文件末尾；
     公用块（出场年月入口 hd_hb_o_*、各年 hd_hb_c*_effect、指针标记块等）里提到本人的行，插到现产物同名块里、
     紧跟在新输出中它前一行所对应的行后面（找不到就放块末）。公用块在现产物里不存在则报错停下。
  3. 其余 hd_528_ 人物的整块：与新输出逐字比对，只报告差异，不替换；唯一例外是 REPLACE 里元恭的块（父亲订正所致）。
用法：python tools/hd_528/splice_hbirth.py <HD_HB_OUT_DIR 目录> [--write]
"""
import os, re, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
NEWDIR = sys.argv[1]
FILES = ['common/scripted_character_templates/zz_hd_hbirth_templates.txt',
         'common/scripted_effects/zz_hd_hbirth_generated_effects.txt',
         'common/on_action/zz_hd_hbirth_generated_on_actions.txt']
NEW_IDS = ['hd_528_ge_rong', 'hd_528_moqi_chounu', 'hd_528_xing_gao', 'hd_528_du_can', 'hd_528_han_lou', 'hd_528_jiu_dexing']
# 元恭父亲订正（1415497→1415568）带来的差异：整块换成新输出
REPLACE = ['hd_hb_s_hd_528_yuan_gong_effect']
ID_RE = re.compile(r'(?<![A-Za-z0-9_])(?:hd_hb_[sptdo]_|character:|global_var:hd_hb_p_|ID = )?(hd_528_[a-z0-9_]+?)(?:_effect)?(?![A-Za-z0-9_])')


def rd(p):
    raw = open(p, 'rb').read()
    return raw.decode('utf-8-sig').replace('\r\n', '\n'), ('\r\n' if b'\r\n' in raw else '\n'), raw.startswith(b'\xef\xbb\xbf')


def blocks(text):
    """顶层块：[(名字 或 None, [行...])]；块从第 0 列的「名字 = {」开始，到第 0 列的「}」或「} }」结束。"""
    out, cur, name = [], None, None
    for line in text.split('\n'):
        if cur is None:
            m = re.match(r'^([A-Za-z0-9_]+) = \{', line)
            if m and not re.search(r'\}\s*\}?\s*$', line[len(m.group(0)):] if line.count('{') == line.count('}') else ''):
                name, cur = m.group(1), [line]
                if line.count('{') == line.count('}'):
                    out.append((name, cur)); cur = None
                continue
            out.append((None, [line]))
        else:
            cur.append(line)
            if line in ('}', '} }'):
                out.append((name, cur)); cur = None
    if cur is not None:
        out.append((name, cur))
    return out


def ids_in(line):
    return {m.group(1) for m in ID_RE.finditer(line)}


def main():
    report = []
    for rel in FILES:
        old, nl, bom = rd(os.path.join(ROOT, rel))
        new, _, _ = rd(os.path.join(NEWDIR, os.path.basename(rel)))
        old = re.sub(r'(?<![A-Za-z0-9])hd_531_', 'hd_528_', old)
        ob, nb = blocks(old), blocks(new)
        oidx = {n: i for i, (n, _) in enumerate(ob) if n}
        nidx = {n: ls for n, ls in nb if n}
        owned = lambda n, i: n in (f'hd_hb_t_{i}', f'hd_hb_s_{i}_effect')
        add_blocks, inserted = [], 0
        for i in NEW_IDS:
            for n, ls in nb:
                if not n:
                    continue
                if owned(n, i):
                    if n in oidx:
                        raise SystemExit(f'{rel}: 现产物已有 {n}')
                    add_blocks.append(ls)
                    continue
                hits = [k for k, l in enumerate(ls) if i in ids_in(l)]
                if not hits:
                    continue
                if n not in oidx:
                    raise SystemExit(f'{rel}: 公用块 {n} 在现产物里不存在（{i}）')
                tgt = ob[oidx[n]][1]
                for k in hits:
                    prev = ls[k - 1]
                    pos = tgt.index(prev) + 1 if prev in tgt else len(tgt) - 1
                    tgt.insert(pos, ls[k])
                    inserted += 1
        # 其余 hd_528_ 人物的整块：只比对
        ndiff = []
        for n, ls in nb:
            m = n and re.match(r'^hd_hb_(?:t_|s_)(hd_528_[a-z0-9_]+?)(?:_effect)?$', n)
            if m and m.group(1) not in NEW_IDS:
                if n not in oidx:
                    ndiff.append(f'{n}: 现产物缺')
                elif ob[oidx[n]][1] != ls:
                    if n in REPLACE:
                        ob[oidx[n]] = (n, list(ls)); ndiff.append(f'{n}: 已换成新输出（元恭父亲订正）')
                    else:
                        ndiff.append(f'{n}: 与新输出不同（未动）')
        for n, ls in ob:
            m = n and re.match(r'^hd_hb_(?:t_|s_)(hd_528_[a-z0-9_]+?)(?:_effect)?$', n)
            if m and n not in nidx:
                ndiff.append(f'{n}: 新输出没有')
        lines = [l for _, ls in ob for l in ls]
        while lines and lines[-1] == '':
            lines.pop()
        for ls in add_blocks:
            lines.extend(ls)
        out = '\n'.join(lines) + '\n'
        report.append(f'{rel}: 追加整块 {len(add_blocks)}，公用块插入 {inserted} 行；其余 hd_528 人物块差异 {len(ndiff)}')
        report += ['    ' + x for x in ndiff[:30]]
        if '--write' in sys.argv:
            open(os.path.join(ROOT, rel), 'w', encoding='utf-8-sig' if bom else 'utf-8', newline=nl).write(out)
    print('\n'.join(report))


main()
