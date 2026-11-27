# -*- coding: utf-8 -*-
import pickle, collections, sys
sys.stdout.reconfigure(encoding='utf-8')
D = pickle.load(open('chars.pkl', 'rb')); M, V = D['MODC'], D['VAN']
matches = pickle.load(open('matches.pkl', 'rb'))
mv = {v['id'] for m, v in matches}
withT = [v for v in V if v['traits'] or v['skills'] or v['dtraits']]
print('vanilla<=700 with traits', len(withT), 'matched', sum(1 for v in withT if v['id'] in mv))
un = [v for v in withT if v['id'] not in mv]
import random; random.seed(2)
for v in random.sample(un, 25): print(v['id'], v['file'], v['surname'], v['given'], v['birth'][0], v['traits'][:4])
for m, v in matches:
    if v['full'] in ('曹操', '刘备', '孙权', '诸葛亮', '司马懿'): print('M', m['id'], m['full'], m['traits'], '|', v['id'], v['traits'], v['skills'])
