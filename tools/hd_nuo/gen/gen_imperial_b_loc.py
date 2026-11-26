import json, sys

MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
data = {e["id"]: e for e in json.load(open(MOD + r"\tools\hd_nuo\data\royal_events.json", encoding="utf-8"))}

P = "hd_nuo_imperial."

# 键 -> (来源) ；来源：("t",) 标题；("body",) 具名正文；("gbody",) 通用正文；("opt", i) 具名选项；("gopt", i) 通用选项；("zh", 文本) 自拟中文
layout = {
    "3001": {"t": ("t",), "desc": ("body",), "desc_generic": ("gbody",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2), "ga": ("gopt", 0), "gb": ("gopt", 1)},
    "3002": {"t": ("t",), "desc": ("body",), "desc_generic": ("gbody",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2), "ga": ("gopt", 0), "gb": ("gopt", 1),
             "c.success": ("zh", "勇武检定成功：我引着方相氏踏稳了台阶，队伍一步未乱"),
             "c.failure": ("zh", "勇武检定失败：我自己也险些在阶前失足")},
    "3003": {"t": ("t",), "desc": ("body",), "desc_generic": ("gbody",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2), "ga": ("gopt", 0), "gb": ("gopt", 1), "gc": ("gopt", 2)},
    "3004": {"t": ("t",), "desc": ("body",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2)},
    "3005": {"t": ("t",), "desc": ("body",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2),
             "c.success": ("zh", "军事检定成功：阵势随号令展开，四方来客为之屏息"),
             "c.failure": ("zh", "军事检定失败：号令与鼓点相左，阵列乱作一团")},
    "4001": {"t": ("t",), "desc": ("body",), "desc_generic": ("gbody",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2), "ga": ("gopt", 0), "gc": ("gopt", 2)},
    "4002": {"t": ("t",), "desc": ("body",), "desc_generic": ("gbody",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2), "gb": ("gopt", 1),
             "c.success": ("zh", "风停了，火重新立了起来"),
             "c.failure": ("zh", "风没有停，又有两把火熄在门洞里")},
    "4003": {"t": ("t",), "desc": ("body",), "desc_generic": ("gbody",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2), "ga": ("gopt", 0), "gb": ("gopt", 1), "gc": ("gopt", 2)},
    "4004": {"t": ("t",), "desc": ("body",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2),
             "b.tt": ("zh", "余炭被带回，送疫的火没有尽数投入水中")},
    "4005": {"t": ("t",), "desc": ("body",), "a": ("opt", 0), "b": ("opt", 1), "c": ("opt", 2),
             "a.tt": ("zh", "只送药食、请医者诊视，不直接移除任何疾病"),
             "c.tt": ("zh", "照护只作叙事，不保证治愈")},
}

