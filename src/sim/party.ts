// 파티 플레이 (방장 기기의 sim): 한 던전에 영웅 최대 4명.
// 칸(PartySlot)마다 영웅·가방·장비·전투를 따로 들고, 기존 1인 로직을 그대로 쓰도록 한 틱 안에서
// 칸을 하나씩 state에 불러와(loadSlot) 돌린 뒤 되돌려 놓는다(saveSlot). 몬스터 이동·페이즈는 판 전체에서 한 번.
//
// 규칙
//   · 전투는 각자 1:1. 한 몬스터는 한 영웅하고만 싸운다 (Monster.engaged)
//   · 쓰러지면 바로 죽지 않고 해골로 90초 남는다. 살아 있는 파티원이 옆 칸(대각선 제외)에서 5초 가만히 있으면 체력 30%로 살아난다
//   · 90초가 지나거나, 살아 있는 파티원이 없으면 사망. 끝내 죽은 파티원의 가방·착용 장비는 그 자리에 유해로 남는다 (안전 주머니는 본인에게)
//   · 탈출은 각자. 완전 붕괴 때 안에 남은 영웅은 모두 사망
import { releaseMonsters, stepCombat, tickHeroCooldowns } from './combat';
import { LIGHT_RADIUS, TILE_WALL } from './constants';
import { addToBag, createRemains, dropItemHere, emptyEquipment, EQUIP_SLOTS, placeInPocket, recomputeHero } from './inventory';
import { cloneItem } from './items';
import { stepPhasesHero, stepPhasesWorld } from './phases';
import { equipLoadout, exploreAfter, exploreCmd, isRunOver, newHero } from './sim';
import type { ClassId } from './data';
import type { Cmd, EquipSlot, GameEvent, GameState, Item, MateView, PartySlot } from './types';
import { manhattan, pct } from './util';
import { hasLineOfSight, revealAround } from './vision';
import { stepWorldMonsters } from './world';

export const PARTY_SIZE = 4;
/** 쓰러진 뒤 기다려 주는 시간 (90초) */
export const DOWN_TICKS = 900;
/** 살리는 데 걸리는 시간 (5초) */
export const REVIVE_TICKS = 50;
export const REVIVE_HP_PCT = 30;

export function isActive(p: PartySlot): boolean {
  return p.phase === 'explore' || p.phase === 'combat';
}

export function isDone(p: PartySlot): boolean {
  return p.phase === 'escaped' || p.phase === 'dead';
}

/** 칸 i를 state에 불러온다 (state.hero 등이 그 영웅을 가리킨다) */
export function loadSlot(state: GameState, i: number): void {
  const p = (state.party as PartySlot[])[i];
  state.me = i;
  state.hero = p.hero;
  state.phase = p.phase;
  state.encounter = p.encounter;
  state.bag = p.bag;
  state.pocket = p.pocket;
  state.equipment = p.equipment;
  state.extract = p.extract;
  state.kills = p.kills;
  state.endReason = p.endReason;
  state.currentRoom = p.currentRoom;
  state.events = p.events;
}

/** 지금 불러온 칸에 바뀐 것을 되돌려 놓는다 */
export function saveSlot(state: GameState): void {
  const p = (state.party as PartySlot[])[state.me];
  p.hero = state.hero;
  p.phase = state.phase;
  p.encounter = state.encounter;
  p.bag = state.bag;
  p.pocket = state.pocket;
  p.equipment = state.equipment;
  p.extract = state.extract;
  p.kills = state.kills;
  p.endReason = state.endReason;
  p.currentRoom = state.currentRoom;
  p.events = state.events;
}

