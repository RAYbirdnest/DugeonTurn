// 게임 데이터 (시작값). 수치 조정은 이 파일에서 한다. 시간 단위는 틱(0.1초).
import { MAX_LEVEL } from './constants';
import type { Stats } from './stats';
import type { EquipSlot } from './types';

/** 판정 등급 [확정, 2026-12-13 QA]: Perfect > Great > Good > Bad > Miss */
export type Grade = 'perfect' | 'great' | 'good' | 'bad' | 'miss';
/** swap 스왑 · swipe 드래그 · multi 연속 터치 · parry 타이밍 받아치기 · support 후위 지원 공격(터치) */
export type CheckType = 'swap' | 'swipe' | 'multi' | 'parry' | 'support';
export type ClassId = 'warrior' | 'barbarian' | 'rogue' | 'ranger' | 'mage';
export type WeaponId =
  | 'longsword'
  | 'roundShield'
  | 'shortbow'
  | 'recurveBow'
  | 'shortsword'
  | 'greataxe'
  | 'handaxe'
  | 'dagger'
  | 'broadsword'
  | 'falchion'
  | 'kiteShield'
  | 'zweihander'
  | 'rapier'
  | 'stiletto'
  | 'longbow'
  | 'crossbow'
  | 'staff'
  | 'grimoire'
  | 'crystalStaff'
  | 'arcaneWand'
  | 'ancientTome'
  | 'emberWand'
  | 'frostWand'
  | 'runicStaff'
  | 'archmageStaff'
  | 'bossKingSword'
  | 'bossGolemAxe'
  | 'bossVladDagger'
  | 'bossVladBow'
  | 'bossVladTome'
  | 'bossMalokBlade'
  | 'bossMalokStaff';
export type SkillId =
  // 모험가 기초 스킬 (v0.97, 어떤 무기로도 쓴다)
  | 'advStrike'
  | 'advFirstAid'
  | 'advPebble'
  // v1.2 모험가 고유 규칙 스킬 40종 (계열마다 8)
  | 'swParryStance'
  | 'swOathMark'
  | 'swSwordThrow'
  | 'swDuel'
  | 'swBlockEcho'
  | 'swIssen'
  | 'swVerdict'
  | 'swKingReturn'
  | 'axBloodOath'
  | 'axWhirl'
  | 'axRend'
  | 'axRoar'
  | 'axBoomerang'
  | 'axStomp'
  | 'axLastStand'
  | 'axQuake'
  | 'dgWeakSpot'
  | 'dgVenomBurst'
  | 'dgClone'
  | 'dgSwitch'
  | 'dgPickStrike'
  | 'dgThroat'
  | 'dgSmoke'
  | 'dgDanse'
  | 'bwFocus'
  | 'bwTrap'
  | 'bwRecover'
  | 'bwLongShot'
  | 'bwMarkPrey'
  | 'bwScatter'
  | 'bwHawkEye'
  | 'bwSkyArrow'
  | 'mgBrand'
  | 'mgMirror'
  | 'mgFrenzy'
  | 'mgCurseShift'
  | 'mgGravity'
  | 'mgMine'
  | 'mgRewind'
  | 'mgDetonate'
  | 'crushingBlow'
  | 'backstepShot'
  | 'cleave'
  | 'shieldBash'
  | 'piercingShot'
  | 'doubleSlash'
  | 'savageStrike'
  | 'whirlwind'
  | 'skullCrack'
  | 'shadowStab'
  | 'flurry'
  | 'overhead'
  | 'lunge'
  | 'venomStab'
  // 0.18 직업 스킬 (직업마다 5개, 레벨로 열림)
  | 'shieldCharge'
  | 'rally'
  | 'sweep'
  | 'judgment'
  | 'leapSmash'
  | 'bloodRoar'
  | 'frenzyBlows'
  | 'decapitate'
  | 'poisonDart'
  | 'vanish'
  | 'throatCut'
  | 'deathDance'
  // 0.34 레인저 무기·직업 스킬
  | 'curvedShot'
  | 'heavyDraw'
  | 'boltVolley'
  | 'snareArrow'
  | 'rapidFire'
  | 'hunterMark'
  | 'piercingSnipe'
  // 0.35 마법사 무기·직업 스킬
  | 'arcaneBlast'
  | 'manaPulse'
  | 'chainLightning'
  | 'emberBolt'
  | 'frostLance'
  | 'fireball'
  | 'frostNova'
  | 'arcaneShield'
  | 'thunderbolt'
  | 'meteor'
  | 'arcaneBarrage'
  | 'manaDrain'
  | 'timeWarp';
export type MonsterKind =
  | 'goblin'
  | 'skeletonArcher'
  | 'ghoul'
  | 'rat'
  | 'spider'
  | 'skeletonWarrior'
  | 'orc'
  | 'cultist'
  | 'wraith'
  | 'slime'
  | 'mimic'
  | 'boneKing'
  | 'fleshGolem'
  | 'namedGoblin'
  | 'namedGhoul'
  | 'namedWraith'
  | 'namedOrc'
  | 'stalker'
  | 'rival'
  // 0.31 저주받은 성 전용 몬스터·네임드·보스
  | 'cursedKnight'
  | 'gargoyle'
  | 'vampireNoble'
  | 'banshee'
  | 'lordValerian'
  | 'countVlad'
  | 'hellImp'
  | 'hellhound'
  | 'magmaGolem'
  | 'abyssDemon'
  | 'ashExecutioner'
  | 'lordMalok'
  // v5.0 새 몬스터 6종 · 보스 2종
  | 'boltGuard'
  | 'candleMaid'
  | 'graveHound'
  | 'duchessIsolde'
  | 'ashShaman'
  | 'chainWarden'
  | 'emberWisp'
  // v7.0
  | 'boneCaller'
  | 'tunnelWorm'
  | 'hollowArmor'
  | 'bloodBat'
  | 'ashHusk'
  | 'doomRinger'
  | 'warlordAskar';
/** 던전 테마 (v0.31: 지하미궁 · 저주받은 성) */
export type DungeonTheme = 'dungeon' | 'castle' | 'inferno';
export const THEME_LABEL: Record<DungeonTheme, string> = { dungeon: '지하미궁', castle: '저주받은 성', inferno: '불타는 심연' };
/** 가방에 들어가는 소모품 (key는 잠긴 문 앞에서 저절로 쓰인다) */
export type ItemId = 'potion' | 'axe' | 'star' | 'key';
/** 던전 난이도 */
export type Difficulty = 'normal' | 'nightmare';
/** 몬스터 등급 */
export type MonsterTier = 'normal' | 'elite' | 'nightmare';

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { normal: '일반', nightmare: '나이트메어' };
export const TIER_LABEL: Record<MonsterTier, string> = { normal: '일반', elite: '엘리트', nightmare: '나이트메어' };
export const TIER_COLOR: Record<MonsterTier, string> = { normal: '#c8c8c8', elite: '#ffcf4a', nightmare: '#ff3a6a' };

/** 좋은 순서 (판정 계산·UI 공통) */
export const GRADE_ORDER: readonly Grade[] = ['perfect', 'great', 'good', 'bad', 'miss'];

// ---- 디버프 ----------------------------------------------------------------

/** bleed 출혈(초당 피해) · poison 독(초당 피해, 3중첩) · slow 둔화(게이지 -30%) · weaken 약화(주는 피해 -25%) · pain 억눌린 고통(바바리안 퍽: 나눠 받는 피해) */
export type DebuffKind = 'bleed' | 'poison' | 'slow' | 'weaken' | 'pain' | 'burn';

/** 거는 디버프: 기본 지속(틱)과 세기(초당 피해, 둔화·약화는 0) */
export interface DebuffSpec {
  kind: DebuffKind;
  ticks: number;
  power: number;
}

export const DEBUFF_LABEL: Record<DebuffKind, string> = { bleed: '출혈', poison: '독', slow: '둔화', weaken: '약화', pain: '고통', burn: '화상' };
export const DEBUFF_COLOR: Record<DebuffKind, string> = { bleed: '#ff5a4a', poison: '#8ad04a', slow: '#6ab0ff', weaken: '#c08ae8', pain: '#e0a060', burn: '#ff8a3a' };
/** 둔화: 게이지 충전 -% · 약화: 주는 피해 -% · 독 최대 중첩 */
export const SLOW_PCT = 30;
export const WEAKEN_PCT = 25;
export const POISON_MAX_STACKS = 3;

function db(kind: DebuffKind, sec: number, power = 0): DebuffSpec {
  return { kind, ticks: sec * 10, power };
}

// ---- 무기 ------------------------------------------------------------------

export interface WeaponDef {
  name: string;
  ranged: boolean;
  /** 사거리. 이보다 가까우면 피해 절반 */
  minRange: number;
  maxRange: number;
  damage: number;
  skill: SkillId;
  /** 들고 있는 동안 받는 피해 감소 % */
  guardPct: number;
  /** 피해 종류 (생략하면 물리) */
  dmgType?: DmgType;
  /** 무기 고유 행동 속도 보정 % (양수 빠름 · 음수 느림) */
  speedPct?: number;
  /** 레인저 필수 장착 대상 활 여부 (단궁·곡궁·장궁) */
  bow?: boolean;
  /** 기본 공격이 확률로 거는 디버프 */
  onHit?: { pct: number; debuff: DebuffSpec };
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  longsword: { name: '한손검', ranged: false, minRange: 1, maxRange: 1, damage: 14, skill: 'cleave', guardPct: 0 },
  roundShield: { name: '원형 방패', ranged: false, minRange: 1, maxRange: 1, damage: 7, skill: 'shieldBash', guardPct: 15 },
  shortbow: { name: '단궁', ranged: true, minRange: 1, maxRange: 3, damage: 11, skill: 'piercingShot', guardPct: 0, speedPct: 18, bow: true },
  recurveBow: { name: '곡궁', ranged: true, minRange: 1, maxRange: 3, damage: 14, skill: 'curvedShot', guardPct: 0, speedPct: 0, bow: true },
  longbow: { name: '장궁', ranged: true, minRange: 1, maxRange: 3, damage: 19, skill: 'heavyDraw', guardPct: 0, speedPct: -15, bow: true },
  crossbow: { name: '석궁', ranged: true, minRange: 1, maxRange: 3, damage: 20, skill: 'boltVolley', guardPct: 0, speedPct: -12 },
  shortsword: { name: '숏소드', ranged: false, minRange: 1, maxRange: 1, damage: 10, skill: 'doubleSlash', guardPct: 0 },
  greataxe: { name: '양손 전투도끼', ranged: false, minRange: 1, maxRange: 1, damage: 20, skill: 'whirlwind', guardPct: 0 },
  handaxe: { name: '한손 도끼', ranged: false, minRange: 1, maxRange: 1, damage: 13, skill: 'skullCrack', guardPct: 0 },
  dagger: { name: '단검', ranged: false, minRange: 1, maxRange: 1, damage: 10, skill: 'flurry', guardPct: 0, onHit: { pct: 40, debuff: db('poison', 5, 2) } },
  broadsword: { name: '브로드소드', ranged: false, minRange: 1, maxRange: 1, damage: 16, skill: 'cleave', guardPct: 0 },
  falchion: { name: '팔시온', ranged: false, minRange: 1, maxRange: 1, damage: 15, skill: 'doubleSlash', guardPct: 0, onHit: { pct: 30, debuff: db('bleed', 4, 3) } },
  kiteShield: { name: '카이트 실드', ranged: false, minRange: 1, maxRange: 1, damage: 6, skill: 'shieldBash', guardPct: 20 },
  zweihander: { name: '양손검', ranged: false, minRange: 1, maxRange: 1, damage: 22, skill: 'overhead', guardPct: 0, speedPct: -12 },
  rapier: { name: '레이피어', ranged: false, minRange: 1, maxRange: 1, damage: 12, skill: 'lunge', guardPct: 0 },
  stiletto: { name: '스틸레토', ranged: false, minRange: 1, maxRange: 1, damage: 9, skill: 'venomStab', guardPct: 0, onHit: { pct: 60, debuff: db('poison', 5, 2) } },
  staff: { name: '참나무 지팡이', ranged: true, minRange: 1, maxRange: 3, damage: 13, skill: 'arcaneBlast', guardPct: 0, dmgType: 'magic' },
  grimoire: { name: '비전 마도서', ranged: true, minRange: 1, maxRange: 3, damage: 11, skill: 'manaPulse', guardPct: 10, dmgType: 'magic' },
  crystalStaff: { name: '수정 지팡이', ranged: true, minRange: 1, maxRange: 3, damage: 17, skill: 'arcaneBlast', guardPct: 0, dmgType: 'magic' },
  arcaneWand: { name: '비전 마법봉', ranged: true, minRange: 1, maxRange: 3, damage: 15, skill: 'chainLightning', guardPct: 0, dmgType: 'magic', onHit: { pct: 35, debuff: db('slow', 4) } },
  ancientTome: { name: '고대 마도서', ranged: true, minRange: 1, maxRange: 3, damage: 14, skill: 'manaPulse', guardPct: 15, dmgType: 'magic' },
  emberWand: { name: '화염의 완드', ranged: true, minRange: 1, maxRange: 3, damage: 12, skill: 'emberBolt', guardPct: 0, speedPct: 15, dmgType: 'magic', onHit: { pct: 40, debuff: db('burn', 4, 3) } },
  frostWand: { name: '서리 마법봉', ranged: true, minRange: 1, maxRange: 3, damage: 15, skill: 'frostLance', guardPct: 0, speedPct: 8, dmgType: 'magic', onHit: { pct: 40, debuff: db('slow', 4) } },
  runicStaff: { name: '룬 긴 지팡이', ranged: true, minRange: 1, maxRange: 3, damage: 18, skill: 'arcaneBlast', guardPct: 0, speedPct: -8, dmgType: 'magic' },
  archmageStaff: { name: '대현자의 장지팡이', ranged: true, minRange: 1, maxRange: 3, damage: 21, skill: 'chainLightning', guardPct: 0, speedPct: -12, dmgType: 'magic' },
  bossKingSword: { name: '망자의 장검', ranged: false, minRange: 1, maxRange: 1, damage: 17, skill: 'cleave', guardPct: 0, onHit: { pct: 30, debuff: db('weaken', 4) } },
  bossGolemAxe: { name: '파쇄자의 대형 도끼', ranged: false, minRange: 1, maxRange: 1, damage: 23, skill: 'whirlwind', guardPct: 0, onHit: { pct: 35, debuff: db('slow', 4) } },
  bossVladDagger: { name: '선혈의 쌍단검', ranged: false, minRange: 1, maxRange: 1, damage: 13, skill: 'flurry', guardPct: 0, speedPct: 8, onHit: { pct: 55, debuff: db('bleed', 4, 3) } },
  bossVladBow: { name: '적월의 장궁', ranged: true, minRange: 1, maxRange: 3, damage: 21, skill: 'heavyDraw', guardPct: 0, speedPct: -8, bow: true, onHit: { pct: 40, debuff: db('bleed', 4, 3) } },
  bossVladTome: { name: '진홍빛 마도서', ranged: true, minRange: 1, maxRange: 3, damage: 17, skill: 'manaPulse', guardPct: 15, dmgType: 'magic', onHit: { pct: 40, debuff: db('burn', 4, 3) } },
  bossMalokBlade: { name: '심연군주의 화염 대검', ranged: false, minRange: 1, maxRange: 1, damage: 24, skill: 'overhead', guardPct: 0, onHit: { pct: 50, debuff: db('burn', 5, 4) } },
  bossMalokStaff: { name: '말로크의 업화 지팡이', ranged: true, minRange: 1, maxRange: 3, damage: 22, skill: 'emberBolt', guardPct: 0, speedPct: -6, dmgType: 'magic', onHit: { pct: 55, debuff: db('burn', 5, 4) } },
};

