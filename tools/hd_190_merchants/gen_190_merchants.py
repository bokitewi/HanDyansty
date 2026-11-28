# -*- coding: utf-8 -*-
"""190 讨董剧本：汉廷（h_china）下 13 州按大小商贸各 1~4 家商会，生成虚构普通商户。

用户 2026-11-27 定：写进历史文件预置；按州大小 1~4 家（扬荆冀司隶 4、兖豫徐青益 3、幽并凉交 2），
已有糜竺/刘圭（徐）、张世平/苏双（幽）、甄俨（冀）计入名额；虚构商户不配家属、不加 historical_character。

输出（整份重写，勿手改）：
  history/characters/zz_hd_190_merchants_characters.txt
  common/dynasty_houses/zz_hd_190_merchant_houses.txt
  common/landed_titles/zz_hd_190_merchant_families_generated.txt
  history/titles/zz_hd_190_merchant_titles_generated.txt
  localization/simp_chinese/zz_hd_190_merchants_generated_l_simp_chinese.yml
  localization/english/zz_hd_190_merchants_generated_l_english.yml

人物 ID 用 hd_fill_ 前缀（hd_hbirth 生成器排除）。卒年 200~216：不进 218 及以后剧本，
且未来日期 death 在进行中的 190 局里不执行。
"""
import glob
import os
import random
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
random.seed(19011)

# (州, 县头衔, 城名, 王朝键, 姓, 姓拼音, 名, 名拼音, 英文城名)
DATA = [
    ('sili', 'c_luoyang', '洛阳', 'cheng', '程', 'Cheng', '丰', 'Feng', 'Luoyang'),
    ('sili', 'c_uuii_p_867', '长安', 'feng', '冯', 'Feng', '茂', 'Mao', "Chang'an"),
    ('sili', 'c_uuii_p_1010', '安邑', 'guo', '郭', 'Guo', '盛', 'Sheng', 'Anyi'),
    ('sili', 'c_uuii_p_2475', '怀', 'song', '宋', 'Song', '昌', 'Chang', 'Huai'),
    ('yuzhou', 'c_uuii_p_1611', '阳翟', 'lv', '吕', 'Lü', '殷', 'Yin', 'Yangzhai'),
    ('yuzhou', 'c_uuii_p_7092', '陈', 'hu', '胡', 'Hu', '隆', 'Long', 'Chen'),
    ('yuzhou', 'c_uuii_p_6895', '谯', 'luo', '罗', 'Luo', '泰', 'Tai', 'Qiao'),
    ('yanzhou', 'c_uuii_p_697', '定陶', 'fan', '范', 'Fan', '衡', 'Heng', 'Dingtao'),
    ('yanzhou', 'c_uuii_p_686', '濮阳', 'shen', '申', 'Shen', '宽', 'Kuan', 'Puyang'),
    ('yanzhou', 'c_uuii_p_591', '陈留', 'gao', '高', 'Gao', '禄', 'Lu', 'Chenliu'),
    ('qingzhou', 'c_uuii_p_2221', '临淄', 'jiang', '姜', 'Jiang', '顺', 'Shun', 'Linzi'),
    ('qingzhou', 'c_uuii_p_4313', '剧县', 'xiao', '萧', 'Xiao', '敞', 'Chang', 'Ju'),
    ('qingzhou', 'c_uuii_p_2177', '东平陵', 'shi', '石', 'Shi', '稠', 'Chou', 'Dongpingling'),
    ('xuzhou', 'c_uuii_p_4430', '彭城', 'zhou', '周', 'Zhou', '让', 'Rang', 'Pengcheng'),
    ('jizhou', 'c_uuii_p_1172', '邺', 'zhao', '赵', 'Zhao', '博', 'Bo', 'Ye'),
    ('jizhou', 'c_uuii_p_1191', '邯郸', 'ma', '马', 'Ma', '资', 'Zi', 'Handan'),
    ('jizhou', 'c_uuii_p_4126', '南皮', 'yang', '杨', 'Yang', '积', 'Ji', 'Nanpi'),
    ('liangzhou', 'c_uuii_p_1564', '姑臧', 'xu', '许', 'Xu', '裕', 'Yu', 'Guzang'),
    ('liangzhou', 'c_uuii_p_5007', '敦煌', 'tang', '唐', 'Tang', '赡', 'Shan', 'Dunhuang'),
    ('yangzhou', 'c_uuii_p_2112', '吴', 'xie', '谢', 'Xie', '均', 'Jun', 'Wu'),
    ('yangzhou', 'c_uuii_p_6471', '山阴', 'cai', '蔡', 'Cai', '益', 'Yi', 'Shanyin'),
    ('yangzhou', 'c_uuii_p_4980', '南昌', 'yu', '庾', 'Yu', '通', 'Tong', 'Nanchang'),
    ('yangzhou', 'c_uuii_p_2056', '舒', 'zhu', '朱', 'Zhu', '达', 'Da', 'Shu'),
    ('jingzhou', 'c_uuii_p_1733', '宛', 'deng', '邓', 'Deng', '璋', 'Zhang', 'Wan'),
    ('jingzhou', 'c_uuii_p_1788', '襄阳', 'fu', '傅', 'Fu', '弘', 'Hong', 'Xiangyang'),
    ('jingzhou', 'c_uuii_p_1813', '江陵', 'wei', '韦', 'Wei', '广', 'Guang', 'Jiangling'),
    ('jingzhou', 'c_uuii_p_6533', '临湘', 'yan', '阎', 'Yan', '恭', 'Gong', 'Linxiang'),
    ('yizhou', 'c_uuii_p_4282', '成都', 'he', '何', 'He', '祉', 'Zhi', 'Chengdu'),
    ('yizhou', 'c_uuii_p_4401', '江州', 'du', '杜', 'Du', '敦', 'Dun', 'Jiangzhou'),
    ('yizhou', 'c_uuii_p_2165', '南郑', 'zheng', '郑', 'Zheng', '富', 'Fu', 'Nanzheng'),
    ('bingzhou', 'c_uuii_p_351', '晋阳', 'wang', '王', 'Wang', '凯', 'Kai', 'Jinyang'),
    ('bingzhou', 'c_uuii_p_1130', '长子', 'xue', '薛', 'Xue', '平', 'Ping', 'Zhangzi'),
    ('jiaozhou', 'c_uuii_p_6157', '番禺', 'chen', '陈', 'Chen', '安', 'An', 'Panyu'),
    ('jiaozhou', 'c_uuii_p_6569', '龙编', 'lu', '卢', 'Lu', '雍', 'Yong', 'Longbian'),
]

