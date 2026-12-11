// 탐험 화면(탑다운 타일, 임시 그림), 직업 선택, 종료 화면
import { BAG_SLOTS, ENCOUNTER_RANGE, EXTRACT_TICKS, GAUGE_MAX, TICK_MS, TILE_WALL } from '../sim/constants';
import { CLASSES, CLASS_IDS, MONSTERS, SKILLS, WEAPONS } from '../sim/data';
import { bagValue, bagWeight, effectiveMoveFill, itemTitle, RARITY_COLOR, weightPenaltyPct } from '../sim/items';
import { deriveStats } from '../sim/stats';
import type { GameState } from '../sim/types';
import { isVisible } from '../sim/vision';
import { exploreButtons, FONT, selectLayout, type Rect } from './layout';
import { drawPhaseBadge } from './overlays';

const TS = 32; // 타일 한 칸의 화면 크기(px)

export interface ExploreInfo {
  /** 최근 알림 (오래된 것부터) */
  feed: readonly string[];
  seed: number;
  realMs: number;
}

function secondsPerAction(fill: number): string {
  return ((Math.ceil(GAUGE_MAX / fill) * TICK_MS) / 1000).toFixed(1);
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false): void {
  ctx.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

function drawBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string, h = 4): void {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}

function panel(ctx: CanvasRenderingContext2D, r: Rect, border: string): void {
  ctx.fillStyle = 'rgba(8,8,14,0.88)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
}

function button(ctx: CanvasRenderingContext2D, r: Rect, label: string, key: string): void {
  ctx.fillStyle = 'rgba(10,9,16,0.75)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  text(ctx, label, r.x + r.w / 2 - 6, r.y + 10, 14, '#f0e8ff', 'center', true);
  text(ctx, key, r.x + r.w - 8, r.y + r.h - 16, 10, '#8d89a5', 'right');
}

// ---- 탐험 ------------------------------------------------------------------

