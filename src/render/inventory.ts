// 인벤토리·루팅 화면. 왼쪽: 컨테이너(상자·시체·더미·창고), 가운데: 가방 6×5 + 안전 주머니 3칸, 오른쪽: 장비 11칸.
// 컨테이너 아이템은 하나씩 차례로 드러나고, 등급이 높을수록 오래 걸리며 연출이 화려하다.
import { BAG_COLS, BAG_ROWS, POCKET_COLS, POCKET_ROWS } from '../sim/constants';
import { accessibleContainer, EQUIP_SLOT_LABEL, EQUIP_SLOTS, pocketAllowed, slotsForItem, usedCells } from '../sim/inventory';
import { itemBase, itemLines, itemTitle, RARITY_COLOR } from '../sim/items';
import type { Cmd, EquipSlot, GameState, GridEntry, Item, Rarity } from '../sim/types';
import { FONT, inRect, type Rect } from './layout';

export type InvSel =
  | { where: 'container'; itemId: number }
  | { where: 'bag'; itemId: number }
  | { where: 'pocket'; itemId: number }
  | { where: 'equip'; slot: EquipSlot }
  | null;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  color: string;
  size: number;
}

interface Burst {
  x: number;
  y: number;
  born: number;
  until: number;
  color: string;
  rays: boolean;
}

export interface InvUi {
  sel: InvSel;
  page: number;
  /** 이미 드러난 아이템 */
  revealed: Set<number>;
  revealingId: number;
  revealMs: number;
  particles: Particle[];
  bursts: Burst[];
  /** 유니크 등장 시 화면 번쩍임 */
  flashUntil: number;
}

export function createInvUi(): InvUi {
  return { sel: null, page: 0, revealed: new Set(), revealingId: -1, revealMs: 0, particles: [], bursts: [], flashUntil: 0 };
}

/** 등급별로 드러나는 데 걸리는 시간 */
export const REVEAL_MS: Record<Rarity, number> = { common: 350, uncommon: 550, rare: 950, unique: 1600 };

// ---- 배치 ------------------------------------------------------------------

export interface InvLayout {
  s: number;
  close: Rect;
  enter: Rect;
  reselect: Rect;
  container: Rect;
  takeAll: Rect;
  pagePrev: Rect;
  pageNext: Rect;
  rowsPerPage: number;
  rowH: number;
  rowsTop: number;
  bag: Rect;
  pocket: Rect;
  cell: number;
  equip: Record<EquipSlot, Rect>;
  stats: Rect;
  detail: Rect;
  actions: Rect[];
}

export function invLayout(w: number, h: number): InvLayout {
  const s = Math.max(0.55, Math.min(1.15, Math.min(w / 1180, h / 700)));
  const pad = 14 * s;
  const headerH = 40 * s;
  const cell = 46 * s;
  const container = { x: pad, y: pad + headerH, w: 300 * s, h: h - pad * 2 - headerH };
  const midX = container.x + container.w + pad * 1.5;
  const bag = { x: midX, y: container.y + 22 * s, w: cell * BAG_COLS, h: cell * BAG_ROWS };
  const pocket = { x: midX, y: bag.y + bag.h + 34 * s, w: cell * POCKET_COLS, h: cell * POCKET_ROWS };
  const rightX = bag.x + bag.w + pad * 1.5;
  const rightW = Math.max(220 * s, w - pad - rightX);
  const slotW = (rightW - 8 * s) / 2;
  const slotH = 42 * s;
  const y0 = container.y + 22 * s;
  const colA: EquipSlot[] = ['main', 'sub', 'ring1', 'ring2', 'neck', 'cloak'];
  const colB: EquipSlot[] = ['head', 'chest', 'legs', 'feet', 'hands'];
  const equip = {} as Record<EquipSlot, Rect>;
  colA.forEach((slot, i) => (equip[slot] = { x: rightX, y: y0 + i * (slotH + 6 * s), w: slotW, h: slotH }));
  colB.forEach((slot, i) => (equip[slot] = { x: rightX + slotW + 8 * s, y: y0 + i * (slotH + 6 * s), w: slotW, h: slotH }));
  const stats = { x: rightX, y: y0 + 6 * (slotH + 6 * s) + 4 * s, w: rightW, h: 110 * s };
  const detail = { x: midX, y: h - pad - 150 * s, w: w - pad - midX, h: 150 * s };
  const bw = 132 * s;
  const bh = 38 * s;
  const actions: Rect[] = [];
  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    actions.push({ x: detail.x + detail.w - (bw * 2 + 18 * s) + col * (bw + 8 * s), y: detail.y + 14 * s + row * (bh + 10 * s), w: bw, h: bh });
  }
  const rowH = 44 * s;
  const rowsTop = container.y + 42 * s;
  const rowsPerPage = Math.max(1, Math.floor((container.h - 42 * s - 40 * s) / rowH));
  return {
    s,
    close: { x: w - pad - 46 * s, y: pad, w: 46 * s, h: 32 * s },
    enter: { x: w - pad - 180 * s, y: pad - 2 * s, w: 180 * s, h: 36 * s },
    reselect: { x: w - pad - 180 * s - 10 * s - 130 * s, y: pad - 2 * s, w: 130 * s, h: 36 * s },
    container,
    takeAll: { x: container.x + container.w - 118 * s, y: container.y + 6 * s, w: 110 * s, h: 28 * s },
    pagePrev: { x: container.x + 8 * s, y: container.y + container.h - 34 * s, w: 70 * s, h: 28 * s },
    pageNext: { x: container.x + container.w - 78 * s, y: container.y + container.h - 34 * s, w: 70 * s, h: 28 * s },
    rowsPerPage,
    rowH,
    rowsTop,
    bag,
    pocket,
    cell,
    equip,
    stats,
    detail,
    actions,
  };
}

