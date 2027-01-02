// 파티 던전 (v6.0, 방장 기기의 sim): 한 던전에 영웅 2명. 함께 움직이고 함께 싸운다.
// 칸(PartySlot)마다 영웅 · 가방 · 장비 · 턴 상태를 따로 들고, 한 칸씩 불러와 혼자 하는 규칙을 그대로 돌린다 (heroes.ts).
//
// 차례
// · 내 행동은 고르는 즉시 나간다. 모두 한 번씩 행동하면 세상이 한 턴 흐른다 (적이 움직이고 예고한 공격이 떨어진다)
// · 막기를 골랐고 공격이 내 자리에 떨어지면, 세상이 흐르기 직전에 막기 패턴이 나온다 (squadTurn.stage 'guard')
// · 완벽하게 막은 사람 바로 옆의 동료는 그 공격을 함께 피한다
// · 기다리는 시간과 언제 턴을 넘길지는 방장 화면(main.ts)이 정한다. 여기에는 시계가 없다
// 규칙
// · 쓰러지면 바로 죽지 않고 30턴 남는다. 옆의 동료가 세 번 손을 쓰면 체력 30%로 일어난다 (이 판에서 최대 체력 -20%, 최저 60%)
// · 30턴이 지나거나 서 있는 동료가 없으면 사망. 가방 · 착용 장비는 그 자리에 유해로 남는다 (안전 주머니는 본인에게)
// · 아래층은 모두 계단 다섯 칸 안에 모여 뜻이 맞을 때 함께 내려간다. 탈출은 각자
import { isRealBoss } from './boss';
import { TURN_TICKS } from './constants';
import { emptyCamp } from './camp';
import type { ClassId, SkillId } from './data';
import { G_STAIRS, groundAt } from './ground';
import { offerPact } from './pacts';
import { asSlot, isActive, isDone, loadLead, loadSlot, saveSlot, squadHpPct } from './heroes';
import { addToBag, createRemains, dropItemHere, emptyEquipment, EQUIP_SLOTS, placeInPocket, recomputeHero } from './inventory';
import { cloneItem, itemValue } from './items';
import { checkCleared, cleanClassSkills, descend, ensureGoldPouch, equipLoadout, finishEvents, newHero, newTurn, openView, REVIVE_STEPS, spotBeside, squadWorldTurn, turnCmd } from './sim';
import { awakeInSight } from './turn';
import type { AdvHero, CampBonus, Cmd, EquipSlot, GameState, Item, MateView, PartySlot } from './types';
import { pct } from './util';
import { revealAround } from './vision';
import { monsterAt } from './world';

export { isActive, isDone, loadSlot, saveSlot } from './heroes';
export { REVIVE_STEPS } from './sim';

/** 한 판 최대 인원 */
export const PARTY_SIZE = 2;
/** 쓰러진 뒤 기다려 주는 턴 */
export const DOWN_TURNS = 30;
const REVIVE_HP_PCT = 30;
/** 살아날 때마다 이 판에서 최대 체력이 깎이는 % · 깎이는 한도 */
const REVIVE_MAXHP_CUT = 20;
const REVIVE_MAXHP_CUT_MAX = 40;
/** 계단에서 이만큼 안에 모두 모여야 내려간다 */
const GATHER = 5;

const slots = (state: GameState): PartySlot[] => state.squad ?? [];
const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

// ---- 모이기 ------------------------------------------------------------------

