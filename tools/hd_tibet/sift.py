import cv2,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
I='D:/SteamLibrary/steamapps/workshop/content/859580/2501265160/map_data/heightmap.png'
C='E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/heightmap.png'
ir=np.asarray(Image.open(I).convert('L'))[1500:2800,2700:4500]
ck=np.asarray(Image.open(C).convert('L'))[1200:5200,0:6400]
s=3.5
ckd=cv2.resize(ck,(int(6400/s),int(4000/s)),interpolation=cv2.INTER_AREA)
def prep(a):
    a=a.astype(np.float32); hp=a-cv2.GaussianBlur(a,(0,0),25)
    hp=(hp-hp.mean())/hp.std(); return np.clip(hp*40+128,0,255).astype(np.uint8)
A=prep(ir);B=prep(ckd)
cv2.imwrite('A.png',A);cv2.imwrite('B.png',B)
sift=cv2.SIFT_create(nfeatures=20000)
ka,da=sift.detectAndCompute(A,None);kb,db=sift.detectAndCompute(B,None)
print(len(ka),len(kb))
m=cv2.BFMatcher().knnMatch(da,db,k=2)
good=[x for x,y in m if x.distance<0.8*y.distance]
print('good',len(good))
pa=np.float32([ka[g.queryIdx].pt for g in good]);pb=np.float32([kb[g.trainIdx].pt for g in good])
M,inl=cv2.estimateAffine2D(pa,pb,ransacReprojThreshold=25,maxIters=20000)
print(M,inl.sum())
# to full coords
PA=pa+np.float32([2700,1500]); PB=pb*s+np.float32([0,1200])
for th in [80,30,12]:
    M,inl=cv2.estimateAffine2D(PA,PB,ransacReprojThreshold=th,maxIters=50000,confidence=0.999)
    inl=inl.ravel()==1
    r=np.hypot(*(PA[inl]@M[:,:2].T+M[:,2]-PB[inl]).T)
    print(th,inl.sum(),'resid med %.1f p90 %.1f'%(np.median(r),np.percentile(r,90)))
    print(M)
H,inl=cv2.findHomography(PA,PB,cv2.RANSAC,12)
inl=inl.ravel()==1
q=cv2.perspectiveTransform(PA[inl][None],H)[0];r=np.hypot(*(q-PB[inl]).T)
print('H',inl.sum(),np.median(r),np.percentile(r,90))
np.savez('matches.npz',PA=PA,PB=PB,M=M)
