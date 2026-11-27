# -*- coding: utf-8 -*-
# 生成 hd_nuo_local 2001-2005 / 3001-3005 / 4001-4005 事件与中英本地化
import json, sys, os

MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
SRC = os.path.join(MOD, r"tools\hd_nuo\data\local_events.json")
OUT_EV = os.path.join(MOD, r"events\zz_hd_nuo_local_events_b.txt")
OUT_ZH = os.path.join(MOD, r"localization\simp_chinese\zz_hd_nuo_local_b_l_simp_chinese.yml")
OUT_EN = os.path.join(MOD, r"localization\english\zz_hd_nuo_local_b_l_english.yml")
DRY = '--dry' in sys.argv

data = {e['id']: e for e in json.load(open(SRC, encoding='utf-8'))}
def J(n):
    return data['hd_nuo_local.%d' % n]

def esc(s):
    return s.replace('\n', '\\n')

# ---------------- 效果片段 ----------------
def S(v):   return 'hd_nuo_score_up_effect = { VALUE = %d }' % v
def SD(v):  return 'hd_nuo_score_down_effect = { VALUE = %d }' % v
def ST(n):  return 'add_stress = %d' % n
def PR(n):  return 'add_prestige = %d' % n
def PU(v):  return 'hd_nuo_popular_up_effect = { VALUE = %d }' % v
def PD(v):  return 'hd_nuo_popular_down_effect = { VALUE = %d }' % v
def G(n):   return 'hd_nuo_pay_gold_effect = { AMOUNT = %d }' % n
def LO(n, mod=None):
    mod = mod or ('pleased_opinion' if n > 0 else 'disappointed_opinion')
    return 'scope:hd_nuo_leader = { add_opinion = { target = root modifier = %s opinion = %d } }' % (mod, n)
def FO(n, mod=None):
    # 方相氏好感：原版衰减型修正无带时长先例，不加时长
    mod = mod or ('pleased_opinion' if n > 0 else 'disappointed_opinion')
    return ('if = {\n\tlimit = { exists = scope:hd_nuo_fangxiang scope:hd_nuo_fangxiang = { is_alive = yes } }\n'
            '\tscope:hd_nuo_fangxiang = { add_opinion = { target = root modifier = %s opinion = %d } }\n}') % (mod, n)
def FR(n, mod=None):
    mod = mod or ('pleased_opinion' if n > 0 else 'disappointed_opinion')
    return 'scope:hd_nuo_friend = { add_opinion = { target = root modifier = %s opinion = %d } }' % (mod, n)

LEADER_IMM = """scope:activity = {
	# 领唱者缺员（死亡、离场）时按活动领唱职责回退
	hd_nuo_ensure_leader_effect = yes
	var:hd_nuo_leader = { save_scope_as = hd_nuo_leader }
}
if = {
	limit = { scope:hd_nuo_leader = scope:host }
	save_scope_value_as = { name = hd_nuo_hostlead value = yes }
}"""

NAMED = 'NOT = { exists = scope:hd_nuo_hostlead }'
HOST = 'exists = scope:hd_nuo_hostlead'

PHASE = {2: 'hd_nuo_local_chant', 3: 'hd_nuo_local_dance', 4: 'hd_nuo_local_expel'}
CORE = {2: 'chant', 3: 'dance', 4: 'expel'}

# 选项：key, variant(all/named/host), trait, effects, src('m'/'h', idx), ai
def O(key, var, trait, eff, src, ai=None):
    return dict(key=key, var=var, trait=trait, eff=eff, src=src, ai=ai)

EV = {}

# ================= 诵辞 =================
EV[2001] = dict(bg='tgp_chinese_city', leader=True, root_anim='thinking', leader_anim='worry',
    opts=[
        O('a', 'named', None, [S(5), ST(10), LO(10)], ('m', 0)),
        O('ha', 'host', None, [S(5), ST(10), PR(10)], ('h', 0)),
        O('b', 'named', None, [S(5), LO(-10)], ('m', 1)),
        O('hb', 'host', None, [S(5), PR(-10)], ('h', 1)),
        O('c', 'all', 'patient', [S(10), ST(10), PU(10)], ('m', 2)),
        O('d', 'named', 'arrogant', [S(10), ST(-10), LO(-10, 'annoyed_opinion')], ('m', 3)),
        O('hd', 'host', 'arrogant', [S(10), ST(-10), PR(-10)], ('h', 3)),
    ])
EV[2002] = dict(bg='tgp_courtyard_asia', leader=True, root_anim='thinking', leader_anim='worry',
    opts=[
        O('a', 'all', None, [S(5), ST(10), PU(10)], ('m', 0)),
        O('b', 'named', None, [LO(-10)], ('m', 1)),
        O('hb', 'host', None, [PR(-10)], ('h', 1)),
        O('c', 'named', 'humble', [S(10), ST(10), LO(10)], ('m', 2)),
        O('hc', 'host', 'humble', [S(10), ST(10), PR(10)], ('h', 2)),
    ])
EV[2003] = dict(bg='tgp_chinese_city', leader=True, root_anim='thinking', leader_anim='disapproval',
    opts=[
        O('a', 'named', None, [S(5), LO(-10)], ('m', 0)),
        O('ha', 'host', None, [S(5), PR(-10)], ('h', 0)),
        O('b', 'named', None, [S(5), LO(10)], ('m', 1)),
        O('hb', 'host', None, [S(5), PR(10)], ('h', 1)),
        O('c', 'named', 'lifestyle_poet', [S(10), ST(10), LO(-10, 'annoyed_opinion')], ('m', 2)),
        O('hc', 'host', 'lifestyle_poet', [S(10), ST(10), PR(-10)], ('h', 2)),
        O('d', 'named', 'honest', [S(10), PR(-25), LO(-10), PU(5)], ('m', 3)),
        O('hd', 'host', 'honest', [S(10), PR(-25), PR(-10), PU(5)], ('h', 3)),
    ])
