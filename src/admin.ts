// 운영자 전용 슈퍼계정 테스트 모듈 (Firestore meta/status.allow UID 연동).
// 나중에 운영자 기능을 제거할 때는 src/admin.ts · src/render/adminUi.ts를 삭제하고
// src/main.ts에서 'ADMIN_HOOK'으로 표시된 블록만 제거하면 깔끔하게 분리된다.
import type { Account } from './online/online';
import type { ServerStatus } from './online/socialTypes';
import { emptyHideout, FACILITY_IDS, FACILITY_MAX } from './hideout';
import { CRATE_MAX_STOCK, type GoldSinksState } from './goldSinks';
import { AFFINITY_LEVELS, MERCHANT_IDS, rollStock } from './merchants';
import type { Profile } from './profile';
import { ARTIFACT_IDS } from './sim/artifacts';
import { TRAIN_KEYS } from './sim/camp';
import { GAUGE_MAX, GOLD_POUCH_MAX, GROGGY_TICKS, TILE_WALL } from './sim/constants';
import { PLAYABLE_CLASSES, type ClassId } from './sim/data';
import { ENHANCE_MAX, FORGE_CRAFT_RECIPES } from './sim/forge';
import { addGoldToPouch, EQUIP_SLOTS } from './sim/inventory';
import { ITEM_BASES, MATERIAL_IDS, makeArtifactItem, makeItem, rollItemOf, type LootCtx } from './sim/items';
import { defOf } from './sim/monsters';
import { JEWEL_RECIPES } from './sim/sets';
import type { Cmd, GameState, Item, Rarity } from './sim/types';
import { revealAround } from './sim/vision';

export type AdminTab = 'growth' | 'gear' | 'combat';

export interface AdminFlags {
  /** 무적: 체력·스태미나 100% 고정 및 상태이상 면역 */
  godMode: boolean;
  /** 원킬: 공격 직전 선두 적 HP를 1로 만들어 정상 처치·드랍·경험치 테스트 */
  oneHitKill: boolean;
}

export interface AdminUiState {
  open: boolean;
  tab: AdminTab;
}

export type AdminActionId =
  | 'gold100k'
  | 'goldZero'
  | 'classLv20'
  | 'classLv1'
  | 'allClassLv20'
  | 'trainMax'
  | 'hideoutMax'
  | 'hideoutZero'
  | 'merchantsMax'
  | 'restockAll'
  | 'resetBlessingCd'
  | 'resetTutorials'
  | 'giveMaterials'
  | 'giveConsumables'
  | 'giveKitUnique'
  | 'giveKitRare'
  | 'giveArtifacts'
  | 'giveBossCraft'
  | 'giveJewelSets'
  | 'giveUniqueBag'
  | 'enhanceWornMax'
  | 'clearStash'
  | 'toggleGod'
  | 'toggleOneHit'
  | 'fullHeal'
  | 'readyAndCds'
  | 'forceGroggy'
  | 'enemyHp1'
  | 'teleportBoss'
  | 'revealMap'
  | 'fillPouch'
  | 'instantEscape';

export function emptyAdminFlags(): AdminFlags {
  return { godMode: false, oneHitKill: false };
}

export function createAdminUi(): AdminUiState {
  return { open: false, tab: 'growth' };
}

/** Firestore meta/status 문서의 allow 배열에 현재 로그인 UID가 들어 있는지 판정 */
export function isAdminAccount(account: Account | null, status: ServerStatus | null): boolean {
  if (account === null || status === null) return false;
  return status.allow.includes(account.uid);
}

/** 무적 모드: 매 틱 영웅 체력·스태미나 100% 유지 및 디버프 즉시 해제 */
export function applyAdminGodMode(state: GameState, flags: AdminFlags): void {
  if (!flags.godMode) return;
  const h = state.hero;
  if (state.phase === 'explore' || state.phase === 'combat') {
    h.hp = h.maxHp;
    h.stamina = h.derived.staminaMax;
    if (h.debuffs.length > 0) h.debuffs = [];
  }
}

