# 활쏘기에 쓰는 조각: 왼손이 쥔 활 (시위 없음) · 시위를 건 오른손 · 화살. 시위와 화살은 게임이 매 순간 맞춰 그린다 (render/fpsBow.ts)
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np
import compose as C, bows as B
from compose import over
HP=1024/1.3; W,H=2000,2300; CX,CY=1000,1150   # 쥔 곳이 그림판 가운데에 온다
Z=.68; BOW={'longbow':(.86,-.1),'recurveBow':(.76,-.1)}
def arm(k):
    """손 + 길게 이은 소매, 손가락 사이를 메운 살, 쥔 곳의 픽셀"""
    C.R=1500 if k=='s1' else 520; h=over(C.sleeve(k),C.big(C.HAND[k])); f=np.pad(C.FILL[k],((C.T,C.B),(C.L,C.R))); g=B.P['longsword/'+k]['g']; return h,f,np.array([C.L+640+(g[0]-.1)*HP,C.T+(g[1]+.5)*HP])
def warp(im,s,scale,deg,mirror,to=None,size=None):
    W,H=size or (2000,2300); to=np.array([CX,CY]) if to is None else to; a=np.deg2rad(deg); M=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*scale@np.diag([-1 if mirror else 1,1]); A=np.hstack([M,(to-M@s)[:,None]])
    if im.ndim==2: return cv2.warpAffine(im,A,(W,H))
    p=im.copy(); p[:,:,:3]*=im[:,:,3:4]; q=np.clip(cv2.warpAffine(p,A,(W,H),flags=cv2.INTER_CUBIC),0,1); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4); return np.clip(q,0,1)
def solid(f): q=np.zeros((*f.shape,4),np.float32); q[:,:,:3]=np.array([92,48,30])/255; q[:,:,3]=f; return q
def bow(n):
    """곧게 선 활 · 활을 쥔 왼손 · 시위를 거는 위 · 아래 끝의 자리 (쥔 곳에서)"""
    ln,ox=BOW[n]; im,(y0,y1)=B.bowtex(n); full=B.tex(n); sx=np.where(full[full.shape[0]//2,:,3]>.4)[0].max()-3
    keep=(B.PX,B.PY,B.W,B.H,B.CX); B.W,B.H=W,H; B.PX,B.PY,B.CX=CX-640,CY-.5*HP,0.
    w,f=B.sheet(im,B.S3(0,0,Z),(0,1,0),(.6,0,.8),.5,ln*1.18,ox); t=[B.pj(f(sx,y))-np.array([CX,CY]) for y in (y0+(y1-y0)*.045,y1-(y1-y0)*.045)]; B.PX,B.PY,B.W,B.H,B.CX=keep
    h,fl,s=arm('s1'); left=warp(h,s,.46/Z,-39,True); lf=warp(fl,s,.46/Z,-39,True); m=left[:,:,3]
    return over(solid(lf),B_shaded(w,m)),left,t
def B_shaded(w,m):
    sh=cv2.GaussianBlur(np.roll(m,(8,5),(0,1)),(0,0),7); ln=cv2.GaussianBlur(cv2.dilate((m>.5).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))),(0,0),.8); w=w.copy(); w[:,:,:3]*=(1-.55*np.clip(sh,0,1))[:,:,None]; w[:,:,:3]=w[:,:,:3]*(1-ln[:,:,None]*.88)+np.array([.05,.035,.03])*ln[:,:,None]*.88; return w
def pull():
    """시위를 건 오른손 · 그 손바닥 (시위는 손바닥과 손가락 사이를 지난다)"""
    h,fl,s=arm('s1'); return warp(h,s,.46/.62,20,False),solid(warp(fl,s,.46/.62,20,False))
def arrow():
    """옆에서 본 화살 (왼쪽이 오늬, 오른쪽이 촉). 1060x64: 길이 0.74m, 높이 0.0447m"""
    k=4; L,T=1060,64; cv=np.zeros((T*k,L*k,4),np.float32); m=T/2; ink=(.06,.04,.03)
    def poly(p,c): cv2.fillPoly(cv,[np.int32(np.round(np.array(p,float)*k*8))],(*c,1.),cv2.LINE_AA,3)
    r=4.6
    # 깃: 위는 바랜 깃, 아래는 붉은 깃
    for s,c,d in ((-1,(.80,.73,.60),(.52,.45,.35)),(1,(.55,.13,.10),(.30,.06,.05))):
        o=[(26,m+s*r*.6),(40,m+s*25),(58,m+s*27),(150,m+s*19),(186,m+s*r*.6)]; cc=np.array(o).mean(0); poly([(cc+(np.array(q)-cc)*[1.03,1.0]+[0,s*2.4]) for q in o]+[],ink); poly([(26,m),(186,m)]+o[::-1],ink) if False else None; poly(o,c)
        for i in range(12): x=40+i*11.5; y=np.interp(x,[26,40,58,150,186],[r*.6,25,27,19,r*.6]); poly([(x+6,m+s*r*.8),(x-3,m+s*y*.96),(x-1.9,m+s*y*.96),(x+7.2,m+s*r*.8)],d)
        for x in (84,127): y=np.interp(x,[58,150],[27,19]); poly([(x+7,m+s*9),(x-4,m+s*(y+3)),(x+2,m+s*(y+3))],ink)
    poly([(0,m-r-2.2),(L-70,m-r-2.2),(L-70,m+r+2.2),(0,m+r+2.2)],ink); poly([(3,m-r),(L-70,m-r),(L-70,m+r),(3,m+r)],(.50,.32,.18)); poly([(3,m-r*.75),(L-70,m-r*.75),(L-70,m-r*.1),(3,m-r*.1)],(.74,.54,.33)); poly([(3,m+r*.45),(L-70,m+r*.45),(L-70,m+r),(3,m+r)],(.33,.20,.11))
    # 오늬와 실 감은 자리
    poly([(0,m-r-1),(16,m-r-1),(16,m+r+1),(0,m+r+1)],(.16,.13,.12)); poly([(0,m-1.4),(9,m-1.4),(9,m+1.4),(0,m+1.4)],ink)
    for x in (20,190,L-92): poly([(x-1.5,m-r-1.6),(x+19.5,m-r-1.6),(x+19.5,m+r+1.6),(x-1.5,m+r+1.6)],ink); [poly([(x+i*4.6,m-r-.4),(x+i*4.6+3.2,m-r-.4),(x+i*4.6+3.2,m+r+.4),(x+i*4.6,m+r+.4)],(.70,.60,.44)) for i in range(4)]
    # 촉
    a=L-76; poly([(a-3,m-8),(a+16,m-17),(L,m),(a+16,m+17),(a-3,m+8)],ink); poly([(a,m-5.5),(a+17,m-13.5),(L-7,m-.4)],(.80,.82,.85)); poly([(a,m-5.5),(L-7,m-.2),(a,m+.5)],(.66,.68,.72)); poly([(a,m+5.5),(a+17,m+13.5),(L-7,m+.4)],(.42,.44,.48)); poly([(a,m-.2),(L-7,m),(a,m+5.5)],(.52,.54,.58))
    q=cv2.resize(cv,(L,T),interpolation=cv2.INTER_AREA); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4); return np.clip(q,0,1)
