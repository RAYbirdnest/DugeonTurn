// 새 몬스터의 행동 (v7.0): 되살리기 · 땅속 이동 · 반격 자세 · 치고 빠지기 · 분열 · 종말 세기. turn.ts와 combat.ts가 부른다.
import { deed } from './deeds';
import { isBlockingTile, TURN_TICKS } from './constants';
import { createMonster } from './dungeon';
import { toughen } from './floors';
import { heroAt } from './heroes';
import { defOf } from './monsters';
import { roleOf } from './roles';
import { josa } from './josa';
import { aimAt, freeTile, maxWinds, stepBest, strike } from './turn';
import type { GameState, Monster, TurnWind } from './types';
import { manhattan, pct } from './util';
import { hasLineOfSight } from './vision';

/** 땅속에 있을 때 · 반격 자세일 때 받는 피해 % */
export const UNDER_PCT = 30;
export const STANCE_PCT = 20;
/** 종말을 끊는 데 필요한 피해 (최대 체력 %) */
const DOOM_BREAK_PCT = 25;
const DOOM_COUNT = 4;
const DOOM_REACH = 5;

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const warn = (state: GameState, text: string): void => void state.events.push({ type: 'warn', text });

export const isUnder = (m: Monster): boolean => m.under === true && m.castingCheckId !== -1 && m.stun <= 0 && m.groggy <= 0;
export const inStance = (m: Monster): boolean => m.stance === true && m.stun <= 0 && m.groggy <= 0;

/** 쓰러진 자리에 같은 종류를 약하게 다시 세운다 (경험치 · 전리품 없음) */
function echo(state: GameState, from: Monster, x: number, y: number, hpPct: number): void {
  const m = createMonster(state.monsters.length, from.kind, x, y, from.roomId, 'normal', false);
  toughen(state, m);
  m.maxHp = Math.max(1, pct(m.maxHp, hpPct));
  m.hp = m.maxHp;
  m.echo = true;
  m.active = m.noticed = true;
  m.stun = TURN_TICKS;
  state.monsters.push(m);
}

/** 분열: 쓰러지면 작은 둘로 갈라진다 (갈라진 것은 다시 갈라지지 않는다) */
export function splitOnDeath(state: GameState, m: Monster): void {
  if (m.echo === true || roleOf(m.kind) !== 'split') return;
  let n = 0;
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (n >= 2 || !freeTile(state, m.x + dx, m.y + dy)) continue;
    echo(state, m, m.x + dx, m.y + dy, 30);
    n++;
  }
  if (n > 0) warn(state, `${josa(defOf(state, m).name, '이', '가')} 둘로 갈라졌다!`);
}

/** 종말을 세는 동안 충분히 때리면 끊긴다 */
export function breakDoom(state: GameState, m: Monster, dmg: number): void {
  if ((m.doom ?? 0) <= 0) return;
  m.doomHit = (m.doomHit ?? 0) + dmg;
  if (m.doomHit * 100 < m.maxHp * DOOM_BREAK_PCT || m.hp <= 0) return;
  m.doom = undefined;
  m.roleCd = 5;
  deed(state, 'undoom');
  m.stun = Math.max(m.stun, TURN_TICKS);
  state.events.push({ type: 'groggy', text: `종소리가 끊겼다! ${josa(defOf(state, m).name, '이', '가')} 휘청인다` });
}