# 对立特质成对，三项性格各取自不同的对
PERSONALITY_PAIRS = [
    ('greedy', 'generous'), ('diligent', 'lazy'), ('ambitious', 'content'),
    ('patient', 'impatient'), ('calm', 'wrathful'), ('gregarious', 'shy'),
    ('honest', 'deceitful'), ('paranoid', 'trusting'), ('just', 'arbitrary'),
    ('temperate', 'gluttonous'), ('stubborn', 'fickle'), ('humble', 'arrogant'),
    ('brave', 'craven'),
]
# 商人偏好：每对里前者权重
PREF = {'greedy': 3, 'diligent': 3, 'ambitious': 2, 'patient': 2, 'calm': 2, 'gregarious': 3,
        'deceitful': 1.5, 'honest': 1.5, 'paranoid': 1, 'trusting': 1, 'just': 1, 'arbitrary': 1,
        'temperate': 1.5, 'gluttonous': 1, 'stubborn': 1, 'fickle': 1, 'humble': 1, 'arrogant': 1,
        'brave': 0.8, 'craven': 0.8, 'generous': 0.6, 'lazy': 0.3, 'content': 0.5, 'impatient': 0.6,
        'wrathful': 0.4, 'shy': 0.3}
EDUCATIONS = (['education_stewardship_2'] * 3 + ['education_stewardship_3'] * 4 +
              ['education_stewardship_4'] * 1 + ['education_diplomacy_2'] * 2 +
              ['education_diplomacy_3'] * 1 + ['education_intrigue_2'] * 1)

BOM = '﻿'


def province_cultures():
    """county 首个男爵领的省份 -> 文化（取省份历史的基础 culture）。"""
    lt = open(os.path.join(ROOT, 'common/landed_titles/01_landed_titles.txt'), encoding='utf-8-sig').read().split('\n')
    county_prov = {}
    cur = None
    for line in lt:
        m = re.match(r'^\t+(c_\w+) *= *\{', line)
        if m:
            cur = m.group(1)
            continue
        m = re.match(r'^\t+province *= *(\d+)', line)
        if m and cur and cur not in county_prov:
            county_prov[cur] = m.group(1)
    prov_cul = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'history/provinces/*.txt'))):
        txt = open(f, encoding='utf-8-sig', errors='ignore').read()
        for m in re.finditer(r'^(\d+) *= *\{(.*?)^\}', txt, re.M | re.S):
            body = m.group(2)
            c = re.search(r'^\tculture *= *"?(\w+)', body, re.M)
            if c and m.group(1) not in prov_cul:
                prov_cul[m.group(1)] = c.group(1)
    return county_prov, prov_cul


