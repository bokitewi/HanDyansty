# -*- coding: utf-8 -*-
"""历史出场生成器产物的定点并回，第二版（2026-12-09，528 人物库修订）。
做法同 splice_hbirth.py（生成器跑到临时目录，不整份覆盖），但对象是一组人物 ID：
  - 本人的块（hd_hb_t_<ID>、hd_hb_s_<ID>_effect）：整块换成新输出；新输出没有的（已删人物）删掉；现产物没有的追加到末尾。
  - 其余块（年份入口、出场月份桶、校验标记、别人的块）：删掉现产物里提到这些 ID 的行，再把新输出里提到它们的行
    插到对应块中、紧跟在新输出里前一行所对应的位置之后。新输出里的块在现产物不存在则报错停下。
  - 写完自检：去掉这些 ID 的内容后，新文件与旧文件逐字相同；这些 ID 的内容与新输出一致。
用法：python tools/hd_528/splice_hbirth2.py <HD_HB_OUT_DIR 目录> [--write]
"""
import os, re, sys, collections
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
NEWDIR = sys.argv[1]
FILES = ['common/scripted_character_templates/zz_hd_hbirth_templates.txt',
         'common/scripted_effects/zz_hd_hbirth_generated_effects.txt',
         'common/on_action/zz_hd_hbirth_generated_on_actions.txt']
DELETED = ['1408835', '1408834', 'hd_528_duan_rong', 'hd_528_sima_ziru', 'hd_528_go_anwon', 'hd_528_buyeo_seong',
           'hd_528_kim_beopheung', 'korean_gim_148']
CHANGED = ['jingzhao_wang_020', 'wuwei_duan_024', 'henei_sima_406', '1900229', 'dunqiu_li_shen_gui',
           '1415302', '1415493', '1415490', '1415494',
           'hd_528_yuan_gong', 'hd_528_yuan_lang', 'hd_528_yuan_xiu', 'hd_528_yuan_shanjian', 'hd_528_yuan_baoju', 'hd_528_yuan_rong',
           'hd_528_xiao_yan', 'hd_528_xiao_gang', 'hd_528_xiao_lun', 'hd_528_xiao_yi', 'hd_528_xiao_ji',
           'hd_528_yang_shaoxian', 'hd_528_gao_shen'] + \
          ['huainan_tuoba_%03d' % i for i in (4, 5, 6, 7, 10, 11, 12, 13, 14, 15)] + ['jiangyang_tuoba_003', 'jiangyang_tuoba_004']
TARGET = set(DELETED) | set(CHANGED)
TOK = re.compile(r'[A-Za-z0-9_:]+')


def ids_of(line):
    out = set()
    for t in TOK.findall(line):
        t = t.split(':')[-1]
        t = re.sub(r'^hd_hb_[sptdo]_', '', t)
        t = re.sub(r'_effect$', '', t)
        out.add(t)
    return out


def hit(line):
    return bool(ids_of(line) & TARGET)


def rd(p):
    raw = open(p, 'rb').read()
    return raw.decode('utf-8-sig').replace('\r\n', '\n'), ('\r\n' if b'\r\n' in raw else '\n'), raw.startswith(b'\xef\xbb\xbf')


def blocks(text):
    out, cur, name = [], None, None
    for line in text.split('\n'):
        if cur is None:
            m = re.match(r'^([A-Za-z0-9_]+) = \{', line)
            if m:
                name, cur = m.group(1), [line]
                if line.count('{') == line.count('}'):
                    out.append([name, cur]); cur = None
                continue
            out.append([None, [line]])
        else:
            cur.append(line)
            if line in ('}', '} }'):
                out.append([name, cur]); cur = None
    if cur is not None:
        out.append([name, cur])
    return out


def owner(name):
    m = name and re.match(r'^hd_hb_(?:t_(.+)|s_(.+)_effect)$', name)
    return m and (m.group(1) or m.group(2))


def strip_target(text):
    res = []
    for n, ls in blocks(text):
        if owner(n) in TARGET:
            continue
        res.append('\n'.join(l for l in ls if not hit(l)))
    return '\n'.join(x for x in res if x != '')


def main():
    rep = []
    for rel in FILES:
        old, nl, bom = rd(os.path.join(ROOT, rel))
        new, _, _ = rd(os.path.join(NEWDIR, os.path.basename(rel)))
        ob, nb = blocks(old), blocks(new)
        oidx = {n: i for i, (n, _) in enumerate(ob) if n}
        nmap = {n: ls for n, ls in nb if n}
        repl = dele = add = ins = rem = 0
        appended = []
        # 1 本人的块
        for i, (n, ls) in enumerate(ob):
            if owner(n) in TARGET:
                if n in nmap:
                    ob[i][1] = list(nmap[n]); repl += 1
                else:
                    ob[i][1] = None; dele += 1
        for n, ls in nb:
            if owner(n) in TARGET and n not in oidx:
                appended.append(ls); add += 1
        # 2 其余块：先删旧行
        for i, (n, ls) in enumerate(ob):
            if n and ls is not None and owner(n) not in TARGET:
                keep = [l for l in ls if not hit(l)]
                rem += len(ls) - len(keep); ob[i][1] = keep
        # 再插新行
        for n, ls in nb:
            if not n or owner(n) in TARGET:
                continue
            hits = [k for k, l in enumerate(ls) if hit(l)]
            if not hits:
                continue
            if n not in oidx:
                raise SystemExit(f'{rel}: 块 {n} 在现产物里不存在，需人工看')
            tgt = ob[oidx[n]][1]
            for k in hits:
                # 找前面最近的一行「非目标行」在 tgt 里的位置；若前一行也是目标行（已插入），按它定位
                prev = ls[k - 1]
                cands = [p for p, l in enumerate(tgt) if l == prev]
                pos = (cands[0] + 1) if cands else len(tgt) - 1
                if len(cands) > 1:
                    # 有多处相同行：用更前一行一起比对
                    pp = ls[k - 2] if k >= 2 else None
                    c2 = [p for p in cands if p > 0 and tgt[p - 1] == pp]
                    pos = (c2[0] + 1) if c2 else pos
                tgt.insert(pos, ls[k]); ins += 1
        lines = []
        for n, ls in ob:
            if ls is not None:
                lines.extend(ls)
        while lines and lines[-1] == '':
            lines.pop()
        for ls in appended:
            lines.extend(ls)
        out = '\n'.join(lines) + '\n'
        # 自检
        ok1 = strip_target(out).strip() == strip_target(old).strip()
        def tgt_lines(text):
            c = collections.Counter()
            for n, ls in blocks(text):
                if owner(n) in TARGET:
                    c[('OWN', n, '\n'.join(ls))] += 1
                else:
                    for l in ls:
                        if hit(l):
                            c[(n, l)] += 1
            return c
        ok2 = tgt_lines(out) == tgt_lines(new)
        rep.append(f'{rel}: 本人块 换 {repl} 删 {dele} 加 {add}；其余块 删行 {rem} 插行 {ins}；自检 非目标内容不变={ok1} 目标内容同新输出={ok2}')
        if not ok2:
            a, b = tgt_lines(out), tgt_lines(new)
            for k in list((a - b) + (b - a))[:10]:
                rep.append('    差: ' + str(k)[:200])
        if '--write' in sys.argv and ok1 and ok2:
            open(os.path.join(ROOT, rel), 'wb').write((b'\xef\xbb\xbf' if bom else b'') + out.replace('\n', nl).encode('utf-8'))
            rep.append('    已写')
    print('\n'.join(rep))


main()
