# -*- coding: utf-8 -*-
import pickle, sys, os, re, shutil
sys.stdout.reconfigure(encoding='utf-8')
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
exec(open('plan.py', encoding='utf-8').read().split('st = collections.Counter()')[0])
gen = set()
for f in os.listdir(MOD+'/common/traits'):
    if f.endswith('.txt'):
        for k, body, ln, cm in parse_top(read(os.path.join(MOD,'common/traits',f))):
            if isinstance(body, list) and any(kk == 'genetic' and vv == 'yes' for kk, vv, _ in body): gen.add(k)
P = os.path.join(MOD, 'common/scripted_character_templates/zz_hd_hbirth_templates.txt')
BK = os.path.join(MOD, 'docs/人物属性对照原版/修改前备份/zz_hd_hbirth_templates.txt')
if not os.path.exists(BK): shutil.copy2(P, BK)
raw = open(P, 'rb').read(); bom = raw.startswith(b'\xef\xbb\xbf'); txt = raw.decode('utf-8-sig')
todo = pickle.load(open('applied.pkl', 'rb'))
n = 0; nt = 0; miss = 0
for o in todo:
    cid = o['m']['id']
    mm = re.search(r'^hd_hb_t_' + re.escape(cid) + r' = \{\r?\n(.*?)^\}', txt, re.M | re.S)
    if not mm: miss += 1; continue
    body = mm.group(1)
    have = re.findall(r'^\ttrait = (\S+)', body, re.M)
    infant = re.search(r'^\tage = 0\b', body, re.M) is not None
    fake_m = dict(traits=have)
    add, _ = plan(fake_m, o['v'])
    if infant: add = [t for t in add if t in gen]
    add = [t for t in add if t not in have]
    if not add: continue
    nb = body.rstrip('\r\n') + '\n' + ''.join(f'\ttrait = {t}\n' for t in add)
    allt = have + add
    if any(cat(t) == 'personality' for t in allt): nb = nb.replace('\trandom_traits = yes', '\trandom_traits = no')
    txt = txt[:mm.start(1)] + nb + txt[mm.end(1):]
    n += 1; nt += len(add)
open(P, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + txt.encode('utf-8'))
print('templates updated', n, 'traits', nt, 'no template', miss)
