// 1인칭 화면에 서 있는 동료의 모습. 전용 그림(assets/allies/<직업>_<front|back|side|down>.webp)이 있으면 그것을 쓰고,
// 없으면 여기서 그린 임시 모습을 쓴다. 그림은 발이 아래 가운데에 오는 300×420이다.
import type { ClassId } from '../sim/data';
import { propImage } from './props';

export type AllyView = 'front' | 'back' | 'side' | 'down';
export const ALLY_W = 300;
export const ALLY_H = 420;

interface Look {
  cloth: string;
  clothDark: string;
  trim: string;
  metal: string;
  skin: string;
  hair: string;
}
const LOOK: Record<string, Look> = {
  warrior: { cloth: '#7a2a26', clothDark: '#3c1412', trim: '#c8a050', metal: '#9aa4b0', skin: '#c99a78', hair: '#4a3020' },
  barbarian: { cloth: '#6a4a2c', clothDark: '#33220f', trim: '#d8c8a8', metal: '#8a7a68', skin: '#b98660', hair: '#8a4a22' },
  rogue: { cloth: '#3a3048', clothDark: '#19141f', trim: '#8a6ab0', metal: '#6a6a78', skin: '#c49a80', hair: '#201820' },
  ranger: { cloth: '#3e5a34', clothDark: '#1b2a16', trim: '#b89a5a', metal: '#7a6a4a', skin: '#cfa27e', hair: '#6a4a28' },
  mage: { cloth: '#2f4a7c', clothDark: '#14213c', trim: '#c8b46a', metal: '#6a7a98', skin: '#cfa88c', hair: '#c8c0b0' },
};

const cache = new Map<string, HTMLCanvasElement>();

/** 동료의 그림 (전용 그림이 있으면 그것) */
export function allyImage(cls: ClassId, view: AllyView): HTMLImageElement | HTMLCanvasElement | null {
  const file = propImage(`allies/${cls}_${view}.webp`);
  if (file !== null) return file;
  const key = `${cls}_${view}`;
  let c = cache.get(key);
  if (c === undefined) {
    if (typeof document === 'undefined') return null;
    c = document.createElement('canvas');
    c.width = ALLY_W;
    c.height = ALLY_H;
    const g = c.getContext('2d');
    if (g === null) return null;
    const look = LOOK[cls] ?? LOOK.warrior;
    if (view === 'down') {
      g.translate(ALLY_W / 2, ALLY_H - 34);
      g.scale(0.72, 0.42);
      g.rotate(-Math.PI / 2);
      g.translate(-ALLY_W / 2, -ALLY_H * 0.52);
      figure(g, cls, 'back', look);
    } else figure(g, cls, view, look);
    shade(g);
    cache.set(key, c);
  }
  return c;
}

/** 위가 밝고 아래가 어둡게, 천의 결을 조금 */
function shade(g: CanvasRenderingContext2D): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const v = g.createLinearGradient(0, 40, 0, ALLY_H);
  v.addColorStop(0, 'rgba(255,214,150,0.16)');
  v.addColorStop(0.45, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = v;
  g.fillRect(0, 0, ALLY_W, ALLY_H);
  const s = g.createLinearGradient(60, 0, 250, 0);
  s.addColorStop(0, 'rgba(255,190,110,0.2)');
  s.addColorStop(0.3, 'rgba(0,0,0,0)');
  s.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = s;
  g.fillRect(0, 0, ALLY_W, ALLY_H);
  let r = 7;
  for (let i = 0; i < 1500; i++) {
    r = (r * 16807) % 2147483647;
    const x = r % ALLY_W;
    r = (r * 16807) % 2147483647;
    const y = r % ALLY_H;
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.1)' : 'rgba(255,240,210,0.06)';
    g.fillRect(x, y, 1.6, 5);
  }
  g.globalCompositeOperation = 'source-over';
}