EV[2004] = dict(bg='tgp_alley_night_asia', leader=True, root_anim='thinking', leader_anim='disapproval',
    opts=[
        O('a', 'named', None, [S(5), ST(10), LO(10)], ('m', 0)),
        O('ha', 'host', None, [S(5), ST(10), PR(10)], ('h', 0)),
        O('b', 'all', None, [S(5), PD(10)], ('m', 1)),
        O('c', 'named', 'cynical', [S(10), G(25), LO(-10), PU(10)], ('m', 2)),
        O('hc', 'host', 'cynical', [S(10), G(25), PR(-10), PU(10)], ('h', 2)),
        O('d', 'all', 'zealous', [S(10), ST(-10), PD(10)], ('m', 3)),
    ])
EV[2005] = dict(bg='tgp_alley_night_asia', leader=True, root_anim='worry', leader_anim='worry', doctor=True,
    opts=[
        O('a', 'named', None, [S(5), ST(10), LO(-10)], ('m', 0)),
        O('ha', 'host', None, [S(5), ST(10), PR(-10)], ('h', 0)),
        O('b', 'all', None, [S(5), G(10)], ('m', 1)),
        O('c', 'all', 'compassionate', [G(25), S(10), ST(10), PU(10)], ('m', 2)),
    ])

# ================= 起舞 =================
EV[3001] = dict(bg='tgp_chinese_city', fx=True, root_anim='worry', fx_anim='shock',
    opts=[
        O('a', 'all', None, [S(5), ST(10)], ('m', 0)),
        O('b', 'all', None, [S(5), FO(-10)], ('m', 1)),
        O('c', 'all', 'brave', [S(10), ST(10), PU(10)], ('m', 2)),
    ])
EV[3002] = dict(bg='tgp_chinese_city', fx=True, friend=True, root_anim='happiness', fx_anim='disapproval',
    opts=[
        O('a', 'all', None, [S(5), FR(10), PR(-25)], ('m', 0)),
        O('b', 'all', None, [S(5), FR(-10)], ('m', 1)),
        O('c', 'all', 'gregarious', [S(10), FR(10), FO(-10, 'annoyed_opinion'), PR(-25)], ('m', 2)),
    ])
EV[3003] = dict(bg='tgp_chinese_city', fx=True, root_anim='shock', fx_anim='worry',
    opts=[
        O('a', 'all', None, [S(5), ST(10)], ('m', 0)),
        O('b', 'all', None, [S(5), FO(10), PD(10)], ('m', 1)),
        O('c', 'all', 'just', [S(10), ST(10), FO(-10)], ('m', 2)),
        O('d', 'all', 'wrathful', [S(10), ST(-10), PD(10)], ('m', 3)),
    ])
EV[3004] = dict(bg='tgp_asia_estate', fx=True, leader=True, root_anim='disapproval', leader_anim='thinking', fx_anim='anger',
    opts=[
        O('a', 'named', None, [S(5), LO(-10)], ('m', 0)),
        O('ha', 'host', None, [S(5), PR(-10)], ('h', 0)),
        O('b', 'all', None, [PD(10), ST(-10)], ('m', 1)),
        O('c', 'named', 'stubborn', [S(10), ST(20), LO(10)], ('m', 2)),
        O('hc', 'host', 'stubborn', [S(10), ST(20), PR(10)], ('h', 2)),
    ])
EV[3005] = dict(bg='tgp_chinese_city', fx=True, leader=True, root_anim='thinking', leader_anim='worry', fx_anim='thinking',
    extra_trigger="""# 仅六朝晚期荆楚：400 年以后、地点在荆州、地点或主办者信佛
current_year >= 400
involved_activity = {
	activity_location = { geographical_region = uuii_han_jingzhou_region }
}
OR = {
	faith = { religion = religion:buddhism_religion }
	involved_activity = {
		activity_location = { faith = { religion = religion:buddhism_religion } }
	}
}""",
    opts=[
        O('a', 'named', None, [S(5), LO(-10)], ('m', 0)),
        O('ha', 'host', None, [S(5), PR(-10)], ('h', 0)),
        O('b', 'named', None, [S(5), PD(10), LO(10)], ('m', 1)),
        O('hb', 'host', None, [S(5), PD(10), PR(10)], ('h', 1)),
        O('c', 'all', 'patient', [S(10), ST(10), FO(-10)], ('m', 2)),
    ])

# ================= 送疫 =================
EV[4001] = dict(bg='tgp_farm_asia', root_anim='thinking',
    opts=[
        O('a', 'all', None, [S(5), ST(10)], ('m', 0)),
        O('b', 'all', None, [G(10), S(5)], ('m', 1)),
        O('c', 'all', 'diligent', [S(10), ST(20), PU(10)], ('m', 2)),
    ])
