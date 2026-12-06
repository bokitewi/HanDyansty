import sys, pickle, re, os, glob
sys.path.insert(0,'.')
from lt import *
from collections import defaultdict
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
OUT='out/'
mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
res=pickle.load(open('stats.pkl','rb')); P=pickle.load(open('plan.pkl','rb'))
A,keymap,dkey,frozen,first,by,donor=P['A'],P['keymap'],P['dkey'],P['frozen'],P['first'],P['by'],P['donor']
capital_of=pickle.load(open('capital_of.pkl','rb'))
H,where=pickle.load(open('holdings.pkl','rb'))
log=[]
def wout(rel,text,bom=True):
    os.makedirs(os.path.dirname(OUT+rel),exist_ok=True)
    open(OUT+rel,'w',encoding='utf-8-sig' if bom else 'utf-8',newline='').write(text)
def rd(rel):
    b=open(MOD+rel,'rb').read()
    return b.decode('utf-8-sig'), b.startswith(b'\xef\xbb\xbf')
# ---------- 1. 省份治所
changes={}
for c,ps in by.items():
    if c in frozen:
        for p in ps:
            if p in A and H.get(p)=='tribal_holding': changes[p]='none'
        continue
    cap=capital_of[c]
    for p in ps:
        want='tribal_holding' if p==cap else 'none'
        if p==cap and H.get(p) not in (None,'none'): continue
        if H.get(p,'none')!=want: changes[p]=want
files=defaultdict(list)
for p,w in changes.items(): files[os.path.basename(where[p][0].replace(chr(92),'/'))].append(p)
for fn,ps in files.items():
    rel='history/provinces/'+fn; s,bom=rd(rel)
    for p in ps:
        m=re.search(r'(?m)^%d\s*=\s*\{'%p,s); j=m.end(); d=1
        while d: d+=(s[j]=='{')-(s[j]=='}'); j+=1
        body=s[m.end():j-1]
        nb,n=re.subn(r'(\n\s*holding\s*=\s*)\w+', lambda mm: mm.group(1)+changes[p], body, count=1)
        assert n==1,p
        s=s[:m.end()]+nb+s[j-1:]
        log.append(f'治所 {p} {H.get(p)} -> {changes[p]}')
    wout(rel,s,bom)
# ---------- 2. 头衔历史
RETIRE={'d_dadao','d_zhongbu','d_bianhan_wodi','d_uuii_p_4093','k_uuii_wa_region'}
copies={}  # new key -> donor key
for c in P['targets']:
    k=keymap.get(c,c)
    if k!=donor[c]: copies.setdefault(donor[c],[]).append((k,c))
print('copies',copies)
blk=re.compile(r'(?m)^([ \t]*)([ekdcb]_[A-Za-z0-9_]+)([ \t]*=[ \t]*\{)')
def blocks(s):
    out=[]
    for m in blk.finditer(s):
        j=m.end(); d=1
        while d: 
            ch=s[j]
            if ch=='#':
                while s[j]!='\n': j+=1
                continue
            d+=(ch=='{')-(ch=='}'); j+=1
        # include rest of line (trailing comment) + newline
        e=s.find('\n',j); e=len(s) if e<0 else e+1
        out.append((m.start(),e,m.group(2),m))
    return out
