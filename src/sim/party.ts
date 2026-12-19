// 파티 플레이 (방장 기기의 sim): 한 던전에 영웅 최대 2명 (임시, 구조는 4명까지 된다).
// 칸(PartySlot)마다 영웅·가방·장비·전투를 따로 들고, 기존 1인 로직을 그대로 쓰도록 한 틱 안에서
// 칸을 하나씩 state에 불러와(loadSlot) 돌린 뒤 되돌려 놓는다(saveSlot). 몬스터 이동·페이즈는 판 전체에서 한 번.
//
// 규칙
// · 전투는 각자 1:1. 한 몬스터는 한 영웅하고만 싸운다 (Monster.engaged)
// · 쓰러지면 바로 죽지 않고 해골로 90초 남는다. 살아 있는 파티원이 옆 칸(대각선 제외)에서 5초 가만히 있으면 살아난다.
//   살리는 사람은 지금 체력의 절반을 쓰고(최소 1), 살아난 사람은 이 판에서 최대 체력 -20%(최저 60%)에 그 30%로 일어난다
// · 90초가 지나거나, 살아 있는 파티원이 없으면 사망. 끝내 죽은 파티원의 가방·착용 장비는 그 자리에 유해로 남는다 (안전 주머니는 본인에게)
// · 탈출은 각자. 완전 붕괴 때 안에 남은 영웅은 모두 사망
import { refreshBossRaids } from './boss';
import { releaseMonsters, stepCombat, tickHeroCooldowns, tickHeroDebuffs } from './combat';
import { isBlockingTile, LIGHT_RADIUS } from './constants';
import { addToBag, createRemains, dropItemHere, emptyEquipment, EQUIP_SLOTS, placeInPocket, recomputeHero } from './inventory';
import { cloneItem } from './items';
import { stepPhasesHero, stepPhasesWorld } from './phases';
import { checkCleared, cleanClassSkills, ensureGoldPouch, equipLoadout, exploreAfter, exploreCmd, isRunOver, newHero } from './sim';
import { emptyCamp } from './camp';
import type { ClassId, SkillId } from './data';
import type { AdvHero, CampBonus, Cmd, EquipSlot, GameEvent, GameState, Item, MateView, PartySlot } from './types';
import { manhattan, pct } from './util';
import { hasLineOfSight, revealAround } from './vision';
import { stepWorldMonsters } from './world';

/** 한 판 최대 인원 (임시로 2명) */
export const PARTY_SIZE = 2;
/** 쓰러진 뒤 기다려 주는 시간 (90초) */
export const DOWN_TICKS = 900;
/** 살리는 데 걸리는 시간 (5초) */
export const REVIVE_TICKS = 50;
export const REVIVE_HP_PCT = 30;
/** 살아날 때마다 이 판에서 최대 체력이 깎이는 % */
export const REVIVE_MAXHP_CUT = 20;
/** 깎이는 최대치 (최대 체력은 60% 아래로 안 내려간다) */
export const REVIVE_MAXHP_CUT_MAX = 40;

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
  /** 그 파티원이 낀 퍽 */
  perks: readonly string[];
  /** 들고 온 직업 스킬 · 은신처·훈련 보너스 */
  classSkills?: readonly SkillId[];
  camp?: CampBonus;
  /** 모험가 (v1.0): 전투 방식은 든 무기 계열 */
  adv?: AdvHero;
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
        if (isBlockingTile(state.tiles[y * state.width + x])) continue;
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
  state.hero.perks = [...m.perks];
  if (m.adv !== undefined) {
    state.hero.adv = { ...m.adv, base: { ...m.adv.base }, skills: [...m.adv.skills], spells: [...m.adv.spells] };
    state.hero.classSkills = [];
  } else state.hero.classSkills = cleanClassSkills(m.classId, m.classSkills ?? []);
  state.hero.camp = m.camp !== undefined ? { ...m.camp } : emptyCamp();
  // 장비에서 넘친 것(직업에 안 맞는 장비 등)은 equipLoadout이 stashLeft로 보내므로 잠시 따로 받는다
  const hostLeft = state.stashLeft;
  state.stashLeft = [];
  equipLoadout(state, m.loadout);
  const overflow: Item[] = [...state.stashLeft];
  state.stashLeft = hostLeft;
  for (const it of m.bag) {
    if (it.baseId === 'goldPouch' || it.baseId === 'dungeonGold') continue;
    const copy = cloneItem(state, it);
    if (addToBag(state, copy) === 'none') overflow.push(copy);
  }
  for (const it of m.pocket) {
    const copy = cloneItem(state, it);
    if (!placeInPocket(state, copy) && addToBag(state, copy) === 'none') overflow.push(copy);
  }
  for (const it of overflow) dropItemHere(state, it);
  // 던전 전용 빈 골드 주머니(0/500G) 지급 (넘친 물건은 방장 창고가 아닌 파티원 발밑으로)
  ensureGoldPouch(state, (it) => dropItemHere(state, it));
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
  state.hero.debuffs = [];
  state.hero.goblinOpen = false;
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

