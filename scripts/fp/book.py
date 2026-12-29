# 마도서: 덮인 책을 손바닥에 받쳐 든다. 외울 때는 두 손으로 들어 올린다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np,os
from PIL import Image,ImageDraw
import bows as B
from bows import over,place,W,H
FR={ # c 책 가운데(화면 높이), s 크기(높이의 몇 배), a 기울기, r/l 손 (책 가운데에서 옮긴 자리, 크기, 기울기)
 'idle':dict(c=(.4,.24),s=.46,a=-6,r=((.02,.17),1.15,14),l=None),
 'b1':dict(c=(.24,.27),s=.4,a=-2,r=((.11,.14),1.1,16),l=((-.11,.14),1.1,-16)),
 'b2':dict(c=(.17,.21),s=.43,a=3,r=((.12,.15),1.12,14),l=((-.12,.15),1.12,-14)),
 'b3':dict(c=(.16,.18),s=.41,a=5,r=((.115,.145),1.05,12),l=((-.115,.145),1.05,-12)),
 'guard':dict(c=(.2,.12),s=.6,a=-14,r=((.15,.2),1.3,18),l=((-.13,.22),1.3,-14)),
}
def book(c,s,a):
    t=B.tex('grimoire'); h,w=t.shape[:2]; k=s*B.HP/h; r=np.deg2rad(a); M=np.array([[np.cos(r),-np.sin(r)],[np.sin(r),np.cos(r)]])*k; p=B.px(*c); A=np.hstack([M,(p-M@np.array([w/2,h/2]))[:,None]]); pm=t.copy(); pm[:,:,:3]*=t[:,:,3:4]; pm=cv2.GaussianBlur(pm,(0,0),.45/k) if k<.7 else pm; q=cv2.warpAffine(pm,A,(W,H),flags=cv2.INTER_LINEAR); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4); return np.clip(q,0,1)
def make(n,k):
    B.CX=.1; F=FR[k]; out=np.zeros((H,W,4),np.float32); c=np.array(F['c'])
    for key,mir in (('l',True),('r',False)):
        if F[key] is None: continue
        o,s,a=F[key]; q,_=place('r2',B.px(*(c+np.array(o))),s,a,mir,True); out=over(out,q)
    b=book(F['c'],F['s'],F['a']); sh=cv2.GaussianBlur(np.roll(b[:,:,3],(14,6),(0,1)),(0,0),10); out[:,:,:3]*=(1-.6*np.clip(sh,0,1))[:,:,None]; return over(out,b)