type P = readonly [number, number];
function blob(g: CanvasRenderingContext2D, pts: readonly P[], fill: string | CanvasGradient, line = 'rgba(12,8,6,0.75)', lw = 2.4): void {
  g.beginPath();
  const n = pts.length;
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = mid(pts[n - 1], pts[0]);
  g.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) {
    const e = mid(pts[i], pts[(i + 1) % n]);
    g.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (lw > 0) {
    g.strokeStyle = line;
    g.lineWidth = lw;
    g.stroke();
  }
}
function grad(g: CanvasRenderingContext2D, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const q = g.createLinearGradient(0, y0, 0, y1);
  q.addColorStop(0, a);
  q.addColorStop(1, b);
  return q;
}
function seam(g: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, c: string, w: number): void {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.stroke();
}

function figure(g: CanvasRenderingContext2D, cls: ClassId, view: 'front' | 'back' | 'side', k: Look): void {
  const cx = 150;
  const side = view === 'side';
  const wide = side ? 0.74 : 1;
  const X = (v: number): number => cx + v * wide;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const robe = cls === 'mage';
  const big = cls === 'barbarian' ? 1.14 : cls === 'warrior' ? 1.06 : 0.95;
  const B = (v: number): number => X(v * big);
  // 등에 멘 무기는 앞모습에서 먼저 그린다
  if (view !== 'back') backGear(g, cls, k, X);
  // 다리와 장화
  if (!robe) {
    for (const s of side ? [0.35, -0.55] : [-1, 1]) {
      blob(g, [[B(s * 34 - 19), 262], [B(s * 34 + 19), 262], [B(s * 32 + 16), 350], [B(s * 32 - 16), 350]], grad(g, 262, 350, '#4a3c30', '#241c16'));
      blob(g, [[B(s * 32 - 19), 334], [B(s * 32 + 19), 334], [B(s * 32 + 19), 404], [B(s * 32 + (side ? 40 : 22)), 418], [B(s * 32 - 22), 418], [B(s * 32 - 19), 400]], grad(g, 334, 418, cls === 'warrior' ? k.metal : '#5a4028', '#1c130c'));
      seam(g, B(s * 32 - 18), 350, B(s * 32), 357, B(s * 32 + 18), 350, k.trim, 3);
    }
  }
  // 몸통
  const waist = robe ? 62 : 46;
  if (robe) blob(g, [[X(-46), 130], [X(46), 130], [X(56), 240], [X(84), 400], [X(48), 419], [X(0), 412], [X(-48), 419], [X(-84), 400], [X(-56), 240]], grad(g, 130, 419, k.cloth, k.clothDark));
  else blob(g, [[B(-52), 124], [B(0), 112], [B(52), 124], [B(waist), 200], [B(waist + 8), 286], [B(20), 300], [B(-20), 300], [B(-waist - 8), 286], [B(-waist), 200]], grad(g, 112, 300, cls === 'warrior' ? k.metal : cls === 'barbarian' ? k.skin : k.cloth, k.clothDark));
  if (cls === 'warrior' && view !== 'back') {
    seam(g, B(0), 128, B(3), 170, B(0), 206, 'rgba(20,20,26,0.55)', 3);
    seam(g, B(-44), 168, B(0), 188, B(44), 168, 'rgba(20,20,26,0.45)', 3);
    blob(g, [[B(-26), 214], [B(26), 214], [B(22), 296], [B(0), 316], [B(-22), 296]], grad(g, 214, 316, k.cloth, k.clothDark));
  }
  if (cls === 'barbarian' && view !== 'back') {
    seam(g, B(0), 140, B(3), 170, B(0), 214, 'rgba(70,30,12,0.45)', 3);
    seam(g, B(-34), 164, B(-16), 178, B(-2), 166, 'rgba(70,30,12,0.45)', 3);
    seam(g, B(34), 164, B(16), 178, B(2), 166, 'rgba(70,30,12,0.45)', 3);
    seam(g, B(-44), 128, B(0), 180, B(40), 230, '#3a2412', 11);
  }
  if (cls === 'rogue' && view !== 'back') {
    seam(g, B(-38), 134, B(4), 180, B(34), 232, '#15101c', 9);
    seam(g, B(38), 134, B(-4), 180, B(-34), 232, '#15101c', 9);
  }
  if (cls === 'ranger' && view !== 'back') seam(g, B(38), 130, B(4), 176, B(-38), 236, '#4a3018', 9);
  if (robe && view !== 'back') {
    seam(g, X(0), 140, X(4), 270, X(0), 408, k.trim, 5);
    for (const s of [-1, 1]) seam(g, X(s * 26), 246, X(s * 34), 330, X(s * 46), 408, 'rgba(6,10,24,0.5)', 4);
  }
  // 허리띠
  g.fillStyle = '#2c1c10';
  g.fillRect(B(-waist - 5), 228, (waist * 2 + 10) * big * wide, 16);
  g.fillStyle = k.trim;
  g.fillRect(cx - 9, 225, 18, 21);
  if (cls === 'barbarian') {
    // 털가죽 치마
    for (let i = -4; i <= 4; i++) blob(g, [[B(i * 13 - 10), 240], [B(i * 13 + 10), 240], [B(i * 13 + 5), 296 + (i % 2) * 10], [B(i * 13 - 3), 304 + (i % 2) * 10]], grad(g, 240, 310, '#8a6a44', '#3a2814'), 'rgba(20,12,6,0.6)', 1.6);
  }
  // 팔
  const arm = (s: number): void => {
    const ax = B(s * 56);
    blob(g, [[ax - 17, 134], [ax + 17, 134], [ax + s * 9 + 15, 196], [ax + s * 5 + 13, 256], [ax + s * 5 - 13, 256], [ax + s * 9 - 15, 196]], grad(g, 134, 256, cls === 'barbarian' ? k.skin : cls === 'warrior' ? '#5a5f68' : k.cloth, cls === 'barbarian' ? '#7a5236' : k.clothDark));
    blob(g, [[ax + s * 5 - 14, 212], [ax + s * 5 + 14, 212], [ax + s * 5 + 12, 250], [ax + s * 5 - 12, 250]], grad(g, 212, 250, cls === 'warrior' ? k.metal : '#6a4a2a', '#2a1c10'));
    blob(g, [[ax + s * 4 - 11, 250], [ax + s * 4 + 11, 250], [ax + s * 4 + 9, 274], [ax + s * 4 - 9, 274]], k.skin);
  };
  if (side) arm(0.12);
  else {
    arm(-1);
    arm(1);
  }
  // 망토 (뒷모습은 몸을 덮고, 옆모습은 뒤로 늘어진다)
  if (cls !== 'barbarian' && view === 'back') {
    blob(g, [[X(-60), 120], [X(0), 106], [X(60), 120], [X(74), 240], [X(82), 372], [X(40), 388], [X(0), 376], [X(-40), 388], [X(-82), 372], [X(-74), 240]], grad(g, 106, 388, k.cloth, k.clothDark));
    for (const q of [-46, -18, 14, 44]) seam(g, X(q * 0.6), 150, X(q * 0.9), 260, X(q * 1.25), 372, 'rgba(0,0,0,0.34)', 5);
    for (const q of [-32, 0, 30]) seam(g, X(q * 0.6), 150, X(q * 0.9), 260, X(q * 1.25), 368, 'rgba(255,220,170,0.1)', 4);
    seam(g, X(-80), 372, X(0), 398, X(80), 372, k.trim, 4);
  } else if (cls !== 'barbarian' && side) {
    blob(g, [[118, 118], [146, 116], [130, 230], [122, 370], [66, 384], [84, 240]], grad(g, 116, 384, k.cloth, k.clothDark));
    seam(g, 122, 140, 104, 250, 92, 372, 'rgba(0,0,0,0.35)', 5);
  } else if (cls !== 'barbarian' && !robe) {
    for (const s of [-1, 1]) blob(g, [[X(s * 40), 116], [X(s * 62), 126], [X(s * 82), 250], [X(s * 86), 372], [X(s * 62), 366], [X(s * 60), 240]], grad(g, 116, 372, k.cloth, k.clothDark));
  }
  if (view === 'back') backGear(g, cls, k, X);
  // 어깨
  for (const s of side ? [0.12] : [-1, 1]) {
    const q = B(s * 54);
    if (cls === 'warrior') {
      blob(g, [[q - 28, 142], [q - 20, 112], [q + 20, 112], [q + 28, 142], [q, 154]], grad(g, 112, 154, '#c4ccd6', '#4e5660'));
      seam(g, q - 22, 142, q, 152, q + 22, 142, k.trim, 3);
    } else if (cls === 'barbarian') {
      for (let i = 0; i < 7; i++) blob(g, [[q - 28 + i * 8, 116], [q - 16 + i * 8, 112], [q - 14 + i * 7.6, 146 + (i % 2) * 8]], i % 2 ? '#8a6c48' : '#6e5232', 'rgba(20,12,6,0.6)', 1.5);
    }
  }
  // 머리
  const hood = cls === 'rogue' || cls === 'ranger' || cls === 'mage';
  if (view !== 'back') {
    const fx = side ? 11 : 0;
    blob(g, [[cx + fx - 26, 48], [cx + fx + 26, 48], [cx + fx + 24, 92], [cx + fx, 112], [cx + fx - 24, 92]], grad(g, 48, 112, k.skin, '#7a543c'));
    g.fillStyle = '#1a100c';
    if (side) g.fillRect(cx + 26, 74, 7, 5);
    else {
      g.fillRect(cx - 15, 74, 10, 5);
      g.fillRect(cx + 5, 74, 10, 5);
      seam(g, cx, 78, cx + 4, 88, cx - 1, 90, 'rgba(60,30,18,0.6)', 2.4);
    }
    if (cls === 'barbarian') blob(g, [[cx + fx - 24, 88], [cx + fx + 24, 88], [cx + fx + 16, 120], [cx + fx, 136], [cx + fx - 16, 120]], grad(g, 88, 136, k.hair, '#4a2410'));
    if (cls === 'rogue') blob(g, [[cx + fx - 25, 86], [cx + fx + 25, 86], [cx + fx + 20, 108], [cx + fx, 116], [cx + fx - 20, 108]], '#241c2c');
    if (cls === 'mage') blob(g, [[cx + fx - 17, 92], [cx + fx + 17, 92], [cx + fx + 10, 130], [cx + fx, 150], [cx + fx - 10, 130]], grad(g, 92, 150, k.hair, '#8a8478'));
  }
  if (hood) {
    if (view === 'back') blob(g, [[cx - 40, 126], [cx - 42, 70], [cx - 18, 30], [cx, 22], [cx + 18, 30], [cx + 42, 70], [cx + 40, 126], [cx, 138]], grad(g, 22, 138, k.cloth, k.clothDark));
    else {
      // 얼굴 둘레만 두른다
      g.beginPath();
      const fx = side ? 13 : 0;
      g.moveTo(cx - 44, 128);
      g.quadraticCurveTo(cx - 50, 62, cx - 16, 28);
      g.quadraticCurveTo(cx, 16, cx + 18, 28);
      g.quadraticCurveTo(cx + 48, 62, cx + 42, 128);
      g.quadraticCurveTo(cx + 26, 134, cx + 24 + fx * 0.6, 108);
      g.quadraticCurveTo(cx + 34 + fx * 0.6, 60, cx + fx, 46);
      g.quadraticCurveTo(cx - 34 + fx, 60, cx - 24 + fx, 108);
      g.quadraticCurveTo(cx - 26, 134, cx - 44, 128);
      g.fillStyle = grad(g, 16, 134, k.cloth, k.clothDark);
      g.fill();
      g.strokeStyle = 'rgba(12,8,6,0.75)';
      g.lineWidth = 2.4;
      g.stroke();
      seam(g, cx - 24 + fx, 106, cx - 34 + fx, 60, cx + fx, 47, k.trim, 3);
      seam(g, cx + fx, 47, cx + 34 + fx * 0.6, 60, cx + 24 + fx * 0.6, 106, k.trim, 3);
    }
  } else if (cls === 'warrior') {
    // 투구
    blob(g, view === 'back' ? [[cx - 34, 112], [cx - 35, 62], [cx - 16, 32], [cx + 16, 32], [cx + 35, 62], [cx + 34, 112], [cx, 122]] : [[cx - 34, 76], [cx - 33, 52], [cx - 14, 30], [cx + 14, 30], [cx + 34, 52], [cx + 35, 76], [cx, 66]], grad(g, 30, 118, '#ccd4de', '#4a525c'));
    seam(g, cx, 32, cx + 2, 50, cx, 68, k.trim, 5);
    if (view !== 'back') for (const s of side ? [-1] : [-1, 1]) blob(g, [[cx + s * 34, 70], [cx + s * 22, 74], [cx + s * 22, 104], [cx + s * 32, 104]], grad(g, 70, 104, '#aeb6c0', '#4a525c'));
  } else {
    // 풀어 헤친 머리
    const y1 = view === 'back' ? 150 : 74;
    blob(g, [[cx - 38, y1], [cx - 38, 56], [cx - 16, 26], [cx + 16, 26], [cx + 38, 56], [cx + (view === 'side' ? 22 : 38), y1], [cx + 14, y1 - 14], [cx, y1 + (view === 'back' ? 10 : -20)], [cx - 14, y1 - 14]], grad(g, 26, 150, k.hair, '#3a1c0c'));
    for (const q of [-22, -8, 8, 22]) seam(g, cx + q * 0.5, 34, cx + q, 50, cx + q * 1.3, y1 - 8, 'rgba(255,190,120,0.16)', 3);
  }
  handGear(g, cls, k, view, B);
}

