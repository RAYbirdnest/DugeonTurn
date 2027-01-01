// 맹약 (v9.1): 한 판 동안만 이어지는 약속. 들어갈 때 · 층을 내려갈 때 · 이름난 적과 보스를 쓰러뜨릴 때 셋 중 하나를 고른다.
// 같은 갈래를 셋 모으면 완성 효과가 더해진다. 여기에는 목록과 고르기만 두고, 효과는 저마다의 자리(combat · turn · terrain · sim)에서 has()로 본다.
import { createRng } from './rng';
import { isLit } from './torch';
import type { GameState, Hero, Monster } from './types';

export type PactKind = 'vigor' | 'parry' | 'boot' | 'shade' | 'plague' | 'life' | 'peril';
export type PactId =
  | 'boil' | 'rekindle' | 'spill' | 'light'
  | 'peak' | 'ghost' | 'brace' | 'breath'
  | 'boots' | 'fuse' | 'target' | 'ash'
  | 'quiet' | 'night' | 'seam' | 'vanish'
  | 'fang' | 'wildfire' | 'freeze' | 'rupture'
  | 'heart' | 'cup' | 'feast' | 'ward'
  | 'glass' | 'hunger' | 'greed' | 'haste';

/** 터지는 빛깔 (화면용) */
export type PactHue = 'fire' | 'venom' | 'ghost' | 'force';

export interface PactDef {
  name: string;
  kind: PactKind;
  desc: string;
}

/** 갈래의 이름과 셋을 모았을 때의 완성 효과 */
export const PACT_KINDS: Readonly<Record<PactKind, { name: string; full: string; color: string }>> = {
  vigor: { name: '기세', full: '폭발 피해 +30%', color: '#ffa23c' },
  parry: { name: '응수', full: '예고 공격을 막으면 다음 공격은 반드시 치명타', color: '#8fd0ff' },
  boot: { name: '발길질', full: '함정과 지형으로 쓰러뜨리면 기세가 가득 찬다', color: '#e08a5a' },
  shade: { name: '그림자', full: '기습할 때마다 이 판 동안 주는 피해 +5% (최대 50%)', color: '#b49aff' },
  plague: { name: '역병', full: '독 · 출혈 · 화상 피해가 두 배', color: '#9ad06a' },
  life: { name: '생명', full: '최대 체력 +20%', color: '#ff8a8a' },
  peril: { name: '위험', full: '', color: '#ff5a4a' },
};

