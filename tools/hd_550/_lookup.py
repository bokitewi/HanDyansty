# -*- coding: utf-8 -*-
"""调试用：按 ID 查人物生卒、家族、文化、父亲、所在文件。用法：python -X utf8 tools/hd_550/_lookup.py id1 id2 ..."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import ROOT, load_chars
ch = load_chars(ROOT + '/history/characters')
for a in sys.argv[1:]:
    c = ch.get(a)
    print(a, '->', None if not c else {k: c.get(k) for k in ('name', 'birth', 'death', 'dynasty', 'dynasty_house', 'culture', 'father', 'female', 'file')})
