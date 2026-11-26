# 无名 OE 人物补名：按注释第一个中文名；无中文的用 MANUAL
# python noname.py          生成 noname_plan.csv
# python noname.py --apply  写入
import os, re, sys, json, csv
D = os.path.dirname(os.path.abspath(__file__))
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
APPLY = '--apply' in sys.argv
CH = json.load(open(os.path.join(D, 'chars.json'), encoding='utf-8'))
OEF = os.path.join(MOD, 'history/characters/zz_hd_oe_characters.txt')
raw = open(OEF, 'rb').read()
BOM = raw.startswith(b'\xef\xbb\xbf')
T = raw.decode('utf-8-sig')
CJK = r'[\u3400-\u9fff\U00020000-\U0002ffff]'

# 无英文/中文名可取的，按史实补（名, 英文）
MANUAL = {
    'korean_go_goguryeo_39': ('宫', 'Gung'),          # 太祖王
    'korean_go_goguryeo_35': ('遂成', 'Suseong'),     # 次大王
    'korean_go_goguryeo_28': ('位宫', 'Wigung'),      # 东川王
    'korean_go_goguryeo_25': ('然弗', 'Yeonbul'),     # 中川王
    'korean_go_goguryeo_21': ('药卢', 'Yangno'),      # 西川王
    'korean_go_goguryeo_20': ('相夫', 'Sangbu'),      # 烽上王
    'korean_go_goguryeo_10': ('罗云', 'Na-un'),       # 文咨明王
    'korean_go_goguryeo_9': ('兴安', 'Heung-an'),     # 安臧王
    'korean_go_goguryeo_8': ('宝延', 'Boyeon'),       # 安原王
    'korean_go_goguryeo_7': ('平成', 'Pyeongseong'),  # 阳原王
    'korean_go_goguryeo_3': ('阳成', 'Yangseong'),    # 平原王
    'korean_go_goguryeo_6': ('元', 'Won'),            # 婴阳王
    'korean_go_goguryeo_4': ('建武', 'Geonmu'),       # 荣留王
    'korean_buyeo_48': ('须', 'Su'),                  # 近仇首王
    'korean_buyeo_35': ('庆司', 'Gyeongsa'),          # 盖卤王
    'korean_buyeo_22': ('斯摩', 'Sama'),              # 武宁王
    'korean_buyeo_23': ('牟大', 'Moda'),              # 东城王
    'korean_buyeo_20': ('明襛', 'Myeongnong'),        # 圣王
    'korean_buyeo_19': ('昌', 'Chang'),               # 威德王
    'korean_buyeo_18': ('季', 'Gye'),                 # 惠王
    'korean_buyeo_17': ('宣', 'Seon'),                # 法王
    'korean_buyeo_15': ('璋', 'Jang'),                # 武王
    'balhae_dae_1': ('祚荣', 'Joyeong'),              # 大祚荣（高王）
    'Tonyukuk_1': ('元珍', 'Yuanzhen'),               # 阿史德元珍（暾欲谷）
    'korean_go_goguryeo_31': ('男武', 'Nammu'),       # 故国川王（卒时 name=Go_guk_cheon）
    'korean_gim_130': ('政明', 'Jeongmyeong'),        # 新罗神文王
    'gaoliang_feng_0020': ('元一', 'Yuanyi'),         # 高力士本名冯元一
    'jingzhao_dugu_011': ('琬', 'Wan'),               # 独孤琬，后赐名李俌
    '1416104': ('登', 'Deng'),
    '1415837': ('贺', 'He'),                          # 源贺
    '247089': ('赤芒伦赞', 'Trimang Lontsen'),
    '1802187': ('义兴', 'Yixing'), '1402546': ('新安', 'Xin''an'), '1402710': ('富阳', 'Fuyang'),
    'longxi_li_1333': ('安兴', 'Anxing'), '1800967': ('琅邪', 'Langya'), '1800968': ('南郡', 'Nanjun'),
    'korean_buyeo_9': ('昌成', 'Changseong'), 'longxi_li_0713': ('𥙆', 'Xuan'),
    'luozhou_chen_003': ('陈素', 'Chen Su'),           # 无王朝，平民显示全名
    'shangdang_shi_0023': ('良', 'Liang'),
}
SURVAR = {'元': '拓跋'}

rows = []
for mo in re.finditer(r'(?m)^([\w\-\.]+) = \{ ?#? ?(.*)$', T):
    cid, com = mo.group(1), mo.group(2)
    if cid not in CH or CH[cid].get('name'):
        continue
    # 再确认块内确实没有 name
    j = T.index('{', mo.start())
    k = T.index('\n}', j)
    if re.search(r'(?m)^\s*name\s*=', T[j:k]):
        continue
    sur = CH[cid]['sur'] or CH[cid]['hsur']
    zh = en = ''
    how = ''
    if cid in MANUAL:
        zh, en = MANUAL[cid]; how = '人工'
    else:
        m1 = re.search(r'(' + CJK + r'{2,})', com)
        if m1:
            tok = m1.group(1)
            # 去姓（含变体）
            cands = [sur] + [k2 for k2, v in SURVAR.items() if v == sur]
            g = None
            for s in sorted(filter(None, cands), key=len, reverse=True):
                if tok.startswith(s):
                    rest = tok[len(s):]
                    # 「宇文泰宇文黑獭」这类串：截到下一个姓出现处
                    nx = rest.find(s)
                    g = rest[:nx] if nx > 0 else rest
                    break
            if g is None:
                g = tok
                how = '整串（无姓前缀）'
            else:
                how = '注释首名'
            if len(g) > 3 and how == '注释首名':
                g = g[:2]; how += '·截2字'
            zh = g
            m2 = re.search(r'[\u3400-\u9fff]+\s+([A-Z][a-z\']+(?:\s[A-Z][a-z\']+)*)', com)
            if m2:
                parts = m2.group(1).split()
                en = ' '.join(parts[1:]) if len(parts) > 1 else parts[0]
    rows.append(dict(ID=cid, 姓=sur, 补名=zh, 英文=en, 方式=how, 注释=com[:80]))

with open(os.path.join(D, 'noname_plan.csv'), 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
    w.writeheader(); w.writerows(rows)
print(len(rows), sum(1 for r in rows if not r['补名']))

if APPLY:
    zh_lines, en_lines = [], []
    t = T
    for r in rows:
        if not r['补名']:
            continue
        key = f"hd_oe_nm_{r['ID']}"
        t = re.sub(r'(?m)^(' + re.escape(r['ID']) + r' = \{[^\n]*\n)', lambda mo: mo.group(1) + f'\tname = "{key}"\n', t, count=1)
        zh_lines.append(f' {key}: "{r["补名"]}"')
        en_lines.append(f' {key}: "{r["英文"] or r["补名"]}"')
    open(OEF, 'wb').write((b'\xef\xbb\xbf' if BOM else b'') + t.encode('utf-8'))
    for lang, lines in (('simp_chinese', zh_lines), ('english', en_lines), ('japanese', zh_lines), ('korean', en_lines)):
        p = os.path.join(MOD, f'localization/{lang}/names/zz_hd_oe_noname_l_{lang}.yml')
        open(p, 'wb').write(b'\xef\xbb\xbf' + (f'l_{lang}:\n # 2026-11-26 OE 导入时缺 name 的人物补名（tools/hd_dupaudit/noname.py）\n' + '\n'.join(lines) + '\n').encode('utf-8'))
    print('applied', len(zh_lines))