/** 새 역할의 행동을 했으면 true (이번 턴 끝) */
export function trickTurn(state: GameState, m: Monster, d: number, sight: boolean): boolean {
  const h = state.hero;
  const t = state.turn;
  const role = roleOf(m.kind);
  if (t === undefined) return false;
  const name = defOf(state, m).name;
  const ready = (m.roleCd ?? 0) <= 0;
  m.under = undefined;

  if (role === 'raiser') {
    if (m.raise !== undefined) {
      const body = state.monsters[m.raise];
      m.raise = undefined;
      m.roleCd = 4;
      if (body !== undefined && !body.alive && freeTile(state, body.x, body.y)) {
        body.risen = true;
        echo(state, body, body.x, body.y, 45);
        warn(state, `${josa(defOf(state, body).name, '이', '가')} 다시 일어섰다!`);
      }
      return true;
    }
    if (!ready) return false;
    const body = state.monsters.find((o) => !o.alive && o.risen !== true && o.echo !== true && o.bossSummon !== true && o.hp <= 0 && defOf(state, o).boss !== true && defOf(state, o).named === undefined && o.kind !== 'mimic' && o.kind !== m.kind && cheb(o.x, o.y, m.x, m.y) <= 6 && freeTile(state, o.x, o.y) && hasLineOfSight(state, m.x, m.y, o.x, o.y));
    if (body === undefined) return false;
    m.raise = body.id;
    warn(state, `${josa(name, '이', '가')} ${josa(defOf(state, body).name, '을', '를')} 다시 부르고 있다. 다음 턴에 일어선다`);
    return true;
  }

  if (role === 'burrow') {
    if (!ready || d < 2 || d > 6 || t.winds.length >= maxWinds(state)) return false;
    const tiles: number[] = [];
    // 벌레가 오는 쪽의 옆으로 세 칸: 앞이나 뒤로 한 걸음이면 피한다
    const wide = Math.abs(h.x - m.x) >= Math.abs(h.y - m.y);
    for (const [dx, dy] of wide ? [[0, 0], [0, 1], [0, -1]] : [[0, 0], [1, 0], [-1, 0]]) {
      const x = h.x + dx;
      const y = h.y + dy;
      if (x >= 0 && y >= 0 && x < state.width && y < state.height && !isBlockingTile(state.tiles[y * state.width + x])) tiles.push(y * state.width + x);
    }
    m.under = true;
    m.roleCd = 5;
    m.castingCheckId = 1;
    t.winds.push({ monsterId: m.id, tiles, name: '땅속에서 솟구치기', damage: pct(defOf(state, m).atk, 320), check: 'parry', delay: 0, aimed: true, burst: true, ...aimAt(state) });
    warn(state, `${josa(name, '이', '가')} 땅속으로 파고들었다! 붉은 칸을 벗어나세요`);
    return true;
  }

  if (role === 'riposte') {
    if (m.stance === true) {
      m.stance = undefined;
      if (m.provoked === true) {
        m.provoked = undefined;
        if (manhattan(m.x, m.y, h.x, h.y) <= 2) {
          strike(state, m, pct(defOf(state, m).atk, 60), '되받아치기');
          return true;
        }
      }
      return false;
    }
    if (!ready || !sight || d > 2) return false;
    m.stance = true;
    m.provoked = undefined;
    m.roleCd = 4;
    warn(state, `${josa(name, '이', '가')} 반격 자세를 잡았다. 이번 턴에는 때리지 마세요`);
    return true;
  }

  if (role === 'flit') {
    const away = (): boolean => {
      const now = manhattan(m.x, m.y, h.x, h.y);
      return stepBest(state, m, (x, y) => (manhattan(x, y, h.x, h.y) > now ? 1 + ((x * 7 + y * 3 + t.n) % 3) : 0));
    };
    if (!ready) {
      if (d <= 2) away();
      return true;
    }
    if (!sight || manhattan(m.x, m.y, h.x, h.y) !== 1) return false;
    m.roleCd = 2;
    strike(state, m, pct(defOf(state, m).atk, 62), '스치는 송곳니');
    if (m.alive && away()) away();
    return true;
  }

  if (role === 'doom') {
    if ((m.doom ?? 0) > 0) {
      m.doom = (m.doom ?? 1) - 1;
      if (m.doom > 0) {
        warn(state, `종말까지 ${m.doom}턴. ${josa(name, '을', '를')} 세게 때려 끊거나 벽 뒤로 숨으세요`);
        return true;
      }
      m.doom = undefined;
      m.roleCd = 7;
      const tiles: number[] = [];
      for (let y = Math.max(0, m.y - DOOM_REACH); y <= Math.min(state.height - 1, m.y + DOOM_REACH); y++) {
        for (let x = Math.max(0, m.x - DOOM_REACH); x <= Math.min(state.width - 1, m.x + DOOM_REACH); x++) {
          const i = y * state.width + x;
          if (!isBlockingTile(state.tiles[i]) && (x !== m.x || y !== m.y) && hasLineOfSight(state, m.x, m.y, x, y)) tiles.push(i);
        }
      }
      m.castingCheckId = 1;
      t.winds.push({ monsterId: m.id, tiles, name: '종말의 종소리', damage: pct(defOf(state, m).atk, 850), check: 'parry', delay: 0, aimed: tiles.includes(h.y * state.width + h.x), ...aimAt(state) });
      warn(state, '마지막 종이 울린다! 벽 뒤로 숨거나 막으세요');
      return true;
    }
    if (!ready || !sight || d > 6) return false;
    m.doom = DOOM_COUNT;
    m.doomHit = 0;
    warn(state, `${josa(name, '이', '가')} 종말을 세기 시작했다! ${DOOM_COUNT}턴 뒤 방 전체가 울린다`);
    return true;
  }
  return false;
}

/** 땅속에서 솟구친다: 빗나가면 휘청인다 */
export function burstOut(state: GameState, m: Monster, w: TurnWind): void {
  m.under = undefined;
  if (m.stun > 0 || m.groggy > 0) return;
  const W = state.width;
  const hit = w.tiles.some((i) => heroAt(state, i % W, Math.floor(i / W)));
  const at = w.tiles.find((i) => freeTile(state, i % W, Math.floor(i / W)));
  if (at !== undefined) {
    m.x = at % W;
    m.y = Math.floor(at / W);
  }
  if (hit) return;
  m.stun = TURN_TICKS * 2;
  state.events.push({ type: 'groggy', text: `${josa(defOf(state, m).name, '이', '가')} 빈 땅을 뚫고 나와 휘청인다!` });
}
