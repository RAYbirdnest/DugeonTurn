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
VIEWS = ('side', 'back', 'attack')
