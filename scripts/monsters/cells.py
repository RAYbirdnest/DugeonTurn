"""몬스터 옆 · 뒤 · 공격 그림의 통그림 순서. 한 장에 네 마리(가로), 줄은 위부터 옆 · 뒤 · 공격.
값은 (몬스터, 옆모습 자세 본, 공격 자세 본): 자세 본은 이미 있는 몬스터의 그림 이름이다 ('@'는 자기 앞모습)."""
SHEETS = {
    'castle1': [('cursedKnight', 'skeletonWarrior', 'skeletonWarrior'), ('boltGuard', 'skeletonArcher', 'skeletonArcher'), ('graveHound', 'rat', 'rat'), ('vampireNoble', 'skeletonWarrior', 'goblin')],
    'castle2': [('candleMaid', 'cultist', 'cultist'), ('gargoyle', 'ghoul', 'ghoul'), ('banshee', 'wraith', 'wraith'), ('hollowArmor', 'skeletonWarrior', 'orc')],
    'inferno1': [('hellhound', 'rat', 'rat'), ('hellImp', 'goblin', 'goblin'), ('magmaGolem', 'orc', 'fleshGolem'), ('ashHusk', 'ghoul', 'ghoul')],
    'inferno2': [('ashShaman', 'cultist', 'cultist'), ('chainWarden', 'orc', 'orc'), ('doomRinger', 'cultist', 'orc'), ('abyssDemon', 'orc', 'skeletonWarrior')],
    'boss1': [('bloodBat', '@', '@'), ('emberWisp', 'goblin', 'goblin'), ('duchessIsolde', 'banshee', 'banshee'), ('warlordAskar', 'hollowArmor', 'hollowArmor')],
    'boss2': [('lordValerian', 'cultist', 'orc'), ('ashExecutioner', 'hollowArmor', 'hollowArmor'), ('stalker', 'goblin', 'goblin'), ('mimic', '@', '@')],
    'named': [('namedGoblin', 'goblin', 'goblin'), ('namedGhoul', 'ghoul', 'ghoul'), ('namedWraith', 'wraith', 'wraith'), ('namedOrc', 'orc', 'orc')],
    'boss3': [('boneKing', 'cursedKnight', ''), ('countVlad', 'vampireNoble', ''), ('fleshGolem', 'magmaGolem', ''), ('lordMalok', 'abyssDemon', '')],
}
# 맨 윗줄에 완성된 앞모습을 넣어 네 줄로 보낸 장 (받은 그림도 네 줄이다)
FOUR = {'inferno2', 'boss1', 'boss2', 'named', 'boss3'}
# 공격 그림이 이미 있어서 맨 아랫줄에도 완성된 그림을 넣는 장 · 몸에 초록 빛이 있어서 파란 배경으로 받는 장
DONE = {'boss3'}
BLUE_BG = {'boss3'}
VIEWS = ('side', 'back', 'attack')
# 푸른 빛이 도는 몬스터 (배경의 초록을 걷을 때 하늘빛과 청동의 녹색을 남긴다)
BLUE = {'boltGuard', 'banshee', 'hollowArmor', 'doomRinger', 'namedWraith'}
# 촛불처럼 둘레로 번진 빛이 있는 몬스터
GLOW = {'candleMaid'}
# 칸마다 맞춘 값: k 크기 · cx 몸의 가운데 · foot 발바닥 (조각 안의 자리) · base 발이 놓일 높이 (떠 있는 몬스터). 없으면 k=.966, 네 줄짜리는 1.087
FIT = {
    'cursedKnight_side': {'k': .9}, 'cursedKnight_back': {'k': .91}, 'cursedKnight_attack': {'k': .9},
    'boltGuard_side': {'k': .912}, 'boltGuard_back': {'k': .912}, 'boltGuard_attack': {'k': .915},
    'graveHound_side': {'k': .945}, 'graveHound_attack': {'k': 1.1},
    'vampireNoble_side': {'k': .908}, 'vampireNoble_back': {'k': .915}, 'vampireNoble_attack': {'k': .93},
    'candleMaid_side': {'k': .985}, 'gargoyle_side': {'k': .955}, 'gargoyle_back': {'k': .955}, 'gargoyle_attack': {'k': .945},
    'hellhound_side': {'k': .94}, 'hellhound_attack': {'k': 1.13},
    'hellImp_side': {'k': .945}, 'hellImp_back': {'k': .94}, 'hellImp_attack': {'k': .945},
    'magmaGolem_side': {'k': .95}, 'magmaGolem_back': {'k': .935}, 'magmaGolem_attack': {'k': .95},
    **{f'{k}_{v}': {'k': 1.087} for k in ('ashShaman', 'chainWarden', 'doomRinger', 'abyssDemon') for v in ('side', 'back', 'attack')},
    'abyssDemon_side': {'k': 1.05}, 'abyssDemon_attack': {'k': 1.16}, 'chainWarden_attack': {'k': 1.11},
    'bloodBat_side': {'base': 418}, 'bloodBat_back': {'base': 419}, 'bloodBat_attack': {'k': 1.19, 'base': 446},
    'emberWisp_side': {'k': 1.0}, 'emberWisp_back': {'k': 1.07}, 'emberWisp_attack': {'k': .96},
    'duchessIsolde_side': {'k': 1.07}, 'boneKing_side': {'k': 1.09},
    'lordValerian_side': {'k': 1.17}, 'ashExecutioner_side': {'k': 1.17}, 'stalker_side': {'k': 1.12}, 'stalker_attack': {'k': 1.13},
    'mimic_side': {'k': 1.19}, 'mimic_attack': {'k': 1.16}, 'namedGhoul_side': {'k': 1.13}, 'namedWraith_side': {'k': 1.13}, 'namedWraith_attack': {'k': 1.17},
    'ashHusk_side': {'k': .92}, 'ashHusk_back': {'k': .915}, 'ashHusk_attack': {'k': .94},
}
# 옅은 잿빛으로 그려진 뒤쪽 다리와 꼬리의 자리 (512 칸 안)
DUSK = {'chainWarden_attack': [(185, 370, 262, 465)], 'hellhound_attack': [(200, 300, 330, 495), (365, 150, 452, 262)]}
# 앞모습과 색을 맞춘다: gray 붉은 살갗에 섞을 잿빛 · dark 어둡게 · warm 갑옷의 빛깔 · all 전체에 섞을 잿빛과 어둡기
TONE = {'mimic_side': {'gray': 0, 'dark': .94, 'warm': (1.04, .9, .62)}, 'mimic_back': {'gray': 0, 'dark': .9, 'warm': (1.0, .87, .6)}, 'namedWraith': {'all': (.2, .9)}, 'warlordAskar_attack': {'gray': .05, 'dark': .92, 'warm': (.84, .82, .8)}, 'abyssDemon': {'gray': .22, 'dark': .8, 'warm': (1.05, .97, .86)}}
# 살갗과 같은 초록으로 그려진 천을 앞모습의 빛깔로 물들인다 (512 칸 안의 자리, 빛깔)
DYE = {'namedGoblin_back': ([(205, 274), (291, 274), (295, 300), (328, 301), (345, 322), (342, 329), (328, 321), (316, 331), (313, 353), (300, 343), (286, 370), (275, 381), (267, 411), (257, 376), (247, 391), (237, 363), (226, 371), (217, 341), (209, 348), (205, 331), (193, 341), (180, 330), (173, 341), (176, 318), (192, 298), (203, 296)], (1.24, .94, .76))}
