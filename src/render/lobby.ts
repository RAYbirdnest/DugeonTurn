// 로비: 위쪽 탭(직업 · 창고·장비 · 상인 · 거래 · 소셜) + 골드 + 던전 입장. 창고·장비 탭은 인벤토리 화면을 그대로 쓴다.
// 모든 판·버튼·탭은 theme.ts의 다크 판타지 위젯으로 그린다.
import { changeRect, drawChangeMark } from './faceUi';
import {
  affinityLevel,
  buyPrice,
  consumablePrice,
  currentQuest,
  fetchHave,
  levelPerk,
  MERCHANT_IDS,
  MERCHANTS,
  nextLevelAt,
  questDone,
  questText,
  type MerchantId,
  type MerchantsState,
} from '../merchants';
import { ADV_BASE_STAT, ADV_SLOTS, ADV_STAT_MAX, FAMILY_NAME, skillFamily, CLASS_SKILLS, classSkillLevel, SCROLLBOOK_SLOTS, CLASSES, CLASS_IDS, DIFFICULTY_LABEL, PLAYABLE_CLASSES, SKILLS, skillCoefParts, THEME_LABEL, type ClassId, type Difficulty, type DungeonTheme, type SkillId } from '../sim/data';
import { costText } from '../sim/momentum';
import { skillDamage } from '../sim/combat';
import { STAT_BASE, STAT_KEYS, STAT_NAMES, statEffects, type StatKey, type Stats } from '../sim/stats';
import type { AdventurerSave } from '../adventurer';
import { PERK_SLOT_LEVELS } from '../sim/constants';
import { ADV_PERK_GROUP_NAME, CLASS_PERKS, perkDef, perkSlots } from '../sim/perks';
import { accessibleContainer } from '../sim/inventory';
import { ITEM_BASES, itemBase, itemLines, itemTitle, itemValue, MATERIAL_IDS, RARITY_COLOR, RARITY_LABEL } from '../sim/items';
import { canCraftRecipe, equippedSetCount, JEWEL_RECIPES, JEWEL_SETS, type JewelRecipe } from '../sim/sets';
import type { GameState, Hero, Item } from '../sim/types';
import { isSlotInsured } from '../goldSinks';
import { drawMerchantService, hitMerchantService, merchantServiceOf, type WorkshopHit, type WorkshopInfo, type WorkshopUi } from './goldSinksUi';
import { drawFx, drawRarityFx, type InvUi } from './inventory';
import { FONT_SCALES, fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { drawLobbyBg } from './lobbyBg';
import { drawHeroStand, STAND_ASPECT } from './heroStand';
import { propImage } from './props';
import { bookIcon, drawUiIcon, drawUiIconAt, lookupUiIcon, type UiIconKey } from './uiIcons';
import { drawShapeIcon, shapeText } from './shapeIcon';
import { drawSkillIcon } from './skillIcons';
import { drawPerkIcon } from './perkIcons';
import { drawFullscreenButton } from './overlays';
import { drawItemIcon } from './itemImages';
import { drawFaceFrame, drawHeroFace, drawJewelerFace, drawNpcFace } from './portrait';
import { COMPANION_ART, COMPANION_IDS, COMPANIONS, type CompanionId } from './companions';
import { PARTY_MAX } from '../online/socialTypes';
import { GUEST_HOME_BANNER, GUEST_MAX_LEVEL, GUEST_STASH_CAP } from '../guestPolicy';
import { NIGHTMARE_FEE } from '../profile';
import { megaphoneIcon } from './news';
import { badge, button, chip, coin, divider, dot, drawBackdrop, drawLineBlock, fit, floatText, font, gradV, hot, meter, panel, richText, ripplesIn, roundRect, rowPlate, smooth, T, tabs, txt, wrap, type Seg } from './theme';

export type LobbyTab = 'home' | 'class' | 'gear' | 'hideout' | 'merchant' | 'trade' | 'social' | 'options' | 'codex';
/** 숫자 키로 바로 가는 화면 */
export const LOBBY_TABS: readonly LobbyTab[] = ['class', 'gear', 'hideout', 'merchant', 'trade', 'social'];
const TAB_TITLE: Record<LobbyTab, string> = { home: '로비', class: '모험가', gear: '창고·장비', hideout: '은신처', merchant: '상인', trade: '거래', social: '소셜', options: '옵션', codex: '도감 · 업적' };

function scaleOf(w: number, h: number): number {
  return Math.max(0.55, Math.min(1.08, Math.min(w / 1180, h / 700)));
}

/** PC 와이드 해상도에서 화면이 좌우 끝으로 과도하게 벌어지지 않도록 중앙 스테이지 영역을 계산한다 */
function stageBounds(w: number, s: number, maxW = 1380): { ox: number; sw: number } {
  if (UI.compact) return { ox: 0, sw: w };
  const sw = Math.min(w, Math.round(maxW * s));
  return { ox: Math.round((w - sw) / 2), sw };
}

// ---- 공통 테두리 ---------------------------------------------------------------

export interface LobbyLayout {
  s: number;
  /** 위쪽 띠 높이 (아래 내용은 이 아래부터) */
  top: number;
  /** 하위 화면: 로비로 돌아가기 */
  back: Rect;
  /** 하위 화면 오른쪽 위 작은 입장 버튼 (로비 홈에서는 가운데 큰 버튼) */
  enter: Rect;
  options: Rect;
  fullscreen: Rect;
  /** 확성기: 공지·패치노트 */
  news: Rect;
  /** 의뢰 빠른 보기 (예전 선물 상자 자리) */
  /** 도감과 업적 */
  codex: Rect;
  quest: Rect;
}

export function lobbyLayout(w: number, h: number): LobbyLayout {
  if (UI.compact) {
    const enter = { x: w - 8 - 128, y: 5, w: 128, h: MIN_TOUCH };
    const fullscreen = { x: enter.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const options = { x: fullscreen.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const news = { x: options.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const quest = { x: news.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const codex = { x: quest.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    return { s: 1, top: MIN_TOUCH + 10, back: { x: 8, y: 5, w: 92, h: MIN_TOUCH }, enter, options, fullscreen, news, quest, codex };
  }
  const s = scaleOf(w, h);
  const pad = 12 * s;
  const bh = 40 * s;
  const enter = { x: w - pad - 160 * s, y: 9 * s, w: 160 * s, h: bh };
  const fullscreen = { x: enter.x - 8 * s - bh, y: 9 * s, w: bh, h: bh };
  const options = { x: fullscreen.x - 6 * s - bh, y: 9 * s, w: bh, h: bh };
  const news = { x: options.x - 6 * s - bh, y: 9 * s, w: bh, h: bh };
  const quest = { x: news.x - 6 * s - bh, y: 9 * s, w: bh, h: bh };
  return { s, top: 58 * s, back: { x: pad, y: 9 * s, w: 110 * s, h: bh }, enter, options, fullscreen, news, quest, codex: { x: quest.x - 6 * s - bh, y: 9 * s, w: bh, h: bh } };
}

export interface ChromeInfo {
  tab: LobbyTab;
  gold: number;
  classId: ClassId;
  isFull: boolean;
  account: string;
  /** 안 본 공지·새 패치가 있으면 확성기에 빨간 점 */
  newsBadge: boolean;
  now: number;
  /** 지금 완료할 수 있는 의뢰 수 (의뢰 버튼 숫자) */
  questReady: number;
  /** 받을 수 있는 업적 보상 수 (도감 버튼 숫자) */
  featReady: number;
  /** 현재 접속 중인 전체 인원 (로그인 전이면 null) */
  onlineCount?: number | null;
  /** 던전 그림을 미리 받은 비율 0~1 (1이면 보이지 않는다) */
  preload?: number;
  /** 파티 상태 (하위 탭 오른쪽 위 입장 버튼 동기화용) */
  party?: HomeInfo['party'];
  /** Google 로그인 여부 (false면 홈·옵션·직업 탭 우상단에 원클릭 로그인 버튼 표시) */
  signedIn?: boolean;
}

let shownGold = -1;

let brandIconImg: HTMLImageElement | null = null;
let brandIconLoaded = false;

function getBrandIcon(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (brandIconImg === null) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      brandIconLoaded = true;
    };
    img.src = `${import.meta.env.BASE_URL}icon-192.png`;
    brandIconImg = img;
  }
  return brandIconLoaded ? brandIconImg : null;
}

/** 로비 홈 좌상단 공식 브랜드 엠블럼(앱 아이콘) + ABYSSBORN / 어비스 본 타이틀 */
function drawBrandHeader(ctx: CanvasRenderingContext2D, L: LobbyLayout, s: number): number {
  const x = UI.compact ? 10 : 14 * s;
  const iconSz = Math.round(L.back.h);
  const iy = L.back.y;
  const rad = Math.max(5, Math.round(7 * s));
  ctx.save();
  ctx.fillStyle = '#0e0b08';
  roundRect(ctx, x, iy, iconSz, iconSz, rad);
  ctx.fill();
  const icon = getBrandIcon();
  if (icon !== null) {
    ctx.save();
    roundRect(ctx, x + 1, iy + 1, iconSz - 2, iconSz - 2, Math.max(4, rad - 1));
    ctx.clip();
    ctx.drawImage(icon, x + 1, iy + 1, iconSz - 2, iconSz - 2);
    ctx.restore();
  } else {
    txt(ctx, 'A', x + iconSz / 2, iy + iconSz / 2 + 1, iconSz * 0.48, T.goldHi, { align: 'center', baseline: 'middle', maxPx: 22 });
  }
  ctx.strokeStyle = T.gold;
  ctx.lineWidth = 1.4;
  roundRect(ctx, x + 0.5, iy + 0.5, iconSz - 1, iconSz - 1, rad);
  ctx.stroke();
  ctx.restore();

  const tx = x + iconSz + (UI.compact ? 8 : 10 * s);
  const subSize = (UI.compact ? 9.5 : 10.5) * s;
  const titleSize = (UI.compact ? 19 : 22) * s;
  const subMax = Math.max(9, Math.floor(L.back.h * 0.28));
  const titleMax = Math.max(14, Math.floor(L.back.h * 0.56));
  txt(ctx, 'ABYSSBORN', tx + 1, iy + 1 * s, subSize, T.bronze, { bold: true, title: true, maxPx: subMax });
  txt(ctx, '어비스 본', tx, iy + fontPx(subSize, subMax) + 2 * s, titleSize, T.goldHi, { bold: true, title: true, shadow: true, maxPx: titleMax });
  ctx.font = font(titleSize, true, true, titleMax);
  const titleW = Math.ceil(ctx.measureText('어비스 본').width);
  return tx + Math.max(titleW, 88 * s);
}

/** 톱니바퀴 아이콘 */
function gearIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16;
    const rr = i % 2 === 0 ? r : r * 0.78;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 오른쪽 위 상단 바에 던전 입장 버튼을 표시할 탭인지 (홈·옵션·직업 선택에서는 숨긴다) */
function showTopEnter(tab: LobbyTab): boolean {
  return tab !== 'home' && tab !== 'options' && tab !== 'class';
}

/** 손그림 UI 아이콘이 포함된 버튼 (로딩 전에는 기존 button 텍스트 폴백) */
function drawIconButton(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  iconKey: UiIconKey,
  label: string,
  o: { kind?: 'normal' | 'primary' | 'danger' | 'ok' | 'ghost'; s?: number; size?: number; title?: boolean; sub?: string; active?: boolean },
  fallbackLabel = label,
): void {
  if (lookupUiIcon(iconKey) === null) {
    button(ctx, r, fallbackLabel, o);
    return;
  }
  const s = o.s ?? 1;
  button(ctx, r, '', { kind: o.kind, s, active: o.active });
  const textColor = o.kind === 'primary' ? '#fff3d6' : o.kind === 'ok' ? '#e8f5e0' : o.kind === 'ghost' ? T.textSub : T.text;
  const reqSize = (o.size ?? (UI.compact ? 14 : 13)) * s;
  const compact = r.w < r.h * 2.2;
  ctx.save();
  roundRect(ctx, r.x + 1, r.y + 1, Math.max(0, r.w - 2), Math.max(0, r.h - 2), Math.min(5, r.h / 5));
  ctx.clip();
  if (compact && o.sub !== undefined) {
    const padX = Math.max(4, Math.round(5 * s));
    const iconSz = Math.max(16, Math.round(r.h * (UI.compact ? 0.5 : 0.54)));
    const ix = r.x + padX;
    const iy = r.y + Math.max(3, Math.round(r.h * 0.08));
    drawUiIcon(ctx, iconKey, { x: ix, y: iy, w: iconSz, h: iconSz });
    const tx0 = ix + iconSz + Math.max(2, Math.round(3 * s));
    const tw = Math.max(16, r.x + r.w - padX - tx0);
    const labelMaxPx = Math.max(9, Math.floor(r.h * 0.36));
    let px = fontPx(reqSize, labelMaxPx);
    ctx.font = font(reqSize, true, o.title === true, px);
    while (px > 9 && ctx.measureText(label).width > tw) {
      px -= 1;
      ctx.font = font(reqSize, true, o.title === true, px);
    }
    const shown = fit(ctx, label, tw, reqSize, true, o.title === true, px);
    txt(ctx, shown, tx0 + tw / 2, iy + iconSz / 2 + 0.5, reqSize, textColor, { align: 'center', bold: true, baseline: 'middle', title: o.title, maxPx: px });
    const subMaxPx = Math.max(8, Math.floor(r.h * 0.24));
    txt(ctx, fit(ctx, o.sub, Math.max(8, r.w - 8), 10 * s, false, false, subMaxPx), r.x + r.w / 2, r.y + r.h * 0.79, 10 * s, T.textDim, { align: 'center', baseline: 'middle', maxPx: subMaxPx });
  } else {
    const padX = Math.max(6, Math.round((o.sub !== undefined ? 10 : 8) * s));
    const iconSz = Math.max(16, Math.round(r.h * (o.sub !== undefined ? (UI.compact ? 0.7 : 0.74) : 0.66)));
    const ix = r.x + padX;
    const iy = r.y + (r.h - iconSz) / 2;
    drawUiIcon(ctx, iconKey, { x: ix, y: iy, w: iconSz, h: iconSz });
    const gap = Math.max(4, Math.round(6 * s));
    const tx0 = ix + iconSz + gap;
    const tw = Math.max(20, r.x + r.w - padX - tx0);
    const labelMaxPx = o.sub !== undefined ? Math.max(9, Math.floor(r.h * 0.44)) : Math.max(9, Math.floor(r.h - 8));
    let px = fontPx(reqSize, labelMaxPx);
    ctx.font = font(reqSize, true, o.title === true, px);
    while (px > 9 && ctx.measureText(label).width > tw) {
      px -= 1;
      ctx.font = font(reqSize, true, o.title === true, px);
    }
    const shown = fit(ctx, label, tw, reqSize, true, o.title === true, px);
    const tcx = tx0 + tw / 2;
    if (o.sub !== undefined) {
      const subMaxPx = Math.max(8, Math.floor(r.h * 0.28));
      txt(ctx, shown, tcx, r.y + r.h * 0.36, reqSize, textColor, { align: 'center', bold: true, baseline: 'middle', title: o.title, maxPx: px });
      txt(ctx, fit(ctx, o.sub, tw, 10 * s, false, false, subMaxPx), tcx, r.y + r.h * 0.76, 10 * s, T.textDim, { align: 'center', baseline: 'middle', maxPx: subMaxPx });
    } else {
      txt(ctx, shown, tcx, r.y + r.h / 2 + 1, reqSize, textColor, { align: 'center', bold: true, baseline: 'middle', title: o.title, maxPx: px });
    }
  }
  ctx.restore();
}

export function drawLobbyChrome(ctx: CanvasRenderingContext2D, w: number, h: number, info: ChromeInfo): void {
  const L = lobbyLayout(w, h);
  const s = L.s;
  if (!drawLobbyBg(ctx, w, h, info.now)) drawBackdrop(ctx, w, h);
  // 위쪽 띠
  ctx.fillStyle = gradV(ctx, 0, L.top, 'rgba(30,24,18,0.96)', 'rgba(14,11,8,0.96)');
  ctx.fillRect(0, 0, w, L.top);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, L.top, w, 4);
  divider(ctx, 0, L.top - 1, w, 'rgba(168,131,76,0.7)', false);
  const home = info.tab === 'home';
  const got = info.preload ?? 1;
  // 미리 받는 만큼 윗줄이 차오른다
  if (got < 1) {
    ctx.fillStyle = 'rgba(232,186,96,0.9)';
    ctx.fillRect(0, L.top - 1.5, w * got, 2.5);
  }
  let leftEnd: number;
  if (home) {
    leftEnd = drawBrandHeader(ctx, L, s);
  } else {
    button(ctx, L.back, '◀ 로비', { s, kind: 'ghost', title: true });
    const tabMax = Math.max(14, Math.floor(L.back.h * 0.56));
    txt(ctx, TAB_TITLE[info.tab], L.back.x + L.back.w + 14 * s, L.back.y + L.back.h / 2 + 1, (UI.compact ? 18 : 20) * s, T.goldHi, { bold: true, title: true, shadow: true, baseline: 'middle', maxPx: tabMax });
    ctx.font = font((UI.compact ? 18 : 20) * s, true, true, tabMax);
    leftEnd = L.back.x + L.back.w + 14 * s + ctx.measureText(TAB_TITLE[info.tab]).width;
  }
  const onlineCount = info.onlineCount ?? null;
  if (showTopEnter(info.tab)) {
    const p = info.party ?? null;
    let enterLabel = '던전 입장 ▶';
    let enterKind: 'primary' | 'normal' | 'ok' = 'primary';
    let enterActive = false;
    let glowColor: string | null = T.gold;
    if (p !== null && p.amLeader) {
      const ready = p.members.filter((m) => !m.leader && m.ready && m.linked).length;
      const linking = p.members.filter((m) => !m.leader && m.ready && !m.linked).length;
      if (ready > 0) {
        enterLabel = `파티 입장 (${ready + 1}명) ▶`;
      } else if (linking > 0) {
        enterLabel = '파티원 연결 중…';
        enterKind = 'normal';
        glowColor = null;
      }
    } else if (p !== null) {
      const meReady = p.members.find((m) => m.me)?.ready === true;
      enterLabel = meReady ? '준비 완료' : '파티 준비';
      enterKind = meReady ? 'ok' : 'primary';
      enterActive = meReady;
      glowColor = meReady ? '#6fd05a' : T.gold;
    }
    if (glowColor !== null) {
      const pulse = 0.5 + 0.5 * Math.sin(info.now / 520);
      ctx.save();
      ctx.globalAlpha = 0.12 + 0.16 * pulse;
      ctx.fillStyle = glowColor;
      ctx.fillRect(L.enter.x - 3, L.enter.y - 3, L.enter.w + 6, L.enter.h + 6);
      ctx.restore();
    }
    drawIconButton(ctx, L.enter, 'swords', enterLabel, { kind: enterKind, s, size: UI.compact ? 13 : 14, title: true, active: enterActive });
  } else if (info.signedIn === false) {
    // 비로그인 게스트: 비어 있는 우상단 자리에 원클릭 Google 로그인 버튼 배치
    const pulse = 0.5 + 0.5 * Math.sin(info.now / 520);
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.14 * pulse;
    ctx.fillStyle = T.gold;
    roundRect(ctx, L.enter.x - 2, L.enter.y - 2, L.enter.w + 4, L.enter.h + 4, 6);
    ctx.fill();
    ctx.restore();
    button(ctx, L.enter, 'G Google 로그인', { kind: 'primary', s, size: UI.compact ? 12 : 13, title: true });
  } else if (onlineCount !== null) {
    // 홈·옵션·직업 선택 화면에서는 비어 있는 오른쪽 위 자리에 현재 접속자 배지를 표시한다
    const badgeH = Math.min(L.enter.h, (UI.compact ? 32 : 30) * s);
    const by = L.enter.y + (L.enter.h - badgeH) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(22,28,22,0.88)';
    roundRect(ctx, L.enter.x, by, L.enter.w, badgeH, 6 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(111,208,90,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    const label = `접속 ${onlineCount.toLocaleString('ko-KR')}명`;
    const bMax = Math.max(10, Math.floor(badgeH * 0.48));
    ctx.font = font((UI.compact ? 12 : 12.5) * s, true, false, bMax);
    const tw = ctx.measureText(label).width;
    const cx = L.enter.x + L.enter.w / 2;
    dot(ctx, cx - tw / 2 - 6 * s, by + badgeH / 2, 3.8 * s, '#6fd05a');
    txt(ctx, label, cx + 4 * s, by + badgeH / 2 + 0.5, (UI.compact ? 12 : 12.5) * s, '#bfe8b4', { align: 'center', bold: true, baseline: 'middle', maxPx: bMax });
  }
  button(ctx, L.options, '', { s, kind: 'ghost', active: info.tab === 'options' });
  if (!drawUiIcon(ctx, 'gear', L.options, Math.max(3, Math.round(L.options.w * 0.13)))) {
    gearIcon(ctx, L.options.x + L.options.w / 2, L.options.y + L.options.h / 2, L.options.w * 0.27, info.tab === 'options' ? T.goldHi : T.textSub);
  }
  drawFullscreenButton(ctx, L.fullscreen, info.isFull);
  button(ctx, L.news, '', { s, kind: 'ghost' });
  if (!drawUiIcon(ctx, 'news', L.news, Math.max(3, Math.round(L.news.w * 0.13)))) {
    megaphoneIcon(ctx, L.news.x + L.news.w / 2, L.news.y + L.news.h / 2, L.news.w * 0.28, info.newsBadge ? T.goldHi : T.textSub);
  }
  if (info.newsBadge) dot(ctx, L.news.x + L.news.w - 8, L.news.y + 8, 3.5, '#ff5a3a');
  // 선물(일일 보상 광고) 아이콘은 위 줄에서 뺐다 [2026-12-13 QA: 거슬린다] → 상인 탭 '일일 보상' 버튼. 그 자리는 의뢰 빠른 보기
  if (lookupUiIcon('quest') !== null) {
    button(ctx, L.quest, '', { s, kind: 'ghost' });
    drawUiIcon(ctx, 'quest', L.quest, Math.max(3, Math.round(L.quest.w * 0.13)));
  } else {
    button(ctx, L.quest, '의뢰', { s, kind: 'ghost', size: UI.compact ? 12 : 11 });
  }
  if (info.questReady > 0) badge(ctx, L.quest.x + L.quest.w - 7, L.quest.y + 7, info.questReady);
  // 골드: 바뀌면 숫자가 굴러가고, 늘면 +N이 떠오른다
  button(ctx, L.codex, '', { s, kind: 'ghost', active: info.tab === 'codex' });
  const book = propImage('ui/codex.webp');
  if (book !== null) ctx.drawImage(book, L.codex.x + L.codex.w * 0.13, L.codex.y + L.codex.h * 0.13, L.codex.w * 0.74, L.codex.h * 0.74);
  else bookIcon(ctx, L.codex.x + L.codex.w / 2, L.codex.y + L.codex.h / 2, L.codex.w * 0.27, info.tab === 'codex' ? T.goldHi : '#d8b478');
  if (info.featReady > 0) badge(ctx, L.codex.x + L.codex.w - 7, L.codex.y + 7, info.featReady);
  const right = L.codex.x - 12 * s;
  if (shownGold >= 0 && info.gold !== shownGold) {
    const d = info.gold - shownGold;
    floatText(right - 40 * s, L.top + 4, `${d > 0 ? '+' : ''}${d}`, d > 0 ? T.goldHi : '#ff9a7a');
  }
  shownGold = info.gold;
  const goldNow = Math.round(smooth('lobby.gold', info.gold, 9));
  const room = right - leftEnd - 20;
  const goldMax = Math.max(12, Math.floor(L.options.h * (info.account === '' ? 0.55 : 0.44)));
  const accMax = Math.max(9, Math.floor(L.options.h * 0.3));
  const cy = L.options.y + L.options.h / 2 - (info.account === '' ? 0 : Math.max(7 * s, fontPx(11 * s, accMax) * 0.6));
  const goldStr = `${goldNow.toLocaleString('ko-KR')}`;
  txt(ctx, goldStr, right, cy, 16 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle', shadow: true, maxPx: goldMax });
  ctx.font = font(16 * s, true, false, goldMax);
  const gw = ctx.measureText(goldStr).width;
  coin(ctx, right - gw - 12 * s, cy, 7 * s);
  if (home && got < 1) {
    const label = `던전 그림 받는 중 ${Math.floor(got * 100)}%`;
    const size = (UI.compact ? 11 : 12) * s;
    ctx.font = font(size, false, false);
    if (room - gw - 40 * s > ctx.measureText(label).width) txt(ctx, label, leftEnd + 18 * s, L.top / 2 + 1, size, T.textDim, { baseline: 'middle' });
  }
  let accW = 0;
  if (info.account !== '' && room > 60) {
    const accStr = fit(ctx, info.account, room, 11 * s, false, false, accMax);
    ctx.font = font(11 * s, false, false, accMax);
    accW = ctx.measureText(accStr).width;
    txt(ctx, accStr, right, L.options.y + L.options.h - fontPx(11 * s, accMax) * 0.55, 11 * s, T.textDim, { align: 'right', baseline: 'middle', maxPx: accMax });
  }
  // 하위 탭(직업·창고·은신처·상인·거래·소셜)에서도 폭이 넉넉하면 골드 왼쪽에 접속자 배지를 함께 보여 준다
  if (showTopEnter(info.tab) && onlineCount !== null) {
    const usedW = Math.max(gw + 22 * s, accW);
    const avail = room - usedW - 14 * s;
    const label = `접속 ${onlineCount.toLocaleString('ko-KR')}명`;
    const bMax = Math.max(10, Math.floor(L.options.h * 0.34));
    ctx.font = font(11.5 * s, true, false, bMax);
    const tw = ctx.measureText(label).width;
    const pillW = tw + 24 * s;
    if (avail >= pillW) {
      const pillH = Math.min(26 * s, L.options.h * 0.68);
      const px = right - usedW - 12 * s - pillW;
      const py = L.options.y + (L.options.h - pillH) / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(22,28,22,0.85)';
      roundRect(ctx, px, py, pillW, pillH, 5 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(111,208,90,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      dot(ctx, px + 10 * s, py + pillH / 2, 3.3 * s, '#6fd05a');
      txt(ctx, label, px + 17 * s, py + pillH / 2 + 0.5, 11.5 * s, '#bfe8b4', { bold: true, baseline: 'middle', maxPx: bMax });
    }
  }
  void CLASSES;
}

export type ChromeHit = { kind: 'back' } | { kind: 'enter' } | { kind: 'login' } | { kind: 'fullscreen' } | { kind: 'options' } | { kind: 'news' } | { kind: 'quest' } | { kind: 'codex' } | null;

export function hitLobbyChrome(w: number, h: number, tab: LobbyTab, x: number, y: number, signedIn = true): ChromeHit {
  const L = lobbyLayout(w, h);
  if (showTopEnter(tab) && inRect(L.enter, x, y)) return { kind: 'enter' };
  if (!showTopEnter(tab) && !signedIn && inRect(L.enter, x, y)) return { kind: 'login' };
  if (inRect(L.fullscreen, x, y)) return { kind: 'fullscreen' };
  if (inRect(L.options, x, y)) return { kind: 'options' };
  if (inRect(L.news, x, y)) return { kind: 'news' };
  if (inRect(L.quest, x, y)) return { kind: 'quest' };
  if (inRect(L.codex, x, y)) return { kind: 'codex' };
  if (tab !== 'home' && inRect(L.back, x, y)) return { kind: 'back' };
  return null;
}

/** 탭 내용이 그려지는 영역 */
export function contentRect(w: number, h: number): Rect {
  const L = lobbyLayout(w, h);
  return { x: 0, y: L.top, w, h: h - L.top };
}

// ---- 로비 홈 ---------------------------------------------------------------

export interface PartyMemberView {
  name: string;
  leader: boolean;
  ready: boolean;
  /** 방장과 연결됐는지 (방장 자신은 true) */
  linked: boolean;
  me: boolean;
  /** 고른 초상화 (아직 모르면 없음) */
  face?: number | undefined;
}

export interface HomeInfo {
  now: number;
  classId: ClassId;
  /** 모험가 이름 (직업 캐릭터면 없음: 직업 이름을 쓴다) */
  /** 모험가를 아직 만들지 않았다 */
  noAdv?: boolean;
  charName?: string;
  /** 업적으로 얻어 달고 있는 칭호 */
  title?: string;
  /** 마친 수련 (「2/6」) */
  drills?: string;
  /** 모험가 초상 번호 (직업 캐릭터면 없음) */
  advPortrait?: number;
  hp: number;
  armorPct: number;
  equipCost: number;
  equipCount: number;
  bagUsed: number;
  bagCap: number;
  stashCount: number;
  runs: number;
  escapes: number;
  signedIn: boolean;
  onlineFriends: number;
  badges: Partial<Record<LobbyTab | 'party', number>>;
  /** 의뢰를 마칠 수 있는 상인 수 */
  questsReady: number;
  /** trouble: 연결이 안 되는 이유 (없으면 '') */
  party: { members: PartyMemberView[]; amLeader: boolean; trouble?: string } | null;
  chat: HomeChat;
  /** 오른쪽 아래 최신 소식 */
  news: { title: string; lines: string[]; badge: boolean };
  /** 직업 레벨 */
  level: ClassLevelView;
  /** 고른 던전 난이도 (혼자·방장만 고른다) */
  difficulty: Difficulty;
  /** 고른 던전 테마 (지하미궁 · 저주받은 성) */
  dungeonTheme?: DungeonTheme;
  /** 낀 퍽 수 / 칸 수 */
  perkCount: number;
  perkSlots: number;
  /** 낀 장비 (무기 둘 · 방어구 · 장신구 차례) */
  gear?: readonly (Item | null)[];
  /** 장착 중인 직업 스킬 2종 · 퍽 최대 4종 (로비 홈 미니 아이콘 스트립 표시용) */
  skills?: readonly SkillId[];
  perks?: readonly string[];
  /** 로비 홈에서 클릭·터치로 고정 선택된 스킬/퍽 상세 툴팁 */
  loadoutSel?: { kind: 'skill'; id: SkillId } | { kind: 'perk'; id: string } | null;
  /** 다음 판 경험치 +50% 남은 횟수 */
  xpBoost: number;
  /** 은신처 한 줄 (시설 레벨) */
  hideoutLine: string;
  /** 로비 무료 기본 보급품 수령 가능 여부 (최초 시작 · 던전 사망 후) */
  canClaimSupply?: boolean;
  /** 골드 공방 버튼 보조 요약 */
  workshopNote?: string;
  /** 골드 공방 활성 버프(보험·축복) 여부 */
  workshopActive?: boolean;
}

export interface HomeChatLine {
  name: string;
  /** 칭호 (없으면 빈 글) */
  title: string;
  text: string;
  mine: boolean;
}

export interface HomeChat {
  signedIn: boolean;
  ch: 'all' | 'party';
  inParty: boolean;
  lines: HomeChatLine[];
  unreadParty: boolean;
}

type HomeCard = { key: LobbyTab | 'party'; title: string; sub: string; icon: string };

interface HomeLayout {
  s: number;
  left: Rect[];
  right: Rect[];
  center: Rect;
  enter: Rect;
  /** 로비 훈련장 (허수아비 연습) 버튼 */
  training: Rect;
  /** 서 있는 모험가 (누르면 초상화 창) */
  face: Rect;
  /** 이름 · 능력치 · 장비 판과 그 안의 글 자리, 장비 칸 */
  sheet: Rect;
  sheetText: Rect;
  gear: Rect[];
  solo: Rect | null;
  /** 파티원(게스트): 방장이 고른 던전 테마·난이도 안내 배지 */
  partyPlan: Rect | null;
  /** 무료 기본 보급품 수령 버튼 (수령 가능할 때만) */
  supply: Rect | null;
  /** 비로그인 게스트: 기록 백업 & 혜택 해금 유도 배너 (클릭 시 Google 로그인) */
  guestBanner: Rect | null;
  /** 장착 스킬 2칸 + 퍽 4칸 미니 아이콘 스트립 */
  loadout: { bar: Rect; skills: Rect[]; perks: Rect[] };
  /** 왼쪽 아래 채팅 · 오른쪽 아래 소식 */
  chat: Rect;
  news: Rect;
}

function homeLayout(w: number, h: number, party: HomeInfo['party'], canClaimSupply = false, signedIn = true): HomeLayout {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const { ox, sw } = stageBounds(w, s, 1360);
  const pad = UI.compact ? 8 : 18 * s;
  const top = L.top + (UI.compact ? 8 : 18 * s);
  const availH = h - pad - top;
  const sideW = UI.compact ? Math.max(150, Math.min(210, sw * 0.25)) : Math.min(266 * s, sw * 0.245);
  const gap = UI.compact ? 6 : 12 * s;
  // 양쪽 아래는 채팅·소식 상자, 그 위에 메뉴 카드 3장
  const boxH = UI.compact ? Math.max(100, Math.min(140, availH * 0.36)) : Math.min(240 * s, Math.max(150 * s, availH * 0.36));
  const ch = Math.min(UI.compact ? 120 : 132 * s, (availH - boxH - gap * 3) / 3);
  const col = (x: number): Rect[] => [0, 1, 2].map((i) => ({ x, y: top + i * (ch + gap), w: sideW, h: ch }));
  const left = col(ox + pad);
  const right = col(ox + sw - pad - sideW);
  const boxY = top + 3 * (ch + gap);
  const chat = { x: ox + pad, y: boxY, w: sideW, h: top + availH - boxY };
  const newsBox = { x: ox + sw - pad - sideW, y: boxY, w: sideW, h: top + availH - boxY };
  const cx0 = ox + pad + sideW + pad;
  const center = { x: cx0, y: top, w: ox + sw - pad - sideW - pad - cx0, h: availH };
  const totalW = Math.min(center.w - 16, UI.compact ? 286 : 360 * s);
  const eh = UI.compact ? 52 : 62 * s;
  const guest = party !== null && !party.amLeader;
  const rowX = center.x + (center.w - totalW) / 2;
  const rowY = center.y + center.h - eh;
  const btnGap = UI.compact ? 6 : 8 * s;
  const trainW = Math.max(UI.compact ? 84 : 96 * s, Math.round(totalW * 0.3));
  const enterW = totalW - trainW - btnGap;
  const enter = { x: rowX, y: rowY, w: enterW, h: eh };
  const training = { x: rowX + enterW + btnGap, y: rowY, w: trainW, h: eh };
  const solo = guest ? { x: rowX + totalW * 0.18, y: rowY - (UI.compact ? 50 : 46 * s), w: totalW * 0.64, h: UI.compact ? MIN_TOUCH : 36 * s } : null;
  const planH = UI.compact ? 28 : 30 * s;
  const partyPlan = guest && solo !== null ? { x: rowX, y: solo.y - planH - (UI.compact ? 5 : 7 * s), w: totalW, h: planH } : null;
  const supH = UI.compact ? 36 : 36 * s;
  const supAnchorY = partyPlan !== null ? partyPlan.y : solo !== null ? solo.y : rowY;
  const supply = canClaimSupply ? { x: rowX, y: supAnchorY - supH - (UI.compact ? 5 : 7 * s), w: totalW, h: supH } : null;
  const gbH = UI.compact ? 26 : Math.round(28 * s);
  const gbAnchorY = supply !== null ? supply.y : supAnchorY;
  const guestBanner = !signedIn && party === null ? { x: rowX, y: gbAnchorY - gbH - (UI.compact ? 4 : 6 * s), w: totalW, h: gbH } : null;
  // 장착 스킬 2칸 + 퍽 4칸 미니 아이콘 스트립 (하단 위젯 바로 위)
  const loGap = UI.compact ? 4 : Math.round(6 * s);
  const loSep = UI.compact ? 8 : Math.round(12 * s);
  const loSz = Math.max(UI.compact ? 26 : 30, Math.min(UI.compact ? 32 : Math.round(38 * s), Math.floor((totalW - loGap * 4 - loSep - 16) / 6)));
  const loH = loSz + (UI.compact ? 6 : Math.round(8 * s));
  const loW = loSz * 6 + loGap * 4 + loSep + (UI.compact ? 12 : Math.round(16 * s));
  const loAnchorY = guestBanner !== null ? guestBanner.y : gbAnchorY;
  const loBar: Rect = { x: center.x + (center.w - loW) / 2, y: loAnchorY - loH - (UI.compact ? 6 : Math.round(10 * s)), w: loW, h: loH };
  const loStartX = loBar.x + (loBar.w - (loSz * 6 + loGap * 4 + loSep)) / 2;
  const loSlotY = loBar.y + (loBar.h - loSz) / 2;
  const loSkills: Rect[] = [0, 1].map((i) => ({ x: loStartX + i * (loSz + loGap), y: loSlotY, w: loSz, h: loSz }));
  const loPerkX = loStartX + loSz * 2 + loGap + loSep;
  const loPerks: Rect[] = [0, 1, 2, 3].map((i) => ({ x: loPerkX + i * (loSz + loGap), y: loSlotY, w: loSz, h: loSz }));
  const loadout = { bar: loBar, skills: loSkills, perks: loPerks };
  // 가운데 왼쪽: 서 있는 모험가 · 오른쪽: 이름과 능력치, 그 아래 낀 장비
  const stageTop = center.y + (UI.compact ? 0 : 4 * s);
  const stageH = Math.max(90, loBar.y - (UI.compact ? 5 : 12 * s) - stageTop);
  const standH = Math.min(stageH, center.w * 1.05);
  const standW = standH * STAND_ASPECT;
  const standX = center.x + Math.max(standW / 2 + 4, center.w * (UI.compact ? 0.22 : 0.27));
  const face: Rect = { x: standX - standW / 2, y: stageTop + stageH - standH, w: standW, h: standH };
  const sheetX = standX + standW * (UI.compact ? 0.72 : 0.58);
  const sheetW = Math.min(center.x + center.w - sheetX - 2, UI.compact ? 300 : 340 * s);
  // 장비: PC는 여섯 칸씩 두 줄, 휴대폰은 한 줄 (파티 중인 휴대폰은 동료 얼굴에 자리를 내준다)
  const gearCols = UI.compact ? 8 : 6;
  const gearRows = UI.compact ? (party !== null ? 0 : 1) : 2;
  const gg = UI.compact ? 3 : 5 * s;
  const inPad = UI.compact ? 8 : 16 * s;
  const gz = Math.floor((sheetW - inPad * 2 - gg * (gearCols - 1)) / gearCols);
  const gearH = gearRows * gz + Math.max(0, gearRows - 1) * gg;
  const textH = UI.compact ? stageH - gearH - inPad * 2 - (gearRows > 0 ? 4 : 0) : Math.min(stageH - gearH - inPad * 2 - 12 * s, (party !== null ? 236 : 176) * s);
  const sheetH = Math.min(stageH, textH + gearH + inPad * 2 + (gearRows > 0 ? (UI.compact ? 4 : 12 * s) : 0));
  const sheet: Rect = { x: sheetX, y: stageTop + (stageH - sheetH) * (UI.compact ? 1 : 0.5), w: sheetW, h: sheetH };
  const gear: Rect[] = [];
  for (let k = 0; k < gearCols * gearRows; k++) gear.push({ x: sheet.x + inPad + (k % gearCols) * (gz + gg), y: sheet.y + sheet.h - inPad - gearH + Math.floor(k / gearCols) * (gz + gg), w: gz, h: gz });
  const sheetText: Rect = { x: sheet.x + inPad, y: sheet.y + inPad, w: sheetW - inPad * 2, h: textH };
  return { s, left, right, center, enter, training, face, sheet, sheetText, gear, solo, partyPlan, supply, guestBanner, loadout, chat, news: newsBox };
}

/** 채팅 상자 안: 채널 칩 2개 · 크게 보기 · 글 목록 · 입력칸 */
function chatParts(r: Rect): { all: Rect; party: Rect; open: Rect; list: Rect; input: Rect } {
  const hh = UI.compact ? 30 : 28;
  const ih = UI.compact ? 34 : 30;
  const cw = Math.min(60, (r.w - 70) / 2);
  return {
    all: { x: r.x + 6, y: r.y + 5, w: cw, h: hh - 4 },
    party: { x: r.x + 10 + cw, y: r.y + 5, w: cw, h: hh - 4 },
    open: { x: r.x + r.w - 52, y: r.y + 5, w: 46, h: hh - 4 },
    list: { x: r.x + 8, y: r.y + hh + 6, w: r.w - 16, h: r.h - hh - ih - 14 },
    input: { x: r.x + 6, y: r.y + r.h - ih - 5, w: r.w - 12, h: ih },
  };
}

/** 로비 상세 고스트 튜토리얼이 스포트라이트 좌표를 공유하기 위한 홈 핵심 영역 */
export interface HomeGuideRects {
  classCard: Rect;
  gearCard: Rect;
  hideoutCard: Rect;
  merchantCard: Rect;
  supply: Rect | null;
  themeGroup: Rect | null;
  diffGroup: Rect | null;
  enter: Rect;
  training: Rect;
  top: number;
}

export function homeGuideRects(
  w: number,
  h: number,
  party: HomeInfo['party'],
  canClaimSupply: boolean,
  signedIn: boolean,
): HomeGuideRects {
  const L = lobbyLayout(w, h);
  const H = homeLayout(w, h, party, canClaimSupply, signedIn);
  const themeGroup = null;
  const diffGroup = null;
  return {
    classCard: H.left[0],
    gearCard: H.left[1],
    hideoutCard: H.left[2],
    merchantCard: H.right[0],
    supply: H.supply,
    themeGroup,
    diffGroup,
    enter: H.enter,
    training: H.training,
    top: L.top,
  };
}

/** 로비 홈 채팅 입력칸 자리 (로그인 안 했으면 null) */
export function homeChatInputRect(w: number, h: number, party: HomeInfo['party']): Rect | null {
  const H = homeLayout(w, h, party);
  if (H.chat.h < 70) return null;
  return chatParts(H.chat).input;
}

function drawHomeChat(ctx: CanvasRenderingContext2D, r: Rect, c: HomeChat): void {
  panel(ctx, r, { tone: 'inset' });
  const P = chatParts(r);
  chip(ctx, P.all, '전체', c.ch === 'all');
  chip(ctx, P.party, '파티', c.ch === 'party', { color: c.inParty ? undefined : T.textFaint });
  if (c.unreadParty && c.ch !== 'party') dot(ctx, P.party.x + P.party.w - 5, P.party.y + 4, 3, '#ff5a3a');
  button(ctx, P.open, '크게', { kind: 'ghost', size: 11 });
  if (!c.signedIn) {
    txt(ctx, 'Google 로그인하면', P.list.x + P.list.w / 2, P.list.y + P.list.h / 2 - 14, 12, T.textDim, { align: 'center' });
    txt(ctx, '로비에서 채팅할 수 있다', P.list.x + P.list.w / 2, P.list.y + P.list.h / 2 + 4, 12, T.textDim, { align: 'center' });
    button(ctx, P.input, '로그인', { kind: 'ghost', size: 12 });
    return;
  }
  // 입력칸 바탕 (진짜 <input>이 위에 겹친다)
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,4,0.85)';
  roundRect(ctx, P.input.x, P.input.y, P.input.w, P.input.h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  const size = UI.compact ? 11.5 : 12;
  const maxPx = 15;
  const lh = fontPx(size, maxPx) + 4;
  const rows = Math.max(1, Math.floor(P.list.h / lh));
  const show = c.lines.slice(-rows);
  if (show.length === 0) {
    txt(ctx, fit(ctx, c.ch === 'party' && !c.inParty ? '파티에 들어가면 파티 채팅' : '아직 글이 없다', P.list.w, 12, false, false, maxPx), P.list.x + P.list.w / 2, P.list.y + P.list.h / 2 - 6, 12, T.textFaint, { align: 'center', maxPx });
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.list.x, P.list.y, P.list.w, P.list.h);
  ctx.clip();
  let y = P.list.y + P.list.h - show.length * lh;
  for (const l of show) {
    ctx.font = font(size, true, false, maxPx);
    const name = `${fit(ctx, l.name, P.list.w * 0.38, size, true, false, maxPx)}:`;
    let bw = 0;
    if (l.title !== '') {
      // 좁은 상자에서는 잘린 칭호보다 말이 먼저다: 통째로 들어갈 때만 붙인다
      const badge = `「${l.title}」`;
      ctx.font = font(size - 1, false, false, maxPx);
      const need = ctx.measureText(badge).width + 2;
      if (need <= P.list.w * 0.32) {
        bw = need;
        txt(ctx, badge, P.list.x, y + 0.5, size - 1, '#d8b0ee', { maxPx });
      }
      ctx.font = font(size, true, false, maxPx);
    }
    const nw = bw + ctx.measureText(name).width;
    txt(ctx, name, P.list.x + bw, y, size, l.mine ? T.goldHi : '#b9c8e0', { bold: true, maxPx });
    txt(ctx, fit(ctx, l.text, Math.max(16, P.list.w - nw - 6), size, false, false, maxPx), P.list.x + nw + 5, y, size, T.text, { maxPx });
    y += lh;
  }
  ctx.restore();
}

function drawHomeNews(ctx: CanvasRenderingContext2D, r: Rect, n: HomeInfo['news'], s: number): void {
  const hov = hot(r);
  panel(ctx, r, { tone: 'raised', accent: hov ? 'rgba(224,183,90,0.85)' : undefined, glow: hov });
  ripplesIn(ctx, r, 2);
  if (!drawUiIconAt(ctx, 'news', r.x + 20, r.y + 18, 22)) {
    megaphoneIcon(ctx, r.x + 20, r.y + 18, 9, n.badge ? T.goldHi : T.gold);
  }
  const headMax = 16;
  const bodyMax = 14;
  txt(ctx, fit(ctx, '공지 · 패치노트', r.w - 64, 13 * s, true, true, headMax), r.x + 36, r.y + 10, 13 * s, T.goldHi, { bold: true, title: true, maxPx: headMax });
  if (n.badge) badge(ctx, r.x + r.w - 16, r.y + 14, 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 4, r.y + 30, r.w - 8, Math.max(0, r.h - 36));
  ctx.clip();
  let y = r.y + 34;
  txt(ctx, fit(ctx, n.title, r.w - 20, 12.5, true, false, headMax), r.x + 10, y, 12.5, T.text, { bold: true, maxPx: headMax });
  y += fontPx(12.5, headMax) + 6;
  const lh = fontPx(11.5, bodyMax) + 4;
  for (const line of n.lines) {
    for (const part of wrap(ctx, line, r.w - 20, 11.5, false, bodyMax)) {
      if (y + lh > r.y + r.h - 4) {
        ctx.restore();
        return;
      }
      txt(ctx, part, r.x + 10, y, 11.5, T.textDim, { maxPx: bodyMax });
      y += lh;
    }
  }
  ctx.restore();
}

function homeCards(info: HomeInfo): { left: HomeCard[]; right: HomeCard[] } {
  const cls = CLASSES[info.classId];
  const p = info.party;
  return {
    left: [
      {
        key: 'class',
        title: '모험가',
        sub: info.noAdv === true
          ? '아직 없음 · 눌러서 만들기'
          : !info.signedIn && info.level.level >= GUEST_MAX_LEVEL
          ? `${info.charName ?? cls.name} Lv ${info.level.level} (게스트 상한)`
          : `${info.charName ?? cls.name} Lv ${info.level.level} · 퍽 ${info.perkCount}/${info.perkSlots}`,
        icon: 'helm',
      },
      {
        key: 'gear',
        title: '창고·장비',
        sub: info.signedIn
          ? `창고 ${info.stashCount}개 · 가방 ${info.bagUsed}/${info.bagCap}`
          : `창고 ${info.stashCount}/${GUEST_STASH_CAP} · 로그인 확장`,
        icon: 'chest',
      },
      { key: 'hideout', title: '은신처', sub: info.hideoutLine, icon: 'camp' },
    ],
    right: [
      { key: 'merchant', title: '상인', sub: info.questsReady > 0 ? `의뢰 완료 ${info.questsReady}건` : info.workshopActive === true && info.workshopNote !== undefined ? `◆ ${info.workshopNote}` : '구매·의뢰 · 공방 서비스', icon: 'coin' },
      { key: 'trade', title: '거래', sub: info.signedIn ? '경매장 · 1:1 거래' : '로그인 필요', icon: 'scale' },
      { key: 'social', title: '소셜·파티', sub: p !== null ? `파티 ${p.members.length}/${PARTY_MAX}명 · 준비 ${p.members.filter((m) => m.ready || m.leader).length}` : info.signedIn ? `접속 친구 ${info.onlineFriends}명` : '로그인 필요', icon: 'bubble' },
    ],
  };
}

/** 메뉴 카드 아이콘 (간단한 그림) */
function cardIcon(ctx: CanvasRenderingContext2D, kind: string, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (kind) {
    case 'helm':
      ctx.arc(cx, cy + r * 0.1, r * 0.7, Math.PI, 0);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
      ctx.lineTo(cx - r * 0.7, cy + r * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy + r * 0.2);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.2);
      ctx.moveTo(cx, cy - r * 0.6);
      ctx.lineTo(cx, cy + r * 0.7);
      ctx.stroke();
      break;
    case 'chest':
      ctx.strokeRect(cx - r * 0.8, cy - r * 0.35, r * 1.6, r * 1.0);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy - r * 0.35);
      ctx.quadraticCurveTo(cx, cy - r * 1.05, cx + r * 0.8, cy - r * 0.35);
      ctx.stroke();
      ctx.fillRect(cx - r * 0.12, cy - r * 0.1, r * 0.24, r * 0.3);
      break;
    case 'party':
      for (const [dx, k] of [
        [-0.55, 0.75],
        [0.55, 0.75],
        [0, 1],
      ] as const) {
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy - r * 0.25 * k, r * 0.26 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy + r * 0.55, r * 0.45 * k, Math.PI, 0);
        ctx.fill();
      }
      break;
    case 'camp':
      // 천막 + 모닥불
      ctx.moveTo(cx - r * 0.85, cy + r * 0.7);
      ctx.lineTo(cx, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.22, cy + r * 0.7);
      ctx.lineTo(cx, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.22, cy + r * 0.7);
      ctx.fill();
      break;
    case 'coin':
      ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'scale':
      ctx.moveTo(cx - r * 0.8, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.25, cy - r * 0.45);
      ctx.moveTo(cx + r * 0.8, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.5, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.5);
      ctx.stroke();
      break;
    default:
      ctx.moveTo(cx - r * 0.8, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.1, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.5, cy + r * 0.75);
      ctx.lineTo(cx - r * 0.45, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.8, cy + r * 0.3);
      ctx.closePath();
      ctx.stroke();
  }
  ctx.restore();
}

function drawCard(ctx: CanvasRenderingContext2D, r: Rect, c: HomeCard, badgeN: number, s: number, alignRight: boolean): void {
  const hov = hot(r);
  panel(ctx, r, { tone: 'raised', accent: hov ? 'rgba(224,183,90,0.85)' : undefined, glow: hov });
  ripplesIn(ctx, r, 2);
  const ir = Math.min(r.h * 0.22, 26 * s);
  const ix = alignRight ? r.x + r.w - 14 * s - ir : r.x + 14 * s + ir;
  const iy = r.y + r.h / 2;
  const cardUiKey: UiIconKey | null =
    c.icon === 'helm' ? 'helm'
    : c.icon === 'chest' ? 'chest'
    : c.icon === 'camp' ? 'camp'
    : c.icon === 'coin' ? 'coin'
    : c.icon === 'scale' ? 'scale'
    : c.icon === 'bubble' ? 'guild'
    : null;
  const hasCardArt = cardUiKey !== null && lookupUiIcon(cardUiKey) !== null;
  ctx.save();
  if (hasCardArt) {
    ctx.fillStyle = hov ? 'rgba(34,26,18,0.82)' : 'rgba(18,14,10,0.74)';
    ctx.beginPath();
    ctx.arc(ix, iy, ir * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hov ? 'rgba(224,183,90,0.78)' : 'rgba(168,131,76,0.42)';
    ctx.lineWidth = Math.max(1, 1.2 * s);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = T.gold;
    ctx.beginPath();
    ctx.arc(ix, iy, ir * 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (!(cardUiKey !== null && drawUiIconAt(ctx, cardUiKey, ix, iy, ir * 2.38))) {
    cardIcon(ctx, c.icon, ix, iy, ir, hov ? T.goldHi : T.gold);
  }
  const tx = alignRight ? ix - ir * 1.6 : ix + ir * 1.6;
  const maxW = Math.max(40, r.w - ir * 2 - 44 * s);
  const ts = (UI.compact ? 17 : 19) * s;
  const titleMax = Math.max(11, Math.floor(r.h * 0.3));
  const subMax = Math.max(9, Math.floor(r.h * 0.21));
  const titlePx = fontPx(ts, titleMax);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
  ctx.clip();
  const subSize = 11.5 * s;
  const subLines = r.h >= 66 * s ? wrap(ctx, c.sub, maxW, subSize, true, subMax).slice(0, 2) : [fit(ctx, c.sub, maxW, subSize, true, false, subMax)];
  const subPx = fontPx(subSize, subMax);
  // 두 줄이면 제목과 두 줄이 서로 닿지 않게 한 덩어리로 가운데에 놓는다
  const step = titlePx * 0.6 + subPx * 0.6 + 2;
  const titleY = subLines.length > 1 ? iy - (step + subPx + 2) / 2 : iy - titlePx * 0.42;
  txt(ctx, fit(ctx, c.title, maxW, ts, true, true, titleMax), tx, titleY, ts, hov ? '#fff3d6' : T.goldHi, { bold: true, title: true, shadow: true, align: alignRight ? 'right' : 'left', baseline: 'middle', maxPx: titleMax });
  if (subLines.length > 1) {
    const subTop = titleY + step;
    subLines.forEach((ln, idx) => {
      txt(ctx, fit(ctx, ln, maxW, subSize, true, false, subMax), tx, subTop + idx * (subPx + 2), subSize, T.textSub, { bold: true, align: alignRight ? 'right' : 'left', baseline: 'middle', maxPx: subMax });
    });
  } else {
    txt(ctx, subLines[0] ?? '', tx, iy + titlePx * 0.65, subSize, T.textSub, { bold: true, align: alignRight ? 'right' : 'left', baseline: 'middle', maxPx: subMax });
  }
  ctx.restore();
  if (badgeN > 0) badge(ctx, alignRight ? r.x + 16 : r.x + r.w - 16, r.y + 14, badgeN);
}

/** 빈 장비 칸에 적는 이름 (EQUIP_SLOTS 차례) */
const GEAR_NAMES = ['주무기', '보조', '머리', '가슴', '다리', '신발', '손', '망토', '반지', '반지', '목걸이', '가방'];

/** 이름 · 레벨 · 능력치 · (파티) · 낀 장비 */
function drawHomeSheet(ctx: CanvasRenderingContext2D, H: HomeLayout, info: HomeInfo, s: number): void {
  const B = H.sheet;
  const X = H.sheetText;
  const c = UI.compact;
  const cls = CLASSES[info.classId];
  ctx.fillStyle = 'rgba(14,10,6,0.62)';
  roundRect(ctx, B.x, B.y, B.w, B.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1, 8);
  ctx.stroke();
  const end = X.y + X.h;
  let y = X.y;
  if (info.title !== undefined && info.title !== '') {
    const ts = c ? 11 : 13 * s;
    const max = c ? 13 : 20;
    txt(ctx, fit(ctx, info.title, X.w, ts, true, true, max), X.x, y, ts, '#f0cfff', { bold: true, title: true, maxPx: max });
    y += fontPx(ts, max) + (c ? 3 : 6 * s);
  }
  // 이름과 레벨
  const ns = c ? 17 : 25 * s;
  const nMax = c ? 21 : 38;
  const lv = info.noAdv === true ? '' : `Lv ${info.level.level}${!info.signedIn && info.level.level >= GUEST_MAX_LEVEL ? ' (상한)' : ''}`;
  const ls = c ? 13 : 16 * s;
  const lMax = c ? 16 : 24;
  ctx.font = font(ls, true, false, lMax);
  const lw = ctx.measureText(lv).width;
  const np = fontPx(ns, nMax);
  txt(ctx, fit(ctx, info.charName ?? cls.name, X.w - lw - 10, ns, true, true, nMax), X.x, y + np / 2, ns, T.goldHi, { bold: true, title: true, shadow: true, baseline: 'middle', maxPx: nMax });
  txt(ctx, lv, X.x + X.w, y + np / 2 + 1, ls, '#ffe7b0', { align: 'right', bold: true, baseline: 'middle', maxPx: lMax });
  y += np + (c ? 4 : 8 * s);
  if (info.noAdv === true) {
    // 모험가를 만들기 전에는 보일 능력치가 없다 (v9.7)
    const fs = c ? 12 : 14 * s;
    const fm = c ? 15 : 20;
    wrap(ctx, '이름과 처음 들 무기를 고르면 바로 출정할 수 있습니다', X.w, fs, false, fm).slice(0, 3).forEach((l, i) => txt(ctx, l, X.x, y + i * (fontPx(fs, fm) + 5), fs, T.textDim, { maxPx: fm }));
    return;
  }
  meter(ctx, X.x, y, X.w, c ? 5 : 7 * s, info.level.need > 0 ? info.level.into / info.level.need : 1, T.gold, 'home.xp');
  y += (c ? 5 : 7 * s) + (c ? 5 : 10 * s);
  // 능력치: 두 칸씩
  const ss = c ? 11.5 : 13 * s;
  const sMax = c ? 14 : 20;
  const notes: [string, string][] = [];
  if (info.workshopActive === true && info.workshopNote !== undefined) notes.push([`출정 적용: ${info.workshopNote}`, '#9ef0c0']);
  if (info.xpBoost > 0) notes.push([`다음 판 경험치 +50% ×${info.xpBoost}`, '#bdf0a0']);
  // 파티가 없으면 줄 사이를 넉넉히 벌려 자리를 채운다
  const tight = fontPx(ss, sMax) + (c ? 3 : 7 * s);
  const row = info.party !== null ? tight : Math.max(tight, Math.min(tight * 1.55, (end - y) / (3 + notes.length)));
  // 좁으면 짧은 이름으로
  const cells: [string, string, string?][] = [
    ['체력', `${info.hp}`],
    ['피해 감소', `${info.armorPct}%`, '방어'],
    ['장비 코스트', `${info.equipCost}`, '코스트'],
    ['퍽', `${info.perkCount}/${info.perkSlots}`],
    ['탈출', `${info.escapes}/${info.runs}판`],
  ];
  const half = (X.w - (c ? 10 : 18 * s)) / 2;
  cells.forEach(([name, value, short], i) => {
    const yy = y + Math.floor(i / 2) * row;
    if (yy + fontPx(ss, sMax) > end + 1) return;
    const x = X.x + (i % 2) * (X.w - half);
    ctx.font = font(ss, true, false, sMax);
    const room = half - Math.min(half * 0.6, ctx.measureText(value).width) - 5;
    const full = fit(ctx, name, room, ss, false, false, sMax);
    txt(ctx, full === name ? full : fit(ctx, short ?? name, room, ss, false, false, sMax), x, yy, ss, T.textDim, { maxPx: sMax });
    txt(ctx, fit(ctx, value, half * 0.6, ss, true, false, sMax), x + half, yy, ss, T.text, { align: 'right', bold: true, maxPx: sMax });
  });
  y += Math.ceil(cells.length / 2) * row;
  for (const [line, color] of notes) {
    if (y + row > end + 2) break;
    txt(ctx, fit(ctx, line, X.w, ss, true, false, sMax), X.x, y, ss, color, { bold: true, maxPx: sMax });
    y += row;
  }
  if (info.party !== null) drawHomeParty(ctx, { x: X.x, y: y + (c ? 2 : 4 * s), w: X.w, h: end - y - (c ? 2 : 4 * s) }, info.party.members, info.now, s);
  // 낀 장비 (누르면 창고·장비)
  if (H.gear.length === 0) return;
  const list = info.gear ?? [];
  const over = H.gear.some((r) => hot(r));
  H.gear.forEach((r, i) => {
    const it = list[i] ?? null;
    ctx.fillStyle = it !== null ? 'rgba(36,28,19,0.92)' : 'rgba(10,8,6,0.5)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 4);
    ctx.fill();
    if (it !== null) {
      ctx.save();
      ctx.globalAlpha = it.rarity === 'plain' || it.rarity === 'common' ? 0.08 : 0.26;
      ctx.fillStyle = RARITY_COLOR[it.rarity];
      ctx.fill();
      ctx.restore();
      drawItemIcon(ctx, r, it.baseId, false, Math.max(2, r.w * 0.08), it.artifactId);
    } else if (r.w >= 36) {
      txt(ctx, fit(ctx, GEAR_NAMES[i] ?? '', r.w - 4, 9.5 * s, false, false, Math.floor(r.h * 0.28)), r.x + r.w / 2, r.y + r.h / 2 + 0.5, 9.5 * s, 'rgba(190,170,130,0.42)', { align: 'center', baseline: 'middle', maxPx: Math.floor(r.h * 0.28) });
    }
    ctx.strokeStyle = it !== null ? RARITY_COLOR[it.rarity] : over ? 'rgba(224,183,90,0.6)' : 'rgba(120,96,60,0.4)';
    ctx.lineWidth = it !== null ? 1.4 : 1;
    roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
    ctx.stroke();
  });
}

/** 파티원: 얼굴 · 이름 · 준비 (한 줄에 둘씩) */
function drawHomeParty(ctx: CanvasRenderingContext2D, r: Rect, members: readonly PartyMemberView[], now: number, s: number): void {
  const c = UI.compact;
  const rows = Math.ceil(members.length / 2);
  const gap = c ? 4 : 6 * s;
  const fz = Math.min(c ? 32 : 40 * s, (r.h - gap * (rows - 1)) / rows);
  if (fz < 16) return;
  const each = r.w / 2;
  members.forEach((m, i) => {
    const x = r.x + (i % 2) * each;
    const y = r.y + Math.floor(i / 2) * (fz + gap);
    const q = { x, y, w: fz, h: fz };
    ctx.save();
    if (m.face === undefined) ctx.globalAlpha = 0.35;
    drawHeroFace(ctx, q, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: now + i * 900, classId: 'warrior', advPortrait: m.face ?? 0 });
    ctx.restore();
    ctx.strokeStyle = m.me ? 'rgba(246,220,150,0.8)' : 'rgba(168,131,76,0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(q.x + 0.5, q.y + 0.5, fz - 1, fz - 1);
    dot(ctx, q.x + fz - 2, q.y + fz - 2, 3.5, m.linked ? '#6fd05a' : '#8a7a5a');
    const tx = x + fz + 6;
    const tw = each - fz - 10;
    const a = c ? 11.5 : 12.5 * s;
    const max = Math.max(10, Math.floor(fz * 0.44));
    txt(ctx, fit(ctx, m.name, tw, a, true, false, max), tx, y + fz * 0.28, a, m.me ? T.goldHi : T.text, { bold: true, baseline: 'middle', maxPx: max });
    txt(ctx, m.leader ? '방장' : m.ready ? '준비' : '대기', tx, y + fz * 0.74, a * 0.9, m.leader ? T.gold : m.ready ? T.ok : T.textFaint, { bold: true, baseline: 'middle', maxPx: max });
  });
}

export function drawHome(ctx: CanvasRenderingContext2D, w: number, h: number, info: HomeInfo): void {
  const H = homeLayout(w, h, info.party, info.canClaimSupply === true, info.signedIn);
  const s = H.s;
  const cards = homeCards(info);
  cards.left.forEach((c, i) => drawCard(ctx, H.left[i], c, info.badges[c.key] ?? 0, s, false));
  cards.right.forEach((c, i) => drawCard(ctx, H.right[i], c, info.badges[c.key] ?? 0, s, true));
  if (H.chat.h >= 70) drawHomeChat(ctx, H.chat, info.chat);
  if (H.news.h >= 70) drawHomeNews(ctx, H.news, info.news, s);
  // 가운데: 서 있는 내 모험가
  const cls = CLASSES[info.classId];
  const fr = H.face;
  if (!drawHeroStand(ctx, fr, info.advPortrait, info.now)) {
    // 전신 그림을 받는 동안에는 얼굴을 보인다
    const q = Math.min(fr.w, fr.h);
    const r = { x: fr.x + (fr.w - q) / 2, y: fr.y + (fr.h - q) / 2, w: q, h: q };
    drawHeroFace(ctx, r, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now, classId: info.classId, advPortrait: info.advPortrait });
  }
  if (info.advPortrait !== undefined) drawChangeMark(ctx, fr);
  drawHomeSheet(ctx, H, info, s);
  const p = info.party;
  // 입장 버튼
  const pulse = 0.5 + 0.5 * Math.sin(info.now / 520);
  ctx.save();
  ctx.globalAlpha = 0.14 + 0.2 * pulse;
  ctx.fillStyle = T.gold;
  roundRect(ctx, H.enter.x - 5, H.enter.y - 5, H.enter.w + 10, H.enter.h + 10, 8);
  ctx.fill();
  ctx.restore();
  const curTheme: DungeonTheme = info.dungeonTheme ?? 'dungeon';
  let label = '던전 입장 ▶';
  let sub: string | undefined = `${THEME_LABEL[curTheme]} · ${DIFFICULTY_LABEL[info.difficulty]}`;
  if (p !== null && p.amLeader) {
    const ready = p.members.filter((m) => !m.leader && m.ready && m.linked).length;
    const linking = p.members.filter((m) => !m.leader && m.ready && !m.linked).length;
    label = ready > 0 ? `파티와 입장 (${ready + 1}명) ▶` : linking > 0 ? '파티원 연결 중…' : '던전 입장 ▶';
    // 준비했는데 연결 전이면 '준비한 파티원이 없다'고 하지 않는다 [2026-12-13 QA]
    sub =
      ready > 0
        ? linking > 0
          ? `연결된 ${ready}명과 들어간다 (${linking}명 연결 중)`
          : '준비하고 연결된 파티원이 함께 들어간다'
        : linking > 0
          ? p.trouble !== undefined && p.trouble !== ''
            ? p.trouble
            : '준비 완료 · 기기끼리 연결하는 중 (몇 초 걸린다)'
          : p.members.length > 1
            ? '파티원이 아직 준비하지 않았다: 누르면 혼자 입장'
            : undefined;
  } else if (p !== null) {
    const me = p.members.find((m) => m.me);
    label = me?.ready === true ? '준비 완료 (취소하려면 누르기)' : '준비';
    sub = me?.linked === true ? '방장이 입장하면 함께 들어간다' : p.trouble !== undefined && p.trouble !== '' ? p.trouble : '방장과 연결 중…';
  }
  const enterIconKey: UiIconKey = p !== null ? 'swords' : 'dungeon';
  drawIconButton(ctx, H.enter, enterIconKey, label, { kind: p !== null && !p.amLeader && p.members.find((m) => m.me)?.ready === true ? 'ok' : 'primary', s, size: UI.compact ? 16 : 19, title: true, sub, active: p !== null && !p.amLeader && p.members.find((m) => m.me)?.ready === true });
  drawIconButton(ctx, H.training, 'training', UI.compact ? '훈련장' : '훈련 · 투기장', { kind: 'ok', s, size: UI.compact ? 13 : 14.5, title: true, sub: info.drills !== undefined ? `수련 ${info.drills}${UI.compact ? '' : ' · 1:1 대결'}` : '연습과 1:1 대결' }, '훈련 · 투기장');
  if (H.solo !== null) button(ctx, H.solo, '혼자 입장', { kind: 'ghost', s, size: 12 });
  if (H.partyPlan !== null && p !== null) {
    const me = p.members.find((m) => m.me);
    const isNm = info.difficulty === 'nightmare';
    const curT: DungeonTheme = info.dungeonTheme ?? 'dungeon';
    const themeTag = THEME_LABEL[curT];
    const diffTag = isNm ? `${DIFFICULTY_LABEL[info.difficulty]} (${NIGHTMARE_FEE}G)` : DIFFICULTY_LABEL[info.difficulty];
    const accent = isNm ? '#ff5a7a' : curT === 'inferno' ? '#ff7a45' : curT === 'castle' ? '#d47a96' : T.gold;
    const planLabel = me?.linked === true ? `방장 선택 · ${themeTag} · ${diffTag}` : `방장 설정 동기화 중… (${themeTag} · ${diffTag})`;
    const pMax = Math.max(10, Math.floor(H.partyPlan.h * 0.48));
    panel(ctx, H.partyPlan, { tone: 'inset', accent, corners: false });
    txt(ctx, fit(ctx, planLabel, H.partyPlan.w - 14 * s, 11.5 * s, true, false, pMax), H.partyPlan.x + H.partyPlan.w / 2, H.partyPlan.y + H.partyPlan.h / 2 + 0.5, 11.5 * s, isNm ? '#ffb0c0' : T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: pMax });
  }
  if (H.guestBanner !== null) {
    const gb = H.guestBanner;
    const hov = hot(gb);
    panel(ctx, gb, { tone: 'inset', accent: hov ? T.goldHi : 'rgba(224,183,90,0.78)', glow: hov, corners: false });
    const gMax = Math.max(9.5, Math.floor(gb.h * 0.46));
    txt(ctx, fit(ctx, GUEST_HOME_BANNER, gb.w - 14 * s, 10.5 * s, true, false, gMax), gb.x + gb.w / 2, gb.y + gb.h / 2 + 0.5, 10.5 * s, hov ? '#fff5d0' : '#ffe29a', { align: 'center', bold: true, baseline: 'middle', maxPx: gMax });
  }
  if (H.supply !== null) button(ctx, H.supply, '기본 보급품 수령 (무료)', { kind: 'ok', s, size: UI.compact ? 13 : 13.5, title: true });

  // 장착 스킬 2칸 + 퍽 4칸 미니 아이콘 스트립 (호버·클릭 상세 툴팁 지원)
  const lo = H.loadout;
  panel(ctx, lo.bar, { tone: 'inset', corners: false, accent: 'rgba(168,131,76,0.45)' });
  const eqSkills = info.skills ?? [];
  const eqPerks = info.perks ?? [];
  type LoadoutTip = { kind: 'skill'; id: SkillId; slot: number; r: Rect } | { kind: 'perk'; id: string; r: Rect };
  let hoveredTip: LoadoutTip | null = null;
  let selectedTip: LoadoutTip | null = null;

  for (let i = 0; i < lo.skills.length; i++) {
    const r = lo.skills[i];
    const sid = eqSkills[i];
    const open = info.level.level >= classSkillLevel(info.classId, i);
    const isHov = hot(r);
    const isSel = sid !== undefined && info.loadoutSel?.kind === 'skill' && info.loadoutSel.id === sid;
    ctx.save();
    ctx.fillStyle = sid !== undefined ? 'rgba(14,11,8,0.92)' : 'rgba(10,8,6,0.65)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 4);
    ctx.fill();
    if (sid !== undefined) {
      const drew = drawSkillIcon(ctx, sid, r, 4);
      if (!drew) txt(ctx, `${i + 1}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 11 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
      ctx.strokeStyle = isHov || isSel ? T.goldHi : cls.color;
      ctx.lineWidth = isHov || isSel ? 1.8 : 1.3;
      roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
      ctx.stroke();
      if (isHov) hoveredTip = { kind: 'skill', id: sid, slot: i + 1, r };
      if (isSel) selectedTip = { kind: 'skill', id: sid, slot: i + 1, r };
    } else {
      ctx.strokeStyle = open ? 'rgba(168,131,76,0.4)' : 'rgba(90,78,62,0.35)';
      ctx.lineWidth = 1;
      roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
      ctx.stroke();
      txt(ctx, open ? '+' : `Lv${classSkillLevel(info.classId, i)}`, r.x + r.w / 2, r.y + r.h / 2 + 0.5, 9 * s, T.textFaint, { align: 'center', baseline: 'middle', maxPx: 10 });
    }
    ctx.restore();
  }

  // 스킬 | 퍽 세로 구분선
  const sepX = Math.round((lo.skills[1].x + lo.skills[1].w + lo.perks[0].x) / 2);
  ctx.save();
  ctx.fillStyle = 'rgba(168,131,76,0.45)';
  ctx.fillRect(sepX, lo.bar.y + 6, 1, lo.bar.h - 12);
  ctx.restore();

  for (let i = 0; i < lo.perks.length; i++) {
    const r = lo.perks[i];
    const open = i < info.perkSlots;
    const pid = eqPerks[i];
    const pdef = pid !== undefined ? perkDef(pid) : undefined;
    const isHov = hot(r);
    const isSel = pid !== undefined && info.loadoutSel?.kind === 'perk' && info.loadoutSel.id === pid;
    ctx.save();
    ctx.fillStyle = pdef !== undefined ? 'rgba(14,11,8,0.92)' : 'rgba(10,8,6,0.65)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 4);
    ctx.fill();
    if (pdef !== undefined) {
      const drew = drawPerkIcon(ctx, pdef.id, r, 4);
      if (!drew) txt(ctx, fit(ctx, pdef.name, r.w - 4, 8.5 * s, true), r.x + r.w / 2, r.y + r.h / 2 + 1, 8.5 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: 9 });
      ctx.strokeStyle = isHov || isSel ? T.goldHi : 'rgba(201,160,82,0.78)';
      ctx.lineWidth = isHov || isSel ? 1.8 : 1.2;
      roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
      ctx.stroke();
      if (isHov) hoveredTip = { kind: 'perk', id: pdef.id, r };
      if (isSel) selectedTip = { kind: 'perk', id: pdef.id, r };
    } else {
      ctx.strokeStyle = open ? 'rgba(168,131,76,0.4)' : 'rgba(90,78,62,0.32)';
      ctx.lineWidth = 1;
      roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
      ctx.stroke();
      txt(ctx, open ? '+' : `Lv${PERK_SLOT_LEVELS[i]}`, r.x + r.w / 2, r.y + r.h / 2 + 0.5, 8.5 * s, T.textFaint, { align: 'center', baseline: 'middle', maxPx: 10 });
    }
    ctx.restore();
  }

  const tip = hoveredTip ?? selectedTip;
  if (tip !== null) {
    const tipW = Math.min(w - 20, Math.max(UI.compact ? 250 : 280 * s, lo.bar.w + 48 * s));
    const padX = 11 * s;
    const fsHead = (UI.compact ? 12 : 13) * s;
    const fsSub = (UI.compact ? 10 : 11) * s;
    const fsDesc = (UI.compact ? 10.5 : 11.5) * s;
    const headMax = 16;
    const descMax = 14;
    let titleStr = '';
    let subStr = '';
    let descStr = '';
    let accentCol = cls.color;
    if (tip.kind === 'skill') {
      const sk = SKILLS[tip.id];
      const coef = skillCoefParts(tip.id).map((p) => p.text).join(' · ');
      titleStr = `직업 스킬 ${tip.slot} · ${sk.name}`;
      subStr = `${coef !== '' ? `${coef} · ` : ''}${costText(tip.id)} · ${shapeText(tip.id)}`;
      descStr = sk.desc ?? '';
    } else {
      const pd = perkDef(tip.id);
      if (pd !== undefined) {
        titleStr = `장착 퍽 · ${pd.name}`;
        subStr = `해금 Lv ${pd.level} · 다시 누르면 퍽 탭으로 이동`;
        descStr = pd.desc;
        accentCol = T.goldHi;
      }
    }
    if (titleStr !== '') {
      const dLines = wrap(ctx, descStr, tipW - padX * 2, fsDesc, false, descMax).slice(0, 3);
      const h1 = fontPx(fsHead, headMax);
      const h2 = fontPx(fsSub, 13);
      const lh = fontPx(fsDesc, descMax) + 4 * s;
      const tipH = 10 * s + h1 + 3 * s + h2 + 6 * s + dLines.length * lh + 8 * s;
      const tipX = Math.max(8, Math.min(w - tipW - 8, tip.r.x + tip.r.w / 2 - tipW / 2));
      const tipY = Math.max(lobbyLayout(w, h).top + 6, lo.bar.y - tipH - 6 * s);
      panel(ctx, { x: tipX, y: tipY, w: tipW, h: tipH }, { tone: 'raised', accent: accentCol, glow: true });
      txt(ctx, fit(ctx, titleStr, tipW - padX * 2, fsHead, true, false, headMax), tipX + padX, tipY + 8 * s, fsHead, accentCol, { bold: true, maxPx: headMax });
      txt(ctx, fit(ctx, subStr, tipW - padX * 2, fsSub, true, false, 13), tipX + padX, tipY + 8 * s + h1 + 3 * s, fsSub, T.textSub, { bold: true, maxPx: 13 });
      let ty0 = tipY + 8 * s + h1 + 3 * s + h2 + 6 * s;
      for (const ln of dLines) {
        txt(ctx, ln, tipX + padX, ty0, fsDesc, T.text, { maxPx: descMax });
        ty0 += lh;
      }
    }
  }
}

/** 던전 난이도 한 줄 설명 (홈 아래 알림용) */
export function difficultyNote(d: Difficulty): string {
  return d === 'nightmare' ? '나이트메어: 더 강한 몬스터가 나오고 좋은 장비가 더 잘 나온다 · 입장비 200골드 (길잡이)' : '일반: 처음이라면 여기서';
}

export type HomeHit =
  | { kind: 'card'; key: LobbyTab | 'party' }
  | { kind: 'enter' }
  | { kind: 'training' }
  | { kind: 'solo' }
  | { kind: 'supply' }
  /** 초상을 눌렀다: 초상화 창 */
  | { kind: 'face' }
  | { kind: 'chatCh'; ch: 'all' | 'party' }
  | { kind: 'chatOpen' }
  | { kind: 'login' }
  | { kind: 'news' }
  | { kind: 'loadoutSkill'; index: number }
  | { kind: 'loadoutPerk'; index: number }
  | null;

export function hitHome(w: number, h: number, info: Pick<HomeInfo, 'party' | 'canClaimSupply'> & { signedIn?: boolean }, x: number, y: number): HomeHit {
  const H = homeLayout(w, h, info.party, info.canClaimSupply === true, info.signedIn !== false);
  const keysL: (LobbyTab | 'party')[] = ['class', 'gear', 'hideout'];
  const keysR: LobbyTab[] = ['merchant', 'trade', 'social'];
  for (let i = 0; i < 3; i++) {
    if (inRect(H.left[i], x, y)) return { kind: 'card', key: keysL[i] };
    if (inRect(H.right[i], x, y)) return { kind: 'card', key: keysR[i] };
  }
  if (inRect(H.enter, x, y)) return { kind: 'enter' };
  if (inRect(H.training, x, y)) return { kind: 'training' };
  if (H.solo !== null && inRect(H.solo, x, y)) return { kind: 'solo' };
  if (H.guestBanner !== null && inRect(H.guestBanner, x, y)) return { kind: 'login' };
  if (H.supply !== null && inRect(H.supply, x, y)) return { kind: 'supply' };
  if (inRect(H.face, x, y) || inRect(changeRect(H.face), x, y)) return { kind: 'face' };
  if (H.gear.some((r) => inRect(r, x, y))) return { kind: 'card', key: 'gear' };
  for (let i = 0; i < H.loadout.skills.length; i++) if (inRect(H.loadout.skills[i], x, y)) return { kind: 'loadoutSkill', index: i };
  for (let i = 0; i < H.loadout.perks.length; i++) if (inRect(H.loadout.perks[i], x, y)) return { kind: 'loadoutPerk', index: i };
  if (H.news.h >= 70 && inRect(H.news, x, y)) return { kind: 'news' };
  if (H.chat.h >= 70 && inRect(H.chat, x, y)) {
    const P = chatParts(H.chat);
    if (inRect(P.all, x, y)) return { kind: 'chatCh', ch: 'all' };
    if (inRect(P.party, x, y)) return { kind: 'chatCh', ch: 'party' };
    if (inRect(P.input, x, y)) return { kind: 'login' };
    return { kind: 'chatOpen' };
  }
  return null;
}

// ---- 옵션 ------------------------------------------------------------------

export interface OptionsInfo {
  /** 모험가 이름 (직업 캐릭터면 없음) */
  charName?: string;
  vibrate: boolean;
  /** 흔들림·번쩍임 약하게 */
  soft: boolean;
  soundLabel: string;
  /** 글자 크기 배율 */
  fontScale: number;
  /** 1인칭 화면: 보는 폭 · 밝기 · 싸울 때 적 쪽으로 저절로 돌기 */
  viewLabel: string;
  lightLabel: string;
  follow: boolean;
  touch: boolean;
  signedIn: boolean;
  account: string;
  /** 현재 사용 중인 닉네임 (없으면 빈 문자열) */
  nickname: string;
  classId: ClassId;
}

export type OptionsHit = 'fontMinus' | 'fontPlus' | 'view' | 'light' | 'follow' | 'vibrate' | 'sound' | 'soft' | 'login' | 'nickname' | 'copyId' | 'resetClass' | 'resetAll' | 'withdraw' | null;

interface OL {
  s: number;
  cols: Rect[];
  rows: Record<Exclude<OptionsHit, null>, Rect>;
}

function optionsLayout(w: number, h: number): OL {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 18 * s;
  const top = L.top + (UI.compact ? 8 : 18 * s);
  const gap = UI.compact ? 8 : 14 * s;
  const cw = (w - pad * 2 - gap * 2) / 3;
  const ch = Math.min(h - pad - top, UI.compact ? 420 : 470 * s);
  const cols = [0, 1, 2].map((i) => ({ x: pad + i * (cw + gap), y: top, w: cw, h: ch }));
  const headH = UI.compact ? 40 : 48 * s;
  const bh = UI.compact ? MIN_TOUCH : 40 * s;
  const y0 = (c: Rect, k: number): number => c.y + (UI.compact ? 46 : 54 * s) + k * (bh + (UI.compact ? 30 : 36 * s));
  const full = (c: Rect, k: number): Rect => ({ x: c.x + 14, y: y0(c, k), w: c.w - 28, h: bh });
  // 왼쪽 '조작' 칸은 3개 항목(소리·글자 크기·시야)이 모두 들어가도록 동적 간격
  const c0 = cols[0];
  const step0 = Math.min(bh + (UI.compact ? 24 : 30 * s), Math.max(46, (ch - headH - 8) / 3));
  const bh0 = Math.min(bh, Math.max(UI.compact ? 32 : 34 * s, step0 - (UI.compact ? 17 : 22 * s)));
  const y0Left = (k: number): number => c0.y + headH + k * step0;
  const small = UI.compact ? MIN_TOUCH + 4 : 46 * s;
  const fontY = y0Left(1);
  const zoomY = y0Left(2);
  return {
    s,
    cols,
    rows: {
      sound: { x: c0.x + 14, y: y0Left(0), w: (c0.w - 40) / 3, h: bh0 },
      vibrate: { x: c0.x + 20 + (c0.w - 40) / 3, y: y0Left(0), w: (c0.w - 40) / 3, h: bh0 },
      soft: { x: c0.x + 26 + ((c0.w - 40) / 3) * 2, y: y0Left(0), w: (c0.w - 40) / 3, h: bh0 },
      fontMinus: { x: c0.x + 14, y: fontY, w: small, h: bh0 },
      fontPlus: { x: c0.x + c0.w - 14 - small, y: fontY, w: small, h: bh0 },
      view: { x: c0.x + 14, y: zoomY, w: (c0.w - 40) / 3, h: bh0 },
      light: { x: c0.x + 20 + (c0.w - 40) / 3, y: zoomY, w: (c0.w - 40) / 3, h: bh0 },
      follow: { x: c0.x + 26 + ((c0.w - 40) / 3) * 2, y: zoomY, w: (c0.w - 40) / 3, h: bh0 },
      login: full(cols[1], 0),
      nickname: full(cols[1], 1),
      copyId: full(cols[1], 2),
      resetClass: full(cols[2], 0),
      resetAll: full(cols[2], 1),
      withdraw: full(cols[2], 2),
    },
  };
}

export function drawOptions(ctx: CanvasRenderingContext2D, w: number, h: number, info: OptionsInfo): void {
  const O = optionsLayout(w, h);
  const s = O.s;
  const R = O.rows;
  const noteMax = 13;
  const note = (r: Rect, str: string, color: string = T.textDim): void => txt(ctx, fit(ctx, str, r.w, 11 * s, false, false, noteMax), r.x, r.y + r.h + 6 * s, 11 * s, color, { maxPx: noteMax });
  const valMax = Math.max(12, Math.floor(R.fontMinus.h * 0.44));
  const subMax = Math.max(9, Math.floor(R.fontMinus.h * 0.28));
  panel(ctx, O.cols[0], { title: '조작', s });
  button(ctx, R.vibrate, info.touch ? (info.vibrate ? '진동 켜짐' : '진동 꺼짐') : '진동 없음', { s, active: info.vibrate && info.touch, disabled: !info.touch });
  button(ctx, R.sound, `소리 ${info.soundLabel}`, { s, active: info.soundLabel !== '꺼짐' });
  note({ ...R.sound, w: O.cols[0].w - 28 }, '효과: 화면 흔들림과 번쩍임');
  button(ctx, R.soft, info.soft ? '효과 약하게' : '효과 보통', { s, active: !info.soft });
  const midW = Math.max(40, R.fontPlus.x - (R.fontMinus.x + R.fontMinus.w) - 6);
  // 글자 크기 (PC·모바일 공통)
  button(ctx, R.fontMinus, '가−', { s });
  button(ctx, R.fontPlus, '가+', { s });
  const fl = FONT_SCALES.find((f) => f.v === info.fontScale)?.label ?? '보통';
  txt(ctx, fit(ctx, fl, midW, 16 * s, true, false, valMax), (R.fontMinus.x + R.fontMinus.w + R.fontPlus.x) / 2, R.fontMinus.y + R.fontMinus.h * 0.34, 16 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: valMax });
  txt(ctx, fit(ctx, '글자 크기', midW, 10.5 * s, false, false, subMax), (R.fontMinus.x + R.fontMinus.w + R.fontPlus.x) / 2, R.fontMinus.y + R.fontMinus.h * 0.78, 10.5 * s, T.textDim, { align: 'center', baseline: 'middle', maxPx: subMax });
  note({ ...R.fontMinus, w: O.cols[0].w - 28 }, '모든 화면의 글자 크기 (칸에 맞춰 자동 조정)');
  // 1인칭 화면
  button(ctx, R.view, `시야 ${info.viewLabel}`, { s });
  button(ctx, R.light, `밝기 ${info.lightLabel}`, { s });
  button(ctx, R.follow, info.follow ? '적 따라보기' : '따라보기 끔', { s, active: info.follow });
  note({ ...R.view, w: O.cols[0].w - 28 }, '따라보기: 싸우다 앞이 비면 가까운 적 쪽으로 돈다');

  panel(ctx, O.cols[1], { title: '계정', s });
  button(ctx, R.login, info.signedIn ? '로그아웃' : 'Google 로그인', { s, kind: info.signedIn ? 'normal' : 'primary' });
  note(R.login, info.signedIn ? '계정에 저장 중 · 본명·이메일 비공개' : '로그인 시 기록 영구 저장 + 창고 100칸·나이트메어·Lv 30 해금');
  button(ctx, R.nickname, info.nickname !== '' ? '닉네임 변경' : '닉네임 설정', { s, kind: info.signedIn && info.nickname === '' ? 'primary' : 'normal' });
  note(R.nickname, info.nickname !== '' ? `지금 닉네임: ${info.nickname}` : info.signedIn ? `임시 이름: ${info.account}` : '닉네임을 미리 정해 둘 수 있다', info.nickname !== '' ? T.goldHi : T.textDim);
  button(ctx, R.copyId, '내 계정 ID 복사', { s, kind: 'ghost', disabled: !info.signedIn, size: 13 });
  note(R.copyId, '운영자용: 점검 중 들어갈 수 있는 목록(allow)에 넣는 값');

  panel(ctx, O.cols[2], { title: '초기화', s, accent: 'rgba(224,98,74,0.7)' });
  button(ctx, R.resetClass, `${info.charName ?? CLASSES[info.classId].name} 초기화`, { s });
  note(R.resetClass, info.charName !== undefined ? '이 모험가의 착용 장비를 모두 해제해 창고로 옮긴다' : '이 직업 착용 장비를 모두 해제해 창고로 옮긴다');
  button(ctx, R.resetAll, '모든 기록 초기화', { s, kind: 'danger' });
  note(R.resetAll, '창고·장비·골드·상인·전적 전부 (되돌릴 수 없음)', '#ff9a8a');
  button(ctx, R.withdraw, '회원 탈퇴', { s, kind: 'danger', disabled: !info.signedIn });
  note(R.withdraw, info.signedIn ? '계정과 서버 기록을 지운다 (되돌릴 수 없음)' : '로그인했을 때만', info.signedIn ? '#ff9a8a' : T.textFaint);
}

export function hitOptions(w: number, h: number, info: Pick<OptionsInfo, 'touch' | 'signedIn'>, x: number, y: number): OptionsHit {
  const O = optionsLayout(w, h);
  for (const [k, r] of Object.entries(O.rows) as [Exclude<OptionsHit, null>, Rect][]) {
    if (!inRect(r, x, y)) continue;
    if (k === 'vibrate' && !info.touch) return null;
    if ((k === 'withdraw' || k === 'copyId') && !info.signedIn) return null;
    return k;
  }
  return null;
}

// ---- 직업 탭 ----------------------------------------------------------------

export interface ClassLevelView {
  level: number;
  /** 이번 레벨에서 쌓인 경험치 · 다음 레벨까지 (최고 레벨이면 0) */
  into: number;
  need: number;
}

export interface ClassTabInfo {
  /** 실제 시각 (얼굴 애니메이션) */
  now: number;
  selected: ClassId;
  savedGear: Partial<Record<ClassId, number>>;
  stash: readonly Item[];
  pocket: readonly Item[];
  runs: number;
  escapes: number;
  levels: Partial<Record<ClassId, ClassLevelView>>;
  /** 고른 직업에 낀 퍽 */
  perks: readonly string[];
  /** 고른 직업이 들고 가는 직업 스킬 (최대 2) */
  skills: readonly SkillId[];
  /** 지금 영웅 (장비·퍽·은신처가 반영된 스탯, 스킬 예상 피해) */
  hero: Hero;
  /** 오른쪽 아래 보기: 퍽 · 스킬 */
  view: 'perk' | 'skill';
  /** 눌러서 설명을 보는 스탯 */
  statSel: StatKey | null;
  /** Google 로그인 여부 (false면 Lv 5 게스트 상한 표시) */
  signedIn?: boolean;
  /** 왼쪽 목록: 직업 캐릭터 · 모험가 */
  listMode?: 'class' | 'adv';
  /** 모험가 정보 (모험가 목록일 때) */
  adv?: AdvTabInfo | null;
}

/** 모험가 목록 한 칸 */
export interface AdvSlotView {
  name: string;
  /** 파견 상태 (없으면 null) */
  away?: string | null;
  /** 초상 번호 (adv0~3) */
  portrait: number;
  level: number;
  into: number;
  need: number;
  /** 장착한 주무기 계열 (얼굴 그림·색) */
  style: ClassId;
  pointsLeft: number;
}

export interface AdvTabInfo {
  slots: (AdvSlotView | null)[];
  /** 고른 모험가 칸 (null이면 아직 없음) */
  sel: number | null;
  save: AdventurerSave | null;
  pointsLeft: number;
  /** 확정 전 스탯 배분 */
  draft: Partial<Stats> | null;
  page: number;
  /** 창고에서 이 모험가가 새로 읽을 수 있는 서적 수 */
  books: { perk: number; skill: number };
}

/** 모험가 퍽·스킬 목록 한 쪽 (8칸 + 서적 읽기 + 쪽 넘기기) */
/** 한 쪽에 보이는 수: 휴대폰은 여섯 (설명이 두 줄로 들어가게, v9.6) */
const advPageSize = (): number => (UI.compact ? 6 : 8);

/** 이 쪽에 보이는 해금한 퍽·스킬 id (그리기·판정이 같이 쓴다) */
export function advPageIds(save: AdventurerSave, view: 'perk' | 'skill', page: number): string[] {
  const all: string[] = view === 'perk' ? save.perksOpen : save.skillsOpen;
  const pages = Math.max(1, Math.ceil(all.length / advPageSize()));
  const pg = ((page % pages) + pages) % pages;
  return all.slice(pg * advPageSize(), (pg + 1) * advPageSize());
}

export function advPageCount(save: AdventurerSave, view: 'perk' | 'skill'): number {
  return Math.max(1, Math.ceil((view === 'perk' ? save.perksOpen : save.skillsOpen).length / advPageSize()));
}

interface ClassLayout {
  s: number;
  list: Rect[];
  detail: Rect;
  head: Rect;
  chips: Rect[];
  tabs: Rect[];
  slots: Rect[];
  rows: Rect[];
  grid: Rect[];
  /** 모험가의 퍽 · 스킬 칸과 아래 두 단추 (서적 읽기 · 쪽) */
  advGrid: Rect[];
  advFoot: Rect[];
  /** [직업 | 모험가] 전환 */
  modeTabs: Rect[];
  /** 모험가 3칸 */
  advList: Rect[];
  /** 모험가 내보내기 버튼 (머리 오른쪽) */
  advDel: Rect;
  /** 모험가 스탯 분배 창 열기 (내보내기 왼쪽) */
  advAlloc: Rect;
  /** 초상화 창 열기 */
  advFace: Rect;
  /** 스탯 배분 확정 · 취소 (탭 줄 자리) */
  allocOk: Rect;
  allocCancel: Rect;
}

function classLayout(w: number, h: number): ClassLayout {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const { ox, sw: stageW } = stageBounds(w, s, 1380);
  const pad = UI.compact ? 8 : 16 * s;
  const top = L.top + (UI.compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const listW = UI.compact ? Math.max(130, Math.min(190, stageW * 0.23)) : Math.min(250 * s, stageW * 0.22);
  const gap = UI.compact ? 4 : 8 * s;
  // v1.0: 직업이 없어져 왼쪽은 모험가 3칸뿐 (전환 탭 없음)
  const modeTabs: Rect[] = [];
  const listTop = top;
  const listH = availH;
  const n = CLASS_IDS.length;
  const ch = (listH - gap * (n - 1)) / n;
  const list = CLASS_IDS.map((_, i) => ({ x: ox + pad, y: listTop + i * (ch + gap), w: listW, h: ch }));
  const an = ADV_SLOTS;
  const ach = Math.min(UI.compact ? 96 : 150 * s, (listH - gap * (an - 1)) / an);
  const advList = Array.from({ length: an }, (_, i) => ({ x: ox + pad, y: listTop + i * (ach + gap), w: listW, h: ach }));
  const dx = ox + pad + listW + pad;
  const detail = { x: dx, y: top, w: ox + stageW - dx - pad, h: availH };
  const inner = UI.compact ? 8 : 14 * s;
  const headH = UI.compact ? 84 : 118 * s;
  const head = { x: detail.x + inner, y: detail.y + (UI.compact ? 5 : 8 * s), w: detail.w - inner * 2, h: headH };
  // 스탯 칩 7개 (눌러서 설명)
  const chipH = UI.compact ? 24 : 28 * s;
  const cg = UI.compact ? 4 : 6 * s;
  const cw = (head.w - cg * 6) / 7;
  const chipY = head.y + head.h - chipH;
  const chips = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: head.x + i * (cw + cg), y: chipY, w: cw, h: chipH }));
  // [퍽 | 스킬] 탭 + 칸
  const rowY = head.y + head.h + (UI.compact ? 6 : 12 * s);
  const tabH = UI.compact ? 28 : 32 * s;
  const tw = UI.compact ? 64 : 84 * s;
  const tabs = [0, 1].map((i) => ({ x: head.x + i * (tw + 4), y: rowY, w: tw, h: tabH }));
  const slotsX = head.x + tw * 2 + 12;
  const sw = (head.x + head.w - slotsX - gap * 3) / 4;
  const slots = [0, 1, 2, 3].map((i) => ({ x: slotsX + i * (sw + gap), y: rowY, w: sw, h: tabH }));
  const gy = rowY + tabH + (UI.compact ? 6 : 12 * s);
  const bottom = detail.y + detail.h - (UI.compact ? 4 : 8 * s);
  // 퍽: 2열 5줄 · 스킬: 1열 5줄
  const ph = Math.max(UI.compact ? 26 : 34, Math.min(UI.compact ? 44 : 58 * s, (bottom - gy - gap * 4) / 5));
  const pw = (head.w - gap) / 2;
  const grid: Rect[] = [];
  for (let i = 0; i < 10; i++) grid.push({ x: head.x + (i % 2) * (pw + gap), y: gy + Math.floor(i / 2) * (ph + gap), w: pw, h: ph });
  const rows = [0, 1, 2, 3, 4].map((i) => ({ x: head.x, y: gy + i * (ph + gap), w: head.w, h: ph }));
  let advGrid = grid.slice(0, 8);
  let advFoot = grid.slice(8, 10);
  if (UI.compact) {
    const fh = 32;
    const ah = Math.max(30, Math.min(58, (bottom - gy - fh - gap * 3) / 3));
    advGrid = Array.from({ length: 6 }, (_, i) => ({ x: head.x + (i % 2) * (pw + gap), y: gy + Math.floor(i / 2) * (ah + gap), w: pw, h: ah }));
    advFoot = [0, 1].map((i) => ({ x: head.x + i * (pw + gap), y: gy + 3 * (ah + gap), w: pw, h: fh }));
  }
  const dbw = UI.compact ? 74 : 96 * s;
  const dbh = UI.compact ? 22 : 26 * s;
  const advDel = { x: head.x + head.w - dbw, y: chipY - dbh - (UI.compact ? 3 : 6 * s), w: dbw, h: dbh };
  const abw = UI.compact ? 104 : 138 * s;
  const advAlloc = { x: advDel.x - abw - (UI.compact ? 6 : 8 * s), y: advDel.y, w: abw, h: dbh };
  const fbw = UI.compact ? 66 : 92 * s;
  const advFace = { x: advAlloc.x - fbw - (UI.compact ? 6 : 8 * s), y: advDel.y, w: fbw, h: dbh };
  const half = (head.w - gap) / 2;
  const allocOk = { x: head.x, y: rowY, w: half, h: tabH };
  const allocCancel = { x: head.x + half + gap, y: rowY, w: half, h: tabH };
  return { s, list, detail, head, chips, tabs, slots, rows, grid, advGrid, advFoot, modeTabs, advList, advDel, advAlloc, advFace, allocOk, allocCancel };
}

/** 스킬 칸: 마법사는 스크롤북 6칸(퍽 칸 자리를 나눠 쓴다), 나머지는 2칸 */
function skillSlotRects(C: ClassLayout, cls: ClassId): Rect[] {
  if (cls !== 'mage') return C.slots.slice(0, 2);
  const n = SCROLLBOOK_SLOTS;
  const x0 = C.slots[0].x;
  const x1 = C.slots[3].x + C.slots[3].w;
  const g = 4;
  const sw = (x1 - x0 - g * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (sw + g), y: C.slots[0].y, w: sw, h: C.slots[0].h }));
}

/** 스킬 목록 줄: 마법사는 주문 8개라 2열(퍽 격자), 나머지는 1열 5줄 */
function skillListRects(C: ClassLayout, cls: ClassId): Rect[] {
  return cls === 'mage' ? C.grid : C.rows;
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

export function drawClassTab(ctx: CanvasRenderingContext2D, w: number, h: number, info: ClassTabInfo): void {
  const C = classLayout(w, h);
  const s = C.s;
  const advMode = info.listMode === 'adv';
  if (advMode && info.adv !== undefined && info.adv !== null) {
    drawAdvTab(ctx, w, h, C, info, info.adv);
    return;
  }
  // 왼쪽: 직업 목록 (레벨·경험치)
  CLASS_IDS.forEach((id, i) => {
    const r = C.list[i];
    const cls = CLASSES[id];
    const on = id === info.selected;
    if (!PLAYABLE_CLASSES.includes(id)) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, cls.name, r.x + 12 * s, r.y + r.h / 2 - 9 * s, 15 * s, 'rgba(160,145,120,0.45)', { bold: true, title: true, baseline: 'middle' });
      txt(ctx, fit(ctx, '준비 중 (원거리 규칙 정리 후)', r.w - 24 * s, 10.5 * s), r.x + 12 * s, r.y + r.h / 2 + 10 * s, 10.5 * s, '#b08050', { baseline: 'middle' });
      return;
    }
    const hov = hot(r);
    panel(ctx, r, { tone: on ? 'raised' : 'base', accent: on ? cls.color : hov ? 'rgba(201,160,82,0.75)' : undefined, glow: on, corners: false });
    ripplesIn(ctx, r, 2);
    const lv = info.levels[id] ?? { level: 1, into: 0, need: 100 };
    const fs = Math.min(r.h * 0.62, UI.compact ? 40 : 56 * s);
    const fr = { x: r.x + 8 * s, y: r.y + (r.h - fs) / 2, w: fs, h: fs };
    drawFaceFrame(ctx, fr, 1, 1, info.now + i * 900);
    drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now + i * 900, classId: id });
    const tx = fr.x + fs + 8 * s;
    const tw = Math.max(24, r.x + r.w - tx - 8 * s);
    const nmMax = Math.max(11, Math.floor(r.h * 0.24));
    const lvMax = Math.max(10, Math.floor(r.h * 0.2));
    txt(ctx, fit(ctx, cls.name, Math.max(16, tw - 36 * s), 15 * s, true, true, nmMax), tx, r.y + r.h / 2 - 12 * s, 15 * s, on ? cls.color : T.text, { bold: true, title: true, baseline: 'middle', maxPx: nmMax });
    txt(ctx, `Lv ${lv.level}`, r.x + r.w - 8 * s, r.y + r.h / 2 - 12 * s, 12 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: lvMax });
    meter(ctx, tx, r.y + r.h / 2 + 4 * s, tw, 5 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold);
    if (on && r.h >= 54) txt(ctx, '선택됨', tx, r.y + r.h / 2 + 13 * s, 9.5 * s, T.goldHi, { bold: true, maxPx: Math.max(9, Math.floor(r.h * 0.16)) });
  });

  // 오른쪽: 고른 직업 정보
  const id = info.selected;
  const cls = CLASSES[id];
  const lv = info.levels[id] ?? { level: 1, into: 0, need: 100 };
  panel(ctx, C.detail, { tone: 'base', accent: cls.color });
  const H = C.head;
  const ts = (UI.compact ? 18 : 24) * s;
  const tsMax = Math.max(15, Math.floor(H.h * 0.28));
  const tsPx = fontPx(ts, tsMax);
  txt(ctx, cls.name, H.x, H.y, ts, cls.color, { bold: true, title: true, shadow: true, maxPx: tsMax });
  ctx.font = font(ts, true, true, tsMax);
  const nameW = ctx.measureText(cls.name).width;
  txt(ctx, `Lv ${lv.level}`, H.x + nameW + 10 * s, H.y + tsPx * 0.25, 14 * s, T.goldHi, { bold: true, maxPx: Math.max(12, Math.floor(tsPx * 0.72)) });
  const bw = Math.min(220 * s, H.w * 0.38);
  meter(ctx, H.x + H.w - bw, H.y + tsPx * 0.25, bw, 8 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold, `xp.${id}`);
  const guestCap = info.signedIn === false && lv.level >= GUEST_MAX_LEVEL;
  txt(ctx, guestCap ? `[잠금] 게스트 상한 Lv ${GUEST_MAX_LEVEL} · 로그인 시 Lv 30 해제` : lv.need > 0 ? `경험치 ${lv.into} / ${lv.need}` : '최고 레벨', H.x + H.w, H.y + tsPx * 0.25 + 11 * s, 10 * s, guestCap ? '#ffd27a' : T.textSub, { align: 'right', bold: true, maxPx: 13 });
  const saved = info.savedGear[id] ?? 0;
  const ty = H.y + tsPx + (UI.compact ? 4 : 7 * s);
  const traitMax = Math.max(10, Math.floor((C.chips[0].y - ty) * (UI.compact ? 0.7 : 0.42)));
  txt(ctx, fit(ctx, `${cls.trait} · ${saved > 0 ? `저장된 장비 ${saved}개` : '기본 장비'}`, H.w, 11.5 * s, true, false, traitMax), H.x, ty, 11.5 * s, T.text, { bold: true, maxPx: traitMax });
  const ty2 = ty + fontPx(11.5 * s, traitMax) + 4 * s;
  if (!UI.compact && ty2 + 12 <= C.chips[0].y) txt(ctx, fit(ctx, '스탯을 누르면 무엇이 오르는지 보여 준다 (장비·퍽·은신처가 반영된 지금 값)', H.w, 10.5 * s, false, false, traitMax), H.x, ty2, 10.5 * s, T.textFaint, { maxPx: traitMax });
  // 스탯 칩 (중요 능력치이므로 모두 볼드)
  const st = info.hero.stats;
  STAT_KEYS.forEach((k, i) => {
    const r = C.chips[i];
    // 기준 15보다 낮으면 붉게, 높으면 초록
    chip(ctx, r, `${STAT_NAMES[k].slice(0, UI.compact ? 2 : 3)} ${st[k]}`, info.statSel === k, { s, bold: true, textColor: st[k] < STAT_BASE ? '#ff8a7a' : st[k] > STAT_BASE ? '#9fe08a' : T.text });
  });

  // [퍽 | 스킬]
  tabs(ctx, C.tabs, ['퍽', info.selected === 'mage' ? '스크롤북' : '스킬'], info.view === 'perk' ? 0 : 1, 'class.view', { s });
  if (info.view === 'perk') drawPerkView(ctx, C, info, lv.level, cls.color);
  else drawSkillView(ctx, C, info, lv.level, cls.color);

  // 스탯 설명 (칩 아래에 띄운다)
  if (info.statSel !== null) {
    const k = info.statSel;
    const lines = statEffects(k, st[k]);
    const bx = H.x;
    const by = C.chips[0].y + C.chips[0].h + 4;
    const bwd = Math.min(H.w, UI.compact ? 460 : 520 * s);
    const headMax = 18;
    const lineMax = 16;
    const headH = fontPx(12.5 * s, headMax) + 12 * s;
    const lh = fontPx(11.5 * s, lineMax) + 6 * s;
    const bh = Math.min(h - by - 8, headH + lines.length * lh + 8 * s);
    panel(ctx, { x: bx, y: by, w: bwd, h: bh }, { tone: 'raised', accent: T.goldHi, glow: true });
    txt(ctx, `${STAT_NAMES[k]} ${st[k]} (기본 ${cls.stats[k]})`, bx + 10 * s, by + 6 * s, 12.5 * s, T.goldHi, { bold: true, maxPx: headMax });
    lines.forEach((ln, i) => {
      const ly = by + headH + i * lh;
      if (ly + lh <= by + bh + 2) txt(ctx, fit(ctx, `· ${ln}`, bwd - 20 * s, 11.5 * s, true, false, lineMax), bx + 10 * s, ly, 11.5 * s, T.text, { bold: true, maxPx: lineMax });
    });
  }
  const summary = `창고 ${info.stash.length}개 · 가치 ${valueOf(info.stash)} · 탈출 ${info.escapes}/${info.runs}판`;
  if (!UI.compact) txt(ctx, summary, C.detail.x + C.detail.w - 12 * s, C.detail.y + C.detail.h + 2 * s, 10.5 * s, T.textFaint, { align: 'right' });
}

function drawPerkView(ctx: CanvasRenderingContext2D, C: ClassLayout, info: ClassTabInfo, level: number, color: string): void {
  const s = C.s;
  const slots = perkSlots(level);
  C.slots.forEach((r, i) => {
    const open = i < slots;
    const pid = info.perks[i];
    const def = pid !== undefined ? perkDef(pid) : undefined;
    if (!open) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, `잠금 Lv ${PERK_SLOT_LEVELS[i]}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 10.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
      return;
    }
    rowPlate(ctx, r, { selected: def !== undefined, accent: def !== undefined ? color : undefined });
    if (def !== undefined) {
      const isz = Math.max(16, Math.min(r.h - 6, 24 * s));
      const ic: Rect = { x: r.x + 5 * s, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
      ctx.save();
      ctx.fillStyle = 'rgba(12,10,8,0.85)';
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
      ctx.fill();
      const drew = drawPerkIcon(ctx, def.id, ic, 3);
      if (drew) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 3);
        ctx.stroke();
      }
      ctx.restore();
      const tx = drew ? ic.x + ic.w + 6 * s : r.x + r.w / 2;
      const tw = drew ? Math.max(20, r.x + r.w - 6 * s - tx) : r.w - 10 * s;
      txt(ctx, fit(ctx, def.name, tw, 11.5 * s, true), tx, r.y + r.h / 2 + 1, 11.5 * s, T.goldHi, { align: drew ? 'left' : 'center', bold: true, baseline: 'middle' });
    } else {
      txt(ctx, fit(ctx, '빈 퍽 칸', r.w - 10 * s, 11.5 * s, false), r.x + r.w / 2, r.y + r.h / 2 + 1, 11.5 * s, T.textFaint, { align: 'center', bold: false, baseline: 'middle' });
    }
  });
  CLASS_PERKS[info.selected].forEach((p, i) => {
    const r = C.grid[i];
    if (r === undefined) return;
    const unlocked = p.level <= level;
    const on = info.perks.includes(p.id);
    rowPlate(ctx, r, { selected: on, accent: on ? color : undefined, dim: !unlocked });
    const fs1 = (UI.compact ? 12 : 13) * s;
    const fs2 = (UI.compact ? 10 : 11) * s;
    const m1 = Math.max(10, Math.floor(r.h * 0.34));
    const m2 = Math.max(9, Math.floor(r.h * 0.28));
    const px1 = fontPx(fs1, m1);
    const px2 = fontPx(fs2, m2);
    const two = r.h >= px1 + px2 + 10;
    const isz = Math.max(18, Math.min(r.h - 8, (UI.compact ? 30 : 40) * s));
    const ic: Rect = { x: r.x + 7 * s, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    let textX = r.x + 10 * s;
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(12,10,8,0.85)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 4);
    ctx.fill();
    if (drawPerkIcon(ctx, p.id, ic, 4)) {
      ctx.strokeStyle = on ? color : unlocked ? 'rgba(201,160,82,0.72)' : 'rgba(120,105,86,0.45)';
      ctx.lineWidth = on ? 1.5 : 1.1;
      roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 4);
      ctx.stroke();
      textX = ic.x + ic.w + 8 * s;
    }
    const rightReserve = 46 * s;
    txt(ctx, fit(ctx, p.name, Math.max(30, r.x + r.w - rightReserve - textX), fs1, true, false, m1), textX, two ? r.y + 4 * s : r.y + (r.h - px1) / 2, fs1, on ? T.goldHi : T.text, { bold: true, maxPx: m1 });
    if (two) txt(ctx, fit(ctx, p.desc, Math.max(30, r.x + r.w - 10 * s - textX), fs2, false, false, m2), textX, r.y + r.h - px2 - 5 * s, fs2, T.textDim, { maxPx: m2 });
    ctx.restore();
    const tag = unlocked ? (on ? '장착' : '') : `Lv ${p.level}`;
    if (tag !== '') txt(ctx, tag, r.x + r.w - 8 * s, r.y + 4 * s, 10 * s, unlocked ? T.ok : '#d0a060', { align: 'right', bold: true, maxPx: m2 });
  });
}

function drawSkillView(ctx: CanvasRenderingContext2D, C: ClassLayout, info: ClassTabInfo, level: number, color: string): void {
  const s = C.s;
  const mage = info.selected === 'mage';
  // 칸: 마법사는 스크롤북 6칸, 나머지는 2칸 (오른쪽 두 칸은 비워 둔다)
  skillSlotRects(C, info.selected).forEach((r, i) => {
    const sid = info.skills[i];
    if (mage) {
      // 스크롤북 칸: 아이콘(없으면 번호)만 작게
      rowPlate(ctx, r, { selected: sid !== undefined, accent: sid !== undefined ? color : undefined });
      if (sid !== undefined) {
        const isz = Math.max(14, Math.min(r.h - 6, r.w - 6));
        const ic: Rect = { x: r.x + (r.w - isz) / 2, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
        if (!drawSkillIcon(ctx, sid, ic, 3)) txt(ctx, fit(ctx, SKILLS[sid].name, r.w - 6, 10 * s, true), r.x + r.w / 2, r.y + r.h / 2 + 1, 10 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
      } else txt(ctx, `${i + 1}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 10.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
      return;
    }
    const open = level >= classSkillLevel(info.selected, i);
    if (!open && sid === undefined) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, `잠금 Lv ${classSkillLevel(info.selected, 1)}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 10.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
      return;
    }
    rowPlate(ctx, r, { selected: sid !== undefined, accent: sid !== undefined ? color : undefined });
    if (sid !== undefined) {
      const isz = Math.max(16, Math.min(r.h - 6, 26 * s));
      const ic: Rect = { x: r.x + 5 * s, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
      ctx.save();
      ctx.fillStyle = 'rgba(12,10,8,0.85)';
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
      ctx.fill();
      const drew = drawSkillIcon(ctx, sid, ic, 3);
      if (drew) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 3);
        ctx.stroke();
      }
      ctx.restore();
      const tx = drew ? ic.x + ic.w + 6 * s : r.x + r.w / 2;
      const tw = drew ? Math.max(24, r.x + r.w - 6 * s - tx) : r.w - 10 * s;
      txt(ctx, fit(ctx, `${i + 1}. ${SKILLS[sid].name}`, tw, 11.5 * s, true), tx, r.y + r.h / 2 + 1, 11.5 * s, T.goldHi, { align: drew ? 'left' : 'center', bold: true, baseline: 'middle' });
    } else {
      txt(ctx, fit(ctx, '빈 스킬 칸', r.w - 10 * s, 11.5 * s, true), r.x + r.w / 2, r.y + r.h / 2 + 1, 11.5 * s, T.textFaint, { align: 'center', bold: true, baseline: 'middle' });
    }
  });
  if (!mage) {
    const note = { x: C.slots[2].x, y: C.slots[2].y, w: C.slots[3].x + C.slots[3].w - C.slots[2].x, h: C.slots[2].h };
    txt(ctx, fit(ctx, UI.touch ? '던전에서 스킬 버튼으로 쓴다' : '던전에서 스킬 버튼이나 숫자 키로 쓴다', note.w, 10.5 * s), note.x + note.w / 2, note.y + note.h / 2 + 1, 10.5 * s, T.textDim, { align: 'center', baseline: 'middle' });
  }
  const pool = CLASS_SKILLS[info.selected];
  const rows = skillListRects(C, info.selected);
  pool.forEach((sid, i) => {
    const r = rows[i];
    if (r === undefined) return;
    const sk = SKILLS[sid];
    const need = classSkillLevel(info.selected, i);
    const unlocked = level >= need;
    const slot = info.skills.indexOf(sid);
    const on = slot >= 0;
    rowPlate(ctx, r, { selected: on, accent: on ? color : undefined, dim: !unlocked });
    const fs1 = (UI.compact ? 12 : 13) * s;
    const fs2 = (UI.compact ? 10 : 11) * s;
    const m1 = Math.max(10, Math.floor(r.h * 0.34));
    const m2 = Math.max(9, Math.floor(r.h * 0.28));
    const px1 = fontPx(fs1, m1);
    const px2 = fontPx(fs2, m2);
    const two = r.h >= px1 + px2 + 10;
    const dmg = sk.noHit === true ? '' : `예상 ${skillDamage(info.hero, sid)}${(sk.hits ?? 1) > 1 ? `×${sk.hits}` : ''}`;
    // 이름 · [물리 240%](붉은색) · 예상 피해(볼드) · 쿨 · 거리
    const segs: Seg[] = [{ t: `${sk.name}  `, c: on ? T.goldHi : T.text, bold: true }];
    skillCoefParts(sid).forEach((p, k) => segs.push({ t: `${k > 0 ? ' · ' : ''}${p.text}`, c: p.color, bold: true }));
    if (dmg !== '') segs.push({ t: `  ${dmg}`, c: T.text, bold: true });
    segs.push({ t: ` · ${costText(sid)} · ${shapeText(sid)}`, c: T.textSub });
    const isz = Math.max(20, Math.min(r.h - 8, (UI.compact ? 34 : 44) * s));
    const ic: Rect = { x: r.x + 8 * s, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    let textX = r.x + 10 * s;
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(12,10,8,0.85)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 4);
    ctx.fill();
    if (drawSkillIcon(ctx, sid, ic, 4)) {
      ctx.strokeStyle = on ? color : unlocked ? 'rgba(201,160,82,0.72)' : 'rgba(120,105,86,0.45)';
      ctx.lineWidth = on ? 1.6 : 1.1;
      roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 4);
      ctx.stroke();
      textX = ic.x + ic.w + 9 * s;
    }
    const rightReserve = 62 * s;
    richText(ctx, segs, textX, two ? r.y + 4 * s : r.y + (r.h - px1) / 2, fs1, { maxW: Math.max(40, r.x + r.w - rightReserve - textX), maxPx: m1 });
    if (two) txt(ctx, fit(ctx, sk.desc ?? '', Math.max(40, r.x + r.w - 12 * s - textX), fs2, false, false, m2), textX, r.y + r.h - px2 - 5 * s, fs2, T.textDim, { maxPx: m2 });
    ctx.restore();
    const tag = !unlocked ? `Lv ${need}` : on ? (mage ? `${slot + 1}번` : `스킬 ${slot + 1}`) : '';
    if (tag !== '') txt(ctx, tag, r.x + r.w - 8 * s, r.y + 4 * s, 10 * s, unlocked ? T.ok : '#d0a060', { align: 'right', bold: true, maxPx: m2 });
  });
}

export type ClassHit =
  | { kind: 'mode'; mode: 'class' | 'adv' }
  | { kind: 'advPick'; slot: number }
  | { kind: 'advDelete' }
  | { kind: 'faceOpen' }
  | { kind: 'allocOpen' }
  | { kind: 'spellSlot'; index: number }
  | { kind: 'readBooks'; book: 'perk' | 'skill' }
  | { kind: 'page' }
  | { kind: 'class'; id: ClassId }
  | { kind: 'perk'; id: string }
  | { kind: 'slot'; index: number }
  | { kind: 'skill'; id: SkillId }
  | { kind: 'skillSlot'; index: number }
  | { kind: 'view'; view: 'perk' | 'skill' }
  | { kind: 'stat'; key: StatKey }
  | { kind: 'none' }
  | null;

/** 모험가 판정에 필요한 것 */
export interface AdvHitCtx {
  listMode: 'class' | 'adv';
  save: AdventurerSave | null;
  draft: boolean;
  page: number;
}

export function hitClassTab(w: number, h: number, selected: ClassId, view: 'perk' | 'skill', x: number, y: number, adv?: AdvHitCtx): ClassHit {
  const C = classLayout(w, h);
  if (adv !== undefined && adv.listMode === 'adv') return hitAdvTab(C, view, x, y, adv);
  for (let i = 0; i < CLASS_IDS.length; i++) if (inRect(C.list[i], x, y) && PLAYABLE_CLASSES.includes(CLASS_IDS[i])) return { kind: 'class', id: CLASS_IDS[i] };
  for (let i = 0; i < C.chips.length; i++) if (inRect(C.chips[i], x, y)) return { kind: 'stat', key: STAT_KEYS[i] };
  for (let i = 0; i < C.tabs.length; i++) if (inRect(C.tabs[i], x, y)) return { kind: 'view', view: i === 0 ? 'perk' : 'skill' };
  if (view === 'perk') {
    for (let i = 0; i < C.slots.length; i++) if (inRect(C.slots[i], x, y)) return { kind: 'slot', index: i };
    const list = CLASS_PERKS[selected];
    for (let i = 0; i < list.length && i < C.grid.length; i++) if (inRect(C.grid[i], x, y)) return { kind: 'perk', id: list[i].id };
  } else {
    const slots = skillSlotRects(C, selected);
    for (let i = 0; i < slots.length; i++) if (inRect(slots[i], x, y)) return { kind: 'skillSlot', index: i };
    const pool = CLASS_SKILLS[selected];
    const rows = skillListRects(C, selected);
    for (let i = 0; i < pool.length && i < rows.length; i++) if (inRect(rows[i], x, y)) return { kind: 'skill', id: pool[i] };
  }
  return { kind: 'none' };
}

// ---- 모험가 (직업 탭의 모험가 목록) ---------------------------------------------------

function drawAdvTab(ctx: CanvasRenderingContext2D, w: number, h: number, C: ClassLayout, info: ClassTabInfo, A: AdvTabInfo): void {
  const s = C.s;
  // 왼쪽: 모험가 3칸
  C.advList.forEach((r, i) => {
    const v = A.slots[i] ?? null;
    const on = i === A.sel;
    const hov = hot(r);
    if (v === null) {
      panel(ctx, r, { tone: 'inset', accent: hov ? 'rgba(201,160,82,0.75)' : undefined, corners: false });
      txt(ctx, '+ 새 모험가', r.x + r.w / 2, r.y + r.h / 2 - 7 * s, 14 * s, hov ? T.goldHi : T.textSub, { align: 'center', bold: true, title: true, baseline: 'middle' });
      txt(ctx, fit(ctx, '이름 · 모습 · 처음 무기', r.w - 16 * s, 10 * s), r.x + r.w / 2, r.y + r.h / 2 + 11 * s, 10 * s, T.textFaint, { align: 'center', baseline: 'middle' });
      return;
    }
    const color = CLASSES[v.style].color;
    panel(ctx, r, { tone: on ? 'raised' : 'base', accent: on ? color : hov ? 'rgba(201,160,82,0.75)' : undefined, glow: on, corners: false });
    const fs = Math.min(r.h * 0.6, UI.compact ? 40 : 56 * s);
    const fr = { x: r.x + 8 * s, y: r.y + (r.h - fs) / 2, w: fs, h: fs };
    drawFaceFrame(ctx, fr, 1, 1, info.now + i * 700);
    drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now + i * 700, classId: v.style, advPortrait: v.portrait });
    const tx = fr.x + fs + 8 * s;
    const tw = Math.max(24, r.x + r.w - tx - 8 * s);
    txt(ctx, fit(ctx, v.name, Math.max(16, tw - 34 * s), 14 * s, true, true), tx, r.y + r.h / 2 - 13 * s, 14 * s, on ? T.goldHi : T.text, { bold: true, title: true, baseline: 'middle' });
    txt(ctx, `Lv ${v.level}`, r.x + r.w - 8 * s, r.y + r.h / 2 - 13 * s, 12 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle' });
    meter(ctx, tx, r.y + r.h / 2 + 2 * s, tw, 5 * s, v.need > 0 ? v.into / v.need : 1, T.gold);
    const sub = v.away !== undefined && v.away !== null ? v.away : `${FAMILY_NAME[v.style]}${v.pointsLeft > 0 ? ` · 포인트 ${v.pointsLeft}` : ''}`;
    const subCol = v.away !== undefined && v.away !== null ? '#ffd27a' : v.pointsLeft > 0 ? '#9fe08a' : T.textSub;
    txt(ctx, fit(ctx, sub, tw, 10 * s), tx, r.y + r.h / 2 + 13 * s, 10 * s, subCol, { bold: v.pointsLeft > 0 || (v.away ?? null) !== null, baseline: 'middle' });
  });

  // 오른쪽: 고른 모험가
  const a = A.save;
  const style = info.hero.classId;
  const color = CLASSES[style].color;
  panel(ctx, C.detail, { tone: 'base', accent: a !== null ? color : undefined });
  const H = C.head;
  if (a === null || A.sel === null) {
    const lines = [
      '모험가는 직업 없이 무기로 싸우는 캐릭터다. 3명까지 키울 수 있다.',
      '스탯은 모두 8에서 시작하고, 레벨이 오를 때마다 받는 포인트를 「스탯 분배」에서 원하는 스탯에 나눈다 (스탯 하나 최대 25).',
      '들고 있는 무기 계열이 전투 방식을 정한다: 검·방패 · 도끼 · 단검 · 활 · 마법 무기. 전투 중 무기를 바꾸면 방식도 바뀐다.',
      '퍽·스킬은 던전에서 나오는 서적을 읽어서만 연다. 스킬은 같은 계열 무기를 들었을 때 쓴다 (기초 스킬은 어떤 무기로도).',
      '창고·골드·은신처·상인은 모험가 모두가 같이 쓴다. 던전에서 죽으면 들고 간 것을 잃는다 (모험가는 남는다).',
      '왼쪽 빈 칸을 눌러 첫 모험가를 만드세요.',
    ];
    txt(ctx, '모험가', H.x, H.y, (UI.compact ? 18 : 24) * s, T.goldHi, { bold: true, title: true, shadow: true });
    let y = H.y + (UI.compact ? 30 : 40 * s);
    for (const ln of lines) {
      for (const part of wrap(ctx, ln, H.w, 12 * s)) {
        if (y > C.detail.y + C.detail.h - 16) break;
        txt(ctx, part, H.x, y, 12 * s, T.text, {});
        y += 18 * s;
      }
      y += 4 * s;
    }
    return;
  }
  const lvView = A.slots[A.sel] ?? { level: 1, into: 0, need: 100, name: a.name, style, pointsLeft: 0 };
  const ts = (UI.compact ? 18 : 24) * s;
  const tsMax = Math.max(15, Math.floor(H.h * 0.28));
  const tsPx = fontPx(ts, tsMax);
  txt(ctx, a.name, H.x, H.y, ts, T.goldHi, { bold: true, title: true, shadow: true, maxPx: tsMax });
  ctx.font = font(ts, true, true, tsMax);
  const nameW = ctx.measureText(a.name).width;
  txt(ctx, `Lv ${lvView.level}`, H.x + nameW + 10 * s, H.y + tsPx * 0.25, 14 * s, T.goldHi, { bold: true, maxPx: Math.max(12, Math.floor(tsPx * 0.72)) });
  const bw = Math.min(220 * s, H.w * 0.38);
  meter(ctx, H.x + H.w - bw, H.y + tsPx * 0.25, bw, 8 * s, lvView.need > 0 ? lvView.into / lvView.need : 1, T.gold, `xp.adv${A.sel}`);
  const guestCap = info.signedIn === false && lvView.level >= GUEST_MAX_LEVEL;
  txt(ctx, guestCap ? `[잠금] 게스트 상한 Lv ${GUEST_MAX_LEVEL}` : lvView.need > 0 ? `경험치 ${lvView.into} / ${lvView.need}` : '최고 레벨', H.x + H.w, H.y + tsPx * 0.25 + 11 * s, 10 * s, guestCap ? '#ffd27a' : T.textSub, { align: 'right', bold: true, maxPx: 13 });
  const ty = H.y + tsPx + (UI.compact ? 4 : 7 * s);
  const traitMax = Math.max(10, Math.floor((C.chips[0].y - ty) * (UI.compact ? 0.7 : 0.42)));
  const pts = A.pointsLeft;
  const trait = `모험가 · 지금 ${FAMILY_NAME[style]} 전투 방식${pts > 0 ? ` · 스탯 포인트 ${pts} 남음` : ''}`;
  txt(ctx, fit(ctx, trait, C.advFace.x - H.x - 10 * s, 11.5 * s, true, false, traitMax), H.x, ty, 11.5 * s, pts > 0 ? '#9fe08a' : T.text, { bold: true, maxPx: traitMax });
  button(ctx, C.advDel, '내보내기', { s, kind: 'danger', size: 11 });
  button(ctx, C.advFace, '초상화', { s, size: 11.5 });
  button(ctx, C.advAlloc, pts > 0 ? `스탯 분배 (${pts})` : '스탯 분배', { s, kind: pts > 0 ? 'ok' : 'normal', size: 11.5, active: pts > 0 });
  if (pts > 0) badge(ctx, C.advAlloc.x + C.advAlloc.w - 4, C.advAlloc.y + 2, pts);
  // 스탯 칩: 지금 값(장비 반영). 누르면 스탯 분배 창이 열린다
  const st = info.hero.stats;
  STAT_KEYS.forEach((k, i) => {
    const r = C.chips[i];
    const label = `${STAT_NAMES[k].slice(0, UI.compact ? 2 : 3)} ${st[k]}`;
    chip(ctx, r, label, false, { s, bold: true, textColor: st[k] < STAT_BASE ? '#ff8a7a' : st[k] > STAT_BASE ? '#9fe08a' : T.text });
  });
  tabs(ctx, C.tabs, ['퍽', '스킬'], info.view === 'perk' ? 0 : 1, 'class.view', { s });
  if (info.view === 'perk') drawAdvPerkView(ctx, C, a, lvView.level, color, A, false);
  else drawAdvSkillView(ctx, C, a, color, A, false);
  // 스탯 설명
  if (info.statSel !== null) {
    const k = info.statSel;
    const val = st[k] + (A.draft?.[k] ?? 0);
    const lines = statEffects(k, val);
    const bx = H.x;
    const by = C.chips[0].y + C.chips[0].h + 4;
    const bwd = Math.min(H.w, UI.compact ? 460 : 520 * s);
    const headH = fontPx(12.5 * s, 18) + 12 * s;
    const lh = fontPx(11.5 * s, 16) + 6 * s;
    const bh = Math.min(h - by - 8, headH + lines.length * lh + 8 * s);
    panel(ctx, { x: bx, y: by, w: bwd, h: bh }, { tone: 'raised', accent: T.goldHi, glow: true });
    txt(ctx, `${STAT_NAMES[k]} ${val} (기본 ${ADV_BASE_STAT + a.alloc[k]} · 최대 ${ADV_STAT_MAX})`, bx + 10 * s, by + 6 * s, 12.5 * s, T.goldHi, { bold: true, maxPx: 18 });
    lines.forEach((ln, i) => {
      const ly = by + headH + i * lh;
      if (ly + lh <= by + bh + 2) txt(ctx, fit(ctx, `· ${ln}`, bwd - 20 * s, 11.5 * s, true, false, 16), bx + 10 * s, ly, 11.5 * s, T.text, { bold: true, maxPx: 16 });
    });
  }
  void w;
}

/** 목록 칸 하나 (아이콘 · 이름 · 설명 · 오른쪽 위 꼬리표) */
function advListCell(ctx: CanvasRenderingContext2D, r: Rect, s: number, icon: (ic: Rect) => boolean, name: string, desc: string, tag: string, on: boolean, color: string, tagColor: string, shape?: SkillId, note = ''): void {
  rowPlate(ctx, r, { selected: on, accent: on ? color : undefined });
  const fs1 = (UI.compact ? 12 : 13) * s;
  const fs2 = (UI.compact ? 10 : 11) * s;
  const m1 = Math.max(10, Math.floor(r.h * 0.34));
  const m2 = Math.max(9, Math.floor(r.h * 0.28));
  const px1 = fontPx(fs1, m1);
  const px2 = fontPx(fs2, m2);
  const two = r.h >= px1 + px2 + 10;
  const isz = Math.max(18, Math.min(r.h - 8, (UI.compact ? 30 : 40) * s));
  const ic: Rect = { x: r.x + 7 * s, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
  ctx.save();
  ctx.fillStyle = 'rgba(12,10,8,0.85)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 4);
  ctx.fill();
  const drew = icon(ic);
  ctx.restore();
  const textX = drew ? ic.x + ic.w + 8 * s : r.x + 10 * s;
  const rightReserve = 54 * s + (shape !== undefined ? isz : 0);
  txt(ctx, fit(ctx, name, Math.max(30, r.x + r.w - rightReserve - textX), fs1, true, false, m1), textX, two ? r.y + 4 * s : r.y + (r.h - px1) / 2, fs1, on ? T.goldHi : T.text, { bold: true, maxPx: m1 });
  // 스킬은 오른쪽 끝에 닿는 칸 그림을 둔다
  const sz = shape !== undefined ? isz : 0;
  if (shape !== undefined) drawShapeIcon(ctx, shape, { x: r.x + r.w - sz - 6 * s, y: r.y + (r.h - sz) / 2, w: sz, h: sz });
  const right = r.x + r.w - (sz > 0 ? sz + 14 * s : 8 * s);
  if (two) {
    // 설명은 칸에 들어가는 만큼 여러 줄로 (v9.5)
    const dw = Math.max(30, right - 2 * s - textX);
    const lh = px2 + (UI.compact ? 1.5 : 2.5);
    const n = Math.max(1, Math.floor((r.h - px1 - (UI.compact ? 6 : 9 * s)) / lh));
    const all = n > 1 ? wrap(ctx, desc, dw, fs2, false, m2) : [desc];
    const lines = all.length > n ? [...all.slice(0, n - 1), all.slice(n - 1).join(' ')] : all;
    lines.forEach((l, i) => txt(ctx, fit(ctx, l, dw, fs2, false, false, m2), textX, r.y + r.h - (UI.compact ? 3 : 5 * s) - lh * (lines.length - i) + 2, fs2, T.textDim, { maxPx: m2 }));
  }
  if (tag !== '') txt(ctx, tag, right, r.y + 4 * s, 10 * s, tagColor, { align: 'right', bold: true, maxPx: m2 });
  if (note !== '' && two) {
    // 이름 옆: 기세와 쿨타임
    ctx.font = font(fs1, true, false, m1);
    const nx = textX + ctx.measureText(name).width + 9 * s;
    ctx.font = font(10 * s, true, false, m2);
    const room = right - (tag !== '' ? ctx.measureText(tag).width + 8 * s : 0) - nx;
    if (room > 40) txt(ctx, fit(ctx, note, room, fs2, false, false, m2), nx, r.y + 4 * s + (px1 - px2) / 2, fs2, '#e8c98a', { maxPx: m2 });
  }
}

/** 마지막 줄: 서적 읽기 · 쪽 넘기기 */
function drawAdvFooter(ctx: CanvasRenderingContext2D, C: ClassLayout, label: string, count: number, page: number, pages: number): void {
  const s = C.s;
  const rb = C.advFoot[0];
  const rp = C.advFoot[1];
  if (rb !== undefined) button(ctx, rb, `${label} 읽기 (${count}권)`, { s, kind: count > 0 ? 'primary' : 'normal', disabled: count <= 0, size: 12, sub: count > 0 ? '창고의 새 서적을 읽는다' : '창고에 새 서적이 없다' });
  if (rp !== undefined) button(ctx, rp, pages > 1 ? `쪽 ${((page % pages) + pages) % pages + 1} / ${pages}  ▶` : '쪽 1 / 1', { s, disabled: pages <= 1, size: 12 });
}

function drawAdvPerkView(ctx: CanvasRenderingContext2D, C: ClassLayout, a: AdventurerSave, level: number, color: string, A: AdvTabInfo, drafting: boolean): void {
  const s = C.s;
  const slots = perkSlots(level);
  if (!drafting) {
    C.slots.forEach((r, i) => {
      const pid = a.perks[i];
      const def = pid !== undefined ? perkDef(pid) : undefined;
      if (i >= slots) {
        panel(ctx, r, { tone: 'inset' });
        txt(ctx, `잠금 Lv ${PERK_SLOT_LEVELS[i]}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 10.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
        return;
      }
      rowPlate(ctx, r, { selected: def !== undefined, accent: def !== undefined ? color : undefined });
      txt(ctx, fit(ctx, def?.name ?? '빈 퍽 칸', r.w - 10 * s, 11.5 * s, def !== undefined), r.x + r.w / 2, r.y + r.h / 2 + 1, 11.5 * s, def !== undefined ? T.goldHi : T.textFaint, { align: 'center', bold: def !== undefined, baseline: 'middle' });
    });
  }
  const ids = advPageIds(a, 'perk', A.page);
  if (a.perksOpen.length === 0) {
    const r = C.advGrid[0];
    txt(ctx, fit(ctx, '아직 연 퍽이 없다 · 던전에서 퍽 서적을 찾아 읽으면 여기에 열린다', C.head.w, 12 * s), C.head.x, r.y + 8 * s, 12 * s, T.textSub, {});
  }
  ids.forEach((id, i) => {
    const r = C.advGrid[i];
    const p = perkDef(id);
    if (r === undefined || p === undefined) return;
    const on = a.perks.includes(id);
    advListCell(ctx, r, s, (ic) => drawPerkIcon(ctx, id, ic, 4), p.name, p.desc, on ? '장착' : p.classId !== null ? `${FAMILY_NAME[p.classId]} 계열` : `공용 · ${ADV_PERK_GROUP_NAME[p.group ?? 'swap']}`, on, color, on ? T.ok : T.textSub);
  });
  drawAdvFooter(ctx, C, '퍽 서적', A.books.perk, A.page, advPageCount(a, 'perk'));
}

/** 모험가 스킬 칸 2개 + 스크롤북 6칸 (칸 줄을 나눠 쓴다) */
function advSkillSlotRects(C: ClassLayout): { skills: Rect[]; spells: Rect[] } {
  const skills = C.slots.slice(0, 2);
  const x0 = C.slots[2].x;
  const x1 = C.slots[3].x + C.slots[3].w;
  const g = 3;
  const n = SCROLLBOOK_SLOTS;
  const sw = (x1 - x0 - g * (n - 1)) / n;
  const spells = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (sw + g), y: C.slots[2].y, w: sw, h: C.slots[2].h }));
  return { skills, spells };
}

function drawAdvSkillView(ctx: CanvasRenderingContext2D, C: ClassLayout, a: AdventurerSave, color: string, A: AdvTabInfo, drafting: boolean): void {
  const s = C.s;
  if (!drafting) {
    const R = advSkillSlotRects(C);
    R.skills.forEach((r, i) => {
      const sid = a.skills[i];
      rowPlate(ctx, r, { selected: sid !== undefined, accent: sid !== undefined ? color : undefined });
      txt(ctx, fit(ctx, sid !== undefined ? SKILLS[sid].name : `스킬 ${i + 1}`, r.w - 10 * s, 11.5 * s, sid !== undefined), r.x + r.w / 2, r.y + r.h / 2 + 1, 11.5 * s, sid !== undefined ? T.goldHi : T.textFaint, { align: 'center', bold: sid !== undefined, baseline: 'middle' });
    });
    R.spells.forEach((r, i) => {
      const sid = a.spells[i];
      rowPlate(ctx, r, { selected: sid !== undefined, accent: sid !== undefined ? CLASSES.mage.color : undefined });
      if (sid !== undefined) {
        const isz = Math.max(12, Math.min(r.h - 6, r.w - 6));
        const ic: Rect = { x: r.x + (r.w - isz) / 2, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
        if (!drawSkillIcon(ctx, sid, ic, 3)) txt(ctx, SKILLS[sid].name.slice(0, 1), r.x + r.w / 2, r.y + r.h / 2 + 1, 10 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
      } else txt(ctx, `${i + 1}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 9.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
    });
  }
  const ids = advPageIds(a, 'skill', A.page) as SkillId[];
  if (a.skillsOpen.length === 0) {
    const r = C.advGrid[0];
    txt(ctx, fit(ctx, '아직 연 스킬이 없다 · 스킬 서적을 읽으면 열린다 (주문은 오른쪽 스크롤북 칸에 들어간다)', C.head.w, 12 * s), C.head.x, r.y + 8 * s, 12 * s, T.textSub, {});
  }
  ids.forEach((sid, i) => {
    const r = C.advGrid[i];
    if (r === undefined) return;
    const sk = SKILLS[sid];
    const fam = skillFamily(sid);
    const spell = fam === 'mage';
    const slot = spell ? a.spells.indexOf(sid) : a.skills.indexOf(sid);
    const on = slot >= 0;
    const tag = on ? (spell ? `${UI.compact ? '주문' : '스크롤북'} ${slot + 1}` : `스킬 ${slot + 1}`) : fam !== null ? (UI.compact ? FAMILY_NAME[fam].replace(' 무기', '') : FAMILY_NAME[fam]) : '기초';
    advListCell(ctx, r, s, (ic) => drawSkillIcon(ctx, sid, ic, 4), sk.name, sk.desc ?? '', tag, on, color, on ? T.ok : T.textSub, sid, UI.compact ? costText(sid).replaceAll(' · ', '·') : costText(sid));
  });
  drawAdvFooter(ctx, C, '스킬 서적', A.books.skill, A.page, advPageCount(a, 'skill'));
}

function hitAdvTab(C: ClassLayout, view: 'perk' | 'skill', x: number, y: number, adv: AdvHitCtx): ClassHit {
  for (let i = 0; i < C.advList.length; i++) if (inRect(C.advList[i], x, y)) return { kind: 'advPick', slot: i };
  const a = adv.save;
  if (a === null) return { kind: 'none' };
  if (inRect(C.advFace, x, y)) return { kind: 'faceOpen' };
  if (inRect(C.advDel, x, y)) return { kind: 'advDelete' };
  if (inRect(C.advAlloc, x, y)) return { kind: 'allocOpen' };
  for (let i = 0; i < C.chips.length; i++) if (inRect(C.chips[i], x, y)) return { kind: 'stat', key: STAT_KEYS[i] };
  for (let i = 0; i < C.tabs.length; i++) if (inRect(C.tabs[i], x, y)) return { kind: 'view', view: i === 0 ? 'perk' : 'skill' };
  if (view === 'perk') {
    for (let i = 0; i < C.slots.length; i++) if (inRect(C.slots[i], x, y)) return { kind: 'slot', index: i };
  } else {
    const R = advSkillSlotRects(C);
    for (let i = 0; i < R.skills.length; i++) if (inRect(R.skills[i], x, y)) return { kind: 'skillSlot', index: i };
    for (let i = 0; i < R.spells.length; i++) if (inRect(R.spells[i], x, y)) return { kind: 'spellSlot', index: i };
  }
  const rb = C.advFoot[0];
  const rp = C.advFoot[1];
  if (rb !== undefined && inRect(rb, x, y)) return { kind: 'readBooks', book: view };
  if (rp !== undefined && inRect(rp, x, y)) return { kind: 'page' };
  const ids = advPageIds(a, view, adv.page);
  for (let i = 0; i < ids.length; i++) {
    const r = C.advGrid[i];
    if (r !== undefined && inRect(r, x, y)) return view === 'perk' ? { kind: 'perk', id: ids[i] } : { kind: 'skill', id: ids[i] as SkillId };
  }
  return { kind: 'none' };
}

// ---- 상인 탭 (상인 5명 + 장신구 제작 NPC 보석 세공사 오린 · 매대 나열식) -------------------

export type MerchantTabId = MerchantId | 'jeweler';

const MERCHANT_TAB_IDS: readonly MerchantTabId[] = [...MERCHANT_IDS, 'jeweler'];

export interface MerchUi {
  /** false: 상인·동료를 종류별로 늘어놓은 목록 · true: 한 명을 연 화면 (v1.1.1) */
  open: boolean;
  /** 연 동료 (상인이면 null) */
  companion: CompanionId | null;
  merchant: MerchantTabId;
  mode: 'buy' | 'sell' | 'service';
  page: number;
  /** 일반 상인: 'c:potion' 또는 'i:<id>' · 보석 세공사: 레시피 baseId */
  sel: string | null;
}

export function createMerchUi(): MerchUi {
  return { open: false, companion: null, merchant: 'potion', mode: 'buy', page: 0, sel: null };
}

/** 상인 탭 아래 광고 버튼 칸을 둘로 나눈다: 새로 들여오기 · 일일 보상 */
function splitExtra(r: Rect): [Rect, Rect] {
  const gap = 6;
  const w = (r.w - gap) / 2;
  return [{ x: r.x, y: r.y, w, h: r.h }, { x: r.x + w + gap, y: r.y, w, h: r.h }];
}

export interface MerchInfo {
  gold: number;
  merchants: MerchantsState;
  /** 오늘 남은 '광고 보고 새로 들여오기' 횟수 */
  restockAds: number;
  /** 오늘 남은 일일 보상(광고) 횟수 */
  dailyLeft: number;
  /** 은신처 보물 감정대 상인 판매가 보너스 +% */
  sellBonusPct?: number;
  /** 암시장 중개인 마르코 우호도 보물(잡템) 판매가 추가 보너스 +% */
  valuableBonusPct?: number;
  /** 로비 보유 재료 수량 (창고 + 가방 합산) */
  mats: Record<string, number>;
  /** 로비 보유 아이템 전체 (창고 + 가방 합산, 의뢰 진행도 표기용) */
  lobbyItems?: readonly Item[];
  /** 상인별 전용 「서비스」(재감정·보험·축복·암시장 상자) 상태 및 UI */
  workshop: WorkshopInfo;
  workshopUi: WorkshopUi;
  /** 동료별 알림 수 (파견에서 돌아온 모험가 등) */
  companionBadges?: Partial<Record<CompanionId, number>>;
}

interface MerchLayout {
  s: number;
  cards: Rect[];
  /** 목록으로 돌아가기 · 연 상인 카드 (왼쪽 칸) */
  back: Rect;
  focus: Rect;
  modeBuy: Rect;
  modeSell: Rect;
  modeService: Rect;
  serviceBanner: Rect;
  serviceArea: Rect;
  list: Rect;
  rowH: number;
  rowsPerPage: number;
  prev: Rect;
  next: Rect;
  detail: Rect;
  action: Rect;
  extra: Rect;
  quest: Rect;
  questBtn: Rect;
}

/** 왼쪽 NPC 6명(상인 5 + 보석 세공사) · 가운데 매대(사기/팔기) · 오른쪽 의뢰, 또는 서비스 탭 시 확장 서비스 패널 */
function merchLayout(w: number, h: number): MerchLayout {
  const L = lobbyLayout(w, h);
  const compact = UI.compact;
  const s = compact ? 1 : L.s;
  const { ox, sw: stageW } = stageBounds(w, s, 1380);
  const pad = compact ? 8 : 14 * s;
  const top = L.top + (compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const cardsW = compact ? Math.max(152, Math.min(198, stageW * 0.22)) : 264 * s;
  const questW = compact ? Math.max(204, Math.min(286, stageW * 0.31)) : 326 * s;
  const npcCount = MERCHANT_TAB_IDS.length;
  const gap = compact ? 4 : 6 * s;
  const ch = compact ? (availH - gap * (npcCount - 1)) / npcCount : Math.min(94 * s, (availH - gap * (npcCount - 1)) / npcCount);
  const cards = MERCHANT_TAB_IDS.map((_, i) => ({ x: ox + pad, y: top + i * (ch + gap), w: cardsW, h: ch }));
  const backH = compact ? MIN_TOUCH - 4 : 38 * s;
  const back = { x: ox + pad, y: top, w: cardsW, h: backH };
  const focus = { x: ox + pad, y: top + backH + gap * 2, w: cardsW, h: Math.min(availH - backH - gap * 2, compact ? 150 : 230 * s) };
  const mx = ox + pad + cardsW + pad;
  const mw = ox + stageW - mx - pad - questW - pad;
  const bh = compact ? MIN_TOUCH : 36 * s;
  const nav = compact ? 40 : 44 * s;
  const tabGap = compact ? 4 : 6;
  const maxTw = Math.floor((mw - nav * 2 - 48 * s - tabGap * 2) / 3);
  const tw = Math.max(compact ? 58 : 74 * s, Math.min(compact ? 78 : 98 * s, maxTw));
  const svcTw = Math.max(compact ? 80 : 96 * s, Math.min(compact ? 98 : 120 * s, tw + (compact ? 18 : 20 * s)));
  const modeBuy = { x: mx, y: top, w: tw, h: bh };
  const modeSell = { x: mx + tw + tabGap, y: top, w: tw, h: bh };
  const modeService = { x: modeSell.x + tw + tabGap, y: top, w: svcTw, h: bh };
  const fullW = ox + stageW - mx - pad;
  const bannerX = modeService.x + modeService.w + (compact ? 8 : 12 * s);
  const serviceBanner = { x: bannerX, y: top, w: Math.max(60, mx + fullW - bannerX), h: bh };
  const serviceArea = { x: mx, y: top + bh + 8, w: fullW, h: h - pad - (top + bh + 8) };
  const prev = { x: mx + mw - nav * 2 - 6, y: top, w: nav, h: bh };
  const next = { x: mx + mw - nav, y: top, w: nav, h: bh };
  const dh = compact ? 112 : 156 * s;
  const detail = { x: mx, y: h - pad - dh, w: mw, h: dh };
  const abh = compact ? MIN_TOUCH : 38 * s;
  const action = { x: detail.x + detail.w - 10 - (compact ? 132 : 170 * s), y: detail.y + detail.h - 10 - abh, w: compact ? 132 : 170 * s, h: abh };
  const extra = { x: detail.x + 10, y: action.y, w: compact ? 128 : 150 * s, h: abh };
  const list = { x: mx, y: top + bh + 8, w: mw, h: detail.y - 8 - (top + bh + 8) };
  const rowH = compact ? 46 : 42 * s;
  const quest = { x: ox + stageW - pad - questW, y: top, w: questW, h: availH };
  const questBtn = { x: quest.x + 10, y: quest.y + quest.h - 10 - abh, w: quest.w - 20, h: abh };
  return { s, cards, back, focus, modeBuy, modeSell, modeService, serviceBanner, serviceArea, list, rowH, rowsPerPage: Math.max(1, Math.floor((list.h - 8) / rowH)), prev, next, detail, action, extra, quest, questBtn };
}

function serviceInnerRect(area: Rect, s: number): Rect {
  const pad = UI.compact ? 8 : Math.round(12 * s);
  return { x: area.x + pad, y: area.y + pad, w: Math.max(120, area.w - pad * 2), h: Math.max(120, area.h - pad * 2) };
}

function rowRectM(M: MerchLayout, i: number): Rect {
  return { x: M.list.x + 5, y: M.list.y + 5 + i * M.rowH, w: M.list.w - 10, h: M.rowH - 5 };
}

interface Row {
  key: string;
  title: string;
  color: string;
  price: number;
  item: Item | null;
  /** 소모품 줄일 때 소모품 id */
  consumable: string | null;
}

function stashItems(state: GameState): Item[] {
  return accessibleContainer(state)?.items ?? [];
}

function questInventory(state: GameState, info: MerchInfo): readonly Item[] {
  return info.lobbyItems ?? stashItems(state);
}

/** 판매가 계산 (보물 감정대 + 암시장 중개인 마르코 보물 추가 보너스) */
function sellPriceOf(it: Item, info: MerchInfo): number {
  const baseBonus = info.sellBonusPct ?? 0;
  const valBonus = itemBase(it).slot === 'valuable' ? (info.valuableBonusPct ?? 0) : 0;
  const totalBonus = baseBonus + valBonus;
  return totalBonus > 0 ? Math.floor((itemValue(it) * (100 + totalBonus)) / 100) : itemValue(it);
}

/** 지금 목록에 보여 줄 줄들 (일반 상인 5명 전용) */
function rowsFor(state: GameState, ui: MerchUi, info: MerchInfo): Row[] {
  if (ui.merchant === 'jeweler') return [];
  const id = ui.merchant;
  const st = info.merchants[id];
  if (ui.mode === 'sell') {
    return stashItems(state).map((it) => ({
      key: `i:${it.id}`,
      title: itemTitle(it),
      color: RARITY_COLOR[it.rarity],
      price: sellPriceOf(it, info),
      item: it,
      consumable: null,
    }));
  }
  const rows: Row[] = MERCHANTS[id].consumables.map((c) => ({
    key: `c:${c.id}`,
    title: `${ITEM_BASES[c.id].name} (늘 있음)`,
    color: T.text,
    price: consumablePrice(id, c.price, st.affinity),
    item: null,
    consumable: c.id,
  }));
  for (const it of st.stock) rows.push({ key: `i:${it.id}`, title: itemTitle(it), color: RARITY_COLOR[it.rarity], price: buyPrice(it), item: it, consumable: null });
  return rows;
}

/** 고른 줄 (없으면 null) */
export function selectedRow(state: GameState, ui: MerchUi, info: MerchInfo): Row | null {
  return rowsFor(state, ui, info).find((r) => r.key === ui.sel) ?? null;
}

/** 보석 세공사 오린: 매대 나열식 목록에서 현재 고른 장신구 제작 레시피 */
export function selectedRecipe(ui: MerchUi): JewelRecipe | null {
  if (ui.merchant !== 'jeweler') return null;
  if (ui.sel !== null) {
    const hit = JEWEL_RECIPES.find((r) => r.baseId === ui.sel);
    if (hit !== undefined) return hit;
  }
  return JEWEL_RECIPES[0] ?? null;
}

function ownedStatus(state: GameState, info: MerchInfo, baseId: string): 'worn' | 'owned' | null {
  if ((['ring1', 'ring2', 'neck'] as const).some((sl) => state.equipment[sl]?.baseId === baseId)) return 'worn';
  if (questInventory(state, info).some((it) => it.baseId === baseId) || state.pocket.some((e) => e.item.baseId === baseId)) return 'owned';
  return null;
}

function matShortName(id: string): string {
  return ITEM_BASES[id]?.short ?? ITEM_BASES[id]?.name ?? id;
}

export function drawMerchantTab(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, ui: MerchUi, info: MerchInfo, fx: InvUi, now: number): void {
  if (!ui.open) return drawMerchantGallery(ctx, w, h, state, info, now);
  const M = merchLayout(w, h);
  const s = M.s;
  const qItems = questInventory(state, info);
  button(ctx, M.back, '← 상인 목록', { s, size: UI.compact ? 12 : 13 });

  // 연 동료: 왼쪽 카드만 그리고 오른쪽 내용은 render/companions.ts (main에서)
  if (ui.companion !== null) {
    const r = M.focus;
    const d = COMPANIONS[ui.companion];
    panel(ctx, r, { tone: 'raised', accent: T.goldHi, glow: true, corners: true });
    const fs = Math.min(r.w - 16, r.h * 0.58);
    const fr = { x: r.x + (r.w - fs) / 2, y: r.y + 8 * s, w: fs, h: fs };
    drawFaceFrame(ctx, fr, 1, 1, now);
    drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now, classId: d.cls, npcKey: COMPANION_ART[ui.companion] });
    txt(ctx, fit(ctx, d.name, r.w - 12, 15 * s, true, true), r.x + r.w / 2, fr.y + fs + 8 * s, 15 * s, T.goldHi, { align: 'center', bold: true, title: true });
    txt(ctx, fit(ctx, d.title, r.w - 12, 11 * s), r.x + r.w / 2, fr.y + fs + 28 * s, 11 * s, T.textSub, { align: 'center' });
    return;
  }

  // 왼쪽: 연 상인 한 명 (목록은 「← 상인 목록」)
  MERCHANT_TAB_IDS.forEach((tabId) => {
    if (ui.merchant !== tabId) return;
    const r = M.focus;
    hot(r);
    const padIn = UI.compact ? 4 : 6 * s;
    const fs = Math.max(30, Math.min(r.w * 0.34, r.h - padIn * 2));
    const tx = r.x + padIn + fs + (UI.compact ? 6 : 8 * s);
    const tw = Math.max(40, r.x + r.w - padIn - tx);
    const nmMax = Math.max(10, Math.floor(r.h * 0.24));
    const subMax = Math.max(8.5, Math.floor(r.h * 0.18));

    if (tabId === 'jeweler') {
      const accent = '#d98cff';
      const craftReady = JEWEL_RECIPES.filter((rec) => canCraftRecipe(rec, info.gold, info.mats)).length;
      panel(ctx, r, { tone: 'raised', accent: accent, glow: true, corners: true });
      drawJewelerFace(ctx, { x: r.x + padIn, y: r.y + (r.h - fs) / 2, w: fs, h: fs }, now);
      txt(ctx, fit(ctx, '보석 세공사 오린', tw, 12.5 * s, true, true, nmMax), tx, r.y + padIn, 12.5 * s, accent, { bold: true, title: true, maxPx: nmMax });
      const titleY = r.y + padIn + fontPx(12.5 * s, nmMax) + 2 * s;
      txt(ctx, fit(ctx, '세트 장신구 제작', tw, 10.5 * s, false, false, subMax), tx, titleY, 10.5 * s, T.textDim, { maxPx: subMax });
      const statusY = r.y + r.h - padIn - fontPx(10 * s, subMax);
      if (statusY > titleY + fontPx(10.5 * s, subMax) - 2) {
        txt(
          ctx,
          fit(ctx, craftReady > 0 ? `제작 가능 ${craftReady}종` : '4대 세트 12종 매대', tw, 10 * s, true, false, subMax),
          tx,
          statusY,
          10 * s,
          craftReady > 0 ? T.ok : T.goldHi,
          { bold: true, maxPx: subMax },
        );
      }
      return;
    }

    const def = MERCHANTS[tabId];
    const st = info.merchants[tabId];
    panel(ctx, r, { tone: 'raised', accent: def.color, glow: true, corners: true });
    const q = currentQuest(tabId, st);
    const ready = q !== null && questDone(st, q, qItems);
    drawNpcFace(ctx, { x: r.x + padIn, y: r.y + (r.h - fs) / 2, w: fs, h: fs }, tabId, now);
    const svcMeta = merchantServiceOf(tabId);
    let badgeReserve = 0;
    if (svcMeta !== null) {
      let tagText = svcMeta.shortTag;
      let tagColor = svcMeta.accent;
      if (tabId === 'armor') {
        let insCnt = 0;
        for (const [sl, it] of Object.entries(info.workshop.equipment) as [keyof typeof info.workshop.equipment, Item | null][]) {
          if (isSlotInsured(info.workshop.sinks, info.workshop.insureKey, sl, it)) insCnt++;
        }
        if (insCnt > 0) {
          tagText = `보험 ${insCnt}`;
          tagColor = '#72f0a8';
        }
      } else if (tabId === 'arcane' && info.workshop.sinks.activeBlessing !== null) {
        tagText = '축복 적용';
        tagColor = '#72f0a8';
      }
      const bFs = (UI.compact ? 8.5 : 9.5) * s;
      const bMax = Math.max(8, Math.floor(r.h * 0.17));
      ctx.font = font(bFs, true, false, bMax);
      const bw = Math.min(tw * 0.48, Math.ceil(ctx.measureText(tagText).width) + 8 * s);
      const bh = fontPx(bFs, bMax) + 4 * s;
      const bx = r.x + r.w - padIn - bw;
      const by = r.y + padIn;
      ctx.save();
      ctx.fillStyle = 'rgba(12,10,8,0.82)';
      roundRect(ctx, bx, by, bw, bh, 4);
      ctx.fill();
      ctx.strokeStyle = tagColor;
      ctx.lineWidth = 1;
      ctx.stroke();
      txt(ctx, fit(ctx, tagText, bw - 4, bFs, true, false, bMax), bx + bw / 2, by + bh / 2 + 0.5, bFs, tagColor, { align: 'center', bold: true, baseline: 'middle', maxPx: bMax });
      ctx.restore();
      badgeReserve = bw + 4 * s;
    }
    txt(ctx, fit(ctx, def.name, Math.max(32, tw - badgeReserve), 12.5 * s, true, true, nmMax), tx, r.y + padIn, 12.5 * s, def.color, { bold: true, title: true, maxPx: nmMax });
    const titleY = r.y + padIn + fontPx(12.5 * s, nmMax) + 2 * s;
    txt(ctx, fit(ctx, ready ? '! 의뢰 완료' : def.title, tw, 10.5 * s, ready, false, subMax), tx, titleY, 10.5 * s, ready ? T.ok : T.textDim, { bold: ready, maxPx: subMax });
    const lv = affinityLevel(st.affinity);
    const nx = nextLevelAt(st.affinity);
    const barY = r.y + r.h - padIn - 4 * s;
    const affY = barY - fontPx(10 * s, subMax) - 2 * s;
    if (affY >= titleY + fontPx(10.5 * s, subMax) - 1) {
      const affStr = `우호도 Lv${lv}${nx === null ? ' (최고)' : ` · ${st.affinity}/${nx}`}`;
      txt(ctx, fit(ctx, affStr, tw, 10 * s, true, false, subMax), tx, affY, 10 * s, T.goldHi, { bold: true, maxPx: subMax });
    }
    meter(ctx, tx, barY, tw, 4 * s, nx === null ? 1 : st.affinity / nx, def.color, `merch.aff.${tabId}`);
  });

  if (ui.merchant === 'jeweler') {
    drawJewelerCenter(ctx, M, state, ui, info, now);
    drawJewelerRight(ctx, M, state, ui, info, now);
    drawFx(ctx, w, h, fx, now, s);
    return;
  }

  // 일반 상인 5명: 사기 / 팔기 (+ 브론·하넬·셀렌·마르코 전용 「서비스」 탭)
  const svc = merchantServiceOf(ui.merchant);
  if (svc !== null) {
    const svcLocked = info.workshop.signedIn === false && svc.tab !== 'crate';
    const svcLab = svcLocked ? '잠금' : svc.tabLabel;
    const activeIdx = ui.mode === 'service' ? 2 : ui.mode === 'sell' ? 1 : 0;
    tabs(ctx, [M.modeBuy, M.modeSell, M.modeService], ['사기', '팔기', svcLab], activeIdx, 'merch.mode', { s });
    if (ui.mode === 'service') {
      panel(ctx, M.serviceBanner, { tone: 'raised', accent: svc.accent, corners: false, s });
      txt(
        ctx,
        fit(ctx, svc.title, M.serviceBanner.w - 16 * s, (UI.compact ? 11.5 : 13) * s, true, true, 16),
        M.serviceBanner.x + 10 * s,
        M.serviceBanner.y + M.serviceBanner.h / 2 + 0.5,
        (UI.compact ? 11.5 : 13) * s,
        svc.accent,
        { bold: true, title: true, baseline: 'middle', maxPx: 16 },
      );
      panel(ctx, M.serviceArea, { tone: 'raised', accent: svc.accent, s });
      drawMerchantService(ctx, serviceInnerRect(M.serviceArea, s), s, svc.tab, info.workshopUi, info.workshop);
      drawFx(ctx, w, h, fx, now, s);
      return;
    }
  } else {
    tabs(ctx, [M.modeBuy, M.modeSell], ['사기', '팔기'], ui.mode === 'sell' ? 1 : 0, 'merch.mode', { s });
  }
  const rows = rowsFor(state, ui, info);
  const pages = Math.max(1, Math.ceil(rows.length / M.rowsPerPage));
  const page = Math.min(ui.page, pages - 1);
  if (pages > 1) {
    button(ctx, M.prev, '◀', { s, disabled: page === 0 });
    button(ctx, M.next, '▶', { s, disabled: page >= pages - 1 });
    txt(ctx, `${page + 1} / ${pages}`, M.prev.x - 10, M.prev.y + M.prev.h / 2, 12 * s, T.textSub, { align: 'right', baseline: 'middle' });
  }
  panel(ctx, M.list, { tone: 'inset' });
  rows.slice(page * M.rowsPerPage, (page + 1) * M.rowsPerPage).forEach((row, i) => {
    const r = rowRectM(M, i);
    const sel = ui.sel === row.key;
    rowPlate(ctx, r, { selected: sel, accent: row.color });
    if (row.item !== null) drawRarityFx(ctx, r, row.item.rarity, now);
    const rowMax = Math.max(10, Math.floor(r.h - 10));
    const bid = row.item !== null ? row.item.baseId : row.consumable;
    let titleX = r.x + 14;
    if (bid !== null) {
      const isz = Math.max(18, Math.min(r.h - 6, 26 * s));
      const ic: Rect = { x: r.x + 8, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
      ctx.fill();
      if (drawItemIcon(ctx, ic, bid, false, 1.5, row.item?.artifactId)) {
        ctx.strokeStyle = row.color;
        ctx.lineWidth = 1;
        roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 3);
        ctx.stroke();
        titleX = ic.x + ic.w + 8;
      }
    }
    txt(ctx, fit(ctx, row.title, Math.max(40, r.x + r.w - 96 - titleX), 12 * s, true, false, rowMax), titleX, r.y + r.h / 2 + 1, 12 * s, row.color, { bold: true, baseline: 'middle', maxPx: rowMax });
    const short = ui.mode === 'buy' && row.price > info.gold;
    txt(ctx, `${row.price}`, r.x + r.w - 12, r.y + r.h / 2 + 1, 13 * s, short ? '#ff8a7a' : T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: rowMax });
    ctx.font = font(13 * s, true, false, rowMax);
    coin(ctx, r.x + r.w - 12 - ctx.measureText(`${row.price}`).width - 10, r.y + r.h / 2, 5 * s);
  });
  if (rows.length === 0) {
    const empty = ui.mode === 'sell' ? '창고가 비어 있다' : '오늘은 들여놓은 물건이 없다';
    txt(ctx, empty, M.list.x + M.list.w / 2, M.list.y + 24, 12 * s, T.textFaint, { align: 'center' });
  }

  // 상세 + 사기/팔기 버튼
  panel(ctx, M.detail, {});
  const row = selectedRow(state, ui, info);
  const dx = M.detail.x + 12;
  const maxW = M.detail.w - 24;
  if (row === null) {
    const bonusNote = (info.valuableBonusPct ?? 0) > 0 ? ` · 보물 판매 +${info.valuableBonusPct}% 적용` : '';
    txt(ctx, ui.mode === 'buy' ? '물건을 골라 구매 · 산 물건은 창고로 들어간다' : `팔 물건을 고르세요 · 가치만큼 골드를 받는다${bonusNote}`, dx, M.detail.y + 12, 12 * s, T.textDim);
  } else {
    const bid = row.item !== null ? row.item.baseId : row.consumable;
    let tx = dx;
    let tw = maxW;
    const bodyH = Math.max(44, M.action.y - 6 * s - (M.detail.y + 8));
    if (bid !== null && bodyH >= 44) {
      const isz = Math.min(84 * s, bodyH);
      const ic: Rect = { x: dx, y: M.detail.y + 8, w: isz, h: bodyH };
      ctx.save();
      const bg = ctx.createRadialGradient(ic.x + ic.w / 2, ic.y + ic.h / 2, 3, ic.x + ic.w / 2, ic.y + ic.h / 2, Math.max(ic.w, ic.h) * 0.72);
      bg.addColorStop(0, `${row.color}2e`);
      bg.addColorStop(1, 'rgba(14,11,8,0.92)');
      ctx.fillStyle = bg;
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 5);
      ctx.fill();
      if (row.item !== null) drawRarityFx(ctx, ic, row.item.rarity, now);
      drawItemIcon(ctx, ic, bid, false, 4, row.item?.artifactId);
      ctx.strokeStyle = row.color;
      ctx.lineWidth = 1.4;
      roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 5);
      ctx.stroke();
      ctx.restore();
      tx = ic.x + ic.w + 10;
      tw = Math.max(60, M.detail.x + M.detail.w - 12 - tx);
    }
    const dMax = 17;
    txt(ctx, fit(ctx, row.title, tw, 14 * s, true, false, dMax), tx, M.detail.y + 8, 14 * s, row.color, { bold: true, maxPx: dMax });
    const dTop = M.detail.y + 8 + fontPx(14 * s, dMax) + 4 * s;
    const lines = row.item !== null ? itemLines(row.item) : [ITEM_BASES[row.consumable ?? 'potion'].desc, '창고로 들어간다'];
    drawLineBlock(ctx, lines, { x: tx, y: dTop, w: tw, h: M.action.y - 4 * s - dTop }, 11 * s, { first: T.textSub, rest: T.text, star: T.goldHi, boldFirst: true, boldRest: true });
  }
  if (ui.mode === 'buy') {
    const can = row !== null && row.price <= info.gold;
    button(ctx, M.action, row === null ? '구매' : `구매 · ${row.price}골드`, { s, kind: can ? 'primary' : 'normal', disabled: row === null });
    const [ra, da] = splitExtra(M.extra);
    button(ctx, ra, `▶ 새로 들여오기 ${info.restockAds}/3`, { s, kind: 'ok', size: 11, disabled: info.restockAds <= 0 });
    button(ctx, da, `▶ 일일 보상 ${info.dailyLeft}/3`, { s, kind: 'ok', size: 11, disabled: info.dailyLeft <= 0 });
  } else {
    button(ctx, M.action, row === null ? '팔기' : `${row.price}골드에 팔기`, { s, kind: row !== null ? 'primary' : 'normal', disabled: row === null });
    button(ctx, M.extra, '보물 전부 팔기', { s });
  }

  drawQuestPanel(ctx, M, state, ui, info, now);
  drawFx(ctx, w, h, fx, now, s);
}

/** 보석 세공사 오린 가운데: 토글 버튼 없이 4대 세트 12종을 매대 나열식으로 진열 */
function drawJewelerCenter(ctx: CanvasRenderingContext2D, M: MerchLayout, state: GameState, ui: MerchUi, info: MerchInfo, now: number): void {
  const s = M.s;
  const pages = Math.max(1, Math.ceil(JEWEL_RECIPES.length / M.rowsPerPage));
  const page = Math.min(ui.page, pages - 1);
  const headW = Math.max(80, M.prev.x - M.modeBuy.x - 16 * s);
  panel(ctx, { x: M.modeBuy.x, y: M.modeBuy.y, w: headW, h: M.modeBuy.h }, { tone: 'raised', accent: 'rgba(217,140,255,0.6)' });
  txt(
    ctx,
    fit(ctx, `특수 장신구 제작 매대 (${JEWEL_RECIPES.length}종 · 4대 세트)`, headW - 18 * s, 12.5 * s, true, true, 15),
    M.modeBuy.x + 10 * s,
    M.modeBuy.y + M.modeBuy.h / 2,
    12.5 * s,
    '#e8b8ff',
    { bold: true, title: true, baseline: 'middle', maxPx: 15 },
  );
  if (pages > 1) {
    button(ctx, M.prev, '◀', { s, disabled: page === 0 });
    button(ctx, M.next, '▶', { s, disabled: page >= pages - 1 });
    txt(ctx, `${page + 1}/${pages}`, M.prev.x - 8, M.prev.y + M.prev.h / 2, 11.5 * s, T.textSub, { align: 'right', baseline: 'middle' });
  }

  panel(ctx, M.list, { tone: 'inset' });
  const selRec = selectedRecipe(ui);
  JEWEL_RECIPES.slice(page * M.rowsPerPage, (page + 1) * M.rowsPerPage).forEach((rec, i) => {
    const r = rowRectM(M, i);
    const base = ITEM_BASES[rec.baseId];
    const setDef = JEWEL_SETS[rec.setId];
    const rarCol = RARITY_COLOR[rec.rarity];
    const can = canCraftRecipe(rec, info.gold, info.mats);
    const sel = selRec?.baseId === rec.baseId;
    const own = ownedStatus(state, info, rec.baseId);
    rowPlate(ctx, r, { selected: sel, accent: sel ? setDef.color : rarCol });
    drawRarityFx(ctx, r, rec.rarity, now);
    const rowMax = Math.max(10, Math.floor(r.h * 0.38));
    // 특수 장신구 아이콘 썸네일 + 세트 컬러 배지
    const isz = Math.max(18, Math.min(r.h - 6, 24 * s));
    const ic: Rect = { x: r.x + 7, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    let tagX = r.x + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
    ctx.fill();
    if (drawItemIcon(ctx, ic, rec.baseId, false, 1.5)) {
      ctx.strokeStyle = rarCol;
      ctx.lineWidth = 1;
      roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 3);
      ctx.stroke();
      tagX = ic.x + ic.w + 6;
    }
    const tagTxt = setDef.short;
    ctx.font = font(10 * s, true, false, rowMax);
    const tagW = Math.min(82 * s, ctx.measureText(tagTxt).width + 12 * s);
    const tagR: Rect = { x: tagX, y: r.y + (r.h - 20 * s) / 2, w: tagW, h: 20 * s };
    ctx.fillStyle = 'rgba(14,10,18,0.85)';
    roundRect(ctx, tagR.x, tagR.y, tagR.w, tagR.h, 3);
    ctx.fill();
    ctx.strokeStyle = setDef.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    txt(ctx, fit(ctx, tagTxt, tagR.w - 6, 10 * s, true, false, rowMax), tagR.x + tagR.w / 2, tagR.y + tagR.h / 2 + 0.5, 10 * s, setDef.color, { align: 'center', baseline: 'middle', bold: true, maxPx: rowMax });

    const nameX = tagR.x + tagR.w + 8;
    const rightReserve = (UI.compact ? 114 : 138) * s;
    const ownTag = own === 'worn' ? ' · 착용' : own === 'owned' ? ' · 보유' : '';
    const title = `[${RARITY_LABEL[rec.rarity]}] ${base.name} (${rec.slotLabel}${ownTag})`;
    txt(ctx, fit(ctx, title, Math.max(40, r.x + r.w - rightReserve - nameX), 12 * s, true, false, rowMax), nameX, r.y + r.h / 2 + 1, 12 * s, rarCol, { bold: true, baseline: 'middle', maxPx: rowMax });

    const statusStr = can ? '제작 가능' : `${rec.gold}G`;
    txt(ctx, statusStr, r.x + r.w - 10, r.y + r.h / 2 + 1, 11.5 * s, can ? T.ok : info.gold < rec.gold ? '#ff8a7a' : T.textDim, { align: 'right', bold: true, baseline: 'middle', maxPx: rowMax });
  });

  // 하단 상세 + 제작 버튼
  panel(ctx, M.detail, { accent: selRec !== null ? JEWEL_SETS[selRec.setId].color : undefined });
  const dx = M.detail.x + 12;
  if (selRec === null) {
    txt(ctx, '매대에서 제작할 세트 장신구를 고르세요', dx, M.detail.y + 12, 12 * s, T.textDim);
    button(ctx, M.action, '제작하기', { s, disabled: true });
    return;
  }
  const base = ITEM_BASES[selRec.baseId];
  const setDef = JEWEL_SETS[selRec.setId];
  const wornCnt = equippedSetCount(state.equipment, selRec.setId);
  const can = canCraftRecipe(selRec, info.gold, info.mats);
  const jBodyH = Math.max(44, M.action.y - 6 * s - (M.detail.y + 8));
  const jIsz = Math.min(76 * s, jBodyH);
  const jIc: Rect = { x: dx, y: M.detail.y + 8, w: jIsz, h: jBodyH };
  const jRarCol = RARITY_COLOR[selRec.rarity];
  ctx.save();
  const jBg = ctx.createRadialGradient(jIc.x + jIc.w / 2, jIc.y + jIc.h / 2, 3, jIc.x + jIc.w / 2, jIc.y + jIc.h / 2, Math.max(jIc.w, jIc.h) * 0.72);
  jBg.addColorStop(0, `${jRarCol}2e`);
  jBg.addColorStop(1, 'rgba(14,11,8,0.92)');
  ctx.fillStyle = jBg;
  roundRect(ctx, jIc.x, jIc.y, jIc.w, jIc.h, 5);
  ctx.fill();
  drawRarityFx(ctx, jIc, selRec.rarity, now);
  drawItemIcon(ctx, jIc, selRec.baseId, false, 4);
  ctx.strokeStyle = jRarCol;
  ctx.lineWidth = 1.4;
  roundRect(ctx, jIc.x + 0.5, jIc.y + 0.5, jIc.w - 1, jIc.h - 1, 5);
  ctx.stroke();
  ctx.restore();
  const jx = jIc.x + jIc.w + 10;
  const jMaxW = Math.max(60, M.detail.x + M.detail.w - 12 - jx);

  const dMax = 16;
  txt(
    ctx,
    fit(ctx, `[${RARITY_LABEL[selRec.rarity]}] ${base.name} · ${setDef.name} 세트 (${wornCnt}/3 착용)`, jMaxW, 13.5 * s, true, false, dMax),
    jx,
    M.detail.y + 8,
    13.5 * s,
    jRarCol,
    { bold: true, maxPx: dMax },
  );
  let y = M.detail.y + 8 + fontPx(13.5 * s, dMax) + 5 * s;
  const fs = (UI.compact ? 10.5 : 11.5) * s;
  const fMax = 13;
  const lh = fontPx(fs, fMax) + 4 * s;
  txt(ctx, fit(ctx, `◆ 3세트 (${setDef.effectName}): ${setDef.effectDesc}`, jMaxW, fs, true, false, fMax), jx, y, fs, setDef.color, { bold: true, maxPx: fMax });
  y += lh;

  // 필요 골드 + 재료 (충족 시 금빛, 부족 시 붉은빛)
  const parts: { t: string; ok: boolean }[] = [{ t: `${selRec.gold}G`, ok: info.gold >= selRec.gold }];
  for (const [m, need] of Object.entries(selRec.mats)) {
    const have = info.mats[m] ?? 0;
    parts.push({ t: `${matShortName(m)} ${have}/${need}`, ok: have >= (need ?? 0) });
  }
  let cx = jx;
  let cy = y;
  ctx.font = font(fs, true, false, fMax);
  for (const p of parts) {
    const str = `${p.t}   `;
    const tw = ctx.measureText(str).width;
    if (cx > jx && cx + tw > jx + jMaxW) {
      cx = jx;
      cy += lh;
    }
    if (cy + fontPx(fs, fMax) > M.action.y - 3) break;
    txt(ctx, str, cx, cy, fs, p.ok ? T.goldHi : '#ff9a9a', { bold: true, maxPx: fMax });
    ctx.font = font(fs, true, false, fMax);
    cx += tw;
  }

  txt(ctx, fit(ctx, `재료 출처: ${setDef.sourceHint}`, Math.max(60, M.action.x - dx - 10), 10.5 * s, false, false, 12), dx, M.action.y + M.action.h / 2, 10.5 * s, T.textDim, { baseline: 'middle', maxPx: 12 });
  button(ctx, M.action, can ? `제작 · ${selRec.gold}G` : '재료·골드 부족', { s, kind: can ? 'primary' : 'normal', disabled: !can });
}

/** 보석 세공사 오린 오른쪽: 오린 소개 + 선택 세트 3부위 현황 + 보유 재료 현황 */
function drawJewelerRight(ctx: CanvasRenderingContext2D, M: MerchLayout, state: GameState, ui: MerchUi, info: MerchInfo, now: number): void {
  const s = M.s;
  const r = M.quest;
  const selRec = selectedRecipe(ui);
  const setDef = selRec !== null ? JEWEL_SETS[selRec.setId] : JEWEL_SETS.guardian;
  panel(ctx, r, { accent: setDef.color });
  const x = r.x + 12;
  const maxW = r.w - 24;
  let y = r.y + 12;
  const fs = UI.compact ? Math.min(72, Math.floor(r.h * 0.22)) : Math.min(96 * s, Math.floor(r.h * 0.22));
  const qMax = 14;
  const qBodyMax = 12;
  drawJewelerFace(ctx, { x, y, w: fs, h: fs }, now);
  const rx = x + fs + 10;
  const rw = Math.max(60, maxW - fs - 10);
  txt(ctx, fit(ctx, '보석 세공사 오린', rw, 14.5 * s, true, true, 17), rx, y + 2, 14.5 * s, '#e8b8ff', { bold: true, title: true, maxPx: 17 });
  const ty = y + 4 + fontPx(14.5 * s, 17) + 2 * s;
  txt(ctx, fit(ctx, '특수 세트 장신구 장인', rw, 11.5 * s, false, false, qBodyMax), rx, ty, 11.5 * s, T.textDim, { maxPx: qBodyMax });
  const grLh = fontPx(10.5 * s, qBodyMax) + 3 * s;
  let gy = ty + fontPx(11.5 * s, qBodyMax) + 4 * s;
  for (const ln of wrap(ctx, '“던전 재료로 빚은 3부위를 맞추면 잠든 힘이 깨어나지.”', rw, 10.5 * s, false, qBodyMax).slice(0, 2)) {
    if (gy + grLh > y + fs + 4) break;
    txt(ctx, ln, rx, gy, 10.5 * s, T.textSub, { maxPx: qBodyMax });
    gy += grLh;
  }
  y += fs + 8;

  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, y, r.w - 4, Math.max(0, r.y + r.h - y - 8));
  ctx.clip();

  divider(ctx, x, y, maxW, setDef.color);
  y += 8 * s;
  const wornCnt = equippedSetCount(state.equipment, setDef.id);
  txt(ctx, fit(ctx, `${setDef.name} 3세트 (${wornCnt}/3 착용)`, maxW, 12.5 * s, true, false, qMax), x, y, 12.5 * s, setDef.color, { bold: true, maxPx: qMax });
  y += fontPx(12.5 * s, qMax) + 4 * s;
  const effLh = fontPx(11 * s, qBodyMax) + 3 * s;
  for (const ln of wrap(ctx, `${setDef.effectName}: ${setDef.effectDesc}`, maxW, 11 * s, true, qBodyMax).slice(0, 3)) {
    txt(ctx, ln, x, y, 11 * s, wornCnt >= 3 ? T.ok : T.text, { bold: true, maxPx: qBodyMax });
    y += effLh;
  }
  y += 4 * s;
  divider(ctx, x, y, maxW, 'rgba(201,160,82,0.45)');
  y += 7 * s;
  txt(ctx, '보유 재료 (창고 + 가방)', x, y, 11.5 * s, T.goldHi, { bold: true, maxPx: qMax });
  y += fontPx(11.5 * s, qMax) + 5 * s;

  const mf = (UI.compact ? 9.5 : 10.5) * s;
  const mMax = Math.max(8.5, Math.floor((r.y + r.h - y - 10) / 7.5));
  const mlh = fontPx(mf, mMax) + 3 * s;
  const colW = (maxW - 8 * s) / 2;
  const sortedMats = [...MATERIAL_IDS].sort((a, b) => (info.mats[b] ?? 0) - (info.mats[a] ?? 0));
  sortedMats.forEach((id, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const ry = y + row * mlh;
    if (ry + mlh > r.y + r.h - 6) return;
    const mx = x + col * (colW + 8 * s);
    const cnt = info.mats[id] ?? 0;
    txt(ctx, fit(ctx, matShortName(id), colW - 24 * s, mf, cnt > 0, false, mMax), mx, ry, mf, cnt > 0 ? T.text : T.textFaint, { bold: cnt > 0, maxPx: mMax });
    txt(ctx, `${cnt}`, mx + colW, ry, mf, cnt > 0 ? T.goldHi : T.textFaint, { align: 'right', bold: cnt > 0, maxPx: mMax });
  });
  ctx.restore();
}

/** 오른쪽: 상인 소개 · 우호도와 혜택 · 지금 의뢰와 진행 · 완료 버튼 */
function drawQuestPanel(ctx: CanvasRenderingContext2D, M: MerchLayout, state: GameState, ui: MerchUi, info: MerchInfo, now: number): void {
  if (ui.merchant === 'jeweler') return;
  const s = M.s;
  const r = M.quest;
  const id = ui.merchant;
  const def = MERCHANTS[id];
  const st = info.merchants[id];
  const qItems = questInventory(state, info);
  panel(ctx, r, { accent: def.color });
  const x = r.x + 12;
  const maxW = r.w - 24;
  let y = r.y + 12;
  const fs = UI.compact ? Math.min(80, Math.floor(r.h * 0.24)) : Math.min(112 * s, Math.floor(r.h * 0.24));
  const qMax = 15;
  const qBodyMax = 13;
  drawNpcFace(ctx, { x, y, w: fs, h: fs }, id, now);
  const rx = x + fs + 10;
  const rw = Math.max(60, maxW - fs - 10);
  txt(ctx, fit(ctx, def.name, rw, 15 * s, true, true, 18), rx, y + 2, 15 * s, def.color, { bold: true, title: true, maxPx: 18 });
  const ty = y + 4 + fontPx(15 * s, 18) + 2 * s;
  txt(ctx, fit(ctx, def.title, rw, 12 * s, false, false, qBodyMax), rx, ty, 12 * s, T.textDim, { maxPx: qBodyMax });
  const grLh = fontPx(11 * s, qBodyMax) + 3 * s;
  let gy = ty + fontPx(12 * s, qBodyMax) + 6 * s;
  for (const ln of wrap(ctx, `“${def.greeting}”`, rw, 11 * s, false, qBodyMax).slice(0, UI.compact ? 2 : 3)) {
    if (gy + grLh > y + fs + 4) break;
    txt(ctx, ln, rx, gy, 11 * s, T.textSub, { maxPx: qBodyMax });
    gy += grLh;
  }
  y += fs + 8;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, r.y + 2, r.w - 4, Math.max(0, M.questBtn.y - r.y - 6));
  ctx.clip();
  y += 5 * s;
  const lv = affinityLevel(st.affinity);
  const nx = nextLevelAt(st.affinity);
  txt(ctx, fit(ctx, `우호도 Lv${lv} · ${levelPerk(id, st.affinity)}`, maxW, 12 * s, true, false, qMax), x, y, 12 * s, T.goldHi, { bold: true, maxPx: qMax });
  y += fontPx(12 * s, qMax) + 5 * s;
  txt(ctx, fit(ctx, nx === null ? `우호도 ${st.affinity} (최고 레벨)` : `우호도 ${st.affinity} / ${nx} (다음 레벨)`, maxW, 11 * s, true, false, qBodyMax), x, y, 11 * s, T.textSub, { bold: true, maxPx: qBodyMax });
  y += fontPx(11 * s, qBodyMax) + 7 * s;
  divider(ctx, x, y, maxW, def.color);
  y += 9 * s;
  const q = currentQuest(id, st);
  if (q === null) {
    txt(ctx, '모든 의뢰를 마쳤다', x, y, 13 * s, T.ok, { bold: true, maxPx: qMax });
    txt(ctx, '새 의뢰와 이야기는 추후 추가된다', x, y + fontPx(13 * s, qMax) + 6 * s, 11 * s, T.textDim, { maxPx: qBodyMax });
    ctx.restore();
    button(ctx, M.questBtn, '의뢰 없음', { s, disabled: true });
    return;
  }
  txt(ctx, `의뢰 ${st.questIdx + 1}/${def.quests.length}`, x, y, 11 * s, T.textDim, { maxPx: qBodyMax });
  y += fontPx(11 * s, qBodyMax) + 4 * s;
  const qtLh = fontPx(13 * s, qMax) + 4 * s;
  for (const ln of wrap(ctx, questText(q), maxW, 13 * s, true, qMax).slice(0, 2)) {
    txt(ctx, ln, x, y, 13 * s, T.text, { bold: true, maxPx: qMax });
    y += qtLh;
  }
  const have = q.kind === 'fetch' ? fetchHave(qItems, q) : st.progress;
  const done = questDone(st, q, qItems);
  txt(ctx, q.kind === 'fetch' ? `보유 ${Math.min(have, q.count)}/${q.count}개` : `처치 ${have}/${q.count}`, x, y + 2 * s, 12 * s, done ? T.ok : T.text, { bold: true, maxPx: qMax });
  y += fontPx(12 * s, qMax) + 5 * s;
  meter(ctx, x, y, maxW, 5 * s, Math.min(1, have / Math.max(1, q.count)), done ? '#7fc05a' : T.bronze, `quest.${id}`);
  y += 10 * s;
  txt(ctx, `보상: 우호도 +${q.affinity} · ${q.gold}골드`, x, y, 11 * s, T.goldHi, { bold: true, maxPx: qBodyMax });
  y += fontPx(11 * s, qBodyMax) + 4 * s;
  const hint = q.kind === 'kill' ? '처치 수는 탈출에 성공해야 반영된다' : '창고·가방에 있는 물건을 낸다 (등급 무관)';
  if (y + fontPx(10 * s, qBodyMax) < M.questBtn.y - 4) txt(ctx, fit(ctx, hint, maxW, 10 * s, false, false, qBodyMax), x, y, 10 * s, T.textFaint, { maxPx: qBodyMax });
  ctx.restore();
  button(ctx, M.questBtn, done ? (q.kind === 'fetch' ? '물건 내기 · 의뢰 완료' : '보고 · 의뢰 완료') : '아직 끝나지 않았다', { s, kind: done ? 'primary' : 'normal', disabled: !done });
}