/** 혼자 하던 판(입장 직후)을 파티 판으로 바꾼다. 지금 영웅이 0번 칸(방장) */
export function initParty(state: GameState, uid: string, name: string): void {
  state.party = [
    {
      uid,
      name,
      hero: state.hero,
      phase: state.phase,
      encounter: state.encounter,
      bag: state.bag,
      pocket: state.pocket,
      equipment: state.equipment,
      extract: state.extract,
      kills: state.kills,
      endReason: state.endReason,
      currentRoom: state.currentRoom,
      downTicks: 0,
      revive: 0,
      gone: false,
      lastX: state.hero.x,
      lastY: state.hero.y,
      events: state.events,
    },
  ];
  state.me = 0;
}

export interface MemberInfo {
  uid: string;
  name: string;
  classId: ClassId;
  loadout: Partial<Record<EquipSlot, Item>>;
  bag: readonly Item[];
  pocket: readonly Item[];
}

/** 방장 옆 빈 바닥 (다른 영웅·몬스터·상자와 겹치지 않게) */
function spawnSpot(state: GameState): { x: number; y: number } {
  const P = state.party as PartySlot[];
  const h0 = P[0].hero;
  const taken = (x: number, y: number): boolean =>
    P.some((p) => p.hero.x === x && p.hero.y === y) || state.monsters.some((m) => m.alive && m.x === x && m.y === y) || state.containers.some((c) => c.x === x && c.y === y);
  for (let r = 1; r < 6; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== r) continue;
        const x = h0.x + dx;
        const y = h0.y + dy;
        if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
        if (state.tiles[y * state.width + x] === TILE_WALL) continue;
        if (!taken(x, y)) return { x, y };
      }
    }
  }
  return { x: h0.x, y: h0.y };
}

/** 파티원을 판에 넣는다 (그 사람이 챙겨 온 장비·가방·안전 주머니로). 넣은 칸 번호 */
export function addMember(state: GameState, m: MemberInfo): number {
  const P = state.party as PartySlot[];
  const back = state.me;
  saveSlot(state);
  const pos = spawnSpot(state);
  P.push({
    uid: m.uid,
    name: m.name,
    hero: newHero(m.classId, pos.x, pos.y),
    phase: 'explore',
    encounter: null,
    bag: [],
    pocket: [],
    equipment: emptyEquipment(),
    extract: null,
    kills: {},
    endReason: '',
    currentRoom: state.roomOf[pos.y * state.width + pos.x],
    downTicks: 0,
    revive: 0,
    gone: false,
    lastX: pos.x,
    lastY: pos.y,
    events: [],
  });
  loadSlot(state, P.length - 1);
  // 장비에서 넘친 것(직업에 안 맞는 장비 등)은 equipLoadout이 stashLeft로 보내므로 잠시 따로 받는다
  const hostLeft = state.stashLeft;
  state.stashLeft = [];
  equipLoadout(state, m.loadout);
  const overflow: Item[] = [...state.stashLeft];
  state.stashLeft = hostLeft;
  for (const it of m.bag) {
    const copy = cloneItem(state, it);
    if (addToBag(state, copy) === 'none') overflow.push(copy);
  }
  for (const it of m.pocket) {
    const copy = cloneItem(state, it);
    if (!placeInPocket(state, copy) && addToBag(state, copy) === 'none') overflow.push(copy);
  }
  for (const it of overflow) dropItemHere(state, it);
  recomputeHero(state);
  state.hero.hp = state.hero.maxHp;
  state.hero.stamina = state.hero.derived.staminaMax;
  revealAround(state);
  saveSlot(state);
  loadSlot(state, back);
  return P.length - 1;
}

/** 모든 칸에 소식 하나 (이 칸 제외 가능) */
function tellAll(state: GameState, text: string, except = -1): void {
  (state.party as PartySlot[]).forEach((p, i) => {
    if (i !== except) p.events.push({ type: 'party', text });
  });
}

