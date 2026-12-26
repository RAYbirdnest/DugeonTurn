/// <reference types="vite/client" />
// 전투 화면 몬스터 이미지 에셋 로더·렌더러 (public/assets/monsters/<MonsterKind>.webp).
// drawMonsterArt가 처음 불릴 때 19종을 URL로 미리 불러오고, 준비된 종류만 이미지로 그린다.
// 아직 불러오는 중이거나 파일이 없는 종류는 false를 돌려 기존 도트로 그리게 한다.
// 후위 실루엣·피격 흰 번쩍임·등급 테두리는 오프스크린 캔버스('source-in')로 런타임에 만들어 캐시한다 (shadowBlur 미사용).
import { assetUrl, hasAsset } from './assetUrl';
import { STAND_IN, type MonsterKind } from '../sim/data';

export type MonsterPose = 'idle' | 'attack' | 'hurt' | 'dead';

type NonIdlePose = Exclude<MonsterPose, 'idle'>;

const POSE_KINDS: Partial<Record<MonsterKind, true>> = {
  boneKing: true,
  fleshGolem: true,
  countVlad: true,
  lordMalok: true,
};

const POSE_SUFFIXES: readonly NonIdlePose[] = ['attack', 'hurt', 'dead'];

/** 전용 공격·피격·사망 일러스트를 보유한 보스 몬스터인지 여부 */
export function hasMonsterPose(kind: MonsterKind): boolean {
  return POSE_KINDS[kind] === true;
}

const ALL_KINDS: Record<MonsterKind, true> = {
  boltGuard: true,
  candleMaid: true,
  graveHound: true,
  duchessIsolde: true,
  ashShaman: true,
  chainWarden: true,
  emberWisp: true,
  boneCaller: true,
  tunnelWorm: true,
  hollowArmor: true,
  bloodBat: true,
  ashHusk: true,
  doomRinger: true,
  warlordAskar: true,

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
  cursedKnight: true,
  gargoyle: true,
  vampireNoble: true,
  banshee: true,
  lordValerian: true,
  countVlad: true,
  hellImp: true,
  hellhound: true,
  magmaGolem: true,
  abyssDemon: true,
  ashExecutioner: true,
  lordMalok: true,
};

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<MonsterKind, Entry>();
const poseEntries = new Map<string, Entry>();
const tintCache = new Map<string, HTMLCanvasElement>();
const silCache = new Map<string, HTMLCanvasElement>();
const rimCache = new Map<string, HTMLCanvasElement>();
const headCache = new Map<MonsterKind, HTMLCanvasElement>();
let preloaded = false;

/** GitHub Pages 하위 경로와 캐시 무효화를 반영한 이미지 주소 */
/** 전용 그림이 아직 없어 다른 몬스터 그림을 빌려 쓰는 종류면 덧입힐 색 */
export function standInTint(kind: MonsterKind): string | null {
  const s = STAND_IN[kind];
  return s === undefined || hasAsset(`monsters/${kind}.webp`) ? null : s.tint;
}

