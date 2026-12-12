// 전투 화면 (임시 그림). 배경 위 중앙에 상대를 크게, 둘레에 정보와 버튼을 배치한다.
// 행동 게이지가 차면 행동 버튼 4개가 빛나고 플레이어가 고른다. 맞고 때릴 때마다 피해 숫자·번쩍임·흔들림·기술 이름을 띄운다.
import { defOf } from '../sim/monsters';
import { activeCheck, beatTimesMs } from '../judge';
import { GAUGE_MAX, REDUCTION_PCT, TICK_MS } from '../sim/constants';
import { currentWeapon, effectiveCd, effectiveGuard, heroActionInfo, heroReady, retreatChance } from '../sim/combat';
import { CLASSES, DEBUFF_COLOR, DEBUFF_LABEL, TIER_COLOR, WEAPONS, type CheckType, type Grade } from '../sim/data';
import { ITEM_BASES } from '../sim/items';
import { bagCount } from '../sim/inventory';
import type { CombatFx, Debuff, Encounter, GameState, Hero, HeroAction, Monster } from '../sim/types';
import { combatLayout, FONT, fontPx, UI, type CombatLayout, type Rect } from './layout';
import { drawPhaseBadge } from './overlays';
import { drawFaceFrame, drawHeroFace } from './portrait';
import { meter, pressFx, roundRect } from './theme';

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
  /** 연속 터치에서 지금까지 판정된 박자 */
  beatGrades: readonly Grade[];
  /** 최근 전투 연출 (born: 실제 시각 ms) */
  fx: readonly FxView[];
  /** 방금 누른 행동 버튼 (눌림 효과) */
  pressed: { index: number; at: number } | null;
}

export type FxView = CombatFx & { born: number };

/**
 * 행동 버튼 순서 (layout.actions와 같은 순서): 기본 공격 · 직업 스킬 1 · 무기 스킬 · 직업 스킬 2.
 * 근접 무기는 기본 공격이 사거리 밖이면 다가가므로 넷째 칸을 직업 스킬 2로 쓰고, 원거리 무기는 물러나기
 */
export function actionOrder(h: Hero): readonly HeroAction[] {
  return currentWeapon(h).ranged ? ['basic', 'classSkill', 'weaponSkill', 'move'] : ['basic', 'classSkill', 'weaponSkill', 'classSkill2'];
}
const ACTION_KEY = ['Q', 'W', 'R', 'F'];
const TAG: Record<HeroAction, string> = { basic: '공격', classSkill: '직업 1', classSkill2: '직업 2', weaponSkill: '무기', move: '이동' };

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
  // 보스·네임드만 위쪽에 큰 체력바, 일반 몹은 머리 옆 작은 판 하나만
  const ld = defOf(state, state.monsters[enc.leaderId]);
  const boss = ld.boss === true || ld.named !== undefined;
  if (boss) drawTopBar(ctx, L, state, enc);
  // 페이즈와 붕괴 시간은 전투 중에도 항상 보인다
  const pad = 12 * L.s;
  if (state.rival === null) drawPhaseBadge(ctx, { x: pad, y: L.topBar.y, w: L.topBar.x - pad * 2, h: 30 * L.s }, 12 * L.s, state, view.realMs);
  drawDistance(ctx, L, state, enc);
  // 맞으면 내 초상화가 흔들린다
  const heroAge = lastHeroHit === null ? 9999 : now - lastHeroHit.born;
  ctx.save();
  if (heroAge < 260) ctx.translate(Math.sin(heroAge / 18) * 7 * (1 - heroAge / 260), 0);
  drawPortrait(ctx, L, state, view);
  ctx.restore();
  drawActions(ctx, L, state, enc, view);
  drawButtons(ctx, L, state, enc, view);
  drawCastFx(ctx, L, w, h, enc, view);
  drawShieldFx(ctx, L, h, enc, view);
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

