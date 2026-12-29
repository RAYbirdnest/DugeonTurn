import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np,sys,os,json
from PIL import Image
FR=['idle','guard','r1','r2','r3','s1','s2']; H,W=1024,1280; PX,PY=320,420
def hands(k):
    im=np.asarray(Image.open(f'{ROOT}/parts/{k}_hand0.webp')).astype(np.float32)/255; return im
WEAP=json.load(open(f'{ROOT}/weap.json'))
HAND={k:hands(k) for k in FR}
def fill(k):
    # 손가락과 손바닥 사이: 자루가 가늘어도 뒤가 비치지 않게 그늘진 살로 메운다
    a=(HAND[k][:,:,3]>.5).astype(np.uint8); g=(np.asarray(Image.open(f'{ROOT}/parts/{k}_weapon.webp'))[:,:,3]>90).astype(np.uint8); el=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(75,75)); c=cv2.morphologyEx(a,cv2.MORPH_CLOSE,el); return cv2.GaussianBlur(((c>0)&(a==0)&(cv2.dilate(g,np.ones((9,9)))>0)).astype(np.float32),(0,0),1.2)
FILL={k:fill(k) for k in FR}
def over(dst,src):
    a=src[:,:,3:4]; A=a+dst[:,:,3:4]*(1-a); c=(src[:,:,:3]*a+dst[:,:,:3]*dst[:,:,3:4]*(1-a))/np.maximum(A,1e-5); return np.dstack([c,A])
def make(n,k):
    import bows; bows.CX=.1; p=bows.P['longsword/'+k]; q=WEAP[n]; w,_=bows.sheet(bows.tex(n),bows.S3(*p['g']),p['d'],p.get('e',[1,0,0]),q['at'],q['len']*1.18,q.get('ox',0)); h=np.pad(HAND[k],((PY,0),(PX,PX),(0,0))); m=h[:,:,3]
    out=np.zeros((H+PY,W+2*PX,4),np.float32); f=np.zeros_like(out); f[:,:,:3]=np.array([92,48,30])/255; f[:,:,3]=np.pad(FILL[k],((PY,0),(PX,PX))); out=over(out,f)
    # 손 그림자: 무기에 손의 그늘이 지고, 닿은 곳에 잉크선이 남는다
    sh=cv2.GaussianBlur(np.roll(m,(8,5),(0,1)),(0,0),7); line=cv2.GaussianBlur(cv2.dilate((m>.5).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))),(0,0),.8)
    w=w.copy(); w[:,:,:3]*=(1-.55*np.clip(sh,0,1))[:,:,None]; w[:,:,:3]=w[:,:,:3]*(1-line[:,:,None]*.88)+np.array([.05,.035,.03])*line[:,:,None]*.88
    return over(over(out,w),h)
