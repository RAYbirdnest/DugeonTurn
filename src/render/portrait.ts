// 포트레이트 (둠 상태 얼굴 느낌의 픽셀 얼굴, 임시 그림).
// 플레이어: 체력이 줄수록 상처·멍·피가 늘어나고, 맞는 순간 얼굴을 찡그리며, 평소에는 좌우를 두리번거린다. 쓰러지면 눈이 X.
// 상인(NPC): 사람마다 다른 얼굴, 가끔 눈을 깜빡인다.
// 24×24 칸 격자에 색 글자를 채워 그린다. 글자 '.'은 빈칸이고, 빈칸과 맞닿은 칸 바깥에 윤곽선을 그린다.
import type { MerchantId } from '../merchants';
import type { Rect } from './layout';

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
  // NPC
  e: '#e8c4a0', // 엘프 피부
  E: '#c9a07c',
  f: '#2f6b3a', // 초록 두건
  F: '#1f4a28',
  o: '#e0702a', // 주황 수염
  O: '#a9481a',
  t: '#d0d0d0', // 회색 머리
  T: '#9a9a9a',
  u: '#3c5a8a', // 푸른 옷깃
  U: '#26406a',
  n: '#3a8a4a', // 초록 눈
  y: '#f0c040', // 금 장식
};

function grid(): Grid {
  return Array.from({ length: N }, () => Array<string>(N).fill('.'));
}

function rect(g: Grid, x0: number, y0: number, x1: number, y1: number, c: string): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (y >= 0 && y < N && x >= 0 && x < N) g[y][x] = c;
}

function dots(g: Grid, pts: readonly (readonly [number, number])[], c: string): void {
  for (const [x, y] of pts) if (y >= 0 && y < N && x >= 0 && x < N) g[y][x] = c;
}

/** 격자를 r 안에 그린다. 빈칸과 맞닿은 바깥쪽에 윤곽선 */
function paint(ctx: CanvasRenderingContext2D, g: Grid, r: Rect): void {
  const cell = Math.min(r.w, r.h) / N;
  const ox = r.x + (r.w - cell * N) / 2;
  const oy = r.y + (r.h - cell * N) / 2;
  // 정수 픽셀에 맞춰 칸 사이 틈이 생기지 않게 한다
  const at = (i: number, o: number): number => Math.round(o + i * cell);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let c = g[y][x];
      if (c === '.') {
        const near = (y > 0 && g[y - 1][x] !== '.') || (y < N - 1 && g[y + 1][x] !== '.') || (x > 0 && g[y][x - 1] !== '.') || (x < N - 1 && g[y][x + 1] !== '.');
        if (!near) continue;
        c = 'k';
      }
      ctx.fillStyle = PALETTE[c] ?? c;
      ctx.fillRect(at(x, ox), at(y, oy), at(x + 1, ox) - at(x, ox), at(y + 1, oy) - at(y, oy));
    }
  }
}

// ---- 플레이어 (전사) ----------------------------------------------------------

export interface HeroFaceState {
  hp: number;
  maxHp: number;
  /** 마지막으로 맞은 뒤 지난 시간(ms). 0~400ms는 찡그림 */
  hurtAge: number;
  /** 마지막으로 회복한 뒤 지난 시간(ms) */
  healAge: number;
  now: number;
}

/** 체력 단계: 0 멀쩡 · 1 긁힘 · 2 멍과 피 · 3 피범벅 · 4 빈사 · 5 쓰러짐 */
export function damageStage(hp: number, maxHp: number): number {
  if (hp <= 0) return 5;
  const r = hp / Math.max(1, maxHp);
  return r > 0.8 ? 0 : r > 0.6 ? 1 : r > 0.4 ? 2 : r > 0.2 ? 3 : 4;
}

