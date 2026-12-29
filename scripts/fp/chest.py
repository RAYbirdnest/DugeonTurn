# 상자 열기: 널판과 쇠띠는 게임의 나무문 그림에서 가져와 상자에 입히고, 두 손으로 뚜껑을 들어 올린다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np,os
from PIL import Image,ImageDraw
import bows as B
from bows import over,place,W,H
PITCH=.56
def cam(v): c,s=np.cos(PITCH),np.sin(PITCH); x,y,z=v; return np.array([x,y*c-z*s,y*s+z*c])
D=np.asarray(Image.open(f'{ASSETS}fps/dungeon_door.webp').convert('RGB')).astype(np.float32)/255
P0=D[142:376,:410]; P1=np.vstack([P0,P0[::-1],P0]); PL=np.rot90(P1)  # 널판이 가로로 눕는다 (세로 512, 가로 702)
BAND=np.rot90(D[103:138,:512])                        # 세로 쇠띠 (512 x 35)
def quad(cv,tex,pts,shade):
    """tex를 네 점(왼위 · 오른위 · 오른아래 · 왼아래, 공간)에 붙인다. shade: 위 · 아래 밝기"""
    q=np.float32([B.pj(cam(p))*2 for p in pts]); h,w=tex.shape[:2]; M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),q); t=tex*np.linspace(shade[0],shade[1],h)[:,None,None]; t=np.dstack([t,np.ones((h,w),np.float32)]).astype(np.float32); r=cv2.warpPerspective(t,M,(W*2,H*2),flags=cv2.INTER_LINEAR); a=r[:,:,3:4]; cv[:]=r+cv*(1-a)
def edge(cv,pts,w=3.2):
    for a,b in zip(pts,pts[1:]): B.line(cv,B.pj(cam(a)),B.pj(cam(b)),w,w,(.05,.035,.03))
CW,CD,CH=.62,.36,.2; Y=-.5; Z=-.66; HX=[-.27,-.1,.1,.27]
def wood(x0,x1,v0,v1): h,w=PL.shape[:2]; a=PL[int(v0*h):max(int(v1*h),int(v0*h)+2), int(x0*w):int(x1*w)]; return a
def lid(open_,k=1.):
    """뚜껑 단면의 점 (y,z) 목록: 앞 모서리 → 꼭대기 → 뒤 경첩"""
    hy,hz=Y+CH/2,Z-CD/2; o=[]
    for i in range(13):
        a=np.pi*i/12; p=np.array([CD/2+np.cos(a)*CD/2*k,np.sin(a)*CD/2*.62*k]); c,s=np.cos(open_),np.sin(open_); o.append((hy+p[1]*c+p[0]*s,hz+p[0]*c-p[1]*s))
    return o
