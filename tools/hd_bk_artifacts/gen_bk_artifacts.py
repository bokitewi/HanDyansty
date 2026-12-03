# -*- coding: utf-8 -*-
"""汉晋典籍特殊宝物（hd_bk_*）生成器。2026-11-28。

产出（整份覆盖）：
  common/scripted_effects/zz_hd_bk_artifacts_effects.txt   创建、作者解析、出场、回退、按年检查
  common/modifiers/zz_hd_bk_artifacts_modifiers.txt        各宝物修正 + 五禽戏习练修正
  common/on_action/zz_hd_bk_artifacts_on_actions.txt       开局（大厅后）去重补发 + 每年检查
  common/decisions/zz_hd_bk_artifacts_decisions.txt        注解《孙子》、练习五禽戏
  common/dynasties/zz_hd_bk_author_dynasties.txt           新增作者的宗族
  common/dynasty_houses/zz_hd_bk_author_houses.txt         新增作者的世家
  history/characters/zz_hd_bk_authors.txt                  新增四位作者
  localization/simp_chinese/zz_hd_bk_artifacts_l_simp_chinese.yml
  localization/english/zz_tr_hd_bk_artifacts_l_english.yml

不在本生成器里的手改（见 docs/汉晋典籍宝物_实施记录.md）：各作者 history 的著书条目、
华佗/许慎/习凿齿生卒、hd_hb 出场分桶、伤寒/太平两件旧效果的去重标记、出师表两处接入。
用法：python tools/hd_bk_artifacts/gen_bk_artifacts.py （在 mod 根目录运行）
"""
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