/** 지금 칸이 방금 죽었으면: 살아 있는 파티원이 있으면 쓰러짐으로 바꾼다 (완전 붕괴는 예외) */
function downIfDead(state: GameState): void {
  if (state.phase !== 'dead' || state.collapsedAll) return;
  const P = state.party as PartySlot[];
  const others = P.some((p, i) => i !== state.me && isActive(p));
  if (!others) return;
  const p = P[state.me];
  // '사망' 알림 대신 '쓰러짐'
  state.events = state.events.filter((e) => e.type !== 'dead');
  if (state.encounter !== null) releaseMonsters(state, state.encounter);
  state.encounter = null;
  state.phase = 'downed';
  state.extract = null;
  state.endReason = '';
  state.hero.hp = 0;
  state.hero.combatGauge = 0;
  p.downTicks = DOWN_TICKS;
  p.revive = 0;
  state.events.push({ type: 'downed', text: '쓰러졌다! 파티원이 옆에서 5초 가만히 있으면 살아난다 (90초 안에)' });
  tellAll(state, `${p.name}님이 쓰러졌다 · 해골 옆에서 5초 가만히 있으면 살린다`, state.me);
}

/** 끝내 사망: 가방·착용 장비는 그 자리에 유해로 (안전 주머니는 본인에게) */
function finalDeath(state: GameState, i: number, reason: string): void {
  const P = state.party as PartySlot[];
  const p = P[i];
  const items: Item[] = [...p.bag.map((e) => e.item)];
  for (const s of EQUIP_SLOTS) {
    const it = p.equipment[s];
    if (it !== null) items.push(it);
  }
  createRemains(state, p.hero.x, p.hero.y, `${p.name}의 유해`, items);
  p.bag = [];
  p.equipment = emptyEquipment();
  p.phase = 'dead';
  p.endReason = reason;
  p.downTicks = 0;
  p.revive = 0;
  p.events.push({ type: 'dead', text: `${reason}… 가방과 장비는 그 자리에 남았다` });
  tellAll(state, `${p.name}님이 사망했다 · 그 자리에 유해가 남았다`, i);
}

function revive(state: GameState, i: number): void {
  const p = (state.party as PartySlot[])[i];
  p.phase = 'explore';
  p.downTicks = 0;
  p.revive = 0;
  p.hero.hp = Math.max(1, pct(p.hero.maxHp, REVIVE_HP_PCT));
  p.hero.encounterImmune = 30;
  p.hero.moveGauge = 0;
  p.events.push({ type: 'revived', text: '살아났다! (체력 30%)' });
  tellAll(state, `${p.name}님을 살렸다`, i);
}

/** 쓰러진 칸: 시간이 흐르고, 옆에서 가만히 있는 파티원이 있으면 살아난다 */
function stepDowned(state: GameState): void {
  const P = state.party as PartySlot[];
  const anyActive = P.some(isActive);
  P.forEach((p, i) => {
    if (p.phase !== 'downed') return;
    if (!anyActive) {
      finalDeath(state, i, '쓰러진 채 아무도 살려 주지 못했다');
      return;
    }
    p.downTicks--;
    const helper = P.some((q, j) => j !== i && q.phase === 'explore' && manhattan(q.hero.x, q.hero.y, p.hero.x, p.hero.y) <= 1 && q.hero.x === q.lastX && q.hero.y === q.lastY);
    p.revive = helper ? p.revive + 1 : Math.max(0, p.revive - 2);
    if (p.revive >= REVIVE_TICKS) revive(state, i);
    else if (p.downTicks <= 0) finalDeath(state, i, '쓰러진 채 시간이 다 되었다');
  });
}

/** 몬스터가 보였는지: 살아 있는 영웅 누구에게든 보이면 (기습 판정용) */
function updateSeenParty(state: GameState): void {
  const heroes = (state.party as PartySlot[]).filter(isActive).map((p) => p.hero);
  for (const m of state.monsters) {
    if (!m.alive) continue;
    m.seen = heroes.some((h) => {
      const dx = m.x - h.x;
      const dy = m.y - h.y;
      return dx * dx + dy * dy <= LIGHT_RADIUS * LIGHT_RADIUS && hasLineOfSight(state, h.x, h.y, m.x, m.y);
    });
  }
}

