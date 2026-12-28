// 운영자 전용 테스트 콘솔 UI (GM 플로팅 버튼 + 3탭 모달).
// 나중에 제거할 때 src/admin.ts와 함께 삭제하면 된다.
import type { AdminActionId, AdminFlags, AdminTab, AdminUiState } from '../admin';
import { fullscreenButton, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { lobbyLayout, type LobbyTab } from './lobby';
import { button, fit, panel, roundRect, T, tabs, txt } from './theme';

export interface AdminUiContext {
  where: 'lobby' | 'explore' | 'combat';
  lobbyTab: LobbyTab;
  inRun: boolean;
  inCombat: boolean;
  accountName: string;
  accountUid: string;
  flags: AdminFlags;
}

interface ActionSpec {
  id: AdminActionId;
  label: string;
  kind?: 'primary' | 'ok' | 'danger' | 'normal';
  needLobby?: boolean;
  needRun?: boolean;
  needCombat?: boolean;
}

const TAB_ACTIONS: Record<AdminTab, readonly ActionSpec[]> = {
  growth: [
    { id: 'gold100k', label: '+100,000G 지급', kind: 'primary' },
    { id: 'goldZero', label: '골드 0 초기화', kind: 'danger' },
    { id: 'classLv20', label: '현재 직업 Lv 30 (MAX)', kind: 'ok' },
    { id: 'classLv1', label: '현재 직업 Lv 1 초기화', kind: 'normal' },
    { id: 'allClassLv20', label: '전 직업 Lv 30 (MAX)', kind: 'ok' },
    { id: 'trainMax', label: '훈련 스킬 10종 Lv 30', kind: 'ok' },
    { id: 'hideoutMax', label: '은신처 12종 Lv 5 (MAX)', kind: 'primary' },
    { id: 'hideoutZero', label: '은신처 Lv 0 초기화', kind: 'normal' },
    { id: 'merchantsMax', label: '상인 5인 우호도 Lv 3', kind: 'ok' },
    { id: 'restockAll', label: '상인 재입고 · 상자 3/3', kind: 'normal' },
    { id: 'resetBlessingCd', label: '축복 쿨타임 0 초기화', kind: 'normal' },
    { id: 'resetTutorials', label: '튜토리얼·온보딩 초기화', kind: 'danger' },
  ],
  gear: [
    { id: 'giveMaterials', label: '전체 재료 15종 ×20', kind: 'primary', needLobby: true },
    { id: 'giveConsumables', label: '물약×9 · 열쇠×6 · 투척×9', kind: 'ok', needLobby: true },
    { id: 'giveKitUnique', label: '현재 직업 유일한 풀세트', kind: 'primary', needLobby: true },
    { id: 'giveKitRare', label: '현재 직업 매우희귀 풀세트', kind: 'ok', needLobby: true },
    { id: 'giveArtifacts', label: '전용 유물 12종 전체', kind: 'primary', needLobby: true },
    { id: 'giveBossCraft', label: '보스 제작 11종 전체', kind: 'primary', needLobby: true },
    { id: 'giveJewelSets', label: '장신구 4세트(12종) 전체', kind: 'ok', needLobby: true },
    { id: 'giveUniqueBag', label: '유일한 원정대 배낭 지급', kind: 'normal', needLobby: true },
    { id: 'enhanceWornMax', label: '장착 장비 전체 +3 정련', kind: 'ok', needLobby: true },
    { id: 'clearStash', label: '창고 전체 비우기', kind: 'danger', needLobby: true },
  ],
  combat: [
    { id: 'toggleGod', label: '무적 모드 토글', kind: 'primary' },
    { id: 'toggleOneHit', label: '원킬 모드 토글', kind: 'primary' },
    { id: 'fullHeal', label: 'HP 100% · 디버프 해제', kind: 'ok', needRun: true },
    { id: 'readyAndCds', label: '게이지 100% · 쿨타임 0', kind: 'ok', needCombat: true },
    { id: 'forceGroggy', label: '가까운 적 즉시 그로기', kind: 'primary', needCombat: true },
    { id: 'enemyHp1', label: '가까운 적 HP 1로 만들기', kind: 'danger', needCombat: true },
    { id: 'teleportBoss', label: '보스방 앞 즉시 이동', kind: 'primary', needRun: true },
    { id: 'revealMap', label: '던전 지도 전체 밝히기', kind: 'ok', needRun: true },
    { id: 'fillPouch', label: '골드 주머니 500G 채우기', kind: 'normal', needRun: true },
    { id: 'instantEscape', label: '즉시 탈출 성공 (귀환)', kind: 'ok', needRun: true },
  ],
};

const TAB_LIST: readonly { id: AdminTab; label: string }[] = [
  { id: 'growth', label: '재화·성장' },
  { id: 'gear', label: '장비·재료' },
  { id: 'combat', label: '던전·전투' },
];

/** 운영자 전용 플로팅 버튼 위치 (로비 상단 중앙 여백 · 탐험/전투 우상단 전체화면 왼쪽) */
export function adminButtonRect(w: number, h: number, where: 'lobby' | 'explore' | 'combat', lobbyTab: LobbyTab = 'home'): Rect {
  if (where === 'lobby') {
    const L = lobbyLayout(w, h);
    const bh = Math.max(28, Math.round(L.back.h * 0.82));
    const bw = UI.compact ? 64 : Math.round(82 * L.s);
    const y = Math.round((L.top - bh) / 2);
    const minX = UI.compact ? (lobbyTab === 'home' ? 168 : 176) : Math.round(256 * L.s);
    const maxX = Math.max(minX, Math.round(L.quest.x - bw - (UI.compact ? 74 : 138 * L.s)));
    const prefX = Math.round(w * (UI.compact ? 0.31 : 0.36));
    return { x: Math.max(minX, Math.min(maxX, prefX)), y, w: bw, h: bh };
  }
  const fs = fullscreenButton(w, where);
  const bw = UI.compact ? 68 : 84;
  // 던전에서는 전체화면 단추 왼쪽에 메뉴 단추가 있다
  return { x: Math.max(8, fs.x - bw - 14 - fs.w), y: fs.y, w: bw, h: fs.h };
}

export function drawAdminButton(ctx: CanvasRenderingContext2D, w: number, h: number, ctxInfo: AdminUiContext): void {
  const r = adminButtonRect(w, h, ctxInfo.where, ctxInfo.lobbyTab);
  const active = ctxInfo.flags.godMode || ctxInfo.flags.oneHitKill;
  const tag =
    ctxInfo.flags.godMode && ctxInfo.flags.oneHitKill
      ? 'GM [무적·원킬]'
      : ctxInfo.flags.godMode
        ? 'GM [무적]'
        : ctxInfo.flags.oneHitKill
          ? 'GM [원킬]'
          : 'GM';
  ctx.save();
  ctx.fillStyle = active ? 'rgba(130, 32, 165, 0.92)' : 'rgba(42, 22, 58, 0.88)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.strokeStyle = active ? '#ff9aff' : '#c688ff';
  ctx.lineWidth = active ? 2 : 1.4;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6);
  ctx.stroke();
  txt(ctx, fit(ctx, tag, r.w - 8, UI.compact ? 11 : 12.5, true, false, 14), r.x + r.w / 2, r.y + r.h / 2 + 0.5, UI.compact ? 11 : 12.5, active ? '#fff0ff' : '#e6c8ff', {
    align: 'center',
    baseline: 'middle',
    bold: true,
    maxPx: 14,
  });
  ctx.restore();
}

