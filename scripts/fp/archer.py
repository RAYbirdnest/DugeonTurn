# 손 그림에 긴 소매를 이어 붙이고, 뒤집거나 돌려 옮긴다 (방패를 든 왼팔에 쓴다)
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np
import compose as C, bows as B
from compose import over
HP=1024/1.3; W,H=2000,2300; CX,CY=1000,1150   # 쥔 곳이 그림판 가운데에 온다
def arm(k):
    """손 + 길게 이은 소매, 손가락 사이를 메운 살, 쥔 곳의 픽셀"""
    C.R=1500 if k=='s1' else 520; h=over(C.sleeve(k),C.big(C.HAND[k])); f=np.pad(C.FILL[k],((C.T,C.B),(C.L,C.R))); g=B.P['longsword/'+k]['g']; return h,f,np.array([C.L+640+(g[0]-.1)*HP,C.T+(g[1]+.5)*HP])
def warp(im,s,scale,deg,mirror,to=None,size=None):
    W,H=size or (2000,2300); to=np.array([CX,CY]) if to is None else to; a=np.deg2rad(deg); M=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*scale@np.diag([-1 if mirror else 1,1]); A=np.hstack([M,(to-M@s)[:,None]])
    if im.ndim==2: return cv2.warpAffine(im,A,(W,H))
    p=im.copy(); p[:,:,:3]*=im[:,:,3:4]; q=np.clip(cv2.warpAffine(p,A,(W,H),flags=cv2.INTER_CUBIC),0,1); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4); return np.clip(q,0,1)