# ---------------------------------------------------------------------------
# 宝物表
# key: 宝物键；var: 宝物上的识别变量；flow: 流程型（不走按年生成/回退）；reuse: 复用旧创建效果
# date: 诞生日期；arrive: 作者出场年份（作者从未存在时，在此年新建）；place: 著书地（回退给其最高统治者）
# ---------------------------------------------------------------------------
BOOKS = [
    dict(key='simin_yueling', zh='《四民月令》', en='Simin Yueling', rarity='famed', type='book', vis='book', w=80,
         mod=dict(stewardship=2, monthly_stewardship_lifestyle_xp_gain_mult=0.1, domain_tax_mult=0.03),
         date='160.1.1', arrive=157, place='d_anping',
         author=dict(id='cui_shi', name='Shi_5BD4', house='boling_cui', culture='jizhou', faith='confucian_faith', rite='jingxue',
                     birth=127, traits=['education_stewardship_3', 'diligent', 'just'], skills=dict(stewardship=14, learning=10)),
         zh_desc='崔寔仿古代月令的体例，逐月记下耕种、蚕桑、纺织、酿造、祭祀和买卖粮食的时节。农家哪个月该下种，哪个月该防荒，都写在这一卷里。持家的人读了，知道一年里哪些事要紧；治民的人读了，知道百姓的衣食从哪里来。',
         en_desc="Cui Shi followed the old monthly ordinances and set down, month by month, the proper times for ploughing, silkworms, weaving, brewing, sacrifices and the buying and selling of grain. When a farming household should sow and when it should prepare against dearth are all in this one scroll. A householder learns from it what matters in the year; a governor learns where the people's food and clothing come from."),
    dict(key='shuowen', zh='《说文解字》', en='Shuowen Jiezi', rarity='illustrious', type='book', vis='book', w=100,
         mod=dict(learning=3, monthly_learning_lifestyle_xp_gain_mult=0.15, cultural_head_fascination_mult=0.1),
         date='121.1.1', arrive=118, place='c_luoyang',
         author=dict(id='xu_shen', name='uuii_book_xu_shen_name', house='uuii_book_house_7df027ee0ce0', culture='yuzhou', faith='confucian_faith', rite='jingxue',
                     birth=58, traits=['education_learning_4', 'diligent', 'humble'], skills=dict(learning=20)),
         zh_desc='许慎追究古文字的字形，分为五百四十部，收字九千有余，依字形解说字义，推求每个字的本来面目。其子许冲把书呈上朝廷，读经的人从此有了依据。识字是读经的门径，这部书就是那道门。',
         en_desc="Xu Shen traced the forms of the ancient script, sorting more than nine thousand characters under five hundred and forty radicals and explaining each meaning from its shape back to its origin. His son Xu Chong presented the work to the court, and students of the classics at last had a standard to rely on. Knowing the characters is the gate to the classics, and this book is that gate."),
    dict(key='taiping_jing', reuse=True, var='han_artifact_taiping_qingling_dao',
         date='166.1.1', arrive=163, place='d_langya',
         author=dict(id='yu_ji', name='uuii_book_yu_ji_name', house='house_111010080005013', culture='xuzhou', faith='hd_han_taoism_faith', rite='taipingdao',
                     birth=130, traits=['education_learning_4', 'lifestyle_mystic', 'zealous'], skills=dict(learning=18))),
    dict(key='sanli_zhu', zh='《三礼注》', en='Commentaries on the Three Rites', rarity='illustrious', type='book', vis='book', w=100,
         mod=dict(learning=3, monthly_prestige=0.5, monthly_learning_lifestyle_xp_gain_mult=0.1),
         date='180.1.1', arrive=177, place='d_beihai',
         author=dict(id='zheng_xuan', name='uuii_book_zheng_xuan_name', house='house_111010007003013', culture='qingzhou', faith='confucian_faith', rite='jingxue',
                     birth=127, traits=['education_learning_4', 'diligent', 'humble'], skills=dict(learning=22)),
         zh_desc='郑玄因党锢被禁锢在家，闭门不出，为《周礼》《仪礼》《礼记》逐篇作注。他兼取今文、古文两家的说法，用礼制去解释经文，条理清楚。此后几百年间，讲礼的人大多遵从郑氏，朝廷议定礼制也常引用他的注。',
         en_desc="Barred from office by the Partisan Prohibitions, Zheng Xuan shut his gate and annotated the Rites of Zhou, the Ceremonial Rites and the Book of Rites chapter by chapter. He drew on both the New Text and Old Text schools and explained the classics through ritual, with every point in order. For centuries afterwards, those who spoke of ritual followed Master Zheng, and the court often cited his notes when it debated rites."),
    dict(key='shennong', zh='《神农本草经》', en='Shennong Bencao Jing', rarity='famed', type='book', vis='book', w=85,
         mod=dict(health=0.2, epidemic_resistance=6, learning=1),
         date='100.1.1', place='c_luoyang', author=None,
         zh_desc='托名神农，实际是两汉医家一代代积累而成。书中收药三百六十五种，分上、中、下三品：上品养命，中品养性，下品治病。每种药的药性、主治和采制方法都有记载，是后世本草书的源头。',
         en_desc="It bears the name of the Divine Farmer, but it was gathered by generations of physicians under the two Han dynasties. It lists three hundred and sixty-five drugs in three grades: the upper nourish life, the middle nourish the nature, the lower cure disease. The nature, uses and preparation of each are recorded, and every later materia medica descends from it."),
    dict(key='wuqinxi', zh='《五禽戏》', en='Frolics of the Five Animals', rarity='famed', type='miscellaneous', vis='artifact_scroll', w=80,
         mod=dict(health=0.15, epidemic_resistance=4, stress_gain_mult=-0.05),
         date='190.1.1', arrive=187, place='d_peiguo', ptrs=['hd_sg218_hua_tuo'],
         author=dict(id='hua_tuo', name='uuii_book_hua_tuo_name', house='uuii_book_house_d146232eeee8', culture='yuzhou', faith='confucian_faith', rite='jingxue',
                     birth=145, traits=['education_learning_3', 'lifestyle_physician', 'compassionate'], skills=dict(learning=18)),
         zh_desc='华佗模仿虎、鹿、熊、猿、鸟五种禽兽的动作，编成一套导引之术。他说人的身体需要劳动，只是不可过度；活动开了，饮食才能消化，血脉才能流通，病就无从生起。弟子吴普照着练习，活到九十多岁，耳不聋眼不花，牙齿完好坚固。\n\n#weak 装备后可以「练习五禽戏」。#!',
         en_desc="Hua Tuo imitated the movements of the tiger, the deer, the bear, the ape and the bird and made of them a set of guiding exercises. The body wants work, he said, only not to exhaustion; when it moves, food is digested and the blood flows, and illness finds no foothold. His disciple Wu Pu practised them and lived past ninety with sharp ears and eyes and sound teeth.\n\n#weak While equipped, unlocks the decision 'Practise the Five Animal Frolics'.#!"),
    dict(key='shanghan', reuse=True, var='han_artifact_shanghan_zabing_lun',
         date='205.1.1', arrive=202, place='d_nanyang', ptrs=['hd_hanfl_zhang_ji'], hold_ptr='hd_hanfl_zhang_ji', hold_until='215.1.1',
         author=dict(id='zhang_ji_2', name='uuii_book_zhang_ji_2_name', house='house_111010024037013', culture='jingzhou', faith='confucian_faith', rite='jingxue',
                     birth=154, traits=['education_learning_3', 'lifestyle_physician', 'diligent', 'compassionate'], skills=dict(learning=18))),
    dict(key='sunzi_luejie', zh='《孙子略解》', en='Brief Commentary on Sunzi', rarity='illustrious', type='book', vis='book', w=100, flow=True,
         mod=dict(martial=3, monthly_martial_lifestyle_xp_gain_mult=0.15, knight_effectiveness_mult=0.1),
         zh_desc='曹操认为前人注解《孙子》繁冗，反而丢了要旨，于是删繁就简，亲自作注。注文简练，许多是从他自己用兵的经历中得来的。后世注《孙子》的有十余家，以曹注传世最早。',
         en_desc="Cao Cao judged that earlier commentaries on Sunzi were so wordy that they lost the main point, so he cut them down and annotated the text himself. His notes are terse, and many come from his own campaigns. Of the dozen and more later commentaries on Sunzi, his is the earliest to survive."),
    dict(key='chushibiao', zh='《出师表》', en='Chushi Biao', rarity='illustrious', type='book', vis='book', w=100, flow=True,
         mod=dict(diplomacy=2, monthly_prestige=1, vassal_opinion=5),
         zh_desc='建兴五年，诸葛亮将率军北上，驻守汉中，临行前上表后主。表中劝后主亲近贤臣、疏远小人，广开言路；又自述受先帝托付的重任，立誓北定中原，兴复汉室。言辞恳切，读的人无不动容。',
         en_desc="In the fifth year of Jianxing, as Zhuge Liang prepared to lead the army north to Hanzhong, he submitted this memorial to the Later Sovereign. In it he urged his lord to keep worthy ministers close, keep petty men away and open the paths of remonstrance, and he recalled the charge the late emperor had entrusted to him, vowing to pacify the Central Plain and restore the House of Han. Its words are so earnest that no reader is unmoved."),
    dict(key='maijing', zh='《脉经》', en='Maijing', rarity='famed', type='book', vis='book', w=85,
         mod=dict(health=0.15, negate_health_penalty_add=0.1, learning=1),
         date='250.1.1', arrive=247, place='c_luoyang',
         author=dict(id='hd_bk_wang_shuhe', name='hd_bk_name_shuhe', house='house_111010008022013', culture='yanzhou', faith='confucian_faith', rite='jingxue',
                     birth=201, traits=['education_learning_3', 'lifestyle_physician', 'diligent'], skills=dict(learning=17)), new=True,
         zh_desc='王叔和任太医令，整理前代的脉学，归纳出二十四种脉象，分辨各自的形状和所主的病症。他又搜集整理张仲景的遗书，《伤寒杂病论》因此得以流传。诊脉从此有章法可循。',
         en_desc="As Grand Physician, Wang Shuhe sorted the pulse lore of earlier ages into twenty-four pulse forms, distinguishing the shape of each and the illness it signals. He also gathered and edited the surviving writings of Zhang Zhongjing, which is why the Treatise on Cold Damage survived. From then on, pulse diagnosis had rules to follow."),
    dict(key='sanguozhi', zh='《三国志》', en='Records of the Three Kingdoms', rarity='illustrious', type='book', vis='book', w=100,
         mod=dict(learning=3, monthly_prestige=0.5, monthly_learning_lifestyle_xp_gain_mult=0.1),
         date='285.1.1', arrive=282, place='c_luoyang',
         author=dict(id='chen_shou', name='uuii_book_chen_shou_name', house='uuii_book_house_15582d92e0ab', culture='yizhou', faith='confucian_faith', rite='jingxue',
                     birth=233, traits=['education_learning_4', 'honest', 'diligent'], skills=dict(learning=20, stewardship=12)),
         zh_desc='陈寿先后仕于蜀、晋，把魏、蜀、吴三书各自成篇，记述汉末到晋初九十多年的史事。叙事简洁，取材审慎，当时的人称赞他善于叙事，有良史之才。',
         en_desc="Chen Shou served first Shu and then Jin. He wrote separate books for Wei, Shu and Wu, covering more than ninety years from the end of Han to the beginning of Jin. His narrative is concise and his sources carefully chosen, and his contemporaries praised him as a fine storyteller with the gifts of a good historian."),
    dict(key='hanjin_chunqiu', zh='《汉晋春秋》', en='Annals of Han and Jin', rarity='famed', type='book', vis='book', w=90,
         mod=dict(learning=2, monthly_prestige=0.5),
         date='375.1.1', arrive=372, place='d_xiangyang',
         author=dict(id='xi_zao_chi', name='uuii_book_xi_zao_chi_name', house='uuii_book_house_e7e87682e209', culture='jingzhou', faith='confucian_faith', rite='jingxue',
                     birth=320, traits=['education_learning_4', 'gregarious', 'honest'], skills=dict(learning=19)),
         zh_desc='习凿齿看出桓温有不臣之心，便撰写此书寄托规劝。书从汉光武帝写起，到晋愍帝为止；三国之中以蜀汉为正统，认为晋朝承接的是汉统，不应承接曹魏。',
         en_desc="Seeing that Huan Wen harboured disloyal ambitions, Xi Zaochi wrote this book as a veiled admonition. It runs from Emperor Guangwu of Han to Emperor Min of Jin and treats Shu-Han as the legitimate dynasty of the Three Kingdoms, arguing that Jin inherited the mandate of Han rather than of Wei."),
    dict(key='fahua', zh='《妙法莲华经》', en='Lotus Sutra', rarity='illustrious', type='book', vis='book', w=100,
         mod=dict(learning=1, monthly_piety=1, monthly_piety_gain_mult=0.1),
         date='406.1.1', arrive=401, place='d_jingzhao',
         author=dict(id='hd_bk_jiumoluoshi', name='hd_bk_name_luoshi', house='hd_bk_house_jiumo', culture='kucha', faith='mahayana_faith', rite='mahayana',
                     birth=344, traits=['education_learning_5', 'theologian', 'patient', 'diligent'], skills=dict(learning=24)), new=True,
         zh_desc='鸠摩罗什在长安逍遥园主持译场，重译《法华》七卷。译文流畅，既保留梵本原意，又合乎汉语的文采。经中开权显实、会三归一，后来成为天台宗立宗的根本经典。',
         en_desc="In the Xiaoyao Garden at Chang'an, Kumarajiva led a translation bureau that rendered the Lotus Sutra anew in seven scrolls. The translation flows easily, keeping the sense of the Sanskrit while reading like fine Chinese. Its teaching that the three vehicles are one became the foundation of the Tiantai school."),
    dict(key='shishuo', zh='《世说新语》', en='A New Account of the Tales of the World', rarity='famed', type='book', vis='book', w=90,
         mod=dict(diplomacy=2, learning=1, monthly_diplomacy_lifestyle_xp_gain_mult=0.1),
         date='440.1.1', arrive=437, place='d_danyang',
         author=dict(id='1801123', name='Yiqing_7FA9_6176', house='house_suiyuli_liu', culture='xuzhou', faith='confucian_faith', rite='jingxue',
                     birth=404, traits=['education_learning_3', 'gregarious'], skills=dict(learning=15, diplomacy=12)),
         zh_desc='临川王刘义庆招集文学之士，采集汉末到东晋名士的言谈轶事，分为德行、言语、政事、文学等三十六门。往往三言两语，就见出一个人的风度神采，读起来如同与晋人对坐。',
         en_desc="Liu Yiqing, Prince of Linchuan, gathered men of letters to collect the sayings and anecdotes of famous men from the end of Han to the Eastern Jin, arranging them under thirty-six headings such as Virtue, Speech, Government and Letters. A few words are often enough to show a man's whole bearing; reading it is like sitting face to face with the people of Jin."),
    dict(key='bencao_jizhu', zh='《本草经集注》', en='Collected Commentaries on the Materia Medica', rarity='famed', type='book', vis='book', w=90,
         mod=dict(health=0.15, learning=2, epidemic_resistance=4),
         date='500.1.1', arrive=497, place='d_danyang',
         author=dict(id='danyang_tao_018', name='Hongjing_5F18_666F', house='danyang_tao', culture='yangzhou', faith='shangqing_faith', rite='shangqing',
                     birth=456, traits=['education_learning_4', 'lifestyle_mystic', 'content'], skills=dict(learning=21)),
         zh_desc='陶弘景隐居茅山，把《神农本草经》和《名医别录》整理合编为七卷，收药七百三十种。他按玉石、草木、虫兽、果菜、米食分类，又用朱、墨两色区分新旧条文，药物分类的方法由此完备。',
         en_desc="In retreat on Mount Mao, Tao Hongjing merged the Shennong Bencao Jing with the Supplementary Records of Famous Physicians into seven scrolls covering seven hundred and thirty drugs. He sorted them into stones, plants, insects and beasts, fruits and vegetables, and grains, and wrote old and new entries in red and black ink, perfecting the classification of drugs."),
    dict(key='shuijing_zhu', zh='《水经注》', en='Commentary on the Water Classic', rarity='illustrious', type='book', vis='book', w=100,
         mod=dict(stewardship=2, learning=1, monthly_stewardship_lifestyle_xp_gain_mult=0.1),
         date='515.1.1', arrive=512, place='c_luoyang',
         author=dict(id='hd_bk_li_daoyuan', name='hd_bk_name_daoyuan', house='hd_bk_house_fanyang_li', culture='youzhou', faith='confucian_faith', rite='jingxue',
                     birth=470, traits=['education_stewardship_4', 'just', 'diligent', 'wrathful'], skills=dict(stewardship=15, learning=16)), new=True,
         zh_desc='郦道元以《水经》为纲，为一千二百五十二条河流水道作注，沿途的山陵、城邑、关津、古迹和风土传说，四十卷中无所不包。文笔清丽，描写山水的段落历来为人称道。',
         en_desc="Taking the Water Classic as his outline, Li Daoyuan annotated one thousand two hundred and fifty-two rivers and streams, and his forty scrolls take in every mountain, city, pass, ford, ruin and local legend along their courses. His prose is clear and graceful, and his descriptions of landscape have been admired ever since."),
    dict(key='qimin_yaoshu', zh='《齐民要术》', en='Qimin Yaoshu', rarity='illustrious', type='book', vis='book', w=100,
         mod=dict(stewardship=3, domain_tax_mult=0.05, build_gold_cost=-0.05),
         date='540.1.1', arrive=537, place='d_qiguo',
         author=dict(id='hd_bk_jia_sixie', name='hd_bk_name_sixie', house='hd_bk_house_yidu_jia', culture='qingzhou', faith='confucian_faith', rite='jingxue',
                     birth=480, traits=['education_stewardship_4', 'diligent', 'patient'], skills=dict(stewardship=18)), new=True,
         zh_desc='贾思勰广采经传和民间歌谣，向老农请教，又亲身试验，写成此书。从耕田、种谷、栽树、畜牧，到酿造、烹饪，共九十二篇，农家生计无所不包。',
         en_desc="Jia Sixie gleaned from the classics and folk songs, questioned old farmers and tested everything himself before writing this book. Its ninety-two chapters run from ploughing, grain, orchards and herds to brewing and cooking, leaving no part of a farming household's livelihood untouched."),
]