en = {
"3001": {
 "t": "One More Circuit",
 "desc": "The second time the procession rounded the corner of the gallery, the shields no longer rang as loudly as they had at first. The Fangxiang halted at the foot of the steps to wait for the next roll of the drum; beside me, an elderly guest pressed a hand to his knee and quietly shifted his weight to the other foot.\\n\\n“Surely it has gone round enough by now,” he said, smiling at me. “If the plague demons still will not leave, they are being rather ill-mannered.”\\n\\nThe Fangxiang raised his head, and the four golden eyes turned upon me together in the firelight. “One more circuit.”\\n\\nSomeone sighed softly; someone else straightened at once. I too could feel the ache of standing so long. If I said it was enough, everyone could rest in an instant. But whether this last circuit was for driving out the pestilence, or for proving that the first two had not been walked in vain, no one was willing to be the first to say.",
 "desc_generic": "The second time the procession rounded the corner of the gallery, the shields no longer rang as loudly as they had at first. The Fangxiang halted at the foot of the steps to wait for the next roll of the drum; below the steps, an elderly attendant pressed a hand to his knee and quietly shifted his weight to the other foot.\\n\\n“Surely it has gone round enough by now,” he said, smiling at me. “If the plague demons still will not leave, they are being rather ill-mannered.”\\n\\nThe Fangxiang raised his head, and the four golden eyes turned upon me together in the firelight. “One more circuit.”\\n\\nSomeone sighed softly; someone else straightened at once. I too could feel the ache of standing so long. If I said it was enough, everyone could rest in an instant. But whether this last circuit was for driving out the pestilence, or for proving that the first two had not been walked in vain, no one was willing to be the first to say.",
 "a": "“We finish it as the rites prescribe.”",
 "b": "“That is enough for tonight. Let the attendants put away the rest.”",
 "c": "“The dancers may change. The three circuits may not be cut short.”",
 "ga": "“We finish it as the rites prescribe.”",
 "gb": "“That is enough for tonight. Let the attendants put away the rest.”",
},
"3002": {
 "t": "Behind the Four Eyes",
 "desc": "A streak of gold suddenly slipped askew. The Fangxiang had just raised his shield when a cord on one side of his mask came loose and fell across his eyes. He kept stamping to the drumbeat, but the point of his dagger-axe scraped a pillar of the gallery with a jarring screech.\\n\\nThe attendant in his train leaned close to me. “If we stop now, people will take it for an ill omen.”\\n\\nI watched the Fangxiang's hand fumbling beneath the bearskin while the other still had to hold up the shield. The shouts in the hall grew ever more unified, and no one noticed that he could no longer see the steps ahead. He edged forward another step, and the attendant was still waiting for my nod, as though, so long as the drums were loud enough, the loosened cord would tie itself again.",
 "desc_generic": "A streak of gold suddenly slipped askew. The Fangxiang had just raised his shield when a cord on one side of his mask came loose and fell across his eyes. He kept stamping to the drumbeat, but the point of his dagger-axe scraped a pillar of the gallery with a jarring screech.\\n\\nOne of the attendants leaned close to me. “If we stop now, people will take it for an ill omen.”\\n\\nI watched the Fangxiang's hand fumbling beneath the bearskin while the other still had to hold up the shield. The shouts in the hall grew ever more unified, and no one noticed that he could no longer see the steps ahead. He edged forward another step, and the man was still waiting for my nod, as though, so long as the drums were loud enough, the loosened cord would tie itself again.",
 "a": "“Stop the drums. Tie it again.”",
 "b": "“Lead him aside. The procession goes on.”",
 "c": "“Make way. I will watch the path for him.”",
 "ga": "“Stop the drums. Tie it again.”",
 "gb": "“Lead him aside. The procession goes on.”",
 "c.success": "Prowess check succeeded: I guided the Fangxiang safely down the steps, and the procession never broke stride",
 "c.failure": "Prowess check failed: I nearly lost my own footing at the steps",
},
"3003": {
 "t": "Bearskin and Tears",
 "desc": "The twelve beasts had barely sprung from behind the curtain when a shriek rang out beside me. A child buried his face in his elder's robes, still peeking out through a gap in the sleeve; the Fangxiang turned his head, and the child wailed even louder.\\n\\nThe elder hurried to beg my pardon. “At home he is never this timid.” He tried to carry the child away, but the boy clung to the edge of the mat and would not move, as if even leaving might drop him among those furred horns.\\n\\nI held back a laugh, while the Fangxiang slowly lowered his raised shield. The drummer, unsure whether to go on, struck twice and stopped. Everyone waited to see how I would deal with this small spectator. It seemed tonight's dread majesty, meant to frighten off the plague demons, had first proven itself upon my guest.",
 "desc_generic": "The twelve beasts had barely sprung from behind the curtain when a shriek rang out along the gallery. A watching child buried his face in the robes of whoever minded him, still peeking out through a gap in the sleeve; the Fangxiang turned his head, and the child wailed even louder.\\n\\nThe elder minding the child hurried to beg my pardon. “At home he is never this timid.” He tried to carry the child away, but the boy clung to a pillar and would not move, as if even leaving might drop him among those furred horns.\\n\\nI held back a laugh, while the Fangxiang slowly lowered his raised shield. The drummer, unsure whether to go on, struck twice and stopped. Everyone waited to see how I would deal with this small spectator. It seemed tonight's dread majesty, meant to frighten off the plague demons, had first been put to the test beneath the gallery eaves.",
 "a": "“Take him somewhere quiet, and give him something warm to eat.”",
 "b": "“Do not stop. Let him see plainly that this is only a rite.”",
 "c": "“Look, even We walk more clumsily than he does!”",
 "ga": "“Take him somewhere quiet, and give him something warm to eat.”",
 "gb": "“Do not stop. Let him see plainly that this is only a rite.”",
 "gc": "“Look, even We walk more clumsily than he does!”",
},
"3004": {
 "t": "The Snagged Sleeve",
 "desc": "A beast's horn swept past one of the guests and caught his sleeve, lifting it high. He rose too quickly; his mat overturned, and half the hall saw him chase two steps after it, clutching at his cuff.\\n\\nThe laughter had barely begun when he wheeled round on me. “Your Majesty, is this the rite your servant was invited to watch?”\\n\\nThe beast-dancer had already dropped to his knees, the furred horns of his costume still trembling from side to side. The Fangxiang stood before the procession to shield it and said nothing; only the drummer, at a loss, clutched his drumsticks to his chest. I could see the sleeve had merely split along a seam, yet the injured party had plainly not come only to ask for a needle and thread. He was still standing there, waiting for me to tell everyone just what had been worth laughing at.",
 "a": "“Give him a new robe. The ceremony continues.”",
 "b": "“Clear the walkway. You are blocking the procession.”",
 "c": "“Have you laughed enough? Can a single robe steal away all your attention?”",
},
"3005": {
 "t": "Shield and Dagger-Axe in Unison",
 "desc": "The clash of shields suddenly fell into perfect step. Outside the gallery, the armored soldiers stamped in time with the drums, and even the twelve beasts slowed to match their pace. The officer in command bowed to me, though his eyes never left the column of men.\\n\\n“If we let them deploy in formation, guests from every quarter will remember tonight.”\\n\\nThe Fangxiang held his dagger-axe half raised, able neither to draw back nor to press on. Several guests had already left their places and were craning their necks to watch the soldiers wheel. I did not dislike this show of might; only, the crowd gathered to drive out the plague demons now seemed more afraid of the blades of living men. The officer awaited my word, plainly ready with his next command.",
 "a": "“The formation comes after the rite. For now, let the Fangxiang lead.”",
 "b": "“Let our guests see our battle array.”",
 "c": "“The array shall unfold at Our command.”",
 "c.success": "Martial check succeeded: the array unfolds at my command, and guests from every quarter hold their breath",
 "c.failure": "Martial check failed: the commands fall out of step with the drums, and the ranks dissolve into disorder",
},
"4001": {
 "t": "Who Takes the Torch",
 "desc": "The torch had reached the palace gate, yet it still had not been passed out. The officer inside the gate gripped its handle, the officer outside held out his hand; both bowed to me, and neither would yield half a step.\\n\\n“Your servant was ordered to escort it this far.”\\n\\n“Once it reaches here, it is your servant who should take it.”\\n\\nThe two statements did not truly conflict, yet the torch remained caught between them. Sparks dropped onto the threshold, and the procession behind the Fangxiang pressed ever closer. I heard someone stifle a laugh and quickly cover it with a cough. If the plague demons truly were following at our backs, they were probably waiting patiently by now, to see how long these two would quarrel before clearing them a road out of the palace.",
 "desc_generic": "The torch had reached the palace gate, yet it still had not been passed out. The leader inside the gate gripped its handle, the leader outside held out his hand; both bowed to me, and neither would yield half a step.\\n\\n“Your servant was ordered to escort it this far.”\\n\\n“Once it reaches here, it is your servant who should take it.”\\n\\nThe two statements did not truly conflict, yet the torch remained caught between them. Sparks dropped onto the threshold, and the procession behind the Fangxiang pressed ever closer. I heard someone stifle a laugh and quickly cover it with a cough. If the plague demons truly were following at our backs, they were probably waiting patiently by now, to see how long these two would quarrel before clearing them a road out of the palace.",
 "a": "“Hand it over as originally assigned.”",
 "b": "“The two of you will escort it together to the next station.”",
 "c": "“Let go. We shall pass it across for you.”",
 "ga": "“Hand it over as originally assigned.”",
 "gc": "“Let go. We shall pass it across for you.”",
},
"4002": {
 "t": "Fire in the Wind",
 "desc": "A gust swept through the gateway, and the torches in the front rank bowed down almost as one. The reek of pitch struck my face; the torchbearers turned on instinct to shield their flames, and the whole procession came to a halt.\\n\\nThe escorting officer held up an empty oil jar for me to see. “The spare oil is at the rear. If we turn back to fetch it, I fear people will say that what we sent out has followed us home.”\\n\\nThe Fangxiang gazed out beyond the gate, neither agreeing nor objecting. A second torch finally went out, leaving only red embers winking in the dark. I could hear the shouts behind me thinning; with every moment we waited, people watched those flames more intently, as if the success of the whole night were pinched between the fingers of the wind.",
 "desc_generic": "A gust swept through the gateway, and the torches in the front rank bowed down almost as one. The reek of pitch struck my face; the torchbearers turned on instinct to shield their flames, and the whole procession came to a halt.\\n\\nThe leader of the escort held up an empty oil jar for me to see. “The spare oil is at the rear. If we turn back to fetch it, I fear people will say that what we sent out has followed us home.”\\n\\nThe Fangxiang gazed out beyond the gate, neither agreeing nor objecting. A second torch finally went out, leaving only red embers winking in the dark. I could hear the shouts behind me thinning; with every moment we waited, people watched those flames more intently, as if the success of the whole night were pinched between the fingers of the wind.",
 "a": "“Bring the oil, and fill every torch to the brim.”",
 "b": "“Gather what fire remains. The procession moves on.”",
 "c": "“The wind will drop. It will not drive us back.”",
 "gb": "“Gather what fire remains. The procession moves on.”",
 "c.success": "The wind dropped, and the flames stood tall once more",
 "c.failure": "The wind did not drop, and two more torches died in the gateway",
},
"4003": {
 "t": "The Gate Is Not Yet Open",
 "desc": "The bar of the gate rattled once, then dropped back into place. The gate warden knelt before me, explaining that the guards had heard the clamor and seen the masks, but had received no order permitting passage.\\n\\nThe escort officer retorted at once. “The Son of Heaven is right here. What further order do you need?”\\n\\nThe warden did not raise his head. “It is precisely because the Son of Heaven is here that your servant dares not let a crowd of faceless people pass in and out as they please.”\\n\\nThe firelight glistened on the sweat at the back of his neck. Those inside the gate kept urging him on; those outside could not hear what we were arguing over. I understood his caution, and I could also see that the escort officer had lost his patience. Each claimed to be guarding me, and this gate, meant to send the plague demons out, would not now let even our own procession through.",
 "desc_generic": "The bar of the gate rattled once, then dropped back into place. The gate sergeant knelt before me, explaining that the guards had heard the clamor and seen the masks, but had received no order permitting passage.\\n\\nThe leader of the escort retorted at once. “The Son of Heaven is right here. What further order do you need?”\\n\\nThe gate sergeant did not raise his head. “It is precisely because the Son of Heaven is here that your servant dares not let a crowd of faceless people pass in and out as they please.”\\n\\nThe firelight glistened on the sweat at the back of his neck. Those inside the gate kept urging him on; those outside could not hear what we were arguing over. I understood his caution, and I could also see that the escort leader had lost his patience. Each claimed to be guarding me, and this gate, meant to send the plague demons out, would not now let even our own procession through.",
 "a": "“Pass the order as the rules require, then open the gate.”",
 "b": "“Open the gate now. The rest can wait.”",
 "c": "“Check every face before letting them through. I will wait here.”",
 "ga": "“Pass the order as the rules require, then open the gate.”",
 "gb": "“Open the gate now. The rest can wait.”",
 "gc": "“Check every face before letting them through. I will wait here.”",
},
"4004": {
 "t": "A Little Fire Left Behind",
 "desc": "The fire fell into the water with a short hiss. The last torchbearer was about to raise his arm when the guest beside me stopped him and prised from the torch handle a small piece of charcoal that still glowed red.\\n\\n“Take it home and keep it by the door,” he said. “It has already driven out the pestilence; surely it can guard the household too.”\\n\\nThe Fangxiang reached out at once. “What is to be sent away must go away entirely.”\\n\\nTheir two hands halted beside the same red glow. The water had already gone dark, and the distant drums were fading. I had thought this journey had at last reached its end; now I had to decide whether this last ember was a blessing worth cherishing, or a thing we had taken such pains to bring here and ought never to carry back.",
 "a": "“Throw it all into the water. Tonight ends here.”",
 "b": "“Let him take it. Do not quarrel over a scrap of charcoal.”",
 "c": "“Check every last ember. Do not let our eaves suffer in the plague demons' place.”",
 "b.tt": "The ember is carried home; not every last fire went into the water",
},
"4005": {
 "t": "A Plea Outside the Gate",
 "desc": "I had only just neared the palace gate when an old woman reached out from between the guards, almost touching the torch in front. The escort officer pushed her back at once, yet she would not lower her hand.\\n\\n“Please, pass down that lane. The people at home have been burning with fever for days.”\\n\\nThe physician at my side gave a slight shake of the head, not in refusal of her, but as he looked at the fires and the press of people. If we changed our route on a whim, the whole procession behind us would follow; if we simply left, the old woman might keep crying out here until even the last drumbeat was lost to her. At last she made out my robes and cap, and her voice grew softer instead. She only repeated the name of that lane, over and over, as if once I had remembered it, I would never forget it again.",
 "a": "“Send medicine and food, and have the physician look in on them.”",
 "b": "“The procession cannot change its route. Give the address to the officials responsible.”",
 "c": "“First arrange for people to care for them, then report back to Us.”",
 "a.tt": "Medicine, food and a physician's visit; no illness is removed outright",
 "c.tt": "The care is given in good faith, with no promise of a cure",
},
}

