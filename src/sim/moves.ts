// 몬스터와 보스의 추가 기술 (v9.9). 종류마다 하나(보스는 둘)씩, 저마다 다른 답이 있다: 한 칸 비키기 · 파고들기 · 물러나기 · 계속 움직이기 · 세게 때려 끊기 · 적에게 떠넘기기.
// 모양은 칸 묶음의 목록이고, 목록의 차례대로 한 턴씩 떨어진다. turn.ts(차례 · 착지)와 bossStage.ts(보스 차례), combat.ts(끊기 · 장막)가 부른다.
import { DEEP_MOVE_CD, DEEP_MOVE_PCT, deepRule } from './deep';
import { isBlockingTile, TURN_TICKS } from './constants';
import type { DebuffSpec, MonsterKind } from './data';
import { createMonster } from './dungeon';
import { grownPct, toughen } from './floors';
import { groundAt, solidGround } from './ground';
import { heroAt } from './heroes';
import { josa } from './josa';
import { defOf } from './monsters';
import { rngNext, rngPercent } from './rng';
import { torchesOf, torchOut } from './torch';
import { aimAt, freeTile, maxWinds, stepBest, windCount } from './turn';
import type { Chant, GameState, Hero, Monster, TurnWind } from './types';
import { pct } from './util';
import { hasLineOfSight } from './vision';

/** 쓸 수 있는 거리 안이면 이 확률로 고른다 %: 레벨 1에서 자란 뒤(레벨 12)까지 */
const MOVE_CHANCE = [6, 45] as const;
/** 끊는 데 필요한 피해 (최대 체력 %) */
const CHANT_BREAK_PCT = 22;
const BOSS_CHANT_BREAK_PCT = 5;
/** 단단해진 동안 · 장막 안에서 받는 피해 % */
export const SHELL_PCT = 25;
export const VEIL_PCT = 60;
/** 격노한 몬스터의 피해 % */
export const RAGE_PCT = 140;

type Pt = readonly [number, number];
type Steps = Pt[][];
interface Ctx {
  state: GameState;
  m: Monster;
  h: Hero;
  /** 몬스터에서 나를 향한 쪽과 그 옆 */
  fx: number;
  fy: number;
}
type Shape = (c: Ctx) => Steps;

export interface MoveDef {
  name: string;
  /** 도감과 예고 글에 적는 답 */
  tip: string;
  /** 쓸 수 있는 거리 (체비쇼프) · 다시 쓸 때까지 턴 */
  from: number;
  to: number;
  cd: number;
  /** 한 번 맞을 때의 세기 (공격력의 %) */
  pow: number;
  shape: Shape;
  /** 첫 묶음이 떨어지기까지 더 기다리는 턴 */
  wait?: number;
  debuff?: DebuffSpec;
  /** 떨어진 자리에 남는 것 */
  leave?: 'fire' | 'web' | 'poison';
  /** 이만큼 더 나를 따라 다시 떨어진다 */
  trail?: number;
  /** 줄에 선 다른 몬스터도 맞는다 */
  pierce?: boolean;
  /** 떨어질 때까지 나를 따라다닌다 */
  follow?: boolean;
  /** 떨어진 자리로 몬스터가 옮겨 간다 · 빗나가면 휘청인다 */
  land?: boolean;
  trip?: boolean;
  pull?: boolean;
  charge?: boolean;
  shove?: number;
  /** 기세를 빼앗는다 */
  sap?: number;
  /** 주문을 외운다: 세게 때리면 끊긴다 */
  chant?: Chant;
  /** 쓰기 전에: 물러선다 · 내 등 뒤로 간다 · 끌어당긴다 */
  before?: 'hop' | 'behind' | 'suck';
  /** 단단해진다 (떨어질 때까지 피해가 거의 들어가지 않는다) */
  shell?: boolean;
  /** 떨어진 뒤 스스로 쓰러진다 */
  selfKill?: boolean;
  /** 이때만 쓴다 */
  when?: (state: GameState, m: Monster) => boolean;
  /** 보스: 이 단계부터 · 몇 차례마다 · 그중 몇 번째 */
  stage?: number;
  every?: number;
  at?: number;
}

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const warn = (state: GameState, text: string): void => void state.events.push({ type: 'warn', text });
const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---- 모양 ----------------------------------------------------------------------

