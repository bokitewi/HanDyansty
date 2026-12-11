# 466 人物库修订第二批（总控代 boki 定，2026-12-09；docs/466义嘉剧本_人物库修订清单.md）。按人物块定点改，原值不符即停。
# 用法：python -I -X utf8 tools/hd_466/fix_chardb_466b.py [--write]
import re, sys

WRITE = '--write' in sys.argv
HC = 'history/characters/'
TUOBA13 = ['changshan_tuoba_002', 'tuoba_014', 'tuoba_huainan', 'tuoba_nanping', 'changshan_tuoba_003',
           'nanping_tuoba_001', 'changshan_tuoba_004', 'huainan_tuoba_016', 'huainan_tuoba_002',
           'huainan_tuoba_009', 'nanping_tuoba_002', 'nanping_tuoba_003', 'jiangyang_tuoba_001']

files = {}


def get(f):
    if f not in files:
        raw = open(HC + f, 'rb').read()
        t = raw.decode('utf-8-sig')
        files[f] = [raw.startswith(b'\xef\xbb\xbf'), t, '\r\n' if '\r\n' in t[:20000] else '\n']
    return files[f]


def span(t, cid):
    m = re.search(r'(?m)^%s\s*=\s*\{' % re.escape(cid), t)
    assert m, cid
    j = m.end(); d = 1
    while d:
        d += (t[j] == '{') - (t[j] == '}'); j += 1
    return m.start(), j


def sub(f, cid, pat, new, count=1):
    """在人物块内按正则替换，必须恰好命中 count 次。"""
    rec = get(f); t = rec[1]
    a, b = span(t, cid)
    body = t[a:b]
    nb, n = re.subn(pat, new, body)
    assert n == count, (f, cid, pat, n)
    rec[1] = t[:a] + nb + t[b:]


def delete(f, cid):
    rec = get(f); t = rec[1]
    a, b = span(t, cid)
    while b < len(t) and t[b] in '\r\n':
        b += 1
        if t[b - 1] == '\n':
            break
    rec[1] = t[:a] + t[b:]


log = []
# 10. 466 在世的 13 个 tuoba 成员并入 OE 拓跋王朝 1029300（与 528 并入 12 人同法）
for cid in TUOBA13:
    sub('01_dishishixing.txt', cid, r'(?m)^(\s*dynasty\s*=\s*)tuoba\b', r'\g<1>1029300')
log.append('13 人 dynasty tuoba -> 1029300')
# 三组 OE 重复：留 01_dishishixing 的（有子孙、被引用），删 OE 的；武威公主名字迁 OE 的「武威」（原名键为占位「氏」）
sub('01_dishishixing.txt', 'tuoba_014', r'name = "Guo_6C0F"', 'name = "Wuwei_name3"')
log.append('tuoba_014 name Guo_6C0F(氏) -> Wuwei_name3(武威)')
for cid in ('1415220', '1415231', '1415348'):
    delete('zz_hd_oe_characters.txt', cid)
    log.append('删 OE 重复 %s' % cid)
sub('00_jizhou.txt', 'zhongshan_li_003', r'mother = 1415348\b', 'mother = tuoba_014')
log.append('zhongshan_li_003 mother 1415348 -> tuoba_014')
# 14. 王孚：删错挂的父亲（乐浪王琳），不补建其父
sub('zz_hd_oe_characters.txt', 'oe_langya_wang_106', r'\n\tfather = lelang_wang_005\r?(?=\n)', '')
log.append('oe_langya_wang_106 删 father = lelang_wang_005')
# 15. 王僧朗生年 396 -> 388（OE 原值；长子王楷 408 年生）
sub('00_xuzhou.txt', 'langya_wang_175', r'396\.1\.1 = \{ birth = yes \}', '388.1.1 = { birth = yes }')
log.append('langya_wang_175 生 396.1.1 -> 388.1.1')
# 16. 母亲与婚姻
nl = get('zz_hd_oe_characters.txt')[2]
sub('zz_hd_oe_characters.txt', '1415013', r'(\tfather = 1415012)' + re.escape(nl), r'\1' + nl + '\tmother = jing_mu_gong_huang_hou' + nl)
log.append('1415013 + mother = jing_mu_gong_huang_hou')
nl2 = get('east_asian_han_born_after_200.txt')[2]
sub('east_asian_han_born_after_200.txt', 'feng_xi_2', r'(\tfather = beiyan_0013)' + re.escape(nl2),
    r'\1' + nl2 + '\tmother = lelang_wang_038' + nl2)
log.append('feng_xi_2 + mother = lelang_wang_038')
# 婚姻：冯熙尚恭宗女博陵长公主（《魏书·外戚传》，高宗朝）；长子冯诞约 467 生，婚期拟 466.1.1（开局前）
sub('east_asian_han_born_after_200.txt', 'feng_xi_2', r'(\r?\n)\}\Z',
    r'\g<1>\t466.1.1 = { add_spouse = 1415374 }\t# 尚博陵长公主，婚期拟定\g<1>}')
log.append('feng_xi_2 + 466.1.1 add_spouse = 1415374')
# 17. 陆丽：《通鉴》卷130 和平六年五月「戊申，浑又杀丽及穆多侯」；癸卯（文成帝殂）= 465.6.20，戊申 = 465.6.25
sub('01_xunchenbaxing.txt', 'bulugu_009', r'465\.1\.1 = \{', '465.6.25 = {')
log.append('bulugu_009 卒 465.1.1 -> 465.6.25')

print('\n'.join(log))
if WRITE:
    for f, (bom, t, _) in files.items():
        open(HC + f, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t.encode('utf-8'))
    print('已写入', len(files), '个文件')