NEW_DYN = [
    dict(dyn='hd_bk_dyn_fanyang_li', house='hd_bk_house_fanyang_li', name='111010301000001_Li', culture='youzhou', zh='范阳郦氏'),
    dict(dyn='hd_bk_dyn_yidu_jia', house='hd_bk_house_yidu_jia', name='111010135000001_Jia', culture='qingzhou', zh='益都贾氏'),
    dict(dyn='hd_bk_dyn_jiumo', house='hd_bk_house_jiumo', name='114030032000001_JiuMo', culture='kucha', zh='龟兹鸠摩氏'),
]

NEW_CHARS = {
    'hd_bk_wang_shuhe': dict(comment='王叔和 名熙 山阳高平人 魏太医令 撰《脉经》', death='280.1.1'),
    'hd_bk_jiumoluoshi': dict(comment='鸠摩罗什 龟兹人 后秦国师 译《妙法莲华经》等', death='413.4.13'),
    'hd_bk_li_daoyuan': dict(comment='郦道元 字善长 范阳涿县人 北魏御史中尉 撰《水经注》 527 年遇害于阴盘驿', death='527.10.1'),
    'hd_bk_jia_sixie': dict(comment='贾思勰 益都人 北魏高阳太守 撰《齐民要术》（生卒不详，取约数）', death='550.1.1'),
}
NAME_LOC = {
    'hd_bk_name_shuhe': ('叔和', 'Shuhe'),
    'hd_bk_name_luoshi': ('罗什', 'Luoshi'),
    'hd_bk_name_daoyuan': ('道元', 'Daoyuan'),
    'hd_bk_name_sixie': ('思勰', 'Sixie'),
}