C4002 = """random_list = {
	75 = {
		send_interface_toast = {
			type = event_toast_effect_good
			title = hd_nuo_local.4002.c.success
			left_icon = root
			hd_nuo_score_up_effect = { VALUE = 15 }
			add_prestige = 25
		}
	}
	25 = {
		send_interface_toast = {
			type = event_toast_effect_bad
			title = hd_nuo_local.4002.c.failure
			left_icon = root
			hd_nuo_score_down_effect = { VALUE = 5 }
			add_stress = 10
		}
	}
}"""
EV[4002] = dict(bg='tgp_alley_night_asia', leader=True, root_anim='worry', leader_anim='disapproval',
    opts=[
        O('a', 'all', None, [S(5), ST(10)], ('m', 0)),
        O('b', 'named', None, [S(5), LO(-10)], ('m', 1)),
        O('hb', 'host', None, [S(5), PR(-10)], ('h', 1)),
        O('c', 'all', 'brave', [C4002], ('m', 2)),
    ])
EV[4003] = dict(bg='tgp_chinese_city', leader=True, root_anim='disapproval', leader_anim='worry',
    opts=[
        O('a', 'all', None, [S(5), ST(10)], ('m', 0)),
        O('b', 'named', None, [S(5), LO(10)], ('m', 1)),
        O('hb', 'host', None, [S(5), PR(10)], ('h', 1)),
        O('c', 'all', 'just', [S(10), ST(20), PU(10)], ('m', 2)),
    ])
EV[4004] = dict(bg=None, water=True, leader=True, root_anim='thinking', leader_anim='worry',
    opts=[
        O('a', 'all', None, [S(5), ST(10)], ('m', 0)),
        O('b', 'all', None, [S(5), PD(10)], ('m', 1)),
        O('c', 'all', 'humble', [S(10), PR(-25), PU(10)], ('m', 2)),
        O('d', 'all', 'arrogant', [S(10), PR(25), PD(10)], ('m', 3)),
    ])
EV[4005] = dict(bg='tgp_chinese_city', post=True, fx_soft=True, root_anim='thinking', fx_anim='sadness',
    opts=[
        O('a', 'all', None, [G(25), S(5), FO(10, 'grateful_opinion')], ('m', 0)),
        O('b', 'all', None, [S(5), ST(10)], ('m', 1)),
        O('c', 'all', 'generous', [G(50), S(10), ST(-10), PU(10)], ('m', 2)),
    ])

# ---------------- 英文 ----------------
EN = {}
def en(k, v): EN[k] = v
en('2001.t', 'After the Seventh Line')
B2001 = ("The {L} had only reached the seventh line when a different answer came rolling from the end of the street. Those in front responded as written; those behind had swapped the hard names for words in the local tongue. Half a street apart, it sounded like two crowds in an argument.\n\n"
    "The {L} stopped and pressed a fingertip on those few characters. ‘This cannot be changed at will. If it goes wrong here, the lines after it will not follow either.’ An old man shot back, ‘We cannot hear you clearly. Are we only to open our mouths?’\n\n"
    "The crowd's gaze followed the {L}'s hand until it came to rest on me. I knew he hoped I would silence the noise for him, but the old man had already turned his ear toward us, waiting in earnest for someone to say the line so that he could hear it.")
en('2001.a', 'Lead it once more, line by line, so the back rows can hear.')
en('2001.ha', 'Lead it once more, line by line, so the back rows can hear.')
en('2001.b', 'Let the chant leader carry on as before; the crowd answers only the last line.')
en('2001.hb', 'Let the chorus steward carry on as before; the crowd answers only the last line.')
en('2001.c', 'First say it in words they understand, then teach them the line.')
en('2001.d', 'I will lead this line. All eyes on me.')
en('2001.hd', 'I will lead this line. All eyes on me.')

en('2002.t', 'The Ancestors Are Within')
B2002 = ("As the procession reached a certain house, the master of the household suddenly straightened his robe and stepped onto the eastern stair. He did not shut the door, but held both hands level before him, as if to hold back an unseen tide.\n\n"
    "‘Driving out ill fortune is only right,’ he said, looking at the {L}. ‘But the tablets of my forebears are inside. You are all shouting so fiercely; may I first go in and tell them?’ The {L} tightened his grip on the chant book, and someone behind was already urging us on.\n\n"
    "Over his shoulder I could see a small lamp in the hall. His lips moved as though he had more to explain, but in the end he only bowed deeply to me. Out in the street the drums were still waiting, yet the man on the stair did not yield half a pace.")
en('2002.a', 'Let him tell his ancestors first. We will wait outside the gate.')
en('2002.b', 'We will not enter this gate tonight. The procession moves on.')
en('2002.hb', 'We will not enter this gate tonight. The procession moves on.')
en('2002.c', 'I will perform the rite with you, then invite them in.')
en('2002.hc', 'I will perform the rite with you, then invite them in.')

en('2003.t', 'A New Line')
B2003 = ("As the last round of responses faded, a young man nearby suddenly sang one line more: ‘Let the old year carry off hunger and cold; let the new year leave us fed and warm!’ A few people around him laughed, then took up the line themselves.\n\n"
    "The {L} rolled the chant book tight and leaned toward me. ‘If we let them add as they please, the next line will be about the granaries.’ The young man had clearly heard. His smile vanished, and he lowered his head, explaining that he only found the old words too hard to remember.\n\n"
    "I saw some in the crowd quietly nodding, and others waiting to see him punished. The line had already slipped into everyone's ears; making them forget it would not be easy. The {L} held the rolled book out to me, as though hoping I would unroll it again before them all.")
