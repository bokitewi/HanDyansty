import re,pickle
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
F='common/trade/county_potential_trade_goods/county_potential_trade_goods.txt'
def goods(path):
    s=re.sub(r'#[^\n]*','',open(path,encoding='utf-8-sig').read())
    out={}
    for m in re.finditer(r'(trade_good_\w+)\s*=\s*\{\s*counties\s*=\s*\{([^}]*)\}',s):
        out[m.group(1)]=m.group(2).split()
    return out
mg=goods(MOD+F); vg=goods(VAN+F)
P=pickle.load(open('plan.pkl','rb')); mT,vT,mL,vL=pickle.load(open('titles.pkl','rb'))
new=[c for c in P['targets'] if P['keymap'].get(c,c)==c]
for c in new:
    vv=[g for g,cs in vg.items() if c in cs]
    d=P['donor'][c]; dd=[g for g,cs in mg.items() if d in cs]
    print(vL[c],c,'原版:',[g[11:] for g in vv],'| 来源县',mL.get(d),[g[11:] for g in dd], '| 原版里mod没有的:',[g for g in vv if g not in mg])
