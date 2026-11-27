import json, sys, os

MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
SRC = os.path.join(MOD, r"tools\hd_nuo\data\royal_events.json")
IDS = [1001, 1002, 1003, 1004, 1005, 2001, 2002, 2003, 2004, 2005]
LETTERS = "abcd"

data = {e["id"]: e for e in json.load(open(SRC, encoding="utf-8"))}

zh = []  # (key, text)
for n in IDS:
    e = data[f"hd_nuo_imperial.{n}"]
    k = f"hd_nuo_imperial.{n}"
    zh.append((f"{k}.t", e["title"]))
    zh.append((f"{k}.desc", e["body"]))
    for i, o in enumerate(e["options"]):
        zh.append((f"{k}.{LETTERS[i]}", o["label"]))
    if "generic_variant" in e:
        g = e["generic_variant"]
        zh.append((f"{k}.desc_generic", g["body"]))
        for i, o in enumerate(g["options"]):
            zh.append((f"{k}.g{LETTERS[i]}", o["label"]))
    if "host_leads_variant" in e:
        h = e["host_leads_variant"]
        zh.append((f"{k}.desc_hostlead", h["body"]))
        for i, o in enumerate(h["options"]):
            zh.append((f"{k}.h{LETTERS[i]}", o["label"]))
    if "host_is_chant_leader_variant" in e:
        print("UNHANDLED host_is_chant_leader_variant", n)
    if "gift_mode_none_variant" in e:
        print("UNHANDLED gift_mode_none_variant", n)

# 自拟：2002 检定结果
zh.append(("hd_nuo_imperial.2002.c.success", "一声既起，满殿应和"))
zh.append(("hd_nuo_imperial.2002.c.failure", "一声未稳，应和散乱"))

