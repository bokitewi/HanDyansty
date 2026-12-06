import re, glob, pickle
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
def parse(files):
    # returns dict title -> dict(parent, province, capital)
    T={}
    for f in files:
        s=open(f,encoding='utf-8-sig',errors='replace').read()
        s=re.sub(r'#[^\n]*','',s)
        stack=[]
        for m in re.finditer(r'([A-Za-z0-9_\-\.]+)\s*=\s*\{|\{|\}|\b(province|capital)\s*=\s*([A-Za-z0-9_]+)',s):
            g=m.group(0)
            if g=='}':
                if stack: stack.pop()
            elif g=='{': stack.append(None)
            elif m.group(2):
                cur=next((x for x in reversed(stack) if x),None)
                if cur and stack and stack[-1]==cur:
                    T[cur][m.group(2)]=m.group(3)
            else:
                k=m.group(1)
                if re.match(r'^[ekdcbh]_',k):
                    par=next((x for x in reversed(stack) if x),None)
                    T.setdefault(k,{})['parent']=par
                    T[k]['file']=f
                    stack.append(k)
                else: stack.append(None)
    return T
def loc(globs):
    L={}
    for g in globs:
        for f in glob.glob(g,recursive=True):
            for m in re.finditer(r'(?m)^\s*([ekdcb]_[A-Za-z0-9_\-]+):\d*\s*"([^"]*)"',open(f,encoding='utf-8-sig',errors='replace').read()):
                L.setdefault(m.group(1),m.group(2))
    return L
mT=parse(glob.glob(MOD+'common/landed_titles/*.txt'))
vT=parse(glob.glob(VAN+'common/landed_titles/*.txt'))
mL=loc([MOD+'localization/replace/simp_chinese/**/*.yml', MOD+'localization/simp_chinese/**/*.yml', VAN+'localization/simp_chinese/**/*.yml'])
vL=loc([VAN+'localization/simp_chinese/**/*.yml'])
pickle.dump((mT,vT,mL,vL),open('titles.pkl','wb'))
def anc(T,k,pre):
    while k and not k.startswith(pre): k=T.get(k,{}).get('parent')
    return k
for name,T,L,emp in (('mod',mT,mL,'e_uuii_fusang'),('van',vT,vL,'e_japan')):
    cs=[k for k in T if k.startswith('c_') and anc(T,k,'e_')==emp]
    bs=[k for k in T if k.startswith('b_') and anc(T,k,'e_')==emp]
    print(name,emp,'counties',len(cs),'baronies',len(bs))
