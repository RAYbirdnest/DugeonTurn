// 탐험 화면(탑다운 타일, 임시 그림), 직업 선택, 종료 화면
import { defOf } from '../sim/monsters';
import { BAG_COLS, BAG_ROWS, ENCOUNTER_RANGE, EXTRACT_TICKS, GAUGE_MAX, TICK_MS, TILE_WALL } from '../sim/constants';
import { CLASSES, WEAPONS } from '../sim/data';
import { bagCount, EQUIP_SLOTS, usedCells } from '../sim/inventory';
import { itemBase, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { Dir, GameState, Item } from '../sim/types';
import { isVisible } from '../sim/vision';
import { exploreLayout, UI, type DPad, type Rect } from './layout';
import { button, meter, panel, roundRect, T, txt, type BtnKind } from './theme';
import { drawPhaseBadge } from './overlays';
import { drawFaceFrame, drawHeroFace } from './portrait';

const TS = 32; // 타일 한 칸의 화면 크기(px)

export interface ExploreInfo {
  seed: number;
  /** 마지막으로 체력이 줄었을/늘었을 때 (실제 시각 ms, 얼굴 표정용) */
  hurtAt: number;
  healAt: number;
  realMs: number;
  /** 방향 패드에서 누르고 있는 방향 (터치) */
  padDir: Dir | null;
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false): void {
  txt(ctx, str, x, y, size, color, { align, bold });
}

function drawBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string, h = 4): void {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}

/** PC 오른쪽 위 작은 버튼 (이름 + 단축키) */
function keyButton(ctx: CanvasRenderingContext2D, r: Rect, label: string, key: string): void {
  button(ctx, r, label, { sub: key });
}

/** 터치용 큰 버튼: 위에 이름, 아래에 작은 보조 글자 */
function thumbButton(ctx: CanvasRenderingContext2D, r: Rect, label: string, sub: string, kind: BtnKind = 'normal', disabled = false): void {
  button(ctx, r, label, { sub: sub === '' ? undefined : sub, size: 16, kind, disabled });
}

/** 터치: 달리기 켜기/끄기 + 스테미너 막대 */
function drawSprintToggle(ctx: CanvasRenderingContext2D, r: Rect, on: boolean, winded: boolean, ratio: number): void {
  button(ctx, { x: r.x, y: r.y, w: r.w, h: r.h }, '', { active: on, kind: on ? 'primary' : 'normal' });
  text(ctx, on ? (winded ? '달리기 · 숨참' : '달리기 켬 ×2') : '달리기 끔', r.x + r.w / 2, r.y + 7, 14, on ? T.goldHi : T.textSub, 'center', true);
  meter(ctx, r.x + 12, r.y + r.h - 12, r.w - 24, 5, ratio, winded ? '#e08a3a' : T.gold, 'hud.sprint');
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
  ctx.save();
  ctx.fillStyle = 'rgba(12,9,6,0.5)';
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, k * 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const a of arms) {
    const on = a.dir === active;
    const g = ctx.createLinearGradient(0, a.y, 0, a.y + k);
    g.addColorStop(0, on ? '#8a6a2c' : 'rgba(58,47,35,0.85)');
    g.addColorStop(1, on ? '#4a3612' : 'rgba(26,21,16,0.85)');
    ctx.fillStyle = g;
    roundRect(ctx, a.x + 3, a.y + 3 + (on ? 1 : 0), k - 6, k - 6, 10);
    ctx.fill();
    ctx.strokeStyle = on ? T.goldHi : 'rgba(168,131,76,0.45)';
    ctx.lineWidth = on ? 2 : 1.2;
    ctx.stroke();
    txt(ctx, a.arrow, a.x + k / 2, a.y + k / 2 + 1 + (on ? 1 : 0), 20, on ? '#fff3c4' : 'rgba(236,224,194,0.85)', { align: 'center', bold: true, baseline: 'middle' });
  }
  ctx.restore();
}

