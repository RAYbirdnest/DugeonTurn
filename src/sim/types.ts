import type { CheckType, ClassId, Grade, ItemId, MonsterKind, SkillId, WeaponId } from './data';
import type { Derived, Stats } from './stats';

export type Dir = 'up' | 'down' | 'left' | 'right';
export type SwipeDir = 'left' | 'right';

/**
 * 틱마다 sim에 들어가는 입력. null은 입력 없음.
 * check: 스킬체크 판정 결과. 판정은 클라이언트 로컬 시계로 하고 sim은 등급만 쓴다 (offsetMs는 서버의 매크로 탐지용 기록).
 */
export type Cmd =
  | { kind: 'move'; dir: Dir }
  | { kind: 'check'; id: number; grade: Grade; offsetMs: number }
  | { kind: 'swap' }
  | { kind: 'item'; item: ItemId }
  | { kind: 'retreat' }
  | null;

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
}

export interface Hero {
  x: number;
  y: number;
  classId: ClassId;
  stats: Stats;
  derived: Derived;
  hp: number;
  maxHp: number;
  /** 이동 게이지 (탐지력). 가득 차면 입력을 기다린다 */
  moveGauge: number;
  /** 전투 행동 게이지 (민첩) */
  combatGauge: number;
  weapons: readonly [WeaponId, WeaponId];
  /** 0 주무기 · 1 보조무기 */
  weaponIdx: 0 | 1;
  skillCds: Record<SkillId, number>;
  swapCd: number;
  itemCd: number;
  retreatCd: number;
  backstepCd: number;
  items: Record<ItemId, number>;
  /** 후퇴 직후 조우가 일어나지 않는 남은 틱 */
  encounterImmune: number;
}

export interface Monster {
  id: number;
  kind: MonsterKind;
  x: number;
  y: number;
  roomId: number;
  active: boolean;
  alive: boolean;
  /** 직전 틱에 플레이어에게 보였는지 (기습 판정용) */
  seen: boolean;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  /** 그로기 남은 틱 */
  groggy: number;
  moveGauge: number;
  combatGauge: number;
  /** 멈춰 있는 남은 틱 (후퇴 성공 시) */
  stun: number;
  /** 스킬별 남은 쿨타임 (MONSTERS[kind].skills 순서) */
  skillCds: number[];
  /** 시전 중인 대응 창 id, 없으면 -1 */
  castingCheckId: number;
  backstepCd: number;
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
}

export interface Encounter {
  leaderId: number;
  followerIds: number[];
  /** 1 근접 · 2 중거리 · 3 원거리 */
  distance: number;
  checks: Check[];
  nextCheckId: number;
  lastImpactTick: number;
}

export type Phase = 'explore' | 'combat' | 'escaped' | 'dead';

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
  | 'escaped'
  | 'dead';

export interface GameEvent {
  type: EventType;
  text: string;
  grade?: Grade;
}

export interface GameState {
  seed: number;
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
  /** 전투 난수 상태 */
  rng: number;
}
