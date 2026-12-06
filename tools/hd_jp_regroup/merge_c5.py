import re,sys,random,os,shutil
sys.path.insert(0,'.')
from lt import *
M=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
R=parse(open(M+'common/landed_titles/00_e_uuii_fusang.txt',encoding='utf-8-sig').read())
jk={n.key for n in walk(R) if n.key.startswith('c_')}
def rd(p):
    b=open(p,'rb').read(); s=b.decode('utf-8-sig'); return s.replace('\r\n','\n'), b.startswith(b'\xef\xbb\xbf'), b'\r\n' in b
def wr(p,s,bom,crlf):
    if crlf: s=s.replace('\n','\r\n')
    open(p,'wb').write((b'\xef\xbb\xbf' if bom else b'')+s.encode('utf-8'))
# ---- titles
TP='history/titles/zzzzz_hd_county5_titles.txt'
old,bom,crlf=rd(M+TP); new,_,_=rd('c5out/zzzzz_hd_county5_titles.txt')
def sections(s):
    parts=re.split(r'(?m)^(######## .*? ########)\n',s)
    head=parts[0]; secs=[(parts[i],parts[i+1]) for i in range(1,len(parts),2)]
    return head,secs
key=lambda l:(re.match(r'([ekdcb]_[A-Za-z0-9_]+)\s*=',l) or [None,None])[1]
oh,osec=sections(old); nh,nsec=sections(new)
assert [h for h,_ in osec]==[h for h,_ in nsec], 'section mismatch'
out=[oh]; rem=add=0
for (h,ob),(_,nb) in zip(osec,nsec):
    ol=ob.split('\n'); nl=nb.split('\n')
    keep=[l for l in ol if key(l) not in jk]; rem+=len(ol)-len(keep)
    jl=[l for l in nl if key(l) in jk]; add+=len(jl)
    # 日本条目放在本段末尾（空行之前）
    while keep and keep[-1]=='': keep.pop()
    out.append(h+'\n'+'\n'.join(keep+jl)+'\n\n')
txt=''.join(out).rstrip('\n')+'\n'
print('titles 删',rem,'加',add)
# ---- characters
CP='history/characters/zz_hd_county5_fill_characters.txt'
oc,cbom,ccrlf=rd(M+CP); nc,_,_=rd('c5out/zz_hd_county5_fill_characters.txt')
blk=re.compile(r'(?m)^(hd_fill_c5_(s\d+)_(c_\w+)) = \{\n.*?\n\}\n',re.S)
ob={m.group(1):(m.group(0),m.group(2),m.group(3)) for m in blk.finditer(oc)}
nbk={m.group(1):(m.group(0),m.group(2),m.group(3)) for m in blk.finditer(nc)}
isj=lambda v:v[2] in jk
drop=[k for k,v in ob.items() if isj(v) and k not in nbk]
newj=[k for k,v in nbk.items() if isj(v) and k not in ob]
# 日本名：原版 name_list_yamato 男名
t=re.sub(r'#[^\n]*','',open(VAN+'common/culture/name_lists/00_japanese.txt',encoding='utf-8-sig').read())
def block(text,k):
    m=re.search(r'\b'+k+r'\s*=\s*\{',text); i=m.end(); d=1; j=i
    while d: d+=(text[j]=='{')-(text[j]=='}'); j+=1
    return text[i:j-1]
names=[a or b for a,b in re.findall(r'"([^"]+)"|([A-Za-z][A-Za-z0-9_\-]*)',block(block(t,'name_list_yamato'),'male_names'))]
used={}
s2=oc
for k in drop:
    s2=s2.replace(ob[k][0]+'\n','').replace(ob[k][0],'')
addtxt=[]
for k in sorted(newj):
    b,sc,c=nbk[k]
    rng=random.Random('jpc5-'+k); pool=[n for n in names if n not in used.setdefault(sc,set())]
    nm=rng.choice(pool); used[sc].add(nm)
    b=re.sub(r'\tname = "[^"]*"','\tname = "%s"'%nm,b,count=1)
    addtxt.append(b)
s2=s2.rstrip('\n')+'\n\n# ---- 2026-12-03 日本本州/四国重组后新增的县令（名字取原版 name_list_yamato）\n'+'\n'.join(addtxt)
print('chars 删',len(drop),drop[:5],'加',len(newj))
if '--write' in sys.argv:
    wr(M+TP,txt,bom,crlf); wr(M+CP,s2,cbom,ccrlf); print('written')
else:
    open('merged_titles.txt','w',encoding='utf-8').write(txt); open('merged_chars.txt','w',encoding='utf-8').write(s2)
