import { HERO_COMBAT_BASE_FILL, HERO_MOVE_BASE_FILL } from './constants';

export interface Stats {
  /** 민첩: 전투 행동 속도, 스테미너(달리기) */
  agi: number;
  /** 탐지력: 맵 이동 속도 */
  det: number;
  /** 재주: 상대 받아치기 난이도 증가, 쿨타임 감소 */
  dex: number;
  /** 힘: 약간의 체력, 물리 공격력 */
  str: number;
  /** 지능: 주문력(마법 피해) */
  int: number;
  /** 활력: 체력 */
  vit: number;
  /** 의지: 보조 주문력, 디버프 지속·해체 시간 */
  wil: number;
}

export type StatKey = keyof Stats;

export const STAT_NAMES: Record<StatKey, string> = {
  agi: '민첩',
  det: '탐지력',
  dex: '재주',
  str: '힘',
  int: '지능',
  vit: '활력',
  wil: '의지',
};

/** [스탯 값, 효과] 구간 표. 구간 사이는 선형 보간하고 정수로 내림한다. */
export type Curve = readonly (readonly [number, number])[];

export function curve(points: Curve, x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return y0 + Math.floor(((y1 - y0) * (x - x0)) / (x1 - x0));
    }
  }
  return points[points.length - 1][1];
}

/** 시작값. 기준점(15) 이후로는 오를수록 효율이 떨어진다. */
export const CURVES: Record<
  | 'combatSpeed'
  | 'moveSpeed'
  | 'hpFromVit'
  | 'hpFromStr'
  | 'physPower'
  | 'magicPower'
  | 'wilMagicPower'
  | 'cdr'
  | 'guardPierce'
  | 'armor'
  | 'staminaMax'
  | 'staminaRegen'
  | 'debuffWil',
  Curve
> = {
  /** 민첩 → 최대 스테미너 (10배 정수. 달리기 한 번 = 100) */
  staminaMax: [
    [0, 800],
    [12, 1000],
    [25, 1300],
    [50, 1700],
    [100, 2100],
  ],
  /** 민첩 → 틱당 스테미너 회복 (10배 정수) */
  staminaRegen: [
    [0, 6],
    [12, 8],
    [25, 10],
    [50, 14],
    [100, 17],
  ],
  /** 장비 방어도 합 → 받는 피해 감소 % */
  armor: [
    [0, 0],
    [10, 8],
    [25, 18],
    [50, 30],
    [80, 38],
  ],
  /** 민첩 → 전투 행동 속도 % */
  combatSpeed: [
    [0, -10],
    [15, 0],
    [35, 12],
    [60, 20],
    [100, 25],
  ],
  /** 탐지력 → 맵 이동 속도 % */
  moveSpeed: [
    [0, -15],
    [15, 0],
    [35, 15],
    [60, 24],
    [100, 30],
  ],
  /** 활력 → 체력 */
  hpFromVit: [
    [0, 60],
    [15, 100],
    [35, 150],
    [60, 185],
    [100, 210],
  ],
  /** 힘 → 추가 체력 */
  hpFromStr: [
    [0, 0],
    [15, 8],
    [35, 18],
    [60, 24],
    [100, 28],
  ],
  /** 힘 → 물리 피해 % */
  physPower: [
    [0, -10],
    [15, 0],
    [35, 15],
    [60, 24],
    [100, 30],
  ],
  /** 지능 → 주 주문력(마법 피해) % */
  magicPower: [
    [0, -10],
    [15, 0],
    [35, 18],
    [60, 28],
    [100, 36],
  ],
  /** 의지 → 보조 주문력(마법 피해) % */
  wilMagicPower: [
    [0, 0],
    [15, 3],
    [35, 10],
    [60, 16],
    [100, 22],
  ],
  /** 재주 → 쿨타임 감소 % */
  cdr: [
    [0, 0],
    [15, 3],
    [35, 12],
    [60, 20],
    [100, 30],
  ],
  /** 의지 → 내가 거는 디버프 지속 +% 이자 받는 디버프 지속 -% */
  debuffWil: [
    [0, 0],
    [15, 5],
    [35, 15],
    [60, 25],
    [100, 35],
  ],
  /** 재주 → 상대 방어 숙련도 감소 %p */
  guardPierce: [
    [0, 0],
    [15, 3],
    [35, 8],
    [60, 12],
    [100, 15],
  ],
};

export interface Derived {
  maxHp: number;
  /** 전투 행동 게이지 충전량 / 틱 */
  combatFill: number;
  /** 이동 게이지 충전량 / 틱 */
  moveFill: number;
  /** 물리 피해 보너스 % */
  powerPct: number;
  /** 마법 피해 보너스(주문력) % (지능 + 의지) */
  magicPowerPct: number;
  /** 쿨타임 감소 % */
  cdrPct: number;
  /** 상대 방어 숙련도 감소 %p (재주 + 장비 코스트) */
  guardPierce: number;
  /** 최대 스테미너·틱당 회복 (민첩, 10배 정수) */
  staminaMax: number;
  staminaRegen: number;
}

function fillRate(base: number, bonusPct: number): number {
  return Math.max(1, Math.floor((base * (100 + bonusPct)) / 100));
}