/** 원킬 모드: 공격 명령 직전 선두 적 HP를 1로 낮춰 정상 시뮬레이션 처치 루트(드랍·XP·의뢰)를 탄다 */
export function applyAdminOneHitPrep(state: GameState, cmd: Cmd, flags: AdminFlags): void {
  if (!flags.oneHitKill || state.training === true) return;
  if (state.phase !== 'combat' || state.encounter === null || cmd === null) return;
  const isAttackCmd =
    cmd.kind === 'act' &&
    (cmd.action === 'basic' || cmd.action === 'classSkill' || cmd.action === 'classSkill2' || cmd.action === 'weaponSkill');
  const isGroggyOrThrow = cmd.kind === 'groggyHit' || (cmd.kind === 'item' && (cmd.item === 'axe' || cmd.item === 'star'));
  if (!isAttackCmd && !isGroggyOrThrow) return;
  const leader = state.monsters[state.encounter.leaderId];
  if (leader !== undefined && leader.alive && leader.hp > 1) {
    leader.hp = 1;
  }
}

/** 현재 직업 XP를 Lv 30 또는 Lv 1로 맞춘 프로필 반환 */
export function adminWithClassLevel(profile: Profile, cls: ClassId, max: boolean): Profile {
  const cur = profile.progress[cls] ?? { xp: 0, perks: [], skills: [] };
  const nextXp = max ? 500000 : 0;
  return {
    ...profile,
    progress: {
      ...profile.progress,
      [cls]: { ...cur, xp: nextXp, perks: max ? cur.perks : [], skills: max ? cur.skills : [] },
    },
  };
}

/** 전 직업 Lv 30 (MAX) 적용 */
export function adminWithAllClassesMax(profile: Profile): Profile {
  let next = profile;
  for (const cls of PLAYABLE_CLASSES) next = adminWithClassLevel(next, cls, true);
  return next;
}

/** 훈련 스킬 10종 전체 Lv 30 (MAX) 적용 */
export function adminWithTrainMax(profile: Profile): Profile {
  const trainXp: Profile['trainXp'] = { ...profile.trainXp };
  for (const k of TRAIN_KEYS) trainXp[k] = 100000;
  return { ...profile, trainXp };
}

/** 은신처 시설 12종 일괄 Lv 5 또는 Lv 0 적용 */
export function adminWithHideoutLevel(profile: Profile, max: boolean): Profile {
  const hd = emptyHideout();
  if (max) {
    for (const id of FACILITY_IDS) hd[id] = FACILITY_MAX;
    hd.herbHalves = 12;
  }
  return { ...profile, hideout: hd };
}

/** 상인 5인 우호도 Lv 3 (MAX) + 즉시 재입고 */
export function adminWithMerchantsMax(profile: Profile): Profile {
  const merchants = { ...profile.merchants };
  const maxAff = AFFINITY_LEVELS[AFFINITY_LEVELS.length - 1] ?? 250;
  for (const id of MERCHANT_IDS) {
    merchants[id] = {
      ...merchants[id],
      affinity: Math.max(merchants[id].affinity, maxAff),
      stock: rollStock(id, maxAff),
      stocked: true,
    };
  }
  return { ...profile, merchants };
}

/** 상인 즉시 재입고 + 암시장 상자 재고 3/3 충전 */
export function adminRestockMerchants(profile: Profile): Profile {
  const merchants = { ...profile.merchants };
  for (const id of MERCHANT_IDS) {
    const st = merchants[id];
    merchants[id] = { ...st, stock: rollStock(id, st.affinity), stocked: true };
  }
  return { ...profile, merchants };
}

export function adminRefillCratesAndBlessing(gs: GoldSinksState): GoldSinksState {
  return {
    ...gs,
    blessingCooldown: 0,
    crates: {
      supply: { count: CRATE_MAX_STOCK, updatedAt: 0 },
      blackmarket: { count: CRATE_MAX_STOCK, updatedAt: 0 },
      abyss: { count: CRATE_MAX_STOCK, updatedAt: 0 },
    },
  };
}

function adminLootCtx(nextItemId: number): LootCtx {
  return { lootRng: ((Date.now() ^ Math.imul(nextItemId + 17, 2654435761)) >>> 0) || 1, nextItemId, phaseIdx: 3, difficulty: 'nightmare' };
}

