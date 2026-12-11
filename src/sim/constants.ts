// 시뮬레이션 상수. 모든 시간 단위는 "틱"이며 1틱 = TICK_MS 밀리초다.
// sim 폴더는 DOM, Math.random, Date, Math.exp/pow를 쓰지 않는다 (서버 검증용으로 그대로 재사용하기 위해).

export const TICK_MS = 100;

export const MAP_W = 48;
export const MAP_H = 32;
export const ROOM_TARGET = 7;

export const TILE_WALL = 0;
export const TILE_FLOOR = 1;
export const TILE_PORTAL = 2;

/** 광원 반경(타일) */
export const LIGHT_RADIUS = 6;
/** 보이는 몬스터가 이 거리(맨해튼) 안에 들어오면 조우 */
export const ENCOUNTER_RANGE = 3;
/** 전투 시작 시 후위로 합류하는 거리 */
export const FOLLOWER_RANGE = 4;
/** 전투 중 맵에서 다가온 몬스터가 증원으로 합류하는 거리 */
export const REINFORCE_RANGE = 2;

/** 행동 게이지 최대치. 틱마다 충전량(fill)만큼 차고, 가득 차면 행동한다. */
export const GAUGE_MAX = 1000;
/** 민첩 보너스 0%일 때 전투 행동 게이지 충전량 (2.5초마다 행동) */
export const HERO_COMBAT_BASE_FILL = 40;
/** 탐지력 보너스 0%일 때 이동 게이지 충전량 (0.8초마다 한 칸) */
export const HERO_MOVE_BASE_FILL = 125;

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
/** 후위의 행동 게이지 충전 비율(%) */
export const FOLLOWER_FILL_PCT = 50;

/** 판정 등급별 피해 경감(%) */
export const REDUCTION_PCT = { perfect: 70, good: 35, miss: 0 } as const;

export const GROGGY_TICKS = 30;
export const GROGGY_CRIT_PCT = 150;

export const SWAP_CD_TICKS = 20;
export const ITEM_CD_TICKS = 10;
export const RETREAT_CD_TICKS = 50;
export const BACKSTEP_CD_TICKS = 40;
/** 후퇴 성공 시 몬스터가 멈춰 있는 시간 */
export const RETREAT_STUN_TICKS = 15;
/** 후퇴 성공 후 조우가 일어나지 않는 시간 */
export const RETREAT_IMMUNE_TICKS = 25;