def zh_text(n, src):
    e = data[P + n]
    k = src[0]
    if k == "t": return e["title"]
    if k == "body": return e["body"]
    if k == "gbody": return e["generic_variant"]["body"]
    if k == "opt": return e["options"][src[1]]["label"]
    if k == "gopt": return e["generic_variant"]["options"][src[1]]["label"]
    if k == "zh": return src[1]
    raise ValueError(src)

def esc(s):
    return s.replace("\r", "").replace("\n", "\\n")

# 校验：合并的选项两版标签确实相同
for n, lay in layout.items():
    e = data[P + n]
    gv = e.get("generic_variant")
    if gv:
        for i, (o, go) in enumerate(zip(e["options"], gv["options"])):
            assert o["label"] == go["label"], (n, i)

zh_lines, en_lines = ["l_simp_chinese:"], ["l_english:"]
for n, lay in layout.items():
    zh_lines.append(f" # {n}")
    en_lines.append(f" # {n}")
    for key, src in lay.items():
        z = esc(zh_text(n, src))
        t = en[n][key]
        for s in (z, t):
            for bad in ['"', '$', '[', ']', '#', '§']:
                if bad in s:
                    sys.exit(f"bad char {bad!r} in {n}.{key}: {s[:40]}")
        zh_lines.append(f' {P}{n}.{key}:0 "{z}"')
        en_lines.append(f' {P}{n}.{key}:0 "{t}"')
    extra = set(en[n]) - set(lay)
    assert not extra, (n, extra)

open(MOD + r"\localization\simp_chinese\zz_hd_nuo_imperial_b_l_simp_chinese.yml", "w", encoding="utf-8-sig", newline="\n").write("\n".join(zh_lines) + "\n")
open(MOD + r"\localization\english\zz_hd_nuo_imperial_b_l_english.yml", "w", encoding="utf-8-sig", newline="\n").write("\n".join(en_lines) + "\n")
print("ok", len(zh_lines), len(en_lines))
