# 1인칭 손 + 무기 동작 그림을 다시 만든다: python3 scripts/fp/build.py [이름,이름]  (필요한 것: numpy, opencv-python, pillow)
# 새 무기는 public/assets/held/<이름>.webp를 넣고 weap.json에 쥐는 곳(at)과 길이(len)를 적은 뒤 돌린다
import os,sys
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT); ASSETS=os.path.join(ROOT,'../../public/assets/')
import json,shutil
import numpy as np; from PIL import Image; import compose,bows,shields,xbow,book,chest
R=ASSETS+'fp/'; want=sys.argv[1].split(',') if len(sys.argv)>1 else None
def save(n,k,a):
    os.makedirs(R+n,exist_ok=True); Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(f'{R}{n}/{k}.webp',quality=82,method=4)
B5=['idle','b1','b2','b3','guard']; S3=['idle','guard','bash']; J=json.load(open(ROOT+'/weap.json')); two={'longbow':bows.make,'recurveBow':bows.make,'crossbow':xbow.make,'grimoire':book.make}
for n in [x for x in J if x not in two]+list(two)+['kiteShield','roundShield']:
    if want and n not in want: continue
    if n!='longsword': shutil.rmtree(R+n,ignore_errors=True)
    if n in two:
        bows.CX=.1
        for k in B5: save(n,k,two[n](n,k))
    elif 'Shield' in n:
        for k in S3: save(n,k,shields.make(n,k))
    else:
        for k in compose.FR:
            # 한손검의 나머지 다섯 장은 처음부터 한 장으로 그린 원본이다 (다시 만들지 않는다)
            if n!='longsword' or k in ('idle','r1'): save(n,k,compose.make(n,k))
if not want or 'chest' in want:
    shutil.rmtree(R+'chest',ignore_errors=True)
    for k in '123': save('chest',k,chest.make('chest',k))
if not want or 'hand' in want:
    # 맨손: 지렛대 · 종 · 제단에 손을 뻗는다
    shutil.rmtree(R+'hand',ignore_errors=True); bows.CX=.1; save('hand','reach',bows.place('r2',bows.px(.12,.16),1.25,2,False,True)[0])
print('끝')
