// 포트레이트: 직업 5종·상인 3종 손그림 WebP 일러스트 우선 렌더링 + 체력 단계별 핏빛 비네트·피격/회복·쓰러짐 연출.
// 일러스트 파일 로드 실패 시에만 24×24 픽셀 도트로 폴백한다.
import type { MerchantId } from '../merchants';
import type { ClassId } from '../sim/data';
import type { Rect } from './layout';
import { monsterImageUrl } from './monsterImages';
import { lookupExtraPortrait, lookupHeroPortrait, lookupJewelerPortrait, lookupNpcPortrait, type HeroPortraitState } from './portraitImages';

const N = 24;
type Grid = string[][];

const PALETTE: Record<string, string> = {
  k: '#140f14', // 윤곽
  H: '#4f5361', // 투구 어두운 면
  h: '#868c9c', // 투구
  g: '#c9ced9', // 투구 반짝임
  G: '#5d6270', // 목 보호대
  s: '#d9a27a', // 피부
  S: '#b07a56', // 피부 그림자
  d: '#5a3a2a', // 눈썹
  b: '#4a3426', // 수염 자국
  w: '#f2efe6', // 흰자·이
  m: '#5a1c1c', // 입
  r: '#b0181c', // 피
  R: '#640a0c', // 굳은 피
  v: '#6c3d7d', // 멍
  x: '#2a2026', // 쓰러짐 눈
  I: '#e8dfc4',
  i: '#b8aa88',
  B: '#7a4024',
  D: '#4e2614',
  L: '#6e4930',
  l: '#472d1c',
  p: '#3f3154',
  P: '#281e38',
  c: '#5b4b72',
  M: '#221c2a',
  a: '#383044',
  e: '#e8c4a0',
  E: '#c9a07c',
  f: '#2f6b3a',
  F: '#1f4a28',
  o: '#e0702a',
  O: '#a9481a',
  t: '#d0d0d0',
  T: '#9a9a9a',
  u: '#3c5a8a',
  U: '#26406a',
  n: '#3a8a4a',
  y: '#f0c040',
};

function grid(): Grid {
  return Array.from({ length: N }, () => Array<string>(N).fill('.'));
}

function rect(g: Grid, x0: number, y0: number, x1: number, y1: number, c: string): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (y >= 0 && y < N && x >= 0 && x < N) g[y][x] = c;
    }
  }
}

function dots(g: Grid, pts: readonly (readonly [number, number])[], c: string): void {
  for (const [x, y] of pts) {
    if (y >= 0 && y < N && x >= 0 && x < N) g[y][x] = c;
  }
}

function paint(ctx: CanvasRenderingContext2D, g: Grid, r: Rect): void {
  const cell = Math.min(r.w, r.h) / N;
  const ox = r.x + (r.w - cell * N) / 2;
  const oy = r.y + (r.h - cell * N) / 2;
  const at = (i: number, o: number): number => Math.round(o + i * cell);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let c = g[y][x];
      if (c === '.') {
        const near =
          (y > 0 && g[y - 1][x] !== '.') ||
          (y < N - 1 && g[y + 1][x] !== '.') ||
          (x > 0 && g[y][x - 1] !== '.') ||
          (x < N - 1 && g[y][x + 1] !== '.');
        if (!near) continue;
        c = 'k';
      }
      ctx.fillStyle = PALETTE[c] ?? c;
      ctx.fillRect(at(x, ox), at(y, oy), at(x + 1, ox) - at(x, ox), at(y + 1, oy) - at(y, oy));
    }
  }
}

export interface HeroFaceState {
  hp: number;
  maxHp: number;
  /** 마지막으로 맞은 뒤 지난 시간(ms). 0~420ms는 피격 표정 */
  hurtAge: number;
  /** 마지막으로 회복한 뒤 지난 시간(ms) */
  healAge: number;
  /** 마지막으로 공격·스킬·반격한 뒤 지난 시간(ms). 0~550ms는 공격 표정 */
  attackAge?: number;
  now: number;
  /** 직업 (생략하면 전사) */
  classId?: ClassId;
  /** 모험가 초상 번호 (모험가일 때만) */
  advPortrait?: number;
  /** v1.8 조력자 일러스트 키 (portraits/<키>.webp가 있으면 그 그림) */
  npcKey?: string;
}

/** 체력 단계: 0 멀쩡 · 1 긁힘 · 2 멍과 피 · 3 피범벅 · 4 빈사 · 5 쓰러짐 */
export function damageStage(hp: number, maxHp: number): number {
  if (hp <= 0) return 5;
  const r = hp / Math.max(1, maxHp);
  return r > 0.8 ? 0 : r > 0.6 ? 1 : r > 0.4 ? 2 : r > 0.2 ? 3 : 4;
}