function rowRect(L: InvLayout, i: number): Rect {
  return { x: L.container.x + 8 * L.s, y: L.rowsTop + i * L.rowH, w: L.container.w - 16 * L.s, h: L.rowH - 6 * L.s };
}

function entryRect(grid: Rect, cell: number, e: GridEntry): Rect {
  const b = itemBase(e.item);
  return { x: grid.x + e.x * cell + 2, y: grid.y + e.y * cell + 2, w: b.w * cell - 4, h: b.h * cell - 4 };
}

// ---- 선택과 행동 --------------------------------------------------------------

export function selectedItem(state: GameState, sel: InvSel): Item | null {
  if (sel === null) return null;
  switch (sel.where) {
    case 'container':
      return accessibleContainer(state)?.items.find((it) => it.id === sel.itemId) ?? null;
    case 'bag':
      return state.bag.find((e) => e.item.id === sel.itemId)?.item ?? null;
    case 'pocket':
      return state.pocket.find((e) => e.item.id === sel.itemId)?.item ?? null;
    case 'equip':
      return state.equipment[sel.slot];
  }
}

export interface InvAction {
  label: string;
  cmd: Exclude<Cmd, null>;
  danger?: boolean;
}

export function actionsFor(state: GameState, ui: InvUi): InvAction[] {
  const sel = ui.sel;
  const item = selectedItem(state, sel);
  if (sel === null || item === null) return [];
  const lobby = state.phase === 'lobby';
  const dropLabel = lobby ? '창고에 넣기' : '버리기';
  const out: InvAction[] = [];
  switch (sel.where) {
    case 'container': {
      const c = accessibleContainer(state);
      if (c !== undefined && ui.revealed.has(item.id)) out.push({ label: '가져가기', cmd: { kind: 'take', containerId: c.id, itemId: item.id } });
      return out;
    }
    case 'bag': {
      const slots = slotsForItem(state, item);
      if (slots.includes('main')) out.push({ label: '주무기로 장착', cmd: { kind: 'equip', itemId: item.id, slot: 'main' } });
      if (slots.includes('sub')) out.push({ label: '보조무기로 장착', cmd: { kind: 'equip', itemId: item.id, slot: 'sub' } });
      if (slots.includes('ring1')) {
        const slot: EquipSlot = state.equipment.ring1 === null ? 'ring1' : state.equipment.ring2 === null ? 'ring2' : 'ring1';
        out.push({ label: '장착', cmd: { kind: 'equip', itemId: item.id, slot } });
      } else if (slots.length === 1 && slots[0] !== 'sub') {
        out.push({ label: '장착', cmd: { kind: 'equip', itemId: item.id, slot: slots[0] } });
      }
      if (pocketAllowed(item)) out.push({ label: '주머니에 넣기', cmd: { kind: 'pocket', itemId: item.id } });
      out.push({ label: dropLabel, cmd: { kind: 'drop', itemId: item.id }, danger: !lobby });
      return out.slice(0, 4);
    }
    case 'pocket':
      out.push({ label: '가방으로', cmd: { kind: 'unpocket', itemId: item.id } });
      out.push({ label: dropLabel, cmd: { kind: 'drop', itemId: item.id }, danger: !lobby });
      return out;
    case 'equip':
      if (sel.slot === 'main' || sel.slot === 'sub') return out;
      out.push({ label: '해제', cmd: { kind: 'unequip', slot: sel.slot } });
      out.push({ label: dropLabel, cmd: { kind: 'drop', itemId: item.id }, danger: !lobby });
      return out;
  }
}

