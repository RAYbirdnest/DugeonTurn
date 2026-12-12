// 게임 데이터 (시작값). 수치 조정은 이 파일에서 한다. 시간 단위는 틱(0.1초).
import type { Stats } from './stats';
import type { EquipSlot } from './types';

export type Grade = 'perfect' | 'good' | 'miss';
/** swap 스왑 · swipe 드래그 · multi 연속 터치 · parry 타이밍 받아치기 · support 후위 지원 공격(터치) */
export type CheckType = 'swap' | 'swipe' | 'multi' | 'parry' | 'support';
export type ClassId = 'warrior' | 'barbarian' | 'rogue' | 'ranger';
export type WeaponId = 'longsword' | 'roundShield' | 'shortbow' | 'shortsword' | 'greataxe' | 'handaxe' | 'dagger';
export type SkillId =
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
  | 'flurry';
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
  | 'rival';
/** 가방에 들어가는 소모품 (key는 잠긴 문 앞에서 저절로 쓰인다) */
export type ItemId = 'potion' | 'axe' | 'star' | 'key';
/** 던전 난이도 */
export type Difficulty = 'normal' | 'nightmare';
/** 몬스터 등급 */
export type MonsterTier = 'normal' | 'elite' | 'nightmare';

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { normal: '일반', nightmare: '나이트메어' };
export const TIER_LABEL: Record<MonsterTier, string> = { normal: '일반', elite: '엘리트', nightmare: '나이트메어' };
export const TIER_COLOR: Record<MonsterTier, string> = { normal: '#c8c8c8', elite: '#ffcf4a', nightmare: '#ff3a6a' };

export const GRADE_LABEL: Record<Grade, string> = { perfect: 'Perfect', good: 'Good', miss: 'Miss' };

export const CHECK_LABEL: Record<CheckType, string> = {
  swap: '스왑',
  swipe: '드래그',
  multi: '연속 터치',
  parry: '타이밍 받아치기',
  support: '터치',
};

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
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  longsword: { name: '한손검', ranged: false, minRange: 1, maxRange: 1, damage: 14, skill: 'cleave', guardPct: 0 },
  roundShield: { name: '원형 방패', ranged: false, minRange: 1, maxRange: 1, damage: 7, skill: 'shieldBash', guardPct: 15 },
  shortbow: { name: '단궁', ranged: true, minRange: 2, maxRange: 3, damage: 12, skill: 'piercingShot', guardPct: 0 },
  shortsword: { name: '숏소드', ranged: false, minRange: 1, maxRange: 1, damage: 10, skill: 'doubleSlash', guardPct: 0 },
  greataxe: { name: '양손 전투도끼', ranged: false, minRange: 1, maxRange: 1, damage: 20, skill: 'whirlwind', guardPct: 0 },
  handaxe: { name: '한손 도끼', ranged: false, minRange: 1, maxRange: 1, damage: 13, skill: 'skullCrack', guardPct: 0 },
  dagger: { name: '단검', ranged: false, minRange: 1, maxRange: 1, damage: 10, skill: 'flurry', guardPct: 0 },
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
  /** 첫 번째 후위에게 주는 관통 피해 % */
  pierceFollowersPct: number;
  /** 관통 피해를 후위 모두에게 (휩쓸기) */
  pierceAll?: boolean;
  /** 상대의 방어(막기)를 무시한다 */
  pierceGuard?: boolean;
  /** 같은 상대를 여러 번 친다 (각각 powerPct) */
  hits?: number;
  /** 설명 한 줄 (직업 화면) */
  desc?: string;
}

export const SKILL_IDS: readonly SkillId[] = [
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
];

