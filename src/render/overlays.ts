// 지도, 가방, 페이즈 배지
import { BAG_SLOTS, COLLAPSE_WARN_TICKS, EXIT_HINT_RADIUS, TICK_MS, TILE_WALL } from '../sim/constants';
import { bagValue, bagWeight, itemLines, itemTitle, RARITY_COLOR, weightPenaltyPct } from '../sim/items';
import { isLastPhase, phaseRemainingTicks } from '../sim/phases';
import type { GameState } from '../sim/types';
import { FONT, formatTicks, type Rect } from './layout';

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false): void {
  ctx.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

/** "페이즈 2/5 · 붕괴까지 3:12". 30초 이하로 남으면 붉게 깜빡인다. 이동·전투 화면 모두 항상 표시 */
export function drawPhaseBadge(ctx: CanvasRenderingContext2D, r: Rect, fontSize: number, state: GameState, realMs: number): void {
  const remain = phaseRemainingTicks(state);
  const urgent = remain <= COLLAPSE_WARN_TICKS;
  const label = isLastPhase(state) ? '완전 붕괴까지' : '붕괴까지';
  const str = `페이즈 ${state.phaseIdx + 1}/${state.phaseLengths.length} · ${label} ${formatTicks(remain, TICK_MS)}`;
  ctx.fillStyle = urgent ? `rgba(120,20,20,${0.6 + 0.3 * Math.sin(realMs / 150)})` : 'rgba(0,0,0,0.6)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = urgent ? '#ff5a5a' : 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  text(ctx, str, r.x + r.w / 2, r.y + (r.h - fontSize) / 2, fontSize, urgent ? '#ffd0d0' : '#f0e8ff', 'center', true);
}

// ---- 지도 ------------------------------------------------------------------

/** 현재 위치는 정확히, 지나간 길은 탐험 기록으로, 탈출구는 대략적인 원으로만 보여준다. 게임은 멈추지 않는다 */
export function drawMap(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, realMs: number): void {
  ctx.fillStyle = 'rgba(5,4,10,0.9)';
  ctx.fillRect(0, 0, w, h);
  const pad = 40;
  const ts = Math.max(4, Math.floor(Math.min((w - pad * 2) / state.width, (h - pad * 2 - 60) / state.height)));
  const ox = Math.floor((w - ts * state.width) / 2);
  const oy = Math.floor((h - ts * state.height) / 2) + 20;

  text(ctx, '지도  (M 또는 화면 터치로 닫기 · 게임은 계속 진행됩니다)', w / 2, oy - 46, 15, '#f0e8ff', 'center', true);

  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const wall = state.tiles[i] === TILE_WALL;
      ctx.fillStyle = wall ? '#2a2638' : state.collapsed[i] === 1 ? '#5a1c1c' : '#5c5874';
      ctx.fillRect(ox + x * ts, oy + y * ts, ts, ts);
    }
  }
  // 무너질 예정인 방 (주황 테두리, 알고 있는 방만)
  for (const r of state.rooms) {
    if (!r.collapseNext || !r.entered) continue;
    ctx.strokeStyle = `rgba(255,150,60,${0.5 + 0.4 * Math.sin(realMs / 200)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + r.x * ts, oy + r.y * ts, r.w * ts, r.h * ts);
  }
  // 상자 (본 것만)
  for (const c of state.chests) {
    if (state.explored[c.y * state.width + c.x] === 0) continue;
    ctx.fillStyle = c.opened ? '#5a4a30' : '#d9a441';
    ctx.fillRect(ox + c.x * ts + ts * 0.2, oy + c.y * ts + ts * 0.2, ts * 0.6, ts * 0.6);
  }
  // 탈출구: 실제 위치가 아니라 대략적인 원
  for (const e of state.exits) {
    if (!e.open) continue;
    const cx = ox + (e.hintX + 0.5) * ts;
    const cy = oy + (e.hintY + 0.5) * ts;
    ctx.beginPath();
    ctx.arc(cx, cy, EXIT_HINT_RADIUS * ts, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(138,92,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,130,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '탈출구 근처', cx, cy - 7, 12, '#d8c8ff', 'center', true);
  }
  // 현재 위치 (정확)
  const hx = ox + (state.hero.x + 0.5) * ts;
  const hy = oy + (state.hero.y + 0.5) * ts;
  ctx.beginPath();
  ctx.arc(hx, hy, Math.max(4, ts * 0.7), 0, Math.PI * 2);
  ctx.fillStyle = '#5aa0ff';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  const legendY = oy + ts * state.height + 14;
  text(ctx, '● 현재 위치   ■ 상자   ◯ 탈출구 근처(대략)   붉은 칸: 무너진 곳   주황 테두리: 다음에 무너질 방', w / 2, legendY, 12, '#a9a6c2', 'center');
}

// ---- 가방 ------------------------------------------------------------------

export function drawBag(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  ctx.fillStyle = 'rgba(5,4,10,0.9)';
  ctx.fillRect(0, 0, w, h);
  const weight = bagWeight(state);
  const pen = weightPenaltyPct(weight);
  text(ctx, `가방  ${state.bag.length}/${BAG_SLOTS}칸  ·  무게 ${weight}${pen > 0 ? ` (이동 속도 -${pen}%)` : ''}  ·  가치 ${bagValue(state)}골드`, w / 2, 24, 16, '#f0e8ff', 'center', true);
  text(ctx, '죽으면 모두 잃습니다. 착용은 다음 단계(창고)에서 · B 또는 화면 터치로 닫기', w / 2, 50, 12, '#a9a6c2', 'center');
  const cols = w > 900 ? 3 : w > 600 ? 2 : 1;
  const cw = Math.min(300, (w - 40) / cols - 12);
  const ch = 118;
  const x0 = (w - cols * (cw + 12) + 12) / 2;
  state.bag.forEach((it, i) => {
    const x = x0 + (i % cols) * (cw + 12);
    const y = 80 + Math.floor(i / cols) * (ch + 10);
    if (y + ch > h) return;
    ctx.fillStyle = 'rgba(20,18,30,0.95)';
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = RARITY_COLOR[it.rarity];
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
    text(ctx, itemTitle(it), x + 10, y + 8, 14, RARITY_COLOR[it.rarity], 'left', true);
    itemLines(it).forEach((ln, k) => text(ctx, ln, x + 10, y + 30 + k * 16, 12, k === 0 ? '#9d99b5' : '#e0dcef'));
  });
  if (state.bag.length === 0) text(ctx, '비어 있다. 상자를 열거나 몬스터를 잡으면 장비가 들어온다.', w / 2, 120, 14, '#8d89a5', 'center');
}
