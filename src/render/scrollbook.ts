// 마법사 스크롤북: 주문 고르기 휠과 장비칸 위 쿨타임 줄.
// 휠은 화면 가운데에 펼치고, 가운데에서 주문 쪽으로 포인터를 옮기면 그 주문이 골라진다 (그리기·판정이 같은 배치를 쓴다).
import { effectiveCd } from '../sim/combat';
import { TICK_MS } from '../sim/constants';
import { SKILLS, type SkillId } from '../sim/data';
import type { GameState, Hero } from '../sim/types';
import type { Rect } from './layout';
import { drawSkillIcon } from './skillIcons';
import { fit, roundRect, T, txt } from './theme';

export interface SpellWheelGeom {
  cx: number;
  cy: number;
  /** 주문 아이콘이 놓이는 원의 반지름 */
  r: number;
  /** 아이콘 한 변 */
  icon: number;
  /** 가운데 이 반지름 안은 아무것도 고르지 않는다 */
  dead: number;
  items: Rect[];
}

/** 휠 배치 (n개를 위에서부터 시계 방향으로) */
export function spellWheelGeom(w: number, h: number, n: number): SpellWheelGeom {
  const r = Math.max(84, Math.min(170, Math.min(w, h) * 0.26));
  const cx = w / 2;
  const cy = Math.max(r + 40, Math.min(h - r - 60, h * 0.46));
  const icon = Math.max(40, Math.min(72, r * 0.5));
  const items: Rect[] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, n);
    items.push({ x: cx + Math.cos(a) * r - icon / 2, y: cy + Math.sin(a) * r - icon / 2, w: icon, h: icon });
  }
  return { cx, cy, r, icon, dead: Math.max(26, r * 0.3), items };
}

/** 포인터가 가리키는 주문 번호 (가운데 근처면 null) */
export function spellWheelPick(w: number, h: number, n: number, x: number, y: number): number | null {
  if (n <= 0) return null;
  const g = spellWheelGeom(w, h, n);
  const dx = x - g.cx;
  const dy = y - g.cy;
  const d = Math.hypot(dx, dy);
  // 가운데 근처나 휠 바깥(버튼 자리 등)은 고르지 않는다
  if (d < g.dead || d > g.r + g.icon) return null;
  // 위(-90도)를 0으로 시계 방향 각도
  let a = Math.atan2(dy, dx) + Math.PI / 2;
  if (a < 0) a += Math.PI * 2;
  const step = (Math.PI * 2) / n;
  return Math.floor((a + step / 2) / step) % n;
}

/** 남은 쿨타임 (초, 0이면 준비됨) */
function cdSec(h: Hero, id: SkillId): number {
  return ((h.skillCds[id] ?? 0) * TICK_MS) / 1000;
}

/** 주문 칸 하나: 아이콘(없으면 이름 두 글자) · 쿨타임 가림막 · 고른 주문 테두리 */
function drawSpellCell(ctx: CanvasRenderingContext2D, h: Hero, id: SkillId, r: Rect, selected: boolean, hover: boolean, fs: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(14,11,20,0.92)';
  roundRect(ctx, r.x, r.y, r.w, r.h, Math.max(3, r.w * 0.12));
  ctx.fill();
  if (!drawSkillIcon(ctx, id, r, Math.max(3, r.w * 0.12))) {
    txt(ctx, SKILLS[id].name.slice(0, 2), r.x + r.w / 2, r.y + r.h / 2 + 1, fs, T.arcane, { align: 'center', baseline: 'middle', bold: true });
  }
  const left = cdSec(h, id);
  if (left > 0) {
    const max = Math.max(1, (effectiveCd(h, id) * TICK_MS) / 1000);
    const ratio = Math.max(0, Math.min(1, left / max));
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(r.x, r.y + r.h * (1 - ratio), r.w, r.h * ratio);
    txt(ctx, left >= 10 ? `${Math.ceil(left)}` : left.toFixed(1), r.x + r.w / 2, r.y + r.h / 2 + 1, fs, '#ffffff', { align: 'center', baseline: 'middle', bold: true, shadow: true });
  }
  ctx.strokeStyle = hover ? T.goldHi : selected ? T.gold : 'rgba(185,160,255,0.45)';
  ctx.lineWidth = hover ? 3 : selected ? 2.2 : 1.2;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, Math.max(3, r.w * 0.12));
  ctx.stroke();
  ctx.restore();
}

