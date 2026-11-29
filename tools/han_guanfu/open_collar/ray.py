import numpy as np
def ray(p,t,o,dv):
    A=p[t[:,0]];B=p[t[:,1]];C=p[t[:,2]]
    e1=B-A;e2=C-A;h=np.cross(dv,e2);a=(e1*h).sum(1);ok=np.abs(a)>1e-9
    f=np.where(ok,1/np.where(ok,a,1),0);s=o-A;uu=f*(s*h).sum(1);q=np.cross(s,e1);vv=f*(q@dv);tt=f*(e2*q).sum(1)
    hit=ok&(uu>=0)&(vv>=0)&(uu+vv<=1)&(tt>0)
    return sorted([(tt[i],i,uu[i],vv[i]) for i in np.where(hit)[0]])