/** 혼자 들어온 판(입장 직후)을 파티 판으로 바꾼다. 지금 영웅이 0번 칸(방장) */
export function initParty(state: GameState, uid: string, name: string): void {
  state.squad = [
    {
      uid,
      name,
      hero: state.hero,
      phase: state.phase,
      encounter: null,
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
      turn: state.turn ?? newTurn(),
      acted: false,
      acts: 0,
      guarding: false,
      wantDown: false,
      idle: false,
    },
  ];
  state.squadTurn = { stage: 'act', seq: 0, by: -1 };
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

/** 파티원을 판에 넣는다 (그 사람이 챙겨 온 장비·가방·안전 주머니로). 적은 그만큼 튼튼해진다. 넣은 칸 번호 */
export function addMember(state: GameState, m: MemberInfo): number {
  const P = slots(state);
  const back = state.me;
  saveSlot(state);
  const before = [squadHpPct(state), squadHpPct(state, true)];
  const pos = spotBeside(state, P[0].hero.x, P[0].hero.y);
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
    turn: newTurn(),
    acted: false,
    acts: 0,
    guarding: false,
    wantDown: false,
    idle: false,
  });
  saveSlot(state); // 턴 번호 · 예고 공격을 새 칸에도
  loadSlot(state, P.length - 1);
  offerPact(state);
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
  // 던전 전용 빈 골드 주머니 지급 (넘친 물건은 방장 창고가 아닌 파티원 발밑으로)
  ensureGoldPouch(state, (it) => dropItemHere(state, it));
  recomputeHero(state);
  state.hero.pkRun = { held: [state.hero.classId] };
  state.hero.pk = {};
  state.hero.hp = state.hero.maxHp;
  state.hero.stamina = state.hero.derived.staminaMax;
  if (state.turn !== undefined) state.turn.facing = openView(state);
  revealAround(state);
  saveSlot(state);
  loadSlot(state, back);
  // 이미 놓인 적도 사람 수에 맞춘다 (앞으로 나올 적은 floors.ts toughen이 맡는다)
  const ratio = [Math.floor((squadHpPct(state) * 100) / before[0]), Math.floor((squadHpPct(state, true) * 100) / before[1])];
  for (const q of state.monsters) if (q.alive) q.hp = q.maxHp = pct(q.maxHp, ratio[isRealBoss(q) ? 1 : 0]);
  return P.length - 1;
}

/** 모든 칸에 소식 하나 (이 칸 제외 가능) */
function tellAll(state: GameState, text: string, except = -1): void {
  slots(state).forEach((p, i) => {
    if (i !== except && !p.gone) p.events.push({ type: 'party', text });
  });
}

// ---- 쓰러짐 · 일으키기 ----------------------------------------------------------

/** 방금 죽은 칸들: 서 있는 동료가 있으면 쓰러짐으로 바꾼다 (안개가 던전을 다 삼켰으면 그대로 사망) */
function settleDeaths(state: GameState): void {
  const P = slots(state);
  const alive = P.some(isActive) && !state.collapsedAll;
  P.forEach((p, i) => {
    if (p.phase !== 'dead' || p.hero.hp > 0 || p.endReason === '' || p.downTicks < 0) return;
    if (!alive) {
      p.downTicks = -1;
      return;
    }
    // '사망' 알림 대신 '쓰러짐'
    p.events = p.events.filter((e) => e.type !== 'dead');
    const kept = p.deathKept;
    p.phase = 'downed';
    p.encounter = null;
    p.extract = null;
    p.endReason = '';
    p.hero.hp = 0;
    p.hero.combatGauge = 0;
    p.hero.debuffs = [];
    p.hero.goblinOpen = false;
    p.hero.siteId = -1;
    p.downTicks = DOWN_TURNS;
    p.revive = 0;
    p.turn.guard = '';
    p.turn.fighting = false;
    p.turn.parry = 0;
    p.acted = p.guarding = p.wantDown = false;
    // 귀환의 부적이 미리 빼 둔 물건은 가방으로 되돌린다
    if (kept !== undefined) {
      p.deathKept = undefined;
      const back = state.me;
      saveSlot(state);
      loadSlot(state, i);
      state.deathKept = undefined;
      if (addToBag(state, kept) === 'none') dropItemHere(state, kept);
      saveSlot(state);
      loadSlot(state, back);
    }
    p.events.push({ type: 'downed', text: `쓰러졌다! 동료가 옆에서 ${REVIVE_STEPS}번 손을 쓰면 일어난다 (${DOWN_TURNS}턴 안에)` });
    tellAll(state, `${p.name}님이 쓰러졌다! 옆에서 「일으키기」를 ${REVIVE_STEPS}번 눌러 주세요`, i);
  });
}

/** 끝내 사망: 가방·착용 장비는 그 자리에 유해로 (안전 주머니는 본인에게) */
function finalDeath(state: GameState, i: number, reason: string): void {
  const p = slots(state)[i];
  const isCoin = (it: Item): boolean => it.baseId === 'goldPouch' || it.baseId === 'dungeonGold';
  const items: Item[] = [...p.bag.map((e) => e.item)];
  const bagged = items.filter((it) => !isCoin(it)).length;
  for (const s of EQUIP_SLOTS) {
    const it = p.equipment[s];
    if (it !== null) items.push(it);
  }
  const lost = items.filter((it) => !isCoin(it));
  p.hero.lost = { gear: lost.length - bagged, bag: bagged, value: lost.reduce((a, it) => a + itemValue(it), 0) };
  createRemains(state, p.hero.x, p.hero.y, `${p.name}의 유해`, items);
  p.bag = [];
  p.equipment = emptyEquipment();
  p.phase = 'dead';
  p.endReason = reason;
  p.downTicks = -1;
  p.revive = 0;
  p.events.push({ type: 'dead', text: `${reason}… 가방과 장비는 그 자리에 남았다` });
  tellAll(state, `${p.name}님이 사망했다 · 그 자리에 유해가 남았다`, i);
}