HEADER = '# 本文件由 tools/hd_bk_artifacts/gen_bk_artifacts.py 生成，改动请改生成器后重跑。\n'


def var_of(b):
    return b.get('var', 'hd_bk_' + b['key'])


def fmt_num(v):
    if isinstance(v, float):
        s = ('%.3f' % v).rstrip('0').rstrip('.')
        return s
    return str(v)


def w(path, text, bom=True, crlf=False):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    if crlf:
        text = text.replace('\r\n', '\n').replace('\n', '\r\n')
    with open(full, 'w', encoding='utf-8-sig' if bom else 'utf-8', newline='') as f:
        f.write(text)
    print('wrote', path)


# ---------------------------------------------------------------------------
def gen_effects():
    o = [HEADER, '# 汉晋典籍特殊宝物：创建、作者解析、作者出场、回退发放、按年检查\n',
         '# 去重：每件宝物创建成功即设 global_var:hd_bk_done_<key>；开局另按宝物变量扫描一次（history 里建的也算）。\n\n']

    # 通用创建：在 $OWNER$ 作用域内建宝物；scope:hd_bk_creator 存在则记作者，否则记为"历史之前"
    o.append('''# 通用创建。调用前可存 scope:hd_bk_creator（作者）；不存则宝物记为前代流传。
hd_bk_make_artifact_effect = {
	$OWNER$ = {
		if = {
			limit = { is_alive = yes }
			# 书籍随机主题特征描述要用 scope:author
			if = { limit = { exists = scope:hd_bk_creator } scope:hd_bk_creator = { save_scope_as = author } }
			else = { save_scope_as = author }
			# 2026-11-30 日志修复：照原版 create_artifact_book_effect，书籍主题权重读 scope:owner（实际持有者）；
			# 有作者时在持有者身上记 book_artifact_author（1 天），主题按作者算；作者作用域仍独立
			save_scope_as = owner
			if = {
				limit = { exists = scope:hd_bk_creator }
				set_variable = { name = book_artifact_author value = scope:hd_bk_creator days = 1 }
			}
			if = {
				limit = { exists = scope:hd_bk_creator }
				create_artifact = {
					name = hd_bk_$KEY$_name
					description = hd_bk_$KEY$_description
					rarity = $RARITY$
					type = $TYPE$
					template = hd_han_unique_book_template
					visuals = $VIS$
					wealth = $W$
					quality = $W$
					max_durability = 120
					decaying = no
					creator = scope:hd_bk_creator
					modifier = hd_bk_$KEY$_modifier
					save_scope_as = newly_created_artifact
				}
			}
			else = {
				create_artifact = {
					name = hd_bk_$KEY$_name
					description = hd_bk_$KEY$_description
					rarity = $RARITY$
					type = $TYPE$
					template = hd_han_unique_book_template
					visuals = $VIS$
					wealth = $W$
					quality = $W$
					max_durability = 120
					decaying = no
					history = { type = created_before_history }
					modifier = hd_bk_$KEY$_modifier
					save_scope_as = newly_created_artifact
				}
			}
			scope:newly_created_artifact = {
				set_variable = { name = historical_unique_artifact value = yes }
				set_variable = hd_bk_$KEY$
			}
			set_global_variable = hd_bk_done_$KEY$
			hd_bk_toast_effect = yes
			debug_log = "HD_BK CREATED $KEY$"
		}
	}
}

# 玩家得到时弹提示（开局 history 阶段尚无玩家，不弹）
hd_bk_toast_effect = {
	if = {
		limit = { is_ai = no }
		send_interface_toast = {
			type = event_toast_effect_good
			title = hd_bk_toast_title
			desc = hd_bk_toast_desc
			left_icon = this
		}
	}
}

''')
    for b in BOOKS:
        k = b['key']
        o.append('# ' + (b.get('zh') or k) + '\n')
        if b.get('reuse'):
            # 复用旧效果（zz_hd_han_treasures_effects.txt）；旧效果内部已加 hd_bk_done_<key> 去重
            old = 'hd_han_create_shanghan_zabing_lun_effect' if k == 'shanghan' else 'hd_han_create_taiping_qingling_dao_effect'
            o.append('hd_bk_make_%s_effect = {\n\tif = {\n\t\tlimit = { NOT = { exists = global_var:hd_bk_done_%s } }\n\t\t$OWNER$ = { if = { limit = { is_alive = yes } %s = { OWNER = this } } }\n\t}\n}\n' % (k, k, old))
        else:
            o.append('hd_bk_make_%s_effect = {\n\tif = {\n\t\tlimit = { NOT = { exists = global_var:hd_bk_done_%s } }\n\t\thd_bk_make_artifact_effect = { OWNER = $OWNER$ KEY = %s RARITY = %s TYPE = %s VIS = %s W = %d }\n\t}\n}\n'
                     % (k, k, k, b['rarity'], b['type'], b['vis'], b['w']))
        # 作者亲撰：记作者为创作者
        o.append('hd_bk_create_%s_effect = {\n\t$OWNER$ = { save_scope_as = hd_bk_creator }\n\thd_bk_make_%s_effect = { OWNER = $OWNER$ }\n\tclear_saved_scope = hd_bk_creator\n}\n\n' % (k, k))

    # 回退：著书地最高统治者 → 天下共主 → 不发
    o.append('''# 回退发放：著书地（郡取郡治所在县）持有者的最高领主；没有则给天下共主（h_china）
hd_bk_fallback_effect = {
	title:$PLACE$ ?= {
		if = {
			limit = { tier = tier_county }
			holder ?= { top_liege = { save_scope_as = hd_bk_recipient } }
		}
		else = {
			title_capital_county.holder ?= { top_liege = { save_scope_as = hd_bk_recipient } }
		}
	}
	if = {
		limit = { NOT = { exists = scope:hd_bk_recipient } }
		title:h_china.holder ?= { save_scope_as = hd_bk_recipient }
	}
	if = {
		limit = { exists = scope:hd_bk_recipient }
		hd_bk_make_$KEY$_effect = { OWNER = scope:hd_bk_recipient }
		debug_log = "HD_BK FALLBACK $KEY$"
	}
	clear_saved_scope = hd_bk_recipient
}

# 出场宫廷：著书地最高统治者 → 天下共主
hd_bk_find_court_effect = {
	title:$PLACE$ ?= {
		if = {
			limit = { tier = tier_county }
			holder ?= { top_liege = { save_scope_as = hd_bk_court } }
		}
		else = {
			title_capital_county.holder ?= { top_liege = { save_scope_as = hd_bk_court } }
		}
	}
	if = {
		limit = { NOT = { exists = scope:hd_bk_court } }
		title:h_china.holder ?= { save_scope_as = hd_bk_court }
	}
}

''')

    # 每件：作者解析 / 是否曾存在 / 出场 / 检查
    for b in BOOKS:
        if b.get('flow'):
            continue
        k = b['key']
        a = b['author']
        o.append('#### %s\n' % (b.get('zh') or k))
        if a:
            ptrs = list(b.get('ptrs', [])) + ['hd_hb_p_' + a['id'], 'hd_bk_p_' + k]
            # 解析在世作者 → scope:hd_bk_author
            lines = ['hd_bk_author_%s_effect = {' % k]
            first = True
            for p in ptrs:
                kw = 'if' if first else 'else_if'
                lines.append('\t%s = {\n\t\tlimit = { global_var:%s ?= { is_alive = yes } }\n\t\tglobal_var:%s = { save_scope_as = hd_bk_author }\n\t}' % (kw, p, p))
                first = False
            lines.append('\telse_if = {\n\t\tlimit = { character:%s ?= { is_alive = yes } }\n\t\tcharacter:%s = { save_scope_as = hd_bk_author }\n\t}' % (a['id'], a['id']))
            lines.append('}\n')
            o.append('\n'.join(lines))
            # 作者是否曾经存在过（含已死）
            cond = ['exists = character:%s' % a['id']] + ['has_global_variable = %s' % p for p in ptrs]
            # 出场
            skills = ''.join('\t\t\t%s = %d\n' % (s, v) for s, v in a['skills'].items())
            traits = ''.join('\t\t\ttrait = %s\n' % t for t in ['historical_character'] + a['traits'])
            o.append('''hd_bk_arrive_%(k)s_effect = {
	if = {
		limit = {
			NOR = {
				%(cond)s
			}
		}
		hd_bk_find_court_effect = { PLACE = %(place)s }
		if = {
			limit = { exists = scope:hd_bk_court }
			create_character = {
				name = %(name)s
				age = %(age)d
				gender_female_chance = 0
				random_traits = no
				dynasty_house = house:%(house)s
				culture = culture:%(culture)s
				faith = faith:%(faith)s
				rite = rite:%(rite)s
				employer = scope:hd_bk_court
%(traits)s%(skills)s				save_scope_as = hd_bk_new_author
			}
			scope:hd_bk_new_author = { add_character_flag = hd_popclean_protect }
			set_global_variable = { name = hd_bk_p_%(k)s value = scope:hd_bk_new_author }
			set_global_variable = { name = hd_hb_p_%(id)s value = scope:hd_bk_new_author }
			debug_log = "HD_BK ARRIVE %(k)s"
		}
		clear_saved_scope = hd_bk_court
	}
}
''' % dict(k=k, cond='\n\t\t\t\t'.join(cond), place=b['place'], name=a['name'], age=b['arrive'] - a['birth'],
           house=a['house'], culture=a['culture'], faith=a['faith'], rite=a['rite'], id=a['id'],
           traits=traits.replace('\t\t\t', '\t\t\t\t'), skills=skills.replace('\t\t\t', '\t\t\t\t')))
        # 检查
        lines = ['hd_bk_check_%s_effect = {' % k,
                 '\tif = {',
                 '\t\tlimit = { NOT = { exists = global_var:hd_bk_done_%s } }' % k]
        if a:
            lines.append('\t\tif = {\n\t\t\tlimit = { current_date >= %d.1.1 current_date < %s }\n\t\t\thd_bk_arrive_%s_effect = yes\n\t\t}' % (b['arrive'], b['date'], k))
            hold = ''
            if b.get('hold_ptr'):
                # 华佗/张机这类由其他系统建人并自带著书事件的，事件窗口内让路
                hold = '\n\t\t\t\tNAND = {\n\t\t\t\t\tglobal_var:%s ?= { is_alive = yes }\n\t\t\t\t\tcurrent_date < %s\n\t\t\t\t}' % (b['hold_ptr'], b['hold_until'])
            lines.append('\t\tif = {\n\t\t\tlimit = {\n\t\t\t\tcurrent_date >= %s%s\n\t\t\t}\n\t\t\thd_bk_author_%s_effect = yes\n\t\t\tif = {\n\t\t\t\tlimit = { exists = scope:hd_bk_author }\n\t\t\t\thd_bk_create_%s_effect = { OWNER = scope:hd_bk_author }\n\t\t\t}\n\t\t\telse = {\n\t\t\t\thd_bk_fallback_effect = { KEY = %s PLACE = %s }\n\t\t\t}\n\t\t\tclear_saved_scope = hd_bk_author\n\t\t}'
                         % (b['date'], hold, k, k, k, b['place']))
        else:
            lines.append('\t\tif = {\n\t\t\tlimit = { current_date >= %s }\n\t\t\thd_bk_fallback_effect = { KEY = %s PLACE = %s }\n\t\t}' % (b['date'], k, b['place']))
        lines.append('\t}\n}\n')
        o.append('\n'.join(lines) + '\n')

    # 汇总
    o.append('# 每年（及开局）检查全部按年生成的宝物\nhd_bk_check_all_effect = {\n')
    for b in BOOKS:
        if not b.get('flow'):
            o.append('\thd_bk_check_%s_effect = yes\n' % b['key'])
    o.append('}\n\n')

    # 开局去重扫描
    o.append('# 开局：history 里已建的宝物补上完成标记（history 阶段设的全局变量是否保留未证实，这里按宝物变量再认一遍）\nhd_bk_startup_scan_effect = {\n')
    for b in BOOKS:
        k = b['key']
        o.append('\tif = {\n\t\tlimit = {\n\t\t\tNOT = { exists = global_var:hd_bk_done_%s }\n\t\t\tany_living_character = { any_character_artifact = { has_variable = %s } }\n\t\t}\n\t\tset_global_variable = hd_bk_done_%s\n\t}\n' % (k, var_of(b), k))
    o.append('}\n\n')

    # 出师表
    o.append('''# 《出师表》：诸葛亮第一次北伐上表时发。$SHU$ = 蜀主；优先给刘禅，刘禅不在给蜀主
hd_bk_grant_chushibiao_effect = {
	if = {
		limit = { NOT = { exists = global_var:hd_bk_done_chushibiao } }
		if = {
			limit = { global_var:hd_zs_p_zhu_ge_liang ?= { is_alive = yes } }
			global_var:hd_zs_p_zhu_ge_liang = { save_scope_as = hd_bk_creator }
		}
		else_if = {
			limit = { character:zhu_ge_liang ?= { is_alive = yes } }
			character:zhu_ge_liang = { save_scope_as = hd_bk_creator }
		}
		if = {
			limit = { character:liu_chan ?= { is_alive = yes } }
			character:liu_chan = { save_scope_as = hd_bk_recipient }
		}
		else_if = {
			limit = { global_var:hd_hb_p_liu_chan ?= { is_alive = yes } }
			global_var:hd_hb_p_liu_chan = { save_scope_as = hd_bk_recipient }
		}
		else = {
			$SHU$ ?= { save_scope_as = hd_bk_recipient }
		}
		if = {
			limit = { exists = scope:hd_bk_recipient }
			hd_bk_make_chushibiao_effect = { OWNER = scope:hd_bk_recipient }
		}
		clear_saved_scope = hd_bk_creator
		clear_saved_scope = hd_bk_recipient
	}
}
''')
    w('common/scripted_effects/zz_hd_bk_artifacts_effects.txt', ''.join(o))