/** 전체 재료 13종 각 count개 생성 */
export function buildAdminMaterials(nextItemId: number, count = 20): { items: Item[]; nextItemId: number } {
  const ctx = adminLootCtx(nextItemId);
  const items: Item[] = [];
  for (const id of MATERIAL_IDS) {
    const maxStack = ITEM_BASES[id]?.stack ?? 10;
    let left = count;
    while (left > 0) {
      const take = Math.min(maxStack, left);
      items.push(makeItem(ctx, id, 'plain', take));
      left -= take;
    }
  }
  return { items, nextItemId: ctx.nextItemId };
}

/** 소모품 세트(물약×9 · 열쇠×6 · 투척도끼×9 · 표창×9) 생성 */
export function buildAdminConsumables(nextItemId: number): { items: Item[]; nextItemId: number } {
  const ctx = adminLootCtx(nextItemId);
  const specs: readonly [string, number][] = [
    ['potion', 3],
    ['potion', 3],
    ['potion', 3],
    ['key', 3],
    ['key', 3],
    ['axe', 3],
    ['axe', 3],
    ['axe', 3],
    ['star', 3],
    ['star', 3],
    ['star', 3],
  ];
  const items = specs.map(([id, cnt]) => makeItem(ctx, id, 'plain', cnt));
  return { items, nextItemId: ctx.nextItemId };
}

const CLASS_KIT_BASES: Record<ClassId, readonly string[]> = {
  warrior: ['zweihander', 'kiteShield', 'crownHelm', 'gothicPlate', 'knightGreaves', 'crusaderBoots', 'titanGauntlets', 'knightBannerCloak', 'rubySignet', 'obsidianRing', 'holyPendant'],
  barbarian: ['greataxe', 'handaxe', 'wolfMask', 'brigandine', 'curedChaps', 'warBoots', 'titanGauntlets', 'wolfPeltCloak', 'rubySignet', 'garnetRing', 'crimsonMedallion'],
  rogue: ['stiletto', 'rapier', 'wolfMask', 'shadowVest', 'curedChaps', 'swiftTreads', 'assassinGloves', 'shadowCloak', 'emeraldRing', 'cloverRing', 'amberCharm'],
  ranger: ['longbow', 'recurveBow', 'rangerHood', 'shadowVest', 'hunterLeggings', 'stalkerBoots', 'archerBracers', 'wolfPeltCloak', 'emeraldRing', 'cloverRing', 'fortuneTalisman'],
  mage: ['archmageStaff', 'ancientTome', 'mysticCirclet', 'archmageRobe', 'runicSkirt', 'arcaneBoots', 'runeWraps', 'astralMantle', 'silverRing', 'goldRing', 'sapphireLocket'],
};

/** 현재 직업용 지정 등급 풀장비(무기2+방어구6+장신구3) 생성 */
export function buildAdminClassKit(nextItemId: number, classId: ClassId, rarity: Rarity): { items: Item[]; nextItemId: number } {
  const ctx = adminLootCtx(nextItemId);
  const items = CLASS_KIT_BASES[classId].map((baseId) => rollItemOf(ctx, [baseId], rarity));
  return { items, nextItemId: ctx.nextItemId };
}

/** 전용 유물 12종 전체 생성 */
export function buildAdminAllArtifacts(nextItemId: number): { items: Item[]; nextItemId: number } {
  const ctx = adminLootCtx(nextItemId);
  const items = ARTIFACT_IDS.map((aid) => makeArtifactItem(ctx, aid));
  return { items, nextItemId: ctx.nextItemId };
}

/** 보스 테마 제작 장비 8종 전체 생성 */
export function buildAdminAllBossCraft(nextItemId: number): { items: Item[]; nextItemId: number } {
  const ctx = adminLootCtx(nextItemId);
  const items = FORGE_CRAFT_RECIPES.map((rec) => rollItemOf(ctx, [rec.baseId], rec.rarity));
  return { items, nextItemId: ctx.nextItemId };
}

