# -*- coding: utf-8 -*-
# 去掉一生中途才得的伤病/事件特质（history 顶层特质出生即带）
import pickle, sys, os, re
sys.stdout.reconfigure(encoding='utf-8')
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
DROP = {'clouded_eyes','depressed_1','incapable','lunatic_1','maimed','wounded_1','kinslayer_3','incestuous','adulterer','witch','peasant_leader'}
todo = pickle.load(open('applied.pkl','rb'))
n = 0
for f in {o['m']['file'] for o in todo}:
    p = os.path.join(MOD, 'history/characters', f); raw = open(p,'rb').read(); bom = raw.startswith(b'\xef\xbb\xbf')
    L = raw.decode('utf-8-sig').split('\n')
    K = [l for l in L if not (re.match(r'\s*trait = (\S+) # 原版 ', l) and re.match(r'\s*trait = (\S+)', l).group(1) in DROP)]
    n += len(L) - len(K)
    if len(K) != len(L): open(p,'wb').write((b'\xef\xbb\xbf' if bom else b'') + '\n'.join(K).encode('utf-8'))
P = os.path.join(MOD, 'common/scripted_character_templates/zz_hd_hbirth_templates.txt')
B = open(os.path.join(MOD,'docs/人物属性对照原版/修改前备份/zz_hd_hbirth_templates.txt'), encoding='utf-8-sig').read()
raw = open(P,'rb').read(); bom = raw.startswith(b'\xef\xbb\xbf'); txt = raw.decode('utf-8-sig'); m2 = 0
for o in todo:
    cid = o['m']['id']; pat = r'^hd_hb_t_' + re.escape(cid) + r' = \{\r?\n(.*?)^\}'
    mm = re.search(pat, txt, re.M|re.S)
    if not mm: continue
    ob = re.search(pat, B, re.M|re.S); old = set(re.findall(r'^\ttrait = (\S+)', ob.group(1), re.M)) if ob else set()
    body = mm.group(1); nb = ''.join(l for l in body.splitlines(True) if not (re.match(r'\ttrait = (\S+)\s*$', l) and l.split()[2] in DROP and l.split()[2] not in old))
    if nb != body: m2 += body.count('\n') - nb.count('\n'); txt = txt[:mm.start(1)] + nb + txt[mm.end(1):]
open(P,'wb').write((b'\xef\xbb\xbf' if bom else b'') + txt.encode('utf-8'))
print('history removed', n, 'template removed', m2)
