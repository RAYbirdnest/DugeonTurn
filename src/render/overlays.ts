// 지도, 페이즈 배지
import { G_STAIRS } from '../sim/ground';
import { GROUND_COLOR } from './fps';
import { COLLAPSE_WARN_TICKS, EXIT_HINT_RADIUS, TICK_MS, TURN_TICKS, TILE_CRACK, TILE_DOOR, TILE_WALL } from '../sim/constants';
import { DIFFICULTY_LABEL } from '../sim/data';
import { SITE_INFO } from '../sim/sites';
import { mateViews } from '../sim/party';
import { isInFog, isLastPhase, phaseRemainingTicks } from '../sim/phases';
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

/** "페이즈 2/4 · 저주의 안개 3:12". 안개 속이거나 30초 이하로 남으면 깜빡인다. 이동·전투 화면 모두 항상 표시 */
export function drawPhaseBadge(ctx: CanvasRenderingContext2D, r: Rect, fontSize: number, state: GameState, realMs: number): void {
  const remain = phaseRemainingTicks(state);
  const inFog = isInFog(state, state.hero.x, state.hero.y);
  const shrinking = state.fog?.shrinking === true;
  const urgent = inFog || remain <= COLLAPSE_WARN_TICKS;
  const label = isLastPhase(state) ? '완전 잠식까지' : shrinking ? '안개 축소 중' : '저주의 안개';
  const str = `${state.floor !== undefined ? `${state.floor}층 · ` : ''}페이즈 ${state.phaseIdx + 1}/${state.phaseLengths.length} · ${label} ${state.turn !== undefined ? `${Math.ceil(remain / TURN_TICKS)}턴` : formatTicks(remain, TICK_MS)}`;
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  if (inFog) {
    const a = 0.72 + 0.22 * Math.sin(realMs / 130);
    g.addColorStop(0, `rgba(125,24,110,${a})`);
    g.addColorStop(1, `rgba(55,10,55,${a})`);
  } else if (urgent) {
    const a = 0.65 + 0.25 * Math.sin(realMs / 150);
    g.addColorStop(0, `rgba(120,24,16,${a})`);
    g.addColorStop(1, `rgba(60,10,8,${a})`);
  } else if (shrinking) {
    g.addColorStop(0, 'rgba(66,28,66,0.9)');
    g.addColorStop(1, 'rgba(28,12,32,0.9)');
  } else {
    g.addColorStop(0, 'rgba(34,27,20,0.88)');
    g.addColorStop(1, 'rgba(14,11,8,0.88)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1);
  ctx.strokeStyle = inFog ? '#e87aff' : urgent ? '#ff6a4a' : shrinking ? '#c070e8' : 'rgba(168,131,76,0.7)';
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  const badgeMax = Math.max(9, Math.floor(r.h - 8));
  const px = fontPx(fontSize, badgeMax);
  text(ctx, fit(ctx, str, Math.max(24, r.w - 10), fontSize, true, false, badgeMax), r.x + r.w / 2, r.y + (r.h - px) / 2, fontSize, urgent ? '#ffd6c8' : T.text, 'center', true, badgeMax);
}

// ---- 지도 ------------------------------------------------------------------

let mapTileCache: { tiles: Uint8Array; seed: number; width: number; height: number; ts: number; exploredCount: number; doorHash: number; c: HTMLCanvasElement } | null = null;

function mapTilesCanvas(state: GameState, ts: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let exploredCount = 0;
  let doorHash = 0;
  const n = state.width * state.height;
  for (let i = 0; i < n; i++) {
    if (state.explored[i] === 0) continue;
    exploredCount++;
    if (state.tiles[i] === TILE_DOOR || state.tiles[i] === TILE_CRACK) doorHash = ((doorHash * 31) ^ i) | 0;
  }
  if (
    mapTileCache !== null &&
    mapTileCache.tiles === state.tiles &&
    mapTileCache.seed === state.seed &&
    mapTileCache.width === state.width &&
    mapTileCache.height === state.height &&
    mapTileCache.ts === ts &&
    mapTileCache.exploredCount === exploredCount &&
    mapTileCache.doorHash === doorHash
  ) {
    return mapTileCache.c;
  }
  const c =
    mapTileCache !== null && mapTileCache.width === state.width && mapTileCache.height === state.height && mapTileCache.ts === ts
      ? mapTileCache.c
      : document.createElement('canvas');
  const cw = state.width * ts;
  const ch = state.height * ts;
  if (c.width !== cw || c.height !== ch) {
    c.width = cw;
    c.height = ch;
  }
  const g = c.getContext('2d');
  if (g === null) return null;
  g.clearRect(0, 0, cw, ch);
  for (let y = 0; y < state.height; y++) {
    const row = y * state.width;
    for (let x = 0; x < state.width; x++) {
      const i = row + x;
      if (state.explored[i] === 0) continue;
      const t = state.tiles[i];
      g.fillStyle = t === TILE_DOOR ? '#c08a30' : t === TILE_CRACK ? '#8a7a5a' : t === TILE_WALL ? '#2a2219' : '#6a5a44';
      g.fillRect(x * ts, y * ts, ts, ts);
    }
  }
  mapTileCache = { tiles: state.tiles, seed: state.seed, width: state.width, height: state.height, ts, exploredCount, doorHash, c };
  return c;
}

/** 현재 위치는 정확히, 지나간 길은 탐험 기록으로, 탈출구는 대략적인 원으로만 보여준다. 게임은 멈추지 않는다 */
export function drawMap(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, realMs: number): void {
  ctx.fillStyle = 'rgba(8,6,4,0.93)';
  ctx.fillRect(0, 0, w, h);
  const pad = 40;
  const ts = Math.max(4, Math.floor(Math.min((w - pad * 2) / state.width, (h - pad * 2 - 60) / state.height)));
  const ox = Math.floor((w - ts * state.width) / 2);
  const oy = Math.floor((h - ts * state.height) / 2) + 20;

  text(ctx, fit(ctx, `지도 · ${state.floor !== undefined ? `${state.floor}층 · ` : ''}${DIFFICULTY_LABEL[state.difficulty ?? 'normal']} 던전  (M 또는 화면 터치로 닫기 · 게임은 계속 진행됩니다)`, w - 24, 15, true, false, 18), w / 2, Math.max(8, oy - 46), 15, '#ece0c2', 'center', true, 18);

  const tileLayer = mapTilesCanvas(state, ts);
  if (tileLayer !== null) {
    ctx.drawImage(tileLayer, ox, oy);
  } else {
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        const i = y * state.width + x;
        if (state.explored[i] === 0) continue;
        const wall = state.tiles[i] === TILE_WALL;
        ctx.fillStyle = state.tiles[i] === TILE_DOOR ? '#c08a30' : wall ? '#2a2219' : '#6a5a44';
        ctx.fillRect(ox + x * ts, oy + y * ts, ts, ts);
      }
    }
  }
  // 지형 (본 것만)
  if (state.ground !== undefined) {
    for (let i = 0; i < state.ground.length; i++) {
      const col = GROUND_COLOR[state.ground[i]];
      if (col === undefined || state.explored[i] === 0) continue;
      const x = i % state.width;
      const y = Math.floor(i / state.width);
      ctx.fillStyle = col;
      ctx.fillRect(ox + x * ts, oy + y * ts, ts, ts);
      if (state.ground[i] === G_STAIRS) text(ctx, '계단', ox + (x + 0.5) * ts, oy + y * ts - 14, 11, '#ffe2a0', 'center', true);
    }
  }
  const rel = state.run?.relic;
  if (rel !== undefined) {
    ctx.fillStyle = '#c04aff';
    ctx.beginPath();
    ctx.arc(ox + (rel.x + 0.5) * ts, oy + (rel.y + 0.5) * ts, Math.max(4, ts * 0.8), 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '저주받은 유물', ox + (rel.x + 0.5) * ts, oy + rel.y * ts - 16, 11, '#e0b0ff', 'center', true);
  }
  // 저주의 안개 (원형 자기장)와 다음 안전 구역
  const fog = state.fog;
  if (fog !== undefined && state.rival === null) {
    const mw = state.width * ts;
    const mh = state.height * ts;
    const fcx = ox + (fog.cx + 0.5) * ts;
    const fcy = oy + (fog.cy + 0.5) * ts;
    const fr = (fog.radius10 / 10) * ts;
    const tr = (fog.target10 / 10) * ts;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, mw, mh);
    ctx.clip();
    // 현재 안개 바깥 영역 (보랏빛 저주의 안개)
    ctx.beginPath();
    ctx.rect(ox, oy, mw, mh);
    if (fr > 0) ctx.arc(fcx, fcy, fr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(115,24,95,0.42)';
    ctx.fill('evenodd');
    if (fr > 0) {
      ctx.beginPath();
      ctx.arc(fcx, fcy, fr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(224,110,255,${0.72 + 0.22 * Math.sin(realMs / 200)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // 다음 축소 목표 안전 구역 (점선 원)
    if (tr > 0 && fog.target10 < fog.radius10) {
      ctx.beginPath();
      ctx.arc(fcx, fcy, tr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,226,145,0.82)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  // 상자·시체 (본 것만, 아직 남은 게 있으면 밝게)
  for (const c of state.containers) {
    // 보물 감각(v1.3): 안 연 상자는 안 가 본 곳도 보인다
    const sensed = (state.hero.mods?.treasureSense ?? 0) > 0 && c.kind === 'chest' && !c.generated;
    if (c.kind === 'stash' || (state.explored[c.y * state.width + c.x] === 0 && !sensed)) continue;
    const full = (c.kind === 'chest' && !c.generated) || c.items.length > 0;
    if (c.tier === 'hidden' && full) {
      const sx = ox + (c.x + 0.5) * ts;
      const sy = oy + (c.y + 0.5) * ts;
      text(ctx, '◈', sx, sy - 9, 16 + 2 * Math.sin(realMs / 200), '#ffe27a', 'center', true);
      text(ctx, '숨겨진 상자', sx, sy - ts - 16, 11, '#ffe27a', 'center', true);
      continue;
    }
    ctx.fillStyle = c.kind === 'chest' ? (full ? (c.tier === 'vault' ? '#8ac8ff' : '#d9a441') : '#5a4a30') : full ? '#b0a89a' : '#4a463e';
    ctx.fillRect(ox + c.x * ts + ts * 0.2, oy + c.y * ts + ts * 0.2, ts * 0.6, ts * 0.6);
  }
  // 고블린 상인 (본 것만)
  const gm = state.goblinMerchant ?? null;
  if (gm !== null && state.explored[gm.y * state.width + gm.x] !== 0) {
    const gx = ox + (gm.x + 0.5) * ts;
    const gy = oy + (gm.y + 0.5) * ts;
    const r = Math.max(4, ts * 0.75);
    ctx.save();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a120a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, '고블린 상인', gx, gy - ts - 12, 11, '#ffe9a8', 'center', true);
    ctx.restore();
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
    text(ctx, '잠긴 방', ox + (room.x + room.w / 2) * ts, oy + (room.y + room.h / 2) * ts - 6, 11, '#e0b84a', 'center', true);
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
    const mt = state.mapTable ?? 0;
    if (e.hintX === e.x && e.hintY === e.y && (mt >= 5 || state.explored[e.y * state.width + e.x] === 1)) {
      // 지도 탁자 Lv 5 또는 봉인 문자로 정확한 자리를 알아냈다
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, ts * 0.9), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(138,92,255,0.9)';
      ctx.fill();
      text(ctx, '탈출구', cx, cy - ts - 10, 11, '#d8c8ff', 'center', true);
      continue;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, EXIT_HINT_RADIUS - Math.min(4, mt)) * ts, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(138,92,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,130,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '탈출구 근처', cx, cy - 7, 12, '#d8c8ff', 'center', true);
  }
  // 파티원 (하늘색 · 전투 중 주황 · 쓰러졌으면 맥박치는 붉은 X와 남은 시간)
  for (const m of mateViews(state)) {
    if (m.gone || m.phase === 'escaped' || m.phase === 'dead') continue;
    const mx = ox + (m.x + 0.5) * ts;
    const my = oy + (m.y + 0.5) * ts;
    const r = Math.max(3, ts * 0.55);
    if (m.phase === 'downed') {
      const pulse = 0.55 + 0.45 * Math.sin(realMs / 150);
      ctx.save();
      ctx.strokeStyle = `rgba(255,90,74,${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, r + 4 + (1 - pulse) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ff6a4a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx - r, my - r);
      ctx.lineTo(mx + r, my + r);
      ctx.moveTo(mx + r, my - r);
      ctx.lineTo(mx - r, my + r);
      ctx.stroke();
      ctx.restore();
      const sec = Math.ceil((m.downTicks * TICK_MS) / 1000);
      text(ctx, `${m.name} · 구조 ${sec}초`, mx, my - r - 12, 11, '#ff9a8a', 'center', true);
    } else {
      const combat = m.phase === 'combat';
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fillStyle = combat ? '#ffb066' : '#8fd8ff';
      ctx.fill();
      text(ctx, combat ? `[전투] ${m.name}` : m.name, mx, my - r - 11, 11, combat ? '#ffd6a8' : '#b9e0ff', 'center', true);
    }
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
  text(ctx, fit(ctx, '● 현재 위치 · 하늘색: 파티원   ■ 상자(파랑: 잠긴 방) · 회색: 시체   ◆ 이벤트   ◈ 숨겨진 상자   ◯ 탈출구 근처   보라 영역: 저주의 안개   점선 원: 다음 안전 구역', w - 24, 12, true, false, 14), w / 2, Math.min(h - 20, legendY), 12, '#c9bb98', 'center', true, 14);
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
