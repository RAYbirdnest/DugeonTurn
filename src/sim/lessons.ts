// 수련 (v9.6): 훈련장에서 하나씩 골라 배우는 짧은 연습 여섯 가지.
// 진짜 던전 한 층을 만들어 방 하나만 남기고 차리므로 전투 규칙은 실제와 똑같다. 잃는 것도 얻는 것도 없고, 수련하는 동안에는 쓰러지지 않는다.
import { TILE_FLOOR, TILE_WALL } from './constants';
import { SKILLS, type ClassId, type SkillId } from './data';
import { createMonster } from './dungeon';
import { G_PIT } from './ground';
import { isQuick, MOMENTUM_MAX, momentumOf } from './momentum';
import { clearPacts, fullPact, PACT_IDS, PACT_KINDS, pactCount, PACTS, type PactId, type PactKind } from './pacts';
import type { Cmd, GameState, Monster } from './types';

export type LessonId = 'burst' | 'boot' | 'ambush' | 'quick' | 'rest' | 'pact';
export interface Lesson {
  id: LessonId;
  name: string;
  /** 고르는 창의 한 줄 */
  sub: string;
  /** 마친 뒤에 남기는 한 줄 */
  tip: string;
}
export const LESSONS: readonly Lesson[] = [
  { id: 'burst', name: '기세 폭발', sub: '기세를 가득 채우고 스킬을 쓴다', tip: '기세가 다섯 칸 가득 차면 다음 공격 스킬이 모두 쓰면서 폭발합니다. 무기마다 터지는 힘이 다르니 마름모를 눌러 확인하세요.' },
  { id: 'boot', name: '차기', sub: '적을 구덩이로 걷어찬다', tip: '구덩이에 빠진 적은 체력이 얼마든 바로 쓰러집니다. 가시 · 화로 · 폭발통으로 걷어차도 크게 다칩니다.' },
  { id: 'ambush', name: '기습', sub: '등 돌린 적에게 몰래 다가간다', tip: '나를 모르는 적을 치면 피해가 두 배입니다. 앞으로 지나가거나 폭발처럼 큰 소리를 내면 들킵니다.' },
  { id: 'quick', name: '준비 스킬', sub: '「즉시」 스킬을 쓰고 바로 공격한다', tip: '「즉시」가 붙은 스킬은 한 턴에 한 번, 시간이 흐르지 않습니다. 공격하기 바로 전에 쓰면 손해가 없습니다.' },
  { id: 'rest', name: '보스의 빈틈', sub: '큰 기술을 받아 낸 뒤 때린다', tip: '보스의 큰 기술을 막거나 피하면 보스가 한 턴 숨을 고릅니다. 그대로 맞으면 쉬지 않습니다.' },
  { id: 'pact', name: '맹약', sub: '카드를 골라 한 갈래를 완성한다', tip: '맹약은 그 판이 끝날 때까지 이어집니다. 던전에 들어갈 때, 층을 내려갈 때, 이름난 적과 보스를 쓰러뜨릴 때 하나씩 고릅니다.' },
];
export const lessonOf = (id: LessonId): Lesson => LESSONS.find((l) => l.id === id) ?? LESSONS[0];

/** 배운 스킬이 없어도 할 수 있게 빌려주는 것: [준비 스킬, 공격 스킬] */
const LENT: Readonly<Record<ClassId, readonly [SkillId, SkillId]>> = {
  warrior: ['swDuel', 'crushingBlow'],
  barbarian: ['axRoar', 'savageStrike'],
  rogue: ['dgWeakSpot', 'throatCut'],
  ranger: ['hunterMark', 'rapidFire'],
  mage: ['mgMirror', 'fireball'],
};

/** 스킬 단추 순서대로. 기세 폭발은 공격 스킬이 먼저 온다 */
export const lessonSkills = (id: LessonId, family: ClassId): SkillId[] => (id === 'burst' ? [LENT[family][1], LENT[family][0]] : [...LENT[family]]);

export interface LessonRun {
  id: LessonId;
  /** 0부터: 안내 글의 단계 */
  step: number;
  done: boolean;
  /** 행동하기 바로 전 */
  was?: { n: number; hp: number; full: boolean; rest: boolean; quick: boolean; ambush: number };
}
/** 훈련장이나 수련 중이다 (화면 자리를 잡을 때) */
export const isDrill = (state: GameState): boolean => state.training === true || state.lesson === true;
export const newLesson = (id: LessonId): LessonRun => ({ id, step: 0, done: false });

/** 방의 크기 (한 변) */
const SIDE = 9;
const FAR = 9_000_000;