/** 왼쪽 위: 얼굴 + 체력(숫자·막대) + 스테미너 막대 */
function drawHeroHud(ctx: CanvasRenderingContext2D, state: GameState, info: ExploreInfo): void {
  const hero = state.hero;
  const size = UI.compact ? 64 : 84;
  const face = { x: 10, y: 10, w: size, h: size };
  const barW = UI.compact ? 120 : 150;
  panel(ctx, { x: 4, y: 4, w: size + barW + 26, h: size + 12 }, { corners: false });
  drawFaceFrame(ctx, face, hero.hp, hero.maxHp, info.realMs);
  drawHeroFace(ctx, face, { hp: hero.hp, maxHp: hero.maxHp, hurtAge: info.realMs - info.hurtAt, healAge: info.realMs - info.healAt, now: info.realMs });
  const x = face.x + size + 10;
  const ratio = hero.hp / Math.max(1, hero.maxHp);
  const color = ratio > 0.6 ? '#5fbf5a' : ratio > 0.3 ? '#e0b040' : '#e04a3a';
  txt(ctx, `${hero.hp}`, x, face.y + 2, UI.compact ? 20 : 24, color, { bold: true, shadow: true });
  txt(ctx, `/ ${hero.maxHp}`, x + (UI.compact ? 40 : 48), face.y + (UI.compact ? 8 : 10), 12, T.textDim);
  meter(ctx, x, face.y + size * 0.5, barW, 10, ratio, color, 'hud.hp');
  meter(ctx, x, face.y + size * 0.5 + 17, barW, 6, hero.stamina / hero.derived.staminaMax, hero.winded ? '#e08a3a' : T.gold, 'hud.stamina');
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

// ---- 탐험 ------------------------------------------------------------------

export function drawExplore(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  ctx.fillStyle = '#080605';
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
      ctx.fillStyle = wall ? (vis ? '#3e3428' : '#1d1813') : vis ? '#2b241c' : '#15110d';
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
      ctx.strokeStyle = vis ? 'rgba(255,226,170,0.05)' : 'rgba(255,226,170,0.02)';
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
    const def = defOf(state, m);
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

  // 횃불빛: 플레이어 둘레는 따뜻하게, 화면 가장자리는 어둡게
  const torch = ctx.createRadialGradient(px, py, TS * 1.5, px, py, Math.max(w, h) * 0.65);
  torch.addColorStop(0, 'rgba(255,170,80,0.06)');
  torch.addColorStop(0.45, 'rgba(0,0,0,0)');
  torch.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = torch;
  ctx.fillRect(0, 0, w, h);

  // 상태는 글 대신 얼굴로: 체력이 줄수록 피범벅이 되는 얼굴 + 체력·스테미너 막대
  drawHeroHud(ctx, state, info);

  const badgeW = UI.compact ? Math.min(260, w * 0.34) : 300;
  const badge = { x: w / 2 - badgeW / 2 + (UI.compact ? 40 : 0), y: 10, w: badgeW, h: 30 };
  drawPhaseBadge(ctx, badge, 14, state, info.realMs);
  // 열린 탈출구가 있으면 배지 옆에 초록 표시 (위치는 지도에서 대략)
  const open = state.exits.filter((e) => e.open).length;
  if (open > 0) {
    const pill = { x: badge.x + badge.w + 6, y: badge.y, w: 92, h: badge.h };
    ctx.save();
    ctx.fillStyle = `rgba(36,92,48,${0.78 + 0.18 * Math.sin(info.realMs / 300)})`;
    roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#8fd06a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    text(ctx, `탈출구 ${open}`, pill.x + pill.w / 2, pill.y + 8, 13, '#e0ffd0', 'center', true);
  }
  const L = exploreLayout(w, h);
  if (L.dpad !== null && L.potion !== null && L.swap !== null) {
    drawDPad(ctx, L.dpad, info.padDir);
    thumbButton(ctx, L.map, '지도', '');
    thumbButton(ctx, L.bag, '가방', `${usedCells(state.bag)}/${BAG_COLS * BAG_ROWS}`);
    thumbButton(ctx, L.potion, '물약', `${bagCount(state, 'potion')}개`, bagCount(state, 'potion') > 0 ? 'ok' : 'normal', bagCount(state, 'potion') === 0);
    thumbButton(ctx, L.swap, '⇄ 교체', WEAPONS[hero.weapons[hero.weaponIdx === 0 ? 1 : 0]].name);
    if (L.sprint !== null) drawSprintToggle(ctx, L.sprint, hero.sprint, hero.winded, hero.stamina / hero.derived.staminaMax);
  } else {
    keyButton(ctx, L.map, '지도', 'M');
    keyButton(ctx, L.bag, '가방', 'B');
  }

  // 탈출 충전
  if (state.extract !== null) {
    const bw = Math.min(420, w * 0.6);
    const by = h * 0.68;
    panel(ctx, { x: w / 2 - bw / 2 - 12, y: by - 32, w: bw + 24, h: 60 }, { accent: 'rgba(185,160,255,0.8)' });
    text(ctx, `탈출 ${(((EXTRACT_TICKS - state.extract.progress) * TICK_MS) / 1000).toFixed(1)}초`, w / 2, by - 24, 14, T.arcane, 'center', true);
    meter(ctx, w / 2 - bw / 2, by, bw, 12, state.extract.progress / EXTRACT_TICKS, '#9a7aff');
  }

  if (!UI.touch) {
    text(ctx, '이동: WASD / 방향키 (누르고 있기) · 마우스: 화면을 누르고 있기 · Shift: 달리기 · 1: 물약 · E: 무기 교체 · M: 지도 · B: 가방', w / 2, h - 26, 12, 'rgba(236,224,194,0.55)', 'center');
    text(ctx, '상자·시체 위에 서면 루팅 창이 열린다 · 탈출구 위에서 15초를 버티면 탈출 · 주황색 방은 곧 무너진다', w / 2, h - 44, 12, 'rgba(236,224,194,0.4)', 'center');
  }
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
  ctx.fillStyle = dead ? 'rgba(40,4,2,0.55)' : 'rgba(8,4,20,0.5)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, r, { accent: dead ? '#d0402a' : '#9a7aff', glow: true, tone: 'raised' });
  txt(ctx, dead ? '사망' : '탈출 성공', w / 2, r.y + 14, 28, dead ? '#ff7a6a' : '#c4b0ff', { align: 'center', bold: true, title: true, shadow: true });
  text(ctx, state.endReason, w / 2, r.y + 54, 13, T.textSub, 'center');
  const head = dead
    ? `잃은 것: 착용 장비 ${equipped.length}개 + 가방 ${bag.length}개 (가치 ${valueOf(bag) + valueOf(equipped)})`
    : `창고로: 가방 ${bag.length}개 (가치 ${valueOf(bag)}) · 착용 장비는 다음 판에도 유지`;
  text(ctx, head, w / 2, r.y + 78, 14, dead ? '#ffb6a2' : '#e8dcff', 'center', true);
  text(ctx, `안전 주머니로 지킨 것: ${pocket.length}개 (가치 ${valueOf(pocket)})`, w / 2, r.y + 102, 13, T.arcane, 'center');
  shown.forEach((it, i) => {
    ctx.save();
    if (dead) ctx.globalAlpha = 0.45;
    text(ctx, `${itemTitle(it)} · ${itemBase(it).w}×${itemBase(it).h}`, w / 2, r.y + 128 + i * 20, 13, RARITY_COLOR[it.rarity], 'center');
    ctx.restore();
  });
  if (bag.length > shown.length) text(ctx, `외 ${bag.length - shown.length}개`, w / 2, r.y + 128 + shown.length * 20, 12, T.textDim, 'center');
  text(ctx, UI.touch ? '화면을 누르면 로비로' : 'R 또는 클릭: 로비로', w / 2, r.y + ph - 28, 13, T.goldHi, 'center');
}
