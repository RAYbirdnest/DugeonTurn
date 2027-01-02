/// <reference types="vite/client" />
// 출정 선택 모달: 던전 테마(일러스트 포함) · 난이도 선택 및 출정 확인 (PC · 모바일 가로 공통).
import { assetUrl } from './assetUrl';
import { DEEP_MAX, DEEP_RULES, deepFee, deepGainText } from '../sim/deep';
import { DIFFICULTY_LABEL, THEME_LABEL, type Difficulty, type DungeonTheme } from '../sim/data';
import { NIGHTMARE_FEE } from '../profile';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, divider, fit, gradV, hot, panel, roundRect, T, txt, wrap } from './theme';

const THEMES: readonly DungeonTheme[] = ['dungeon', 'castle', 'inferno'];
const DIFFS: readonly Difficulty[] = ['normal', 'nightmare'];

interface ThemeMeta {
  title: string;
  subtitle: string;
  accent: string;
  boss: string;
  monsters: string;
  feature: string;
}

const THEME_META: Record<DungeonTheme, ThemeMeta> = {
  dungeon: {
    title: '지하미궁',
    subtitle: '잊힌 지하 묘지와 석조 미로',
    accent: '#c9a052',
    boss: '해골 왕 · 살덩이 골렘',
    monsters: '고블린 · 해골 전사 · 구울 · 오크 · 거미',
    feature: '보통 · 처음이라면 여기부터',
  },
  castle: {
    title: '저주받은 성',
    subtitle: '붉은 달 아래 흡혈귀의 고딕 성채',
    accent: '#d47a96',
    boss: '백작 블라드 (선혈 폭주)',
    monsters: '저주받은 기사 · 가고일 · 흡혈귀 귀족 · 밴시',
    feature: '어려움 (Lv 14 이상 권장) · 출혈과 저주 · 성채 재료',
  },
  inferno: {
    title: '불타는 심연',
    subtitle: '용암이 끓어오르는 지옥의 흑요석 협곡',
    accent: '#ff7a45',
    boss: '지옥군주 말로크 (흑요석 화염 갑각)',
    monsters: '지옥 임프 · 지옥 사냥개 · 화염 골렘 · 심연 악마',
    feature: '매우 어려움 (Lv 24 이상 권장) · 용암과 화상 · 지옥 재료',
  },
};

interface BannerEntry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const banners = new Map<DungeonTheme, BannerEntry>();
let preloaded = false;

function bannerUrl(theme: DungeonTheme): string {
  return assetUrl(`bg/theme_${theme}.webp`);
}

function loadBanner(theme: DungeonTheme): BannerEntry | null {
  const existing = banners.get(theme);
  if (existing !== undefined) return existing;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  const entry: BannerEntry = { status: 'loading', img };
  banners.set(theme, entry);
  const markReady = (): void => {
    entry.status = img.naturalWidth > 0 && img.naturalHeight > 0 ? 'ready' : 'error';
  };
  img.onload = () => {
    if (typeof img.decode === 'function') {
      void img.decode().then(markReady, markReady);
    } else {
      markReady();
    }
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = bannerUrl(theme);
  return entry;
}

/** 앱 시작 시 3종 던전 테마 출정 일러스트를 백그라운드로 미리 불러온다 */
/** 던전마다 얼마나 험한지 한마디 */
const THEME_HARD: Readonly<Record<DungeonTheme, string>> = { dungeon: '보통', castle: '어려움', inferno: '매우 어려움' };

export function preloadThemeBanners(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const t of THEMES) loadBanner(t);
}

function lookupBanner(theme: DungeonTheme): HTMLImageElement | null {
  const entry = loadBanner(theme);
  return entry !== null && entry.status === 'ready' ? entry.img : null;
}

export interface SortieModalInfo {
  theme: DungeonTheme;
  difficulty: Difficulty;
  signedIn: boolean;
  gold: number;
  now: number;
  /** 파티 방장 출정 여부 및 준비·연결된 파티원 수 (솔로 또는 혼자 출정이면 0) */
  partyReady: number;
  partyLinking: number;
  partyTotal: number;
  soloOverride: boolean;
  /** 출정 시 적용 중인 보험/축복 요약 (없으면 '') */
  activeBuffNote: string;
  /** 깊은 악몽 (v10.1): 고를 수 없으면 null (일반 던전 · 게스트) · party: 파티라서 못 고른다 */
  deep: { step: number; open: number; done: number; party: boolean } | null;
  /** 출정 차단 사유가 있으면 표시 (활 미장착 · 일반 등급 초과 등) */
  blockReason: string | null;
}

