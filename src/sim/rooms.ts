// 판단하는 방 (v7.0): 스탯을 견주는 대신 스스로 정하는 이벤트 여섯. 여러 번 고르거나, 추리하거나, 걸고 싸운다.
import { deed, deedAll } from './deeds';
import { hurtHero } from './combat';
import { monsterPoolFor, type MonsterTier } from './data';
import { createMonster } from './dungeon';
import { toughen } from './floors';
import { eachHero } from './heroes';
import { addToBag, giveHere, recomputeHero } from './inventory';
import { COMMON_MATERIAL_IDS, ITEM_BASES, itemTitle, makeItem, RARITIES, RARITY_LABEL, rewardItems, rollItemOf } from './items';
import { createRng, rngNext, rngPercent } from './rng';
import { spotBeside } from './sim';
import { TURN_TICKS } from './constants';
import type { GameState, Item, Rarity, Site, SiteKind } from './types';
import { manhattan, pct } from './util';

export type RoomKind = 'hoard' | 'liars' | 'arena' | 'furnace' | 'twins' | 'hourglass';
export const ROOM_KINDS: readonly RoomKind[] = ['hoard', 'liars', 'arena', 'furnace', 'twins', 'hourglass'];
export const isRoomKind = (k: SiteKind): k is RoomKind => (ROOM_KINDS as readonly SiteKind[]).includes(k);

export interface RoomData {
  /** 보물 더미: 지금까지 모은 것 */
  pot?: Item[];
  /** 세 상자: 보물이 든 상자 · 적힌 글 */
  truth?: number;
  notes?: string[];
  /** 투기장: 고른 단계와 싸우는 적 */
  tier?: number;
  foes?: number[];
  /** 두 유산 */
  offer?: Item[];
}
interface Opt {
  label: string;
  cond: string;
  hint: string;
  ok: boolean;
}

const say = (state: GameState, text: string): void => void state.events.push({ type: 'site', text });

// ---- 무너지는 보물 더미 ----
const FALL_PCT: readonly number[] = [0, 12, 22, 34, 48, 62, 75];
const fallPct = (n: number, nightmare: boolean): number => (n === 0 ? 0 : (FALL_PCT[Math.min(FALL_PCT.length - 1, n)] ?? 75) + (nightmare ? 8 : 0));
const potFloor = (n: number): Rarity => (n < 2 ? 'common' : n < 4 ? 'uncommon' : 'rare');

// ---- 거짓말하는 세 상자 ----
const BOX = ['금 상자', '은 상자', '동 상자'] as const;
interface Note {
  text: (me: number) => string;
  /** 보물이 t에 있을 때 이 글이 참인가 */
  ok: (me: number, t: number) => boolean;
}
const NOTES: readonly Note[] = [
  { text: () => '보물은 이 안에 있다', ok: (me, t) => t === me },
  { text: () => '보물은 이 안에 없다', ok: (me, t) => t !== me },
  { text: (me) => `보물은 ${BOX[(me + 1) % 3]}에 있다`, ok: (me, t) => t === (me + 1) % 3 },
  { text: (me) => `보물은 ${BOX[(me + 2) % 3]}에 있다`, ok: (me, t) => t === (me + 2) % 3 },
  { text: (me) => `${BOX[(me + 1) % 3]}에는 보물이 없다`, ok: (me, t) => t !== (me + 1) % 3 },
  { text: (me) => `${BOX[(me + 2) % 3]}에는 보물이 없다`, ok: (me, t) => t !== (me + 2) % 3 },
];
/** 셋 중 하나만 참일 때 답이 하나로 정해지는 글 세 개 */
export function puzzle(seed: number): { truth: number; notes: string[] } {
  const rng = createRng(seed >>> 0);
  for (let k = 0; k < 500; k++) {
    const pick = [0, 1, 2].map(() => rng.int(0, NOTES.length - 1));
    const fits = [0, 1, 2].filter((t) => pick.filter((n, me) => NOTES[n].ok(me, t)).length === 1);
    if (fits.length === 1 && new Set(pick).size > 1) return { truth: fits[0], notes: pick.map((n, me) => NOTES[n].text(me)) };
  }
  return { truth: 1, notes: ['보물은 이 안에 있다', '보물은 이 안에 있다', '은 상자에는 보물이 없다'] };
}

