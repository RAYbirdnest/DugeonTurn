# 방패 안쪽: 테두리는 앞면 그림에서, 널판과 쇠띠는 게임의 나무문 그림에서 가져와 짜 맞추고, 뒤집은 왼손으로 손잡이를 쥐여 준다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np,os
from PIL import Image,ImageDraw
import bows as B
from bows import over,S3,nz,sheet,place,shaded,solid,bardir,W,H
def door(w,h):
    d=np.asarray(Image.open(f'{ASSETS}fps/dungeon_door.webp').convert('RGB')).astype(np.float32)/255; return d[:, :410]
def back(n):
    t=B.tex(n)[:,::-1]; h,w=t.shape[:2]; a=(t[:,:,3]>.5).astype(np.uint8); ys,xs=np.where(a); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); sz=x1-x0
    rim=int(sz*(.085 if n=='roundShield' else .068)); dist=cv2.distanceTransform(a,cv2.DIST_L2,5); inn=(dist>rim).astype(np.float32); inn=cv2.GaussianBlur(inn,(0,0),1.2)
    d=door(w,h); dw=int(sz*1.04); 
    if n=='roundShield': dh=int(dw*1.06); d=cv2.resize(d,(dw,dh),interpolation=cv2.INTER_CUBIC)
    else: e0=d; d=np.vstack([e0[0:415],e0[138:380],e0[380:512]]); dh=int(dw*d.shape[0]/410*1.02); d=cv2.resize(d,(dw,dh),interpolation=cv2.INTER_CUBIC)
    B0=np.zeros((h,w,3),np.float32); ox=x0-int(sz*.02); oy=y0-(int(sz*.02) if n=='roundShield' else -int(sz*.02)); hh=min(d.shape[0],h-oy); ww=min(d.shape[1],w-ox); B0[oy:oy+hh,ox:ox+ww]=d[:hh,:ww]
    # 테두리 안쪽에 지는 그늘
    sh=np.clip((dist-rim)/(sz*.13),0,1)[:,:,None]; B0=np.clip(B0*1.35,0,1)*(.42+.58*sh)
    line=np.exp(-((dist-rim)/3.2)**2)[:,:,None]; out=t.copy(); out[:,:,:3]=out[:,:,:3]*.82*(1-inn[:,:,None])+B0*inn[:,:,None]; out[:,:,:3]*=1-.9*line; return out
def grip():
    t=B.tex('longbow'); c=t[942:1106,404:470]; return c
def strap(img,f,p0,p1,wd):
    """팔뚝을 감는 가죽끈: p0→p1 (화면 픽셀)"""
    cv=np.zeros((H*2,W*2,4),np.float32); B.line(cv,p0,p1,wd+3,wd+3,(.05,.035,.03)); B.line(cv,p0,p1,wd,wd,(.33,.19,.11)); t=nz(p1-p0); m=np.array([-t[1],t[0]]); m=m if m[1]<0 else -m
    B.line(cv,p0+m*wd*.3,p1+m*wd*.3,wd*.2,wd*.2,(.47,.29,.17)); L=np.linalg.norm(p1-p0)
    for s in (1,-1):
        for i in range(int(L/11)): a=p0+t*(5+i*11)+m*s*wd*.36; B.line(cv,a,a+t*5,1.3,1.3,(.72,.52,.33))
    return over(img,B.down(cv))
FR={
 'idle':dict(c=(-.64,.46,.62),d=(.16,1,.04),e=(1,0,-.35),hold=.98,ha=4),
 'guard':dict(c=(-.27,.15,.55),d=(.06,1,.05),e=(1,0,-.12),hold=1.05,ha=0),
 'bash':dict(c=(-.1,.16,.6),d=(.2,1,-.12),e=(1,0,.1),hold=.9,ha=0),
}
SZ={'kiteShield':(.5,.78,0),'roundShield':(.5,.64,0)}
def make(n,k):
    B.CX=-.35; F=FR[k]; at,ln,ox=SZ[n]; C=S3(*F['c']); w,f=sheet(back(n),C,F['d'],F['e'],at,ln,ox); d=nz(F['d']); e=nz(np.array(F['e'])-d*np.dot(F['e'],d))
    G=C+e*.035+d*(.03 if n=='kiteShield' else .0); g=grip(); gw,_=sheet(g,G+np.array([0,0,.03]),d,e,.5,.15,0); p=B.pj(G+np.array([0,0,.03])); q=B.pj(G+d*.02)-B.pj(G); want=np.degrees(np.arctan2(q[1],q[0])); b=None
    # 자세 자료는 무기 그림판(0.1) 기준이다
    B.CX=.1; bd=bardir('s1')*np.array([-1,1]); have=np.degrees(np.arctan2(bd[1],bd[0])); import archer; h,fl,o=archer.arm('s1'); left,lf=(archer.warp(x,o,F['hold']*.46/.62,want-have+F['ha'],True,p,(W,H)) for x in (h,fl)); B.CX=-.35
    out=np.zeros((H,W,4),np.float32); out=over(out,w); m=left[:,:,3]; gm=gw[:,:,3]
    sh=cv2.GaussianBlur(np.roll(np.maximum(m,gm),(22,14),(0,1)),(0,0),16); out[:,:,:3]*=(1-.6*np.clip(sh,0,1))[:,:,None]
    # 손잡이 양 끝의 쇠
    out=over(out,shaded(gw,m)); 
    im=np.asarray(Image.open(f'{ASSETS}fps/dungeon_door.webp').convert('RGB')).astype(np.float32)/255; r=im[103:138,266:300]*1.25; r=np.dstack([r,np.ones(r.shape[:2])]).astype(np.float32); r[:2,:,:3]=r[-2:,:,:3]=.05; r[:,:2,:3]=r[:,-2:,:3]=.05; r=np.pad(r,((3,3),(3,3),(0,0)))
    for s in (1,-1): pl,_=sheet(np.clip(r,0,1),G+d*s*.082+np.array([0,0,.032]),d,e,.5,.05,0); out=over(out,pl)
    out=over(out,solid(lf)); out=over(out,shaded(gw,m)*np.array([1,1,1,1])) if False else out
    out=over(out,left)
    return out
