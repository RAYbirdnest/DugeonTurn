/// <reference types="vite/client" />
// 탐험 화면 던전 지형 타일(7종)·오브젝트(7종) 에셋 로더 및 원형 메달 토큰 렌더러.
// 앱 시작 시 미리 불러오고, 시야 밖(탐험 완료) 타일은 1회 오프스크린 캐시로 어둡게 저장해
// 매 프레임 필터나 shadowBlur 없이 drawImage 한 번으로 빠르게 그린다.
import { assetUrl } from './assetUrl';
import type { ClassId } from '../sim/data';
import { lookupHeroPortrait } from './portraitImages';

export type DungeonAssetKey =
  | 'floor_0'
  | 'floor_1'
  | 'floor_2'
  | 'wall'
  | 'wall_top'
  | 'door'
  | 'portal'
  | 'chest'
  | 'chest_vault'
  | 'chest_hidden'
  | 'chest_empty'
  | 'corpse'
  | 'pile'
  | 'site';

const ALL_KEYS: readonly DungeonAssetKey[] = [
  'floor_0',
  'floor_1',
  'floor_2',
  'wall',
  'wall_top',
  'door',
  'portal',
  'chest',
  'chest_vault',
  'chest_hidden',
  'chest_empty',
  'corpse',
  'pile',
  'site',
];

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<DungeonAssetKey, Entry>();
const dimCache = new Map<DungeonAssetKey, HTMLCanvasElement>();
let preloaded = false;

/** GitHub Pages 하위 경로와 캐시 무효화를 반영한 던전 에셋 주소 */
export function dungeonImageUrl(key: DungeonAssetKey): string {
  return assetUrl(`dungeon/${key}.webp`);
}

function loadOne(key: DungeonAssetKey): void {
  if (entries.has(key) || typeof Image === 'undefined') return;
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
  img.src = dungeonImageUrl(key);
}

/** 던전 타일·오브젝트 14종을 미리 불러온다 (한 번만 실행) */
export function preloadDungeonImages(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const key of ALL_KEYS) loadOne(key);
}

/** 준비된 던전 에셋 이미지 반환 (미로드·오류 시 null) */
export function getDungeonImage(key: DungeonAssetKey): HTMLImageElement | null {
  if (!preloaded) preloadDungeonImages();
  const entry = entries.get(key);
  if (entry === undefined || entry.status !== 'ready') return null;
  return entry.img;
}

/** 시야 밖(탐험 완료)용 어두운 던전 에셋 캐시 반환 (투명 영역은 그대로 유지) */
export function getDungeonImageDim(key: DungeonAssetKey): HTMLCanvasElement | HTMLImageElement | null {
  const img = getDungeonImage(key);
  if (img === null) return null;
  const hit = dimCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return img;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (g === null) return img;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(8,6,5,0.62)';
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  dimCache.set(key, c);
  return c;
}

/** 원형 메달 토큰 테두리 (안쪽 음영 + 바깥 색 링 + 상단 미세 빛) */
export function drawCircleTokenFrame(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ringColor: string,
  ringWidth: number,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = ringWidth + 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = ringWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,244,218,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, r - ringWidth * 0.5 - 0.5), -Math.PI * 0.82, -Math.PI * 0.18);
  ctx.stroke();
  ctx.restore();
}

/**
 * 탐험 맵용 영웅·파티원 원형 메달 토큰.
 * 이미 선로딩된 직업 초상화 일러스트(public/assets/portraits/*.webp)를 원형 클립해 그린다.
 * 아직 준비 전이거나 실패하면 false를 돌려 기존 원형 폴백을 그리게 한다.
 */
export function drawHeroToken(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  classId: ClassId,
  ringColor: string,
  ringWidth = 2,
  advPortrait?: number,
): boolean {
  const looked = lookupHeroPortrait(classId, 'idle', advPortrait);
  if (looked.state !== 'ready') return false;

  ctx.save();
  // 바닥 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.82, r * 0.88, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // 원형 클립 안에 초상화 일러스트
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#181311';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.imageSmoothingEnabled = true;
  const drawSize = r * 2.16;
  ctx.drawImage(looked.img, cx - drawSize / 2, cy - drawSize * 0.48, drawSize, drawSize);
  ctx.restore();

  drawCircleTokenFrame(ctx, cx, cy, r, ringColor, ringWidth);
  return true;
}