def gen_modifiers():
    o = [HEADER, '# 汉晋典籍宝物修正（数值按 2026-11-28 草表；未走 zz_hd_artifact_skill_balance 的 +1 封顶）\n\n']
    for b in BOOKS:
        if b.get('reuse'):
            continue
        body = ' '.join('%s = %s' % (kk, fmt_num(vv)) for kk, vv in b['mod'].items())
        o.append('hd_bk_%s_modifier = { %s }\n' % (b['key'], body))
    o.append('''
# 《太平经》沿用旧效果 hd_han_create_taiping_qingling_dao_effect，主修正改为学识 +2
hd_bk_taiping_jing_modifier = { learning = 2 }

# 练习五禽戏（弱档）：五年
hd_bk_wuqinxi_practice_modifier = {
	icon = health_positive
	health = 0.25
	epidemic_resistance = 10
}
''')
    w('common/modifiers/zz_hd_bk_artifacts_modifiers.txt', ''.join(o))


def gen_on_actions():
    w('common/on_action/zz_hd_bk_artifacts_on_actions.txt', HEADER + '''# 汉晋典籍宝物：开局去重补发、每年检查
on_game_start_after_lobby = {
	on_actions = { hd_bk_artifacts_startup }
}
yearly_global_pulse = {
	on_actions = { hd_bk_artifacts_yearly }
}

hd_bk_artifacts_startup = {
	effect = {
		hd_bk_startup_scan_effect = yes
		hd_bk_check_all_effect = yes
	}
}

hd_bk_artifacts_yearly = {
	effect = {
		hd_bk_check_all_effect = yes
	}
}
''')


