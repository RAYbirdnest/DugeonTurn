# 1인칭 손 + 무기 동작 그림을 다시 만든다: python3 scripts/fp/build.py [이름,이름 또는 all] [동작,동작]  (필요한 것: numpy, opencv-python, pillow)
# 새 무기는 public/assets/held/<이름>.webp를 넣고 weap.json에 쥐는 곳(at)과 길이(len)를 적은 뒤 돌린다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import json,re,shutil
import numpy as np; from PIL import Image; import compose,bows,shields,xbow,book,chest,archer,bowsheet
R=ASSETS+'fp/'; want=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1]!='all' else None; only=sys.argv[2].split(',') if len(sys.argv)>2 else None
TS=os.path.join(ROOT,'../../src/render/fpsSpots.ts')
SPOT=dict(re.findall(r"'([\w/]+)': (\[-?\d+, -?\d+\])",open(TS).read())) if os.path.exists(TS) else {}
def save(n,k,a,x=320,y=420):
    """빈 곳을 잘라 저장하고, 잘라 낸 자리(1280x1024 그림판에서의 왼쪽 위)를 적어 둔다. x · y: 그림판 왼쪽과 위에 더 둔 자리"""
    os.makedirs(R+n,exist_ok=True); im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)); b=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); im.crop(b).save(f'{R}{n}/{k}.webp',quality=82,method=4); SPOT[f'{n}/{k}']=f'[{b[0]-x}, {b[1]-y}]'
B5=['idle','b1','b2','b3','guard']; S3=['idle','guard','bash']; J=json.load(open(ROOT+'/weap.json')); two={'crossbow':xbow.make,'grimoire':book.make}; BOWS=['longbow','recurveBow']
for n in [x for x in J if x not in two and x not in BOWS]+list(two)+BOWS+['kiteShield','roundShield']:
    if want and n not in want: continue
    if only and (n in two or n in BOWS or 'Shield' in n): continue
    if not only: shutil.rmtree(R+n,ignore_errors=True)
    if n in two:
        bows.CX=.1
        for k in B5: save(n,k,two[n](n,k))
    elif n in BOWS and os.path.exists(bowsheet.path(n)):
        # 손과 활을 함께 그린 여섯 장 (자리는 겨누는 곳에서 잰다)
        for k in [k for k in SPOT if k.startswith(n+'/')]: del SPOT[k]
        o,u=bowsheet.make(n); SPOT[f'{n}/unit']=f'[{round(u)}, 0]'
        for k,(p,(x,y)) in o.items(): save(n,k,p,-x,-y)
    elif n in BOWS:
        # 활: 막는 그림 한 장 + 게임이 맞춰 그리는 조각 (자리는 쥔 곳에서 잰다)
        bows.CX=.1; save(n,'guard',bows.make(n,'guard')); b,_,t=archer.bow(n); save(n,'bow',b,archer.CX,archer.CY)
        for k,q in zip(('top','low'),t): SPOT[f'{n}/{k}']=f'[{round(q[0])}, {round(q[1])}]'
    elif 'Shield' in n:
        for k in S3: save(n,k,shields.make(n,k))
    else:
        for k in only or [x for x in compose.FR if x!='s2']: save(n,k,compose.make(n,k),compose.L,compose.T)
if not only and (not want or 'chest' in want):
    shutil.rmtree(R+'chest',ignore_errors=True)
    for k in '123': save('chest',k,chest.make('chest',k))
if not only and (not want or 'hand' in want):
    # 맨손: 지렛대 · 종 · 제단에 손을 뻗는다
    shutil.rmtree(R+'hand',ignore_errors=True); bows.CX=.1; save('hand','reach',bows.place('r2',bows.px(.12,.16),1.25,2,False,True)[0])
    p,q=archer.pull(); save('hand','pull',p,archer.CX,archer.CY); save('hand','palm',q,archer.CX,archer.CY); save('hand','hold',archer.bow('longbow')[1],archer.CX,archer.CY); save('hand','arrow',archer.arrow(),0,0)
head='// 동작 그림이 1280x1024 그림판에서 차지하는 자리 (왼쪽 위 끝, 픽셀). scripts/fp/build.py가 만든다: 손으로 고치지 않는다\n'
open(TS,'w').write(head+'export const SPOTS: Readonly<Record<string, readonly [number, number]>> = {\n'+''.join(f"  '{k}': {v},\n" for k,v in sorted(SPOT.items()))+'};\n')
print('끝')