def main():
    county_prov, prov_cul = province_cultures()
    chars, houses, lts, hts = [], [], [], []
    zh = ['l_simp_chinese:']
    en = ['l_english:']
    for i, (zhou, county, city, dyn, sur, surpy, given, givpy, city_en) in enumerate(DATA, 1):
        slug = f'{zhou}_{i:02d}_{dyn}'
        cid = f'hd_fill_190m_{slug}'
        house = f'house_hd_190m_{slug}'
        title = f'c_merchant_hd_190m_{slug}'
        prov = county_prov.get(county)
        culture = prov_cul.get(prov)
        # 少数民族县里的汉商取所在州汉文化
        culture = {'banshun': 'yizhou', 'luoyue': 'jiaozhou', 'shanyue': 'yangzhou'}.get(culture, culture)
        if not culture:
            raise SystemExit(f'no culture for {county} (province {prov})')
        by, bm, bd = random.randint(140, 162), random.randint(1, 12), random.randint(1, 28)
        dy, dm, dd = random.randint(200, 216), random.randint(1, 12), random.randint(1, 28)
        skills = {
            'diplomacy': random.randint(6, 14), 'martial': random.randint(2, 7),
            'stewardship': random.randint(9, 17), 'intrigue': random.randint(5, 12),
            'learning': random.randint(3, 9), 'prowess': random.randint(2, 8),
        }
        pairs = random.sample(PERSONALITY_PAIRS, 13)
        picks = []
        # 按权重挑 3 个不同对
        pool = [(t, PREF[t], p) for p in pairs for t in p]
        while len(picks) < 3:
            t, _, p = random.choices(pool, weights=[w for _, w, _ in pool])[0]
            picks.append(t)
            pool = [x for x in pool if x[2] != p]
        edu = random.choice(EDUCATIONS)
        chars.append(
            f'{cid} = {{ # {sur}{given}，{city}商户（虚构）\n'
            f'\tname = "{cid}_name"\n'
            f'\tdynasty_house = {house}\n'
            f'\tculture = {culture}\n'
            f'\trite = jingxue\n'
            + ''.join(f'\t{k} = {v}\n' for k, v in skills.items()) +
            f'\ttrait = lifestyle_merchant\n'
            f'\ttrait = {edu}\n'
            + ''.join(f'\ttrait = {t}\n' for t in picks) +
            f'\tdisallow_random_traits = yes\n'
            f'\t{by}.{bm}.{bd} = {{ birth = yes }}\n'
            f'\t{dy}.{dm}.{dd} = {{ death = yes }}\n'
            f'}}\n')
        houses.append(f'# {city}{sur}氏（虚构商户）\n{house} = {{\n\tname = "{house}_name"\n\tdynasty = {dyn}\n}}\n')
        col = ' '.join(str(random.randint(60, 200)) for _ in range(3))
        lts.append(f'{title} = {{ # {city}\n\tcolor = {{ {col} }}\n\tcapital = {county}\n\tai_primary_priority = {{ add = -1000 }}\n}}\n')
        hts.append(f'{title} = {{ # {sur}氏商会，{city}\n'
                   f'\t190.1.1 = {{ holder = {cid} government = merchant_government succession_laws = {{ merchant_succession_law male_preference_law }} }}\n'
                   f'\t191.1.1 = {{ holder = 0 }}\n}}\n')
        zh += [f' {cid}_name:0 "{given}"', f' {house}_name:0 "{city}{sur}氏"', f' {title}:0 "{sur}氏商会"']
        en += [f' {cid}_name:0 "{givpy}"', f' {house}_name:0 "{surpy} of {city_en}"', f' {title}:0 "{surpy} Merchant House"']

    head = '# 由 tools/hd_190_merchants/gen_190_merchants.py 生成，勿手改。190 讨董剧本各州虚构商户。\n\n'
    out = {
        'history/characters/zz_hd_190_merchants_characters.txt': head + '\n'.join(chars),
        'common/dynasty_houses/zz_hd_190_merchant_houses.txt': head + '\n'.join(houses),
        'common/landed_titles/zz_hd_190_merchant_families_generated.txt': head + '\n'.join(lts),
        'history/titles/zz_hd_190_merchant_titles_generated.txt': head + '# 只在 190.1.1 开局有效；191 起置空，后续剧本不出现。\n\n' + '\n'.join(hts),
        'localization/simp_chinese/zz_hd_190_merchants_generated_l_simp_chinese.yml': '\n'.join(zh) + '\n',
        'localization/english/zz_hd_190_merchants_generated_l_english.yml': '\n'.join(en) + '\n',
    }
    for rel, txt in out.items():
        with open(os.path.join(ROOT, rel), 'w', encoding='utf-8', newline='\n') as f:
            f.write(BOM + txt)
        print('wrote', rel)
    print(len(DATA), 'merchants')


if __name__ == '__main__':
    main()
