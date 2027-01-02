import type { MasteryMods, MasterySave } from './mastery';
import type { RoomData, RoomKind } from './rooms';
import type { BoonId, FloorGoal } from './goals';
import type { PactHue, PactId } from './pacts';
import type { TraitId } from './squads';
import type { DeedId } from './deeds';
import type { Device } from './devices';
import type { ContractId, MutatorId } from './run';
import type { CheckType, ClassId, DebuffKind, DebuffSpec, Difficulty, DungeonTheme, Grade, ItemId, MonsterDef, MonsterKind, MonsterTier, SkillId, WeaponId } from './data';
import type { PerkMods } from './perks';
import type { ArtifactId } from './artifacts';
import type { InfusionId } from './forge';
import type { JewelSetId } from './sets';
import type { Derived, Stats } from './stats';

export type Dir = 'up' | 'down' | 'left' | 'right';
export type SwipeDir = 'left' | 'right';

/**
 * 틱마다 sim에 들어가는 입력. null은 입력 없음.
 * check: 스킬체크 판정 결과. 판정은 클라이언트 로컬 시계로 하고 sim은 등급만 쓴다 (offsetMs는 서버의 매크로 탐지용 기록).
 */
export type Cmd =
  | { kind: 'move'; dir: Dir; /** 1인칭: 보는 방향은 그대로 두고 걷는다 */ keep?: boolean }
  /** 1인칭: 제자리에서 돌아본다 (턴을 쓰지 않는다) */
  | { kind: 'face'; dir: Dir }
  | { kind: 'check'; id: number; grade: Grade; offsetMs: number }
  /** 층계로 내려가기 (v5.0) */
  | { kind: 'descend'; /** 파티: 동료의 제안을 미룬다 */ no?: boolean }
  /** 층 목표 보상 고르기 (v6.9) */
  | { kind: 'boon'; pick: BoonId }
  | { kind: 'pact'; pick: PactId }
  | { kind: 'swap' }
  | { kind: 'item'; item: ItemId }
  /** 전투: 행동 게이지가 찼을 때 고른 행동 (미리 누르면 무시된다). aimScore: 레인저 조준 · runeScore: 마법사 룬 · meleeScore: 근거리 공격 기믹(0~100) */
  | { kind: 'act'; action: HeroAction; aimScore?: number; runeScore?: number; meleeScore?: number }
  /** 전투: 그로기 직업별 피니시 (도적 약점 찌르기 · 전사 승리의 일격 · 바바리안 두개골 분쇄). score: 0~100 정확도/차징, spot: 약점 번호 */
  | { kind: 'groggyHit'; score?: number; spot?: number }
  /** 탐험: 달리기 켜기/끄기 */
  | { kind: 'sprint'; on: boolean }
  | { kind: 'retreat' }
  // 인벤토리 (탐험·로비에서만)
  | { kind: 'take'; containerId: number; itemId: number }
  /** 가방·주머니의 원하는 칸에 놓기 (안 들어가면 자동으로 돌려서 맞춰 본다) */
  | { kind: 'place'; itemId: number; target: 'bag' | 'pocket'; x: number; y: number; rot: boolean }
  /** 같은 소모품 칸 위에 놓아 합치기 (targetId는 가방 안의 소모품) */
  | { kind: 'stack'; itemId: number; targetId: number }
  | { kind: 'equip'; itemId: number; slot: EquipSlot }
  | { kind: 'unequip'; slot: EquipSlot }
  | { kind: 'drop'; itemId: number }
  | { kind: 'pocket'; itemId: number }
  | { kind: 'unpocket'; itemId: number }
  /** 겹쳐 쌓인 소모품·재료 나누기 (count: 떼어 낼 개수) */
  | { kind: 'split'; itemId: number; count: number }
  /** 가방 정리: 큰 것부터 빈틈없이 다시 놓는다 (다 안 들어가면 그대로 둔다) */
  | { kind: 'tidy' }
  /** 공허 주머니: 던전 아이템 1개 봉인 · 봉인 꺼내기 */
  | { kind: 'sealVoid'; itemId: number; pouchId: number }
  | { kind: 'unsealVoid'; pouchId: number }
  /** 탐험: 발밑 상자·시체·이벤트·미믹·고블린 상인 상호작용 */
  | { kind: 'interact' }
  /** 던전 이벤트 선택지 (opt -1: 그냥 지나간다) */
  | { kind: 'site'; id: number; opt: number }
  /** 던전 내 고블린 상인 구매 · 닫기 */
  | { kind: 'goblinBuy'; offerId: number }
  | { kind: 'goblinClose' }
  /** 마법사 스크롤북: 등록한 주문 중 index번째를 고른다 (탐험·전투 모두) */
  | { kind: 'selectSpell'; index: number }
  /** 턴제 던전: 공격·스킬 · 제자리에서 기다리기 */
  | { kind: 'tact'; action: TurnAction; target?: number; /** 노리는 칸 (폭발통) */ tile?: number; /** 마무리 패턴 결과 */ finish?: PatternGrade }
  | { kind: 'wait'; /** 막기 패턴 결과 */ grade?: PatternGrade }
  /** 파티: 막기를 고른 뒤 공격이 떨어지는 순간의 패턴 결과 */
  | { kind: 'guard'; grade: PatternGrade }
  | null;

export type EquipSlot = 'main' | 'sub' | 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'cloak' | 'ring1' | 'ring2' | 'neck' | 'bag' | 'pouch';

/** 걸려 있는 디버프 (남은 틱 · 초당 피해 · 독 중첩) */
export interface Debuff {
  kind: DebuffKind;
  ticks: number;
  power: number;
  stacks: number;
}

/** 장비에서 오는 보너스 */
export interface GearBonus {
  /** 방어도 합 */
  armor: number;
  /** 받는 피해 감소 % (방어도 커브 + 피해 감소 옵션 + 퍽) */
  armorPct: number;
  /** 회피 +%p (옵션) */
  evadePct: number;
  /** 무력화 피해 +% */
  poisePct: number;
  /** 그로기 치명타 피해 +% */
  critPct: number;
  /** 행동 속도 +% */
  atkSpdPct: number;
  /** 내가 거는 디버프 지속 +% (옵션 + 의지) */
  debuffDurPct: number;
  /** 받는 디버프 지속 -% (옵션 + 의지) */
  debuffResPct: number;
  /** 처치하면 최대 체력 % 회복 (유니크) */
  killHealPct: number;
  /** 탈출 충전 시간 -% */
  extractPct: number;
  /** 회복 물약 회복량 +% */
  potionPct: number;
  /** 총 장비 착용 코스트 (높을수록 상대가 받아치기 어려움) */
  equipCost: number;
  /** 유니크: 판정 창 +ms */
  judgeMs: number;
  /** 유니크: 반격 피해 +% */
  counterPct: number;
  /** 유니크: 후퇴 확률 +%p */
  retreatPct: number;
  /** 무기 옵션 '물리 공격력': 주무기·보조 무기 각각의 기본 피해 +N */
  atkMain: number;
  atkSub: number;
  /** 입은 판금 부위 수 (부위마다 민첩·행동 속도가 고정으로 줄어든다) */
  platePieces: number;
  /** 행운 (모든 캐릭터 기본 0 · 장비·장신구 옵션으로 최대 500 → 고등급 드랍률 +0~5%) */
  luck: number;
  /** 활성화된 특수 제작 장신구 3세트 효과 (반지1·반지2·목걸이 고유 3부위 착용 시) */
  activeSet?: JewelSetId | null;
  /** 장착 중인 전용 유물 목록 (중복 제거) */
  artifacts?: ArtifactId[];
}

/** 서버 검증용 입력 로그 항목. tick은 해당 입력이 처리되는 틱 번호다. */
export interface InputLogEntry {
  tick: number;
  cmd: Exclude<Cmd, null>;
}

