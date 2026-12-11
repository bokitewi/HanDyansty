# -*- coding: utf-8 -*-
"""528 人物库修订（2026-12-09，boki「都按推荐做」）。按 docs/528河阴剧本_人物库修订清单.md 改人物文件。
只做字面替换，每处替换都断言恰好命中一次；保持原文件编码与换行。跑第二遍会因断言失败而停下（不会重复改）。"""
import os, re
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
C = 'history/characters/'
EDITS = []          # (文件, 旧, 新)
DELETE = []         # (文件, 人物ID)：删整块（连同紧邻其上的整行注释）


def E(f, old, new):
    EDITS.append((C + f, old, new))


OE, S528 = 'zz_hd_oe_characters.txt', 'zz_hd_528_characters.txt'
# 一、重复条目
DELETE += [(OE, '1408835'), (OE, '1408834'), (S528, 'hd_528_duan_rong'), (S528, 'hd_528_sima_ziru'),
           (S528, 'hd_528_go_anwon'), (S528, 'hd_528_buyeo_seong'), (S528, 'hd_528_kim_beopheung'), (OE, 'korean_gim_148')]
E('00_sili.txt', '\tculture = "hd_han_state"\n\tfather = jingzhao_wang_017\n\t#birth date unknown\n\t466.1.1',
  '\tculture = "hd_han_state"\n\t# 2026-12-09 删 father = jingzhao_wang_017：王修之卒于 458，早于王罴出生，史书也没说是父子\n\t#birth date unknown\n\t466.1.1')
E(OE, '\tfather = wuwei_duan_023\n\ttrait = historical_character\n\t478.1.1',
  '\tfather = wuwei_duan_023\n\ttrait = historical_character\n'
  '\t# 2026-12-09 并入重复条目 hd_528_duan_rong 的属性与特质\n'
  '\tdiplomacy = 9\n\tmartial = 12\n\tstewardship = 10\n\tintrigue = 7\n\tlearning = 11\n'
  '\ttrait = education_martial_3\n\ttrait = patient\n\ttrait = just\n\t478.1.1')
E(OE, '\tname = "Zunye_9075_696D"\n\tdynasty = yunzhong_sima_dyn',
  '\tname = "Ziru_5B50_5982" # 2026-12-09 名从《北齐书》作「子如」（原 Zunye_9075_696D 遵业，墓志以遵业为名）\n\tdynasty = yunzhong_sima_dyn')
E(OE, '\tfather = henei_sima_405\n\ttrait = historical_character\n\t480.1.1',
  '\tfather = henei_sima_405\n\ttrait = historical_character\n'
  '\t# 2026-12-09 并入重复条目 hd_528_sima_ziru 的属性与特质\n'
  '\tdiplomacy = 13\n\tmartial = 5\n\tstewardship = 10\n\tintrigue = 11\n\tlearning = 9\n'
  '\ttrait = education_diplomacy_3\n\ttrait = gregarious\n\ttrait = greedy\n\t480.1.1')
E(OE, '\tmother = 1900114\n\ttrait = historical_character\n\t465.1.1 = { birth = yes }\n\t540.1.1 = { death = yes }',
  '\tmother = 1900114\n\ttrait = historical_character\n\t465.1.1 = { birth = yes }\n\t540.8.1 = { death = yes } # 2026-12-09 《三国史记》二十七年秋七月薨（原 540.1.1）')
# 三、生卒
E('zz_hd_integrated_s1_characters.txt', '\t528.4.1 = {\n         death = { death_reason = death_execution killer = erzhu_013 }',
  '\t528.5.17 = { # 2026-12-09 河阴之变（建义元年四月十三），原 528.4.1\n         death = { death_reason = death_murder killer = erzhu_013 }')
E(OE, '\tfather = 1415296\n\ttrait = historical_character\n\t490.1.1 = { birth = yes }\n\t530.1.1 = { death = yes }',
  '\tfather = 1415296\n\ttrait = historical_character\n\t490.1.1 = { birth = yes }\n\t531.1.6 = { death = yes } # 2026-12-09 永安三年十二月甲辰尔朱兆入洛（原 530.1.1）')
