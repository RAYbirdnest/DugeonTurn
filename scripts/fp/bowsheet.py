# 활 · 석궁 · 책 통그림: 제미나이가 그린 여섯 칸 한 장(scripts/fp/sheets/<이름>.webp, 초록 배경)을 칸별로 잘라 배경을 뺀다
# 석궁 칸: a1 들고 있기 · a2 겨누기 · a3 쏜 직후 / a4 크랭크 감기 · a5 볼트 얹기 · a6 막기
# 책 칸: a1 들고 있기 · a2 책장 넘기기 · a3 기운 모으기 / a4 손바닥으로 쏘기 · a5 들어 올리기 · a6 막기
# 활 칸: a1 들고 있기 · a2 화살 걸기 · a3 반쯤 당기기 / a4 끝까지 당기기 · a5 쏜 직후 · a6 막기
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT)
import cv2,numpy as np
from PIL import Image
SPAN=1.24; UP=1.35   # 한 칸이 담는 크기(화면 높이의 몇 배) · 또렷하게 키우는 배율
MID={'crossbow':{'a6':(.13,.06),'':(.2,.06)},'grimoire':{'a6':(.04,.06),'':(.08,.06)}}; BOW={'a6':(.14,.06),'':(.3,.06)}   # 칸의 가운데가 겨누는 곳에서 떨어진 자리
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
# 책: 두 팔이 뻗는 기울기 (아래로 1 갈 때 옆으로 가는 만큼) · 칸 밖으로 이어 그리는 폭
ARMS={'a1':(.45,.8),'a2':(.45,.7),'a3':(.45,.75),'a4':(.6,.65),'a5':(.45,.45),'a6':(.45,.4)}; PAD=110
# 왼소매가 거의 안 보이는 칸에는 a5의 온전한 소매를 옮겨 붙인다: 소맷단 윗선의 왼쪽 끝과 오른쪽 끝 (832픽셀 칸)
CUFF={'a5':((54,710),(150,745)),'a1':((13,764),(133,799)),'a2':((13,764),(133,799)),'a3':((-27,776),(93,811)),'a4':((-37,773),(77,824))}
def reach(p,k):
    """칸 끝에서 잘린 팔을 뻗은 방향으로 이어 그린다 (휴대폰에서는 더 올려 그리므로 잘린 끝이 보인다)"""
    H,W=p.shape[:2]; y,x=np.mgrid[0:H+PAD,-PAD:W+PAD].astype(np.float32); ls,rs=ARMS[k]; L=x<W/2; e=5.; down=np.maximum(0,y-(H-1-e)); t=np.where(L,np.maximum(down,(e-x)/ls),np.maximum(down,(x-(W-1-e))/rs)); t=np.maximum(t,0)
    return cv2.remap(p,np.where(L,x+ls*t,x-rs*t).astype(np.float32),(y-t).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
def sleeve(p,k,src):
    """src: a5를 이어 그린 것. 소맷단 윗선이 맞도록 돌리고 키워 덮는다"""
    (a,b),(c,d)=[np.array(CUFF[x],float)+[PAD,0] for x in ('a5',k)]; u,v=b-a,d-c; z=complex(*v)/complex(*u); R=np.array([[z.real,-z.imag],[z.imag,z.real]]); M=np.hstack([R,(c-R@a)[:,None]])
    def below(im,a,b,more,far):
        """윗선 아래쪽이면 1"""
        h,w=im.shape[:2]; y,x=np.mgrid[0:h,0:w].astype(np.float32); return (np.clip(((x-a[0])*(a[1]-b[1])+(y-a[1])*(b[0]-a[0]))/np.hypot(*(b-a))+more,0,1)*(x<far))[:,:,None]
    H,W=p.shape[:2]; s=src*below(src,a,b,4,W*.42); s=cv2.warpAffine(s.astype(np.float32),M,(W,H),flags=cv2.INTER_CUBIC); s=np.clip(s,0,1)
    old=p*(1-below(p,c,d,1,d[0]+30)); return s+old*(1-s[:,:,3:4])
def make(n):
    """칸마다 (그림, 겨누는 곳에서 잰 왼쪽 위 자리). 배율은 화면 높이 = unit 픽셀"""
    im=np.asarray(Image.open(path(n)).convert('RGB')); H,W=im.shape[:2]; arm=None; vx=[(0,0)]+lines(im,0,3)+[(W,W)]; hy=[(0,0)]+lines(im,1,2)+[(H,H)]; S=W/3; unit=S/SPAN; out={}
    for i in ([4,0,1,2,3,5] if n=='grimoire' else range(6)):
        k=f'a{i+1}'; x,y=i%3,i//3; x0,x1=vx[x][1]+(3 if x else 0),vx[x+1][0]-(3 if x<2 else 0); y0,y1=hy[y][1]+(3 if y else 0),hy[y+1][0]-(3 if y<1 else 0); q=cut(im[y0:y1,x0:x1]).astype(np.float32); q=clean(q) if n=='crossbow' else q; p=q.copy(); p[:,:,:3]*=q[:,:,3:4]
        # 팔과 활이 칸 끝에서 끊기지 않게 아래와 오른쪽 끝을 조금 늘린다 (휴대폰 화면 바닥에 닿는 만큼)
        wide=PAD if n=='grimoire' else 0; p=reach(p.astype(np.float32),k) if wide else cv2.copyMakeBorder(p,0,56,0,40,cv2.BORDER_REPLICATE)
        if wide:
            if k=='a5': arm=p
            elif k in CUFF: p=sleeve(p,k,arm)
        p=cv2.resize(p.astype(np.float32),None,fx=UP,fy=UP,interpolation=cv2.INTER_CUBIC); p=np.clip(p+(p-cv2.GaussianBlur(p,(0,0),1.3))*.55,0,1); a=p[:,:,3:4]; p[:,:,:3]=np.clip(p[:,:,:3]/np.maximum(a,1e-3),0,1); m=MID.get(n,BOW); mx,my=m.get(k,m[''])
        out[k]=(p,(round(((x0-wide-x*S)/unit+mx-SPAN/2)*unit*UP),round(((y0-y*(H/2))/unit+my-SPAN/2)*unit*UP)))
    return out,unit*UP
