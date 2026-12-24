// v5.0 새 보스의 턴제 기믹. 이졸데는 빛과 어둠, 아스카르는 화약통으로 싸운다.
import { bossPattern } from './turn';
import { defOf } from './monsters';
import { G_BARREL, G_NONE, groundAt, groundBlocked, solidAt } from './ground';
import { lightBarrel } from './terrain';
import { isLit, torchesOf, torchOut } from './torch';
import { rngPercent } from './rng';
import { createMonster } from './dungeon';
import { toughen } from './floors';
import type { GameState, Monster } from './types';
import { pct } from './util';
import { hasLineOfSight } from './vision';
import { monsterAt } from './world';

/** 이졸데가 어둠 속에 있다 (모든 횃불이 꺼진 판에서는 늘 실체로 본다) */
export function isoldeInDark(state: GameState, m: Monster): boolean {
  return state.turn !== undefined && state.run?.mutator !== 'dark' && !isLit(state, m.x, m.y);
}

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

function empty(state: GameState, x: number, y: number): boolean {
  return !solidAt(state, x, y) && !groundBlocked(state, y * state.width + x) && monsterAt(state, x, y) === undefined && !(state.hero.x === x && state.hero.y === y);
}

/** 나에게서 lo~hi칸 떨어진 빈칸 (보이는 곳) */
function spotNear(state: GameState, lo: number, hi: number, clear = false): { x: number; y: number } | null {
  const h = state.hero;
  const list: { x: number; y: number }[] = [];
  for (let y = h.y - hi; y <= h.y + hi; y++) {
    for (let x = h.x - hi; x <= h.x + hi; x++) {
      const d = cheb(x, y, h.x, h.y);
      if (d < lo || d > hi || !empty(state, x, y) || !hasLineOfSight(state, h.x, h.y, x, y)) continue;
      if (clear && (groundAt(state, x, y) !== G_NONE || state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((s) => s.x === x && s.y === y) || state.exits.some((e) => e.x === x && e.y === y))) continue;
      list.push({ x, y });
    }
  }
  return list.length === 0 ? null : list[Math.floor((rngPercent(state) * list.length) / 100)];
}

/** 보스 차례. 특별한 행동을 했으면 true */
export function newBossTurn(state: GameState, m: Monster): boolean {
  const t = state.turn;
  const b = m.boss;
  if (t === undefined || b === undefined || cheb(m.x, m.y, state.hero.x, state.hero.y) > 8) return false;
  const atk = defOf(state, m).atk;
  b.step = (b.step ?? 0) + 1;
  if (b.phase === 1 && m.hp * 2 <= m.maxHp) {
    b.phase = 2;
    b.step = 99;
  }
  if (m.kind === 'duchessIsolde') {
    // 체력이 4분의 1 깎일 때마다 촛불을 끄고 자리를 옮긴다
    const gone = 4 - Math.ceil((m.hp * 4) / m.maxHp);
    if (gone > (b.blinks ?? 0)) {
      b.blinks = gone;
      const near = torchesOf(state)
        .map((q, k) => ({ k, d: cheb(q.fx, q.fy, m.x, m.y) }))
        .filter((q) => q.d <= 6 && !torchOut(state, q.k))
        .sort((x, y) => x.d - y.d)
        .slice(0, 2);
      for (const q of near) (state.doused ??= []).push(q.k);
      const p = spotNear(state, 3, 5);
      if (p !== null) {
        m.x = p.x;
        m.y = p.y;
      }
      state.events.push({ type: 'warn', text: `이졸데가 촛불을 끄고 사라졌다 다시 나타났다! ${near.length > 0 ? `횃불 ${near.length}개가 꺼졌다` : ''}` });
      if (gone === 2) {
        const s = spotNear(state, 2, 4);
        if (s !== null) {
          const g = createMonster(state.monsters.length, 'candleMaid', s.x, s.y, m.roomId, 'normal');
          g.active = g.noticed = g.bossSummon = true;
          toughen(state, g);
          state.monsters.push(g);
          state.events.push({ type: 'warn', text: '촛불 시녀가 주인을 부축하러 나타났다' });
        }
      }
      return true;
    }
    if (b.phase === 2 && (b.step ?? 0) >= 9) {
      b.step = 0;
      bossPattern(state, m, '통곡의 물결', 'bloodWave', pct(atk, 205));
      state.events.push({ type: 'warn', text: '이졸데: 통곡의 물결! 물결 사이의 빈 고리로 움직이세요' });
      return true;
    }
    return false;
  }
  if (m.kind === 'warlordAskar') {
    if (b.phase === 2 && (b.step ?? 0) >= 11) {
      b.step = 0;
      bossPattern(state, m, '화염 진군', 'hellEruption', pct(atk, 210));
      state.events.push({ type: 'warn', text: '아스카르: 화염 진군! 바닥이 번갈아 터진다. 매 턴 한 칸씩 움직이세요' });
      return true;
    }
    if ((b.step ?? 0) % 5 === 2) {
      const p = spotNear(state, 1, 2, true);
      if (p === null || state.ground === undefined) return false;
      const i = p.y * state.width + p.x;
      state.ground[i] = G_BARREL;
      lightBarrel(state, i, 1);
      state.events.push({ type: 'warn', text: '아스카르가 불붙은 화약통을 던졌다! 걷어차서 되돌려 주세요' });
      return true;
    }
  }
  return false;
}

/** 폭발에 휘말린 아스카르는 크게 휘청인다 */
export function askarBlasted(state: GameState, m: Monster): void {
  if (m.kind !== 'warlordAskar' || !m.alive || m.boss === undefined) return;
  m.boss.vulnTicks = 40;
  m.stun = Math.max(m.stun, 10);
  m.castingCheckId = -1;
  state.events.push({ type: 'groggy', text: '아스카르가 제 화약에 당했다! 4턴 동안 피해 +45%' });
}
