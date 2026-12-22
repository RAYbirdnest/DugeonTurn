// 턴제 던전 (v3.0): 내가 한 번 행동하면 모두가 한 번씩 행동한다. 전투 화면 없이 지도 위에서 싸운다.
// 한 턴 = TURN_TICKS 틱. 쿨타임 · 디버프 · 페이즈(붕괴) · 탈출은 예전 틱 규칙을 그대로 쓴다.
// 피해 · 치명타 · 퍽 · 전리품 계산은 combat.ts를 그대로 쓰고, 여기서는 「누가 언제 어디를 때리는지」만 정한다.
import { currentWeapon, debuffHeroTurn, equippedClassSkill, heroActionInfo, tickHeroCooldowns, tickHeroDebuffs, turnFight, turnFightEnd, turnFightStart, turnHeroAct, turnMonsterHit, turnTickMonsters } from './combat';
import { isBlockingTile, TURN_TICKS } from './constants';
import { SKILLS, type SkillId } from './data';
import { defOf } from './monsters';
import { stepPhases, updateExtraction } from './phases';
import { rngPercent } from './rng';
import type { Dir, GameState, Monster, TurnAction, TurnWind } from './types';
import { manhattan, pct } from './util';
import { hasLineOfSight, isVisible } from './vision';
import { distanceField, monsterAt, stepToward } from './world';

export const DIR_VEC: Readonly<Record<Dir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ALL_DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];
/** 예전 거리(1~3)를 칸으로: 근접 1 · 중거리 3 · 원거리 5 */
const REACH: readonly number[] = [0, 1, 3, 5];
/** 몬스터 기본 공격 피해 % · 예고 공격 피해 % */
const BASIC_DMG_PCT = 30;
const HEAVY_DMG_PCT = 42;
/** 예고 공격 재사용 대기 (예전 쿨타임의 %) */
const HEAVY_CD_PCT = 110;
/** 예고 공격을 고를 확률 % · 동시에 예고할 수 있는 수 */
const HEAVY_CHANCE = 40;
const MAX_WINDS = 2;

/** 싸움이 끝난 뒤 한 턴에 회복하는 체력 % */
const REST_PCT = 1;

/** 받침에 맞는 조사 */
function josa(word: string, yes: string, no: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 !== 0 ? yes : no);
}

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

function over(state: GameState): boolean {
  return state.phase === 'dead' || state.phase === 'escaped';
}

/** 깨어 있고 내 눈에 보이는 몬스터 */
export function awakeInSight(state: GameState, range = 7): Monster[] {
  const h = state.hero;
  return state.monsters.filter((m) => m.alive && m.active && cheb(m.x, m.y, h.x, h.y) <= range && isVisible(state, m.x, m.y));
}

/** 위험하면 길게 눌러 걷기를 멈춘다 (한 번에 한 칸) */
export function inDanger(state: GameState): boolean {
  return state.turn !== undefined && (state.turn.winds.length > 0 || awakeInSight(state).length > 0);
}

/** 근접 무기 범위: 검은 앞 3칸 · 도끼는 둘레 8칸 · 단검(그 밖)은 앞 1칸 */
export function meleeTiles(state: GameState, dir: Dir): [number, number][] {
  const h = state.hero;
  const [dx, dy] = DIR_VEC[dir];
  if (h.classId === 'barbarian') {
    const out: [number, number][] = [];
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x !== 0 || y !== 0) out.push([h.x + x, h.y + y]);
    return out;
  }
  const front: [number, number] = [h.x + dx, h.y + dy];
  if (h.classId !== 'warrior') return [front];
  return [front, [front[0] + dy, front[1] + dx], [front[0] - dy, front[1] - dx]];
}

function meleeTargets(state: GameState, dir: Dir): Monster[] {
  const h = state.hero;
  return meleeTiles(state, dir)
    .map(([x, y]) => monsterAt(state, x, y))
    .filter((m): m is Monster => m !== undefined && hasLineOfSight(state, h.x, h.y, m.x, m.y));
}

/** 보는 쪽에 적이 없으면 가장 많이 맞는 쪽으로 돌아선다 */
function aimMelee(state: GameState): Monster[] {
  const t = state.turn;
  if (t === undefined) return [];
  let best = meleeTargets(state, t.facing);
  if (best.length > 0) return best;
  for (const d of ALL_DIRS) {
    const list = meleeTargets(state, d);
    if (list.length > best.length) {
      best = list;
      t.facing = d;
    }
  }
  return best;
}

