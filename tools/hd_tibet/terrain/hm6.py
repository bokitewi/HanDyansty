import numpy as np,cv2,json,sys
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage
from irparse import parse_default
Image.MAX_IMAGE_PIXELS=None
R='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/'
FE=40          # 外边界羽化（像素）
FE2=150        # 与你圈出的保留区之间的过渡宽度
OPEN_R=int(sys.argv[1]) if len(sys.argv)>1 else 60   # 开运算半径：比这窄的隆起算山脉
SIG=float(sys.argv[2]) if len(sys.argv)>2 else 24   # 山体判定的平滑尺度
PA,PB=(float(x) for x in (sys.argv[3] if len(sys.argv)>3 else '65,85').split(','))  # 平滑起伏分位：PA 以下平地，PB 以上全山体
MINAREA=int(sys.argv[4]) if len(sys.argv)>4 else 6000   # 小于此面积的山块按平地
HILL=0.35      # 平地上残余起伏保留比例
CLOSE=40       # 山体闭运算（像素）：把相近山块连起来
RIM=240;RIMF=80 # 外缘山脉带宽、渐变宽
HX,HY,HF=3450,2350,250   # 横断山区：窗口 x>HX、y>HY 起渐变 HF 像素
LANEF=12       # 走廊两侧峡谷渐变
RH0,RH1,RG=140,215,2.2
SIG2=5;QA2,QB2=70,95   # 小土丘：平滑 5 像素后起伏在平原前 30% 起算、前 5% 全按山
RSUP=120       # IR 河段离本 mod 河流这么近就不用（避免平行双谷）
VW0,VW1,VD=22,4,0.85   # 河谷半宽 = VW0+VW1*(河宽等级-3)；谷底下切比例   # 山脉带：边缘基准高、山脊基准高、纹理放大倍数
LAKE_FLAT=25   # 湖岸这么宽之内强制平地
FLOOR=24       # mod 可通行平地中位数 23
MINH=21
ck=np.asarray(Image.open(R+'map_data/heightmap.png'))[1200:5200,0:6400].astype(np.float32)
irs=np.load('ir_hm_proj.npy');d=np.load('map.npz');inh=d['inh']
inT=np.load('inT.npy');ids=np.load('ck_ids.npy')[1200:5200,0:6400]
cls=parse_default(R+'map_data/default.map')
imp=np.zeros(int(ids.max())+1,bool)
for i,s in cls.items():
    if i<len(imp) and 'impassable_mountains' in s: imp[i]=True
