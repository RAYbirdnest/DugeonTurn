import type { Rarity } from './types';

// 시뮬레이션 상수. 모든 시간 단위는 "틱"이며 1틱 = TICK_MS 밀리초다.
// sim 폴더는 DOM, Math.random, Date, Math.exp/pow를 쓰지 않는다 (서버 검증용으로 그대로 재사용하기 위해).

export const TICK_MS = 100;

/** 던전 크기 (탐험하는 맛이 나도록 크게). 방은 최소 신장 트리로 잇고 순환 길을 몇 개 더한다 */
export const MAP_W = 96;
export const MAP_H = 64;
export const ROOM_TARGET = 22;
/** 순환 경로용으로 더 잇는 방 쌍 수 */
export const EXTRA_LINKS = 5;

export const TILE_WALL = 0;
export const TILE_FLOOR = 1;
export const TILE_PORTAL = 2;
/** 잠긴 방의 문: 열쇠로 열기 전까지 벽처럼 막고 시야도 가린다 */
export const TILE_DOOR = 3;

/** 금 간 벽 (v5.0): 부수면 숨은 방이 나온다 */
export const TILE_CRACK = 4;

/** 지나갈 수 없는 타일 (벽·잠긴 문·금 간 벽) */
export function isBlockingTile(t: number): boolean {
  return t === TILE_WALL || t === TILE_DOOR || t === TILE_CRACK;
}

/** 광원 반경(타일) */
export const LIGHT_RADIUS = 6;
/**
 * 보이는 몬스터가 이 거리(맨해튼) 안에 들어오면 조우.
 * 2026-12-13 QA: 지금은 근접 직업뿐이라 바로 옆 칸(1)까지 와야 전투가 걸린다 (예전 3). 원거리 직업을 다시 넣을 때 다시 정한다
 */
export const ENCOUNTER_RANGE = 1;
/** 원거리 무기 장착 시 탐험 조우 거리(타일): 시야가 통하는 3칸 이내에서 원거리 조우 */
export const RANGED_ENCOUNTER_RANGE = 3;
/** 원거리 공통 거리별 피해 배율(%) [거리 1 근접, 거리 2 중거리(최적), 거리 3 원거리] */
export const RANGED_DIST_DMG_PCT: readonly [number, number, number] = [80, 100, 90];
/** 레인저 조준 원 정밀 사격 배율(%) · 버튼/Q 빠른 속사 배율(%) */
export const RANGER_AIM_MIN_PCT = 85;
export const RANGER_AIM_MID_PCT = 110;
export const RANGER_AIM_MAX_PCT = 135;
export const RANGER_QUICK_SHOT_PCT = 88;
/** 마법사 마법진 룬 시전 배율(%) · 2탭/단축키 빠른 시전 배율(%) */
export const MAGE_CAST_MIN_PCT = 70;
export const MAGE_CAST_MID_PCT = 100;
export const MAGE_CAST_MAX_PCT = 135;
export const MAGE_QUICK_CAST_PCT = 85;
/** 전투 시작 시 후위로 합류하는 거리 */
export const FOLLOWER_RANGE = 4;
/** 전투 중 맵에서 다가온 몬스터가 증원으로 합류하는 거리 */
export const REINFORCE_RANGE = 2;

/** 행동 게이지 최대치. 틱마다 충전량(fill)만큼 차고, 가득 차면 행동한다. */
export const GAUGE_MAX = 1000;
/** 턴제 던전(v3.0): 한 턴에 흐르는 틱 */
export const TURN_TICKS = 10;
/** 턴제: 페이즈 길이 배율 (한 턴이 1초 분량이라 늘려 준다) % */
export const TURN_PHASE_PCT = 200;
/** 민첩 보너스 0%일 때 전투 행동 게이지 충전량 (2.5초마다 행동) */
export const HERO_COMBAT_BASE_FILL = 40;
/** 탐지력 보너스 0%일 때 이동 게이지 충전량 (평균 0.45초마다 한 칸. 남은 게이지는 다음 칸으로 넘어간다) */
export const HERO_MOVE_BASE_FILL = 222;

/** 달리기: 켜 두면 한 번에 2칸 이동하고, 그때마다 스테미너를 쓴다 (스테미너는 10배 정수로 다룬다) */
export const SPRINT_COST = 100;
/** 스테미너가 이만큼 차야 다시 달릴 수 있다 (바닥나면 잠깐 숨을 고른다) */
export const SPRINT_RESUME = 300;

/** 전투 거리: 1 근접 · 2 중거리 · 3 원거리 */
export const MAX_DISTANCE = 3;

