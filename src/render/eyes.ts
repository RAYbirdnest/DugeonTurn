// 어둠 속의 눈빛 (v9.8): 몸은 어둠에 묻혀도 나를 보는 눈만 빛난다. 등을 돌렸거나 잠들었으면 보이지 않는다.
// 자리는 앞모습 그림(monsters/<종류>.webp)에서의 비율: 왼쪽 눈 x · y, 오른쪽 눈 x · y, 빛깔.
import type { MonsterKind } from '../sim/data';
import { glowDot } from './fpsMood';

const EYES: Readonly<Partial<Record<MonsterKind, readonly [number, number, number, number, string]>>> = {
  abyssDemon: [0.481, 0.189, 0.518, 0.189, '#ff7a22'],
  ashExecutioner: [0.524, 0.1431, 0.4841, 0.143, '#ff7a22'],
  ashHusk: [0.5067, 0.2055, 0.4875, 0.2066, '#ff7a22'],
  ashShaman: [0.5026, 0.3102, 0.4209, 0.3165, '#ff7a22'],
  banshee: [0.482, 0.142, 0.522, 0.142, '#8fe6ff'],
  bloodBat: [0.48, 0.419, 0.523, 0.419, '#ff3a22'],
  boltGuard: [0.4335, 0.179, 0.4843, 0.179, '#8fe6ff'],
  boneCaller: [0.4655, 0.259, 0.51, 0.258, '#eef6ff'],
  boneKing: [0.5538, 0.1781, 0.6069, 0.1771, '#ff3a22'],
  candleMaid: [0.48, 0.163, 0.516, 0.163, '#eef6ff'],
  chainWarden: [0.519, 0.171, 0.57, 0.171, '#ffb23a'],
  countVlad: [0.526, 0.137, 0.559, 0.137, '#ff3a22'],
  cultist: [0.512, 0.209, 0.552, 0.207, '#ff3a22'],
  cursedKnight: [0.54, 0.205, 0.578, 0.205, '#8fe6ff'],
  doomRinger: [0.486, 0.147, 0.518, 0.147, '#eef6ff'],
  duchessIsolde: [0.5465, 0.183, 0.591, 0.18, '#eef6ff'],
  emberWisp: [0.5482, 0.3812, 0.4327, 0.3857, '#ffb23a'],
  fleshGolem: [0.47, 0.161, 0.5265, 0.161, '#9dff6a'],
  gargoyle: [0.5368, 0.3378, 0.4598, 0.3385, '#ff7a22'],
  ghoul: [0.4475, 0.1924, 0.342, 0.2125, '#ff3a22'],
  goblin: [0.5616, 0.2008, 0.465, 0.208, '#ffb23a'],
  graveHound: [0.232, 0.437, 0.343, 0.429, '#ffb23a'],
  hellImp: [0.4651, 0.2946, 0.5407, 0.2931, '#ffb23a'],
  hellhound: [0.3709, 0.4563, 0.2631, 0.4594, '#ff7a22'],
  hollowArmor: [0.46, 0.163, 0.498, 0.163, '#8fe6ff'],
  lordMalok: [0.4827, 0.243, 0.534, 0.238, '#ff7a22'],
  lordValerian: [0.56, 0.191, 0.5885, 0.189, '#ff3a22'],
  magmaGolem: [0.4665, 0.1835, 0.5325, 0.1835, '#ff7a22'],
  mimic: [0.456, 0.361, 0.579, 0.365, '#ff3a22'],
  namedGhoul: [0.483, 0.198, 0.539, 0.198, '#ff3a22'],
  namedGoblin: [0.45, 0.227, 0.523, 0.226, '#ffb23a'],
  namedOrc: [0.543, 0.207, 0.596, 0.207, '#ffb23a'],
  namedWraith: [0.5151, 0.2067, 0.4661, 0.2073, '#8fe6ff'],
  orc: [0.549, 0.21, 0.602, 0.21, '#ffb23a'],
  rat: [0.371, 0.441, 0.5245, 0.441, '#ff3a22'],
  rival: [0.4831, 0.1853, 0.4283, 0.1866, '#8fe6ff'],
  skeletonArcher: [0.4046, 0.2369, 0.477, 0.2333, '#ffb23a'],
  skeletonWarrior: [0.487, 0.191, 0.539, 0.189, '#ffb23a'],
  slime: [0.449, 0.4625, 0.553, 0.4625, '#9dff6a'],
  spider: [0.478, 0.577, 0.522, 0.576, '#ff3a22'],
  stalker: [0.5212, 0.1899, 0.4661, 0.1911, '#ff3a22'],
  vampireNoble: [0.5816, 0.14, 0.619, 0.14, '#ff3a22'],
  warlordAskar: [0.482, 0.154, 0.524, 0.154, '#ff7a22'],
  wraith: [0.5173, 0.1814, 0.465, 0.1816, '#8fe6ff'],
};

/** 그림의 발밑 가운데가 (0, 0)일 때 눈을 그린다. a: 눈빛의 세기 0~1 (깜빡이지 않는다) · spun: 몸을 돌려 그린 각도 (monsterViews.ts turned와 같은 식) */
export function drawEyes(ctx: CanvasRenderingContext2D, kind: MonsterKind, wide: number, tall: number, a: number, spun = 0): void {
  const e = EYES[kind];
  if (e === undefined || a <= 0.02) return;
  const was = ctx.globalAlpha;
  const mode = ctx.globalCompositeOperation;
  const halo = glowDot(e[4], 0.12);
  const core = glowDot('#fff6e6', 0.4);
  // 두 눈이 하나로 뭉치지 않게 눈 사이 거리를 넘지 않는다
  const r = Math.max(1.1, Math.min(8, tall * 0.01, Math.abs(e[2] - e[0]) * wide * 0.24));
  const th = (spun * Math.PI) / 180;
  const cos = 1 - (1 - Math.cos(th)) * 0.72;
  ctx.globalCompositeOperation = 'lighter';
  for (const k of [0, 2]) {
    const s = ((e[k] as number) - 0.5) * 2;
    const x = (wide / 2) * (s * cos + 0.3 * Math.sin(th) * (1 - s * s));
    const y = ((e[k + 1] as number) - 1) * tall;
    ctx.globalAlpha = was * a * 0.75;
    ctx.drawImage(halo, x - r * 4, y - r * 3.2, r * 8, r * 6.4);
    ctx.globalAlpha = was * a;
    ctx.drawImage(core, x - r * 1.5, y - r * 1.1, r * 3, r * 2.2);
  }
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = was;
}
