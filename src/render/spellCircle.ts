// 마법사 전용 마법진 룬 그리기 (C안 하이브리드: 버튼 1탭 가이드 + 숙련자 자유 그리기 + 2탭/단축키 빠른 시전).
// 그로기 상태에서는 오망성(☆) 룬을 그려 '비전 붕괴' 피니시를 발동한다.
// 성능 규칙: shadowBlur 미사용 (다중 레이어 선·원으로 광채 표현).
import { currentWeapon, heroActionInfo, heroReady, isCheckPausing } from '../sim/combat';
import { SKILLS } from '../sim/data';
import type { GameState, HeroAction } from '../sim/types';
import { combatLayout, FONT, fontPx, UI, type CombatLayout } from './layout';

export type SpellRune = 'line' | 'triangle' | 'zigzag' | 'circle' | 'star';

export interface Pt {
  x: number;
  y: number;
}

export interface SpellCircleGeom {
  cx: number;
  cy: number;
  r: number;
}

export interface SpellGuideView {
  /** 하단 버튼 1탭으로 고른 가이드 대상 행동 (null이면 자유 그리기 대기) */
  selectedAction: HeroAction | null;
  /** 현재 드래그 중인 마법진 궤적 (화면 좌표) */
  stroke: readonly Pt[];
  /** 직전 룬 인식 실패 등 짧은 안내 */
  feedback: { text: string; color: string; until: number } | null;
}

export const SPELL_RUNE_GLYPH: Readonly<Record<'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2', string>> = {
  basic: '─',
  classSkill: '△',
  weaponSkill: 'Z',
  classSkill2: '○',
};

export const RUNE_LABEL: Readonly<Record<SpellRune, string>> = {
  line: '직선(─)',
  triangle: '삼각형(△)',
  zigzag: '번개(Z)',
  circle: '원(○)',
  star: '오망성(☆)',
};

export function spellRuneForAction(action: HeroAction): SpellRune | null {
  switch (action) {
    case 'basic':
      return 'line';
    case 'classSkill':
      return 'triangle';
    case 'weaponSkill':
      return 'zigzag';
    case 'classSkill2':
      return 'circle';
    default:
      return null;
  }
}

export function spellActionForRune(rune: SpellRune): HeroAction | null {
  switch (rune) {
    case 'line':
      return 'basic';
    case 'triangle':
      return 'classSkill';
    case 'zigzag':
      return 'weaponSkill';
    case 'circle':
      return 'classSkill2';
    default:
      return null;
  }
}

/** 마법사 마법진 중앙 좌표와 반지름 (그리기와 입력 판정이 동일 함수를 공유) */
export function spellCircleGeom(w: number, h: number): SpellCircleGeom {
  const L = combatLayout(w, h);
  const cx = L.enemyX;
  const maxR = Math.min(w * 0.2, h * 0.21, UI.compact ? 86 : 112);
  const r = Math.max(UI.compact ? 64 : 78, maxR);
  const cy = Math.min(L.lane.y - r * 0.72, L.enemyGround - r * 0.85);
  return { cx, cy: Math.max(r + 48 * L.s, cy), r };
}

/** 지금 마법진이 열려 있어야 하는 모드 ('cast' | 'groggy' | null) */
export function mageCircleMode(state: GameState): 'cast' | 'groggy' | null {
  if (state.phase !== 'combat' || state.encounter === null) return null;
  const h = state.hero;
  if (h.classId !== 'mage') return null;
  const enc = state.encounter;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive) return null;
  if (enc.checks.some((c) => c.grade === null)) return null;
  if (leader.groggy > 0 && (leader.groggyHitsLeft ?? 0) > 0) return 'groggy';
  if (currentWeapon(h).dmgType === 'magic' && heroReady(h) && !isCheckPausing(enc)) return 'cast';
  return null;
}

