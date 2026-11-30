import re,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
exec(open('realms.py',encoding='utf-8').read().split("print('independent")[0])
w=t[t.index('\nwars={'):t.index('\nsieges={')]
st=t[t.index('\nstories={'):t.index('\ncombats={')]
own=set(re.findall(r'story_cycle=hd_strategic_ai_story\n\t\t\towner=(\d+)',st))
for m in re.finditer(r'casus_belli=\{\n\t+type=(\S+?)\t.*?\n\t+attacker=(\d+)\n\t+defender=(\d+)',w,re.S):
    pass
parts=re.split(r'\n\t\t\d+=\{\n\t\t\tattacker',w)[1:]
for p in parts:
    cb=re.search(r'type=(\S+?)\t',p).group(1); sd=re.search(r'start_date=(\S+)',p).group(1)
    a=re.search(r'\n\t+attacker=(\d+)',p); dd=re.search(r'\n\t+defender=(\d+)',p)
    a=a.group(1) if a else '?'; dd=dd.group(1) if dd else '?'
    ws=re.search(r'ticking_war_score=(-?[\d.]+)',p)
    print(sd, cb, names.get(a,a), cnt.get(a,0), '->', names.get(dd,dd), cnt.get(dd,0), 'STRAT' if a in own else '')