export type SortieModalHit =
  | { kind: 'close' }
  | { kind: 'theme'; t: DungeonTheme }
  | { kind: 'difficulty'; d: Difficulty }
  | { kind: 'deep'; n: number }
  | { kind: 'launch' }
  | { kind: 'noop' };

interface SortieLayout {
  s: number;
  compact: boolean;
  box: Rect;
  close: Rect;
  banner: Rect;
  themeBtns: Rect[];
  diffBtns: Rect[];
  noteRect: Rect;
  /** 깊은 악몽의 단계 칸 (0 ~ 10). 고를 수 없으면 비어 있다 */
  steps: Rect[];
  cancelBtn: Rect;
  launchBtn: Rect;
}

/** 깊은 악몽의 단계 칸을 놓고, 아래 글자리를 줄인다 */
function stepCells(note: Rect, h: number, top: number): { steps: Rect[]; noteRect: Rect } {
  const n = DEEP_MAX + 1;
  const gap = 3;
  const cw = (note.w - gap * (n - 1)) / n;
  const y = note.y + top;
  const steps = Array.from({ length: n }, (_, i): Rect => ({ x: note.x + i * (cw + gap), y, w: cw, h }));
  const used = top + h + (UI.compact ? 5 : 8);
  return { steps, noteRect: { x: note.x, y: note.y + used, w: note.w, h: Math.max(16, note.h - used) } };
}

function sortieLayout(w: number, h: number, deep: boolean): SortieLayout {
  const compact = UI.compact || h < 500;
  if (compact) {
    const s = 1;
    const mw = Math.min(w - 16, 680);
    const mh = Math.min(h - 14, 360);
    const box: Rect = { x: Math.round((w - mw) / 2), y: Math.round((h - mh) / 2), w: mw, h: mh };
    const pad = 10;
    const headH = 34;
    const close: Rect = { x: box.x + box.w - pad - 32, y: box.y + 6, w: 32, h: 28 };
    const bodyY = box.y + headH + 4;
    const bodyH = box.h - headH - pad - 4;
    const leftW = Math.round((box.w - pad * 3) * 0.46);
    const banner: Rect = { x: box.x + pad, y: bodyY, w: leftW, h: bodyH };
    const rx = banner.x + banner.w + pad;
    const rw = box.x + box.w - pad - rx;
    const gap = 5;
    const tBtnH = 34;
    const tw = (rw - gap * 2) / 3;
    const themeBtns: Rect[] = [0, 1, 2].map((i) => ({ x: rx + i * (tw + gap), y: bodyY + 18, w: tw, h: tBtnH }));
    const dY = themeBtns[0].y + tBtnH + 24;
    const dBtnH = 44;
    const dw = (rw - gap) / 2;
    const diffBtns: Rect[] = [0, 1].map((i) => ({ x: rx + i * (dw + gap), y: dY, w: dw, h: dBtnH }));
    const footH = Math.max(MIN_TOUCH - 4, 40);
    const footY = box.y + box.h - pad - footH;
    const cancelW = Math.min(92, Math.round(rw * 0.3));
    const cancelBtn: Rect = { x: rx, y: footY, w: cancelW, h: footH };
    const launchBtn: Rect = { x: rx + cancelW + gap, y: footY, w: rw - cancelW - gap, h: footH };
    const noteY = diffBtns[0].y + dBtnH + 6;
    const noteRect: Rect = { x: rx, y: noteY, w: rw, h: Math.max(16, footY - noteY - 6) };
    return { s, compact: true, box, close, banner, themeBtns, diffBtns, cancelBtn, launchBtn, ...(deep ? stepCells(noteRect, 32, 15) : { steps: [], noteRect }) };
  }
  const s = Math.max(0.75, Math.min(1.08, Math.min(w / 1180, h / 700)));
  const mw = Math.min(w - 36, Math.round(760 * s));
  const mh = Math.min(h - 28, Math.round(560 * s));
  const box: Rect = { x: Math.round((w - mw) / 2), y: Math.round((h - mh) / 2), w: mw, h: mh };
  const pad = Math.round(16 * s);
  const headH = Math.round(42 * s);
  const close: Rect = { x: box.x + box.w - pad - Math.round(32 * s), y: box.y + Math.round(8 * s), w: Math.round(32 * s), h: Math.round(28 * s) };
  const innerW = box.w - pad * 2;
  const bannerH = Math.round(Math.min(224 * s, mh * 0.4)) - (deep ? Math.round(78 * s) : 0);
  const banner: Rect = { x: box.x + pad, y: box.y + headH + Math.round(4 * s), w: innerW, h: bannerH };
  const gap = Math.round(10 * s);
  const tY = banner.y + banner.h + Math.round(26 * s);
  const tH = Math.round(44 * s);
  const tw = (innerW - gap * 2) / 3;
  const themeBtns: Rect[] = [0, 1, 2].map((i) => ({ x: box.x + pad + i * (tw + gap), y: tY, w: tw, h: tH }));
  const dY = tY + tH + Math.round(26 * s);
  const dH = Math.round(50 * s);
  const dw = (innerW - gap) / 2;
  const diffBtns: Rect[] = [0, 1].map((i) => ({ x: box.x + pad + i * (dw + gap), y: dY, w: dw, h: dH }));
  const footH = Math.round(46 * s);
  const footY = box.y + box.h - pad - footH;
  const cancelW = Math.round(126 * s);
  const cancelBtn: Rect = { x: box.x + pad, y: footY, w: cancelW, h: footH };
  const launchBtn: Rect = { x: cancelBtn.x + cancelW + gap, y: footY, w: innerW - cancelW - gap, h: footH };
  const noteY = dY + dH + Math.round(8 * s);
  const noteRect: Rect = { x: box.x + pad, y: noteY, w: innerW, h: Math.max(18, footY - noteY - Math.round(6 * s)) };
  return { s, compact: false, box, close, banner, themeBtns, diffBtns, cancelBtn, launchBtn, ...(deep ? stepCells(noteRect, Math.round(32 * s), Math.round(18 * s)) : { steps: [], noteRect }) };
}