function warriorBase(): Grid {
  const g = grid();
  rect(g, 8, 1, 15, 1, 'h');
  rect(g, 6, 2, 17, 2, 'h');
  rect(g, 5, 3, 18, 5, 'h');
  rect(g, 4, 6, 19, 6, 'H');
  rect(g, 7, 2, 9, 3, 'g');
  rect(g, 6, 4, 6, 5, 'g');
  rect(g, 4, 7, 6, 15, 'H');
  rect(g, 17, 7, 19, 15, 'H');
  rect(g, 5, 7, 5, 14, 'h');
  rect(g, 18, 7, 18, 14, 'h');
  rect(g, 7, 7, 16, 16, 's');
  rect(g, 8, 17, 15, 18, 's');
  rect(g, 9, 19, 14, 19, 's');
  rect(g, 15, 8, 16, 16, 'S');
  rect(g, 14, 17, 15, 18, 'S');
  rect(g, 11, 6, 12, 11, 'h');
  rect(g, 11, 6, 11, 10, 'g');
  rect(g, 11, 12, 12, 13, 'S');
  dots(g, [[8, 17], [10, 17], [12, 18], [14, 17], [9, 18], [11, 19], [13, 19], [15, 18]], 'b');
  rect(g, 6, 20, 17, 23, 'G');
  rect(g, 7, 20, 16, 20, 'h');
  return g;
}

function barbarianBase(): Grid {
  const g = grid();
  dots(g, [[2, 2], [2, 3], [3, 3], [3, 4], [4, 4], [4, 5], [5, 5]], 'I');
  dots(g, [[3, 5], [4, 6], [5, 6]], 'i');
  dots(g, [[21, 2], [21, 3], [20, 3], [20, 4], [19, 4], [19, 5], [18, 5]], 'I');
  dots(g, [[20, 5], [19, 6], [18, 6]], 'i');
  rect(g, 8, 2, 15, 2, 'H');
  rect(g, 6, 3, 17, 5, 'H');
  rect(g, 5, 5, 18, 6, 'h');
  rect(g, 11, 2, 12, 6, 'g');
  dots(g, [[7, 6], [10, 6], [13, 6], [16, 6]], 'g');
  rect(g, 5, 7, 6, 14, 'B');
  rect(g, 17, 7, 18, 14, 'D');
  rect(g, 7, 7, 16, 15, 's');
  rect(g, 15, 8, 16, 14, 'S');
  rect(g, 11, 11, 12, 13, 'S');
  dots(g, [[9, 7], [9, 8]], 'S');
  rect(g, 6, 14, 17, 18, 'B');
  rect(g, 7, 19, 16, 20, 'B');
  rect(g, 9, 21, 14, 21, 'D');
  dots(g, [[7, 16], [10, 17], [13, 18], [16, 16], [15, 19], [11, 20], [8, 19]], 'D');
  rect(g, 4, 20, 19, 23, 'L');
  rect(g, 5, 22, 18, 23, 'l');
  dots(g, [[6, 20], [9, 21], [14, 21], [17, 20], [11, 22]], 'i');
  return g;
}

function rogueBase(): Grid {
  const g = grid();
  rect(g, 10, 1, 13, 1, 'p');
  rect(g, 7, 2, 16, 3, 'p');
  rect(g, 5, 4, 18, 6, 'p');
  rect(g, 4, 7, 6, 18, 'P');
  rect(g, 17, 7, 19, 18, 'P');
  rect(g, 7, 5, 16, 6, 'c');
  rect(g, 6, 7, 6, 16, 'c');
  rect(g, 17, 7, 17, 16, 'c');
  rect(g, 7, 7, 16, 13, 's');
  rect(g, 7, 7, 16, 8, 'S');
  rect(g, 15, 9, 16, 13, 'S');
  rect(g, 7, 13, 16, 18, 'M');
  rect(g, 8, 19, 15, 19, 'M');
  dots(g, [[9, 14], [10, 14], [11, 15], [12, 15], [13, 14], [14, 14], [9, 17], [14, 17]], 'a');
  rect(g, 5, 20, 18, 23, 'P');
  rect(g, 8, 20, 15, 21, 'p');
  dots(g, [[11, 21], [12, 21]], 'y');
  return g;
}

function rangerBase(): Grid {
  const g = grid();
  rect(g, 9, 1, 14, 1, 'f');
  rect(g, 6, 2, 17, 5, 'f');
  rect(g, 5, 6, 18, 6, 'F');
  rect(g, 4, 7, 6, 17, 'F');
  rect(g, 17, 7, 19, 17, 'F');
  rect(g, 7, 7, 16, 16, 's');
  rect(g, 8, 17, 15, 18, 's');
  rect(g, 9, 19, 14, 19, 's');
  rect(g, 15, 8, 16, 16, 'S');
  rect(g, 11, 12, 12, 13, 'S');
  rect(g, 5, 20, 18, 23, 'L');
  rect(g, 8, 20, 15, 21, 'f');
  dots(g, [[11, 21], [12, 21]], 'y');
  return g;
}

