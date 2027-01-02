// 판과 판 사이에 남는 것: 창고, 직업별 장비, 안전 주머니, 골드, 상인.
// 브라우저(localStorage)에 저장하고, Google 로그인했으면 Firebase(users/{uid})에도 올린다 (online/online.ts).
// 소모품(물약·손도끼)도 창고에 아이템으로 들어간다. 판에는 가방에 챙긴 것만 들고 간다.
import { cleanFaces, FREE_FACES, openFaces, ownsFace, type FaceSave } from './faces';
import { cleanRecords, type Records } from './codex';
import { applyKills, cleanMerchants, emptyMerchants, markRestock, type MerchantsState } from './merchants';
import { CLASS_IDS, PLAYABLE_CLASSES, type ClassId } from './sim/data';
import { EQUIP_SLOTS, pouchGold } from './sim/inventory';
import { ARTIFACTS, isArtifactId } from './sim/artifacts';
import { ENHANCE_MAX, forgeCategoryOfSlot, isInfusionId } from './sim/forge';
import { isVoidPouchBase, settleVoidPouchesOnEnd } from './sim/voidPouch';
import { clampOption, cloneItem, compactStacks, ITEM_BASES, OPTION_NAME, RARITIES, swapGone } from './sim/items';
import { bookOf, bookTitle, isReadableBookBase } from './sim/books';
import { cleanAdventurers, emptyAdventurerSlots, fixLoadoutRules, type AdventurerSave, type AdventurerSlots } from './adventurer';
import { ADV_SLOTS } from './sim/data';
import { capGuestXpGain } from './guestPolicy';
import { mastPct } from './sim/mastery';
import { levelOf, runXpReward, validPerks } from './sim/perks';
import { addTrainXpTo, emptyHideout, FACILITY_MAX, growHerbs, studyXpPct, trainingPct, type HideoutState } from './hideout';
import { CLASS_SKILLS, CLASSES, classSkillLevel, classSkillSlots, type SkillId } from './sim/data';
import { TRAIN_KEYS } from './sim/camp';
import type { TrainKey } from './sim/types';
import type { EquipSlot, GameState, Item, ItemOption } from './sim/types';

/**
 * 전체 초기화 번호 (v1.0 모험가 전환 때 1). 저장본의 wipe가 이 값과 다르면 새로 시작한다.
 * 닉네임만 남긴다 (친구·채팅·옵션은 프로필 밖에 있어 그대로).
 */
export const WIPE_GEN = 1;

export interface Profile {
  version: 3;
  /** 전체 초기화 번호 (WIPE_GEN과 같아야 유효) */
  wipe?: number;
  stash: Item[];
  pocket: Item[];
  loadouts: Partial<Record<ClassId, Partial<Record<EquipSlot, Item>>>>;
  gold: number;
  lastClass: ClassId;
  runs: number;
  escapes: number;
  /** 상인별 우호도·의뢰 진행·입고 */
  merchants: MerchantsState;
  /** 결투장 점수와 전적 (보상 없음, 명예용) */
  duel: DuelRecord;
  /** 직업별 경험치와 낀 퍽 */
  progress: Partial<Record<ClassId, ClassProgress>>;
  /** 오늘 본 광고 횟수 (날짜가 바뀌면 0부터) */
  ads: AdCounts;
  /** 다음 판 경험치 +50%가 남은 횟수 (일일 보상, 최대 3) */
  xpBoost: number;
  /** 은신처 시설 레벨과 약초밭 */
  hideout: HideoutState;
  /** 훈련 스킬 누적 경험치 (모든 직업 공통) */
  trainXp: Partial<Record<TrainKey, number>>;
  /** 사용자가 정한 닉네임 (이메일·본명 노출 금지, 2~12자) */
  nickname?: string;
  /** 직업별 무료 기본 보급품 수령 가능 여부 (최초 시작 · 던전 사망 시 true, 수령 · 탈출 시 false) */
  supplyReady?: Partial<Record<ClassId, boolean>>;
  /** 모험가 3칸 (v0.96, 빈 칸은 null) */
  adventurers?: AdventurerSlots;
  /** 마지막으로 고른 모험가 칸 (null이면 직업 캐릭터 lastClass) */
  lastAdv?: number | null;
  /** 도감과 업적 (v6.4, codex.ts) */
  records?: Records;
  /** 혼자 하던 판이 아직 끝나지 않았다 (v9.4, runSave.ts). 없으면 null: 서버 기록은 합쳐 쓰기라 지우는 대신 null을 넣는다 */
  openRun?: { id: string; at: number; who: string } | null;
  /** 열어 둔 초상화와 본 광고 수 (v6.5, faces.ts). 전체 초기화에도 남긴다 */
  faces?: FaceSave;
}