/** 앞 i칸 · 옆 k칸 */
const ahead = (c: Ctx, i: number, k: number): Pt => [c.m.x + c.fx * i + c.fy * k, c.m.y + c.fy * i + c.fx * k];
/** 앞으로 갈수록 넓어지는 숨결 */
const cone = (n: number): Shape => (c) => [range(1, n).flatMap((i) => range(-(i - 1), i - 1).map((k) => ahead(c, i, k)))];
/** 나를 향한 곧은 줄 (비스듬해도 된다) */
const lane = (n: number): Shape => (c) => {
  const dx = c.h.x - c.m.x;
  const dy = c.h.y - c.m.y;
  const len = Math.max(1, Math.abs(dx), Math.abs(dy));
  return [range(1, n).map((i) => [c.m.x + Math.round((dx * i) / len), c.m.y + Math.round((dy * i) / len)] as const)];
};
/** 몬스터 둘레에서 lo ~ hi칸 떨어진 고리 */
const band = (c: Ctx, lo: number, hi: number): Pt[] => {
  const out: Pt[] = [];
  for (let y = -hi; y <= hi; y++) for (let x = -hi; x <= hi; x++) if (Math.max(Math.abs(x), Math.abs(y)) >= lo) out.push([c.m.x + x, c.m.y + y]);
  return out;
};
const rings = (...list: Pt[]): Shape => (c) => list.map(([lo, hi]) => band(c, lo, hi));
/** 나를 중심으로 한 네모 · 내가 선 칸 하나 */
const onHero = (r: number): Shape => (c) => [range(-r, r).flatMap((y) => range(-r, r).map((x) => [c.h.x + x, c.h.y + y] as const))];
/** 내 둘레의 바둑판이 번갈아 터진다 */
const checker = (r: number, n: number): Shape => (c) => range(0, n - 1).map((s) => range(-r, r).flatMap((y) => range(-r, r).filter((x) => (Math.abs(x + y) + s) % 2 === 0).map((x) => [c.h.x + x, c.h.y + y] as const)));
/** 몬스터에서 뻗는 네 줄: 십자와 빗금이 번갈아 */
const star = (r: number, ...turns: ('+' | 'x')[]): Shape => (c) => turns.map((t) => range(1, r).flatMap((i) => (t === '+' ? [[i, 0], [-i, 0], [0, i], [0, -i]] : [[i, i], [-i, i], [i, -i], [-i, -i]]).map(([x, y]) => [c.m.x + x, c.m.y + y] as const)));
/** 앞으로 뻗는 나란한 줄들. 묶음마다 어느 줄인지 */
const rows = (n: number, ...lanes: number[][]): Shape => (c) => lanes.map((ks) => ks.flatMap((k) => range(1, n).map((i) => ahead(c, i, k))));
/** 내가 선 칸과 둘레에 흩어지는 n칸 */
const scatter = (n: number, r = 2): Shape => (c) => {
  const list = range(-r, r).flatMap((y) => range(-r, r).filter((x) => x !== 0 || y !== 0).map((x) => [c.h.x + x, c.h.y + y] as Pt));
  const out: Pt[] = [[c.h.x, c.h.y]];
  for (let i = 0; i < n && list.length > 0; i++) out.push(list.splice(Math.floor(rngNext(c.state) * list.length), 1)[0]);
  return [out];
};
const none: Shape = () => [[]];
/** 내 둘레를 노리는 모양 (시야를 나에게서 잰다) */
const AROUND = new WeakSet<Shape>();
const round = (s: Shape): Shape => {
  AROUND.add(s);
  return s;
};

// ---- 기술표 --------------------------------------------------------------------

const allies = (state: GameState, m: Monster, r = 5): Monster[] => state.monsters.filter((o) => o !== m && o.alive && o.active && cheb(o.x, o.y, m.x, m.y) <= r);
const company = (state: GameState, m: Monster): boolean => allies(state, m).length > 0;
const db = (kind: DebuffSpec['kind'], turns: number, power = 0): DebuffSpec => ({ kind, ticks: turns * TURN_TICKS, power });