def box(cv,open_):
    x0,x1=-CW/2,CW/2; yt,yb=Y+CH/2,Y-CH/2; zf,zb=Z+CD/2,Z-CD/2; prof=lid(open_); mid=np.array([.5*(prof[0][0]+prof[-1][0]),.5*(prof[0][1]+prof[-1][1])])
    inside=open_>.02
    if inside:
        # 뚜껑 안쪽과 상자 속
        quad(cv,wood(0,1,.1,.6),[(x0,prof[0][0],prof[0][1]),(x1,prof[0][0],prof[0][1]),(x1,prof[-1][0],prof[-1][1]),(x0,prof[-1][0],prof[-1][1])],(.62,.3))
        for x in HX: quad(cv,BAND[100:400],[(x-.02,prof[0][0],prof[0][1]),(x+.02,prof[0][0],prof[0][1]),(x+.02,prof[-1][0],prof[-1][1]),(x-.02,prof[-1][0],prof[-1][1])],(.8,.4))
        edge(cv,[(x0,*prof[0]),(x1,*prof[0]),(x1,*prof[-1]),(x0,*prof[-1]),(x0,*prof[0])])
        quad(cv,wood(0,1,0,.4),[(x0,yt,zb),(x1,yt,zb),(x1,yb,zb),(x0,yb,zb)],(.42,.16)); t=.022
        quad(cv,wood(0,.5,0,.4),[(x0+t,yt,zf),(x0+t,yt,zb),(x0+t,yb,zb),(x0+t,yb,zf)],(.42,.14)); quad(cv,wood(0,.5,.3,.7),[(x1-t,yt,zb),(x1-t,yt,zf),(x1-t,yb,zf),(x1-t,yb,zb)],(.42,.14))
        quad(cv,wood(0,1,.4,.8),[(x0,yb,zb),(x1,yb,zb),(x1,yb,zf),(x0,yb,zf)],(.16,.12))
        # 윗테
        for a in ([(x0,yt,zb),(x0+t,yt,zb),(x0+t,yt,zf),(x0,yt,zf)],[(x1-t,yt,zb),(x1,yt,zb),(x1,yt,zf),(x1-t,yt,zf)],[(x0,yt,zf-t),(x1,yt,zf-t),(x1,yt,zf),(x0,yt,zf)]): quad(cv,wood(.1,.9,.02,.09),a,(1.,1.)); edge(cv,a+[a[0]],2)
    f=[(x0,yt,zf),(x1,yt,zf),(x1,yb,zf),(x0,yb,zf)]; quad(cv,wood(0,1,.0,.405),f,(1.5,.75))
    for x in HX: quad(cv,BAND[60:260],[(x-.021,yt,zf+.006),(x+.021,yt,zf+.006),(x+.021,yb,zf+.006),(x-.021,yb,zf+.006)],(1.55,.9)); edge(cv,[(x-.021,yt,zf+.006),(x-.021,yb,zf+.006)],1.6); edge(cv,[(x+.021,yt,zf+.006),(x+.021,yb,zf+.006)],1.6)
    edge(cv,f+[f[0]])
    r=D[222:322,418:496]; 
    if open_<.02 or True:
        s=.06; q=[(-s,yt+.0,zf+.012),(s,yt+.0,zf+.012),(s,yt-.15,zf+.012),(-s,yt-.15,zf+.012)]; R=np.dstack([r*1.5,(cv2.GaussianBlur(((r.max(2)-r.min(2))<.075).astype(np.float32),(0,0),1)>.55).astype(np.float32)]); m=np.zeros(r.shape[:2],np.uint8); cv2.circle(m,(40,30),25,1,-1); cv2.ellipse(m,(41,61),(35,37),0,0,360,1,-1); hole=np.zeros_like(m); cv2.ellipse(hole,(42,62),(23,25),0,0,360,1,-1); cv2.circle(hole,(40,30),25,0,-1); R[:,:,3]=m*(1-hole); R=R.astype(np.float32); R[:,:,:3]*=R[:,:,3:4]; M=cv2.getPerspectiveTransform(np.float32([[0,0],[78,0],[78,100],[0,100]]),np.float32([B.pj(cam(p))*2 for p in q])); u=cv2.warpPerspective(R,M,(W*2,H*2),flags=cv2.INTER_LINEAR); cv[:]=u+cv*(1-u[:,:,3:4])
    # 뚜껑 겉: 눈에 보이는 조각만
    eye=np.array([0,0,0.]); o=[]
    for i in range(12):
        (ya,za),(yb2,zb2)=prof[i],prof[i+1]; n=np.array([0,-(zb2-za),(yb2-ya)]); c=np.array([0,(ya+yb2)/2,(za+zb2)/2]); out=np.array([0,c[1]-mid[0],c[2]-mid[1]]); n=n if n@out>0 else -n
        if n@(eye-c)>0: o.append((np.linalg.norm(c),i,n/np.linalg.norm(n)))
    for _,i,n in sorted(o,reverse=True):
        (ya,za),(yb2,zb2)=prof[i],prof[i+1]; l=1.0+.75*max(0,n[1]*.8+n[2]*.35); v=i/12
        quad(cv,wood(0,1,.55*v,.55*v+.046),[(x0,yb2,zb2),(x1,yb2,zb2),(x1,ya,za),(x0,ya,za)],(l,l)); 
        P2=lid(open_,1.045); (ya,za),(yb2,zb2)=P2[i],P2[i+1]
        for x in HX: quad(cv,BAND[30+i*36:30+i*36+37],[(x-.021,yb2,zb2),(x+.021,yb2,zb2),(x+.021,ya,za),(x-.021,ya,za)],(l,l)); edge(cv,[(x-.021,yb2,zb2),(x-.021,ya,za)],1.6); edge(cv,[(x+.021,yb2,zb2),(x+.021,ya,za)],1.6)
    vis=sorted(i for _,i,_ in o)
    if vis:
        a,b=vis[0],vis[-1]+1; edge(cv,[(x0,*prof[j]) for j in range(a,b+1)]); edge(cv,[(x1,*prof[j]) for j in range(a,b+1)]); edge(cv,[(x0,*prof[a]),(x1,*prof[a])]); edge(cv,[(x0,*prof[b]),(x1,*prof[b])])
    return prof
def make(n,k):
    B.CX=0.; op={'1':0.,'2':.62,'3':1.42}[k]; cv=np.zeros((H*2,W*2,4),np.float32); prof=box(cv,op); c=np.clip(B.down(cv),0,1); out=c.copy()
    if op>0:
        g=np.zeros((H,W),np.float32); p=B.pj(cam((0,Y+.02,Z))); cv2.ellipse(g,(int(p[0]),int(p[1])),(330,190),0,0,360,1.,-1); g=cv2.GaussianBlur(g,(0,0),80)*(.5 if k=='2' else 1.); yf=int(B.pj(cam((0,Y+CH/2,Z+CD/2)))[1]); g[yf:]*=.25; g=g[:,:,None]*c[:,:,3:4]; out[:,:,:3]=np.clip(out[:,:,:3]*(1+g*.9)+g*np.array([.55,.33,.08])*.75,0,1)
    if k=='3': pts=[((-.24,Y+CH/2+.012,Z+CD/2),1.15,-8,True),((.12,Y+.1,Z+.02),1.0,4,False)]
    else: pts=[((s*.2,prof[0][0]+.012,prof[0][1]),1.2,(-10 if s<0 else 10),s<0) for s in (-1,1)]
    for v,s,a,mir in pts:
        q=B.pj(cam(v)); h,_=place('r2',q+np.array([10 if mir else -10,34]),s,a,mir,True); m=h[:,:,3]; sh=cv2.GaussianBlur(np.roll(m,(16,8),(0,1)),(0,0),12); out[:,:,:3]*=(1-.5*np.clip(sh,0,1))[:,:,None]
        out=over(out,h)
    return out