function drawBannerArt(ctx: CanvasRenderingContext2D, r: Rect, theme: DungeonTheme, s: number, compact: boolean): void {
  const meta = THEME_META[theme];
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.clip();
  const img = lookupBanner(theme);
  if (img !== null && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max(r.w / img.naturalWidth, r.h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = r.x + (r.w - dw) / 2;
    const dy = r.y + (r.h - dh) / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    const fbTop = theme === 'inferno' ? '#3a140c' : theme === 'castle' ? '#241428' : '#1b1812';
    const fbBot = '#0b0908';
    ctx.fillStyle = gradV(ctx, r.y, r.y + r.h, fbTop, fbBot);
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  // 하단 가독성 그라디언트 스크림
  const scrimTop = r.y + Math.round(r.h * (compact ? 0.34 : 0.42));
  ctx.fillStyle = gradV(ctx, scrimTop, r.y + r.h, 'rgba(8,6,5,0)', 'rgba(8,6,5,0.94)');
  ctx.fillRect(r.x, scrimTop, r.w, r.y + r.h - scrimTop);

  // 상단 우측 테마 배지
  const padX = compact ? 10 : Math.round(14 * s);
  const titleSz = (compact ? 17 : 22) * s;
  const subSz = (compact ? 10.5 : 12) * s;
  const infoSz = (compact ? 10 : 11.5) * s;
  const maxW = r.w - padX * 2;
  const infoMax = compact ? 11.5 : 13.5;
  const titleMax = compact ? 20 : 26;
  const lh = fontPx(infoSz, infoMax) + (compact ? 3 : 4 * s);

  const infoLines = compact
    ? [
        `보스: ${meta.boss}`,
        `몬스터: ${meta.monsters}`,
        meta.feature,
      ]
    : [
        `보스: ${meta.boss}  ·  등장: ${meta.monsters}`,
        `특징: ${meta.feature}`,
      ];
  const botPad = compact ? 8 : Math.round(11 * s);
  let y = r.y + r.h - botPad - infoLines.length * lh;
  const subPx = fontPx(subSz, 14);
  const titlePx = fontPx(titleSz, titleMax);
  const titleY = y - subPx - titlePx - (compact ? 5 : 6 * s);

  txt(ctx, fit(ctx, meta.title, maxW, titleSz, true, true, titleMax), r.x + padX, titleY, titleSz, meta.accent, { bold: true, title: true, shadow: true, maxPx: titleMax });
  txt(ctx, fit(ctx, meta.subtitle, maxW, subSz, true, false, 14), r.x + padX, titleY + titlePx + (compact ? 2 : 3 * s), subSz, '#f2e6cf', { bold: true, shadow: true, maxPx: 14 });
  for (const ln of infoLines) {
    txt(ctx, fit(ctx, ln, maxW, infoSz, false, false, infoMax), r.x + padX, y, infoSz, T.textSub, { shadow: true, maxPx: infoMax });
    y += lh;
  }
  ctx.restore();

  // 일러스트 테두리
  ctx.save();
  ctx.strokeStyle = meta.accent;
  ctx.lineWidth = 1.6;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6);
  ctx.stroke();
  ctx.restore();
}

export function drawSortieModal(ctx: CanvasRenderingContext2D, w: number, h: number, info: SortieModalInfo): void {
  const L = sortieLayout(w, h, info.deep !== null);
  const s = L.s;
  const meta = THEME_META[info.theme];

  // 배경 어둡게 덮기
  ctx.save();
  ctx.fillStyle = 'rgba(4,3,2,0.78)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  panel(ctx, L.box, { tone: 'raised', accent: meta.accent, glow: true, s });

  // 헤더
  const padX = L.compact ? 10 : Math.round(16 * s);
  const headSz = (L.compact ? 15 : 18) * s;
  txt(ctx, '출정 선택', L.box.x + padX, L.box.y + (L.compact ? 11 : 13 * s), headSz, T.goldHi, { bold: true, title: true, shadow: true, maxPx: 22 });
  const subHead = info.soloOverride
    ? '혼자 출정 · 테마와 난이도를 고르세요'
    : info.partyTotal > 1
      ? `파티 방장 설정 · 준비 완료 ${info.partyReady}/${info.partyTotal - 1}명`
      : '출정할 던전 테마와 난이도를 고르세요';
  const subStart = L.box.x + padX + (L.compact ? 74 : Math.round(94 * s));
  const subMaxW = Math.max(40, L.close.x - subStart - 8);
  txt(ctx, fit(ctx, subHead, subMaxW, (L.compact ? 10.5 : 12) * s, false, false, 14), subStart, L.box.y + (L.compact ? 14 : 17 * s), (L.compact ? 10.5 : 12) * s, T.textDim, { maxPx: 14 });
  button(ctx, L.close, '×', { s, kind: 'ghost', size: L.compact ? 15 : 16 });
  divider(ctx, L.box.x + padX, L.banner.y - (L.compact ? 4 : 6 * s), L.box.w - padX * 2, 'rgba(168,131,76,0.45)', false);

  // 선택한 테마 대형 일러스트 배너
  drawBannerArt(ctx, L.banner, info.theme, s, L.compact);

  // 테마 선택 3종
  const labSz = (L.compact ? 11 : 12) * s;
  txt(ctx, '던전 테마', L.themeBtns[0].x, L.themeBtns[0].y - (L.compact ? 15 : 18 * s), labSz, T.goldHi, { bold: true, maxPx: 14 });
  THEMES.forEach((th, i) => {
    const r = L.themeBtns[i];
    const m = THEME_META[th];
    const locked = !info.signedIn && th !== 'dungeon';
    const on = !locked && info.theme === th;
    const hov = hot(r);
    ctx.save();
    ctx.fillStyle = on ? 'rgba(54,40,24,0.95)' : hov ? 'rgba(34,27,20,0.9)' : 'rgba(18,14,10,0.86)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 5);
    ctx.fill();
    ctx.strokeStyle = on ? m.accent : hov ? 'rgba(201,160,82,0.7)' : 'rgba(120,96,64,0.45)';
    ctx.lineWidth = on ? 2 : 1.1;
    roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5);
    ctx.stroke();
    const label = locked ? `[잠금] ${THEME_LABEL[th]}` : THEME_LABEL[th];
    const fs = (L.compact ? 11.5 : 13.5) * s;
    const maxPx = L.compact ? 13 : 16;
    txt(ctx, fit(ctx, label, r.w - 10, fs, true, true, maxPx), r.x + r.w / 2, r.y + r.h / 2 + (L.compact ? 0.5 : -6 * s), fs, locked ? T.textDim : on ? m.accent : T.text, { align: 'center', bold: true, title: true, baseline: 'middle', maxPx });
    if (!L.compact) {
      const sub = locked ? 'Google 로그인 해금' : `${THEME_HARD[th]} · 보스 ${m.boss.split('(')[0].trim()}`;
      txt(ctx, fit(ctx, sub, r.w - 12, 10 * s, false, false, 12), r.x + r.w / 2, r.y + r.h - 10 * s, 10 * s, locked ? '#ffd27a' : T.textDim, { align: 'center', baseline: 'middle', maxPx: 12 });
    }
    ctx.restore();
  });

  // 난이도 선택 2종
  const fee = deepFee(NIGHTMARE_FEE, info.deep?.party === false ? info.deep.step : 0);
  txt(ctx, '난이도', L.diffBtns[0].x, L.diffBtns[0].y - (L.compact ? 15 : 18 * s), labSz, T.goldHi, { bold: true, maxPx: 14 });
  DIFFS.forEach((d, i) => {
    const r = L.diffBtns[i];
    const isNm = d === 'nightmare';
    const locked = !info.signedIn && isNm;
    const on = !locked && info.difficulty === d;
    const hov = hot(r);
    const accent = isNm ? '#ff5a7a' : T.gold;
    ctx.save();
    ctx.fillStyle = on ? (isNm ? 'rgba(66,22,34,0.92)' : 'rgba(54,42,22,0.94)') : hov ? 'rgba(34,27,20,0.9)' : 'rgba(18,14,10,0.86)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 5);
    ctx.fill();
    ctx.strokeStyle = on ? accent : hov ? 'rgba(201,160,82,0.7)' : 'rgba(120,96,64,0.45)';
    ctx.lineWidth = on ? 2 : 1.1;
    roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5);
    ctx.stroke();
    const title = locked ? `[잠금] ${DIFFICULTY_LABEL[d]}` : isNm ? `${DIFFICULTY_LABEL[d]} · ${fee}G` : `${DIFFICULTY_LABEL[d]} · 무료`;
    const sub = locked
      ? 'Google 로그인 후 입장 가능'
      : isNm
        ? `강한 몬스터 · 유일한/유물 드랍 (보유 ${info.gold.toLocaleString('ko-KR')}G)`
        : '입문 추천 · 매우 희귀 이하 장비로 입장';
    const f1 = (L.compact ? 12 : 14) * s;
    const f2 = (L.compact ? 9.5 : 10.5) * s;
    txt(ctx, fit(ctx, title, r.w - 12, f1, true, true, 16), r.x + r.w / 2, r.y + r.h * 0.34, f1, locked ? T.textDim : on ? (isNm ? '#ff9ab0' : T.goldHi) : T.text, { align: 'center', bold: true, title: true, baseline: 'middle', maxPx: 16 });
    txt(ctx, fit(ctx, sub, r.w - 12, f2, false, false, 12), r.x + r.w / 2, r.y + r.h * 0.74, f2, locked ? '#ffd27a' : isNm && info.gold < fee ? '#ff8a7a' : T.textDim, { align: 'center', baseline: 'middle', maxPx: 12 });
    ctx.restore();
  });

  // 상태 안내 줄 (경고 · 활성 출정 버프 · 파티 대기)
  const nr = L.noteRect;
  if (nr.h >= 14) {
    let noteText = '';
    let noteColor: string = T.textSub;
    let plain = false;
    if (info.blockReason !== null) {
      noteText = `입장 불가: ${info.blockReason}`;
      noteColor = '#ff8a7a';
    } else if (info.activeBuffNote !== '') {
      noteText = `출정 적용: ${info.activeBuffNote}`;
      noteColor = '#9ef0c0';
    } else if (!info.soloOverride && info.partyTotal > 1) {
      noteText =
        info.partyReady > 0
          ? `준비·연결된 파티원 ${info.partyReady}명과 함께 출정합니다`
          : info.partyLinking > 0
            ? `파티원 ${info.partyLinking}명 연결 중 (잠시 후 함께 출정 가능)`
            : '준비한 파티원이 없어 지금 출정하면 혼자 들어갑니다';
      noteColor = info.partyReady > 0 ? '#9ef0c0' : T.goldHi;
    } else {
      noteText = info.difficulty === 'nightmare' ? '나이트메어는 길잡이 비용 200G가 입장 시 차감됩니다' : '탈출구는 입장하고 400~500턴쯤 뒤에 열립니다. 그 위에서 10턴을 버티면 탈출합니다';
      noteColor = T.textDim;
      plain = true;
    }
    if (info.deep !== null) drawDeep(ctx, L, info.deep, plain ? null : { t: noteText, c: noteColor });
    const nFs = (L.compact ? 10 : 11.5) * s;
    const lines = info.deep !== null ? [] : wrap(ctx, noteText, nr.w, nFs, info.blockReason !== null || info.activeBuffNote !== '', 13).slice(0, 2);
    const lh = fontPx(nFs, 13) + 3;
    const sy = nr.y + Math.max(0, (nr.h - lines.length * lh) / 2);
    lines.forEach((ln, idx) => {
      txt(ctx, ln, nr.x + nr.w / 2, sy + idx * lh, nFs, noteColor, { align: 'center', bold: info.blockReason !== null || info.activeBuffNote !== '', maxPx: 13 });
    });
  }

  // 하단 버튼: 취소 + 출정하기
  button(ctx, L.cancelBtn, '닫기', { s, kind: 'ghost', size: L.compact ? 13 : 14 });
  const isPartyLaunch = !info.soloOverride && info.partyReady > 0;
  const launchLabel = info.soloOverride
    ? '혼자 출정 ▶'
    : isPartyLaunch
      ? `파티와 출정 (${info.partyReady + 1}명) ▶`
      : !info.soloOverride && info.partyLinking > 0
        ? '파티원 연결 중…'
        : '출정하기 ▶';
  const pulse = 0.5 + 0.5 * Math.sin(info.now / 480);
  if (info.blockReason === null) {
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.16 * pulse;
    ctx.fillStyle = info.difficulty === 'nightmare' ? '#ff5a7a' : T.gold;
    roundRect(ctx, L.launchBtn.x - 3, L.launchBtn.y - 3, L.launchBtn.w + 6, L.launchBtn.h + 6, 7);
    ctx.fill();
    ctx.restore();
  }
  button(ctx, L.launchBtn, launchLabel, { s, kind: info.blockReason !== null ? 'normal' : 'primary', size: L.compact ? 14.5 : 16.5, title: true, disabled: info.blockReason !== null });
}