export const MOVES: Readonly<Partial<Record<MonsterKind, readonly MoveDef[]>>> = {
  // 저주받은 미궁
  goblin: [{ name: '칼 던지고 물러서기', tip: '줄에서 한 칸 비켜서세요', from: 1, to: 2, cd: 6, pow: 190, shape: lane(4), before: 'hop', debuff: db('bleed', 2, 2) }],
  rat: [{ name: '펄쩍 덮치기', tip: '한 칸만 움직이면 헛발을 디뎌 휘청인다', from: 2, to: 3, cd: 6, pow: 210, shape: round(onHero(0)), land: true, trip: true }],
  skeletonArcher: [{ name: '세 발 잇달아 쏘기', tip: '화살이 나를 따라온다. 매 턴 한 칸씩 움직이세요', from: 2, to: 6, cd: 8, pow: 125, shape: round(onHero(0)), trail: 2 }],
  skeletonWarrior: [{ name: '방패 돌격', tip: '옆으로 비키면 벽에 부딪혀 기절한다', from: 2, to: 4, cd: 7, pow: 210, shape: lane(5), charge: true, shove: 1, when: (_s, m) => m.hp > 0 }],
  ghoul: [{ name: '썩은 숨결', tip: '두 턴 안에 옆이나 뒤로 비키세요. 독 웅덩이가 남는다', from: 1, to: 3, cd: 7, pow: 190, shape: cone(3), wait: 1, leave: 'poison', debuff: db('poison', 3, 2) }],
  spider: [{ name: '천장에서 덮치기', tip: '두 턴 안에 두 칸 벗어나세요', from: 2, to: 5, cd: 8, pow: 230, shape: round(onHero(1)), wait: 1, land: true, leave: 'web' }],
  orc: [{ name: '전쟁 함성', tip: '세게 때리면 끊긴다. 놔두면 모두 격노한다', from: 1, to: 6, cd: 9, pow: 0, shape: none, wait: 1, chant: 'rage' }],
  cultist: [{ name: '저주의 표식', tip: '표식이 나를 따라다닌다. 다른 적 곁에서 터뜨리면 그 적도 다친다', from: 1, to: 6, cd: 9, pow: 190, shape: round(onHero(1)), wait: 2, follow: true }],
  slime: [{ name: '산성 흩뿌리기', tip: '빈칸을 골라 밟으세요. 웅덩이가 남는다', from: 1, to: 4, cd: 7, pow: 170, shape: round(scatter(7)), leave: 'poison' }],
  boneCaller: [{ name: '무덤 바둑판', tip: '매 턴 한 칸씩 움직이면 피한다', from: 1, to: 6, cd: 8, pow: 140, shape: round(checker(2, 2)) }],
  tunnelWorm: [{ name: '모래 늪', tip: '끌려간 뒤 두 칸 물러나세요', from: 1, to: 3, cd: 8, pow: 270, shape: rings([1, 1]), wait: 1, before: 'suck' }],
  mimic: [{ name: '혀로 낚아채기', tip: '줄에서 한 칸 비켜서세요', from: 2, to: 4, cd: 6, pow: 150, shape: lane(4), pull: true }],
  // 뱀파이어 성
  cursedKnight: [{ name: '십자 베기', tip: '십자를 피해 비스듬히 섰다가 다시 돌아오세요', from: 1, to: 2, cd: 7, pow: 140, shape: star(3, '+', 'x') }],
  gargoyle: [{ name: '돌 껍질 터뜨리기', tip: '단단해진 동안은 때리지 말고 세 칸 물러나세요', from: 1, to: 2, cd: 8, pow: 260, shape: rings([1, 2]), wait: 1, shell: true, shove: 1 }],
  vampireNoble: [{ name: '안개로 흩어지기', tip: '등 뒤에 나타난다. 두 칸 벗어날 수 없으면 막으세요', from: 2, to: 5, cd: 7, pow: 200, shape: lane(2), before: 'behind', debuff: db('bleed', 3, 3) }],
  banshee: [{ name: '퍼지는 통곡', tip: '물결이 지나간 안쪽으로 한 칸 들어가세요', from: 1, to: 4, cd: 8, pow: 130, shape: rings([1, 1], [2, 2], [3, 3]), sap: 1 }],
  boltGuard: [{ name: '관통 볼트', tip: '줄에 다른 적을 세우면 그 적이 맞는다', from: 2, to: 7, cd: 7, pow: 280, shape: lane(8), wait: 1, pierce: true }],
  candleMaid: [{ name: '촛불 끄기', tip: '세게 때리면 끊긴다. 놔두면 횃불이 꺼지고 적들이 장막에 숨는다', from: 1, to: 6, cd: 10, pow: 0, shape: none, wait: 1, chant: 'veil', when: company }],
  graveHound: [{ name: '사냥 울음', tip: '세게 때리면 끊긴다. 놔두면 둘레의 적이 깨어나 격노한다', from: 2, to: 7, cd: 12, pow: 0, shape: none, wait: 1, chant: 'howl' }],
  hollowArmor: [{ name: '양쪽 베기', tip: '한쪽으로 비켰다가 다시 돌아오세요', from: 1, to: 2, cd: 6, pow: 150, shape: rows(2, [-2, -1, 0], [1, 2]) }],
  bloodBat: [{ name: '초음파', tip: '맞으면 기세를 빼앗긴다. 두 턴 안에 옆이나 뒤로 비키세요', from: 1, to: 3, cd: 7, pow: 150, shape: cone(3), wait: 1, sap: 2 }],
  // 불타는 심연
  hellImp: [{ name: '불덩이 비', tip: '노란 칸 사이의 빈칸으로 가세요. 불길이 남는다', from: 2, to: 6, cd: 8, pow: 200, shape: round(scatter(9)), wait: 1, leave: 'fire' }],
  hellhound: [{ name: '불 뿜기', tip: '두 턴 안에 옆이나 뒤로 비키세요. 불길이 남는다', from: 1, to: 3, cd: 7, pow: 200, shape: cone(3), wait: 1, leave: 'fire', debuff: db('burn', 2, 3) }],
  magmaGolem: [{ name: '갈라지는 대지', tip: '골렘과 나란한 줄에서 비켜서세요. 용암이 남는다', from: 1, to: 4, cd: 8, pow: 240, shape: star(4, '+'), wait: 1, leave: 'fire' }],
  abyssDemon: [{ name: '지면 가르기', tip: '옆으로 비켰다가 가운데로 돌아오세요', from: 1, to: 4, cd: 7, pow: 160, shape: rows(5, [0], [-1, 1]) }],
  ashShaman: [{ name: '재의 기도', tip: '세게 때리면 끊긴다. 놔두면 적이 모두 회복한다', from: 1, to: 7, cd: 9, pow: 0, shape: none, wait: 1, chant: 'mend', when: (s, m) => allies(s, m, 7).some((o) => o.hp * 100 < o.maxHp * 75) }],
  chainWarden: [{ name: '사슬 원무', tip: '바짝 붙으면 맞지 않는다', from: 1, to: 3, cd: 7, pow: 230, shape: rings([2, 3]), when: (s, m) => cheb(m.x, m.y, s.hero.x, s.hero.y) >= 2 }],
  emberWisp: [{ name: '제 몸 터뜨리기', tip: '두 칸 물러나세요. 걷어차거나 쓰러뜨리면 꺼진다. 다른 적도 맞는다', from: 1, to: 2, cd: 4, pow: 340, shape: rings([1, 1]), wait: 1, pierce: true, selfKill: true, when: (_s, m) => m.hp * 2 <= m.maxHp }],
  ashHusk: [{ name: '잿더미 회오리', tip: '물러났다가 바로 다시 붙으세요', from: 1, to: 2, cd: 7, pow: 150, shape: rings([1, 1], [2, 2]) }],
  doomRinger: [{ name: '작은 종', tip: '먼저 바짝 붙었다가 다음 턴에 떨어지세요', from: 1, to: 3, cd: 8, pow: 150, shape: rings([2, 3], [1, 1]) }],
  // 네임드와 추격자
  namedGoblin: [{ name: '그루크의 휘파람', tip: '세게 때리면 끊긴다. 놔두면 고블린 둘이 달려온다', from: 1, to: 7, cd: 14, pow: 0, shape: none, wait: 1, chant: 'call' }],
  namedGhoul: [{ name: '살점 토하기', tip: '빈칸을 골라 밟으세요. 독 웅덩이가 남는다', from: 1, to: 4, cd: 7, pow: 190, shape: round(scatter(10)), leave: 'poison' }],
  namedWraith: [{ name: '에델의 울음', tip: '물결이 지나간 안쪽으로 한 칸 들어가세요', from: 1, to: 4, cd: 8, pow: 140, shape: rings([1, 1], [2, 2], [3, 3]), sap: 2 }],
  namedOrc: [{ name: '도살장 갈고리', tip: '줄에서 한 칸 비켜서세요', from: 2, to: 5, cd: 7, pow: 190, shape: lane(5), pull: true, debuff: db('bleed', 3, 3) }],
  lordValerian: [{ name: '망령의 춤', tip: '십자와 빗금이 번갈아 온다. 매 턴 한 칸씩 움직이세요', from: 1, to: 3, cd: 8, pow: 130, shape: star(3, '+', 'x', '+') }],
  ashExecutioner: [{ name: '처형의 불꽃', tip: '불꽃이 나를 따라온다. 지나온 길로 돌아가지 마세요', from: 1, to: 6, cd: 9, pow: 130, shape: round(onHero(0)), trail: 3, leave: 'fire' }],
  stalker: [{ name: '그림자 걸음', tip: '등 뒤에 나타난다. 막거나 옆으로 비키세요', from: 2, to: 6, cd: 7, pow: 210, shape: lane(2), before: 'behind' }],
  // 보스: 단계와 차례로 쓴다
  boneKing: [
    { name: '무덤의 손', tip: '손이 나를 따라 솟는다. 매 턴 한 칸씩 움직이세요', from: 1, to: 8, cd: 0, pow: 120, shape: round(onHero(0)), trail: 3, stage: 1, every: 9, at: 4 },
    { name: '왕의 창', tip: '줄이 번갈아 떨어진다. 옆 줄로 옮기세요', from: 1, to: 7, cd: 0, pow: 130, shape: rows(8, [-2, 0, 2], [-3, -1, 1, 3]), stage: 2, every: 11, at: 7 },
  ],
  fleshGolem: [
    { name: '살점 흩뿌리기', tip: '빈칸을 골라 밟으세요. 독 웅덩이가 남는다', from: 1, to: 6, cd: 0, pow: 190, shape: round(scatter(10)), leave: 'poison', stage: 1, every: 8, at: 4 },
    { name: '움켜쥐기', tip: '끌려간 뒤 두 칸 물러나세요', from: 1, to: 5, cd: 0, pow: 270, shape: rings([1, 1]), wait: 1, before: 'suck', stage: 2, every: 10, at: 7 },
  ],
  countVlad: [
    { name: '피의 낙인', tip: '낙인이 나를 따라다닌다. 터질 때 막으세요', from: 1, to: 8, cd: 0, pow: 210, shape: round(onHero(1)), wait: 2, follow: true, stage: 1, every: 9, at: 4 },
    { name: '박쥐 장막', tip: '떼가 줄지어 지나간다. 지나간 줄로 옮기세요', from: 1, to: 7, cd: 0, pow: 130, shape: rows(8, [-3, 0, 3], [-2, 1], [-1, 2]), stage: 2, every: 12, at: 7 },
  ],
  duchessIsolde: [
    { name: '유리 조각', tip: '십자와 빗금이 번갈아 온다. 매 턴 한 칸씩 움직이세요', from: 1, to: 6, cd: 0, pow: 125, shape: star(6, '+', 'x', '+'), stage: 1, every: 9, at: 3 },
    { name: '그림자 손', tip: '손이 나를 따라온다. 매 턴 한 칸씩 움직이세요', from: 1, to: 8, cd: 0, pow: 120, shape: round(onHero(0)), trail: 3, sap: 1, stage: 2, every: 11, at: 1 },
  ],
  lordMalok: [
    { name: '불의 고리', tip: '먼저 바짝 붙었다가 다음 턴에 떨어지세요', from: 1, to: 4, cd: 0, pow: 150, shape: rings([2, 4], [1, 1]), wait: 1, stage: 1, every: 9, at: 4 },
    { name: '유성 낙하', tip: '노란 칸 사이의 빈칸으로 가세요. 불길이 남는다', from: 1, to: 8, cd: 0, pow: 230, shape: round(scatter(13)), wait: 1, leave: 'fire', stage: 2, every: 11, at: 5 },
  ],
  warlordAskar: [
    { name: '포격 신호', tip: '포탄이 세 번 떨어진다. 그때마다 두 칸씩 벗어나세요', from: 1, to: 8, cd: 0, pow: 190, shape: round(onHero(1)), wait: 1, trail: 2, stage: 1, every: 11, at: 4 },
    { name: '진군의 북', tip: '세게 때리면 끊긴다. 놔두면 사냥개 둘이 달려온다', from: 1, to: 8, cd: 0, pow: 0, shape: none, wait: 1, chant: 'call', stage: 2, every: 13, at: 8 },
  ],
};
export const movesOf = (kind: MonsterKind): readonly MoveDef[] => MOVES[kind] ?? [];

