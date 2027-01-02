// 마스터리 그물망 (v10.0): 레벨 30부터 500까지 오를 때마다 1점을 받아, 이어진 칸을 따라 찍는다.
// 길은 아홉(무기 다섯 · 공통 넷), 길마다 작은 칸 아홉과 핵심 칸 둘. 핵심 칸은 모두 합쳐 셋까지만 켠다.
// 모두 정수로 센다: 힘은 0.1% 단위(10 = 1%). 화면(masteryUi.ts)과 저장(adventurer.ts), 전투(combat.ts · turn.ts)가 이 표를 쓴다.
import type { ClassId } from './data';

/** 점수를 받기 시작하는 레벨 · 마지막 레벨 */
export const MASTERY_FROM = 30;
export const MASTERY_MAX_LEVEL = 500;
/** 켤 수 있는 핵심 칸 수 */
export const MASTERY_KEYS = 3;
const KEY_COST = 20;

export type WayId = 'sw' | 'ax' | 'lf' | 'dg' | 'mo' | 'bw' | 'ex' | 'mg' | 'lt';
/** 둘러선 차례 (이웃한 길끼리 이어진다) */
export const WAYS: readonly WayId[] = ['sw', 'ax', 'lf', 'dg', 'mo', 'bw', 'ex', 'mg', 'lt'];
export const WAY_INFO: Readonly<Record<WayId, { name: string; color: string; family: ClassId | null; desc: string }>> = {
  sw: { name: '검', color: '#8fb8e8', family: 'warrior', desc: '검 계열을 들었을 때만 켜진다' },
  ax: { name: '도끼', color: '#e08a5a', family: 'barbarian', desc: '도끼 계열을 들었을 때만 켜진다' },
  lf: { name: '생존', color: '#7cc68a', family: null, desc: '어느 무기를 들어도 켜진다' },
  dg: { name: '단검', color: '#b98ae0', family: 'rogue', desc: '단검 계열을 들었을 때만 켜진다' },
  mo: { name: '기세', color: '#f0b04a', family: null, desc: '어느 무기를 들어도 켜진다' },
  bw: { name: '활', color: '#9ccf5e', family: 'ranger', desc: '활 계열을 들었을 때만 켜진다' },
  ex: { name: '탐험', color: '#6cc6c0', family: null, desc: '어느 무기를 들어도 켜진다' },
  mg: { name: '마법', color: '#7f9cf0', family: 'mage', desc: '마법 계열을 들었을 때만 켜진다' },
  lt: { name: '약탈', color: '#e0c46a', family: null, desc: '어느 무기를 들어도 켜진다' },
};

/** 작은 칸의 힘 (0.1% 단위. judge는 0.1ms, luck은 0.1점) */
export type Gain =
  | 'dmg' | 'skill' | 'sore' | 'full' | 'low' | 'sneak' | 'boss' | 'burst'
  | 'crit' | 'counter' | 'poise' | 'judge' | 'block' | 'evade'
  | 'hp' | 'cut' | 'kill' | 'potion' | 'resist'
  | 'rest' | 'trap' | 'xp' | 'gold' | 'loot' | 'luck' | 'book';
const GAIN_TEXT: Readonly<Record<Gain, string>> = {
  dmg: '주는 피해 +N%', skill: '스킬 피해 +N%', sore: '독 · 출혈 · 화상 · 둔화에 걸린 적 피해 +N%', full: '체력이 가득한 적 피해 +N%', low: '내 체력 35% 아래에서 피해 +N%',
  sneak: '기습 피해 +N%', boss: '보스와 네임드 피해 +N%', burst: '기세 폭발 피해 +N%', crit: '치명타 피해 +N%', counter: '반격 피해 +N%', poise: '무력화 +N%', judge: '막기 여유 +Nms',
  block: '막기로 줄이는 피해 +N%p', evade: '회피 +N%p', hp: '최대 체력 +N%', cut: '받는 피해 -N%', kill: '처치하면 체력 +N%', potion: '물약 회복 +N%', resist: '상태 이상 저항 +N%p',
  rest: '쉴 때 회복 +N%', trap: '함정 · 불길 · 독 피해 -N%', xp: '얻는 경험치 +N%', gold: '던전에서 줍는 금화 +N%', loot: '상자에서 물건이 더 나올 확률 +N%p', luck: '행운 +N', book: '상자에서 봉인된 서적이 나올 확률 +N%p',
};
export const gainText = (g: Gain, v10: number): string => GAIN_TEXT[g].replace('N', `${Math.floor(v10 / 10)}${v10 % 10 !== 0 ? `.${v10 % 10}` : ''}`);

