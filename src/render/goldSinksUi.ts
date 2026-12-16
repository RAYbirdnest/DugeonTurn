// 골드 공방 모달 UI (v0.63 · 1/2: 출정 장비 보험 · 암시장 미확인 보급 상자 & 단계별 빛줄기 개봉 이펙트).
// 그리기(drawGoldWorkshop)와 클릭 판정(hitGoldWorkshop)이 같은 배치 함수(workshopLayout)를 공유한다.
import {
  CRATE_MAX_STOCK,
  CRATE_TIERS,
  CRATES,
  crateStockAt,
  formatCrateTimer,
  INSURANCE_RECOVERY_PCT,
  insuranceCostOf,
  isInsurableSlot,
  isSlotInsured,
  type CrateTier,
  type GoldSinksState,
} from '../goldSinks';
import { CLASSES, type ClassId } from '../sim/data';
import { EQUIP_SLOTS } from '../sim/inventory';
import { itemLines, itemTitle, RARITY_COLOR, RARITY_LABEL, SLOT_LABEL } from '../sim/items';
import type { EquipSlot, Item, Rarity } from '../sim/types';
import { drawItemIcon } from './itemImages';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, coin, divider, drawLineBlock, fit, panel, roundRect, rowPlate, T, tabs, txt } from './theme';

export type WorkshopTab = 'insurance' | 'crate';

export const WORKSHOP_TABS: readonly WorkshopTab[] = ['insurance', 'crate'];
const WORKSHOP_TAB_LABELS: readonly string[] = ['🛡 출정 장비 보험', '🎁 암시장 보급 상자'];

/** 단계별 빛줄기 개봉 연출 상태 */
export interface CrateRevealAnim {
  tier: CrateTier;
  item: Item;
  /** 흔함 → 최종 등급까지 단계별로 격상되는 등급 목록 */
  stages: readonly Rarity[];
  startedAt: number;
  skipped: boolean;
}

export interface WorkshopUi {
  open: boolean;
  tab: WorkshopTab;
  reveal: CrateRevealAnim | null;
}

export function createWorkshopUi(): WorkshopUi {
  return { open: false, tab: 'insurance', reveal: null };
}

export interface WorkshopInfo {
  gold: number;
  classId: ClassId;
  equipment: Record<EquipSlot, Item | null>;
  stashFree: number;
  sinks: GoldSinksState;
  now: number;
  epochMs: number;
}

const RARITY_LADDER: readonly Rarity[] = ['common', 'uncommon', 'rare', 'legendary', 'unique', 'artifact'];
const STAGE_MS = 430;

/** 상자 개봉 시 흔함 → 최종 등급까지 단계별로 고조되는 등급 시퀀스를 만든다 */
export function buildRevealStages(finalRarity: Rarity): readonly Rarity[] {
  const target: Rarity = finalRarity === 'plain' ? 'common' : finalRarity === 'named' ? 'legendary' : finalRarity;
  const idx = RARITY_LADDER.indexOf(target);
  if (idx <= 0) return ['common'];
  return RARITY_LADDER.slice(0, idx + 1);
}

/** 현재 개봉 연출이 최종 공개(폭발 완료) 상태인지 여부 */
export function isRevealDone(anim: CrateRevealAnim, now: number): boolean {
  if (anim.skipped) return true;
  return now - anim.startedAt >= anim.stages.length * STAGE_MS;
}

interface WorkshopLayout {
  s: number;
  box: Rect;
  close: Rect;
  tabRects: Rect[];
  body: Rect;
  insRows: Rect[];
  insAllBtn: Rect;
  crateCards: Rect[];
  crateBtns: Rect[];
}

