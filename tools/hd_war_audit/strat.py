import re,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
exec(open('realms.py',encoding='utf-8').read().split("print('independent")[0])
st=t[t.index('\nstories={'):t.index('\ncombats={')]
own=re.findall(r'story_cycle=hd_strategic_ai_story\n\t\t\towner=(\d+)',st)
liv=t[c:d]
idx={m.group(1):m.start() for m in re.finditer(r'\n(\d+)=\{\n\tfirst_name',liv)}
keys=sorted(idx.values())
import bisect
def body(cid):
    s=idx[cid]; j=bisect.bisect_right(keys,s)
    e=keys[j] if j<len(keys) else len(liv)
    return liv[s:e]
rows=[]
for o in own:
    b=body(o)
    mode=re.search(r'flag=hd_strat_mode\n\t+data=\{\n\t+type=flag\n\t+flag="?(\w+)',b)
    cs=re.search(r'current_strength=(\d+)',b); s=re.search(r'\n\t\tstrength=(\d+)',b)
    wars=re.search(r'\n\t\twars=\{([^}]*)\}',b)
    stance=re.search(r'flag=hd_court_stance\n\t+data=\{\n\t+type=flag\n\t+flag="?(\w+)',b)
    gold=re.search(r'gold=\{\n\t+value=(-?[\d.]+)',b)
    rows.append((cnt.get(o,0),names.get(o,'?'),mode and mode.group(1),cs and int(cs.group(1)),s and int(s.group(1)),len(wars.group(1).split()) if wars else 0,stance and stance.group(1), gold and float(gold.group(1))))
rows.sort(reverse=True)
for r in rows: print(r)
print(collections.Counter(r[2] for r in rows))
