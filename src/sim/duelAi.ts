// 투기장 검투사의 머리 (v7.2). 사람마다 버릇이 있어, 몇 번 지켜보면 읽을 수 있다.
// 사람과 같은 것만 본다: 자리 · 체력 · 쿨타임 · 지난 차례에 고른 것. 이번에 상대가 무엇을 골랐는지는 보지 않는다.
import { foeOf, hazardBehind, HEAT_AT, openTile, type Duel, duelPick } from './duel';
import { G_BRAZIER_LIT, G_PIT, G_SPIKE, groundAt, spikesNext } from './ground';
import { equippedClassSkill } from './combat';
import { turnSkillId } from './turn';
import { createRng, type Rng } from './rng';
import { ALL_DIRS, cheb, DIR_VEC } from './shapes';
import type { Cmd, DuelMove, PatternGrade } from './types';
import { manhattan } from './util';

export interface Habit {
  /** 되풀이하는 순서 · 그대로 따를 확률 % */
  loop: readonly ('attack' | 'skill' | 'guard' | 'kick' | 'move')[];
  keepPct: number;
  /** 상대의 지난 선택을 읽고 맞받을 확률 % */
  readPct: number;
  /** 막기 패턴 실력: 완벽 · 잘함 % */
  perfect: number;
  great: number;
}
export interface Mind {
  habit: Habit;
  step: number;
  rng: Rng;
}
export const newMind = (habit: Habit, seed: number): Mind => ({ habit, step: 0, rng: createRng(seed) });

type Want = Habit['loop'][number];
type Act = Exclude<Cmd, null>;

/** 상대가 이것을 고를 것 같으면 무엇으로 받을까 */
const ANSWER: Partial<Record<DuelMove, Want>> = { attack: 'guard', skill: 'guard', guard: 'kick', kick: 'attack' };