/** 닉네임 정리: 앞뒤 공백 제거, '@' 포함(이메일) 차단, 2~12자. 조건에 안 맞으면 빈 문자열 */
export function cleanNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (s.includes('@') || s.length < 2) return '';
  return s.slice(0, 12).trim();
}

export interface AdCounts {
  /** 기기 날짜 YYYY-MM-DD */
  day: string;
  daily: number;
  restock: number;
  /** 초상화를 여는 광고 (v6.5) */
  face?: number;
}

/** 일일 보상 경험치 보너스 (다음 판 +%) */
export const XP_BOOST_PCT = 50;
export const XP_BOOST_MAX = 3;

export interface ClassProgress {
  /** 누적 경험치 (레벨은 여기서 계산) */
  xp: number;
  /** 낀 퍽 (열린 칸 수만큼) */
  perks: string[];
  /** 들고 가는 직업 스킬 (최대 2개) */
  skills?: SkillId[];
}

export interface DuelRecord {
  rating: number;
  wins: number;
  losses: number;
}

const KEY = 'dungeonturn.profile.v1';
/** 읽을 수 없는 저장본은 지우지 않고 여기로 옮겨 둔다 */
const BACKUP_KEY = 'dungeonturn.profile.backup';

export function emptyProfile(): Profile {
  return { version: 3, wipe: WIPE_GEN, stash: [], pocket: [], loadouts: {}, gold: 100, lastClass: 'warrior', runs: 0, escapes: 0, merchants: emptyMerchants(), duel: { rating: 1000, wins: 0, losses: 0 }, progress: {}, ads: { day: '', daily: 0, restock: 0 }, xpBoost: 0, hideout: emptyHideout(), trainXp: {}, supplyReady: { warrior: true, barbarian: true, rogue: true, ranger: true, mage: true } };
}