en('2003.a', 'Finish the old words; save the new line for the end.')
en('2003.ha', 'Finish the old words; save the new line for the end.')
en('2003.b', 'Tonight we keep to the set words. There is no need to punish him.')
en('2003.hb', 'Tonight we keep to the set words. There is no need to punish him.')
en('2003.c', 'That line lacks an ending. Listen, and I will finish it.')
en('2003.hc', 'That line lacks an ending. Listen, and I will finish it.')
en('2003.d', 'Let them sing. Hunger and cold do not begin when someone speaks of them.')
en('2003.hd', 'Let them sing. Hunger and cold do not begin when someone speaks of them.')

en('2004.t', 'If the Ghosts Will Not Leave')
B2004 = ("A scholar stood at the edge of the crowd and had not joined a single response. When I passed, he bowed to me. His voice was low, yet just loud enough for the {L} to hear: ‘Drive them out tonight and they come back tomorrow night. Must we stand guard at our gates with staves every day?’\n\n"
    "The {L} turned. ‘That is why all must be of one mind, and not throw themselves into disorder.’ The scholar looked down at the frost-cracked mud at his feet. ‘If there is still no grain at home, which kind of ghost lingers the longest?’\n\n"
    "Some nearby laughed; others frowned. The scholar did not seize the moment to raise his voice, only clenched his hands tighter inside his sleeves. If I let the argument go on, I feared the responses to come would no longer follow the chant book.")
en('2004.a', 'Today we perform the rite. Tomorrow I will hear your counsel on governing the people.')
en('2004.ha', 'Today we perform the rite. Tomorrow I will hear your counsel on governing the people.')
en('2004.b', 'You may disbelieve, but you may not hinder everyone else.')
en('2004.c', 'He has a point. Give the surplus offerings to the poor households first.')
en('2004.hc', 'He has a point. Give the surplus offerings to the poor households first.')
en('2004.d', 'Shall the rites our ancestors kept be cast aside over one sneer?')

en('2005.t', 'A Cough Behind the Curtain')
B2005 = ("Just as the crowd was about to answer in unison, a fit of coughing broke out behind a curtain facing the street. A woman slipped out of the door, a damp cloth still clutched in her hand, and begged me to let the procession linger a while before her house.\n\n"
    "But {D}came hurrying after her: ‘Clear the doorway first. I must go in and see him.’ The {L} had already raised a hand, waiting for my sign on whether to chant it again. The woman glanced left and right, then suddenly tucked the damp cloth into her bosom, as if afraid we would read something in it.\n\n"
    "Another cough came from inside, shorter this time. Those standing closest stepped back half a pace, leaving a narrow gap; yet the woman stretched out an arm to keep the {L} there. Both sides were calling to me, and my foot was already on the threshold.")
en('2005.a', 'Let the physician in first. The procession will wait at the end of the street.')
en('2005.ha', 'Let the physician in first. The procession will wait at the end of the street.')
en('2005.b', 'Leave a few here to answer softly; the rest move on with the procession.')
en('2005.c', 'I will stay here. The living come first.')

en('3001.t', 'The Child Behind the Shield')
en('3001.desc', "The shield rang out with a crack, and a child burst into tears. Just as the Fangxiang turned, the child wriggled out from between the grown-ups' legs, came face to face with four golden eyes, and dove behind me.\n\n"
    "The child's parent pushed forward to drag him back, apologizing over and over. The Fangxiang stood with his dagger-axe raised, awkwardly frozen; the drums behind were still urging him on, but he no longer knew which way to step.\n\n"
    "I looked down and saw a small hand clutching the hem of my robe. ‘Did it see me?’ the child asked between sobs. The onlookers began to laugh, and the parent's face grew redder and redder. If I did not speak soon, that little hand would likely be torn away.")
en('3001.a', 'Take the child aside to rest first; the dancers carry on.')
en('3001.b', 'Have the Fangxiang step back two paces and leave the child a way out.')
en('3001.c', 'It saw me too. Come, stand over here with me.')

en('3002.t', 'The Mask Knows Me')
en('3002.desc', "A participant in a beast mask spun out of the procession and barked in my very tone: ‘Front rows, make way! Back rows, keep up!’ The fall of that last word was so familiar that I nearly called out a name in front of everyone.\n\n"
    "The mask tilted toward me, revealing a sliver of a familiar collar at the side of the neck. It was that acquaintance who, on ordinary days, would weigh a matter for ages before saying a word. The others had not yet recognized him, but already they were doubled over at his show of mock severity.\n\n"
    "The Fangxiang thumped his shield on the ground, reminding the procession not to halt. Yet the masked figure made me another exaggerated bow and waited for my reply. If I lifted the mask from him now, the laughter would have a real name.")
en('3002.a', 'I return his bow with perfect solemnity.')
en('3002.b', 'I quietly say his name and ask him to rejoin the line.')
en('3002.c', 'Since your honor gives orders so well, pray lead us a little further!')

en('3003.t', 'Drums on Two Streets')
en('3003.desc', "The drums on the left quickened by a beat, and those on the right quickened by another. The two troupes collided at the crossing, the sticks rising and falling ever faster, and the Fangxiang, caught between them, had nowhere to set his feet.\n\n"
    "‘Last year they went first!’ bellowed the leader on the left. The right gave no answer, only hoisted a drum high and slammed down a heavy beat. The onlookers cheered for whichever side they knew, and the path left open was soon blocked by shoulders.\n\n"
    "As I squeezed in between the two troupes, the rim of a drum grazed my sleeve. The Fangxiang reached out to me from behind his shield, as though to fend off the crowd for me. But whichever side I stepped toward, the other would take it that I had passed judgment.")