export function mindPick(d: Duel, mind: Mind, i: 0 | 1 = 1): void {
  const j = i === 0 ? 1 : 0;
  const st = d.st[i];
  const me = st.hero;
  const foe = foeOf(st);
  const { habit, rng } = mind;
  const roll = (p: number): boolean => rng.int(0, 99) < p;
  const close = manhattan(me.x, me.y, foe.x, foe.y) === 1;
  const hit = (c: Act): boolean => duelPick(d, i, c);
  const skill = (): boolean => {
    const acts = (['classSkill', 'weaponSkill', 'classSkill2'] as const).filter((a) => {
      const id = turnSkillId(st, a);
      return id !== undefined && (me.skillCds[id] ?? 0) <= 0 && !(a === 'classSkill2' && me.classId === 'mage') && (id !== 'advFirstAid' || me.hp * 100 < me.maxHp * 55);
    });
    for (const a of acts) if (hit({ kind: 'tact', action: a, target: 0 })) return true;
    // 마법사는 다른 주문도 넘겨 본다
    if (me.classId === 'mage' && (me.classSkills?.length ?? 0) > 1) {
      for (let k = 0; k < me.classSkills.length; k++) {
        duelPick(d, i, { kind: 'selectSpell', index: k });
        const id = equippedClassSkill(me, 0);
        if (id !== undefined && (me.skillCds[id] ?? 0) <= 0 && hit({ kind: 'tact', action: 'classSkill', target: 0 })) return true;
      }
    }
    return false;
  };
  const basic = (): boolean => hit({ kind: 'tact', action: 'basic', target: 0 });
  const go = (want: Want): boolean => {
    if (want === 'skill') return skill() || basic();
    if (want === 'attack') return basic() || skill();
    if (want === 'kick') return close && hit({ kind: 'tact', action: 'kick' });
    if (want === 'guard') return hit({ kind: 'wait' });
    return walk(true);
  };
  function spiky(x: number, y: number): boolean {
    return spikesNext(st) && groundAt(st, x, y) === G_SPIKE;
  }
  /** 상대와 나란히 섰을 때 등 뒤가 구덩이나 화로인 칸 */
  function risky(x: number, y: number): boolean {
    if (manhattan(x, y, foe.x, foe.y) !== 1) return false;
    const g = groundAt(st, x * 2 - foe.x, y * 2 - foe.y);
    return g === G_PIT || g === G_BRAZIER_LIT;
  }
  /** 다가가거나(true: 옆으로 비키기) 자리를 옮긴다 */
  function walk(aside: boolean): boolean {
    const spots = ALL_DIRS.map((dir) => ({ dir, x: me.x + DIR_VEC[dir][0], y: me.y + DIR_VEC[dir][1] })).filter((q) => openTile(st, q.x, q.y) && !(q.x === foe.x && q.y === foe.y));
    if (spots.length === 0) return false;
    const far = pathFrom(d, i, foe.x, foe.y);
    // 곧 가시가 솟을 칸과, 상대에게 밀리면 위험한 칸은 피한다
    const score = (q: { x: number; y: number }): number => far[q.y * st.width + q.x] * (aside ? -1 : 1) + (spiky(q.x, q.y) ? 6 : 0) + (roll(habit.readPct + 20) && risky(q.x, q.y) ? 2 : 0);
    const best = spots.map((q) => ({ ...q, s: score(q) })).sort((a, b) => a.s - b.s || a.dir.localeCompare(b.dir));
    const pick = roll(75) ? best[0] : rng.pick(best);
    return hit({ kind: 'move', dir: pick.dir, keep: true });
  }
  // 가시 위에 서 있고 이번에 솟는다: 비킨다
  if (spiky(me.x, me.y) && roll(70) && walk(true)) return;
  // 등 뒤가 구덩이나 화로면 걷어찬다
  if (close && hazardBehind(d, i, j) && roll(d.reel[j] ? 80 : 25 + habit.readPct) && go('kick')) return;
  // 상대가 비틀거리면 가장 센 것으로
  if (d.reel[j] && (skill() || basic())) return;
  // 닿지 않으면 다가간다. 가끔은 막으며 기다린다
  const canHit = basic();
  if (canHit) d.picks[i] = null;
  if (!canHit) {
    if (skill()) return;
    if (d.round < HEAT_AT && cheb(me.x, me.y, foe.x, foe.y) <= 2 && roll(22) && go('guard')) return;
    if (walk(false)) return;
    go('guard');
    return;
  }
  const last = d.past[j].slice(-2);
  if (roll(habit.readPct) && last.length > 0) {
    // 같은 것을 거듭하면 더 잘 읽힌다
    const guess = last[last.length - 1];
    const answer = ANSWER[guess];
    if (answer !== undefined && (last.length < 2 || last[0] === guess || roll(50)) && go(answer)) return;
  }
  const want = roll(habit.keepPct) ? habit.loop[mind.step++ % habit.loop.length] : rng.pick(['attack', 'attack', 'skill', 'guard', 'guard', 'kick', 'move'] as const);
  if (!go(want)) go('attack') || go('guard');
}

export function mindGuard(mind: Mind): PatternGrade {
  const r = mind.rng.int(0, 99);
  return r < mind.habit.perfect ? 'perfect' : r < mind.habit.perfect + mind.habit.great ? 'great' : 'good';
}

/** 상대까지의 걸음 수 (기둥을 돌아간다) */
function pathFrom(d: Duel, side: 0 | 1, x: number, y: number): Int16Array {
  const st = d.st[side];
  const f = new Int16Array(st.width * st.height).fill(999);
  let edge = [y * st.width + x];
  f[edge[0]] = 0;
  while (edge.length > 0) {
    const next: number[] = [];
    for (const i of edge) {
      for (const j of [i - 1, i + 1, i - st.width, i + st.width]) {
        if (f[j] !== 999 || !openTile(st, j % st.width, Math.floor(j / st.width))) continue;
        f[j] = f[i] + 1;
        next.push(j);
      }
    }
    edge = next;
  }
  return f;
}