export interface Room {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 플레이어가 한 번이라도 들어왔는지 (몬스터 활성화는 최초 진입 시) */
  entered: boolean;
  /** (미사용: 저주의 안개로 대체됨) */
  collapsed: boolean;
  /** (미사용: 저주의 안개로 대체됨) */
  collapseNext: boolean;
  /** 보스와 싸울 만큼 넓힌 방 */
  arena?: boolean;
  /** 잠긴 방: 문(TILE_DOOR)을 열쇠로 열기 전까지 들어갈 수 없다 */
  locked: boolean;
}

/** 저주의 안개 (원형 자기장): 원 바깥에 있으면 초당 지속 피해를 받는다 */
export interface FogState {
  /** 안전 구역 중심 (타일 좌표) */
  cx: number;
  cy: number;
  /** 현재 안전 구역 반경 (10배 정수, 예: 550 = 55.0타일) */
  radius10: number;
  /** 이번 페이즈 종료 시 목표 반경 (10배 정수) */
  target10: number;
  /** 이번 페이즈 시작 시 반경 (10배 정수) */
  start10: number;
  /** 현재 안개가 줄어드는 중인지 */
  shrinking: boolean;
}

/** 8등급: 평범(0) · 흔함(1) · 희귀(2) · 매우 희귀(3) · 전설적(4) · 유일한(5) · 유물(5+고유) · 네임드(3+특수) */
export type Rarity = 'plain' | 'common' | 'uncommon' | 'rare' | 'legendary' | 'unique' | 'artifact' | 'named';

/**
 * 랜덤 옵션 종류. judge·counter·retreat·killHeal은 유니크 전용.
 * all 모든 스탯 · power 주는 피해 · reduce 받는 피해 감소 · atkSpd 행동 속도 · poise 무력화 피해 · crit 치명타 ·
 * evade 회피 · debuffDur 내 디버프 지속 · debuffRes 받는 디버프 지속 감소 · extract 탈출 충전 · potion 물약 회복
 */
export type OptionKey =
  | 'agi'
  | 'det'
  | 'dex'
  | 'str'
  | 'int'
  | 'vit'
  | 'wil'
  | 'all'
  /** 무기 전용: 그 무기의 물리 공격력 +N (최대 3) */
  | 'atk'
  | 'hp'
  | 'power'
  | 'reduce'
  | 'cdr'
  | 'atkSpd'
  | 'poise'
  | 'crit'
  | 'evade'
  | 'debuffDur'
  | 'debuffRes'
  | 'extract'
  | 'potion'
  | 'luck'
  | 'judge'
  | 'counter'
  | 'retreat'
  | 'killHeal';

export interface ItemOption {
  key: OptionKey;
  value: number;
}

export interface Item {
  id: number;
  baseId: string;
  rarity: Rarity;
  options: ItemOption[];
  /** 유니크 전용 스탯 (다른 장비에 없는 추가 스탯) */
  unique: ItemOption | null;
  /** 소모품 개수 (겹쳐 쌓기). 소모품이 아니면 없다 */
  count?: number;
  /** 네임드·전용 유물의 고유 이름 */
  name?: string;
  /** 전용 유물 식별자 (고유 이름·발동형 패시브 보유) */
  artifactId?: ArtifactId;
  /** 장비 옵션 재감정 횟수 (0~3회) */
  rerollCount?: number;
  /** 대장간 정련 강화 단계 (1~3 · 생략 시 0) */
  enhance?: number;
  /** +3 정련 장비 몬스터 재료 특성 각인 */
  infusion?: InfusionId;
  /** 공허 주머니 안에 봉인된 아이템 1개 (중첩 불가) */
  sealed?: Item | null;
  /** 퍽·스킬 서적이 가리키는 퍽 id 또는 스킬 id (모험가가 읽으면 열린다) */
  book?: string;
}

/** 페이즈마다 랜덤 위치에 열리는 탈출구. 지도에는 hint 중심의 원으로 대략만 보인다 */
export interface Exit {
  id: number;
  x: number;
  y: number;
  open: boolean;
  /** 이 페이즈 동안만 열린다 (고정 탈출구는 -1) */
  phaseIdx: number;
  /** 고정 탈출구: 판 시작부터 숨은 자리에 있고 FIXED_EXIT_PHASE부터 끝까지 열린다 (지도에 안 나옴) */
  fixed: boolean;
  hintX: number;
  hintY: number;
}

/** 칸 인벤토리 위의 아이템 (x, y는 왼쪽 위 칸, rot이면 가로세로가 바뀐다) */
export interface GridEntry {
  item: Item;
  x: number;
  y: number;
  rot: boolean;
}

/** chest 보물상자 · corpse 몬스터 시체 · pile 버린 물건 더미 · stash 창고(로비에서만) */
export type ContainerKind = 'chest' | 'corpse' | 'pile' | 'stash';

export interface Container {
  id: number;
  kind: ContainerKind;
  x: number;
  y: number;
  label: string;
  items: Item[];
  /** 상자는 처음 열 때 내용물이 정해진다 */
  generated: boolean;
  /** 미믹: 상호작용하면 입을 벌리고 덤빈다 */
  mimic?: boolean;
  /** 특별한 상자: vault 잠긴 방 · hidden 모든 방을 정리하면 나타나는 숨겨진 상자 */
  tier?: 'vault' | 'hidden';
  /** 시체 뒤지기(v1.3)로 이미 하나 더 꺼냈다 */
  robbed?: boolean;
  /** 한자리에 쓰러진 시체 수 (없으면 1, v9.6.1) */
  bodies?: number;
  /** 그중 시체 뒤지기로 이미 살펴본 수 */
  searched?: number;
}

/** 던전 이벤트 종류 (22종 · 스탯 조건·확률·비용 선택지) */
export type SiteKind =
  | 'altar'
  | 'fountain'
  | 'rubble'
  | 'strongbox'
  | 'prisoner'
  | 'runes'
  | 'campfire'
  | 'demon'
  | 'shrine'
  | 'fallen'
  | 'cache'
  | 'mirror'
  | 'bloodChalice'
  | 'alchemyLab'
  | 'ancientTablet'
  | 'fieldAnvil'
  | 'whisperWell'
  | 'thornAltar'
  | 'ghostChess'
  | 'frozenReliquary'
  | 'smugglerStash'
  | 'knightGrave'
  | RoomKind;

/** 던전 이벤트 자리: 위에서 상호작용하면 선택지 창이 뜬다. 한 번 고르면 끝 (그냥 지나가면 다시 올 수 있다) */
export interface Site {
  id: number;
  kind: SiteKind;
  x: number;
  y: number;
  used: boolean;
  /** 판단하는 방의 진행 (rooms.ts, v7.0) */
  room?: RoomData;
}

/** 던전 내 고블린 상인 판매 품목 */
export interface GoblinOffer {
  id: number;
  item: Item;
  price: number;
  sold: boolean;
}

/** 던전 내 고블린 상인 (던전에서 번 골드 주머니의 금화로 즉시 거래) */
export interface GoblinMerchant {
  x: number;
  y: number;
  roomId: number;
  open: boolean;
  offers: GoblinOffer[];
}

export interface Extraction {
  exitId: number;
  progress: number;
}

/** 전투에서 고르는 행동: 기본 공격 · 직업 스킬 1/2 · 무기 스킬 · 공통 다가가기/물러나기 (move는 하위 호환) */
/** 끼워 쓰는 스킬 네 칸 (v9.8, 예전 두 칸) */
export type SkillSlot = 'classSkill' | 'classSkill2' | 'classSkill3' | 'classSkill4';
export type HeroAction = 'basic' | SkillSlot | 'weaponSkill' | 'approach' | 'retreatStep' | 'move';