function workshopLayout(w: number, h: number): WorkshopLayout {
  const s = UI.compact ? 1 : Math.max(0.85, Math.min(1.22, Math.min(w / 1180, h / 680)));
  const bw = Math.min(w - (UI.compact ? 16 : 48), UI.compact ? w - 16 : Math.round(920 * s));
  const bh = Math.min(h - (UI.compact ? 16 : 42), UI.compact ? h - 16 : Math.round(570 * s));
  const box: Rect = { x: Math.round((w - bw) / 2), y: Math.round((h - bh) / 2), w: bw, h: bh };
  const pad = UI.compact ? 10 : Math.round(16 * s);
  const headH = UI.compact ? 34 : Math.round(42 * s);
  const closeSz = UI.compact ? Math.max(30, MIN_TOUCH - 10) : Math.round(32 * s);
  const close: Rect = { x: box.x + box.w - pad - closeSz, y: box.y + Math.round((headH - closeSz) / 2) + 4, w: closeSz, h: closeSz };

  const tabH = UI.compact ? 32 : Math.round(36 * s);
  const tabY = box.y + headH + 8;
  const tabGap = 8;
  const tabW = (box.w - pad * 2 - tabGap) / 2;
  const tabRects: Rect[] = WORKSHOP_TABS.map((_, i) => ({ x: box.x + pad + i * (tabW + tabGap), y: tabY, w: tabW, h: tabH }));

  const bodyY = tabY + tabH + (UI.compact ? 8 : 12 * s);
  const body: Rect = { x: box.x + pad, y: bodyY, w: box.w - pad * 2, h: box.y + box.h - pad - bodyY };

  // 보험 레이아웃 (2열 6행 = 11개 장착 부위 전부 수용)
  const insTop = body.y + (UI.compact ? 38 : Math.round(48 * s));
  const insBotH = UI.compact ? 36 : Math.round(42 * s);
  const insAllW = Math.min(Math.round(280 * s), Math.round(body.w * 0.52));
  const insAllBtn: Rect = { x: body.x + body.w - insAllW, y: body.y + body.h - insBotH, w: insAllW, h: insBotH };
  const insAvailH = Math.max(90, insAllBtn.y - 8 - insTop);
  const insGapX = 8;
  const insGapY = 4;
  const insW = (body.w - insGapX) / 2;
  const insH = Math.floor((insAvailH - insGapY * 5) / 6);
  const insRows: Rect[] = [];
  for (let i = 0; i < 12; i++) {
    insRows.push({ x: body.x + (i % 2) * (insW + insGapX), y: insTop + Math.floor(i / 2) * (insH + insGapY), w: insW, h: insH });
  }

  // 암시장 상자 레이아웃 (3카드 가로)
  const cHeadH = UI.compact ? 38 : Math.round(46 * s);
  const cGap = UI.compact ? 8 : Math.round(12 * s);
  const cCardW = (body.w - cGap * 2) / 3;
  const cCardY = body.y + cHeadH;
  const cCardH = body.h - cHeadH;
  const cBtnH = UI.compact ? Math.max(34, MIN_TOUCH - 6) : Math.round(42 * s);
  const crateCards: Rect[] = [0, 1, 2].map((i) => ({ x: body.x + i * (cCardW + cGap), y: cCardY, w: cCardW, h: cCardH }));
  const crateBtns: Rect[] = crateCards.map((c) => ({ x: c.x + 10, y: c.y + c.h - cBtnH - 10, w: c.w - 20, h: cBtnH }));

  return { s, box, close, tabRects, body, insRows, insAllBtn, crateCards, crateBtns };
}

export type WorkshopHit =
  | { kind: 'close' }
  | { kind: 'tab'; tab: WorkshopTab }
  | { kind: 'insureSlot'; slot: EquipSlot }
  | { kind: 'insureAll' }
  | { kind: 'crate'; tier: CrateTier }
  | { kind: 'revealClick' }
  | { kind: 'noop' };

export function hitGoldWorkshop(w: number, h: number, ui: WorkshopUi, x: number, y: number): WorkshopHit {
  if (ui.reveal !== null) return { kind: 'revealClick' };
  const L = workshopLayout(w, h);
  if (!inRect(L.box, x, y)) return { kind: 'close' };
  if (inRect(L.close, x, y)) return { kind: 'close' };
  for (let i = 0; i < L.tabRects.length; i++) {
    if (inRect(L.tabRects[i], x, y)) return { kind: 'tab', tab: WORKSHOP_TABS[i] };
  }
  if (ui.tab === 'insurance') {
    const slots = EQUIP_SLOTS.filter((sl) => sl !== 'bag' && sl !== 'pouch');
    for (let i = 0; i < slots.length && i < L.insRows.length; i++) {
      if (inRect(L.insRows[i], x, y)) return { kind: 'insureSlot', slot: slots[i] };
    }
    if (inRect(L.insAllBtn, x, y)) return { kind: 'insureAll' };
    return { kind: 'noop' };
  }
  for (let i = 0; i < CRATE_TIERS.length; i++) {
    if (inRect(L.crateBtns[i], x, y)) return { kind: 'crate', tier: CRATE_TIERS[i] };
  }
  return { kind: 'noop' };
}