function circleTemplate(steps = 36, ccw = false, phase = 0): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = phase + (ccw ? -1 : 1) * (i / steps) * Math.PI * 2;
    pts.push({ x: Math.cos(a) * 0.74, y: Math.sin(a) * 0.74 });
  }
  return pts;
}

function starVertices(): Pt[] {
  const verts: Pt[] = [];
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
    verts.push({ x: Math.cos(a) * 0.82, y: Math.sin(a) * 0.82 });
  }
  const order = [0, 2, 4, 1, 3, 0];
  return order.map((i) => verts[i]);
}

export function runeGuidePoints(rune: SpellRune): Pt[] {
  switch (rune) {
    case 'line':
      return [
        { x: -0.78, y: 0 },
        { x: 0.78, y: 0 },
      ];
    case 'triangle':
      return [
        { x: 0, y: -0.78 },
        { x: 0.72, y: 0.56 },
        { x: -0.72, y: 0.56 },
        { x: 0, y: -0.78 },
      ];
    case 'zigzag':
      return [
        { x: -0.68, y: -0.58 },
        { x: 0.68, y: -0.58 },
        { x: -0.68, y: 0.58 },
        { x: 0.68, y: 0.58 },
      ];
    case 'circle':
      return circleTemplate(36, false, -Math.PI / 2);
    case 'star':
      return starVertices();
  }
}

function pathLength(pts: readonly Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len;
}

function resample(pts: readonly Pt[], n: number): Pt[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => ({ x: pts[0].x, y: pts[0].y }));
  const total = pathLength(pts);
  if (total < 1e-4) return Array.from({ length: n }, () => ({ x: pts[0].x, y: pts[0].y }));
  const step = total / (n - 1);
  const src: Pt[] = pts.map((p) => ({ x: p.x, y: p.y }));
  const out: Pt[] = [src[0]];
  let D = 0;
  let i = 1;
  while (i < src.length) {
    const d = Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y);
    if (D + d >= step) {
      const t = d > 1e-6 ? (step - D) / d : 0;
      const q = { x: src[i - 1].x + t * (src[i].x - src[i - 1].x), y: src[i - 1].y + t * (src[i].y - src[i - 1].y) };
      out.push(q);
      src.splice(i, 0, q);
      D = 0;
      i++;
    } else {
      D += d;
      i++;
    }
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}

function normalizeShape(pts: readonly Pt[]): Pt[] {
  const n = pts.length;
  if (n === 0) return [];
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= n;
  cy /= n;
  let maxD = 1e-4;
  for (const p of pts) {
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d > maxD) maxD = d;
  }
  return pts.map((p) => ({ x: (p.x - cx) / maxD, y: (p.y - cy) / maxD }));
}

function meanDist(a: readonly Pt[], b: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
  return s / a.length;
}

function variantTemplates(rune: SpellRune): Pt[][] {
  const N = 40;
  const variants: Pt[][] = [];
  const pushBoth = (poly: Pt[]): void => {
    const r1 = normalizeShape(resample(poly, N));
    variants.push(r1);
    variants.push([...r1].reverse());
  };
  if (rune === 'line') {
    pushBoth([
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ]);
    pushBoth([
      { x: -1, y: -0.25 },
      { x: 1, y: 0.25 },
    ]);
    pushBoth([
      { x: -1, y: 0.25 },
      { x: 1, y: -0.25 },
    ]);
    return variants;
  }
  if (rune === 'triangle') {
    const v = [
      { x: 0, y: -0.82 },
      { x: 0.74, y: 0.56 },
      { x: -0.74, y: 0.56 },
    ];
    for (let s = 0; s < 3; s++) {
      pushBoth([v[s], v[(s + 1) % 3], v[(s + 2) % 3], v[s]]);
    }
    return variants;
  }
  if (rune === 'zigzag') {
    const z1 = [
      { x: -0.7, y: -0.6 },
      { x: 0.7, y: -0.6 },
      { x: -0.7, y: 0.6 },
      { x: 0.7, y: 0.6 },
    ];
    const z2 = z1.map((p) => ({ x: -p.x, y: p.y }));
    const z3 = [
      { x: -0.6, y: -0.7 },
      { x: -0.6, y: 0.7 },
      { x: 0.6, y: -0.7 },
      { x: 0.6, y: 0.7 },
    ];
    pushBoth(z1);
    pushBoth(z2);
    pushBoth(z3);
    return variants;
  }
  if (rune === 'circle') {
    for (let k = 0; k < 8; k++) {
      const ph = (k * Math.PI * 2) / 8;
      variants.push(normalizeShape(resample(circleTemplate(36, false, ph), N)));
      variants.push(normalizeShape(resample(circleTemplate(36, true, ph), N)));
    }
    return variants;
  }
  const base = starVertices().slice(0, 5);
  for (let s = 0; s < 5; s++) {
    const seq: Pt[] = [];
    for (let k = 0; k <= 5; k++) seq.push(base[(s + k) % 5]);
    pushBoth(seq);
  }
  return variants;
}

