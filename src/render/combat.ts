// 전투 화면 (임시 그림). 배경 위 중앙에 상대를 크게, 둘레에 정보와 버튼을 배치한다.
import { activeCheck, beatTimesMs } from '../judge';
import { GAUGE_MAX, TICK_MS } from '../sim/constants';
import { currentWeapon, effectiveCd, effectiveGuard, planHeroAction, retreatChance } from '../sim/combat';
import { CLASSES, MONSTERS, SKILLS, WEAPONS, type CheckType, type Grade } from '../sim/data';
import { bagCount } from '../sim/inventory';
import type { Encounter, GameState, Monster } from '../sim/types';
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
}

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
  drawBackground(ctx, w, h);
  drawEnemies(ctx, L, h, state, enc, view);
  drawTopBar(ctx, L, state, enc);
  // 페이즈와 붕괴 시간은 전투 중에도 항상 보인다
  const pad = 12 * L.s;
  drawPhaseBadge(ctx, { x: pad, y: L.topBar.y, w: L.topBar.x - pad * 2, h: 30 * L.s }, 12 * L.s, state, view.realMs);
  drawInfo(ctx, L, state, enc);
  drawLog(ctx, L, view.logLines);
  drawDistance(ctx, L, state, enc);
  drawPortrait(ctx, L, state);
  drawSkills(ctx, L, state, enc);
  drawButtons(ctx, L, state, enc, view);
  drawCheckOverlay(ctx, L, h, state, enc, view);
  drawPopups(ctx, L, h, enc, view);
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

function drawEnemies(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, state: GameState, enc: Encounter, view: CombatView): void {
  const g = enemyGeom(L, h, enc.distance);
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
  const plan = planHeroAction(state, enc);
  const planText =
    plan.kind === 'skill'
      ? SKILLS[plan.id].name
      : plan.kind === 'backstep'
        ? '뒤로 물러나기'
        : plan.kind === 'approach'
          ? '다가가기'
          : plan.penaltyPct < 100
            ? '기본 공격 (너무 가까움: 피해 절반)'
            : '기본 공격';
  text(ctx, `거리 ${enc.distance}  ·  ${w.name} 사거리 ${w.minRange}~${w.maxRange}  ·  다음 행동: ${planText}`, r.x + r.w / 2, r.y - 18 * s, 12 * s, '#e8e6f2', 'center');
  const cw = r.w / 3;
  for (let i = 0; i < 3; i++) {
    const on = enc.distance === i + 1;
    const inRange = i + 1 >= w.minRange && i + 1 <= w.maxRange;
    ctx.fillStyle = on ? '#ffd24a' : inRange ? 'rgba(90,160,255,0.25)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(r.x + i * cw + 2 * s, r.y, cw - 4 * s, r.h);
    text(ctx, DIST_LABEL[i], r.x + i * cw + cw / 2, r.y + r.h / 2, 13 * s, on ? '#1a1520' : '#cfcbe0', 'center', on, 'middle');
  }
}

function drawPortrait(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState): void {
  const r = L.portrait;
  const s = L.s;
  const h = state.hero;
  const cls = CLASSES[h.classId];
  panel(ctx, r, 0.7);
  const av = r.h - 16 * s;
  ctx.fillStyle = cls.color;
  ctx.fillRect(r.x + 8 * s, r.y + 8 * s, av, av);
  text(ctx, cls.short, r.x + 8 * s + av / 2, r.y + 8 * s + av / 2, av * 0.5, 'rgba(255,255,255,0.9)', 'center', true, 'middle');
  const x = r.x + av + 18 * s;
  const bw = r.w - av - 28 * s;
  text(ctx, cls.name, x, r.y + 8 * s, 15 * s, '#f0e8ff', 'left', true);
  text(ctx, `${h.hp} / ${h.maxHp}`, x + bw, r.y + 10 * s, 12 * s, '#f0b0b0', 'right');
  bar(ctx, x, r.y + 30 * s, bw, 11 * s, h.hp / h.maxHp, '#4fbf6f');
  text(ctx, '행동', x, r.y + 46 * s, 10 * s, '#a9a6c2');
  bar(ctx, x + 28 * s, r.y + 48 * s, bw - 28 * s, 7 * s, h.combatGauge / GAUGE_MAX, '#5aa0ff');
  const st = h.stats;
  text(ctx, `민첩 ${st.agi} · 재주 ${st.dex} · 힘 ${st.str} · 활력 ${st.vit}`, x, r.y + 66 * s, 11 * s, '#cfcbe0');
  const wpn = currentWeapon(h);
  text(ctx, `무기 ${wpn.name} (사거리 ${wpn.minRange}~${wpn.maxRange})`, x, r.y + 84 * s, 11 * s, '#cfcbe0');
  text(ctx, `방어도 ${h.gear.armor} (-${h.gear.armorPct}%) · 장비 코스트 ${h.gear.equipCost}`, x, r.y + 102 * s, 11 * s, '#9d99b5');
}

function drawSkills(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter): void {
  const s = L.s;
  const h = state.hero;
  const w = currentWeapon(h);
  const plan = planHeroAction(state, enc);
  const classSkill = CLASSES[h.classId].classSkill;
  const icons = [
    { tag: '직업', name: SKILLS[classSkill].name, range: `${SKILLS[classSkill].minRange}~${SKILLS[classSkill].maxRange}`, cd: h.skillCds[classSkill], max: effectiveCd(h, classSkill), next: plan.kind === 'skill' && plan.id === classSkill },
    { tag: '무기', name: SKILLS[w.skill].name, range: `${SKILLS[w.skill].minRange}~${SKILLS[w.skill].maxRange}`, cd: h.skillCds[w.skill], max: effectiveCd(h, w.skill), next: plan.kind === 'skill' && plan.id === w.skill },
    { tag: '평타', name: '기본 공격', range: `${w.minRange}~${w.maxRange}`, cd: 0, max: 1, next: plan.kind === 'basic' },
  ];
  icons.forEach((ic, i) => {
    const r = L.skills[i];
    panel(ctx, r, 0.75, ic.next ? '#ffd24a' : 'rgba(255,255,255,0.15)');
    if (ic.next) {
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    }
    text(ctx, ic.tag, r.x + 4 * s, r.y + 3 * s, 9 * s, '#9d99b5');
    const parts = ic.name.split(' ');
    parts.forEach((p, k) => text(ctx, p, r.x + r.w / 2, r.y + r.h * 0.36 + k * 14 * s, 12 * s, '#f0e8ff', 'center', true));
    text(ctx, `거리 ${ic.range}`, r.x + r.w / 2, r.y + r.h - 14 * s, 9 * s, '#a9a6c2', 'center');
    cdOverlay(ctx, r, ic.cd / ic.max);
    if (ic.cd > 0) text(ctx, ((ic.cd * TICK_MS) / 1000).toFixed(1), r.x + r.w / 2, r.y + r.h / 2, 16 * s, '#ffffff', 'center', true, 'middle');
  });
  text(ctx, '예약 순서대로 자동 사용', L.skills[0].x, L.skills[0].y - 16 * s, 10 * s, '#9d99b5');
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