// ---- 영웅 스킬 --------------------------------------------------------------

export interface HeroSkillDef {
  name: string;
  cd: number;
  minRange: number;
  maxRange: number;
  /** 현재 무기 기본 피해에 곱하는 배율 % */
  powerPct: number;
  poise: number;
  /** 사용 후 거리 변화 (+1 벌림) */
  distanceDelta: number;
  /** 주 대상이 아닌 적이 받는 피해 % (모양은 shapes.ts) */
  pierceFollowersPct: number;
  /** 모양(shapes.ts)에 들어온 나머지 적 모두에게 */
  pierceAll?: boolean;
  /** 상대의 방어(막기)를 무시한다 */
  pierceGuard?: boolean;
  /** 같은 상대를 여러 번 친다 (각각 powerPct) */
  hits?: number;
  /** 설명 한 줄 (직업 화면) */
  desc?: string;
  /** 맞은 상대에게 거는 디버프 (stacks: 독 중첩 수) */
  debuff?: DebuffSpec & { stacks?: number };
  /** 때리지 않는 기술 (회복·버프만) */
  noHit?: boolean;
  /** 쓰면 최대 체력 % 회복 */
  healPct?: number;
  /** 쓰면 최대 체력 % 마력 보호막 생성 */
  shieldPct?: number;
  /** 맞은 상대의 시전을 끊고 행동 게이지를 0으로 */
  interrupt?: boolean;
  /** 쓰고 나면 추가 행동이 % 찬다 */
  gaugeRefundPct?: number;
  /** 다음 공격이 치명타 */
  nextCrit?: boolean;
  /** 피해 종류 (생략하면 물리) */
  dmgType?: DmgType;
  /** 상대 체력이 50% 이하면 피해 +% */
  executeBonusPct?: number;
  /** 여러 번 칠 때 마지막 한 번의 무력화 (생략하면 poise) */
  lastHitPoise?: number;
  /** 선두에게 준 피해의 %만큼 체력 회복 */
  drainPct?: number;
  /** 쓰고 나면 다른 장착 스킬 쿨타임을 이만큼(틱) 줄인다 */
  cdCutTicks?: number;
  /** v1.2 고유 규칙 (combat.ts 「고유 규칙 스킬」에서 처리) */
  special?: SkillSpecial;
}

export type SkillSpecial =
  | 'parryStance' | 'oathMark' | 'swordThrow' | 'duel' | 'blockEcho' | 'issen' | 'verdict' | 'kingReturn'
  | 'bloodOath' | 'whirl' | 'rend' | 'berserk' | 'boomerang' | 'stomp' | 'lastStand' | 'quake'
  | 'weakSpot' | 'venomBurst' | 'clone' | 'switch' | 'pickStrike' | 'throat' | 'smoke' | 'danse'
  | 'focus' | 'trap' | 'arrows' | 'longShot' | 'markPrey' | 'scatter' | 'hawk' | 'sky'
  | 'brand' | 'mirror' | 'frenzy' | 'curseShift' | 'gravity' | 'mine' | 'rewind' | 'detonate';

export const SKILL_IDS: readonly SkillId[] = [
  'advStrike',
  'advFirstAid',
  'advPebble',
  'swParryStance',
  'swOathMark',
  'swSwordThrow',
  'swDuel',
  'swBlockEcho',
  'swIssen',
  'swVerdict',
  'swKingReturn',
  'axBloodOath',
  'axWhirl',
  'axRend',
  'axRoar',
  'axBoomerang',
  'axStomp',
  'axLastStand',
  'axQuake',
  'dgWeakSpot',
  'dgVenomBurst',
  'dgClone',
  'dgSwitch',
  'dgPickStrike',
  'dgThroat',
  'dgSmoke',
  'dgDanse',
  'bwFocus',
  'bwTrap',
  'bwRecover',
  'bwLongShot',
  'bwMarkPrey',
  'bwScatter',
  'bwHawkEye',
  'bwSkyArrow',
  'mgBrand',
  'mgMirror',
  'mgFrenzy',
  'mgCurseShift',
  'mgGravity',
  'mgMine',
  'mgRewind',
  'mgDetonate',
  'crushingBlow',
  'backstepShot',
  'cleave',
  'shieldBash',
  'piercingShot',
  'doubleSlash',
  'savageStrike',
  'whirlwind',
  'skullCrack',
  'shadowStab',
  'flurry',
  'overhead',
  'lunge',
  'venomStab',
  'shieldCharge',
  'rally',
  'sweep',
  'judgment',
  'leapSmash',
  'bloodRoar',
  'frenzyBlows',
  'decapitate',
  'poisonDart',
  'vanish',
  'throatCut',
  'deathDance',
  'curvedShot',
  'heavyDraw',
  'boltVolley',
  'snareArrow',
  'rapidFire',
  'hunterMark',
  'piercingSnipe',
  'arcaneBlast',
  'manaPulse',
  'chainLightning',
  'emberBolt',
  'frostLance',
  'fireball',
  'frostNova',
  'arcaneShield',
  'thunderbolt',
  'meteor',
  'arcaneBarrage',
  'manaDrain',
  'timeWarp',
];