/** 발밑 컨테이너에서 이미 드러난 아이템을 모두 가져가는 명령들 */
export function takeAllCmds(state: GameState, ui: InvUi): Exclude<Cmd, null>[] {
  const c = accessibleContainer(state);
  if (c === undefined) return [];
  return c.items.filter((it) => ui.revealed.has(it.id)).map((it) => ({ kind: 'take', containerId: c.id, itemId: it.id }));
}

// ---- 드러내기와 연출 -----------------------------------------------------------

/** 매 프레임: 컨테이너의 다음 아이템을 살펴보고, 다 살펴보면 등급에 맞는 연출을 낸다 */
export function updateReveal(state: GameState, ui: InvUi, dtMs: number, w: number, h: number, nowMs: number): void {
  for (const e of state.bag) ui.revealed.add(e.item.id);
  for (const e of state.pocket) ui.revealed.add(e.item.id);
  for (const s of EQUIP_SLOTS) {
    const it = state.equipment[s];
    if (it !== null) ui.revealed.add(it.id);
  }
  const c = accessibleContainer(state);
  if (c === undefined) {
    ui.revealingId = -1;
    return;
  }
  const next = c.items.find((it) => !ui.revealed.has(it.id));
  if (next === undefined) {
    ui.revealingId = -1;
    return;
  }
  const L = invLayout(w, h);
  const idx = c.items.indexOf(next);
  if (ui.revealingId !== next.id) {
    ui.revealingId = next.id;
    ui.revealMs = 0;
    ui.page = Math.floor(idx / L.rowsPerPage);
  }
  ui.revealMs += dtMs;
  if (ui.revealMs < REVEAL_MS[next.rarity]) return;
  ui.revealed.add(next.id);
  ui.revealingId = -1;
  const r = rowRect(L, idx - ui.page * L.rowsPerPage);
  spawnRevealFx(ui, next.rarity, r.x + 26 * L.s, r.y + r.h / 2, nowMs, L.s);
}

function spawnRevealFx(ui: InvUi, rarity: Rarity, x: number, y: number, now: number, s: number): void {
  const add = (n: number, colors: readonly string[], speed: number, life: number, size: number): void => {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const v = speed * (0.4 + Math.random() * 0.8);
      ui.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, born: now, life: life * (0.7 + Math.random() * 0.5), color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.8) * s });
    }
  };
  switch (rarity) {
    case 'common':
      return;
    case 'uncommon':
      add(10, ['#5fd16a', '#b6f5bb'], 140 * s, 600, 3);
      return;
    case 'rare':
      add(24, ['#5aa0ff', '#b8d8ff', '#ffffff'], 220 * s, 900, 4);
      ui.bursts.push({ x, y, born: now, until: now + 700, color: '#5aa0ff', rays: false });
      return;
    case 'unique':
      add(48, ['#ffb347', '#ffd24a', '#fff3c4', '#ff8a3a'], 320 * s, 1400, 5);
      ui.bursts.push({ x, y, born: now, until: now + 1800, color: '#ffd24a', rays: true });
      ui.flashUntil = now + 320;
      return;
  }
}

