/// <reference types="vite/client" />
// 전투 화면 몬스터 이미지 에셋 로더·렌더러 (public/assets/monsters/<MonsterKind>.webp).
// drawMonsterArt가 처음 불릴 때 19종을 URL로 미리 불러오고, 준비된 종류만 이미지로 그린다.
// 아직 불러오는 중이거나 파일이 없는 종류는 false를 돌려 기존 도트로 그리게 한다.
// 후위 실루엣·피격 흰 번쩍임·등급 테두리는 오프스크린 캔버스('source-in')로 런타임에 만들어 캐시한다 (shadowBlur 미사용).
import type { MonsterKind } from '../sim/data';

const ALL_KINDS: Record<MonsterKind, true> = {
  goblin: true,
  skeletonArcher: true,
  ghoul: true,
  rat: true,
  spider: true,
  skeletonWarrior: true,
  orc: true,
  cultist: true,
  wraith: true,
  slime: true,
  mimic: true,
  boneKing: true,
  fleshGolem: true,
  namedGoblin: true,
  namedGhoul: true,
  namedWraith: true,
  namedOrc: true,
  stalker: true,
  rival: true,
};

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<MonsterKind, Entry>();
const tintCache = new Map<string, HTMLCanvasElement>();
const silCache = new Map<string, HTMLCanvasElement>();
const rimCache = new Map<string, HTMLCanvasElement>();
let preloaded = false;

/** GitHub Pages 하위 경로와 캐시 무효화를 반영한 이미지 주소 */
export function monsterImageUrl(kind: MonsterKind): string {
  return `${import.meta.env.BASE_URL}assets/monsters/${kind}.webp?v=${__BUILD_ID__}`;
}

function loadOne(kind: MonsterKind): void {
  if (entries.has(kind) || typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  const entry: Entry = { status: 'loading', img };
  entries.set(kind, entry);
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
  img.src = monsterImageUrl(kind);
}

/** 19종 몬스터 이미지를 한꺼번에 미리 불러오기 시작한다 (한 번만 실행) */
export function preloadMonsterImages(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const kind of Object.keys(ALL_KINDS) as MonsterKind[]) {
    loadOne(kind);
  }
}

/** 이미지 실루엣을 단색으로 칠한 오프스크린 캔버스를 만들어 캐시한다 ('source-in') */
function tintedCanvas(kind: MonsterKind, img: HTMLImageElement, color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}:${color}`;
  const hit = tintCache.get(key);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (g === null) return null;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  tintCache.set(key, c);
  return c;
}

const DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-0.71, -0.71],
  [0.71, -0.71],
  [-0.71, 0.71],
  [0.71, 0.71],
];

/** 단색 외곽 테두리 오프스크린 캔버스 (등급 테두리·후위 실루엣 테두리 공용) */
function rimCanvas(kind: MonsterKind, img: HTMLImageElement, color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}:${color}`;
  const hit = rimCache.get(key);
  if (hit !== undefined) return hit;
  const tint = tintedCanvas(kind, img, color);
  if (tint === null) return null;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (g === null) return null;
  const r = Math.max(2, Math.round(c.width * 0.012));
  for (const [dx, dy] of DIRS) {
    g.drawImage(tint, Math.round(dx * r), Math.round(dy * r));
  }
  rimCache.set(key, c);
  return c;
}

/** 후위 실루엣 오프스크린 캔버스 (외곽 테두리 + 어두운 몸체) */
function silhouetteCanvas(kind: MonsterKind, img: HTMLImageElement, rimColor: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}:${rimColor}`;
  const hit = silCache.get(key);
  if (hit !== undefined) return hit;
  const body = tintedCanvas(kind, img, '#1b1826');
  const rim = rimCanvas(kind, img, rimColor);
  if (body === null) return null;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (g === null) return null;
  if (rim !== null) g.drawImage(rim, 0, 0);
  g.drawImage(body, 0, 0);
  silCache.set(key, c);
  return c;
}

/**
 * 몬스터 이미지가 준비돼 있으면 발밑(cx, ground) 기준으로 그리고 true를 돌려준다.
 * 불러오는 중이거나 실패했으면 false를 돌려 기존 도트(drawMonsterArt)로 대신 그리게 한다.
 */
export function drawMonsterImage(
  ctx: CanvasRenderingContext2D,
  kind: MonsterKind,
  cx: number,
  ground: number,
  size: number,
  rimColor: string,
  silhouette: boolean,
  flashAlpha = 0,
  outlineColor: string | null = null,
): boolean {
  if (!preloaded) preloadMonsterImages();
  const entry = entries.get(kind);
  if (entry === undefined) return false;
  // 네트워크로 불러오는 동안에는 도트로 잠깐 그렸다가 바뀌는 깜빡임을 막고, 실패했을 때만 도트로 대체한다
  if (entry.status === 'loading') return true;
  if (entry.status !== 'ready') return false;

  const img = entry.img;
  const w = size * 1.02;
  const h = size * 1.02;
  const x = cx - w / 2;
  const y = ground - h * 0.96;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  if (silhouette) {
    const sil = silhouetteCanvas(kind, img, rimColor);
    if (sil !== null) {
      ctx.drawImage(sil, x, y, w, h);
    } else {
      ctx.drawImage(img, x, y, w, h);
    }
  } else {
    if (outlineColor !== null) {
      const rim = rimCanvas(kind, img, outlineColor);
      if (rim !== null) ctx.drawImage(rim, x, y, w, h);
    }
    ctx.drawImage(img, x, y, w, h);
    if (flashAlpha > 0.01) {
      const flash = tintedCanvas(kind, img, '#ffffff');
      if (flash !== null) {
        ctx.globalAlpha = Math.min(1, flashAlpha);
        ctx.drawImage(flash, x, y, w, h);
      }
    }
  }
  ctx.restore();
  return true;
}