export const SKILLS: Record<SkillId, HeroSkillDef> = {
  // ---- 모험가 기초 스킬: 처음부터 열려 있고 무기를 가리지 않는다. 직업 스킬보다 약하다 ----
  advStrike: { name: '모험가의 일격', cd: 50, minRange: 1, maxRange: 1, powerPct: 140, poise: 15, distanceDelta: 0, pierceFollowersPct: 0, desc: '어떤 무기로도 쓰는 기본 일격' },
  advFirstAid: { name: '응급 처치', cd: 130, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, noHit: true, healPct: 5, desc: '공격하지 않고 상처를 싸맨다. 최대 체력의 5%를 회복한다. 적이 없어도 쓸 수 있다' },
  advPebble: { name: '돌팔매', cd: 60, minRange: 1, maxRange: 3, powerPct: 70, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, debuff: db('slow', 2), desc: '5칸까지 닿는 돌팔매. 2턴 동안 둔화시킨다' },
  // ---- v1.2 모험가 고유 규칙 스킬 (special: combat.ts 「고유 규칙 스킬」) ----
  swParryStance: { name: '칼막이 자세', cd: 60, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'parryStance', noHit: true, desc: '다음 예고 공격을 피하면 받을 피해의 3배로 되받아친다 (10턴 안). 시간이 흐르지 않는다' },
  swOathMark: { name: '맹세의 표식', cd: 80, minRange: 1, maxRange: 1, powerPct: 80, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, special: 'oathMark', desc: '표식을 새긴다. 8턴 동안 그 상대가 공격할 때마다 체력 2% 회복' },
  swSwordThrow: { name: '검 던지기', cd: 70, minRange: 1, maxRange: 3, powerPct: 220, poise: 20, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, special: 'swordThrow', desc: '검을 던져 앞 5칸을 일직선으로 꿰뚫는다 (뒤쪽 적은 60%). 5턴 동안 보조 무기로 싸우다가 검을 다시 쥔다' },
  swDuel: { name: '결투 선언', cd: 100, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'duel', noHit: true, desc: '8턴 동안 다른 적은 물러선다. 서로 받는 피해 +30%. 시간이 흐르지 않는다' },
  swBlockEcho: { name: '막기 메아리', cd: 70, minRange: 1, maxRange: 1, powerPct: 100, poise: 15, distanceDelta: 0, pierceFollowersPct: 0, special: 'blockEcho', desc: '이번 싸움에서 피하거나 막은 피해를 모았다가 이 일격에 더한다' },
  swIssen: { name: '일섬', cd: 90, minRange: 1, maxRange: 1, powerPct: 120, poise: 30, distanceDelta: 0, pierceFollowersPct: 100, pierceAll: true, special: 'issen', pierceGuard: true, desc: '앞 3칸을 지나가며 베고 적의 등 뒤에 선다. 막을 수 없음. 대기한 1턴마다 +60% (최대 350%)' },
  swVerdict: { name: '단죄', cd: 100, minRange: 1, maxRange: 1, powerPct: 150, poise: 25, distanceDelta: 0, pierceFollowersPct: 0, special: 'verdict', desc: '상대에게 걸린 디버프 하나당 피해 +50%' },
  swKingReturn: { name: '왕의 귀환', cd: 130, minRange: 1, maxRange: 1, powerPct: 100, poise: 50, distanceDelta: 0, pierceFollowersPct: 70, pierceAll: true, special: 'kingReturn', desc: '앞 3칸을 벤다. 이번 싸움에서 예고 공격을 피하거나 막은 횟수 × 40% 피해, 기록을 쓴다' },
  axBloodOath: { name: '피의 맹세', cd: 70, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'bloodOath', noHit: true, desc: '체력 15%를 바치고 다음 공격 3번 피해 +60%. 그 싸움에서 적을 쓰러뜨리면 바친 체력을 돌려받는다. 시간이 흐르지 않는다' },
  axWhirl: { name: '휘몰아치기', cd: 40, minRange: 1, maxRange: 1, powerPct: 90, poise: 10, distanceDelta: 0, pierceFollowersPct: 70, pierceAll: true, special: 'whirl', desc: '둘레 한 칸을 모두 벤다 (주 대상 말고는 70%). 3턴 안에 다시 쓰면 쿨타임 절반 · 피해 +25%씩 (최대 5번)' },
  axRend: { name: '상처 벌리기', cd: 70, minRange: 1, maxRange: 1, powerPct: 60, poise: 8, distanceDelta: 0, pierceFollowersPct: 50, pierceAll: true, special: 'rend', desc: '둘레 한 칸 모든 적의 출혈을 터뜨려 남은 출혈 피해의 2배를 준다' },
  axRoar: { name: '광전사의 포효', cd: 110, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'berserk', noHit: true, desc: '10턴 동안 주는 피해 +40%, 받는 피해 +20%. 시간이 흐르지 않는다' },
  axBoomerang: { name: '도끼 부메랑', cd: 60, minRange: 1, maxRange: 3, powerPct: 110, poise: 10, distanceDelta: 0, pierceFollowersPct: 80, pierceAll: true, special: 'boomerang', desc: '도끼가 앞 4칸을 일직선으로 날아가며 친다. 2턴 뒤 같은 길로 돌아오며 한 번 더 때린다' },
  axStomp: { name: '짓밟기', cd: 80, minRange: 1, maxRange: 1, powerPct: 100, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'stomp', desc: '그로기 상대에게만. 그로기 시간 +3턴' },
  axLastStand: { name: '마지막 일격', cd: 100, minRange: 1, maxRange: 1, powerPct: 120, poise: 30, distanceDelta: 0, pierceFollowersPct: 0, special: 'lastStand', desc: '내가 잃은 체력 1%마다 피해 +4%' },
  axQuake: { name: '대지 분쇄', cd: 140, minRange: 1, maxRange: 1, powerPct: 120, poise: 40, distanceDelta: 0, special: 'quake', pierceFollowersPct: 80, pierceAll: true, desc: '땅을 갈라 앞으로 폭 3칸, 길이 4칸을 친다. 준비하던 기술을 끊고 1턴 기절시킨다. 금 간 벽도 무너진다' },
  dgWeakSpot: { name: '약점 간파', cd: 60, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'weakSpot', noHit: true, desc: '약점 3개를 찾는다. 다음 공격들이 하나씩 쓰며 각 +40%. 시간이 흐르지 않는다' },
  dgVenomBurst: { name: '맹독 조합', cd: 70, minRange: 1, maxRange: 1, powerPct: 60, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, pierceAll: true, special: 'venomBurst', desc: '독이 5번 이상 쌓였으면 남은 독 피해를 즉시 전부 준다. 터진 독이 상하좌우 한 칸의 적에게 3번 쌓인다' },
  dgClone: { name: '그림자 분신', cd: 100, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'clone', noHit: true, desc: '4턴 동안 상대 공격 1번을 분신이 대신 맞는다. 시간이 흐르지 않는다' },
  dgSwitch: { name: '바꿔치기', cd: 70, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'switch', noHit: true, desc: '쿨타임 없이 즉시 무기를 바꾸고, 다음 공격은 확정 치명타. 시간이 흐르지 않는다' },
  dgPickStrike: { name: '소매치기 일격', cd: 80, minRange: 1, maxRange: 1, powerPct: 100, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, special: 'pickStrike', desc: '맞히면서 상대가 가진 보물 하나를 훔친다 (전투당 1번)' },
  dgThroat: { name: '배후 습격', cd: 80, minRange: 1, maxRange: 1, powerPct: 300, poise: 30, distanceDelta: 0, pierceFollowersPct: 0, special: 'throat', interrupt: true, desc: '공격을 예고한 적에게만. 3칸 안에서 등 뒤로 파고들어 끊고 300%' },
  dgSmoke: { name: '연막탄', cd: 120, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'smoke', noHit: true, desc: '눈앞의 적 모두가 5턴 동안 나를 놓친다 (때리면 다시 알아챈다)' },
  dgDanse: { name: '죽음의 무도', cd: 120, minRange: 1, maxRange: 1, powerPct: 100, poise: 20, distanceDelta: 0, pierceFollowersPct: 0, special: 'danse', desc: '이번 전투에서 쓴 스킬 하나마다 피해 +30%' },
  bwFocus: { name: '숨 고르기 조준', cd: 40, minRange: 1, maxRange: 3, powerPct: 150, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, special: 'focus', desc: '집중 1 (최대 3). 집중 3이 되면 다음 공격 확정 치명타' },
  bwTrap: { name: '덫 놓기', cd: 70, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'trap', noHit: true, desc: '4칸 안의 바닥에 덫을 놓는다 (20턴). 밟은 적은 1턴 묶이고 둔화 4턴 · 출혈. 밀쳐서 밟게 할 수도 있다. 시간이 흐르지 않는다' },
  bwRecover: { name: '화살 회수', cd: 70, minRange: 1, maxRange: 3, powerPct: 150, poise: 5, distanceDelta: 0, pierceFollowersPct: 0, special: 'arrows', desc: '다음 기본 공격 3번은 기세가 한 칸씩 더 쌓인다 (투기장: 다른 스킬 쿨타임 -1턴)' },
  bwLongShot: { name: '거리 사격', cd: 50, minRange: 1, maxRange: 3, powerPct: 130, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, special: 'longShot', desc: '7칸까지 닿는다. 멀수록 세다: 2~3칸 +40%, 4칸부터 +80%' },
  bwMarkPrey: { name: '표적 지정', cd: 70, minRange: 1, maxRange: 3, powerPct: 200, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, special: 'markPrey', desc: '표적이 쓰러지면 기세 2칸을 돌려받고 이 스킬을 바로 다시 쓸 수 있다' },
  bwScatter: { name: '산탄 사격', cd: 70, minRange: 1, maxRange: 1, powerPct: 155, poise: 10, distanceDelta: 0, special: 'scatter', pierceFollowersPct: 80, pierceAll: true, desc: '앞으로 퍼지는 2칸을 산탄으로 휩쓸고 모두 한 칸씩 밀어낸다 (주 대상 말고는 80%)' },
  bwHawkEye: { name: '매의 눈', cd: 120, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'hawk', noHit: true, desc: '10턴 동안 상대 공격을 30% 확률로 피하고, 피할 때마다 기세가 한 칸 찬다. 시간이 흐르지 않는다' },
  bwSkyArrow: { name: '하늘 화살', cd: 120, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'sky', noHit: true, desc: '고른 자리에 화살비가 쏟아진다. 다음 턴 뒤 그 둘레 한 칸에 360% (가운데 말고는 60%)' },
  mgBrand: { name: '원소 낙인', cd: 50, minRange: 1, maxRange: 3, powerPct: 130, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, special: 'brand', dmgType: 'magic', desc: '직전 주문의 원소(불 · 얼음 · 번개)를 새긴다. 다른 원소 주문이 맞으면 원소 반응: 120% 피해와 함께 기술을 끊는다' },
  mgMirror: { name: '거울 장막', cd: 80, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'mirror', noHit: true, dmgType: 'magic', desc: '다음 상대 공격 1번을 상대에게 되돌린다. 시간이 흐르지 않는다' },
  mgFrenzy: { name: '마나 폭주', cd: 140, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'frenzy', noHit: true, dmgType: 'magic', desc: '10턴 동안 주문에 기세와 쿨타임이 들지 않는다. 대신 쓸 때마다 체력 3%. 시간이 흐르지 않는다' },
  mgCurseShift: { name: '저주 전이', cd: 80, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'curseShift', noHit: true, dmgType: 'magic', desc: '내게 걸린 디버프를 전부 상대에게 옮기고, 옮긴 하나마다 90% 피해를 준다. 시간이 흐르지 않는다' },
  mgGravity: { name: '중력 우물', cd: 80, minRange: 1, maxRange: 3, powerPct: 140, poise: 15, distanceDelta: 0, special: 'gravity', pierceFollowersPct: 100, pierceAll: true, dmgType: 'magic', desc: '고른 자리로 둘레 두 칸의 적을 끌어모으고 각 140%. 모아 놓고 폭발시키기 좋다' },
  mgMine: { name: '비전 지뢰', cd: 70, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'mine', noHit: true, dmgType: 'magic', desc: '4칸 안의 바닥에 지뢰를 놓는다 (20턴). 밟으면 둘레 한 칸이 터져 260% (밟은 적 말고는 70%). 시간이 흐르지 않는다' },
  mgRewind: { name: '시간 되감기', cd: 180, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, special: 'rewind', noHit: true, dmgType: 'magic', desc: '3턴 전의 체력과 자리로 되돌아간다 (체력은 지금보다 많을 때). 시간이 흐르지 않는다' },
  mgDetonate: { name: '원소 대폭발', cd: 160, minRange: 1, maxRange: 3, powerPct: 200, poise: 30, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, special: 'detonate', dmgType: 'magic', desc: '대상과 둘레 한 칸이 터진다 (60%). 대상에게 새겨진 원소 낙인 하나마다 +150%, 낙인을 모두 쓴다' },
  crushingBlow: { name: '분쇄 강타', cd: 60, minRange: 1, maxRange: 1, powerPct: 200, poise: 30, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, desc: '땅까지 내리쳐 앞 2칸을 친다 (뒤쪽 적은 60%). 맞은 상대를 5턴 동안 약화시킨다 (약화: 주는 피해 -25%)', debuff: db('weaken', 5) },
  backstepShot: { name: '백스텝 사격', cd: 50, minRange: 1, maxRange: 3, powerPct: 175, poise: 10, distanceDelta: 1, pierceFollowersPct: 0, desc: '쏘면서 내가 뒤로 두 칸 물러난다' },
  cleave: { name: '베어 가르기', cd: 40, minRange: 1, maxRange: 1, powerPct: 150, poise: 15, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, debuff: db('bleed', 4, 3) , desc: '앞 3칸을 크게 벤다 (주 대상 말고는 60%). 4턴 동안 출혈을 남긴다' },
  shieldBash: { name: '방패 밀치기', cd: 50, minRange: 1, maxRange: 1, powerPct: 70, poise: 25, distanceDelta: 1, pierceFollowersPct: 0, debuff: db('slow', 4) , desc: '방패로 두 칸 밀쳐 내고 4턴 동안 둔화시킨다. 벽 · 구덩이 · 폭발통 쪽으로 밀면 더 아프다' },
  piercingShot: { name: '관통 사격', cd: 40, minRange: 1, maxRange: 3, powerPct: 185, poise: 12, distanceDelta: 0, pierceFollowersPct: 70, pierceAll: true, desc: '화살이 6칸을 일직선으로 꿰뚫는다 (뒤쪽 적은 70%)' },
  doubleSlash: { name: '연속 베기', cd: 40, minRange: 1, maxRange: 1, powerPct: 140, poise: 12, distanceDelta: 0, pierceFollowersPct: 0 , desc: '바로 앞의 적을 재빠르게 벤다. 쿨타임이 짧다' },
  savageStrike: { name: '야만의 일격', cd: 60, minRange: 1, maxRange: 1, powerPct: 240, poise: 40, distanceDelta: 0, pierceFollowersPct: 0, desc: '바로 앞의 적을 온 힘으로 내려쳐 무력화 피해가 크고, 출혈을 남긴다', debuff: db('bleed', 5, 4) },
  whirlwind: { name: '회전 베기', cd: 50, minRange: 1, maxRange: 1, powerPct: 130, poise: 20, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, desc: '몸을 돌려 둘레 한 칸을 모두 벤다 (주 대상 말고는 60%). 출혈을 남긴다', debuff: db('bleed', 4, 3) },
  skullCrack: { name: '두개골 깨기', cd: 40, minRange: 1, maxRange: 1, powerPct: 110, poise: 60, distanceDelta: 0, pierceFollowersPct: 0, desc: '머리를 노려 무력화 피해가 매우 크고, 4턴 동안 둔화시킨다', debuff: db('slow', 4) },
  shadowStab: { name: '그림자 찌르기', cd: 40, minRange: 1, maxRange: 1, powerPct: 180, poise: 12, distanceDelta: 0, pierceFollowersPct: 0, pierceGuard: true, desc: '4칸 안의 적 등 뒤로 순식간에 옮겨 가 찌른다. 막을 수 없고 독을 2번 쌓는다', debuff: { ...db('poison', 6, 2), stacks: 2 } },
  flurry: { name: '연속 찌르기', cd: 40, minRange: 1, maxRange: 1, powerPct: 70, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, hits: 3, desc: '3번 연속으로 찌른다' },
  overhead: { name: '내려찍기', cd: 70, minRange: 1, maxRange: 1, powerPct: 210, poise: 70, distanceDelta: 0, pierceFollowersPct: 70, pierceAll: true, desc: '긴 검으로 앞 2칸을 내려찍는다 (뒤쪽 적은 70%). 무력화 피해가 매우 크다' },
  lunge: { name: '찌르고 빠지기', cd: 40, minRange: 1, maxRange: 1, powerPct: 150, poise: 10, distanceDelta: 0, pierceFollowersPct: 80, pierceAll: true, pierceGuard: true, desc: '앞 2칸을 꿰뚫는 막을 수 없는 찌르기 (뒤쪽 적은 80%). 출혈을 남긴다', debuff: db('bleed', 4, 3) },
  venomStab: { name: '독 찌르기', cd: 40, minRange: 1, maxRange: 1, powerPct: 110, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, desc: '찔러서 독을 3번 쌓는다', debuff: { ...db('poison', 6, 2), stacks: 3 } },
  // ---- 0.18 직업 스킬 ----
  shieldCharge: { name: '방패 돌진', cd: 50, minRange: 1, maxRange: 1, powerPct: 120, poise: 25, distanceDelta: 0, pierceFollowersPct: 0, interrupt: true, desc: '3칸을 달려가 들이받고 한 칸 밀쳐 낸다. 상대가 준비하던 기술을 끊는다. 적이 없어도 달릴 수 있다' },
  rally: { name: '전투 의지', cd: 100, minRange: 1, maxRange: 1, powerPct: 80, poise: 10, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, healPct: 6, desc: '둘레 한 칸의 적을 모두 치고(60%) 최대 체력의 6%를 회복한다. 3칸 안의 동료도 함께 회복한다' },
  sweep: { name: '휩쓸기', cd: 70, minRange: 1, maxRange: 1, powerPct: 110, poise: 15, distanceDelta: 0, pierceFollowersPct: 80, pierceAll: true, desc: '앞 3칸과 양옆, 다섯 칸을 휩쓴다 (주 대상 말고는 80%)' },
  judgment: { name: '심판의 일격', cd: 110, minRange: 1, maxRange: 1, powerPct: 300, poise: 50, distanceDelta: 0, pierceFollowersPct: 20, pierceAll: true, pierceGuard: true, desc: '막을 수 없는 강력한 일격. 맞은 자리에서 십자로 빛이 퍼져 60% 피해를 준다' },
  leapSmash: { name: '도약 내려찍기', cd: 60, minRange: 1, maxRange: 1, powerPct: 160, poise: 30, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, desc: '5칸 안의 적에게 뛰어들어 내려찍는다. 내린 자리 둘레 한 칸은 60%. 구덩이와 적을 뛰어넘는다' },
  bloodRoar: { name: '피의 포효', cd: 100, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, pierceAll: true, noHit: true, healPct: 8, debuff: db('weaken', 6), desc: '포효해 둘레 3칸 모든 적을 6턴 동안 약화시키고, 최대 체력의 8%를 회복한다' },
  frenzyBlows: { name: '광란의 연타', cd: 70, minRange: 1, maxRange: 1, powerPct: 60, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, hits: 4, desc: '4번 연달아 휘두르고 마지막에 한 칸 밀쳐 낸다' },
  decapitate: { name: '처단', cd: 110, minRange: 1, maxRange: 1, powerPct: 280, poise: 40, distanceDelta: 0, pierceFollowersPct: 0, executeBonusPct: 50, desc: '상대 체력이 절반 이하면 피해가 50% 더 들어간다' },
  poisonDart: { name: '독침 투척', cd: 50, minRange: 1, maxRange: 1, powerPct: 90, poise: 6, distanceDelta: 0, pierceFollowersPct: 70, pierceAll: true, debuff: { ...db('poison', 7, 2), stacks: 3 }, desc: '부채꼴로 독침을 뿌린다. 앞으로 퍼지는 3칸 안의 적 모두에게 독을 3번 쌓는다 (주 대상 말고는 70%)' },
  vanish: { name: '그림자 숨기', cd: 80, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, noHit: true, nextCrit: true, gaugeRefundPct: 60, desc: '뒤로 두 칸 물러나며 그림자에 숨는다. 다음 공격이 치명타가 되고 추가 행동이 60% 찬다' },
  throatCut: { name: '목 긋기', cd: 60, minRange: 1, maxRange: 1, powerPct: 130, poise: 12, distanceDelta: 0, pierceFollowersPct: 0, interrupt: true, debuff: db('bleed', 6, 4), desc: '목을 그어 상대가 준비하던 기술을 끊고 출혈을 남긴다' },
  deathDance: { name: '죽음의 춤', cd: 100, minRange: 1, maxRange: 1, powerPct: 55, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, hits: 5, pierceGuard: true, desc: '둘레의 적 사이를 춤추며 막을 수 없는 찌르기를 5번 퍼붓는다 (적이 여럿이면 나뉜다)' },
  // ---- 0.34 레인저 무기·직업 스킬 ----
  curvedShot: { name: '곡사 화살', cd: 40, minRange: 1, maxRange: 3, powerPct: 185, poise: 18, distanceDelta: 0, pierceFollowersPct: 50, pierceAll: true, desc: '포물선으로 떨어져 대상과 그 둘레 한 칸의 적(50%)을 친다' },
  heavyDraw: { name: '강사격', cd: 50, minRange: 1, maxRange: 3, powerPct: 180, poise: 30, distanceDelta: 0, pierceFollowersPct: 0, debuff: db('bleed', 4, 3), desc: '활시위를 끝까지 당겨 쏘아 한 칸 밀어내고, 큰 무력화 피해와 4턴 출혈을 남긴다' },
  boltVolley: { name: '볼트 연사', cd: 50, minRange: 1, maxRange: 3, powerPct: 110, poise: 10, distanceDelta: 0, pierceFollowersPct: 0, hits: 2, pierceGuard: true, desc: '막을 수 없는 석궁 볼트를 2연발로 쏜다' },
  snareArrow: { name: '속박 화살', cd: 50, minRange: 1, maxRange: 3, powerPct: 170, poise: 20, distanceDelta: 0, pierceFollowersPct: 50, pierceAll: true, debuff: db('slow', 5), desc: '덩굴이 터져 대상과 둘레 한 칸의 적(50%)을 5턴 동안 둔화시킨다 (둔화: 두 턴에 한 번만 움직임)' },
  rapidFire: { name: '속사', cd: 60, minRange: 1, maxRange: 3, powerPct: 100, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, hits: 3, desc: '화살 3발이 보이는 적들에게 나뉘어 꽂힌다 (적이 하나면 모두 그 적에게)' },
  hunterMark: { name: '사냥꾼의 표식', cd: 80, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, noHit: true, nextCrit: true, gaugeRefundPct: 50, desc: '약점을 포착한다. 다음 공격이 치명타가 되고 추가 행동이 50% 찬다. 시간이 흐르지 않는다' },
  piercingSnipe: { name: '관통 저격', cd: 100, minRange: 1, maxRange: 3, powerPct: 330, poise: 35, distanceDelta: 0, pierceFollowersPct: 70, pierceAll: true, pierceGuard: true, desc: '막을 수 없는 저격이 8칸을 일직선으로 꿰뚫는다 (뒤쪽 적은 70%)' },
  // ---- 0.35 마법사 무기·직업 스킬 ----
  arcaneBlast: { name: '비전 폭발', cd: 40, minRange: 1, maxRange: 3, powerPct: 165, poise: 18, distanceDelta: 0, pierceFollowersPct: 50, pierceAll: true, dmgType: 'magic', desc: '마력이 터져 대상과 둘레 한 칸의 적(50%)에게 마법 피해를 준다' },
  manaPulse: { name: '마력 파동', cd: 50, minRange: 1, maxRange: 3, powerPct: 95, poise: 24, distanceDelta: 1, pierceFollowersPct: 80, pierceAll: true, dmgType: 'magic', debuff: db('slow', 4), desc: '앞으로 퍼지는 3칸의 적을 모두 두 칸 밀어내고 4턴 동안 둔화시킨다 (주 대상 말고는 80%)' },
  chainLightning: { name: '연쇄 번개', cd: 50, minRange: 1, maxRange: 3, powerPct: 135, poise: 14, distanceDelta: 0, pierceFollowersPct: 65, pierceAll: true, dmgType: 'magic', desc: '번개가 가까운 적으로 네 번까지 이어진다 (3칸씩, 옮겨 간 적은 65%)' },
  emberBolt: { name: '화염 탄환', cd: 40, minRange: 1, maxRange: 3, powerPct: 75, poise: 8, distanceDelta: 0, pierceFollowersPct: 0, hits: 2, dmgType: 'magic', debuff: db('burn', 4, 3), desc: '빠른 화염 탄환 2발. 4턴 화상을 입히고, 기름 위의 적이면 불길이 번진다' },
  frostLance: { name: '서리 창', cd: 40, minRange: 1, maxRange: 3, powerPct: 155, poise: 22, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, pierceGuard: true, dmgType: 'magic', debuff: db('slow', 5), desc: '방어를 꿰뚫는 얼음 창이 5칸을 일직선으로 지난다 (뒤쪽 적은 60%). 5턴 둔화시킨다' },
  fireball: { name: '화염구', cd: 70, minRange: 1, maxRange: 3, powerPct: 185, poise: 22, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, dmgType: 'magic', debuff: db('burn', 4, 3), desc: '고른 자리에서 터져 둘레 한 칸까지 불태운다 (대상 말고는 60%, 화상 4턴). 기름과 폭발통에 불이 붙는다' },
  frostNova: { name: '서리 고리', cd: 80, minRange: 1, maxRange: 3, powerPct: 120, poise: 26, distanceDelta: 1, pierceFollowersPct: 80, pierceAll: true, dmgType: 'magic', debuff: db('slow', 5), desc: '둘레 두 칸을 얼려 모두 한 칸 밀어내고 5턴 동안 둔화시킨다 (주 대상 말고는 80%)' },
  arcaneShield: { name: '마력 보호막', cd: 120, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, noHit: true, shieldPct: 25, gaugeRefundPct: 50, dmgType: 'magic', desc: '최대 체력의 25% 마력 보호막을 두르고 추가 행동이 50% 찬다. 2칸 안의 동료에게도 절반을 둘러 준다. 시간이 흐르지 않는다' },
  thunderbolt: { name: '낙뢰', cd: 100, minRange: 1, maxRange: 3, powerPct: 165, poise: 30, distanceDelta: 0, pierceFollowersPct: 0, interrupt: true, pierceGuard: true, dmgType: 'magic', desc: '7칸까지 닿는 막을 수 없는 벼락. 상대의 시전을 끊고 큰 마법 · 무력화 피해를 준다' },
  arcaneBarrage: { name: '비전 화살비', cd: 110, minRange: 1, maxRange: 3, powerPct: 70, poise: 6, lastHitPoise: 30, distanceDelta: 0, pierceFollowersPct: 0, hits: 4, dmgType: 'magic', desc: '비전 화살 4발이 보이는 적들에게 나뉘어 꽂힌다 (적이 하나면 모두 그 적에게, 마지막 발은 무력화가 크다)' },
  manaDrain: { name: '마력 흡수', cd: 130, minRange: 1, maxRange: 3, powerPct: 180, poise: 16, distanceDelta: 0, pierceFollowersPct: 0, drainPct: 30, dmgType: 'magic', desc: '상대의 마력을 빨아들여 마법 피해를 주고, 준 피해의 30%만큼 체력을 되찾는다' },
  timeWarp: { name: '시간 왜곡', cd: 210, minRange: 1, maxRange: 3, powerPct: 0, poise: 0, distanceDelta: 0, pierceFollowersPct: 0, noHit: true, gaugeRefundPct: 100, cdCutTicks: 40, dmgType: 'magic', desc: '시간을 비틀어 두 번 이어서 행동하고, 다른 주문의 쿨타임을 4턴 줄인다' },
  meteor: { name: '운석 낙하', cd: 180, minRange: 1, maxRange: 3, powerPct: 320, poise: 48, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, pierceGuard: true, dmgType: 'magic', debuff: db('burn', 5, 4), desc: '막을 수 없는 거대 운석. 고른 자리 둘레 두 칸을 뒤덮는다 (대상 말고는 60%, 화상 5턴)' },
};