// ---- 그리기 ----------------------------------------------------------------

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false, baseline: CanvasTextBaseline = 'top'): void {
  ctx.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function box(ctx: CanvasRenderingContext2D, r: Rect, fill: string, border: string, lw = 1): void {
  ctx.fillStyle = fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = border;
  ctx.lineWidth = lw;
  ctx.strokeRect(r.x + lw / 2, r.y + lw / 2, r.w - lw, r.h - lw);
}

function button(ctx: CanvasRenderingContext2D, r: Rect, label: string, s: number, kind: 'normal' | 'primary' | 'danger' = 'normal'): void {
  const border = kind === 'primary' ? '#ffd24a' : kind === 'danger' ? '#ff7a7a' : 'rgba(255,255,255,0.3)';
  box(ctx, r, 'rgba(24,22,36,0.95)', border, 1.5);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 13 * s, kind === 'danger' ? '#ffc0c0' : '#f0e8ff', 'center', true, 'middle');
}

/** 유니크 아이템 위를 지나가는 금빛 반짝임 */
function shine(ctx: CanvasRenderingContext2D, r: Rect, now: number): void {
  const t = (now % 1800) / 1800;
  const x = r.x - r.w + t * r.w * 3;
  const g = ctx.createLinearGradient(x - 30, r.y, x + 30, r.y + r.h);
  g.addColorStop(0, 'rgba(255,210,74,0)');
  g.addColorStop(0.5, 'rgba(255,230,150,0.35)');
  g.addColorStop(1, 'rgba(255,210,74,0)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();
}

function drawItemTile(ctx: CanvasRenderingContext2D, r: Rect, item: Item, selected: boolean, s: number, now: number): void {
  const color = RARITY_COLOR[item.rarity];
  box(ctx, r, 'rgba(30,27,44,0.98)', color, selected ? 3 : 1.5);
  if (item.rarity === 'unique') shine(ctx, r, now);
  if (item.rarity === 'rare' || item.rarity === 'unique') {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 * s;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.restore();
  }
  const name = itemBase(item).short;
  text(ctx, name, r.x + r.w / 2, r.y + r.h / 2, Math.min(12 * s, (r.w / Math.max(2, name.length)) * 1.6), color, 'center', true, 'middle');
  if (selected) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, grid: Rect, cols: number, rows: number, cell: number): void {
  ctx.fillStyle = 'rgba(12,11,20,0.95)';
  ctx.fillRect(grid.x, grid.y, grid.w, grid.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= cols; x++) {
    ctx.beginPath();
    ctx.moveTo(grid.x + x * cell + 0.5, grid.y);
    ctx.lineTo(grid.x + x * cell + 0.5, grid.y + rows * cell);
    ctx.stroke();
  }
  for (let y = 0; y <= rows; y++) {
    ctx.beginPath();
    ctx.moveTo(grid.x, grid.y + y * cell + 0.5);
    ctx.lineTo(grid.x + cols * cell, grid.y + y * cell + 0.5);
    ctx.stroke();
  }
}

export function drawInventory(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, ui: InvUi, now: number): void {
  const L = invLayout(w, h);
  const s = L.s;
  const lobby = state.phase === 'lobby';
  ctx.fillStyle = 'rgba(5,4,10,0.93)';
  ctx.fillRect(0, 0, w, h);

  text(ctx, lobby ? '준비 — 창고에서 장비를 챙기고 던전에 들어가세요' : '인벤토리  (게임은 계속 진행됩니다 · B 또는 ✕로 닫기)', 14 * s, 18 * s, 16 * s, '#f0e8ff', 'left', true);
  if (lobby) {
    button(ctx, L.enter, '던전 입장 ▶', s, 'primary');
    button(ctx, L.reselect, '직업 다시 고르기', s);
  } else {
    button(ctx, L.close, '✕', s);
  }

  drawContainerPanel(ctx, L, state, ui, now);

  // 가방
  text(ctx, `가방  ${usedCells(state.bag)}/${BAG_COLS * BAG_ROWS}칸`, L.bag.x, L.bag.y - 20 * s, 13 * s, '#cfcbe0', 'left', true);
  drawGrid(ctx, L.bag, BAG_COLS, BAG_ROWS, L.cell);
  for (const e of state.bag) {
    const sel = ui.sel !== null && ui.sel.where === 'bag' && ui.sel.itemId === e.item.id;
    drawItemTile(ctx, entryRect(L.bag, L.cell, e), e.item, sel, s, now);
  }
  // 안전 주머니
  text(ctx, `안전 주머니  ${usedCells(state.pocket)}/${POCKET_COLS * POCKET_ROWS}칸 · 죽어도 남음 · 보물·반지·목걸이만`, L.pocket.x, L.pocket.y - 20 * s, 12 * s, '#d8c8ff', 'left', true);
  drawGrid(ctx, L.pocket, POCKET_COLS, POCKET_ROWS, L.cell);
  ctx.strokeStyle = 'rgba(170,130,255,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(L.pocket.x, L.pocket.y, L.pocket.w, L.pocket.h);
  for (const e of state.pocket) {
    const sel = ui.sel !== null && ui.sel.where === 'pocket' && ui.sel.itemId === e.item.id;
    drawItemTile(ctx, entryRect(L.pocket, L.cell, e), e.item, sel, s, now);
  }

  // 장비
  text(ctx, '장비', L.equip.main.x, L.equip.main.y - 20 * s, 13 * s, '#cfcbe0', 'left', true);
  for (const slot of EQUIP_SLOTS) {
    const r = L.equip[slot];
    const it = state.equipment[slot];
    const sel = ui.sel !== null && ui.sel.where === 'equip' && ui.sel.slot === slot;
    box(ctx, r, 'rgba(18,16,28,0.95)', it === null ? 'rgba(255,255,255,0.12)' : RARITY_COLOR[it.rarity], sel ? 3 : 1.5);
    if (it !== null && it.rarity === 'unique') shine(ctx, r, now);
    text(ctx, EQUIP_SLOT_LABEL[slot], r.x + 6 * s, r.y + 4 * s, 9 * s, '#8d89a5');
    text(ctx, it === null ? '—' : itemBase(it).name, r.x + 6 * s, r.y + 18 * s, 12 * s, it === null ? '#55516a' : RARITY_COLOR[it.rarity], 'left', true);
  }
  drawStats(ctx, L, state);
  drawDetail(ctx, L, state, ui);
  drawFx(ctx, w, h, ui, now, s);
}

function drawContainerPanel(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi, now: number): void {
  const s = L.s;
  const r = L.container;
  box(ctx, r, 'rgba(14,12,22,0.95)', 'rgba(255,255,255,0.12)');
  const c = accessibleContainer(state);
  if (c === undefined) {
    text(ctx, '발밑에 뒤질 것이 없다', r.x + r.w / 2, r.y + 20 * s, 13 * s, '#8d89a5', 'center');
    text(ctx, '상자나 시체 위에 서면 여기에 내용물이 나온다', r.x + r.w / 2, r.y + 42 * s, 11 * s, '#6f6b88', 'center');
    return;
  }
  text(ctx, c.label, r.x + 10 * s, r.y + 12 * s, 14 * s, '#f0e8ff', 'left', true);
  if (c.items.length > 0) button(ctx, L.takeAll, '모두 가져가기', s);
  if (c.items.length === 0) {
    text(ctx, '비어 있다', r.x + r.w / 2, r.y + 60 * s, 13 * s, '#8d89a5', 'center');
    return;
  }
  const pages = Math.max(1, Math.ceil(c.items.length / L.rowsPerPage));
  const page = Math.min(ui.page, pages - 1);
  const start = page * L.rowsPerPage;
  c.items.slice(start, start + L.rowsPerPage).forEach((it, i) => {
    const rr = rowRect(L, i);
    const revealed = ui.revealed.has(it.id);
    const selected = ui.sel !== null && ui.sel.where === 'container' && ui.sel.itemId === it.id;
    if (revealed) {
      const color = RARITY_COLOR[it.rarity];
      box(ctx, rr, 'rgba(30,27,44,0.98)', color, selected ? 3 : 1.5);
      if (it.rarity === 'unique') shine(ctx, rr, now);
      const b = itemBase(it);
      ctx.fillStyle = color;
      ctx.fillRect(rr.x + 8 * s, rr.y + rr.h / 2 - 10 * s, 20 * s, 20 * s);
      text(ctx, itemTitle(it), rr.x + 36 * s, rr.y + 6 * s, 12 * s, color, 'left', true);
      text(ctx, `${b.w}×${b.h}칸`, rr.x + 36 * s, rr.y + 22 * s, 10 * s, '#9d99b5');
      return;
    }
    box(ctx, rr, 'rgba(20,18,28,0.95)', 'rgba(255,255,255,0.1)');
    if (it.id === ui.revealingId) {
      const p = Math.min(1, ui.revealMs / REVEAL_MS[it.rarity]);
      // 오래 걸릴수록 좋은 물건: 레어 이상은 막바지에 색이 비친다
      const tint = p > 0.6 && (it.rarity === 'rare' || it.rarity === 'unique') ? RARITY_COLOR[it.rarity] : '#8d89a5';
      text(ctx, '살펴보는 중…', rr.x + 36 * s, rr.y + 6 * s, 12 * s, tint, 'left', true);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(rr.x + 36 * s, rr.y + 24 * s, rr.w - 46 * s, 6 * s);
      ctx.fillStyle = tint;
      ctx.fillRect(rr.x + 36 * s, rr.y + 24 * s, (rr.w - 46 * s) * p, 6 * s);
      const spin = (now / 120) % (Math.PI * 2);
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rr.x + 18 * s, rr.y + rr.h / 2, 8 * s, spin, spin + Math.PI * 1.3);
      ctx.stroke();
    } else {
      text(ctx, '???', rr.x + 36 * s, rr.y + rr.h / 2, 13 * s, '#55516a', 'left', true, 'middle');
    }
  });
  if (pages > 1) {
    button(ctx, L.pagePrev, '◀', s);
    button(ctx, L.pageNext, '▶', s);
    text(ctx, `${page + 1} / ${pages}`, r.x + r.w / 2, L.pagePrev.y + L.pagePrev.h / 2, 12 * s, '#cfcbe0', 'center', false, 'middle');
  }
}