export type KeyId =
  | 'swFlow' | 'swWall' | 'axBlood' | 'axReap' | 'dgFade' | 'dgVenom' | 'bwDark' | 'bwStride' | 'mgEcho' | 'mgGlass'
  | 'lfLast' | 'lfThick' | 'moSix' | 'moStep' | 'exLamp' | 'exShade' | 'ltMore' | 'ltBag';
const KEYS: Readonly<Record<WayId, readonly [KeyId, string, string][]>> = {
  sw: [['swFlow', '흐르는 칼날', '완벽하게 막으면 다음 스킬이 기세를 1칸 덜 쓴다'], ['swWall', '무너지지 않는 벽', '막기로 줄이는 피해 +10%p. 대신 기본 공격 피해 -10%']],
  ax: [['axBlood', '피의 대가', '체력이 절반 아래면 주는 피해 +20%, 받는 피해 +10%'], ['axReap', '처형인', '체력이 20% 아래로 떨어진 일반 적은 그 자리에서 쓰러진다 (보스 · 네임드 제외)']],
  dg: [['dgFade', '그림자 잠수', '적을 쓰러뜨리면 둘레의 적이 2턴 동안 나를 놓친다 (8턴에 한 번)'], ['dgVenom', '독니의 솜씨', '독에 걸린 적을 때리면 25% 확률로 치명타']],
  bw: [['bwDark', '어둠 사냥꾼', '불빛 없는 먼 적도 제대로 맞힌다. 대신 붙은 적에게 주는 피해 -20%'], ['bwStride', '발걸음 사격', '움직인 다음 턴의 사격 피해 +20%']],
  mg: [['mgEcho', '되울림', '스킬을 두 번 쓸 때마다 기세 1칸이 돌아온다'], ['mgGlass', '유리 대포', '마법 스킬 피해 +20%. 대신 켜 둔 동안 무기와 상관없이 최대 체력 -15%']],
  lf: [['lfLast', '마지막 숨', '한 판에 한 번, 쓰러질 피해를 받아도 체력 1로 버틴다'], ['lfThick', '굳은살', '한 번에 최대 체력의 25%를 넘는 피해는 넘는 만큼 절반만 받는다']],
  mo: [['moSix', '넘치는 그릇', '기세가 여섯 칸까지 쌓인다. 폭발에는 다섯 칸만 쓴다'], ['moStep', '흐르는 발', '예고 공격을 피하면 기세 1칸을 더 얻는다']],
  ex: [['exLamp', '밝은 등불', '등불이 한 칸 더 멀리 닿는다. 어둠 속 적도 한 칸 더 멀리서 알아본다'], ['exShade', '어둠의 벗', '불빛이 없는 곳에 서 있으면 받는 피해 -10%']],
  lt: [['ltMore', '꼼꼼한 손', '층마다 처음 여는 보물상자에서 물건이 하나 더 나온다'], ['ltBag', '덧댄 가방', '가방이 한 줄 길어진다']],
};