function nearestInReach(state: GameState, reach: number): Monster | null {
  const h = state.hero;
  let best: Monster | null = null;
  let bd = 99;
  for (const m of state.monsters) {
    if (!m.alive || !isVisible(state, m.x, m.y)) continue;
    const d = cheb(m.x, m.y, h.x, h.y);
    if (d <= reach && (d < bd || (d === bd && best !== null && m.hp < best.hp))) {
      best = m;
      bd = d;
    }
  }
  return best;
}

function faceTo(state: GameState, x: number, y: number): void {
  const h = state.hero;
  const t = state.turn;
  if (t === undefined || (x === h.x && y === h.y)) return;
  const dx = x - h.x;
  const dy = y - h.y;
  t.facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}

export function turnSkillId(state: GameState, action: TurnAction): SkillId | undefined {
  const h = state.hero;
  if (action === 'classSkill') return equippedClassSkill(h, 0);
  if (action === 'classSkill2') return equippedClassSkill(h, 1);
  if (action === 'weaponSkill') return currentWeapon(h).skill;
  return undefined;
}

/** 이 행동이 닿는 적들 (첫 번째가 주 대상) */
function pickTargets(state: GameState, action: TurnAction): Monster[] {
  const h = state.hero;
  const w = currentWeapon(h);
  const id = turnSkillId(state, action);
  if (action !== 'basic' && id === undefined) return [];
  const range = id === undefined ? (w.ranged || w.dmgType === 'magic' ? 3 : 1) : Math.max(1, Math.min(3, SKILLS[id].maxRange));
  if (range === 1) return aimMelee(state);
  const lead = nearestInReach(state, REACH[range]);
  if (lead === null) return [];
  faceTo(state, lead.x, lead.y);
  if (id === undefined) return [lead];
  // 원거리 스킬은 대상 바로 옆의 적에게도 번진다 (관통 · 폭발 스킬만 실제로 피해를 준다)
  return [lead, ...state.monsters.filter((m) => m.alive && m.id !== lead.id && cheb(m.x, m.y, lead.x, lead.y) <= 1 && isVisible(state, m.x, m.y))];
}

function oldDistance(state: GameState, m: Monster): number {
  const d = cheb(m.x, m.y, state.hero.x, state.hero.y);
  return d <= 1 ? 1 : d <= 3 ? 2 : 3;
}

function freeTile(state: GameState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= state.width || y >= state.height) return false;
  const i = y * state.width + x;
  return !isBlockingTile(state.tiles[i]) && state.collapsed[i] !== 1 && monsterAt(state, x, y) === undefined && !(state.hero.x === x && state.hero.y === y);
}

/** 밀치기(+) · 끌어당기기/돌진(-)을 칸으로 옮긴다 */
function shove(state: GameState, m: Monster, delta: number): void {
  const h = state.hero;
  for (let i = 0; i < Math.abs(delta) * 2; i++) {
    const sx = Math.sign(m.x - h.x);
    const sy = Math.sign(m.y - h.y);
    const horiz = Math.abs(m.x - h.x) >= Math.abs(m.y - h.y);
    const dx = horiz ? sx : 0;
    const dy = horiz ? 0 : sy;
    if (delta > 0) {
      if (!freeTile(state, m.x + dx, m.y + dy)) return;
      m.x += dx;
      m.y += dy;
    } else {
      if (manhattan(m.x, m.y, h.x, h.y) <= 1 || !freeTile(state, m.x - dx, m.y - dy)) return;
      m.x -= dx;
      m.y -= dy;
    }
  }
}

/** 공격 · 스킬. 턴을 썼으면 true */
export function heroTurnAct(state: GameState, action: TurnAction): boolean {
  const targets = pickTargets(state, action);
  if (targets.length === 0) {
    state.events.push({ type: 'info', text: action !== 'basic' && turnSkillId(state, action) === undefined ? '빈 스킬 칸이다' : '닿는 곳에 적이 없다' });
    return false;
  }
  for (const m of targets) m.regroup = 0;
  const lead = targets[0];
  const winding = new Set(state.turn?.winds.map((w) => w.monsterId));
  let acted = false;
  const t = state.turn;
  if (action === 'basic') {
    if (t !== undefined) {
      t.acted = true;
      const near = oldDistance(state, lead) === 1 && !currentWeapon(state.hero).ranged && currentWeapon(state.hero).dmgType !== 'magic';
      t.swung = (near ? meleeTiles(state, t.facing) : [[lead.x, lead.y] as [number, number]]).map(([x, y]) => y * state.width + x);
    }
    for (const m of targets) {
      if (!m.alive || over(state)) continue;
      m.active = true;
      // 단검: 힘을 모으느라 무방비인 적은 급소를 찌른다
      if (state.hero.classId === 'rogue' && winding.has(m.id)) state.hero.nextCrit = true;
      turnFight(state, m, targets.filter((x) => x !== m && x.alive), oldDistance(state, m), () => turnHeroAct(state, 'basic'));
      acted = true;
    }
    return acted;
  }
  const dist = oldDistance(state, lead);
  let note = '';
  let delta = 0;
  turnFight(state, lead, targets.slice(1), dist, (enc) => {
    const info = heroActionInfo(state, enc)[action];
    if (!info.ok) {
      note = `${info.label}: ${info.note}`;
      return;
    }
    acted = true;
    turnHeroAct(state, action);
    delta = enc.distance - dist;
  });
  if (!acted) {
    state.events.push({ type: 'info', text: note });
    return false;
  }
  if (t !== undefined) {
    t.acted = true;
    t.swung = targets.map((m) => m.y * state.width + m.x);
  }
  for (const m of targets) m.active = true;
  if (lead.alive && delta !== 0 && !over(state)) shove(state, lead, delta);
  return true;
}

