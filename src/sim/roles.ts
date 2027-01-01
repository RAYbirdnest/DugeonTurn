// 몬스터 역할 (v3.1): 종류마다 싸우는 방식이 다르다. 실제 움직임은 turn.ts, 방패 · 폭발 피해는 combat.ts가 쓴다.
import type { MonsterKind } from './data';

export type MonsterRole = 'archer' | 'shield' | 'healer' | 'assassin' | 'bomber' | 'charger' | 'pack' | 'brute' | 'leech' | 'web' | 'hook' | 'ember' | 'raiser' | 'burrow' | 'riposte' | 'flit' | 'split' | 'doom';

export const ROLE_INFO: Readonly<Record<MonsterRole, { name: string; desc: string; tip: string }>> = {
  archer: { name: '사수', desc: '가까이 가면 물러나며 쏜다. 멀리서 화살을 맞으면 숨는다', tip: '구석으로 몰거나 같은 줄에서 벗어나세요' },
  shield: { name: '방패병', desc: '정면에서 받는 피해 -60%. 세 칸 밖의 화살은 대각선에서도 절반만 맞는다. 큰 기술로 나를 밀쳐 낸다', tip: '대각선이나 옆에서 치세요. 공격을 준비할 때는 방패를 내립니다' },
  healer: { name: '치유사', desc: '다친 동료를 회복시킨다', tip: '가장 먼저 쓰러뜨리세요' },
  assassin: { name: '암살자', desc: '등 뒤로 돌아와 피해 +50%', tip: '벽을 등지거나 그쪽을 바라보세요' },
  bomber: { name: '폭발형', desc: '죽으면 한 턴 뒤 둘레가 터진다', tip: '근접 무기로 곁에서 쓰러뜨리면 두 칸 뒤로 날아가 터집니다. 적도 함께 맞습니다' },
  charger: { name: '돌격형', desc: '멀리서 줄을 맞춰 돌진하고, 맞으면 두 칸 밀려난다', tip: '옆으로 피해 벽에 부딪히게 하면 기절합니다. 등 뒤의 구덩이를 조심하세요' },
  pack: { name: '무리', desc: '둘 이상 붙으면 피해 +30%', tip: '좁은 길목에서 한 마리씩 상대하세요' },
  brute: { name: '광폭형', desc: '큰 기술로 나를 밀쳐 낸다. 체력이 40% 아래면 피해 +40%', tip: '큰 기술은 막으면 밀려나지 않습니다. 끝낼 기술을 아껴 두세요' },
  leech: { name: '포식자', desc: '물면 입힌 피해만큼 회복한다', tip: '막기와 피하기로 회복을 줄이세요' },
  hook: { name: '사슬꾼', desc: '멀리서 사슬로 끌어당긴다', tip: '줄에서 벗어나거나 막으세요. 끌려가는 길의 함정을 조심하세요' },
  ember: { name: '불씨', desc: '지나간 자리에 불이 남는다', tip: '불길을 등지지 마세요. 기름 근처라면 크게 번집니다' },
  raiser: { name: '되살리는 자', desc: '쓰러진 동료를 다시 일으킨다', tip: '가장 먼저 쓰러뜨리세요. 부르는 한 턴 사이에 기절시키면 끊깁니다' },
  burrow: { name: '굴파기', desc: '땅속으로 들어가 발밑에서 솟구친다', tip: '앞이나 뒤로 한 칸 벗어나세요. 빗나가면 두 턴 동안 휘청입니다' },
  riposte: { name: '받아치기', desc: '반격 자세일 때 때리면 되받아친다', tip: '자세를 잡으면 한 턴 막거나 다른 적을 치세요. 멀리서 쏘는 것은 괜찮습니다' },
  flit: { name: '치고 빠지기', desc: '물고 바로 물러난다', tip: '곁에 붙은 순간이 때릴 기회입니다' },
  split: { name: '분열', desc: '쓰러지면 작은 둘로 갈라진다', tip: '여럿을 맞히는 공격을 남겨 두세요' },
  doom: { name: '종말 세기', desc: '넷을 세면 보이는 곳 전체가 울린다', tip: '세게 때리면 끊깁니다. 못 끊겠으면 벽 뒤로 숨으세요' },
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
  boneCaller: 'raiser',
  tunnelWorm: 'burrow',
  hollowArmor: 'riposte',
  bloodBat: 'flit',
  ashHusk: 'split',
  doomRinger: 'doom',
};

export const roleOf = (kind: MonsterKind): MonsterRole | undefined => ROLES[kind];

/** 큰 기술로 나를 밀쳐 내는 몬스터 (v7.8) */
export const SHOVERS: ReadonlySet<MonsterKind> = new Set<MonsterKind>(['orc', 'abyssDemon', 'namedOrc', 'ashExecutioner', 'skeletonWarrior', 'cursedKnight', 'magmaGolem', 'hollowArmor', 'hellhound', 'gargoyle', 'lordValerian']);
/** 나를 밀쳐 내는 보스의 기술과 밀리는 칸 수 (v8.0). 말로크의 방은 용암에 잠기니 한 칸만 */
export const BOSS_SHOVES: Readonly<Record<string, number>> = { '방패 밀치기': 2, '대지 강타': 2, '어깨 치기': 2, '지옥 철퇴 분쇄': 1 };
