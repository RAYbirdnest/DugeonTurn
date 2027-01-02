// 파티원 입력 검사: 방장은 파티원이 보낸 입력을 그대로 sim에 넣지 않는다.
// 모양이 틀리거나 모르는 값이면 버린다 (예전 버전 화면·조작된 기기가 방장 판을 깨지 않게).
// 아래 표는 Record<타입, true>라서 sim에 방향·행동·아이템·등급이 늘면 여기서 타입 오류가 난다 (같이 고칠 것).
import type { BoonId } from '../sim/goals';
import { PACT_IDS } from '../sim/pacts';
import type { Grade, ItemId } from '../sim/data';
import type { Cmd, Dir, EquipSlot, HeroAction, PatternGrade, TurnAction } from '../sim/types';

const BOON_SET: Record<BoonId, true> = { loot: true, power: true, heal: true, exit: true };
const DIR_SET: Record<Dir, true> = { up: true, down: true, left: true, right: true };
const GRADE_SET: Record<Grade, true> = { perfect: true, great: true, good: true, bad: true, miss: true };
const ITEM_SET: Record<ItemId, true> = { potion: true, axe: true, star: true, key: true };
const ACTION_SET: Record<HeroAction, true> = { basic: true, classSkill: true, classSkill2: true, classSkill3: true, classSkill4: true, weaponSkill: true, approach: true, retreatStep: true, move: true };
const TURN_SET: Record<TurnAction, true> = { basic: true, classSkill: true, classSkill2: true, classSkill3: true, classSkill4: true, weaponSkill: true, kick: true };
const PATTERN_SET: Record<PatternGrade, true> = { perfect: true, great: true, good: true };
const SLOT_SET: Record<EquipSlot, true> = { main: true, sub: true, head: true, chest: true, legs: true, feet: true, hands: true, cloak: true, ring1: true, ring2: true, neck: true, bag: true, pouch: true };

/** 아이템·상자·판정 번호의 상한 (음수는 없다) */
const ID_MAX = 2 ** 31 - 1;

function oneOf<T extends string>(set: Record<T, true>, v: unknown): T | null {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(set, v) ? (v as T) : null;
}

function int(v: unknown, lo: number, hi: number): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null;
}

/** 0~100 점수 (없거나 숫자가 아니면 뺀다) */
function score(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : undefined;
}

/** 이동 방향 (멈춤은 null) */
export function cleanDir(v: unknown): Dir | null {
  return oneOf(DIR_SET, v);
}

