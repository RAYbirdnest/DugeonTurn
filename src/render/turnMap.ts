// 턴제 던전 화면 (v3.0): 칸 사이를 미끄러지는 움직임 · 예고 칸 · 피해 숫자 · 행동 버튼 · 전투 기록
import { currentWeapon, equippedClassSkill } from '../sim/combat';
import { TURN_TICKS } from '../sim/constants';
import { SKILLS, type SkillId } from '../sim/data';
import { defOf } from '../sim/monsters';
import { DIR_VEC } from '../sim/turn';
import type { GameState, Monster, TurnAction } from '../sim/types';
import { spawnFx, type FxName } from './fxSprites';
import { type Rect, type TurnButtons, UI } from './layout';
import { drawSkillIcon } from './skillIcons';
import { button, fit, roundRect, T, txt } from './theme';

const MOVE_MS = 130;
const LUNGE_MS = 170;
const HIT_MS = 850;
const LOG_MS = 5200;

interface Slide {
  x0: number;
  y0: number;
  x: number;
  y: number;
  at: number;
}
interface FloatHit {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  at: number;
  lane: number;
}

let owner: GameState | null = null;
let slides = new Map<number, Slide>();
let lunges = new Map<number, { dx: number; dy: number; at: number }>();
let floats: FloatHit[] = [];
let flashes: { tiles: number[]; at: number; color: string }[] = [];
let logs: { text: string; color: string; at: number }[] = [];
let cam = { x: 0, y: 0, ts: 32 };

/** 영웅은 -1번 */
const HERO = -1;

function own(state: GameState): void {
  if (owner === state) return;
  owner = state;
  slides = new Map();
  lunges = new Map();
  floats = [];
  flashes = [];
  logs = [];
}

function slidePos(id: number, x: number, y: number, now: number): { x: number; y: number } {
  const s = slides.get(id);
  if (s === undefined) {
    slides.set(id, { x0: x, y0: y, x, y, at: 0 });
    return { x, y };
  }
  if (s.x !== x || s.y !== y) {
    const far = Math.abs(s.x - x) + Math.abs(s.y - y) > 4;
    const k = Math.min(1, (now - s.at) / MOVE_MS);
    s.x0 = far ? x : s.x0 + (s.x - s.x0) * k;
    s.y0 = far ? y : s.y0 + (s.y - s.y0) * k;
    s.x = x;
    s.y = y;
    s.at = now;
  }
  const k = Math.min(1, (now - s.at) / MOVE_MS);
  return { x: s.x0 + (s.x - s.x0) * k, y: s.y0 + (s.y - s.y0) * k };
}

function lungeOf(id: number, now: number): { x: number; y: number } {
  const l = lunges.get(id);
  if (l === undefined) return { x: 0, y: 0 };
  const k = (now - l.at) / LUNGE_MS;
  if (k >= 1) {
    lunges.delete(id);
    return { x: 0, y: 0 };
  }
  const a = k < 0 ? 0 : Math.sin(Math.PI * k) * 0.34;
  return { x: l.dx * a, y: l.dy * a };
}

/** 카메라가 따라갈 영웅 자리 (칸 단위 · 소수) */
export function heroVisual(state: GameState, now: number): { x: number; y: number } {
  if (state.turn === undefined) return { x: state.hero.x, y: state.hero.y };
  own(state);
  return slidePos(HERO, state.hero.x, state.hero.y, now);
}

export function heroLunge(state: GameState, now: number): { x: number; y: number } {
  return state.turn === undefined ? { x: 0, y: 0 } : lungeOf(HERO, now);
}

export function monsterVisual(state: GameState, m: Monster, now: number): { x: number; y: number } {
  if (state.turn === undefined) return { x: m.x, y: m.y };
  own(state);
  const p = slidePos(m.id, m.x, m.y, now);
  const l = lungeOf(m.id, now);
  return { x: p.x + l.x, y: p.y + l.y };
}