// ---- 쓰기 ----------------------------------------------------------------------

/** 벽 · 시야 · 지도 밖을 걸러 칸 번호로 */
function cells(state: GameState, m: Monster, pts: readonly Pt[], around: boolean): number[] {
  const out: number[] = [];
  const [ox, oy] = around ? [state.hero.x, state.hero.y] : [m.x, m.y];
  for (const [x, y] of pts) {
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || (x === m.x && y === m.y)) continue;
    const i = y * state.width + x;
    if (isBlockingTile(state.tiles[i]) || out.includes(i) || !hasLineOfSight(state, ox, oy, x, y)) continue;
    out.push(i);
  }
  return out;
}
/** 줄 · 돌진은 벽에서 멈춘다 */
function untilWall(state: GameState, m: Monster, pts: readonly Pt[]): number[] {
  const out: number[] = [];
  for (const [x, y] of pts) {
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x]) || (x === m.x && y === m.y)) break;
    out.push(y * state.width + x);
  }
  return out;
}

/** 기술을 예고한다. 쓸 수 없는 자리면 false */
export function castMove(state: GameState, m: Monster, q: MoveDef): boolean {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return false;
  const name = defOf(state, m).name;
  const was = { mx: m.x, my: m.y, hx: h.x, hy: h.y };
  if (q.before === 'hop') {
    for (let k = 0; k < 2; k++) {
      const now = Math.abs(m.x - h.x) + Math.abs(m.y - h.y);
      if (!stepBest(state, m, (x, y) => (Math.abs(x - h.x) + Math.abs(y - h.y) > now && hasLineOfSight(state, x, y, h.x, h.y) ? 1 + Number(x === h.x || y === h.y) : 0))) break;
    }
    if (cheb(m.x, m.y, h.x, h.y) < 2) return false;
  }
  if (q.before === 'behind') {
    const f = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[t.facing];
    const spot = [[h.x - f[0], h.y - f[1]], [h.x + f[1], h.y + f[0]], [h.x - f[1], h.y - f[0]]].find(([x, y]) => freeTile(state, x, y));
    if (spot === undefined) return false;
    [m.x, m.y] = spot;
  }
  if (q.before === 'suck') {
    for (let k = 0; k < 2 && cheb(m.x, m.y, h.x, h.y) > 1; k++) {
      const dx = Math.sign(m.x - h.x);
      const dy = Math.sign(m.y - h.y);
      const to = (Math.abs(m.x - h.x) >= Math.abs(m.y - h.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]]).find(([x, y]) => (x !== 0 || y !== 0) && freeTile(state, h.x + x, h.y + y));
      if (to === undefined) break;
      h.x += to[0];
      h.y += to[1];
    }
  }
  const undo = (): false => {
    m.x = was.mx;
    m.y = was.my;
    h.x = was.hx;
    h.y = was.hy;
    return false;
  };
  const base = { monsterId: m.id, name: q.name, damage: pct(defOf(state, m).atk, q.pow), check: 'parry' as const, ...aimAt(state) };
  const wait = q.wait ?? 0;
  if (q.chant !== undefined) {
    m.chantHit = 0;
    t.winds.push({ ...base, tiles: [], delay: wait, aimed: false, chant: q.chant });
  } else {
    const wide = Math.abs(h.x - m.x) >= Math.abs(h.y - m.y);
    const c: Ctx = { state, m, h, fx: wide ? Math.sign(h.x - m.x) : 0, fy: wide ? 0 : Math.sign(h.y - m.y) };
    const here = h.y * state.width + h.x;
    const steps = q.shape(c).map((pts) => (q.charge === true || q.pull === true || q.pierce === true && q.selfKill !== true ? untilWall(state, m, pts) : cells(state, m, pts, AROUND.has(q.shape))));
    if (!steps.some((s) => s.includes(here))) return undo();
    if (q.charge === true && m.x !== h.x && m.y !== h.y) return undo();
    const many = steps.length > 1 || q.trail !== undefined;
    if (many) {
      t.worst = 0;
      for (const p of state.squad ?? []) p.turn.worst = 0;
    }
    steps.forEach((tiles, i) =>
      t.winds.push({
        ...base,
        tiles,
        delay: wait + i,
        aimed: true,
        ...(many ? { combo: true } : {}),
        ...(i < steps.length - 1 || q.trail !== undefined ? { more: true } : {}),
        ...(q.debuff !== undefined ? { debuff: q.debuff } : {}),
        ...(q.leave !== undefined ? { leave: q.leave } : {}),
        ...(q.trail !== undefined ? { trail: q.trail, gap: wait, r: q.shape(c)[0].length > 1 ? 1 : 0 } : {}),
        ...(q.pierce === true || q.follow === true ? { pierce: true } : {}),
        ...(q.follow === true ? { follow: true } : {}),
        ...(q.land === true ? { land: here, ...(q.trip === true ? { trip: true } : {}) } : {}),
        ...(q.pull === true ? { pull: true } : {}),
        ...(q.charge === true ? { charge: true } : {}),
        ...(q.shove !== undefined ? { shove: q.shove } : {}),
        ...(q.sap !== undefined ? { sap: q.sap } : {}),
        ...(q.selfKill === true ? { selfKill: true } : {}),
      }),
    );
  }
  if (q.shell === true) m.shell = true;
  m.castingCheckId = 1;
  warn(state, `${josa(name, '이', '가')} ${josa(q.name, '을', '를')} ${q.chant !== undefined ? '시작했다' : '준비한다'}!`);
  return true;
}

