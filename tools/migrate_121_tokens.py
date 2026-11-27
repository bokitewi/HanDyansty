# 1.21 旧字段一对一改名（2026-11-25）。依据：原版 1.20.1.2→1.21.0.3 同名对象的实际改法 + 1.21 运行 error.log。
# 只改代码部分（跳过 # 注释与 "字符串"）；tax_mult 另按建筑类型处理，不在此表。
# 用法：python tools/migrate_121_tokens.py 文件1 文件2 ...   （原地改写，保留 BOM 与换行风格）
import re, sys
MAP = [
    ('change_development_progress_with_overflow', 'change_prosperity_progress_with_overflow'),
    ('change_development_progress', 'change_prosperity_progress'),
    ('change_development_level', 'change_prosperity_level'),
    ('character_capital_county_monthly_development_growth_add', 'character_capital_county_monthly_prosperity_growth_add'),
    (r'(mountains|hills|plains|farmlands|desert|drylands|oasis|jungle|forest|taiga|wetlands|steppe|floodplains|desert_mountains)_development_growth_factor', r'\1_prosperity_growth_factor'),
    ('development_growth_factor', 'prosperity_growth_factor'),
    ('development_growth', 'prosperity_growth'),
    ('development_decline_factor', 'prosperity_decline_factor'),
    ('development_decline', 'prosperity_decline'),
    ('development_rate_modifier', 'prosperity_rate_modifier'),
    ('development_level', 'prosperity_level'),
    ('different_faith_county_opinion_mult', 'different_faith_popular_opinion_mult'),
    ('county_opinion_add', 'popular_opinion_add'),
    ('county_holder_opinion', 'popular_opinion'),
    ('county_opinion', 'popular_opinion'),
    ('monthly_county_control_growth_add', 'monthly_control_change_when_below_baseline_add'),
    ('monthly_county_control_growth_factor', 'monthly_control_change_when_below_baseline_mult'),
    ('monthly_county_control_growth_at_war_factor', 'monthly_control_change_at_war_mult'),
    ('monthly_county_control_decline_factor', 'monthly_control_change_when_above_baseline_mult'),
    ('monthly_county_control_decline_add', 'monthly_control_change_when_above_baseline_add'),
    ('character_capital_county_monthly_control_add', 'character_capital_county_monthly_control_change_when_below_baseline_add'),
]
NEG = re.compile(r'\bmonthly_county_control_decline_at_war_add(\s*=\s*)(-?)([\d.]+)\b')
PAT = [(re.compile(r'(?<![\w.:@$])' + a + r'(?!\w)'), b) for a, b in MAP]
PAT_DOT = [(re.compile(r'(?<=\.)' + a + r'(?!\w)'), b) for a, b in MAP]  # scope:x.development_level 之类链接
def conv_code(code):
    n = 0
    def neg(m):
        return 'monthly_control_change_when_above_baseline_add' + m.group(1) + ('' if m.group(2) else '-') + m.group(3)
    code, k = NEG.subn(neg, code); n += k
    for p, b in PAT + PAT_DOT:
        code, k = p.subn(b, code); n += k
    return code, n
def conv_line(line):
    out = []; i = 0; n = 0; buf = ''
    while i < len(line):
        c = line[i]
        if c == '#':
            break
        if c == '"':
            j = line.find('"', i + 1); j = len(line) - 1 if j < 0 else j
            s, k = conv_code(buf); out.append(s); n += k; buf = ''
            out.append(line[i:j + 1]); i = j + 1; continue
        buf += c; i += 1
    s, k = conv_code(buf); out.append(s); n += k
    out.append(line[i:])
    return ''.join(out), n
def run(path):
    raw = open(path, 'rb').read(); bom = raw.startswith(b'\xef\xbb\xbf')
    t = raw.decode('utf-8-sig')
    lines = t.split('\n'); tot = 0
    for idx, l in enumerate(lines):
        nl, k = conv_line(l); lines[idx] = nl; tot += k
    if tot:
        open(path, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + '\n'.join(lines).encode('utf-8'))
    return tot
if __name__ == '__main__':
    s = 0
    for p in sys.argv[1:]:
        k = run(p); s += k
        if k: print(k, p)
    print('total', s)