// ---- 불러오기와 이전 저장본 변환 ---------------------------------------------------

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** 표에 자기 키로 있는지 ('in'은 'constructor'·'__proto__' 같은 기본 이름도 통과시켜 깨진 저장본·조작된 파티 데이터로 오류가 난다) */
function hasOwn(o: object, k: string): boolean {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function cleanOption(v: unknown): ItemOption | null {
  // 모르는 옵션 이름 · NaN · 무한대는 버린다 (NaN이 섞이면 능력치 계산 전체가 NaN이 된다)
  if (!isObj(v) || typeof v.key !== 'string' || !hasOwn(OPTION_NAME, v.key) || typeof v.value !== 'number' || !Number.isFinite(v.value)) return null;
  return { key: v.key as ItemOption['key'], value: Math.floor(v.value) };
}

/** 저장된 아이템을 검사한다. 모르는 아이템은 버리고, 소모품 개수는 1~최대로 맞춘다 */
export function cleanItem(v: unknown, depth = 0): Item | null {
  if (!isObj(v) || typeof v.baseId !== 'string' || !hasOwn(ITEM_BASES, v.baseId)) return null;
  if (v.baseId === 'goldPouch' || v.baseId === 'dungeonGold') return null;
  if (depth > 0 && isVoidPouchBase(v.baseId)) return null;
  const base = ITEM_BASES[v.baseId];
  const rawRarity = RARITIES.includes(v.rarity as Item['rarity']) ? (v.rarity as Item['rarity']) : 'plain';
  const hasNamedTitle = typeof v.name === 'string' && v.name.length > 0 && base.stack <= 1;
  // 기존 4등급 저장본 멱등 호환: 기존 네임드(name 있는 unique)는 'named'로, 소모품/재료는 'plain'으로 정리한다
  const rarity: Item['rarity'] = base.stack > 1 ? 'plain' : hasNamedTitle && rawRarity === 'unique' ? 'named' : rawRarity;
  // v0.56 유물 개편: 전용 유물 id(artifactId)가 없는 구 유물 아이템은 전부 제거한다
  if (rarity === 'artifact' && !isArtifactId(v.artifactId)) return null;
  const artDef = rarity === 'artifact' && isArtifactId(v.artifactId) ? ARTIFACTS[v.artifactId] : null;
  const effBaseId = artDef !== null ? artDef.baseId : v.baseId;
  const effBase = ITEM_BASES[effBaseId];
  const it: Item = {
    id: typeof v.id === 'number' && Number.isFinite(v.id) ? Math.floor(v.id) : 0,
    baseId: effBaseId,
    rarity,
    // 옵션 최대치가 바뀌면(2026-12-13 QA) 예전 아이템도 불러올 때 새 최대치 안으로 자른다
    options: Array.isArray(v.options)
      ? swapGone(v.options.map(cleanOption).filter((o): o is ItemOption => o !== null))
          // 무기의 '모든 스탯'은 '물리 공격력'으로 바꾼다 (2026-12-13 QA: 무기에는 모든 스탯이 붙지 않는다)
          .map((o) => (effBase.slot === 'weapon' && o.key === 'all' ? { key: 'atk' as const, value: o.value } : o))
          .map(clampOption)
      : [],
    unique: artDef !== null ? null : ((u) => (u === null ? null : clampOption(swapGone([u])[0])))(cleanOption(v.unique)),
  };
  if (artDef !== null) {
    it.artifactId = artDef.id;
    it.name = artDef.name;
  } else if (typeof v.name === 'string' && v.name.length > 0 && effBase.stack <= 1) {
    it.name = v.name.slice(0, 40);
  }
  if (effBase.stack > 1) it.count = Math.max(1, Math.min(effBase.stack, typeof v.count === 'number' && Number.isFinite(v.count) ? Math.floor(v.count) : 1));
  if (typeof v.rerollCount === 'number' && Number.isFinite(v.rerollCount) && v.rerollCount > 0) {
    it.rerollCount = Math.min(3, Math.floor(v.rerollCount));
  }
  if (forgeCategoryOfSlot(effBase.slot) !== null && typeof v.enhance === 'number' && Number.isFinite(v.enhance) && v.enhance > 0) {
    const enh = Math.min(ENHANCE_MAX, Math.floor(v.enhance));
    it.enhance = enh;
    if (enh >= ENHANCE_MAX && isInfusionId(v.infusion)) it.infusion = v.infusion;
  }
  // 서적: 가리키는 퍽·스킬이 맞아야 하고, 이름은 대상에서 다시 만든다 (모르는 서적은 버린다)
  if (isReadableBookBase(effBaseId)) {
    const b = bookOf({ baseId: effBaseId, book: typeof v.book === 'string' ? v.book : undefined });
    if (b === null) return null;
    it.book = b.id;
    it.name = bookTitle(b.kind, b.id);
  }
  if (depth === 0 && isVoidPouchBase(effBaseId) && v.sealed !== undefined && v.sealed !== null) {
    const sealed = cleanItem(v.sealed, 1);
    if (sealed !== null) it.sealed = sealed;
  }
  return it;
}

/** 다른 사람이 올린 장비(결투 카드)를 검사한다: 모르는 아이템·칸은 버린다 */
export function cleanLoadout(v: unknown): Partial<Record<EquipSlot, Item>> {
  const out: Partial<Record<EquipSlot, Item>> = {};
  if (!isObj(v)) return out;
  for (const slot of EQUIP_SLOTS) {
    if (slot === 'pouch') continue;
    const it = cleanItem(v[slot]);
    if (it !== null && ITEM_BASES[it.baseId].stack <= 1) out[slot] = it;
  }
  return out;
}

function cleanList(v: unknown): Item[] {
  return Array.isArray(v) ? v.map(cleanItem).filter((it): it is Item => it !== null) : [];
}

/** 파티원 가방·안전 주머니 검증용 (최대 개수 제한) */
export function cleanItemList(v: unknown, max = 80): Item[] {
  return cleanList(v).slice(0, max);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback;
}

/** 소모품 n개를 최대 개수씩 나눈 아이템들 (id는 판에 들어갈 때 새로 붙는다) */
function supplyItems(baseId: string, n: number): Item[] {
  const out: Item[] = [];
  const stack = ITEM_BASES[baseId].stack;
  for (let left = Math.min(n, 99); left > 0; left -= stack) out.push({ id: 0, baseId, rarity: 'plain', options: [], unique: null, count: Math.min(stack, left) });
  return out;
}

/** v1~v3 저장본을 v3로 맞춘다. v1의 "사 둔 소모품" 카운터는 창고 아이템으로, 상인 정보가 없으면 처음 상태로 */
function migrate(raw: unknown): Profile | null {
  if (!isObj(raw) || (raw.version !== 1 && raw.version !== 2 && raw.version !== 3)) return null;
  const p = emptyProfile();
  // 초기화 이전 저장본: 닉네임만 남기고 모두 새로 시작
  if (raw.wipe !== WIPE_GEN) {
    const nick = cleanNickname(raw.nickname);
    if (nick !== '') p.nickname = nick;
    if (raw.faces !== undefined) p.faces = cleanFaces(raw.faces);
    return p;
  }
  p.stash = cleanList(raw.stash);
  // v1.4: 안전 주머니가 없어졌다. 남아 있던 것은 창고로 옮긴다
  p.pocket = [];
  const oldPocket = cleanList(raw.pocket);
  if (oldPocket.length > 0) p.stash = [...p.stash, ...oldPocket];
  if (isObj(raw.loadouts)) {
    for (const cls of CLASS_IDS) {
      const lo = raw.loadouts[cls];
      if (!isObj(lo)) continue;
      const out: Partial<Record<EquipSlot, Item>> = {};
      for (const slot of EQUIP_SLOTS) {
        if (slot === 'pouch') continue;
        const it = cleanItem(lo[slot]);
        if (it !== null) out[slot] = it;
      }
      p.loadouts[cls] = out;
    }
  }
  p.gold = num(raw.gold, p.gold);
  // 임시로 뺀 직업(레인저)으로 마지막에 놀았으면 전사로
  p.lastClass = PLAYABLE_CLASSES.includes(raw.lastClass as ClassId) ? (raw.lastClass as ClassId) : p.lastClass;
  if (raw.records !== undefined) p.records = cleanRecords(raw.records);
  p.runs = num(raw.runs, 0);
  p.escapes = num(raw.escapes, 0);
  if (raw.version === 1 && isObj(raw.supplies)) {
    p.stash.push(...supplyItems('potion', num(raw.supplies.potion, 0)), ...supplyItems('axe', num(raw.supplies.axe, 0)));
  }
  p.stash = compactStacks(p.stash);
  p.merchants = cleanMerchants(raw.merchants, cleanItem);
  if (isObj(raw.duel)) p.duel = { rating: Math.min(5000, num(raw.duel.rating, 1000)), wins: num(raw.duel.wins, 0), losses: num(raw.duel.losses, 0) };
  if (isObj(raw.ads) && typeof raw.ads.day === 'string') p.ads = { day: raw.ads.day.slice(0, 10), daily: Math.min(99, num(raw.ads.daily, 0)), restock: Math.min(99, num(raw.ads.restock, 0)), face: Math.min(99, num(raw.ads.face, 0)) };
  p.xpBoost = Math.min(XP_BOOST_MAX, num(raw.xpBoost, 0));
  if (isObj(raw.hideout)) {
    const lv = (v: unknown): number => Math.min(FACILITY_MAX, num(v, 0));
    p.hideout = {
      bed: lv(raw.hideout.bed),
      herb: lv(raw.hideout.herb),
      mapTable: lv(raw.hideout.mapTable),
      training: lv(raw.hideout.training),
      anvil: lv(raw.hideout.anvil),
      alchemy: lv(raw.hideout.alchemy),
      workbench: lv(raw.hideout.workbench),
      brazier: lv(raw.hideout.brazier),
      appraiser: lv(raw.hideout.appraiser),
      vault: lv(raw.hideout.vault),
      study: lv(raw.hideout.study),
      watchtower: lv(raw.hideout.watchtower),
      herbHalves: Math.min(16, num(raw.hideout.herbHalves, 0)),
    };
  }
  if (isObj(raw.trainXp)) for (const k of TRAIN_KEYS) p.trainXp[k] = Math.min(1_000_000, num(raw.trainXp[k], 0));
  const nick = cleanNickname(raw.nickname);
  if (nick !== '') p.nickname = nick;
  const sr: Partial<Record<ClassId, boolean>> = {};
  if (isObj(raw.supplyReady)) {
    for (const cls of PLAYABLE_CLASSES) sr[cls] = raw.supplyReady[cls] === true;
  } else {
    for (const cls of PLAYABLE_CLASSES) sr[cls] = Object.keys(p.loadouts[cls] ?? {}).length === 0;
  }
  p.supplyReady = sr;
  if (isObj(raw.progress)) {
    for (const cls of CLASS_IDS) {
      const pr = raw.progress[cls];
      if (!isObj(pr)) continue;
      const xp = Math.min(10_000_000, num(pr.xp, 0));
      const level = levelOf(xp).level;
      p.progress[cls] = { xp, perks: validPerks(cls, level, Array.isArray(pr.perks) ? pr.perks : []), skills: validSkills(cls, level, Array.isArray(pr.skills) ? pr.skills : []) };
    }
  }
  p.adventurers = cleanAdventurers(raw.adventurers, cleanLoadout);
  // 초상화가 상품이 되기 전부터 쓰던 것은 그대로 가진다. 그 뒤로는 가진 것만 쓴다
  p.faces = raw.faces !== undefined ? cleanFaces(raw.faces) : openFaces(undefined, p.adventurers.flatMap((a) => (a === null ? [] : [a.portrait])));
  p.adventurers = p.adventurers.map((a) => (a === null || ownsFace(p.faces, a.portrait, p.records?.got ?? []) ? a : { ...a, portrait: a.portrait % FREE_FACES.length }));
  p.openRun = isObj(raw.openRun) && typeof raw.openRun.id === 'string' && raw.openRun.id.length <= 40 ? { id: raw.openRun.id, at: num(raw.openRun.at, 0), who: typeof raw.openRun.who === 'string' ? raw.openRun.who : '' } : null;
  const la = raw.lastAdv;
  p.lastAdv = typeof la === 'number' && Number.isInteger(la) && la >= 0 && la < ADV_SLOTS && p.adventurers[la] !== null ? la : null;
  return p;
}

// ---- 모험가 ---------------------------------------------------------------------

export function adventurersOf(p: Profile): AdventurerSlots {
  return p.adventurers ?? emptyAdventurerSlots();
}

export function adventurerAt(p: Profile, slot: number): AdventurerSave | null {
  return adventurersOf(p)[slot] ?? null;
}

/** 모험가 하나를 바꾼다 (null이면 칸을 비운다) */
export function withAdventurer(p: Profile, slot: number, a: AdventurerSave | null): Profile {
  const list = [...adventurersOf(p)];
  list[slot] = a === null ? null : fixLoadoutRules(a);
  return { ...p, adventurers: list };
}

// ---- 직업 레벨 · 퍽 ------------------------------------------------------------

export function classXp(p: Profile, cls: ClassId): number {
  return p.progress[cls]?.xp ?? 0;
}

export function classLevel(p: Profile, cls: ClassId): number {
  return levelOf(classXp(p, cls)).level;
}

/** 낀 퍽 (레벨·칸 수에 맞게 거른 것) */
export function classPerks(p: Profile, cls: ClassId): string[] {
  return validPerks(cls, classLevel(p, cls), p.progress[cls]?.perks ?? []);
}

export function withPerks(p: Profile, cls: ClassId, perks: readonly string[]): Profile {
  const cur = p.progress[cls] ?? { xp: 0, perks: [] };
  return { ...p, progress: { ...p.progress, [cls]: { ...cur, perks: validPerks(cls, levelOf(cur.xp).level, perks) } } };
}

/** 열린 직업 스킬만, 최대 2개 · 마법사는 스크롤북 칸 수만큼 (없으면 첫 스킬) */
export function validSkills(cls: ClassId, level: number, ids: readonly unknown[]): SkillId[] {
  const pool = CLASS_SKILLS[cls];
  const max = classSkillSlots(cls);
  const out: SkillId[] = [];
  for (const id of ids) {
    if (typeof id !== 'string' || out.includes(id as SkillId)) continue;
    const i = pool.indexOf(id as SkillId);
    if (i < 0 || classSkillLevel(cls, i) > level) continue;
    if (out.length >= max) break;
    out.push(id as SkillId);
  }
  if (out.length === 0) out.push(CLASSES[cls].classSkill);
  return out;
}

export function classSkillsOf(p: Profile, cls: ClassId): SkillId[] {
  return validSkills(cls, classLevel(p, cls), p.progress[cls]?.skills ?? []);
}

export function withSkills(p: Profile, cls: ClassId, ids: readonly SkillId[]): Profile {
  const cur = p.progress[cls] ?? { xp: 0, perks: [] };
  return { ...p, progress: { ...p.progress, [cls]: { ...cur, skills: validSkills(cls, levelOf(cur.xp).level, ids) } } };
}

/** 이 직업이 로비에서 기본 장비·소모품 보급을 수령할 수 있는지 */
export function canClaimSupply(p: Profile, cls: ClassId): boolean {
  return p.supplyReady?.[cls] === true;
}

export function withSupplyReady(p: Profile, cls: ClassId, ready: boolean): Profile {
  return { ...p, supplyReady: { ...(p.supplyReady ?? {}), [cls]: ready } };
}

/** 이번 판 캐릭터(직업 또는 모험가)의 누적 경험치 */
export function charXp(p: Profile, state: GameState): number {
  const adv = state.hero.adv;
  if (adv !== undefined) return adventurerAt(p, adv.slot)?.xp ?? 0;
  return classXp(p, state.hero.classId);
}

function withCharXp(p: Profile, state: GameState, gained: number): Profile {
  const adv = state.hero.adv;
  if (adv === undefined) return withXp(p, state.hero.classId, gained);
  const a = adventurerAt(p, adv.slot);
  if (a === null) return p;
  return withAdventurer(p, adv.slot, { ...a, xp: a.xp + Math.max(0, Math.floor(gained)) });
}

export function withXp(p: Profile, cls: ClassId, gained: number): Profile {
  const cur = p.progress[cls] ?? { xp: 0, perks: [] };
  return { ...p, progress: { ...p.progress, [cls]: { ...cur, xp: cur.xp + Math.max(0, Math.floor(gained)) } } };
}

/** 판이 끝났을 때 받을 경험치 (탈출 +20%, 사망 절반) + 전술 서재(+10~30%) + 일일 보상 보너스(+50%) */
export function runXpGain(p: Profile, state: GameState, extraXpPct = 0): { gained: number; boosted: boolean } {
  const rawBase = runXpReward(state.hero.runXp ?? 0, state.phase === 'escaped');
  const studyPct = studyXpPct(p.hideout) + Math.max(0, Math.floor(extraXpPct)) + mastPct(state.hero, 'xp');
  const base = rawBase > 0 && studyPct > 0 ? Math.floor((rawBase * (100 + studyPct)) / 100) : rawBase;
  if (base <= 0 || p.xpBoost <= 0) return { gained: base, boosted: false };
  return { gained: base + Math.floor((base * XP_BOOST_PCT) / 100), boosted: true };
}

// ---- 광고 보상 ----------------------------------------------------------------

/** 오늘 본 횟수 (날짜가 바뀌었으면 0) */
export function adsToday(p: Profile, today: string): AdCounts {
  return p.ads.day === today ? p.ads : { day: today, daily: 0, restock: 0 };
}

export function withAdUse(p: Profile, today: string, kind: 'daily' | 'restock' | 'face'): Profile {
  const cur = adsToday(p, today);
  return { ...p, ads: { ...cur, [kind]: (cur[kind] ?? 0) + 1 } };
}

/** 이 브라우저에 기존 저장본이 있는지 확인 (완전 최초 접속 온보딩 판별용) */
export function hasSavedProfile(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function loadProfile(): Profile {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return emptyProfile(); // 저장소를 못 쓰는 환경이면 빈 프로필로 진행
  }
  if (raw === null) return emptyProfile();
  let p: Profile | null = null;
  try {
    p = migrate(JSON.parse(raw));
  } catch {
    p = null;
  }
  if (p !== null) return p;
  // 읽을 수 없는 저장본: 백업해 두고 새로 시작한다
  try {
    window.localStorage.setItem(BACKUP_KEY, raw);
  } catch {
    // 백업 실패는 무시
  }
  return emptyProfile();
}

/** 저장될 때마다 불린다 (로그인했으면 서버에도 올린다) */
let onSaved: ((p: Profile) => void) | null = null;

export function setProfileSaveHook(fn: ((p: Profile) => void) | null): void {
  onSaved = fn;
}

/** 기기 저장(localStorage)에 실패했을 때 불린다 (사생활 보호 모드·저장 공간 부족 등) */
let onSaveFail: ((why: string) => void) | null = null;

export function setSaveFailHook(fn: ((why: string) => void) | null): void {
  onSaveFail = fn;
}

/** 기기 저장 실패를 알린다 (삼키지 않는다: 모르고 지나가면 진행이 사라진다) */
export function reportSaveFail(e: unknown): void {
  onSaveFail?.(e instanceof Error ? e.name : String(e));
}

export function saveProfile(p: Profile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {
    reportSaveFail(e);
  }
  onSaved?.(p);
}

/** 서버에 있던 저장본을 검사·변환한다 (모양이 어긋나면 null) */
export function profileFromData(raw: unknown): Profile | null {
  return migrate(raw);
}

// ---- 판 앞뒤 ----------------------------------------------------------------

function equipmentOf(state: GameState): Partial<Record<EquipSlot, Item>> {
  const out: Partial<Record<EquipSlot, Item>> = {};
  for (const s of EQUIP_SLOTS) {
    if (s === 'pouch') continue;
    const it = state.equipment[s];
    if (it !== null && it.baseId !== 'goldPouch') out[s] = it;
  }
  return out;
}

/** 로비에서 바꾼 것을 바로 저장한다. 가방에 꺼내 둔 것(소모품 포함)은 로비를 떠나면 창고로 돌아간다 */
export function lobbySnapshot(p: Profile, state: GameState): Profile {
  const stash = state.containers.find((c) => c.kind === 'stash');
  return {
    ...p,
    stash: compactStacks([...(stash?.items ?? []), ...state.bag.map((e) => e.item).filter((it) => it.baseId !== 'goldPouch' && it.baseId !== 'dungeonGold')]),
    pocket: state.pocket.map((e) => e.item),
    ...withCharLoadout(p, state, equipmentOf(state)),
  };
}

/** 지금 캐릭터(직업 또는 모험가)의 장비를 바꾸고 마지막 선택을 남긴다 */
function withCharLoadout(p: Profile, state: GameState, loadout: Partial<Record<EquipSlot, Item>>, supplyReady?: boolean): Partial<Profile> {
  const adv = state.hero.adv;
  if (adv !== undefined) {
    const a = adventurerAt(p, adv.slot);
    if (a === null) return { lastAdv: null };
    const list = [...adventurersOf(p)];
    list[adv.slot] = { ...a, loadout, ...(supplyReady !== undefined ? { supplyReady } : {}) };
    return { adventurers: list, lastAdv: adv.slot };
  }
  const cls = state.hero.classId;
  return {
    loadouts: { ...p.loadouts, [cls]: loadout },
    lastClass: cls,
    lastAdv: null,
    ...(supplyReady !== undefined ? { supplyReady: { ...(p.supplyReady ?? {}), [cls]: supplyReady } } : {}),
  };
}

/**
 * 입장 순간: 착용 장비와 가방(소모품 포함)은 위험에 노출된다. 혼자 하는 판은 창을 닫아도 이어서 할 수 있고(runSave.ts), 파티는 사망과 같다.
 * 창고에 남긴 것과 안전 주머니만 저장해 둔다.
 */
/** 나이트메어 던전 입장비 (길잡이 고용). 파티원도 각자 낸다 */
export const NIGHTMARE_FEE = 200;

export function onEnter(p: Profile, state: GameState): Profile {
  return {
    ...p,
    stash: compactStacks(state.stashLeft),
    pocket: state.pocket.map((e) => e.item),
    ...withCharLoadout(p, state, {}, true),
    runs: p.runs + 1,
  };
}

/**
 * 하던 판으로 돌아간다: 판이 끝나면 창고를 판이 들고 있던 것으로 덮어쓰므로, 지금 창고로 갈아 둔다.
 * 그사이 로비에서 갈아입은 것도 창고로 옮겨 잃지 않게 한다.
 */
export function onResume(p: Profile, state: GameState): Profile {
  const adv = state.hero.adv;
  const worn = Object.values((adv !== undefined ? adventurerAt(p, adv.slot)?.loadout : p.loadouts[state.hero.classId]) ?? {});
  const stash = compactStacks([...p.stash, ...worn]);
  state.stashLeft = stash.map((it) => cloneItem(state, it));
  return { ...p, stash, ...withCharLoadout(p, state, {}) };
}

/** 이을 수 없게 된 판: 들고 간 것을 창고로 돌려준다 */
export const refundRun = (p: Profile, kit: readonly Item[]): Profile => ({ ...p, stash: compactStacks([...p.stash, ...kit]), openRun: null });

/** 들고 들어간 장비와 가방 */
export const kitOf = (state: GameState): Item[] => [...Object.values(equipmentOf(state)), ...state.bag.map((e) => e.item).filter((it) => it.baseId !== 'goldPouch' && it.baseId !== 'dungeonGold')];

/**
 * 판이 끝났을 때: 탈출하면 장비 유지 + 가방(남은 소모품 포함)은 창고로 + 처치 수가 상인 의뢰에 반영된다.
 * 사망하면 안전 주머니만 남는다. 어느 쪽이든 상인들은 새로 들여놓고, 직업 경험치가 쌓인다 (사망은 절반).
 */
export function onEnd(p0: Profile, state: GameState, extraXpPct = 0, signedIn = true): Profile {
  const xp = runXpGain(p0, state, extraXpPct);
  const xpAdj = capGuestXpGain(charXp(p0, state), xp.gained, signedIn);
  // 직업(모험가) 경험치(게스트는 Lv 5 상한) · 훈련 스킬 경험치(훈련장 보너스, 죽어도 모두) · 약초밭 자람
  const p = {
    ...withCharXp(p0, state, xpAdj.gained),
    xpBoost: xp.boosted && xpAdj.gained > 0 ? p0.xpBoost - 1 : p0.xpBoost,
    trainXp: addTrainXpTo(p0.trainXp, state.hero.trainXp ?? {}, trainingPct(p0.hideout)),
    hideout: growHerbs(p0.hideout),
  };
  const pocket = state.pocket.map((e) => e.item);
  const merchants = markRestock(p.merchants);
  const bagRaw = state.bag.map((e) => e.item).filter((it) => it.baseId !== 'goldPouch' && it.baseId !== 'dungeonGold');
  const vp = settleVoidPouchesOnEnd(bagRaw, state.phase === 'escaped');
  if (state.phase !== 'escaped') {
    return {
      ...p,
      stash: compactStacks([...state.stashLeft, ...vp.preserved, ...(state.deathKept !== undefined ? [state.deathKept] : [])]),
      pocket,
      ...withCharLoadout(p, state, {}, true),
      merchants,
    };
  }
  const farmedGold = pouchGold(state);
  return {
    ...p,
    gold: p.gold + farmedGold,
    stash: compactStacks([...state.stashLeft, ...vp.kept, ...vp.preserved]),
    pocket,
    ...withCharLoadout(p, state, equipmentOf(state), false),
    escapes: p.escapes + 1,
    merchants: applyKills(merchants, state.kills),
  };
}
