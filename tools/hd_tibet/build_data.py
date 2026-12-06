# 生成 tools/hd_tibet/tibet_partition.npz 与 tibet_data.json（gen_tibet.py 的输入）
import json,re,numpy as np
from collections import defaultdict
OUT='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/tools/hd_tibet/'
new=np.load('new.npy')            # 窗口 y0=1200,x0=0；100000+IR id / 200000+走廊号
nm=json.load(open('names.json',encoding='utf-8'));prov={int(k):v for k,v in nm['prov'].items()};AN=nm['areas']
groups=json.load(open('groups.json'))
adj={int(k):{int(u):n for u,n in d.items()} for k,d in json.load(open('newadj.json')).items()}
terr={int(k):v for k,v in json.load(open('terr.json')).items()}
START=7773
def slug(s): return re.sub(r'[^A-Za-z0-9]+','_',s).strip('_')
# ---- 走廊命名（自拟，报告列出）
CB={2:('石鼓','Shigu','石鼓','석고'),3:('白地','Baidi','白地','백지'),4:('建塘','Jiantang','建塘','건당'),
    5:('奔栏','Benlan','奔欄','분란'),6:('阿墩','Adun','阿墩','아돈'),7:('盐井','Yanjing','塩井','염정'),
    0:('江卡','Jiangka','江卡','강잡'),8:('左贡','Zuogong','左貢','좌공'),9:('田妥','Tiantuo','田妥','전타'),
    1:('邦达','Bangda','邦達','방달'),13:('察木多','Chamuduo','察木多','찰목다'),10:('八宿','Basu','八宿','팔숙'),
    11:('然乌','Ranwu','然烏','연오'),12:('波密','Bomi','波密','파밀'),14:('炉城','Lucheng','炉城','노성'),
    15:('折多','Zheduo','折多','절다'),16:('俄洛','Eluo','俄洛','아락'),17:('河口','Hekou','河口','하구'),
    18:('里塘','Litang','里塘','이당'),19:('毛垭','Maoya','毛埡','모아'),20:('巴塘','Batang','巴塘','파당')}
# 县：(键, 简中, 英, 日, 韩, 男爵领(首为县治), 产品)
CC=[('c_hdtb_loubo','楼薄','Loubo','楼薄','누박',[14,15,16],['medicaments','furs','wool']),
    ('c_hdtb_bailang','白狼','Bailang','白狼','백랑',[18,17,19,20],['wool','medicaments','horses']),
    ('c_hdtb_mosha','摩沙','Mosha','摩沙','마사',[4,2,3],['salt','medicaments','wool']),
    ('c_hdtb_shengshui','绳水','Shengshui','縄水','승수',[0,5,6,7],['salt','wool','medicaments']),
    ('c_hdtb_panmu','槃木','Panmu','槃木','반목',[13,8,9,1],['wool','medicaments','furs']),
    ('c_hdtb_jialiang','嘉良','Jialiang','嘉良','가량',[10,11,12],['medicaments','wool','furs'])]
CD=[('d_hdtb_bailang','白狼','Bailang','白狼','백랑','c_hdtb_bailang',['c_hdtb_loubo','c_hdtb_bailang'],'d_hanjia'),
    ('d_hdtb_mosha','摩沙','Mosha','摩沙','마사','c_hdtb_mosha',['c_hdtb_mosha','c_hdtb_shengshui'],'d_yuexi_ningzhou'),
    ('d_hdtb_panmu','槃木','Panmu','槃木','반목','c_hdtb_panmu',['c_hdtb_panmu','c_hdtb_jialiang'],'d_hdtb_mosha')]
# ---- IR 区
AJ={'zhangzhung_area':('象雄','상웅'),'jangtang_area':('羌塘','강당'),'suvarna_gotra_area':('蘇伐剌拏瞿呾羅','소벌랄나구달라'),
    'gilgit_area':('波倫','파륜'),'chomolangma_area':('珠穆朗瑪','주목랑마'),'sumpa_area':('蘇毗','소비'),
    'lhasa_area':('拉薩','납살'),'yarlung_area':('雅礱','아롱'),'tsang_area':('蔵','장')}
KD={'k_hdtb_zhangzhung':('象雄','Zhangzhung','象雄','상웅',['zhangzhung_area','jangtang_area','suvarna_gotra_area','gilgit_area','chomolangma_area'],5557),
    'k_hdtb_faqiang':('发羌','Faqiang','発羌','발강',['yarlung_area','lhasa_area','sumpa_area','tsang_area'],5636)}
DCAP={'zhangzhung_area':5557,'lhasa_area':5618,'yarlung_area':5636,'sumpa_area':5660,'gilgit_area':5594,'suvarna_gotra_area':5591,'tsang_area':5626}
CULT={'zhangzhung_area':('zhangzhung','old_bon'),'jangtang_area':('zhangzhung','old_bon'),'suvarna_gotra_area':('zhangzhung','old_bon'),
      'sumpa_area':('sumpa','old_bon'),'lhasa_area':('sumpa','old_bon'),'yarlung_area':('sumpa','old_bon'),
      'tsang_area':('tsangpa','old_bon'),'chomolangma_area':('tsangpa','old_bon'),'gilgit_area':('shache','mahayana')}