function panel(ctx: CanvasRenderingContext2D, r: Rect, alpha = 0.6, border = 'rgba(168,131,76,0.45)'): void {
  ctx.save();
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, `rgba(40,32,24,${alpha})`);
  g.addColorStop(1, `rgba(14,11,8,${alpha})`);
  ctx.fillStyle = g;
  roundRect(ctx, r.x, r.y, r.w, r.h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  roundRect(ctx, r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1, 4);
  ctx.stroke();
  ctx.strokeStyle = border;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,226,170,0.08)';
  ctx.fillRect(r.x + 4, r.y + 1, r.w - 8, 1);
  ctx.restore();
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, color: string, key?: string): void {
  meter(ctx, x, y, w, h, ratio, color, key);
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
  g.addColorStop(0, '#3a2a1c');
  g.addColorStop(1, '#080605');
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
  aura: string | null = null,
  now = 0,
): void {
  ctx.save();
  if (aura !== null) {
    // 등급 기운: 엘리트 금빛 · 나이트메어 붉은빛 · 네임드 분홍빛
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.12 * Math.sin(now / 160);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, ground - size * 0.5, size * 0.42, size * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = aura;
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    ctx.stroke();
    ctx.restore();
  }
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

function auraOf(tier: Monster['tier'], named: boolean): string | null {
  if (named) return '#ff8ad8';
  return tier === 'normal' || tier === undefined ? null : TIER_COLOR[tier];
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
    const def = defOf(state, m);
    const fx = g.cx + side * k * g.size * 0.5;
    const fsz = g.size * 0.55;
    const fg = g.ground - h * 0.04;
    drawFigure(ctx, fx, fg, fsz, def.color, def.glyph, true, m.castingCheckId !== -1, auraOf(m.tier, def.named !== undefined), view.realMs);
    // 후위도 머리 위에 작은 행동 막대
    bar(ctx, fx - fsz * 0.2, fg - fsz * 1.1, fsz * 0.4, 4 * L.s, m.combatGauge / GAUGE_MAX, m.combatGauge >= GAUGE_MAX * 0.75 ? '#ff8a3a' : '#a07cff');
  });
  const leader = state.monsters[enc.leaderId];
  const def = defOf(state, leader);
  drawFigure(ctx, g.cx, g.ground, g.size, def.color, def.glyph, false, leader.castingCheckId !== -1, auraOf(leader.tier, def.named !== undefined), view.realMs);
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
  if (def.boss !== true && def.named === undefined) drawHeadBars(ctx, L, g, leader, def.name, followers.length, effectiveGuard(state, leader), view.realMs, leader.tier !== 'normal' ? TIER_COLOR[leader.tier] : null);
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
  const def = defOf(state, leader);
  const members: Monster[] = [leader, ...enc.followerIds.map((id) => state.monsters[id]).filter((m) => m.alive)];
  const tail = members.length > 1 ? `  ·  무리 ${members.length}마리` : '';
  const tag = def.named !== undefined ? '[네임드] ' : def.boss === true && leader.kind !== 'stalker' && leader.kind !== 'rival' ? '[보스] ' : '';
  text(ctx, `${tag}${def.name}${tail}`, r.x + 10 * s, r.y + 6 * s, 15 * s, def.named !== undefined ? '#ffb0e8' : '#ece0c2', 'left', true);
  // 상대 특징은 한 줄로만 (사거리 · 방어 숙련도)
  text(ctx, `사거리 ${def.minRange}~${def.maxRange} · 방어 ${effectiveGuard(state, leader)}%`, r.x + r.w - 10 * s, r.y + 8 * s, 11 * s, '#a89a7c', 'right');
  // 몹 수만큼 칸을 나눈 체력 바 (칸 폭은 각자의 최대 체력 비례)
  const bx = r.x + 10 * s;
  const bw = r.w - 20 * s;
  const by = r.y + 27 * s;
  const bh = 12 * s;
  const total = members.reduce((a, m) => a + m.maxHp, 0);
  let x = bx;
  for (const m of members) {
    const segW = (bw * m.maxHp) / total;
    bar(ctx, x, by, Math.max(1, segW - 3 * s), bh, m.hp / m.maxHp, m === leader ? '#d84a3a' : '#8f3c3c', `combat.mon.${m.id}`);
    x += segW;
  }
  const half = (bw - 10 * s) / 2;
  const ly = r.y + 45 * s;
  text(ctx, '체간', bx, ly - 1 * s, 10 * s, '#cbbf8a');
  bar(ctx, bx + 30 * s, ly, half - 30 * s, 7 * s, leader.poise / leader.maxPoise, leader.groggy > 0 ? '#ffd24a' : '#c9a640');
  text(ctx, '행동', bx + half + 10 * s, ly - 1 * s, 10 * s, '#a89a7c');
  bar(ctx, bx + half + 40 * s, ly, half - 30 * s, 7 * s, leader.combatGauge / GAUGE_MAX, '#8b84c9');
  drawDebuffChips(ctx, leader.debuffs, r.x, r.y + r.h + 4 * s, s, 0);
}

