// 자리싸움 (v7.8): 큰 몬스터의 큰 기술에 맞으면 밀려난다. 벽 · 화로 · 구덩이 · 폭발통으로 밀리면 더 다친다. 막으면 버틴다.
// 어디로 밀리는지 미리 보여 주는 계산(pushPath)과 실제로 미는 일(shoveHero)이 같은 규칙을 쓴다.
import { debuffHeroTurn, hurtHero } from './combat';
import { isBlockingTile, TILE_CRACK, TURN_TICKS } from './constants';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_NONE, G_PILLAR, G_PIT, groundAt } from './ground';
import { heroAt } from './heroes';
import { isRealBoss } from './boss';
import { defOf } from './monsters';
import { SHOVERS } from './roles';
import { breakWall, kickFar, lightBarrel, pushable, pushMonster } from './terrain';
import type { GameState, Monster, TurnWind } from './types';
import { pct } from './util';
import { revealAround } from './vision';
import { monsterAt } from './world';

export type PushEnd = 'pit' | 'fire' | 'brazier' | 'wall' | 'crack' | 'barrel' | 'foe' | 'mate' | 'pillar';
export interface PushPath {
  /** 지나가는 빈 칸들 */
  tiles: number[];
  /** 무엇에 부딪혀 멈추나 (끝까지 빈 칸이면 없음) */
  end?: PushEnd;
  /** 부딪히는 칸 */
  at: number;
}

/** 부딪히면 더 아픈 것들과 그 이름 */
const END_NAME: Readonly<Record<PushEnd, string>> = { pit: '구덩이', fire: '화로', brazier: '화로', wall: '벽', crack: '벽', barrel: '폭발통', foe: '적', mate: '동료', pillar: '기둥' };
/** 「○○ 밀려난다 · ○○ 차기」에 붙이는 말 */
export const PUSH_TO: Readonly<Record<PushEnd, string>> = { pit: '구덩이로', fire: '화로로', brazier: '화로로', wall: '벽으로', crack: '벽으로', barrel: '폭발통에', foe: '적에게', mate: '동료 쪽으로', pillar: '기둥에' };
/** 영웅이 부딪혔을 때 잃는 최대 체력 % */
const HURT: Readonly<Record<PushEnd, number>> = { pit: 12, fire: 7, brazier: 4, wall: 4, crack: 4, barrel: 3, foe: 3, mate: 0, pillar: 4 };

/** (x,y)에서 (dx,dy) 쪽으로 n칸 밀면 어떻게 되나 */
export function pushPath(state: GameState, x: number, y: number, dx: number, dy: number, n: number): PushPath {
  const W = state.width;
  const tiles: number[] = [];
  let at = y * W + x;
  for (let k = 0; k < n; k++) {
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= W || y >= state.height) return { tiles, end: 'wall', at };
    at = y * W + x;
    if (isBlockingTile(state.tiles[at])) return { tiles, end: state.tiles[at] === TILE_CRACK ? 'crack' : 'wall', at };
    const g = groundAt(state, x, y);
    if (g === G_PIT) return { tiles, end: 'pit', at };
    if (g === G_BARREL) return { tiles, end: 'barrel', at };
    if (g === G_BRAZIER_LIT) return { tiles, end: 'fire', at };
    if (g === G_BRAZIER) return { tiles, end: 'brazier', at };
    if (monsterAt(state, x, y) !== undefined) return { tiles, end: 'foe', at };
    if (g === G_PILLAR) return { tiles, end: 'pillar', at };
    if (heroAt(state, x, y)) return { tiles, end: 'mate', at };
    tiles.push(at);
  }
  return { tiles, at };
}

/** 이 예고 공격에 맞으면 몇 칸 밀려나나 (0이면 밀지 않는다) */
export function shoveOf(w: TurnWind): number {
  if (w.pull === true || w.more === true || w.ult === true) return 0;
  if (w.shove !== undefined) return w.shove;
  if (w.bossTag !== undefined) return 0;
  if (w.charge === true) return 2;
  return 0;
}

/** 몬스터가 나를 미는 쪽 */
function awayFrom(state: GameState, m: Monster): [number, number] {
  const dx = state.hero.x - m.x;
  const dy = state.hero.y - m.y;
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}

/** 이 자리에서 그대로 맞으면 어디로 밀리나 (화면의 미리 보기) */
export function shovePath(state: GameState, w: TurnWind): PushPath | null {
  const m = state.monsters[w.monsterId];
  const h = state.hero;
  if (m === undefined || w.delay > 0 || !w.tiles.includes(h.y * state.width + h.x)) return null;
  const n = shoveOf(w);
  if (n === 0) return null;
  const [dx, dy] = awayFrom(state, m);
  return dx === 0 && dy === 0 ? null : pushPath(state, h.x, h.y, dx, dy, n);
}