/** 판정 결과를 기다리는 여유 (충돌 시점 이후 0.4초) */
export const CHECK_GRACE_TICKS = 4;
/** 대응 창 사이 최소 간격 */
export const CHECK_GAP_TICKS = 20;
/** 동시에 쌓일 수 있는 대응 창 수 */
export const CHECK_QUEUE_MAX = 3;
/** 연속 터치의 박자 간격 */
export const MULTI_BEAT_GAP_TICKS = 4;
/** 후위 지원 공격의 시전 시간 */
export const SUPPORT_CAST_TICKS = 10;
/** 후위의 행동 게이지 충전 비율(%) — QA 5차: 후방 몬스터 공격 빈도는 그대로 유지 */
export const FOLLOWER_FILL_PCT = 50;
/** 선두 몬스터 공격·패턴 빈도 배율(%) [확정, 2026-12-13 QA 5차: 1.3배] */
export const LEADER_PATTERN_FREQ_PCT = 130;
/** QA 8차(전투 가독성 A안): 스킬체크 종료 후 게이지 충전을 잠시 멈추는 짧은 여운(0.4초) */
export const CHECK_AFTER_PAUSE_TICKS = 4;
/** QA 8차(전투 가독성 A안): 내 행동 게이지 100% 도달 시 스킬 선택 중 적 게이지 충전 비율(%) */
export const HERO_READY_ENEMY_SLOW_PCT = 30;
/** 플레이어 행동 게이지 100% 도달 후 공격 패턴 수행 중 적 방어 패턴 발동을 보류하는 최대 유예 (2.8초) */
export const HERO_ATTACK_HOLD_TICKS = 28;
/** 플레이어 공격 직후 적 방어 패턴이 바로 겹치지 않게 두는 짧은 전환 호흡 (0.6초) */
export const HERO_ACT_PAUSE_TICKS = 6;

/**
 * 판정 등급별 받는 피해 감소(%) [확정, 2026-12-13 QA]: Perfect 피해 0 · Great 70 · Good 40 · Bad 20 · Miss 0.
 * 스왑 대응은 Miss만 아니면 피해 0 (SWAP_SUCCESS_PCT).
 */
export const REDUCTION_PCT = { perfect: 100, great: 70, good: 40, bad: 20, miss: 0 } as const;
/** 스왑 대응을 Miss 없이 해내면 받는 피해 감소(%) */
export const SWAP_SUCCESS_PCT = 100;
/** 후위 몬스터가 영웅에게 주는 피해 (%) [확정, 2026-12-13 QA: 50% 감소] */
export const FOLLOWER_DMG_PCT = 50;

export const GROGGY_TICKS = 30;
export const GROGGY_CRIT_PCT = 150;
/** 그로기 피니시 공통 기본값 (예외 직업 대체용) */
export const GROGGY_SLASH_POWER_PCT = 70;
export const GROGGY_SLASH_MIN_HITS = 2;
export const GROGGY_SLASH_MAX_HITS = 6;
export const GROGGY_SLASH_TICKS_PER_HIT = 8;
/** 그로기 직업별 피니시 수치 [확정, 2026-12-13 QA 6차] — 그로기 시간에 비례해 약점수·타격수·피해 결정 */
/** 도적: 약점 찌르기 (기본 3초 5개, 3~7개 · 외곽 60% ~ 정중앙 125% + 그로기 시간 보너스) */
export const GROGGY_ROGUE_MIN_SPOTS = 3;
export const GROGGY_ROGUE_MAX_SPOTS = 7;
export const GROGGY_ROGUE_BASE_PCT = 60;
export const GROGGY_ROGUE_CENTER_BONUS_PCT = 65;
/** 전사: 승리의 일격 (기본 3초 1회, 4.8초+ 2회 · 차징 0~100%로 140%~340% + 그로기 시간 비례 추가 피해) */
export const GROGGY_WARRIOR_BASE_PCT = 140;
export const GROGGY_WARRIOR_CHARGE_BONUS_PCT = 200;
/** 바바리안: 두개골 분쇄 (QA 7차 너프: 기본 3초 2타, 1~3타 · 수직 내려찍기 타당 45%~65% + 그로기 시간 보너스) */
export const GROGGY_BARB_MIN_HITS = 1;
export const GROGGY_BARB_MAX_HITS = 3;
export const GROGGY_BARB_BASE_PCT = 45;
export const GROGGY_BARB_FORCE_BONUS_PCT = 20;
/** 레인저: 심장 관통 (기본 3초 1발, 4.4초+ 2발 · 수축 저격 링 정확도 0~100%로 155%~320% + 그로기 시간 보너스) */
export const GROGGY_RANGER_BASE_PCT = 155;
export const GROGGY_RANGER_BULLSEYE_BONUS_PCT = 165;
/** 마법사: 비전 붕괴 (기본 3초 1회, 4.4초+ 2회 · 오망성 룬 정확도 0~100%로 160%~335% + 그로기 시간 보너스) */
export const GROGGY_MAGE_BASE_PCT = 160;
export const GROGGY_MAGE_RUNE_BONUS_PCT = 175;