/**
 * 파티 판 1틱. cmds[i]는 칸 i의 입력 (없으면 null). 끝나면 view 칸(보통 방장 0번)을 다시 불러 둔다.
 * 이벤트는 칸마다 party[i].events에 쌓인다 (판 전체 소식은 모두에게).
 */
export function partyStep(state: GameState, cmds: readonly Cmd[], view = state.me): void {
  const P = state.party as PartySlot[];
  saveSlot(state);
  for (const p of P) p.events = [];
  state.tick++;
  // 판 전체: 페이즈·탈출구 (탈출구 거리는 살아 있는 첫 영웅 기준)
  const lead = Math.max(0, P.findIndex(isActive));
  loadSlot(state, lead);
  const world: GameEvent[] = [];
  state.events = world;
  stepPhasesWorld(state);
  state.events = P[lead].events;
  saveSlot(state);
  for (const p of P) p.events.push(...world);
  // 영웅별: 붕괴 피해 → 쿨타임 → 전투 또는 탐험 입력
  P.forEach((p, i) => {
    if (isDone(p)) return;
    loadSlot(state, i);
    stepPhasesHero(state);
    if (state.phase !== 'downed' && !isRunOver(state)) {
      tickHeroCooldowns(state.hero);
      if (state.phase === 'combat') stepCombat(state, cmds[i] ?? null);
      else exploreCmd(state, cmds[i] ?? null);
    }
    downIfDead(state);
    saveSlot(state);
  });
  // 몬스터 이동 (판 전체 한 번, 가장 가까운 영웅 쪽으로)
  stepWorldMonsters(state, null);
  // 조우 · 탈출 충전
  P.forEach((p, i) => {
    if (p.phase !== 'explore') return;
    loadSlot(state, i);
    exploreAfter(state);
    saveSlot(state);
  });
  updateSeenParty(state);
  stepDowned(state);
  for (const p of P) {
    p.lastX = p.hero.x;
    p.lastY = p.hero.y;
  }
  loadSlot(state, view);
}

/**
 * 연결이 끊긴(나간) 파티원: 판에서 사라진다. 그 사람 기기는 입장 전으로 되돌리므로
 * 가방·장비를 유해로 남기지 않는다 (남기면 물건이 두 벌이 된다).
 */
export function dropMember(state: GameState, i: number): void {
  const P = state.party as PartySlot[];
  const p = P[i];
  if (p === undefined || p.gone) return;
  p.gone = true;
  if (isDone(p)) return;
  const back = state.me;
  saveSlot(state);
  loadSlot(state, i);
  if (state.encounter !== null) releaseMonsters(state, state.encounter);
  state.encounter = null;
  saveSlot(state);
  loadSlot(state, back);
  p.bag = [];
  p.equipment = emptyEquipment();
  p.phase = 'dead';
  p.endReason = '연결이 끊겼다';
  p.downTicks = 0;
  p.revive = 0;
  tellAll(state, `${p.name}님과 연결이 끊겼다 · 던전에서 사라졌다`, i);
}

/** 화면에 그릴 다른 파티원 (방장: 칸에서, 파티원: 받은 것) */
export function mateViews(state: GameState): MateView[] {
  if (state.party === null) return state.mates ?? [];
  return state.party
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => i !== state.me)
    .map(({ p }) => ({
      uid: p.uid,
      name: p.name,
      classId: p.hero.classId,
      x: p.hero.x,
      y: p.hero.y,
      hp: p.hero.hp,
      maxHp: p.hero.maxHp,
      phase: p.phase,
      downTicks: p.downTicks,
      revive: p.revive,
      sprint: p.hero.sprint,
      gone: p.gone,
    }));
}

/** 모두 탈출했거나 죽었다 */
export function partyOver(state: GameState): boolean {
  return (state.party ?? []).every(isDone);
}
