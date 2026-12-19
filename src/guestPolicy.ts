// 게스트(비로그인) 균형형 제한 정책 및 Google 로그인 유도 문구 (v0.70 개편 5/6).
// · 게스트도 일반 던전(지하미궁)의 핵심 손맛은 온전히 체험하되,
//   레벨 5 · 창고 30칸 · 은신처 Lv 1 · 고급 던전/골드 공방에서 자연스럽게 Google 로그인을 유도한다.
// · 로그인 즉시 기존 게스트 진행도(장비·골드·레벨·창고)가 계정에 그대로 합쳐지며 모든 제한이 해금된다.
import type { CrateTier } from './goldSinks';
import { FACILITY_MAX, stashMaxOf, type HideoutState } from './hideout';
import type { Difficulty, DungeonTheme } from './sim/data';
import { xpToNext } from './sim/perks';

/** 게스트 직업 레벨 상한 (Lv 5 도달 시 로그인으로 Lv 30 해제) */
export const GUEST_MAX_LEVEL = 5;

/** 게스트 창고 최대 칸 수 (로그인 시 기본 100칸 · 대형 금고 최대 150칸) */
export const GUEST_STASH_CAP = 30;

/** 게스트 은신처 시설 레벨 상한 (로그인 시 Lv 5 해제) */
export const GUEST_FACILITY_MAX = 1;

/** 게스트 대장간 정련 강화 상한 (+2까지 허용 · +3 및 특성 각인은 로그인 전용) */
export const GUEST_ENHANCE_MAX = 2;

/** GUEST_MAX_LEVEL에 도달하기 위한 누적 경험치 */
export function guestMaxXp(): number {
  let sum = 0;
  for (let lv = 1; lv < GUEST_MAX_LEVEL; lv++) sum += xpToNext(lv);
  return sum;
}

/**
 * 게스트 경험치 상한 적용 (기존에 이미 Lv 5 이상을 달성한 기록은 절대 깎지 않는다).
 * signedIn=true이면 제한 없이 전액 지급.
 */
export function capGuestXpGain(curXp: number, gained: number, signedIn: boolean): { gained: number; capped: boolean } {
  const g = Math.max(0, Math.floor(gained));
  if (signedIn) return { gained: g, capped: false };
  const cap = guestMaxXp();
  if (curXp >= cap) return { gained: 0, capped: true };
  if (curXp + g >= cap) return { gained: cap - curXp, capped: true };
  return { gained: g, capped: false };
}

/** 현재 로그인 상태에 따른 유효 창고 최대 칸 수 */
export function effectiveStashMax(hideout: HideoutState, signedIn: boolean): number {
  return signedIn ? stashMaxOf(hideout) : GUEST_STASH_CAP;
}

/** 현재 로그인 상태에 따른 유효 은신처 시설 최대 레벨 */
export function effectiveFacilityMax(signedIn: boolean): number {
  return signedIn ? FACILITY_MAX : GUEST_FACILITY_MAX;
}

/** 게스트가 입장 가능한 던전 테마인지 (지하미궁만 허용 · 저주받은 성·불타는 심연은 로그인 전용) */
export function guestAllowsTheme(theme: DungeonTheme): boolean {
  return theme === 'dungeon';
}

/** 게스트가 입장 가능한 던전 난이도인지 (일반만 허용 · 나이트메어는 로그인 전용) */
export function guestAllowsDifficulty(diff: Difficulty): boolean {
  return diff === 'normal';
}

/** 게스트가 개봉 가능한 암시장 보급 상자인지 (일반 보급 상자만 체험 허용) */
export function guestAllowsCrateTier(tier: CrateTier): boolean {
  return tier === 'supply';
}

export const GUEST_HOME_BANNER =
  '[주의] 게스트 기록은 브라우저 삭제 시 소실 · Google 로그인 시 장비·골드 영구 저장 + 창고 100칸·나이트메어·Lv 30 해금';

export const GUEST_END_BANNER =
  '[주의] 게스트 기록은 브라우저 삭제 시 사라집니다 · Google 로그인하면 지금 장비·골드가 그대로 영구 백업됩니다';

export const GUEST_BENEFITS_LINES: readonly string[] = [
  '• 지금 키운 장비·골드·레벨 기록이 Google 계정에 그대로 영구 저장됩니다',
  `• 창고 ${GUEST_STASH_CAP}칸 → 100칸(최대 150칸) · 직업 레벨 Lv ${GUEST_MAX_LEVEL} → Lv 30 · 은신처 Lv ${GUEST_FACILITY_MAX} → Lv ${FACILITY_MAX} 해금`,
  '• 나이트메어 던전 · 저주받은 성 · 불타는 심연 · 대장간 정련(+3·특성 각인) · 상인 서비스 · 경매장·파티 즉시 해금',
];
