# 撤回一对合并：python revert_one.py 删除ID 保留ID
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
BK = os.path.join(MOD, 'docs/人物审查/修改前备份_2026-11-26_同人合并')
rm, kp = sys.argv[1], sys.argv[2]


def load(p):
    b = open(p, 'rb').read()
    return b.decode('utf-8-sig'), b.startswith(b'\xef\xbb\xbf')


def save(p, t, bom):
    open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t.encode('utf-8'))


def span(t, key):
    mm = re.search(r'(?m)^' + re.escape(key) + r'\s*=\s*\{', t)
    if not mm:
        return None
    j = t.index('{', mm.start()); d = 0
    while True:
        c = t[j]
        if c == '#':
            j = t.index('\n', j); continue
        if c == '"':
            j = t.index('"', j + 1)
        elif c == '{':
            d += 1
        elif c == '}':
            d -= 1
            if d == 0:
                return mm.start(), j + 1
        j += 1


def restore_block(rel, key, header_re):
    bt, _ = load(os.path.join(BK, rel))
    s, e = span(bt, key)
    ls = bt.rfind('\n', 0, s - 1) + 1
    if header_re and re.fullmatch(header_re, bt[ls:s].rstrip('\r\n')):
        s = ls
    blk = bt[s:e]
    # 插在备份里它前面那个块之后
    prev = re.findall(r'(?m)^([\w\-\.]+)\s*=\s*\{', bt[:s])
    p = os.path.join(MOD, rel)
    t, bom = load(p)
    for pk in reversed(prev):
        sp = span(t, pk)
        if sp:
            t = t[:sp[1]] + '\n\n' + blk + t[sp[1]:]
            save(p, t, bom)
            print('restored', key, 'after', pk, 'in', rel)
            return
    raise SystemExit('no anchor for ' + key)


# 1 人物块
for dp, _, fs in os.walk(os.path.join(BK, 'history/characters')):
    for f in fs:
        rel = os.path.relpath(os.path.join(dp, f), BK)
        if span(load(os.path.join(dp, f))[0], rm):
            restore_block(rel, rm, r'(#####\s*【.*】|#\s*Source\d?:.*)')
# 2 生成器
restore_block('common/scripted_effects/zz_hd_hbirth_generated_effects.txt', f'hd_hb_s_{rm}_effect', r'# -?\d+ 生')
restore_block('common/scripted_character_templates/zz_hd_hbirth_templates.txt', f'hd_hb_t_{rm}', None)
for rel in ('common/scripted_effects/zz_hd_hbirth_generated_effects.txt', 'common/on_action/zz_hd_hbirth_generated_on_actions.txt'):
    bt, _ = load(os.path.join(BK, rel))
    p = os.path.join(MOD, rel)
    t, bom = load(p)
    for mo in re.finditer(r'(?m)^([ \t]*)hd_hb_s_' + re.escape(rm) + r'_effect\s*=\s*yes[ \t]*\r?\n', bt):
        # 找备份里它的下一行调用，插在其前
        nxt = re.search(r'(?m)^[ \t]*hd_hb_s_([\w\-\.]+)_effect\s*=\s*yes', bt[mo.end():])
        anchor = nxt.group(0)
        i = t.index(anchor)
        t = t[:i] + mo.group(0) + t[i:]
        print('call restored in', rel)
    save(p, t, bom)