/** 일으키기 완료: 이 판에서 최대 체력이 20% 깎인 채(최저 60%) 그 최대 체력의 30%로 일어난다 */
function revive(state: GameState, i: number, by: number): void {
  const P = slots(state);
  const p = P[i];
  p.phase = 'explore';
  p.downTicks = 0;
  p.revive = 0;
  p.hero.hpCutPct = Math.min(REVIVE_MAXHP_CUT_MAX, p.hero.hpCutPct + REVIVE_MAXHP_CUT);
  const back = state.me;
  saveSlot(state);
  // 누워 있던 자리에 누가 서 있으면 그 옆에서 일어난다
  const taken = monsterAt(state, p.hero.x, p.hero.y) !== undefined || P.some((q) => q !== p && isActive(q) && q.hero.x === p.hero.x && q.hero.y === p.hero.y);
  if (taken) Object.assign(p.hero, spotBeside(state, p.hero.x, p.hero.y));
  loadSlot(state, i);
  recomputeHero(state);
  revealAround(state);
  saveSlot(state);
  loadSlot(state, back);
  p.hero.hp = Math.max(1, pct(p.hero.maxHp, REVIVE_HP_PCT));
  p.hero.encounterImmune = TURN_TICKS * 2;
  if (P[by] !== undefined) (P[by].hero.deeds ??= {}).revive = (P[by].hero.deeds.revive ?? 0) + 1;
  p.events.push({ type: 'revived', text: `일어났다! 체력 ${REVIVE_HP_PCT}% · 이 던전에서 최대 체력 -${p.hero.hpCutPct}%` });
  tellAll(state, `${P[by]?.name ?? '동료'}님이 ${p.name}님을 일으켰다`, i);
}

/** 쓰러진 칸의 한 턴 */
function stepDowned(state: GameState): void {
  const P = slots(state);
  const any = P.some(isActive);
  P.forEach((p, i) => {
    if (p.phase !== 'downed') return;
    if (!any) finalDeath(state, i, '쓰러진 채 아무도 일으켜 주지 못했다');
    else if (--p.downTicks <= 0) finalDeath(state, i, '쓰러진 채 시간이 다 되었다');
  });
}

// ---- 차례 --------------------------------------------------------------------

/** 턴을 쓰는 명령 */
const TURN_KIND: ReadonlySet<string> = new Set(['move', 'tact', 'wait', 'swap', 'item', 'interact']);
export const isTurnCmd = (cmd: Exclude<Cmd, null>): boolean => TURN_KIND.has(cmd.kind);

/** 이 명령을 지금 받을 수 있는지: now 바로 · later 이번 턴이 넘어가면 · drop 버린다 */
export function accepts(state: GameState, i: number, cmd: Cmd): 'now' | 'later' | 'drop' {
  const p = slots(state)[i];
  if (p === undefined || cmd === null || !isActive(p)) return 'drop';
  const guard = state.squadTurn?.stage === 'guard';
  if (cmd.kind === 'guard') return guard && p.guarding ? 'now' : 'drop';
  if (guard) return 'later';
  return p.acted && isTurnCmd(cmd) ? 'later' : 'now';
}

/** 화면에 보낼 지난 소식을 비운다 */
function freshen(state: GameState): void {
  saveSlot(state);
  for (const p of slots(state)) {
    p.events = [];
    p.turn.hits = [];
    p.turn.swung = [];
    p.turn.struck = [];
    p.turn.acted = false;
    p.turn.used = undefined;
  }
  loadSlot(state, state.me);
}

function bump(state: GameState, by: number): void {
  const q = state.squadTurn;
  if (q === undefined) return;
  q.seq++;
  q.by = by;
}

