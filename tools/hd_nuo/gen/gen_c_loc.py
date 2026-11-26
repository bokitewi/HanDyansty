import json, os, sys
MOD = r"E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty"
D = os.path.join(MOD, "tools", "hd_nuo", "data")
royal = {e["id"]: e for e in json.load(open(os.path.join(D, "royal_events.json"), encoding="utf-8"))}
local = {e["id"]: e for e in json.load(open(os.path.join(D, "local_events.json"), encoding="utf-8"))}

zh = []   # (key, text)
def add(k, t):
    zh.append((k, t))

def opts(prefix, lst, letters):
    for L, o in zip(letters, lst):
        add(f"{prefix}.{L}", o["label"])

for n in ["5001", "5002", "5003", "5005"]:
    e = royal[f"hd_nuo_imperial.{n}"]
    p = f"hd_nuo_imperial.{n}"
    add(f"{p}.t", e["title"])
    add(f"{p}.desc", e["body"])
    add(f"{p}.desc_generic", e["generic_variant"]["body"])
    add(f"{p}.desc_none", e["gift_mode_none_variant"]["body"])
    opts(p, e["options"], "abc")
    opts(p, e["generic_variant"]["options"], ["ga", "gb", "gc"])
    opts(p, e["gift_mode_none_variant"]["options"], ["na", "nb", "nc"])
e = royal["hd_nuo_imperial.5004"]; p = "hd_nuo_imperial.5004"
add(f"{p}.t", e["title"]); add(f"{p}.desc", e["body"]); add(f"{p}.desc_none", e["gift_mode_none_variant"]["body"])
opts(p, e["options"], "abc"); opts(p, e["gift_mode_none_variant"]["options"], ["na", "nb", "nc"])

for n in ["1001", "1002", "1003", "1004", "1005"]:
    e = local[f"hd_nuo_local.{n}"]; p = f"hd_nuo_local.{n}"
    add(f"{p}.t", e["title"]); add(f"{p}.desc", e["body"])
    opts(p, e["options"], "abcd")
    if n == "1004":
        hv = e["host_is_chant_leader_variant"]
        add(f"{p}.desc_hostlead", hv["body"])
        add(f"{p}.hc", hv["options"][2]["label"])

# 自写提示
add("hd_nuo_imp_c_bonus_tt", "辟邪物交付后，此人对你的好感+10")
add("hd_nuo_imperial.5004.a.tt", "其名下一件已预付的辟邪物改登记给这位患病的家人，辟邪结束时一并送去，不另付费；不能治病")
add("hd_nuo_imperial.5005.b.tt", "门侧桃梗不再加工；已经做完的工不退钱，基础赠礼方案不变")
add("hd_nuo_local.1003.b.tt", "富户承担此后的部分物料；你不会因此另得金币")
add("hd_nuo_local.1003.d.tt", "富户当众许下资助，但不会自动增加金币或形成牵制")