/** 일반 몬스터의 차례: 추가 기술을 골랐으면 true */
export function moveTurn(state: GameState, m: Monster, d: number, sight: boolean): boolean {
  const q = MOVES[m.kind]?.[0];
  if (q === undefined || q.every !== undefined || !sight || state.training === true || (m.moveCd ?? 0) > 0 || m.echo === true) return false;
  if (d < q.from || d > q.to || windCount(state) >= maxWinds(state) || (q.when !== undefined && !q.when(state, m))) return false;
  if (rngPercent(state) >= (deepRule(state, 1) ? DEEP_MOVE_PCT : 0) + MOVE_CHANCE[0] + Math.trunc(((MOVE_CHANCE[1] - MOVE_CHANCE[0]) * grownPct(state)) / 100)) return false;
  if (!castMove(state, m, q)) return false;
  m.moveCd = Math.max(2, q.cd - (deepRule(state, 1) ? DEEP_MOVE_CD : 0));
  return true;
}
/** 보스의 차례: 단계와 차례가 맞으면 쓴다 */
export function bossMove(state: GameState, m: Monster, stage: number, step: number): boolean {
  const d = cheb(m.x, m.y, state.hero.x, state.hero.y);
  for (const q of [...movesOf(m.kind)].reverse()) {
    if (q.every === undefined || stage < (q.stage ?? 1) || step % q.every !== q.at || d < q.from || d > q.to) continue;
    if (castMove(state, m, q)) return true;
  }
  return false;
}