/** 모험가 영웅 정보 (직업 캐릭터면 Hero.adv가 없다) */
export interface AdvHero {
  /** 모험가 칸 번호 (0~2) */
  slot: number;
  /** 초상 번호 (화면 전용, 전투에 영향 없음) */
  portrait?: number;
  name: string;
  /** 레벨 (낮을 때는 적이 덜 세다, v9.8. 없으면 다 자란 것으로 본다) */
  level?: number;
  /** 마스터리 그물망 (v10.0) */
  mastery?: MasterySave;
  /** 기본 스탯 (8 + 배분한 포인트) */
  base: Stats;
  /** 스킬 칸 (주문이 아닌 직업 스킬, 최대 4) */
  skills: SkillId[];
  /** 스크롤북 주문 (마법 무기를 들었을 때, 최대 4) */
  spells: SkillId[];
}

/** v1.2 고유 규칙 스킬이 쓰는 전투 중 상태 (전투가 시작될 때 비운다, 틱 단위) */
export interface SkillFx {
  parry?: number;
  oath?: { m: number; t: number };
  thrown?: number;
  duel?: number;
  echo?: number;
  blocks?: number;
  bloodOath?: number;
  /** 피의 맹세로 바친 체력: 이 싸움에서 적을 쓰러뜨리면 돌려받는다 (v9.6) */
  bloodOwed?: number;
  whirl?: number;
  whirlAt?: number;
  berserk?: number;
  weak?: number;
  clone?: number;
  stole?: boolean;
  used?: number;
  focus?: number;
  arrows?: number;
  mark?: number;
  hawk?: number;
  /** 몬스터 번호 → 새겨진 원소 낙인 */
  brands?: Record<number, string[]>;
  lastElem?: string;
  mirror?: boolean;
  frenzy?: number;
  /** 10틱마다 체력 (최근 4개, 시간 되감기) */
  hpLog?: number[];
  /** 10틱마다 서 있던 칸 (hpLog와 짝) */
  posLog?: number[];
  /** 직전 행동 전까지 기다린 틱 (일섬) */
  ready?: number;
  /** 맹약: 기세 폭발로 치는 중 · 첫 공격을 막았다 · 한 번 사라졌다 */
  bursting?: boolean;
  warded?: boolean;
  /** 이 싸움에서 적이 뛰어온다고 알렸다 (v9.2) */
  chased?: boolean;
  /** 어둠 속 먼 적을 쏘아 빗맞았다고 알렸다 (한 판에 한 번) */
  dimmed?: boolean;
  vanished?: boolean;
}

/** v1.3 모험가 퍽 전투 상태 (조우마다 비운다) */
export interface PerkFx {
  swapHit?: boolean;
  flow?: number;
  /** 빈틈 바꿔치기: Perfect 범위 2배 남은 틱 */
  gap?: number;
  lastSkillFam?: string;
  grudge?: number;
  chainUsed?: boolean;
  perfects?: number;
  paladin?: boolean;
  general?: boolean;
  bloodMagic?: number;
}

/** v1.3 모험가 퍽 판 상태 (판마다 비운다) */
export interface PerkRunFx {
  /** 붕괴 질주: 마지막 페이즈에 걸은 걸음 */
  dash?: number;
  /** 스킬을 쓴 계열 */
  fams?: string[];
  /** 들어 본 무기 계열 */
  held?: string[];
  zeal?: number;
  heat?: boolean;
  lastStandUsed?: boolean;
  /** 최후의 한 수 남은 틱 */
  lastStand?: number;
}

export interface Hero {
  /** 아직 고르지 않은 층 목표 보상 수 · 이 판의 피해 축복 % (goals.ts, v6.9) */
  boons?: number;
  /** 이번 판에서 한 일 (deeds.ts, 도감과 업적) */
  deeds?: Partial<Record<DeedId, number>>;
  /** v1.3 퍽 전투 상태 */
  pk?: PerkFx;
  /** v1.3 퍽 판 상태 */
  pkRun?: PerkRunFx;
  /** 모험가면 있다. 이때 classId는 직업이 아니라 지금 들고 있는 무기 계열의 전투 방식이다 */
  adv?: AdvHero;
  /** v1.2 고유 규칙 스킬 전투 상태 */
  sk?: SkillFx;
  /** 연막탄: 다음 전투 선공 */
  smokeFirst?: boolean;
  x: number;
  y: number;
  classId: ClassId;
  stats: Stats;
  derived: Derived;
  hp: number;
  maxHp: number;
  /** 마력 보호막 잔량 (전투 중 피해를 먼저 흡수, 전투 종료 시 초기화) */
  shield?: number;
  /** 이동 게이지 (탐지력). 가득 차면 입력을 기다린다 */
  moveGauge: number;
  /** 전투 행동 게이지 (민첩) */
  combatGauge: number;
  /** [주무기, 보조무기] — 장착한 무기에서 정해진다 */
  weapons: [WeaponId, WeaponId];
  /** 0 주무기 · 1 보조무기 */
  weaponIdx: 0 | 1;
  gear: GearBonus;
  skillCds: Record<SkillId, number>;
  swapCd: number;
  itemCd: number;
  retreatCd: number;
  backstepCd: number;
  /** 현재 물러나기 쿨타임 최대치 (긴급 회피 패널티 반영용) */
  backstepCdMax?: number;
  /** 공격 패턴 직전 선제 물러나기 회피 유효 남은 틱 */
  backstepEvadeTicks?: number;
  /** 후퇴 직후 조우가 일어나지 않는 남은 틱 */
  encounterImmune: number;
  /** 스테미너 (10배 정수). 달리기에 쓰고 민첩에 따라 차오른다 */
  stamina: number;
  /** 달리기 켜짐 */
  sprint: boolean;
  /** 스테미너가 바닥나 숨 고르는 중 (SPRINT_RESUME까지 달릴 수 없다) */
  winded: boolean;
  /** 파티 판에서 살아날 때마다 깎인 최대 체력 % (이 판에서만, 최대 40) */
  hpCutPct: number;
  /** 파티에서 끝내 사망해 유해로 남긴 것 (결과 화면용) */
  lost?: { gear: number; bag: number; value: number };
  /** 낀 퍽 (직업별 퍽 id) */
  perks: string[];
  /** 퍽 효과 합계 (recomputeHero에서 다시 계산) */
  mods: PerkMods;
  /** 이번 판에 얻은 경험치 (판이 끝나면 직업 경험치로) */
  runXp: number;
  /** 이벤트로 얻은 이 판의 피해 보너스 % */
  buffPower: number;
  /** 이벤트로 얻은 이 판의 쿨타임 감소 % */
  buffCdrPct?: number;
  /** 이벤트로 얻은 이 판의 받는 피해 감소 % */
  buffArmorPct?: number;
  /** 이벤트로 얻은 이 판의 상태이상 지속 감소 % */
  buffDebuffResPct?: number;
  /** 이벤트로 얻은 이 판의 치명타 피해 % */
  buffCritPct?: number;
  /** 이벤트로 얻은 이 판의 행운 */
  buffLuck?: number;
  /** 지금 열려 있는 이벤트 선택지 (없으면 -1) */
  siteId: number;
  /** 던전 내 고블린 상인 창 열림 여부 (영웅별 개별 상태) */
  goblinOpen?: boolean;
  /** 이번 전투의 첫 공격이 아직 남았다 (퍽: 첫 공격 피해) */
  openerReady: boolean;
  /** 퍽 1회 효과를 이번 판에 썼다 (자물쇠 따기 · 불사) */
  lockpickUsed: boolean;
  cheatDeathUsed: boolean;
  /** 마스터리 (v10.0): 지금 켜진 힘 · 이 판에서 기억할 것 (덜 쓸 기세, 스킬 횟수, 잠수한 턴, 움직인 턴, 덤을 받은 층) */
  mast?: MasteryMods;
  mk?: { flow?: boolean; echo?: number; fadeAt?: number; stepAt?: number; lootFloor?: number };
  /** 걸려 있는 디버프 (전투가 끝나도 남는다) */
  debuffs: Debuff[];
  /** 이번 전투에서 이미 쓴 퍽 효과 (두 번째 숨결·광전사·연막탄·소매치기·수호의 맹세 등). 조우할 때 비운다 */
  once: string[];
  /** 전투 중 전용 유물 발동 횟수 카운터 (조우 시 초기화) */
  artCounters?: Partial<Record<ArtifactId, number>>;
  /** 다음 공격이 치명타 (그림자 회피·도전자) */
  nextCrit: boolean;
  /** 맹약 (v9.1, pacts.ts): 맺은 것 · 고를 기회 · 지금 놓인 카드 · 뽑은 횟수 · 이 판 동안 쌓인 것 */
  pacts?: PactId[];
  pactDue?: number;
  pactDeal?: PactId[];
  pactSeen?: number;
  pactFx?: { revived?: boolean; shade?: number; rage?: number; beat?: number };
  /** 기세 0~5 (v9.0, momentum.ts). 아래 세 가지 자원은 투기장에서만 쓴다 */
  momentum?: number;
  /** 전사 고유 자원: 방패 각인 (0~3중첩 · 중첩당 피해감소 4% · 스킬 사용 시 소모해 피해/무력화 증폭, 3중첩 방어무시) */
  shieldMarks?: number;
  /** 바바리안 고유 자원: 분노 (0~100 · 50+ 광폭화 피해+18%/무력화+15% · 100 스킬 사용 시 폭주 +35%/출혈/게이지 50% 환급) */
  rage?: number;
  /** 도적 고유 자원: 약점 표식 (0~3중첩 · 3중첩 직업스킬 사용 시 확정 치명타+35%/독×2/다음 기본공격 자동 회피) */
  comboMarks?: number;
  /** 도적 연막 은신 활성 여부 (다음 적 기본 공격 1회 자동 회피) */
  rogueEvade?: boolean;
  /**
   * 들고 간 직업 스킬. 마법사가 아니면 최대 2개(첫째가 '직업' 버튼, 둘째가 '직업 2' 버튼).
   * 마법사는 스크롤북에 등록한 주문(최대 SCROLLBOOK_SLOTS개)이고, spellSel번째가 '직업' 버튼으로 나간다
   */
  classSkills: SkillId[];
  /** 마법사 스크롤북에서 고른 주문 번호 (없으면 0) */
  spellSel?: number;
  /** 은신처·훈련 스킬 보너스 (판 밖에서 계산해 넣는다) */
  camp: CampBonus;
  /** 이번 판에 쌓은 훈련 스킬 경험치 */
  trainXp: Partial<Record<TrainKey, number>>;
}

