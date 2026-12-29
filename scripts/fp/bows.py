# 활: 왼손이 활을 들고 오른손이 시위를 당긴다. 합격한 손 그림을 뒤집거나 옮겨 쓰고, 활은 게임 그림에서 시위만 뗀 것을 원근에 맞춰 놓는다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import cv2,numpy as np,json,sys,os
from PIL import Image
from compose import HAND,FILL,over
P=json.load(open(f'{ROOT}/poses.json')); HP=1024/1.3; PX,PY=320,420; W,H=1280+2*PX,1024+PY; CX=.1; SLEEVE=262
def px(sx,sy): return np.array([PX+640+(sx-CX)*HP,PY+(sy+.5)*HP])
def S3(sx,sy,z): return np.array([sx*z,-sy*z,-z])
def pj(v): return px(v[0]/-v[2],-v[1]/-v[2])
def nz(v): v=np.asarray(v,float); return v/np.linalg.norm(v)
def bardir(k):
    g=S3(*P['longsword/'+k]['g']); d=nz(P['longsword/'+k]['d']); q=pj(g+d*.02)-pj(g); return q/np.linalg.norm(q)
def longer(h,k):
    # 옷소매가 그림판 아래에서 끊기지 않게, 같은 소매를 팔 방향으로 한 번 더 이어 붙인다 (그림판 밖까지)
    o=px(*P['longsword/'+k]['g'][:2]); a=h[:,:,3]>.5; ys,xs=np.where(a[H-30:H-6]); c=np.array([xs.mean(),H-18]) if len(xs) else o+np.array([0,300]); u=(c-o)/np.linalg.norm(c-o); return u
def place(k,to,scale=1.,ang=0.,mirror=False,extra=None):
    """손 그림을 쥔 곳이 to에 오게 옮긴다. ang: 시계 방향 기울기(도)"""
    h=np.pad(HAND[k],((PY,0),(PX,PX),(0,0))); f=np.pad(FILL[k],((PY,0),(PX,PX))); g=P['longsword/'+k]['g']; s=px(g[0],g[1])
    a=np.deg2rad(ang); R=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*scale; M=R@np.diag([-1 if mirror else 1,1]); t=to-M@s; A=np.hstack([M,t[:,None]])
    if extra: h=h.copy(); h[:,:,3]*=np.clip((H-3-np.arange(H))/26,0,1)[:,None]*np.clip((PX+1280-3-np.arange(W))/26,0,1)[None,:]
    pm=h.copy(); pm[:,:,:3]*=h[:,:,3:4]; q=cv2.warpAffine(pm,A,(W,H),flags=cv2.INTER_AREA if scale<1 else cv2.INTER_CUBIC)
    if extra:
        v=longer(np.pad(HAND[k],((PY,0),(PX,PX),(0,0))),k); u=v/np.linalg.norm(v); yy,xx=np.mgrid[0:H,0:W]; far=(xx-s[0])*u[0]+(yy-s[1])*u[1]; pm=pm*(np.clip((far-SLEEVE)/14,0,1)*np.clip((SLEEVE+190-far)/14,0,1))[:,:,None]; v=u*150
        for i in (1,2,3,4): A2=A.copy(); A2[:,2]+=M@(v*i); z=cv2.warpAffine(pm,A2,(W,H),flags=cv2.INTER_CUBIC); q=q+z*(1-q[:,:,3:4])
    q=np.clip(q,0,1); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4)
    return np.clip(q,0,1),cv2.warpAffine(f,A,(W,H))
def patch(k):
    # 칼자루가 지나가며 파인 자리를 둘레 색으로 메우고 바깥에 잉크선을 긋는다
    h=HAND[k].copy(); a=(h[:,:,3]>.5).astype(np.uint8); g=(np.asarray(Image.open(f'{ROOT}/parts/{k}_weapon.webp'))[:,:,3]>90).astype(np.uint8); near=cv2.dilate(g,np.ones((45,45)))
    q=P['longsword/'+k]['g']; gx=640+(q[0]-CX)*HP; near[:,:int(gx+20)]=0
    c=cv2.morphologyEx(a,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(121,121))); new=((c>0)&(near>0)).astype(np.uint8); new=new*(1-a); nb,lb,st,_=cv2.connectedComponentsWithStats(new); new=np.isin(lb,[i for i in range(1,nb) if st[i][4]>300]).astype(np.uint8); zone=cv2.dilate(new,np.ones((13,13)))&(c|a)
    rgb=(np.clip(h[:,:,:3],0,1)*255).astype(np.uint8); body=cv2.erode(a,np.ones((9,9))); hole=((zone>0)|((a==0)&(cv2.dilate(new,np.ones((25,25)))>0))).astype(np.uint8); fil=cv2.inpaint(rgb,hole,9,cv2.INPAINT_TELEA).astype(np.float32)/255
    al=cv2.morphologyEx(np.maximum(a,new).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9))); edge=al-cv2.erode(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))); z=cv2.GaussianBlur((zone>0).astype(np.float32),(0,0),1.2)[:,:,None]
    col=fil*(1-.9*cv2.GaussianBlur((edge*zone).astype(np.float32),(0,0),1)[:,:,None]); h[:,:,:3]=h[:,:,:3]*(1-z)+col*z; h[:,:,3]=np.maximum(h[:,:,3],cv2.GaussianBlur(new.astype(np.float32),(0,0),.8)*(new>0)); return h