export const PACTS: Readonly<Record<PactId, PactDef>> = {
  boil: { name: '끓는 피', kind: 'vigor', desc: '싸움을 기세 4칸으로 시작한다' },
  rekindle: { name: '꺼지지 않는 불꽃', kind: 'vigor', desc: '기세 폭발로 적을 쓰러뜨리면 기세 3칸을 돌려받는다' },
  spill: { name: '넘치는 힘', kind: 'vigor', desc: '기세가 가득 찬 뒤 넘친 만큼 둘레 한 칸의 적을 모두 친다' },
  light: { name: '가벼운 손', kind: 'vigor', desc: '기세 1칸짜리 스킬을 쓰면 추가 행동이 절반 찬다' },
  peak: { name: '완벽한 순간', kind: 'parry', desc: '예고 공격을 완벽하게 막으면 기세가 가득 찬다' },
  ghost: { name: '잔상', kind: 'parry', desc: '예고 공격을 피하면 있던 자리에 남은 잔상이 터져 둘레의 적을 친다' },
  brace: { name: '굳센 팔', kind: 'parry', desc: '예고 공격을 막으면 둘레의 적을 모두 한 칸 밀쳐 낸다' },
  breath: { name: '숨 고르기', kind: 'parry', desc: '예고 공격을 막을 때마다 체력 3% 회복' },
  boots: { name: '무쇠 장화', kind: 'boot', desc: '차기를 2턴마다 쓰고, 한 칸 더 멀리 민다' },
  fuse: { name: '뇌관', kind: 'boot', desc: '걷어찬 적이 어딘가에 부딪히면 폭발해 둘레의 적까지 다친다 (나는 다치지 않는다)' },
  target: { name: '발자국', kind: 'boot', desc: '걷어찬 적은 3턴 동안 받는 피해 +40%' },
  ash: { name: '재의 망토', kind: 'boot', desc: '불길 · 용암 · 폭발 · 화상이 나를 해치지 않는다' },
  quiet: { name: '소리 없는 칼', kind: 'shade', desc: '기습으로 쓰러뜨리면 그 턴에는 아무도 알아채지 못한다' },
  night: { name: '밤눈', kind: 'shade', desc: '싸움이 시작되면 가까운 횃불이 꺼진다. 어두운 칸에 서 있으면 주는 피해 +40%' },
  seam: { name: '벌어진 틈', kind: 'shade', desc: '휘청이거나 기절한 적을 치면 기습처럼 두 배로 아프다' },
  vanish: { name: '사라지기', kind: 'shade', desc: '싸움마다 한 번, 적을 쓰러뜨리면 남은 적이 나를 2턴 동안 놓친다' },
  fang: { name: '독니', kind: 'plague', desc: '기본 공격이 맞을 때마다 독을 한 번 묻힌다' },
  wildfire: { name: '번지는 불길', kind: 'plague', desc: '불붙은 적이 쓰러지면 둘레의 적에게 불이 옮는다' },
  freeze: { name: '얼어붙은 칼', kind: 'plague', desc: '느려진 적을 스킬로 치면 1턴 얼어붙고 둔화가 풀린다 (보스 제외)' },
  rupture: { name: '터지는 상처', kind: 'plague', desc: '상태이상이 둘 이상 걸린 적은 쓰러질 때 폭발해 둘레를 친다' },
  heart: { name: '두 번째 심장', kind: 'life', desc: '한 번, 쓰러질 때 체력 30%로 일어난다' },
  cup: { name: '피의 잔', kind: 'life', desc: '회복 물약을 마시면 기세가 가득 차고 3턴 동안 주는 피해 +40%' },
  feast: { name: '사냥꾼의 식사', kind: 'life', desc: '정예나 이름난 적을 쓰러뜨리면 체력 15% 회복' },
  ward: { name: '돌가죽', kind: 'life', desc: '싸움마다 처음 맞는 공격을 막아 낸다' },
  glass: { name: '유리 심장', kind: 'peril', desc: '주는 피해 +50% · 대신 적의 공격에 받는 피해 +30%' },
  hunger: { name: '굶주린 검', kind: 'peril', desc: '스킬에 기세가 들지 않고 스킬 피해 +40% · 대신 쓸 때마다 체력 2%' },
  greed: { name: '탐욕의 열쇠', kind: 'peril', desc: '보물상자마다 물건이 하나 더 나온다 · 대신 열 때마다 가까운 적이 깨어난다' },
  haste: { name: '빠른 심장', kind: 'peril', desc: '막기를 뺀 세 번째 행동마다 시간이 흐르지 않는다 · 대신 저주의 안개가 30% 빨리 조여 온다' },
};
export const PACT_IDS = Object.keys(PACTS) as PactId[];

/** 같은 갈래를 이만큼 모으면 완성 */
export const PACT_FULL = 3;
/** 위험한 맹약이 한 장 섞일 확률 % */
const PERIL_PCT = 22;

export const has = (h: Hero, id: PactId): boolean => h.pacts !== undefined && h.pacts.includes(id);
export const pactCount = (h: Hero, kind: PactKind): number => (h.pacts ?? []).reduce((n, id) => n + (PACTS[id].kind === kind ? 1 : 0), 0);
export const fullPact = (h: Hero, kind: PactKind): boolean => h.pacts !== undefined && kind !== 'peril' && pactCount(h, kind) >= PACT_FULL;

/** 맹약이 나오는 판 (훈련장과 투기장은 빼고) */
const pactRun = (state: GameState): boolean => state.turn !== undefined && state.floor !== undefined && state.training !== true && state.duel === undefined;