function warriorBase(): Grid {
  const g = grid();
  // 투구 윗부분
  rect(g, 8, 1, 15, 1, 'h');
  rect(g, 6, 2, 17, 2, 'h');
  rect(g, 5, 3, 18, 5, 'h');
  rect(g, 4, 6, 19, 6, 'H');
  rect(g, 7, 2, 9, 3, 'g');
  rect(g, 6, 4, 6, 5, 'g');
  // 볼 가리개
  rect(g, 4, 7, 6, 15, 'H');
  rect(g, 17, 7, 19, 15, 'H');
  rect(g, 5, 7, 5, 14, 'h');
  rect(g, 18, 7, 18, 14, 'h');
  // 얼굴
  rect(g, 7, 7, 16, 16, 's');
  rect(g, 8, 17, 15, 18, 's');
  rect(g, 9, 19, 14, 19, 's');
  rect(g, 15, 8, 16, 16, 'S');
  rect(g, 14, 17, 15, 18, 'S');
  // 코 보호대와 코
  rect(g, 11, 6, 12, 11, 'h');
  rect(g, 11, 6, 11, 10, 'g');
  rect(g, 11, 12, 12, 13, 'S');
  // 수염 자국
  dots(g, [[8, 17], [10, 17], [12, 18], [14, 17], [9, 18], [11, 19], [13, 19], [15, 18]], 'b');
  // 목 보호대
  rect(g, 6, 20, 17, 23, 'G');
  rect(g, 7, 20, 16, 20, 'h');
  return g;
}

/** 단계별 상처 (누적) */
const WOUNDS: readonly (readonly (readonly [number, number, string])[])[] = [
  [],
  [
    [8, 13, 'r'],
    [8, 14, 'r'],
    [15, 9, 'S'],
  ],
  [
    [13, 7, 'r'],
    [13, 8, 'r'],
    [14, 9, 'R'],
    [14, 12, 'v'],
    [15, 12, 'v'],
    [16, 12, 'v'],
    [16, 11, 'v'],
  ],
  [
    [7, 9, 'r'],
    [7, 10, 'r'],
    [7, 12, 'R'],
    [7, 13, 'r'],
    [7, 15, 'r'],
    [11, 14, 'r'],
    [12, 14, 'r'],
    [12, 15, 'R'],
    [9, 7, 'r'],
    [10, 8, 'R'],
  ],
  [
    [9, 16, 'r'],
    [9, 17, 'r'],
    [10, 18, 'R'],
    [14, 16, 'R'],
    [14, 17, 'r'],
    [15, 17, 'r'],
    [13, 17, 'r'],
    [13, 18, 'r'],
    [8, 11, 'v'],
    [16, 14, 'r'],
    [16, 15, 'R'],
    [10, 19, 'r'],
  ],
];

/** 플레이어 얼굴. 체력 단계·찡그림·두리번거림을 반영한다 */
export function drawHeroFace(ctx: CanvasRenderingContext2D, r: Rect, st: HeroFaceState): void {
  const stage = damageStage(st.hp, st.maxHp);
  const g = warriorBase();
  const dead = stage === 5;
  // 빈사·쓰러짐: 핏기가 빠진다
  if (stage >= 4) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] === 's') g[y][x] = dead ? '#a89a90' : '#c8a088';
  }
  for (let k = 1; k <= Math.min(stage, 4); k++) for (const [x, y, c] of WOUNDS[k]) g[y][x] = c;

  const flinch = !dead && st.hurtAge < 400;
  // 눈썹
  if (flinch || stage >= 3) {
    dots(g, [[7, 9], [8, 9], [9, 10], [14, 10], [15, 9], [16, 9]], 'd'); // 찌푸림
  } else {
    rect(g, 7, 9, 9, 9, 'd');
    rect(g, 14, 9, 16, 9, 'd');
  }
  // 눈
  if (dead) {
    dots(g, [[7, 10], [9, 10], [8, 11], [7, 12], [9, 12], [14, 10], [16, 10], [15, 11], [14, 12], [16, 12]], 'x');
  } else if (flinch) {
    rect(g, 7, 11, 9, 11, 'd'); // 질끈 감음
    rect(g, 14, 11, 16, 11, 'd');
  } else {
    // 두리번: 2.6초 주기로 가운데 → 왼쪽 → 가운데 → 오른쪽
    const t = st.now % 2600;
    const look = t < 1400 ? 0 : t < 2000 ? -1 : t < 2300 ? 0 : 1;
    rect(g, 7, 10, 9, 11, 'w');
    rect(g, 14, 10, 16, 11, 'w');
    dots(g, [[8 + look, 10], [8 + look, 11], [15 + look, 10], [15 + look, 11]], '#1d1a20');
    // 3단계부터 오른쪽 눈이 부어 반쯤 감긴다
    if (stage >= 3) rect(g, 14, 10, 16, 10, 'v');
    if (stage >= 4) rect(g, 7, 10, 9, 10, 'S');
  }
  // 입
  if (dead) rect(g, 10, 16, 13, 16, 'm');
  else if (flinch) {
    rect(g, 9, 15, 14, 16, 'm');
    rect(g, 10, 15, 13, 15, 'w'); // 이 악물기
  } else if (stage >= 3) {
    rect(g, 10, 16, 13, 16, 'm');
    dots(g, [[11, 16], [12, 16]], 'w');
  } else {
    rect(g, 10, 16, 13, 16, 'm');
  }
  paint(ctx, g, r);
  // 맞은 순간 붉게, 회복하면 초록으로 잠깐 물든다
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