/** 직업 스킬 (레벨 순서). 전투에는 2개를 골라 들고 간다 */
export const CLASS_SKILLS: Readonly<Record<ClassId, readonly SkillId[]>> = {
  warrior: ['crushingBlow', 'shieldCharge', 'rally', 'sweep', 'judgment', 'swParryStance', 'swOathMark', 'swSwordThrow', 'swDuel', 'swBlockEcho', 'swIssen', 'swVerdict', 'swKingReturn'],
  barbarian: ['savageStrike', 'leapSmash', 'bloodRoar', 'frenzyBlows', 'decapitate', 'axBloodOath', 'axWhirl', 'axRend', 'axRoar', 'axBoomerang', 'axStomp', 'axLastStand', 'axQuake'],
  rogue: ['shadowStab', 'poisonDart', 'vanish', 'throatCut', 'deathDance', 'dgWeakSpot', 'dgVenomBurst', 'dgClone', 'dgSwitch', 'dgPickStrike', 'dgThroat', 'dgSmoke', 'dgDanse'],
  ranger: ['backstepShot', 'snareArrow', 'rapidFire', 'hunterMark', 'piercingSnipe', 'bwFocus', 'bwTrap', 'bwRecover', 'bwLongShot', 'bwMarkPrey', 'bwScatter', 'bwHawkEye', 'bwSkyArrow'],
  mage: ['fireball', 'frostNova', 'arcaneShield', 'thunderbolt', 'arcaneBarrage', 'manaDrain', 'meteor', 'timeWarp', 'mgBrand', 'mgMirror', 'mgFrenzy', 'mgCurseShift', 'mgGravity', 'mgMine', 'mgRewind', 'mgDetonate'],
};
/** v1.2 모험가 스킬 해금 레벨 (서적 등급·드문 정도). 없으면 classSkillLevel */
export const ADV_SKILL_LEVELS: Partial<Record<SkillId, number>> = {
  swParryStance: 2,
  swOathMark: 4,
  swSwordThrow: 6,
  swDuel: 8,
  swBlockEcho: 10,
  swIssen: 13,
  swVerdict: 16,
  swKingReturn: 19,
  axBloodOath: 2,
  axWhirl: 4,
  axRend: 6,
  axRoar: 8,
  axBoomerang: 10,
  axStomp: 13,
  axLastStand: 16,
  axQuake: 19,
  dgWeakSpot: 2,
  dgVenomBurst: 4,
  dgClone: 6,
  dgSwitch: 8,
  dgPickStrike: 10,
  dgThroat: 13,
  dgSmoke: 16,
  dgDanse: 19,
  bwFocus: 2,
  bwTrap: 4,
  bwRecover: 6,
  bwLongShot: 8,
  bwMarkPrey: 10,
  bwScatter: 13,
  bwHawkEye: 16,
  bwSkyArrow: 19,
  mgBrand: 2,
  mgMirror: 4,
  mgFrenzy: 6,
  mgCurseShift: 8,
  mgGravity: 10,
  mgMine: 13,
  mgRewind: 16,
  mgDetonate: 19,
};