/** 훈련 스킬 (모든 직업 공통, 쓰면서 오른다: 타르코프식 · 10종) */
export type TrainKey =
  | 'endurance'
  | 'strength'
  | 'vitality'
  | 'reflex'
  | 'search'
  | 'firstAid'
  | 'fortitude'
  | 'precision'
  | 'agilityTrain'
  | 'survival';

/** 은신처 시설과 훈련 스킬에서 오는 보너스 */
export interface CampBonus {
  hpPct: number;
  staminaMaxPct: number;
  staminaRegenPct: number;
  powerPct: number;
  judgeMs: number;
  lootPct: number;
  potionPct: number;
  /** 훈련 스킬 경험치 +% (훈련장) */
  trainXpPct: number;
  /** 은신처 보물 감정대 행운 보너스 (최대 50) */
  luck?: number;
  /** 은신처 방어구 수리대 받는 피해 감소 +% (최대 5) */
  armorPct?: number;
  /** 훈련 스킬 약점 간파 치명타 피해 +% (최대 11) */
  critPct?: number;
  /** 훈련 스킬 기민함 회피 +%p (최대 3) */
  evadePct?: number;
  /** 은신처 정찰 망루 + 훈련 기민함 후퇴 확률 +%p (최대 13) */
  retreatPct?: number;
  /** 은신처 정찰 망루 + 훈련 생존 본능 탈출 충전 -% (최대 21) */
  extractPct?: number;
  /** 은신처 정화의 화로 + 훈련 인내 받는 상태이상 지속 -% (최대 28) */
  debuffResPct?: number;
}

export interface Monster {
  /** 파티: 지금 쫓는 영웅의 칸 */
  aim?: number;
  id: number;
  kind: MonsterKind;
  /** 등급: 일반 · 엘리트 · 나이트메어 (체력·피해·속도·드랍·경험치가 오른다) */
  tier: MonsterTier;
  /** 처음부터 방에 있던 몬스터 (모두 쓰러뜨리면 숨겨진 상자가 나타난다) */
  roomSpawn: boolean;
  x: number;
  y: number;
  roomId: number;
  active: boolean;
  alive: boolean;
  /** 직전 틱에 플레이어에게 보였는지 (기습 판정용) */
  seen: boolean;
  /** 멀리서 화살을 맞았다 (v9.2, reach.ts): 다음 차례에 숨는다 · 마지막으로 숨은 턴 · 웅크린 마지막 턴 */
  shy?: boolean;
  hid?: number;
  duck?: number;
  /** 걷어차여 더 아프게 맞는 마지막 턴 (맹약 「발자국」) */
  soft?: number;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  /** 그로기 남은 틱 */
  groggy: number;
  /** 그로기 진입 시 총 그로기 시간(틱, 직업별 피니시 피해 비례 계산용) */
  groggyTotal?: number;
  /** 그로기 피니시 남은 타수(약점 수 / 일격 횟수 / 분쇄 타수) / 최대 타수 */
  groggyHitsLeft?: number;
  groggyHitsMax?: number;
  /** 도적 그로기 약점 원 위치 (몬스터 상대 좌표 -100..100, 이미 찔렀는지) */
  groggySpots?: { x: number; y: number; hit: boolean }[];
  moveGauge: number;
  combatGauge: number;
  /** 멈춰 있는 남은 틱 (후퇴 성공 시) */
  stun: number;
  /** 재정비 남은 틱: 플레이어가 후퇴로 떼어 낸 상대. 쫓아오지 않고 다시 싸울 수 없다 */
  regroup: number;
  /** 보스: 내 막기나 피하기에 큰 기술이 막혔다. 다음 한 턴은 숨을 고른다 */
  winded?: boolean;
  /** 턴제: 나를 알아챘다 (깨어난 첫 턴은 알아채기만 한다) */
  noticed?: boolean;
  /** 아직 나를 모른다 (v5.0): 잠듦 · 지킴 · 순찰 / 보는 쪽 · 나를 못 본 턴 수 */
  mood?: 'sleep' | 'watch' | 'patrol';
  look?: Dir;
  lost?: number;
  /** 종소리에 이끌려 가는 곳 */
  lure?: { x: number; y: number; left: number };
  /** 깊은 악몽 5단계: 이 턴부터 나를 찾아다닌다 (v10.1) */
  huntAt?: number;
  /** 역할(roles.ts): 방패 방향 · 역할 기술을 다시 쓸 때까지 남은 턴 */
  face?: Dir;
  roleCd?: number;
  /** 짜인 무리 이름표 (처음 깨어날 때 한 번 알리고 지운다) · 정예 특성 (squads.ts, v6.6) */
  band?: string;
  trait?: TraitId;
  /** 새 역할 (tricks.ts, v7.0): 되살리는 중인 번호 · 이미 되살아난 몸 · 되살아났거나 갈라진 것 · 땅속 · 반격 자세와 건드림 · 종말까지 남은 턴과 그동안 받은 피해 */
  raise?: number;
  risen?: boolean;
  echo?: boolean;
  under?: boolean;
  stance?: boolean;
  provoked?: boolean;
  doom?: number;
  doomHit?: number;
  /** 추가 기술 (moves.ts, v9.9): 다시 쓸 때까지 · 주문을 외우는 동안 받은 피해 · 단단해짐 · 격노와 장막이 남은 턴 */
  moveCd?: number;
  chantHit?: number;
  shell?: boolean;
  rage?: number;
  veil?: number;
  /** 층 목표의 적: 간수 · 표적 (goals.ts) */
  mark?: string;
  /** 순찰대: 돌아다니는 방 번호들과 지금 차례 */
  tour?: { rooms: number[]; at: number };
  /** 도망쳐 동료를 부르러 가는 곳 (한 번만) */
  flee?: { x: number; y: number; left: number };
  fled?: boolean;
  /** 스킬별 남은 쿨타임 (MONSTERS[kind].skills 순서) */
  skillCds: number[];
  /** 시전 중인 대응 창 id, 없으면 -1 */
  castingCheckId: number;
  backstepCd: number;
  /** 파티 플레이: 이 몬스터와 싸우는 영웅 칸 번호 (-1이면 아무와도 싸우지 않음) */
  engaged: number;
  /** 걸려 있는 디버프 (전투가 끝나면 사라진다) */
  debuffs: Debuff[];
  /** 보스 2페이즈 소환수 여부 (방 클리어·전리품 난수 무영향) */
  bossSummon?: boolean;
  /** 협동 보스 레이드: 쿨타임·디버프·그로기 중복 틱 방지용 마지막 처리 틱 */
  lastCdTick?: number;
  /** 협동 보스 레이드: 소환수 행동 게이지 중복 충전 방지용 마지막 처리 틱 */
  lastActTick?: number;
  /** 보스 전용 전투 기믹 상태 (해골 왕·살덩이 골렘·백작 블라드·지옥군주 말로크) */
  boss?: BossState;
}