function mageBase(): Grid {
  const g = grid();
  rect(g, 11, 1, 13, 2, 'u');
  rect(g, 9, 3, 15, 4, 'u');
  rect(g, 7, 5, 17, 5, 'U');
  rect(g, 4, 6, 19, 7, 'U');
  rect(g, 6, 5, 17, 5, 'y');
  dots(g, [[11, 5], [12, 5]], '#72d8ff');
  rect(g, 5, 8, 6, 16, 'P');
  rect(g, 17, 8, 18, 16, 'P');
  rect(g, 7, 8, 16, 16, 's');
  rect(g, 8, 17, 15, 18, 's');
  rect(g, 9, 19, 14, 19, 's');
  rect(g, 15, 9, 16, 16, 'S');
  rect(g, 11, 12, 12, 13, 'S');
  rect(g, 4, 20, 19, 23, 'U');
  rect(g, 7, 20, 16, 21, 'u');
  dots(g, [[11, 21], [12, 21]], 'y');
  dots(g, [[11, 22], [12, 22]], '#72d8ff');
  return g;
}

function heroBase(classId: ClassId): Grid {
  switch (classId) {
    case 'barbarian':
      return barbarianBase();
    case 'rogue':
      return rogueBase();
    case 'ranger':
      return rangerBase();
    case 'mage':
      return mageBase();
    default:
      return warriorBase();
  }
}

const WOUNDS: readonly (readonly (readonly [number, number, string])[])[] = [
  [],
  [[8, 13, 'r'], [8, 14, 'r'], [15, 9, 'S']],
  [[13, 7, 'r'], [13, 8, 'r'], [14, 9, 'R'], [14, 12, 'v'], [15, 12, 'v'], [16, 12, 'v'], [16, 11, 'v']],
  [[7, 9, 'r'], [7, 10, 'r'], [7, 12, 'R'], [7, 13, 'r'], [7, 15, 'r'], [11, 14, 'r'], [12, 14, 'r'], [12, 15, 'R'], [9, 7, 'r'], [10, 8, 'R']],
  [[9, 16, 'r'], [9, 17, 'r'], [10, 18, 'R'], [14, 16, 'R'], [14, 17, 'r'], [15, 17, 'r'], [13, 17, 'r'], [13, 18, 'r'], [8, 11, 'v'], [16, 14, 'r'], [16, 15, 'R'], [10, 19, 'r']],
];

const bloodVigCache = new Map<number, HTMLCanvasElement>();

/** 체력 손상 단계(1~4) 핏빛 비네트 64×64 오프스크린 캐시 (매 프레임 createRadialGradient 제거) */
function bloodVignetteTex(stage: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || stage < 1 || stage > 4) return null;
  let c = bloodVigCache.get(stage);
  if (c === undefined) {
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g !== null) {
      const vig = g.createRadialGradient(32, 32, 64 * 0.72 * 0.35, 32, 32, 64 * 0.72);
      vig.addColorStop(0, 'rgba(140, 12, 16, 0)');
      vig.addColorStop(1, `rgba(155, 14, 18, ${(0.12 * stage).toFixed(2)})`);
      g.fillStyle = vig;
      g.fillRect(0, 0, 64, 64);
    }
    bloodVigCache.set(stage, c);
  }
  return c;
}