GOODS={'zhangzhung_area':['gold','wool','horses'],'jangtang_area':['salt','wool','horses'],'suvarna_gotra_area':['gold','wool','salt'],
       'gilgit_area':['fruit','gold','wool'],'chomolangma_area':['wool','salt','medicaments'],'sumpa_area':['horses','wool','furs'],
       'lhasa_area':['millet','wool','horses'],'yarlung_area':['millet','wool','medicaments'],'tsang_area':['millet','wool','salt']}
def terrain(v,area):
    h,s=terr[v]
    if s>=1.5: t='mountains'
    elif s>=1.0: t='hills'
    else: t='plains' if area in('lhasa_area','yarlung_area','tsang_area') else 'steppe'
    return t
P=[];C=[];D=[];K=[]
nid=START
code2id={}
def addp(code,defname,zh,en,ja,ko,t,cul,kind='land'):
    global nid
    code2id[code]=nid;P.append(dict(id=nid,code=code,defname=defname,zh=zh,en=en,ja=ja,ko=ko,terrain=t,culture=cul[0] if cul else None,rite=cul[1] if cul else None,kind=kind));nid+=1
for kk,(kzh,ken,kja,kko,areas,kcap) in KD.items():
    kd=dict(key=kk,zh=kzh,en=ken,ja=kja,ko=kko,duchies=[],cap=None);K.append(kd)
    for a in areas:
        gs=groups[a];inner=lambda g:sum(adj[x+100000].get(y+100000,0) for x in g for y in g)
        # 县治
        cl=[]
        for g in gs:
            want=[p for p in g if p in (DCAP.get(a),kcap)]
            cap=want[0] if want else max(g,key=lambda p:(sum(adj[p+100000].get(q+100000,0) for q in g),prov[p]['px']))
            bars=[cap]+[p for p in g if p!=cap]
            cl.append(bars)
        # 郡治：指定省所在县；否则与区内其他县接壤最长者
        if a in DCAP: dcap=[b for b in cl if DCAP[a] in b][0]
        else: dcap=max(cl,key=lambda b:sum(adj[x+100000].get(y+100000,0) for x in b for c2 in cl if c2 is not b for y in c2))
        dk='d_hdtb_'+a[:-5]
        dd=dict(key=dk,zh=AN[a]['zh'],en=AN[a]['en'],ja=AJ[a][0],ko=AJ[a][1],cap=None,counties=[],kingdom=kk)
        D.append(dd);kd['duchies'].append(dk)
        for bars in cl:
            c0=prov[bars[0]];ckey='c_hdtb_'+slug(c0['en']).lower()
            cc=dict(key=ckey,zh=c0['zh'],en=c0['en'],ja=c0['en'],ko=c0['en'],bars=[],goods=list(GOODS[a]),duchy=dk)
            for p in bars:
                v=prov[p];addp(100000+p,'Tibet_'+slug(v['en']),v['zh'],v['en'],v['en'],v['en'],terrain(100000+p,a),CULT[a])
                cc['bars'].append(code2id[100000+p])
            C.append(cc);dd['counties'].append(ckey)
            if bars is dcap: dd['cap']=ckey
            if kcap in bars: kd['cap']=ckey
for dk,dzh,den,dja,dko,dcap,cks,after in CD:
    dd=dict(key=dk,zh=dzh,en=den,ja=dja,ko=dko,cap=dcap,counties=cks,after=after);D.append(dd)
    for ck in cks:
        c=[x for x in CC if x[0]==ck][0];cc=dict(key=ck,zh=c[1],en=c[2],ja=c[3],ko=c[4],bars=[],goods=c[6],duchy=dk);C.append(cc)
        for k in c[5]:
            n=CB[k];addp(200000+k,'Kham_'+n[1],n[0],n[1],n[2],n[3],terrain(200000+k,None),('qiang','old_bon'))
            cc['bars'].append(code2id[200000+k])
# 不可通行
irn={int(k):v for k,v in nm['prov'].items()}
for v in sorted(x for x in np.unique(new[new>0]).tolist() if x not in code2id):
    i=v-100000;en=(irn.get(i) or {}).get('en') or ''
    addp(v,'Tibet_Impassable_%d%s'%(i,('_'+slug(en)) if en else ''),None,None,None,None,None,None,kind='imp')
ids=np.zeros(new.shape,np.int16)
for code,i in code2id.items(): ids[new==code]=i
ys,xs=np.nonzero(ids);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
np.savez_compressed(OUT+'tibet_partition.npz',ids=ids[y0:y1,x0:x1],x0=x0,y0=y0+1200)
json.dump(dict(provinces=P,counties=C,duchies=D,kingdoms=K),open(OUT+'tibet_data.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(P),'provinces',len([p for p in P if p['kind']=='land']),'land',len(C),'counties',len(D),'duchies','ids',START,nid-1)
from collections import Counter;print(Counter(p['terrain'] for p in P))
print('county keys dup',[k for k,n in Counter(c['key'] for c in C).items() if n>1])