// ---- 상인 (NPC) -------------------------------------------------------------

function npcGrid(id: MerchantId, blink: boolean): Grid {
  const g = grid();
  switch (id) {
    case 'potion': {
      // 약초상 엘라: 초록 두건의 엘프, 긴 귀
      rect(g, 7, 1, 16, 2, 'f');
      rect(g, 5, 3, 18, 6, 'f');
      rect(g, 4, 7, 6, 18, 'F');
      rect(g, 17, 7, 19, 18, 'F');
      rect(g, 7, 6, 16, 16, 'e');
      rect(g, 8, 17, 15, 18, 'e');
      rect(g, 10, 19, 13, 19, 'e');
      rect(g, 15, 7, 16, 16, 'E');
      dots(g, [[3, 9], [2, 8], [3, 10], [20, 9], [21, 8], [20, 10]], 'e'); // 귀
      rect(g, 7, 6, 16, 6, 'y'); // 이마 장식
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
      rect(g, 11, 16, 12, 16, 'm'); // 미소
      rect(g, 6, 20, 17, 23, 'f');
      rect(g, 11, 20, 12, 21, 'y');
      break;
    }
    case 'weapon': {
      // 대장장이 브론: 대머리 드워프, 주황 수염, 그을음
      rect(g, 8, 2, 15, 2, 's');
      rect(g, 6, 3, 17, 16, 's');
      rect(g, 15, 4, 17, 15, 'S');
      dots(g, [[8, 4], [9, 3], [13, 5]], 'S'); // 대머리 반짝임 대신 그을음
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
      rect(g, 10, 11, 13, 13, 'S'); // 큰 코
      rect(g, 11, 11, 12, 12, 'E');
      // 수염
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
      // 갑옷장이 하넬: 회색 머리, 외눈 안경, 푸른 옷깃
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
      // 외눈 안경
      dots(g, [[13, 8], [17, 8], [13, 11], [17, 11], [13, 9], [13, 10], [17, 9], [17, 10], [14, 11], [15, 11], [16, 11]], 'y');
      dots(g, [[17, 12], [17, 13], [18, 14]], 'y');
      rect(g, 11, 11, 12, 13, 'S');
      rect(g, 9, 15, 14, 15, 't'); // 콧수염
      rect(g, 10, 16, 13, 16, 'm');
      rect(g, 5, 19, 18, 23, 'u');
      rect(g, 9, 19, 14, 20, 'U');
      rect(g, 11, 21, 12, 22, 'y');
      break;
    }
  }
  return g;
}

/** 상인 얼굴. 3.6초마다 잠깐 눈을 깜빡인다 (상인마다 박자가 다르다) */
export function drawNpcFace(ctx: CanvasRenderingContext2D, r: Rect, id: MerchantId, now: number): void {
  const offset = id === 'potion' ? 0 : id === 'weapon' ? 1200 : 2400;
  const blink = (now + offset) % 3600 < 140;
  ctx.fillStyle = '#16121e';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  paint(ctx, npcGrid(id, blink), r);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}
