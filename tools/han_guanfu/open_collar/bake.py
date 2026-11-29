import numpy as np
def bake(p,t,u,W,H):
    pos=np.full((H,W,3),np.nan); tri=np.full((H,W),-1,int)
    for ti,(i,j,k) in enumerate(t):
        a,b,c=u[i]*[W,H],u[j]*[W,H],u[k]*[W,H]
        x0=int(np.floor(min(a[0],b[0],c[0])-.5)); x1=int(np.ceil(max(a[0],b[0],c[0])+.5))
        y0=int(np.floor(min(a[1],b[1],c[1])-.5)); y1=int(np.ceil(max(a[1],b[1],c[1])+.5))
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,W-1);y1=min(y1,H-1)
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-12: continue
        l1=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d
        l2=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d
        l3=1-l1-l2
        e=-0.02
        ins=(l1>=e)&(l2>=e)&(l3>=e)
        P=l1[...,None]*p[i]+l2[...,None]*p[j]+l3[...,None]*p[k]
        sub=pos[y0:y1+1,x0:x1+1]; st=tri[y0:y1+1,x0:x1+1]
        sub[ins]=P[ins]; st[ins]=ti
    return pos,tri