HAND=dict(HAND); HAND['r2']=patch('r2')
def tex(n):
    im=np.asarray(Image.open(f'{ASSETS}held/{n}.webp').convert('RGBA')).astype(np.float32)/255; return im
def bowtex(n):
    im=tex(n).copy(); a=(im[:,:,3]>.3).astype(np.uint8); k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)); body=cv2.dilate(cv2.morphologyEx(a,cv2.MORPH_OPEN,k),np.ones((7,7))); im[:,:,3]*=cv2.GaussianBlur(body.astype(np.float32),(0,0),1); ys,xs=np.where(body>0); return im,(ys.min(),ys.max())
def sheet(im,G,d,e,at,ln,ox,shade=1.):
    h,w=im.shape[:2]; d=nz(d); e=nz(np.asarray(e)-d*np.dot(e,d)); LH=ln; LW=ln*w/h; C=G+d*(.5-at)*LH-e*ox*LW
    f=lambda x,y: C+e*(x/w-.5)*LW-d*(y/h-.5)*LH
    src=np.float32([[0,0],[w,0],[w,h],[0,h]]); dst=np.float32([pj(f(*q)) for q in src]); M=cv2.getPerspectiveTransform(src,dst); pm=im.copy(); pm[:,:,:3]*=im[:,:,3:4]*shade
    # 크게 줄어들 때 자글거리지 않게 두 배로 그려 줄인다
    S=np.diag([2,2,1.]); q=cv2.warpPerspective(pm,S@M,(W*2,H*2),flags=cv2.INTER_AREA if False else cv2.INTER_LINEAR); q=cv2.resize(q,(W,H),interpolation=cv2.INTER_AREA); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4); return np.clip(q,0,1),f
def ink(): return np.zeros((H*2,W*2,4),np.float32)
def line(cv,a,b,wa,wb,col):
    a,b=a*2,b*2; t=(b-a)/max(1e-6,np.linalg.norm(b-a)); n=np.array([-t[1],t[0]]); poly=np.int32(np.round(np.array([a+n*wa,b+n*wb,b-n*wb,a-n*wa])*16)); cv2.fillConvexPoly(cv,poly,(*col,1),cv2.LINE_AA,4)
def down(cv): q=cv2.resize(cv,(W,H),interpolation=cv2.INTER_AREA); q[:,:,:3]/=np.maximum(q[:,:,3:4],1e-4); return np.clip(q,0,1)
def string(cv,a,b,za,zb):
    w=lambda z:.0016/z*HP
    line(cv,a,b,w(za)+2.2,w(zb)+2.2,(.07,.05,.04)); line(cv,a,b,w(za),w(zb),(.74,.64,.46)); n=np.array([.5,-.3]); line(cv,a+n,b+n,w(za)*.35,w(zb)*.35,(.93,.86,.7))
def arrow(N,A,ln=.74):
    """N에서 A 쪽으로 ln 미터. 가까운 쪽이 깃, 먼 쪽이 촉"""
    cv=ink(); u=nz(A-N); r=.0042; T=N+u*ln; z=lambda v:-v[2]; n=24; pt=[N+u*ln*i/n for i in range(n+1)]
    def body(k,c,off=0.):
        for i in range(n): 
            a,b=pj(pt[i]),pj(pt[i+1]); t=nz(b-a); m=np.array([-t[1],t[0]]); m=m if m[1]<0 else -m
            wa,wb=r/z(pt[i])*HP*2,r/z(pt[i+1])*HP*2; line(cv,a+m*wa*off/2,b+m*wb*off/2,wa*k+(3 if k>1 else 0),wb*k+(3 if k>1 else 0),c)
    # 촉
    d=pj(T)-pj(pt[-2]); t=d/np.linalg.norm(d); m=np.array([-t[1],t[0]]); hd=N+u*(ln+.075); p0,p1=pj(T),pj(hd); w=.017/z(T)*HP
    for g,c in ((3,(.06,.05,.05)),(0,(.52,.54,.57))): cv2.fillConvexPoly(cv,np.int32(np.round(np.array([p1+t*g,p0+m*(w+g*.8)-t*g*.6,p0-m*(w+g*.8)-t*g*.6])*32)),(*c,1),cv2.LINE_AA,4)
    cv2.fillConvexPoly(cv,np.int32(np.round(np.array([p1,p0+m*w*.9,p0])*32)),(.78,.8,.82,1),cv2.LINE_AA,4)
    body(1.02,(.07,.045,.03)); body(.92,(.47,.3,.17)); body(.3,(.72,.52,.31),1.)
    # 깃 세 장
    for (ang,c) in ((200,(.42,.12,.1)),(90,(.78,.7,.56)),(-20,(.55,.16,.12))):
        a=np.deg2rad(ang); up=nz(np.array([0,1,0])-u*u[1]); rt=np.cross(u,up); o=up*np.sin(a)+rt*np.cos(a); q=[N+u*.035,N+u*.045+o*.017,N+u*.1+o*.013,N+u*.135]
        poly=np.array([pj(v) for v in q]); c0=poly.mean(0); cv2.fillPoly(cv,[np.int32(np.round((c0+(poly-c0)*1.12)*32))],(.07,.05,.04,1),cv2.LINE_AA,4); cv2.fillPoly(cv,[np.int32(np.round(poly*32))],(*c,1),cv2.LINE_AA,4)
        for i in range(1,5): a0=q[0]+(q[3]-q[0])*i/5; b0=a0+o*.012-u*.008; line(cv,pj(a0),pj(b0),.7,.7,tuple(x*.62 for x in c))
    return down(cv)