// ---- 영혼 투기장 ----
const ARENA: readonly { label: string; n: number; elite: number; prize: string }[] = [
  { label: '한 영혼에게 도전한다', n: 1, elite: 1, prize: '희귀 이상 장비 1개' },
  { label: '세 영혼에게 도전한다', n: 3, elite: 0, prize: '희귀 이상 물건 3개' },
  { label: '다섯 영혼에게 도전한다', n: 5, elite: 1, prize: '매우 희귀 이상 장비 1개와 희귀 이상 2개' },
];

// ---- 영혼의 용광로 ----
const MELT_PCT: Readonly<Partial<Record<Rarity, number>>> = { plain: 90, common: 80, uncommon: 60, rare: 35 };
const NOT_GEAR = new Set(['valuable', 'bag', 'consumable', 'material', 'pouch', 'gold']);
function meltable(state: GameState): Item[] {
  return state.bag
    .map((e) => e.item)
    .filter((it) => MELT_PCT[it.rarity] !== undefined && !NOT_GEAR.has(ITEM_BASES[it.baseId]?.slot ?? 'valuable'))
    .sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || a.id - b.id)
    .slice(0, 3);
}
const nextRarity = (r: Rarity): Rarity => RARITIES[Math.min(RARITIES.length - 1, RARITIES.indexOf(r) + 1)];

/** 자리를 처음 들여다볼 때 내용을 정한다 */
export function openRoom(state: GameState, site: Site): void {
  site.room ??= {};
  const d = site.room;
  if (site.kind === 'hoard') d.pot ??= [];
  if (site.kind === 'liars' && d.notes === undefined) Object.assign(d, puzzle(state.seed ^ Math.imul(site.id + (state.floor ?? 1) * 31, 0x9e3779b1)));
  if (site.kind === 'twins' && d.offer === undefined) d.offer = [...rewardItems(state, 1, 'uncommon', 'equip'), ...rewardItems(state, 1, 'uncommon', 'equip')];
}

export function roomDesc(state: GameState, site: Site): string {
  const d = site.room ?? {};
  switch (site.kind) {
    case 'hoard': {
      const pot = d.pot ?? [];
      return pot.length === 0 ? '흔들리는 기둥 아래 보물이 쌓여 있다. 집을 때마다 무너질 위험이 커지고, 무너지면 모은 것을 모두 잃는다.' : `모은 것 ${pot.length}개: ${pot.map((it) => itemTitle(it)).join(', ')}`;
    }
    case 'liars':
      return '세 상자의 글 가운데 하나만 참말이다. 보물은 한 상자에만 있고, 나머지에는 문지기가 숨어 있다.';
    case 'arena':
      return '바닥의 문양이 푸르게 빛난다. 불러낼 영혼의 수를 고르면 싸움이 시작되고, 모두 쓰러뜨려야 상을 준다.';
    case 'furnace':
      return meltable(state).length === 0 ? '영혼을 먹고 타는 용광로. 가방에 넣을 만한 장비가 없다 (전설적 미만의 장비만).' : '가방의 장비를 넣으면 한 등급 높게 다시 태어나거나, 재가 된다.';
    case 'twins':
      return '두 유산이 나란히 놓여 있다. 하나를 들면 다른 하나는 부서지고, 문지기가 깨어난다.';
    default:
      return '거꾸로 흐르는 모래시계. 안개가 다가오는 시간을 사고팔 수 있다.';
  }
}