/**
 * 살리기 완료: 살리는 사람은 지금 체력의 절반을 쓰고(최소 1은 남는다),
 * 살아난 사람은 이 판에서 최대 체력이 20% 깎인 채(최저 60%) 그 최대 체력의 30%로 일어난다.
 */
function revive(state: GameState, i: number, by: number): void {
  const P = state.party as PartySlot[];
  const p = P[i];
  const helper = P[by];
  const paid = Math.floor(helper.hero.hp / 2);
  helper.hero.hp = Math.max(1, helper.hero.hp - paid);
  p.phase = 'explore';
  p.downTicks = 0;
  p.revive = 0;
  p.hero.hpCutPct = Math.min(REVIVE_MAXHP_CUT_MAX, p.hero.hpCutPct + REVIVE_MAXHP_CUT);
  const back = state.me;
  saveSlot(state);
  loadSlot(state, i);
  recomputeHero(state);
  saveSlot(state);
  loadSlot(state, back);
  p.hero.hp = Math.max(1, pct(p.hero.maxHp, REVIVE_HP_PCT));
  p.hero.encounterImmune = 30;
  p.hero.moveGauge = 0;
  p.events.push({ type: 'revived', text: `살아났다! 체력 ${REVIVE_HP_PCT}% · 이 던전에서 최대 체력 -${p.hero.hpCutPct}%` });
  helper.events.push({ type: 'party', text: `${p.name}님을 살렸다 · 체력 ${paid}을 나눠 썼다` });
  P.forEach((q, j) => {
    if (j !== i && j !== by) q.events.push({ type: 'party', text: `${helper.name}님이 ${p.name}님을 살렸다` });
  });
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
    // 옆에서 가만히 있는 파티원 (여럿이면 체력이 가장 많은 사람이 살린다)
    let by = -1;
    P.forEach((q, j) => {
      if (j === i || q.phase !== 'explore' || manhattan(q.hero.x, q.hero.y, p.hero.x, p.hero.y) > 1 || q.hero.x !== q.lastX || q.hero.y !== q.lastY) return;
      if (by < 0 || q.hero.hp > P[by].hero.hp) by = j;
    });
    p.revive = by >= 0 ? p.revive + 1 : Math.max(0, p.revive - 2);
    if (p.revive >= REVIVE_TICKS && by >= 0) revive(state, i, by);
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
  let done = false;
  try {
    partyStepBody(state, cmds, P);
    done = true;
  } finally {
    // 도중에 오류가 나도 보는 칸은 원래대로 되돌린다 (오류는 그대로 위로 올라간다).
    // 되돌리지 않으면 방장 화면·조작이 다른 파티원 영웅으로 넘어간다
    if (!done) saveSlot(state);
    loadSlot(state, view);
  }
  refreshBossRaids(state);
}

/** partyStep의 한 틱 (보는 칸 되돌리기는 partyStep이 맡는다) */
function partyStepBody(state: GameState, cmds: readonly Cmd[], P: PartySlot[]): void {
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
  // 이번 틱 시작 시 이미 사망한 칸 기록 (같은 틱 동시 사망 판정 대칭화용)
  const wasDead = P.map((p) => p.phase === 'dead');
  // 영웅별: 붕괴 피해 → 쿨타임 → 전투 또는 탐험 입력
  P.forEach((p, i) => {
    if (isDone(p)) return;
    loadSlot(state, i);
    stepPhasesHero(state);
    if (state.phase !== 'downed' && !isRunOver(state)) {
      tickHeroCooldowns(state.hero);
      tickHeroDebuffs(state);
    }
    if (state.phase !== 'downed' && !isRunOver(state)) {
      if (state.phase === 'combat') stepCombat(state, cmds[i] ?? null);
      else exploreCmd(state, cmds[i] ?? null);
    }
    saveSlot(state);
  });
  // 모든 칸의 피해를 정산한 뒤 쓰러짐/최종 사망을 대칭 결정한다 (동시 사망 시 한쪽만 유해 생성·사인 덮어쓰기 방지)
  const anyActiveAfter = P.some(isActive);
  P.forEach((p, i) => {
    if (wasDead[i] || p.phase !== 'dead') return;
    loadSlot(state, i);
    if (anyActiveAfter && !state.collapsedAll) {
      downIfDead(state);
    } else {
      if (state.encounter !== null) {
        releaseMonsters(state, state.encounter);
        state.encounter = null;
      }
      state.extract = null;
      state.hero.goblinOpen = false;
    }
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
  // 모든 방을 정리했으면 숨겨진 상자 (살아 있는 첫 영웅 기준으로 자리를 고른다)
  if (!state.hiddenSpawned) {
    loadSlot(state, Math.max(0, P.findIndex(isActive)));
    checkCleared(state);
    saveSlot(state);
  }
  for (const p of P) {
    p.lastX = p.hero.x;
    p.lastY = p.hero.y;
  }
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
  refreshBossRaids(state);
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