export function drawGoldWorkshop(ctx: CanvasRenderingContext2D, w: number, h: number, ui: WorkshopUi, info: WorkshopInfo): void {
  const L = workshopLayout(w, h);
  const s = L.s;

  ctx.save();
  ctx.fillStyle = 'rgba(5,4,3,0.74)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  panel(ctx, L.box, { tone: 'raised', accent: T.gold, glow: true, s });

  const pad = UI.compact ? 10 : Math.round(16 * s);
  const hy = L.box.y + (UI.compact ? 20 : Math.round(25 * s));
  txt(ctx, '💰 골드 공방', L.box.x + pad, hy, (UI.compact ? 16 : 19) * s, T.goldHi, { bold: true, title: true, baseline: 'middle', shadow: true, maxPx: 22 });
  const gx = L.close.x - 16 * s;
  coin(ctx, gx - 78 * s, hy, 7 * s);
  txt(ctx, `${info.gold.toLocaleString('ko-KR')} G`, gx, hy, (UI.compact ? 13 : 15) * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: 18 });
  button(ctx, L.close, '✕', { s, kind: 'ghost', size: 13 });

  tabs(ctx, L.tabRects, WORKSHOP_TAB_LABELS, WORKSHOP_TABS.indexOf(ui.tab), 'goldWorkshop.tabs', { s });

  if (ui.tab === 'insurance') drawInsuranceTab(ctx, L, info);
  else drawCrateTab(ctx, L, info);

  if (ui.reveal !== null) {
    drawCrateRevealOverlay(ctx, w, h, ui.reveal, info.now);
  }
}

function equipSlotLabel(sl: EquipSlot): string {
  if (sl === 'main') return '주무기';
  if (sl === 'sub') return '보조무기';
  if (sl === 'ring1') return '반지 1';
  if (sl === 'ring2') return '반지 2';
  return SLOT_LABEL[sl];
}

function drawInsuranceTab(ctx: CanvasRenderingContext2D, L: WorkshopLayout, info: WorkshopInfo): void {
  const s = L.s;
  const clsName = CLASSES[info.classId].name;
  txt(
    ctx,
    fit(ctx, `🛡 ${clsName} 출정 장비 보험 · 던전 사망 시 가입 부위별 ${INSURANCE_RECOVERY_PCT}% 확률로 창고 귀환 (1판 유효)`, L.body.w, 12.5 * s, true, false, 15),
    L.body.x,
    L.body.y + 4,
    12.5 * s,
    T.goldHi,
    { bold: true, maxPx: 15 },
  );
  txt(
    ctx,
    fit(ctx, '부위를 클릭해 개별 가입하거나 아래 일괄 가입을 누르세요 (탈출 시 소멸 · 출정 전 교체 시 무효 · 배낭/골드 주머니 제외)', L.body.w, 10.5 * s, false, false, 13),
    L.body.x,
    L.body.y + fontPx(12.5 * s, 15) + 7,
    10.5 * s,
    T.textDim,
    { maxPx: 13 },
  );

  const slots = EQUIP_SLOTS.filter((sl) => sl !== 'bag' && sl !== 'pouch');
  let uninsuredCount = 0;
  let uninsuredTotal = 0;
  let insuredCount = 0;

  for (let i = 0; i < slots.length && i < L.insRows.length; i++) {
    const sl = slots[i];
    const it = info.equipment[sl];
    const r = L.insRows[i];
    const insurable = isInsurableSlot(sl, it);
    const insured = isSlotInsured(info.sinks, info.classId, sl, it);
    if (insured) insuredCount++;
    else if (insurable && it !== null) {
      uninsuredCount++;
      uninsuredTotal += insuranceCostOf(it);
    }

    const accent = insured ? '#5ee88a' : it !== null ? RARITY_COLOR[it.rarity] : 'rgba(168,131,76,0.25)';
    rowPlate(ctx, r, { selected: insured, accent, dim: !insurable });
    const isz = Math.max(20, Math.min(r.h - 6, 30 * s));
    const ic: Rect = { x: r.x + 8, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 4);
    ctx.fill();
    if (it !== null) drawItemIcon(ctx, ic, it.baseId, false, 2, it.artifactId);

    const tx = ic.x + ic.w + 8;
    const rightW = Math.round(98 * s);
    const nameW = Math.max(40, r.x + r.w - rightW - tx - 4);
    const slotPrefix = equipSlotLabel(sl);
    if (it === null) {
      txt(ctx, `${slotPrefix} · 비어 있음`, tx, r.y + r.h / 2 + 0.5, 11 * s, T.textFaint, { baseline: 'middle', maxPx: 13 });
    } else {
      txt(ctx, fit(ctx, `${slotPrefix} · ${itemTitle(it)}`, nameW, 11 * s, true, false, 13.5), tx, r.y + r.h * 0.34, 11 * s, RARITY_COLOR[it.rarity], { bold: true, baseline: 'middle', maxPx: 13.5 });
      txt(ctx, RARITY_LABEL[it.rarity], tx, r.y + r.h * 0.72, 9.5 * s, T.textDim, { baseline: 'middle', maxPx: 11.5 });
      const cost = insuranceCostOf(it);
      if (insured) {
        txt(ctx, '✓ 가입됨 (50%)', r.x + r.w - 10, r.y + r.h / 2 + 0.5, 10.5 * s, '#6fe08a', { align: 'right', bold: true, baseline: 'middle', maxPx: 13 });
      } else {
        const ok = info.gold >= cost;
        txt(ctx, `가입 ${cost}G`, r.x + r.w - 10, r.y + r.h / 2 + 0.5, 11 * s, ok ? T.goldHi : '#ff7a6a', { align: 'right', bold: true, baseline: 'middle', maxPx: 13.5 });
      }
    }
  }

  txt(
    ctx,
    `현재 가입: ${insuredCount}부위 · 사망 시 각 ${INSURANCE_RECOVERY_PCT}% 확률 회수`,
    L.body.x,
    L.insAllBtn.y + L.insAllBtn.h / 2,
    12 * s,
    insuredCount > 0 ? '#8fe08a' : T.textSub,
    { bold: true, baseline: 'middle', maxPx: 14 },
  );
  const allOk = uninsuredCount > 0 && info.gold >= uninsuredTotal;
  const allLab = uninsuredCount === 0 ? '가입할 장비 없음' : `미가입 ${uninsuredCount}부위 일괄 가입 (${uninsuredTotal.toLocaleString('ko-KR')} G)`;
  button(ctx, L.insAllBtn, allLab, { s, kind: allOk ? 'primary' : 'normal', disabled: !allOk, size: 11.5 });
}