EN = {
"hd_nuo_imperial.1001.t": "Empty Names in the Register",
"hd_nuo_imperial.1001.desc": "I walked along the line beneath the eaves, past one red headcloth after another, until a short gap broke the row. The registrar hurriedly turned the roll to the next page.\n\n“The few who are missing will be here shortly.” He pressed the page down hard, yet it could not hide the names being added beside it. A noble guest who had come to watch leaned close to me: “Several children of my household have long hoped to behold the Heavenly Countenance. Add them, and the ranks are complete.”\n\nHis children already stood half a head taller than this row of Zhenzi. The registrar lowered his eyes and said nothing, while the drummers in the distance still waited for his signal. If I nod, the register will close as though no error had ever been made; if I make them wait, no one can say when tonight’s first roll of the drum will sound.",
"hd_nuo_imperial.1001.a": "“Choose children of the proper age. Replace as many as are missing.”",
"hd_nuo_imperial.1001.b": "“Let them be added. This page need not be changed again.”",
"hd_nuo_imperial.1001.c": "“Read out the page you are pressing down.”",
"hd_nuo_imperial.1001.desc_generic": "I walked along the line beneath the eaves, past one red headcloth after another, until a short gap broke the row. The steward keeping the roll hurriedly turned the page, saying the few who were missing would be along shortly.\n\nOnly when I held out my hand did he pass me the register. A few strokes had been added beside the original names, and an older child stood behind a pillar of the gallery, pulling someone else’s red headcloth onto his own head. The steward explained in a low voice: “They have all come to help. A little taller, and their shouts carry all the better.”\n\nHearing this, the child hastily straightened his back. I looked at the unfinished page, while the drummers in the distance still waited. A nod, and the numbers are complete; hold to the old rule, and they must still go and find a few pairs of small hands fit to take up the drums already set in place.",
"hd_nuo_imperial.1001.ga": "“Choose children of the proper age. Replace as many as are missing.”",
"hd_nuo_imperial.1001.gb": "“Let them be added. Line up the ranks first.”",
"hd_nuo_imperial.1001.gc": "“Write the register truthfully, and keep the rules truthfully.”",

"hd_nuo_imperial.1002.t": "The Chill Beneath the Red Headcloths",
"hd_nuo_imperial.1002.desc": "A child wiped his nose on his sleeve and, seeing me look his way, at once hid his hand behind his back. When I stopped, the whole row of Zhenzi stood ramrod straight; only their teeth still chattered softly beneath the red headcloths.\n\nThe Steward of Offerings unrolled two lengths of cloth before me, one thick and heavy, the other trimmed with freshly made beast horns. “The money for warmer clothes was set aside for the Twelve Beasts. If we are to have both, the treasury must allot another sum.”\n\nSomeone had already come in from the gallery to ask whether this year’s beast costumes would be finer than last year’s. He looked up, awaiting my answer, as the wind lifted a corner of the thick cloth in his hands. I touched it, and the cloth was warm; yet another child in the line sneezed, then hurried to cover it with a cough.",
"hd_nuo_imperial.1002.a": "“I will pay for the warmer clothes myself.”",
"hd_nuo_imperial.1002.b": "“Let them wait out of the wind for now. The beast costumes stay as they are.”",
"hd_nuo_imperial.1002.c": "“Strip off the excess ornaments and trade them for thick clothes.”",
"hd_nuo_imperial.1002.desc_generic": "A child wiped his nose on his sleeve and, seeing me look his way, at once hid his hand behind his back. When I stopped, the whole row of Zhenzi stood ramrod straight; only their teeth still chattered softly beneath the red headcloths.\n\nThe steward unrolled two lengths of cloth before me, one thick and heavy, the other trimmed with freshly made beast horns. “The money for warmer clothes was set aside for the Twelve Beasts. If we are to have both, the treasury must allot another sum.”\n\nAnother attendant came in from the gallery to ask whether this year’s beast costumes would be finer than last year’s. The steward looked up, awaiting my answer, as the wind lifted a corner of the thick cloth in his hands. I touched it, and the cloth was warm; yet another child in the line sneezed, then hurried to cover it with a cough.",
"hd_nuo_imperial.1002.ga": "“I will pay for the warmer clothes myself.”",
"hd_nuo_imperial.1002.gb": "“Let them wait out of the wind for now. The beast costumes stay as they are.”",
"hd_nuo_imperial.1002.gc": "“Strip off the excess ornaments and trade them for thick clothes.”",

"hd_nuo_imperial.1003.t": "Whose Voice",
"hd_nuo_imperial.1003.desc": "From behind the curtain came a sudden, clear voice in song, and the Zhenzi answered with a line far more in unison than before. The Palace Attendant-in-Ordinary’s hand stopped in midair; by the time he turned, a smile had settled back upon his face.\n\n“Your servant was only letting him try his voice.” He bowed to me and took back the board inscribed with the Exorcism Chant. The assistant did not argue, but merely withdrew behind the drum stand.\n\nI had heard both voices with my own ears. One was resounding; the other knew every gate in the palace. In a few moments the Attendant would give the first command, and yet he gripped the board so tightly that his knuckles had turned white, as if what I was about to take from his hands were more than a passage of the chant.",
"hd_nuo_imperial.1003.a": "“You lead the chant. Let him stand beside you and lend his voice.”",
"hd_nuo_imperial.1003.b": "“Since it is your duty, you shall see it through.”",
"hd_nuo_imperial.1003.c": "“We wish to hear the chant clearly, and every answering voice as well.”",

"hd_nuo_imperial.1004.t": "The Price of a Bearskin",
"hd_nuo_imperial.1004.desc": "The bearskin lay spread upon the mat. The Fangxiang lifted the split at its shoulder with two fingers, and light leaked through from beneath. The Steward of Offerings hastily folded the edge over: “A patch or two, and no one will see it from afar.”\n\n“When I raise the shield, my shoulder moves too.” With that, the Fangxiang actually tried it, and the split gaped wider. At the gate a merchant had already arrived with a new pelt, its price written on the wooden tablet he carried.\n\nI looked at the tablet, then at the old skin on the mat. It could clearly still serve, though it might not survive three processions. The Steward began explaining to me how hard a new pelt was to come by, but the Fangxiang said nothing; he set aside needle and thread and waited for me to decide what, tonight, he would wear.",
"hd_nuo_imperial.1004.a": "“Bring the new pelt.”",
"hd_nuo_imperial.1004.b": "“Reinforce the shoulder, and keep a spare piece of hide.”",
"hd_nuo_imperial.1004.c": "“First walk it all through with the true steps. I will watch myself.”",
"hd_nuo_imperial.1004.desc_generic": "The bearskin lay spread upon the mat. The Fangxiang lifted the split at its shoulder with two fingers, and light leaked through from beneath. The steward hastily folded the edge over: “A patch or two, and no one will see it from afar.”\n\n“When I raise the shield, my shoulder moves too.” With that, the Fangxiang actually tried it, and the split gaped wider. At the gate a merchant had already arrived with a new pelt, its price written on the wooden tablet he carried.\n\nI looked at the tablet, then at the old skin on the mat. It could clearly still serve, though it might not survive three processions. The steward began explaining to me how hard a new pelt was to come by, but the Fangxiang said nothing; he set aside needle and thread and waited for me to decide what, tonight, he would wear.",
"hd_nuo_imperial.1004.ga": "“Bring the new pelt.”",
"hd_nuo_imperial.1004.gb": "“Wear the old skin steady, and do not raise the shield where it is torn.”",
"hd_nuo_imperial.1004.gc": "“First walk it all through with the true steps. I will watch myself.”",

"hd_nuo_imperial.1005.t": "A Seat with a View",
"hd_nuo_imperial.1005.desc": "The seats before the throne had already been set, yet a ceremonial standard stood squarely between two of them. The guest in front declared it proper to the rites; the guest behind raised a hand to measure, and found he could see only the foot of the banner.\n\n“Your servant came to witness the rite. Surely he is not meant only to hear it,” he said to me. The one in front answered at once: “The order of seating is fixed. How can it be moved because one man is displeased?”\n\nBoth spoke softly, yet the hall around them was quiet enough for everyone to hear each word. I looked down the steps: the Zhenzi were still forming their ranks, and the horns of the Twelve Beasts peeked out from behind the curtain. The rite had not yet begun, and these two had already turned the place for driving out the plague demons into another seating chart of the morning court, each hoping I would set my brush to it on his behalf.",
"hd_nuo_imperial.1005.a": "“Move the standard aside. The seats stay as they are.”",
"hd_nuo_imperial.1005.b": "“As it was arranged before, so you shall sit now.”",
"hd_nuo_imperial.1005.c": "“Since neither of you can see, you may both stand behind Us.”",

"hd_nuo_imperial.2001.t": "Boqi Devours Dreams",
"hd_nuo_imperial.2001.desc": "“Boqi devours dreams!”\n\nThe voices of the Zhenzi struck the beams of the hall, and my fingers tightened on the armrest. In last night’s dream a door would not stay shut; each time I closed it, footsteps sounded again beyond it. Someone dear to me, seated at my side, saw the movement and asked softly: “Still thinking of that dream?”\n\nI did not answer at once. The Palace Attendant-in-Ordinary had already sung on to the next line, and that burst of children’s voices in unison was something I was almost loath to let pass. If I had them sing it again, people would say the Son of Heaven was earnest in the rite; they might also say the Son of Heaven feared a dream. I gazed at the small red headcloths in the firelight, heard the next beat of the drum, and suddenly wished very much to know how many times a dream must be sung before it consents to leave.",
"hd_nuo_imperial.2001.a": "“Sing on.”",
"hd_nuo_imperial.2001.b": "“The line about Boqi. Sing it once more.”",
"hd_nuo_imperial.2001.c": "“The dream is false, but those who keep the night watch should stay awake.”",
"hd_nuo_imperial.2001.desc_generic": "“Boqi devours dreams!”\n\nThe voices of the Zhenzi struck the beams of the hall; my fingers tightened on the armrest, then slowly loosened. Once a man hears the word dream, he easily recalls those nights he can no longer quite describe upon waking. The attendant holding a lamp beside me saw that I had not moved, and asked softly: “Your Majesty, shall they sing it once more?”\n\nThe next line had already passed to the front of the ranks. He could not tell whether I was lost in thought or weighing some ill omen, and could only hold the lamp steadier. I gazed at the red headcloths in the firelight and heard the children answer, call upon call. To have them sing again would cost nothing; but if I spoke now, everyone would remember which line the Son of Heaven had chosen to hold back, and might not remember that so many gods were yet to be summoned after it.",
"hd_nuo_imperial.2001.ga": "“Sing on.”",
"hd_nuo_imperial.2001.gb": "“The line about Boqi. Sing it once more.”",
"hd_nuo_imperial.2001.gc": "“The dream is false, but those who keep the night watch should stay awake.”",

"hd_nuo_imperial.2002.t": "A Note That Never Fell",
"hd_nuo_imperial.2002.desc": "The Palace Attendant-in-Ordinary drew a breath, yet only a dry rasp came out. The Zhenzi had already opened their mouths; with no line to answer, they closed them one by one. The drummers kept beating, and the gap left behind grew ever more conspicuous.\n\n“Your servant is quite well.” He turned toward me and tried again, but his voice cracked at the very same place. The assistant beside him reached for the chant board, only to have his hand pressed down.\n\nAmong the guests in the hall, some looked away, others stared at those two overlapping hands. I could stop the drums and give him a sip of water, or let someone else lend the voice. Yet however I dealt with it, the first one tonight in need of deliverance from distress was plainly not the plague demon in the chant.",
"hd_nuo_imperial.2002.a": "“Pause a moment. Give him water.”",
"hd_nuo_imperial.2002.b": "“Let another lend his voice. Do not stop the drums.”",
"hd_nuo_imperial.2002.c": "“Hear Our voice, then answer together.”",
"hd_nuo_imperial.2002.desc_generic": "The previous line fell, yet the Zhenzi did not take it up. The attendant leading the answering chorus at the front opened his mouth, and only a dry rasp came out. The drummers kept beating, and the gap left behind grew ever more conspicuous.\n\n“No matter, I can still sing.” He waved off his companions and tried once more. The man beside him reached for the chant board, but he pressed it down, his eyes turning uneasily toward me.\n\nI could stop the drums and give him a sip of water, or let someone else take up the task. The children were gradually losing the rhythm; a few merely opened their mouths without a sound. The silence had not yet grown long enough to draw laughter, but no one knew whether the next sound to ring out would be an answering chorus in unison, or the impatient coughing of the hall.",
"hd_nuo_imperial.2002.ga": "“Pause a moment. Give him water.”",
"hd_nuo_imperial.2002.gb": "“The one beside him sings on. Do not stop the drums.”",
"hd_nuo_imperial.2002.gc": "“Hear Our voice, then answer together.”",
"hd_nuo_imperial.2002.c.success": "One Voice Rises, the Whole Hall Answers",
"hd_nuo_imperial.2002.c.failure": "The Voice Wavers, the Chorus Scatters",

"hd_nuo_imperial.2003.t": "The Character Blurred by Water",
"hd_nuo_imperial.2003.desc": "The Palace Attendant-in-Ordinary tilted the chant board toward the firelight, his fingertip resting on a deep black stain. The collator leaned in, and the two fell into a low dispute.\n\n“It is the character from the old copy.”\n\n“The old copy may have been miscopied too.”\n\nI took the board. The stain covered precisely one stroke of a god’s name. The children had already rehearsed the previous line several times, and now they corrected one another, growing more muddled the more they corrected. The Attendant asked me simply to settle the reading; the collator wished to fetch another copy to check against. The music beyond the gate pressed on and frayed one’s nerves. If the voice of the Son of Heaven were made to bear witness for a blurred character, next year’s copyists would hardly need to come and ask.",
"hd_nuo_imperial.2003.a": "“Fetch another copy to check against.”",
"hd_nuo_imperial.2003.b": "“Use the reading you know for now. Do not let the ranks scatter.”",
"hd_nuo_imperial.2003.c": "“What cannot be read clearly cannot be read clearly. There is no need to feign understanding on Our behalf.”",
"hd_nuo_imperial.2003.desc_generic": "Two attendants tilted the chant board toward the firelight, their fingertips resting on a deep black stain. They fell into a low dispute.\n\n“It is the character from the old copy.”\n\n“The old copy may have been miscopied too.”\n\nI took the board. The stain covered precisely one stroke of a god’s name. The children had already rehearsed the previous line several times, and now they corrected one another, growing more muddled the more they corrected. One attendant asked me simply to settle the reading; the other wished to fetch the spare copy to check against. The music beyond the gate pressed on and frayed one’s nerves. If the voice of the Son of Heaven were made to bear witness for a blurred character, next year’s copyists would hardly need to come and ask. I rubbed the stain with my thumb; the character grew no clearer, but my hand was blackened first.",
"hd_nuo_imperial.2003.ga": "“Fetch another copy to check against.”",
"hd_nuo_imperial.2003.gb": "“Use the familiar reading for now. Do not let the ranks scatter.”",
"hd_nuo_imperial.2003.gc": "“What cannot be read clearly cannot be read clearly. There is no need to feign understanding on Our behalf.”",

"hd_nuo_imperial.2004.t": "A Line Beyond the Chant",
"hd_nuo_imperial.2004.desc": "The board the poet handed me was shorter than the original, with only a few lines added at the end. Lowering his voice, he read them to me: they praised me for pacifying the four quarters, and set ‘the plague demons flee’ right after ‘the hearts of all the ministers turn to the throne.’ The rhymes were lovely indeed.\n\nThe chant leader had heard only half before his lips tightened. “Why weave such things into a chant for driving out pestilence?”\n\n“If even praising His Majesty is too much,” the poet retorted, “what are we opening our mouths for at all?”\n\nI read it through once more. The words were charming and the sense was pleasing; only, every ear in the hall would know these lines had been written for me alone. The Zhenzi did not yet know which version to learn, and gazed at the boards in the two men’s hands as if at two lessons equally hard to memorize.",
"hd_nuo_imperial.2004.a": "“Sing the old chant as it stands. Save the new lines for after the rite.”",
"hd_nuo_imperial.2004.b": "“This time, sing only the chant for driving out pestilence.”",
"hd_nuo_imperial.2004.c": "“Change the lines praising Us into a prayer for the peace of all.”",
"hd_nuo_imperial.2004.desc_hostlead": "The board the poet handed me was shorter than the original, with only a few lines added at the end. Lowering his voice, he read them to me: they praised me for pacifying the four quarters, and set ‘the plague demons flee’ right after ‘the hearts of all the ministers turn to the throne.’ The rhymes were lovely indeed.\n\nThe keeper of the chant had heard only half before his lips tightened. “Why weave such things into a chant for driving out pestilence?”\n\n“If even praising His Majesty is too much,” the poet retorted, “what are we opening our mouths for at all?”\n\nI read it through once more. The words were charming and the sense was pleasing; only, every ear in the hall would know these lines had been written for me alone. The Zhenzi did not yet know which version to learn, and gazed at the boards in the two men’s hands as if at two lessons equally hard to memorize.",
"hd_nuo_imperial.2004.ha": "“Sing the old chant as it stands. Save the new lines for after the rite.”",
"hd_nuo_imperial.2004.hb": "“This time, sing only the chant for driving out pestilence.”",
"hd_nuo_imperial.2004.hc": "“Change the lines praising Us into a prayer for the peace of all.”",

"hd_nuo_imperial.2005.t": "The One Who Did Not Answer",
"hd_nuo_imperial.2005.desc": "The chanting rolled across the front of the hall in wave after wave, yet one guest near me kept his lips pressed shut. He watched the Zhenzi, watched the firelight, and only when he noticed my gaze did he mumble along for a line.\n\nThe Palace Attendant-in-Ordinary looked at him at once: “Only when all are of one heart can pestilence be driven out.”\n\n“Your servant is listening,” the man said. His voice was soft, yet it fell precisely between two answering lines. Several guests beside him shifted their feet, opening a small gap, as though silence too might cling to their sleeves.\n\nI had never cared whether he sang well, but now everyone was waiting for me to take a stand. If I left him standing alone, the gap would only grow wider; if I commanded him to open his mouth, whose true heart would we hear next?",
"hd_nuo_imperial.2005.a": "“Those who wish to listen may stay.”",
"hd_nuo_imperial.2005.b": "“For this one line at least, join your voice with the others.”",
"hd_nuo_imperial.2005.c": "“Come closer. Even We may not sing every word aright.”",
"hd_nuo_imperial.2005.desc_generic": "The chanting rolled across the front of the hall in wave after wave, yet one attendant near me kept his lips pressed shut. He watched the Zhenzi, watched the firelight, and only when he noticed my gaze did he mumble along for a line.\n\nThe man beside him nudged him with an elbow: “This line, at least, you must know?”\n\n“I am afraid of singing it wrong.” His answer was soft, yet it fell precisely between two answering lines. Several in the front row shifted their feet, opening a small gap, as though a mistake too might cling to their sleeves.\n\nI had never cared whether he sang well, but now everyone was waiting for me to take a stand. If I left him standing alone, the gap would only grow wider; if I forced him to open his mouth, what sort of voice would we hear next? He held the chant board high, as if he wished he could hide his face behind it.",
"hd_nuo_imperial.2005.ga": "“Those who wish to listen may stay.”",
"hd_nuo_imperial.2005.gb": "“For this one line at least, join your voice with the others.”",
"hd_nuo_imperial.2005.gc": "“Come closer. Even We may not sing every word aright.”",
}