/** 깊은 악몽: 단계 칸과, 고른 단계의 규칙 · 보상 */
function drawDeep(ctx: CanvasRenderingContext2D, L: SortieLayout, D: NonNullable<SortieModalInfo['deep']>, note: { t: string; c: string } | null): void {
  const s = L.s;
  const c = L.compact;
  const small = (c ? 10 : 11) * s;
  const RED = '#ff7a90';
  const first = L.steps[0];
  const head = '깊은 악몽';
  txt(ctx, head, first.x, first.y - (c ? 14 : 16 * s), (c ? 11 : 12) * s, RED, { bold: true, maxPx: 14 });
  const side = D.party ? '파티에서는 아직 고를 수 없다' : D.done > 0 ? `이 던전에서 ${D.done}단계까지 해냈다` : '';
  if (side !== '') txt(ctx, side, first.x + L.noteRect.w, first.y - (c ? 14 : 16 * s), small, T.textDim, { align: 'right', maxPx: 12 });
  L.steps.forEach((r, n) => {
    const can = !D.party && n <= D.open;
    const on = !D.party && n === D.step;
    ctx.fillStyle = on ? 'rgba(112,26,44,0.95)' : n > 0 && n <= D.step && !D.party ? 'rgba(66,22,34,0.9)' : hot(r) && can ? 'rgba(44,30,28,0.92)' : 'rgba(18,14,10,0.86)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 4);
    ctx.fill();
    ctx.strokeStyle = on ? '#ff9ab0' : can ? 'rgba(255,90,122,0.6)' : 'rgba(120,96,64,0.3)';
    ctx.lineWidth = on ? 2 : 1;
    roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
    ctx.stroke();
    const fs = (c ? 12 : 13.5) * s;
    txt(ctx, n === 0 ? '기본' : String(n), r.x + r.w / 2, r.y + r.h / 2, n === 0 ? small : fs, on ? '#ffe4ea' : can ? T.text : 'rgba(150,134,112,0.45)', { align: 'center', baseline: 'middle', bold: on, maxPx: 16 });
    // 해낸 단계는 아래에 금빛 줄
    if (n > 0 && n <= D.done) {
      ctx.fillStyle = T.gold;
      ctx.fillRect(r.x + 5, r.y + r.h - 4, r.w - 10, 2);
    }
  });
  const nr = L.noteRect;
  const rows: { t: string; c: string; b?: boolean }[] = [];
  if (note !== null) rows.push({ ...note, b: true });
  const rule = D.party ? undefined : DEEP_RULES[D.step - 1];
  if (rule !== undefined) {
    rows.push({ t: `${D.step}단계 「${rule.name}」 ${rule.desc}`, c: '#ffc4cf', b: true });
    if (D.step > 1) rows.push({ t: `함께 걸린 규칙: ${DEEP_RULES.slice(0, D.step - 1).map((q) => q.name).join(' · ')}`, c: T.textSub });
    rows.push({ t: deepGainText(D.step), c: '#9ef0c0' });
  } else if (D.open === 0) rows.push({ t: '이 던전의 나이트메어에서 3층 보스를 쓰러뜨리고 탈출하면 깊은 악몽 1단계가 열린다', c: T.textSub });
  else if (!D.party) rows.push({ t: `단계를 고르면 규칙이 하나씩 더 붙고 보상이 커진다. 3층 보스를 쓰러뜨리고 탈출하면 다음 단계가 열린다`, c: T.textSub });
  const fs = (c ? 10.5 : 11.5) * s;
  const lh = fontPx(fs, 13) + 3;
  let left = Math.max(1, Math.floor(nr.h / lh));
  let y = nr.y;
  for (const [k, q] of rows.entries()) {
    const room = Math.max(1, left - (rows.length - k - 1));
    for (const ln of wrap(ctx, q.t, nr.w, fs, q.b === true, 13).slice(0, room)) {
      if (left <= 0) return;
      txt(ctx, ln, nr.x, y, fs, q.c, { bold: q.b === true, maxPx: 13 });
      y += lh;
      left--;
    }
  }
}

