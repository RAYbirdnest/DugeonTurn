// 전투 화면 (임시 그림). 배경 위 중앙에 상대를 크게, 둘레에 정보와 버튼을 배치한다.
// 행동 게이지가 차면 행동 버튼 4개가 빛나고 플레이어가 고른다. 맞고 때릴 때마다 피해 숫자·번쩍임·흔들림·기술 이름을 띄운다.
import { activeCheck, beatTimesMs } from '../judge';
import { GAUGE_MAX, TICK_MS } from '../sim/constants';
import { currentWeapon, effectiveCd, effectiveGuard, heroActionInfo, heroReady, retreatChance } from '../sim/combat';
import { CLASSES, MONSTERS, WEAPONS, type CheckType, type Grade } from '../sim/data';
import { bagCount } from '../sim/inventory';
import type { CombatFx, Encounter, GameState, HeroAction, Monster } from '../sim/types';
import { combatLayout, FONT, fontPx, UI, type CombatLayout, type Rect } from './layout';
import { drawPhaseBadge } from './overlays';

export interface Popup {
  text: string;
  sub: string;
  color: string;
  born: number;
  until: number;
}

export interface CombatView {
  /** sim 기준 현재 시각(ms, 틱 사이 보간 포함) */
  simMs: number;
  /** 실제 시각(ms) */
  realMs: number;
  popups: readonly Popup[];
  logLines: readonly string[];
  /** 연속 터치에서 지금까지 판정된 박자 */
  beatGrades: readonly Grade[];
  /** 최근 전투 연출 (born: 실제 시각 ms) */
  fx: readonly FxView[];
  /** 방금 누른 행동 버튼 (눌림 효과) */
  pressed: { index: number; at: number } | null;
}

export type FxView = CombatFx & { born: number };

/** 행동 버튼 순서 (layout.actions와 같은 순서) */
export const ACTION_ORDER: readonly HeroAction[] = ['basic', 'classSkill', 'weaponSkill', 'move'];
const ACTION_TAG = ['공격', '직업', '무기', '이동'];
const ACTION_KEY = ['Q', 'W', 'R', 'F'];

/** 연출이 화면에 남는 시간(ms) */
export const FX_LIFE_MS = 1000;

export const GRADE_COLOR: Record<Grade, string> = { perfect: '#ffd24a', good: '#5aa0ff', miss: '#ff5a5a' };

const TYPE_COLOR: Record<CheckType, string> = {
  swap: '#5aa0ff',
  swipe: '#5fd1c7',
  multi: '#ff9a4a',
  parry: '#ffd24a',
  support: '#d0d0d0',
};

const DIST_LABEL = ['근접', '중거리', '원거리'];

export function drawCombat(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, view: CombatView): void {
  const enc = state.encounter;
  if (enc === null) return;
  const L = combatLayout(w, h);
  const now = view.realMs;
  // 가장 최근 연출들
  const lastEnemyHit = latest(view.fx, (f) => f.target === 'enemy' && f.kind !== 'cast');
  const lastHeroHit = latest(view.fx, (f) => f.target === 'hero' && f.kind === 'hit');
  drawBackground(ctx, w, h);
  drawEnemies(ctx, L, h, state, enc, view, lastEnemyHit === null ? 9999 : now - lastEnemyHit.born);
  drawTopBar(ctx, L, state, enc);
  // 페이즈와 붕괴 시간은 전투 중에도 항상 보인다
  const pad = 12 * L.s;
  drawPhaseBadge(ctx, { x: pad, y: L.topBar.y, w: L.topBar.x - pad * 2, h: 30 * L.s }, 12 * L.s, state, view.realMs);
  drawInfo(ctx, L, state, enc);
  drawLog(ctx, L, view.logLines);
  drawDistance(ctx, L, state, enc);
  // 맞으면 내 초상화가 흔들린다
  const heroAge = lastHeroHit === null ? 9999 : now - lastHeroHit.born;
  ctx.save();
  if (heroAge < 260) ctx.translate(Math.sin(heroAge / 18) * 7 * (1 - heroAge / 260), 0);
  drawPortrait(ctx, L, state, now);
  ctx.restore();
  drawActions(ctx, L, state, enc, view);
  drawButtons(ctx, L, state, enc, view);
  drawCastFx(ctx, L, w, h, enc, view);
  drawCheckOverlay(ctx, L, h, state, enc, view);
  drawDamageNumbers(ctx, L, h, enc, view);
  drawPopups(ctx, L, h, enc, view);
  // 맞은 순간 화면 가장자리가 붉게 번쩍인다
  if (heroAge < 320) drawHurtVignette(ctx, w, h, (1 - heroAge / 320) * 0.45);
}