function drawDistance(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter): void {
  const r = L.distance;
  const s = L.s;
  const w = currentWeapon(state.hero);
  text(ctx, `거리 ${enc.distance}  ·  ${w.name} 사거리 ${w.minRange}~${w.maxRange}`, r.x + r.w / 2, r.y - 18 * s, 12 * s, '#e3d6b6', 'center');
  const cw = r.w / 3;
  for (let i = 0; i < 3; i++) {
    const on = enc.distance === i + 1;
    const inRange = i + 1 >= w.minRange && i + 1 <= w.maxRange;
    ctx.fillStyle = on ? '#ffd24a' : inRange ? 'rgba(90,160,255,0.25)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(r.x + i * cw + 2 * s, r.y, cw - 4 * s, r.h);
    text(ctx, DIST_LABEL[i], r.x + i * cw + cw / 2, r.y + r.h / 2, 13 * s, on ? '#1a120c' : '#c9bb98', 'center', on, 'middle');
  }
}

/** 내 얼굴(둠 상태 얼굴처럼 체력에 따라 피범벅이 된다) + 체력 막대 + 행동 게이지. 글자 정보는 두지 않는다 */
function drawPortrait(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, view: CombatView): void {
  const r = L.portrait;
  const s = L.s;
  const h = state.hero;
  const ready = heroReady(h);
  const now = view.realMs;
  panel(ctx, r, 0.75, ready ? `rgba(255,210,74,${0.5 + 0.4 * Math.sin(now / 140)})` : 'rgba(255,255,255,0.12)');
  const pad = 6 * s;
  const face = { x: r.x + pad, y: r.y + pad, w: r.h - pad * 2, h: r.h - pad * 2 };
  drawFaceFrame(ctx, face, h.hp, h.maxHp, now);
  const hurt = latest(view.fx, (f) => f.target === 'hero' && f.kind === 'hit');
  const heal = latest(view.fx, (f) => f.target === 'hero' && f.kind === 'heal');
  drawHeroFace(ctx, face, { hp: h.hp, maxHp: h.maxHp, hurtAge: hurt === null ? 9999 : now - hurt.born, healAge: heal === null ? 9999 : now - heal.born, now });
  const x = face.x + face.w + 10 * s;
  const bw = r.x + r.w - pad - x;
  // 체력: 굵은 막대 + 숫자 (둠처럼 숫자만 크게)
  const hpRatio = h.hp / Math.max(1, h.maxHp);
  const hpColor = hpRatio > 0.6 ? '#4fbf6f' : hpRatio > 0.3 ? '#e0b040' : '#e04a4a';
  text(ctx, `${h.hp}`, x, r.y + pad, 22 * s, hpColor, 'left', true);
  bar(ctx, x, r.y + r.h * 0.48, bw, 12 * s, hpRatio, hpColor, 'combat.hero.hp');
  bar(ctx, x, r.y + r.h * 0.48 + 18 * s, bw, 8 * s, h.combatGauge / GAUGE_MAX, ready ? '#ffd24a' : '#5aa0ff');
  // 내게 걸린 디버프: 초상화 위쪽
  drawDebuffChips(ctx, h.debuffs, r.x, r.y - 22 * s, s, now);
}