// ---- 몬스터 차례 -------------------------------------------------------------

function windTiles(state: GameState, m: Monster, check: string, reach: number): number[] {
  const h = state.hero;
  const dx = h.x - m.x;
  const dy = h.y - m.y;
  const horiz = Math.abs(dx) >= Math.abs(dy);
  const fx = horiz ? Math.sign(dx) : 0;
  const fy = horiz ? 0 : Math.sign(dy);
  const pts: [number, number][] = [];
  if (reach === 1) {
    if (check === 'swipe') {
      // 휩쓸기: 몬스터 둘레 8칸
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x !== 0 || y !== 0) pts.push([m.x + x, m.y + y]);
    } else if (check === 'multi') {
      // 연속 공격: 앞으로 3칸
      for (let i = 1; i <= 3; i++) pts.push([m.x + fx * i, m.y + fy * i]);
    } else {
      // 내려찍기: 앞 3칸 폭 × 2칸 깊이
      for (let i = 1; i <= 2; i++) for (let k = -1; k <= 1; k++) pts.push([m.x + fx * i + fy * k, m.y + fy * i + fx * k]);
    }
  } else if (check === 'swipe' || check === 'multi') {
    // 원거리: 나를 향한 직선
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 1; i <= reach; i++) pts.push([m.x + Math.round((dx * i) / n), m.y + Math.round((dy * i) / n)]);
  } else {
    // 원거리: 내가 선 자리 둘레 3×3
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) pts.push([h.x + x, h.y + y]);
  }
  const out: number[] = [];
  for (const [x, y] of pts) {
    if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
    const i = y * state.width + x;
    if (isBlockingTile(state.tiles[i]) || (x === m.x && y === m.y) || !hasLineOfSight(state, m.x, m.y, x, y)) continue;
    if (!out.includes(i)) out.push(i);
  }
  return out;
}

function resolveWind(state: GameState, w: TurnWind): void {
  const m = state.monsters[w.monsterId];
  if (m === undefined || !m.alive || m.groggy > 0 || m.stun > 0) return;
  const h = state.hero;
  if (!w.tiles.includes(h.y * state.width + h.x)) {
    state.events.push({ type: 'info', text: `${defOf(state, m).name}: ${josa(w.name, '이', '가')} 빗나갔다` });
    return;
  }
  const hit = turnMonsterHit(state, m, pct(w.damage, HEAVY_DMG_PCT), w.name);
  if (hit && w.debuff !== undefined && !over(state)) debuffHeroTurn(state, w.debuff);
}