function latest(list: readonly FxView[], pred: (f: FxView) => boolean): FxView | null {
  for (let i = list.length - 1; i >= 0; i--) if (pred(list[i])) return list[i];
  return null;
}

// ---- 기본 도형 --------------------------------------------------------------

function text(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  bold = false,
  baseline: CanvasTextBaseline = 'top',
): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function panel(ctx: CanvasRenderingContext2D, r: Rect, alpha = 0.6, border = 'rgba(255,255,255,0.12)'): void {
  ctx.fillStyle = `rgba(10,9,16,${alpha})`;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, color: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}

function cdOverlay(ctx: CanvasRenderingContext2D, r: Rect, ratio: number): void {
  if (ratio <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(r.x, r.y, r.w, r.h * Math.min(1, ratio));
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, width: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

// ---- 배경과 상대 ------------------------------------------------------------

function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createRadialGradient(w / 2, h * 0.45, h * 0.05, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#2e2a3f');
  g.addColorStop(1, '#09080d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 바닥과 기둥 (임시 배경)
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 6; i++) ctx.fillRect(w * (0.08 + i * 0.17), h * 0.12, w * 0.035, h * 0.6);
}

function enemyGeom(L: CombatLayout, h: number, dist: number): { cx: number; ground: number; size: number } {
  const f = dist <= 1 ? 1 : dist === 2 ? 0.8 : 0.62;
  return { cx: L.enemyX, ground: L.enemyGround - (dist - 1) * h * 0.05, size: L.enemySize * f };
}

function drawFigure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  ground: number,
  size: number,
  color: string,
  glyph: string,
  silhouette: boolean,
  casting: boolean,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, ground, size * 0.34, size * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  if (casting) {
    // shadowBlur는 모바일에서 무거워서 반투명 테두리로 대신한다
    ctx.fillStyle = 'rgba(255,106,58,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, ground - size * 0.4, size * 0.34, size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = silhouette ? '#1b1826' : color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, size * 0.012);
  ctx.beginPath();
  ctx.ellipse(cx, ground - size * 0.38, size * 0.26, size * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  if (silhouette) ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, ground - size * 0.86, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  if (silhouette) ctx.stroke();
  ctx.fillStyle = '#ff4a4a';
  for (const dx of [-0.06, 0.06]) {
    ctx.beginPath();
    ctx.arc(cx + size * dx, ground - size * 0.88, size * 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!silhouette) text(ctx, glyph, cx, ground - size * 0.4, size * 0.2, 'rgba(16,16,24,0.85)', 'center', true, 'middle');
  ctx.restore();
}

function drawEnemies(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, state: GameState, enc: Encounter, view: CombatView, hitAge: number): void {
  const g0 = enemyGeom(L, h, enc.distance);
  // 맞은 직후 좌우로 흔들린다
  const shake = hitAge < 220 ? Math.sin(hitAge / 16) * g0.size * 0.04 * (1 - hitAge / 220) : 0;
  const g = { ...g0, cx: g0.cx + shake };
  const followers = enc.followerIds.map((id) => state.monsters[id]).filter((m) => m.alive);
  followers.slice(0, 4).forEach((m, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2) + 1;
    const def = MONSTERS[m.kind];
    drawFigure(ctx, g.cx + side * k * g.size * 0.5, g.ground - h * 0.04, g.size * 0.55, def.color, def.glyph, true, m.castingCheckId !== -1);
  });
  const leader = state.monsters[enc.leaderId];
  const def = MONSTERS[leader.kind];
  drawFigure(ctx, g.cx, g.ground, g.size, def.color, def.glyph, false, leader.castingCheckId !== -1);
  if (hitAge < 160) {
    // 흰 번쩍임
    ctx.save();
    ctx.globalAlpha = (1 - hitAge / 160) * 0.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(g.cx, g.ground - g.size * 0.38, g.size * 0.27, g.size * 0.39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(g.cx, g.ground - g.size * 0.86, g.size * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const headY = g.ground - g.size * 1.08;
  if (leader.groggy > 0) {
    text(ctx, `★ 그로기 ${((leader.groggy * TICK_MS) / 1000).toFixed(1)}초 ★`, g.cx, headY - 26 * L.s, 18 * L.s, '#ffd24a', 'center', true);
  }
  if (leader.castingCheckId !== -1) {
    const c = enc.checks.find((x) => x.id === leader.castingCheckId);
    if (c !== undefined) {
      const total = Math.max(1, (c.impactTick - c.startTick) * TICK_MS);
      const prog = (view.simMs - c.startTick * TICK_MS) / total;
      const bw = g.size * 0.9;
      text(ctx, c.name, g.cx, headY - 30 * L.s, 15 * L.s, '#ffb08a', 'center', true);
      bar(ctx, g.cx - bw / 2, headY - 10 * L.s, bw, 7 * L.s, prog, '#ff6a3a');
    }
  }
}

// ---- 정보 패널 --------------------------------------------------------------

function drawTopBar(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter): void {
  const r = L.topBar;
  const s = L.s;
  panel(ctx, r, 0.65);
  const leader = state.monsters[enc.leaderId];
  const def = MONSTERS[leader.kind];
  const members: Monster[] = [leader, ...enc.followerIds.map((id) => state.monsters[id]).filter((m) => m.alive)];
  const tail = members.length > 1 ? `  ·  무리 ${members.length}마리` : '';
  text(ctx, `${def.name}${tail}`, r.x + 10 * s, r.y + 6 * s, 15 * s, '#f0e8ff', 'left', true);
  // 몹 수만큼 칸을 나눈 체력 바 (칸 폭은 각자의 최대 체력 비례)
  const bx = r.x + 10 * s;
  const bw = r.w - 20 * s;
  const by = r.y + 27 * s;
  const bh = 12 * s;
  const total = members.reduce((a, m) => a + m.maxHp, 0);
  let x = bx;
  for (const m of members) {
    const segW = (bw * m.maxHp) / total;
    bar(ctx, x, by, Math.max(1, segW - 3 * s), bh, m.hp / m.maxHp, m === leader ? '#e05555' : '#8f3c3c');
    x += segW;
  }
  const half = (bw - 10 * s) / 2;
  const ly = r.y + 45 * s;
  text(ctx, '체간', bx, ly - 1 * s, 10 * s, '#cbbf8a');
  bar(ctx, bx + 30 * s, ly, half - 30 * s, 7 * s, leader.poise / leader.maxPoise, leader.groggy > 0 ? '#ffd24a' : '#c9a640');
  text(ctx, '행동', bx + half + 10 * s, ly - 1 * s, 10 * s, '#a9a6c2');
  bar(ctx, bx + half + 40 * s, ly, half - 30 * s, 7 * s, leader.combatGauge / GAUGE_MAX, '#8b84c9');
}

function drawInfo(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter): void {
  const r = L.info;
  const s = L.s;
  panel(ctx, r, 0.55);
  const leader = state.monsters[enc.leaderId];
  const def = MONSTERS[leader.kind];
  const guard = effectiveGuard(state, leader);
  const diff = def.difficulty >= 30 ? '어려움' : def.difficulty >= 15 ? '보통' : '쉬움';
  const lines = [
    `등급  일반`,
    `특성  ${def.traits.join(' · ')}`,
    `사거리  ${def.minRange}~${def.maxRange}`,
    `방어 숙련도  ${guard}% (기본 ${def.guardPct}%)`,
    `체간  ${leader.poise} / ${leader.maxPoise}`,
    `대응 난이도  ${diff}`,
    `후위  ${enc.followerIds.length}마리`,
  ];
  text(ctx, '상대 정보', r.x + 10 * s, r.y + 8 * s, 14 * s, '#f0e8ff', 'left', true);
  lines.forEach((ln, i) => text(ctx, ln, r.x + 10 * s, r.y + (32 + i * 22) * s, 12 * s, '#cfcbe0'));
}

function drawLog(ctx: CanvasRenderingContext2D, L: CombatLayout, lines: readonly string[]): void {
  const r = L.log;
  const s = L.s;
  panel(ctx, r, 0.35, 'rgba(255,255,255,0.06)');
  const lh = 18 * s;
  const n = Math.max(1, Math.floor((r.h - 8 * s) / lh));
  lines.slice(-n).forEach((ln, i, arr) => {
    const alpha = 0.45 + (0.55 * (i + 1)) / arr.length;
    text(ctx, ln, r.x + 8 * s, r.y + 6 * s + i * lh, 12 * s, `rgba(232,230,242,${alpha})`);
  });
}

function drawDistance(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter): void {
  const r = L.distance;
  const s = L.s;
  const w = currentWeapon(state.hero);
  text(ctx, `거리 ${enc.distance}  ·  ${w.name} 사거리 ${w.minRange}~${w.maxRange}`, r.x + r.w / 2, r.y - 18 * s, 12 * s, '#e8e6f2', 'center');
  const cw = r.w / 3;
  for (let i = 0; i < 3; i++) {
    const on = enc.distance === i + 1;
    const inRange = i + 1 >= w.minRange && i + 1 <= w.maxRange;
    ctx.fillStyle = on ? '#ffd24a' : inRange ? 'rgba(90,160,255,0.25)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(r.x + i * cw + 2 * s, r.y, cw - 4 * s, r.h);
    text(ctx, DIST_LABEL[i], r.x + i * cw + cw / 2, r.y + r.h / 2, 13 * s, on ? '#1a1520' : '#cfcbe0', 'center', on, 'middle');
  }
}

function drawPortrait(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, now: number): void {
  const r = L.portrait;
  const s = L.s;
  const h = state.hero;
  const cls = CLASSES[h.classId];
  const ready = heroReady(h);
  panel(ctx, r, 0.7, ready ? `rgba(255,210,74,${0.5 + 0.4 * Math.sin(now / 140)})` : 'rgba(255,255,255,0.12)');
  const av = r.h - 16 * s;
  ctx.fillStyle = cls.color;
  ctx.fillRect(r.x + 8 * s, r.y + 8 * s, av, av);
  text(ctx, cls.short, r.x + 8 * s + av / 2, r.y + 8 * s + av / 2, av * 0.5, 'rgba(255,255,255,0.9)', 'center', true, 'middle');
  const x = r.x + av + 18 * s;
  const bw = r.w - av - 28 * s;
  text(ctx, cls.name, x, r.y + 8 * s, 15 * s, '#f0e8ff', 'left', true);
  text(ctx, `${h.hp} / ${h.maxHp}`, x + bw, r.y + 10 * s, 12 * s, '#f0b0b0', 'right');
  bar(ctx, x, r.y + 30 * s, bw, 11 * s, h.hp / h.maxHp, '#4fbf6f');
  text(ctx, ready ? '행동!' : '행동', x, r.y + 46 * s, 10 * s, ready ? '#ffd24a' : '#a9a6c2', 'left', ready);
  bar(ctx, x + 28 * s, r.y + 48 * s, bw - 28 * s, 7 * s, h.combatGauge / GAUGE_MAX, ready ? '#ffd24a' : '#5aa0ff');
  if (UI.compact) return; // 작은 화면은 체력·게이지만
  const st = h.stats;
  text(ctx, `민첩 ${st.agi} · 재주 ${st.dex} · 힘 ${st.str} · 활력 ${st.vit}`, x, r.y + 66 * s, 11 * s, '#cfcbe0');
  const wpn = currentWeapon(h);
  text(ctx, `무기 ${wpn.name} (사거리 ${wpn.minRange}~${wpn.maxRange})`, x, r.y + 84 * s, 11 * s, '#cfcbe0');
  text(ctx, `방어도 ${h.gear.armor} (-${h.gear.armorPct}%) · 장비 코스트 ${h.gear.equipCost}`, x, r.y + 102 * s, 11 * s, '#9d99b5');
}

/** 행동 버튼 4개: 게이지가 차면 쓸 수 있는 버튼이 금색으로 빛나고, 덜 찼으면 아래에서 차오르는 게이지가 보인다 */
function drawActions(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const h = state.hero;
  const w = currentWeapon(h);
  const info = heroActionInfo(state, enc);
  const ready = heroReady(h);
  const pulse = 0.55 + 0.45 * Math.sin(view.realMs / 120);
  const cds: Partial<Record<HeroAction, { cd: number; max: number }>> = {
    classSkill: { cd: h.skillCds[CLASSES[h.classId].classSkill], max: effectiveCd(h, CLASSES[h.classId].classSkill) },
    weaponSkill: { cd: h.skillCds[w.skill], max: effectiveCd(h, w.skill) },
  };
  ACTION_ORDER.forEach((act, i) => {
    const r = L.actions[i];
    const a = info[act];
    const usable = ready && a.ok;
    panel(ctx, r, 0.82, usable ? `rgba(255,210,74,${pulse})` : 'rgba(255,255,255,0.15)');
    if (!ready) {
      // 게이지가 차오르는 중: 아래에서부터 채운다
      ctx.fillStyle = 'rgba(90,160,255,0.18)';
      const fh = r.h * (h.combatGauge / GAUGE_MAX);
      ctx.fillRect(r.x, r.y + r.h - fh, r.w, fh);
    }
    if (usable) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,210,74,${pulse})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      ctx.restore();
    }
    ctx.save();
    if (!a.ok) ctx.globalAlpha = 0.45;
    text(ctx, ACTION_TAG[i], r.x + 5 * s, r.y + 4 * s, 9 * s, usable ? '#ffe9a8' : '#9d99b5');
    const parts = a.label.split(' ');
    const fs = (UI.compact ? 13 : 12) * s;
    parts.forEach((p, k) => text(ctx, p, r.x + r.w / 2, r.y + r.h * 0.3 + k * (fs + 2), fs, '#f0e8ff', 'center', true));
    text(ctx, a.note, r.x + r.w / 2, r.y + r.h - 14 * s, 9 * s, a.ok ? '#a9a6c2' : '#ff9a9a', 'center');
    ctx.restore();
    const cd = cds[act];
    if (cd !== undefined && cd.cd > 0) cdOverlay(ctx, r, cd.cd / cd.max);
    if (!UI.touch) text(ctx, ACTION_KEY[i], r.x + r.w - 5 * s, r.y + 4 * s, 9 * s, '#8d89a5', 'right');
    // 눌림 효과
    if (view.pressed !== null && view.pressed.index === i) {
      const age = view.realMs - view.pressed.at;
      if (age < 220) {
        ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - age / 220)})`;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }
  });
  // 지금 상황 한 줄
  const top = Math.min(...L.actions.map((r) => r.y));
  const left = Math.min(...L.actions.map((r) => r.x));
  const msg = ready ? '▶ 내 차례: 행동을 고르세요' : `행동 게이지 ${Math.floor((h.combatGauge / GAUGE_MAX) * 100)}%  ·  다 차면 직접 고른다`;
  // 작은 화면은 행동 버튼 위가 후퇴 버튼이라 내 초상화 위에 띄운다
  const tx = UI.compact ? L.portrait.x : left;
  const ty = UI.compact ? L.portrait.y - 20 : top - 18 * s;
  text(ctx, msg, tx, ty, (ready ? 13 : 11) * s, ready ? `rgba(255,210,74,${0.6 + 0.4 * pulse})` : '#9d99b5', 'left', ready);
}

function drawButtons(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const h = state.hero;
  const active = activeCheck(state);
  const cur = currentWeapon(h);
  const other = WEAPONS[h.weapons[h.weaponIdx === 0 ? 1 : 0]];

  // 스왑
  const pulse = active !== null && active.type === 'swap';
  panel(ctx, L.swap, 0.75, pulse ? '#5aa0ff' : 'rgba(255,255,255,0.15)');
  if (pulse) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(view.realMs / 90);
    ctx.strokeStyle = '#5aa0ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(L.swap.x - 2, L.swap.y - 2, L.swap.w + 4, L.swap.h + 4);
    ctx.restore();
  }
  text(ctx, '⇄ 스왑', L.swap.x + L.swap.w / 2, L.swap.y + L.swap.h * 0.16, (UI.compact ? 18 : 15) * s, '#f0e8ff', 'center', true);
  text(ctx, `${cur.name} → ${other.name}`, L.swap.x + L.swap.w / 2, L.swap.y + L.swap.h * 0.56, 11 * s, '#cfcbe0', 'center');
  if (!UI.touch) text(ctx, 'E', L.swap.x + L.swap.w - 6 * s, L.swap.y + L.swap.h - 14 * s, 10 * s, '#8d89a5', 'right');
  cdOverlay(ctx, L.swap, h.swapCd / 20);

  // 소모품
  const itemBtn = (r: Rect, label: string, count: number, key: string): void => {
    panel(ctx, r, 0.75);
    ctx.save();
    if (count <= 0) ctx.globalAlpha = 0.35;
    text(ctx, label, r.x + r.w / 2, r.y + r.h * 0.17, 13 * s, '#f0e8ff', 'center', true);
    text(ctx, `×${count}`, r.x + r.w / 2, r.y + r.h * 0.52, 14 * s, '#cfcbe0', 'center');
    ctx.restore();
    if (!UI.touch) text(ctx, key, r.x + r.w - 6 * s, r.y + r.h - 14 * s, 10 * s, '#8d89a5', 'right');
    cdOverlay(ctx, r, h.itemCd / 10);
  };
  itemBtn(L.axe, '손도끼', bagCount(state, 'axe'), '2');
  itemBtn(L.potion, '물약', bagCount(state, 'potion'), '1');

  // 후퇴
  panel(ctx, L.retreat, 0.75, 'rgba(255,120,120,0.4)');
  text(ctx, '후퇴', L.retreat.x + L.retreat.w / 2, L.retreat.y + L.retreat.h * 0.15, 16 * s, '#ffd0d0', 'center', true);
  text(ctx, `성공 ${retreatChance(state, enc)}%`, L.retreat.x + L.retreat.w / 2, L.retreat.y + L.retreat.h * 0.52, 12 * s, '#cfcbe0', 'center');
  if (!UI.touch) text(ctx, 'X', L.retreat.x + L.retreat.w - 6 * s, L.retreat.y + L.retreat.h - 14 * s, 10 * s, '#8d89a5', 'right');
  cdOverlay(ctx, L.retreat, h.retreatCd / 50);
}

// ---- 스킬체크 ---------------------------------------------------------------

function drawCheckOverlay(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, state: GameState, enc: Encounter, view: CombatView): void {
  const c = activeCheck(state);
  if (c === null) return;
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const cx = g.cx;
  const cy = g.ground - g.size * 0.5;
  const R0 = 46 * s;
  const color = TYPE_COLOR[c.type];
  const now = view.simMs;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, R0 * 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ring(ctx, cx, cy, R0, color, 4 * s);

  const approach = (targetMs: number, leadMs: number): void => {
    const t = (targetMs - now) / Math.max(1, leadMs);
    if (t < -0.25) return;
    ring(ctx, cx, cy, R0 + Math.max(0, t) * R0 * 2.4, color, 3 * s, t < 0 ? 0.4 : 0.95);
  };

  if (c.type === 'multi') {
    const beats = beatTimesMs(c);
    const i = Math.min(view.beatGrades.length, beats.length - 1);
    const prev = i === 0 ? c.startTick * TICK_MS : beats[i - 1];
    approach(beats[i], beats[i] - prev);
    for (let k = 0; k < beats.length; k++) {
      const gk = view.beatGrades[k];
      ctx.beginPath();
      ctx.arc(cx + (k - (beats.length - 1) / 2) * 20 * s, cy + R0 + 22 * s, 6 * s, 0, Math.PI * 2);
      ctx.fillStyle = gk !== undefined ? GRADE_COLOR[gk] : k === i ? color : '#444050';
      ctx.fill();
    }
  } else {
    approach(c.impactTick * TICK_MS, (c.impactTick - c.startTick) * TICK_MS);
  }

  if (c.type === 'swipe') {
    const sign = c.dir === 'left' ? -1 : 1;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(cx - sign * R0 * 0.55, cy);
    ctx.lineTo(cx + sign * R0 * 0.45, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + sign * R0 * 0.7, cy);
    ctx.lineTo(cx + sign * R0 * 0.35, cy - R0 * 0.3);
    ctx.lineTo(cx + sign * R0 * 0.35, cy + R0 * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const label =
    c.type === 'swap'
      ? '스왑!  (E 또는 스왑 버튼)'
      : c.type === 'swipe'
        ? c.dir === 'left'
          ? '← 왼쪽으로 드래그  (A / ←)'
          : '오른쪽으로 드래그 →  (D / →)'
        : c.type === 'multi'
          ? `박자에 맞춰 연속 터치 ×${c.beats}  (Space)`
          : c.type === 'parry'
            ? '받아치기!  타이밍에 터치 (Space)'
            : '지원 공격 · 터치 (Space)';
  text(ctx, label, cx, cy - R0 * 3.6, 18 * s, color, 'center', true);
  text(ctx, c.name, cx, cy + R0 + (c.type === 'multi' ? 38 : 14) * s, 13 * s, '#e8e6f2', 'center');
  const waiting = enc.checks.filter((x) => x.grade === null).length - 1;
  if (waiting > 0) text(ctx, `대기 ${waiting}`, cx + R0 * 1.4, cy - R0, 12 * s, '#cfcbe0', 'left');
}

function drawPopups(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const baseY = g.ground - g.size * 0.5 - 46 * s * 2.2;
  view.popups.forEach((p, i) => {
    const life = (p.until - view.realMs) / (p.until - p.born);
    if (life <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, life * 1.5);
    const y = baseY - (1 - life) * 24 * s - i * 6 * s;
    text(ctx, p.text, g.cx, y, 36 * s, p.color, 'center', true, 'middle');
    if (p.sub !== '') text(ctx, p.sub, g.cx, y + 30 * s, 18 * s, '#ffffff', 'center', true, 'middle');
    ctx.restore();
  });
}

// ---- 타격 연출 --------------------------------------------------------------

/** 내가 쓴 행동: 가운데 위에 기술 이름, 근접은 베기 궤적, 원거리는 화살 궤적 */
function drawCastFx(ctx: CanvasRenderingContext2D, L: CombatLayout, w: number, h: number, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const cy = g.ground - g.size * 0.5;
  for (const f of view.fx) {
    const age = view.realMs - f.born;
    if (f.target === 'enemy' && f.kind === 'cast' && age < 700) {
      const t = age / 700;
      // 기술 이름: 커지며 나타났다가 흐려진다
      ctx.save();
      ctx.globalAlpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const size = (UI.compact ? 22 : 28) * s * (t < 0.15 ? 0.7 + 2 * t : 1);
      text(ctx, f.label, w / 2, L.topBar.y + L.topBar.h + 24 * s, size, '#fff3c4', 'center', true);
      ctx.restore();
      if (f.label === '다가가기' || f.label === '물러나기' || age > 260) continue;
      const k = age / 260;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.lineCap = 'round';
      if (f.ranged === true) {
        // 화살: 아래(나)에서 상대로
        const sx = w / 2;
        const sy = h - 10;
        const ex = g.cx;
        const ey = cy;
        const hx = sx + (ex - sx) * Math.min(1, k * 1.6);
        const hy = sy + (ey - sy) * Math.min(1, k * 1.6);
        ctx.strokeStyle = '#dff1ff';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(sx + (hx - sx) * 0.6, sy + (hy - sy) * 0.6);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      } else {
        // 베기: 상대를 가로지르는 호 두 줄
        ctx.strokeStyle = '#ffffff';
        for (const [off, lw] of [
          [0, 7],
          [g.size * 0.08, 3],
        ] as const) {
          ctx.lineWidth = lw * s;
          ctx.beginPath();
          ctx.arc(g.cx - g.size * 0.35, cy - g.size * 0.35 + off, g.size * 0.7, Math.PI * 0.05, Math.PI * 0.05 + Math.PI * 0.45 * Math.min(1, k * 2.2));
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 상대가 나를 때림: 상대에게서 아래로 붉은 궤적
    if (f.target === 'hero' && f.kind === 'hit' && age < 220) {
      ctx.save();
      ctx.globalAlpha = 1 - age / 220;
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 5 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.cx, cy);
      ctx.lineTo(L.portrait.x + L.portrait.w / 2, L.portrait.y + 10);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** 피해 숫자: 상대 머리 위(내가 준 피해)와 내 초상화 위(받은 피해·회복·회피) */
function drawDamageNumbers(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const headY = g.ground - g.size * 1.0;
  let ei = 0;
  let hi = 0;
  for (const f of view.fx) {
    const age = view.realMs - f.born;
    if (age >= FX_LIFE_MS || f.kind === 'cast') continue;
    const t = age / FX_LIFE_MS;
    const rise = t * 46 * s;
    ctx.save();
    ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    if (f.target === 'enemy') {
      const x = g.cx + ((ei % 3) - 1) * g.size * 0.28;
      ei++;
      const pop = age < 120 ? 1.4 - (age / 120) * 0.4 : 1;
      const big = f.kind === 'crit';
      const color = big ? '#ffb347' : f.kind === 'blocked' ? '#a9a6c2' : '#ffffff';
      outlinedText(ctx, `${f.amount}${big ? '!' : ''}`, x, headY - rise, (big ? 34 : 26) * s * pop, color);
      if (f.kind !== 'hit') outlinedText(ctx, big ? '치명타' : '막힘', x, headY - rise + 24 * s, 13 * s, color);
    } else {
      const x = L.portrait.x + L.portrait.w * 0.6 + (hi % 2) * 40 * s;
      hi++;
      const y = L.portrait.y - 8 * s - rise;
      if (f.kind === 'heal') outlinedText(ctx, `+${f.amount}`, x, y, 24 * s, '#6fe08a');
      else if (f.kind === 'evade') outlinedText(ctx, '회피!', x, y, 20 * s, '#7fd8ff');
      else {
        outlinedText(ctx, `-${f.amount}`, x, y, 26 * s, '#ff6a6a');
        outlinedText(ctx, f.label, x, y + 22 * s, 12 * s, '#ffc0c0');
      }
    }
    ctx.restore();
  }
}

function outlinedText(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `bold ${fontPx(size)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** 맞은 순간 화면 가장자리 붉은 테두리 (흐림 효과 없이 그라디언트 띠 4개) */
function drawHurtVignette(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number): void {
  const band = Math.min(w, h) * 0.12;
  const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number): void => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(255,40,40,${alpha})`);
    g.addColorStop(1, 'rgba(255,40,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, 0, band, 0, 0, w, band);
  edge(0, h, 0, h - band, 0, h - band, w, band);
  edge(0, 0, band, 0, 0, 0, band, h);
  edge(w, 0, w - band, 0, w - band, 0, band, h);
}