export function drawExplore(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  ctx.fillStyle = '#07070b';
  ctx.fillRect(0, 0, w, h);

  const hero = state.hero;
  // 플레이어가 항상 화면 중앙에 오도록 카메라를 맞춘다
  const camX = hero.x * TS + TS / 2 - w / 2;
  const camY = hero.y * TS + TS / 2 - h / 2;
  const x0 = Math.max(0, Math.floor(camX / TS));
  const x1 = Math.min(state.width - 1, Math.ceil((camX + w) / TS));
  const y0 = Math.max(0, Math.floor(camY / TS));
  const y1 = Math.min(state.height - 1, Math.ceil((camY + h) / TS));
  const flicker = 0.25 + 0.15 * Math.sin(info.realMs / 180);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const vis = isVisible(state, x, y);
      const wall = state.tiles[i] === TILE_WALL;
      ctx.fillStyle = wall ? (vis ? '#3a3548' : '#1c1a26') : vis ? '#2b2838' : '#16151e';
      ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
      if (wall) continue;
      if (state.collapsed[i] === 1) {
        ctx.fillStyle = 'rgba(160,30,30,0.55)';
        ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
      } else {
        const r = state.roomOf[i];
        if (r >= 0 && state.rooms[r].collapseNext) {
          ctx.fillStyle = `rgba(255,140,40,${flicker * 0.5})`;
          ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
        }
      }
      ctx.strokeStyle = vis ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
      ctx.strokeRect(x * TS - camX + 0.5, y * TS - camY + 0.5, TS - 1, TS - 1);
    }
  }

  // 상자
  for (const c of state.chests) {
    if (state.explored[c.y * state.width + c.x] === 0) continue;
    const cx = c.x * TS - camX;
    const cy = c.y * TS - camY;
    ctx.fillStyle = c.opened ? '#4a3d28' : '#a8742a';
    ctx.fillRect(cx + 6, cy + 9, TS - 12, TS - 16);
    ctx.strokeStyle = c.opened ? '#6a5a3a' : '#ffd24a';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 6, cy + 9, TS - 12, TS - 16);
  }

  // 탈출구 (보이는 것만 정확히 그린다. 멀리 있는 건 지도에서 대략 확인)
  for (const e of state.exits) {
    if (!e.open || !isVisible(state, e.x, e.y)) continue;
    const cx = e.x * TS - camX + TS / 2;
    const cy = e.y * TS - camY + TS / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, TS * (0.42 + 0.06 * Math.sin(info.realMs / 150)), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(138,92,255,0.75)';
    ctx.fill();
    ctx.strokeStyle = '#d8c8ff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  for (const m of state.monsters) {
    if (!m.alive || !isVisible(state, m.x, m.y)) continue;
    const def = MONSTERS[m.kind];
    const cx = m.x * TS - camX + TS / 2;
    const cy = m.y * TS - camY + TS / 2;
    const near = m.active && Math.abs(m.x - hero.x) + Math.abs(m.y - hero.y) <= ENCOUNTER_RANGE;
    ctx.beginPath();
    ctx.arc(cx, cy, TS * (m.kind === 'stalker' ? 0.44 : 0.38), 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.lineWidth = near ? 4 : 2;
    ctx.strokeStyle = m.stun > 0 ? '#8a8a8a' : m.active ? '#ff5a5a' : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    text(ctx, def.glyph, cx, cy - 8, 14, '#101018', 'center', true);
    if (m.active) drawBar(ctx, cx - TS * 0.35, cy + TS * 0.42, TS * 0.7, m.moveGauge / GAUGE_MAX, '#ff5a5a');
  }

  // 플레이어
  const cls = CLASSES[hero.classId];
  const px = hero.x * TS - camX + TS / 2;
  const py = hero.y * TS - camY + TS / 2;
  ctx.beginPath();
  ctx.arc(px, py, TS * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = cls.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  text(ctx, cls.short, px, py - 8, 13, '#ffffff', 'center', true);
  drawBar(ctx, px - TS * 0.35, py + TS * 0.42, TS * 0.7, hero.moveGauge / GAUGE_MAX, '#5aa0ff');

  // HUD
  const weight = bagWeight(state);
  const pen = weightPenaltyPct(weight);
  const alive = state.monsters.filter((m) => m.alive).length;
  const wpn = WEAPONS[hero.weapons[hero.weaponIdx]];
  const lines = [
    `${cls.name}  ·  체력 ${hero.hp} / ${hero.maxHp}`,
    `탐지력 ${hero.stats.det} → 한 칸 ${secondsPerAction(effectiveMoveFill(state))}초${pen > 0 ? ` (무게 -${pen}%)` : ''}`,
    `가방 ${state.bag.length}/${BAG_SLOTS} · 무게 ${weight} · 가치 ${bagValue(state)}`,
    `무기 ${wpn.name}  ·  물약 ${hero.items.potion}${hero.items.axe > 0 ? `  ·  손도끼 ${hero.items.axe}` : ''}`,
    `${state.currentRoom >= 0 ? `방 ${state.currentRoom + 1}` : '복도'}  ·  몬스터 ${alive}마리  ·  시드 ${info.seed}`,
  ];
  if (hero.encounterImmune > 0) lines.push(`도주 중 ${((hero.encounterImmune * TICK_MS) / 1000).toFixed(1)}초`);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(8, 8, 320, lines.length * 20 + 12);
  lines.forEach((line, i) => text(ctx, line, 16, 14 + i * 20, 13, '#e8e6f2'));

  drawPhaseBadge(ctx, { x: w / 2 - 150, y: 10, w: 300, h: 30 }, 14, state, info.realMs);
  const btn = exploreButtons(w);
  button(ctx, btn.map, '지도', 'M');
  button(ctx, btn.bag, '가방', 'B');

  // 탈출 충전
  if (state.extract !== null) {
    const bw = Math.min(420, w * 0.6);
    const by = h * 0.68;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(w / 2 - bw / 2 - 10, by - 30, bw + 20, 56);
    text(ctx, `탈출 중  ${((state.extract.progress * TICK_MS) / 1000).toFixed(1)} / ${(EXTRACT_TICKS * TICK_MS) / 1000}초  ·  움직이면 취소`, w / 2, by - 24, 14, '#d8c8ff', 'center', true);
    drawBar(ctx, w / 2 - bw / 2, by, bw, state.extract.progress / EXTRACT_TICKS, '#8a5cff', 12);
  }

  text(ctx, '이동: WASD / 방향키 (누르고 있기) · 터치: 화면을 누르고 있기 · 1: 물약 · E: 무기 교체 · M: 지도 · B: 가방', w / 2, h - 26, 12, 'rgba(255,255,255,0.55)', 'center');
  text(ctx, '탈출구 위에 서서 15초를 버티면 탈출 · 주황색 방은 이번 페이즈가 끝나면 무너진다', w / 2, h - 44, 12, 'rgba(255,255,255,0.4)', 'center');
  const feed = info.feed.slice(-4);
  feed.forEach((ln, i) => {
    const fromEnd = feed.length - 1 - i;
    text(ctx, ln, w / 2, h - 72 - fromEnd * 22, fromEnd === 0 ? 15 : 13, fromEnd === 0 ? '#ffe9a8' : 'rgba(255,233,168,0.6)', 'center', fromEnd === 0);
  });
}

// ---- 직업 선택 --------------------------------------------------------------

export function drawSelect(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#0b0a12';
  ctx.fillRect(0, 0, w, h);
  const cards = selectLayout(w, h);
  text(ctx, 'DungeonTurn 프로토타입 · 3단계 (탈출과 파밍)', w / 2, cards[0].y - 64, 22, '#f0e8ff', 'center', true);
  text(ctx, '직업을 고르세요 (클릭/터치 또는 1·2 키)', w / 2, cards[0].y - 32, 14, '#a9a6c2', 'center');
  CLASS_IDS.forEach((id, i) => {
    const r = cards[i];
    const cls = CLASSES[id];
    const d = deriveStats(cls.stats, cls.equipCost);
    panel(ctx, r, cls.color);
    const x = r.x + 16;
    let y = r.y + 14;
    text(ctx, `[${i + 1}] ${cls.name}`, x, y, 20, cls.color, 'left', true);
    y += 34;
    text(ctx, cls.trait, x, y, 13, '#e8e6f2');
    y += 26;
    const st = cls.stats;
    text(ctx, `민첩 ${st.agi} · 탐지력 ${st.det} · 재주 ${st.dex}`, x, y, 13, '#cfcbe0');
    y += 20;
    text(ctx, `힘 ${st.str} · 활력 ${st.vit}`, x, y, 13, '#cfcbe0');
    y += 26;
    text(ctx, `체력 ${d.maxHp} · 행동 ${secondsPerAction(d.combatFill)}초 · 한 칸 ${secondsPerAction(d.moveFill)}초`, x, y, 13, '#cfcbe0');
    y += 26;
    text(ctx, `무기: ${WEAPONS[cls.weapons[0]].name} / ${WEAPONS[cls.weapons[1]].name}`, x, y, 13, '#cfcbe0');
    y += 20;
    text(ctx, `직업 스킬: ${SKILLS[cls.classSkill].name}`, x, y, 13, '#cfcbe0');
    y += 20;
    text(ctx, cls.armor, x, y, 13, '#9d99b5');
  });
  text(ctx, 'URL: ?seed=숫자 같은 던전 · ?fast=1 페이즈 시간 1/4 (테스트용) · ?latency=ms 입력 지연 보정', w / 2, cards[0].y + cards[0].h + 20, 12, '#6f6b88', 'center');
}

// ---- 종료 ------------------------------------------------------------------

export function drawEndOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  const dead = state.phase === 'dead';
  const shown = state.bag.slice(0, 8);
  const ph = 170 + shown.length * 20;
  const r = { x: (w - 460) / 2, y: Math.max(10, (h - ph) / 2), w: 460, h: ph };
  panel(ctx, r, dead ? '#ff5a5a' : '#8a5cff');
  text(ctx, dead ? '사망' : '탈출 성공', w / 2, r.y + 16, 24, dead ? '#ff7a7a' : '#a98aff', 'center', true);
  text(ctx, state.endReason, w / 2, r.y + 52, 13, 'rgba(255,255,255,0.75)', 'center');
  const head = dead
    ? `잃은 것: 착용 장비 + 가방 ${state.bag.length}개 (가치 ${bagValue(state)}골드)`
    : `확보한 전리품: ${state.bag.length}개 (가치 ${bagValue(state)}골드)`;
  text(ctx, head, w / 2, r.y + 78, 14, dead ? '#ffb0b0' : '#e8dcff', 'center', true);
  shown.forEach((it, i) => {
    ctx.save();
    if (dead) ctx.globalAlpha = 0.45;
    text(ctx, itemTitle(it), w / 2, r.y + 104 + i * 20, 13, RARITY_COLOR[it.rarity], 'center');
    ctx.restore();
  });
  if (state.bag.length > shown.length) text(ctx, `외 ${state.bag.length - shown.length}개`, w / 2, r.y + 104 + shown.length * 20, 12, '#9d99b5', 'center');
  text(ctx, dead ? '' : '창고 보관과 착용은 다음 단계에서 구현됩니다.', w / 2, r.y + ph - 50, 12, '#8d89a5', 'center');
  text(ctx, 'R 또는 화면 터치: 직업 선택으로', w / 2, r.y + ph - 28, 13, 'rgba(255,255,255,0.7)', 'center');
}