/** 주문 고르기 휠 (hover: 지금 가리키는 주문) */
export function drawSpellWheel(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, hover: number | null): void {
  const hero = state.hero;
  const list = hero.classSkills ?? [];
  if (list.length === 0) return;
  const g = spellWheelGeom(w, h, list.length);
  const sel = hero.spellSel ?? 0;
  ctx.save();
  ctx.fillStyle = 'rgba(6,4,10,0.55)';
  ctx.fillRect(0, 0, w, h);
  // 바깥 고리
  ctx.strokeStyle = 'rgba(185,160,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,14,30,0.85)';
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.dead + 18, 0, Math.PI * 2);
  ctx.fill();
  // 가리키는 쪽 부채꼴
  if (hover !== null) {
    const step = (Math.PI * 2) / list.length;
    const a = -Math.PI / 2 + hover * step;
    ctx.fillStyle = 'rgba(246,220,150,0.12)';
    ctx.beginPath();
    ctx.moveTo(g.cx, g.cy);
    ctx.arc(g.cx, g.cy, g.r + g.icon * 0.7, a - step / 2, a + step / 2);
    ctx.closePath();
    ctx.fill();
  }
  const fs = Math.max(11, g.icon * 0.3);
  list.forEach((id, i) => drawSpellCell(ctx, hero, id, g.items[i], i === sel, i === hover, fs));
  // 가운데: 가리키는(없으면 고른) 주문 이름과 상태
  const show = hover ?? sel;
  const id = list[show];
  if (id !== undefined) {
    const sk = SKILLS[id];
    const left = cdSec(hero, id);
    const inner = (g.dead + 18) * 2 - 10;
    txt(ctx, fit(ctx, sk.name, inner, 13, true), g.cx, g.cy - 8, 13, hover !== null ? T.goldHi : T.text, { align: 'center', baseline: 'middle', bold: true });
    const sub = left > 0 ? `쿨타임 ${Math.ceil(left)}턴` : `쿨 ${(effectiveCd(hero, id) * TICK_MS) / 1000}턴`;
    txt(ctx, fit(ctx, sub, inner, 11), g.cx, g.cy + 10, 11, left > 0 ? '#ff9a9a' : T.textSub, { align: 'center', baseline: 'middle' });
  }
  const tip = '주문 쪽으로 옮기고 떼면 고른다 · 가운데에서 떼면 취소';
  txt(ctx, fit(ctx, tip, w - 20, 12), g.cx, Math.min(h - 14, g.cy + g.r + g.icon * 0.5 + 18), 12, T.textSub, { align: 'center', baseline: 'middle', shadow: true });
  ctx.restore();
}

/**
 * 장비칸 위 작은 주문 줄 (쿨타임 남은 초 · 고른 주문 테두리).
 * anchorX: 줄의 왼쪽(align 'left') 또는 오른쪽(align 'right') 끝, bottom: 줄의 아래 끝
 */
export function drawSpellStrip(ctx: CanvasRenderingContext2D, state: GameState, anchorX: number, bottom: number, size: number, align: 'left' | 'right'): void {
  const hero = state.hero;
  if (hero.classId !== 'mage') return;
  const list = hero.classSkills ?? [];
  if (list.length === 0) return;
  const gap = Math.max(3, Math.round(size * 0.14));
  const total = list.length * size + (list.length - 1) * gap;
  const x0 = align === 'left' ? anchorX : anchorX - total;
  const sel = hero.spellSel ?? 0;
  const fs = Math.max(9, size * 0.36);
  list.forEach((id, i) => drawSpellCell(ctx, hero, id, { x: x0 + i * (size + gap), y: bottom - size, w: size, h: size }, i === sel, false, fs));
}