/** 주문 원소 (원소 낙인·반응) */
export const SPELL_ELEMENT: Partial<Record<SkillId, 'fire' | 'ice' | 'bolt'>> = { fireball: 'fire', meteor: 'fire', frostNova: 'ice', thunderbolt: 'bolt' };

/** 직업 스킬이 열리는 레벨 (CLASS_SKILLS 순서) */
export const CLASS_SKILL_LEVELS: readonly number[] = [1, 3, 6, 10, 14];
// ---- 모험가 (v0.96) ------------------------------------------------------------
// 모험가는 직업이 없다. 들고 있는 무기의 계열이 전투 방식(방어·공격 기믹·직업 자원)을 정한다.
// 영웅의 classId는 그 계열 직업으로 바뀌어(스왑·장착 때마다) 기존 직업별 전투 코드가 그대로 따라온다.

/** 무기 계열 = 그 무기를 대표하는 직업의 전투 방식 (검·방패 전사 · 도끼 바바리안 · 단검 도적 · 활 레인저 · 마법 무기 마법사) */
export const WEAPON_FAMILY: Record<WeaponId, ClassId> = {
  longsword: 'warrior',
  broadsword: 'warrior',
  zweihander: 'warrior',
  falchion: 'warrior',
  roundShield: 'warrior',
  kiteShield: 'warrior',
  bossKingSword: 'warrior',
  bossMalokBlade: 'warrior',
  greataxe: 'barbarian',
  handaxe: 'barbarian',
  bossGolemAxe: 'barbarian',
  dagger: 'rogue',
  rapier: 'rogue',
  stiletto: 'rogue',
  shortsword: 'rogue',
  bossVladDagger: 'rogue',
  shortbow: 'ranger',
  recurveBow: 'ranger',
  longbow: 'ranger',
  crossbow: 'ranger',
  bossVladBow: 'ranger',
  staff: 'mage',
  grimoire: 'mage',
  crystalStaff: 'mage',
  arcaneWand: 'mage',
  ancientTome: 'mage',
  emberWand: 'mage',
  frostWand: 'mage',
  runicStaff: 'mage',
  archmageStaff: 'mage',
  bossVladTome: 'mage',
  bossMalokStaff: 'mage',
};

/** 계열 이름 (화면용) */
export const FAMILY_NAME: Record<ClassId, string> = { warrior: '검', barbarian: '도끼', rogue: '단검', ranger: '활', mage: '마법 무기' };

/** 이 직업 스킬은 어느 계열 무기로 쓰나 (스킬이 들어 있는 직업) */
/** 모험가 기초 스킬 (처음부터 열림 · 서적 없음 · 무기 계열 상관없음) */
export const ADV_BASIC_SKILLS: readonly SkillId[] = ['advStrike', 'advFirstAid', 'advPebble'];

/** 모험가 지금 무기 계열에서 쓰는 스킬 칸: 마법 무기면 스크롤북(비었으면 기초 스킬), 아니면 스킬 칸 */
export function advStyleSkills(a: { skills: readonly SkillId[]; spells: readonly SkillId[] }, style: ClassId): SkillId[] {
  if (style !== 'mage') return a.skills.slice(0, ADV_SKILL_SLOTS);
  return a.spells.length > 0 ? a.spells.slice(0, SCROLLBOOK_SLOTS) : a.skills.filter((id) => ADV_BASIC_SKILLS.includes(id));
}

export function skillFamily(id: SkillId): ClassId | null {
  for (const c of CLASS_IDS) if (CLASS_SKILLS[c].includes(id)) return c;
  return null;
}

/** 모험가 칸 수 */
export const ADV_SLOTS = 3;
/** 모험가 스탯 시작값 (직업 캐릭터는 합계 105, 모험가는 7×8=56에서 시작) */
export const ADV_BASE_STAT = 8;
/** 모험가 스탯 하나의 최대값 (배분 포함, v9.8: 25 → 20) */
export const ADV_STAT_MAX = 20;
/** 모험가가 그 레벨까지 받은 스탯 포인트 (v9.8 너프: 레벨마다 1, Lv20에 19 · Lv30에 29. 예전 50 · 76) */
export function advPoints(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.min(MAX_LEVEL, lv) - 1;
}
/** 모험가 스킬 칸 수 (v9.8: 2 → 4. 주문은 스크롤북에 따로) */
export const ADV_SKILL_SLOTS = 4;
/** 스킬 칸을 쓰는 행동 이름 (앞에서부터) */
export const SKILL_SLOTS = ['classSkill', 'classSkill2', 'classSkill3', 'classSkill4'] as const;

/** 마법사 스크롤북 주문이 열리는 레벨 (CLASS_SKILLS.mage 순서) */
export const MAGE_SPELL_LEVELS: readonly number[] = [1, 1, 3, 6, 9, 12, 15, 18];
/** 마법사 스크롤북에 등록할 수 있는 주문 수 */
export const SCROLLBOOK_SLOTS = 4;

/** 직업 스킬 i번째가 열리는 레벨 */
export function classSkillLevel(cls: ClassId, i: number): number {
  return (cls === 'mage' ? MAGE_SPELL_LEVELS[i] : CLASS_SKILL_LEVELS[i]) ?? 99;
}

/** 직업 스킬을 몇 개까지 장착(등록)하나: 마법사는 스크롤북 칸 수, 나머지는 2칸 */
export function classSkillSlots(cls: ClassId): number {
  return cls === 'mage' ? SCROLLBOOK_SLOTS : ADV_SKILL_SLOTS;
}

/** 피해 종류: 물리(붉은색) · 마법(파란색) */
export type DmgType = 'phys' | 'magic';
export const DMG_LABEL: Record<DmgType, string> = { phys: '물리', magic: '마법' };
export const DMG_COLOR: Record<DmgType, string> = { phys: '#ff7f6e', magic: '#72b8ff' };
export const HEAL_COLOR = '#8fe08a';
export const BUFF_COLOR = '#e8c46a';

export function skillDmgType(id: SkillId): DmgType {
  return SKILLS[id].dmgType ?? 'phys';
}

/** 계수 조각 (색칠해서 보여 줄 때): 물리 240% · 물리 70%×3 · 회복 20% */
export function skillCoefParts(id: SkillId): { text: string; color: string }[] {
  const s = SKILLS[id];
  const parts: { text: string; color: string }[] = [];
  const t = skillDmgType(id);
  if (s.noHit !== true) parts.push({ text: `${DMG_LABEL[t]} ${s.powerPct}%${(s.hits ?? 1) > 1 ? `×${s.hits}` : ''}`, color: DMG_COLOR[t] });
  if (s.healPct !== undefined) parts.push({ text: `회복 ${s.healPct}%`, color: HEAL_COLOR });
  if (s.shieldPct !== undefined) parts.push({ text: `보호막 ${s.shieldPct}%`, color: DMG_COLOR.magic });
  if (s.noHit === true && s.nextCrit === true) parts.push({ text: '다음 공격 치명타', color: BUFF_COLOR });
  return parts;
}

/** 스킬 계수 한 줄: 물리 240% · 물리 70%×3 · 회복 20% */
export function skillCoef(id: SkillId): string {
  return skillCoefParts(id)
    .map((p) => p.text)
    .join(' · ');
}

// ---- 직업 ------------------------------------------------------------------

export interface ClassDef {
  name: string;
  short: string;
  color: string;
  trait: string;
  stats: Stats;
  classSkill: SkillId;
  /** 기본 공격 회피 확률 % */
  evadePct: number;
  /** 기본 장비를 줄 때 가방에 같이 넣어 주는 소모품 (처음 시작·사망 후) */
  supplies: Partial<Record<ItemId, number>>;
  /** 저장된 장비가 없을 때 주는 기본 장비 (아이템 베이스 id, 커먼) */
  starter: Partial<Record<EquipSlot, string>>;
  /** 2번 키로 던지는 소모품 (없으면 null) */
  throwable: ItemId | null;
}

export const CLASS_IDS: readonly ClassId[] = ['warrior', 'barbarian', 'rogue', 'ranger', 'mage'];
/** 지금 고를 수 있는 직업 (v0.35: 마법사 정식 출시) */
export const PLAYABLE_CLASSES: readonly ClassId[] = ['warrior', 'barbarian', 'rogue', 'ranger', 'mage'];

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    name: '전사',
    short: '전',
    color: '#d9534f',
    trait: '모든 스탯이 고른 기준 직업 · 판금 착용 가능 · 방패를 들면 받는 피해 -15%',
    // 기준 직업: 모든 스탯 15 (스탯 커브의 기준점. 15보다 낮으면 그만큼 손해)
    stats: { agi: 15, det: 15, dex: 15, str: 15, int: 15, vit: 15, wil: 15 },
    classSkill: 'crushingBlow',
    evadePct: 0,
    supplies: { potion: 3, axe: 3 },
    starter: { main: 'longsword', sub: 'roundShield', head: 'plateHelm', chest: 'plateCuirass', legs: 'leatherPants', feet: 'leatherBoots' },
    throwable: 'axe',
  },
  barbarian: {
    name: '바바리안',
    short: '바',
    color: '#d0743a',
    trait: '힘과 체력이 높고 몸이 무겁다 · 도끼의 한 방 · 판금 착용 가능',
    // 힘·활력·의지가 높고 민첩·탐지력·재주·지능이 낮다 (합 105, 전사와 같음)
    stats: { agi: 12, det: 13, dex: 12, str: 21, int: 10, vit: 20, wil: 17 },
    classSkill: 'savageStrike',
    evadePct: 0,
    supplies: { potion: 3, axe: 2 },
    starter: { main: 'greataxe', sub: 'handaxe', head: 'leatherCap', chest: 'leatherArmor', legs: 'leatherPants', feet: 'leatherBoots' },
    throwable: 'axe',
  },
  rogue: {
    name: '도적',
    short: '도',
    color: '#9a7ae0',
    trait: '빠르고 날렵하지만 힘과 체력이 낮다 · 회피 15% · 천·가죽만 착용',
    // 민첩·탐지력·재주가 높고 힘·활력이 낮다 (합 105)
    stats: { agi: 21, det: 19, dex: 20, str: 11, int: 13, vit: 11, wil: 10 },
    classSkill: 'shadowStab',
    evadePct: 15,
    supplies: { potion: 3, star: 3 },
    starter: { main: 'dagger', sub: 'shortsword', head: 'hood', chest: 'leatherArmor', legs: 'clothPants', feet: 'clothShoes', hands: 'leatherGloves' },
    throwable: 'star',
  },
  ranger: {
    name: '레인저',
    short: '레',
    color: '#4fae6f',
    trait: '원거리 선공권 · 조준 원 정밀 사격 · 회피 12% · 천·가죽만 착용',
    // 탐지력·민첩·재주가 높고 힘·활력이 낮다 (합 105)
    stats: { agi: 19, det: 21, dex: 18, str: 12, int: 13, vit: 12, wil: 10 },
    classSkill: 'backstepShot',
    evadePct: 12,
    supplies: { potion: 3 },
    starter: { main: 'shortbow', sub: 'shortsword', head: 'leatherCap', chest: 'leatherArmor', legs: 'leatherPants', feet: 'clothShoes' },
    throwable: null,
  },
  mage: {
    name: '마법사',
    short: '마',
    color: '#5caeff',
    trait: '원거리 선공권 · 마법진 룬 시전(70~135%) · 주문력(지능·의지) · 천·가죽 착용 가능',
    // 지능·의지가 매우 높고 힘·활력이 낮다 (합 105)
    stats: { agi: 13, det: 16, dex: 14, str: 9, int: 23, vit: 10, wil: 20 },
    classSkill: 'fireball',
    evadePct: 5,
    supplies: { potion: 3 },
    starter: { main: 'staff', sub: 'grimoire', head: 'wizardHat', chest: 'robe', legs: 'clothPants', feet: 'clothShoes' },
    throwable: null,
  },
};

export function isWeaponId(id: string): id is WeaponId {
  return Object.prototype.hasOwnProperty.call(WEAPONS, id);
}

/** 레인저 필수 장착 활(단궁·곡궁·장궁) 여부 */
export function isBowWeapon(id: string): boolean {
  return isWeaponId(id) && WEAPONS[id].bow === true;
}

// ---- 몬스터 ----------------------------------------------------------------