def gen_decisions():
    w('common/decisions/zz_hd_bk_artifacts_decisions.txt', HEADER + '''# 注解《孙子》：曹操专属；军事 >20、王国级以上、年过五十。AI 必点。
hd_bk_sunzi_luejie_decision = {
	picture = {
		reference = "gfx/interface/illustrations/decisions/tgp_scholars.dds"
	}
	title = hd_bk_sunzi_luejie_decision
	desc = hd_bk_sunzi_luejie_decision_desc
	selection_tooltip = hd_bk_sunzi_luejie_decision_tooltip
	confirm_text = hd_bk_sunzi_luejie_decision_confirm
	decision_group_type = major

	is_shown = {
		character:cao_cao ?= { this = root }
		NOT = { exists = global_var:hd_bk_done_sunzi_luejie }
	}
	is_valid = {
		martial > 20
		highest_held_title_tier >= tier_kingdom
		age > 50
	}
	effect = {
		hd_bk_create_sunzi_luejie_effect = { OWNER = root }
	}

	ai_check_interval = 6
	ai_potential = { always = yes }
	ai_will_do = { base = 100 }
}

# 练习五禽戏：装备《五禽戏》后可用，五年一次
hd_bk_wuqinxi_decision = {
	picture = {
		reference = "gfx/interface/illustrations/decisions/decision_physician.dds"
	}
	title = hd_bk_wuqinxi_decision
	desc = hd_bk_wuqinxi_decision_desc
	selection_tooltip = hd_bk_wuqinxi_decision_tooltip
	confirm_text = hd_bk_wuqinxi_decision_confirm

	is_shown = {
		any_equipped_character_artifact = { has_variable = hd_bk_wuqinxi }
	}
	cooldown = { years = 5 }
	effect = {
		add_stress = -20
		add_character_modifier = {
			modifier = hd_bk_wuqinxi_practice_modifier
			years = 5
		}
	}

	ai_check_interval = 12
	ai_potential = { always = yes }
	ai_will_do = { base = 100 }
}
''')