en = {
# ---------------- 5001
"hd_nuo_imperial.5001.t": "The End of the Register",
"hd_nuo_imperial.5001.desc": "The chosen warding gifts are laid out on the mat one by one, and the gift officer, reaching the end of the register, closes the book. Yet I see someone still standing under the eaves: the attendant who spent the night running messages and clearing the road for the procession.\\n\\nHe bows to me and says he awaits a last errand, but his eyes slide quickly across the row of ritual objects. The gift officer says softly, ‘The register follows rank. He was never in it.’\\n\\nThat is true enough. Of the lords receiving gifts before the mat, some only moved their lips tonight, and some barely did even that; yet every one of them outranks him. I set back down the warding gift I had already lifted, letting it knock lightly against the tray beside it, and the attendant at once lowers his eyes.",
"hd_nuo_imperial.5001.desc_generic": "The attendant handing out the gifts closes the register and glances once more toward the eaves. A few of the men who carried loads and ran messages are still standing there, waiting to gather up the scattered drums and shields.\\n\\n‘There is nothing for them,’ the attendant explains under his breath. ‘The register only ever listed the officials attending the rite.’\\n\\nI recognise one pair of soot-stained hands: a moment ago they were splicing fire onto a broken torch. Seeing me look, the man tucks them into his sleeves at once and asks whether anything else needs carrying. The warding gifts on the mat are still in perfect order, and the register has not a single name out of place; yet the people who truly ran back and forth tonight seem to have been left with nothing but ash on their sleeves. I open the register again; the pages rustle, and the men under the eaves all raise their heads together.",
"hd_nuo_imperial.5001.desc_none": "I have already said there will be no general bestowal of ritual gifts tonight, so the attendant puts the register away and calls instead upon the few men waiting to carry things. Someone under the eaves asks whether their work is done, his voice low, as if afraid of troubling me.\\n\\nI see a pair of soot-stained hands: a moment ago they were splicing fire onto a broken torch. The man who asked hides his hands back in his sleeves and says that if there is anything else, he can carry that off too.\\n\\nNot to bestow peach staves and reed halberds is a decision I have already made; but it does not change the fact that these men worked hard tonight. The steward asks quietly whether a separate wage should be paid. I look at the register, already closed; the men under the eaves still stand straight, waiting only for a word that will let them go.",
"hd_nuo_imperial.5001.a": "‘Add his name. One peach staff for him.’",
"hd_nuo_imperial.5001.b": "‘Bestow as the register reads, and note down his service.’",
"hd_nuo_imperial.5001.c": "‘Service belongs in the register too. Read it out for all to hear.’",
"hd_nuo_imperial.5001.ga": "‘Pay them a wage besides. Tonight was hard work.’",
"hd_nuo_imperial.5001.gb": "‘Note down their service, then go and rest.’",
"hd_nuo_imperial.5001.gc": "‘Read the service in the register out to everyone.’",
"hd_nuo_imperial.5001.na": "‘Pay them a wage besides. Tonight was hard work.’",
"hd_nuo_imperial.5001.nb": "‘Note down their service, then go and rest.’",
"hd_nuo_imperial.5001.nc": "‘Read the service in the register out to everyone.’",
# ---------------- 5002
"hd_nuo_imperial.5002.t": "Plain Warding Gifts",
"hd_nuo_imperial.5002.desc": "As the guest nears the mat, he first looks over the chosen warding gift, then runs a careful eye along its edge, bare of any gold. He does not reach for it at once; he seems instead to be waiting for the gift officer to bring out the piece truly meant for him.\\n\\n‘A gift from Your Majesty’s own hand is surely something different,’ he says, letting the last words fall very lightly.\\n\\nUnnerved by his gaze, the gift officer murmurs to me that there is still time to add some ornament to a few of the ritual objects. The guest overhears, and puts on a look of perfectly measured modesty. I pick one up, and my fingertip meets an edge not yet sanded smooth. It was made to ward off evil; now, it seems, it must first prove itself worthy of the hand that will hold it.",
"hd_nuo_imperial.5002.desc_generic": "The attendant in charge of the offerings picks up one of the chosen warding gifts, then sets it back on the mat. He tries it in several positions, and at last asks me, ‘Shall it be presented just like this?’\\n\\nI motion for him to go on, and only then does he point to the rough edge and run his hand over the undecorated surface. ‘With a little ornament, it would look like something fit for the throne.’\\n\\nBehind the curtain the craftsmen have stopped work, plainly waiting on the same answer. I bring the ritual object closer and can see the marks where the craftsman has only just finished it. Tonight we have spent so many drums, so much fire and clamour, and yet in the end it is this small plainness before them that unsettles them. The attendant straightens the edge of the mat once more, as though, set square enough, it might spare me an answer.",
"hd_nuo_imperial.5002.desc_none": "The reed bundles used to guard the doorways are being packed onto the implement racks, but the steward holds one back and will not move. He shows me the reed joints, their edges still rough.\\n\\n‘Even if it only stays within the palace, it ought to be properly finished.’\\n\\nHearing this, the craftsmen behind the curtain take up again the tools they had just put down. I have already done without the general bestowal, but the warding arrangements beside the gates still have to be tidied, and everyone has their own expectations of them. They seem to feel that whatever comes from here, wood may not look like wood, nor reed like reed. I reach out and touch the rough edge, and it does prick; as for whether it lacks sanding or gold and silver, the steward is plainly glad to think several steps ahead on my behalf.",
"hd_nuo_imperial.5002.a": "‘Add some ornament, to his satisfaction.’",
"hd_nuo_imperial.5002.b": "‘This is what We bestow upon you.’",
"hd_nuo_imperial.5002.c": "‘Peach has its use, and reed has its use. The gold stays in the treasury.’",
"hd_nuo_imperial.5002.ga": "‘Add some ornament, but nothing lavish.’",
"hd_nuo_imperial.5002.gb": "‘Put them away as they are. No more work is needed.’",
"hd_nuo_imperial.5002.gc": "‘Peach has its use, and reed has its use.’",
"hd_nuo_imperial.5002.na": "‘Smooth the edges that prick the hand. That is enough.’",
"hd_nuo_imperial.5002.nb": "‘Put them away as they are. No more work tonight.’",
"hd_nuo_imperial.5002.nc": "‘So long as it does its duty, what is wrong with plainness?’",
# ---------------- 5003
"hd_nuo_imperial.5003.t": "Old Grudges, New Gifts",
"hd_nuo_imperial.5003.desc": "When the gift officer reads out his name, the hall falls suddenly quiet. He comes before me and bows with perfect correctness, yet does not reach out his hand.\\n\\n‘I thank Your Majesty for this generous gift.’\\n\\nEven with the words spoken, he keeps his eyes on the warding gift, as if some reproach understood only by the two of us were hidden in it. Of course I remember what lies between us. He remembers too, and has chosen just such a moment to make sure I see it.\\n\\nSomeone behind me touches my sleeve, reminding me that others are waiting. If I push the gift forward just a little, he must take it, or let the whole hall see him refuse. But if I am willing to speak first, perhaps this newly made ritual object need not carry our resentment for quite so long.",
"hd_nuo_imperial.5003.desc_generic": "Two attendants clearing away the ritual objects stop beside the mat, and neither will take the bundle of implements the other holds out. The older one draws his hands back into his sleeves; the younger sets the things on the ground, his voice hard.\\n\\n‘The wages docked last year. Surely today they ought to be answered for.’\\n\\n‘And all the work you skipped, who made it up for you?’\\n\\nWhen I come near, both fall silent. Each says nothing else is the matter, yet neither bends to pick up the things on the ground. Tonight we have sent so many unseen ills out of the gate, yet this old account still lies across the path between two men. I look at the scattered things, unwilling to let them use my ritual objects to set the next obstacle in the way of their grudge.",
"hd_nuo_imperial.5003.desc_none": "I have already had the used ritual objects put away, yet two attendants still stand stiffly beside the mat. One holds out a bundle of implements to be packed; the other will not take it, and it drops to the ground between them.\\n\\n‘So last year’s unpaid wages are to be packed away like this too?’\\n\\n‘And the duties you owe, do you remember those so clearly?’\\n\\nWhen I come near, both fall silent and say they were only discussing how to carry things. Yet they stare at each other, and neither will be first to look away. There is no general bestowal tonight; no one can slip by on the strength of a gift, and this old account now lies plainly at my feet. Looking at the scattered things, it strikes me that the plague demons may not be the hardest thing to send away tonight.",
"hd_nuo_imperial.5003.a": "‘Tonight we share alike in the blessing of the warding. The old matters can wait.’",
"hd_nuo_imperial.5003.b": "‘You have given thanks. Now take it.’",
"hd_nuo_imperial.5003.c": "‘May your household, too, have a year of peace.’",
"hd_nuo_imperial.5003.ga": "‘The old account will be looked into separately. First put these away.’",
"hd_nuo_imperial.5003.gb": "‘One of you takes each side. Stop blocking the way.’",
"hd_nuo_imperial.5003.gc": "‘Both of you, step back. Tonight we finish this first.’",
"hd_nuo_imperial.5003.na": "‘The old account will be looked into separately. First put these away.’",
"hd_nuo_imperial.5003.nb": "‘One of you takes each side. Stop blocking the way.’",
"hd_nuo_imperial.5003.nc": "‘Both of you, step back. Tonight we finish this first.’",
# ---------------- 5004
"hd_nuo_imperial.5004.t": "Receiving for the Family",
"hd_nuo_imperial.5004.desc": "The official looks at the warding gifts on the mat and suddenly breaks from the order of bows. He steps forward, then stops, as if afraid of giving offence.\\n\\n‘Your servant would beg one for someone at home,’ he says, and only then adds the proper form of address, his voice far lower than before. ‘If only one can be given, let mine go to them.’\\n\\nI knew someone in his household was ill, but had never asked about it so closely. The gift officer, about to hand over the next piece, is left with his hand hanging in the air. The guests nearby quietly look away, leaving the request a little dignity. A ritual object cannot promise next year’s health on my behalf, and the man before me is plainly not asking so much of me; he only wants to bring home something that can be set beside a sickbed.",
"hd_nuo_imperial.5004.desc_none": "The official stands before me a long while, opening his mouth several times, glancing again and again at the warding objects already put away.\\n\\n‘Your servant knows there is no general bestowal tonight,’ he says at last. ‘Only, someone at home is sick, and I would beg one to take back and set beside the bed.’\\n\\nHe speaks his relative’s name very softly, as if afraid others might think he were using an invalid to beg a reward for himself. The steward standing by makes no move to open the implement racks again. I know this is not something a ritual object can promise, and I know the man before me is not pressing me to promise a recovery. But if I make an exception, I must make clear why this one is given; and if I do not, he will still bow and withdraw, only tomorrow, going home, he will have one thing fewer to bring to the sickbed.",
"hd_nuo_imperial.5004.a": "‘Give your own gift to them.’",
"hd_nuo_imperial.5004.b": "‘The gift remains yours. I will pay for the care.’",
"hd_nuo_imperial.5004.c": "‘You both ought to have one.’",
"hd_nuo_imperial.5004.na": "‘Only a peach staff for them. May your household find peace.’",
"hd_nuo_imperial.5004.nb": "‘We will remember this request, but tonight there will be no exception.’",
"hd_nuo_imperial.5004.nc": "‘You and your kin shall each have one, and take some money for their care.’",
# ---------------- 5005
"hd_nuo_imperial.5005.t": "Blood on the Shavings",
"hd_nuo_imperial.5005.desc": "Passing by the gate, I see wood shavings still lying at the feet of the newly raised peach-wood figures. The offerings officer hurries over to set one straight, and his cuff brushes across a dark red streak. Following my gaze, he at once explains that a craftsman cut his hand while whittling.\\n\\n‘These are the peach-wood guardians for the gate. He was afraid of holding up the finishing, so he bound the wound and carried on.’\\n\\nFrom behind the curtain comes a single slow scrape, then silence. Earlier someone complained that the wooden figures by the gate were not smooth enough and ordered them sanded again; by now the roughest places have all been smoothed, but the craftsman’s hand may no longer hold the knife steady. They will stay here to guard the palace gate, and serve a different purpose from the ritual objects bestowed upon the officials. The offerings officer waits for me to move on, so that he can go back and hurry the last of the work to its end.",
"hd_nuo_imperial.5005.desc_generic": "Passing by the gate, I see wood shavings still lying at the feet of the newly raised peach-wood figures. The steward hurries over to set one straight, and his cuff brushes across a dark red streak. Following my gaze, he at once explains that a craftsman cut his hand while whittling.\\n\\n‘These are the peach-wood guardians for the gate. He was afraid of holding up the finishing, so he bound the wound and carried on.’\\n\\nFrom behind the curtain comes a single slow scrape, then silence. Earlier someone complained that the wooden figures by the gate were not smooth enough and ordered them sanded again; by now the roughest places have all been smoothed, but the craftsman’s hand may no longer hold the knife steady. They will stay here to guard the palace gate, and serve a different purpose from the ritual objects bestowed upon the officials. The steward waits for me to move on, so that he can go back and hurry the last of the work to its end.",
"hd_nuo_imperial.5005.desc_none": "I have already ordered that no general bestowal be prepared, yet a slow scraping still comes from beside the gate. A craftsman hands out an unfinished peach-wood figure; his fingers are wrapped in cloth, and a spot of red has already seeped through at its edge.\\n\\nThe steward hastens to explain: ‘These are the peach-wood guardians set at the gate to ward off evil. A few rough spots were left, and he was afraid of holding up the finishing.’\\n\\nSo, gifts or no gifts, the wooden figures before the palace gate must still be properly set in place. I reach out to take it, but the steward gets there first and holds it for me, as if afraid that speck of blood might touch my sleeve. Sparing tonight’s bestowal has not made these people’s work stop of its own accord. Watching the shavings grow ever finer, it strikes me that if I say nothing more, they will likely go on whittling and sanding until every figure looks as though it had never passed through a pair of hands that could be hurt.",
"hd_nuo_imperial.5005.a": "‘Let him rest. Someone else can take over the rest.’",
"hd_nuo_imperial.5005.b": "‘No more sanding. What is finished is enough.’",
"hd_nuo_imperial.5005.c": "‘Pay them tonight’s extra wages, and a reward besides.’",
"hd_nuo_imperial.5005.ga": "‘Let him rest. Someone else can take over the rest.’",
"hd_nuo_imperial.5005.gb": "‘No more sanding. What is finished is enough.’",
"hd_nuo_imperial.5005.gc": "‘Pay them tonight’s extra wages, and a reward besides.’",
"hd_nuo_imperial.5005.na": "‘Let him rest. Someone else can take over the rest.’",
"hd_nuo_imperial.5005.nb": "‘No more sanding. What is finished is enough.’",
"hd_nuo_imperial.5005.nc": "‘Pay them tonight’s extra wages, and a reward besides.’",
# ---------------- local 1001
"hd_nuo_local.1001.t": "A Patch on the Drumskin",
"hd_nuo_local.1001.desc": "Several drumbeats ring out one after another across the courtyard, but the last comes out like a cough. I follow the sound and find the old drummer pressing his hand flat on the drumhead; a fresh split is showing from beneath an old patch.\\n\\n‘This is the very drum my father played.’ He turns it toward himself and will not let the young man take it. ‘Stretch a new skin over it, and its voice will no longer be this voice.’ The young drummer brings out the sticks he has ready: ‘If the sound can’t reach the end of the street, how are the people at the end of the street to answer it?’\\n\\nBoth stop and wait for me to speak. I reach out and press the slack drumhead, and at once the owners of the drums nearby hold theirs a little tighter. It seems that today I am dealing with more than a torn skin.",
"hd_nuo_local.1001.a": "Replace the drumskin, and let him keep the old one.",
"hd_nuo_local.1001.b": "Let the young man lead the beat; this drum can follow behind.",
"hd_nuo_local.1001.c": "No more arguing. Set the drums down, and I will tune them with you one by one.",
# 1002
"hd_nuo_local.1002.t": "A Cartload of Wet Reeds",
"hd_nuo_local.1002.desc": "The clerk pulls a bundle of reeds from the cart and flings it down; at once a ring of water spreads across the stone. ‘Pass the fire with this, and it will be out before the plague demons are even out the door.’\\n\\nThe old man who drove the cart bends to pick it up, his fingers so numb with cold they barely obey him. He says his household has already sent one load of dry reeds, and this cartload was cut overnight. The clerk points to the register instead, saying the amount his household owes has not yet been made up.\\n\\nI push aside the reed bundles on the cart and find, pressed beneath them, a receipt bearing a seal. Seeing where my eyes have gone, the old man hurries to pull out the corner of the paper: ‘What they took before, they said only counted for half.’ The clerk’s hand still rests on the register, but in the courtyard the sounds of carrying slowly die away.",
"hd_nuo_local.1002.a": "Get the torches ready today; the rest of the account can be checked later.",
"hd_nuo_local.1002.b": "Deliver in full, as the register says. You cannot hold everyone up.",
"hd_nuo_local.1002.c": "The receipt is right here. First, let us get this account straight.",
# 1003
"hd_nuo_local.1003.t": "Whose Door Comes First",
"hd_nuo_local.1003.desc": "A sketch of the streets is spread before me, and the spokesman of the wealthy households has already marked the first stop for me. He taps his own gate with a fingernail: ‘Lamp oil, food for the drummers, my house will gladly provide it all. Only, everyone ought to know who provided it.’\\n\\nThe village elder draws the map a little toward himself. In another lane several households have fallen sick one after another, and he promised them the drum troupe would come to them first. The wealthy man gives a soft laugh: ‘And what can those households still put in?’\\n\\nThe elder makes no reply; he only presses his palm down on the map. Their two hands are very close, and neither will be first to pull away. If I set my brush down somewhere else now, I will have to explain to one of them why what was said before no longer counts.",
"hd_nuo_local.1003.a": "Keep to the set route through the streets, and add no stop for anyone.",
"hd_nuo_local.1003.b": "Since you are willing to pay, we will start from your house.",
"hd_nuo_local.1003.c": "The sick households first. If you will contribute, I will record it before everyone.",
"hd_nuo_local.1003.d": "We start from your house, but you must pledge this contribution in public.",
# 1004
"hd_nuo_local.1004.t": "Four New Eyes",
"hd_nuo_local.1004.desc": "The craftsman lifts off the cover cloth, and four bright eyes gaze at me all at once. The newly made mask has gained a ring of fine patterning round its edge, and even its wooden teeth have been ground remarkably even.\\n\\nThe Fangxiang does not reach for it. He sets the old mask beside it and points to the knots inside, darkened with sweat: ‘With this one I can turn my head. The new one, let him wear it and walk three steps first.’ The smile on the craftsman’s face stiffens, but he still insists that only the new mask is worthy of my procession.\\n\\nI lift the new mask; it is indeed heavy. Several people waiting outside the door for the fitting crane their necks, waiting for my praise; the Fangxiang has already set a shield down at his feet to free both hands, plainly meaning to try it just as he said.",
"hd_nuo_local.1004.desc_hostlead": "The craftsman lifts off the cover cloth, and four bright eyes gaze at me all at once. The newly made mask has gained a ring of fine patterning round its edge, and even its wooden teeth have been ground remarkably even.\\n\\nThe Fangxiang does not reach for it. He sets the old mask beside it and points to the knots inside, darkened with sweat: ‘With this one I can turn my head. The new one, let him wear it and walk three steps first.’ The smile on the craftsman’s face stiffens, but he still insists that only the new mask is worthy of my procession.\\n\\nI lift the new mask; it is indeed heavy. Several people waiting outside the door for the fitting crane their necks, waiting for my praise; the Fangxiang has already set a shield down at his feet to free both hands, plainly meaning to try it just as he said.",
"hd_nuo_local.1004.a": "Use the old one. Today what we need is steadiness.",
"hd_nuo_local.1004.b": "Make the new mask lighter, then bring it back.",
"hd_nuo_local.1004.c": "I will try it on. If even I cannot lift my head, you will alter it.",
"hd_nuo_local.1004.hc": "I will try it on. If even I cannot lift my head, you will alter it.",
# 1005
"hd_nuo_local.1005.t": "Empty Hands",
"hd_nuo_local.1005.desc": "A line has formed before the long food table, and at first I took them all for helpers. Only when I come closer do I see that the first few carry bags of rice, while those behind keep their hands hidden in their sleeves.\\n\\nThe village elder explains under his breath that every year each household brings a little food, kept for the drummers and for those who travel by night. ‘But this year some are saying that whoever comes empty-handed should not follow the procession.’ No sooner has he spoken than a woman at the table pushes back half a bowl of rice: ‘This little, who is it going to feed?’\\n\\nThe one whose rice was refused hangs his head, but does not leave. I look at the two baskets already full; the woman looks at them too, but first claps the lids shut. The drum troupe has not even set out, and already a line has been drawn between neighbours.",
"hd_nuo_local.1005.a": "Give what you have; I will make up the rest.",
"hd_nuo_local.1005.b": "Those who brought no food can help carry the drums and ready the fires.",
"hd_nuo_local.1005.c": "Take off the lids. No one follows the procession hungry tonight.",
# tooltips
"hd_nuo_imp_c_bonus_tt": "Once the warding gift is delivered, this person's opinion of you rises by 10",
"hd_nuo_imperial.5004.a.tt": "One warding gift already prepaid in the official's name is re-entered under this sick relative and sent to them when the Warding ends, at no further cost. It cures nothing.",
"hd_nuo_imperial.5005.b.tt": "The peach-wood figures by the gate receive no further work; work already done is not refunded, and the gift plan stays as it is",
"hd_nuo_local.1003.b.tt": "The wealthy households bear part of the later material costs; you gain no gold from this",
"hd_nuo_local.1003.d.tt": "The wealthy households pledge their support in public, but this brings no gold or leverage by itself",
}

