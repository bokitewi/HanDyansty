import sys;sys.path.insert(0,'.')
from irparse import *
import cv2
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay
d=np.load('fit.npz');PA,PB=d['PA'],d['PB']
f=RBFInterpolator(PB,PA,kernel='thin_plate_spline',smoothing=2000,degree=1)
X0,Y0,X1,Y1=0,1200,6400,5200;st=8
gx,gy=np.meshgrid(np.arange(X0,X1+st,st),np.arange(Y0,Y1+st,st))
q=f(np.c_[gx.ravel(),gy.ravel()]).reshape(gx.shape+(2,)).astype(np.float32)
W,H=X1-X0,Y1-Y0
from scipy.ndimage import map_coordinates
vv,uu=np.mgrid[0:H,0:W].astype(np.float32)/st
mx=map_coordinates(q[...,0],[vv,uu],order=1).astype(np.float32)
my=map_coordinates(q[...,1],[vv,uu],order=1).astype(np.float32)
del vv,uu
# NB: resize of grid with st spacing: corner-aligned approx; refine by direct check below
yy,xx=np.mgrid[Y0:Y1,X0:X1]
test=np.c_[xx[::397,::401].ravel(),yy[::397,::401].ravel()]
ex=f(test);ap=np.c_[mx[::397,::401].ravel(),my[::397,::401].ravel()]
print('upsample err IRpx',np.abs(ex-ap).max())
hull=Delaunay(PB)
inh=hull.find_simplex(np.c_[xx[::4,::4].ravel(),yy[::4,::4].ravel()]).reshape(xx[::4,::4].shape)>=0
inh=cv2.resize(inh.astype(np.uint8),(W,H),interpolation=cv2.INTER_NEAREST).astype(bool)
np.savez_compressed('map.npz',mx=mx,my=my,inh=inh)