function drawStats(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState): void {
  const s = L.s;
  const r = L.stats;
  const h = state.hero;
  const g = h.gear;
  const st = h.stats;
  const lines = [
    `체력 ${h.hp}/${h.maxHp} · 방어도 ${g.armor} (받는 피해 -${g.armorPct}%)`,
    `민첩 ${st.agi} · 탐지력 ${st.det} · 재주 ${st.dex} · 힘 ${st.str} · 활력 ${st.vit}`,
    `장비 코스트 ${g.equipCost} (상대가 받아치기 어려움) · 물리 피해 ${h.derived.powerPct >= 0 ? '+' : ''}${h.derived.powerPct}%`,
  ];
  const uniq: string[] = [];
  if (g.judgeMs > 0) uniq.push(`판정 창 +${g.judgeMs}ms`);
  if (g.counterPct > 0) uniq.push(`반격 피해 +${g.counterPct}%`);
  if (g.retreatPct > 0) uniq.push(`후퇴 +${g.retreatPct}%p`);
  if (uniq.length > 0) lines.push(`★ ${uniq.join(' · ')}`);
  lines.forEach((ln, i) => text(ctx, ln, r.x, r.y + i * 18 * s, 11 * s, i === 3 ? '#ffd24a' : '#cfcbe0'));
}