function foe(state: GameState, kind: Monster['kind'], x: number, y: number, hp: number): Monster {
  const m = createMonster(state.monsters.length, kind, x, y, 0);
  m.hp = m.maxHp = hp;
  m.active = m.noticed = m.seen = true;
  state.monsters.push(m);
  return m;
}

/** 막 들어간 던전을 수련할 방 하나로 바꾼다 */
export function setLesson(state: GameState, id: LessonId): void {
  const t = state.turn;
  if (t === undefined) return;
  const W = state.width;
  const x0 = Math.max(2, Math.floor((W - SIDE) / 2));
  const y0 = Math.max(2, Math.floor((state.height - SIDE) / 2));
  state.lesson = true;
  state.tiles.fill(TILE_WALL);
  state.roomOf.fill(-1);
  state.ground = new Uint8Array(W * state.height);
  for (let y = y0 - 1; y <= y0 + SIDE; y++) {
    for (let x = x0 - 1; x <= x0 + SIDE; x++) {
      const i = y * W + x;
      state.explored[i] = 1;
      if (x < x0 || y < y0 || x >= x0 + SIDE || y >= y0 + SIDE) continue;
      state.tiles[i] = TILE_FLOOR;
      state.roomOf[i] = 0;
    }
  }
  state.rooms = [{ ...state.rooms[0], id: 0, x: x0, y: y0, w: SIDE, h: SIDE, locked: false, entered: true }];
  state.currentRoom = 0;
  state.monsters = [];
  state.containers = [];
  state.sites = [];
  state.exits = [];
  state.devices = [];
  state.goal = undefined;
  state.stalkerSpawned = state.hiddenSpawned = true;
  state.phaseLengths = state.phaseLengths.map(() => FAR);
  state.events.length = 0;
  const h = state.hero;
  clearPacts(h);
  const cx = x0 + (SIDE >> 1);
  const low = y0 + SIDE - 2;
  h.x = cx;
  h.y = low;
  h.maxHp = Math.max(h.maxHp, 300);
  h.hp = h.maxHp;
  t.facing = 'up';
  t.winds = [];
  if (id === 'burst' || id === 'quick') foe(state, 'orc', cx, low - 1, 9999);
  else if (id === 'boot') {
    foe(state, 'goblin', cx, low - 1, 400);
    for (let x = cx - 2; x <= cx + 2; x++) state.ground[(low - 3) * W + x] = G_PIT;
  } else if (id === 'ambush') {
    const m = foe(state, 'goblin', cx, low - 4, 60);
    m.active = m.noticed = false;
    m.mood = 'watch';
    m.look = 'up';
    // 발소리에는 돌아보지 않는다. 앞으로 지나가면 들킨다
    h.mods = { ...(h.mods ?? {}), quietStep: 1 };
  } else if (id === 'rest') foe(state, 'boneKing', cx, low - 2, 9999);
  else dealNext(state);
}

const KINDS = (Object.keys(PACT_KINDS) as PactKind[]).filter((k) => k !== 'peril');
/** 맹약 수련의 카드 세 장: 가장 많이 모은 갈래가 언제나 한 장 있다 */
function dealNext(state: GameState): void {
  const h = state.hero;
  const own = h.pacts ?? [];
  const n = own.length;
  const free = (k: PactKind): PactId[] => PACT_IDS.filter((id) => PACTS[id].kind === k && !own.includes(id));
  const best = [...KINDS].filter((k) => free(k).length > 0).sort((a, b) => pactCount(h, b) - pactCount(h, a) || KINDS.indexOf(a) - KINDS.indexOf(b));
  const rest = best.slice(1);
  const kinds = [best[0], rest[(n * 2) % rest.length], rest[(n * 2 + 1) % rest.length]];
  const list = kinds.map((k) => free(k)[0]);
  // 자리를 돌려 늘 같은 칸에 있지 않게
  h.pactDeal = [list[(3 - (n % 3)) % 3], list[(4 - (n % 3)) % 3], list[(5 - (n % 3)) % 3]];
  h.pactDue = 1;
  h.pactSeen = (h.pactSeen ?? 0) + 1;
}

/** 행동하기 전: 비교할 것을 적어 두고, 수련이 어긋나지 않게 차려 둔다 */
export function beforeLesson(state: GameState, run: LessonRun): void {
  const h = state.hero;
  const t = state.turn;
  const m = state.monsters[0];
  if (t === undefined) return;
  if (run.id === 'quick' && run.step === 0) {
    h.momentum = Math.max(momentumOf(h), 3);
    for (const k of Object.keys(h.skillCds)) h.skillCds[k as SkillId] = 0;
  }
  run.was = { n: t.n, hp: m?.hp ?? 0, full: momentumOf(h) >= MOMENTUM_MAX, rest: m?.winded === true, quick: t.quickAt === t.n, ambush: h.deeds?.ambush ?? 0 };
}