const TEMPLATE_CACHE = new Map<SpellRune, Pt[][]>();
function templatesFor(rune: SpellRune): Pt[][] {
  let hit = TEMPLATE_CACHE.get(rune);
  if (hit === undefined) {
    hit = variantTemplates(rune);
    TEMPLATE_CACHE.set(rune, hit);
  }
  return hit;
}

function matchRune(pts: readonly Pt[], rune: SpellRune): { score: number; dist: number } {
  const N = 40;
  const norm = normalizeShape(resample(pts, N));
  let best = 999;
  for (const tpl of templatesFor(rune)) {
    const d = meanDist(norm, tpl);
    if (d < best) best = d;
  }
  const totalLen = pathLength(pts);
  const endDist = Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y);
  const straightness = totalLen > 1e-4 ? endDist / totalLen : 0;
  const closedness = totalLen > 1e-4 ? 1 - endDist / (totalLen * 0.45) : 0;

  let adj = best;
  if (rune === 'line') {
    if (straightness > 0.86) adj *= 0.65;
    else if (straightness < 0.6) adj += 0.35;
  } else if (rune === 'circle') {
    const radii = norm.map((p) => Math.hypot(p.x, p.y));
    const avgR = radii.reduce((a, b) => a + b, 0) / radii.length;
    const stdR = Math.sqrt(radii.reduce((a, r) => a + (r - avgR) * (r - avgR), 0) / radii.length);
    if (closedness > 0.35 && stdR < 0.16) adj *= 0.72;
    else if (straightness > 0.7) adj += 0.45;
  } else if (rune === 'triangle') {
    if (straightness > 0.75) adj += 0.45;
    const radii = norm.map((p) => Math.hypot(p.x, p.y));
    const avgR = radii.reduce((a, b) => a + b, 0) / radii.length;
    const stdR = Math.sqrt(radii.reduce((a, r) => a + (r - avgR) * (r - avgR), 0) / radii.length);
    if (stdR < 0.11) adj += 0.12;
  } else if (rune === 'zigzag') {
    if (straightness > 0.82) adj += 0.4;
    if (closedness > 0.65) adj += 0.25;
  } else if (rune === 'star') {
    adj *= 0.84;
  }

  const raw = Math.round(100 - Math.max(0, adj - 0.1) * 135);
  return { score: Math.max(10, Math.min(100, raw)), dist: adj };
}

/** 가이드 모드: 이미 고른 룬(또는 그로기 오망성)을 얼마나 잘 따라 그렸는지 평가 (0~100) */
export function evaluateGuidedStroke(pts: readonly Pt[], rune: SpellRune, geom: SpellCircleGeom): number {
  const len = pathLength(pts);
  if (len < geom.r * 0.32) return 45;
  const m = matchRune(pts, rune);
  return Math.max(20, Math.min(100, m.score + 6));
}