en('3003.a', 'The two troupes take turns setting the beat, and switch at the next stop.')
en('3003.b', "Follow the Fangxiang's shield. No one rushes the beat.")
en('3003.c', 'You want me to judge? Then each of you plays a passage, in turn.')
en('3003.d', 'Enough! Hand every drumstick to me, and beat in the order I set.')

en('3004.t', 'The Closed Gate')
B3004 = ("The procession came to a tall gate, but those within opened it only a crack. A steward held out a purse, saying his master had already performed his own exorcism and would not trouble the crowd to enter.\n\n"
    "The Fangxiang lowered the point of his dagger-axe, and the crack narrowed further. The {L} turned to ask whether we would sweep this whole quarter as agreed. Someone at the back muttered, ‘We went into every poor man's house. Here they are afraid we will dirty the floor?’\n\n"
    "The steward smiled apologetically at me and raised the purse higher. ‘My master only loves his quiet.’ I could smell wine drifting from within. Once the drums had fallen silent, that faint laughter was all too clear, and even the steward stopped explaining.")
en('3004.a', 'We perform the rite outside the gate only, and do not take this purse.')
en('3004.ha', 'We perform the rite outside the gate only, and do not take this purse.')
en('3004.b', 'Since they have held their own rite here, we go on to the next house.')
en('3004.c', 'Ask your master to come out. I would hear his explanation myself.')
en('3004.hc', 'Ask your master to come out. I would hear his explanation myself.')

en('3005.t', 'Another Fearsome Guise')
B3005 = ("Behind the drummers a space suddenly opened, and a man dressed as a vajra guardian swung his arms and stamped, the painted cloth on his shoulders billowing in the wind. Children chased after him cheering, and even those in the front rows turned to look.\n\n"
    "The {L} came to my side and said quietly, ‘It was set that the Fangxiang drives out the plague. If he crowds in behind like this, whom is everyone to follow?’ Hearing himself called, the drummer hurried over with his headdress in his hands, the sweat not yet wiped from his brow. ‘In our village we have always danced like this. Tonight we would like to do our part for everyone too.’\n\n"
    "The Fangxiang waited a few paces off, the rim of his shield against his knee. Each guise had its own majesty, yet both men looked to the small patch of ground before my feet, waiting for me to decide who would step onto it first.")
en('3005.a', 'Fall in behind the Fangxiang, and go in order.')
en('3005.ha', 'Fall in behind the Fangxiang, and go in order.')
en('3005.b', 'Put away the headdress. Tonight we keep to the appointed rites.')
en('3005.hb', 'Put away the headdress. Tonight we keep to the appointed rites.')
en('3005.c', 'First get your steps together; I will make room for you.')

en('4001.t', 'A Bed of Greens Underfoot')
en('4001.desc', "Beyond the walls, the path had been trampled to mud by the crowd. The runner leading the way pointed, meaning to cut across a vegetable bed beside it. A farmer at once swung his carrying pole crosswise and blocked the ridge.\n\n"
    "‘These greens are for the winter.’ He looked at the long string of torches, his voice trembling, but he did not step aside. The runner pointed to the narrow path at the far end: keep to the old route, and the procession would be stretched out long, and those behind would lose their way again.\n\n"
    "Two plants by my feet had already been trodden into the mud. The farmer bent to set one upright; when he let go, it fell again. The procession kept pressing up from behind, sparks flying past my shoulder. This shortcut, which would save a few dozen paces, was waiting for me to name its price.")
en('4001.a', 'Keep to the old route, with people posted front and rear.')
en('4001.b', 'Pay him for his greens, then ask him to lead us across.')
en('4001.c', 'I will walk at the rear and make sure no one is left behind.')

en('4002.t', 'The Last Torch, Guttering')
B4002 = ("A gust slipped through the wall of people, and the last torch at the tail was down to a speck of red. The torch-taker clutched it to his chest and blew harder and harder, but the ash only flew back into his face.\n\n"
    "Someone beside him brought over a flame from a lamp, but the {L} put out a hand to stop him. ‘This has been passed all the way out here. How can it be swapped at will?’ The torch-taker looked up in desperation. ‘We can hardly send off a cold stick of wood!’ The front of the line had gone far ahead, yet those at the back stood around this little red glow and would not move.\n\n"
    "I held out my hand to shield it from the wind, and a faint warmth brushed my fingertips. Wait a little longer, and the argument would end on its own; only then, no one would admit to having stood here and waited until it died.")
en('4002.a', 'Relight it from the torch ahead; pass it on as before.')
en('4002.b', 'Light it from the lamp first. Do not leave the whole procession standing in the wind.')
en('4002.hb', 'Light it from the lamp first. Do not leave the whole procession standing in the wind.')
en('4002.c', 'Give it to me. Shield it from the wind for me.')
en('4002.c.success', 'The Last Torch Lives')
en('4002.c.failure', 'The Last Torch Goes Out')

en('4003.t', 'The Man Called a Demon')
B4003 = ("Just as the procession was about to leave the city, someone suddenly pointed at the roadside and shouted, ‘There is one more we have not sent off!’ The firelight swung round as one and fell on a man clutching a bundle. At first he looked bewildered; then he recognized the one who had shouted, and his face flushed red.\n\n"
    "‘What I owe you, I said I would repay,’ he said, shielding his bundle. The shouter laughed. ‘So even ghosts acknowledge their debts!’ A few others joined in the shoving, and someone had already reached out to tug at the bundle.\n\n"
    "The {L} turned to look at me, lips pressed tight. Moments ago everyone had been threatening unseen demons; now at last they had a target that could back away and beg for mercy. When the man saw me, he at once raised the bundle to his chest, as if it could shield him from whatever came next.")