/** 보석 세공사 장신구 4세트(12종) 전체 생성 */
export function buildAdminAllJewelSets(nextItemId: number): { items: Item[]; nextItemId: number } {
  const ctx = adminLootCtx(nextItemId);
  const items = JEWEL_RECIPES.map((rec) => rollItemOf(ctx, [rec.baseId], rec.rarity));
  return { items, nextItemId: ctx.nextItemId };
}

/** 장착 중인 모든 무기·방어구·장신구를 즉시 +3 정련 */
export function adminEnhanceWornMax(state: GameState): number {
  let count = 0;
  for (const sl of EQUIP_SLOTS) {
    if (sl === 'bag' || sl === 'pouch') continue;
    const it = state.equipment[sl];
    if (it === null) continue;
    it.enhance = ENHANCE_MAX;
    count++;
  }
  return count;
}

/** 던전/전투 즉시 조작 헬퍼들 */
export function adminResetHeroCombat(state: GameState): void {
  const h = state.hero;
  h.combatGauge = GAUGE_MAX;
  h.itemCd = 0;
  h.swapCd = 0;
  h.retreatCd = 0;
  h.backstepCd = 0;
  for (const k of Object.keys(h.skillCds) as (keyof typeof h.skillCds)[]) {
    h.skillCds[k] = 0;
  }
}

function buildAdminRogueSpots(seed: number, monsterId: number, tick: number, count: number): { x: number; y: number; hit: boolean }[] {
  let h = (seed ^ Math.imul(monsterId + 1, 2654435761) ^ Math.imul(tick + 17, 1597334677)) >>> 0;
  const next = (): number => {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
    return h % 1000;
  };
  const out: { x: number; y: number; hit: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const cx = -56 + Math.floor((next() * 112) / 1000);
    const cy = -62 + Math.floor((next() * 112) / 1000);
    out.push({ x: cx, y: cy, hit: false });
  }
  return out;
}

export function adminForceGroggy(state: GameState): boolean {
  if (state.phase !== 'combat' || state.encounter === null) return false;
  const enc = state.encounter;
  const m = state.monsters[enc.leaderId];
  if (m === undefined || !m.alive) return false;
  const cls = state.hero.classId;
  const dur = Math.max(GROGGY_TICKS + 20, 50);
  const hits = cls === 'warrior' || cls === 'mage' ? 1 : cls === 'ranger' ? 2 : cls === 'barbarian' ? 2 : 3;
  m.poise = 0;
  m.groggy = dur;
  m.groggyTotal = dur;
  m.groggyHitsMax = hits;
  m.groggyHitsLeft = hits;
  m.groggySpots = cls === 'rogue' ? buildAdminRogueSpots(state.seed, m.id, state.tick, hits) : undefined;
  m.combatGauge = 0;
  m.castingCheckId = -1;
  enc.checks = enc.checks.filter((c) => c.monsterId !== m.id);
  return true;
}

export function adminSetEnemyHp1(state: GameState): boolean {
  if (state.phase !== 'combat' || state.encounter === null) return false;
  const m = state.monsters[state.encounter.leaderId];
  if (m === undefined || !m.alive) return false;
  m.hp = 1;
  return true;
}

export function adminTeleportToBoss(state: GameState): string | null {
  if (state.phase !== 'explore') return null;
  const boss = state.monsters.find((m) => m.alive && defOf(state, m).boss === true && m.kind !== 'stalker' && m.kind !== 'rival');
  if (boss === undefined) return null;
  const offsets: readonly [number, number][] = [[0, 2], [0, -2], [2, 0], [-2, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [1, 0], [-1, 0], [0, -1]];
  for (const [dx, dy] of offsets) {
    const tx = boss.x + dx;
    const ty = boss.y + dy;
    if (tx <= 0 || ty <= 0 || tx >= state.width - 1 || ty >= state.height - 1) continue;
    if (state.tiles[ty * state.width + tx] === TILE_WALL) continue;
    state.hero.x = tx;
    state.hero.y = ty;
    revealAround(state);
    return defOf(state, boss).name;
  }
  return null;
}

export function adminRevealEntireMap(state: GameState): void {
  state.explored.fill(1);
}

export function adminFillGoldPouch(state: GameState): number {
  return addGoldToPouch(state, GOLD_POUCH_MAX);
}