def esc(t):
    return t.replace("\r", "").replace("\n", "\\n")

bad = set('"$[]#§')
errs = []
for k, t in zh:
    t2 = esc(t)
    for c in bad:
        if c in t2: errs.append(("zh", k, c))
for k, t in en.items():
    for c in bad:
        if c in t: errs.append(("en", k, c))
zk = [k for k, _ in zh]
if len(set(zk)) != len(zk): errs.append(("dup zh",))
missing_en = [k for k in zk if k not in en]
extra_en = [k for k in en if k not in zk]
print("errs", errs); print("missing_en", missing_en); print("extra_en", extra_en)
if errs or missing_en or extra_en:
    sys.exit(1)

with open(os.path.join(MOD, "localization", "simp_chinese", "zz_hd_nuo_c_l_simp_chinese.yml"), "w", encoding="utf-8-sig", newline="\n") as f:
    f.write("l_simp_chinese:\n")
    f.write(" # 2026-11-25 大傩辟邪 5001–5005、傩仪准备 1001–1005（原文照抄 tools/hd_nuo/data）\n")
    for k, t in zh:
        f.write(f' {k}:0 "{esc(t)}"\n')
with open(os.path.join(MOD, "localization", "english", "zz_hd_nuo_c_l_english.yml"), "w", encoding="utf-8-sig", newline="\n") as f:
    f.write("l_english:\n")
    f.write(" # 2026-11-25 Great Exorcism Warding 5001-5005, local Nuo rite Preparation 1001-1005\n")
    for k, _ in zh:
        f.write(f' {k}:0 "{en[k]}"\n')
print("written", len(zh))