export type MerchHit =
  | { kind: 'merchant'; id: MerchantTabId }
  | { kind: 'companion'; id: CompanionId }
  | { kind: 'back' }
  | { kind: 'mode'; mode: 'buy' | 'sell' | 'service' }
  | { kind: 'service'; hit: WorkshopHit }
  | { kind: 'select'; key: string }
  | { kind: 'page'; delta: number }
  | { kind: 'buy' }
  | { kind: 'sell' }
  | { kind: 'sellValuables' }
  | { kind: 'craft' }
  | { kind: 'quest' }
  | { kind: 'adRestock' }
  | { kind: 'daily' }
  | null;

export function hitMerchant(state: GameState, ui: MerchUi, info: MerchInfo, w: number, h: number, x: number, y: number): MerchHit {
  if (!ui.open) return hitMerchantGallery(w, h, x, y);
  const M = merchLayout(w, h);
  if (inRect(M.back, x, y)) return { kind: 'back' };
  if (ui.companion !== null) return null;

  if (ui.merchant === 'jeweler') {
    const pages = Math.max(1, Math.ceil(JEWEL_RECIPES.length / M.rowsPerPage));
    const page = Math.max(0, Math.min(ui.page, pages - 1));
    if (pages > 1) {
      if (inRect(M.prev, x, y)) return page > 0 ? { kind: 'page', delta: page - 1 - ui.page } : null;
      if (inRect(M.next, x, y)) return page < pages - 1 ? { kind: 'page', delta: page + 1 - ui.page } : null;
    }
    if (inRect(M.action, x, y)) return { kind: 'craft' };
    const start = page * M.rowsPerPage;
    for (let i = 0; i < M.rowsPerPage; i++) {
      const rec = JEWEL_RECIPES[start + i];
      if (rec !== undefined && inRect(rowRectM(M, i), x, y)) return { kind: 'select', key: rec.baseId };
    }
    return null;
  }

  const svc = merchantServiceOf(ui.merchant);
  if (inRect(M.modeBuy, x, y)) return { kind: 'mode', mode: 'buy' };
  if (inRect(M.modeSell, x, y)) return { kind: 'mode', mode: 'sell' };
  if (svc !== null && inRect(M.modeService, x, y)) return { kind: 'mode', mode: 'service' };
  if (svc !== null && ui.mode === 'service') {
    if (inRect(M.serviceArea, x, y)) {
      return { kind: 'service', hit: hitMerchantService(serviceInnerRect(M.serviceArea, M.s), M.s, svc.tab, info.workshopUi, info.workshop, x, y) };
    }
    return null;
  }
  const rows = rowsFor(state, ui, info);
  const pages = Math.max(1, Math.ceil(rows.length / M.rowsPerPage));
  const page = Math.max(0, Math.min(ui.page, pages - 1));
  if (pages > 1) {
    if (inRect(M.prev, x, y)) return page > 0 ? { kind: 'page', delta: page - 1 - ui.page } : null;
    if (inRect(M.next, x, y)) return page < pages - 1 ? { kind: 'page', delta: page + 1 - ui.page } : null;
  }
  if (inRect(M.action, x, y)) return ui.mode === 'buy' ? { kind: 'buy' } : { kind: 'sell' };
  if (ui.mode === 'sell' && inRect(M.extra, x, y)) return { kind: 'sellValuables' };
  if (ui.mode === 'buy') {
    const [ra, da] = splitExtra(M.extra);
    if (inRect(ra, x, y)) return { kind: 'adRestock' };
    if (inRect(da, x, y)) return { kind: 'daily' };
  }
  if (inRect(M.questBtn, x, y)) return { kind: 'quest' };
  const start = page * M.rowsPerPage;
  for (let i = 0; i < M.rowsPerPage; i++) {
    const row = rows[start + i];
    if (row !== undefined && inRect(rowRectM(M, i), x, y)) return { kind: 'select', key: row.key };
  }
  return null;
}