export const SWAP_CD_TICKS = 20;
export const ITEM_CD_TICKS = 10;
export const RETREAT_CD_TICKS = 50;
export const BACKSTEP_CD_TICKS = 65;
/** 공격 패턴 중/직전 긴급 물러나기 회피 시 다음 물러나기 쿨타임 배율(%) — 근접 1.5배 · 원거리 1.6배 (QA 4 너프) */
export const BACKSTEP_PENALTY_MELEE_PCT = 150;
export const BACKSTEP_PENALTY_RANGED_PCT = 160;
/** 긴급 물러나기 회피 시 보스 패턴 회피 확률(%) (일반·엘리트·네임드는 100%) */
export const BACKSTEP_BOSS_EVADE_PCT = 50;
/** 공격 패턴 직전 선제 물러나기 시 다음 패턴 자동 회피 유효 시간(틱, 0.8초) */
export const BACKSTEP_PRE_EVADE_TICKS = 8;
/** 후퇴 성공 시 몬스터가 멈춰 있는 시간 */
export const RETREAT_STUN_TICKS = 15;
/** 후퇴 성공 후 조우가 일어나지 않는 시간 */
export const RETREAT_IMMUNE_TICKS = 25;
/** 후퇴로 떼어 낸 상대는 이 시간 동안 재정비: 쫓아오지 않고 다시 싸울 수 없다 (20초) */
export const REGROUP_TICKS = 200;

// ---- 페이즈와 저주의 안개 (자기장) --------------------------------------------

/** 페이즈 길이(틱): 4분 30초 · 4분 · 3분 15초 · 2분 30초 (한 판 최대 14분 15초). 4페이즈가 끝나면 저주의 안개가 던전을 완전히 삼킨다 */
export const PHASE_TICKS: readonly number[] = [2700, 2400, 1950, 1500];
/**
 * 페이즈별 탈출구가 열리는 시점 (페이즈 길이의 %, -1이면 열리지 않음).
 * 1페이즈는 탐험 시간이라 탈출구가 없고, 2페이즈 초반(30%, 판 시작 5분 42초)에 첫 탈출구가 열린다.
 */
export const EXIT_OPEN_PCT: readonly number[] = [-1, 30, 0, 0];
/** 페이즈별 탈출구 수 [최소, 최대] */
export const EXIT_COUNT: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 1],
  [1, 2],
  [2, 3],
];
/** 파티 판: 탈출구가 열릴 때마다 이만큼 더 [최소, 최대] */
export const PARTY_EXTRA_EXITS: readonly [number, number] = [1, 2];
/** 고정 탈출구 수 [최소, 최대]: 판 시작부터 숨은 자리에 있다 */
export const FIXED_EXITS: readonly [number, number] = [0, 2];
/** 고정 탈출구가 열리는 페이즈 (0부터, 1 = 2페이즈) */
export const FIXED_EXIT_PHASE = 1;
/** 탈출구는 열리는 순간 플레이어에게서 이만큼(맨해튼) 이상 떨어진 방에 생긴다 */
export const EXIT_MIN_DISTANCE = 20;
/** 안개 축소 완료 경고 시점 (페이즈 종료 30초 전) */
export const COLLAPSE_WARN_TICKS = 300;
/** 각 페이즈에서 안개가 줄어들기 시작하는 시점 (페이즈 길이의 %) */
export const FOG_SHRINK_START_PCT = 55;
/** 페이즈 종료 시 안전 구역 반경 (초기 전체 반경 대비 %, 마지막 페이즈는 0) */
export const FOG_RADIUS_PCT: readonly number[] = [66, 40, 18, 0];
/** 저주의 안개 바깥에 서 있으면 1초마다 최대 체력의 % 피해 (페이즈별) */
export const FOG_DAMAGE_INTERVAL = 10;
export const FOG_DAMAGE_PCT: readonly number[] = [3, 4, 5, 7];

