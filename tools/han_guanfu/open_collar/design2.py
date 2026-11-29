import numpy as np
ZC=-2.5
C=np.array([-6.0,127.0]); SR=np.array([11.0,147.5]); SL=np.array([-11.0,147.5])
CU=C+np.array([0.35,-1.0])*1.2   # 左襟延伸到外襟底下
HW=3.1
WT=np.array([-1.5,139.6])        # 白领交叉点
WSLOPE=0.75                      # 白领下沿斜率 (dy/dx)
STRIP,INNER=324,1019
def seg_dist(P,A,B):
    AB=B-A; tt=np.clip(((P-A)@AB)/(AB@AB),0,1); Q=A+tt[...,None]*AB; return np.linalg.norm(P-Q,axis=-1)
def labels(pos,isl):
    x,y,z=[np.nan_to_num(pos[...,i]) for i in range(3)]
    ok=np.isfinite(pos[...,0])
    r=np.hypot(x,z-ZC); th=np.degrees(np.arctan2(x,-(z-ZC)))
    lab=np.zeros(x.shape,np.uint8)
    P=np.stack([x,y],-1)
    collar=ok&((isl==STRIP)|(isl==INNER))&(y>141.5)&(r<12)
    cs=collar&(isl==STRIP)
    lab[cs]=2
    front=ok&(z<ZC+2)&~collar
    chest=front&(y>=121)&(y<150)&(np.abs(x)<18)
    lab[chest]=1
    dO=seg_dist(P,C,SR); dU=seg_dist(P,SL,CU)
    band=chest&((dO<HW)|(dU<HW))
    lab[band]=2
    # 原斜带：交叉点以下保持原样
    keep=chest&(isl==STRIP)&(y<C[1]+0.5)
    lab[keep]=0
    lab[chest&~(isl==STRIP)&(y<C[1]-2)&(dO>=HW)]=0   # 交叉点以下胸片也保持原样
    # 白领：前方 V 形下沿以上
    wb=WT[1]+WSLOPE*np.abs(x-WT[0])
    white=ok&(isl!=INNER)&(np.abs(th)<58)&(r<13)&(y>wb)&(y>136)
    # V 内（左襟右侧、外襟左侧、交叉点以上）整片白色中衣
    def side(A,B):  # >0 : 点在 A->B 左侧
        return (B[0]-A[0])*(y-A[1])-(B[1]-A[1])*(x-A[0])
    inV=chest&(y>C[1])&(side(SL,C)>0)&(side(C,SR)>0)
    white=white|inV
    lab[white&~band]=3
    return lab