export function setTurnCamera(x: number, y: number, ts: number): void {
  cam = { x, y, ts };
}

function screenOf(x: number, y: number): { x: number; y: number } {
  return { x: x * cam.ts - cam.x + cam.ts / 2, y: y * cam.ts - cam.y + cam.ts / 2 };
}

const SWING_FX: Record<string, FxName> = { warrior: 'fx_sword_qi', barbarian: 'fx_skull_crush', rogue: 'fx_trail_dagger', ranger: 'fx_arrow_pierce', mage: 'fx_trail_magic' };
const LOG_COLOR: Partial<Record<string, string>> = { heroHit: '#f2e6c8', monsterHit: '#ff9a86', warn: '#ffd24a', kill: '#8fd06a', perk: '#c9a8ff', item: '#8fe0b0', groggy: '#ffd24a', checkResolved: '#8fe8ff' };

/** 한 턴이 끝난 뒤: 숫자 · 몸짓 · 기록을 띄운다. 내가 피해를 입었으면 true */
export function noteTurn(state: GameState, now: number): boolean {
  const t = state.turn;
  if (t === undefined) return false;
  own(state);
  const h = state.hero;
  let hurt = false;
  const lanes = new Map<string, number>();
  for (const hit of t.hits) {
    const key = `${hit.x},${hit.y},${hit.hero}`;
    const lane = lanes.get(key) ?? 0;
    lanes.set(key, lane + 1);
    const p = screenOf(hit.x, hit.y);
    if (hit.hero) {
      hurt = true;
      floats.push({ x: hit.x, y: hit.y, text: `-${hit.amount}`, color: '#ff7a66', size: 17, at: now + 130 + lane * 70, lane });
      spawnFx('fx_hit_phys', p.x, p.y, cam.ts * 1.4, { delayMs: 130, durMs: 320 });
      const by = hit.by !== undefined ? state.monsters[hit.by] : undefined;
      if (by !== undefined) lunges.set(by.id, { dx: Math.sign(h.x - by.x), dy: Math.sign(h.y - by.y), at: now + 80 });
      continue;
    }
    floats.push({ x: hit.x, y: hit.y, text: hit.crit ? `${hit.amount}!` : `${hit.amount}`, color: hit.crit ? '#ffd24a' : hit.blocked ? '#b0a283' : '#ffffff', size: hit.crit ? 21 : 16, at: now + lane * 70, lane });
    spawnFx(hit.blocked ? 'fx_block' : lane === 0 ? (SWING_FX[h.classId] ?? 'fx_hit_phys') : 'fx_hit_phys', p.x, p.y, cam.ts * (hit.crit ? 2.1 : 1.7), { durMs: 320, delayMs: lane * 70 });
  }
  if (t.acted) {
    const [dx, dy] = DIR_VEC[t.facing];
    lunges.set(HERO, { dx, dy, at: now });
  }
  if (t.swung.length > 0) flashes.push({ tiles: t.swung, at: now, color: '255,226,150' });
  if (t.struck.length > 0) flashes.push({ tiles: t.struck, at: now + 90, color: '255,90,60' });
  for (const ev of state.events) {
    const color = LOG_COLOR[ev.type];
    if (color === undefined && ev.type !== 'info') continue;
    if (logs[0]?.text === ev.text && now - logs[0].at < 400) continue;
    logs.unshift({ text: ev.text, color: color ?? T.textSub, at: now });
  }
  if (logs.length > 8) logs.length = 8;
  return hurt;
}

function tileRect(state: GameState, i: number): { x: number; y: number } {
  return { x: (i % state.width) * cam.ts - cam.x, y: Math.floor(i / state.width) * cam.ts - cam.y };
}

