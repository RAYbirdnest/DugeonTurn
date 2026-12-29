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
# 소매: 팔이 화면 안에서 끊기지 않게, 베는 손(r2)의 무늬 없는 소매를 곧게 펴서 어느 손에나 길게 이어 붙인다
L,T,R,B=320,700,520,420   # 그림판 둘레에 더 두는 자리 (왼 · 위 · 오른 · 아래)
AXIS={'idle':(1225,900,.53,.85,112),'guard':(1055,935,.45,.89,118),'r1':(1112,940,.24,.97,116),'r2':(893,950,.34,.94,110),'r3':(718,960,.52,.85,180),'s1':(1214,745,.9,.43,103),'s2':(1152,974,.745,.667,145)}
def unroll():
    h=HAND['r2']; p=np.array([825.,760]); u=np.array([.343,.939]); n=np.array([u[1],-u[0]]); e=[]
    al=h[:,:,3]
    for a in range(60,226,5):
        c=p+u*a; w=[]
        for s in (1,-1):
            q=0
            while q<200 and 0<=int(c[1]+s*n[1]*q)<H and al[int(c[1]+s*n[1]*q),int(c[0]+s*n[0]*q)]>.5: q+=1
            w.append(s*q)
        e.append((a,*w))
    e=np.array(e); hi=np.polyfit(e[:,0],e[:,1],1); lo=np.polyfit(e[:,0],e[:,2],1); A,Q=np.mgrid[75:222,0:256].astype(np.float32); b=(Q/255-.5)*2.1; mid=(np.polyval(hi,A)+np.polyval(lo,A))/2; hw=(np.polyval(hi,A)-np.polyval(lo,A))/2; d=mid+b*hw
    x=(p[0]+u[0]*A+n[0]*d).astype(np.float32); y=(p[1]+u[1]*A+n[1]*d).astype(np.float32); pm=h.copy(); pm[:,:,:3]*=h[:,:,3:4]; return cv2.remap(pm,x,y,cv2.INTER_LINEAR)
ROLL=unroll()
def sleeve(k):
    x0,y0,ux,uy,w=AXIS[k]; q=np.hypot(ux,uy); ux/=q; uy/=q; Y,X=np.mgrid[0:H+T+B,0:W+L+R].astype(np.float32); X-=L+x0; Y-=T+y0; a=X*ux+Y*uy; b=(X*uy-Y*ux)/(w*(1+.00035*a)); N=ROLL.shape[0]-1; t=np.mod(np.maximum(a,0),2*N); t=np.where(t>N,2*N-t,t); u=(b/2.1+.5)*255; ok=(a>0)&(np.abs(b)<1.05)
    r=cv2.remap(ROLL,u.astype(np.float32),t.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)*ok[:,:,None]; r[:,:,:3]/=np.maximum(r[:,:,3:4],1e-4); return np.clip(r,0,1)
def big(im):
    """1280x1024 그림을 넓은 그림판에. 잘린 아래 끝과 오른쪽 끝은 소매와 섞이게 옅어진다"""
    im=im.copy(); im[:,:,3]*=np.clip((H-2-np.arange(H))/30,0,1)[:,None]*np.clip((W-2-np.arange(W))/30,0,1)[None,:]; return np.pad(im,((T,B),(L,R),(0,0)))
def make(n,k):
    global R
    import bows; R=1500 if k=='s1' else 520   # 옆으로 뻗는 팔은 화면 오른쪽 끝까지 닿게 더 길다
    out=sleeve(k)
    keep=(bows.PX,bows.PY,bows.W,bows.H,bows.CX); bows.PX,bows.PY,bows.W,bows.H,bows.CX=L,T,W+L+R,H+T+B,.1
    p=bows.P['longsword/'+k]; q=WEAP[n]; w,_=bows.sheet(bows.tex(n),bows.S3(*p['g']),p['d'],p.get('e',[1,0,0]),q['at'],q['len']*1.18,q.get('ox',0)); bows.PX,bows.PY,bows.W,bows.H,bows.CX=keep
    h=big(HAND[k]); m=h[:,:,3]; f=np.zeros_like(out); f[:,:,:3]=np.array([92,48,30])/255; f[:,:,3]=np.pad(FILL[k],((T,B),(L,R))); out=over(out,f)
    # 손 그림자: 무기에 손의 그늘이 지고, 닿은 곳에 잉크선이 남는다
    sh=cv2.GaussianBlur(np.roll(m,(8,5),(0,1)),(0,0),7); line=cv2.GaussianBlur(cv2.dilate((m>.5).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))),(0,0),.8)
    w=w.copy(); w[:,:,:3]*=(1-.55*np.clip(sh,0,1))[:,:,None]; w[:,:,:3]=w[:,:,:3]*(1-line[:,:,None]*.88)+np.array([.05,.035,.03])*line[:,:,None]*.88
    return over(over(out,w),h)