def gen_dynasties():
    o = [HEADER]
    for d in NEW_DYN:
        o.append('# %s\n%s = {\n\tname = "%s"\n\tculture = "%s"\n}\n\n' % (d['zh'], d['dyn'], d['name'], d['culture']))
    w('common/dynasties/zz_hd_bk_author_dynasties.txt', ''.join(o))
    o = [HEADER]
    for d in NEW_DYN:
        o.append('# %s\n%s = {\n\tname = "%s"\n\tdynasty = "%s"\n}\n\n' % (d['zh'], d['house'], d['name'], d['dyn']))
    w('common/dynasty_houses/zz_hd_bk_author_houses.txt', ''.join(o))


def gen_history():
    o = [HEADER, '# 汉晋典籍宝物新增作者。开局后出生者由 hd_bk_arrive_<key>_effect 出场（宝物诞生前三年，鸠摩罗什 401 年入长安）。\n\n']
    for b in BOOKS:
        a = b.get('author')
        if not (a and b.get('new')):
            continue
        c = NEW_CHARS[a['id']]
        # 教育与性格放到 16 岁条目（鸠摩罗什在 346 开局才 2 岁，开局未成年不能带成年特质）
        traits = '\ttrait = historical_character\n'
        adult = ' '.join('add_trait = %s' % t for t in a['traits'])
        skills = ''.join('\t%s = %d\n' % (s, v) for s, v in a['skills'].items())
        o.append('''%(id)s = { # %(comment)s
	name = "%(name)s"
	dynasty_house = %(house)s
	culture = %(culture)s
	rite = %(rite)s
%(traits)s%(skills)s	%(birth)d.1.1 = { birth = yes }
	%(adult_y)d.1.1 = {
		effect = { %(adult)s }
	}
	%(date)s = {
		effect = { hd_bk_create_%(key)s_effect = { OWNER = this } }
	}
	%(death)s = { death = yes }
}

''' % dict(id=a['id'], comment=c['comment'], name=a['name'], house=a['house'], culture=a['culture'], rite=a['rite'],
           traits=traits, skills=skills, birth=a['birth'], date=b['date'], key=b['key'], death=c['death'],
           adult=adult, adult_y=a['birth'] + 16))
    w('history/characters/zz_hd_bk_authors.txt', ''.join(o))