en('4003.a', 'The debt is another matter. Let him pass by me.')
en('4003.b', 'Ask the two of them aside, and let the procession through first.')
en('4003.hb', 'Ask the two of them aside, and let the procession through first.')
en('4003.c', 'You call him a ghost? Then lay the whole matter out before me.')

en('4004.t', 'The Last Contest')
B4004 = ("The final torch reached the end of the route, but two torchbearers reached for it at the same moment. One was the old man who had led the way all along; the other, a young man who rolled up his sleeves and said he had carried it through the heaviest stretches himself.\n\n"
    "‘The ending is mine to do,’ the old man said, not letting go. The young man kept his grip on the shaft as well. ‘Now that we are here, only you are remembered?’ The firelight wavered between their two faces. The {L} had already recited the final line and could only look to me and wait.\n\n"
    "I took a step forward and heard {W} stirred gently by the wind. Behind me the crowd rose on tiptoe, ready to watch for that one hiss of extinguishing. Yet this fire, meant to send away ill fortune, had become the one thing no one tonight was willing to give up first.")
en('4004.a', 'Let the two of them send it off together, before everyone.')
en('4004.b', "Let the guide finish it, and the young man's labor be praised before all.")
en('4004.c', 'I will not take this applause. Let all who carried fire tonight come forward.')
en('4004.d', 'If you cannot settle it, then this fire passes to me.')

en('4005.t', 'Before the Crowd Disperses')
B4005 = ("Once the fire was out, the crowd began to drift back into the city. I was about to turn back myself when several drummers stood at the roadside holding empty bowls, saying the hot food set aside for them had all been given away.\n\n"
    "Those who had prepared the food protested that too many people had crowded in earlier; they could hardly drive the old and the young away. One drummer, a hand over his drumhead, said, ‘They ate their fill, so of course they will come again next year. If we go hungry, who will beat the drums next year?’\n\n"
    "{F} He took no one's side, only set {BOWL} between the two parties. The steam from the bowl had grown faint, yet not one of those hands reached for it. Where the crowd had just answered in one voice, it was now so quiet that one could hear the bottom of the bowl touch the ground.")
en('4005.desc', B4005.replace('{F}', 'The Fangxiang at last took off his mask, the hair at his brow soaked through.').replace('{BOWL}', 'his own untouched bowl of rice'))
en('4005.desc_drummer', B4005.replace('{F}', 'The last of the drummers at last unslung his drum, the hair at his brow soaked through.').replace('{BOWL}', 'a bowl of rice he had begged from somewhere'))
en('4005.a', 'Cook a fresh pot. I will pay for it.')
en('4005.b', 'Bring my own meal, so they can have a bite first.')
en('4005.c', 'Whoever wishes to stay, sit down. Tonight I will eat here too.')

def body_en(tpl, lead):
    return tpl.replace('{L}', lead)
for n, tpl in [(2001, B2001), (2002, B2002), (2003, B2003), (2004, B2004), (3004, B3004), (3005, B3005), (4002, B4002), (4003, B4003)]:
    en('%d.desc' % n, body_en(tpl, 'chant leader'))
    en('%d.desc_hostlead' % n, body_en(tpl, 'chorus steward'))
for lead, suf in [('chant leader', ''), ('chorus steward', '_hostlead')]:
    t = body_en(B2005, lead)
    en('2005.desc' + suf, t.replace('{D}', 'the physician '))
    en('2005.desc' + suf + '_doctor', t.replace('{D}', 'the physician, [hd_nuo_doctor.GetShortUIName], ').replace('[hd_nuo_doctor.GetShortUIName], came', '[hd_nuo_doctor.GetShortUIName], came'))
    t4 = body_en(B4004, lead)
    en('4004.desc' + suf, t4.replace('{W}', 'the water nearby'))
    en('4004.desc' + suf + '_jar', t4.replace('{W}', 'the water in the great jar'))

# ---------------- 中文 ----------------
ZH = {}
def zh(k, v): ZH[k] = v
for n in EV:
    e = J(n)
    zh('%d.t' % n, e['title'])
    zh('%d.desc' % n, e['body'])
    hv = e.get('host_is_chant_leader_variant')
    if hv:
        zh('%d.desc_hostlead' % n, hv['body'])
    for o in EV[n]['opts']:
        src, idx = o['src']
        lab = (e['options'] if src == 'm' else hv['options'])[idx]['label']
        zh('%d.%s' % (n, o['key']), lab)
# 2005 在场医者
A2005 = '医者却从后面追出来'
assert A2005 in ZH['2005.desc'] and A2005 in ZH['2005.desc_hostlead']
zh('2005.desc_doctor', ZH['2005.desc'].replace(A2005, '医者[hd_nuo_doctor.GetShortUIName]却从后面追出来'))
zh('2005.desc_hostlead_doctor', ZH['2005.desc_hostlead'].replace(A2005, '医者[hd_nuo_doctor.GetShortUIName]却从后面追出来'))
# 4004 无水域：城外贮水瓮
A4004 = '听见近旁的水被风轻轻搅动'
assert A4004 in ZH['4004.desc'] and A4004 in ZH['4004.desc_hostlead']
zh('4004.desc_jar', ZH['4004.desc'].replace(A4004, '听见水瓮里的水被风轻轻搅动'))
zh('4004.desc_hostlead_jar', ZH['4004.desc_hostlead'].replace(A4004, '听见水瓮里的水被风轻轻搅动'))
# 4005 方相氏失效：疲惫鼓手
A4005 = '方相氏终于摘下面具，额前的头发湿透了。他没替谁说话，只把自己尚未动过的一碗饭放到两人中间。'
assert A4005 in ZH['4005.desc']
zh('4005.desc_drummer', ZH['4005.desc'].replace(A4005, '落在最后的一名鼓手终于卸下鼓，额前的头发湿透了。他没替谁说话，只把不知从哪里讨来的一碗饭放到两人中间。'))
zh('4002.c.success', '末炬保住了')
zh('4002.c.failure', '末炬终究熄了')