export const SKILLS: Record<SkillId, HeroSkillDef> = {
  crushingBlow: { name: '분쇄 강타', cd: 100, minRange: 1, maxRange: 1, powerPct: 200, poise: 30, distanceDelta: 0, pierceFollowersPct: 0 },
  backstepShot: { name: '백스텝 사격', cd: 90, minRange: 1, maxRange: 3, powerPct: 90, poise: 5, distanceDelta: 1, pierceFollowersPct: 0 },
  cleave: { name: '베어 가르기', cd: 60, minRange: 1, maxRange: 1, powerPct: 150, poise: 15, distanceDelta: 0, pierceFollowersPct: 0 },
  shieldBash: { name: '방패 밀치기', cd: 80, minRange: 1, maxRange: 1, powerPct: 70, poise: 25, distanceDelta: 1, pierceFollowersPct: 0 },
  piercingShot: { name: '관통 사격', cd: 70, minRange: 2, maxRange: 3, powerPct: 160, poise: 10, distanceDelta: 0, pierceFollowersPct: 50 },
  doubleSlash: { name: '연속 베기', cd: 60, minRange: 1, maxRange: 1, powerPct: 140, poise: 12, distanceDelta: 0, pierceFollowersPct: 0 },
  savageStrike: { name: '야만의 일격', cd: 100, minRange: 1, maxRange: 1, powerPct: 240, poise: 40, distanceDelta: 0, pierceFollowersPct: 0, desc: '무기 피해 240% · 체간 큰 피해' },
  whirlwind: { name: '회전 베기', cd: 80, minRange: 1, maxRange: 1, powerPct: 130, poise: 20, distanceDelta: 0, pierceFollowersPct: 60, pierceAll: true, desc: '선두 130% + 후위 모두 60%' },
  skullCrack: { name: '두개골 깨기', cd: 70, minRange: 1, maxRange: 1, powerPct: 110, poise: 60, distanceDelta: 0, pierceFollowersPct: 0, desc: '체간을 크게 깎는다' },
  shadowStab: { name: '그림자 찌르기', cd: 70, minRange: 1, maxRange: 1, powerPct: 180, poise: 12, distanceDelta: 0, pierceFollowersPct: 0, pierceGuard: true, desc: '막히지 않는 찌르기 180%' },
  flurry: { name: '연속 찌르기', cd: 60, minRange: 1, maxRange: 1, powerPct: 70, poise: 6, distanceDelta: 0, pierceFollowersPct: 0, hits: 3, desc: '70%씩 3번' },
};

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

export const CLASS_IDS: readonly ClassId[] = ['warrior', 'barbarian', 'rogue', 'ranger'];
/**
 * 지금 고를 수 있는 직업. 원거리 직업(레인저)은 거리·선공권 규칙이 정리될 때까지 임시로 뺀다.
 * 데이터는 남겨 두고, 원거리 전용 장비(단궁)도 드랍·상인 입고에서 뺀다.
 */
export const PLAYABLE_CLASSES: readonly ClassId[] = ['warrior', 'barbarian', 'rogue'];

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    name: '전사',
    short: '전',
    color: '#d9534f',
    trait: '판금 착용 가능 · 방패를 들면 받는 피해 -15%',
    stats: { agi: 12, det: 10, dex: 10, str: 22, int: 5, vit: 24, wil: 10 },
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
    trait: '체력이 가장 많음 · 도끼의 한 방 · 판금 착용 가능',
    stats: { agi: 10, det: 9, dex: 8, str: 28, int: 4, vit: 28, wil: 12 },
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
    trait: '회피 15% · 빠른 몸놀림 · 천·가죽만 착용',
    stats: { agi: 28, det: 22, dex: 24, str: 12, int: 8, vit: 13, wil: 8 },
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
    trait: '원거리 선공권 · 회피 12% · 빠른 이동',
    stats: { agi: 24, det: 30, dex: 20, str: 12, int: 8, vit: 12, wil: 10 },
    classSkill: 'backstepShot',
    evadePct: 12,
    supplies: { potion: 3 },
    starter: { main: 'shortbow', sub: 'shortsword', head: 'leatherCap', chest: 'leatherArmor', legs: 'leatherPants', feet: 'clothShoes' },
    throwable: null,
  },
};

export function isWeaponId(id: string): id is WeaponId {
  return id in WEAPONS;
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
  unique: { key: 'judge' | 'counter' | 'retreat' | 'power' | 'hp'; value: number };
}

/** 던전에 무작위로 배치되는 일반 몬스터 10종 (추격자는 탈출을 시작하면, 미믹은 상자에서, 보스·네임드는 따로) */
export const MONSTER_KIND_LIST: readonly MonsterKind[] = ['goblin', 'skeletonArcher', 'ghoul', 'rat', 'spider', 'skeletonWarrior', 'orc', 'cultist', 'wraith', 'slime'];
/** 보스방에 나오는 보스 */
export const BOSS_KINDS: readonly MonsterKind[] = ['boneKing', 'fleshGolem'];
/** 낮은 확률로 나오는 네임드 */
export const NAMED_KINDS: readonly MonsterKind[] = ['namedGoblin', 'namedGhoul', 'namedWraith', 'namedOrc'];

