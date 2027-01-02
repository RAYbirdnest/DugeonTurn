// 깊은 악몽 (v10.1): 나이트메어 위에 쌓는 열 단계. 단계마다 규칙이 하나씩 붙고 앞 단계의 규칙은 그대로 남는다.
// 던전마다 따로 오른다. 3층 보스를 쓰러뜨리고 탈출하면 다음 단계가 열린다.
import type { DungeonTheme } from './data';
import type { GameState, RunInfo } from './types';
import { pct } from './util';

export const DEEP_MAX = 10;
export interface DeepRule {
  name: string;
  /** 창에 보이는 설명 */
  desc: string;
}
/** 단계 1부터 차례로 */
export const DEEP_RULES: readonly DeepRule[] = [
  { name: '날 선 이빨', desc: '몬스터가 특별한 공격을 더 자주 쓴다' },
  { name: '타고난 싸움꾼', desc: '모든 정예가 특성을 하나씩 가진다' },
  { name: '얕은 잠', desc: '자는 적이 거의 없고, 한 칸 더 멀리서 알아챈다' },
  { name: '마른 땅', desc: '쉴 때 차는 체력이 절반이 된다' },
  { name: '쫓는 자', desc: '2층부터 층마다 네임드 하나가 나를 찾아다닌다' },
  { name: '서두르는 안개', desc: '저주의 안개가 20% 빨리 조여 온다' },
  { name: '묽은 물약', desc: '회복 물약이 30% 덜 듣는다' },
  { name: '강자의 행렬', desc: '보통 몬스터가 사라지고 모두 정예 이상이다' },
  { name: '다시 뛰는 심장', desc: '보스가 쓰러진 뒤 한 번 다시 일어난다' },
  { name: '악몽의 밑바닥', desc: '적이 주는 피해가 한 번 더 크게 오른다' },
];

/** 이 판의 단계 (0: 깊은 악몽이 아니다) */
export const deepOf = (s: { run?: RunInfo; difficulty?: string }): number => (s.difficulty === 'nightmare' ? Math.max(0, Math.min(DEEP_MAX, s.run?.deep ?? 0)) : 0);
/** n단계의 규칙이 걸려 있다 */
export const deepRule = (s: { run?: RunInfo; difficulty?: string }, n: number): boolean => deepOf(s) >= n;

// ---- 규칙의 세기 -----------------------------------------------------------------

/** 단계마다 오르는 적의 피해 · 10단계에 더해지는 피해 %. 성과 심연은 바탕이 이미 험해 덜 오른다 (v10.3) */
const STEP_DMG: Record<DungeonTheme, number> = { dungeon: 3, castle: 2, inferno: 2 };
const LAST_DMG: Record<DungeonTheme, number> = { dungeon: 15, castle: 10, inferno: 10 };
/** 단계마다 오르는 적의 체력 % */
const STEP_HP = 2;
export function deepDmgPct(s: GameState): number {
  const t = s.dungeonTheme ?? 'dungeon';
  return 100 + deepOf(s) * STEP_DMG[t] + (deepRule(s, 10) ? LAST_DMG[t] : 0);
}
export const deepHpPct = (s: GameState): number => 100 + deepOf(s) * STEP_HP;
/** 1단계: 특별한 공격을 고를 확률 +% · 다시 쓰기까지 줄어드는 턴 */
export const DEEP_MOVE_PCT = 20;
export const DEEP_MOVE_CD = 2;
/** 3단계: 자고 있을 확률 % · 알아보는 거리 + */
export const DEEP_SLEEP_PCT = 8;
export const DEEP_SIGHT = 1;
/** 4단계: 쉴 때 회복 % */
export const DEEP_REST_PCT = 50;
/** 5단계: 이 층부터 나온다 (v10.3) · 그 층에 온 뒤 이만큼 지나면 찾아다닌다 · 몇 턴마다 내 자리를 다시 짚는다 */
export const HUNT_FLOOR = 2;
export const HUNT_FROM = 70;
export const HUNT_EVERY = 12;
/** 6단계: 안개의 시간 % */
export const DEEP_FOG_PCT = 80;
/** 7단계: 물약의 힘 % */
export const DEEP_POTION_PCT = 70;
/** 8단계: 몬스터 등급 [일반, 엘리트, 나이트메어] % */
export const DEEP_TIERS: readonly [number, number, number] = [0, 85, 15];
/** 9단계: 다시 일어난 보스의 체력 % */
export const RISE_HP_PCT = 25;

// ---- 보상 ----------------------------------------------------------------------

/** 입장비 (골드) */
export const deepFee = (base: number, deep: number): number => base + deep * 30;
/** 경험치와 임무 보상 % */
export const deepGainPct = (deep: number): number => 100 + deep * 10;
/** 좋은 등급이 나오는 보정. 1마다 매우 희귀 이상이 2%p 더 나온다 (items.ts rollRarity) */
export const deepLoot = (deep: number): number => Math.floor(deep / 2);
/** 보스가 유물을 떨어뜨릴 확률 (1000분의) */
export const deepRelic = (base: number, deep: number): number => base + Math.floor((deep * 7) / 2);
/** 단계마다 처음 성공했을 때 한 번 받는 골드 */
export const deepPrize = (deep: number): number => deep * 100;

/** 화면용: 이 단계의 보상 한 줄 */
export function deepGainText(deep: number): string {
  const loot = deepLoot(deep);
  return [`경험치 · 임무 보상 +${deepGainPct(deep) - 100}%`, loot > 0 ? `좋은 장비 +${loot * 2}%p` : '', `보스 유물 ${(deepRelic(15, deep) / 10).toFixed(1)}%`].filter((t) => t !== '').join(' · ');
}

// ---- 기록 ----------------------------------------------------------------------
// 저장하는 수: 0 아직 · 1 첫 단계가 열렸다 · n+1 n단계를 해냈다 (최대 11)

export const deepKey = (t: DungeonTheme): `deep_${DungeonTheme}` => `deep_${t}`;
/** 지금 들어갈 수 있는 가장 깊은 단계 */
export const deepOpen = (v: number | undefined): number => Math.max(0, Math.min(DEEP_MAX, v ?? 0));
/** 해낸 단계 */
export const deepDone = (v: number | undefined): number => Math.max(0, Math.min(DEEP_MAX, (v ?? 0) - 1));
/** 이번 판이 끝난 뒤의 기록 (조건을 못 채웠으면 그대로). 동료를 따라 아직 못 연 단계를 해냈으면 한 단계만 오른다 (v10.2) */
export function deepAfter(v: number | undefined, state: GameState): number {
  const now = v ?? 0;
  if (state.phase !== 'escaped' || state.difficulty !== 'nightmare' || state.run?.throne !== true) return now;
  const deep = deepOf(state);
  return deep > deepOpen(now) ? now + 1 : Math.max(now, deep + 1);
}

/** 적의 피해에 단계의 몫을 얹는다 */
export const deepHurt = (state: GameState, dmg: number): number => (deepOf(state) === 0 ? dmg : pct(dmg, deepDmgPct(state)));