/** 자유 그리기 모드: 허용된 룬 중 가장 잘 맞는 룬을 찾는다 (인식 불가면 null) */
export function classifySpellStroke(
  pts: readonly Pt[],
  geom: SpellCircleGeom,
  allowed: readonly SpellRune[],
): { rune: SpellRune; score: number } | null {
  if (allowed.length === 0 || pts.length < 3) return null;
  const len = pathLength(pts);
  if (len < geom.r * 0.36) return null;
  let bestRune: SpellRune | null = null;
  let bestDist = 999;
  let bestScore = 0;
  for (const r of allowed) {
    const res = matchRune(pts, r);
    if (res.dist < bestDist) {
      bestDist = res.dist;
      bestRune = r;
      bestScore = res.score;
    }
  }
  if (bestRune === null || bestDist > 0.68) return null;
  return { rune: bestRune, score: bestScore };
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  pts: readonly Pt[],
  color: string,
  width: number,
  dashed = false,
  alpha = 1,
): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([7, 6]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.restore();
}

export function drawSpellCircle(
  ctx: CanvasRenderingContext2D,
  L: CombatLayout,
  w: number,
  h: number,
  state: GameState,
  now: number,
  guide: SpellGuideView | null,
): void {
  const mode = mageCircleMode(state);
  if (mode === null || state.encounter === null) return;
  const g = spellCircleGeom(w, h);
  const { cx, cy, r } = g;
  const isGroggy = mode === 'groggy';
  const mainCol = isGroggy ? '#ffd24a' : '#72d8ff';
  const subCol = isGroggy ? '#ff9f4a' : '#5caeff';
  const pulse = 0.78 + 0.22 * Math.sin(now / 220);

  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.15);
  grad.addColorStop(0, isGroggy ? 'rgba(42,26,8,0.42)' : 'rgba(10,24,46,0.44)');
  grad.addColorStop(0.75, isGroggy ? 'rgba(26,14,6,0.28)' : 'rgba(8,16,32,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  const rot = (now / (isGroggy ? 1600 : 3200)) % (Math.PI * 2);
  ctx.strokeStyle = isGroggy ? `rgba(255,210,74,${0.55 + 0.25 * pulse})` : `rgba(114,216,255,${0.48 + 0.24 * pulse})`;
  ctx.lineWidth = 2.2 * L.s;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = isGroggy ? 'rgba(255,154,74,0.38)' : 'rgba(92,174,255,0.32)';
  ctx.lineWidth = 1.2 * L.s;
  ctx.setLineDash([6 * L.s, 5 * L.s]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.89, rot, rot + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 8; i++) {
    const a = rot * (isGroggy ? 1.5 : 0.7) + (i * Math.PI) / 4;
    const px = cx + Math.cos(a) * r * 0.945;
    const py = cy + Math.sin(a) * r * 0.945;
    ctx.fillStyle = i % 2 === 0 ? mainCol : subCol;
    ctx.globalAlpha = i % 2 === 0 ? 0.85 : 0.45;
    ctx.beginPath();
    ctx.arc(px, py, (i % 2 === 0 ? 2.6 : 1.7) * L.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  let targetRune: SpellRune | null = null;
  let title = '';
  let sub = '';
  const info = heroActionInfo(state, state.encounter);
  const hero = state.hero;
  const cs = hero.classSkills ?? ['fireball'];
  const wSkillName = SKILLS[currentWeapon(hero).skill].name;

  if (isGroggy) {
    targetRune = 'star';
    title = '☆ 오망성 그려 비전 붕괴!';
    sub = '마법진 안에 별(☆)을 그리거나 클릭 · SPACE';
  } else if (guide !== null && guide.selectedAction !== null) {
    targetRune = spellRuneForAction(guide.selectedAction);
    const act = guide.selectedAction;
    const ai = info[act];
    title = `${targetRune !== null ? RUNE_LABEL[targetRune] : ''} · ${ai.label}`;
    sub = '점선을 따라 그리면 최대 135% · 같은 버튼 재탭=즉시(85%)';
  } else {
    title = '마법진 시전 준비';
    sub = '바로 룬 그리기(─ △ Z ○) · 또는 아래 버튼 1탭 가이드';
  }

  if (targetRune !== null) {
    const raw = runeGuidePoints(targetRune);
    const screenPts = raw.map((p) => ({ x: cx + p.x * r * 0.78, y: cy + p.y * r * 0.78 }));
    strokePolyline(ctx, screenPts, mainCol, 10 * L.s, false, 0.22);
    strokePolyline(ctx, screenPts, isGroggy ? '#ffe078' : '#9ae6ff', 2.6 * L.s, true, 0.85);

    const p0 = screenPts[0];
    ctx.fillStyle = mainCol;
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, (5.5 + 1.8 * pulse) * L.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, 2.4 * L.s, 0, Math.PI * 2);
    ctx.fill();

    const dense = resample(screenPts, 48);
    const t = ((now / (isGroggy ? 1400 : 1200)) % 1) * (dense.length - 1);
    const head = dense[Math.min(dense.length - 1, Math.floor(t))];
    ctx.fillStyle = mainCol;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 10 * L.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 6.2 * L.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(head.x, head.y, 3.6 * L.s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const hints: { act: 'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2'; glyph: string; name: string; dx: number; dy: number }[] = [
      { act: 'basic', glyph: '─', name: '비전탄', dx: 0, dy: -0.44 },
      { act: 'classSkill', glyph: '△', name: SKILLS[cs[0] ?? 'fireball'].name, dx: -0.46, dy: 0.04 },
      { act: 'weaponSkill', glyph: 'Z', name: wSkillName, dx: 0.46, dy: 0.04 },
      { act: 'classSkill2', glyph: '○', name: cs[1] !== undefined ? SKILLS[cs[1]].name : '-', dx: 0, dy: 0.46 },
    ];
    for (const hi of hints) {
      const ok = info[hi.act].ok;
      const hx = cx + hi.dx * r;
      const hy = cy + hi.dy * r;
      ctx.font = `bold ${fontPx(16 * L.s)}px ${FONT}`;
      ctx.fillStyle = ok ? 'rgba(180,236,255,0.86)' : 'rgba(130,145,165,0.32)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hi.glyph, hx, hy - 5 * L.s);
      ctx.font = `${fontPx(9.5 * L.s)}px ${FONT}`;
      ctx.fillStyle = ok ? 'rgba(215,238,255,0.72)' : 'rgba(120,130,145,0.28)';
      ctx.fillText(hi.name, hx, hy + 10 * L.s);
    }
  }

  const stroke = guide?.stroke ?? [];
  if (stroke.length >= 2) {
    strokePolyline(ctx, stroke, mainCol, 13 * L.s, false, 0.2);
    strokePolyline(ctx, stroke, mainCol, 6.5 * L.s, false, 0.78);
    strokePolyline(ctx, stroke, '#ffffff', 2.4 * L.s, false, 0.96);
    const tip = stroke[stroke.length - 1];
    ctx.fillStyle = mainCol;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 9 * L.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 4.2 * L.s, 0, Math.PI * 2);
    ctx.fill();
  }

  const fb = guide?.feedback ?? null;
  const showFb = fb !== null && now < fb.until;
  const capY = cy + r + 10 * L.s;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${fontPx(12 * L.s)}px ${FONT}`;
  ctx.fillStyle = showFb ? fb.color : mainCol;
  ctx.fillText(showFb ? fb.text : title, cx, capY);
  ctx.font = `${fontPx(10 * L.s)}px ${FONT}`;
  ctx.fillStyle = 'rgba(220,234,248,0.82)';
  ctx.fillText(sub, cx, capY + 15 * L.s);
  ctx.restore();
}
