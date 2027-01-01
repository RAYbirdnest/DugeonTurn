// 1인칭 화면의 몬스터 모습 (v7.9.1): 보는 쪽에 따라 앞 · 옆 · 뒤, 하는 일에 따라 공격 · 피격 · 쓰러짐.
// public/assets/monsters/<종류>_side · _back · _attack · _hurt · _dead.webp가 있으면 그 그림을 쓴다 (옆모습은 오른쪽을 본다).
// 없으면 앞모습 그림을 둥근 몸처럼 돌려서 비스듬한 모습과 등 돌린 그림자를 만든다.
import type { MonsterKind } from '../sim/data';
import { hasAsset } from './assetUrl';
import { propImage } from './props';

export type MonView = 'side' | 'back' | 'attack' | 'hurt' | 'dead';
type Pic = HTMLImageElement | HTMLCanvasElement;
export interface Look {
  img: Pic;
  /** 어둡게 칠한 그림을 다시 쓰는 이름 */
  tag: string;
  /** 좌우를 뒤집어 그린다 */
  flip: 1 | -1;
  /** 그림마다 몸 크기가 다른 만큼 키운다 · 돌아선 만큼 좁아진다 */
  scale: number;
  squash: number;
}

const pathOf = (kind: MonsterKind, v: MonView): string => `monsters/${kind}_${v}.webp`;
export const hasView = (kind: MonsterKind, v: MonView): boolean => hasAsset(pathOf(kind, v));
/** 같은 512 칸 안에서 몸이 작게 그려진 그림 */
const GROW: Record<string, number> = { countVlad_attack: 1.14, countVlad_hurt: 1.06, lordMalok_attack: 1.2, lordMalok_hurt: 1.2, boneKing_attack: 1.08, orc_attack: 1.17, skeletonWarrior_attack: 1.2, abyssDemon_attack: 1.1, warlordAskar_attack: 1.14, lordValerian_attack: 1.16, ashExecutioner_attack: 1.15, namedOrc_attack: 1.14 };

const warmed = new Set<MonsterKind>();
/** 이 층에 있는 몬스터의 다른 모습을 미리 받아 둔다 */
export function warmViews(kind: MonsterKind): void {
  if (warmed.has(kind)) return;
  warmed.add(kind);
  for (const v of ['side', 'back', 'attack', 'hurt', 'dead'] as const) if (hasView(kind, v)) propImage(pathOf(kind, v));
}

// ---- 앞모습 한 장으로 몸 돌리기 --------------------------------------------------------

const STEP = 8;
const MOST = 56;
const SIZE = 400;
const KEEP = 28;
const made = new Map<string, HTMLCanvasElement>();
function remember(key: string, build: () => HTMLCanvasElement | null): HTMLCanvasElement | null {
  const hit = made.get(key);
  if (hit !== undefined) {
    // 최근에 쓴 것을 뒤로 옮겨 오래된 것부터 버린다
    made.delete(key);
    made.set(key, hit);
    return hit;
  }
  const c = build();
  if (c === null) return null;
  made.set(key, c);
  if (made.size > KEEP) made.delete(made.keys().next().value as string);
  return c;
}

/** 몸통이 앞으로 불룩하다고 보고 deg만큼 돌린다 (양수면 화면 오른쪽을 본다): 돌아선 쪽은 좁아지고 그늘진다 */
function turned(img: Pic, deg: number): HTMLCanvasElement | null {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalWidth' in img ? img.naturalHeight : img.height;
  const c = document.createElement('canvas');
  c.height = SIZE;
  c.width = Math.round((SIZE * iw) / ih);
  const g = c.getContext('2d');
  if (g === null) return null;
  const th = (deg * Math.PI) / 180;
  const cos = 1 - (1 - Math.cos(th)) * 0.72;
  const sin = Math.sin(th);
  const W = c.width;
  const at = (s: number): number => W / 2 + (W / 2) * (s * cos + 0.3 * sin * (1 - s * s));
  // 화면의 한 칸마다 그림의 어디가 오는지 거꾸로 푼다
  const back = (x: number): number => {
    const u = (x - W / 2) / (W / 2);
    const a = -0.3 * sin;
    const k = u + a;
    if (Math.abs(a) < 1e-4) return k / cos;
    return (-cos + Math.sqrt(Math.max(0, cos * cos + 4 * a * k))) / (2 * a);
  };
  const x0 = Math.max(0, Math.ceil(at(-1)));
  const x1 = Math.min(W, Math.floor(at(1)));
  g.imageSmoothingQuality = 'high';
  for (let x = x0; x < x1; x++) {
    const s0 = back(x);
    const s1 = back(x + 1);
    const sx = ((s0 + 1) / 2) * iw;
    const sw = Math.max(0.5, ((s1 - s0) / 2) * iw);
    if (!Number.isFinite(sx) || sx < 0 || sx + sw > iw) continue;
    // 가까운 쪽은 조금 크게
    const grow = 1 - 0.05 * sin * s0;
    const foot = SIZE * 0.96;
    g.drawImage(img, sx, 0, sw, ih, x, foot - foot * grow, 1, SIZE * grow);
  }
  g.globalCompositeOperation = 'source-atop';
  // 돌아선 쪽의 그늘
  const lg = g.createLinearGradient(at(-1), 0, at(1), 0);
  const far = Math.min(0.6, Math.abs(sin) * 0.62);
  lg.addColorStop(0, `rgba(8,5,3,${sin < 0 ? far : 0})`);
  lg.addColorStop(0.5, `rgba(8,5,3,${far * 0.12})`);
  lg.addColorStop(1, `rgba(8,5,3,${sin > 0 ? far : 0})`);
  g.fillStyle = lg;
  g.fillRect(0, 0, W, SIZE);
  return c;
}

