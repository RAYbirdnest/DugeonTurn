# 활 · 석궁 통그림: 제미나이가 그린 여섯 칸 한 장(scripts/fp/sheets/<이름>.webp, 초록 배경)을 칸별로 잘라 배경을 뺀다
# 석궁 칸: a1 들고 있기 · a2 겨누기 · a3 쏜 직후 / a4 크랭크 감기 · a5 볼트 얹기 · a6 막기
# 활 칸: a1 들고 있기 · a2 화살 걸기 · a3 반쯤 당기기 / a4 끝까지 당기기 · a5 쏜 직후 · a6 막기
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT)
import cv2,numpy as np
from PIL import Image
SPAN=1.24; UP=1.35   # 한 칸이 담는 크기(화면 높이의 몇 배) · 또렷하게 키우는 배율
MID={'crossbow':{'a6':(.13,.06),'':(.2,.06)}}; BOW={'a6':(.14,.06),'':(.3,.06)}   # 칸의 가운데가 겨누는 곳에서 떨어진 자리
def path(n): return f'{ROOT}/sheets/{n}.webp'
def lines(im,axis,n):
    """검은 구분선의 자리"""
    d=im.max(2).astype(np.float32).mean(axis); L=len(d); o=[]
    for i in range(1,n): c=L*i//n; w=L//60; q=d[c-w:c+w]; k=np.where(q<q.min()+40)[0]; o.append((c-w+k.min(),c-w+k.max()+1))
    return o
def cut(c):
    """초록 배경을 빼고 번진 초록빛을 걷는다"""
    c=c.astype(np.float32); r,g,b=c[:,:,0],c[:,:,1],c[:,:,2]; ex=g-np.maximum(r,b); a=1-np.clip((ex-14)/200,0,1); a=np.clip((a-.1)/.86,0,1)
    f=(c-(1-a)[:,:,None]*np.array([0,255,0]))/np.maximum(a,.05)[:,:,None]; f[:,:,1]=np.minimum(f[:,:,1],np.maximum(f[:,:,0],f[:,:,2])+4); f=np.clip(f,0,255)/255
    # 배경과 섞인 가장자리와 가는 시위: 남은 초록을 붉은빛에 맞춰 낮춘다
    mixed=cv2.dilate(((ex>14)&(a>.02)).astype(np.uint8),np.ones((3,3),np.uint8))>0; f[:,:,1]=np.where(mixed,np.minimum(f[:,:,1],f[:,:,0]*.9+.01),f[:,:,1]); f[:,:,2]=np.where(mixed,np.minimum(f[:,:,2],f[:,:,0]*.86+.03),f[:,:,2])
    # 손과 활에 이어지지 않은 점과 표시는 배경이다
    nb,lb,st,_=cv2.connectedComponentsWithStats((a>.5).astype(np.uint8),connectivity=8); keep=np.isin(lb,[i for i in range(1,nb) if st[i][4]>a.size*.004]).astype(np.uint8); keep=cv2.dilate(keep,np.ones((5,5),np.uint8)); return np.dstack([f,a*keep])
def clean(q):
    """배경빛이 스민 작은 점: 노란 연두는 살빛으로, 옅은 연두는 쇳빛으로"""
    r,g,b=q[:,:,0].copy(),q[:,:,1].copy(),q[:,:,2].copy(); hot=(g>r*.8)&(b<g*.62)&(g>.25)&(q[:,:,3]>.02); pale=(g>r*.95)&(g>b*1.06)&~hot&(q[:,:,3]>.02)
    q[:,:,1]=np.where(hot,r*.72,q[:,:,1]); q[:,:,2]=np.where(hot,r*.54,q[:,:,2]); m=(r+b)/2
    for i in range(3): q[:,:,i]=np.where(pale,m,q[:,:,i])
    return q
def make(n):
    """칸마다 (그림, 겨누는 곳에서 잰 왼쪽 위 자리). 배율은 화면 높이 = unit 픽셀"""
    im=np.asarray(Image.open(path(n)).convert('RGB')); H,W=im.shape[:2]; vx=[(0,0)]+lines(im,0,3)+[(W,W)]; hy=[(0,0)]+lines(im,1,2)+[(H,H)]; S=W/3; unit=S/SPAN; out={}
    for i in range(6):
        k=f'a{i+1}'; x,y=i%3,i//3; x0,x1=vx[x][1]+(3 if x else 0),vx[x+1][0]-(3 if x<2 else 0); y0,y1=hy[y][1]+(3 if y else 0),hy[y+1][0]-(3 if y<1 else 0); q=cut(im[y0:y1,x0:x1]).astype(np.float32); q=clean(q) if n=='crossbow' else q; p=q.copy(); p[:,:,:3]*=q[:,:,3:4]
        # 팔과 활이 칸 끝에서 끊기지 않게 아래와 오른쪽 끝을 조금 늘린다 (휴대폰 화면 바닥에 닿는 만큼)
        p=cv2.copyMakeBorder(p,0,56,0,40,cv2.BORDER_REPLICATE)
        p=cv2.resize(p,None,fx=UP,fy=UP,interpolation=cv2.INTER_CUBIC); p=np.clip(p+(p-cv2.GaussianBlur(p,(0,0),1.3))*.55,0,1); a=p[:,:,3:4]; p[:,:,:3]=np.clip(p[:,:,:3]/np.maximum(a,1e-3),0,1); m=MID.get(n,BOW); mx,my=m.get(k,m[''])
        out[k]=(p,(round(((x0-x*S)/unit+mx-SPAN/2)*unit*UP),round(((y0-y*(H/2))/unit+my-SPAN/2)*unit*UP)))
    return out,unit*UP
