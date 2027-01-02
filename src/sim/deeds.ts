// 한 판에서 한 일 세기 (v6.4 도감과 업적). 영웅마다 hero.deeds에 쌓이고, 판이 끝나면 records.ts가 저장 데이터로 옮긴다.
import { LAST_FLOOR } from './ground';
import { isActive } from './heroes';
import type { GameState, Hero } from './types';

export type DeedId =
  // 싸움
  | 'ambush' | 'perfect' | 'finish' | 'triple' | 'hurt' | 'clean' | 'bossAt'
  // 함정으로 쓰러뜨림
  | 'pit' | 'blast' | 'spike' | 'fire' | 'bump' | 'chain'
  // 던전
  | 'light' | 'dark' | 'bell' | 'lever' | 'tablet' | 'crack' | 'lock' | 'chest' | 'potion'
  // 층 목표와 판단하는 방 (v7.1)
  | 'goal' | 'goal_seals' | 'goal_captive' | 'goal_hunt' | 'goal_altar' | 'goal_beacons' | 'goal3' | 'riddle' | 'arena5' | 'greed' | 'melt' | 'undoom'
  // 보스마다의 재주
  | 'scream' | 'pillar' | 'whiff' | 'starve' | 'dirge' | 'sink' | 'askar' | 'slam'
  // 투기장 (v7.2): 이긴 검투사 수 · 다른 사람에게 이긴 수
  | 'glad' | 'dwin' | 'dpit'
  // 함께
  | 'cover' | 'revive'
  // 무기 계열로 쓰러뜨린 수
  | 'by_warrior' | 'by_barbarian' | 'by_rogue' | 'by_ranger' | 'by_mage';

const counts = (state: GameState): boolean => state.turn !== undefined && state.training !== true;
function add(h: Hero, id: DeedId, n: number): void {
  const d = (h.deeds ??= {});
  d[id] = (d[id] ?? 0) + n;
}

/** 지금 불러온 영웅이 한 일 */
export function deed(state: GameState, id: DeedId, n = 1): void {
  if (counts(state)) add(state.hero, id, n);
}

/** 서 있는 모두가 함께 한 일 (함정 · 보스 · 숨은 방) */
export function deedAll(state: GameState, id: DeedId, n = 1): void {
  if (!counts(state)) return;
  add(state.hero, id, n);
  state.squad?.forEach((p, i) => {
    if (i !== state.me && isActive(p)) add(p.hero, id, n);
  });
}

/** 보스가 나타났다: 여기서부터 다치지 않으면 「상처 없는 승리」 */
export function bossMark(state: GameState): void {
  if (!counts(state)) return;
  const mark = (h: Hero): void => void ((h.deeds ??= {}).bossAt = h.deeds.hurt ?? 0);
  mark(state.hero);
  state.squad?.forEach((p) => mark(p.hero));
}
export function bossFell(state: GameState): void {
  if (!counts(state)) return;
  // 깊은 악몽: 마지막 층의 보스를 쓰러뜨리고 탈출해야 다음 단계가 열린다 (v10.1)
  if (state.floor === LAST_FLOOR && state.run !== undefined) state.run.throne = true;
  const check = (h: Hero): void => {
    if (h.deeds?.bossAt !== undefined && (h.deeds.hurt ?? 0) === h.deeds.bossAt) add(h, 'clean', 1);
  };
  check(state.hero);
  state.squad?.forEach((p, i) => {
    if (i !== state.me && isActive(p)) check(p.hero);
  });
}