def esc(s):
    return s.replace('"', '\\"').replace('\n', '\\n')


def gen_loc():
    zh = ['l_simp_chinese:\n', ' # 汉晋典籍宝物（tools/hd_bk_artifacts/gen_bk_artifacts.py 生成）\n']
    en = ['l_english:\n', ' # Han-Jin classic texts (generated by tools/hd_bk_artifacts/gen_bk_artifacts.py)\n']
    for b in BOOKS:
        if b.get('reuse'):
            continue
        k = b['key']
        zh.append(' hd_bk_%s_name:0 "%s"\n hd_bk_%s_description:0 "%s"\n' % (k, b['zh'], k, esc(b['zh_desc'])))
        en.append(' hd_bk_%s_name:0 "%s"\n hd_bk_%s_description:0 "%s"\n' % (k, b['en'], k, esc(b['en_desc'])))
    for kk, (z, e) in NAME_LOC.items():
        zh.append(' %s:0 "%s"\n' % (kk, z))
        en.append(' %s:0 "%s"\n' % (kk, e))
    zh.append(''' hd_bk_toast_title:0 "典籍入藏"
 hd_bk_toast_desc:0 "[newly_created_artifact.GetName]已归你所有。"
 hd_bk_sunzi_luejie_decision:0 "注解《孙子》"
 hd_bk_sunzi_luejie_decision_desc:0 "兵书以《孙子》为首，可历来的注解繁冗，要旨反倒模糊了。以我半生征战的心得，删繁就简，亲自作注，可以让诸将明白用兵的要领。"
 hd_bk_sunzi_luejie_decision_tooltip:0 "亲注《孙子》，得《孙子略解》"
 hd_bk_sunzi_luejie_decision_confirm:0 "提笔作注"
 hd_bk_wuqinxi_decision:0 "练习五禽戏"
 hd_bk_wuqinxi_decision_desc:0 "依照华佗传下的法子，模仿虎、鹿、熊、猿、鸟的姿态，舒展筋骨，导引气血。"
 hd_bk_wuqinxi_decision_tooltip:0 "练习五禽戏，减轻压力，强健身体"
 hd_bk_wuqinxi_decision_confirm:0 "习练"
 hd_bk_wuqinxi_practice_modifier:0 "五禽戏"
 hd_bk_wuqinxi_practice_modifier_desc:0 "常练五禽之戏，身体轻便，疫病少侵。"
''')
    en.append(''' hd_bk_toast_title:0 "A Classic Enters the Collection"
 hd_bk_toast_desc:0 "[newly_created_artifact.GetName] is now yours."
 hd_bk_sunzi_luejie_decision:0 "Annotate Sunzi"
 hd_bk_sunzi_luejie_decision_desc:0 "Sunzi stands first among the military classics, yet the commentaries on it have grown so wordy that its point is lost. Drawing on half a lifetime of campaigning, I shall cut them down and write my own notes, so that my generals may grasp what truly matters in war."
 hd_bk_sunzi_luejie_decision_tooltip:0 "Annotate Sunzi yourself and gain the Brief Commentary on Sunzi"
 hd_bk_sunzi_luejie_decision_confirm:0 "Take Up the Brush"
 hd_bk_wuqinxi_decision:0 "Practise the Five Animal Frolics"
 hd_bk_wuqinxi_decision_desc:0 "Following the method Hua Tuo handed down, imitate the postures of the tiger, deer, bear, ape and bird to stretch the sinews and move the blood and breath."
 hd_bk_wuqinxi_decision_tooltip:0 "Practise the Five Animal Frolics to relieve stress and strengthen the body"
 hd_bk_wuqinxi_decision_confirm:0 "Practise"
 hd_bk_wuqinxi_practice_modifier:0 "Five Animal Frolics"
 hd_bk_wuqinxi_practice_modifier_desc:0 "Regular practice of the Five Animal Frolics keeps the body light and wards off pestilence."
''')
    w('localization/simp_chinese/zz_hd_bk_artifacts_l_simp_chinese.yml', ''.join(zh))
    w('localization/english/zz_tr_hd_bk_artifacts_l_english.yml', ''.join(en))


if __name__ == '__main__':
    gen_effects()
    gen_modifiers()
    gen_on_actions()
    gen_decisions()
    gen_dynasties()
    gen_history()
    gen_loc()
    # 供手改 history 时核对：作者、日期
    for b in BOOKS:
        a = b.get('author')
        print('%-16s %-10s %-20s %s' % (b['key'], b.get('date', 'flow'), a['id'] if a else '-', b.get('place', '-')))