/** 작은 칸 아홉: 문(10단계) 하나와 7단계 여덟. 이름 · 힘 · 단계마다 값 */
type Small = readonly [string, Gain, number];
const SMALL: Readonly<Record<WayId, readonly Small[]>> = {
  sw: [['검의 길', 'dmg', 2], ['예리함', 'dmg', 3], ['굳센 자세', 'block', 3], ['되받아치기', 'counter', 15], ['예리함', 'dmg', 3], ['무게 싣기', 'poise', 10], ['눈썰미', 'judge', 20], ['급소 베기', 'crit', 10], ['예리함', 'dmg', 3]],
  ax: [['도끼의 길', 'dmg', 2], ['묵직함', 'dmg', 3], ['피 냄새', 'sore', 10], ['무게 싣기', 'poise', 10], ['묵직함', 'dmg', 3], ['궁지의 힘', 'low', 15], ['피의 포식', 'kill', 2], ['쪼개기', 'crit', 10], ['묵직함', 'dmg', 3]],
  dg: [['단검의 길', 'dmg', 2], ['날렵함', 'dmg', 3], ['벌어진 상처', 'sore', 10], ['숨죽이기', 'sneak', 30], ['날렵함', 'dmg', 3], ['가벼운 발', 'evade', 3], ['되받아치기', 'counter', 15], ['급소 찌르기', 'crit', 15], ['날렵함', 'dmg', 3]],
  bw: [['활의 길', 'dmg', 2], ['팽팽함', 'dmg', 3], ['첫 화살', 'full', 15], ['큰 사냥', 'boss', 5], ['팽팽함', 'dmg', 3], ['꿰뚫기', 'poise', 10], ['숨죽이기', 'sneak', 20], ['급소 사격', 'crit', 15], ['팽팽함', 'dmg', 3]],
  mg: [['마법의 길', 'dmg', 2], ['깊은 이해', 'dmg', 3], ['번지는 저주', 'sore', 10], ['주문 다듬기', 'skill', 5], ['깊은 이해', 'dmg', 3], ['흔들기', 'poise', 10], ['터지는 힘', 'burst', 10], ['과부하', 'crit', 10], ['깊은 이해', 'dmg', 3]],
  lf: [['생존의 길', 'hp', 4], ['두꺼운 몸', 'hp', 4], ['단단함', 'cut', 4], ['물약 다루기', 'potion', 10], ['두꺼운 몸', 'hp', 4], ['버티기', 'resist', 10], ['피의 포식', 'kill', 2], ['두꺼운 몸', 'hp', 4], ['단단함', 'cut', 4]],
  mo: [['기세의 길', 'poise', 4], ['몰아치기', 'poise', 4], ['스킬 다듬기', 'skill', 3], ['되받아치기', 'counter', 10], ['몰아치기', 'poise', 4], ['터지는 힘', 'burst', 10], ['눈썰미', 'judge', 20], ['스킬 다듬기', 'skill', 3], ['큰 상대', 'boss', 4]],
  ex: [['탐험의 길', 'rest', 10], ['깊은 숨', 'rest', 15], ['조심스러운 발', 'trap', 15], ['배우는 눈', 'xp', 5], ['깊은 숨', 'rest', 15], ['숨죽이기', 'sneak', 20], ['배우는 눈', 'xp', 5], ['물약 다루기', 'potion', 10], ['조심스러운 발', 'trap', 15]],
  lt: [['약탈의 길', 'gold', 10], ['동전 냄새', 'gold', 20], ['더듬는 손', 'loot', 10], ['행운', 'luck', 10], ['동전 냄새', 'gold', 20], ['책 냄새', 'book', 5], ['행운', 'luck', 10], ['더듬는 손', 'loot', 10], ['행운', 'luck', 10]],
};

export interface MasteryNode {
  id: string;
  way: WayId;
  index: number;
  name: string;
  /** 단계 수 · 한 단계의 점수 */
  max: number;
  cost: number;
  gain?: Gain;
  per?: number;
  key?: KeyId;
  desc?: string;
  /** 놓인 자리: 가운데에서의 거리(0~1) · 길의 가운데에서 벗어난 각도(라디안) */
  r: number;
  a: number;
}

