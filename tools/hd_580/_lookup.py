# -*- coding: utf-8 -*-
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import ROOT, load_chars, alive
ch = load_chars(ROOT + '/history/characters')
for cid in sys.argv[1:]:
    c = ch.get(cid)
    print(cid, 'MISSING' if not c else (c.get('name'), c.get('dynasty'), c.get('dynasty_house'), c.get('culture'), c.get('birth'), c.get('death'), 'alive580' if alive(ch, cid, (580, 6, 23)) else 'DEAD/NB', c['file']))