function drawCrateTab(ctx: CanvasRenderingContext2D, L: WorkshopLayout, info: WorkshopInfo): void {
  const s = L.s;
  txt(
    ctx,
    fit(ctx, `🎁 암시장 미확인 보급 상자 · 등급별 최대 ${CRATE_MAX_STOCK}개 보유, 10분마다 1개 자동 입고 · 빈 창고 ${info.stashFree}칸`, L.body.w, 12.5 * s, true, false, 15),
    L.body.x,
    L.body.y + 4,
    12.5 * s,
    T.goldHi,
    { bold: true, maxPx: 15 },
  );
  txt(
    ctx,
    fit(ctx, '상자를 열면 흔함 → 최종 등급까지 빛줄기가 단계별로 격상되며 장비가 즉시 창고로 지급됩니다', L.body.w, 10.5 * s, false, false, 13),
    L.body.x,
    L.body.y + fontPx(12.5 * s, 15) + 8,
    10.5 * s,
    T.textDim,
    { maxPx: 13 },
  );

  CRATE_TIERS.forEach((tier, i) => {
    const def = CRATES[tier];
    const c = L.crateCards[i];
    const st = crateStockAt(info.sinks.crates[tier], info.epochMs);
    panel(ctx, c, { tone: 'inset', accent: st.count > 0 ? def.color : 'rgba(168,131,76,0.28)', s });
    const cx = c.x + c.w / 2;
    let y = c.y + (UI.compact ? 12 : Math.round(18 * s));

    const cw = (UI.compact ? 38 : 48) * s;
    const ch = (UI.compact ? 28 : 34) * s;
    drawChestGlyph(ctx, cx, y + ch / 2, cw, ch, def.color, info.now);
    y += ch + (UI.compact ? 8 : 12 * s);

    txt(ctx, def.name, cx, y, (UI.compact ? 13.5 : 15.5) * s, def.color, { align: 'center', bold: true, title: true, maxPx: 18 });
    y += fontPx((UI.compact ? 13.5 : 15.5) * s, 18) + 6;

    const stockStr = st.count >= CRATE_MAX_STOCK ? `재고 ${st.count}/${CRATE_MAX_STOCK} (가득)` : `재고 ${st.count}/${CRATE_MAX_STOCK} · 다음 입고 ${formatCrateTimer(st.nextInMs)}`;
    txt(ctx, fit(ctx, stockStr, c.w - 16, 10.5 * s, true, false, 13), cx, y, 10.5 * s, st.count > 0 ? '#a8f0b8' : '#ff9a8a', { align: 'center', bold: true, maxPx: 13 });
    y += fontPx(10.5 * s, 13) + 8;
    divider(ctx, c.x + 12, y, c.w - 24, T.bronze, false);
    y += 8;

    const avail = Math.max(36, L.crateBtns[i].y - 10 - y);
    drawLineBlock(ctx, [def.desc, def.oddsText], { x: c.x + 12, y, w: c.w - 24, h: avail }, 10.5 * s, {
      first: T.text,
      rest: T.textSub,
      boldFirst: true,
      boldRest: false,
    });

    const ok = st.count > 0 && info.gold >= def.cost && info.stashFree > 0;
    const lab = st.count <= 0 ? `입고 대기 (${formatCrateTimer(st.nextInMs)})` : info.stashFree <= 0 ? '창고 가득 참' : `${def.cost.toLocaleString('ko-KR')} G · 개봉하기`;
    button(ctx, L.crateBtns[i], lab, { s, kind: ok ? 'primary' : 'normal', disabled: !ok, size: 11.5 });
  });
}

function drawChestGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, accent: string, now: number): void {
  const glow = 0.25 + 0.15 * Math.sin(now / 260);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = glow;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.72, h * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3a2618';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#523420';
  ctx.fillRect(cx - w / 2 + 2, cy - h * 0.1, w - 4, 4);
  ctx.fillStyle = T.goldHi;
  roundRect(ctx, cx - 5, cy - 5, 10, 10, 2);
  ctx.fill();
  ctx.restore();
}

/** 단계별 빛줄기 승급 개봉 이펙트 오버레이 (흔함 → 최종 등급까지 빛줄기·진동 고조 후 폭발 공개) */
function drawCrateRevealOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, anim: CrateRevealAnim, now: number): void {
  const s = UI.compact ? 1 : Math.max(0.9, Math.min(1.25, Math.min(w / 1180, h / 680)));
  const totalBuild = anim.stages.length * STAGE_MS;
  const elapsed = anim.skipped ? totalBuild + 180 : Math.max(0, now - anim.startedAt);
  const revealed = elapsed >= totalBuild;
  const cx = w / 2;
  const cy = h * 0.44;

  ctx.save();
  ctx.fillStyle = 'rgba(4,3,3,0.88)';
  ctx.fillRect(0, 0, w, h);

  if (!revealed) {
    const stageIdx = Math.min(anim.stages.length - 1, Math.floor(elapsed / STAGE_MS));
    const localT = (elapsed - stageIdx * STAGE_MS) / STAGE_MS;
    const rar = anim.stages[stageIdx];
    const col = RARITY_COLOR[rar];
    const power = stageIdx + 1;

    const beamCount = 4 + power * 4;
    const beamLen = Math.max(w, h) * (0.36 + power * 0.09);
    const rot = (elapsed / 1000) * (0.35 + power * 0.22);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < beamCount; i++) {
      const ang = rot + (Math.PI * 2 * i) / beamCount;
      const spread = (0.045 + power * 0.012) * (0.8 + 0.2 * Math.sin(elapsed / 90 + i));
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, beamLen);
      grad.addColorStop(0, col);
      grad.addColorStop(0.55, `${col}66`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.26 + power * 0.09 + localT * 0.14;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang - spread) * beamLen, cy + Math.sin(ang - spread) * beamLen);
      ctx.lineTo(cx + Math.cos(ang + spread) * beamLen, cy + Math.sin(ang + spread) * beamLen);
      ctx.closePath();
      ctx.fill();
    }
    if (localT < 0.65) {
      const rt = localT / 0.65;
      ctx.strokeStyle = col;
      ctx.globalAlpha = (1 - rt) * 0.9;
      ctx.lineWidth = (4 + power * 1.4) * (1 - rt * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, (34 + rt * (110 + power * 28)) * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const shakeAmp = (2.5 + power * 2.4) * (0.7 + localT * 0.6);
    const sx = cx + Math.sin(elapsed * 0.095) * shakeAmp;
    const sy = cy + Math.cos(elapsed * 0.13) * shakeAmp * 0.7;
    const scale = 1 + power * 0.05 + localT * 0.08;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    drawChestGlyph(ctx, 0, 0, 96 * s, 68 * s, col, now);
    ctx.restore();

    txt(ctx, `${CRATES[anim.tier].name} 개봉 중…`, cx, cy - 84 * s, 14 * s, T.textSub, { align: 'center', bold: true, maxPx: 18 });
    txt(ctx, `✦ ${RARITY_LABEL[rar]} 등급 기운! ✦`, cx, cy + 78 * s, (18 + power * 1.6) * s, col, { align: 'center', bold: true, title: true, shadow: true, maxPx: 28 });
    txt(ctx, '클릭 또는 Space로 즉시 공개', cx, h - 32 * s, 11.5 * s, T.textDim, { align: 'center', maxPx: 14 });
    ctx.restore();
    return;
  }

  const postMs = elapsed - totalBuild;
  const it = anim.item;
  const col = RARITY_COLOR[it.rarity];
  const power = Math.max(1, anim.stages.length);

  const beamCount = 8 + power * 4;
  const beamLen = Math.max(w, h) * 0.62;
  const rot = (now / 1000) * 0.25;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < beamCount; i++) {
    const ang = rot + (Math.PI * 2 * i) / beamCount;
    const spread = 0.055;
    const grad = ctx.createRadialGradient(cx, cy - 20 * s, 10, cx, cy - 20 * s, beamLen);
    grad.addColorStop(0, col);
    grad.addColorStop(0.45, `${col}44`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.26 + Math.min(0.28, power * 0.045);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20 * s);
    ctx.lineTo(cx + Math.cos(ang - spread) * beamLen, cy - 20 * s + Math.sin(ang - spread) * beamLen);
    ctx.lineTo(cx + Math.cos(ang + spread) * beamLen, cy - 20 * s + Math.sin(ang + spread) * beamLen);
    ctx.closePath();
    ctx.fill();
  }
  if (postMs < 360) {
    const ft = 1 - postMs / 360;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = ft * 0.62;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  const cardW = Math.min(w - 32, UI.compact ? 420 : Math.round(520 * s));
  const cardH = Math.min(h - 48, UI.compact ? 300 : Math.round(370 * s));
  const card: Rect = { x: Math.round((w - cardW) / 2), y: Math.round((h - cardH) / 2), w: cardW, h: cardH };
  const pop = postMs < 180 ? 0.72 + 0.34 * (postMs / 180) : postMs < 280 ? 1.06 - 0.06 * ((postMs - 180) / 100) : 1;
  ctx.save();
  ctx.translate(cx, h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-cx, -h / 2);

  panel(ctx, card, { tone: 'raised', accent: col, glow: true, s });
  const isz = UI.compact ? 84 : Math.round(112 * s);
  const ic: Rect = { x: Math.round(cx - isz / 2), y: card.y + (UI.compact ? 14 : Math.round(20 * s)), w: isz, h: isz };
  ctx.fillStyle = 'rgba(16,12,9,0.94)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 8);
  ctx.fill();
  drawItemIcon(ctx, ic, it.baseId, false, 6, it.artifactId);
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4;
  roundRect(ctx, ic.x + 1, ic.y + 1, ic.w - 2, ic.h - 2, 8);
  ctx.stroke();

  let y = ic.y + ic.h + 10 * s;
  txt(ctx, `[${RARITY_LABEL[it.rarity]}] ${itemTitle(it)}`, cx, y, (UI.compact ? 15 : 18) * s, col, { align: 'center', bold: true, title: true, shadow: true, maxPx: 22 });
  y += fontPx((UI.compact ? 15 : 18) * s, 22) + 8;
  divider(ctx, card.x + 18, y, card.w - 36, col, true);
  y += 10;

  const avail = Math.max(30, card.y + card.h - 40 * s - y);
  drawLineBlock(ctx, itemLines(it), { x: card.x + 18, y, w: card.w - 36, h: avail }, 11.5 * s, {
    first: T.textSub,
    rest: T.text,
    star: T.goldHi,
    boldFirst: true,
    boldRest: true,
  });
  txt(ctx, '창고에 보관됨 · 클릭하거나 Space를 눌러 닫기', cx, card.y + card.h - 18 * s, 11 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: 14 });
  ctx.restore();
  ctx.restore();
}