/** 카드 세 장을 뽑는다: 갈래가 서로 다르고, 가진 갈래일수록 잘 나온다 */
function deal(state: GameState, h: Hero, me: number): PactId[] {
  const own = h.pacts ?? [];
  const n = (h.pactSeen = (h.pactSeen ?? 0) + 1);
  const rng = createRng((state.seed ^ Math.imul(n * 31 + me * 7 + 5, 0x9e3779b1)) >>> 0);
  const out: PactId[] = [];
  if (n > 1 && rng.int(0, 99) < PERIL_PCT) {
    const list = PACT_IDS.filter((id) => PACTS[id].kind === 'peril' && !own.includes(id));
    if (list.length > 0) out.push(rng.pick(list));
  }
  while (out.length < 3) {
    const list = PACT_IDS.filter((id) => PACTS[id].kind !== 'peril' && !own.includes(id) && !out.some((o) => PACTS[o].kind === PACTS[id].kind));
    if (list.length === 0) break;
    const weight = (id: PactId): number => 2 + Math.min(2, pactCount(h, PACTS[id].kind)) * 2;
    let r = rng.int(0, list.reduce((a, id) => a + weight(id), 0) - 1);
    const hit = list.find((id) => (r -= weight(id)) < 0);
    out.push(hit ?? list[0]);
  }
  return out;
}

/** 영웅에게 맹약을 하나 고를 기회를 준다 */
export function offerPact(state: GameState, h: Hero = state.hero, me: number = state.me): void {
  if (!pactRun(state)) return;
  h.pactDue = (h.pactDue ?? 0) + 1;
  if (h.pactDeal === undefined) h.pactDeal = deal(state, h, me);
  if (h.pactDeal.length === 0) h.pactDeal = h.pactDue = undefined;
}

/** 판에 있는 모두에게 (이름난 적과 보스 · 층을 내려갈 때) */
export function offerAll(state: GameState): void {
  if (state.squad === null) return offerPact(state);
  state.squad.forEach((p, i) => {
    if (p.phase !== 'dead' && p.phase !== 'escaped') offerPact(state, p.hero, i);
  });
}

/** 누구든 갖고 있으면 (판 전체에 미치는 것) */
export const anyHero = (state: GameState, ok: (h: Hero) => boolean): boolean => (state.squad === null ? ok(state.hero) : state.squad.some((p) => p.phase !== 'dead' && p.phase !== 'escaped' && ok(p.hero)));

/** 새 판: 지난 판의 맹약을 지운다 */
export function clearPacts(h: Hero): void {
  h.pacts = h.pactDue = h.pactDeal = h.pactSeen = h.pactFx = undefined;
}

/** 고른 맹약을 맺는다. 최대 체력이 바뀌면 부른 쪽에서 다시 계산한다 */
export function takePact(state: GameState, id: PactId): boolean {
  const h = state.hero;
  if ((h.pactDue ?? 0) <= 0 || h.pactDeal?.includes(id) !== true || has(h, id)) return false;
  const kind = PACTS[id].kind;
  const was = fullPact(h, kind);
  h.pacts = [...(h.pacts ?? []), id];
  h.pactDue = (h.pactDue ?? 1) - 1;
  h.pactDeal = h.pactDue > 0 ? deal(state, h, state.me) : undefined;
  if (h.pactDeal?.length === 0) h.pactDeal = h.pactDue = undefined;
  state.events.push({ type: 'item', text: `맹약 「${PACTS[id].name}」: ${PACTS[id].desc}` });
  if (!was && fullPact(h, kind)) state.events.push({ type: 'perk', text: `${PACT_KINDS[kind].name}의 맹약 완성! ${PACT_KINDS[kind].full}` });
  return true;
}

/** 터뜨릴 것을 미뤄 둔다: 이 행동이 끝난 뒤 차례로 터진다 (turn.ts flushPacts) */
export function pactBlast(state: GameState, x: number, y: number, power: number, label: string, hue: PactHue, burn = false): void {
  const t = state.turn;
  if (t === undefined) return;
  (t.blasts ??= []).push({ x, y, power, label, hue, ...(burn ? { burn: true } : {}) });
}

/** 맹약이 더하는 피해 %. sneak: 이미 기습으로 두 배가 된 공격 */
export function pactPower(state: GameState, m: Monster, sneak: boolean): number {
  const h = state.hero;
  const n = state.turn?.n ?? 0;
  let add = (m.soft ?? 0) >= n && m.soft !== undefined ? 40 : 0;
  if (h.pacts === undefined) return add;
  const fx = h.pactFx;
  if (has(h, 'glass')) add += 50;
  if (has(h, 'night') && !isLit(state, h.x, h.y)) add += 40;
  if (has(h, 'seam') && !sneak && (m.groggy > 0 || m.stun > 0)) add += 100;
  if (fx?.rage !== undefined && fx.rage >= n) add += 40;
  if (fullPact(h, 'shade')) add += fx?.shade ?? 0;
  return add;
}