type Sk = MonsterSkillDef;
function sk(name: string, check: Sk['check'], castTicks: number, damage: number, cd: number, minRange = 1, maxRange = 1, beats = 1): Sk {
  return { name, check, castTicks, damage, cd, minRange, maxRange, beats };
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
    skills: [sk('기습 찌르기', 'swap', 12, 13, 70), sk('난도질', 'multi', 14, 15, 110, 1, 1, 3)],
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
    traits: ['원거리', '방어 숙련 높음'],
    skills: [sk('화살 비', 'swipe', 16, 15, 100, 1, 3), sk('조준 사격', 'parry', 20, 20, 130, 2, 3)],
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
    traits: ['느림', '체간 높음'],
    skills: [sk('내려찍기', 'parry', 18, 24, 100), sk('물어뜯기', 'swap', 12, 15, 80)],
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
    skills: [sk('물어뜯기', 'swap', 10, 10, 60), sk('할퀴기', 'multi', 12, 11, 100, 1, 1, 2)],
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
    skills: [sk('거미줄 뱉기', 'swipe', 14, 12, 90, 1, 2), sk('독니', 'multi', 14, 15, 110, 1, 1, 2)],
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
    traits: ['방패', '방어 숙련 높음'],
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
    skills: [sk('도끼 내려찍기', 'parry', 22, 30, 120), sk('휘두르기', 'swipe', 16, 20, 100)],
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
    skills: [sk('저주의 화살', 'swipe', 18, 18, 100, 1, 3), sk('핏빛 의식', 'parry', 24, 26, 140, 1, 3)],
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
    traits: ['빠름', '읽기 어려움'],
    skills: [sk('영혼 할퀴기', 'multi', 14, 18, 100, 1, 1, 4), sk('비명', 'swipe', 12, 16, 90, 1, 2), sk('그림자 찌르기', 'swap', 10, 20, 110)],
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
    traits: ['아주 느림', '체간 매우 높음'],
    skills: [sk('산성 분출', 'swipe', 18, 16, 100), sk('덮치기', 'parry', 20, 20, 120)],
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
    traits: ['보물상자로 위장', '처치하면 상자 내용물'],
    skills: [sk('집어삼키기', 'parry', 18, 26, 100), sk('혀 채찍', 'swipe', 12, 18, 80), sk('이빨 연타', 'multi', 16, 22, 120, 1, 1, 3)],
    xp: 30,
  },
  boneKing: {
    name: '해골 왕',
    glyph: '왕',
    color: '#e8d890',
    hp: 320,
    poise: 140,
    atk: 13,
    minRange: 1,
    maxRange: 2,
    combatFill: 34,
    moveFill: 160,
    guardPct: 25,
    difficulty: 45,
    supportDamage: 8,
    boss: true,
    traits: ['보스', '방어 숙련 높음', '처치 시 레어 이상 3개'],
    skills: [sk('왕의 일격', 'parry', 22, 34, 110), sk('뼈 폭풍', 'swipe', 16, 26, 100, 1, 2), sk('연속 찌르기', 'multi', 18, 28, 120, 1, 1, 4), sk('방패 밀치기', 'swap', 12, 20, 90)],
    xp: 150,
  },
  fleshGolem: {
    name: '살덩이 골렘',
    glyph: '골',
    color: '#c07070',
    hp: 420,
    poise: 200,
    atk: 15,
    minRange: 1,
    maxRange: 1,
    combatFill: 24,
    moveFill: 130,
    guardPct: 10,
    difficulty: 35,
    supportDamage: 9,
    boss: true,
    traits: ['보스', '느림', '체간 매우 높음', '처치 시 레어 이상 3개'],
    skills: [sk('대지 강타', 'parry', 26, 40, 130), sk('휩쓸기', 'swipe', 18, 28, 100), sk('짓뭉개기', 'swap', 14, 24, 100)],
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
    named: { baseId: 'leatherGloves', title: '그루크의 끈적한 장갑', unique: { key: 'judge', value: 35 } },
    traits: ['네임드', '매우 빠름', '처치 시 고유 유니크'],
    skills: [sk('기습 찌르기', 'swap', 10, 18, 60), sk('난도질', 'multi', 14, 22, 100, 1, 1, 4), sk('독 바른 단검', 'parry', 16, 24, 110)],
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
    named: { baseId: 'boneNecklace', title: '모르그의 이빨 목걸이', unique: { key: 'counter', value: 45 } },
    traits: ['네임드', '체간 높음', '처치 시 고유 유니크'],
    skills: [sk('내려찍기', 'parry', 18, 32, 100), sk('물어뜯기', 'swap', 12, 22, 80), sk('광란', 'multi', 18, 30, 130, 1, 1, 4)],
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
    named: { baseId: 'travelCloak', title: '에델의 수의', unique: { key: 'retreat', value: 25 } },
    traits: ['네임드', '빠름', '읽기 매우 어려움', '처치 시 고유 유니크'],
    skills: [sk('영혼 할퀴기', 'multi', 14, 22, 100, 1, 1, 5), sk('통곡', 'swipe', 12, 22, 90, 1, 2), sk('그림자 찌르기', 'swap', 10, 24, 100)],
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
    skills: [sk('도살', 'parry', 22, 40, 120), sk('휘두르기', 'swipe', 16, 28, 100), sk('발길질', 'swap', 12, 20, 80)],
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
    skills: [sk('도약 베기', 'parry', 16, 26, 90, 1, 2), sk('연속 할퀴기', 'multi', 18, 24, 110, 1, 1, 4), sk('그림자 휩쓸기', 'swipe', 14, 22, 100, 1, 3)],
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
};