for f in sorted(glob.glob(MOD+'history/titles/*.txt')):
    rel='history/titles/'+os.path.basename(f); s,bom=rd(rel)
    bl=[b for b in blocks(s)]
    # only top-level: skip nested (blocks inside others)
    top=[]; end=-1
    for b in bl:
        if b[0]>=end: top.append(b); end=b[1]
    gov={}
    for st,en,key,m in top:
        if key in RETIRE:
            for dm in re.finditer(r'([\d.]+)\s*=\s*\{[^{}]*?government\s*=\s*(\w+)',s[st:en]): gov[(key,dm.group(1))]=dm.group(2)
    def fixliege(seg):
        def rep(dm):
            date,body=dm.group(1),dm.group(2)
            lm=re.search(r'\bliege\s*=\s*(d_dadao|d_zhongbu|d_bianhan_wodi|d_uuii_p_4093|k_uuii_wa_region)\b',body)
            if not lm: return dm.group(0)
            g=gov.get((lm.group(1),date))
            body=body[:lm.start()]+'liege = 0'+((' government = '+g) if g and 'government' not in body else '')+body[lm.end():]
            return date+' = {'+body+'}'
        return re.sub(r'([\d.]+)\s*=\s*\{([^{}]*)\}',rep,seg)
    new=[]; pos=0; changed=False
    for st,en,key,m in top:
        new.append(s[pos:st]); seg=s[st:en]; pos=en
        if key in RETIRE:
            changed=True; log.append(f'{rel}: 删 {key}'); continue
        seg2=fixliege(seg)
        if seg2!=seg: changed=True; log.append(f'{rel}: {key} liege->0')
        new.append(seg2)
        for k,vc in copies.get(key,[]):
            body=seg2[len(m.group(1))+len(key):]
            body=re.sub(r'#[^\n]*\n?$','',body.rstrip('\n')).rstrip()
            new.append(f'{m.group(1)}{k}{body} # {vL.get(vc)}（2026-12-03 日本重组：沿用 {key} {mL.get(key)} 的头衔历史）\n')
            changed=True; log.append(f'{rel}: 复制 {key} -> {k}')
    new.append(s[pos:])
    if changed: wout(rel,''.join(new),bom)
# ---------- 3. 本地化改名
langv={}
for lang in ('english','simp_chinese','japanese','korean'):
    d={}
    for fp in glob.glob(VAN+f'localization/{lang}/**/*.yml',recursive=True):
        for mm in re.finditer(r'(?m)^\s*([cdk]_[A-Za-z0-9_]+):\d*\s*"([^"]*)"',open(fp,encoding='utf-8-sig',errors='replace').read()):
            d.setdefault(mm.group(1),mm.group(2))
    langv[lang]=d
ren={}
for c in P['targets']:
    k=keymap.get(c,c)
    if k!=c: ren[k]=c
for vd,od in dkey.items(): ren[od]=vd
print('rename',len(ren))
for fp in glob.glob(MOD+'localization/**/*.yml',recursive=True):
    t=open(fp,'rb').read(); bom=t.startswith(b'\xef\xbb\xbf'); s=t.decode('utf-8-sig',errors='strict')
    hm=re.search(r'^\s*l_(\w+):',s,re.M)
    if not hm: continue
    lang=hm.group(1)
    if lang not in langv: continue
    def sub(mm):
        key=mm.group(2); base=key[:-4] if key.endswith('_adj') else key
        if base not in ren: return mm.group(0)
        vk=ren[base]; v=langv[lang].get(vk+('_adj' if key.endswith('_adj') else '')) or langv[lang].get(vk)
        if v is None: return mm.group(0)
        log.append(f'loc {os.path.relpath(fp,MOD)}: {key} "{mm.group(4)}" -> "{v}"')
        return f'{mm.group(1)}{key}:{mm.group(3)}"{v}"'
    s2=re.sub(r'(?m)^(\s*)([cd]_[A-Za-z0-9_]+):(\d*\s*)"([^"]*)"',sub,s)
    if s2!=s: wout(os.path.relpath(fp,MOD).replace(chr(92),'/'),s2,bom)
# ---------- 4. 爵号后缀 / 地理区域
rel='common/flavorization/WJ_peerage_title_suffixes.txt'; s,bom=rd(rel)
s2=re.sub(r'(?m)^WJ_peer_suffix_(d_dadao|d_zhongbu|d_bianhan_wodi|d_uuii_p_4093|k_uuii_wa_region) = \{[^\n]*\n','',s)
log.append(f'{rel}: 删 {s.count(chr(10))-s2.count(chr(10))} 行'); wout(rel,s2,bom)
rel='map_data/geographical_regions/uuii_geographical_regions.txt'; s,bom=rd(rel)
s2=s.replace(' k_uuii_wa_region','')
log.append(f'{rel}: 删 k_uuii_wa_region {s.count("k_uuii_wa_region")} 处'); wout(rel,s2,bom)
open('apply_log.txt','w',encoding='utf-8').write('\n'.join(log))
print(len(log))