/** 등 돌린 모습: 뒤에서 본 윤곽은 앞모습의 거울이다. 얼굴이 보이지 않게 그늘로 덮고 한쪽 가장자리에만 빛을 준다 */
function backed(img: Pic): HTMLCanvasElement | null {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalWidth' in img ? img.naturalHeight : img.height;
  const c = document.createElement('canvas');
  c.height = SIZE;
  c.width = Math.round((SIZE * iw) / ih);
  const rim = document.createElement('canvas');
  rim.width = c.width;
  rim.height = c.height;
  const g = c.getContext('2d');
  const q = rim.getContext('2d');
  if (g === null || q === null) return null;
  g.translate(c.width, 0);
  g.scale(-1, 1);
  g.drawImage(img, 0, 0, c.width, c.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(20,14,10,0.84)';
  g.fillRect(0, 0, c.width, c.height);
  q.drawImage(c, 0, 0);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = '#d8a468';
  q.fillRect(0, 0, c.width, c.height);
  q.globalCompositeOperation = 'destination-out';
  q.drawImage(c, 3, 3);
  g.globalAlpha = 0.55;
  g.drawImage(rim, 0, 0);
  g.globalAlpha = 1;
  return c;
}

/**
 * 지금 보여 줄 모습. deg0은 몸이 향한 쪽 (0은 나를 봄 · 양수는 화면 오른쪽 · 180은 등을 돌림),
 * twist는 때리고 맞을 때 몸을 비트는 정도, name은 그림의 이름(어둡게 칠한 그림을 나눠 쓰는 열쇠)이다.
 */
export function monsterLook(kind: MonsterKind | null, front: Pic, name: string, deg0: number, twist: number, pose: 'attack' | 'hurt' | 'dead' | null): Look {
  // 점액은 앞뒤가 없다
  const deg = kind === 'slime' ? 0 : deg0;
  const away = Math.abs(deg);
  const plain: Look = { img: front, tag: name, flip: 1, scale: 1, squash: 1 };
  const file = (v: MonView): Look | null => {
    if (kind === null || !hasView(kind, v)) return null;
    const img = propImage(pathOf(kind, v));
    return img === null ? null : { img, tag: `${kind}_${v}`, flip: 1, scale: GROW[`${kind}_${v}`] ?? 1, squash: 1 };
  };
  if (pose === 'dead') {
    const d = file('dead');
    if (d !== null) return d;
  }
  if (pose !== null && pose !== 'dead' && away < 60) {
    const p = file(pose);
    if (p !== null) return p;
  }
  if (away >= 50) {
    const v = away > 130 ? 'back' : 'side';
    const p = file(v);
    if (p !== null) return { ...p, flip: v === 'side' && deg < 0 ? -1 : 1 };
  }
  if (typeof document === 'undefined') return plain;
  if (away > 105) {
    const c = remember(`${name}|back`, () => backed(front));
    return c === null ? plain : { img: c, tag: `${name}|back`, flip: 1, scale: 1, squash: away > 150 ? 1 : 0.84 };
  }
  const n = Math.round(Math.max(-MOST, Math.min(MOST, deg + twist)) / STEP) * STEP;
  if (n === 0) return plain;
  const key = `${name}|${n}`;
  const c = remember(key, () => turned(front, n));
  return c === null ? plain : { img: c, tag: key, flip: 1, scale: 1, squash: away > 78 ? 0.9 : 1 };
}
