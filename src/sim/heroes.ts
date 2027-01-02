// 영웅이 하나든 둘이든 같은 규칙으로 돌리기 위한 도우미 (v6.0 파티 던전).
// 파티 판은 영웅마다 칸(PartySlot)이 있고, 한 번에 한 칸을 state에 불러와(loadSlot) 혼자 하는 규칙을 그대로 돌린다.
// 턴 상태 가운데 턴 번호 · 예고 공격 · 바닥 불 · 폭발은 모두가 함께 쓰므로 되돌려 놓을 때(saveSlot) 다른 칸에도 옮긴다.
import type { EventType, GameState, Hero, PartySlot } from './types';

export const isActive = (p: PartySlot): boolean => p.phase === 'explore' || p.phase === 'combat';
export const isDone = (p: PartySlot): boolean => p.phase === 'escaped' || p.phase === 'dead';

/** 칸 i를 state에 불러온다 (state.hero 등이 그 영웅을 가리킨다) */
export function loadSlot(state: GameState, i: number): void {
  const p = (state.squad as PartySlot[])[i];
  state.me = i;
  state.hero = p.hero;
  state.phase = p.phase;
  state.encounter = p.encounter;
  state.bag = p.bag;
  state.pocket = p.pocket;
  state.equipment = p.equipment;
  state.extract = p.extract;
  state.kills = p.kills;
  state.endReason = p.endReason;
  state.currentRoom = p.currentRoom;
  state.events = p.events;
  state.turn = p.turn;
  state.deathKept = p.deathKept;
}

/** 지금 불러온 칸에 바뀐 것을 되돌려 놓는다 */
export function saveSlot(state: GameState): void {
  const P = state.squad as PartySlot[];
  const p = P[state.me];
  p.hero = state.hero;
  p.phase = state.phase;
  p.encounter = state.encounter;
  p.bag = state.bag;
  p.pocket = state.pocket;
  p.equipment = state.equipment;
  p.extract = state.extract;
  p.kills = state.kills;
  p.endReason = state.endReason;
  p.currentRoom = state.currentRoom;
  p.events = state.events;
  p.deathKept = state.deathKept;
  const t = state.turn;
  if (t === undefined) return;
  p.turn = t;
  for (const q of P) {
    if (q === p) continue;
    q.turn.n = t.n;
    q.turn.winds = t.winds;
    q.turn.zones = t.zones;
    q.turn.bombs = t.bombs;
    q.turn.sets = t.sets;
  }
}

/** 동료에게도 들리는 소식 */
const SHARE: Partial<Record<EventType, true>> = { warn: true, groggy: true, kill: true };

/** 칸 i를 불러와 fn을 돌리고 되돌린다. 그동안 생긴 큰 소식과 타격은 다른 칸에도 전한다 */
export function asSlot(state: GameState, i: number, fn: () => void): void {
  const P = state.squad as PartySlot[];
  const back = state.me;
  saveSlot(state);
  loadSlot(state, i);
  const p = P[i];
  const e0 = p.events.length;
  const h0 = p.turn.hits.length;
  fn();
  saveSlot(state);
  P.forEach((q, j) => {
    if (j === i || q.gone) return;
    for (const ev of p.events.slice(e0)) if (SHARE[ev.type] === true) q.events.push({ type: ev.type, text: ev.text });
    for (const x of p.turn.hits.slice(h0)) if (x.ally !== true) q.turn.hits.push({ ...x, ally: true });
  });
  loadSlot(state, back);
}

/** 불러온 칸이 쓰러졌거나 떠났으면 아직 움직일 수 있는 첫 칸을 불러온다 */
export function loadLead(state: GameState): void {
  const P = state.squad;
  if (P === null) return;
  saveSlot(state);
  if (isActive(P[state.me])) return;
  const i = P.findIndex(isActive);
  if (i >= 0) loadSlot(state, i);
}

/** 움직일 수 있는 영웅마다 한 번씩 (혼자면 나 한 번) */
export function eachHero(state: GameState, fn: () => void): void {
  const P = state.squad;
  if (P === null) {
    fn();
    return;
  }
  saveSlot(state);
  for (let i = 0; i < P.length; i++) if (isActive(P[i])) asSlot(state, i, fn);
  loadLead(state);
}

/** 판이 끝났다: 움직일 수 있는 영웅이 없다 */
export function allOver(state: GameState): boolean {
  const P = state.squad;
  if (P === null) return state.phase === 'dead' || state.phase === 'escaped';
  return !P.some((p, i) => (i === state.me ? state.phase === 'explore' || state.phase === 'combat' : isActive(p)));
}

/** 서 있는 영웅들 */
export function standing(state: GameState): Hero[] {
  const P = state.squad;
  if (P === null) return [state.hero];
  const out: Hero[] = [];
  // 불러온 칸은 state 쪽이 더 새롭다
  P.forEach((p, i) => {
    if (i === state.me ? state.phase === 'explore' || state.phase === 'combat' : isActive(p)) out.push(i === state.me ? state.hero : p.hero);
  });
  return out;
}

/** 이 칸에 영웅이 서 있다 */
export const heroAt = (state: GameState, x: number, y: number): boolean => standing(state).some((h) => h.x === x && h.y === y);

/** 가장 가까운 영웅까지의 거리 (상하좌우 걸음) */
export function nearHero(state: GameState, x: number, y: number): number {
  let best = 9999;
  for (const h of standing(state)) best = Math.min(best, Math.abs(h.x - x) + Math.abs(h.y - y));
  return best;
}

/** 옆에 쓰러져 있는 동료 (방장은 칸에서, 파티원은 받은 모습에서 찾는다) */
export function downedMate(state: GameState): { i: number; name: string; revive: number } | null {
  const h = state.hero;
  const near = (x: number, y: number): boolean => Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) <= 1;
  if (state.squad !== null) {
    const i = state.squad.findIndex((p, k) => k !== state.me && p.phase === 'downed' && near(p.hero.x, p.hero.y));
    return i < 0 ? null : { i, name: state.squad[i].name, revive: state.squad[i].revive };
  }
  const m = (state.mates ?? []).find((q) => q.phase === 'downed' && !q.gone && near(q.x, q.y));
  return m === undefined ? null : { i: -1, name: m.name, revive: m.revive };
}

/** 이 칸에 선 다른 영웅의 칸 번호 (없으면 -1) */
export function mateAt(state: GameState, x: number, y: number): number {
  return state.squad?.findIndex((p, i) => i !== state.me && isActive(p) && p.hero.x === x && p.hero.y === y) ?? -1;
}

/** 파티에서 적의 체력 %: 함께 싸우는 사람이 한 명 늘 때마다 +50 (v10.2, 그 대신 방마다 적이 늘어난다), 보스는 +120 (v10.3) */
const SQUAD_HP = 50;
const SQUAD_BOSS_HP = 120;
export const squadHpPct = (state: GameState, boss = false): number => (state.squad === null ? 100 : 100 + (boss ? SQUAD_BOSS_HP : SQUAD_HP) * Math.max(0, state.squad.filter((p) => !isDone(p)).length - 1));
/** 함께 싸우는 동료의 수 (1층을 채울 때는 아직 칸이 없어 run.mates를 본다) */
export const matesOf = (state: GameState): number => (state.squad === null ? state.run?.mates ?? 0 : Math.max(0, state.squad.filter((p) => !isDone(p)).length - 1));