BAD = ['"', '$', '[', ']', '#', '§']
def esc(s):
    for b in BAD:
        assert b not in s, (b, s[:40])
    return s.replace("\r", "").replace("\n", "\\n")

zh_keys = [k for k, _ in zh]
assert len(zh_keys) == len(set(zh_keys))
missing = set(zh_keys) - set(EN)
extra = set(EN) - set(zh_keys)
assert not missing and not extra, (missing, extra)

out_zh = os.path.join(MOD, r"localization\simp_chinese\zz_hd_nuo_imperial_a_l_simp_chinese.yml")
out_en = os.path.join(MOD, r"localization\english\zz_hd_nuo_imperial_a_l_english.yml")
with open(out_zh, "w", encoding="utf-8-sig", newline="\n") as f:
    f.write("l_simp_chinese:\n")
    f.write(" # 2026-11-25 大傩随机事件 A（1001–1005、2001–2005）；正文与选项照抄 tools/hd_nuo/data/royal_events.json\n")
    for k, v in zh:
        f.write(f' {k}:0 "{esc(v)}"\n')
with open(out_en, "w", encoding="utf-8-sig", newline="\n") as f:
    f.write("l_english:\n")
    f.write(" # 2026-11-25 Great Exorcism random events A (1001-1005, 2001-2005)\n")
    for k, _ in zh:
        f.write(f' {k}:0 "{esc(EN[k])}"\n')
print("wrote", len(zh), "keys")
