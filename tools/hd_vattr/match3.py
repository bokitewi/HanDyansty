# -*- coding: utf-8 -*-
import pickle, collections, sys, re, csv
sys.stdout.reconfigure(encoding='utf-8')
res = pickle.load(open('matches.pkl', 'rb'))
FICF={'WJ_184_distributed_county_holders.txt','zz_hd_fictional_county_holders_184.txt','zz_hd_fictional_administrators_184.txt','zz_hd_184_nomad_county_holders.txt','zz_hd_fallback_county_holders_184.txt','zz_uuii_world_placeholder.txt','non_history_characters_180.txt'}
GEN = {'han','imperial','dyn','uuii','book','house','dynasty','hd','oe','female','male','the','of','jun','shi','zu','east','asian','korean','japanese','serbi'}
def toks(*keys):
    s = set()
    for k in keys:
        if not k: continue
        for t in re.split(r'[_\W]+', str(k).lower()):
            if t and not t.isdigit() and t not in GEN and not re.fullmatch(r'[0-9a-f]{4,}', t) and len(t) > 1: s.add(t)
    return s
from pypinyin import lazy_pinyin
out = []
for m, v, tier, d0 in res:
    if m['file'] in FICF: continue
    if not (v['traits'] or v['skills'] or v['dtraits']): continue
    sp = set(''.join(lazy_pinyin(x)) for x in [m['surname'], v['surname']])
    sp |= {''.join(lazy_pinyin(m['surname'][:1])), ''.join(lazy_pinyin(m['surname'][1:]))}
    mt = toks(m.get('dynasty_house'), m.get('dynasty')) - sp
    vt = toks(v['id'], v.get('dynasty'), v.get('dynasty_house')) - sp
    flags = []
    if tier == 'B': flags.append('生年差%d' % d0)
    if mt and vt and not (mt & vt): flags.append('郡望不同(%s/%s)' % ('/'.join(sorted(mt)), '/'.join(sorted(vt))))
    if m['death'] and v['death'] and abs(m['death'][0]-v['death'][0]) > 15: flags.append('卒年差%d' % abs(m['death'][0]-v['death'][0]))
    out.append(dict(m=m, v=v, flags=flags))
print(len(out), 'flagged', sum(1 for o in out if o['flags']))
for o in out:
    if o['flags']: m, v = o['m'], o['v']; print(m['id'], m['full'], m['birth'][0], '|', v['id'], v['birth'][0], ';'.join(o['flags']))
pickle.dump(out, open('cands.pkl', 'wb'))