/** 보스 협동 레이드 참가 파티원 표시 요약 (sync.ts 자동 동기화) */
export interface BossRaidAlly {
  slot: number;
  uid: string;
  name: string;
  classId: ClassId;
  hp: number;
  maxHp: number;
  distance: number;
  threat: number;
  isTarget: boolean;
}

/** 백작 블라드 2인 협동 전용 기믹 「피의 낙인」 */
export interface BossBloodMark {
  /** 낙인이 찍힌 파티 슬롯 번호 */
  targetSlot: number;
  /** 남은 시간 (틱, 기본 80 = 8초) */
  ticks: number;
  maxTicks: number;
  /** 동료가 거리 1(근접)에서 블라드를 타격해 시선 분산을 마쳤는지 */
  distracted: boolean;
}

/** 보스방 2인 협동 레이드 공유 상태 */
export interface BossRaidState {
  /** 현재 보스 레이드에 참가 중인 파티 슬롯 번호 */
  slots: number[];
  /** 보스 주 타깃 (어그로 1순위 슬롯 번호) */
  targetSlot: number;
  /** 슬롯별 누적 어그로 점수 (피해 + 근접·무력화 가중치) */
  threat: Record<number, number>;
  /** 한 번이라도 보스 레이드에 기여한 슬롯 (처치 시 개인 보상 분리 지급 대상) */
  contributors: number[];
  /** 전투 화면 상단 미니 상태바 렌더링용 파티원 요약 */
  allies: BossRaidAlly[];
  /** 2인 협동 레이드 보스 스케일링(+45% HP · +35% 무력화) 적용 여부 */
  scaled?: boolean;
  /** 백작 블라드 협동 전용 기믹 「피의 낙인」 */
  bloodMark?: BossBloodMark;
  /** 「피의 낙인」 재시전 쿨타임 (틱) */
  bloodMarkCd?: number;
  /** 「피의 낙인」 대상 교대용 직전 슬롯 */
  lastMarkSlot?: number;
}

/** 보스 전용 전투 기믹 상태 */
export interface BossState {
  /** v6.3 단계 (1~3) · 바뀐 턴 · 쉬는 턴 · 다음 돌진을 할 차례 · 용암에 잠긴 테두리 수 */
  stage?: 1 | 2 | 3;
  stageTurn?: number;
  rest?: number;
  /** 깊은 악몽 9단계: 한 번 쓰러졌다 다시 일어났다 */
  rose?: true;
  next?: number;
  ring?: number;
  /** 이 단계에서 보스가 움직인 횟수 */
  step?: number;
  phase: 1 | 2;
  /** 파괴 가능 부위 (해골 왕: 왕의 대방패) */
  partName?: string;
  partHp?: number;
  partMaxHp?: number;
  partBroken?: boolean;
  /** 해골 왕 「왕의 3연 참격」(3연속 슬링 패링) 쿨타임 (틱) */
  tripleSlashCd?: number;
  /** 살덩이 골렘: 심장 재생 시전 남은 틱 · 차단 누적 무력화 · 목표치 */
  regenTicks?: number;
  regenBreak?: number;
  regenBreakNeed?: number;
  /** 살덩이 골렘 심장 재생 시전 중 타격한 파티 슬롯 목록 (협동 차단 보너스 판정용) */
  regenHitSlots?: number[];
  /** 백작 블라드: 선혈 게이지 (0~100) */
  bloodGauge?: number;
  /** 지옥군주 말로크: 업화 게이지 (0~100) */
  hellfireGauge?: number;
  /** 지옥군주 말로크: 2페이즈 용암 분출 재발동 쿨타임 (틱) */
  infernoEruptionCd?: number;
  /** 광폭화 남은 틱 (공격력 +25%, 블라드 행동 속도 +20%) */
  enrageTicks?: number;
  /** 실체화 취약 남은 틱 (받는 피해 +30%) */
  vulnTicks?: number;
  /** 밀어붙여 부딪힌 피해가 단계의 문턱에 막힌 만큼: 다음 단계로 이어진다 */
  carry?: number;
  /** 해골 왕 2페이즈 소환 근위병 생존 수 */
  guardsAlive?: number;
  /** 협동 레이드: 보스 기믹 틱 중복 처리 방지용 마지막 틱 */
  lastTick?: number;
  /** 협동 레이드: 보스 행동 턴 중복 처리 방지용 마지막 틱 */
  lastActTick?: number;
  /** 보스방 2인 협동 레이드 공유 상태 (파티 전용) */
  raid?: BossRaidState;
}

/** 적 스킬 하나에 대한 대응 창 (스킬체크) */
export interface Check {
  id: number;
  monsterId: number;
  name: string;
  type: CheckType;
  startTick: number;
  /** 공격이 들어오는 틱. 판정 기준 시점 */
  impactTick: number;
  damage: number;
  beats: number;
  /** 드래그 대응의 안전한 방향 */
  dir: SwipeDir;
  difficulty: number;
  grade: Grade | null;
  /** 긴급 물러나기로 회피된 패턴 여부 */
  evaded?: boolean;
  /** 막지 못하면 거는 디버프 */
  debuff?: DebuffSpec;
  /** 보스 특수 패턴 식별 태그 */
  bossTag?: 'bloodWave' | 'tripleSlash' | 'hellEruption';
  /** v1.6 나이트메어 패턴 변형 (엘리트·나이트메어 등급·네임드 1개, 보스 2개) */
  affixes?: CheckAffix[];
}

/** 나이트메어 패턴 변형: 기억 · 급습 · 가짜 표적 · 떠도는 표적 · 깜박임 · 역회전 · 연쇄 */
export type CheckAffix = 'memory' | 'haste' | 'decoy' | 'drift' | 'blink' | 'reverse' | 'chain';