/** deep: 깊은 악몽의 칸이 보이면 지금 열린 단계 (파티라서 못 고르면 -1), 안 보이면 null */
export function hitSortieModal(w: number, h: number, x: number, y: number, deep: number | null): SortieModalHit {
  const L = sortieLayout(w, h, deep !== null);
  if (!inRect(L.box, x, y)) return { kind: 'close' };
  if (inRect(L.close, x, y) || inRect(L.cancelBtn, x, y)) return { kind: 'close' };
  if (inRect(L.launchBtn, x, y)) return { kind: 'launch' };
  for (let n = 0; n < L.steps.length; n++) {
    const r = L.steps[n];
    // 칸이 좁아 위아래로 조금 넉넉하게 받는다
    if (inRect({ x: r.x - 1.5, y: r.y - 4, w: r.w + 3, h: r.h + 8 }, x, y)) return { kind: 'deep', n };
  }
  for (let i = 0; i < L.themeBtns.length; i++) {
    if (inRect(L.themeBtns[i], x, y)) return { kind: 'theme', t: THEMES[i] };
  }
  for (let i = 0; i < L.diffBtns.length; i++) {
    if (inRect(L.diffBtns[i], x, y)) return { kind: 'difficulty', d: DIFFS[i] };
  }
  return { kind: 'noop' };
}