export function monsterImageUrl(kind: MonsterKind): string {
  return assetUrl(`monsters/${standInTint(kind) === null ? kind : (STAND_IN[kind]?.kind ?? kind)}.webp`);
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

function loadPose(kind: MonsterKind, pose: NonIdlePose): void {
  const key = `${kind}_${pose}`;
  if (poseEntries.has(key) || typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  const entry: Entry = { status: 'loading', img };
  poseEntries.set(key, entry);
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
  img.src = assetUrl(`monsters/${kind}_${pose}.webp`);
}

/** 몬스터 기본 31종 및 보스 4종 상태별 포즈(12종)를 미리 불러온다 (한 번만 실행) */
export function preloadMonsterImages(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const kind of Object.keys(ALL_KINDS) as MonsterKind[]) {
    loadOne(kind);
    if (POSE_KINDS[kind] === true) {
      for (const pose of POSE_SUFFIXES) loadPose(kind, pose);
    }
  }
}

/** 이미지 실루엣을 단색으로 칠한 오프스크린 캔버스를 만들어 캐시한다 ('source-in') */
function tintedCanvas(cacheKey: string, img: HTMLImageElement, color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${cacheKey}:${color}`;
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
function rimCanvas(cacheKey: string, img: HTMLImageElement, color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${cacheKey}:${color}`;
  const hit = rimCache.get(key);
  if (hit !== undefined) return hit;
  const tint = tintedCanvas(cacheKey, img, color);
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
function silhouetteCanvas(cacheKey: string, img: HTMLImageElement, rimColor: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${cacheKey}:${rimColor}`;
  const hit = silCache.get(key);
  if (hit !== undefined) return hit;
  const body = tintedCanvas(cacheKey, img, '#1b1826');
  const rim = rimCanvas(cacheKey, img, rimColor);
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
  pose: MonsterPose = 'idle',
): boolean {
  if (!preloaded) preloadMonsterImages();
  let entry = entries.get(kind);
  let cacheKey: string = kind;
  if (pose !== 'idle' && POSE_KINDS[kind] === true) {
    const pKey = `${kind}_${pose}`;
    const pEntry = poseEntries.get(pKey);
    if (pEntry !== undefined && pEntry.status === 'ready') {
      entry = pEntry;
      cacheKey = pKey;
    }
  }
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
    const sil = silhouetteCanvas(cacheKey, img, rimColor);
    if (sil !== null) {
      ctx.drawImage(sil, x, y, w, h);
    } else {
      ctx.drawImage(img, x, y, w, h);
    }
  } else {
    if (outlineColor !== null) {
      const rim = rimCanvas(cacheKey, img, outlineColor);
      if (rim !== null) ctx.drawImage(rim, x, y, w, h);
    }
    ctx.drawImage(img, x, y, w, h);
    if (flashAlpha > 0.01) {
      const flash = tintedCanvas(cacheKey, img, '#ffffff');
      if (flash !== null) {
        ctx.globalAlpha = Math.min(1, flashAlpha);
        ctx.drawImage(flash, x, y, w, h);
      }
    }
  }
  ctx.restore();
  return true;
}

/** 탐험 맵 원형 토큰용 몬스터별 머리 크롭 비율 (실제 알파 바운딩 박스 기준 중심 rx·ry, 반지름 rr) */
const HEAD_SPEC: Partial<Record<MonsterKind, { rx: number; ry: number; rr: number }>> = {
  goblin: { rx: 0.5, ry: 0.22, rr: 0.27 },
  skeletonArcher: { rx: 0.5, ry: 0.19, rr: 0.24 },
  ghoul: { rx: 0.5, ry: 0.22, rr: 0.27 },
  rat: { rx: 0.5, ry: 0.32, rr: 0.31 },
  spider: { rx: 0.5, ry: 0.46, rr: 0.34 },
  skeletonWarrior: { rx: 0.5, ry: 0.18, rr: 0.24 },
  orc: { rx: 0.5, ry: 0.22, rr: 0.26 },
  cultist: { rx: 0.5, ry: 0.19, rr: 0.24 },
  wraith: { rx: 0.5, ry: 0.2, rr: 0.25 },
  slime: { rx: 0.5, ry: 0.54, rr: 0.36 },
  mimic: { rx: 0.5, ry: 0.44, rr: 0.38 },
  boneKing: { rx: 0.5, ry: 0.21, rr: 0.26 },
  fleshGolem: { rx: 0.5, ry: 0.21, rr: 0.26 },
  namedGoblin: { rx: 0.5, ry: 0.22, rr: 0.27 },
  namedGhoul: { rx: 0.5, ry: 0.22, rr: 0.27 },
  namedWraith: { rx: 0.5, ry: 0.2, rr: 0.25 },
  namedOrc: { rx: 0.5, ry: 0.22, rr: 0.26 },
  stalker: { rx: 0.5, ry: 0.2, rr: 0.25 },
  rival: { rx: 0.5, ry: 0.19, rr: 0.24 },
  cursedKnight: { rx: 0.52, ry: 0.19, rr: 0.23 },
  gargoyle: { rx: 0.5, ry: 0.31, rr: 0.25 },
  vampireNoble: { rx: 0.54, ry: 0.16, rr: 0.22 },
  banshee: { rx: 0.5, ry: 0.18, rr: 0.23 },
  lordValerian: { rx: 0.54, ry: 0.18, rr: 0.23 },
  countVlad: { rx: 0.51, ry: 0.17, rr: 0.22 },
  hellImp: { rx: 0.5, ry: 0.25, rr: 0.24 },
  hellhound: { rx: 0.31, ry: 0.36, rr: 0.26 },
  magmaGolem: { rx: 0.5, ry: 0.18, rr: 0.22 },
  abyssDemon: { rx: 0.5, ry: 0.16, rr: 0.22 },
  ashExecutioner: { rx: 0.5, ry: 0.13, rr: 0.22 },
  lordMalok: { rx: 0.5, ry: 0.21, rr: 0.23 },
};

/** 몬스터 일러스트의 실제 본체 바운딩 박스(0~1 정규화)를 1회 계산한다 */
function contentBounds(img: HTMLImageElement): { x0: number; y0: number; x1: number; y1: number } {
  const fallback = { x0: 0.1, y0: 0.06, x1: 0.9, y1: 0.96 };
  if (typeof document === 'undefined') return fallback;
  try {
    const s = 96;
    const probe = document.createElement('canvas');
    probe.width = s;
    probe.height = s;
    const g = probe.getContext('2d');
    if (g === null) return fallback;
    g.drawImage(img, 0, 0, s, s);
    const data = g.getImageData(0, 0, s, s).data;
    let minX = s;
    let minY = s;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        if (data[(y * s + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return fallback;
    return { x0: minX / s, y0: minY / s, x1: (maxX + 1) / s, y1: (maxY + 1) / s };
  } catch {
    return fallback;
  }
}

/** 몬스터 머리 영역만 원형 메달로 오려낸 오프스크린 캔버스(96×96)를 1회 만들어 캐시한다 */
function headTokenCanvas(kind: MonsterKind, img: HTMLImageElement): HTMLCanvasElement | null {
  const hit = headCache.get(kind);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return null;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0) return null;

  const box = contentBounds(img);
  const bx = box.x0 * nw;
  const by = box.y0 * nh;
  const bw = Math.max(1, (box.x1 - box.x0) * nw);
  const bh = Math.max(1, (box.y1 - box.y0) * nh);
  const spec = HEAD_SPEC[kind] ?? { rx: 0.5, ry: 0.18, rr: 0.22 };
  const sr = Math.min(Math.min(nw, nh) * 0.48, Math.max(bw, bh) * spec.rr);
  const cx = Math.max(sr, Math.min(nw - sr, bx + bw * spec.rx));
  const cy = Math.max(sr, Math.min(nh - sr, by + bh * spec.ry));

  const sz = 96;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const g = c.getContext('2d');
  if (g === null) return null;

  g.save();
  g.beginPath();
  g.arc(sz / 2, sz / 2, sz / 2 - 1, 0, Math.PI * 2);
  g.clip();
  const bg = g.createRadialGradient(sz * 0.42, sz * 0.35, sz * 0.08, sz / 2, sz / 2, sz * 0.55);
  bg.addColorStop(0, '#342923');
  bg.addColorStop(1, '#14100e');
  g.fillStyle = bg;
  g.fillRect(0, 0, sz, sz);
  g.imageSmoothingEnabled = true;
  g.drawImage(img, cx - sr, cy - sr, sr * 2, sr * 2, 0, 0, sz, sz);
  g.restore();

  headCache.set(kind, c);
  return c;
}

/**
 * 탐험 맵용 몬스터 머리 원형 메달 토큰을 그린다.
 * 전투 몬스터 일러스트가 준비되지 않았으면 false를 돌려 기존 원형 폴백을 그리게 한다.
 */
export function drawMonsterHeadToken(
  ctx: CanvasRenderingContext2D,
  kind: MonsterKind,
  cx: number,
  cy: number,
  r: number,
  ringColor: string,
  ringWidth = 2,
): boolean {
  if (!preloaded) preloadMonsterImages();
  const entry = entries.get(kind);
  if (entry === undefined || entry.status !== 'ready') return false;
  const head = headTokenCanvas(kind, entry.img);
  if (head === null) return false;

  ctx.save();
  // 바닥 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.82, r * 0.88, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(head, cx - r, cy - r, r * 2, r * 2);

  // 메달 테두리 (안쪽 음영 + 상태 테두리 + 상단 미세 빛)
  ctx.strokeStyle = 'rgba(0,0,0,0.68)';
  ctx.lineWidth = ringWidth + 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = ringWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,244,218,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, r - ringWidth * 0.5 - 0.5), -Math.PI * 0.82, -Math.PI * 0.18);
  ctx.stroke();
  ctx.restore();
  return true;
}

/** 원본 그림 (아직 안 왔으면 불러오기를 시작하고 null) */
export function monsterImage(kind: MonsterKind): HTMLImageElement | null {
  const e = entries.get(kind);
  if (e === undefined) {
    loadOne(kind);
    return null;
  }
  return e.status === 'ready' ? e.img : null;
}
