// 지도, 페이즈 배지
import { COLLAPSE_WARN_TICKS, EXIT_HINT_RADIUS, TICK_MS, TILE_DOOR, TILE_WALL } from '../sim/constants';
import { DIFFICULTY_LABEL } from '../sim/data';
import { SITE_INFO } from '../sim/sites';
import { mateViews } from '../sim/party';
import { isLastPhase, phaseRemainingTicks } from '../sim/phases';
import type { GameState } from '../sim/types';
import { FONT, fontPx, formatTicks, type Rect } from './layout';
import { button, fit, T } from './theme';

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false, maxPx?: number): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size, maxPx)}px ${FONT}`;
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
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  if (urgent) {
    const a = 0.65 + 0.25 * Math.sin(realMs / 150);
    g.addColorStop(0, `rgba(120,24,16,${a})`);
    g.addColorStop(1, `rgba(60,10,8,${a})`);
  } else {
    g.addColorStop(0, 'rgba(34,27,20,0.88)');
    g.addColorStop(1, 'rgba(14,11,8,0.88)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1);
  ctx.strokeStyle = urgent ? '#ff6a4a' : 'rgba(168,131,76,0.7)';
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  const badgeMax = Math.max(9, Math.floor(r.h - 8));
  const px = fontPx(fontSize, badgeMax);
  text(ctx, fit(ctx, str, Math.max(24, r.w - 10), fontSize, true, false, badgeMax), r.x + r.w / 2, r.y + (r.h - px) / 2, fontSize, urgent ? '#ffd6c8' : T.text, 'center', true, badgeMax);
}

// ---- 지도 ------------------------------------------------------------------

/** 현재 위치는 정확히, 지나간 길은 탐험 기록으로, 탈출구는 대략적인 원으로만 보여준다. 게임은 멈추지 않는다 */
export function drawMap(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, realMs: number): void {
  ctx.fillStyle = 'rgba(8,6,4,0.93)';
  ctx.fillRect(0, 0, w, h);
  const pad = 40;
  const ts = Math.max(4, Math.floor(Math.min((w - pad * 2) / state.width, (h - pad * 2 - 60) / state.height)));
  const ox = Math.floor((w - ts * state.width) / 2);
  const oy = Math.floor((h - ts * state.height) / 2) + 20;

  text(ctx, fit(ctx, `지도 · ${DIFFICULTY_LABEL[state.difficulty ?? 'normal']} 던전  (M 또는 화면 터치로 닫기 · 게임은 계속 진행됩니다)`, w - 24, 15, true, false, 18), w / 2, Math.max(8, oy - 46), 15, '#ece0c2', 'center', true, 18);

  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const wall = state.tiles[i] === TILE_WALL;
      ctx.fillStyle = state.tiles[i] === TILE_DOOR ? '#c08a30' : wall ? '#2a2219' : state.collapsed[i] === 1 ? '#5a1c1c' : '#6a5a44';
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
  // 상자·시체 (본 것만, 아직 남은 게 있으면 밝게)
  for (const c of state.containers) {
    if (c.kind === 'stash' || state.explored[c.y * state.width + c.x] === 0) continue;
    const full = (c.kind === 'chest' && !c.generated) || c.items.length > 0;
    if (c.tier === 'hidden' && full) {
      const sx = ox + (c.x + 0.5) * ts;
      const sy = oy + (c.y + 0.5) * ts;
      text(ctx, '★', sx, sy - 9, 16 + 2 * Math.sin(realMs / 200), '#ffe27a', 'center', true);
      text(ctx, '숨겨진 상자', sx, sy - ts - 16, 11, '#ffe27a', 'center', true);
      continue;
    }
    ctx.fillStyle = c.kind === 'chest' ? (full ? (c.tier === 'vault' ? '#8ac8ff' : '#d9a441') : '#5a4a30') : full ? '#b0a89a' : '#4a463e';
    ctx.fillRect(ox + c.x * ts + ts * 0.2, oy + c.y * ts + ts * 0.2, ts * 0.6, ts * 0.6);
  }
  // 이벤트 자리 (본 것만)
  for (const st of state.sites) {
    if (state.explored[st.y * state.width + st.x] === 0) continue;
    const sx = ox + (st.x + 0.5) * ts;
    const sy = oy + (st.y + 0.5) * ts;
    const r = Math.max(3, ts * 0.7);
    ctx.save();
    ctx.globalAlpha = st.used ? 0.35 : 1;
    ctx.fillStyle = SITE_INFO[st.kind].color;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r, sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 잠긴 방 (본 문이 있는 방): 자물쇠 표시
  for (const room of state.rooms) {
    if (!room.locked) continue;
    let seen = false;
    for (let y = room.y - 1; y <= room.y + room.h && !seen; y++) {
      for (let x = room.x - 1; x <= room.x + room.w && !seen; x++) {
        if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
        const i = y * state.width + x;
        if (state.tiles[i] === TILE_DOOR && state.explored[i] === 1) seen = true;
      }
    }
    if (!seen) continue;
    ctx.strokeStyle = 'rgba(224,184,74,0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(ox + room.x * ts, oy + room.y * ts, room.w * ts, room.h * ts);
    ctx.setLineDash([]);
    text(ctx, '🔒 잠긴 방', ox + (room.x + room.w / 2) * ts, oy + (room.y + room.h / 2) * ts - 6, 11, '#e0b84a', 'center', true);
  }
  // 탈출구: 실제 위치가 아니라 대략적인 원
  for (const e of state.exits) {
    // 고정 탈출구는 직접 본 것만 정확한 자리에 (봉인돼 있으면 회색)
    if (e.fixed) {
      if (state.explored[e.y * state.width + e.x] !== 1) continue;
      const fx = ox + (e.x + 0.5) * ts;
      const fy = oy + (e.y + 0.5) * ts;
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(4, ts * 0.8), 0, Math.PI * 2);
      ctx.fillStyle = e.open ? 'rgba(138,92,255,0.9)' : 'rgba(110,100,130,0.7)';
      ctx.fill();
      ctx.strokeStyle = e.open ? '#e8dcff' : '#8a8298';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, e.open ? '숨은 탈출구' : '봉인된 탈출구', fx, fy - ts - 8, 11, e.open ? '#d8c8ff' : '#a8a0b4', 'center', true);
      continue;
    }
    if (!e.open) continue;
    const cx = ox + (e.hintX + 0.5) * ts;
    const cy = oy + (e.hintY + 0.5) * ts;
    if (e.hintX === e.x && e.hintY === e.y && state.explored[e.y * state.width + e.x] === 1) {
      // 봉인 문자로 정확한 자리를 알아냈다
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, ts * 0.9), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(138,92,255,0.9)';
      ctx.fill();
      text(ctx, '탈출구', cx, cy - ts - 10, 11, '#d8c8ff', 'center', true);
      continue;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, EXIT_HINT_RADIUS - (state.mapTable ?? 0)) * ts, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(138,92,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,130,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '탈출구 근처', cx, cy - 7, 12, '#d8c8ff', 'center', true);
  }
  // 파티원 (하늘색, 쓰러졌으면 붉은 X)
  for (const m of mateViews(state)) {
    if (m.phase === 'escaped' || m.phase === 'dead') continue;
    const mx = ox + (m.x + 0.5) * ts;
    const my = oy + (m.y + 0.5) * ts;
    const r = Math.max(3, ts * 0.55);
    if (m.phase === 'downed') {
      ctx.strokeStyle = '#ff6a4a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx - r, my - r);
      ctx.lineTo(mx + r, my + r);
      ctx.moveTo(mx + r, my - r);
      ctx.lineTo(mx - r, my + r);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fillStyle = '#8fd8ff';
      ctx.fill();
    }
    text(ctx, m.name, mx, my - r - 9, 11, '#b9e0ff', 'center', true);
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
  text(ctx, fit(ctx, '● 현재 위치 · 하늘색: 파티원   ■ 상자(파랑: 잠긴 방) · 회색: 시체   ◆ 이벤트   ★ 숨겨진 상자   ◯ 탈출구 근처   붉은 칸: 무너진 곳   주황 테두리: 다음에 무너질 방', w - 24, 12, true, false, 14), w / 2, Math.min(h - 20, legendY), 12, '#c9bb98', 'center', true, 14);
}

// ---- 전체화면 버튼·안내 ----------------------------------------------------------

/** 네 모서리 꺾쇠 아이콘 (전체화면이면 안쪽으로 꺾인 모양) */
export function drawFullscreenButton(ctx: CanvasRenderingContext2D, r: Rect, isFull: boolean): void {
  button(ctx, r, '', { kind: 'ghost' });
  const m = r.w * 0.27;
  const l = r.w * 0.17;
  ctx.strokeStyle = T.goldHi;
  ctx.lineWidth = 2;
  const corners: [number, number, number, number][] = [
    [r.x + m, r.y + m, 1, 1],
    [r.x + r.w - m, r.y + m, -1, 1],
    [r.x + m, r.y + r.h - m, 1, -1],
    [r.x + r.w - m, r.y + r.h - m, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    // 전체화면이 아니면 바깥으로 벌어진 꺾쇠, 전체화면이면 안으로 오므린 꺾쇠
    const dx = isFull ? -sx : sx;
    const dy = isFull ? -sy : sy;
    const ox = isFull ? cx + sx * l : cx;
    const oy = isFull ? cy + sy * l : cy;
    ctx.beginPath();
    ctx.moveTo(ox + dx * l, oy);
    ctx.lineTo(ox, oy);
    ctx.lineTo(ox, oy + dy * l);
    ctx.stroke();
  }
}