export function hitAdminButton(w: number, h: number, x: number, y: number, where: 'lobby' | 'explore' | 'combat', lobbyTab: LobbyTab = 'home'): boolean {
  return inRect(adminButtonRect(w, h, where, lobbyTab), x, y);
}

interface ModalLayout {
  box: Rect;
  closeBtn: Rect;
  tabRects: Rect[];
  gridBtns: Rect[];
  s: number;
}

function modalLayout(w: number, h: number, tab: AdminTab): ModalLayout {
  const s = UI.compact ? 1 : Math.min(1.12, Math.max(0.86, Math.min(w / 1200, h / 700)));
  const mw = Math.min(w - 20, UI.compact ? 560 : Math.round(640 * s));
  const mh = Math.min(h - 20, UI.compact ? 330 : Math.round(440 * s));
  const box: Rect = { x: Math.round((w - mw) / 2), y: Math.round((h - mh) / 2), w: mw, h: mh };
  const pad = UI.compact ? 10 : Math.round(14 * s);
  const closeSz = UI.compact ? 30 : Math.round(32 * s);
  const closeBtn: Rect = { x: box.x + box.w - pad - closeSz, y: box.y + pad - 2, w: closeSz, h: closeSz };
  const tabY = box.y + pad + (UI.compact ? 34 : Math.round(42 * s));
  const tabH = UI.compact ? 28 : Math.round(32 * s);
  const tGap = 6;
  const tabW = (box.w - pad * 2 - tGap * 2) / 3;
  const tabRects: Rect[] = [0, 1, 2].map((i) => ({ x: box.x + pad + i * (tabW + tGap), y: tabY, w: tabW, h: tabH }));

  const actions = TAB_ACTIONS[tab];
  const cols = UI.compact ? 3 : 2;
  const rows = Math.ceil(actions.length / cols);
  const gridY = tabY + tabH + (UI.compact ? 8 : Math.round(12 * s));
  const gridH = box.y + box.h - pad - gridY;
  const gGap = UI.compact ? 5 : Math.round(8 * s);
  const bw = (box.w - pad * 2 - gGap * (cols - 1)) / cols;
  const bh = Math.max(UI.compact ? 30 : Math.max(32, MIN_TOUCH - 8), Math.floor((gridH - gGap * (rows - 1)) / rows));
  const gridBtns: Rect[] = actions.map((_, idx) => ({
    x: box.x + pad + (idx % cols) * (bw + gGap),
    y: gridY + Math.floor(idx / cols) * (bh + gGap),
    w: bw,
    h: bh,
  }));
  return { box, closeBtn, tabRects, gridBtns, s };
}