/** 장비 코스트가 높을수록 상대가 내 공격을 받아치기 어려워진다 (방어 숙련도 감소) */
export function deriveStats(stats: Stats, equipCost: number): Derived {
  return {
    maxHp: curve(CURVES.hpFromVit, stats.vit) + curve(CURVES.hpFromStr, stats.str),
    combatFill: fillRate(HERO_COMBAT_BASE_FILL, curve(CURVES.combatSpeed, stats.agi)),
    moveFill: fillRate(HERO_MOVE_BASE_FILL, curve(CURVES.moveSpeed, stats.det)),
    powerPct: curve(CURVES.physPower, stats.str),
    magicPowerPct: curve(CURVES.magicPower, stats.int) + curve(CURVES.wilMagicPower, stats.wil),
    cdrPct: curve(CURVES.cdr, stats.dex),
    guardPierce: curve(CURVES.guardPierce, stats.dex) + Math.floor(equipCost / 5),
    staminaMax: curve(CURVES.staminaMax, stats.agi),
    staminaRegen: curve(CURVES.staminaRegen, stats.agi),
  };
}

/** 스탯 하나가 무엇을 올리는지 (지금 값 기준, 화면 설명용) */
export const STAT_BASE = 15;

export function statEffects(key: StatKey, v: number): string[] {
  const lines = statEffectLines(key, v);
  if (v < STAT_BASE) lines.unshift(`기준(${STAT_BASE})보다 ${STAT_BASE - v} 낮다: 아래 능력치가 기준보다 떨어진다`);
  else if (v > STAT_BASE) lines.unshift(`기준(${STAT_BASE})보다 ${v - STAT_BASE} 높다`);
  return lines;
}

function statEffectLines(key: StatKey, v: number): string[] {
  const sign = (n: number): string => `${n >= 0 ? '+' : ''}${n}`;
  switch (key) {
    case 'agi':
      return [
        `전투 행동 속도 ${sign(curve(CURVES.combatSpeed, v))}% (행동 게이지가 차는 속도)`,
        `최대 스테미너 ${Math.floor(curve(CURVES.staminaMax, v) / 10)} · 초당 회복 ${((curve(CURVES.staminaRegen, v) * 10) / 10).toFixed(0)}`,
        '스테미너는 달리기(한 번에 2칸)에 쓴다 · 이벤트 확률 (보급 창고 틈)',
      ];
    case 'det':
      return [`던전 이동 속도 ${sign(curve(CURVES.moveSpeed, v))}% (이동 게이지가 차는 속도)`, '이벤트 조건 (모닥불 재 뒤지기) · 확률 (쓰러진 모험가 짐 뒤지기)'];
    case 'dex':
      return [`쿨타임 감소 ${curve(CURVES.cdr, v)}%`, `상대 방어(막기) 확률 -${curve(CURVES.guardPierce, v)}%p (장비 코스트로 더 줄어듦)`, '이벤트 조건 (성소 헌금함) · 확률 (자물쇠 따기·조심히 파내기)'];
    case 'str':
      return [`물리 피해 ${sign(curve(CURVES.physPower, v))}%`, `최대 체력 +${curve(CURVES.hpFromStr, v)}`, '이벤트 조건 (석상 들기·금고 부수기·판자 뜯기·거울 깨기)'];
    case 'int':
      return [`주문력(마법 피해) ${sign(curve(CURVES.magicPower, v))}% (마법사 지팡이·마도서·마법 스킬)`, '이벤트 조건 (봉인 문자 해독·정체 살피기) · 확률 (검은 거울 들여다보기)'];
    case 'vit':
      return [`기본 최대 체력 ${curve(CURVES.hpFromVit, v)} (힘·장비·퍽·은신처로 더 오름)`, '이벤트 확률 (이상한 샘 마시기)'];
    case 'wil':
      return [
        `보조 주문력(마법 피해) +${curve(CURVES.wilMagicPower, v)}%`,
        `내가 거는 디버프 지속 +${curve(CURVES.debuffWil, v)}% · 받는 디버프 지속 -${curve(CURVES.debuffWil, v)}%`,
        '이벤트 조건 (제단·악마 거절·묻어 주기) · 확률 (모험가 풀어 주기·문자 만지기·기도)',
      ];
  }
}

/** 스탯 분배 창: 한 줄 역할 */
export const STAT_ROLE: Record<StatKey, string> = {
  agi: '전투 행동 속도 · 스테미너',
  det: '던전 이동 속도 · 탐색 이벤트',
  dex: '쿨타임 감소 · 막기 뚫기',
  str: '물리 피해 · 최대 체력',
  int: '마법 피해 (마법 무기·주문)',
  vit: '기본 최대 체력',
  wil: '보조 마법 피해 · 디버프 지속',
};

/** 스탯 분배 창: 이 값일 때 핵심 효과 한 줄 (전후 비교용) */
export function statHeadline(key: StatKey, v: number): string {
  const sign = (n: number): string => `${n >= 0 ? '+' : ''}${n}`;
  switch (key) {
    case 'agi':
      return `행동 속도 ${sign(curve(CURVES.combatSpeed, v))}% · 스테미너 ${Math.floor(curve(CURVES.staminaMax, v) / 10)}`;
    case 'det':
      return `이동 속도 ${sign(curve(CURVES.moveSpeed, v))}%`;
    case 'dex':
      return `쿨타임 -${curve(CURVES.cdr, v)}% · 막기 -${curve(CURVES.guardPierce, v)}%p`;
    case 'str':
      return `물리 피해 ${sign(curve(CURVES.physPower, v))}% · 체력 +${curve(CURVES.hpFromStr, v)}`;
    case 'int':
      return `마법 피해 ${sign(curve(CURVES.magicPower, v))}%`;
    case 'vit':
      return `기본 체력 ${curve(CURVES.hpFromVit, v)}`;
    case 'wil':
      return `마법 +${curve(CURVES.wilMagicPower, v)}% · 디버프 ${curve(CURVES.debuffWil, v)}%`;
  }
}

export const STAT_KEYS: readonly StatKey[] = ['agi', 'det', 'dex', 'str', 'int', 'vit', 'wil'];