E(OE, '\tfather = 1415490\n\ttrait = historical_character\n\t485.1.1 = { birth = yes }',
  '\tfather = 1415490\n\ttrait = historical_character\n\t509.1.1 = { birth = yes } # 2026-12-09 约数（原 485.1.1）')
E(OE, '\tfather = 1415366\n\ttrait = historical_character\n\t467.1.1 = { birth = yes }\n\t497.1.1 = { death = yes }',
  '\tfather = 1415366\n\ttrait = historical_character\n\t467.1.1 = { birth = yes }\n\t513.1.1 = { death = yes } # 2026-12-09 后移，须晚于子元晔出生（原 497.1.1）')
E(OE, '\tfather = 1415493\n\ttrait = historical_character\n\t501.1.1 = { birth = yes }',
  '\tfather = 1415493\n\ttrait = historical_character\n\t528.1.1 = { birth = yes } # 2026-12-09 须晚于父元晔出生（原 501.1.1）')
# 二、家族键
TUOBA12 = ['huainan_tuoba_%03d' % i for i in (4, 5, 6, 7, 10, 11, 12, 13, 14, 15)] + ['jiangyang_tuoba_003', 'jiangyang_tuoba_004']


def main():
    files = {}
    def get(f):
        if f not in files:
            raw = open(os.path.join(ROOT, f), 'rb').read()
            nl = '\r\n' if b'\r\n' in raw else '\n'
            files[f] = [raw.decode('utf-8-sig').replace('\r\n', '\n'), nl, raw.startswith(b'\xef\xbb\xbf')]
        return files[f]
    for f, old, new in EDITS:
        d = get(f); n = d[0].count(old)
        assert n == 1, (f, old[:60], n)
        d[0] = d[0].replace(old, new)
    for f, cid in DELETE:
        f = C + f
        d = get(f)
        m = list(re.finditer(r'(?m)^(?:#[^\n]*\n)?%s = \{[^\n]*\n(?:.*\n)*?\}\n' % re.escape(cid), d[0]))
        assert len(m) == 1, (f, cid, len(m))
        blk = m[0].group(0)
        if blk.startswith('#') and not blk.lstrip('#').lstrip().startswith(('百济', '新罗', '高句丽', '段荣', '司马')):
            # 上一行注释不是本人的说明就保留
            blk = blk[blk.index('\n') + 1:]
        d[0] = d[0].replace(blk, '', 1)
    # 528 文件 6 个元氏、5 个萧氏
    d = get(C + S528)
    n1 = d[0].count('\tdynasty_house = dai_tuoba\n'); n2 = d[0].count('\tdynasty_house = lanling_xiao\n')
    assert (n1, n2) == (6, 5), (n1, n2)
    d[0] = d[0].replace('\tdynasty_house = dai_tuoba\n', '\tdynasty = 1029300 # 2026-12-09 由 dai_tuoba 改入 OE 北魏宗室王朝，与元子攸及各自父亲同族\n')
    d[0] = d[0].replace('\tdynasty_house = lanling_xiao\n', '\tdynasty_house = house_nanliang_xiao # 2026-12-09 由 lanling_xiao 改入 OE 南梁萧氏，与萧顺之、萧统同族\n')
    # 12 个淮南王、江阳王一支
    d = get(C + '01_dishishixing.txt')
    for cid in TUOBA12:
        m = re.search(r'(?m)^%s = \{[^\n]*\n(?:.*\n)*?\}\n' % cid, d[0]); assert m, cid
        blk = m.group(0); assert blk.count('\tdynasty = tuoba #拓跋氏\n') == 1, cid
        d[0] = d[0].replace(blk, blk.replace('\tdynasty = tuoba #拓跋氏\n', '\tdynasty = 1029300 #拓跋氏 2026-12-09 由 tuoba 改入 OE 北魏宗室王朝（528 开局在世）\n'), 1)
    for f, (t, nl, bom) in files.items():
        open(os.path.join(ROOT, f), 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t.replace('\n', nl).encode('utf-8'))
        print('写', f)


main()