z=np.load(R+'tools/hd_tibet/tibet_partition.npz');P=z['ids'];x0,y0=int(z['x0']),int(z['y0'])
W=np.zeros(ids.shape,np.int32);W[y0-1200:y0-1200+P.shape[0],x0:x0+P.shape[1]]=P
# 用户圈出的排除区（标注图 857x2000，中栏原点 y=667.9，缩放 0.18152）
cu=np.load('circle_user.npy');s=0.5*0.74502*(2300/4720);uy0=1793*0.5*0.74502
yy,xx=np.mgrid[0:ids.shape[0],0:ids.shape[1]]
ux=np.clip(((xx-480)*s).round().astype(int),0,cu.shape[1]-1);uy=np.clip((uy0+(yy-220)*s).round().astype(int),0,cu.shape[0]-1)
excl=cu[uy,ux]&(xx>=480)&(yy>=220);del yy,xx,ux,uy
np.save('excl_window.npy',excl)
lake=inT&(ids==589)
DJ=json.load(open(R+'tools/hd_tibet/tibet_data.json',encoding='utf-8'))
corr_ids=[p['id'] for p in DJ['provinces'] if p['defname'].startswith('Kham_')]
rep=inT&(imp[ids]|(W>0))&(irs>=0)&~excl
print('replace px',rep.sum(),'excluded',(inT&excl).sum())
# 刻度
m=inh&~inT&(irs>=0)&(ck>25)
qs=np.r_[0.2,np.linspace(1,99,99),99.8]
qi=np.percentile(irs[m][::20],qs);qc=np.percentile(ck[m][::20],qs)
qi,ix=np.unique(qi,return_index=True);qc=np.maximum.accumulate(qc[ix])
cal=np.interp(irs,qi,qc);hi=irs>qi[-1];cal[hi]=qc[-1]+(irs[hi]-qi[-1])*((qc[-1]-qc[-10])/max(qi[-1]-qi[-10],1e-3))
cal=np.clip(cal,0,255).astype(np.float32)
# 拆分：开运算底面（降采样 4 倍算）
k=4;sm=cv2.resize(cal,(cal.shape[1]//k,cal.shape[0]//k),interpolation=cv2.INTER_AREA)
r=max(OPEN_R//k,1);se=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
base=cv2.morphologyEx(sm,cv2.MORPH_OPEN,se);base=cv2.GaussianBlur(base,(0,0),r/2)
base=cv2.resize(base,(cal.shape[1],cal.shape[0]),interpolation=cv2.INTER_LINEAR)
rel=np.maximum(cal-base,-3)
# 山体主体：起伏按大尺度平滑后取高分位，去掉零碎小块，再柔化成权重
rs=cv2.GaussianBlur(cv2.resize(rel,(rel.shape[1]//k,rel.shape[0]//k),interpolation=cv2.INTER_AREA),(0,0),SIG/k)
repk=cv2.resize(rep.astype(np.uint8),(rs.shape[1],rs.shape[0]),interpolation=cv2.INTER_NEAREST)>0
A,B=np.percentile(rs[repk],[PA,PB]);print('mass thresholds',A.round(1),B.round(1))
core=rs>(A+B)/2
lab,n=ndimage.label(core);sz=ndimage.sum(core,lab,range(1,n+1))
core=np.isin(lab,1+np.where(sz>=MINAREA/(k*k))[0])
core=ndimage.binary_closing(core,structure=np.ones((3,3)),iterations=CLOSE//k)
core=ndimage.binary_fill_holes(core)
t=np.clip((rs-A)/(B-A),0,1);mk=t*t*(3-2*t)
mk=np.where(ndimage.binary_dilation(core,iterations=int(SIG/k)),mk,0)
mk=cv2.GaussianBlur(mk.astype(np.float32),(0,0),3)
mt=cv2.resize(mk,(rel.shape[1],rel.shape[0]),interpolation=cv2.INTER_LINEAR)
# 2. 外缘山脉带：沿与本 mod 可通行陆地相接的边（南缘喜马拉雅、北缘昆仑西段、西缘），宽 RIM
bad=np.zeros(int(ids.max())+1,bool)
for i,c in cls.items():
    if i<len(bad) and c: bad[i]=True
bad[0]=True
modland=~rep&~lake&~excl        # 替换区外缘（南缘外是本 mod 的 7115 山地，西北是塔里木）
db=ndimage.distance_transform_edt(~modland)
band=np.clip((RIM+RIMF-db)/RIMF,0,1);band=band*band*(3-2*band);band[~rep]=0
# 3. 横断山区：东南角整片算山
yy,xx=np.mgrid[0:rel.shape[0],0:rel.shape[1]]
hz=np.clip((xx-HX)/HF,0,1)*np.clip((yy-HY)/HF,0,1);hz=(hz*hz*(3-2*hz)).astype(np.float32);del yy,xx
# 4. 走廊峡谷：走廊省内压回谷底
cm=np.isin(W,corr_ids);dc=ndimage.distance_transform_edt(~cm)
lane=np.clip(1-dc/LANEF,0,1);lane[cm]=1
mt=np.maximum.reduce([mt,band.astype(np.float32),hz])      # 用户 12-04：走廊不再强制压低
# 用户 12-04：中间平原上的小土丘也算山，按原高拉起（小尺度起伏判定）
rs2=cv2.GaussianBlur(rel,(0,0),SIG2)
plain=rep&(mt<0.2)
A2,B2=np.percentile(rs2[plain],[QA2,QB2]);print('bump thresholds',A2.round(1),B2.round(1))
t2=np.clip((rs2-A2)/max(B2-A2,1e-3),0,1);mt2=t2*t2*(3-2*t2)
mt=np.maximum(mt,mt2)
np.save('zones.npy',np.stack([band,hz,lane]).astype(np.float16))
dl=ndimage.distance_transform_edt(~lake);mt*=np.clip(dl/LAKE_FLAT,0,1)
zone=np.maximum(band,hz)
# 山脉带基准：山脊剖面（带中线最高）+ IR 起伏纹理放大
prof=np.clip(1-np.abs(db-RIM*0.45)/(RIM*0.7),0,1);prof=np.maximum(prof*band,hz*0.85)
hr=RH0+(RH1-RH0)*prof+RG*(rel-cv2.GaussianBlur(rel,(0,0),25))
hm=np.maximum(np.maximum(cal,FLOOR),zone*hr)
newin=(1-mt)*(FLOOR+HILL*np.clip(rel,0,None))+mt*hm
# 河谷：本 mod 河流 + 离本 mod 河流 >RSUP 像素的 IR 河流（投影），按河宽等级定谷宽
cr=np.asarray(Image.open(R+'map_data/rivers.png'))[1200:5200,0:6400]
irr=np.load('ir_riv_proj.npy')
modr=(cr>=3)&(cr<=16)
far=ndimage.distance_transform_edt(~modr)>RSUP
irv=np.zeros_like(modr)   # 12-04：IR 河流已写进本 mod rivers.png，河谷只按 rivers.png 切
riv=modr|irv;cls_r=np.where(modr,cr,np.where(irv,irr,0)).astype(np.float32)
dr,ind=ndimage.distance_transform_edt(~riv,return_indices=True)
cn=cls_r[ind[0],ind[1]];del ind
vw=VW0+VW1*(cn-3)
v=np.clip(1-dr/vw,0,1)**1.4
newin=newin-v*VD*np.maximum(newin-(FLOOR+6),0)
np.save('rivmask.npy',np.stack([modr,irv]))
print('river px mod',int(modr.sum()),'IR used',int(irv.sum()))
newin=np.maximum(newin,MINH)
np.save('mt.npy',mt.astype(np.float16))
# 羽化：只在外边界（湖泊算在内侧，不从湖岸羽化）
w=np.clip(ndimage.distance_transform_edt(rep|lake)/FE,0,1).astype(np.float32)
w=np.minimum(w,np.clip(ndimage.distance_transform_edt(~(excl&inT))/FE2,0,1)).astype(np.float32)   # 保留区边上放宽过渡
new=ck.copy();new[rep]=(ck*(1-w)+newin*w)[rep]
np.save('hm_new_window_v10.npy',new)
print('in rep: before',np.percentile(ck[rep],[5,25,50,75,95]).round(),'IR cal',np.percentile(cal[rep],[5,25,50,75,95]).round(),'after',np.percentile(new[rep],[5,25,50,75,95]).round())
print('mountain share (mt>0.5) %.1f%%'%(100*(mt[rep]>0.5).mean()))
print('below 18 in rep',(new[rep]<18).sum())
# 预览：现状 / 上一版纯投射 / 本版
X0,X1,Y0,Y1=480,5200,220,3880
def shade(h):
    h=h[Y0:Y1,X0:X1]
    g=cv2.GaussianBlur(h,(0,0),1.5);gy,gx=np.gradient(g);sh=np.clip(0.55+(-gx-gy)*0.12,0,1)
    t=np.clip(h/235,0,1)
    st=np.array([0,.1,.25,.45,.7,.88,1.0])
    cols=np.array([[70,110,60],[95,125,65],[150,145,95],[150,120,90],[130,110,100],[200,200,200],[250,250,250]])/255
    rgb=np.stack([np.interp(t,st,cols[:,j]) for j in range(3)],-1)*(0.45+0.75*sh[...,None])
    rgb[h<17]=[.15,.3,.55];return np.clip(rgb,0,1)
def edges(a):
    b=np.zeros(a.shape,bool);b[:,1:]|=a[:,1:]!=a[:,:-1];b[1:,:]|=a[1:,:]!=a[:-1,:];return b
D=json.load(open(R+'tools/hd_tibet/tibet_data.json',encoding='utf-8'))
corr=[p['id'] for p in D['provinces'] if p['defname'].startswith('Kham_')]
Wc=W[Y0:Y1,X0:X1];ce=edges(np.where(np.isin(Wc,corr),Wc,0))&np.isin(Wc,corr)
re_=edges(rep[Y0:Y1,X0:X1].astype(np.int8));xe=edges((excl&inT)[Y0:Y1,X0:X1].astype(np.int8))
old=np.load('hm_new_window_v8.npy')
outs=[]
for h,title in[(ck,'现状'),(old,'上一版'),(new,'本版：小土丘成山 + 按新 rivers.png 切河谷')]:
    rgb=shade(h)
    rgb[ndimage.binary_dilation(ce,iterations=2)]=[0.9,0.15,0.1]
    rgb[ndimage.binary_dilation(re_,iterations=2)]=[1,0.85,0]
    rv=(cr[Y0:Y1,X0:X1]<=16);rgb[ndimage.binary_dilation(rv,iterations=1)]=[0.2,0.5,1.0]
    rgb[ndimage.binary_dilation(xe,iterations=2)]=[0.9,0.3,0.9]
    im=Image.fromarray((rgb*255).astype(np.uint8));im.thumbnail((1800,1800))
    dr=ImageDraw.Draw(im);f=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',34)
    dr.rectangle((0,0,720,50),fill=(0,0,0));dr.text((10,4),title,font=f,fill=(255,255,255))
    outs.append(im)
H=outs[0].height;out=Image.new('RGB',(outs[0].width,H*3+70),(0,0,0))
for i,o in enumerate(outs): out.paste(o,(0,i*(H+10)))
dr=ImageDraw.Draw(out);f=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',26)
dr.text((10,out.height-45),'黄线=替换范围边界  紫线=你圈出的保留区  红线=走廊省  蓝=低于水面',font=f,fill=(255,255,255))
out.save('hm_compare_v10.png');print(out.size)