function actionDisabled(spec: ActionSpec, ctxInfo: AdminUiContext): boolean {
  if (spec.needLobby === true && ctxInfo.where !== 'lobby') return true;
  if (spec.needRun === true && !ctxInfo.inRun) return true;
  if (spec.needCombat === true && !ctxInfo.inCombat) return true;
  return false;
}

function actionLabel(spec: ActionSpec, ctxInfo: AdminUiContext): string {
  if (spec.id === 'toggleGod') return `무적 모드: ${ctxInfo.flags.godMode ? 'ON' : 'OFF'}`;
  if (spec.id === 'toggleOneHit') return `원킬 모드: ${ctxInfo.flags.oneHitKill ? 'ON' : 'OFF'}`;
  return spec.label;
}

export function drawAdminModal(ctx: CanvasRenderingContext2D, w: number, h: number, ui: AdminUiState, ctxInfo: AdminUiContext): void {
  if (!ui.open) return;
  const M = modalLayout(w, h, ui.tab);
  const s = M.s;
  const pad = UI.compact ? 10 : Math.round(14 * s);

  ctx.save();
  ctx.fillStyle = 'rgba(4, 3, 8, 0.76)';
  ctx.fillRect(0, 0, w, h);

  panel(ctx, M.box, { tone: 'raised', accent: '#c688ff', s });
  txt(ctx, '운영자 슈퍼계정 콘솔 (GM · F9)', M.box.x + pad, M.box.y + pad, (UI.compact ? 14 : 16) * s, '#e8c4ff', { bold: true, title: true, maxPx: 18 });
  const statusLine = `계정: ${ctxInfo.accountName || ctxInfo.accountUid.slice(0, 8)} · 무적 ${ctxInfo.flags.godMode ? 'ON' : 'OFF'} · 원킬 ${ctxInfo.flags.oneHitKill ? 'ON' : 'OFF'}`;
  txt(ctx, fit(ctx, statusLine, M.closeBtn.x - M.box.x - pad - 10, (UI.compact ? 10 : 11) * s, false, false, 12.5), M.box.x + pad, M.box.y + pad + (UI.compact ? 18 : 22 * s), (UI.compact ? 10 : 11) * s, T.textDim, { maxPx: 12.5 });
  button(ctx, M.closeBtn, '×', { s, kind: 'ghost', size: 13 });

  const tabIdx = TAB_LIST.findIndex((t) => t.id === ui.tab);
  tabs(ctx, M.tabRects, TAB_LIST.map((t) => t.label), Math.max(0, tabIdx), 'admin.tab', { s, size: UI.compact ? 11 : 12 });

  const actions = TAB_ACTIONS[ui.tab];
  actions.forEach((spec, idx) => {
    const r = M.gridBtns[idx];
    const disabled = actionDisabled(spec, ctxInfo);
    const active = (spec.id === 'toggleGod' && ctxInfo.flags.godMode) || (spec.id === 'toggleOneHit' && ctxInfo.flags.oneHitKill);
    const kind = active ? 'ok' : (spec.kind ?? 'normal');
    button(ctx, r, actionLabel(spec, ctxInfo), {
      s,
      kind,
      disabled,
      active,
      size: UI.compact ? 10.5 : 11.8,
    });
  });
  ctx.restore();
}

export type AdminModalHit =
  | { kind: 'close' }
  | { kind: 'tab'; tab: AdminTab }
  | { kind: 'action'; id: AdminActionId }
  | null;

export function hitAdminModal(w: number, h: number, x: number, y: number, ui: AdminUiState, ctxInfo: AdminUiContext): AdminModalHit {
  if (!ui.open) return null;
  const M = modalLayout(w, h, ui.tab);
  if (!inRect(M.box, x, y) || inRect(M.closeBtn, x, y)) return { kind: 'close' };
  for (let i = 0; i < M.tabRects.length; i++) {
    if (inRect(M.tabRects[i], x, y)) return { kind: 'tab', tab: TAB_LIST[i].id };
  }
  const actions = TAB_ACTIONS[ui.tab];
  for (let i = 0; i < actions.length; i++) {
    if (inRect(M.gridBtns[i], x, y)) {
      if (actionDisabled(actions[i], ctxInfo)) return null;
      return { kind: 'action', id: actions[i].id };
    }
  }
  return null;
}