/** 행동한 뒤: 마쳤는지 본다. 'reset'이면 처음부터 다시 차려야 한다 */
export function afterLesson(state: GameState, run: LessonRun, cmd: Exclude<Cmd, null>): 'done' | 'reset' | null {
  const h = state.hero;
  const t = state.turn;
  const was = run.was;
  if (t === undefined || was === undefined) return null;
  if (state.phase !== 'explore' || state.floor !== 1) return 'reset';
  const m = state.monsters[0];
  const tact = cmd.kind === 'tact' && t.acted;
  const hit = m !== undefined && m.hp < was.hp;
  const used = t.cast?.id as SkillId | undefined;
  let ok = false;
  if (run.id === 'burst') {
    ok = was.full && tact && cmd.action !== 'basic' && used !== undefined && (SKILLS[used]?.powerPct ?? 0) > 0;
    run.step = momentumOf(h) >= MOMENTUM_MAX ? 1 : 0;
  } else if (run.id === 'boot') {
    ok = m?.alive === false;
  } else if (run.id === 'ambush') {
    ok = (h.deeds?.ambush ?? 0) > was.ambush;
    if (!ok && !run.done && (m?.active === true || m?.alive === false)) return 'reset';
    if (m?.mood !== undefined) m.look = 'up';
  } else if (run.id === 'quick') {
    if (tact && cmd.action !== 'basic' && used !== undefined && isQuick(state, used) && t.n === was.n) run.step = 1;
    else {
      ok = was.quick && tact && hit;
      if (t.n > was.n) run.step = 0;
    }
  } else if (run.id === 'rest') {
    ok = was.rest && hit;
    run.step = m?.winded === true ? 1 : 0;
  } else {
    ok = KINDS.some((k) => fullPact(h, k));
    run.step = (h.pacts ?? []).length;
    if (!ok && h.pactDeal === undefined) dealNext(state);
  }
  // 수련하는 동안에는 쓰러지지 않는다. 허수아비 노릇을 하는 적도 늘 멀쩡하다
  h.hp = h.maxHp;
  if (m !== undefined && m.alive && run.id !== 'boot' && run.id !== 'ambush') {
    m.hp = m.maxHp;
    m.poise = m.maxPoise;
    if (run.id === 'rest') m.skillCds = m.skillCds.map(() => 0);
    else m.skillCds = m.skillCds.map(() => 99);
  }
  if (!ok || run.done) return null;
  run.done = true;
  // 완성한 맹약을 써 볼 상대
  if (run.id === 'pact') for (const dx of [-1, 1]) foe(state, 'goblin', h.x + dx * 2, h.y - 4, 120);
  return 'done';
}

/** 지금 할 일 한 줄 */
export function lessonText(state: GameState, run: LessonRun, touch: boolean): string {
  const h = state.hero;
  const n = Math.min(MOMENTUM_MAX, momentumOf(h));
  if (run.done) return '마쳤습니다! 더 해 봐도 되고, 나가도 됩니다';
  switch (run.id) {
    case 'burst':
      return run.step === 0 ? `기본 공격으로 마름모 다섯 칸을 채우세요 (지금 ${n}칸)${touch ? '' : ' · Space'}` : `가득 찼습니다! 이제 스킬을 쓰면 폭발합니다${touch ? '' : ' · 3 또는 5'}`;
    case 'boot':
      return `앞의 적을 걷어차 구덩이에 떨어뜨리세요${touch ? '. 「차기」를 누르세요' : ' · V'}`;
    case 'ambush':
      return `적이 등을 돌리고 있습니다. 다가가서 공격하세요${touch ? '' : ' · W로 걷고 Space로 공격'}`;
    case 'quick':
      return run.step === 0 ? `「즉시」가 붙은 스킬을 쓰세요${touch ? '' : ' · 3'}` : `시간이 흐르지 않았습니다! 이 틈에 바로 공격하세요${touch ? '' : ' · Space'}`;
    case 'rest':
      return run.step === 0 ? `바닥이 빨개지면 막거나 벗어나세요${touch ? '' : ' · C로 막기'}. 잘 받아 내면 보스가 숨을 고릅니다` : `숨을 고른다! 지금 다가가 때리세요${touch ? '' : ' · Space'}`;
    default:
      return run.step === 0 ? '카드 세 장 가운데 하나를 고르세요. 카드마다 갈래가 있습니다' : `같은 갈래를 셋 모으면 완성됩니다 (지금 ${KINDS.map((k) => pactCount(h, k)).reduce((a, b) => Math.max(a, b), 0)}/3)`;
  }
}
