// 탐험 화면(탑다운 타일, 임시 그림), 직업 선택, 종료 화면
import { BAG_COLS, BAG_ROWS, ENCOUNTER_RANGE, EXTRACT_TICKS, GAUGE_MAX, POCKET_COLS, POCKET_ROWS, TICK_MS, TILE_WALL } from '../sim/constants';
import { CLASSES, MONSTERS, WEAPONS } from '../sim/data';
import { bagCount, EQUIP_SLOTS, usedCells } from '../sim/inventory';
import { itemBase, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { Dir, GameState, Item } from '../sim/types';
import { isVisible } from '../sim/vision';
import { exploreLayout, FONT, fontPx, UI, type DPad, type Rect } from './layout';
import { drawPhaseBadge } from './overlays';

const TS = 32; // 타일 한 칸의 화면 크기(px)

export interface ExploreInfo {
  /** 최근 알림 (오래된 것부터) */
  feed: readonly string[];
  seed: number;
  realMs: number;
  /** 방향 패드에서 누르고 있는 방향 (터치) */
  padDir: Dir | null;
}

/** 한 칸에 걸리는 평균 시간 (남은 게이지가 다음 칸으로 넘어가므로 나눗셈 그대로) */
function secondsPerAction(fill: number): string {
  return ((GAUGE_MAX / fill) * (TICK_MS / 1000)).toFixed(2);
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size)}px ${FONT}`;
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

/** 터치용 큰 버튼: 위에 이름, 아래에 작은 보조 글자 */
function thumbButton(ctx: CanvasRenderingContext2D, r: Rect, label: string, sub: string, accent: string): void {
  ctx.fillStyle = 'rgba(10,9,16,0.72)';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 - 12, 16, '#f0e8ff', 'center', true);
  if (sub !== '') text(ctx, sub, r.x + r.w / 2, r.y + r.h / 2 + 8, 12, '#a9a6c2', 'center');
}

/** 터치: 달리기 켜기/끄기 + 스테미너 막대 */
function drawSprintToggle(ctx: CanvasRenderingContext2D, r: Rect, on: boolean, winded: boolean, ratio: number): void {
  ctx.fillStyle = on ? 'rgba(60,48,12,0.85)' : 'rgba(10,9,16,0.72)';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.strokeStyle = on ? (winded ? '#ff9a4a' : '#ffd24a') : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, on ? (winded ? '달리기 · 숨참' : '달리기 켬 ×2') : '달리기 끔', r.x + r.w / 2, r.y + 7, 14, on ? '#ffe9a8' : '#cfcbe0', 'center', true);
  drawBar(ctx, r.x + 10, r.y + r.h - 11, r.w - 20, ratio, winded ? '#ff9a4a' : '#ffd24a', 5);
}

/** 가상 방향 패드: 반투명 십자, 누르는 방향은 밝게 */
function drawDPad(ctx: CanvasRenderingContext2D, p: DPad, active: Dir | null): void {
  const k = p.key;
  const arms: { dir: Dir; x: number; y: number; arrow: string }[] = [
    { dir: 'up', x: p.cx - k / 2, y: p.cy - k * 1.5, arrow: '▲' },
    { dir: 'down', x: p.cx - k / 2, y: p.cy + k / 2, arrow: '▼' },
    { dir: 'left', x: p.cx - k * 1.5, y: p.cy - k / 2, arrow: '◀' },
    { dir: 'right', x: p.cx + k / 2, y: p.cy - k / 2, arrow: '▶' },
  ];
  ctx.fillStyle = 'rgba(10,9,16,0.45)';
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, k * 1.55, 0, Math.PI * 2);
  ctx.fill();
  for (const a of arms) {
    const on = a.dir === active;
    ctx.fillStyle = on ? 'rgba(255,210,74,0.55)' : 'rgba(40,36,58,0.8)';
    ctx.beginPath();
    ctx.roundRect(a.x + 3, a.y + 3, k - 6, k - 6, 10);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd24a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = on ? '#fff3c4' : 'rgba(240,232,255,0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(a.arrow, a.x + k / 2, a.y + k / 2 + 1);
  }
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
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

  // 상자 · 시체 · 버린 물건
  for (const c of state.containers) {
    if (c.kind === 'stash' || state.explored[c.y * state.width + c.x] === 0) continue;
    const cx = c.x * TS - camX;
    const cy = c.y * TS - camY;
    const full = (c.kind === 'chest' && !c.generated) || c.items.length > 0;
    if (c.kind === 'chest') {
      ctx.fillStyle = full ? '#a8742a' : '#4a3d28';
      ctx.fillRect(cx + 6, cy + 9, TS - 12, TS - 16);
      ctx.strokeStyle = full ? '#ffd24a' : '#6a5a3a';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 6, cy + 9, TS - 12, TS - 16);
    } else if (c.kind === 'corpse') {
      ctx.strokeStyle = full ? '#d8d0c0' : '#5a5650';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy + 8);
      ctx.lineTo(cx + TS - 8, cy + TS - 8);
      ctx.moveTo(cx + TS - 8, cy + 8);
      ctx.lineTo(cx + 8, cy + TS - 8);
      ctx.stroke();
    } else {
      ctx.fillStyle = full ? '#8a6a4a' : '#4a3d30';
      ctx.beginPath();
      ctx.arc(cx + TS / 2, cy + TS / 2 + 2, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // 아직 남은 게 있으면 반짝인다
    if (full && c.kind !== 'chest') {
      ctx.fillStyle = `rgba(255,230,150,${0.3 + 0.3 * Math.sin(info.realMs / 200)})`;
      ctx.fillRect(cx + TS / 2 - 2, cy + 3, 4, 4);
    }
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
    const regroup = m.regroup > 0;
    ctx.lineWidth = near && !regroup ? 4 : 2;
    ctx.strokeStyle = regroup ? '#7fd8ff' : m.stun > 0 ? '#8a8a8a' : m.active ? '#ff5a5a' : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    text(ctx, def.glyph, cx, cy - 8, 14, '#101018', 'center', true);
    if (regroup) {
      // 후퇴로 떼어 낸 상대: 재정비 중에는 쫓아오지도, 다시 싸우지도 않는다
      text(ctx, `재정비 ${Math.ceil((m.regroup * TICK_MS) / 1000)}`, cx, cy - TS * 0.95, 11, '#7fd8ff', 'center', true);
    } else if (m.active) drawBar(ctx, cx - TS * 0.35, cy + TS * 0.42, TS * 0.7, m.moveGauge / GAUGE_MAX, '#ff5a5a');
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
  // 스테미너 (달리기)
  drawBar(ctx, px - TS * 0.35, py + TS * 0.42 + 6, TS * 0.7, hero.stamina / hero.derived.staminaMax, hero.winded ? '#ff9a4a' : '#ffd24a', 3);
  if (hero.sprint) text(ctx, hero.winded ? '숨참' : '달리기', px, py - TS * 0.95, 11, hero.winded ? '#ff9a4a' : '#ffd24a', 'center', true);

  // HUD
  const alive = state.monsters.filter((m) => m.alive).length;
  const wpn = WEAPONS[hero.weapons[hero.weaponIdx]];
  const bagItems = state.bag.map((e) => e.item);
  const lines = [
    `${cls.name}  ·  체력 ${hero.hp} / ${hero.maxHp}  ·  방어도 ${hero.gear.armor}`,
    `탐지력 ${hero.stats.det} → 한 칸 ${secondsPerAction(hero.derived.moveFill)}초 · 달리기 ${hero.sprint ? (hero.winded ? '숨참' : '켬 (2칸)') : '끔'}${UI.touch ? '' : ' (Shift)'}`,
    `스테미너 ${Math.floor(hero.stamina / 10)}/${Math.floor(hero.derived.staminaMax / 10)} (민첩 ${hero.stats.agi})`,
    `가방 ${usedCells(state.bag)}/${BAG_COLS * BAG_ROWS}칸 · 주머니 ${usedCells(state.pocket)}/${POCKET_COLS * POCKET_ROWS} · 가치 ${valueOf(bagItems)}`,
    `무기 ${wpn.name}  ·  물약 ${bagCount(state, 'potion')}${bagCount(state, 'axe') > 0 ? `  ·  손도끼 ${bagCount(state, 'axe')}` : ''}`,
    `${state.currentRoom >= 0 ? `방 ${state.currentRoom + 1}` : '복도'}  ·  몬스터 ${alive}마리  ·  시드 ${info.seed}`,
  ];
  if (hero.encounterImmune > 0) lines.push(`도주 중 ${((hero.encounterImmune * TICK_MS) / 1000).toFixed(1)}초`);
  // 작은 화면에서는 줄 간격과 폭을 줄이고, 시드 줄은 뺀다
  const hudLines = UI.compact ? lines.filter((_, i) => i !== 5 && i !== 1) : lines;
  const lh = UI.compact ? 18 : 20;
  const hudW = UI.compact ? Math.min(300, w * 0.36) : 330;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(8, 8, hudW, hudLines.length * lh + 12);
  hudLines.forEach((line, i) => text(ctx, line, 16, 14 + i * lh, UI.compact ? 12 : 13, '#e8e6f2'));

  const badgeW = UI.compact ? Math.min(260, w * 0.34) : 300;
  drawPhaseBadge(ctx, { x: w / 2 - badgeW / 2 + (UI.compact ? 40 : 0), y: 10, w: badgeW, h: 30 }, 14, state, info.realMs);
  const L = exploreLayout(w, h);
  if (L.dpad !== null && L.potion !== null && L.swap !== null) {
    drawDPad(ctx, L.dpad, info.padDir);
    thumbButton(ctx, L.map, '지도', '', 'rgba(255,255,255,0.3)');
    thumbButton(ctx, L.bag, '가방', `${usedCells(state.bag)}/${BAG_COLS * BAG_ROWS}`, 'rgba(255,255,255,0.3)');
    thumbButton(ctx, L.potion, '물약', `${bagCount(state, 'potion')}개`, bagCount(state, 'potion') > 0 ? '#5fd16a' : 'rgba(255,255,255,0.2)');
    thumbButton(ctx, L.swap, '⇄ 교체', WEAPONS[hero.weapons[hero.weaponIdx === 0 ? 1 : 0]].name, '#5aa0ff');
    if (L.sprint !== null) drawSprintToggle(ctx, L.sprint, hero.sprint, hero.winded, hero.stamina / hero.derived.staminaMax);
  } else {
    button(ctx, L.map, '지도', 'M');
    button(ctx, L.bag, '가방', 'B');
  }

  // 탈출 충전
  if (state.extract !== null) {
    const bw = Math.min(420, w * 0.6);
    const by = h * 0.68;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(w / 2 - bw / 2 - 10, by - 30, bw + 20, 56);
    text(ctx, `탈출 중  ${((state.extract.progress * TICK_MS) / 1000).toFixed(1)} / ${(EXTRACT_TICKS * TICK_MS) / 1000}초  ·  움직이면 취소`, w / 2, by - 24, 14, '#d8c8ff', 'center', true);
    drawBar(ctx, w / 2 - bw / 2, by, bw, state.extract.progress / EXTRACT_TICKS, '#8a5cff', 12);
  }

  if (!UI.touch) {
    text(ctx, '이동: WASD / 방향키 (누르고 있기) · 마우스: 화면을 누르고 있기 · Shift: 달리기 · 1: 물약 · E: 무기 교체 · M: 지도 · B: 가방', w / 2, h - 26, 12, 'rgba(255,255,255,0.55)', 'center');
    text(ctx, '상자·시체 위에 서면 루팅 창이 열린다 · 탈출구 위에서 15초를 버티면 탈출 · 주황색 방은 곧 무너진다', w / 2, h - 44, 12, 'rgba(255,255,255,0.4)', 'center');
  }
  // 터치 화면에서는 패드와 버튼 사이 가운데 아래에 알림을 띄운다
  const feed = info.feed.slice(UI.compact ? -3 : -4);
  const feedBottom = UI.touch ? h - 24 : h - 72;
  feed.forEach((ln, i) => {
    const fromEnd = feed.length - 1 - i;
    text(ctx, ln, w / 2, feedBottom - fromEnd * 20, fromEnd === 0 ? 15 : 13, fromEnd === 0 ? '#ffe9a8' : 'rgba(255,233,168,0.6)', 'center', fromEnd === 0);
  });
}

// ---- 종료 ------------------------------------------------------------------

export function drawEndOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  const dead = state.phase === 'dead';
  const bag = state.bag.map((e) => e.item);
  const pocket = state.pocket.map((e) => e.item);
  const equipped = EQUIP_SLOTS.map((s) => state.equipment[s]).filter((it): it is Item => it !== null);
  const shown = bag.slice(0, 8);
  const ph = 196 + shown.length * 20;
  const r = { x: (w - 480) / 2, y: Math.max(10, (h - ph) / 2), w: 480, h: ph };
  panel(ctx, r, dead ? '#ff5a5a' : '#8a5cff');
  text(ctx, dead ? '사망' : '탈출 성공', w / 2, r.y + 16, 24, dead ? '#ff7a7a' : '#a98aff', 'center', true);
  text(ctx, state.endReason, w / 2, r.y + 52, 13, 'rgba(255,255,255,0.75)', 'center');
  const head = dead
    ? `잃은 것: 착용 장비 ${equipped.length}개 + 가방 ${bag.length}개 (가치 ${valueOf(bag) + valueOf(equipped)})`
    : `창고로: 가방 ${bag.length}개 (가치 ${valueOf(bag)}) · 착용 장비는 다음 판에도 유지`;
  text(ctx, head, w / 2, r.y + 78, 14, dead ? '#ffb0b0' : '#e8dcff', 'center', true);
  text(ctx, `안전 주머니로 지킨 것: ${pocket.length}개 (가치 ${valueOf(pocket)})`, w / 2, r.y + 102, 13, '#d8c8ff', 'center');
  shown.forEach((it, i) => {
    ctx.save();
    if (dead) ctx.globalAlpha = 0.45;
    text(ctx, `${itemTitle(it)} · ${itemBase(it).w}×${itemBase(it).h}`, w / 2, r.y + 128 + i * 20, 13, RARITY_COLOR[it.rarity], 'center');
    ctx.restore();
  });
  if (bag.length > shown.length) text(ctx, `외 ${bag.length - shown.length}개`, w / 2, r.y + 128 + shown.length * 20, 12, '#9d99b5', 'center');
  text(ctx, 'R 또는 화면 터치: 로비로', w / 2, r.y + ph - 28, 13, 'rgba(255,255,255,0.7)', 'center');
}
