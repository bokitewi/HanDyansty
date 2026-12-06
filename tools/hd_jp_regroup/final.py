import re,glob,os,sys
sys.path.insert(0,'.')
from lt import *
from collections import Counter
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
titles=set(); provs=Counter()
for f in glob.glob(MOD+'common/landed_titles/*.txt'):
    for n in walk(parse(open(f,encoding='utf-8-sig',errors='replace').read())):
        if re.match(r'^[hekdcb]_',n.key): titles.add(n.key)
        if n.province: provs[int(n.province)]+=1
        if n.key.startswith('c_') and not any(k.key.startswith('b_') for k in n.kids): print('EMPTY county',n.key)
print('dup provinces',[p for p,c in provs.items() if c>1][:5])
R=parse(open(MOD+'common/landed_titles/00_e_uuii_fusang.txt',encoding='utf-8-sig').read())
jkeys={n.key for n in walk(R)}
RET=['d_dadao','d_zhongbu','d_bianhan_wodi','d_uuii_p_4093','k_uuii_wa_region']
bad=Counter()
for f in glob.glob(MOD+'**/*.txt',recursive=True):
    rel=os.path.relpath(f,MOD).replace(chr(92),'/')
    if rel.startswith(('docs/','_to_delete','tools/')): continue
    s=re.sub(r'#[^\n]*','',open(f,encoding='utf-8-sig',errors='replace').read())
    for k in RET:
        if re.search(r'\b%s\b'%k,s): bad[(rel,k)]+=1
for k,v in bad.items(): print('RETIRED REF',k,v)
# history/titles keys exist
miss=Counter()
for f in glob.glob(MOD+'history/titles/*.txt'):
    s=re.sub(r'#[^\n]*','',open(f,encoding='utf-8-sig',errors='replace').read())
    for m in re.finditer(r'(?m)^([ekdcb]_[A-Za-z0-9_]+)\s*=\s*\{',s):
        if m.group(1) not in titles: miss[m.group(1)]+=1
    for m in re.finditer(r'liege\s*=\s*"?([ekdc]_[A-Za-z0-9_]+)',s):
        if m.group(1) not in titles: miss['liege:'+m.group(1)]+=1
print('missing title keys in history (all mod):',len(miss), [k for k in miss if any(x in k for x in ('uuii_p_4','uuii_p_2','uuii_p_3','izu','kaga','echizen','harima','settsu','hoki','inaba','tango','bitchu','mimasaka','yamashiro'))][:20])
print('fusang counties',sum(1 for n in walk(R) if n.key.startswith('c_')),'baronies',sum(1 for n in walk(R) if n.key.startswith('b_')))