export interface MonsterSkillDef {
  name: string;
  check: Exclude<CheckType, 'support'>;
  castTicks: number;
  damage: number;
  cd: number;
  minRange: number;
  maxRange: number;
  /** 연속 터치 박자 수 (그 외 1) */
  beats: number;
  /** 막지 못하면 거는 디버프 (피해를 다 막으면 없음 · Great/Good 절반 시간 · Bad/Miss 전부) */
  debuff?: DebuffSpec;
}

export interface MonsterDef {
  name: string;
  glyph: string;
  color: string;
  hp: number;
  poise: number;
  atk: number;
  minRange: number;
  maxRange: number;
  combatFill: number;
  moveFill: number;
  /** 내 공격을 받아치는 방어 숙련도 % (재주·장비 코스트로 감소) */
  guardPct: number;
  /** 대응 난이도 0~100 (판정 창이 좁아짐) */
  difficulty: number;
  /** 보스: 전투 화면 위쪽에 큰 체력바 (일반 몹은 머리 옆 작은 판) */
  boss?: boolean;
  /** 네임드: 특수 개체. 큰 체력바, 처치하면 고유 네임드 유니크를 확정으로 떨어뜨린다 */
  named?: NamedLoot;
  supportDamage: number;
  traits: readonly string[];
  skills: readonly MonsterSkillDef[];
  /** 처치 경험치 (일반 등급 기준, 등급이 오르면 배로) */
  xp: number;
}

/** 네임드가 확정으로 떨어뜨리는 고유 아이템 */
export interface NamedLoot {
  baseId: string;
  title: string;
  /** 고유 유니크 옵션 (값 고정) */
  unique: { key: 'judge' | 'counter' | 'retreat' | 'power' | 'hp' | 'crit'; value: number };
}

/** 던전에 무작위로 배치되는 일반 몬스터 10종 (추격자는 탈출을 시작하면, 미믹은 상자에서, 보스·네임드는 따로) */
export const MONSTER_KIND_LIST: readonly MonsterKind[] = ['goblin', 'skeletonArcher', 'ghoul', 'rat', 'spider', 'skeletonWarrior', 'orc', 'cultist', 'wraith', 'slime', 'boneCaller', 'tunnelWorm'];
/** 보스방에 나오는 보스 */
export const BOSS_KINDS: readonly MonsterKind[] = ['boneKing', 'fleshGolem'];
/** 낮은 확률로 나오는 네임드 */
export const NAMED_KINDS: readonly MonsterKind[] = ['namedGoblin', 'namedGhoul', 'namedWraith', 'namedOrc'];

/** 저주받은 성 무작위 배치 일반 몬스터 4종 (저주받은 기사·석상 가고일·흡혈귀 귀족·원혼 밴시) */
export const CASTLE_MONSTER_KIND_LIST: readonly MonsterKind[] = ['cursedKnight', 'gargoyle', 'vampireNoble', 'banshee', 'boltGuard', 'candleMaid', 'graveHound', 'hollowArmor', 'bloodBat'];
/** 저주받은 성 보스 (백작 블라드) */
export const CASTLE_BOSS_KINDS: readonly MonsterKind[] = ['countVlad', 'duchessIsolde'];
/** 저주받은 성 네임드 (영주 발레리안) */
export const CASTLE_NAMED_KINDS: readonly MonsterKind[] = ['lordValerian'];

/** 불타는 심연 무작위 배치 일반 몬스터 4종 (지옥 임프·지옥 사냥개·화염 골렘·심연 악마) */
export const INFERNO_MONSTER_KIND_LIST: readonly MonsterKind[] = ['hellImp', 'hellhound', 'magmaGolem', 'abyssDemon', 'ashShaman', 'chainWarden', 'emberWisp', 'ashHusk', 'doomRinger'];
/** 불타는 심연 보스 (지옥군주 말로크) */
export const INFERNO_BOSS_KINDS: readonly MonsterKind[] = ['lordMalok', 'warlordAskar'];
/** 불타는 심연 네임드 (잿빛 처형자) */
export const INFERNO_NAMED_KINDS: readonly MonsterKind[] = ['ashExecutioner'];

export function monsterPoolFor(theme: DungeonTheme | undefined): readonly MonsterKind[] {
  if (theme === 'castle') return CASTLE_MONSTER_KIND_LIST;
  if (theme === 'inferno') return INFERNO_MONSTER_KIND_LIST;
  return MONSTER_KIND_LIST;
}

export function bossPoolFor(theme: DungeonTheme | undefined): readonly MonsterKind[] {
  if (theme === 'castle') return CASTLE_BOSS_KINDS;
  if (theme === 'inferno') return INFERNO_BOSS_KINDS;
  return BOSS_KINDS;
}

export function namedPoolFor(theme: DungeonTheme | undefined): readonly MonsterKind[] {
  if (theme === 'castle') return CASTLE_NAMED_KINDS;
  if (theme === 'inferno') return INFERNO_NAMED_KINDS;
  return NAMED_KINDS;
}