/** 몬스터 아래에 깔리는 것: 곧 맞을 칸(빨강) · 방금 때린 칸 */
export function drawTurnTiles(ctx: CanvasRenderingContext2D, state: GameState, now: number): void {
  const t = state.turn;
  if (t === undefined) return;
  const ts = cam.ts;
  const hereI = state.hero.y * state.width + state.hero.x;
  const done = new Set<number>();
  ctx.save();
  const pulse = 0.3 + 0.12 * Math.sin(now / 130);
  // 바닥에 남은 균열 · 용암
  for (const z of t.zones) {
    for (const i of z.tiles) {
      const p = tileRect(state, i);
      ctx.fillStyle = z.lava ? `rgba(255,120,30,${0.28 + 0.1 * Math.sin(now / 200 + i)})` : 'rgba(150,110,70,0.42)';
      ctx.fillRect(p.x + 1, p.y + 1, ts - 2, ts - 2);
      txt(ctx, `${z.left}`, p.x + ts / 2, p.y + ts / 2 + 1, 10, 'rgba(255,230,190,0.75)', { align: 'center', baseline: 'middle' });
    }
  }
  // 한 턴 뒤에 떨어질 칸은 노란 테두리로 미리 보인다
  for (const w of t.winds) {
    if (w.delay !== 1) continue;
    ctx.strokeStyle = 'rgba(255,214,90,0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    for (const i of w.tiles) {
      const p = tileRect(state, i);
      ctx.strokeRect(p.x + 4.5, p.y + 4.5, ts - 9, ts - 9);
    }
    ctx.setLineDash([]);
  }
  for (const w of t.winds) {
    if (w.delay > 0) continue;
    for (const i of w.tiles) {
      if (done.has(i)) continue;
      done.add(i);
      const p = tileRect(state, i);
      ctx.fillStyle = `rgba(255,56,36,${i === hereI ? pulse + 0.2 : pulse})`;
      ctx.fillRect(p.x + 1, p.y + 1, ts - 2, ts - 2);
      ctx.strokeStyle = 'rgba(255,150,110,0.9)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x + 2.5, p.y + 2.5, ts - 5, ts - 5);
    }
  }
  flashes = flashes.filter((f) => now - f.at < 240);
  for (const f of flashes) {
    const k = (now - f.at) / 240;
    if (k < 0) continue;
    ctx.fillStyle = `rgba(${f.color},${0.5 * (1 - k)})`;
    for (const i of f.tiles) {
      const p = tileRect(state, i);
      ctx.fillRect(p.x + 1, p.y + 1, ts - 2, ts - 2);
    }
  }
  // 보는 방향
  const hv = heroVisual(state, now);
  const [dx, dy] = DIR_VEC[t.facing];
  const c = screenOf(hv.x + dx * 0.62, hv.y + dy * 0.62);
  const a = ts * 0.13;
  ctx.fillStyle = 'rgba(255,226,150,0.9)';
  ctx.beginPath();
  ctx.moveTo(c.x + dx * a, c.y + dy * a);
  ctx.lineTo(c.x - dx * a + dy * a * 1.3, c.y - dy * a + dx * a * 1.3);
  ctx.lineTo(c.x - dx * a - dy * a * 1.3, c.y - dy * a - dx * a * 1.3);
  ctx.fill();
  ctx.restore();
}

/** 몬스터 머리 위 체력 막대와 공격 예고 */
export function drawTurnMonsterInfo(ctx: CanvasRenderingContext2D, state: GameState, m: Monster, cx: number, cy: number, r: number, now: number): void {
  if (!m.active && m.hp >= m.maxHp) return;
  const bw = Math.max(28, r * 1.9);
  const y = cy + r + 3;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(cx - bw / 2 - 1, y - 1, bw + 2, 6);
  ctx.fillStyle = '#e0503a';
  ctx.fillRect(cx - bw / 2, y, (bw * Math.max(0, m.hp)) / m.maxHp, 4);
  const wind = state.turn?.winds.find((w) => w.monsterId === m.id);
  const top = cy - r - 14;
  if (wind !== undefined) txt(ctx, `! ${wind.name}`, cx, top + Math.sin(now / 120) * 1.5, 12, '#ffb090', { align: 'center', bold: true, shadow: true });
  else if (m.groggy > 0) txt(ctx, '그로기', cx, top, 12, '#ffd24a', { align: 'center', bold: true, shadow: true });
  else if (m.stun > 0) txt(ctx, '기절', cx, top, 12, '#c9c9c9', { align: 'center', bold: true, shadow: true });
  else if (m.regroup > 0) txt(ctx, '놓침', cx, top, 12, '#7fd8ff', { align: 'center', bold: true, shadow: true });
}

