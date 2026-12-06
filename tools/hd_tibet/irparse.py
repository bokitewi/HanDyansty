import re,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
M='D:/SteamLibrary/steamapps/workshop/content/859580/2501265160/map_data/'
def parse_default(path):
    cls={}
    for line in open(path,encoding='utf-8-sig',errors='ignore'):
        line=line.split('#')[0]
        m=re.match(r'\s*(\w+)\s*=\s*(RANGE|LIST)\s*\{([^}]*)\}',line)
        if not m: continue
        k=m.group(1).lower(); nums=list(map(int,m.group(3).split()))
        ids=range(nums[0],nums[1]+1) if m.group(2)=='RANGE' else nums
        for i in ids: cls.setdefault(i,set()).add(k)
    return cls
def parse_def(path):
    d={}
    for line in open(path,encoding='utf-8-sig',errors='ignore'):
        p=line.strip().split(';')
        if len(p)>=4 and p[0].isdigit(): d[int(p[0])]=(int(p[1]),int(p[2]),int(p[3]),p[4] if len(p)>4 else '')
    return d
def parse_areas(path):
    txt=open(path,encoding='utf-8-sig',errors='ignore').read()
    txt=re.sub(r'#[^\n]*','',txt)
    out={}
    for m in re.finditer(r'(\w+)\s*=\s*\{\s*provinces\s*=\s*\{([^}]*)\}',txt):
        out[m.group(1)]=list(map(int,m.group(2).split()))
    return out
def idmap(png,defs):
    a=np.asarray(Image.open(png).convert('RGB')).astype(np.uint32)
    key=(a[...,0]<<16)|(a[...,1]<<8)|a[...,2]
    lut={ (r<<16)|(g<<8)|b:i for i,(r,g,b,_) in defs.items()}
    u,inv=np.unique(key,return_inverse=True)
    ids=np.array([lut.get(int(x),0) for x in u],dtype=np.int32)
    return ids[inv].reshape(key.shape)