def shaded(w,m):
    sh=cv2.GaussianBlur(np.roll(m,(8,5),(0,1)),(0,0),7); ln=cv2.GaussianBlur(cv2.dilate((m>.5).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))),(0,0),.8); w=w.copy(); w[:,:,:3]*=(1-.55*np.clip(sh,0,1))[:,:,None]; w[:,:,:3]=w[:,:,:3]*(1-ln[:,:,None]*.88)+np.array([.05,.035,.03])*ln[:,:,None]*.88; return w
def solid(f): q=np.zeros((H,W,4),np.float32); q[:,:,:3]=np.array([92,48,30])/255; q[:,:,3]=f; return q
BOW={'longbow':(.5,.86,-.1),'recurveBow':(.5,.76,-.1)}
# g 활을 쥔 곳, d 활이 선 쪽, e 시위 쪽, n 시위를 쥔 곳(없으면 곧은 시위), hold (왼손 그림, 크기, 덧기울기), pull (오른손 그림, 크기, 기울기), aim 화살
FR={
 'idle':dict(g=(.18,.33,.62),d=(.34,.93,-.1),e=(.8,-.1,.6),n=(.47,.35,.44),hold=('s2',1.,4),pull=('r2',1.35,24),arrow=True),
 'b1':dict(g=(.1,.27,.64),d=(.24,.96,-.08),e=(.75,0,.66),n=(.36,.33,.42),hold=('s2',1.,0),pull=('r2',1.45,16),arrow=True),
 'b2':dict(g=(.06,.21,.68),d=(.2,.97,-.05),e=(.72,0,.7),n=(.36,.3,.35),hold=('s2',.95,-2),pull=('r2',1.7,12),arrow=True),
 'b3':dict(g=(.05,.22,.7),d=(.14,.98,-.12),e=(.7,0,.7),n=None,hold=('s2',.94,-5),pull=('r2',1.75,20),at=(.5,.36),arrow=False),
 'guard':dict(g=(-.3,.17,.52),d=(.88,.42,-.25),e=(-.3,-.9,.5),n=None,hold=('guard',1.,0),pull=None,arrow=False),
}
def make(n,k):
    F=FR[k]; at,ln,ox=BOW[n]; im,(y0,y1)=bowtex(n); G=S3(*F['g']); w,f=sheet(im,G,F['d'],F['e'],at,ln*1.18,ox); full=tex(n); sx=np.where(full[full.shape[0]//2,:,3]>.4)[0].max()-3
    t0,t1=f(sx,y0+(y1-y0)*.045),f(sx,y1-(y1-y0)*.045); N=S3(*F['n']) if F['n'] else None; out=np.zeros((H,W,4),np.float32)
    hk,hs,ha=F['hold']; d=nz(F['d']); q=pj(G+d*.02)-pj(G); want=np.degrees(np.arctan2(q[1],q[0])); b=bardir(hk)*np.array([-1,1]); have=np.degrees(np.arctan2(b[1],b[0])); left,lf=place(hk,pj(G),hs,want-have+ha,True)
    s=ink()
    if N is None: string(s,pj(t0),pj(t1),-t0[2],-t1[2])
    else: string(s,pj(t0),pj(N),-t0[2],-N[2]); string(s,pj(t1),pj(N),-t1[2],-N[2])
    s=down(s)
    out=over(out,solid(lf)); out=over(out,shaded(w,left[:,:,3])); out=over(out,left); out=over(out,s)
    if F['arrow']:
        A=G+d*.045+np.array([-.012,0,0]); out=over(out,arrow(N,A))
    if F['pull']:
        pk,ps,pa=F['pull']; to=pj(N) if N is not None else px(*F['at']); right,_=place(pk,to+np.array([26,10])*ps/1.4,ps,pa); out2=out.copy(); m=right[:,:,3]; sh=cv2.GaussianBlur(np.roll(m,(8,5),(0,1)),(0,0),6); out2[:,:,:3]*=(1-.45*np.clip(sh,0,1))[:,:,None]; out=over(out2,right)
    return out
