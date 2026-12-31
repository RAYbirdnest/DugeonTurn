// 턴제 던전 화면 (v3.0): 칸 사이를 미끄러지는 움직임 · 예고 칸 · 피해 숫자 · 행동 버튼 · 전투 기록
import { isRealBoss } from '../sim/boss';
import { kickPath, PUSH_TO } from '../sim/shove';
import { isoldeInDark } from '../sim/boss2';
import { STAGE_AT, stageOf } from '../sim/bossStage';
import { currentWeapon, equippedClassSkill } from '../sim/combat';
import { isBlockingTile, TURN_TICKS } from '../sim/constants';
import { SKILLS, type SkillId } from '../sim/data';
import { defOf } from '../sim/monsters';
import { ROLE_INFO, roleOf } from '../sim/roles';
import { TRAITS } from '../sim/squads';
import { DIR_VEC } from '../sim/turn';
import { isVisible } from '../sim/vision';
import type { Cmd, GameState, Monster, TurnAction } from '../sim/types';
import { type Rect, type TurnButtons, UI } from './layout';
import { fpsAct, fpsHp, noteFps } from './fps';
import { patternHelp } from './fpsPattern';
import { sfx } from './sfx';
import { WEAPON_SHAPES } from '../sim/shapes';
import { drawShapeIcon } from './shapeIcon';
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
  selected = -1;
  travelPath = [];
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

const LOG_COLOR: Partial<Record<string, string>> = { heroHit: '#f2e6c8', monsterHit: '#ff9a86', warn: '#ffd24a', kill: '#8fd06a', perk: '#c9a8ff', item: '#8fe0b0', groggy: '#ffd24a', checkResolved: '#8fe8ff' };

/** 이번 턴에 있었던 일을 소리로 */
function turnSounds(state: GameState, cmd: Cmd): void {
  const t = state.turn;
  if (t === undefined) return;
  const cls = state.hero.classId;
  const motion = fpsAct();
  const used = state.turn?.used;
  if (used !== undefined) sfx(used === 'light' ? 'ignite' : used === 'douse' ? 'douse' : used === 'lever' ? 'lever' : used === 'bell' ? 'bell' : 'item', 120);
  else if (motion !== null) sfx(motion === 'drink' ? 'drink' : motion === 'bandage' ? 'wrap' : motion === 'roar' ? 'roar' : motion === 'kick' ? 'block' : 'magic', motion === 'drink' ? 330 : motion === 'bandage' ? 220 : motion === 'kick' ? 120 : 0);
  else if (t.acted) sfx(cls === 'ranger' ? 'shot' : cls === 'mage' ? 'magic' : cls === 'barbarian' ? 'swingHeavy' : cls === 'rogue' ? 'swingLight' : 'swing');
  // fps.ts의 연출 시각에 맞춘다: 내 공격 170ms · 몬스터 공격 420ms
  const mine = t.acted ? 170 : 0;
  const foe = t.acted ? 420 : 110;
  const has = (type: string, word = ''): boolean => state.events.some((e) => e.type === type && e.text.includes(word));
  // 때리고 맞는 소리는 fps.ts가 닿는 순간에 낸다 (재질마다 다르다)
  if (has('warn', '터졌다')) sfx('boom', foe);
  if (has('groggy')) sfx('groggy', mine + 60);
  if (has('perk', '한 번 더')) sfx('extra', 160);
  if (has('item') && cmd?.kind !== 'item') sfx('item', 200);
  if (has('warn', '준비한다') || has('warn', '부풀어') || has('warn', '페이즈!')) sfx('warn', foe + 60);
}

