import re, numpy as np, pickle, os
from PIL import Image
MOD=r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/"
VAN=r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/"
def defs(path):
    d={}
    for line in open(path,encoding='utf-8-sig',errors='replace'):
        p=line.strip().split(';')
        if len(p)>=4 and p[0].isdigit() and p[0]!='0':
            d[int(p[0])]=(int(p[1]),int(p[2]),int(p[3]),p[4] if len(p)>4 else '')
    return d
def idmap(png, d):
    a=np.array(Image.open(png).convert('RGB')).astype(np.int32)
    key=(a[...,0]<<16)|(a[...,1]<<8)|a[...,2]
    lut={ (r<<16)|(g<<8)|b:i for i,(r,g,b,_) in d.items()}
    u,inv=np.unique(key,return_inverse=True)
    ids=np.array([lut.get(int(x),0) for x in u],dtype=np.int32)
    return ids[inv].reshape(key.shape)
for tag,root in (('mod',MOD),('van',VAN)):
    d=defs(root+'map_data/definition.csv')
    m=idmap(root+'map_data/provinces.png',d)
    np.save(tag+'_ids.npy',m)
    pickle.dump(d,open(tag+'_defs.pkl','wb'))
    print(tag,m.shape,len(d))
