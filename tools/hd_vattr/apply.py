# -*- coding: utf-8 -*-
import pickle, sys, os, re, shutil, collections
sys.stdout.reconfigure(encoding='utf-8')
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
BK = os.path.join(MOD, 'docs/人物属性对照原版/修改前备份')
EXCL = {'陆操', '谢敷', '裴澄', '裴虚己', '韦弘机'}
c = pickle.load(open('cands.pkl', 'rb'))
todo = [o for o in c if o['add'] and o['m']['full'] not in EXCL]
byfile = collections.defaultdict(list)
for o in todo: byfile[o['m']['file']].append(o)
os.makedirs(BK, exist_ok=True)
log = []
for f, os_ in byfile.items():
    p = os.path.join(MOD, 'history/characters', f)
    raw = open(p, 'rb').read()
    bom = raw.startswith(b'\xef\xbb\xbf')
    txt = raw.decode('utf-8-sig')
    crlf = '\r\n' in txt
    if not os.path.exists(os.path.join(BK, f)): shutil.copy2(p, os.path.join(BK, f))
    lines = txt.split('\n')
    for o in sorted(os_, key=lambda o: -o['m']['line']):
        i = o['m']['line'] - 1
        assert re.match(r'\s*' + re.escape(o['m']['id']) + r'\s*=', lines[i]), (f, o['m']['id'], lines[i])
        # 块内找插入点：historical_character 行 > name 行 > 首行
        depth = lines[i].count('{') - lines[i].count('}'); j = i; ins = None; nm = None
        while depth > 0:
            j += 1
            s = lines[j].split('#')[0]
            if depth == 1 and re.match(r'\s*trait\s*=\s*historical_character', s): ins = j
            if depth == 1 and re.match(r'\s*name\s*=', s) and nm is None: nm = j
            depth += s.count('{') - s.count('}')
        at = ins if ins is not None else (nm if nm is not None else i)
        ind = re.match(r'[ \t]*', lines[at]).group(0) if at != i else '\t'
        if not ind: ind = '\t'
        eol = '\r' if lines[at].endswith('\r') else ''
        new = [f'{ind}trait = {t} # 原版 {o["v"]["id"]}{eol}' for t in o['add']]
        lines[at+1:at+1] = new
        log.append((o['m']['id'], o['m']['full'], f, o['add']))
    out = '\n'.join(lines)
    open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + out.encode('utf-8'))
pickle.dump(todo, open('applied.pkl', 'wb'))
print('chars', len(log), 'files', len(byfile), 'traits', sum(len(x[3]) for x in log))