/** 길 안에서의 자리 (거리 · 각도) */
const SPOT: readonly (readonly [number, number])[] = [[0.3, 0], [0.47, -0.16], [0.47, 0.16], [0.64, -0.23], [0.64, 0], [0.64, 0.23], [0.81, -0.24], [0.81, 0], [0.81, 0.24], [0.98, -0.13], [0.98, 0.13]];
const INNER: readonly (readonly [number, number])[] = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [3, 6], [4, 7], [5, 8], [6, 7], [7, 8], [6, 9], [7, 9], [7, 10], [8, 10]];

export const NODES: readonly MasteryNode[] = WAYS.flatMap((way) => [
  ...SMALL[way].map(([name, gain, per], i): MasteryNode => ({ id: `${way}${i}`, way, index: i, name, max: i === 0 ? 10 : 7, cost: 1, gain, per, r: SPOT[i][0], a: SPOT[i][1] })),
  ...KEYS[way].map(([key, name, desc], k): MasteryNode => ({ id: `${way}${9 + k}`, way, index: 9 + k, name, max: 1, cost: KEY_COST, key, desc, r: SPOT[9 + k][0], a: SPOT[9 + k][1] })),
]);
const BY_ID = new Map(NODES.map((n) => [n.id, n]));
export const nodeOf = (id: string): MasteryNode | undefined => BY_ID.get(id);

/** 이어진 칸들. 가운데는 'c' */
export const LINKS: readonly (readonly [string, string])[] = WAYS.flatMap((way, w) => {
  const next = WAYS[(w + 1) % WAYS.length];
  return [['c', `${way}0`], [`${way}0`, `${next}0`], [`${way}5`, `${next}3`], ...INNER.map(([a, b]) => [`${way}${a}`, `${way}${b}`])] as [string, string][];
});
const NEAR = new Map<string, string[]>();
for (const [a, b] of LINKS) {
  (NEAR.get(a) ?? NEAR.set(a, []).get(a))?.push(b);
  (NEAR.get(b) ?? NEAR.set(b, []).get(b))?.push(a);
}

/** 찍은 것: 칸마다 단계 · 켜 둔 핵심 칸 */
export interface MasterySave {
  r: Record<string, number>;
  k: KeyId[];
}
export const noMastery = (): MasterySave => ({ r: {}, k: [] });

/** 이 레벨까지 받은 점수 */
export const masteryPoints = (level: number): number => Math.max(0, Math.min(MASTERY_MAX_LEVEL, level) - MASTERY_FROM);
export const masteryUsed = (m: MasterySave | undefined): number => Object.entries(m?.r ?? {}).reduce((n, [id, v]) => n + v * (BY_ID.get(id)?.cost ?? 0), 0);
export const rankOf = (m: MasterySave | undefined, id: string): number => m?.r[id] ?? 0;
/** 이어진 칸 중에 찍은 것이 있다 (가운데는 늘 열려 있다) */
export const reachable = (m: MasterySave | undefined, id: string): boolean => (NEAR.get(id) ?? []).some((q) => q === 'c' || rankOf(m, q) > 0);

/** n단계를 더 찍는다 (점수가 모자라면 되는 만큼). 못 찍으면 null */
export function invest(m: MasterySave | undefined, id: string, n: number, points: number): MasterySave | null {
  const node = BY_ID.get(id);
  if (node === undefined || !reachable(m, id)) return null;
  const now = rankOf(m, id);
  const add = Math.min(n, node.max - now, Math.floor((points - masteryUsed(m)) / node.cost));
  if (add <= 0) return null;
  const k = [...(m?.k ?? [])];
  // 핵심 칸은 찍자마자 켜진다 (자리가 있으면)
  if (node.key !== undefined && k.length < MASTERY_KEYS) k.push(node.key);
  return { r: { ...(m?.r ?? {}), [id]: now + add }, k };
}
/** 핵심 칸을 켜고 끈다. 셋이 다 찼으면 null */
export function toggleKey(m: MasterySave, key: KeyId): MasterySave | null {
  const node = NODES.find((n) => n.key === key);
  if (node === undefined || rankOf(m, node.id) <= 0) return null;
  if (m.k.includes(key)) return { ...m, k: m.k.filter((x) => x !== key) };
  return m.k.length >= MASTERY_KEYS ? null : { ...m, k: [...m.k, key] };
}