/** 칸 i의 명령 하나를 처리한다. 보는 칸(state.me)은 그대로 돌아온다 */
export function partyCmd(state: GameState, i: number, cmd: Exclude<Cmd, null>): void {
  const p = slots(state)[i];
  freshen(state);
  if (cmd.kind === 'guard') {
    p.turn.guard = cmd.grade === 'good' ? 'guard' : cmd.grade;
    p.guarding = false;
    return;
  }
  if (cmd.kind === 'descend') return voteDown(state, i, cmd.no === true);
  const turn = isTurnCmd(cmd);
  const keep = { guard: p.turn.guard, noise: p.turn.noise };
  let did: ReturnType<typeof turnCmd> = 'none';
  asSlot(state, i, () => {
    did = turnCmd(state, cmd);
    finishEvents(state);
  });
  // 고른 뒤에 둘러보거나 가방을 만져도 막기 자세는 풀리지 않는다
  if (!turn && p.acted) Object.assign(p.turn, keep);
  if (p.turn.acted) p.acts++;
  const spent = (did as string) === 'spent';
  if (spent) {
    p.acted = true;
    p.idle = false;
    p.wantDown = false;
  }
  if (spent || (did as string) === 'bonus' || p.turn.acted) bump(state, i);
  slots(state).forEach((q, k) => {
    if (q.phase === 'downed' && q.revive >= REVIVE_STEPS) revive(state, k, i);
  });
  settle(state);
}

/** 시간이 지난 칸: 위험하면 막기, 아니면 가만히 있는 것으로 친다 */
export function partyIdle(state: GameState, i: number, tense: boolean): void {
  const p = slots(state)[i];
  if (p === undefined || !isActive(p) || p.acted) return;
  p.turn.guard = tense ? 'guard' : '';
  p.turn.noise = 0;
  p.turn.focus = false;
  p.acted = true;
  p.idle = true;
}

/** 모두 행동했다 (서 있는 사람만) */
export const everyoneActed = (state: GameState): boolean => slots(state).every((p) => !isActive(p) || p.acted);

/** 이 칸의 영웅이 위험하다: 적이 보이거나 공격 · 폭발이 예고돼 있다 */
export function tense(state: GameState, i: number): boolean {
  const p = slots(state)[i];
  if (p === undefined || !isActive(p)) return false;
  if (p.turn.winds.length > 0 || p.turn.bombs.length > 0) return true;
  let yes = false;
  asSlot(state, i, () => (yes = awakeInSight(state).length > 0));
  return yes;
}

/** 막기를 골랐고 공격이 내 자리에 떨어지는 사람이 있으면 막기 차례로 바꾼다 */
export function openGuards(state: GameState): boolean {
  const st = state.squadTurn;
  if (st === undefined) return false;
  let any = false;
  for (const p of slots(state)) {
    const at = p.hero.y * state.width + p.hero.x;
    p.guarding =
      isActive(p) &&
      !p.idle &&
      p.turn.guard === 'guard' &&
      p.turn.winds.some((w) => {
        const m = state.monsters[w.monsterId];
        return w.delay <= 0 && w.tiles.includes(at) && m !== undefined && m.alive && m.groggy === 0 && m.stun <= 0 && m.castingCheckId !== -1;
      });
    if (p.guarding) any = true;
  }
  if (any) st.stage = 'guard';
  return any;
}
export const guardsDone = (state: GameState): boolean => slots(state).every((p) => !isActive(p) || !p.guarding);

/** 세상 한 턴 */
export function partyEndTurn(state: GameState): void {
  const P = slots(state);
  const back = state.me;
  freshen(state);
  for (const p of P) {
    if (p.acted) continue;
    p.turn.guard = '';
    p.turn.noise = 0;
    p.turn.focus = false;
  }
  loadLead(state);
  squadWorldTurn(state);
  saveSlot(state);
  const struck = [...new Set(P.flatMap((p) => p.turn.struck))];
  for (const p of P) {
    p.turn.struck = struck;
    p.turn.noise = 0;
    p.acted = false;
    p.guarding = false;
    p.idle = false;
  }
  if (state.squadTurn !== undefined) state.squadTurn.stage = 'act';
  bump(state, -1);
  settle(state, true);
  loadSlot(state, back);
  for (let i = 0; i < P.length; i++) {
    if (P[i].events.length === 0) continue;
    loadSlot(state, i);
    finishEvents(state);
  }
  loadSlot(state, back);
}

/** 쓰러짐과 사망 · 숨은 상자 정리 */
function settle(state: GameState, turned = false): void {
  const back = state.me;
  saveSlot(state);
  settleDeaths(state);
  if (turned || !slots(state).some(isActive)) stepDowned(state);
  loadSlot(state, back);
  if (!slots(state).some(isActive)) return;
  loadLead(state);
  checkCleared(state);
  saveSlot(state);
  loadSlot(state, back);
}