/** 등에 멘 것: 화살통 · 큰 도끼 */
function backGear(g: CanvasRenderingContext2D, cls: ClassId, k: Look, X: (v: number) => number): void {
  if (cls !== 'ranger') return;
  g.save();
  g.translate(X(34), 150);
  g.rotate(0.42);
  for (let i = -2; i <= 2; i++) {
    seam(g, i * 6, -76, i * 6, -60, i * 5, -30, '#8a6a42', 3);
    blob(g, [[i * 6 - 4, -92], [i * 6 + 4, -92], [i * 6 + 3, -72], [i * 6 - 3, -72]], i % 2 ? '#d8d0c0' : k.trim, 'rgba(12,8,6,0.6)', 1.2);
  }
  blob(g, [[-18, -58], [18, -58], [15, 66], [-15, 66]], grad(g, -58, 66, '#7a5028', '#2e1c0c'));
  seam(g, -16, -38, 0, -34, 16, -38, k.trim, 4);
  g.restore();
}

/** 손에 든 것 */
function handGear(g: CanvasRenderingContext2D, cls: ClassId, k: Look, view: 'front' | 'back' | 'side', B: (v: number) => number): void {
  // 앞모습에서는 오른손이 화면 왼쪽이다
  const s = view === 'front' ? -1 : 1;
  const hx = view === 'side' ? 168 : B(s * 60);
  const hy = 262;
  const steel = grad(g, -150, 10, '#e8eef4', '#8a94a0');
  g.save();
  g.translate(hx, hy);
  if (cls === 'warrior') {
    g.rotate(0.3 * (view === 'front' ? -1 : 1));
    blob(g, [[-8, -4], [-9, -120], [0, -152], [9, -120], [8, -4]], steel);
    seam(g, 0, -8, 0, -70, 0, -128, 'rgba(60,70,84,0.6)', 3);
    blob(g, [[-24, -8], [24, -8], [24, 3], [-24, 3]], k.trim);
    blob(g, [[-5, 2], [5, 2], [5, 28], [-5, 28]], '#3a2414');
    g.restore();
    g.save();
    g.translate(view === 'side' ? 186 : B(-s * 66), 222);
    blob(g, [[-36, -52], [0, -62], [36, -52], [34, 14], [0, 60], [-34, 14]], grad(g, -62, 60, '#8a3a30', '#3a1210'));
    blob(g, [[-36, -52], [0, -62], [36, -52], [34, 14], [0, 60], [-34, 14]], 'rgba(0,0,0,0)', k.metal, 6);
    blob(g, [[-11, -14], [0, -26], [11, -14], [0, 6]], k.trim);
  } else if (cls === 'barbarian') {
    g.rotate(0.14 * (view === 'front' ? -1 : 1));
    blob(g, [[-6, -170], [6, -170], [6, 66], [-6, 66]], grad(g, -170, 66, '#7a5230', '#3a2412'));
    for (const q of [-1, 1]) {
      // 초승달 모양 날
      g.beginPath();
      g.moveTo(q * 4, -152);
      g.quadraticCurveTo(q * 16, -156, q * 28, -178);
      g.quadraticCurveTo(q * 58, -140, q * 28, -96);
      g.quadraticCurveTo(q * 16, -118, q * 4, -122);
      g.closePath();
      g.fillStyle = steel;
      g.fill();
      g.strokeStyle = 'rgba(12,8,6,0.75)';
      g.lineWidth = 2.4;
      g.stroke();
      seam(g, q * 27, -170, q * 50, -138, q * 27, -103, 'rgba(255,255,255,0.45)', 3);
    }
  } else if (cls === 'rogue') {
    for (const q of view === 'side' ? [0] : [0, 1]) {
      g.save();
      if (q === 1) g.translate(B(-s * 60) - hx, 0);
      g.rotate((q === 1 ? -1 : 1) * 0.36 * s);
      blob(g, [[-6, 10], [-5, 74], [0, 92], [6, 74], [6, 10]], grad(g, 10, 92, '#c8d0da', '#6a7482'));
      blob(g, [[-14, 4], [14, 4], [14, 12], [-14, 12]], k.trim);
      g.restore();
    }
  } else if (cls === 'ranger') {
    g.strokeStyle = '#6a4522';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(-14 * s, -132);
    g.quadraticCurveTo(44 * s, -70, 4 * s, 0);
    g.quadraticCurveTo(44 * s, 70, -14 * s, 124);
    g.stroke();
    seam(g, -14 * s, -132, -12 * s, 0, -14 * s, 124, 'rgba(240,232,210,0.8)', 1.8);
    seam(g, 6 * s, -16, 8 * s, 0, 6 * s, 16, k.trim, 11);
  } else {
    blob(g, [[-5, -196], [5, -196], [6, 152], [-6, 152]], grad(g, -196, 152, '#8a6238', '#3a2410'));
    for (const q of [-1, 1]) seam(g, q * 3, -186, q * 34, -206, q * 14, -246, '#8a6238', 8);
    const o = g.createRadialGradient(0, -220, 2, 0, -220, 34);
    o.addColorStop(0, '#f4fbff');
    o.addColorStop(0.35, '#7ac0ff');
    o.addColorStop(1, 'rgba(60,120,255,0)');
    g.fillStyle = o;
    g.fillRect(-36, -256, 72, 72);
    blob(g, [[0, -240], [13, -220], [0, -200], [-13, -220]], '#a8dcff', '#e8f6ff', 1.6);
  }
  g.restore();
}
