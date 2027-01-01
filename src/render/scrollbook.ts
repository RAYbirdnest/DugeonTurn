// 마법사 스크롤북: 주문 고르기 휠과 장비칸 위 쿨타임 줄.
// 휠은 화면 가운데에 펼치고, 가운데에서 주문 쪽으로 포인터를 옮기면 그 주문이 골라진다 (그리기·판정이 같은 배치를 쓴다).
import { effectiveCd } from '../sim/combat';
import { TICK_MS } from '../sim/constants';
import { SKILLS, type SkillId } from '../sim/data';
import { hasMomentum, momentumOf, quickSkill, skillCost } from '../sim/momentum';
import type { GameState, Hero } from '../sim/types';
import type { Rect } from './layout';
import { drawCost } from './momentumUi';
import { drawSkillIcon } from './skillIcons';
import { roundRect, T, txt } from './theme';

/** 남은 쿨타임 (초, 0이면 준비됨) */
function cdSec(h: Hero, id: SkillId): number {
  return ((h.skillCds[id] ?? 0) * TICK_MS) / 1000;
}

/** 주문 칸 하나: 아이콘(없으면 이름 두 글자) · 쿨타임 가림막 · 고른 주문 테두리 */
function drawSpellCell(ctx: CanvasRenderingContext2D, h: Hero, id: SkillId, r: Rect, selected: boolean, hover: boolean, fs: number, full = false): void {
  ctx.save();
  ctx.fillStyle = 'rgba(14,11,20,0.92)';
  roundRect(ctx, r.x, r.y, r.w, r.h, Math.max(3, r.w * 0.12));
  ctx.fill();
  if (!drawSkillIcon(ctx, id, r, Math.max(3, r.w * 0.12))) {
    txt(ctx, SKILLS[id].name.slice(0, 2), r.x + r.w / 2, r.y + r.h / 2 + 1, fs, T.arcane, { align: 'center', baseline: 'middle', bold: true });
  }
  const left = cdSec(h, id);
  if (left > 0) {
    const max = Math.max(1, (effectiveCd(h, id, full) * TICK_MS) / 1000);
    const ratio = Math.max(0, Math.min(1, left / max));
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(r.x, r.y + r.h * (1 - ratio), r.w, r.h * ratio);
    txt(ctx, `${Math.ceil(left)}`, r.x + r.w / 2, r.y + r.h / 2 + 1, fs, '#ffffff', { align: 'center', baseline: 'middle', bold: true, shadow: true });
  }
  // 준비 주문: 왼쪽 위 모서리가 푸르다
  if (!full && quickSkill(id)) {
    const q = Math.max(6, r.w * 0.26);
    ctx.fillStyle = '#9fe8ff';
    ctx.beginPath();
    ctx.moveTo(r.x + 1, r.y + 1);
    ctx.lineTo(r.x + 1 + q, r.y + 1);
    ctx.lineTo(r.x + 1, r.y + 1 + q);
    ctx.fill();
  }
  if (!full) drawCost(ctx, r.x + r.w - 1, r.y + 1, skillCost(id), momentumOf(h), Math.max(2.4, r.w * 0.075), false);
  ctx.strokeStyle = hover ? T.goldHi : selected ? T.gold : 'rgba(185,160,255,0.45)';
  ctx.lineWidth = hover ? 3 : selected ? 2.2 : 1.2;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, Math.max(3, r.w * 0.12));
  ctx.stroke();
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
  list.forEach((id, i) => drawSpellCell(ctx, hero, id, { x: x0 + i * (size + gap), y: bottom - size, w: size, h: size }, i === sel, false, fs, !hasMomentum(state)));
}