// ---- 떨어지기 ------------------------------------------------------------------

/** 표식은 나를 따라다닌다: 내가 움직일 때마다 칸을 다시 센다 */
export function followWinds(state: GameState): void {
  for (const w of state.turn?.winds ?? []) {
    if (w.follow !== true) continue;
    const h = w.who !== undefined && w.who !== state.me ? state.squad?.[w.who]?.hero : state.hero;
    if (h === undefined) continue;
    w.tiles = square(state, h.x, h.y, 1);
  }
}
function square(state: GameState, cx: number, cy: number, r: number): number[] {
  const out: number[] = [];
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < state.width && y < state.height && !isBlockingTile(state.tiles[y * state.width + x])) out.push(y * state.width + x);
  return out;
}

/** 공격이 떨어진 뒤의 일. blast: 그 자리의 다른 몬스터를 다치게 한다 · kill: 스스로 쓰러진다. hitHero: 떨어질 때 그 칸에 영웅이 있었다 */
export function moveLanded(state: GameState, m: Monster, w: TurnWind, hitHero: boolean, blast: (o: Monster, label: string) => void, kill: () => void): void {
  const t = state.turn;
  const W = state.width;
  if (t === undefined) return;
  if (w.more !== true) m.shell = undefined;
  const at = m.y * W + m.x;
  if (w.pierce === true) for (const o of [...state.monsters]) if (o !== m && o.alive && w.tiles.includes(o.y * W + o.x)) blast(o, w.name);
  if (w.leave !== undefined) {
    const tiles = w.tiles.filter((i) => i !== at && !solidGround(groundAt(state, i % W, Math.floor(i / W))));
    if (tiles.length > 0) t.zones.push({ tiles, left: w.leave === 'web' ? 7 : 4, lava: w.leave === 'fire', ...(w.leave === 'fire' ? { fire: true } : w.leave === 'web' ? { web: true } : { poison: true }) });
  }
  if (!m.alive || m.stun > 0 || m.groggy > 0) return;
  if (w.land !== undefined) {
    const spot = [w.land, w.land + 1, w.land - 1, w.land + W, w.land - W].find((i) => freeTile(state, i % W, Math.floor(i / W)));
    if (spot !== undefined) {
      m.x = spot % W;
      m.y = Math.floor(spot / W);
    }
    if (w.trip === true && !hitHero) {
      m.stun = TURN_TICKS * 2;
      state.events.push({ type: 'groggy', text: `${josa(defOf(state, m).name, '이', '가')} 헛발을 디뎌 휘청인다!` });
    }
  }
  if (w.selfKill === true) return kill();
  if ((w.trail ?? 0) > 0) {
    const h = w.who !== undefined && w.who !== state.me ? state.squad?.[w.who]?.hero : state.hero;
    const left = (w.trail ?? 1) - 1;
    if (h === undefined) return void (m.castingCheckId = -1);
    const next: TurnWind = { ...w, tiles: square(state, h.x, h.y, w.r ?? 0), delay: w.gap ?? 0, trail: left, aimed: true };
    if (left === 0) next.more = undefined;
    t.winds.push(next);
  }
}