type Sk = MonsterSkillDef;
function sk(name: string, check: Sk['check'], castTicks: number, damage: number, cd: number, minRange = 1, maxRange = 1, beats = 1, debuff?: DebuffSpec): Sk {
  const out: Sk = { name, check, castTicks, damage, cd, minRange, maxRange, beats };
  if (debuff !== undefined) out.debuff = debuff;
  return out;
}

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  goblin: {
    name: '고블린',
    glyph: '고',
    color: '#5fbf5f',
    hp: 45,
    poise: 35,
    atk: 6,
    minRange: 1,
    maxRange: 1,
    combatFill: 45,
    moveFill: 280,
    guardPct: 10,
    difficulty: 0,
    supportDamage: 4,
    traits: ['빠름', '근접'],
    skills: [sk('기습 찌르기', 'swap', 12, 13, 70), sk('난도질', 'multi', 14, 15, 110, 1, 1, 3, db('bleed', 4, 2))],
    xp: 8,
  },
  skeletonArcher: {
    name: '해골 궁수',
    glyph: '해',
    color: '#d9d2bd',
    hp: 38,
    poise: 30,
    atk: 6,
    minRange: 2,
    maxRange: 3,
    combatFill: 36,
    moveFill: 200,
    guardPct: 20,
    difficulty: 20,
    supportDamage: 5,
    traits: ['원거리', '공격을 잘 막음'],
    skills: [sk('화살 비', 'swipe', 16, 15, 100, 1, 3), sk('조준 사격', 'parry', 20, 20, 130, 2, 3, 1, db('bleed', 4, 2))],
    xp: 10,
  },
  ghoul: {
    name: '구울',
    glyph: '구',
    color: '#a46bd1',
    hp: 80,
    poise: 60,
    atk: 9,
    minRange: 1,
    maxRange: 1,
    combatFill: 30,
    moveFill: 150,
    guardPct: 15,
    difficulty: 30,
    supportDamage: 6,
    traits: ['느림', '무력화 어려움'],
    skills: [sk('내려찍기', 'parry', 18, 24, 100), sk('물어뜯기', 'swap', 12, 15, 80, 1, 1, 1, db('poison', 6, 2))],
    xp: 14,
  },
  rat: {
    name: '거대 쥐',
    glyph: '쥐',
    color: '#9a8a76',
    hp: 28,
    poise: 20,
    atk: 5,
    minRange: 1,
    maxRange: 1,
    combatFill: 55,
    moveFill: 320,
    guardPct: 5,
    difficulty: 0,
    supportDamage: 3,
    traits: ['매우 빠름', '약함'],
    skills: [sk('물어뜯기', 'swap', 10, 10, 60, 1, 1, 1, db('poison', 5, 1)), sk('할퀴기', 'multi', 12, 11, 100, 1, 1, 2)],
    xp: 6,
  },
  spider: {
    name: '동굴 거미',
    glyph: '거',
    color: '#7aa05a',
    hp: 42,
    poise: 30,
    atk: 6,
    minRange: 1,
    maxRange: 2,
    combatFill: 42,
    moveFill: 260,
    guardPct: 10,
    difficulty: 15,
    supportDamage: 4,
    traits: ['독니', '거미줄'],
    skills: [sk('거미줄 뱉기', 'swipe', 14, 12, 90, 1, 2, 1, db('slow', 5)), sk('독니', 'multi', 14, 15, 110, 1, 1, 2, db('poison', 6, 2))],
    xp: 9,
  },
  skeletonWarrior: {
    name: '해골 전사',
    glyph: '뼈',
    color: '#cfc6a8',
    hp: 62,
    poise: 50,
    atk: 7,
    minRange: 1,
    maxRange: 1,
    combatFill: 34,
    moveFill: 190,
    guardPct: 30,
    difficulty: 25,
    supportDamage: 5,
    traits: ['방패', '공격을 잘 막음'],
    skills: [sk('방패 강타', 'parry', 18, 18, 100), sk('연속 베기', 'multi', 16, 17, 120, 1, 1, 3)],
    xp: 12,
  },
  orc: {
    name: '오크 도끼병',
    glyph: '오',
    color: '#7aa04a',
    hp: 95,
    poise: 70,
    atk: 10,
    minRange: 1,
    maxRange: 1,
    combatFill: 28,
    moveFill: 170,
    guardPct: 10,
    difficulty: 30,
    supportDamage: 7,
    traits: ['느림', '강한 한 방'],
    skills: [sk('도끼 내려찍기', 'parry', 22, 30, 120, 1, 1, 1, db('bleed', 5, 3)), sk('휘두르기', 'swipe', 16, 20, 100)],
    xp: 16,
  },
  cultist: {
    name: '광신도',
    glyph: '광',
    color: '#c0504a',
    hp: 50,
    poise: 30,
    atk: 6,
    minRange: 2,
    maxRange: 3,
    combatFill: 36,
    moveFill: 210,
    guardPct: 10,
    difficulty: 25,
    supportDamage: 6,
    traits: ['원거리 주문', '저주'],
    skills: [sk('저주의 화살', 'swipe', 18, 18, 100, 1, 3, 1, db('weaken', 6)), sk('핏빛 의식', 'parry', 24, 26, 140, 1, 3, 1, db('bleed', 5, 3))],
    xp: 13,
  },
  wraith: {
    name: '망령',
    glyph: '망',
    color: '#8ab0d0',
    hp: 55,
    poise: 40,
    atk: 8,
    minRange: 1,
    maxRange: 2,
    combatFill: 44,
    moveFill: 280,
    guardPct: 25,
    difficulty: 40,
    supportDamage: 6,
    traits: ['빠름', '공격 타이밍이 불규칙'],
    skills: [sk('영혼 할퀴기', 'multi', 14, 18, 100, 1, 1, 4), sk('비명', 'swipe', 12, 16, 90, 1, 2, 1, db('slow', 4)), sk('그림자 찌르기', 'swap', 10, 20, 110)],
    xp: 15,
  },
  slime: {
    name: '산성 점액',
    glyph: '점',
    color: '#7ad06a',
    hp: 72,
    poise: 90,
    atk: 5,
    minRange: 1,
    maxRange: 1,
    combatFill: 26,
    moveFill: 120,
    guardPct: 0,
    difficulty: 10,
    supportDamage: 4,
    traits: ['아주 느림', '무력화 매우 어려움'],
    skills: [sk('산성 분출', 'swipe', 18, 16, 100, 1, 1, 1, db('poison', 6, 2)), sk('덮치기', 'parry', 20, 20, 120)],
    xp: 10,
  },
  mimic: {
    name: '미믹',
    glyph: '믹',
    color: '#c08a3a',
    hp: 95,
    poise: 60,
    atk: 10,
    minRange: 1,
    maxRange: 1,
    combatFill: 40,
    moveFill: 150,
    guardPct: 15,
    difficulty: 35,
    supportDamage: 6,
    traits: ['보물상자로 위장', '처치하면 상자 내용물을 준다'],
    skills: [sk('집어삼키기', 'parry', 18, 26, 100), sk('혀 채찍', 'swipe', 12, 18, 80, 1, 1, 1, db('slow', 4)), sk('이빨 연타', 'multi', 16, 22, 120, 1, 1, 3)],
    xp: 30,
  },
  boneKing: {
    name: '해골 왕',
    glyph: '왕',
    color: '#e8d890',
    hp: 320,
    poise: 110,
    atk: 13,
    minRange: 1,
    maxRange: 2,
    combatFill: 34,
    moveFill: 160,
    guardPct: 25,
    difficulty: 45,
    supportDamage: 8,
    boss: true,
    traits: ['보스', '공격을 잘 막음', '처치 시 레어 이상 3개'],
    skills: [sk('왕의 일격', 'parry', 22, 34, 110), sk('뼈 폭풍', 'swipe', 16, 26, 100, 1, 2, 1, db('bleed', 5, 4)), sk('연속 찌르기', 'multi', 18, 28, 120, 1, 1, 4), sk('방패 밀치기', 'swap', 12, 20, 90, 1, 1, 1, db('weaken', 5))],
    xp: 150,
  },
  fleshGolem: {
    name: '살덩이 골렘',
    glyph: '골',
    color: '#c07070',
    hp: 420,
    poise: 130,
    atk: 15,
    minRange: 1,
    maxRange: 1,
    combatFill: 24,
    moveFill: 130,
    guardPct: 10,
    difficulty: 35,
    supportDamage: 9,
    boss: true,
    traits: ['보스', '느림', '무력화 매우 어려움', '처치 시 레어 이상 3개'],
    skills: [sk('대지 강타', 'parry', 26, 40, 130, 1, 1, 1, db('slow', 5)), sk('휩쓸기', 'swipe', 18, 28, 100), sk('짓뭉개기', 'swap', 14, 24, 100)],
    xp: 150,
  },
  namedGoblin: {
    name: '고블린 두목 그루크',
    glyph: '두',
    color: '#e0c040',
    hp: 110,
    poise: 70,
    atk: 9,
    minRange: 1,
    maxRange: 1,
    combatFill: 48,
    moveFill: 290,
    guardPct: 15,
    difficulty: 30,
    supportDamage: 6,
    named: { baseId: 'leatherGloves', title: '그루크의 끈적한 장갑', unique: { key: 'judge', value: 30 } },
    traits: ['네임드', '매우 빠름', '처치 시 고유 유니크'],
    skills: [sk('기습 찌르기', 'swap', 10, 18, 60), sk('난도질', 'multi', 14, 22, 100, 1, 1, 4), sk('독 바른 단검', 'parry', 16, 24, 110, 1, 1, 1, db('poison', 8, 3))],
    xp: 120,
  },
  namedGhoul: {
    name: '식인귀 모르그',
    glyph: '모',
    color: '#c070e0',
    hp: 170,
    poise: 110,
    atk: 12,
    minRange: 1,
    maxRange: 1,
    combatFill: 32,
    moveFill: 170,
    guardPct: 15,
    difficulty: 35,
    supportDamage: 7,
    named: { baseId: 'boneNecklace', title: '모르그의 이빨 목걸이', unique: { key: 'counter', value: 15 } },
    traits: ['네임드', '무력화 어려움', '처치 시 고유 유니크'],
    skills: [sk('내려찍기', 'parry', 18, 32, 100), sk('물어뜯기', 'swap', 12, 22, 80), sk('광란', 'multi', 18, 30, 130, 1, 1, 4, db('bleed', 5, 4))],
    xp: 120,
  },
  namedWraith: {
    name: '울부짖는 에델',
    glyph: '에',
    color: '#a0d0ff',
    hp: 120,
    poise: 70,
    atk: 10,
    minRange: 1,
    maxRange: 2,
    combatFill: 46,
    moveFill: 300,
    guardPct: 30,
    difficulty: 50,
    supportDamage: 7,
    named: { baseId: 'travelCloak', title: '에델의 수의', unique: { key: 'retreat', value: 15 } },
    traits: ['네임드', '빠름', '공격 타이밍이 매우 불규칙', '처치 시 고유 유니크'],
    skills: [sk('영혼 할퀴기', 'multi', 14, 22, 100, 1, 1, 5), sk('통곡', 'swipe', 12, 22, 90, 1, 2, 1, db('weaken', 6)), sk('그림자 찌르기', 'swap', 10, 24, 100)],
    xp: 120,
  },
  namedOrc: {
    name: '도살자 크랄',
    glyph: '크',
    color: '#a0c040',
    hp: 200,
    poise: 130,
    atk: 14,
    minRange: 1,
    maxRange: 1,
    combatFill: 28,
    moveFill: 180,
    guardPct: 15,
    difficulty: 35,
    supportDamage: 8,
    named: { baseId: 'silverRing', title: '크랄의 도살자 인장', unique: { key: 'power', value: 12 } },
    traits: ['네임드', '강한 한 방', '처치 시 고유 유니크'],
    skills: [sk('도살', 'parry', 22, 40, 120, 1, 1, 1, db('bleed', 6, 4)), sk('휘두르기', 'swipe', 16, 28, 100), sk('발길질', 'swap', 12, 20, 80)],
    xp: 120,
  },
  stalker: {
    name: '추격자',
    glyph: '추',
    color: '#ff3a5a',
    hp: 120,
    poise: 80,
    atk: 11,
    minRange: 1,
    maxRange: 1,
    combatFill: 40,
    moveFill: 330,
    guardPct: 20,
    difficulty: 45,
    supportDamage: 8,
    traits: ['매우 빠름', '탈출을 노림', '처치 시 레어 이상 2개'],
    boss: true,
    skills: [sk('도약 베기', 'parry', 16, 26, 90, 1, 2), sk('연속 할퀴기', 'multi', 18, 24, 110, 1, 1, 4, db('bleed', 5, 3)), sk('그림자 휩쓸기', 'swipe', 14, 22, 100, 1, 3)],
    xp: 60,
  },
  // 결투장 고스트: 실제 값은 상대 장비로 만든 정의(GameState.rival)를 쓴다. 이건 자리용 기본값
  rival: {
    name: '고스트',
    glyph: '혼',
    color: '#b9a0ff',
    hp: 120,
    poise: 70,
    atk: 10,
    minRange: 1,
    maxRange: 1,
    combatFill: 38,
    moveFill: 250,
    guardPct: 15,
    difficulty: 30,
    supportDamage: 6,
    traits: ['고스트'],
    boss: true,
    skills: [sk('베기', 'parry', 16, 18, 90)],
    xp: 0,
  },
  // ---- 0.31 저주받은 성 전용 몬스터 ----
  cursedKnight: {
    name: '저주받은 기사',
    glyph: '기',
    color: '#c8826e',
    hp: 88,
    poise: 72,
    atk: 11,
    minRange: 1,
    maxRange: 1,
    combatFill: 35,
    moveFill: 185,
    guardPct: 28,
    difficulty: 30,
    supportDamage: 6,
    traits: ['성 경비대', '방패 막기', '출혈 일격'],
    skills: [sk('저주받은 찌르기', 'parry', 18, 26, 100, 1, 1, 1, db('bleed', 5, 3)), sk('방패 강타', 'swap', 12, 20, 85), sk('연속 참격', 'multi', 15, 21, 115, 1, 1, 3)],
    xp: 16,
  },
  gargoyle: {
    name: '석상 가고일',
    glyph: '가',
    color: '#9aa4ae',
    hp: 76,
    poise: 85,
    atk: 10,
    minRange: 1,
    maxRange: 2,
    combatFill: 38,
    moveFill: 220,
    guardPct: 24,
    difficulty: 35,
    supportDamage: 6,
    traits: ['석조 피부', '무력화 어려움', '급습'],
    skills: [sk('석조 내려찍기', 'parry', 20, 28, 105, 1, 2), sk('발톱 휩쓸기', 'swipe', 14, 21, 90, 1, 2, 1, db('weaken', 5)), sk('연속 할퀴기', 'multi', 14, 19, 110, 1, 1, 3)],
    xp: 15,
  },
  vampireNoble: {
    name: '흡혈귀 귀족',
    glyph: '흡',
    color: '#d4546a',
    hp: 72,
    poise: 52,
    atk: 11,
    minRange: 1,
    maxRange: 2,
    combatFill: 46,
    moveFill: 275,
    guardPct: 18,
    difficulty: 40,
    supportDamage: 7,
    traits: ['빠름', '선혈 출혈', '야행성'],
    skills: [sk('선혈 세이버', 'swap', 11, 22, 75, 1, 2, 1, db('bleed', 6, 3)), sk('박쥐 폭풍', 'swipe', 15, 20, 95, 1, 2, 1, db('slow', 5)), sk('흡혈 연타', 'multi', 15, 22, 110, 1, 1, 4, db('bleed', 4, 2))],
    xp: 18,
  },
  banshee: {
    name: '원혼 밴시',
    glyph: '밴',
    color: '#88d8e6',
    hp: 62,
    poise: 44,
    atk: 9,
    minRange: 1,
    maxRange: 3,
    combatFill: 44,
    moveFill: 265,
    guardPct: 22,
    difficulty: 42,
    supportDamage: 7,
    traits: ['원거리 영혼', '비명 둔화', '약화 저주'],
    skills: [sk('한맺힌 통곡', 'swipe', 14, 22, 90, 1, 3, 1, db('slow', 5)), sk('영혼 쇄도', 'multi', 15, 21, 110, 1, 2, 4, db('weaken', 5)), sk('냉기 일격', 'parry', 19, 26, 120, 1, 3)],
    xp: 17,
  },
  lordValerian: {
    name: '영주 발레리안',
    glyph: '발',
    color: '#d290ff',
    hp: 215,
    poise: 135,
    atk: 15,
    minRange: 1,
    maxRange: 2,
    combatFill: 40,
    moveFill: 230,
    guardPct: 25,
    difficulty: 48,
    supportDamage: 8,
    named: { baseId: 'garnetRing', title: '발레리안의 핏빛 석류석 반지', unique: { key: 'power', value: 15 } },
    traits: ['성 네임드', '도끼·검 연계', '처치 시 고유 유니크'],
    skills: [sk('성주 처형', 'parry', 20, 42, 110, 1, 2, 1, db('bleed', 6, 4)), sk('그림자 돌진', 'swap', 11, 26, 80, 1, 2, 1, db('weaken', 6)), sk('망령 베기', 'multi', 16, 30, 115, 1, 1, 4, db('slow', 5))],
    xp: 140,
  },
  countVlad: {
    name: '백작 블라드',
    glyph: '블',
    color: '#ff5268',
    hp: 460,
    poise: 105,
    atk: 17,
    minRange: 1,
    maxRange: 3,
    combatFill: 42,
    moveFill: 210,
    guardPct: 28,
    difficulty: 52,
    supportDamage: 10,
    boss: true,
    traits: ['저주받은 성 군주', '선혈·저주 패턴', '처치 시 레어 이상 3개'],
    skills: [sk('진홍의 심판', 'parry', 22, 46, 110, 1, 2, 1, db('bleed', 6, 4)), sk('적월의 참격', 'swipe', 16, 34, 95, 1, 3, 1, db('weaken', 6)), sk('피의 향연', 'multi', 17, 32, 115, 1, 2, 4, db('bleed', 5, 3)), sk('마력 응시', 'swap', 12, 28, 90, 1, 3, 1, db('slow', 5))],
    xp: 220,
  },
  hellImp: {
    name: '지옥 임프',
    glyph: '임',
    color: '#ff6e4a',
    hp: 64,
    poise: 46,
    atk: 10,
    minRange: 1,
    maxRange: 3,
    combatFill: 46,
    moveFill: 270,
    guardPct: 16,
    difficulty: 36,
    supportDamage: 7,
    traits: ['원거리 화염', '빠른 견제', '화상 지속 피해'],
    skills: [sk('불꽃 삼지창', 'swap', 12, 21, 80, 1, 3, 1, db('burn', 5, 3)), sk('화염탄 난사', 'multi', 15, 20, 105, 1, 3, 3, db('burn', 4, 2)), sk('불씨 폭발', 'swipe', 14, 23, 95, 1, 2)],
    xp: 17,
  },
  hellhound: {
    name: '지옥 사냥개',
    glyph: '개',
    color: '#e85838',
    hp: 78,
    poise: 58,
    atk: 12,
    minRange: 1,
    maxRange: 2,
    combatFill: 48,
    moveFill: 290,
    guardPct: 14,
    difficulty: 40,
    supportDamage: 7,
    traits: ['초고속 돌진', '화염 이빨', '출혈·화상'],
    skills: [sk('화염 도약 물기', 'parry', 17, 27, 95, 1, 2, 1, db('burn', 5, 3)), sk('연속 물어뜯기', 'multi', 14, 22, 105, 1, 1, 4, db('bleed', 4, 2)), sk('사슬 후려치기', 'swipe', 13, 22, 85, 1, 2)],
    xp: 18,
  },
  magmaGolem: {
    name: '화염 골렘',
    glyph: '용',
    color: '#ff9638',
    hp: 106,
    poise: 96,
    atk: 13,
    minRange: 1,
    maxRange: 1,
    combatFill: 31,
    moveFill: 165,
    guardPct: 30,
    difficulty: 38,
    supportDamage: 8,
    traits: ['흑요석 장갑', '무력화 어려움', '용암 강타'],
    skills: [sk('용암 대지 강타', 'parry', 21, 32, 110, 1, 2, 1, db('burn', 6, 4)), sk('마그마 휩쓸기', 'swipe', 15, 25, 95, 1, 2, 1, db('slow', 5)), sk('흑요석 철권', 'swap', 12, 23, 90, 1, 1)],
    xp: 20,
  },
  abyssDemon: {
    name: '심연 악마',
    glyph: '악',
    color: '#d84256',
    hp: 94,
    poise: 78,
    atk: 13,
    minRange: 1,
    maxRange: 2,
    combatFill: 39,
    moveFill: 220,
    guardPct: 26,
    difficulty: 44,
    supportDamage: 8,
    traits: ['지옥 대검', '강공·약화', '화염 참격'],
    skills: [sk('심연의 대참격', 'parry', 19, 31, 105, 1, 2, 1, db('burn', 5, 3)), sk('지옥불 휩쓸기', 'swipe', 14, 24, 90, 1, 2, 1, db('weaken', 5)), sk('악마의 3연격', 'multi', 15, 24, 115, 1, 1, 3, db('burn', 4, 2))],
    xp: 21,
  },
  ashExecutioner: {
    name: '잿빛 처형자',
    glyph: '처',
    color: '#ff945a',
    hp: 230,
    poise: 145,
    atk: 16,
    minRange: 1,
    maxRange: 2,
    combatFill: 41,
    moveFill: 235,
    guardPct: 26,
    difficulty: 50,
    supportDamage: 9,
    named: { baseId: 'obsidianRing', title: '잿빛 처형자의 심연 인장', unique: { key: 'crit', value: 15 } },
    traits: ['심연 네임드', '화염 처형 대검', '처치 시 고유 유니크'],
    skills: [sk('재의 단두대', 'parry', 20, 44, 110, 1, 2, 1, db('burn', 6, 4)), sk('사슬 포박', 'swap', 11, 27, 80, 1, 2, 1, db('slow', 6)), sk('불꽃 연참', 'multi', 16, 32, 115, 1, 1, 4, db('burn', 5, 3))],
    xp: 150,
  },
  lordMalok: {
    name: '지옥군주 말로크',
    glyph: '말',
    color: '#ff5c2a',
    hp: 490,
    poise: 120,
    atk: 18,
    minRange: 1,
    maxRange: 3,
    combatFill: 42,
    moveFill: 205,
    guardPct: 30,
    difficulty: 54,
    supportDamage: 11,
    boss: true,
    traits: ['불타는 심연 군주', '지옥 철퇴·화염 파동', '처치 시 레어 이상 3개'],
    skills: [sk('지옥 철퇴 분쇄', 'parry', 22, 48, 110, 1, 2, 1, db('burn', 6, 5)), sk('용암 파동', 'swipe', 16, 36, 95, 1, 3, 1, db('weaken', 6)), sk('불길의 맹공', 'multi', 17, 34, 115, 1, 2, 4, db('burn', 5, 4)), sk('심연의 낙인', 'swap', 12, 30, 90, 1, 3, 1, db('slow', 5))],
    xp: 240,
  },
  boltGuard: {
    name: '쇠뇌 파수병',
    glyph: '쇠',
    color: '#8aa4c4',
    hp: 74,
    poise: 56,
    atk: 11,
    minRange: 1,
    maxRange: 3,
    combatFill: 38,
    moveFill: 205,
    guardPct: 20,
    difficulty: 40,
    supportDamage: 8,
    traits: ['원거리 쇠뇌', '관통 화살'],
    skills: [sk('꿰뚫는 볼트', 'swipe', 16, 26, 95, 1, 3), sk('연발 사격', 'multi', 14, 24, 110, 1, 3, 4), sk('조준 사격', 'parry', 20, 32, 125, 1, 3)],
    xp: 18,
  },
  candleMaid: {
    name: '촛불 시녀',
    glyph: '촛',
    color: '#f0d088',
    hp: 58,
    poise: 40,
    atk: 8,
    minRange: 1,
    maxRange: 2,
    combatFill: 42,
    moveFill: 230,
    guardPct: 16,
    difficulty: 38,
    supportDamage: 6,
    traits: ['동료 치유', '촛농 화상'],
    skills: [sk('뜨거운 촛농', 'parry', 13, 24, 95, 1, 2, 1, db('burn', 5, 3)), sk('흔들리는 불빛', 'swipe', 12, 22, 105, 1, 2, 1, db('weaken', 5))],
    xp: 17,
  },
  graveHound: {
    name: '무덤 사냥개',
    glyph: '견',
    color: '#8fa088',
    hp: 60,
    poise: 42,
    atk: 10,
    minRange: 1,
    maxRange: 1,
    combatFill: 48,
    moveFill: 300,
    guardPct: 12,
    difficulty: 38,
    supportDamage: 6,
    traits: ['무리 사냥', '빠름', '출혈'],
    skills: [sk('목덜미 물기', 'parry', 15, 24, 90, 1, 1, 1, db('bleed', 5, 3)), sk('할퀴기', 'multi', 13, 21, 100, 1, 1, 3)],
    xp: 15,
  },
  duchessIsolde: {
    name: '망령 공작부인 이졸데',
    glyph: '졸',
    color: '#c48af0',
    hp: 400,
    poise: 105,
    atk: 17,
    minRange: 1,
    maxRange: 3,
    combatFill: 42,
    moveFill: 215,
    guardPct: 28,
    difficulty: 52,
    supportDamage: 10,
    boss: true,
    traits: ['어둠 속에서 피해 -40%', '촛불을 끄고 자리를 옮김', '횃불 빛 안에서 약함'],
    skills: [sk('서릿빛 손길', 'parry', 21, 44, 110, 1, 2, 1, db('slow', 5)), sk('원한의 춤', 'swipe', 16, 34, 100, 1, 3, 1, db('weaken', 6)), sk('진주 목걸이 끊기', 'multi', 16, 32, 115, 1, 3, 4), sk('싸늘한 입맞춤', 'swap', 12, 30, 95, 1, 2)],
    xp: 230,
  },
  ashShaman: {
    name: '재의 주술사',
    glyph: '재',
    color: '#b8b0a8',
    hp: 72,
    poise: 50,
    atk: 10,
    minRange: 1,
    maxRange: 3,
    combatFill: 40,
    moveFill: 205,
    guardPct: 18,
    difficulty: 41,
    supportDamage: 7,
    traits: ['동료 치유', '재의 저주'],
    skills: [sk('타는 재', 'parry', 16, 26, 100, 1, 3, 1, db('burn', 5, 3)), sk('숨 막히는 재구름', 'swipe', 13, 24, 110, 1, 3, 1, db('weaken', 5))],
    xp: 20,
  },
  chainWarden: {
    name: '사슬 간수',
    glyph: '간',
    color: '#c08858',
    hp: 112,
    poise: 84,
    atk: 13,
    minRange: 1,
    maxRange: 1,
    combatFill: 34,
    moveFill: 185,
    guardPct: 26,
    difficulty: 41,
    supportDamage: 8,
    traits: ['사슬로 끌어당김', '무거운 철퇴'],
    skills: [sk('철퇴 내려찍기', 'parry', 21, 32, 110, 1, 1), sk('사슬 휘두르기', 'swipe', 16, 26, 100, 1, 1, 1, db('bleed', 5, 3))],
    xp: 22,
  },
  emberWisp: {
    name: '불씨 도깨비',
    glyph: '씨',
    color: '#ffb648',
    hp: 56,
    poise: 38,
    atk: 10,
    minRange: 1,
    maxRange: 2,
    combatFill: 47,
    moveFill: 285,
    guardPct: 10,
    difficulty: 40,
    supportDamage: 6,
    traits: ['지나간 자리가 불탐', '빠름'],
    skills: [sk('불씨 흩뿌리기', 'swipe', 13, 22, 95, 1, 2, 1, db('burn', 5, 3)), sk('불꽃 연타', 'multi', 13, 21, 105, 1, 1, 4)],
    xp: 17,
  },
  // ---- v7.0: 새 행동을 하는 여섯 (tricks.ts) ----
  boneCaller: {
    name: '뼈 부름꾼',
    glyph: '뼈',
    color: '#d8d0b8',
    hp: 60,
    poise: 42,
    atk: 9,
    minRange: 1,
    maxRange: 3,
    combatFill: 38,
    moveFill: 195,
    guardPct: 14,
    difficulty: 36,
    supportDamage: 6,
    traits: ['쓰러진 동료를 되살림', '뼛조각 던지기'],
    skills: [sk('뼛조각 비', 'parry', 15, 22, 105, 1, 3), sk('무덤의 손', 'swipe', 13, 20, 115, 1, 2, 1, db('slow', 4))],
    xp: 14,
  },
  tunnelWorm: {
    name: '굴파기 벌레',
    glyph: '굴',
    color: '#a8845a',
    hp: 84,
    poise: 60,
    atk: 12,
    minRange: 1,
    maxRange: 1,
    combatFill: 36,
    moveFill: 190,
    guardPct: 14,
    difficulty: 36,
    supportDamage: 6,
    traits: ['땅속으로 이동', '빗나가면 휘청임'],
    skills: [sk('씹어 부수기', 'parry', 17, 26, 105, 1, 1, 1, db('bleed', 4, 3)), sk('꼬리 후리기', 'swipe', 14, 22, 110, 1, 1)],
    xp: 15,
  },
  hollowArmor: {
    name: '빈 갑옷',
    glyph: '갑',
    color: '#8a98b0',
    hp: 96,
    poise: 82,
    atk: 12,
    minRange: 1,
    maxRange: 1,
    combatFill: 35,
    moveFill: 185,
    guardPct: 20,
    difficulty: 40,
    supportDamage: 6,
    traits: ['반격 자세', '한 턴 기다리면 틈'],
    skills: [sk('무게 실은 내려치기', 'parry', 19, 30, 110, 1, 1), sk('어깨로 밀기', 'multi', 15, 25, 105, 1, 1, 3)],
    xp: 19,
  },
  bloodBat: {
    name: '핏빛 박쥐',
    glyph: '박',
    color: '#c04858',
    hp: 40,
    poise: 30,
    atk: 9,
    minRange: 1,
    maxRange: 1,
    combatFill: 50,
    moveFill: 330,
    guardPct: 6,
    difficulty: 37,
    supportDamage: 6,
    traits: ['치고 빠짐', '매우 빠름'],
    skills: [sk('피의 회오리', 'swipe', 12, 20, 120, 1, 1, 1, db('bleed', 4, 2))],
    xp: 12,
  },
  ashHusk: {
    name: '재의 껍데기',
    glyph: '껍',
    color: '#a89a90',
    hp: 76,
    poise: 58,
    atk: 12,
    minRange: 1,
    maxRange: 1,
    combatFill: 37,
    moveFill: 195,
    guardPct: 16,
    difficulty: 40,
    supportDamage: 6,
    traits: ['쓰러지면 둘로 갈라짐', '화상'],
    skills: [sk('재 움켜쥐기', 'parry', 16, 27, 105, 1, 1, 1, db('burn', 4, 3)), sk('잿더미 휘두르기', 'swipe', 14, 24, 110, 1, 1)],
    xp: 18,
  },
  doomRinger: {
    name: '종말의 종지기',
    glyph: '종',
    color: '#b08ae0',
    hp: 86,
    poise: 58,
    atk: 11,
    minRange: 1,
    maxRange: 2,
    combatFill: 34,
    moveFill: 175,
    guardPct: 18,
    difficulty: 42,
    supportDamage: 6,
    traits: ['종말을 셈', '때리면 끊김'],
    skills: [sk('종추 휘두르기', 'swipe', 16, 26, 110, 1, 1), sk('낮은 울림', 'parry', 16, 24, 115, 1, 2, 1, db('weaken', 5))],
    xp: 23,
  },
  warlordAskar: {
    name: '화염 군단장 아스카르',
    glyph: '군',
    color: '#ff7a3a',
    hp: 520,
    poise: 115,
    atk: 18,
    minRange: 1,
    maxRange: 2,
    combatFill: 40,
    moveFill: 200,
    guardPct: 30,
    difficulty: 54,
    supportDamage: 11,
    boss: true,
    traits: ['불붙은 화약통을 던짐', '되돌려 차면 크게 휘청임', '처치 시 레어 이상 3개'],
    skills: [sk('군단장의 대검', 'parry', 23, 46, 110, 1, 2, 1, db('burn', 6, 4)), sk('불길 가르기', 'swipe', 17, 34, 95, 1, 2), sk('돌격 명령', 'multi', 17, 32, 115, 1, 2, 4), sk('어깨 치기', 'swap', 13, 28, 90, 1, 1)],
    xp: 250,
  },
};

