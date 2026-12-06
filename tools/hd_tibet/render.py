import sys,glob,re,colorsys,json;sys.path.insert(0,'.')
from irparse import *
import cv2
from PIL import ImageDraw,ImageFont
from scipy import ndimage
IRL=['D:/SteamLibrary/steamapps/workshop/content/859580/2501265160/localization/simp_chinese','D:/SteamLibrary/steamapps/common/ImperatorRome/game/localization/simp_chinese']
loc={}
for dd in reversed(IRL):
    for fn in glob.glob(dd+'/**/*.yml',recursive=True):
        for line in open(fn,encoding='utf-8-sig',errors='ignore'):
            m=re.match(r'\s*([\w.]+):\d*\s*"(.*)"',line)
            if m: loc[m.group(1)]=m.group(2).strip()
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/'
idefs=parse_def(M+'definition.csv');icls=parse_default(M+'default.map');areas=parse_areas(M+'areas.txt')
cdefs=parse_def(C+'definition.csv')
irid=np.load('ir_ids.npy');ckall=np.load('ck_ids.npy')
d=np.load('map.npz');mx,my,inh=d['mx'],d['my'],d['inh']
X0,Y0=0,1200;H,W=mx.shape
ck=ckall[Y0:Y0+H,X0:X0+W]
xi=np.clip(np.rint(mx).astype(int),0,irid.shape[1]-1);yi=np.clip(np.rint(my).astype(int),0,irid.shape[0]-1)
P=irid[yi,xi];P[~inh]=0
AREAS=['sumpa_area','lhasa_area','yarlung_area','tsang_area','chomolangma_area','gilgit_area','suvarna_gotra_area','zhangzhung_area','jangtang_area']
p2a={p:a for a in AREAS for p in areas[a]}
core=set(p2a)
def kind(i):
    c=icls.get(i,set())
    if 'lakes' in c: return 'lake'
    if 'sea_zones' in c: return 'sea'
    if 'wasteland' in c: return 'wasteland'
    if 'impassable_terrain' in c: return 'impassable'
    if 'uninhabitable' in c: return 'uninhabitable'
    return 'land'
# IR adjacency (4-neigh) for core ring
a=irid; pairs=set()
for s1,s2 in [(a[:,:-1],a[:,1:]),(a[:-1,:],a[1:,:])]:
    m=s1!=s2; pairs|=set(zip(s1[m].tolist(),s2[m].tolist()))
adj={}
for x,y in pairs: adj.setdefault(x,set()).add(y);adj.setdefault(y,set()).add(x)
ring={n for p in core for n in adj.get(p,()) if kind(n) in('wasteland','impassable','uninhabitable','lake')}
# also non-passables enclosed by plateau: neighbours of ring non-passables that are lakes/impassable and touch only ring/core/non-passable
T={i for i in (core|ring) if kind(i)!='uninhabitable'}
print('core',len(core),'ring',len(ring),sorted((i,kind(i),idefs[i][3]) for i in ring))
inT=np.isin(P,list(T))
on7115=(ck==7115)|(ck==589)
# pixel stats
u,c=np.unique(P[inT],return_counts=True);cnt=dict(zip(u.tolist(),c.tolist()))
spill=inT&~on7115
su,sc=np.unique(ck[spill],return_counts=True)
spill_list=sorted([(int(i),int(n),cdefs.get(int(i),('','','',''))[3]) for i,n in zip(su,sc)],key=lambda t:-t[1])
# other IR land provinces landing on 7115 inside plateau bbox (context)
other=(~inT)&on7115&(P>0)
ou,oc=np.unique(P[other],return_counts=True)
other_land=sorted([(int(i),int(n),idefs[int(i)][3],loc.get('PROV%d'%i,'')) for i,n in zip(ou,oc) if kind(int(i))=='land' and n>2000],key=lambda t:-t[1])
json.dump({'cnt':cnt,'spill':spill_list[:40],'other_land':other_land[:60]},open('stats.json','w'),ensure_ascii=False,indent=1)
np.save('P.npy',P);np.save('inT.npy',inT)
# ---------- render A ----------
hm=np.asarray(Image.open(C+'heightmap.png').convert('L'))[Y0:Y0+H,X0:X0+W].astype(np.float32)
base=(hm/255*0.55+0.15)
img=np.dstack([base,base,base])
area_h={a:k/len(AREAS) for k,a in enumerate(AREAS)}
rng=np.random.default_rng(3)
col={}
for i in T:
    k=kind(i)
    if k=='land':
        h=area_h[p2a[i]];col[i]=colorsys.hsv_to_rgb(h,0.35+0.4*rng.random(),0.75+0.25*rng.random())
    elif k=='lake': col[i]=(0.25,0.45,0.95)
    elif k=='wasteland': col[i]=(0.35,0.22,0.18)
    elif k=='impassable': col[i]=(0.42,0.42,0.46)
    else: col[i]=(0.85,0.6,0.3)