# ---------------- 事件脚本 ----------------
def ind(block, n):
    pad = '\t' * n
    return '\n'.join((pad + l) if l.strip() else l for l in block.split('\n'))

def descs(n, ev):
    k = 'hd_nuo_local.%d' % n
    items = []  # (trigger, key)
    if n == 2005:
        items = [('%s exists = scope:hd_nuo_doctor' % HOST, k + '.desc_hostlead_doctor'),
                 (HOST, k + '.desc_hostlead'),
                 ('exists = scope:hd_nuo_doctor', k + '.desc_doctor'),
                 (None, k + '.desc')]
    elif n == 4004:
        items = [('%s exists = scope:hd_nuo_water' % HOST, k + '.desc_hostlead'),
                 (HOST, k + '.desc_hostlead_jar'),
                 ('exists = scope:hd_nuo_water', k + '.desc'),
                 (None, k + '.desc_jar')]
    elif n == 4005:
        items = [('exists = scope:hd_nuo_fx_ok', k + '.desc'), (None, k + '.desc_drummer')]
    elif ev.get('leader'):
        items = [(HOST, k + '.desc_hostlead'), (None, k + '.desc')]
    else:
        return '\tdesc = %s.desc\n' % k
    s = '\tdesc = {\n\t\tfirst_valid = {\n'
    for trg, key in items:
        if trg:
            s += '\t\t\ttriggered_desc = {\n\t\t\t\ttrigger = { %s }\n\t\t\t\tdesc = %s\n\t\t\t}\n' % (trg, key)
        else:
            s += '\t\t\tdesc = %s\n' % key
    s += '\t\t}\n\t}\n'
    return s