/** 새 몬스터의 그림이 아직 없을 때 대신 쓰는 그림과 덧입히는 색 */
export const STAND_IN: Readonly<Partial<Record<MonsterKind, { kind: MonsterKind; tint: string }>>> = {
  boltGuard: { kind: 'cursedKnight', tint: '#6a86a8' },
  candleMaid: { kind: 'banshee', tint: '#e8c070' },
  graveHound: { kind: 'hellhound', tint: '#7a8a70' },
  duchessIsolde: { kind: 'banshee', tint: '#b070d8' },
  ashShaman: { kind: 'cultist', tint: '#a8a098' },
  chainWarden: { kind: 'ashExecutioner', tint: '#8a5a3a' },
  emberWisp: { kind: 'hellImp', tint: '#ffb040' },
  warlordAskar: { kind: 'lordMalok', tint: '#c83028' },
  boneCaller: { kind: 'cultist', tint: '#d8d0b0' },
  tunnelWorm: { kind: 'slime', tint: '#8a6038' },
  hollowArmor: { kind: 'cursedKnight', tint: '#7088b8' },
  bloodBat: { kind: 'hellImp', tint: '#a01830' },
  ashHusk: { kind: 'magmaGolem', tint: '#8a8078' },
  doomRinger: { kind: 'ashShaman', tint: '#7a50c0' },
};