function drawDetail(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi): void {
  const s = L.s;
  const r = L.detail;
  box(ctx, r, 'rgba(16,14,24,0.97)', 'rgba(255,255,255,0.15)');
  const item = selectedItem(state, ui.sel);
  if (item === null || (ui.sel?.where === 'container' && !ui.revealed.has(item.id))) {
    text(ctx, '아이템을 누르면 자세히 볼 수 있습니다', r.x + 14 * s, r.y + 14 * s, 12 * s, '#8d89a5');
    return;
  }
  const color = RARITY_COLOR[item.rarity];
  text(ctx, itemTitle(item), r.x + 14 * s, r.y + 12 * s, 15 * s, color, 'left', true);
  itemLines(item).forEach((ln, i) => text(ctx, ln, r.x + 14 * s, r.y + (36 + i * 17) * s, 11.5 * s, i === 0 ? '#9d99b5' : '#e0dcef'));
  const b = itemBase(item);
  if (b.slot !== 'valuable' && slotsForItem(state, item).length === 0) text(ctx, '이 직업은 착용할 수 없다', r.x + 14 * s, r.y + r.h - 22 * s, 11 * s, '#ff9a9a');
  if (ui.sel?.where === 'equip' && (ui.sel.slot === 'main' || ui.sel.slot === 'sub')) {
    text(ctx, '무기는 가방의 다른 무기를 장착해서 교체합니다', r.x + 14 * s, r.y + r.h - 22 * s, 11 * s, '#a9a6c2');
  }
  actionsFor(state, ui).forEach((a, i) => button(ctx, L.actions[i], a.label, s, a.danger === true ? 'danger' : i === 0 ? 'primary' : 'normal'));
}

