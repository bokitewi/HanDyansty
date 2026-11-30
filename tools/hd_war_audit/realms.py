import re,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
t=open('s.ck3',encoding='utf-8',errors='ignore').read()
a=t.index('\nlanded_titles={'); b=t.index('\ndynasties={')
lt=t[a:b]
titles={}
for m in re.finditer(r'\n(\d+)=\{\n\ttype=\S+\tkey=(\S+)\n(.*?)\n\}',lt,re.S):
    i,k,body=m.groups(); body=chr(10)+body
    h=re.search(r'\n\tholder=(\d+)',body); l=re.search(r'\n\tde_facto_liege=(\d+)',body)
    titles[i]=(k,h.group(1) if h else None,l.group(1) if l else None)
def top(i):
    seen=0
    while titles.get(i) and titles[i][2] and seen<20: i=titles[i][2]; seen+=1
    return i
cnt=collections.Counter(); toptitle={}
for i,(k,h,l) in titles.items():
    if k.startswith('c_') and h:
        tp=top(i); th=titles[tp][1]; cnt[th]+=1; toptitle.setdefault(th,collections.Counter())[titles[tp][0]]+=1
# names
c=t.index('\nliving={'); d=t.index('\ndead_unprunable={')
names={}
for m in re.finditer(r'\n(\d+)=\{\n\tfirst_name="([^"]*)"',t[c:d]):
    names[m.group(1)]=m.group(2)
print('independent rulers with counties:',len(cnt))
for h,n in cnt.most_common(45):
    print(n, h, names.get(h,'?'), toptitle[h].most_common(1)[0][0])
miss=collections.Counter()
for i,(k,h,l) in titles.items():
    j=i
    while titles.get(j) and titles[j][2]:
        j=titles[j][2]
    if j not in titles: miss[j]+=1
print('missing parents',len(miss),miss.most_common(5), 'titles parsed',len(titles))
tiers=collections.Counter(titles[top(i)][0][:2] for i,(k,h,l) in titles.items() if k.startswith('c_') and h)
print(tiers)