/** 디버프 칩: 색 + 이름 + 남은 초 (독은 중첩 수) */
export function drawDebuffChips(ctx: CanvasRenderingContext2D, list: readonly Debuff[] | undefined, x0: number, y: number, s: number, now: number): void {
  let x = x0;
  for (const d of list ?? []) {
    if (d.ticks <= 0) continue;
    const label = `${DEBUFF_LABEL[d.kind]}${d.kind === 'poison' && d.stacks > 1 ? `×${d.stacks}` : ''} ${Math.ceil((d.ticks * TICK_MS) / 1000)}`;
    ctx.font = `bold ${fontPx(10 * s)}px ${FONT}`;
    const w = ctx.measureText(label).width + 12 * s;
    const hgt = 17 * s;
    ctx.save();
    ctx.globalAlpha = d.ticks < 20 ? 0.55 + 0.45 * Math.sin(now / 90) : 1;
    ctx.fillStyle = 'rgba(10,8,6,0.85)';
    roundRect(ctx, x, y, w, hgt, hgt / 2);
    ctx.fill();
    ctx.strokeStyle = DEBUFF_COLOR[d.kind];
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    text(ctx, label, x + w / 2, y + 3 * s, 10 * s, DEBUFF_COLOR[d.kind], 'center', true);
    x += w + 4 * s;
  }
}