function drawFx(ctx: CanvasRenderingContext2D, w: number, h: number, ui: InvUi, now: number, s: number): void {
  ui.particles = ui.particles.filter((p) => now - p.born < p.life);
  ui.bursts = ui.bursts.filter((b) => now < b.until);
  for (const b of ui.bursts) {
    const t = (now - b.born) / (b.until - b.born);
    ctx.save();
    if (b.rays) {
      // 유니크: 회전하는 빛줄기
      ctx.translate(b.x, b.y);
      ctx.rotate(now / 900);
      const len = 140 * s * (0.6 + 0.4 * Math.sin(t * Math.PI));
      ctx.globalAlpha = 0.55 * (1 - t);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, 'rgba(255,230,150,0.9)');
        g.addColorStop(1, 'rgba(255,180,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, -10 * s);
        ctx.lineTo(len, 10 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3 * s;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 16 * s;
    ctx.beginPath();
    ctx.arc(b.x, b.y, (10 + t * 90) * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of ui.particles) {
    const age = (now - p.born) / 1000;
    const x = p.x + p.vx * age;
    const y = p.y + p.vy * age + 0.5 * 420 * s * age * age;
    ctx.globalAlpha = Math.max(0, 1 - (now - p.born) / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (now < ui.flashUntil) {
    ctx.fillStyle = `rgba(255,220,140,${(0.28 * (ui.flashUntil - now)) / 320})`;
    ctx.fillRect(0, 0, w, h);
  }
}

// ---- 입력 ------------------------------------------------------------------

export type InvHit =
  | { kind: 'close' }
  | { kind: 'enter' }
  | { kind: 'reselect' }
  | { kind: 'takeAll' }
  | { kind: 'page'; delta: number }
  | { kind: 'select'; sel: InvSel }
  | { kind: 'action'; index: number }
  | { kind: 'none' };

function hitGrid(entries: readonly GridEntry[], grid: Rect, cell: number, x: number, y: number): GridEntry | undefined {
  if (!inRect(grid, x, y)) return undefined;
  const cx = Math.floor((x - grid.x) / cell);
  const cy = Math.floor((y - grid.y) / cell);
  return entries.find((e) => {
    const b = itemBase(e.item);
    return cx >= e.x && cx < e.x + b.w && cy >= e.y && cy < e.y + b.h;
  });
}

export function hitInventory(state: GameState, ui: InvUi, w: number, h: number, x: number, y: number): InvHit {
  const L = invLayout(w, h);
  const lobby = state.phase === 'lobby';
  if (lobby && inRect(L.enter, x, y)) return { kind: 'enter' };
  if (lobby && inRect(L.reselect, x, y)) return { kind: 'reselect' };
  if (!lobby && inRect(L.close, x, y)) return { kind: 'close' };
  const acts = actionsFor(state, ui);
  for (let i = 0; i < acts.length; i++) if (inRect(L.actions[i], x, y)) return { kind: 'action', index: i };
  const c = accessibleContainer(state);
  if (c !== undefined && c.items.length > 0) {
    if (inRect(L.takeAll, x, y)) return { kind: 'takeAll' };
    if (inRect(L.pagePrev, x, y)) return { kind: 'page', delta: -1 };
    if (inRect(L.pageNext, x, y)) return { kind: 'page', delta: 1 };
    const start = ui.page * L.rowsPerPage;
    for (let i = 0; i < L.rowsPerPage; i++) {
      const it = c.items[start + i];
      if (it !== undefined && inRect(rowRect(L, i), x, y)) return { kind: 'select', sel: { where: 'container', itemId: it.id } };
    }
  }
  const be = hitGrid(state.bag, L.bag, L.cell, x, y);
  if (be !== undefined) return { kind: 'select', sel: { where: 'bag', itemId: be.item.id } };
  const pe = hitGrid(state.pocket, L.pocket, L.cell, x, y);
  if (pe !== undefined) return { kind: 'select', sel: { where: 'pocket', itemId: pe.item.id } };
  for (const slot of EQUIP_SLOTS) {
    if (inRect(L.equip[slot], x, y) && state.equipment[slot] !== null) return { kind: 'select', sel: { where: 'equip', slot } };
  }
  return { kind: 'none' };
}