export interface Encounter {
  /** 여러 발이 나뉘는 스킬: 한 발마다 맞을 몬스터 */
  spread?: number[];
  leaderId: number;
  followerIds: number[];
  /** 1 근접 · 2 중거리 · 3 원거리 */
  distance: number;
  checks: Check[];
  nextCheckId: number;
  lastImpactTick: number;
  /** 판정 직후 짧은 호흡 여운 남은 틱 (이 동안 나와 적의 행동 게이지 충전이 멈춘다) */
  pauseTicks?: number;
  /** 플레이어 행동 게이지 100% 유지 틱 (공격 패턴 수행 중 적 방어 패턴 겹침 방지 유예용) */
  heroReadyTicks?: number;
  /** 살덩이 골렘 지면 균열 · 지옥군주 말로크 용암 균열이 걸린 위험 거리 칸 (1~3, 0이면 없음) */
  hazardDist?: number;
  /** 지면·용암 균열 남은 틱 */
  hazardTicks?: number;
  /** 턴제 던전에서 잠깐 연 전투 */
  turn?: boolean;
}

/** 1인칭 패턴 결과: perfect 때를 정확히 맞춤 · great 제대로 해냄 · good 놓침 */
export type PatternGrade = 'perfect' | 'great' | 'good';

export type TurnAction = 'basic' | SkillSlot | 'weaponSkill' | 'kick';

/** 예고된 공격: 다음 내 행동 뒤에 이 칸들을 때린다 */
export interface TurnWind {
  monsterId: number;
  tiles: number[];
  name: string;
  damage: number;
  debuff?: DebuffSpec;
  check: CheckType;
  /** 0이면 다음 내 행동 뒤에 떨어진다. 1 이상이면 그만큼 더 뒤 */
  delay: number;
  /** 예고했을 때 내가 이 칸들 위에 있었다 (벗어나면 회피 성공) */
  aimed: boolean;
  /** 이어지는 공격(보스)의 마지막이 아니다 */
  more?: boolean;
  bossTag?: Check['bossTag'];
  /** 돌진: 떨어질 때 몬스터가 이 줄을 따라 달린다 */
  charge?: boolean;
  /** 땅속에서 솟구친다 (v7.0) */
  burst?: boolean;
  /** 사슬: 맞으면 끌려간다 */
  pull?: boolean;
  /** 맞으면 이만큼 밀려난다 (v7.8) */
  shove?: number;
  /** 떨어진 자리에 거미줄을 남긴다 */
  web?: boolean;
  /** 방 전체를 치는 보스의 큰 기술 · 피할 수 있는 칸 · 어둠만 친다 (빛을 켜면 다시 센다) */
  ult?: boolean;
  safe?: number[];
  dark?: boolean;
  /** 파티: 노린 영웅의 칸 (이 사람이 벗어나야 회피로 친다) */
  who?: number;
  /** 추가 기술 (moves.ts, v9.9): 이어지는 묶음 · 남기는 것 · 나를 따라 다시 떨어질 횟수와 사이 턴과 크기 · 다른 몬스터도 맞음 · 나를 따라다님 */
  combo?: boolean;
  leave?: 'fire' | 'web' | 'poison';
  trail?: number;
  gap?: number;
  r?: number;
  pierce?: boolean;
  follow?: boolean;
  /** 떨어진 자리로 옮겨 감 · 빗나가면 휘청임 · 기세를 빼앗음 · 떨어진 뒤 쓰러짐 · 외우는 주문 */
  land?: number;
  trip?: boolean;
  sap?: number;
  selfKill?: boolean;
  chant?: Chant;
}
/** 몬스터가 외우는 주문: 격노 · 사냥 울음 · 장막 · 회복 · 부하 부르기 */
export type Chant = 'rage' | 'howl' | 'veil' | 'mend' | 'call';

/** 죽은 폭발형이 남긴 폭발 (left가 0이면 다음 내 행동 뒤에 터진다) */
export interface TurnBomb {
  tiles: number[];
  left: number;
  name: string;
  /** 폭발통이 놓인 칸 */
  at?: number;
}

/** 영웅이 바닥에 놓은 것 (v6.1): 덫 · 지뢰 · 곧 떨어질 화살비 · 되돌아올 도끼 */
export interface TurnSet {
  kind: 'trap' | 'mine' | 'sky' | 'axe';
  /** 놓인 칸 · 휘말리는 칸 */
  at: number;
  tiles: number[];
  /** 남은 턴 (덫 · 지뢰는 사라질 때까지, 나머지는 떨어질 때까지) */
  left: number;
  /** 놓은 영웅의 칸 */
  who: number;
}

/** 방금 쓴 스킬 (화면용): 어디서 어디로 */
export interface TurnCast {
  /** 스킬, 또는 기본 공격이면 무기 */
  id: SkillId | WeaponId;
  from: number;
  /** 쓰고 난 뒤 선 칸 */
  land: number;
  center: number;
  tiles: number[];
  /** 맞은 적의 칸 (연쇄 · 여러 발은 이 순서대로) */
  hits: number[];
  dir: Dir;
}

/** 바닥에 남는 위험 지역 (지면 균열 · 용암) */
export interface TurnZone {
  tiles: number[];
  left: number;
  lava: boolean;
  /** 불타는 바닥 (v5.0): 몬스터도 데인다 */
  fire?: boolean;
  /** 거미줄: 피해 없이 발을 묶는다 */
  web?: boolean;
  /** 핏빛 웅덩이: 밟으면 흩어진다 */
  blood?: boolean;
  /** 독 웅덩이 (v9.9) */
  poison?: boolean;
  /** 만든 보스 (쓰러지면 사라진다) */
  by?: number;
  /** 이만큼 더 지나야 뜨거워진다 (미리 보여 준다) */
  soon?: number;
}

/** 지도 위에 띄울 피해 숫자 (한 턴만 유지) */
export interface TurnHit {
  /** 맞은 몬스터 (밀려나도 누구인지 안다) */
  id?: number;
  x: number;
  y: number;
  amount: number;
  hero: boolean;
  crit: boolean;
  blocked: boolean;
  label: string;
  /** 때린 몬스터 (영웅이 맞았을 때) */
  by?: number;
  /** 동료가 때렸거나 동료가 맞았다 */
  ally?: boolean;
}

export interface TurnState {
  /** 이번 턴에 내가 휘두른 칸 · 예고 공격이 떨어진 칸 (화면용) */
  swung: number[];
  struck: number[];
  acted: boolean;
  /** 맹약 (v9.1): 이 행동 전에 서 있던 칸 · 이 턴에는 아무도 듣지 못한다 · 행동이 끝난 뒤 터질 것 · 이번 턴에 밀쳐 냈다 */
  was?: number;
  hush?: boolean;
  /** 활이나 석궁으로 쏘는 중 (v9.2) */
  shot?: boolean;
  blasts?: { x: number; y: number; power: number; label: string; hue: PactHue; burn?: boolean }[];
  braced?: boolean;
  actor?: number;
  zones: TurnZone[];
  bombs: TurnBomb[];
  /** 영웅들이 놓은 것 */
  sets?: TurnSet[];
  /** 이번에 쓴 스킬 · 이번 턴에 터진 설치물 (화면용) */
  cast?: TurnCast;
  sprung?: { kind: TurnSet['kind'] | 'pact' | 'toss'; at: number; tiles: number[]; hue?: PactHue; from?: number }[];
  /** 이번 턴에 휘청이는 보스를 밀어붙였다 (화면용): 함께 나아간 칸 수 · 부딪힌 칸 (없으면 -1) */
  rush?: { id: number; n: number; at: number };
  /** 이번 행동이 낸 소리 (적이 듣는 거리) · 걷어차기 재사용 · 뛰어내릴지 물어본 구덩이 칸 · 기습 피해 % */
  noise?: number;
  /** 이번 턴에 손으로 다룬 것 (화면 · 소리) */
  used?: 'light' | 'douse' | 'lever' | 'bell' | 'read' | 'load';
  kickCd?: number;
  pit?: number;
  sneak?: number;
  /** 추가 행동 게이지 0~1000: 가득 차면 이번 행동 뒤에 세상이 멈춰 있다 */
  bonus: number;
  /** 이번 턴 막기 자세 (대기) · 'great'는 제대로 막음 · 'swap'은 빈틈 바꿔치기 */
  guard: '' | 'guard' | 'great' | 'swap' | 'perfect';
  /** 맞지 않고 이어 온 완벽한 막기 횟수 (반격 피해가 커진다) */
  parry?: number;
  /** 무력화된 적 마무리 피해 % (이번 공격 동안만) */
  finish?: number;
  /** 기본 공격의 무기별 피해 % · 방패 무시 (이번 타격 동안만) */
  part?: number;
  sunder?: boolean;
  /** 석궁이 비어 있다: 다음 공격은 장전 */
  empty?: boolean;
  /** 직전 턴에 힘을 모았다: 다음 공격은 완벽 공격 */
  focus: boolean;
  /** 이어지는 보스 공격의 가장 나쁜 결과 (0 피함 · 1 막음 · 2 맞음) */
  worst: number;
  n: number;
  /** 준비 스킬을 쓴 턴 (한 턴에 한 번만 시간이 멈춘다) */
  quickAt?: number;
  facing: Dir;
  winds: TurnWind[];
  hits: TurnHit[];
  fighting: boolean;
  calm: number;
}

