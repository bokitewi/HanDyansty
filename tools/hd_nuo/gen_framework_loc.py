# -*- coding: utf-8 -*-
"""大傩/傩仪框架本地化（中、英）。重跑：python -X utf8 tools/hd_nuo/gen_framework_loc.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

ZH = {}
EN = {}


def k(key, zh, en):
    ZH[key] = zh
    EN[key] = en


def sv(name):
    return "[SCOPE.ScriptValue('" + name + "')|0]"


GAIN = sv('hd_nuo_gain')
TOTAL = sv('hd_nuo_total')

# ---------------- 活动 ----------------
k('activity_hd_nuo_imperial', '大傩', 'Great Exorcism')
k('activity_hd_nuo_imperial_name', '[ACTIVITY.GetOwner.GetNamePossessiveOrMy|U]大傩', '[ACTIVITY.GetOwner.GetNamePossessiveOrMy|U] Great Exorcism')
k('activity_hd_nuo_imperial_desc',
  '先腊一日，大傩，谓之逐疫。选中黄门子弟年十岁以上、十二以下百二十人为侲子，皆赤帻皂制，执大鼗。方相氏黄金四目，蒙熊皮，玄衣朱裳，执戈扬盾；十二兽有衣毛角。夜漏上水，朝臣会，执事者皆赤帻陛卫。\\n\\n诵辞已毕，方相与十二兽舞，嚾呼周遍，前后省三过，持炬火送疫出端门，门外驺骑传火弃雒水中。苇戟、桃杖以赐公、卿、将军、特侯、诸侯云。',
  'On the day before the La sacrifice the court holds the Great Exorcism to drive out pestilence. One hundred and twenty palace boys between ten and twelve years of age are chosen as Zhenzi, in red headcloths and black robes, holding great hand-drums. The Fangxiang wears four eyes of gold and a bearskin, a black jacket and red skirt, and wields halberd and shield; the Twelve Beasts go in fur and horns. When the night clock is filled, the court assembles and every officer stands guard in a red headcloth.\\n\\nWhen the chant is done, the Fangxiang and the Twelve Beasts dance and cry through every hall, three rounds front and back, then carry torches to send the pestilence out of the gate, where riders relay the fire to the river and cast it in. Reed halberds and peach staves are bestowed upon the high officers and lords.')
k('activity_hd_nuo_imperial_owner', '主持大傩的君主', 'Exorcism Host')
k('activity_hd_nuo_imperial_plural', '大傩', 'Great Exorcisms')
k('activity_hd_nuo_imperial_host_an_a', '$articleblank_article$', 'a')
k('activity_hd_nuo_imperial_predicted_cost', '预计花费', 'Predicted Cost')
k('activity_hd_nuo_imperial_destination_selection', '大傩在京师宫中举行。', 'The Great Exorcism is held in the palace of the capital.')
k('activity_hd_nuo_imperial_province_desc', '你将在[ROOT.Province.GetName]宫中举行大傩，逐疫送岁。', "You will hold the Great Exorcism in the palace at [ROOT.Province.GetName] and send the old year's pestilence away.")
k('activity_hd_nuo_imperial_selection_tooltip', "举行[GetActivityType('activity_hd_nuo_imperial').GetName]：岁终逐疫，方相氏率侲子与十二兽巡宫，持炬送疫。", "Hold the [GetActivityType('activity_hd_nuo_imperial').GetName]: at year's end the Fangxiang leads the Zhenzi and the Twelve Beasts through the palace and sends the pestilence out by torchlight.")
k('activity_hd_nuo_imperial_conclusion_desc', '炬火已没入水中，宫门重新阖上。殿上只剩下烟气，和一年将尽的寒意。', 'The last torch has sunk beneath the water and the palace gates are shut again. Only smoke lingers in the halls, with the cold of a year at its end.')
k('activity_hd_nuo_imperial_host_desc',
  "\\n$BULLET_WITH_TAB$只能在十二月发起；与[GetActivityType('activity_hd_nuo_local').GetName]共用五年冷却\\n$BULLET_WITH_TAB$准备、诵辞、起舞、送疫、辟邪五阶段，逐段累积隆重度\\n$BULLET_WITH_TAB$按普通／成功／大成功获得[prestige_i][prestige|E]、[legitimacy|E]与宫廷派好感\\n$BULLET_WITH_TAB$成功以上，到场者获得健康与疾病抵抗\\n$BULLET_WITH_TAB$辟邪时可向在场公卿普赐桃杖（每人50金）、苇戟（每人30金）",
  "\\n$BULLET_WITH_TAB$Can only be started in December; shares a five-year cooldown with the [GetActivityType('activity_hd_nuo_local').GetName]\\n$BULLET_WITH_TAB$Five phases (Preparation, Chant, Dance, Expulsion, Warding) build up its magnificence\\n$BULLET_WITH_TAB$Grants [prestige_i][prestige|E], [legitimacy|E] and Courtly opinion by outcome\\n$BULLET_WITH_TAB$On success or better, attendees gain health and resistance to disease\\n$BULLET_WITH_TAB$During the Warding you may bestow peach staves (50 gold each) and reed halberds (30 gold each) on the officers present")
k('activity_hd_nuo_imperial_guest_desc', '\\n$BULLET_WITH_TAB$到场者对主人的[opinion|E]会提高\\n$BULLET_WITH_TAB$仪式成功时，到场者获得健康与疾病抵抗', '\\n$BULLET_WITH_TAB$Attendees gain [opinion|E] of the host\\n$BULLET_WITH_TAB$If the rite succeeds, attendees gain health and resistance to disease')
k('activity_hd_nuo_imperial_guest_help_text', '[activity_guests|E]入宫陪位，观方相逐疫。', '[activity_guests|E] attend at court and watch the Fangxiang drive out the pestilence.')

k('activity_hd_nuo_local', '傩仪', 'Exorcism Rite')
k('activity_hd_nuo_local_name', '[ACTIVITY.GetOwner.GetNamePossessiveOrMy|U]傩仪', '[ACTIVITY.GetOwner.GetNamePossessiveOrMy|U] Exorcism Rite')
k('activity_hd_nuo_local_desc',
  '岁终，郡国参酌宫中仪节，于治所城中逐除疫鬼：击鼓呼噪，方相执戈扬盾，率众巡行街里，叩门驱祟，最后持炬出城，投火于水。\\n\\n这是地方官组织、参酌宫廷仪节的仪式，各地做法不一，并非天下一律的古制。王充作《论衡·解除篇》，便不信解除真能去凶。',
  "At the end of the year the provinces follow the court's example and drive the plague-demons out of their seat: drums beat and crowds shout, the Fangxiang wields halberd and shield and leads the people through the streets, knocking at gates to chase out evil, and at last carries the torches out of the city to cast the fire into water.\\n\\nThe rite is arranged by local officials after the manner of the court; its forms differ from place to place, and it was never one uniform ancient rule. Wang Chong, in his Lunheng, doubted that such rites could banish misfortune at all.")
k('activity_hd_nuo_local_owner', '主持傩仪的君主', 'Rite Host')
k('activity_hd_nuo_local_plural', '傩仪', 'Exorcism Rites')
k('activity_hd_nuo_local_host_an_a', '$articleblank_article$', 'an')
k('activity_hd_nuo_local_predicted_cost', '预计花费', 'Predicted Cost')
k('activity_hd_nuo_local_destination_selection', '傩仪在治所城中举行。', 'The rite is held in the seat of your realm.')
k('activity_hd_nuo_local_province_desc', '你将在[ROOT.Province.GetName]城中主持傩仪，逐除疫鬼。', 'You will lead the rite in [ROOT.Province.GetName] and drive the plague-demons out.')
k('activity_hd_nuo_local_selection_tooltip', "举行[GetActivityType('activity_hd_nuo_local').GetName]：岁终逐疫，率城中百姓巡街叩门，送疫出城。", "Hold an [GetActivityType('activity_hd_nuo_local').GetName]: at year's end lead the townsfolk through the streets, knock at every gate and send the pestilence out of the city.")
k('activity_hd_nuo_local_conclusion_desc', '城外的水面上还漂着几点火星。人们陆续回家，把门关紧，今冬总算安了心。', 'A few sparks still drift on the water outside the walls. People make their way home and bar their doors; this winter, at least, their hearts are at ease.')
k('activity_hd_nuo_local_host_desc',
  "\\n$BULLET_WITH_TAB$只能在十二月发起；与[GetActivityType('activity_hd_nuo_imperial').GetName]共用五年冷却\\n$BULLET_WITH_TAB$准备、诵辞、起舞、送疫四阶段，逐段累积隆重度\\n$BULLET_WITH_TAB$按普通／成功／大成功获得[prestige_i][prestige|E]，治所县获得控制力与民众好感\\n$BULLET_WITH_TAB$成功以上，到场者获得健康与疾病抵抗",
  "\\n$BULLET_WITH_TAB$Can only be started in December; shares a five-year cooldown with the [GetActivityType('activity_hd_nuo_imperial').GetName]\\n$BULLET_WITH_TAB$Four phases (Preparation, Chant, Dance, Expulsion) build up its magnificence\\n$BULLET_WITH_TAB$Grants [prestige_i][prestige|E] by outcome; your capital county gains control and popular opinion\\n$BULLET_WITH_TAB$On success or better, attendees gain health and resistance to disease")
k('activity_hd_nuo_local_guest_desc', '\\n$BULLET_WITH_TAB$到场者对主人的[opinion|E]会提高\\n$BULLET_WITH_TAB$仪式成功时，到场者获得健康与疾病抵抗', '\\n$BULLET_WITH_TAB$Attendees gain [opinion|E] of the host\\n$BULLET_WITH_TAB$If the rite succeeds, attendees gain health and resistance to disease')
k('activity_hd_nuo_local_guest_help_text', '[activity_guests|E]来到城中，随傩队观礼。', '[activity_guests|E] come to the city and follow the exorcists.')

k('activity_window_character_hd_nuo_fangxiang', '方相氏', 'Fangxiang')

PH = [('prepare', '准备', 'Preparation', '整备侲子、十二兽与方相氏的衣具。', "The Zhenzi, the Twelve Beasts and the Fangxiang's gear are made ready."),
      ('chant', '诵辞', 'Chant', '领唱者唱逐疫之辞，侲子应和。', 'The leader sings the words of expulsion and the Zhenzi answer.'),
      ('dance', '起舞', 'Dance', '方相氏与十二兽起舞，嚾呼巡行。', 'The Fangxiang and the Twelve Beasts dance and cry through the halls.'),
      ('expel', '送疫', 'Expulsion', '持炬送疫出门，投火于水。', 'Torches carry the pestilence out of the gate and the fire is cast into water.'),
      ('gifts', '辟邪', 'Warding', '设桃梗苇茭，以桃杖、苇戟颁赐公卿。', 'Peach-wood charms and reed bundles are set up, and peach staves and reed halberds are bestowed.')]
for t in ['imperial', 'local']:
    for key, zh, en, dzh, den in PH:
        if t == 'local' and key == 'gifts':
            continue
        k(f'hd_nuo_{t}_{key}', zh, en)
        k(f'hd_nuo_{t}_{key}_desc', dzh, den)

k('hd_nuo_need_december_tt', '现在是十二月', 'It is December')
k('hd_nuo_shared_cooldown_tt', '五年内没有举行过大傩或傩仪', 'Has not held a Great Exorcism or Exorcism Rite in the last five years')

for v in [5, 10, 15, 25]:
    k(f'hd_nuo_score_up_{v}_tt', f'隆重度#P +{v}#!', f'Magnificence #P +{v}#!')
    k(f'hd_nuo_score_down_{v}_tt', f'隆重度#N -{v}#!', f'Magnificence #N -{v}#!')
for v in [5, 10]:
    k(f'hd_nuo_popular_up_{v}_tt', f'治所县民众好感#P +{v}#!（傩仪结束时合计，至多±10，持续1年）', f'Capital county popular opinion #P +{v}#! (totalled when the rite ends, at most ±10, lasts 1 year)')
    k(f'hd_nuo_popular_down_{v}_tt', f'治所县民众好感#N -{v}#!（傩仪结束时合计，至多±10，持续1年）', f'Capital county popular opinion #N -{v}#! (totalled when the rite ends, at most ±10, lasts 1 year)')
k('hd_nuo_promise_peach_tt', '登记御赐桃杖一件，辟邪结束时统一颁发（受赐者失效则退还50金）', 'One peach staff is entered in the register and bestowed at the end of the Warding (50 gold refunded if the recipient can no longer receive it)')
k('hd_nuo_promise_reed_tt', '登记御赐苇戟一件，辟邪结束时统一颁发（受赐者失效则退还30金）', 'One reed halberd is entered in the register and bestowed at the end of the Warding (30 gold refunded if the recipient can no longer receive it)')


# ---------------- 修正 ----------------
def mod(key, zh, en, dzh, den):
    k(key, zh, en)
    k(key + '_desc', dzh, den)


mod('hd_nuo_health_success', '逐疫之福', 'Pestilence Driven Out', '岁终傩事告成，疫鬼已送出门外。', 'The year-end exorcism succeeded and the plague-demons have been sent away.')
mod('hd_nuo_health_great', '疫鬼远遁', 'Plague-Demons Fled', '傩事大成，今岁疫鬼远遁。', 'The exorcism was a great success; this year the plague-demons have fled far away.')
mod('hd_nuo_resist_success', '傩后安心', 'Heart at Ease', '经历过一场成功的傩仪，病中也不那么惶恐了。', 'Having witnessed a successful exorcism, one fears illness less.')
mod('hd_nuo_resist_great', '百疫不侵', 'Untouched by Plague', '傩事大成，人人都相信今后几年疫病不敢近身。', 'After so great an exorcism, everyone believes plague will keep its distance for years to come.')
for i, (zh, en) in enumerate([('大傩之仪', 'Rite of the Great Exorcism'), ('大傩肃穆', 'Solemn Great Exorcism'), ('大傩之盛', 'Splendid Great Exorcism')], 1):
    mod(f'hd_nuo_imperial_court_{i}', zh, en, '宫中大傩如期举行，尚礼的臣子们看在眼里。', 'The Great Exorcism was held at court as it should be, and those who value ceremony took note.')
for i, (zh, en) in enumerate([('傩后安定', 'Calm After the Rite'), ('傩后人心', 'Hearts Won by the Rite'), ('傩事大成', 'Rite Greatly Accomplished')], 1):
    mod(f'hd_nuo_local_county_{i}', zh, en, '城中傩仪告成，百姓安心，官府号令也更易推行。', 'The rite in the city succeeded; the people are at ease and the authorities find their orders easier to enforce.')
for v in range(1, 11):
    mod(f'hd_nuo_local_popular_p{v}', '傩仪口碑', 'Talk of the Rite', '傩仪中的种种处置，让城中百姓颇有好评。', "How the rite was handled won the townsfolk's approval.")
    mod(f'hd_nuo_local_popular_n{v}', '傩仪怨言', 'Grumbling over the Rite', '傩仪中的种种处置，让城中百姓颇有怨言。', 'How the rite was handled left the townsfolk grumbling.')
mod('hd_nuo_peach_staff_modifier', '桃杖', 'Peach Staff', '御赐桃杖，可以辟邪。', 'A peach staff bestowed by the throne, said to ward off evil.')
mod('hd_nuo_reed_halberd_modifier', '苇戟', 'Reed Halberd', '御赐苇戟，只作仪物，并非兵器。', 'A reed halberd bestowed by the throne, a ritual object and no real weapon.')
k('hd_nuo_ceremony_opinion', '同观傩事', 'Shared the Exorcism')
k('hd_nuo_gift_opinion', '御赐辟邪物', 'Bestowed a Warding Gift')

# ---------------- 宝物 ----------------
k('hd_nuo_peach_staff_name', '桃杖', 'Peach Staff')
k('hd_nuo_peach_staff_desc', '一根削好的桃木杖，岁终大傩后由君主颁赐。桃木能辟鬼，是汉人的老说法。\\n\\n[ARTIFACT.GetCreator.GetShortUIName]所赐。', 'A staff of carved peach wood, bestowed by the ruler after the year-end Great Exorcism. That peach wood keeps ghosts away is an old belief of the Han.\\n\\nBestowed by [ARTIFACT.GetCreator.GetShortUIName].')
k('hd_nuo_reed_halberd_name', '苇戟', 'Reed Halberd')
k('hd_nuo_reed_halberd_desc', '以苇束扎成的戟形仪物，大傩之后颁赐公卿，挂在门侧以御凶邪。它挡不住刀兵，只挡得住鬼。\\n\\n[ARTIFACT.GetCreator.GetShortUIName]所赐。', 'A halberd-shaped ritual object bound from reeds, bestowed on high officers after the Great Exorcism and hung beside the door to fend off evil. It stops no blade, only ghosts.\\n\\nBestowed by [ARTIFACT.GetCreator.GetShortUIName].')

# ---------------- 核心与结算事件 ----------------
SUC_ZH = f'隆重度#P +{GAIN}#!，现为{TOTAL}。'
SUC_EN = f'Magnificence #P +{GAIN}#!, now {TOTAL}.'
k('hd_nuo.0101.t', '整备已毕', 'Preparations Complete')
k('hd_nuo.0101.desc', '侲子、十二兽和方相氏的衣具都已齐备。' + SUC_ZH, "The Zhenzi, the Twelve Beasts and the Fangxiang's gear are all ready. " + SUC_EN)
k('hd_nuo.0102.t', '逐疫之辞', 'The Words of Expulsion')
k('hd_nuo.0102.desc', '[hd_nuo_leader.GetShortUIName]领唱逐疫之辞，侲子齐声应和。' + f'隆重度+{GAIN}，现为{TOTAL}。', '[hd_nuo_leader.GetShortUIName] leads the words of expulsion and the Zhenzi answer as one. ' + f'Magnificence +{GAIN}, now {TOTAL}.')
k('hd_nuo.0102.desc_poet', '[hd_nuo_leader.GetShortUIName]领唱逐疫之辞，侲子齐声应和；[hd_nuo_poet.GetShortUIName]即席添了几句，满座称善（另+5）。' + f'隆重度+{GAIN}，现为{TOTAL}。', '[hd_nuo_leader.GetShortUIName] leads the words of expulsion and the Zhenzi answer as one; [hd_nuo_poet.GetShortUIName] adds a few lines on the spot to general praise (+5 more). ' + f'Magnificence +{GAIN}, now {TOTAL}.')
k('hd_nuo.0103.t', '方相起舞', 'The Fangxiang Dances')
k('hd_nuo.0103.desc', '方相氏[hd_nuo_fangxiang.GetShortUIName]黄金四目，执戈扬盾，率十二兽三巡，嚾呼周遍。' + SUC_ZH, 'The Fangxiang [hd_nuo_fangxiang.GetShortUIName], four eyes of gold, halberd raised and shield held high, leads the Twelve Beasts three times round, crying out in every corner. ' + SUC_EN)
k('hd_nuo.0103.desc_short', '方相氏[hd_nuo_fangxiang.GetShortUIName]率十二兽巡行两遍，便依令收束，第三巡没有再走。' + SUC_ZH, 'The Fangxiang [hd_nuo_fangxiang.GetShortUIName] leads the Twelve Beasts round twice and then, as ordered, brings the dance to a close; the third round is not walked. ' + SUC_EN)
k('hd_nuo.0104.t', '送疫出门', 'Pestilence Sent Out')
k('hd_nuo.0104.desc', '炬火一路传出门外，最后一炬投入水中，嗤的一声便没了光。' + SUC_ZH, 'The torches are passed out through the gate, and the last is cast into the water, going dark with a hiss. ' + SUC_EN)
k('hd_nuo.0104.desc_luoyang', '炬火出端门，门外驺骑一程程传递，直到雒水边弃入水中。' + SUC_ZH, 'The torches leave by the Duan Gate and riders outside relay them stage by stage to the Luo River, where they are cast in. ' + SUC_EN)
k('hd_nuo.0104.desc_ember', '火炬都已送出门外，只有那一点余炭依你所许留了下来，没有投进水里。' + SUC_ZH, 'The torches have all gone out through the gate; only the one ember you allowed to be kept was not cast into the water. ' + SUC_EN)
k('hd_nuo.0105.t', '辟邪物颁讫', 'Warding Gifts Bestowed')
k('hd_nuo.0105.desc', '桃杖、苇戟按册颁讫；已经离场或不能领受的名额，预付的金币已退回。', 'The peach staves and reed halberds have been handed out according to the register; gold prepaid for anyone who left or could not receive them has been refunded.')
k('hd_nuo.0105.desc_none', '门侧设好桃梗、苇茭，执事依次罢去。今岁未有辟邪物颁出。', 'Peach-wood figures and reed bundles are set beside the gates and the attendants withdraw in turn. No warding gifts were handed out this year.')
k('hd_nuo.0150.t', '普赐之议', 'The Question of Gifts')
k('hd_nuo.0150.desc', '执事捧着名册上殿，请示今岁辟邪之物如何颁赐。在场有资格受赐的公卿、内阁、宫廷官与封臣共' + sv('hd_nuo_gift_n') + '人。\\n\\n旧例以苇戟、桃杖赐公、卿、将军、特侯、诸侯。桃杖每人50金，苇戟每人30金，两者并赐每人80金；钱今日便要拨出，到辟邪结束时统一颁发，届时已经离场的人，那份钱会退回。',
  'An attendant brings the register up to the hall to ask how this year\'s warding gifts are to be bestowed. ' + sv('hd_nuo_gift_n') + ' officers, councillors, court officials and vassals present are eligible.\\n\\nBy old custom reed halberds and peach staves go to the high officers and lords. A peach staff costs 50 gold per recipient, a reed halberd 30, both together 80. The money must be set aside today; the gifts are handed out at the end of the Warding, and the share of anyone who has left by then is refunded.')
k('hd_nuo.0150.a', '今岁不作普赐。', 'No general bestowal this year.')
k('hd_nuo.0150.a.tt', '不花钱；随机事件仍可许下个别例外', 'Costs nothing; individual exceptions may still be promised in later events')
k('hd_nuo.0150.b', '只赐桃杖。', 'Peach staves only.')
k('hd_nuo.0150.b.tt', '立即预付' + sv('hd_nuo_cost_peach') + '金；交付后每位受赐者好感+5，你获得25威望', 'Prepay ' + sv('hd_nuo_cost_peach') + ' gold now; on delivery each recipient gains +5 opinion and you gain 25 prestige')
k('hd_nuo.0150.c', '只赐苇戟。', 'Reed halberds only.')
k('hd_nuo.0150.c.tt', '立即预付' + sv('hd_nuo_cost_reed') + '金；交付后每位受赐者好感+5，你获得25威望', 'Prepay ' + sv('hd_nuo_cost_reed') + ' gold now; on delivery each recipient gains +5 opinion and you gain 25 prestige')
k('hd_nuo.0150.d', '桃杖、苇戟并赐。', 'Both peach staves and reed halberds.')
k('hd_nuo.0150.d.tt', '立即预付' + sv('hd_nuo_cost_both') + '金；交付后每位受赐者好感+10，你获得50威望', 'Prepay ' + sv('hd_nuo_cost_both') + ' gold now; on delivery each recipient gains +10 opinion and you gain 50 prestige')
FINAL = sv('hd_nuo_final')
k('hd_nuo.0190.t_imperial', '大傩告终', 'The Great Exorcism Ends')
k('hd_nuo.0190.t_local', '傩仪告终', 'The Rite Ends')
k('hd_nuo.0190.desc_great', '最后一点火光沉进水底，四下里忽然安静下来。有人说，他听见疫鬼在城外哭着走远了。\\n\\n隆重度' + FINAL + '，#P 大成功#!。', 'The last glimmer of fire sinks to the bottom and all around falls suddenly still. Someone says he heard the plague-demons weeping as they fled beyond the walls.\\n\\nMagnificence ' + FINAL + ': #P great success#!.')
k('hd_nuo.0190.desc_success', '傩事已毕，众人陆续散去，脸上都带着些松快。今冬大约可以安心了。\\n\\n隆重度' + FINAL + '，#P 成功#!。', 'The rite is over and people drift away, their faces a little lighter. This winter, perhaps, they can rest easy.\\n\\nMagnificence ' + FINAL + ': #P success#!.')
k('hd_nuo.0190.desc_ordinary', '仪式总算走完了。有几处差错大家都看见了，只是谁也没有说出口。\\n\\n隆重度' + FINAL + '，普通。', 'The rite has been carried through, after a fashion. Everyone saw the slips here and there, though no one says so.\\n\\nMagnificence ' + FINAL + ': ordinary.')
k('hd_nuo.0190.a', '岁暮将尽。', 'The year draws to its close.')
common_zh = {1: '到场宾客对你的好感+5',
             2: '到场者健康+1（1年）、疾病健康惩罚抵抗+1（3年）；到场宾客对你的好感+10',
             3: '到场者健康+3（1年）、疾病健康惩罚抵抗+3（3年）；到场宾客对你的好感+15'}
common_en = {1: 'Attending guests gain +5 opinion of you',
             2: 'Attendees gain +1 health (1 year) and +1 disease health-penalty resistance (3 years); attending guests gain +10 opinion of you',
             3: 'Attendees gain +3 health (1 year) and +3 disease health-penalty resistance (3 years); attending guests gain +15 opinion of you'}
imp = {1: (150, 25, 50, 3), 2: (300, 50, 100, 5), 3: (500, 75, 150, 8)}
loc = {1: (75, 25, 3, 5), 2: (150, 50, 6, 10), 3: (250, 75, 10, 15)}
for t in [1, 2, 3]:
    p, l, i, c = imp[t]
    k(f'hd_nuo.0190.tt_imperial_{t}', f'你获得{p}威望、{l}正统性（使用影响力的政体另得{i}影响力）；宫廷派好感+{c}（3年）\\n{common_zh[t]}',
      f'You gain {p} prestige and {l} legitimacy ({i} influence if your government uses it); Courtly opinion +{c} (3 years)\\n{common_en[t]}')
    p, i, c, o = loc[t]
    k(f'hd_nuo.0190.tt_local_{t}', f'你获得{p}威望（使用影响力的政体另得{i}影响力）；治所县控制力基准+{c}、民众好感+{o}（3年），另按本场事件累计的民众好感加一项1年修正\\n{common_zh[t]}',
      f'You gain {p} prestige ({i} influence if your government uses it); capital county control baseline +{c} and popular opinion +{o} (3 years), plus a 1-year modifier for the popular opinion gathered during the rite\\n{common_en[t]}')

# ---------------- 隆重度进度条（仿原版加冕礼，刻度 0/25/50/75/100 由原版 SPECIAL_BAR_SEGMENTS 决定） ----------------
k('hd_nuo_special_type_title', '#UND 隆重度#!', '#UND Magnificence#!')
k('hd_nuo_special_type_desc', '#T 隆重度#!\\n傩事的隆重度决定了活动结算：#V 低于50#!为普通，#V 50~74#!为成功，#V 75及以上#!为大成功。\\n\\n各阶段的核心仪式与随机事件中的抉择都会提高或降低隆重度，最高100。',
  '#T Magnificence#!\\nThe magnificence of the rite decides its outcome: #V below 50#! is ordinary, #V 50-74#! a success, #V 75 or more#! a great success.\\n\\nThe core ceremony of each phase and your choices in its events raise or lower it, up to 100.')
k('HD_NUO_SPECIAL_PROGRESS_TOOLTIP', '隆重度：[ActivityWindow.GetSpecialProgressValue|0^V]', 'Magnificence: [ActivityWindow.GetSpecialProgressValue|0^V]')
SEG = [
    ('草草了事', 'A Perfunctory Rite', '#weak 鼓声稀落，几处差错人人都看在眼里。#!', '#weak The drums are thin and everyone sees the slips.#!', '普通', 'ordinary'),
    ('循例而行', 'A Rite by Rote', '#weak 一切照旧例走完，不好不坏。#!', '#weak Everything follows old custom, neither good nor bad.#!', '普通', 'ordinary'),
    ('肃穆有序', 'Solemn and Orderly', '#weak 侲子应和整齐，众人看得安心。#!', '#weak The Zhenzi answer as one and the onlookers are reassured.#!', '成功', 'success'),
    ('盛大庄严', 'Grand and Majestic', '#weak 炬火连天，满城都相信疫鬼已经远去。#!', '#weak Torches light the sky and the whole city believes the plague-demons are gone.#!', '大成功', 'great success'),
    ('空前之盛', 'Unmatched Splendour', '#weak 多年以后，人们还会说起这一年的傩事。#!', '#weak Years from now people will still speak of this year\'s rite.#!', '大成功', 'great success'),
]
RANGE = ['0~24', '25~49', '50~74', '75~99', '100']
for t in ['imperial', 'local']:
    for i, (zh, en, fzh, fen, ozh, oen) in enumerate(SEG):
        k(f'activity_hd_nuo_{t}_special_type_bar_segment_tt_{i}',
          f'#T {zh}#!\\n隆重度 {RANGE[i]}：结算为#V {ozh}#!\\n{fzh}',
          f'#T {en}#!\\nMagnificence {RANGE[i].replace("~", "-")}: the rite ends as #V {oen}#!\\n{fen}')


def write(lang, d, path):
    lines = [f'l_{lang}:']
    for key, v in d.items():
        assert '"' not in v, key
        lines.append(f' {key}:0 "{v}"')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8-sig', newline='\n') as f:
        f.write('\n'.join(lines) + '\n')


write('simp_chinese', ZH, os.path.join(ROOT, 'localization', 'simp_chinese', 'zz_hd_nuo_l_simp_chinese.yml'))
write('english', EN, os.path.join(ROOT, 'localization', 'english', 'zz_hd_nuo_l_english.yml'))
print(len(ZH), len(EN))