// ---- 주문 ----------------------------------------------------------------------

/** 외우는 동안 충분히 때리면 끊긴다 */
export function breakChant(state: GameState, m: Monster, dmg: number, boss: boolean): void {
  const t = state.turn;
  const w = t?.winds.find((q) => q.monsterId === m.id && q.chant !== undefined);
  if (t === undefined || w === undefined || m.hp <= 0) return;
  m.chantHit = (m.chantHit ?? 0) + dmg;
  if (m.chantHit * 100 < m.maxHp * (boss ? BOSS_CHANT_BREAK_PCT : CHANT_BREAK_PCT)) return;
  t.winds = t.winds.filter((q) => q !== w);
  m.castingCheckId = -1;
  m.chantHit = undefined;
  m.stun = Math.max(m.stun, TURN_TICKS);
  state.events.push({ type: 'groggy', text: `${josa(w.name, '을', '를')} 끊었다! ${josa(defOf(state, m).name, '이', '가')} 휘청인다` });
}

/** 주문이 끝났다 */
export function endChant(state: GameState, m: Monster, w: TurnWind): void {
  m.chantHit = undefined;
  const near = [m, ...allies(state, m, w.chant === 'mend' ? 7 : 5)];
  switch (w.chant) {
    case 'rage':
      for (const o of near) o.rage = 5;
      return warn(state, `${w.name}이 울려 퍼졌다! 둘레의 적 ${near.length}마리가 네 턴 동안 격노한다`);
    case 'howl': {
      let woke = 0;
      for (const o of state.monsters) {
        if (!o.alive || cheb(o.x, o.y, m.x, m.y) > 9 || defOf(state, o).boss === true || o.mark !== undefined) continue;
        if (!o.active) woke++;
        o.active = true;
        o.mood = undefined;
        if (o.active) o.rage = 4;
      }
      return warn(state, `사냥 울음이 울려 퍼졌다! ${woke > 0 ? `잠들어 있던 적 ${woke}마리가 깨어나 ` : ''}적들이 세 턴 동안 격노한다`);
    }
    case 'veil': {
      for (const o of near) if (o !== m) o.veil = 5;
      const out = torchesOf(state)
        .map((q, k) => ({ k, d: cheb(q.fx, q.fy, m.x, m.y) }))
        .filter((q) => q.d <= 7 && !torchOut(state, q.k));
      for (const q of out) (state.doused ??= []).push(q.k);
      return warn(state, `촛불이 꺼졌다! ${out.length > 0 ? `횃불 ${out.length}개가 꺼지고 ` : ''}적들이 네 턴 동안 장막에 숨어 피해를 덜 받는다`);
    }
    case 'mend':
      for (const o of near) if (o !== m && defOf(state, o).boss !== true) o.hp = Math.min(o.maxHp, o.hp + pct(o.maxHp, 30));
      return warn(state, '재의 기도가 끝났다! 둘레의 적이 모두 회복했다');
    case 'call': {
      const kind: MonsterKind = m.kind === 'warlordAskar' ? 'hellhound' : 'goblin';
      let n = 0;
      for (let r = 1; r <= 3 && n < 2; r++)
        for (let y = m.y - r; y <= m.y + r && n < 2; y++)
          for (let x = m.x - r; x <= m.x + r && n < 2; x++) {
            if (cheb(x, y, m.x, m.y) !== r || (x + y) % 2 !== 0 || !freeTile(state, x, y) || heroAt(state, x, y) || cheb(x, y, state.hero.x, state.hero.y) < 2) continue;
            const g = createMonster(state.monsters.length, kind, x, y, m.roomId, 'normal', false);
            toughen(state, g);
            g.maxHp = Math.max(1, pct(g.maxHp, 55));
            g.hp = g.maxHp;
            g.echo = g.active = g.noticed = true;
            if (m.boss !== undefined) g.bossSummon = true;
            state.monsters.push(g);
            n++;
          }
      return warn(state, n > 0 ? `${w.name}에 ${josa(defOf(state, state.monsters[state.monsters.length - 1]).name, '이', '가')} ${n}마리 달려왔다!` : `${w.name}에 아무도 오지 않았다`);
    }
    default:
  }
}