/** 구매·제작 연출 위치 (하단 행동 버튼 가운데) */
export function merchFxPoint(w: number, h: number): { x: number; y: number; s: number } {
  const M = merchLayout(w, h);
  return { x: M.action.x + M.action.w / 2, y: M.action.y, s: M.s };
}

// ---- 상인 목록 화면 (v1.1.1): 상인·장인·동료를 종류별로 늘어놓고, 누르면 그 상인을 연다 -----------

type GalleryEntry = { kind: 'merchant'; id: MerchantTabId } | { kind: 'companion'; id: CompanionId };

const GALLERY: readonly { title: string; entries: readonly GalleryEntry[] }[] = [
  { title: '상인 · 장인', entries: MERCHANT_TAB_IDS.map((id) => ({ kind: 'merchant' as const, id })) },
  { title: '조력자 (서적 · 스탯 · 파견 · 훈련)', entries: COMPANION_IDS.map((id) => ({ kind: 'companion' as const, id })) },
];

function galleryLayout(w: number, h: number): { s: number; heads: { title: string; r: Rect }[]; cards: { e: GalleryEntry; r: Rect }[] } {
  const L = lobbyLayout(w, h);
  const compact = UI.compact;
  const s = compact ? 1 : L.s;
  const { ox, sw: stageW } = stageBounds(w, s, 1380);
  const pad = compact ? 8 : 16 * s;
  const gap = compact ? 6 : 12 * s;
  const top = L.top + (compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const headH = compact ? 20 : 30 * s;
  const cols = 6;
  const cw = (stageW - pad * 2 - gap * (cols - 1)) / cols;
  const ch = Math.min(compact ? 130 : 230 * s, (availH - headH * GALLERY.length - gap * (GALLERY.length + 1)) / GALLERY.length);
  const heads: { title: string; r: Rect }[] = [];
  const cards: { e: GalleryEntry; r: Rect }[] = [];
  let y = top;
  for (const sec of GALLERY) {
    heads.push({ title: sec.title, r: { x: ox + pad, y, w: stageW - pad * 2, h: headH } });
    y += headH;
    sec.entries.forEach((e, i) => cards.push({ e, r: { x: ox + pad + i * (cw + gap), y, w: cw, h: ch } }));
    y += ch + gap * 1.5;
  }
  return { s, heads, cards };
}

function drawMerchantGallery(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: MerchInfo, now: number): void {
  const G = galleryLayout(w, h);
  const s = G.s;
  const qItems = questInventory(state, info);
  for (const hd of G.heads) txt(ctx, fit(ctx, hd.title, hd.r.w, (UI.compact ? 12.5 : 15) * s, true, true), hd.r.x + 2, hd.r.y + hd.r.h / 2, (UI.compact ? 12.5 : 15) * s, T.goldHi, { bold: true, title: true, baseline: 'middle', shadow: true });
  G.cards.forEach(({ e, r }, i) => {
    const hov = hot(r);
    let name = '';
    let title = '';
    let color: string = T.goldHi;
    let badgeN = 0;
    if (e.kind === 'companion') {
      const d = COMPANIONS[e.id];
      name = d.name;
      title = d.title;
      badgeN = info.companionBadges?.[e.id] ?? 0;
    } else if (e.id === 'jeweler') {
      name = '보석 세공사 오린';
      title = '세트 장신구 제작';
      color = '#d98cff';
      badgeN = JEWEL_RECIPES.filter((rec) => canCraftRecipe(rec, info.gold, info.mats)).length > 0 ? 1 : 0;
    } else {
      const def = MERCHANTS[e.id];
      name = def.name;
      title = def.title;
      color = def.color;
      const st = info.merchants[e.id];
      const q = currentQuest(e.id, st);
      badgeN = q !== null && questDone(st, q, qItems) ? 1 : 0;
    }
    panel(ctx, r, { tone: hov ? 'raised' : 'base', accent: hov ? color : undefined, glow: hov, corners: false });
    const nameFs = (UI.compact ? 11.5 : 14) * s;
    const subFs = (UI.compact ? 9.5 : 11) * s;
    const textH = nameFs + subFs + (UI.compact ? 10 : 16 * s);
    const fs = Math.max(24, Math.min(r.w - (UI.compact ? 12 : 24 * s), r.h - textH - (UI.compact ? 8 : 14 * s)));
    const fr = { x: r.x + (r.w - fs) / 2, y: r.y + (UI.compact ? 5 : 10 * s), w: fs, h: fs };
    if (e.kind === 'companion') {
      drawFaceFrame(ctx, fr, 1, 1, now + i * 600);
      drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: now + i * 600, classId: COMPANIONS[e.id].cls, npcKey: COMPANION_ART[e.id] });
    } else if (e.id === 'jeweler') drawJewelerFace(ctx, fr, now);
    else drawNpcFace(ctx, fr, e.id, now);
    const ty = fr.y + fs + (UI.compact ? 4 : 8 * s);
    txt(ctx, fit(ctx, name, r.w - 8, nameFs, true, true), r.x + r.w / 2, ty, nameFs, color, { align: 'center', bold: true, title: true });
    txt(ctx, fit(ctx, title, r.w - 8, subFs), r.x + r.w / 2, ty + nameFs + 3 * s, subFs, T.textSub, { align: 'center' });
    if (badgeN > 0) badge(ctx, r.x + r.w - 12, r.y + 12, badgeN);
  });
}

function hitMerchantGallery(w: number, h: number, x: number, y: number): MerchHit {
  for (const { e, r } of galleryLayout(w, h).cards) {
    if (!inRect(r, x, y)) continue;
    return e.kind === 'companion' ? { kind: 'companion', id: e.id } : { kind: 'merchant', id: e.id };
  }
  return null;
}

/** 상인 탭에서 동료를 연 화면의 오른쪽 영역 (그리기·판정 공유) */
export function merchCompanionArea(w: number, h: number): { area: Rect; s: number } {
  const M = merchLayout(w, h);
  const x = M.modeBuy.x;
  return { area: { x, y: M.back.y, w: M.quest.x + M.quest.w - x, h: M.quest.y + M.quest.h - M.back.y }, s: M.s };
}

/** 배치 검사용 */
export function merchGalleryRects(w: number, h: number): ReturnType<typeof galleryLayout> {
  return galleryLayout(w, h);
}
