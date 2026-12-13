/// <reference types="vite/client" />
// 저주받은 성('castle') 테마 타일 이미지 로더·캐시 (`public/assets/castle/*.webp`).
// 시야 밖 어두운 타일용 오프스크린 캔버스도 한 번만 만들어 재사용한다.

export type CastleAssetKey =
  | 'castle_floor_0'
  | 'castle_floor_1'
  | 'castle_floor_2'
  | 'castle_wall'
  | 'castle_wall_1'
  | 'castle_wall_top'
  | 'castle_door';

const KEYS: readonly CastleAssetKey[] = [
  'castle_floor_0',
  'castle_floor_1',
  'castle_floor_2',
  'castle_wall',
  'castle_wall_1',
  'castle_wall_top',
  'castle_door',
];

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<CastleAssetKey, Entry>();
const dimCache = new Map<CastleAssetKey, HTMLCanvasElement>();
let preloaded = false;

export function castleImageUrl(key: CastleAssetKey): string {
  return `${import.meta.env.BASE_URL}assets/castle/${key}.webp?v=${__BUILD_ID__}`;
}

function loadOne(key: CastleAssetKey): void {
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
  img.src = castleImageUrl(key);
}

export function preloadCastleImages(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const key of KEYS) loadOne(key);
}

export function getCastleImage(key: CastleAssetKey): HTMLImageElement | null {
  if (!preloaded) preloadCastleImages();
  const entry = entries.get(key);
  if (entry === undefined || entry.status !== 'ready') return null;
  return entry.img;
}

export function getCastleImageDim(key: CastleAssetKey): HTMLCanvasElement | null {
  const hit = dimCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return null;
  const img = getCastleImage(key);
  if (img === null) return null;
  const w = img.naturalWidth || 128;
  const h = img.naturalHeight || 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g === null) return null;
  g.drawImage(img, 0, 0, w, h);
  g.fillStyle = 'rgba(8,6,12,0.56)';
  g.fillRect(0, 0, w, h);
  dimCache.set(key, c);
  return c;
}
