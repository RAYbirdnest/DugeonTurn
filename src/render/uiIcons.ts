/// <reference types="vite/client" />
// 로비 UI 다크 판타지 손그림 아이콘 로더 (public/assets/ui/<key>.webp).
import type { Rect } from './layout';

export type UiIconKey =
  | 'helm'
  | 'chest'
  | 'camp'
  | 'coin'
  | 'scale'
  | 'guild'
  | 'gear'
  | 'news'
  | 'quest'
  | 'training'
  | 'dungeon'
  | 'swords';

const ALL_UI_ICONS: readonly UiIconKey[] = [
  'helm',
  'chest',
  'camp',
  'coin',
  'scale',
  'guild',
  'gear',
  'news',
  'quest',
  'training',
  'dungeon',
  'swords',
];

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<UiIconKey, Entry>();
let preloaded = false;

export function uiIconUrl(key: UiIconKey): string {
  return `${import.meta.env.BASE_URL}assets/ui/${key}.webp?v=${__BUILD_ID__}`;
}

function loadOne(key: UiIconKey): Entry | null {
  const existing = entries.get(key);
  if (existing !== undefined) return existing;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  const entry: Entry = { status: 'loading', img };
  entries.set(key, entry);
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
  img.src = uiIconUrl(key);
  return entry;
}

/** 앱 시작 시 로비 UI 아이콘 12종을 백그라운드로 미리 불러온다 */
export function preloadUiIcons(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const key of ALL_UI_ICONS) loadOne(key);
}

/** 로드 완료된 UI 아이콘 이미지를 반환한다 (미완료/오류 시 null) */
export function lookupUiIcon(key: UiIconKey): HTMLImageElement | null {
  const entry = loadOne(key);
  return entry !== null && entry.status === 'ready' ? entry.img : null;
}

/**
 * UI 아이콘을 사각형 r 안에 원본 비율(contain)로 선명하게 그린다.
 * 아직 로딩 중이면 false를 반환해 호출부가 기존 벡터/텍스트 폴백을 그릴 수 있게 한다.
 */
export function drawUiIcon(ctx: CanvasRenderingContext2D, key: UiIconKey, r: Rect, pad = 0): boolean {
  const img = lookupUiIcon(key);
  if (img === null) return false;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0) return false;
  const availW = Math.max(4, r.w - pad * 2);
  const availH = Math.max(4, r.h - pad * 2);
  const scale = Math.min(availW / nw, availH / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  const dx = r.x + (r.w - dw) / 2;
  const dy = r.y + (r.h - dh) / 2;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

/** 중심 좌표 (cx, cy)와 크기 size 기준으로 UI 아이콘을 그린다 */
export function drawUiIconAt(ctx: CanvasRenderingContext2D, key: UiIconKey, cx: number, cy: number, size: number): boolean {
  return drawUiIcon(ctx, key, { x: cx - size / 2, y: cy - size / 2, w: size, h: size }, 0);
}
