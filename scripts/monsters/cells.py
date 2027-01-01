"""몬스터 옆 · 뒤 · 공격 그림의 통그림 순서. 한 장에 네 마리(가로), 줄은 위부터 옆 · 뒤 · 공격.
값은 (몬스터, 옆모습 자세 본, 공격 자세 본): 자세 본은 이미 있는 몬스터의 그림 이름이다 ('@'는 자기 앞모습)."""
SHEETS = {
    'castle1': [('cursedKnight', 'skeletonWarrior', 'skeletonWarrior'), ('boltGuard', 'skeletonArcher', 'skeletonArcher'), ('graveHound', 'rat', 'rat'), ('vampireNoble', 'skeletonWarrior', 'goblin')],
    'castle2': [('candleMaid', 'cultist', 'cultist'), ('gargoyle', 'ghoul', 'ghoul'), ('banshee', 'wraith', 'wraith'), ('hollowArmor', 'skeletonWarrior', 'orc')],
    'inferno1': [('hellhound', 'rat', 'rat'), ('hellImp', 'goblin', 'goblin'), ('magmaGolem', 'orc', 'fleshGolem'), ('ashHusk', 'ghoul', 'ghoul')],
    'inferno2': [('ashShaman', 'cultist', 'cultist'), ('chainWarden', 'orc', 'orc'), ('doomRinger', 'cultist', 'orc'), ('abyssDemon', 'orc', 'skeletonWarrior')],
    'boss1': [('bloodBat', '@', '@'), ('emberWisp', 'goblin', 'cultist'), ('duchessIsolde', 'wraith', 'wraith'), ('warlordAskar', 'orc', 'orc')],
    'boss2': [('lordValerian', 'orc', 'orc'), ('ashExecutioner', 'orc', 'skeletonWarrior'), ('stalker', 'goblin', 'goblin'), ('mimic', '@', '@')],
}
# 맨 윗줄에 완성된 앞모습을 넣어 네 줄로 보낸 장 (받은 그림도 네 줄이다)
FOUR = {'inferno2', 'boss1', 'boss2'}
VIEWS = ('side', 'back', 'attack')
# 푸른 빛이 도는 몬스터 (배경의 초록을 걷을 때 하늘빛을 남긴다)
BLUE = {'boltGuard', 'banshee', 'hollowArmor'}
# 촛불처럼 둘레로 번진 빛이 있는 몬스터
GLOW = {'candleMaid'}
# 칸마다 맞춘 값: k 크기 · cx 몸의 가운데 · foot 발바닥 (조각 안의 자리). 없으면 k=.966
FIT = {
    'cursedKnight_side': {'k': .9}, 'cursedKnight_back': {'k': .91}, 'cursedKnight_attack': {'k': .9},
    'boltGuard_side': {'k': .912}, 'boltGuard_back': {'k': .912}, 'boltGuard_attack': {'k': .915},
    'graveHound_side': {'k': .945}, 'graveHound_attack': {'k': 1.1},
    'vampireNoble_side': {'k': .908}, 'vampireNoble_back': {'k': .915}, 'vampireNoble_attack': {'k': .93},
    'candleMaid_side': {'k': .985}, 'gargoyle_side': {'k': .955}, 'gargoyle_back': {'k': .955}, 'gargoyle_attack': {'k': .945},
    'hellhound_side': {'k': .94}, 'hellhound_attack': {'k': 1.13},
    'hellImp_side': {'k': .945}, 'hellImp_back': {'k': .94}, 'hellImp_attack': {'k': .945},
    'magmaGolem_side': {'k': .95}, 'magmaGolem_back': {'k': .935}, 'magmaGolem_attack': {'k': .95},
    'ashHusk_side': {'k': .92}, 'ashHusk_back': {'k': .915}, 'ashHusk_attack': {'k': .94},
}
# 옅은 잿빛으로 그려진 뒤쪽 다리와 꼬리의 자리 (512 칸 안)
DUSK = {'hellhound_attack': [(200, 300, 330, 495), (365, 150, 452, 262)]}