/** 저장본 · 파티원이 보낸 것 검사: 모르는 칸 · 끊긴 칸 · 점수를 넘긴 것은 모두 되돌린다 */
export function cleanMastery(raw: unknown, points: number): MasterySave | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const v = raw as { r?: unknown; k?: unknown };
  const r: Record<string, number> = {};
  if (typeof v.r === 'object' && v.r !== null) {
    for (const [id, n] of Object.entries(v.r as Record<string, unknown>)) {
      const node = BY_ID.get(id);
      if (node !== undefined && typeof n === 'number' && Number.isInteger(n) && n > 0) r[id] = Math.min(node.max, n);
    }
  }
  const out: MasterySave = { r, k: [] };
  if (Object.keys(r).length === 0 || masteryUsed(out) > points) return undefined;
  // 가운데에서 이어져 있어야 한다
  const seen = new Set<string>();
  const todo = ['c'];
  for (let i = 0; i < todo.length; i++) for (const q of NEAR.get(todo[i]) ?? []) if (q !== 'c' && !seen.has(q) && (r[q] ?? 0) > 0) {
    seen.add(q);
    todo.push(q);
  }
  if (Object.keys(r).some((id) => !seen.has(id))) return undefined;
  if (Array.isArray(v.k)) for (const k of v.k) if (typeof k === 'string' && out.k.length < MASTERY_KEYS && !out.k.includes(k as KeyId) && NODES.some((n) => n.key === k && (r[n.id] ?? 0) > 0)) out.k.push(k as KeyId);
  return out;
}

/** 지금 든 무기로 켜진 힘 */
export interface MasteryMods {
  g: Partial<Record<Gain, number>>;
  k: KeyId[];
}
/** 무기 길은 그 무기를 들었을 때만. 유리 대포의 대가(체력)는 늘 치르므로 핵심 칸은 켜 둔 대로 넘긴다 */
export function masteryMods(m: MasterySave | undefined, held: ClassId): MasteryMods | undefined {
  if (m === undefined) return undefined;
  const g: Partial<Record<Gain, number>> = {};
  for (const [id, n] of Object.entries(m.r)) {
    const node = BY_ID.get(id);
    if (node?.gain === undefined || node.per === undefined) continue;
    const fam = WAY_INFO[node.way].family;
    if (fam !== null && fam !== held) continue;
    g[node.gain] = (g[node.gain] ?? 0) + n * node.per;
  }
  return { g, k: m.k.filter((k) => k === 'mgGlass' || keyFamily(k) === null || keyFamily(k) === held) };
}
export const keyFamily = (k: KeyId): ClassId | null => {
  const node = NODES.find((n) => n.key === k);
  return node === undefined ? null : WAY_INFO[node.way].family;
};

type Holder = { mast?: MasteryMods };
/** 0.1% 단위의 값 */
export const mastGain = (h: Holder, g: Gain): number => h.mast?.g[g] ?? 0;
/** 정수 %로 내린 값 */
export const mastPct = (h: Holder, g: Gain): number => Math.floor(mastGain(h, g) / 10);
export const mastKey = (h: Holder, k: KeyId): boolean => h.mast?.k.includes(k) === true;
/** 함정 · 불길 · 독의 피해 (탐험의 길이 줄인다) */
export const mastTrap = (h: Holder, dmg: number): number => Math.max(1, Math.floor((dmg * (1000 - mastGain(h, 'trap'))) / 1000));