/** 투기장에서 한 차례에 고르는 것 */
export type DuelMove = 'attack' | 'skill' | 'guard' | 'kick' | 'move' | 'swap' | 'rest' | 'stun';
export interface DuelView {
  round: number;
  /** 고르는 중 · 막기 패턴 · 끝 */
  stage: 'pick' | 'guard' | 'over';
  foe: { name: string; title: string; cls: ClassId; portrait: number; hp: number; maxHp: number; skills: { id: SkillId; cd: number }[]; hint: string };
  /** 지난 차례에 고른 것 (새것이 뒤) */
  mine: DuelMove[];
  theirs: DuelMove[];
  picked: boolean;
  foePicked: boolean;
  /** 내가 막기 패턴을 할 차례다 */
  guarding: boolean;
  /** 이번에 비틀거린다 (고를 수 없다) */
  reel: boolean;
  foeReel: boolean;
  /** 지난 차례의 결과 한 줄 · 유리했는지 */
  note: string;
  good: -1 | 0 | 1;
  /** 이 차례부터 바닥이 달아오른다 */
  heatAt: number;
  /** 경기장 이름과 한마디 · 가시 · 내가 밀어 넣은 수 (v7.4) */
  arena: string;
  arenaTip: string;
  spikes: 'none' | 'wait' | 'next';
  shoved: number;
  result?: 'win' | 'lose' | 'draw';
  why?: string;
  due?: { key: number; ms: number };
}

/** lobby: 입장 전 준비 (창고·장비 정리, 시간이 흐르지 않음) */
export type Phase = 'lobby' | 'explore' | 'combat' | 'escaped' | 'dead' | 'downed';

export type EventType =
  | 'info'
  | 'room'
  | 'encounter'
  | 'heroHit'
  | 'monsterHit'
  | 'checkOpen'
  | 'checkResolved'
  | 'groggy'
  | 'kill'
  | 'victory'
  | 'reinforce'
  | 'retreat'
  | 'distance'
  | 'swap'
  | 'item'
  | 'heroAct'
  | 'sprint'
  | 'loot'
  | 'container'
  | 'inventory'
  | 'phase'
  | 'collapse'
  | 'exit'
  | 'extract'
  | 'escaped'
  | 'dead'
  /** 파티: 쓰러짐 · 살아남 · 파티원 소식 */
  | 'downed'
  | 'revived'
  | 'party'
  /** 크게 알릴 일 (네임드·보스·미믹·숨겨진 상자) */
  | 'warn'
  /** 이벤트 결과 */
  | 'site'
  /** 퍽 발동 (전투 화면에 크게) */
  | 'perk';

/** 전투 연출용 정보 (화면이 피해 숫자·번쩍임·기술 이름을 띄운다) */
export interface CombatFx {
  /** 누가 맞았는지 / 누가 썼는지 */
  target: 'hero' | 'enemy';
  kind: 'hit' | 'crit' | 'blocked' | 'evade' | 'heal' | 'cast';
  amount: number;
  label: string;
  /** 원거리 공격인지 (화살 연출) */
  ranged?: boolean;
  /** 적 스킬 대응 결과일 때: 대응 종류와 판정 (스왑으로 막으면 방패 연출) */
  check?: CheckType;
  grade?: Grade;
  /** 그로기 직업 피니시 전용 이펙트 */
  finisher?: 'rogueStab' | 'warriorStrike' | 'barbarianCrush' | 'rangerSnipe' | 'mageCollapse';
  /** 레인저 조준 사격 등급 (이펙트·피드 강조용) */
  aimGrade?: 'bullseye' | 'inner' | 'outer' | 'quick';
  /** 근거리 공격 기믹 등급 (perfect: 120%+자원 · good: 100% · quick: 90% 즉시) */
  meleeGrade?: 'perfect' | 'good' | 'quick' | 'whiff';
  /** 마법사 룬 시전 여부·등급·모양·속성 대형 스펠 연출 */
  magic?: boolean;
  runeGrade?: 'perfect' | 'good' | 'weak' | 'quick';
  runeShape?: 'line' | 'triangle' | 'zigzag' | 'circle' | 'star';
  spellVfx?: 'fireball' | 'frost' | 'lightning' | 'shield' | 'meteor' | 'arcane';
  /** 그로기 피니시·조준·룬 정확도 점수 (0~100) */
  score?: number;
  /** 몬스터 기본 공격(평타) 여부 (전방 돌진 연출용) */
  basicAttack?: boolean;
  /** 공격·스킬에 실린 디버프 종류 (효과별 색상 베기 연출용) */
  debuff?: DebuffKind;
}

export interface GameEvent {
  type: EventType;
  text: string;
  grade?: Grade;
  fx?: CombatFx;
  /** 짜인 무리가 깨어났다 (처음 만나는 편성은 화면 위에 한 번 알린다, v6.6) */
  squad?: string;
}

/** 이번 판의 던전 변수와 임무 (run.ts) */
export interface RunInfo {
  mutator: MutatorId;
  /** 처음 두 번의 출정: 적이 덜 세다 (v9.8) */
  ease?: true;
  contract: ContractId | null;
  /** 임무 진행 */
  count: number;
  /** 저주받은 유물이 놓인 곳 (아직 안 주웠을 때) · 들고 있다 */
  relic?: { x: number; y: number };
  carry?: boolean;
  /** 이룬 층 목표 수 (v6.9) */
  goals?: number;
  /** 깊은 악몽의 단계 (v10.1, deep.ts) */
  deep?: number;
  /** 3층의 보스를 쓰러뜨렸다 */
  throne?: true;
  /** 함께 들어가는 동료의 수 (v10.2): 1층은 동료가 오기 전에 채우므로 미리 적는다 */
  mates?: number;
}