/** 행동 버튼 4개: 게이지가 차면 쓸 수 있는 버튼이 금색으로 빛나고, 덜 찼으면 아래에서 차오르는 게이지가 보인다 */
function drawActions(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const h = state.hero;
  const w = currentWeapon(h);
  const info = heroActionInfo(state, enc);
  const ready = heroReady(h);
  const pulse = 0.55 + 0.45 * Math.sin(view.realMs / 120);
  const cs = h.classSkills ?? [CLASSES[h.classId].classSkill];
  const cdOf = (id: (typeof cs)[number] | undefined): { cd: number; max: number } | undefined => (id === undefined ? undefined : { cd: h.skillCds[id], max: effectiveCd(h, id) });
  const cds: Partial<Record<HeroAction, { cd: number; max: number }>> = {
    classSkill: cdOf(cs[0]),
    classSkill2: cdOf(cs[1]),
    weaponSkill: cdOf(w.skill),
  };
  actionOrder(h).forEach((act, i) => {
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
    text(ctx, TAG[act], r.x + 5 * s, r.y + 4 * s, 9 * s, usable ? '#ffe9a8' : '#978a6f');
    const parts = a.label.split(' ');
    const fs = (UI.compact ? 13 : 12) * s;
    parts.forEach((p, k) => text(ctx, p, r.x + r.w / 2, r.y + r.h * 0.3 + k * (fs + 2), fs, '#ece0c2', 'center', true));
    ctx.font = `${fontPx(9 * s)}px ${FONT}`;
    let note = a.note;
    while (note.length > 3 && ctx.measureText(note).width > r.w - 6) note = note.slice(0, -1);
    text(ctx, note === a.note ? note : `${note}…`, r.x + r.w / 2, r.y + r.h - 14 * s, 9 * s, a.ok ? '#d8c08a' : '#ff9a9a', 'center');
    ctx.restore();
    const cd = cds[act];
    if (cd !== undefined && cd.cd > 0) cdOverlay(ctx, r, cd.cd / cd.max);
    pressFx(ctx, r);
    if (!UI.touch) text(ctx, ACTION_KEY[i], r.x + r.w - 5 * s, r.y + 4 * s, 9 * s, '#978a6f', 'right');
    // 눌림 효과
    if (view.pressed !== null && view.pressed.index === i) {
      const age = view.realMs - view.pressed.at;
      if (age < 220) {
        ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - age / 220)})`;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }
  });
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
  text(ctx, '⇄ 스왑', L.swap.x + L.swap.w / 2, L.swap.y + L.swap.h * 0.16, (UI.compact ? 18 : 15) * s, '#ece0c2', 'center', true);
  text(ctx, `${cur.name} → ${other.name}`, L.swap.x + L.swap.w / 2, L.swap.y + L.swap.h * 0.56, 11 * s, '#c9bb98', 'center');
  if (!UI.touch) text(ctx, 'E', L.swap.x + L.swap.w - 6 * s, L.swap.y + L.swap.h - 14 * s, 10 * s, '#978a6f', 'right');
  cdOverlay(ctx, L.swap, h.swapCd / 20);
  pressFx(ctx, L.swap);

  // 소모품
  const itemBtn = (r: Rect, label: string, count: number, key: string): void => {
    panel(ctx, r, 0.75);
    ctx.save();
    if (count <= 0) ctx.globalAlpha = 0.35;
    text(ctx, label, r.x + r.w / 2, r.y + r.h * 0.17, 13 * s, '#ece0c2', 'center', true);
    text(ctx, `×${count}`, r.x + r.w / 2, r.y + r.h * 0.52, 14 * s, '#c9bb98', 'center');
    ctx.restore();
    if (!UI.touch) text(ctx, key, r.x + r.w - 6 * s, r.y + r.h - 14 * s, 10 * s, '#978a6f', 'right');
    cdOverlay(ctx, r, h.itemCd / 10);
    pressFx(ctx, r);
  };
  const thr = CLASSES[h.classId].throwable;
  if (thr !== null) itemBtn(L.axe, ITEM_BASES[thr].short, bagCount(state, thr), '2');
  itemBtn(L.potion, '물약', bagCount(state, 'potion'), '1');

  // 후퇴
  panel(ctx, L.retreat, 0.75, 'rgba(224,98,74,0.6)');
  const duel = state.rival !== null;
  text(ctx, duel ? '항복' : '후퇴', L.retreat.x + L.retreat.w / 2, L.retreat.y + L.retreat.h * 0.15, 16 * s, '#ffd0d0', 'center', true);
  text(ctx, duel ? '결투 포기' : `성공 ${retreatChance(state, enc)}%`, L.retreat.x + L.retreat.w / 2, L.retreat.y + L.retreat.h * 0.52, 12 * s, '#c9bb98', 'center');
  if (!UI.touch) text(ctx, 'X', L.retreat.x + L.retreat.w - 6 * s, L.retreat.y + L.retreat.h - 14 * s, 10 * s, '#978a6f', 'right');
  cdOverlay(ctx, L.retreat, h.retreatCd / 50);
  pressFx(ctx, L.retreat);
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

  // 무엇을 해야 하는지만 짧게 (키 안내는 키보드 화면에서만)
  const key = (k: string): string => (UI.touch ? '' : `  (${k})`);
  const label =
    c.type === 'swap'
      ? `스왑!${key('E')}`
      : c.type === 'swipe'
        ? c.dir === 'left'
          ? `← 왼쪽으로 긋기${key('A / ←')}`
          : `오른쪽으로 긋기 →${key('D / →')}`
        : c.type === 'multi'
          ? `박자마다 터치 ×${c.beats}${key('Space')}`
          : c.type === 'parry'
            ? `받아치기! 타이밍에 터치${key('Space')}`
            : `지원 공격 · 터치${key('Space')}`;
  // 위쪽 체력 막대와 겹치지 않게 그 아래로 내린다
  text(ctx, label, cx, Math.max(L.topBar.y + L.topBar.h + 8 * s, cy - R0 * 3.6), 18 * s, color, 'center', true);
  text(ctx, c.name, cx, cy + R0 + (c.type === 'multi' ? 38 : 14) * s, 13 * s, '#e3d6b6', 'center');
  const waiting = enc.checks.filter((x) => x.grade === null).length - 1;
  if (waiting > 0) text(ctx, `대기 ${waiting}`, cx + R0 * 1.4, cy - R0, 12 * s, '#c9bb98', 'left');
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

/**
 * 상대 머리 오른쪽 작은 판: 체력 막대(숫자) + 행동 게이지. 게이지가 75%를 넘으면 주황으로 맥박치며 "곧 행동"
 * 조우하자마자 상대가 언제 움직일지 눈에 들어오게 한다 (위쪽 띠의 같은 정보를 가까이에 한 번 더)
 */
function drawHeadBars(
  ctx: CanvasRenderingContext2D,
  L: CombatLayout,
  g: { cx: number; ground: number; size: number },
  m: Monster,
  name: string,
  followers: number,
  guard: number,
  now: number,
  tierColor: string | null = null,
): void {
  const s = L.s;
  const bw = Math.max(96 * s, Math.min(150 * s, g.size * 0.46));
  const bx = g.cx + g.size * 0.22 + 12 * s;
  const by = g.ground - g.size * 1.02;
  const gauge = m.combatGauge / GAUGE_MAX;
  const casting = m.castingCheckId !== -1;
  const soon = !casting && gauge >= 0.75;
  const pulse = 0.5 + 0.5 * Math.sin(now / 90);
  const ph = 70 * s;
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,6,0.76)';
  roundRect(ctx, bx - 8 * s, by - 8 * s, bw + 16 * s, ph, 5 * s);
  ctx.fill();
  ctx.strokeStyle = soon ? `rgba(255,138,58,${0.5 + 0.5 * pulse})` : 'rgba(168,131,76,0.55)';
  ctx.lineWidth = soon ? 2 : 1;
  ctx.stroke();
  ctx.restore();
  // 이름 (무리면 마릿수) · 방어 숙련. 엘리트·나이트메어는 등급 색
  text(ctx, followers > 0 ? `${name} 외 ${followers}` : name, bx, by - 2 * s, 11 * s, tierColor ?? '#ece0c2', 'left', true);
  text(ctx, `방어 ${guard}%`, bx + bw, by - 1 * s, 9 * s, '#a89a7c', 'right');
  // 체력
  bar(ctx, bx, by + 14 * s, bw, 9 * s, m.hp / m.maxHp, '#d84a3a', `head.hp.${m.id}`);
  text(ctx, `${m.hp}`, bx + bw - 3 * s, by + 14.5 * s, 8.5 * s, '#fff0e8', 'right', true);
  // 체간 (그로기면 금빛)
  bar(ctx, bx, by + 26 * s, bw, 4 * s, m.poise / m.maxPoise, m.groggy > 0 ? '#ffd24a' : '#c9a640');
  // 행동 게이지
  bar(ctx, bx, by + 34 * s, bw, 7 * s, gauge, soon ? '#ff8a3a' : '#a07cff');
  const label = casting ? '시전 중' : soon ? '곧 행동!' : '행동';
  ctx.save();
  if (soon) ctx.globalAlpha = 0.6 + 0.4 * pulse;
  text(ctx, label, bx, by + 44 * s, 10 * s, casting || soon ? '#ffb08a' : '#b9a0ff', 'left', soon || casting);
  ctx.restore();
  drawDebuffChips(ctx, m.debuffs, bx - 8 * s, by - 8 * s + ph + 4 * s, s, now);
}

/** 방패 모양 (윗변이 살짝 휜 카이트 방패) */
function shieldPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.8, cy - r * 0.82);
  ctx.quadraticCurveTo(cx, cy - r * 1.04, cx + r * 0.8, cy - r * 0.82);
  ctx.lineTo(cx + r * 0.8, cy - r * 0.05);
  ctx.quadraticCurveTo(cx + r * 0.74, cy + r * 0.6, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.74, cy + r * 0.6, cx - r * 0.8, cy - r * 0.05);
  ctx.closePath();
}

/**
 * 스왑으로 상대 공격을 막았을 때: 상대 앞에 방패가 튀어나오고, 부딪힌 자리에서 빛 고리와 불꽃이 튄다.
 * Perfect는 금빛 방패 + "완벽 방어", Good은 강철 방패에 금 + "막음". 아래에 줄인 피해 %
 */
function drawShieldFx(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, enc: Encounter, view: CombatView): void {
  const f = latest(view.fx, (x) => x.target === 'hero' && x.check === 'swap' && x.grade !== undefined && x.grade !== 'miss');
  if (f === null) return;
  const age = view.realMs - f.born;
  const LIFE = 900;
  if (age >= LIFE) return;
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const perfect = f.grade === 'perfect';
  const r = Math.max(46 * s, Math.min(110 * s, g.size * 0.26));
  const cx = g.cx;
  const cy = g.ground - g.size * 0.3;
  const pop = age < 110 ? 0.55 + (age / 110) * 0.6 : age < 200 ? 1.15 - ((age - 110) / 90) * 0.15 : 1;
  const alpha = age < 520 ? 1 : 1 - (age - 520) / (LIFE - 520);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  // 부딪힌 빛 고리
  if (age < 420) {
    const k = age / 420;
    ctx.strokeStyle = perfect ? '#fff0b0' : '#d8e8ff';
    ctx.lineWidth = (1 - k) * 10 * s + 1;
    ctx.globalAlpha = Math.max(0, alpha * (1 - k));
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * (0.9 + k * 1.1), 0, Math.PI * 2);
    ctx.stroke();
    // 불꽃
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5 * s;
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + 0.3;
      const d0 = r * (0.95 + k * 0.6);
      const d1 = d0 + r * 0.35 * (1 - k);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * d0, cy - r * 0.2 + Math.sin(a) * d0);
      ctx.lineTo(cx + Math.cos(a) * d1, cy - r * 0.2 + Math.sin(a) * d1);
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, alpha);
  }
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  const grad = ctx.createLinearGradient(0, -r, 0, r);
  if (perfect) {
    grad.addColorStop(0, '#fff2b8');
    grad.addColorStop(0.45, '#e0b040');
    grad.addColorStop(1, '#7a5214');
  } else {
    grad.addColorStop(0, '#eef3fa');
    grad.addColorStop(0.5, '#8c9db4');
    grad.addColorStop(1, '#3c4656');
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  shieldPath(ctx, 3 * s, 5 * s, r);
  ctx.fill();
  ctx.fillStyle = grad;
  shieldPath(ctx, 0, 0, r);
  ctx.fill();
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = perfect ? '#fff6d0' : '#e8eef8';
  ctx.stroke();
  // 가운데 문양 (십자)
  ctx.strokeStyle = perfect ? 'rgba(120,70,10,0.8)' : 'rgba(40,50,70,0.75)';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.lineTo(0, r * 0.62);
  ctx.moveTo(-r * 0.45, -r * 0.18);
  ctx.lineTo(r * 0.45, -r * 0.18);
  ctx.stroke();
  // Good은 금이 간다
  if (!perfect) {
    ctx.strokeStyle = 'rgba(20,24,32,0.85)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(r * 0.35, -r * 0.8);
    ctx.lineTo(r * 0.15, -r * 0.45);
    ctx.lineTo(r * 0.32, -r * 0.2);
    ctx.lineTo(r * 0.1, r * 0.1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const cut = REDUCTION_PCT[f.grade === 'perfect' ? 'perfect' : 'good'];
  outlinedText(ctx, perfect ? '완벽 방어!' : '막음!', cx, cy + r * 1.25, 20 * s, perfect ? '#ffe9a8' : '#dfe8f6');
  outlinedText(ctx, `피해 -${cut}%`, cx, cy + r * 1.25 + 22 * s, 14 * s, '#ffffff');
  ctx.restore();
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
      const color = big ? '#ffb347' : f.kind === 'blocked' ? '#a89a7c' : '#ffffff';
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