export function roomOptions(state: GameState, site: Site): Opt[] {
  const d = site.room ?? {};
  const h = state.hero;
  switch (site.kind) {
    case 'hoard': {
      const n = d.pot?.length ?? 0;
      const risk = fallPct(n, state.difficulty === 'nightmare');
      return [
        { label: n === 0 ? '하나 집는다' : '하나 더 집는다', cond: `무너질 위험 ${risk}%`, hint: `${RARITY_LABEL[potFloor(n)]} 이상 1개 · 무너지면 모두 잃고 체력 15% 피해`, ok: true },
        { label: '챙겨서 나간다', cond: n === 0 ? '아직 없다' : `${n}개`, hint: '모은 것을 모두 가진다', ok: n > 0 },
      ];
    }
    case 'liars':
      return BOX.map((b, i) => ({ label: `${b}를 연다`, cond: '', hint: `적힌 글: "${d.notes?.[i] ?? ''}"`, ok: true }));
    case 'arena':
      return ARENA.map((a) => ({ label: a.label, cond: a.n === 1 ? '엘리트' : a.elite > 0 ? '엘리트 포함' : '', hint: `이기면 ${a.prize}`, ok: true }));
    case 'furnace':
      return meltable(state).map((it) => ({ label: itemTitle(it), cond: `성공 ${MELT_PCT[it.rarity] ?? 0}%`, hint: `성공: ${RARITY_LABEL[nextRarity(it.rarity)]} 등급으로 다시 태어난다 · 실패: 재료 2개`, ok: true }));
    case 'twins':
      return [
        ...(d.offer ?? []).map((it) => ({ label: itemTitle(it), cond: RARITY_LABEL[it.rarity], hint: '이것을 든다 · 엘리트 문지기 하나가 깨어난다', ok: true })),
        { label: '둘 다 움켜쥔다', cond: '위험', hint: '둘 다 가진다 · 엘리트 문지기 셋이 깨어난다', ok: true },
      ];
    default: {
      const cost = Math.max(1, pct(h.hp, 25));
      return [
        { label: '시간을 판다', cond: '남은 시간 -30%', hint: '매우 희귀 이상 1개', ok: true },
        { label: '시간을 산다', cond: `체력 -${cost}`, hint: '안개가 다가오는 시간 +25%', ok: h.hp > 1 },
        { label: '모래를 들이마신다', cond: '최대 체력 -10%', hint: '이 판 동안 주는 피해 +15%', ok: true },
      ];
    }
  }
}

/** 곁에 적을 불러낸다 (나타난 턴에는 움직이지 않는다) */
function call(state: GameState, n: number, elites: number): number[] {
  const ids: number[] = [];
  const pool = monsterPoolFor(state.dungeonTheme);
  for (let k = 0; k < n; k++) {
    const p = spotBeside(state, state.hero.x, state.hero.y);
    const tier: MonsterTier = k < elites ? (state.difficulty === 'nightmare' ? 'nightmare' : 'elite') : state.difficulty === 'nightmare' ? 'elite' : 'normal';
    const m = createMonster(state.monsters.length, pool[Math.floor(rngNext(state) * pool.length)], p.x, p.y, state.roomOf[p.y * state.width + p.x], tier, false);
    toughen(state, m);
    m.active = m.noticed = true;
    m.stun = TURN_TICKS;
    state.monsters.push(m);
    ids.push(m.id);
  }
  return ids;
}