/** 파티원 입력 하나를 검사해 새 객체로 다시 만든다. 쓸 수 없으면 null */
export function cleanGuestCmd(raw: unknown): Exclude<Cmd, null> | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const c = raw as Record<string, unknown>;
  const id = (k: string): number | null => int(c[k], 0, ID_MAX);
  switch (c.kind) {
    case 'move': {
      const dir = cleanDir(c.dir);
      return dir === null ? null : { kind: 'move', dir, ...(c.keep === true ? { keep: true } : {}) };
    }
    case 'face': {
      const dir = cleanDir(c.dir);
      return dir === null ? null : { kind: 'face', dir };
    }
    case 'tact': {
      const action = oneOf(TURN_SET, c.action);
      if (action === null) return null;
      const target = id('target');
      const tile = id('tile');
      const finish = oneOf(PATTERN_SET, c.finish);
      return { kind: 'tact', action, ...(target !== null ? { target } : {}), ...(tile !== null ? { tile } : {}), ...(finish !== null ? { finish } : {}) };
    }
    case 'wait':
      // 막기 패턴 결과는 공격이 떨어질 때 guard로 따로 온다
      return { kind: 'wait' };
    case 'guard': {
      const grade = oneOf(PATTERN_SET, c.grade);
      return grade === null ? null : { kind: 'guard', grade };
    }
    case 'boon': {
      const pick = oneOf(BOON_SET, c.pick);
      return pick === null ? null : { kind: 'boon', pick };
    }
    case 'pact': {
      const pick = typeof c.pick === 'string' ? PACT_IDS.find((p) => p === c.pick) : undefined;
      return pick === undefined ? null : { kind: 'pact', pick };
    }
    case 'descend':
      return c.no === true ? { kind: 'descend', no: true } : { kind: 'descend' };
    case 'check': {
      const i = id('id');
      const grade = oneOf(GRADE_SET, c.grade);
      if (i === null || grade === null) return null;
      const off = typeof c.offsetMs === 'number' && Number.isFinite(c.offsetMs) ? Math.max(-5000, Math.min(5000, c.offsetMs)) : 0;
      return { kind: 'check', id: i, grade, offsetMs: off };
    }
    case 'item': {
      const item = oneOf(ITEM_SET, c.item);
      return item === null ? null : { kind: 'item', item };
    }
    case 'act': {
      const action = oneOf(ACTION_SET, c.action);
      if (action === null) return null;
      const out: Exclude<Cmd, null> & { kind: 'act' } = { kind: 'act', action };
      const aim = score(c.aimScore);
      const rune = score(c.runeScore);
      const melee = score(c.meleeScore);
      if (aim !== undefined) out.aimScore = aim;
      if (rune !== undefined) out.runeScore = rune;
      if (melee !== undefined) out.meleeScore = melee;
      return out;
    }
    case 'groggyHit': {
      const out: Exclude<Cmd, null> & { kind: 'groggyHit' } = { kind: 'groggyHit' };
      const s = score(c.score);
      const spot = int(c.spot, 0, 15);
      if (s !== undefined) out.score = s;
      if (spot !== null) out.spot = spot;
      return out;
    }
    case 'sprint':
      return typeof c.on === 'boolean' ? { kind: 'sprint', on: c.on } : null;
    case 'swap':
    case 'retreat':
    case 'tidy':
    case 'interact':
    case 'goblinClose':
      return { kind: c.kind };
    case 'take': {
      const containerId = id('containerId');
      const itemId = id('itemId');
      return containerId === null || itemId === null ? null : { kind: 'take', containerId, itemId };
    }
    case 'place': {
      const itemId = id('itemId');
      const target = c.target === 'bag' || c.target === 'pocket' ? c.target : null;
      const x = int(c.x, -64, 256);
      const y = int(c.y, -64, 256);
      if (itemId === null || target === null || x === null || y === null || typeof c.rot !== 'boolean') return null;
      return { kind: 'place', itemId, target, x, y, rot: c.rot };
    }
    case 'stack': {
      const itemId = id('itemId');
      const targetId = id('targetId');
      return itemId === null || targetId === null ? null : { kind: 'stack', itemId, targetId };
    }
    case 'equip': {
      const itemId = id('itemId');
      const slot = oneOf(SLOT_SET, c.slot);
      return itemId === null || slot === null ? null : { kind: 'equip', itemId, slot };
    }
    case 'unequip': {
      const slot = oneOf(SLOT_SET, c.slot);
      return slot === null ? null : { kind: 'unequip', slot };
    }
    case 'drop':
    case 'pocket':
    case 'unpocket': {
      const itemId = id('itemId');
      return itemId === null ? null : { kind: c.kind, itemId };
    }
    case 'split': {
      const itemId = id('itemId');
      const count = int(c.count, 1, 1_000_000);
      return itemId === null || count === null ? null : { kind: 'split', itemId, count };
    }
    case 'sealVoid': {
      const itemId = id('itemId');
      const pouchId = id('pouchId');
      return itemId === null || pouchId === null ? null : { kind: 'sealVoid', itemId, pouchId };
    }
    case 'unsealVoid': {
      const pouchId = id('pouchId');
      return pouchId === null ? null : { kind: 'unsealVoid', pouchId };
    }
    case 'site': {
      const i = id('id');
      const opt = int(c.opt, -1, 64);
      return i === null || opt === null ? null : { kind: 'site', id: i, opt };
    }
    case 'selectSpell': {
      const index = int(c.index, 0, 15);
      return index === null ? null : { kind: 'selectSpell', index };
    }
    case 'goblinBuy': {
      const offerId = id('offerId');
      return offerId === null ? null : { kind: 'goblinBuy', offerId };
    }
    default:
      return null;
  }
}