export interface GameState {
  seed: number;
  /** 던전 난이도 (일반 · 나이트메어) */
  difficulty: Difficulty;
  /** 던전 테마 (지하미궁 · 저주받은 성) */
  dungeonTheme?: DungeonTheme;
  /** 은신처 지도 탁자 레벨 (방장 것): 탈출구 힌트가 정확해진다 */
  mapTable: number;
  /** 은신처 대형 금고가 반영된 로비 창고 최대 칸 수 (기본 100 · 최대 150) */
  stashMax?: number;
  /** 결투장·훈련장: 상대 정의 (일반 던전은 null) */
  rival: MonsterDef | null;
  /** 투기장: 지금 화면에 보일 대결의 모습 (duel.ts) */
  duel?: DuelView;
  /** 로비 훈련장(허수아비) 모드 여부 (피해 0 · 무한 체력 · 딜 체킹/패턴 연습) */
  training?: boolean;
  /** 훈련장 딜 체크 모드: true면 허수아비가 공격 패턴을 쓰지 않고 가만히 서 있는다 */
  trainingPassive?: boolean;
  /** 튜토리얼 「피하기」(v9.7): 한 걸음으로 벗어날 수 있는 공격만 한다 */
  trainingDodge?: boolean;
  /** 수련 (lessons.ts, v9.6): 진짜 던전 규칙으로 도는 연습 방 */
  lesson?: boolean;
  /** 턴제 던전 상태 (v3.0, 혼자 하는 던전) */
  turn?: TurnState;
  /** 지금 층 1~3 (v5.0) · 바닥 지형(ground.ts) · 꺼진 횃불 번호 · 이번 판의 변수와 임무 */
  floor?: number;
  ground?: Uint8Array;
  doused?: number[];
  /** 심연: 길을 막아서 식혀 둔 용암 칸 (v9.3) */
  cooled?: number[];
  /** 벽 장치(devices.ts) · 가시를 멈췄다 · 몸을 녹인 화로 */
  devices?: Device[];
  spikesOff?: boolean;
  warmed?: number[];
  run?: RunInfo;
  /** 이 층의 목표 (goals.ts, v6.9) */
  goal?: FloorGoal;
  tick: number;
  width: number;
  height: number;
  /** TILE_WALL / TILE_FLOOR / TILE_PORTAL */
  tiles: Uint8Array;
  /** 타일이 속한 방 id, 복도·벽은 -1 */
  roomOf: Int16Array;
  rooms: Room[];
  hero: Hero;
  monsters: Monster[];
  phase: Phase;
  encounter: Encounter | null;
  /** 현재 서 있는 방 id, 복도는 -1 */
  currentRoom: number;
  /** 한 번이라도 본 타일 */
  explored: Uint8Array;
  /** 직전 step에서 발생한 이벤트 (UI 표시용, 매 step 초기화) */
  events: GameEvent[];
  /** 전투·탈출구 난수 상태 */
  rng: number;
  /** 드랍 난수 상태. 실제 서비스에서는 서버만 아는 드랍 시드로 판정한다 (기획서 9.4절) */
  lootRng: number;

  /** 0부터 시작하는 현재 페이즈 */
  phaseIdx: number;
  /** 현재 페이즈가 끝나는 틱 */
  phaseEndTick: number;
  phaseLengths: number[];
  /** 층마다 줄이기 전의 페이즈 길이 (v9.4부터 판에 함께 저장한다) */
  baseLengths?: number[];
  /** 저주의 안개 (원형 자기장) */
  fog: FogState;
  /** (미사용: 저주의 안개로 대체되어 0 유지) */
  collapsed: Uint8Array;
  exits: Exit[];
  nextExitId: number;
  /** 이번 페이즈 탈출구가 열릴 틱 (-1이면 이미 열렸거나 이번 페이즈에는 없음) */
  nextExitTick: number;
  /** 상자·시체·버린 물건 더미·창고 */
  containers: Container[];
  nextContainerId: number;
  /** 가방 (칸 인벤토리) */
  bag: GridEntry[];
  /** 안전 주머니 (죽어도 남음) */
  pocket: GridEntry[];
  equipment: Record<EquipSlot, Item | null>;
  /** 입장할 때 창고에 남겨 둔 아이템 */
  stashLeft: Item[];
  /** 귀환의 부적(v1.3): 쓰러질 때 지킨 가방 아이템 */
  deathKept?: Item;
  nextItemId: number;
  /** 탈출 충전 중이면 진행 상황 */
  extract: Extraction | null;
  stalkerSpawned: boolean;
  /** 사망·탈출 사유 */
  endReason: string;
  /** 이번 판에 처치한 몬스터 수 (탈출하면 상인 처치 퀘스트에 반영) */
  kills: Partial<Record<MonsterKind, number>>;
  /** 던전 이벤트 자리 */
  sites: Site[];
  /** 던전 내 고블린 상인 */
  goblinMerchant?: GoblinMerchant | null;
  /** 모든 방을 정리해 숨겨진 상자가 나타났다 */
  hiddenSpawned: boolean;
  /** 잠긴 문 안내를 마지막으로 띄운 틱 (같은 말을 계속 띄우지 않게) */
  doorMsgTick: number;

  /** 예전 실시간 파티의 칸. 이제 언제나 null (boss.ts의 옛 레이드 규칙이 아직 본다) */
  party: PartySlot[] | null;
  /** 파티 던전 (v6.0): 영웅별 칸 (혼자면 null). 위의 hero·phase·가방·turn 등은 지금 불러온 칸(me)의 것이다 */
  squad: PartySlot[] | null;
  /** 파티 던전의 차례: act 각자 행동 · guard 떨어지는 공격을 막는 중. seq는 화면이 새 소식인지 아는 번호, by는 누가 한 일인지(-1 세상) */
  squadTurn?: { stage: 'act' | 'guard'; seq: number; by: number };
  /** 지금 불러온 칸 번호 (혼자면 0) */
  me: number;
  /** 마지막 페이즈가 끝나 저주의 안개가 던전을 완전히 삼켰다 (남은 영웅은 모두 사망) */
  collapsedAll: boolean;
  /** 파티원 기기: 방장이 보내 준 다른 파티원 모습 (방장 기기는 party에서 만든다) */
  mates: MateView[] | null;
}

/** 화면에 그릴 다른 파티원 */
export interface MateView {
  uid: string;
  name: string;
  classId: ClassId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  phase: Phase;
  downTicks: number;
  revive: number;
  sprint: boolean;
  gone: boolean;
  /** 보는 쪽 · 이번 턴에 행동했다 · 행동한 횟수 · 막는 중 · 내려가자고 했다 */
  facing: Dir;
  acted: boolean;
  acts: number;
  guard: boolean;
  wantDown: boolean;
  /** 모험가 초상화 번호 */
  portrait?: number;
  /** 방금 쓴 스킬 (화면용) */
  cast?: TurnCast;
}

/** 파티 플레이에서 영웅 한 명의 몫 (방장 기기의 sim이 모두 들고 돌린다) */
export interface PartySlot {
  uid: string;
  name: string;
  hero: Hero;
  /** downed: 쓰러져서 파티원이 살려 주기를 기다리는 중 */
  phase: Phase;
  encounter: Encounter | null;
  bag: GridEntry[];
  pocket: GridEntry[];
  equipment: Record<EquipSlot, Item | null>;
  extract: Extraction | null;
  kills: Partial<Record<MonsterKind, number>>;
  endReason: string;
  currentRoom: number;
  /** 쓰러진 뒤 남은 틱 (0이 되면 사망) */
  downTicks: number;
  /** 살리는 진행 틱 */
  revive: number;
  /** 연결이 끊긴 파티원 */
  gone: boolean;
  /** 직전 틱 위치 (살리는 사람이 가만히 있는지) */
  lastX: number;
  lastY: number;
  /** 이번 틱에 이 칸에서 생긴 이벤트 */
  events: GameEvent[];
  /** 이 영웅의 턴 상태 (보는 쪽 · 막기 자세 등) */
  turn: TurnState;
  deathKept?: Item;
  /** 이번 턴에 행동했다 · 지금까지 행동한 횟수 (화면용) */
  acted: boolean;
  acts: number;
  /** 막기 패턴 결과를 기다린다 */
  guarding: boolean;
  /** 아래층으로 내려가자고 했다 */
  wantDown: boolean;
  /** 시간 안에 고르지 않아 넘어갔다 */
  idle: boolean;
}