function monsterTurn(state: GameState, m: Monster, field: () => Int16Array): void {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return;
  if (m.noticed !== true) {
    m.noticed = true;
    return;
  }
  const def = defOf(state, m);
  const slowed = (m.debuffs ?? []).some((d) => d.kind === 'slow' && d.ticks > 0);
  if (slowed && t.n % 2 === 0) return;
  const d = cheb(m.x, m.y, h.x, h.y);
  const near = manhattan(m.x, m.y, h.x, h.y) === 1;
  const sight = d <= 7 && hasLineOfSight(state, m.x, m.y, h.x, h.y);
  if (sight) {
    for (let i = 0; i < def.skills.length; i++) {
      const s = def.skills[i];
      const reach = REACH[Math.max(1, Math.min(3, s.maxRange))];
      if (m.skillCds[i] > 0 || d > reach || (reach === 1 && !near && s.check !== 'swipe')) continue;
      if ((s.check !== 'swap' && t.winds.length >= MAX_WINDS) || rngPercent(state) >= HEAVY_CHANCE) continue;
      m.skillCds[i] = Math.max(TURN_TICKS * 3, pct(s.cd, HEAVY_CD_PCT));
      if (s.check === 'swap') {
        // 재빠른 공격: 예고 없이 바로
        if (turnMonsterHit(state, m, pct(s.damage, BASIC_DMG_PCT), s.name) && s.debuff !== undefined && !over(state)) debuffHeroTurn(state, s.debuff);
        return;
      }
      const tiles = windTiles(state, m, s.check, reach);
      if (tiles.length === 0) continue;
      t.winds.push({ monsterId: m.id, tiles, name: s.name, damage: s.damage, debuff: s.debuff });
      m.castingCheckId = 1;
      state.events.push({ type: 'warn', text: `${josa(def.name, '이', '가')} ${josa(s.name, '을', '를')} 준비한다` });
      return;
    }
    const aligned = m.x === h.x || m.y === h.y;
    if (near || (def.maxRange >= 2 && aligned && d <= REACH[Math.min(3, def.maxRange)])) {
      turnMonsterHit(state, m, pct(def.atk, BASIC_DMG_PCT), `${def.name} 공격`);
      return;
    }
  }
  // 이동 속도: 내 이동 속도와 견준다 (느린 몬스터는 가끔 쉬고, 빠른 몬스터는 가끔 두 칸)
  m.moveGauge = Math.min(2000, m.moveGauge + Math.floor((def.moveFill * 1000) / Math.max(120, h.derived.moveFill)));
  while (m.moveGauge >= 1000 && !over(state)) {
    m.moveGauge -= 1000;
    if (manhattan(m.x, m.y, h.x, h.y) <= 1) break;
    stepToward(state, m, field());
  }
}

/** 세상 한 턴: 시간이 흐르고, 예고된 공격이 떨어지고, 몬스터가 움직인다 */
export function worldTurn(state: GameState, hazard: () => void): void {
  const t = state.turn;
  if (t === undefined) return;
  t.n++;
  for (let i = 0; i < TURN_TICKS; i++) {
    state.tick++;
    tickHeroCooldowns(state.hero);
    tickHeroDebuffs(state);
    if (over(state)) return;
    stepPhases(state);
    if (over(state)) return;
    turnTickMonsters(state);
    if (over(state)) return;
    if (state.tick % 20 === 0) hazard();
    if (over(state)) return;
    updateExtraction(state);
    if (over(state)) return;
  }
  const winds = t.winds;
  t.winds = [];
  const busy = new Set<number>();
  for (const w of winds) {
    busy.add(w.monsterId);
    if (state.monsters[w.monsterId]?.alive === true) t.struck.push(...w.tiles);
    if (state.monsters[w.monsterId] !== undefined) state.monsters[w.monsterId].castingCheckId = -1;
    resolveWind(state, w);
    if (over(state)) return;
  }
  let cache: Int16Array | null = null;
  const field = (): Int16Array => (cache ??= distanceField(state));
  const h = state.hero;
  const order = state.monsters.filter((m) => m.alive && m.active && !busy.has(m.id)).sort((a, b) => manhattan(a.x, a.y, h.x, h.y) - manhattan(b.x, b.y, h.x, h.y) || a.id - b.id);
  for (const m of order) {
    if (!m.alive) continue;
    if (m.regroup > 0) {
      // 연막 등으로 나를 놓쳤다: 길어야 8턴
      m.regroup = Math.max(0, Math.min(m.regroup, TURN_TICKS * 8) - TURN_TICKS);
      continue;
    }
    if (m.stun > 0) {
      m.stun = Math.max(0, m.stun - TURN_TICKS);
      continue;
    }
    if (m.groggy > 0) continue;
    monsterTurn(state, m, field);
    if (over(state)) return;
  }
  // 싸움 시작·끝: 전투 동안만 쌓이는 것(각인 · 보호막 등)을 관리한다
  const foes = awakeInSight(state);
  if (foes.length > 0) {
    t.calm = 0;
    if (!t.fighting) {
      t.fighting = true;
      turnFightStart(state, foes[0]);
    }
  } else if (t.fighting && ++t.calm >= 8) {
    t.fighting = false;
    turnFightEnd(state);
  }
  // 주변이 조용하면 조금씩 회복한다 (대신 시간이 흐른다)
  if (!t.fighting && foes.length === 0 && (h.debuffs ?? []).length === 0 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + Math.max(1, pct(h.maxHp, REST_PCT)));
}