/** 플레이어 얼굴: WebP 손그림 일러스트 우선 렌더링 + 체력 단계별 핏빛 비네트·피격/회복·쓰러짐 연출 */
export function drawHeroFace(ctx: CanvasRenderingContext2D, r: Rect, st: HeroFaceState): void {
  const cls: ClassId = st.classId ?? 'warrior';
  const stage = damageStage(st.hp, st.maxHp);
  const dead = stage === 5;
  const flinch = !dead && st.hurtAge < 420;
  const atkAge = st.attackAge ?? 9999;
  const attacking = !dead && !flinch && atkAge < 550;
  const faceState: HeroPortraitState = dead ? 'dead' : flinch ? 'hurt' : attacking ? 'attack' : 'idle';
  const extra = st.npcKey !== undefined ? lookupExtraPortrait(st.npcKey) : null;
  const looked = extra !== null && extra.state !== 'error' ? extra : lookupHeroPortrait(cls, faceState, st.advPortrait);

  if (looked.state === 'loading') {
    ctx.fillStyle = '#1a1512';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    return;
  }

  if (looked.state === 'ready') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    if (attacking) {
      const punch = 1 + 0.06 * (1 - atkAge / 550);
      const cx = r.x + r.w * 0.5;
      const cy = r.y + r.h * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(punch, punch);
      ctx.translate(-cx, -cy);
    }
    ctx.drawImage(looked.img, r.x, r.y, r.w, r.h);

    if (dead) {
      ctx.fillStyle = 'rgba(10, 8, 12, 0.24)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } else if (stage >= 1) {
      const tex = bloodVignetteTex(stage);
      if (tex !== null) {
        ctx.drawImage(tex, r.x, r.y, r.w, r.h);
      } else {
        ctx.fillStyle = `rgba(155, 14, 18, ${(0.08 * stage).toFixed(2)})`;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    if (flinch) {
      ctx.fillStyle = `rgba(255,40,40,${0.26 * (1 - st.hurtAge / 420)})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } else if (attacking && atkAge < 220) {
      ctx.fillStyle = `rgba(255,224,132,${0.22 * (1 - atkAge / 220)})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } else if (st.healAge < 500) {
      ctx.fillStyle = `rgba(80,220,120,${0.3 * (1 - st.healAge / 500)})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    ctx.restore();
    return;
  }

  // 일러스트 로드 실패(error) 시에만 24×24 도트 폴백
  const g = heroBase(cls);
  const masked = cls === 'rogue';
  if (stage >= 4) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (g[y][x] === 's') g[y][x] = dead ? '#a89a90' : '#c8a088';
      }
    }
  }
  for (let k = 1; k <= Math.min(stage, 4); k++) {
    for (const [x, y, c] of WOUNDS[k]) g[y][x] = c;
  }
  if (flinch || stage >= 3 || cls === 'barbarian') {
    dots(g, [[7, 9], [8, 9], [9, 10], [14, 10], [15, 9], [16, 9]], cls === 'barbarian' ? 'D' : 'd');
  } else {
    rect(g, 7, 9, 9, 9, 'd');
    rect(g, 14, 9, 16, 9, 'd');
  }
  if (dead) {
    dots(g, [[7, 10], [9, 10], [8, 11], [7, 12], [9, 12], [14, 10], [16, 10], [15, 11], [14, 12], [16, 12]], 'x');
  } else if (flinch) {
    rect(g, 7, 11, 9, 11, 'd');
    rect(g, 14, 11, 16, 11, 'd');
  } else {
    const t = st.now % 2600;
    const look = t < 1400 ? 0 : t < 2000 ? -1 : t < 2300 ? 0 : 1;
    rect(g, 7, 10, 9, 11, 'w');
    rect(g, 14, 10, 16, 11, 'w');
    const pupil = cls === 'rogue' ? '#7b4ad8' : cls === 'ranger' ? '#2c6b36' : cls === 'mage' ? '#4cc8ff' : '#1d1a20';
    dots(g, [[8 + look, 10], [8 + look, 11], [15 + look, 10], [15 + look, 11]], pupil);
    if (stage >= 3) rect(g, 14, 10, 16, 10, 'v');
    if (stage >= 4) rect(g, 7, 10, 9, 10, 'S');
  }
  if (!masked) {
    const my = cls === 'barbarian' ? 15 : 16;
    if (dead) rect(g, 10, my, 13, my, 'm');
    else if (flinch) {
      rect(g, 9, my - 1, 14, my, 'm');
      rect(g, 10, my - 1, 13, my - 1, 'w');
    } else if (stage >= 3) {
      rect(g, 10, my, 13, my, 'm');
      dots(g, [[11, my], [12, my]], 'w');
    } else {
      rect(g, 10, my, 13, my, 'm');
    }
  }
  paint(ctx, g, r);
  if (flinch) {
    ctx.fillStyle = `rgba(255,40,40,${0.35 * (1 - st.hurtAge / 400)})`;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  } else if (st.healAge < 500) {
    ctx.fillStyle = `rgba(80,220,120,${0.3 * (1 - st.healAge / 500)})`;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
}

/** 얼굴 칸 배경 (어두운 틀, 위험할수록 붉게) */
export function drawFaceFrame(ctx: CanvasRenderingContext2D, r: Rect, hp: number, maxHp: number, now: number): void {
  const stage = damageStage(hp, maxHp);
  const pulse = stage >= 4 && stage < 5 ? 0.25 + 0.2 * Math.sin(now / 160) : 0;
  ctx.fillStyle = stage >= 5 ? '#1a0c0c' : `rgba(${20 + stage * 18 + pulse * 120},14,20,1)`;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = stage >= 4 ? `rgba(255,70,70,${0.6 + pulse})` : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}

function npcGrid(id: MerchantId, blink: boolean): Grid {
  const g = grid();
  switch (id) {
    case 'potion': {
      rect(g, 7, 1, 16, 2, 'f');
      rect(g, 5, 3, 18, 6, 'f');
      rect(g, 4, 7, 6, 18, 'F');
      rect(g, 17, 7, 19, 18, 'F');
      rect(g, 7, 6, 16, 16, 'e');
      rect(g, 8, 17, 15, 18, 'e');
      rect(g, 10, 19, 13, 19, 'e');
      rect(g, 15, 7, 16, 16, 'E');
      dots(g, [[3, 9], [2, 8], [3, 10], [20, 9], [21, 8], [20, 10]], 'e');
      rect(g, 7, 6, 16, 6, 'y');
      rect(g, 7, 9, 9, 9, 'd');
      rect(g, 14, 9, 16, 9, 'd');
      if (blink) {
        rect(g, 7, 11, 9, 11, 'd');
        rect(g, 14, 11, 16, 11, 'd');
      } else {
        rect(g, 7, 10, 9, 11, 'w');
        rect(g, 14, 10, 16, 11, 'w');
        dots(g, [[8, 10], [8, 11], [15, 10], [15, 11]], 'n');
      }
      rect(g, 11, 12, 12, 13, 'E');
      dots(g, [[10, 15], [13, 15]], 'm');
      rect(g, 11, 16, 12, 16, 'm');
      rect(g, 6, 20, 17, 23, 'f');
      rect(g, 11, 20, 12, 21, 'y');
      break;
    }
    case 'weapon': {
      rect(g, 8, 2, 15, 2, 's');
      rect(g, 6, 3, 17, 16, 's');
      rect(g, 15, 4, 17, 15, 'S');
      dots(g, [[8, 4], [9, 3], [13, 5]], 'S');
      rect(g, 5, 8, 5, 12, 's');
      rect(g, 18, 8, 18, 12, 'S');
      rect(g, 7, 8, 9, 8, 'O');
      rect(g, 14, 8, 16, 8, 'O');
      if (blink) {
        rect(g, 7, 10, 9, 10, 'd');
        rect(g, 14, 10, 16, 10, 'd');
      } else {
        rect(g, 7, 9, 9, 10, 'w');
        rect(g, 14, 9, 16, 10, 'w');
        dots(g, [[8, 9], [8, 10], [15, 9], [15, 10]], '#1d1a20');
      }
      rect(g, 10, 11, 13, 13, 'S');
      rect(g, 11, 11, 12, 12, 'E');
      rect(g, 6, 14, 17, 19, 'o');
      rect(g, 7, 20, 16, 21, 'o');
      rect(g, 9, 22, 14, 23, 'O');
      rect(g, 10, 15, 13, 15, 'm');
      dots(g, [[8, 17], [11, 18], [14, 17], [12, 20], [9, 20]], 'O');
      rect(g, 6, 13, 7, 13, 'o');
      rect(g, 16, 13, 17, 13, 'o');
      break;
    }
    case 'armor': {
      rect(g, 6, 1, 17, 4, 't');
      rect(g, 5, 5, 6, 12, 't');
      rect(g, 17, 5, 18, 12, 'T');
      rect(g, 8, 2, 11, 2, 'T');
      rect(g, 7, 5, 16, 16, 's');
      rect(g, 8, 17, 15, 18, 's');
      rect(g, 15, 6, 16, 16, 'S');
      rect(g, 7, 8, 9, 8, 'T');
      rect(g, 14, 8, 16, 8, 'T');
      if (blink) {
        rect(g, 7, 10, 9, 10, 'd');
        rect(g, 14, 10, 16, 10, 'd');
      } else {
        rect(g, 7, 9, 9, 10, 'w');
        rect(g, 14, 9, 16, 10, 'w');
        dots(g, [[8, 9], [8, 10], [15, 9], [15, 10]], '#1d1a20');
      }
      dots(g, [[13, 8], [17, 8], [13, 11], [17, 11], [13, 9], [13, 10], [17, 9], [17, 10], [14, 11], [15, 11], [16, 11]], 'y');
      dots(g, [[17, 12], [17, 13], [18, 14]], 'y');
      rect(g, 11, 11, 12, 13, 'S');
      rect(g, 9, 15, 14, 15, 't');
      rect(g, 10, 16, 13, 16, 'm');
      rect(g, 5, 19, 18, 23, 'u');
      rect(g, 9, 19, 14, 20, 'U');
      rect(g, 11, 21, 12, 22, 'y');
      break;
    }
  }
  return g;
}

/** 상인 얼굴: WebP 손그림 일러스트 우선 렌더링 (실패 시에만 폴백) */
export function drawNpcFace(ctx: CanvasRenderingContext2D, r: Rect, id: MerchantId, now: number): void {
  const looked = lookupNpcPortrait(id);
  if (looked.state === 'ready') {
    ctx.fillStyle = '#16121e';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(looked.img, r.x, r.y, r.w, r.h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    return;
  }
  if (id === 'arcane') return drawArcaneMerchantFace(ctx, r, now);
  if (id === 'broker') return drawBrokerFace(ctx, r, now);
  ctx.fillStyle = '#16121e';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const offset = id === 'potion' ? 0 : id === 'weapon' ? 1200 : 2400;
  const blink = (now + offset) % 3600 < 140;
  paint(ctx, npcGrid(id, blink), r);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}

let goblinImg: HTMLImageElement | null = null;
let goblinState: 'idle' | 'loading' | 'ready' | 'error' = 'idle';

function ensureGoblinPortrait(): HTMLImageElement | null {
  // v1.8: 고블린 상인 전용 일러스트가 있으면 그것
  const own = lookupExtraPortrait('npc_goblin');
  if (own !== null && own.state === 'ready') return own.img;
  if (goblinState === 'ready') return goblinImg;
  if (goblinState === 'idle' && typeof Image !== 'undefined') {
    goblinState = 'loading';
    const img = new Image();
    img.decoding = 'async';
    goblinImg = img;
    const ok = (): void => {
      goblinState = img.naturalWidth > 0 && img.naturalHeight > 0 ? 'ready' : 'error';
    };
    img.onload = () => {
      if (typeof img.decode === 'function') void img.decode().then(ok, ok);
      else ok();
    };
    img.onerror = () => {
      goblinState = 'error';
    };
    img.src = monsterImageUrl('namedGoblin');
  }
  return null;
}

let goblinBgCache: HTMLCanvasElement | null | undefined;

function goblinBgTex(): HTMLCanvasElement | null {
  if (goblinBgCache !== undefined) return goblinBgCache;
  goblinBgCache = null;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g !== null) {
    const bg = g.createRadialGradient(64 * 0.45, 64 * 0.35, 64 * 0.08, 32, 32, 64 * 0.72);
    bg.addColorStop(0, '#3a2c1a');
    bg.addColorStop(1, '#140f0a');
    g.fillStyle = bg;
    g.fillRect(0, 0, 64, 64);
    goblinBgCache = c;
  }
  return goblinBgCache;
}

/** 던전 내 고블린 상인 초상화 프레임 (namedGoblin.webp 일러스트 크롭) */
export function drawGoblinMerchantFace(ctx: CanvasRenderingContext2D, r: Rect): void {
  ctx.save();
  const bgTex = goblinBgTex();
  if (bgTex !== null) {
    ctx.drawImage(bgTex, r.x, r.y, r.w, r.h);
  } else {
    ctx.fillStyle = '#241b11';
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  const img = ensureGoblinPortrait();
  if (img !== null) {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    ctx.beginPath();
    ctx.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    if (img !== goblinImg) ctx.drawImage(img, r.x, r.y, r.w, r.h);
    else ctx.drawImage(img, nw * 0.14, nh * 0.02, nw * 0.72, nh * 0.72, r.x, r.y, r.w, r.h);
  }
  ctx.strokeStyle = '#e0b75a';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  ctx.restore();
}

/** 보석 세공사 오린 초상화 (WebP 손그림 일러스트 우선, 로드 실패 시 Canvas 2D 폴백) */
export function drawJewelerFace(ctx: CanvasRenderingContext2D, r: Rect, now: number): void {
  const looked = lookupJewelerPortrait();
  if (looked.state === 'ready') {
    ctx.save();
    ctx.fillStyle = '#16121e';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(looked.img, r.x, r.y, r.w, r.h);
    ctx.strokeStyle = 'rgba(217,140,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.restore();
    return;
  }
  const cx = r.x + r.w * 0.5;
  const cy = r.y + r.h * 0.52;
  const s = Math.min(r.w, r.h) / 100;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();

  // 자수정 벨벳 배경
  const bg = ctx.createRadialGradient(cx, cy - 10 * s, 6 * s, cx, cy, 66 * s);
  bg.addColorStop(0, '#4a2b68');
  bg.addColorStop(0.6, '#231536');
  bg.addColorStop(1, '#110a1a');
  ctx.fillStyle = bg;
  ctx.fillRect(r.x, r.y, r.w, r.h);

  // 어깨·예복
  ctx.fillStyle = '#2d1c3d';
  ctx.beginPath();
  ctx.ellipse(cx, r.y + r.h + 4 * s, 44 * s, 32 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#c9a052';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 14 * s, r.y + r.h - 24 * s);
  ctx.lineTo(cx, r.y + r.h - 8 * s);
  ctx.lineTo(cx + 14 * s, r.y + r.h - 24 * s);
  ctx.stroke();

  // 얼굴 + 은회색 수염
  ctx.fillStyle = '#e0be96';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4 * s, 21 * s, 24 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8c4d0';
  ctx.beginPath();
  ctx.moveTo(cx - 18 * s, cy + 4 * s);
  ctx.quadraticCurveTo(cx, cy + 31 * s, cx + 18 * s, cy + 4 * s);
  ctx.quadraticCurveTo(cx, cy + 16 * s, cx - 18 * s, cy + 4 * s);
  ctx.fill();

  // 장인 베레모/두건
  ctx.fillStyle = '#53285e';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 23 * s, 26 * s, 13 * s, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e0b75a';
  ctx.lineWidth = Math.max(1.2, 1.8 * s);
  ctx.stroke();

  // 눈 + 오른쪽 세공사 황금 루페(확대경)
  const blink = now % 4100 < 130;
  ctx.fillStyle = '#24182a';
  if (blink) {
    ctx.fillRect(cx - 12 * s, cy - 6 * s, 7 * s, 2 * s);
  } else {
    ctx.beginPath();
    ctx.arc(cx - 8.5 * s, cy - 6 * s, 2.7 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  const lx = cx + 9 * s;
  const ly = cy - 6 * s;
  const lr = 8.5 * s;
  ctx.fillStyle = 'rgba(130,225,255,0.45)';
  ctx.beginPath();
  ctx.arc(lx, ly, lr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = Math.max(1.8, 2.4 * s);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lx - 2.6 * s, ly - 2.6 * s, 2 * s, 0, Math.PI * 2);
  ctx.fill();

  // 손에 든 빛나는 보석(우하단)
  const pulse = 0.65 + 0.35 * Math.sin(now / 260);
  const gx = r.x + r.w - 18 * s;
  const gy = r.y + r.h - 18 * s;
  ctx.fillStyle = `rgba(176,120,255,${0.25 + 0.2 * pulse})`;
  ctx.beginPath();
  ctx.arc(gx, gy, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d98cff';
  ctx.beginPath();
  ctx.moveTo(gx, gy - 9 * s);
  ctx.lineTo(gx + 7 * s, gy);
  ctx.lineTo(gx, gy + 9 * s);
  ctx.lineTo(gx - 7 * s, gy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fff2ff';
  ctx.lineWidth = Math.max(1, 1.3 * s);
  ctx.stroke();

  ctx.restore();
  ctx.strokeStyle = 'rgba(217,140,255,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}

/** 마법 서적상 셀렌 초상화 (Canvas 2D 다크 판타지 비전 후드 + 빛나는 성좌 마도서) */
export function drawArcaneMerchantFace(ctx: CanvasRenderingContext2D, r: Rect, now: number): void {
  const cx = r.x + r.w * 0.5;
  const cy = r.y + r.h * 0.52;
  const s = Math.min(r.w, r.h) / 100;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();

  // 깊은 밤하늘 성좌 배경
  const bg = ctx.createRadialGradient(cx, cy - 12 * s, 5 * s, cx, cy, 68 * s);
  bg.addColorStop(0, '#1f446b');
  bg.addColorStop(0.6, '#12223a');
  bg.addColorStop(1, '#090f1c');
  ctx.fillStyle = bg;
  ctx.fillRect(r.x, r.y, r.w, r.h);

  // 배경 별빛 점
  const tw = 0.55 + 0.45 * Math.sin(now / 320);
  ctx.fillStyle = `rgba(170,235,255,${0.55 * tw})`;
  for (const [bx, by] of [[0.18, 0.2], [0.82, 0.24], [0.24, 0.72]]) {
    ctx.beginPath();
    ctx.arc(r.x + r.w * bx, r.y + r.h * by, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 푸른 비전 로브 & 후드
  ctx.fillStyle = '#1d365c';
  ctx.beginPath();
  ctx.ellipse(cx, r.y + r.h + 4 * s, 46 * s, 34 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy - 12 * s, 30 * s, 33 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#72d8ff';
  ctx.lineWidth = Math.max(1.2, 1.8 * s);
  ctx.stroke();

  // 얼굴 + 은발
  ctx.fillStyle = '#ebd4be';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4 * s, 19 * s, 22 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfdcf0';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 20 * s, 21 * s, 11 * s, 0, Math.PI, 0);
  ctx.fill();

  // 빛나는 청옥 눈동자
  const blink = now % 3900 < 120;
  ctx.fillStyle = '#5ee0ff';
  if (blink) {
    ctx.fillRect(cx - 11 * s, cy - 5 * s, 6 * s, 2 * s);
    ctx.fillRect(cx + 5 * s, cy - 5 * s, 6 * s, 2 * s);
  } else {
    ctx.beginPath();
    ctx.arc(cx - 8 * s, cy - 5 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.arc(cx + 8 * s, cy - 5 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 이마 비전 룬 표식
  ctx.strokeStyle = '#9ceeff';
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 * s);
  ctx.lineTo(cx + 3.2 * s, cy - 12 * s);
  ctx.lineTo(cx, cy - 8 * s);
  ctx.lineTo(cx - 3.2 * s, cy - 12 * s);
  ctx.closePath();
  ctx.stroke();

  // 우하단 떠 있는 빛나는 마도서
  const bx = r.x + r.w - 19 * s;
  const by = r.y + r.h - 17 * s;
  ctx.fillStyle = `rgba(114,216,255,${0.2 + 0.16 * tw})`;
  ctx.beginPath();
  ctx.arc(bx, by, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#254a78';
  ctx.fillRect(bx - 8 * s, by - 6 * s, 16 * s, 12 * s);
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.strokeRect(bx - 8 * s, by - 6 * s, 16 * s, 12 * s);
  ctx.beginPath();
  ctx.moveTo(bx, by - 6 * s);
  ctx.lineTo(bx, by + 6 * s);
  ctx.stroke();

  ctx.restore();
  ctx.strokeStyle = 'rgba(114,216,255,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}

/** 암시장 중개인 마르코 초상화 (Canvas 2D 다크 판타지 그림자 중절모·황금 외알안경·금화) */
export function drawBrokerFace(ctx: CanvasRenderingContext2D, r: Rect, now: number): void {
  const cx = r.x + r.w * 0.5;
  const cy = r.y + r.h * 0.52;
  const s = Math.min(r.w, r.h) / 100;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();

  // 촛불 암시장 배경
  const bg = ctx.createRadialGradient(cx, cy - 8 * s, 5 * s, cx, cy, 66 * s);
  bg.addColorStop(0, '#4f3818');
  bg.addColorStop(0.6, '#23190e');
  bg.addColorStop(1, '#100b07');
  ctx.fillStyle = bg;
  ctx.fillRect(r.x, r.y, r.w, r.h);

  // 높은 깃 어두운 코트
  ctx.fillStyle = '#221c19';
  ctx.beginPath();
  ctx.ellipse(cx, r.y + r.h + 4 * s, 46 * s, 33 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#5c1f24';
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, r.y + r.h - 24 * s);
  ctx.lineTo(cx, r.y + r.h - 6 * s);
  ctx.lineTo(cx + 12 * s, r.y + r.h - 24 * s);
  ctx.closePath();
  ctx.fill();

  // 얼굴 + 얇은 콧수염
  ctx.fillStyle = '#d9b48c';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3 * s, 20 * s, 23 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#30241c';
  ctx.lineWidth = Math.max(1.5, 2.2 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 10 * s, cy + 7 * s);
  ctx.quadraticCurveTo(cx, cy + 4 * s, cx + 10 * s, cy + 7 * s);
  ctx.stroke();

  // 챙 넓은 중절모
  ctx.fillStyle = '#1b1614';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 20 * s, 34 * s, 8 * s, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy - 28 * s, 20 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e0b75a';
  ctx.lineWidth = Math.max(1.2, 1.8 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 19 * s, cy - 22 * s);
  ctx.lineTo(cx + 19 * s, cy - 22 * s);
  ctx.stroke();

  // 왼쪽 눈 + 오른쪽 황금 외알안경
  const blink = now % 4400 < 120;
  ctx.fillStyle = '#1f1612';
  if (blink) {
    ctx.fillRect(cx - 11 * s, cy - 5 * s, 6 * s, 2 * s);
  } else {
    ctx.beginPath();
    ctx.arc(cx - 8 * s, cy - 5 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  const mx = cx + 8.5 * s;
  const my = cy - 5 * s;
  ctx.fillStyle = 'rgba(255,218,110,0.32)';
  ctx.beginPath();
  ctx.arc(mx, my, 7.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx + 6 * s, my + 5 * s);
  ctx.lineTo(mx + 9 * s, my + 24 * s);
  ctx.stroke();

  // 우하단 반짝이는 금화
  const glint = 0.65 + 0.35 * Math.sin(now / 250);
  const gx = r.x + r.w - 17 * s;
  const gy = r.y + r.h - 17 * s;
  ctx.fillStyle = `rgba(255,210,74,${0.22 + 0.2 * glint})`;
  ctx.beginPath();
  ctx.arc(gx, gy, 12 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.arc(gx, gy, 7.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = Math.max(1, 1.3 * s);
  ctx.stroke();

  ctx.restore();
  ctx.strokeStyle = 'rgba(255,210,74,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}