// ---- 함께 내려가기 --------------------------------------------------------------

/** 아래층으로 내려가자고 하거나(계단 위에서) 그 말에 답한다 */
function voteDown(state: GameState, i: number, no: boolean): void {
  const P = slots(state);
  const p = P[i];
  if (no) {
    for (const q of P) q.wantDown = false;
    tellAll(state, `${p.name}님은 조금 더 둘러보고 싶어 한다`, i);
    return;
  }
  const on = P.find((q) => isActive(q) && (q === p || q.wantDown) && groundAt(state, q.hero.x, q.hero.y) === G_STAIRS);
  if (on === undefined) return;
  const far = P.find((q) => !isDone(q) && !q.gone && cheb(q.hero.x, q.hero.y, on.hero.x, on.hero.y) > GATHER);
  if (far !== undefined) {
    p.events.push({ type: 'party', text: far.phase === 'downed' ? `쓰러진 ${far.name}님을 두고 내려갈 수 없다` : `모두 계단 ${GATHER}칸 안에 모여야 함께 내려간다` });
    if (far !== p && far.phase !== 'downed') far.events.push({ type: 'party', text: `${p.name}님이 계단에서 기다린다. 가까이 와 주세요` });
    return;
  }
  p.wantDown = true;
  if (P.some((q) => isActive(q) && !q.wantDown)) {
    tellAll(state, `${p.name}님이 아래층으로 내려가자고 한다`, i);
    return;
  }
  const back = state.me;
  loadSlot(state, P.indexOf(on));
  descend(state, false);
  finishEvents(state);
  const said = state.events.filter((e) => e.type === 'phase' || e.type === 'warn');
  saveSlot(state);
  P.forEach((q) => {
    if (q !== on && !q.gone) q.events.unshift(...said.map((e) => ({ ...e })));
    q.wantDown = q.acted = q.guarding = q.idle = false;
  });
  if (state.squadTurn !== undefined) state.squadTurn.stage = 'act';
  bump(state, -1);
  loadSlot(state, back);
}

/** 스스로 포기하고 나간다: 사망과 같다 (가방과 장비는 그 자리에 유해로 남아 동료가 주울 수 있다) */
export function giveUpMember(state: GameState, i: number): void {
  const p = slots(state)[i];
  if (p === undefined || p.gone || isDone(p)) return;
  saveSlot(state);
  p.encounter = null;
  p.guarding = false;
  finalDeath(state, i, '던전을 포기했다');
  loadSlot(state, state.me);
}

// ---- 떠남 · 화면 ----------------------------------------------------------------

/**
 * 연결이 끊긴(나간) 파티원: 판에서 사라진다. 그 사람 기기는 입장 전으로 되돌리므로
 * 가방·장비를 유해로 남기지 않는다 (남기면 물건이 두 벌이 된다).
 */
export function dropMember(state: GameState, i: number): void {
  const p = slots(state)[i];
  if (p === undefined || p.gone) return;
  saveSlot(state);
  p.gone = true;
  if (isDone(p)) return;
  p.encounter = null;
  p.bag = [];
  p.equipment = emptyEquipment();
  p.phase = 'dead';
  p.endReason = '연결이 끊겼다';
  p.downTicks = -1;
  p.revive = 0;
  p.guarding = false;
  tellAll(state, `${p.name}님과 연결이 끊겼다 · 던전에서 사라졌다`, i);
  loadSlot(state, state.me);
}

/** 화면에 그릴 다른 파티원 (방장: 칸에서, 파티원: 받은 것) */
export function mateViews(state: GameState): MateView[] {
  if (state.squad === null) return state.mates ?? [];
  return state.squad
    .filter((_, i) => i !== state.me)
    .map((p) => ({
      uid: p.uid,
      name: p.name,
      classId: p.hero.classId,
      x: p.hero.x,
      y: p.hero.y,
      hp: p.hero.hp,
      maxHp: p.hero.maxHp,
      phase: p.phase,
      downTicks: Math.max(0, p.downTicks),
      revive: p.revive,
      sprint: false,
      gone: p.gone,
      facing: p.turn.facing,
      acted: p.acted,
      acts: p.acts,
      guard: p.turn.guard !== '',
      wantDown: p.wantDown,
      ...(p.hero.adv !== undefined ? { portrait: p.hero.adv.portrait } : {}),
      ...(p.turn.cast !== undefined ? { cast: p.turn.cast } : {}),
    }));
}