/** 피해 숫자 */
export function drawTurnFloats(ctx: CanvasRenderingContext2D, state: GameState, now: number): void {
  if (state.turn === undefined) return;
  floats = floats.filter((f) => now - f.at < HIT_MS);
  for (const f of floats) {
    const k = (now - f.at) / HIT_MS;
    if (k < 0) continue;
    const p = screenOf(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
    txt(ctx, f.text, p.x + (f.lane % 3) * 11 - (f.lane > 0 ? 11 : 0), p.y - cam.ts * (0.55 + 0.5 * Math.min(1, k * 2.4)) - f.size / 2, f.size, f.color, { align: 'center', bold: true, shadow: true });
    ctx.restore();
  }
}

function drawAct(ctx: CanvasRenderingContext2D, r: Rect, id: SkillId | undefined, label: string, key: string, cd: number, main = false): void {
  const empty = id === undefined && label === '';
  button(ctx, r, '', { kind: main ? 'primary' : 'normal', disabled: empty || cd > 0 });
  const s = Math.min(r.w, r.h);
  const icon = { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - 8 };
  ctx.save();
  if (cd > 0) ctx.globalAlpha = 0.4;
  const drew = id !== undefined && drawSkillIcon(ctx, id, icon, 5);
  ctx.restore();
  if (!drew) txt(ctx, fit(ctx, empty ? '빈 칸' : label, r.w - 8, main ? 17 : 13, true), r.x + r.w / 2, r.y + r.h / 2 + 1, main ? 17 : 13, empty ? T.textFaint : T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
  else if (cd === 0) {
    ctx.fillStyle = 'rgba(8,6,4,0.78)';
    ctx.fillRect(icon.x, icon.y + icon.h - 15, icon.w, 15);
    txt(ctx, fit(ctx, label, icon.w - 2, 10, true), r.x + r.w / 2, icon.y + icon.h - 7, 10, '#f2e6c8', { align: 'center', bold: true, baseline: 'middle' });
  }
  if (cd > 0) txt(ctx, `${cd}`, r.x + r.w / 2, r.y + r.h / 2 + 1, Math.round(s * 0.4), '#ffffff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  if (!UI.touch) {
    ctx.fillStyle = 'rgba(8,6,4,0.82)';
    roundRect(ctx, r.x - 3, r.y - 3, key.length > 1 ? 34 : 17, 16, 3);
    ctx.fill();
    txt(ctx, key, r.x - 3 + (key.length > 1 ? 17 : 8.5), r.y + 5.5, 10, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
  }
}

const cdTurns = (state: GameState, id: SkillId | undefined): number => (id === undefined ? 0 : Math.ceil(Math.max(0, state.hero.skillCds[id] ?? 0) / TURN_TICKS));

/** 공격 · 스킬 · 기다리기 버튼 */
export function drawTurnButtons(ctx: CanvasRenderingContext2D, B: TurnButtons, state: GameState): void {
  const h = state.hero;
  const w = currentWeapon(h);
  drawAct(ctx, B.basic, undefined, '공격', 'Space', 0, true);
  const s0 = equippedClassSkill(h, 0);
  drawAct(ctx, B.skill1, s0, s0 === undefined ? '' : SKILLS[s0].name, 'Q', cdTurns(state, s0));
  if (h.classId === 'mage') drawAct(ctx, B.skill2, undefined, (h.classSkills?.length ?? 0) > 1 ? '주문 바꿈' : '', 'E', 0);
  else {
    const s1 = equippedClassSkill(h, 1);
    drawAct(ctx, B.skill2, s1, s1 === undefined ? '' : SKILLS[s1].name, 'E', cdTurns(state, s1));
  }
  drawAct(ctx, B.weapon, w.skill, SKILLS[w.skill].name, 'X', cdTurns(state, w.skill));
  drawAct(ctx, B.wait, undefined, '막기', 'Z', 0);
  if (state.turn?.focus === true) {
    // 힘을 모았다: 다음 공격은 완벽 공격
    ctx.save();
    ctx.strokeStyle = '#8fe8ff';
    ctx.lineWidth = 2.5;
    roundRect(ctx, B.basic.x - 3, B.basic.y - 3, B.basic.w + 6, B.basic.h + 6, 8);
    ctx.stroke();
    ctx.restore();
  }
}

export function hitTurnButton(B: TurnButtons, x: number, y: number): TurnAction | 'wait' | null {
  const inR = (r: Rect): boolean => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  if (inR(B.basic)) return 'basic';
  if (inR(B.skill1)) return 'classSkill';
  if (inR(B.skill2)) return 'classSkill2';
  if (inR(B.weapon)) return 'weaponSkill';
  if (inR(B.wait)) return 'wait';
  return null;
}

/** 최근 전투 기록 (PC 왼쪽 아래 · 터치 위쪽 가운데) */
export function drawTurnLog(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number): void {
  if (state.turn === undefined) return;
  logs = logs.filter((l) => now - l.at < LOG_MS);
  const n = Math.min(UI.touch ? 3 : 6, logs.length);
  const size = UI.touch ? 12 : 13;
  const lh = size + 6;
  const mw = UI.touch ? Math.min(360, w * 0.44) : Math.min(380, w * 0.32);
  const x = UI.touch ? w / 2 - mw / 2 : 16;
  const top = state.training === true ? 78 : bossShown ? 90 : 48;
  const bottom = h - 110;
  for (let i = 0; i < n; i++) {
    const l = logs[i];
    ctx.save();
    ctx.globalAlpha = Math.min(1, (LOG_MS - (now - l.at)) / 700) * (i === 0 ? 1 : 0.8);
    const y = UI.touch ? top + i * lh : bottom - i * lh;
    const s = fit(ctx, l.text, mw - 12, size, i === 0);
    ctx.fillStyle = 'rgba(8,6,4,0.6)';
    ctx.fillRect(x, y - 2, mw, lh - 1);
    txt(ctx, s, UI.touch ? w / 2 : x + 6, y + lh / 2 - 2, size, l.color, { align: UI.touch ? 'center' : 'left', bold: i === 0, baseline: 'middle' });
    ctx.restore();
  }
}

let bossShown = false;

/** 보스 체력 막대와 지금 상태 (위쪽 가운데) */
export function drawTurnBoss(ctx: CanvasRenderingContext2D, w: number, state: GameState, now: number): void {
  bossShown = false;
  if (state.turn === undefined || state.training === true) return;
  const h = state.hero;
  const m = state.monsters.find((x) => x.alive && x.active && x.boss !== undefined && Math.max(Math.abs(x.x - h.x), Math.abs(x.y - h.y)) <= 10);
  if (m === undefined || m.boss === undefined) return;
  bossShown = true;
  const b = m.boss;
  const bw = Math.min(UI.touch ? 250 : 420, w * 0.4);
  const x = w / 2 - bw / 2 + (UI.compact ? 40 : 0);
  const y = 46;
  ctx.fillStyle = 'rgba(8,6,4,0.72)';
  ctx.fillRect(x - 6, y - 2, bw + 12, 40);
  const turns = (t: number | undefined): number => Math.ceil((t ?? 0) / TURN_TICKS);
  const tags: string[] = [];
  if (m.groggy > 0) tags.push(`그로기 ${turns(m.groggy)}턴`);
  if ((b.regenTicks ?? 0) > 0) tags.push(`심장 재생 중 ${turns(b.regenTicks)}턴`);
  if ((b.vulnTicks ?? 0) > 0) tags.push(`취약 ${turns(b.vulnTicks)}턴`);
  if ((b.enrageTicks ?? 0) > 0) tags.push(`폭주 ${turns(b.enrageTicks)}턴`);
  if ((b.guardsAlive ?? 0) > 0) tags.push(`근위병 ${b.guardsAlive}`);
  if (b.partName !== undefined && b.partBroken !== true && (b.partHp ?? 0) > 0) tags.push(`${b.partName} ${b.partHp}`);
  if ((b.bloodGauge ?? 0) > 0) tags.push(`선혈 ${b.bloodGauge}`);
  if ((b.hellfireGauge ?? 0) > 0) tags.push(`업화 ${b.hellfireGauge}`);
  txt(ctx, defOf(state, m).name, x, y + 8, 13, '#ffd24a', { bold: true, baseline: 'middle' });
  txt(ctx, fit(ctx, tags.join(' · '), bw * 0.68, 11, true), x + bw, y + 8, 11, (b.regenTicks ?? 0) > 0 ? '#ff9a86' : '#e6d8b8', { align: 'right', bold: true, baseline: 'middle' });
  ctx.fillStyle = '#2a120e';
  ctx.fillRect(x, y + 19, bw, 12);
  ctx.fillStyle = (b.vulnTicks ?? 0) > 0 && Math.sin(now / 120) > 0 ? '#ff8a5a' : '#c8402c';
  ctx.fillRect(x, y + 19, (bw * Math.max(0, m.hp)) / m.maxHp, 12);
  txt(ctx, `${m.hp} / ${m.maxHp}`, x + bw / 2, y + 26, 10, '#fff2e0', { align: 'center', bold: true, baseline: 'middle' });
}

// ---- 훈련장 · 튜토리얼 ---------------------------------------------------------

export type TurnTutStep = 'move' | 'attack' | 'skill' | 'dodge' | 'guard';
export const TURN_TUT: readonly { step: TurnTutStep; title: string; pc: string; touch: string }[] = [
  { step: 'move', title: '한 칸씩 움직이기', pc: 'WASD나 방향키로 세 칸 걸어 보세요. 내가 움직일 때만 시간이 흐릅니다', touch: '왼쪽 방향 패드로 세 칸 걸어 보세요. 내가 움직일 때만 시간이 흐릅니다' },
  { step: 'attack', title: '공격', pc: '허수아비에게 다가가 Space로 공격하세요. 활과 마법은 멀리서도 닿습니다', touch: '허수아비에게 다가가 「공격」을 누르세요. 활과 마법은 멀리서도 닿습니다' },
  { step: 'skill', title: '스킬', pc: 'Q · E · X로 스킬을 써 보세요. 버튼의 숫자는 다시 쓸 때까지 남은 턴입니다', touch: '스킬 버튼을 눌러 보세요. 버튼의 숫자는 다시 쓸 때까지 남은 턴입니다' },
  { step: 'dodge', title: '피하기', pc: '빨간 칸은 다음 턴에 맞는 자리입니다. 빨간 칸에서 걸어 나오면 회피 성공', touch: '빨간 칸은 다음 턴에 맞는 자리입니다. 빨간 칸에서 걸어 나오면 회피 성공' },
  { step: 'guard', title: '막기', pc: '피하기 어려우면 Z로 막으세요. 피해가 절반으로 줄고 다음 공격이 강해집니다', touch: '피하기 어려우면 「막기」. 피해가 절반으로 줄고 다음 공격이 강해집니다' },
];

export interface TurnTraining {
  /** 튜토리얼 단계 (-1이면 끝) */
  step: number;
  moves: number;
  total: number;
  hits: number;
  turns: number;
  best: number;
}

export function newTurnTraining(tutorial: boolean): TurnTraining {
  return { step: tutorial ? 0 : -1, moves: 0, total: 0, hits: 0, turns: 0, best: 0 };
}

function trainingRects(w: number): { exit: Rect; mode: Rect; reset: Rect; skip: Rect; box: Rect } {
  const bh = UI.touch ? 40 : 32;
  const top = UI.touch ? 62 : 58;
  const bw = UI.touch ? 104 : 128;
  const x = w - 10 - bw;
  const boxW = Math.min(UI.touch ? 360 : 560, w - (UI.touch ? 340 : 580));
  const box = { x: w / 2 - boxW / 2 + (UI.touch ? 20 : 0), y: 8, w: boxW, h: UI.touch ? 64 : 62 };
  return { exit: { x, y: top, w: bw, h: bh }, mode: { x, y: top + bh + 6, w: bw, h: bh }, reset: { x, y: top + (bh + 6) * 2, w: bw, h: UI.touch ? 0 : bh }, skip: { x: box.x + box.w - 62, y: box.y + 6, w: 56, h: 24 }, box };
}

export function drawTurnTraining(ctx: CanvasRenderingContext2D, w: number, state: GameState, tr: TurnTraining): void {
  const R = trainingRects(w);
  button(ctx, R.exit, '나가기', { size: 13, kind: 'normal' });
  button(ctx, R.mode, state.trainingPassive === true ? '공격 안 함' : '공격함', { size: 13, kind: state.trainingPassive === true ? 'normal' : 'ok' });
  if (R.reset.h > 0) button(ctx, R.reset, '기록 지우기', { size: 13 });
  ctx.fillStyle = 'rgba(8,6,4,0.8)';
  roundRect(ctx, R.box.x, R.box.y, R.box.w, R.box.h, 6);
  ctx.fill();
  const st = TURN_TUT[tr.step];
  if (st === undefined) {
    const avg = tr.turns > 0 ? Math.round(tr.total / tr.turns) : 0;
    txt(ctx, '훈련장 (피해를 받지 않습니다)', R.box.x + 12, R.box.y + 18, 13, T.goldHi, { bold: true, baseline: 'middle' });
    txt(ctx, fit(ctx, `턴당 피해 ${avg} · 가장 큰 한 방 ${tr.best} · 합계 ${tr.total} (${tr.turns}턴)`, R.box.w - 24, 13, true), R.box.x + 12, R.box.y + 42, 13, '#f2e6c8', { bold: true, baseline: 'middle' });
    return;
  }
  txt(ctx, `${tr.step + 1}/${TURN_TUT.length} ${st.title}`, R.box.x + 12, R.box.y + 18, 14, T.goldHi, { bold: true, baseline: 'middle' });
  const line = UI.touch ? st.touch : st.pc;
  // 두 줄까지 나눠 쓴다
  const size = UI.touch ? 11 : 13;
  const cut = line.indexOf('. ');
  const two = cut > 0 && UI.touch;
  txt(ctx, fit(ctx, two ? line.slice(0, cut + 1) : line, R.box.w - 24, size, false), R.box.x + 12, R.box.y + (two ? 36 : 43), size, '#f2e6c8', { baseline: 'middle' });
  if (two) txt(ctx, fit(ctx, line.slice(cut + 2), R.box.w - 24, size, false), R.box.x + 12, R.box.y + 53, size, '#f2e6c8', { baseline: 'middle' });
  button(ctx, R.skip, '건너뛰기', { size: 10.5 });
}

export function hitTurnTraining(w: number, tr: TurnTraining, x: number, y: number): 'exit' | 'mode' | 'reset' | 'skip' | null {
  const R = trainingRects(w);
  const inR = (r: Rect): boolean => r.h > 0 && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  if (inR(R.exit)) return 'exit';
  if (inR(R.mode)) return 'mode';
  if (inR(R.reset)) return 'reset';
  if (tr.step >= 0 && inR(R.skip)) return 'skip';
  return null;
}