def gen_event(n, ev):
    ph = n // 1000
    k = 'hd_nuo_local.%d' % n
    L = []
    L.append('%s = {' % k)
    L.append('\ttype = activity_event')
    L.append('\ttitle = %s.t' % k)
    L.append(descs(n, ev).rstrip('\n'))
    L.append('\ttheme = festival_activity')
    if ev.get('water'):
        L.append('\toverride_background = {\n\t\ttrigger = { exists = scope:hd_nuo_water }\n\t\treference = tgp_docks_asia\n\t}')
        L.append('\toverride_background = { reference = tgp_farm_asia }')
    else:
        L.append('\toverride_background = { reference = %s }' % ev['bg'])
    L.append('\tleft_portrait = { character = root animation = %s }' % ev['root_anim'])
    # 右侧：具名领唱者 > 熟人 > 方相氏
    if ev.get('leader'):
        L.append('\tright_portrait = {\n\t\ttrigger = { %s }\n\t\tcharacter = scope:hd_nuo_leader\n\t\tanimation = %s\n\t}' % (NAMED, ev['leader_anim']))
        if ev.get('fx'):
            L.append('\tlower_right_portrait = {\n\t\ttrigger = { exists = scope:hd_nuo_fangxiang scope:hd_nuo_fangxiang = { is_alive = yes } }\n\t\tcharacter = scope:hd_nuo_fangxiang\n\t\tanimation = %s\n\t}' % ev['fx_anim'])
        if ev.get('doctor'):
            L.append('\tlower_right_portrait = {\n\t\ttrigger = { exists = scope:hd_nuo_doctor }\n\t\tcharacter = scope:hd_nuo_doctor\n\t\tanimation = worry\n\t}')
    elif ev.get('friend'):
        L.append('\tright_portrait = {\n\t\ttrigger = { exists = scope:hd_nuo_friend }\n\t\tcharacter = scope:hd_nuo_friend\n\t\tanimation = laugh\n\t}')
        L.append('\tlower_right_portrait = {\n\t\ttrigger = { exists = scope:hd_nuo_fangxiang scope:hd_nuo_fangxiang = { is_alive = yes } }\n\t\tcharacter = scope:hd_nuo_fangxiang\n\t\tanimation = %s\n\t}' % ev['fx_anim'])
    elif ev.get('fx') or ev.get('fx_soft'):
        L.append('\tright_portrait = {\n\t\ttrigger = { exists = scope:hd_nuo_fangxiang scope:hd_nuo_fangxiang = { is_alive = yes } }\n\t\tcharacter = scope:hd_nuo_fangxiang\n\t\tanimation = %s\n\t}' % ev['fx_anim'])
    L.append('')
    # trigger
    T = ['hd_nuo_event_base_trigger = { TYPE = local PHASE = %s ID = %d }' % (PHASE[ph], n)]
    if ev.get('post'):
        T.append('hd_nuo_core_done_trigger = { CORE = expel }')
    else:
        T.append('NOT = { hd_nuo_core_done_trigger = { CORE = %s } }' % CORE[ph])
    if ev.get('fx'):
        T.append('hd_nuo_ev_fangxiang_alive_trigger = yes')
    if ev.get('friend'):
        T.append("""# 在场熟人：主办者的朋友、廷臣或亲属，不得是对头
involved_activity = {
	any_attending_character = {
		hd_nuo_ev_actor_trigger = yes
		OR = {
			has_relation_friend = root
			is_courtier_of = root
			is_close_or_extended_family_of = root
		}
		NOR = {
			has_relation_rival = root
			has_relation_nemesis = root
		}
	}
}""")
    if ev.get('extra_trigger'):
        T.append(ev['extra_trigger'])
    L.append('\ttrigger = {')
    for t in T:
        L.append(ind(t, 2))
    L.append('\t}')
    L.append('')
    # immediate
    I = ['hd_nuo_event_setup_effect = { ID = %d }' % n]
    if ev.get('leader'):
        I.append(LEADER_IMM)
    if ev.get('doctor'):
        I.append("""# 在场医者（宫廷医师，非领唱者）；没有则只作叙事
scope:host = {
	random_court_position_holder = {
		type = court_physician_court_position
		limit = {
			hd_nuo_actor_trigger = yes
			NOT = { this = scope:hd_nuo_leader }
		}
		save_scope_as = hd_nuo_doctor
	}
}""")
    if ev.get('friend'):
        I.append("""# 戴面具的熟人：朋友优先，其次亲属，再次廷臣
scope:activity = {
	random_attending_character = {
		limit = {
			hd_nuo_actor_trigger = yes
			OR = {
				has_relation_friend = scope:host
				is_courtier_of = scope:host
				is_close_or_extended_family_of = scope:host
			}
			NOR = {
				has_relation_rival = scope:host
				has_relation_nemesis = scope:host
			}
		}
		weight = {
			base = 1
			modifier = {
				add = 9
				has_relation_friend = scope:host
			}
			modifier = {
				add = 4
				is_close_or_extended_family_of = scope:host
			}
		}
		save_scope_as = hd_nuo_friend
	}
}""")
    if ev.get('water'):
        I.append("""# 送疫水域：临河或滨海用真实水滨，否则城外贮水瓮
if = {
	limit = {
		scope:activity.activity_location = {
			OR = {
				is_riverside_province = yes
				is_coastal = yes
			}
		}
	}
	save_scope_value_as = { name = hd_nuo_water value = yes }
}""")
    if ev.get('fx_soft'):
        I.append("""# 方相氏仍在：用原文；已失效则改为疲惫鼓手
if = {
	limit = {
		exists = scope:hd_nuo_fangxiang
		scope:hd_nuo_fangxiang = { is_alive = yes }
	}
	save_scope_value_as = { name = hd_nuo_fx_ok value = yes }
}""")
    L.append('\timmediate = {')
    for i in I:
        L.append(ind(i, 2))
    L.append('\t}')
    # options
    for o in ev['opts']:
        L.append('')
        L.append('\toption = {')
        L.append('\t\tname = %s.%s' % (k, o['key']))
        tr = []
        if o['var'] == 'named': tr.append(NAMED)
        if o['var'] == 'host': tr.append(HOST)
        if o['trait']: tr.append('has_trait = %s' % o['trait'])
        if tr:
            if len(tr) == 1:
                L.append('\t\ttrigger = { %s }' % tr[0])
            else:
                L.append('\t\ttrigger = {')
                for t in tr: L.append('\t\t\t' + t)
                L.append('\t\t}')
        if o['trait']:
            L.append('\t\ttrait = %s' % o['trait'])
        for e in o['eff']:
            L.append(ind(e, 2))
        base = 20 if o['trait'] else 10
        L.append('\t\tai_chance = { base = %d }' % base)
        L.append('\t}')
    L.append('}')
    return '\n'.join(L)

head = """# 2026-11-25 傩仪（地方）诵辞 / 起舞 / 送疫 随机事件：hd_nuo_local.2001–2005、3001–3005、4001–4005
# 策划原文：tools/hd_nuo/data/local_events.json；接口：tools/hd_nuo/API.md
# 约定：领唱事件在 immediate 里先 hd_nuo_ensure_leader_effect 回退领唱者，主办者兼领唱时置 scope:hd_nuo_hostlead，
#       走「助声执事」变体（匿名，好感改为主办者威望）。4005 为 post_core，不入池，由送疫阶段直接触发。

namespace = hd_nuo_local
"""
body = head
for n in sorted(EV):
    body += '\n' + '#' * 60 + '\n# %d %s\n' % (n, J(n)['title']) + '#' * 60 + '\n' + gen_event(n, EV[n]) + '\n'

def yml(lang, D):
    out = 'l_%s:\n' % lang
    for n in sorted(EV):
        pre = '%d.' % n
        keys = [x for x in D if x.startswith(pre)]
        order = lambda x: (0 if x.endswith('.t') else 1 if '.desc' in x else 2, x)
        for x in sorted(keys, key=order):
            out += ' hd_nuo_local.%s:0 "%s"\n' % (x, esc(D[x]))
    return out

zh_txt = yml('simp_chinese', ZH)
en_txt = yml('english', EN)
missing = set(ZH) ^ set(EN)
if missing:
    print('KEY MISMATCH', sorted(missing)); sys.exit(1)
if DRY:
    print(body[:3000]); print(len(body))
else:
    for p, t in [(OUT_EV, body), (OUT_ZH, zh_txt), (OUT_EN, en_txt)]:
        with open(p, 'w', encoding='utf-8-sig', newline='\n') as f:
            f.write(t)
    print('written')