/** 탈출 충전 시간 (10초) */
export const EXTRACT_TICKS = 100;
/** 탈출을 시작하면 이 거리 안의 몬스터가 소리를 듣고 깨어난다 */
export const EXTRACT_NOISE_RADIUS = 12;
/** 지도의 탈출구 표시: 실제 위치를 포함하는 반경 6칸 원, 중심은 최대 3칸 어긋남 */
export const EXIT_HINT_RADIUS = 6;
export const EXIT_HINT_JITTER = 3;

// ---- 파밍 ------------------------------------------------------------------

/** 가방 없이 기본 6×5칸. 아이템마다 차지하는 칸이 다르다 (무게 시스템은 없음) */
export const BAG_COLS = 6;
export const BAG_ROWS = 5;
/** 장비 가방 칸에 낀 가방의 등급별 크기 [가로, 세로]: 35 ~ 72칸. 가방은 능력치를 올리지 않는다 */
export const BAG_DIMS: Readonly<Record<Rarity, readonly [number, number]>> = {
  plain: [7, 5],
  common: [8, 5],
  uncommon: [9, 5],
  rare: [10, 5],
  legendary: [10, 6],
  unique: [11, 6],
  named: [11, 6],
  artifact: [12, 6],
};
/** 행운 스탯 최대치 (모든 캐릭터 기본 0 · 최대 500 → 고등급 드랍률 최대 +5%) */
export const LUCK_MAX = 500;
/** 안전 주머니 3칸. 죽어도 남는다. 보물(잡템)·반지·목걸이만 넣을 수 있다 */
export const POCKET_COLS = 3;
export const POCKET_ROWS = 1;
/** 인게임 골드 주머니 최대 파밍 한도 */
export const GOLD_POUCH_MAX = 500;
/** 상자 하나에 든 아이템 수 */
export const CHEST_ITEM_MIN = 2;
export const CHEST_ITEM_MAX = 4;
/** 방마다 상자가 있을 확률 */
export const CHEST_ROOM_PCT = 70;
/** 상자에서 회복 물약이 함께 나올 확률 */
export const CHEST_POTION_PCT = 25;
/** 일반 몬스터가 장비를 떨어뜨릴 확률 */
export const MONSTER_DROP_PCT = 40;

// ---- 던전 난이도 · 몬스터 등급 -----------------------------------------------------

/** 판마다 미믹일 확률 (보물상자마다, %) */
export const MIMIC_PCT = 7;
/** 던전 난이도별 몬스터 등급 확률 [일반, 엘리트, 나이트메어] (%) */
export const TIER_WEIGHTS: Readonly<Record<'normal' | 'nightmare', readonly [number, number, number]>> = {
  // 2026-12-13 QA 5차: 던전 난이도 전체 상향 (예전 일반 90·10·0, 나이트메어 35·50·15)
  normal: [82, 18, 0],
  nightmare: [25, 52, 23],
};
/** 네임드가 한 판에 나올 확률 (%). 모든 난이도에서 낮은 확률로 1마리 (v0.66 소폭 상향) */
export const NAMED_PCT: Readonly<Record<'normal' | 'nightmare', number>> = { normal: 10, nightmare: 28 };
/** 잠긴 방 수 */
export const LOCKED_ROOMS: Readonly<Record<'normal' | 'nightmare', number>> = { normal: 1, nightmare: 2 };
/** 이벤트 장소 수 (v0.57: 이벤트 22종 확장 반영) */
export const SITE_COUNT: Readonly<Record<'normal' | 'nightmare', number>> = { normal: 6, nightmare: 7 };

// ---- 성장 ------------------------------------------------------------------

/** 모험가 최고 레벨 (v1.5: 20 → 30) */
export const MAX_LEVEL = 30;
/** 퍽이 열리는 레벨 (직업마다 10개, 순서대로) */
export const PERK_LEVELS: readonly number[] = [1, 2, 3, 5, 7, 9, 11, 13, 16, 19];
/** 퍽 칸이 열리는 레벨 (최대 4칸) */
export const PERK_SLOT_LEVELS: readonly number[] = [1, 4, 8, 12];
/** 판 종료 기본 경험치 배율 (%) — 탈출 경험치 너프 반영 */
export const RUN_XP_SCALE_PCT = 70;
/** 탈출하면 이번 판 경험치에 더 주는 % */
export const ESCAPE_XP_BONUS_PCT = 5;
/** 사망하면 이번 판 경험치의 이만큼만 받는다 (%) */
export const DEATH_XP_PCT = 45;

/** 판금 패널티 [확정, 2026-12-13 QA]: 판금 부위 하나마다 민첩 -1, 행동 속도 -3% (다섯 부위면 민첩 -5, 행동 속도 -15%) */
export const PLATE_AGI_PENALTY = 1;
export const PLATE_SPEED_PENALTY_PCT = 3;