/** 내 등 뒤가 위험하다 (큰 몬스터가 이때 큰 기술을 더 자주 쓴다) */
export function hazardBehindHero(state: GameState, m: Monster): boolean {
  if (!SHOVERS.has(m.kind)) return false;
  const [dx, dy] = awayFrom(state, m);
  return BAD.has(pushPath(state, state.hero.x, state.hero.y, dx, dy, 1).end);
}
const BAD: ReadonlySet<PushEnd | undefined> = new Set<PushEnd | undefined>(['pit', 'fire', 'barrel']);

/** 나를 위험한 곳으로 밀 수 있는 자리로 돌아온다. 옮겨 왔으면 true (이번 턴은 그것으로 끝) */
export function flankShove(state: GameState, m: Monster, free: (x: number, y: number) => boolean): boolean {
  const h = state.hero;
  if (!SHOVERS.has(m.kind) || isRealBoss(m) || state.training === true || far(m.x, m.y, h.x, h.y) > 2 || hazardBehindHero(state, m)) return false;
  // 두 턴에 한 번만 생각한다 (계속 맴돌지 않게)
  if (((state.turn?.n ?? 0) + m.id) % 2 !== 0) return false;
  for (const [dx, dy] of STEPS) {
    if (!BAD.has(pushPath(state, h.x, h.y, dx, dy, 1).end)) continue;
    const x = h.x - dx;
    const y = h.y - dy;
    // 한 걸음(대각선 포함)에 닿는 자리만
    if (far(m.x, m.y, x, y) !== 1 || !free(x, y)) continue;
    m.x = x;
    m.y = y;
    state.events.push({ type: 'warn', text: `${defOf(state, m).name}이(가) 나를 ${END_NAME[pushPath(state, h.x, h.y, dx, dy, 1).end ?? 'wall']} 쪽으로 몰아세운다` });
    return true;
  }
  return false;
}
const far = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const STEPS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** 영웅을 n칸 민다 */
export function shoveHero(state: GameState, m: Monster, n: number): void {
  const h = state.hero;
  const [dx, dy] = awayFrom(state, m);
  if (n <= 0 || (dx === 0 && dy === 0)) return;
  const P = pushPath(state, h.x, h.y, dx, dy, n);
  const last = P.tiles[P.tiles.length - 1];
  if (last !== undefined) {
    h.x = last % state.width;
    h.y = Math.floor(last / state.width);
    revealAround(state);
  }
  const who = defOf(state, m).name;
  if (P.end === undefined || P.end === 'mate') {
    if (last !== undefined) state.events.push({ type: 'warn', text: `${who}에게 ${P.tiles.length}칸 밀려났다` });
    return;
  }
  const dmg = Math.max(1, pct(h.maxHp, HURT[P.end]));
  const x = P.at % state.width;
  const y = Math.floor(P.at / state.width);
  const text: Record<Exclude<PushEnd, 'mate'>, string> = {
    pit: '구덩이로 밀려 가장자리를 붙잡고 기어올랐다',
    fire: '불붙은 화로에 부딪혀 불이 옮겨붙었다',
    brazier: '화로에 부딪혔다',
    wall: '벽에 부딪혔다',
    crack: '금 간 벽에 부딪혔다',
    barrel: '폭발통에 부딪혔다',
    foe: '다른 적과 부딪혔다',
    pillar: '기둥에 부딪혔다',
  };
  state.events.push({ type: 'monsterHit', text: `${text[P.end]} · 피해 ${dmg}` });
  hurtHero(state, dmg, P.end === 'pit' ? '구덩이로 밀려 떨어졌다' : `${who}에게 밀려 부딪혀 쓰러졌다`);
  if (h.hp <= 0) return;
  if (P.end === 'fire') debuffHeroTurn(state, { kind: 'burn', ticks: TURN_TICKS * 3, power: 3 });
  // 폭발통은 바로 터지지 않는다: 한 턴 안에 벗어나면 된다
  else if (P.end === 'barrel') lightBarrel(state, P.at, 1);
  else if (P.end === 'crack') breakWall(state, x, y);
  else if (P.end === 'pillar' && state.ground !== undefined) state.ground[P.at] = G_NONE;
  else if (P.end === 'foe') {
    const o = monsterAt(state, x, y);
    // 부딪힌 적도 한 칸 밀린다
    if (o !== undefined && !isRealBoss(o)) pushMonster(state, o, dx, dy);
  }
}

/** 지금 걷어차면 바로 앞의 적이 어디에 부딪히나 (차기 단추의 표시) */
export function kickPath(state: GameState): { foe: Monster; path: PushPath } | null {
  const t = state.turn;
  if (t === undefined) return null;
  const dx = t.facing === 'left' ? -1 : t.facing === 'right' ? 1 : 0;
  const dy = t.facing === 'up' ? -1 : t.facing === 'down' ? 1 : 0;
  const foe = monsterAt(state, state.hero.x + dx, state.hero.y + dy);
  if (foe === undefined || !pushable(foe)) return null;
  return { foe, path: pushPath(state, foe.x, foe.y, dx, dy, kickFar(foe, state.hero)) };
}
