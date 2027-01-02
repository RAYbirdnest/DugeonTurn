// 활과 근접의 균형 (v9.2): 적은 멀리서 쏘는 나를 가만히 두지 않고, 붙어 싸우는 위험에는 보상이 따른다. 투기장은 예전 그대로.
import { isRealBoss } from './boss';
import { isBlockingTile } from './constants';
import type { ClassId } from './data';
import { G_BARREL, G_PILLAR, groundAt } from './ground';
import { defOf } from './monsters';
import { mastKey } from './mastery';
import { roleOf } from './roles';
import { isLit } from './torch';
import type { GameState, Hero, Monster } from './types';
import { hasLineOfSight } from './vision';
import { monsterAt } from './world';

const cheb = (m: { x: number; y: number }, h: { x: number; y: number }): number => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y));

/** 이만큼 떨어지면 「멀리」: 달려들기 · 숨기 · 큰 방패 */
export const FAR_SHOT = 3;
/** 큰 방패에 막힌 화살 · 웅크린 적이 맞은 화살의 피해 % */
export const FAR_CUT_PCT = 50;
/** 무기 계열마다의 피해 %: 붙어 싸우면 세고, 멀리서 싸우면 약하다 */
export const MELEE_PCT: Readonly<Record<ClassId, number>> = { warrior: 112, barbarian: 90, rogue: 148, ranger: 82, mage: 92 };
/** 불빛이 닿지 않는 먼 적을 쏘면 들어가는 피해 % (v9.8) */
export const DARK_SHOT_PCT = 60;
/** 이만큼 떨어져 어두우면 제대로 겨눌 수 없다 */
const DARK_SHOT = 4;
/** 활과 마법 무기는 붙은 적에게 약하다: 받는 피해 % · 막기로 줄이는 피해에서 빠지는 만큼 (v9.8) */
export const FRAIL_PCT = 115;
export const FRAIL_GUARD = 8;
/** 맞붙은 승리: 곁의 적을 쓰러뜨리면 회복하는 체력 % */
export const CLOSE_HEAL_PCT = 2;
/** 숨은 뒤 다시 숨기까지의 턴 */
const HIDE_WAIT = 3;

const onFloor = (state: GameState): boolean => state.turn !== undefined && state.duel === undefined && state.training !== true;
export const isMelee = (h: Hero): boolean => h.classId === 'warrior' || h.classId === 'barbarian' || h.classId === 'rogue';
const isFar = (h: Hero): boolean => h.classId === 'ranger' || h.classId === 'mage';
/** 몸을 사리는 적: 다가오지 않고 멀리서 일한다 */
const isShy = (m: Monster): boolean => ['archer', 'healer', 'raiser'].includes(roleOf(m.kind) ?? '');

/** 활이나 마법 무기를 든 나를 보고 뛰어오는 근접 몬스터 */
export function rushesBow(state: GameState, m: Monster, sight: boolean): boolean {
  return sight && onFloor(state) && isFar(state.hero) && cheb(m, state.hero) >= FAR_SHOT && !isShy(m) && !isRealBoss(m);
}

/** 멀리서 쏜 화살이 맞았다: 덜 들어가는 피해 %, 막혔는지. 몸을 사리는 적은 다음 차례에 숨는다 */
export function farShot(state: GameState, m: Monster, front: boolean): { pct: number; blocked: boolean } {
  const t = state.turn;
  const h = state.hero;
  const none = { pct: 100, blocked: false };
  if (t === undefined || t.shot !== true || !onFloor(state) || cheb(m, h) < FAR_SHOT) return none;
  if (isShy(m)) {
    const ducked = m.duck !== undefined && m.duck >= t.n;
    if (t.n - (m.hid ?? -99) >= HIDE_WAIT) m.shy = true;
    return ducked ? { pct: FAR_CUT_PCT, blocked: true } : none;
  }
  return !front && wideShield(m, h) ? { pct: FAR_CUT_PCT, blocked: true } : none;
}

/** 방패병이 이쪽을 보고 있다 (정면이 아니어도 등만 아니면). 공격 준비 · 기절 · 무력화면 내린다 */
export function wideShield(m: Monster, h: { x: number; y: number }): boolean {
  if (roleOf(m.kind) !== 'shield' || m.face === undefined || m.castingCheckId !== -1 || m.stun > 0 || m.groggy > 0) return false;
  const dx = h.x - m.x;
  const dy = h.y - m.y;
  return (m.face === 'right' ? dx : m.face === 'left' ? -dx : m.face === 'down' ? dy : -dy) >= 0;
}

/** 숨을 차례다: 보이지 않는 옆 칸으로 가거나, 없으면 웅크린다. 이번 차례를 썼으면 true */
export function hideTurn(state: GameState, m: Monster, sight: boolean, step: (score: (x: number, y: number) => number) => boolean): boolean {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined || m.shy !== true) return false;
  m.shy = undefined;
  if (!sight) return false;
  m.hid = t.n;
  const name = defOf(state, m).name;
  if (step((x, y) => (hasLineOfSight(state, x, y, h.x, h.y) ? 0 : 1))) {
    state.events.push({ type: 'warn', text: `${name}이(가) 화살을 피해 벽 뒤로 숨었다` });
    return true;
  }
  m.duck = t.n + 1;
  state.events.push({ type: 'warn', text: `${name}이(가) 웅크렸다 · 다음 화살 피해 절반` });
  return true;
}

/** 활이나 마법 무기를 든 채 붙은 적에게 맞았다 */
export const isFrail = (state: GameState, m: Monster): boolean => onFloor(state) && isFar(state.hero) && cheb(m, state.hero) <= 1;

/** 불빛 없는 곳의 먼 적이라 제대로 겨눌 수 없다 (활과 마법) */
export function darkShot(state: GameState, m: Monster): boolean {
  return onFloor(state) && isFar(state.hero) && !isRealBoss(m) && !mastKey(state.hero, 'bwDark') && cheb(m, state.hero) >= DARK_SHOT + (mastKey(state.hero, 'exLamp') ? 1 : 0) && !isLit(state, m.x, m.y);
}

/** 걷어 내기: 터지는 적을 곁에서 쓰러뜨리면 날아가 떨어지는 칸 (못 날리면 제자리) */
export function tossSpot(state: GameState, m: Monster): { x: number; y: number } {
  const h = state.hero;
  const at = { x: m.x, y: m.y };
  const dx = Math.sign(m.x - h.x);
  const dy = Math.sign(m.y - h.y);
  for (let k = 0; k < 2; k++) {
    const x = at.x + dx;
    const y = at.y + dy;
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) break;
    const g = groundAt(state, x, y);
    if (g === G_BARREL || g === G_PILLAR || monsterAt(state, x, y) !== undefined) break;
    // 동료 곁에는 떨어뜨리지 않는다
    if (state.squad?.some((p, i) => i !== state.me && (p.phase === 'explore' || p.phase === 'combat') && cheb(p.hero, { x, y }) <= 1) === true) break;
    at.x = x;
    at.y = y;
  }
  return at;
}

/** 이 공격으로 곁의 적을 쓰러뜨렸다 */
export const closeKill = (state: GameState, m: Monster): boolean => onFloor(state) && isMelee(state.hero) && cheb(m, state.hero) <= 1;

/** 웅크린 것은 화살 한 번까지 */
export function endShot(state: GameState, list: readonly Monster[]): void {
  const t = state.turn;
  if (t?.shot !== true) return;
  t.shot = undefined;
  for (const m of list) if (m.duck !== undefined) m.duck = undefined;
}