/** 선택지를 고른다. 자리를 다 썼으면 true */
export function chooseRoom(state: GameState, site: Site, opt: number): boolean {
  const h = state.hero;
  const d = (site.room ??= {});
  switch (site.kind) {
    case 'hoard': {
      const pot = (d.pot ??= []);
      if (opt === 1) {
        say(state, `보물 더미: ${pot.length}개를 챙겨 물러났다`);
        if (pot.length >= 5) deed(state, 'greed');
        giveHere(state, '보물 더미', pot);
        return true;
      }
      if (rngPercent(state) < fallPct(pot.length, state.difficulty === 'nightmare')) {
        const dmg = Math.max(1, pct(h.maxHp, 15));
        say(state, `보물 더미: 기둥이 무너졌다! 모은 ${pot.length}개를 잃었다 · 피해 ${dmg}`);
        for (const m of state.monsters) if (m.alive && !m.active && manhattan(m.x, m.y, h.x, h.y) <= 10) m.active = true;
        hurtHero(state, dmg, '무너진 보물 더미에 깔렸다');
        return true;
      }
      const it = rewardItems(state, 1, potFloor(pot.length), pot.length % 2 === 0 ? 'valuable' : 'equip')[0];
      pot.push(it);
      say(state, `보물 더미: ${itemTitle(it)}을(를) 집었다. 기둥이 삐걱거린다`);
      return false;
    }
    case 'liars':
      if (opt === d.truth) {
        say(state, `${BOX[opt]}: 추리가 맞았다! 보물이 들어 있다`);
        deed(state, 'riddle');
        giveHere(state, BOX[opt], [...rewardItems(state, 1, 'rare', 'equip'), ...rewardItems(state, 1, 'uncommon', 'valuable')]);
      } else {
        say(state, `${BOX[opt]}: 거짓말이었다! 보물은 ${BOX[d.truth ?? 0]}에 있었다. 문지기가 튀어나온다`);
        call(state, 1, 1);
      }
      return true;
    case 'arena': {
      const a = ARENA[opt];
      d.tier = opt;
      d.foes = call(state, a.n, a.elite);
      say(state, `영혼 투기장: ${a.n === 1 ? '강한 영혼 하나' : `영혼 ${a.n}마리`}이(가) 나타났다. 모두 쓰러뜨리세요`);
      return true;
    }
    case 'furnace': {
      const it = meltable(state)[opt];
      if (it === undefined) return false;
      state.bag = state.bag.filter((e) => e.item.id !== it.id);
      if (rngPercent(state) < (MELT_PCT[it.rarity] ?? 0)) {
        const made = rollItemOf(state, [it.baseId], nextRarity(it.rarity));
        say(state, `영혼의 용광로: ${itemTitle(it)} → ${itemTitle(made)}`);
        if (made.rarity === 'legendary') deed(state, 'melt');
        if (addToBag(state, made) === 'none') giveHere(state, '영혼의 용광로', [made]);
      } else {
        const mats = [0, 1].map(() => makeItem(state, COMMON_MATERIAL_IDS[Math.floor(rngNext(state) * COMMON_MATERIAL_IDS.length)], 'common', 1));
        say(state, `영혼의 용광로: ${itemTitle(it)}이(가) 재가 되었다 · 재료 2개`);
        giveHere(state, '영혼의 용광로', mats);
      }
      return true;
    }
    case 'twins': {
      const offer = d.offer ?? [];
      const both = opt >= offer.length;
      say(state, both ? '두 유산: 둘 다 움켜쥐었다! 문지기 셋이 깨어난다' : `두 유산: ${itemTitle(offer[opt])}을(를) 들었다. 다른 하나는 부서졌다`);
      giveHere(state, '두 유산', both ? offer : [offer[opt]]);
      const n = both ? 3 : 1;
      call(state, n, n);
      return true;
    }
    default: {
      const left = Math.max(0, state.phaseEndTick - state.tick);
      const move = (ticks: number): void => {
        state.phaseEndTick += ticks;
        if (state.nextExitTick > state.tick) state.nextExitTick = Math.max(state.tick + 1, state.nextExitTick + ticks);
      };
      if (opt === 0) {
        move(-pct(left, 30));
        say(state, '모래시계: 시간을 팔았다. 안개가 한결 빨리 다가온다');
        giveHere(state, '모래시계', rewardItems(state, 1, 'rare'));
      } else if (opt === 1) {
        h.hp = Math.max(1, h.hp - Math.max(1, pct(h.hp, 25)));
        move(pct(state.phaseLengths[state.phaseIdx] ?? left, 25));
        say(state, '모래시계: 피를 바쳐 시간을 샀다. 안개가 늦춰졌다');
      } else {
        h.hpCutPct = Math.min(40, h.hpCutPct + 10);
        h.buffPower = (h.buffPower ?? 0) + 15;
        recomputeHero(state);
        say(state, '모래시계: 모래가 핏속을 달린다 · 주는 피해 +15% · 최대 체력 -10%');
      }
      return true;
    }
  }
}

/** 세상의 한 턴이 지난 뒤: 투기장의 싸움이 끝났는지 본다 */
export function stepRooms(state: GameState): void {
  for (const s of state.sites) {
    const ids = s.room?.foes;
    if (s.kind !== 'arena' || ids === undefined || ids.some((id) => state.monsters[id]?.alive === true)) continue;
    const tier = s.room?.tier ?? 0;
    s.room = undefined;
    if (tier === 2) deedAll(state, 'arena5');
    const prize = tier === 0 ? rewardItems(state, 1, 'uncommon', 'equip') : tier === 1 ? rewardItems(state, 3, 'uncommon') : [...rewardItems(state, 1, 'rare', 'equip'), ...rewardItems(state, 2, 'uncommon')];
    let given = false;
    eachHero(state, () => {
      if (given || state.phase === 'dead' || state.phase === 'escaped' || state.phase === 'downed') return;
      given = true;
      giveHere(state, '투기장의 상', prize);
      say(state, '영혼 투기장: 모두 쓰러뜨렸다! 발밑에 상이 놓였다');
    });
  }
}
