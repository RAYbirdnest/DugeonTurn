# 석궁: 두 손으로 받쳐 앞을 겨눈다. 손이 자루 아래에 있으므로 손을 먼저 그리고 석궁을 위에 얹는다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np,os
from PIL import Image,ImageDraw
import bows as B
from bows import over,S3,nz,sheet,place,W,H
FR={
 'idle':dict(g=(.5,.52,.47),d=(.02,.36,-.88),e=(1,.12,0),r=(1.22,16),l=(.96,-8),bolt=True),
 'b1':dict(g=(.22,.42,.44),d=(-.17,.42,-.9),e=(1,.05,-.05),r=(1.3,10),l=(1.,-16),bolt=True),
 'b2':dict(g=(.17,.38,.42),d=(-.12,.36,-.93),e=(1,0,0),r=(1.35,8),l=(1.,-14),bolt=True),
 'b3':dict(g=(.19,.42,.36),d=(-.14,.56,-.82),e=(1,.03,0),r=(1.5,8),l=(1.1,-14),bolt=False),
 'guard':dict(g=(.42,.3,.46),d=(-.86,.42,-.25),e=(.4,.85,.4),r=(1.2,-10),l=(1.,30),bolt=True),
}
def texture(bolt):
    t=B.tex('crossbow').copy()
    if bolt: return t
    # 나간 화살: 가운데 홈을 옆 나뭇결로 덮는다
    a=t[:,:,3]; cx=512; return t
def make(n,k):
    B.CX=.1; F=FR[k]; t=texture(F['bolt']); G=S3(*F['g']); w,f=sheet(t,G,F['d'],F['e'],.24,.82,0); d=nz(F['d']); out=np.zeros((H,W,4),np.float32)
    s,a=F['l']; e=nz(np.array(F['e'])-d*np.dot(F['e'],d)); L=B.pj(G+d*.26-e*.02); lh,_=place('r2',L+np.array([-6,18]),s,a,True,True); out=over(out,lh)
    s,a=F['r']; R=B.pj(G+e*.03); rh,_=place('r2',R+np.array([8,18]),s,a,False,True); out=over(out,rh)
    m=w[:,:,3]; sh=cv2.GaussianBlur(np.roll(m,(12,6),(0,1)),(0,0),9); out[:,:,:3]*=(1-.55*np.clip(sh,0,1))[:,:,None]; return over(out,w)