/** 한 턴이 끝난 뒤: 숫자 · 몸짓 · 기록을 띄운다. */
export function noteTurn(state: GameState, now: number, cmd: Cmd): void {
  const t = state.turn;
  if (t === undefined) return;
  own(state);
  noteFps(state, cmd);
  for (const ev of state.events) {
    const color = LOG_COLOR[ev.type];
    if (color === undefined && ev.type !== 'info') continue;
    if (logs[0]?.text === ev.text && now - logs[0].at < 400) continue;
    logs.unshift({ text: ev.text, color: color ?? T.textSub, at: now });
  }
  if (logs.length > 8) logs.length = 8;
  turnSounds(state, cmd);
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
      if (z.web === true) {
        const c = ts / 2;
        ctx.strokeStyle = 'rgba(225,232,240,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * k) / 4;
          ctx.moveTo(p.x + c, p.y + c);
          ctx.lineTo(p.x + c + Math.cos(a) * ts * 0.46, p.y + c + Math.sin(a) * ts * 0.46);
        }
        for (const q of [0.18, 0.33]) {
          for (let k = 0; k <= 8; k++) {
            const a = (Math.PI * k) / 4;
            const vx = p.x + c + Math.cos(a) * ts * q;
            const vy = p.y + c + Math.sin(a) * ts * q;
            if (k === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
        }
        ctx.stroke();
        continue;
      }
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
  for (const b of t.bombs) {
    for (const i of b.tiles) {
      const p = tileRect(state, i);
      ctx.fillStyle = `rgba(255,140,30,${b.left <= 0 ? pulse + 0.1 : 0.16})`;
      ctx.fillRect(p.x + 1, p.y + 1, ts - 2, ts - 2);
      ctx.strokeStyle = 'rgba(255,200,90,0.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x + 2.5, p.y + 2.5, ts - 5, ts - 5);
    }
    const mid = tileRect(state, b.tiles[Math.floor(b.tiles.length / 2)] ?? hereI);
    txt(ctx, '폭발', mid.x + ts / 2, mid.y + ts / 2, 12, '#ffe0a0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  }
  // 자동으로 걸어갈 길
  ctx.fillStyle = 'rgba(255,226,150,0.55)';
  for (const i of travelPath) {
    const p = tileRect(state, i);
    ctx.beginPath();
    ctx.arc(p.x + ts / 2, p.y + ts / 2, ts * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  const sel = selectedMonster(state);
  if (sel !== null) {
    // 고른 몬스터의 공격 범위 (연한 테두리)
    ctx.strokeStyle = 'rgba(255,120,90,0.4)';
    ctx.lineWidth = 1;
    for (const i of threatTiles(state, sel)) {
      const p = tileRect(state, i);
      ctx.strokeRect(p.x + 3.5, p.y + 3.5, ts - 7, ts - 7);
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

// ---- 고른 몬스터 · 자동 걷기 (v3.1) ----------------------------------------------

let selected = -1;
let travelPath: readonly number[] = [];

export function setTravelPath(path: readonly number[]): void {
  travelPath = path;
}

export const currentTravelPath = (): readonly number[] => travelPath;

export function selectMonster(id: number): void {
  selected = id;
}

/** 고른 몬스터 (죽었거나 안 보이면 풀린다) */
export function selectedMonster(state: GameState): Monster | null {
  const m = selected >= 0 ? state.monsters[selected] : undefined;
  if (state.turn === undefined || m === undefined || !m.alive || !isVisible(state, m.x, m.y)) return null;
  return m;
}

/** 화면 좌표 → 칸 (지도 밖이면 null) */
export function tileAtScreen(state: GameState, x: number, y: number): { x: number; y: number } | null {
  const tx = Math.floor((x + cam.x) / cam.ts);
  const ty = Math.floor((y + cam.y) / cam.ts);
  return tx < 0 || ty < 0 || tx >= state.width || ty >= state.height ? null : { x: tx, y: ty };
}

/** 기본 공격이 닿는 칸 */
function threatTiles(state: GameState, m: Monster): number[] {
  const reach = [1, 1, 3, 5][Math.min(3, defOf(state, m).maxRange)];
  const out: number[] = [];
  for (const [dx, dy] of Object.values(DIR_VEC)) {
    for (let i = 1; i <= reach; i++) {
      const x = m.x + dx * i;
      const y = m.y + dy * i;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) break;
      out.push(y * state.width + x);
    }
  }
  return out;
}

function infoRect(w: number, h: number): Rect {
  return UI.touch ? { x: 8, y: 116, w: Math.min(250, w * 0.34), h: 68 } : { x: 16, y: h - 352, w: 300, h: 128 };
}

/** 고른 몬스터 정보. 누르면 닫힌다 */
export function drawMonsterInfo(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  const m = selectedMonster(state);
  if (m === null || state.duel !== undefined) return;
  const def = defOf(state, m);
  const r = infoRect(w, h);
  const role = roleOf(m.kind);
  const info = role !== undefined ? ROLE_INFO[role] : undefined;
  ctx.fillStyle = 'rgba(8,6,4,0.86)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,150,110,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const trait = m.trait !== undefined ? TRAITS[m.trait] : undefined;
  const tier = (m.mark !== undefined ? `${m.mark} · ` : '') + (trait !== undefined ? `${trait.name} ` : m.tier === 'nightmare' ? '나이트메어 ' : m.tier === 'elite' ? '엘리트 ' : '');
  const px = r.x + 10;
  const iw = r.w - 20;
  const small = UI.touch ? 11 : 12.5;
  txt(ctx, fit(ctx, `${tier}${def.name}`, iw * 0.66, small + 1.5, true), px, r.y + 14, small + 1.5, T.goldHi, { bold: true, baseline: 'middle' });
  txt(ctx, `${Math.max(0, m.hp)}/${m.maxHp}`, r.x + r.w - 10, r.y + 14, small, '#ff9a86', { align: 'right', bold: true, baseline: 'middle' });
  const lines: [string, string][] = [];
  if (info !== undefined) {
    lines.push([`${info.name}: ${info.desc}`, '#f2e6c8']);
    lines.push(trait !== undefined ? [`${trait.name}: ${trait.desc}`, '#ffd24a'] : [info.tip, '#8fe8ff']);
  } else lines.push([def.traits.join(' · '), '#f2e6c8']);
  if (!UI.touch) lines.push([`기본 공격 ${def.maxRange <= 1 ? '바로 옆' : def.maxRange === 2 ? '3칸까지' : '5칸까지'} · 큰 기술: ${def.skills.map((x) => x.name).join(', ')}`, T.textSub]);
  const lh = UI.touch ? 15 : (r.h - 28) / 3;
  lines.forEach(([s, c], i) => {
    // 긴 줄은 두 줄까지 나눈다
    const parts = wrapTwo(ctx, s, iw, small);
    const y = r.y + (UI.touch ? 24 : 28) + i * lh;
    parts.forEach((q, k) => txt(ctx, q, px, y + (parts.length > 1 || UI.touch ? 7 + k * (UI.touch ? 13 : 15) : lh / 2), small, c, { baseline: 'middle' }));
  });
}

function wrapTwo(ctx: CanvasRenderingContext2D, s: string, w: number, size: number): string[] {
  if (fit(ctx, s, w, size, false) === s) return [s];
  const words = s.split(' ');
  let a = '';
  while (words.length > 0 && fit(ctx, `${a} ${words[0]}`.trim(), w, size, false) === `${a} ${words[0]}`.trim()) a = `${a} ${words.shift() ?? ''}`.trim();
  return a === '' ? [fit(ctx, s, w, size, false)] : [a, fit(ctx, words.join(' '), w, size, false)];
}

export function hitMonsterInfo(w: number, h: number, state: GameState, x: number, y: number): boolean {
  const r = infoRect(w, h);
  return selectedMonster(state) !== null && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

/** 몬스터 머리 위 체력 막대와 공격 예고 */
export function drawTurnMonsterInfo(ctx: CanvasRenderingContext2D, state: GameState, m: Monster, cx: number, cy: number, r: number, now: number): void {
  if (m.id === selected) {
    ctx.save();
    ctx.strokeStyle = '#ffe296';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -now / 60;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (m.active && m.face !== undefined && roleOf(m.kind) === 'shield') {
    // 방패가 향한 쪽 (준비 중이거나 기절하면 흐리다)
    const [fx, fy] = DIR_VEC[m.face];
    const down = m.castingCheckId !== -1 || m.groggy > 0 || m.stun > 0;
    const a = Math.atan2(fy, fx);
    ctx.save();
    ctx.globalAlpha = down ? 0.25 : 1;
    ctx.strokeStyle = '#9fd0ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3, a - 0.7, a + 0.7);
    ctx.stroke();
    ctx.restore();
  }
  if (!m.active && m.hp >= m.maxHp) return;
  const bw = Math.max(28, r * 1.9);
  const y = cy + r + 3;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(cx - bw / 2 - 1, y - 1, bw + 2, 6);
  ctx.fillStyle = '#e0503a';
  ctx.fillRect(cx - bw / 2, y, (bw * Math.max(0, m.hp)) / m.maxHp, 4);
  const wind = state.turn?.winds.find((w) => w.monsterId === m.id);
  const top = cy - r - 14;
  if (wind !== undefined) txt(ctx, `! ${wind.name}`, cx, top, 12, '#ffb090', { align: 'center', bold: true, shadow: true });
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
  if (!drew && cd === 0) {
    // 이름이 길면 띄어쓰기에서 두 줄로 나눈다
    const cut = !empty && !main ? label.indexOf(' ') : -1;
    const lines = cut > 0 ? [label.slice(0, cut), label.slice(cut + 1)] : [empty ? '빈 칸' : label];
    // 좁은 단추에서는 잘리지 않게 줄인다
    const long = Math.max(...lines.map((l) => l.length));
    let size = main ? 17 : long >= 4 && r.w < 60 ? 10.5 : 13;
    // 글자를 크게 키운 작은 화면에서도 끝이 잘리지 않게 한다
    while (size > 7 && lines.some((l) => fit(ctx, l, r.w - 6, size, true) !== l)) size -= 0.5;
    lines.forEach((l, i) => txt(ctx, fit(ctx, l, r.w - 6, size, true), r.x + r.w / 2, r.y + r.h / 2 + 1 + (main ? Math.min(13, r.h * 0.22) : 0) + (i - (lines.length - 1) / 2) * 17, size, empty ? T.textFaint : T.goldHi, { align: 'center', bold: true, baseline: 'middle' }));
  }
  if (drew && cd === 0) {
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
  const load = state.turn?.empty === true && WEAPON_SHAPES[h.weapons[h.weaponIdx]].load === true;
  drawAct(ctx, B.basic, undefined, load ? '장전' : '공격', 'Space', 0, true);
  // 이 무기가 닿는 칸
  const q = Math.min(26, B.basic.h * 0.42);
  const ic = { x: UI.touch ? B.basic.x + (B.basic.w - q) / 2 : B.basic.x + B.basic.w - q - 3, y: B.basic.y + 3, w: q, h: q };
  ctx.fillStyle = 'rgba(14,10,6,0.72)';
  roundRect(ctx, ic.x - 1, ic.y - 1, q + 2, q + 2, 3);
  ctx.fill();
  drawShapeIcon(ctx, h.weapons[h.weaponIdx], ic, load ? 0.35 : 1);
  const s0 = equippedClassSkill(h, 0);
  drawAct(ctx, B.skill1, s0, s0 === undefined ? '' : SKILLS[s0].name, '3', cdTurns(state, s0));
  if (h.classId === 'mage') drawAct(ctx, B.skill2, undefined, (h.classSkills?.length ?? 0) > 1 ? '주문 바꿈' : '', '4', 0);
  else {
    const s1 = equippedClassSkill(h, 1);
    drawAct(ctx, B.skill2, s1, s1 === undefined ? '' : SKILLS[s1].name, '4', cdTurns(state, s1));
  }
  drawAct(ctx, B.weapon, w.skill, SKILLS[w.skill].name, '5', cdTurns(state, w.skill));
  drawAct(ctx, B.wait, undefined, '막기', 'C', 0);
  if (state.training !== true) {
    // 차면 어디에 부딪히는지 미리 알려 준다 (v7.8)
    const cd = state.turn?.kickCd ?? 0;
    const K = cd > 0 ? null : kickPath(state);
    const end = K?.path.end;
    const boss = K !== null && isRealBoss(K.foe);
    drawAct(ctx, B.kick, undefined, end === undefined || end === 'mate' ? (boss ? '밀어 붙이기' : '차기') : `${PUSH_TO[end]} ${boss ? '밀기' : '차기'}`, 'V', cd);
    if (boss || end === 'pit' || end === 'fire' || end === 'barrel') {
      ctx.save();
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 2.5;
      roundRect(ctx, B.kick.x + 1.5, B.kick.y + 1.5, B.kick.w - 3, B.kick.h - 3, 6);
      ctx.stroke();
      ctx.restore();
    }
  }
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
  if (inR(B.kick)) return 'kick';
  return null;
}

/** 최근 전투 기록 (PC 왼쪽 아래 · 터치 위쪽 가운데) */
export function drawTurnLog(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number, top = 118, floor = h): void {
  if (state.turn === undefined) return;
  logs = logs.filter((l) => now - l.at < LOG_MS);
  const size = UI.touch ? 12 : 13;
  const lh = size + 6;
  // 터치: 돌기 버튼과 패드를 가리지 않을 만큼만
  const n = Math.min(UI.touch ? Math.max(1, Math.min(3, Math.floor((floor - top) / lh))) : 6, logs.length);
  // 터치: 얼굴 판 아래 왼쪽 (가운데는 적이 서는 자리라 비운다)
  if (UI.touch && selectedMonster(state) !== null) return;
  const mw = UI.touch ? Math.min(230, w * 0.31) : Math.min(380, w * 0.32);
  const x = UI.touch ? 8 : 16;
  // PC: 처음 몇 턴은 조작 안내 띠가 있으니 그 위에 쌓는다
  const bottom = h - 122;
  for (let i = 0; i < n; i++) {
    const l = logs[i];
    ctx.save();
    ctx.globalAlpha = Math.min(1, (LOG_MS - (now - l.at)) / 700) * (i === 0 ? 1 : 0.8);
    const y = UI.touch ? top + i * lh : bottom - i * lh;
    const s = fit(ctx, l.text, mw - 12, size, i === 0);
    ctx.fillStyle = 'rgba(8,6,4,0.6)';
    ctx.fillRect(x, y - 2, mw, lh - 1);
    txt(ctx, s, x + 6, y + lh / 2 - 2, size, l.color, { align: 'left', bold: i === 0, baseline: 'middle' });
    ctx.restore();
  }
}

/** 보스 체력 막대와 지금 상태 (위쪽 가운데) */
export function drawTurnBoss(ctx: CanvasRenderingContext2D, w: number, state: GameState): void {
  if (state.turn === undefined || state.training === true) return;
  const h = state.hero;
  const m = state.monsters.find((x) => x.alive && x.active && x.boss !== undefined && Math.max(Math.abs(x.x - h.x), Math.abs(x.y - h.y)) <= 10);
  if (m === undefined || m.boss === undefined) return;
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
  if (m.kind === 'duchessIsolde') tags.push(isoldeInDark(state, m) ? (UI.touch ? '어둠 속 피해 -40%' : '어둠 속: 피해 -40% (빛으로 끌어내세요)') : '빛 속 피해 +25%');
  if ((b.guardsAlive ?? 0) > 0) tags.push(`근위병 ${b.guardsAlive}`);
  if (b.partName !== undefined && b.partBroken !== true && (b.partHp ?? 0) > 0) tags.push(`${b.partName} ${b.partHp}`);
  if ((b.bloodGauge ?? 0) > 0) tags.push(`선혈 ${b.bloodGauge}`);
  if ((b.hellfireGauge ?? 0) > 0) tags.push(`업화 ${b.hellfireGauge}`);
  const ult = state.turn.winds.find((q) => q.monsterId === m.id && q.ult === true);
  const zone = state.turn.zones.find((z) => z.by === m.id && z.blood === true);
  if (zone !== undefined && zone.tiles.length > 0) tags.push(`웅덩이 ${zone.tiles.length}`);
  const label = `${defOf(state, m).name} ${['I', 'II', 'III'][stageOf(m) - 1]}`;
  txt(ctx, label, x, y + 8, 13, '#ffd24a', { bold: true, baseline: 'middle' });
  const room = bw - ctx.measureText(label).width - 12;
  txt(ctx, fit(ctx, tags.join(' · '), room, 11, true), x + bw, y + 8, 11, (b.regenTicks ?? 0) > 0 ? '#ff9a86' : '#e6d8b8', { align: 'right', bold: true, baseline: 'middle' });
  ctx.fillStyle = '#2a120e';
  ctx.fillRect(x, y + 19, bw, 12);
  const bar = fpsHp(m);
  ctx.fillStyle = '#ffe2b0';
  ctx.fillRect(x, y + 19, (bw * bar.ghost) / m.maxHp, 12);
  const s = stageOf(m);
  ctx.fillStyle = (b.vulnTicks ?? 0) > 0 ? '#ff8a5a' : s === 3 ? '#e0541c' : s === 2 ? '#d0482a' : '#c8402c';
  ctx.fillRect(x, y + 19, (bw * bar.hp) / m.maxHp, 12);
  // 단계의 문턱과 지금 단계
  for (const [k, at] of STAGE_AT.entries()) {
    const nx = x + (bw * at) / 100;
    ctx.fillStyle = s > k + 1 ? 'rgba(255,226,170,0.35)' : '#ffe2aa';
    ctx.fillRect(nx - 1, y + 17, 2, 16);
  }
  txt(ctx, `${m.hp} / ${m.maxHp}`, x + bw / 2, y + 26, 10, '#fff2e0', { align: 'center', bold: true, baseline: 'middle' });
  // 방 전체를 치는 기술: 남은 턴과 할 일을 한 줄로
  if (ult === undefined) return;
  const last = ult.delay <= 0;
  const here = (ult.safe ?? []).includes(h.y * state.width + h.x);
  const todo = here ? '이 칸은 안전합니다' : (ult.safe ?? []).length > 0 ? '초록 칸으로 피하세요' : ult.dark === true ? '화로에 불을 피우세요' : '막으세요';
  const uy = y + 41;
  ctx.fillStyle = last && !here ? 'rgba(110,20,12,0.9)' : 'rgba(8,6,4,0.82)';
  ctx.fillRect(x - 6, uy, bw + 12, 22);
  ctx.fillStyle = here ? '#6ef0be' : last ? '#ff6a4a' : '#ffd24a';
  ctx.fillRect(x - 6, uy, 3, 22);
  txt(ctx, fit(ctx, `${ult.name} ${last ? '이번 턴' : `${ult.delay + 1}턴 뒤`} · ${todo}`, bw, 12.5, true), x + bw / 2, uy + 11.5, 12.5, here ? '#a8f8d8' : last ? '#ffe0d0' : '#ffe9b8', { align: 'center', bold: true, baseline: 'middle' });
}

// ---- 훈련장 · 튜토리얼 ---------------------------------------------------------

export type TurnTutStep = 'move' | 'attack' | 'skill' | 'dodge' | 'guard' | 'finish';
export const TURN_TUT: readonly { step: TurnTutStep; title: string; pc: string; touch: string }[] = [
  { step: 'move', title: '한 칸씩 움직이기', pc: 'W A S D로 걷고 Q E로 돌아보세요. 내가 움직일 때만 시간이 흐릅니다', touch: '방향 패드로 걷고, 패드 양옆 버튼으로 돌아보세요. 내가 움직일 때만 시간이 흐릅니다' },
  { step: 'attack', title: '공격', pc: '허수아비에게 다가가 Space로 공격하세요. 활과 마법은 멀리서도 닿습니다', touch: '허수아비에게 다가가 「공격」을 누르세요. 활과 마법은 멀리서도 닿습니다' },
  { step: 'skill', title: '스킬', pc: '3 · 4 · 5로 스킬을 써 보세요. 버튼의 숫자는 다시 쓸 때까지 남은 턴입니다', touch: '스킬 버튼을 눌러 보세요. 버튼의 숫자는 다시 쓸 때까지 남은 턴입니다' },
  { step: 'dodge', title: '피하기', pc: '바닥이 빨개지면 맞는 자리입니다. 화면에 나온 「피할 곳」으로 걸어 나오세요', touch: '바닥이 빨개지면 맞는 자리입니다. 화면에 나온 「피할 곳」으로 걸어 나오세요' },
  { step: 'guard', title: '막기', pc: '빨간 칸에서 C로 막으세요. 이 무기는: ', touch: '빨간 칸에서 「막기」. 이 무기는: ' },
  { step: 'finish', title: '마무리', pc: '무력화된 적에게 다가가 Space로 공격하세요. 이 무기는: ', touch: '무력화된 적을 「공격」하세요. 이 무기는: ' },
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
  const help = patternHelp(state.hero.classId);
  const line = `${UI.touch ? st.touch : st.pc}${st.step === 'guard' ? help.guard : st.step === 'finish' ? help.finish : ''}`;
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
