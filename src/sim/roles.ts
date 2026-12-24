// 몬스터 역할 (v3.1): 종류마다 싸우는 방식이 다르다. 실제 움직임은 turn.ts, 방패 · 폭발 피해는 combat.ts가 쓴다.
import type { MonsterKind } from './data';

export type MonsterRole = 'archer' | 'shield' | 'healer' | 'assassin' | 'bomber' | 'charger' | 'pack' | 'brute' | 'leech' | 'web' | 'hook' | 'ember';

export const ROLE_INFO: Readonly<Record<MonsterRole, { name: string; desc: string; tip: string }>> = {
  archer: { name: '사수', desc: '가까이 가면 물러나며 쏜다', tip: '구석으로 몰거나 같은 줄에서 벗어나세요' },
  shield: { name: '방패병', desc: '정면에서 받는 피해 -60%', tip: '대각선이나 옆에서 치세요. 공격을 준비할 때는 방패를 내립니다' },
  healer: { name: '치유사', desc: '다친 동료를 회복시킨다', tip: '가장 먼저 쓰러뜨리세요' },
  assassin: { name: '암살자', desc: '등 뒤로 돌아와 피해 +50%', tip: '벽을 등지거나 그쪽을 바라보세요' },
  bomber: { name: '폭발형', desc: '죽으면 한 턴 뒤 둘레가 터진다', tip: '쓰러뜨리고 바로 떨어지세요. 적도 함께 맞습니다' },
  charger: { name: '돌격형', desc: '멀리서 줄을 맞춰 돌진한다', tip: '옆으로 피해 벽에 부딪히게 하면 기절합니다' },
  pack: { name: '무리', desc: '둘 이상 붙으면 피해 +30%', tip: '좁은 길목에서 한 마리씩 상대하세요' },
  brute: { name: '광폭형', desc: '체력이 40% 아래면 피해 +40%', tip: '큰 기술을 아껴 두었다가 한 번에 끝내세요' },
  leech: { name: '포식자', desc: '물면 입힌 피해만큼 회복한다', tip: '막기와 피하기로 회복을 줄이세요' },
  hook: { name: '사슬꾼', desc: '멀리서 사슬로 끌어당긴다', tip: '줄에서 벗어나거나 막으세요. 끌려가는 길의 함정을 조심하세요' },
  ember: { name: '불씨', desc: '지나간 자리에 불이 남는다', tip: '불길을 등지지 마세요. 기름 근처라면 크게 번집니다' },
  web: { name: '거미줄', desc: '바닥에 거미줄을 남긴다', tip: '거미줄 위에서는 빠져나오는 데 한 턴이 걸립니다' },
};

const ROLES: Readonly<Partial<Record<MonsterKind, MonsterRole>>> = {
  goblin: 'pack',
  rat: 'pack',
  skeletonArcher: 'archer',
  hellImp: 'archer',
  banshee: 'archer',
  skeletonWarrior: 'shield',
  cursedKnight: 'shield',
  cultist: 'healer',
  wraith: 'assassin',
  vampireNoble: 'assassin',
  namedGoblin: 'assassin',
  namedWraith: 'assassin',
  slime: 'bomber',
  magmaGolem: 'bomber',
  hellhound: 'charger',
  gargoyle: 'charger',
  lordValerian: 'charger',
  orc: 'brute',
  abyssDemon: 'brute',
  namedOrc: 'brute',
  ashExecutioner: 'brute',
  ghoul: 'leech',
  namedGhoul: 'leech',
  spider: 'web',
  boltGuard: 'archer',
  candleMaid: 'healer',
  graveHound: 'pack',
  ashShaman: 'healer',
  chainWarden: 'hook',
  emberWisp: 'ember',
};

export const roleOf = (kind: MonsterKind): MonsterRole | undefined => ROLES[kind];
