// 카드 전투 시험 화면: 아래쪽 손패 · 더미 수 · 적의 다음 공격 예고
import { heroReady, cardEnemyDamage, cardEnemyNext, verdictPct } from '../sim/combat';
import { CARDS, type CardId } from '../sim/cards';
import { CHECK_LABEL, type SkillId } from '../sim/data';
import type { GameState } from '../sim/types';
import { activeCheck } from '../judge';
import { cardRowRect, combatLayout, FONT, UI, type Rect } from './layout';
import { drawSkillIcon } from './skillIcons';
import { fit, roundRect, txt } from './theme';

const ART: Record<CardId, SkillId> = {
  slash: 'swIssen',
  guard: 'swBlockEcho',
  rend: 'swOathMark',
  break: 'swDuel',
  riposte: 'swParryStance',
  breath: 'swKingReturn',
  verdict: 'swVerdict',
};
const KIND_COLOR = { attack: '#e07a5a', defense: '#6fb4e8', utility: '#c9a052' } as const;

/** 손패 n장의 칸 */
export function cardRects(w: number, h: number, n: number): Rect[] {
  const row = cardRowRect(w, h);
  const gap = 6;
  const cw = Math.min(row.h * 1.05, (row.w - gap * 4) / 5);
  const total = cw * n + gap * Math.max(0, n - 1);
  const x0 = row.x + (row.w - total) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (cw + gap), y: row.y, w: cw, h: row.h }));
}

/** 누른 카드 번호 (없으면 -1) */
export function hitCard(w: number, h: number, state: GameState, x: number, y: number): number {
  const n = state.cards?.hand.length ?? 0;
  return cardRects(w, h, n).findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y - 6 && y <= r.y + r.h);
}

export function drawCardHand(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number): void {
  const c = state.cards;
  if (c === undefined) return;
  const s = combatLayout(w, h).s;
  const defend = activeCheck(state) !== null;
  const ready = heroReady(state.hero) && !defend;
  const pulse = 0.55 + 0.45 * Math.sin(now / 150);
  const rects = cardRects(w, h, c.hand.length);
  c.hand.forEach((id, i) => {
    const d = CARDS[id];
    const r = rects[i];
    const y = r.y - (ready ? 3 : 0);
    const col = KIND_COLOR[d.kind];
    ctx.save();
    roundRect(ctx, r.x, y, r.w, r.h, 7);
    ctx.fillStyle = '#1b1510';
    ctx.fill();
    ctx.clip();
    ctx.globalAlpha = 0.4;
    drawSkillIcon(ctx, ART[id], { x: r.x, y, w: r.w, h: r.h }, 0);
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, y, 0, y + r.h);
    g.addColorStop(0, 'rgba(12,8,6,0.75)');
    g.addColorStop(0.45, 'rgba(12,8,6,0.35)');
    g.addColorStop(1, 'rgba(12,8,6,0.92)');
    ctx.fillStyle = g;
    ctx.fillRect(r.x, y, r.w, r.h);
    ctx.fillStyle = col;
    ctx.fillRect(r.x, y, r.w, 4);
    const cx = r.x + r.w / 2;
    const inner = r.w - 8;
    const nameSz = r.h * 0.145;
    const bigSz = r.h * 0.2;
    const lineSz = r.h * 0.112;
    shrink(ctx, d.name, cx, y + r.h * 0.17, inner, nameSz, '#fff1cc');
    // 심판의 일격은 지금 각인으로 계산한 값을 보여 준다
    shrink(ctx, id === 'verdict' ? `${verdictPct(state.hero)}%` : d.big, cx, y + r.h * 0.44, inner, bigSz, col);
    d.lines.forEach((ln, k) => shrink(ctx, ln, cx, y + r.h * (0.69 + k * 0.14), inner, lineSz, '#e2d6b8'));
    if (!ready) {
      ctx.fillStyle = 'rgba(8,6,5,0.55)';
      ctx.fillRect(r.x, y, r.w, r.h);
    }
    ctx.restore();
    ctx.save();
    roundRect(ctx, r.x, y, r.w, r.h, 7);
    ctx.lineWidth = ready ? 2.5 : 1.5;
    ctx.strokeStyle = ready ? `rgba(255,214,96,${0.5 + 0.5 * pulse})` : 'rgba(201,160,82,0.35)';
    ctx.stroke();
    ctx.restore();
    if (!UI.touch) txt(ctx, `${i + 1}`, r.x + 6, y + 7, 11, '#b0a283', { bold: true });
  });
  const row = cardRowRect(w, h);
  const label = defend ? '막기 차례: 패턴을 막으세요' : ready ? '카드를 한 장 고르세요' : '행동 게이지를 채우는 중';
  const info = `${label} · 뽑을 카드 ${c.draw.length} · 버린 카드 ${c.discard.length}${c.riposte ? ' · 반격 태세 준비됨' : ''}`;
  const sz = 11.5 * s;
  txt(ctx, fit(ctx, info, row.w, sz, true), row.x + row.w / 2, row.y - 14 * s, sz, defend ? '#ffb0a8' : ready ? '#ffe08a' : '#c9bb98', { align: 'center', bold: true, baseline: 'middle' });
  // 적의 다음 공격 예고
  const next = cardEnemyNext(state);
  if (next !== null && !defend) {
    const L = combatLayout(w, h);
    const t = `다음 공격: ${next.name} (${CHECK_LABEL[next.check]}) · 피해 약 ${cardEnemyDamage(next.damage)}`;
    const ts = 12 * s;
    txt(ctx, fit(ctx, t, L.topBar.w, ts, true), L.topBar.x + L.topBar.w / 2, L.topBar.y + L.topBar.h + 38 * s, ts, '#ffb48a', { align: 'center', bold: true, baseline: 'middle', shadow: true });
  }
}

/** 칸보다 길면 글자를 줄인다 (자르지 않는다) */
function shrink(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, maxW: number, size: number, color: string): void {
  ctx.save();
  ctx.font = `bold ${size}px ${FONT}`;
  const w = ctx.measureText(str).width;
  if (w > maxW) ctx.font = `bold ${(size * maxW) / w}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}