lut=np.zeros((irid.max()+1,3),np.float32);has=np.zeros(irid.max()+1,bool)
for i,c in col.items(): lut[i]=c;has[i]=True
fill=lut[P]
alpha=np.where(inT,0.78,0)[...,None]
# hatch for impassable/wasteland
yy,xx=np.mgrid[0:H,0:W]
kinds=np.array(['']*(irid.max()+1),dtype=object)
nonpass=np.zeros(irid.max()+1,bool)
for i in T:
    if kind(i) in('wasteland','impassable','uninhabitable'): nonpass[i]=True
hatch=nonpass[P]&(((xx+yy)//6)%4==0)
img=img*(1-alpha)+fill*alpha
img[hatch]=img[hatch]*0.55
# IR borders (inside T)
b=np.zeros((H,W),bool)
b[:,1:]|=(P[:,1:]!=P[:,:-1]);b[1:,:]|=(P[1:,:]!=P[:-1,:])
b=cv2.dilate(b.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)&cv2.dilate(inT.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)
img[b]=(0.05,0.05,0.05)
# CK3 borders (non-7115)
cb=np.zeros((H,W),bool);cb[:,1:]|=(ck[:,1:]!=ck[:,:-1]);cb[1:,:]|=(ck[1:,:]!=ck[:-1,:])
img[cb&~b]=img[cb&~b]*0.3+np.array([1,1,1])*0.7
# spill tint
land=np.load('land_overlap.npy')
spi=spill&~land
er=lambda m:m&~cv2.erode(m.astype(np.uint8),np.ones((7,7),np.uint8)).astype(bool)
img[spi]=img[spi]*0.7+np.array([1,0.85,0])*0.3
img[er(spi)]=(1,0.85,0)
img[land]=img[land]*0.5+np.array([1,0,0])*0.5
img[er(land)]=(1,0.1,0.1)
out=Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8))
# crop to T bbox
ys,xs=np.nonzero(inT);bx0,bx1,by0,by1=max(xs.min()-250,0),min(xs.max()+250,W),max(ys.min()-250,0),min(ys.max()+250,H)
print('T bbox in CK3 coords',bx0+X0,bx1+X0,by0+Y0,by1+Y0)
out=out.crop((bx0,by0,bx1,by1))
dr=ImageDraw.Draw(out)
font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',44);fs=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',22)
# province labels (land only) at max-inscribed point
lab=[]
for i in T:
    if kind(i)!='land' or cnt.get(i,0)<3000: continue
    m=(P==i)
    sl=ndimage.find_objects(m.astype(np.uint8))[0]
    dt=ndimage.distance_transform_edt(m[sl]);yx=np.unravel_index(dt.argmax(),dt.shape)
    y=yx[0]+sl[0].start-by0;x=yx[1]+sl[1].start-bx0
    nm=loc.get('PROV%d'%i,idefs[i][3]);t=f'{nm}'
    w=dr.textlength(t,font=fs);dr.text((x-w/2,y-12),t,font=fs,fill=(0,0,0),stroke_width=2,stroke_fill=(255,255,255))
for a in AREAS:
    m=np.isin(P,areas[a])
    if m.sum()<1000: continue
    ys2,xs2=np.nonzero(m[::4,::4]);x=xs2.mean()*4-bx0;y=ys2.mean()*4-by0
    t=loc.get(a,a)+'（区域）'
    w=dr.textlength(t,font=font);dr.text((x-w/2,y-60),t,font=font,fill=(255,255,255),stroke_width=4,stroke_fill=(0,0,0))
out.save('A_full.png')
print('A size',out.size)
# legend
lg=Image.new('RGB',(760,374),(30,30,30));L=ImageDraw.Draw(lg);f2=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',26)
items=[((200,170,120),'IR 可通行省份（同一区域同色系，标省名）'),((107,107,117),'IR 不可通行地形 impassable_terrain（斜纹）'),((89,56,46),'IR 荒地 wasteland（斜纹）'),((64,115,242),'IR 湖泊'),((255,40,40),'红色：压到本 mod 可通行省份（冲突）'),((255,217,0),'黄色：压到本 mod 其他不可通行山地'),((230,230,230),'白线：本 mod 现有省份边界')]
for k,(c,t) in enumerate(items):
    L.rectangle((20,18+k*44,60,50+k*44),fill=c);L.text((75,16+k*44),t,font=f2,fill=(240,240,240))
lg.save('legend.png')
s=out.copy();s.thumbnail((2400,2400));s.paste(lg.resize((570,280)),(10,s.size[1]-290));s.save('A_preview.png')
