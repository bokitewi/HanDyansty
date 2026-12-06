import re,pickle,os,shutil
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
BK=MOD+'docs/日本本州四国重做/备份_20261203/'
P=pickle.load(open('plan.pkl','rb')); mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
newc=[c for c in P['targets'] if P['keymap'].get(c,c)==c]
newd=['d_west_sanindo','d_east_sanyodo']
def rw(rel,fn):
    p=MOD+rel; b=open(p,'rb').read()
    if not os.path.exists(BK+rel): os.makedirs(os.path.dirname(BK+rel),exist_ok=True); shutil.copy2(p,BK+rel)
    bom=b.startswith(b'\xef\xbb\xbf'); s=b.decode('utf-8-sig'); crlf='\r\n' in s
    s=s.replace('\r\n','\n'); s2=fn(s)
    if crlf: s2=s2.replace('\n','\r\n')
    open(p,'wb').write((b'\xef\xbb\xbf' if bom else b'')+s2.encode('utf-8'))
    return s2!=s
# ---- 县产品
F='common/trade/county_potential_trade_goods/county_potential_trade_goods.txt'
def goods(s):
    return {m.group(1):m.group(2).split() for m in re.finditer(r'(trade_good_\w+)\s*=\s*\{\s*counties\s*=\s*\{([^}]*)\}',re.sub(r'#[^\n]*','',s))}
vg=goods(open(VAN+F,encoding='utf-8-sig').read())
drop=['trade_good_stone','trade_good_ceramics','trade_good_honey','trade_good_dyes']
assign={}
for c in newc:
    g=[x for x,cs in vg.items() if c in cs]
    for d in drop:
        if len(g)>4 and d in g: g.remove(d)
    assign[c]=g
def f_tg(s):
    mg=goods(s)
    for c,g in assign.items():
        assert all(x in mg for x in g) and not any(c in v for v in mg.values())
    def add(m):
        name=m.group(1); add=[c for c,g in assign.items() if name in g]
        if not add: return m.group(0)
        return m.group(1)+m.group(2)+m.group(3)+'\t\t'+' '.join(add)+'\t# 2026-12-03 日本重组新县，取原版分配\n'+m.group(4)
    return re.sub(r'(trade_good_\w+)(\s*=\s*\{\s*counties\s*=\s*\{)([^}]*?\n)(\t\})',add,s)
rw(F,f_tg)
for c,g in assign.items(): print('县产品',vL[c],[x[11:] for x in g])
# ---- 爵号后缀
FL='common/flavorization/WJ_peerage_title_suffixes.txt'
def f_fl(s):
    cl=''.join(f'WJ_peer_suffix_{c} = {{ type = title tier = county priority = 901 governments = {{ celestial_government }} titles = {{ {c} }} flavourization_rules = {{ top_liege = no }} }}\n' for c in newc)
    dl=''.join(f'WJ_peer_suffix_{d} = {{ type = title tier = duchy priority = 901 governments = {{ celestial_government }} titles = {{ {d} }} flavourization_rules = {{ top_liege = no }} }}\n' for d in newd)
    a=re.search(r'(?m)^WJ_peer_suffix_c_mino = [^\n]*\n',s); s=s[:a.end()]+cl+s[a.end():]
    b=re.search(r'(?m)^WJ_peer_suffix_d_tosando = [^\n]*\n',s); s=s[:b.end()]+dl+s[b.end():]
    return s
rw(FL,f_fl)
for lang,rel in (('english','localization/english/custom_localization/zz_tr_WJ_peerage_title_suffixes_l_english.yml'),
                 ('japanese','localization/japanese/custom_localization/WJ_peerage_title_suffixes_l_japanese.yml'),
                 ('korean','localization/korean/custom_localization/WJ_peerage_title_suffixes_l_korean.yml'),
                 ('simp_chinese','localization/simp_chinese/custom_localization/WJ_peerage_title_suffixes_l_simp_chinese.yml')):
    def f_l(s):
        cl=''.join(f' WJ_peer_suffix_{c}:0 "[GetTitleByKey(\'{c}\').Custom(\'WJ_PeerCountySuffix\')]"\n' for c in newc)
        dl=''.join(f' WJ_peer_suffix_{d}:0 "[GetTitleByKey(\'{d}\').Custom(\'WJ_PeerDuchySuffix\')]"\n' for d in newd)
        a=re.search(r'(?m)^ WJ_peer_suffix_c_mino:0 [^\n]*\n',s); s=s[:a.end()]+cl+s[a.end():]
        b=re.search(r'(?m)^ WJ_peer_suffix_d_tosando:0 [^\n]*\n',s); s=s[:b.end()]+dl+s[b.end():]
        return s
    rw(rel,f_l)
print('ok')
