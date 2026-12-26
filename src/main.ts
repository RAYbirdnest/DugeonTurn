import { josa } from './sim/turn';
import { createDuelMatch, duelAuto, duelForfeit, duelIdle, duelOpenGuards, duelPick, duelReady, duelResolve, duelRivalDef, guardsReady, pickArena, type Duel, type Fighter } from './sim/duel';
import { mindGuard, mindPick, newMind, type Mind } from './sim/duelAi';
import { DUELISTS, duelistFighter, evenFighter } from './duelists';
import { drawDuelEnd, drawDuelHud, duelRects, type DuelHud } from './render/duelUi';
import type { DuelGear } from './net/sync';
import { isRoomKind } from './sim/rooms';
import { TRAITS } from './sim/squads';
import { BOONS } from './sim/goals';
import { MONSTERS } from './sim/data';
import { beginRecords, claimFeats, emptyRecords, featReady, noteDuel, titleText, noteItems, noteRecords, settleRecords, titleOf, wearTitle, type Records } from './codex';
import { drawCodex, hitCodex, openCodex, showFeat, turnCodex } from './render/codexUi';
import { createFaceUi, drawFaces, hitFaces, type FaceInfo } from './render/faceUi';
import { addFaceView, cleanFace, faceOfFeat, FACES, openFaces, ownsFace } from './faces';
import { portraitImageUrl } from './render/portraitImages';
import { activeCheck, beatTimesMs, BEAT_EARLY_IGNORE_MS, combineBeats, EARLY_IGNORE_MS, gradeOf, windowsFor } from './judge';
import type { Account, Listing, OnlineApi, Trade } from './online/online';
import type { ChatChannel, NetLink, Notice, ServerStatus, SocialState } from './online/socialTypes';
import { createNewsUi, drawMaintenance, drawNews, hitMaintenance, hitNews, type NewsInfo, type NewsTab, type NewsUi } from './render/news';
import type { PatchNote } from './patchNotes';
import { drawCrash, frameFailed, frameOk, installCrashGuard, isCrashStuck, resetContext } from './crashGuard';
import { applyView, diffView, newCache, type GuestMsg, type HostMsg, type SlotExtra, type ViewCache, type ViewDelta } from './net/sync';
import { cleanGuestCmd } from './net/guestCmd';
import { drawSpellWheel, spellWheelPick } from './render/scrollbook';
import { BOOK_BASE, bookOf, bookRarity, bookTitle, DECIPHER_FEE, EXCHANGE_COUNT, EXCHANGE_FEE, isBookBase, MERGE_FEE, pickBookOfKind, pickBookOfRarity, SEALED_BOOK, type BookRarity } from './sim/books';
import { advGrade, DISPATCH_DEATH, DISPATCH_MS, DISPATCH_NIGHTMARE_FEE, dispatchResult } from './dispatch';
import { drawCompanions, hitCompanions, type CompanionHit, type CompanionId, type CompanionsInfo } from './render/companions';
import { accepts, addMember, dropMember, everyoneActed, guardsDone, initParty, isActive, isDone, isTurnCmd, loadSlot, mateViews, openGuards, PARTY_SIZE, partyCmd, partyEndTurn, partyIdle, saveSlot, tense } from './sim/party';
import { listingExpired } from './online/config';
import { adventurerAt, adventurersOf, charXp, withAdventurer, adsToday, canClaimSupply, classLevel, classPerks, classSkillsOf, classXp, cleanItemList, cleanLoadout, cleanNickname, emptyProfile, hasSavedProfile, NIGHTMARE_FEE, loadProfile, lobbySnapshot, onEnd, onEnter, runXpGain, saveProfile, setProfileSaveHook, setSaveFailHook, withAdUse, withPerks, withSkills, withSupplyReady, XP_BOOST_MAX, XP_BOOST_PCT, type Profile } from './profile';
import { campBonusOf, FACILITIES, FACILITY_IDS, FACILITY_MAX, herbStored, hideoutTotalLevel, sellBonusPct, type FacilityId } from './hideout';
import {
  capGuestXpGain,
  effectiveFacilityMax,
  effectiveStashMax,
  GUEST_BENEFITS_LINES,
  GUEST_ENHANCE_MAX,
  GUEST_FACILITY_MAX,
  GUEST_MAX_LEVEL,
  guestAllowsCrateTier,
  guestAllowsDifficulty,
  guestAllowsTheme,
} from './guestPolicy';
import { applyBlessingToCamp, BLESSINGS, canRerollItem, commitRunGoldSinks, consumeCrateStock, CRATES, emptyGoldSinks, FORTUNE_XP_BONUS_PCT, goldWorkshopSummary, hasPendingInRunGoldSinks, INSURANCE_RECOVERY_PCT, insuranceCostOf, isInsurableSlot, isSlotInsured, itemFingerprint, loadGoldSinks, nextRerollCost, refreshInsuredAfterReroll, REROLL_MAX, rerollCountOf, rollCrateItem, saveGoldSinks, settleRunGoldSinks, type BlessingId, type CrateTier, type GoldSinksState } from './goldSinks';
import { buildRevealStages, createWorkshopUi, drawCrateRevealOverlay, isRevealDone, merchantServiceOf, type RerollEntry, type WorkshopHit, type WorkshopInfo } from './render/goldSinksUi';
import { cleanCamp, TRAIN_INFO, TRAIN_KEYS, trainCurrentText, trainLevel } from './sim/camp';
import { canCraftForgeRecipe, ENHANCE_MAX, enhanceEffectText, enhanceLevelOf, enhanceStepCost, FORGE_CRAFT_RECIPES, forgeCategoryOfSlot, forgeCraftOfBase, INFUSIONS, type InfusionId } from './sim/forge';
import { canCraftVoidPouch, hasSealedItem, settleVoidPouchesOnEnd, VOID_POUCH_IDS, voidPouchOf, type VoidPouchId } from './sim/voidPouch';
import { canAfford, drawHideout, hitHideout, type ForgeUiState, type HideoutInfo, type HideoutTab } from './render/hideout';
// [ADMIN_HOOK] 운영자 전용 슈퍼계정 모듈 (제거 시 src/admin.ts · src/render/adminUi.ts 삭제 후 ADMIN_HOOK 블록만 제거)
import { adminEnhanceWornMax, adminFillGoldPouch, adminForceGroggy, adminRefillCratesAndBlessing, adminResetHeroCombat, adminRestockMerchants, adminRevealEntireMap, adminSetEnemyHp1, adminTeleportToBoss, adminWithAllClassesMax, adminWithClassLevel, adminWithHideoutLevel, adminWithMerchantsMax, adminWithTrainMax, applyAdminGodMode, applyAdminOneHitPrep, buildAdminAllArtifacts, buildAdminAllBossCraft, buildAdminAllJewelSets, buildAdminClassKit, buildAdminConsumables, buildAdminMaterials, createAdminUi, emptyAdminFlags, isAdminAccount, type AdminActionId } from './admin';
import { drawAdminButton, drawAdminModal, hitAdminButton, hitAdminModal, type AdminUiContext } from './render/adminUi';
import { STAT_KEYS, STAT_NAMES, type StatKey, type Stats } from './sim/stats';
import { ADV_FAMILY_CHOICES, advStarterKit, cleanAdvHero, advHeroOf, advLevel, advPointsLeft, advPointsUsed, advStatRoom, allocate, cleanAdvName, isSpell, newAdventurer, readBook, zeroStats, type AdventurerSave } from './adventurer';
import { AD_DAILY_LIMIT, adProviderName, isAdOpen, showRewarded, todayKey } from './ads';
import { CLASS_PERKS, levelOf, perkDef, perkSlots, validPerks } from './sim/perks';
import { drawSitePrompt, hitSitePrompt, openSite } from './render/sitePrompt';
import { siteOptions } from './sim/sites';
import { difficultyNote, merchCompanionArea, type AdvTabInfo } from './render/lobby';
import { drawStatAlloc, hitStatAlloc, type StatAllocView } from './render/statAlloc';
import { chatInputText, clearChatInput, focusChatInput, isTyping, placeChatInput } from './ui/chatInput';
import { createSocialUi, drawSocialTab, hitSocial, socialBadges, type SocialInfo, type SocialUi } from './render/social';
import { beginUiFrame, button, drawBackdrop, drawToasts, endUiFrame, fadeIn, feedback, haptic, pointerDown, pointerUp, setPointer, T as TH, toast, txt, type ToastKind } from './render/theme';
import { activeTrade, createTradeUi, drawTradeTab, hitTrade, type OnlineStatus, type TradeInfo, type TradeUi } from './render/trade';
import { askChoice, askConfirm, askText, isAsking, showNotice } from './ui/prompt';
import { drawEndBar, drawWatchBar, hitEndBar, hitWatchBar } from './render/spectate';
import { actionOrder, barbarianCrushZone, drawCheckIntro, drawCombat, drawDefeatFx, FX_LIFE_MS, GRADE_COLOR, groggyTargetRect, parryWidgetGeom, enemyWindup, rangerAimTarget, rangerSnipeRing, rogueGroggySpots, warriorChargeCircle, type CombatBanner, type CombatFeedEntry, type DefeatFx, type FxView, type Popup } from './render/combat';
import { drawGoblinShop, hitGoblinShop, openGoblinShop } from './render/goblinShop';
import {
  actionsFor,
  closePopup,
  createInvUi,
  drawInventory,
  hitSortPanel,
  invPointerDown,
  invPointerMove,
  invPointerUp,
  selectedItem,
  spawnRevealFx,
  takeAllCmds,
  updateReveal,
  type InvUi,
} from './render/inventory';
import { combatLayout, dpadDir, exploreLayout, FONT_SCALES, fullscreenButton, inRect, MAP_ZOOMS, UI, VIEW_LIGHTS, VIEW_WIDTHS, type Rect } from './render/layout';
import { finds, knownPlace, nearestTo, nextFrontier, spikeGate, walkable, walkPath, type Place } from './walk';
import { forecastBasic } from './sim/forecast';
import {
  contentRect,
  createMerchUi,
  drawClassTab,
  drawHome,
  drawLobbyChrome,
  drawMerchantTab,
  drawOptions,
  hitClassTab,
  hitHome,
  hitOptions,
  homeChatInputRect,
  type HomeInfo,
  type OptionsInfo,
  hitLobbyChrome,
  hitMerchant,
  lobbyLayout,
  merchFxPoint,
  selectedRecipe,
  selectedRow,
  LOBBY_TABS,
  type LobbyTab,
  type MerchUi,
} from './render/lobby';
import { affinityLevel, brokerValuableBonusPct, currentQuest, fetchHave, levelPerk, markRestock, MERCHANT_IDS, MERCHANTS, questDone, questText, rollStock, type MerchantId } from './merchants';
import { drawQuestPopup, drawQuestTracker, hitQuestPopup, hitQuestTracker, type QuestRow } from './render/quests';
import { DIR_VEC } from './sim/shapes';
import { drawFullscreenButton, drawMap, mapTileAt, mapView, type MapLook } from './render/overlays';
import { chatInputRect } from './render/social';
import { setSfxVolume, sfx, VOLUMES, wakeSfx } from './render/sfx';
import { TILE_CRACK } from './sim/constants';
import { frontTarget } from './sim/devices';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_OIL, G_PILLAR, G_PIT, G_SPIKE, G_STAIRS, groundAt } from './sim/ground';
import { CONTRACT_IDS, CONTRACTS, contractGold, MUTATOR_IDS, MUTATORS, newRun, type ContractId, type MutatorId } from './sim/run';
import { hasLineOfSight, isVisible } from './sim/vision';
import { cancelPattern, drawPattern, type GuardForm, type PatDir, patternActive, patternDown, patternKind, patternInput, patternMove, patternPress, patternRelease, patternUp, startFinish, startGuard, tickPattern } from './render/fpsPattern';
import { armOf } from './render/impact';
import { finishTarget, fpsBanner, fpsBusy, fpsFinishBeat, fpsGuardBeat, fpsMonsterAt, fpsCueAt, fpsTileAt, radarRect, setAimView, setForecast, setFpsSoft, setFpsView, relDir } from './render/fps';
import { type Aim, aimBasic, aimSkill } from './sim/shapes';
import { hitMonsterInfo, selectedMonster, selectMonster, setTravelPath, drawTurnTraining, hitTurnButton, hitTurnTraining, newTurnTraining, noteTurn, TURN_TUT, type TurnTraining } from './render/turnMap';
import { inDanger, turnSkillId } from './sim/turn';
import { drawFxSprites, hasFx, preloadFxSprites, spawnFx, type FxName } from './render/fxSprites';
import { drawSlash, slashClear, slashEnd, slashMove, slashStart, spawnBarbarianCrush, spawnHitImpact, spawnMageSpell, spawnRangerSnipe, spawnRogueStab, spawnSlashCutFx, spawnSpellVfx, spawnWarriorStrike, triggerHitZoom, triggerScreenShake, type SlashStyle } from './render/slash';
import { createRangedDodge, dashToSwapSafe, evaluateRangedStep, finishRangedDodgeTap, isRangedDefense, moveRangedDodgeTo, rangedArenaRect, stepRangedDodge, stepRangedDodgeKey, type RangedDodgeState } from './render/rangedDefense';
import { completeRangerSwap, createRangerIntercept, evaluateRangerIntercept, gradeRangerComplete, isRangerPatternDefense, rangerInterceptArena, shootRangerTarget, type RangerInterceptState } from './render/rangerDefense';
import { isMeleeAttackAction, meleeAttackDown, meleeAttackMove, meleeAttackUp, resolveMeleeAttackAction, syncMeleeAttackState, type MeleeAttackState } from './render/meleeAttack';
import { completeMeleeSwap, createMeleeDefense, evaluateMeleeDefense, gradeMeleeComplete, isMeleePatternDefense, meleeDefenseArena, meleeLastHitPoint, meleeDefenseDown, meleeDefenseKey, meleeDefenseMove, meleeDefenseUp, type MeleeActionResult, type MeleeDefenseState } from './render/meleeDefense';
import { createTrainingStats, drawClassTutorial, drawLobbyTutorial, drawTrainingHud, hitClassTutorial, hitLobbyTutorial, hitTrainingHud, LOBBY_TUTORIAL_STEPS, TUTORIAL_STEPS, type ClassTutorialState, type LobbyTutorialState, type TrainingStats } from './render/tutorial';
import { activeConstellation, advanceConstellation, mageCircleMode, resolveSpellAction, spellCircleGeom, type ConstellationSpec, type Pt } from './render/spellCircle';
import { preloadMonsterImages } from './render/monsterImages';
import { preloadPortraitImages } from './render/portraitImages';
import { preloadCastleImages } from './render/castleImages';
import { preloadPropImages } from './render/props';
import { preloadInfernoImages } from './render/infernoImages';
import { preloadDungeonImages } from './render/dungeonImages';
import { preloadLobbyBg } from './render/lobbyBg';
import { preloadUiIcons } from './render/uiIcons';
import { preloadSkillIcons } from './render/skillIcons';
import { preloadPerkIcons } from './render/perkIcons';
import { drawSortieModal, hitSortieModal, preloadThemeBanners, type SortieModalInfo } from './render/sortieModal';
import { defOf } from './sim/monsters';
import { currentWeapon, forceTrainingGroggy, heroActionInfo } from './sim/combat';
import { drawEndOverlay, drawExplore, hitEndLogin, questTrackerTop, setGuestDown, type RunXpView } from './render/render';
import { GAUGE_MAX, MAX_LEVEL, TICK_MS } from './sim/constants';
import { CLASSES, CLASS_IDS, DEBUFF_COLOR, DEBUFF_LABEL, DIFFICULTY_LABEL, GRADE_LABEL, PLAYABLE_CLASSES, SKILLS, skillCoef, THEME_LABEL, type ClassId, type Difficulty, type DungeonTheme, type Grade, type ItemId, type MonsterKind, CLASS_SKILLS, classSkillLevel, SCROLLBOOK_SLOTS, type SkillId, type CheckType, ADV_BASIC_SKILLS, advStyleSkills, ADV_SKILL_SLOTS, ADV_STAT_MAX, advPoints, FAMILY_NAME, skillFamily, WEAPON_FAMILY, isWeaponId } from './sim/data';
import { accessibleContainer, bagCapacity, EQUIP_SLOTS, pushStacked, rangerMissingBow, recomputeHero, SORT_LABEL, sortActive, sortFromString, sortItems, sortStatLabel, sortToString, stashHasRoom, usedCells, type SortSpec } from './sim/inventory';
import { cloneItem, COMMON_MATERIAL_IDS, isConsumable, ITEM_BASES, itemBase, itemName, itemTitle, itemValue, makeItem, MATERIAL_IDS, RARITIES, RARITY_LABEL, rerollItemOptions, rollItemOf, stackCount } from './sim/items';
import { canCraftRecipe, JEWEL_RECIPES, JEWEL_SETS } from './sim/sets';
import { applyLobbyCmd, cleanClassSkills, createGame, createTraining, enterDungeon, grantStarterSupplies, interactTarget, setCamp, setClassSkills, setPerks, step } from './sim/sim';
import type { TurnWind, TurnAction, AdvHero, CampBonus, Check, Rarity, Cmd, CombatFx, Dir, EquipSlot, GameEvent, GameState, HeroAction, InputLogEntry, Item, RunInfo, SwipeDir } from './sim/types';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const maybeCtx = canvas.getContext('2d');
if (maybeCtx === null) throw new Error('Canvas 2D를 사용할 수 없습니다');
const ctx: CanvasRenderingContext2D = maybeCtx;
// 게임 버전 = 패치노트 맨 위 항목. 빌드할 때 vite.config.ts가 넣는다 (패치노트 전문 약 100kB는 소식 창을 열 때 불러온다)
const PATCH_LATEST: PatchNote = __PATCH_LATEST__;
const VERSION = PATCH_LATEST.version;
let patchList: readonly PatchNote[] | null = null;
let patchLoading = false;
function loadPatchNotes(): void {
  if (patchList !== null || patchLoading) return;
  patchLoading = true;
  import('./patchNotes').then(
    (m) => {
      patchList = m.PATCH_NOTES;
    },
    () => {
      patchLoading = false; // 연결이 끊겼으면 다음에 열 때 다시 시도
    },
  );
}

// 전역 오류 보호 (crashGuard.ts): 오류 기록 · 오류 화면일 때 입력 가로채기
installCrashGuard(pointerPos, () => ({ w: cssW, h: cssH }));

// ?seed=123 같은 던전 · ?class=warrior|ranger 직업 지정 · ?latency=40 입력 지연 보정(ms) · ?fast=1 페이즈 시간 1/4
// ?ui=mobile|pc 화면 모드 강제 (기본은 기기에 맞춰 자동)
const params = new URLSearchParams(window.location.search);
const fixedSeed = Number(params.get('seed')) || 0;
const timeScalePct = params.get('fast') === '1' ? 25 : 100;
const forcedUi = params.get('ui');

// ---- 설정 (입력 지연 보정 · 진동 · 창고 정렬 · 귓속말 읽음 · 차단) ------------------------------
const SETTINGS_KEY = 'dungeonturn.settings';
const LATENCY_MIN = -100;
const LATENCY_MAX = 250;

interface Settings {
  latencyMs: number;
  vibrate: boolean;
  /** 화면 흔들림·번쩍임 약하게 */
  soft: boolean;
  /** 이미 본 지형 안내 */
  tips: string[];
  /** 효과음 크기 0~1 */
  sound: number;
  /** 창고 정렬 (sortToString 형식) */
  stashSort: string;
  /** 귓속말을 마지막으로 읽은 시각 */
  dmSeen: number;
  /** 차단한 사람 (채팅·귓속말을 숨긴다) */
  blocked: string[];
  /** 마지막으로 패치노트를 본 버전 ('' = 처음 켬) */
  seenVersion: string;
  /** 마지막으로 본 공지 시각 */
  seenNoticeAt: number;
  /** 로비 홈 채팅 채널 */
  homeChat: 'all' | 'party';
  /** 고른 던전 난이도 */
  difficulty: Difficulty;
  /** 고른 던전 테마 */
  dungeonTheme: DungeonTheme;
  /** 설명 카드를 본 판정 종류 */
  seenChecks: string[];
  /** 첫 전투 상세 튜토리얼을 본 직업 목록 (QA 2) */
  seenClassTutorials: string[];
  /** 글자 크기 배율 (옵션) */
  fontScale: number;
  /** 관전 화면 확대 배율 */
  mapZoom: number;
  /** 1인칭: 보는 폭 · 밝기 · 싸울 때 적 쪽으로 저절로 돌기 (v6.8) */
  view: number;
  light: number;
  follow: boolean;
  /** 최초 시작 온보딩(훈련장 → 로비 가이드) 완료 여부 */
  onboardingDone: boolean;
}

function loadSettings(): Settings {
  const out: Settings = { latencyMs: 0, vibrate: true, soft: false, tips: [], sound: 0.7, stashSort: '', dmSeen: 0, blocked: [], seenVersion: '', seenNoticeAt: 0, homeChat: 'all', difficulty: 'normal', dungeonTheme: 'dungeon', seenChecks: [], seenClassTutorials: [], fontScale: 1, mapZoom: 1.5, view: 0.9, light: 1, follow: true, onboardingDone: false };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw !== null) {
      const v = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
      const lat = Number(v.latencyMs);
      if (Number.isFinite(lat)) out.latencyMs = Math.max(LATENCY_MIN, Math.min(LATENCY_MAX, lat));
      if (typeof v.vibrate === 'boolean') out.vibrate = v.vibrate;
      if (typeof v.soft === 'boolean') out.soft = v.soft;
      if (Array.isArray(v.tips)) out.tips = v.tips.filter((x: unknown): x is string => typeof x === 'string');
      if (typeof v.sound === 'number' && v.sound >= 0 && v.sound <= 1) out.sound = v.sound;
      out.stashSort = sortToString(sortFromString(v.stashSort));
      if (typeof v.dmSeen === 'number' && Number.isFinite(v.dmSeen)) out.dmSeen = v.dmSeen;
      if (Array.isArray(v.seenChecks)) out.seenChecks = v.seenChecks.filter((x): x is string => typeof x === 'string').slice(0, 10);
      if (Array.isArray(v.seenClassTutorials)) out.seenClassTutorials = v.seenClassTutorials.filter((x): x is string => typeof x === 'string').slice(0, 10);
      if (Array.isArray(v.blocked)) out.blocked = v.blocked.filter((x): x is string => typeof x === 'string').slice(0, 200);
      if (typeof v.seenVersion === 'string') out.seenVersion = v.seenVersion;
      if (typeof v.seenNoticeAt === 'number' && Number.isFinite(v.seenNoticeAt)) out.seenNoticeAt = v.seenNoticeAt;
      if (v.homeChat === 'party') out.homeChat = 'party';
      if (v.difficulty === 'nightmare') out.difficulty = 'nightmare';
      if (v.dungeonTheme === 'castle' || v.dungeonTheme === 'inferno') out.dungeonTheme = v.dungeonTheme;
      if (FONT_SCALES.some((f) => f.v === v.fontScale)) out.fontScale = Number(v.fontScale);
      if (MAP_ZOOMS.some((z) => z.v === v.mapZoom)) out.mapZoom = Number(v.mapZoom);
      if (VIEW_WIDTHS.some((z) => z.v === v.view)) out.view = Number(v.view);
      if (VIEW_LIGHTS.some((z) => z.v === v.light)) out.light = Number(v.light);
      if (typeof v.follow === 'boolean') out.follow = v.follow;
      if (typeof v.onboardingDone === 'boolean') out.onboardingDone = v.onboardingDone;
    }
  } catch {
    // 못 읽으면 기본값
  }
  const fromUrl = params.get('latency');
  if (fromUrl !== null && Number.isFinite(Number(fromUrl))) out.latencyMs = Number(fromUrl);
  return out;
}

const settings = loadSettings();
UI.fontScale = settings.fontScale;
UI.mapZoom = settings.mapZoom;
feedback.vibrate = settings.vibrate;
setFpsSoft(settings.soft);
setFpsView(settings.view, settings.light);
setSfxVolume(settings.sound);
// 던전에서는 행동마다 따로 소리가 나므로 누르는 소리는 로비·창에서만 낸다
feedback.onHaptic = (k) => {
  if (state?.turn === undefined || state.phase !== 'explore') sfx(k === 'ok' ? 'item' : k === 'err' ? 'err' : 'tap');
};
window.addEventListener('pointerdown', wakeSfx, true);
window.addEventListener('keydown', wakeSfx, true);
let blocked = new Set(settings.blocked);

function saveSettings(): void {
  settings.blocked = [...blocked];
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // 저장 실패는 무시
  }
}

function setLatency(v: number): void {
  latencyMs = Math.max(LATENCY_MIN, Math.min(LATENCY_MAX, Math.round(v)));
  settings.latencyMs = latencyMs;
  saveSettings();
}

/** 스킬체크 판정에서 빼 주는 입력 지연 (로비 직업 탭에서 조절) */
let latencyMs = settings.latencyMs;

const isFreshStart = !hasSavedProfile();
let profile: Profile = loadProfile();
/** 골드 공방 상태 (보험·축복·암시장 상자) — createLobbyState가 참조하므로 먼저 초기화한다 */
let goldSinks = loadGoldSinks();
const workshopUi = createWorkshopUi();
/** 로그인 계정 상태 — createLobbyState의 게스트 창고 상한 계산이 참조하므로 먼저 초기화한다 */
let account: Account | null = null;
/** 기기 저장 실패를 이미 알렸는지 (한 번만 알린다) */
let saveFailWarned = false;
// 기기 저장 실패(사생활 보호 모드·저장 공간 부족 등)는 조용히 넘기지 않고 한 번 알린다
setSaveFailHook(() => {
  if (saveFailWarned) return;
  saveFailWarned = true;
  // 시작 도중일 수 있어 화면 준비가 끝난 뒤 띄운다
  setTimeout(() => {
    const lines =
      account !== null
        ? ['이 기기의 저장 공간에 기록을 쓰지 못했다.', 'Google 계정에는 계속 저장되므로 진행은 안전하다.', '다만 인터넷이 끊긴 사이의 진행은 이 기기에 남지 않는다.']
        : ['이 기기의 저장 공간에 기록을 쓰지 못했다. 이대로 창을 닫으면 진행이 사라진다.', '사생활 보호(시크릿) 모드를 끄거나 기기 저장 공간을 비워 주세요.', 'Google로 로그인하면 계정에 저장된다.'];
    if (isAsking()) toast(`기기에 저장하지 못했다 · ${lines[1]}`, 'err');
    else void showNotice('기기에 저장하지 못했다', lines, '확인');
  }, 0);
});
// [ADMIN_HOOK]
const adminUi = createAdminUi();
const adminFlags = emptyAdminFlags();
/** 지금 판의 던전 시드 (createLobbyState가 정한다) */
let seed = 0;
/** 로비에서는 phase === 'lobby'인 상태를 쓴다 (창고·장비 정리용) */
/** 로비에서 고른 모험가 칸 (null이면 직업 캐릭터) */
let advSel: number | null = profile.lastAdv ?? null;
let state: GameState = createLobbyState(profile.lastClass);
let lobbyTab: LobbyTab = 'home';
/** 직업 탭: 아래 보기(퍽·스킬)와 눌러 본 스탯 */
let classView: 'perk' | 'skill' = 'perk';
let statSel: StatKey | null = null;
/** 로비 홈 장착 스킬·퍽 아이콘 클릭 시 상세 툴팁 고정 선택 */
let homeLoadoutSel: { kind: 'skill'; id: SkillId } | { kind: 'perk'; id: string } | null = null;
/** 은신처 탭 보기: 0 기본 시설(4) · 1 확장 시설(5) */
let hideoutTab: HideoutTab = 0;
let hideoutTrainPage = 0;
const forgeUi: ForgeUiState = { mode: 'enhance', selId: null, page: 0, infusionSel: 'goblinGear', craftBaseId: FORGE_CRAFT_RECIPES[0].baseId, craftPage: 0 };
let alchemySel: VoidPouchId = VOID_POUCH_IDS[0];
/** 탭을 바꾼 시각 (내용이 어둠에서 떠오르는 연출) */
let tabChangedAt = -9999;
let finalized = false;
// 서버 검증에 쓸 입력 로그 (지금은 쌓기만 한다)
let inputLog: InputLogEntry[] = [];
const pending: Exclude<Cmd, null>[] = [];
let popups: Popup[] = [];
/** 전투 연출 (피해 숫자·번쩍임·기술 이름) */
let combatFx: FxView[] = [];
/** 미니 전투 행동 피드 (C안 · 왼쪽 3~4줄) */
let combatFeed: CombatFeedEntry[] = [];
let nextFeedId = 1;
/** 중앙 레인 위 "방금 결과" 1.2초 배너 (D안) */
let combatBanner: CombatBanner | null = null;
/** 몬스터·보스 처치 직후 쓰러짐·붕괴 비차단 시각 연출 */
let defeatFx: DefeatFx | null = null;
let lastLeaderSnap: { kind: MonsterKind; name: string; color: string; boss: boolean } | null = null;
/** 타격 정지(히트스톱 70ms · D안 · 리듬 판정 시계에는 영향 없음) */
let hitstopUntil = 0;
let hitstopFrozenMs = 0;
let lastHeroHitAt = 0;
/** 방금 누른 행동 버튼 */
let pressedAction: { index: number; at: number } | null = null;
/** 얼굴 표정용: 마지막으로 체력이 줄었을/늘었을 때 */
let hurtAt = -99999;
let healAt = -99999;
let lastHp = -1;
let mapOpen = false;
let invOpen = false;
/** 의뢰 빠른 보기: 탐험 중 펼침 · 로비 창 [2026-12-13 QA] */
let questTrackOpen = false;
let questPopupOpen = false;
/** 초상화 창 (v6.5) */
let faceUi = createFaceUi();
/** 출정 테마·난이도 선택 별도 창 */
let sortieModal: { open: boolean; soloOverride: boolean } = { open: false, soloOverride: false };

function effectiveCampOf(p: Profile): CampBonus {
  return applyBlessingToCamp(campBonusOf(p.hideout, p.trainXp), goldSinks.activeBlessing);
}

/** 현재 로그인 상태에 따른 유효 창고 최대 칸 수 (게스트 30칸 · 로그인 시 100~150칸) */
function currentStashMax(): number {
  return effectiveStashMax(profile.hideout, account !== null);
}

/** 게스트가 잠긴 기능을 눌렀을 때 Google 로그인 유도 확인 창을 띄운다 */
function promptGuestLogin(reason: string): void {
  if (account !== null) return;
  haptic('tap');
  void askConfirm({
    title: 'Google 로그인으로 해금',
    lines: [reason, ...GUEST_BENEFITS_LINES],
    ok: 'Google 로그인',
    cancel: '나중에',
  }).then((go) => {
    if (go && account === null) void runOnline((a) => a.signIn());
  });
}

function workshopInfo(now: number): WorkshopInfo {
  return {
    gold: profile.gold,
    classId: state.hero.classId,
    insureKey: insureKey(),
    charName: charName(),
    equipment: state.equipment,
    stash: accessibleContainer(state)?.items ?? profile.stash,
    stashFree: stashFree(),
    sinks: goldSinks,
    now,
    epochMs: Date.now(),
    signedIn: account !== null,
  };
}

function closeGoldWorkshop(): void {
  workshopUi.open = false;
  workshopUi.reveal = null;
}

function doReroll(entry: RerollEntry): void {
  if (account === null) return promptGuestLogin('장비 옵션 재감정은 Google 로그인 후 이용할 수 있습니다.');
  const stash = accessibleContainer(state);
  const it =
    entry.source === 'equip' && entry.slot !== undefined
      ? state.equipment[entry.slot]
      : stash?.items.find((x) => x.id === entry.item.id) ?? (entry.stashIndex !== undefined ? stash?.items[entry.stashIndex] : null);
  if (it === null || it === undefined || !canRerollItem(it)) return;
  const cost = nextRerollCost(it);
  if (cost === null) {
    toast(`이미 최대 ${REROLL_MAX}회까지 재감정을 마쳤다`, 'err');
    haptic('err');
    return;
  }
  if (profile.gold < cost) {
    toast(`골드가 부족하다 (${cost.toLocaleString('ko-KR')}G 필요)`, 'err');
    haptic('err');
    return;
  }
  const prevFp = itemFingerprint(it);
  const lctx = { lootRng: Math.max(1, Math.floor(Math.random() * 0x7ffffff0)), nextItemId: state.nextItemId, phaseIdx: 3 };
  it.options = rerollItemOptions(lctx, it);
  it.rerollCount = rerollCountOf(it) + 1;
  profile = { ...profile, gold: profile.gold - cost };
  if (entry.source === 'equip' && entry.slot !== undefined) {
    goldSinks = refreshInsuredAfterReroll(goldSinks, insureKey(), entry.slot, it, prevFp);
    saveGoldSinks(goldSinks);
    recomputeHero(state);
  }
  workshopUi.selId = it.id;
  saveLobby();
  haptic('ok');
  toast(`${itemTitle(it)} 옵션 재감정 완료! (${it.rerollCount}/${REROLL_MAX}회 · -${cost.toLocaleString('ko-KR')}G)`, 'gold');
}

function doBuyBlessing(id: BlessingId): void {
  if (account === null) return promptGuestLogin('출정 1판 축복·연마는 Google 로그인 후 이용할 수 있습니다.');
  if (goldSinks.activeBlessing !== null) {
    toast(`이미 「${BLESSINGS[goldSinks.activeBlessing].name}」 축복이 대기 중이다`, 'info');
    return;
  }
  if (goldSinks.blessingCooldown > 0) {
    toast(`축복 재충전 대기 중 · 일반 던전 ${goldSinks.blessingCooldown}판 후 다시 받을 수 있다`, 'err');
    haptic('err');
    return;
  }
  const def = BLESSINGS[id];
  if (profile.gold < def.cost) {
    toast(`축복 비용 ${def.cost}G가 부족하다`, 'err');
    haptic('err');
    return;
  }
  goldSinks = { ...goldSinks, activeBlessing: id };
  saveGoldSinks(goldSinks);
  profile = { ...profile, gold: profile.gold - def.cost };
  setCamp(state, effectiveCampOf(profile));
  saveProfile(profile);
  haptic('ok');
  toast(`「${def.name}」 축복 적용! 다음 던전 1판 동안 발동된다 (-${def.cost}G)`, 'gold');
}

function doInsureSlot(slot: EquipSlot): void {
  if (account === null) return promptGuestLogin('출정 장비 보험은 Google 로그인 후 이용할 수 있습니다.');
  if (needAdventurer()) return;
  const it = state.equipment[slot];
  const cls = insureKey();
  if (!isInsurableSlot(slot, it)) {
    toast('장착된 무기·방어구·장신구만 보험에 가입할 수 있다', 'info');
    return;
  }
  if (isSlotInsured(goldSinks, cls, slot, it)) {
    toast(`${itemTitle(it)}은(는) 이미 이번 출정 보험에 가입돼 있다`, 'info');
    return;
  }
  const cost = insuranceCostOf(it);
  if (profile.gold < cost) {
    toast(`보험료 ${cost}G가 부족하다`, 'err');
    haptic('err');
    return;
  }
  const copy = cloneItem({ lootRng: 0, nextItemId: state.nextItemId++, phaseIdx: 0 }, it);
  goldSinks = {
    ...goldSinks,
    insuredByClass: {
      ...goldSinks.insuredByClass,
      [cls]: { ...(goldSinks.insuredByClass[cls] ?? {}), [slot]: { fp: itemFingerprint(it), item: copy } },
    },
  };
  saveGoldSinks(goldSinks);
  profile = { ...profile, gold: profile.gold - cost };
  saveProfile(profile);
  haptic('ok');
  toast(`${itemTitle(it)} 보험 가입 (-${cost}G · 사망 시 ${INSURANCE_RECOVERY_PCT}% 확률 창고 귀환)`, 'ok');
}

function doInsureAll(): void {
  if (account === null) return promptGuestLogin('출정 장비 보험은 Google 로그인 후 이용할 수 있습니다.');
  if (needAdventurer()) return;
  const cls = insureKey();
  const targets: { slot: EquipSlot; item: Item; cost: number }[] = [];
  for (const sl of EQUIP_SLOTS) {
    const it = state.equipment[sl];
    if (isInsurableSlot(sl, it) && !isSlotInsured(goldSinks, cls, sl, it)) {
      targets.push({ slot: sl, item: it, cost: insuranceCostOf(it) });
    }
  }
  if (targets.length === 0) return;
  const total = targets.reduce((a, t) => a + t.cost, 0);
  if (profile.gold < total) {
    toast(`일괄 보험료 ${total.toLocaleString('ko-KR')}G가 부족하다`, 'err');
    haptic('err');
    return;
  }
  const nextSlots = { ...(goldSinks.insuredByClass[cls] ?? {}) };
  for (const t of targets) {
    const copy = cloneItem({ lootRng: 0, nextItemId: state.nextItemId++, phaseIdx: 0 }, t.item);
    nextSlots[t.slot] = { fp: itemFingerprint(t.item), item: copy };
  }
  goldSinks = { ...goldSinks, insuredByClass: { ...goldSinks.insuredByClass, [cls]: nextSlots } };
  saveGoldSinks(goldSinks);
  profile = { ...profile, gold: profile.gold - total };
  saveProfile(profile);
  haptic('ok');
  toast(`장비 ${targets.length}부위 일괄 보험 가입 (-${total.toLocaleString('ko-KR')}G · 사망 시 각 ${INSURANCE_RECOVERY_PCT}% 회수)`, 'gold');
}

function doOpenCrate(tier: CrateTier): void {
  const def = CRATES[tier];
  if (account === null && !guestAllowsCrateTier(tier)) {
    return promptGuestLogin(`「${def.name}」는 Google 로그인 후 개봉할 수 있습니다 (일반 보급 상자는 게스트 체험 가능).`);
  }
  const nextEntry = consumeCrateStock(goldSinks.crates[tier], Date.now());
  if (nextEntry === null) {
    toast(`${def.name} 재고가 없다 · 10분마다 1개 자동 입고된다`, 'err');
    haptic('err');
    return;
  }
  if (profile.gold < def.cost) {
    toast(`골드가 부족하다 (${def.cost.toLocaleString('ko-KR')}G 필요)`, 'err');
    haptic('err');
    return;
  }
  if (stashFree() <= 0) {
    stashFullToast();
    return;
  }
  const added = addToStash((c) => {
    const rolled = rollCrateItem(tier, c.nextItemId);
    c.nextItemId = rolled.nextItemId;
    return rolled.item;
  });
  if (added === null) return;
  goldSinks = { ...goldSinks, crates: { ...goldSinks.crates, [tier]: nextEntry } };
  saveGoldSinks(goldSinks);
  profile = { ...profile, gold: profile.gold - def.cost };
  saveLobby();
  haptic('ok');
  workshopUi.reveal = {
    tier,
    item: added,
    stages: buildRevealStages(added.rarity),
    startedAt: performance.now(),
    skipped: false,
  };
}

function handleServiceHit(hit: WorkshopHit): void {
  switch (hit.kind) {
    case 'close':
      closeGoldWorkshop();
      return;
    case 'tab':
      workshopUi.tab = hit.tab;
      workshopUi.selId = null;
      workshopUi.page = 0;
      return;
    case 'rerollSel':
      workshopUi.selId = hit.itemId;
      return;
    case 'rerollPage':
      workshopUi.page = hit.page;
      return;
    case 'rerollDo':
      doReroll(hit.entry);
      return;
    case 'insureSlot':
      doInsureSlot(hit.slot);
      return;
    case 'insureAll':
      doInsureAll();
      return;
    case 'bless':
      doBuyBlessing(hit.id);
      return;
    case 'crate':
      doOpenCrate(hit.tier);
      return;
    case 'login':
      closeGoldWorkshop();
      if (account === null) void runOnline((a) => a.signIn());
      return;
    case 'revealClick': {
      const rv = workshopUi.reveal;
      if (rv === null) return;
      if (!isRevealDone(rv, performance.now())) rv.skipped = true;
      else workshopUi.reveal = null;
      return;
    }
    case 'noop':
      return;
  }
}
let inv: InvUi = createInvUi();
let merch: MerchUi = createMerchUi();
/** 지금 판정 중인 대응 창 */
let judge: { id: number; startTick: number; beats: Grade[]; sent: boolean } | null = null;
/** 그로기 피니시 연타·드래그 간격 제어 (ms) */
let lastGroggyHitAt = 0;
/** 전사 그로기 '승리의 일격' 차징 상태 (pointerId -1: SPACE 홀드 · 포인터는 원 밖 이탈 시 발동) */
let warriorCharge: { pointerId: number; startedAt: number; cx: number; cy: number; r: number; exitR: number; x: number; y: number } | null = null;
const WARRIOR_CHARGE_MS = 1000;
/** 도적 그로기 약점 찌르기 · 레인저 조준 사격 마지막 타격 좌표 (이펙트 위치용) */
let lastRogueHitPos: { x: number; y: number } | null = null;
let lastRangerAimPos: { x: number; y: number } | null = null;
/** v2.0 활: 과녁을 누르고 아래로 당겼다가 놓는 중 */
/** 적 공격 예고 진동을 이번 예고에 이미 울렸는지 */
let windupBuzzed = false;
let rangerPull: { id: number; at: number; x0: number; y0: number; x: number; y: number } | null = null;
/** 마법사 별자리 노드 결속 시전 상태 (한 붓 잇기 · 버튼 전환 · 재클릭 즉시) */
let spellSelectedAction: HeroAction | null = null;
let spellDraw: { pointerId: number; startedAt: number; litCount: number; spec: ConstellationSpec; pts: Pt[] } | null = null;
let spellFeedback: { text: string; color: string; until: number } | null = null;
/** 전투 마우스 휠 거리 조절 쓰로틀(ms) */
let lastWheelMoveAt = 0;
/** 중앙 원 → 목표 원 슬링 패링 드래그 상태 (inSocket: 조기 투입 후 타이밍 해제 대기) */
let parryDrag: { pointerId: number; checkId: number; x: number; y: number; inSocket: boolean } | null = null;
/** 연속 공격(multi) 진자 왕복 흘려내기 상태 */
let pendulum: { pointerId: number; checkId: number; beatIdx: number; pivotX: number; minX: number; maxX: number; offsetX: number } | null = null;
/** 원거리 무기 전용 위험 구역 회피 상태 (마법사 고속 회피) */
let rangedDodge: RangedDodgeState | null = null;
/** 레인저 전용 순수 패턴 수행 요격 상태 (리듬게임 삭제) */
let rangerIntercept: RangerInterceptState | null = null;
/** 근거리 3직업 전용 공격 기믹 상태 (전사 검기 링 · 바바리안 차지 스위트스팟 · 도적 급소 2탭) */
let meleeAttackAction: HeroAction | null = null;
let meleeAttack: MeleeAttackState | null = null;
/** 근거리 3직업 전용 수행형 방어 상태 (전사 방패 박스 · 바바리안 가로베기 · 도적 그림자 스텝) */
let meleeDefense: MeleeDefenseState | null = null;

/** 전투 UI·판정·드래그·잔상 상태를 한곳에서 초기화한다 */
function resetCombatUiState(clearPopups = true): void {
  if (clearPopups) popups = [];
  rangerPull = null;
  combatFx = [];
  combatFeed = [];
  combatBanner = null;
  defeatFx = null;
  hitstopUntil = 0;
  hitstopFrozenMs = 0;
  lastHeroHitAt = 0;
  lastGroggyHitAt = 0;
  warriorCharge = null;
  lastRogueHitPos = null;
  lastRangerAimPos = null;
  spellSelectedAction = null;
  spellDraw = null;
  spellFeedback = null;
  parryDrag = null;
  pendulum = null;
  rangedDodge = null;
  rangerIntercept = null;
  meleeAttackAction = null;
  meleeAttack = null;
  meleeDefense = null;
  pressedAction = null;
  swipe = null;
  judge = null;
  lastCheckId = -1;
  checkCard = null;
  classTutorial = null;
  slashClear();
}

function slashStyleOf(classId: ClassId): SlashStyle {
  return classId === 'ranger' ? 'ranger' : classId === 'mage' ? 'mage' : 'melee';
}
/** 로그인 후 닉네임 미설정 안내를 한 번만 띄우기 위한 플래그 */
let nickPromptedUid = '';

// 소셜 (친구·채팅·파티)
let socialUi: SocialUi = createSocialUi();
let social: SocialState = { friends: [], all: [], dms: [], party: null, partyChat: [], invites: [], onlineCount: null };
/** 로그인한 시각 (처음 몇 초는 지난 알림을 띄우지 않는다) */
let socialSince = 0;
/** 파티가 없을 때 친구 초대를 누르면: 파티를 만든 뒤 이 친구를 초대한다 */
let pendingInvite: string | null = null;

/** 로비 훈련장(허수아비 연습): 로비 상태를 맡겨 두고 피해 0 · 실시간 딜 체킹 연습 */
interface TrainingCtx {
  lobby: GameState;
  stats: TrainingStats;
  /** 완전 최초 접속 온보딩 훈련장 여부 (완료 시 로비 홈 + 로비 고스트 튜토리얼 자동 연결) */
  onboarding?: boolean;
  /** 투기장 (v7.2) */
  duel?: DuelRun;
}
let trainingCtx: TrainingCtx | null = null;
/** 직업별 첫 전투 상세 튜토리얼(4단계) 상태 */
let classTutorial: ClassTutorialState | null = null;
/** 로비 상세 고스트 튜토리얼(6단계) 상태 */
let lobbyTutorial: LobbyTutorialState | null = null;
/** 방금 끝난 판의 경험치 (결과 화면) */
let runXp: RunXpView | null = null;

// ---- 로비 ------------------------------------------------------------------

function createLobbyState(classId: ClassId): GameState {
  seed = fixedSeed || Date.now() >>> 0;
  // v1.0: 캐릭터는 모험가뿐. 고른 칸이 비었으면 첫 모험가로, 하나도 없으면 빈 자리(만들기 전) 영웅
  const selA = advSel !== null ? adventurerAt(profile, advSel) : null;
  if (selA === null || selA.dispatch !== undefined) {
    const first = adventurersOf(profile).findIndex((a) => a !== null && a.dispatch === undefined);
    advSel = first >= 0 ? first : null;
  }
  const adv = advSel !== null ? adventurerAt(profile, advSel) : null;
  const st = createGame({
    seed,
    classId,
    timeScalePct,
    lobby: true,
    loadout: adv !== null ? adv.loadout : (profile.loadouts[classId] ?? null),
    pocket: profile.pocket,
    stash: profile.stash,
    perks: adv !== null ? adv.perks : classPerks(profile, classId),
    classSkills: adv !== null ? [] : classSkillsOf(profile, classId),
    camp: effectiveCampOf(profile),
    mapTable: profile.hideout.mapTable,
    adventurer: adv !== null && advSel !== null ? advHeroOf(adv, advSel) : undefined,
  });
  st.stashMax = currentStashMax();
  if (account === null) st.dungeonTheme = 'dungeon';
  return st;
}

function isLobby(): boolean {
  return state.phase === 'lobby';
}

/** 로비 상태를 새로 만든다 (직업을 바꿀 때, 판이 끝나고 돌아올 때) */
function openLobby(classId: ClassId, tab: LobbyTab): void {
  state = createLobbyState(classId);
  lobbyTab = tab;
  homeLoadoutSel = null;
  inputLog = [];
  pending.length = 0;
  resetCombatUiState();
  held.length = 0;
  pointer = null;
  pad = null;
  primaryId = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  closeGoldWorkshop();
  sortieModal = { open: false, soloOverride: false };
  inv = createInvUi();
  inv.sort = sortFromString(settings.stashSort);
  merch = { ...createMerchUi(), merchant: merch.merchant };
  forgeUi.selId = null;
  forgeUi.page = 0;
  restockIfNeeded();
  finalized = false;
  tellFace();
  // 창고 물건은 이미 아는 것이라 바로 보인다
  const stash = accessibleContainer(state);
  if (stash !== undefined) for (const it of stash.items) inv.revealed.add(it.id);
  saveLobby();
}

/** 로비에서 바꾼 것은 바로 저장한다 */
function saveLobby(): void {
  if (!isLobby()) return;
  // 정렬 기준을 골라 두었으면 창고가 바뀔 때마다 그 기준으로 다시 정렬한다
  const stash = accessibleContainer(state);
  if (stash !== undefined && sortActive(inv.sort)) stash.items = sortItems(stash.items, inv.sort);
  profile = lobbySnapshot(profile, state);
  saveProfile(profile);
}

/** 퍽 끼우기·빼기 (열린 퍽만, 칸이 남아 있을 때) */
function togglePerk(id: string): void {
  const cls = state.hero.classId;
  const def = perkDef(id);
  if (def === undefined || def.classId !== cls) return;
  const lv = classLevel(profile, cls);
  const cur = classPerks(profile, cls);
  let next: string[];
  if (cur.includes(id)) {
    next = cur.filter((x) => x !== id);
    toast(`퍽을 뺐다: ${def.name}`, 'info');
  } else if (def.level > lv) {
    toast(`${def.name} (Lv ${def.level}에 열림, 지금 Lv ${lv}): ${def.desc}`, 'err');
    return;
  } else if (cur.length >= perkSlots(lv)) {
    toast('퍽 칸이 가득 찼다 · 낀 퍽을 눌러 빼고 다시 끼우세요', 'err');
    return;
  } else {
    next = [...cur, id];
    toast(`퍽 장착: ${def.name} · ${def.desc}`, 'ok');
  }
  profile = withPerks(profile, cls, next);
  setPerks(state, classPerks(profile, cls));
  saveLobby();
}

/** 직업 스킬 들고 가기·빼기 (열린 스킬만, 최대 2개 · 마법사는 스크롤북 칸 수만큼) */
function toggleSkill(id: SkillId): void {
  const cls = state.hero.classId;
  const pool = CLASS_SKILLS[cls];
  const i = pool.indexOf(id);
  if (i < 0) return;
  const lv = classLevel(profile, cls);
  const need = classSkillLevel(cls, i);
  const sk = SKILLS[id];
  const cur = classSkillsOf(profile, cls);
  let next: SkillId[];
  const mage = cls === 'mage';
  if (cur.includes(id)) {
    if (cur.length <= 1) return void toast(mage ? '스크롤북에는 적어도 주문 1개가 있어야 한다' : '직업 스킬은 적어도 1개를 들고 가야 한다', 'err');
    next = cur.filter((x) => x !== id);
    toast(mage ? `스크롤북에서 뺐다: ${sk.name}` : `스킬을 뺐다: ${sk.name}`, 'info');
  } else if (need > lv) {
    return void toast(`${sk.name} (Lv ${need}에 열림, 지금 Lv ${lv}): ${skillCoef(id)} · ${sk.desc ?? ''}`, 'err');
  } else if (mage) {
    if (cur.length >= SCROLLBOOK_SLOTS) return void toast(`스크롤북이 가득 찼다 (${SCROLLBOOK_SLOTS}칸) · 등록한 주문을 눌러 먼저 빼세요`, 'err');
    next = [...cur, id];
    toast(`스크롤북 ${next.length}번에 등록: ${sk.name} · 쿨 ${(sk.cd / 10).toFixed(0)}턴`, 'ok');
  } else if (cur.length >= 2) {
    // 둘 다 차 있으면 두 번째 칸을 바꾼다
    next = [cur[0], id];
    toast(`스킬 2 교체: ${SKILLS[cur[1]].name} → ${sk.name}`, 'ok');
  } else {
    next = [...cur, id];
    toast(`스킬 ${next.length} 장착: ${sk.name} · ${skillCoef(id)}`, 'ok');
  }
  profile = withSkills(profile, cls, next);
  setClassSkills(state, classSkillsOf(profile, cls));
  saveLobby();
}

// ---- 은신처 ----------------------------------------------------------------

/** 로비 보유 아이템 전체 (창고 + 가방에 꺼내 둔 물건 포함) */
function lobbyInventoryItems(): Item[] {
  const stash = accessibleContainer(state)?.items ?? [];
  return isLobby() ? [...stash, ...state.bag.map((e) => e.item)] : stash;
}

/** 로비 창고·가방에서 지정한 baseId 아이템을 count개 소모한다 (창고 우선, 모자라면 가방에서) */
function consumeLobbyItems(baseId: string, count: number, byValue = false): void {
  let left = count;
  const cmp = (a: Item, b: Item): number => (byValue ? itemValue(a) - itemValue(b) : (a.count ?? 1) - (b.count ?? 1));
  const stash = accessibleContainer(state);
  if (stash !== undefined) {
    const piles = stash.items.filter((it) => it.baseId === baseId).sort(cmp);
    for (const it of piles) {
      if (left <= 0) break;
      const c = it.count ?? 1;
      const take = Math.min(c, left);
      left -= take;
      if (take >= c) stash.items = stash.items.filter((x) => x !== it);
      else it.count = c - take;
    }
  }
  if (left > 0 && isLobby()) {
    const bagEntries = state.bag.filter((e) => e.item.baseId === baseId).sort((a, b) => cmp(a.item, b.item));
    for (const e of bagEntries) {
      if (left <= 0) break;
      const c = e.item.count ?? 1;
      const take = Math.min(c, left);
      left -= take;
      if (take >= c) state.bag = state.bag.filter((x) => x !== e);
      else e.item.count = c - take;
    }
  }
}

/** 로비 보유 재료 개수 (창고 + 가방 합산) */
function stashMats(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const it of lobbyInventoryItems()) if (MATERIAL_IDS.includes(it.baseId)) out[it.baseId] = (out[it.baseId] ?? 0) + (it.count ?? 1);
  return out;
}

function hideoutInfo(): HideoutInfo {
  return {
    hideout: profile.hideout,
    gold: profile.gold,
    mats: stashMats(),
    trainXp: profile.trainXp,
    signedIn: account !== null,
    equipment: state.equipment,
    stash: accessibleContainer(state)?.items ?? profile.stash,
    forgeUi,
    alchemySel,
  };
}

function findLobbyGearById(itemId: number): { item: Item; equipSlot: EquipSlot | null } | null {
  for (const sl of EQUIP_SLOTS) {
    if (sl === 'bag' || sl === 'pouch') continue;
    const eq = state.equipment[sl];
    if (eq !== null && eq.id === itemId) return { item: eq, equipSlot: sl };
  }
  const st = accessibleContainer(state)?.items.find((x) => x.id === itemId);
  return st !== undefined ? { item: st, equipSlot: null } : null;
}

function doForgeEnhance(itemId: number): void {
  const found = findLobbyGearById(itemId);
  if (found === null) return;
  const it = found.item;
  const base = itemBase(it);
  const fcat = forgeCategoryOfSlot(base.slot);
  if (fcat === null) return;
  const cur = enhanceLevelOf(it);
  if (cur >= ENHANCE_MAX) return void toast(`이미 최고 +${ENHANCE_MAX} 정련 단계다`, 'info');
  if (account === null && cur + 1 > GUEST_ENHANCE_MAX) {
    return promptGuestLogin(`게스트는 +${GUEST_ENHANCE_MAX} 정련까지 이용할 수 있습니다. Google 로그인 시 +${ENHANCE_MAX} 정련 및 특성 각인이 즉시 해금됩니다.`);
  }
  const step = enhanceStepCost(base.slot, base.material, cur);
  if (step === null) return;
  if (profile.gold < step.gold) {
    toast(`골드가 부족하다 (${step.gold.toLocaleString('ko-KR')}G 필요)`, 'err');
    haptic('err');
    return;
  }
  const mats = stashMats();
  for (const [m, need] of Object.entries(step.mats)) {
    if ((mats[m] ?? 0) < (need ?? 0)) {
      toast(`${ITEM_BASES[m].name} 재료가 부족하다 (${mats[m] ?? 0}/${need})`, 'err');
      haptic('err');
      return;
    }
  }
  const prevFp = itemFingerprint(it);
  for (const [m, need] of Object.entries(step.mats)) consumeLobbyItems(m, need ?? 0);
  profile = { ...profile, gold: profile.gold - step.gold };
  // v1.4: 정련은 늘 성공한다
  forgeUi.selId = it.id;
  it.enhance = step.nextLevel;
  if (found.equipSlot !== null) {
    goldSinks = refreshInsuredAfterReroll(goldSinks, insureKey(), found.equipSlot, it, prevFp);
    saveGoldSinks(goldSinks);
    recomputeHero(state);
  }
  saveLobby();
  haptic('ok');
  toast(`${itemTitle(it)} 정련 성공! (${enhanceEffectText(fcat, step.nextLevel)} · -${step.gold}G)`, 'gold');
}

function doForgeInfuse(itemId: number, infId: InfusionId): void {
  if (account === null) return promptGuestLogin('몬스터 재료 특성 각인은 Google 로그인 후 이용할 수 있습니다.');
  if ((profile.hideout.anvil ?? 0) < 1) {
    toast('은신처 「대장간 모루」 Lv 1 이상이 필요하다', 'err');
    haptic('err');
    return;
  }
  const found = findLobbyGearById(itemId);
  if (found === null) return;
  const it = found.item;
  if (forgeCategoryOfSlot(itemBase(it).slot) === null) return;
  if (enhanceLevelOf(it) < ENHANCE_MAX) {
    toast(`+${ENHANCE_MAX} 정련을 마친 장비에만 각인할 수 있다`, 'err');
    haptic('err');
    return;
  }
  const def = INFUSIONS[infId];
  if (it.infusion === infId) return void toast(`이미 「${def.name}」이 적용돼 있다`, 'info');
  if (profile.gold < def.gold) {
    toast(`골드가 부족하다 (${def.gold}G 필요)`, 'err');
    haptic('err');
    return;
  }
  const have = stashMats()[infId] ?? 0;
  if (have < def.matCount) {
    toast(`${def.materialName} 재료가 부족하다 (${have}/${def.matCount})`, 'err');
    haptic('err');
    return;
  }
  const prevFp = itemFingerprint(it);
  consumeLobbyItems(infId, def.matCount);
  profile = { ...profile, gold: profile.gold - def.gold };
  it.infusion = infId;
  if (found.equipSlot !== null) {
    goldSinks = refreshInsuredAfterReroll(goldSinks, insureKey(), found.equipSlot, it, prevFp);
    saveGoldSinks(goldSinks);
    recomputeHero(state);
  }
  forgeUi.selId = it.id;
  saveLobby();
  haptic('ok');
  toast(`${itemTitle(it)} — 「${def.name}」 각인 완료! (${def.desc})`, 'gold');
}

function doForgeCraft(baseId: string): void {
  const rec = forgeCraftOfBase(baseId);
  if (rec === null) return;
  const anvilLv = profile.hideout.anvil ?? 0;
  if (account === null && rec.anvilReq > GUEST_FACILITY_MAX) {
    return promptGuestLogin(`대장간 모루 Lv ${rec.anvilReq} 이상 보스 테마 제작은 Google 로그인 후 이용할 수 있습니다.`);
  }
  if (anvilLv < rec.anvilReq) {
    toast(`은신처 「대장간 모루」 Lv ${rec.anvilReq} 이상이 필요하다 (현재 Lv ${anvilLv})`, 'err');
    haptic('err');
    return;
  }
  const mats = stashMats();
  if (!canCraftForgeRecipe(rec, profile.gold, mats, anvilLv)) {
    const miss: string[] = [];
    if (profile.gold < rec.gold) miss.push(`골드 ${rec.gold - profile.gold}`);
    for (const [m, need] of Object.entries(rec.mats)) {
      const have = mats[m] ?? 0;
      if (have < (need ?? 0)) miss.push(`${ITEM_BASES[m]?.name ?? m} ${(need ?? 0) - have}`);
    }
    toast(`모자란 것: ${miss.join(' · ')}`, 'err');
    haptic('err');
    return;
  }
  if (stashFree() < 1) return stashFullToast();
  const base = ITEM_BASES[rec.baseId];
  const costLine = `${rec.gold.toLocaleString('ko-KR')}G · ${Object.entries(rec.mats)
    .map(([m, n]) => `${ITEM_BASES[m]?.name ?? m} ${n}`)
    .join(' · ')}`;
  const worn = EQUIP_SLOTS.some((sl) => state.equipment[sl]?.baseId === rec.baseId);
  const owned = worn || lobbyInventoryItems().some((it) => it.baseId === rec.baseId);
  const dupWarn = owned ? [`[주의] 이미 ${worn ? '착용' : '보유'} 중인 테마 장비입니다 (중복 제작 가능)`] : [];
  void askConfirm({
    title: `[${RARITY_LABEL[rec.rarity]}] ${base.name} 제작`,
    lines: [`${rec.bossName} 테마 (${rec.classLabel}) · ◆ ${rec.traitName}: ${rec.traitDesc}`, `비용: ${costLine}`, ...dupWarn],
    ok: '제작하기',
    cancel: '취소',
  }).then((go) => {
    if (!go || !isLobby()) return;
    const nowAnvil = profile.hideout.anvil ?? 0;
    const nowMats = stashMats();
    if (!canCraftForgeRecipe(rec, profile.gold, nowMats, nowAnvil)) {
      toast('재료나 골드가 모자라다', 'err');
      haptic('err');
      return;
    }
    if (accessibleContainer(state) === undefined) return;
    if (stashFree() < 1) return stashFullToast();
    for (const [m, n] of Object.entries(rec.mats)) consumeLobbyItems(m, n ?? 0);
    const item = addToStash((c) => {
      const rngSeed = ((Date.now() ^ Math.imul(c.nextItemId + profile.gold, 2654435761)) >>> 0) || 1;
      const lctx = { ...c, lootRng: rngSeed };
      const built = rollItemOf(lctx, [rec.baseId], rec.rarity);
      c.nextItemId = lctx.nextItemId;
      return built;
    });
    if (item === null) return;
    profile = { ...profile, gold: profile.gold - rec.gold };
    forgeUi.selId = item.id;
    saveLobby();
    haptic('ok');
    toast(`${itemTitle(item)} 제작 완료! 창고에 보관됐다`, 'gold');
  });
}

function doCraftVoidPouch(id: VoidPouchId): void {
  const rec = voidPouchOf(id);
  if (rec === null) return;
  const alchLv = profile.hideout.alchemy ?? 0;
  if (account === null && rec.alchemyReq > GUEST_FACILITY_MAX) {
    return promptGuestLogin(`연금술 작업대 Lv ${rec.alchemyReq} 이상 공허 주머니 제작은 Google 로그인 후 이용할 수 있습니다.`);
  }
  if (alchLv < rec.alchemyReq) {
    toast(`은신처 「연금술 작업대」 Lv ${rec.alchemyReq} 이상이 필요하다 (현재 Lv ${alchLv})`, 'err');
    haptic('err');
    return;
  }
  const mats = stashMats();
  if (!canCraftVoidPouch(rec, profile.gold, mats, alchLv)) {
    const miss: string[] = [];
    if (profile.gold < rec.gold) miss.push(`골드 ${rec.gold - profile.gold}`);
    for (const [m, need] of Object.entries(rec.mats)) {
      const have = mats[m] ?? 0;
      if (have < (need ?? 0)) miss.push(`${ITEM_BASES[m]?.name ?? m} ${(need ?? 0) - have}`);
    }
    toast(`모자란 것: ${miss.join(' · ')}`, 'err');
    haptic('err');
    return;
  }
  if (stashFree() < 1) return stashFullToast();
  const costLine = [
    `${rec.gold.toLocaleString('ko-KR')}골드`,
    ...Object.entries(rec.mats).map(([m, n]) => `${ITEM_BASES[m]?.name ?? m} ${n}`),
  ].join(' · ');
  void askConfirm({
    title: `${rec.name} (${rec.w}×${rec.h}) 제작`,
    lines: [
      `${rec.capLabel}`,
      '던전 사망 시 주머니 소멸 + 봉인 아이템 창고 자동 보존 · 탈출 시 주머니 유지',
      `비용: ${costLine}`,
    ],
    ok: '제작하기',
    cancel: '취소',
  }).then((go) => {
    if (!go || !isLobby()) return;
    const nowLv = profile.hideout.alchemy ?? 0;
    const nowMats = stashMats();
    if (!canCraftVoidPouch(rec, profile.gold, nowMats, nowLv)) {
      toast('재료나 골드가 모자라다', 'err');
      haptic('err');
      return;
    }
    if (accessibleContainer(state) === undefined) return;
    if (stashFree() < 1) return stashFullToast();
    for (const [m, n] of Object.entries(rec.mats)) consumeLobbyItems(m, n ?? 0);
    const item = addToStash((c) => makeItem(c, rec.id, rec.rarity));
    if (item === null) return;
    profile = { ...profile, gold: profile.gold - rec.gold };
    saveLobby();
    haptic('ok');
    toast(`${itemTitle(item)} 제작 완료! 창고에 보관됐다 (던전 출정 전 가방에 챙겨 가세요)`, 'gold');
  });
}

/** 은신처·훈련 보너스를 로비 영웅에 다시 반영 */
function refreshCamp(): void {
  setCamp(state, effectiveCampOf(profile));
  state.mapTable = profile.hideout.mapTable;
  state.stashMax = currentStashMax();
}

function upgradeFacility(id: FacilityId): void {
  const info = hideoutInfo();
  const lv = profile.hideout[id];
  const def = FACILITIES[id];
  if (lv >= FACILITY_MAX) return void toast(`${def.name}은(는) 이미 최고 레벨이다`, 'info');
  if (lv >= effectiveFacilityMax(account !== null)) {
    return promptGuestLogin(`게스트는 은신처 시설 Lv ${GUEST_FACILITY_MAX}까지 이용할 수 있습니다. Google 로그인 시 Lv ${FACILITY_MAX}까지 즉시 해금됩니다.`);
  }
  const cost = def.cost[lv];
  if (!canAfford(info, id)) {
    const miss: string[] = [];
    if (profile.gold < cost.gold) miss.push(`골드 ${cost.gold - profile.gold}`);
    for (const [m, n] of Object.entries(cost.mats)) {
      const have = info.mats[m] ?? 0;
      if (have < (n ?? 0)) miss.push(`${ITEM_BASES[m].name} ${(n ?? 0) - have}`);
    }
    return void toast(`모자란 것: ${miss.join(' · ')} (재료는 던전 상자·몬스터·일일 보상에서)`, 'err');
  }
  void askConfirm({
    title: `${def.name} Lv ${lv + 1}`,
    lines: [def.effect[lv + 1], `비용: ${cost.gold}골드 · ${Object.entries(cost.mats).map(([m, n]) => `${ITEM_BASES[m].name} ${n}`).join(' · ')}`],
    ok: '업그레이드',
    cancel: '취소',
  }).then((go) => {
    if (!go || !isLobby() || !canAfford(hideoutInfo(), id) || profile.hideout[id] !== lv) return;
    const stash = accessibleContainer(state);
    if (stash === undefined) return;
    // 재료를 창고·가방에서 덜어 낸다 (창고 우선, 작은 더미부터)
    for (const [m, n] of Object.entries(cost.mats)) {
      consumeLobbyItems(m, n ?? 0);
    }
    profile = { ...profile, gold: profile.gold - cost.gold, hideout: { ...profile.hideout, [id]: lv + 1 } };
    refreshCamp();
    saveLobby();
    toast(`${def.name} Lv ${lv + 1}: ${def.effect[lv + 1]}`, 'gold');
    haptic('ok');
  });
}

function harvestHerbs(): void {
  const n = herbStored(profile.hideout);
  if (n <= 0) return void toast(profile.hideout.herb > 0 ? '아직 다 자란 물약이 없다 · 판을 마치면 자란다' : '약초밭을 먼저 지으세요', 'info');
  if (addToStash((c) => makeItem(c, 'potion', 'common', n)) === null) return;
  profile = { ...profile, hideout: { ...profile.hideout, herbHalves: profile.hideout.herbHalves - n * 2 } };
  saveLobby();
  toast(`약초밭 수확: 회복 물약 ${n}개 → 창고`, 'ok');
  haptic('ok');
}

function switchClass(classId: ClassId): void {
  if (classId === state.hero.classId && state.hero.adv === undefined) return;
  saveLobby();
  advSel = null;
  openLobby(classId, 'class');
}

// ---- 모험가 (v0.96) ---------------------------------------------------------------

/** 직업 탭 왼쪽 목록 */
let classListMode: 'class' | 'adv' = 'adv';
/** 확정 전 스탯 배분 */
let advDraft: Partial<Stats> | null = null;
/** 해금 목록 쪽 */
let advPage = 0;

/** 지금 로비 모험가 (직업 캐릭터면 null) */
function currentAdv(): AdventurerSave | null {
  const a = state.hero.adv;
  return a === undefined ? null : adventurerAt(profile, a.slot);
}

/** 모험가 저장을 바꾸고 로비 영웅에도 바로 반영한다 */
function updateAdv(next: AdventurerSave): void {
  const a = state.hero.adv;
  if (a === undefined) return;
  profile = withAdventurer(profile, a.slot, next);
  const fixed = adventurerAt(profile, a.slot);
  if (fixed !== null) {
    state.hero.adv = advHeroOf(fixed, a.slot);
    state.hero.perks = [...fixed.perks];
    recomputeHero(state);
    state.hero.hp = state.hero.maxHp;
  }
  saveLobby();
}

// ---- 상인 탭 동료들 (v1.0 2-2) -----------------------------------------------------

let companionSel: CompanionId = 'mage';

/** 파견 중인 모험가인가 */
function isAway(a: AdventurerSave | null): boolean {
  return a !== null && a.dispatch !== undefined;
}

/** 창고 (로비 판) */
function lobbyStash(): Item[] | null {
  return accessibleContainer(state)?.items ?? null;
}

function companionsInfo(now: number): CompanionsInfo {
  const stash = lobbyStash() ?? [];
  const sealed: Record<BookRarity, number> = { uncommon: 0, rare: 0, legendary: 0 };
  let perk = 0;
  let skill = 0;
  let knownPerk = 0;
  let knownSkill = 0;
  const a = currentAdv();
  const usable = a !== null && !isAway(a) ? a : null;
  for (const it of stash) {
    if (it.baseId === SEALED_BOOK) {
      if (it.rarity === 'uncommon' || it.rarity === 'rare' || it.rarity === 'legendary') sealed[it.rarity]++;
      continue;
    }
    const b = bookOf(it);
    if (b === null) continue;
    const known = usable !== null && (b.kind === 'perk' ? usable.perksOpen.includes(b.id) : usable.skillsOpen.includes(b.id as SkillId));
    if (b.kind === 'perk') {
      perk++;
      if (known) knownPerk++;
    } else {
      skill++;
      if (known) knownSkill++;
    }
  }
  const g = usable !== null ? advGrade(usable) : null;
  const epoch = Date.now();
  const slots = adventurersOf(profile).map((x) => {
    if (x === null) return null;
    const d = x.dispatch;
    if (d === undefined) return { name: x.name, state: 'idle' as const, remainMs: 0, diff: 'normal' as const, grade: 'D' as const, sel: x === usable };
    return { name: x.name, state: epoch >= d.until ? ('back' as const) : ('away' as const), remainMs: d.until - epoch, diff: d.diff, grade: d.grade, sel: false };
  });
  return {
    now,
    sel: companionSel,
    gold: profile.gold,
    adv: usable !== null ? { name: usable.name, level: advLevel(usable) } : null,
    sealed,
    decipherFee: DECIPHER_FEE,
    mergeFee: MERGE_FEE,
    exchange: { perk, skill, knownPerk, knownSkill, need: EXCHANGE_COUNT, fee: EXCHANGE_FEE },
    respec: usable !== null ? { cost: respecCost(usable), used: advPointsUsed(usable) } : null,
    dispatch: {
      grade: g?.grade ?? null,
      score: g?.score ?? 0,
      next: g?.next ?? null,
      death: { normal: g !== null ? DISPATCH_DEATH.normal[g.grade] : 0, nightmare: g !== null ? DISPATCH_DEATH.nightmare[g.grade] : 0 },
      minutes: { normal: DISPATCH_MS.normal / 60_000, nightmare: DISPATCH_MS.nightmare / 60_000 },
      nightmareFee: DISPATCH_NIGHTMARE_FEE,
      slots,
    },
  };
}

/** 돌아와서 결과를 기다리는 모험가 수 (동료들 탭 알림) */
function dispatchBackCount(): number {
  const epoch = Date.now();
  return adventurersOf(profile).filter((x) => x !== null && x.dispatch !== undefined && epoch >= x.dispatch.until).length;
}

function respecCost(a: AdventurerSave): number {
  return Math.max(100, advLevel(a) * 100);
}

function spendGold(n: number): boolean {
  if (profile.gold < n) {
    toast(`골드가 부족하다 (${n}골드 필요)`, 'err');
    return false;
  }
  profile = { ...profile, gold: profile.gold - n };
  return true;
}

function newBookItem(kind: 'perk' | 'skill', id: string, rarity: Rarity): Item {
  return { id: state.nextItemId++, baseId: BOOK_BASE[kind], rarity, options: [], unique: null, name: bookTitle(kind, id), book: id };
}

function onCompanionHit(hit: Exclude<CompanionHit, null>): void {
  if (hit.kind === 'npc') {
    companionSel = hit.id;
    return;
  }
  const stash = lobbyStash();
  if (stash === null) return;
  switch (hit.kind) {
    case 'decipher': {
      const it = stash.find((x) => x.baseId === SEALED_BOOK && x.rarity === hit.rarity);
      if (it === undefined) return void toast('그 등급의 봉인된 서적이 창고에 없다', 'info');
      if (!spendGold(DECIPHER_FEE[hit.rarity])) return;
      const t = pickBookOfRarity(hit.rarity, Math.random);
      const book = newBookItem(t.kind, t.id, hit.rarity);
      stash.splice(stash.indexOf(it), 1, book);
      inv.revealed.add(book.id);
      saveLobby();
      haptic('ok');
      return void toast(`해독했다: ${book.name ?? ''} (-${DECIPHER_FEE[hit.rarity]}G)`, 'gold');
    }
    case 'merge': {
      const two = stash.filter((x) => x.baseId === SEALED_BOOK && x.rarity === hit.rarity).slice(0, 2);
      if (two.length < 2) return void toast('같은 등급 봉인된 서적 2권이 필요하다', 'info');
      if (!spendGold(MERGE_FEE[hit.rarity])) return;
      const up: Rarity = hit.rarity === 'uncommon' ? 'rare' : 'legendary';
      const merged: Item = { id: state.nextItemId++, baseId: SEALED_BOOK, rarity: up, options: [], unique: null };
      stash.splice(stash.indexOf(two[0]), 1, merged);
      stash.splice(stash.indexOf(two[1]), 1);
      inv.revealed.add(merged.id);
      saveLobby();
      haptic('ok');
      return void toast(`봉인된 서적 2권을 합쳤다 → ${RARITY_LABEL[up]} (-${MERGE_FEE[hit.rarity]}G)`, 'gold');
    }
    case 'exchange': {
      const a = currentAdv();
      if (a === null || isAway(a)) return void needAdventurer();
      const opened = new Set<string>(hit.book === 'perk' ? a.perksOpen : a.skillsOpen);
      const RANK: Record<string, number> = { uncommon: 0, rare: 1, legendary: 2 };
      const books = stash
        .map((it) => ({ it, b: bookOf(it) }))
        .filter((x): x is { it: Item; b: { kind: 'perk' | 'skill'; id: string } } => x.b !== null && x.b.kind === hit.book)
        .sort((p, q) => Number(opened.has(q.b.id)) - Number(opened.has(p.b.id)) || (RANK[p.it.rarity] ?? 0) - (RANK[q.it.rarity] ?? 0));
      if (books.length < EXCHANGE_COUNT) return void toast(`같은 종류 서적 ${EXCHANGE_COUNT}권이 필요하다`, 'info');
      const use = books.slice(0, EXCHANGE_COUNT);
      void askConfirm({
        title: `${hit.book === 'perk' ? '퍽' : '스킬'} 서적 ${EXCHANGE_COUNT}권을 바꿀까요?`,
        lines: [`내는 것: ${use.map((x) => itemTitle(x.it)).join(' · ')}`, `${EXCHANGE_FEE}골드 · 「${a.name}」이(가) 아직 모르는 서적 1권을 무작위로 받는다`],
        ok: '바꾸기',
        cancel: '그만두기',
      }).then((ok) => {
        if (!ok || !isLobby()) return;
        const st = lobbyStash();
        if (st === null || use.some((x) => !st.includes(x.it))) return;
        if (!spendGold(EXCHANGE_FEE)) return;
        const exclude = new Set<string>(opened);
        for (const x of books.slice(EXCHANGE_COUNT)) exclude.add(x.b.id);
        const t = pickBookOfKind(hit.book, Math.random, exclude);
        const book = newBookItem(t.kind, t.id, bookRarity(t.level));
        for (const x of use) st.splice(st.indexOf(x.it), 1);
        st.push(book);
        inv.revealed.add(book.id);
        saveLobby();
        haptic('ok');
        toast(`교환했다: ${book.name ?? ''} (-${EXCHANGE_FEE}G)`, 'gold');
      });
      return;
    }
    case 'respec': {
      const a = currentAdv();
      if (a === null || isAway(a)) return void needAdventurer();
      const cost = respecCost(a);
      if (advPointsUsed(a) === 0) return void toast('되돌릴 배분이 없다', 'info');
      void askConfirm({
        title: `「${a.name}」의 스탯을 다시 나눌까요?`,
        lines: [`배분한 ${advPointsUsed(a)}포인트를 모두 되돌린다. 비용 ${cost}골드.`, '되돌린 뒤 스탯 분배 창이 열린다.'],
        ok: `${cost}골드 내기`,
        cancel: '그만두기',
      }).then((ok) => {
        if (!ok || !isLobby()) return;
        const cur = currentAdv();
        if (cur === null || cur.id !== a.id) return;
        if (!spendGold(cost)) return;
        updateAdv({ ...cur, alloc: zeroStats() });
        haptic('ok');
        toast(`스탯 배분을 되돌렸다 (-${cost}G)`, 'ok');
        setLobbyTab('class');
        openStatAlloc(null);
      });
      return;
    }
    case 'dispatch': {
      const a = currentAdv();
      const slot = state.hero.adv?.slot;
      if (a === null || slot === undefined || isAway(a)) return void needAdventurer();
      const g = advGrade(a);
      const fee = hit.diff === 'nightmare' ? DISPATCH_NIGHTMARE_FEE : 0;
      const gear = Object.keys(a.loadout).length;
      void askConfirm({
        title: `「${a.name}」을(를) ${hit.diff === 'nightmare' ? '나이트메어' : '일반'} 던전에 보낼까요?`,
        lines: [
          `등급 ${g.grade} · ${DISPATCH_MS[hit.diff] / 60_000}분 뒤 돌아온다 · 죽을 확률 ${DISPATCH_DEATH[hit.diff][g.grade]}%${fee > 0 ? ` · 길잡이 ${fee}골드` : ''}`,
          `죽으면 착용 장비 ${gear}개를 잃는다 (모험가는 남는다). 파견 중에는 이 모험가로 출정할 수 없다.`,
        ],
        ok: '보내기',
        cancel: '그만두기',
        danger: true,
      }).then((ok) => {
        if (!ok || !isLobby()) return;
        const cur = currentAdv();
        if (cur === null || cur.id !== a.id || isAway(cur)) return;
        if (fee > 0 && !spendGold(fee)) return;
        saveLobby();
        const saved = adventurerAt(profile, slot);
        if (saved === null) return;
        const seed = (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
        profile = withAdventurer(profile, slot, { ...saved, dispatch: { until: Date.now() + DISPATCH_MS[hit.diff], diff: hit.diff, grade: advGrade(saved).grade, seed } });
        saveProfile(profile);
        advSel = null;
        openLobby(profile.lastClass, 'merchant');
        merch = { ...merch, open: true, companion: 'ranger' };
        haptic('ok');
        toast(`「${saved.name}」이(가) 파견을 떠났다 · ${DISPATCH_MS[hit.diff] / 60_000}분 뒤 상인 탭 조력자에서 결과를 받으세요`, 'ok');
      });
      return;
    }
    case 'claim': {
      const a = adventurerAt(profile, hit.slot);
      const d = a?.dispatch;
      if (a === null || d === undefined) return;
      if (Date.now() < d.until) return void toast('아직 돌아오지 않았다', 'info');
      const res = dispatchResult(d, state.nextItemId);
      if (!res.dead && stashFree() < res.items.length) return void toast(`창고 칸이 ${res.items.length}개 필요하다 · 정리한 뒤 받으세요`, 'err');
      saveLobby();
      state.nextItemId = Math.max(state.nextItemId, res.nextItemId);
      const cur = adventurerAt(profile, hit.slot);
      if (cur === null) return;
      const { dispatch: _done, ...rest } = cur;
      void _done;
      if (res.dead) {
        profile = withAdventurer(profile, hit.slot, { ...rest, loadout: {}, supplyReady: true });
        saveProfile(profile);
        haptic('err');
        void showNotice(`「${a.name}」이(가) 파견에서 쓰러졌다`, ['들고 간 장비를 모두 잃었다. 모험가는 살아 돌아와 다시 기본 보급을 받을 수 있다.']);
      } else {
        const st = lobbyStash();
        if (st === null) return;
        for (const it of res.items) {
          inv.revealed.add(it.id);
          pushStacked(st, it);
        }
        profile = withAdventurer(lobbySnapshot(profile, state), hit.slot, rest);
        profile = { ...profile, gold: profile.gold + res.gold };
        saveProfile(profile);
        haptic('ok');
        toast(`「${a.name}」이(가) 돌아왔다: ${res.items.map((it) => itemTitle(it)).join(' · ')} · +${res.gold}G`, 'gold');
      }
      // 고른 모험가가 없던 로비면 돌아온 모험가로
      if (currentAdv() === null) {
        advSel = hit.slot;
        openLobby(profile.lastClass, 'merchant');
        merch = { ...merch, open: true, companion: 'ranger' };
      }
      return;
    }
    case 'training':
      openPractice();
      return;
  }
}

function pickAdventurer(slot: number): void {
  const a = adventurerAt(profile, slot);
  if (a === null) return void createAdventurer(slot);
  if (a.dispatch !== undefined) {
    const left = a.dispatch.until - Date.now();
    return void toast(left > 0 ? `「${a.name}」은(는) 파견 중이다 · ${Math.ceil(left / 60_000)}분 남음` : `「${a.name}」이(가) 돌아왔다 · 상인 탭 조력자에서 결과를 받으세요`, 'info');
  }
  if (state.hero.adv?.slot === slot) return;
  saveLobby();
  advSel = slot;
  advDraft = null;
  advPage = 0;
  openLobby(profile.lastClass, 'class');
}

/** 모험가 만들기 창이 떠 있는 동안 다시 열지 않는다 */
let creatingAdv = false;

/** 모험가 만들기: 이름 → 처음 무기 계열 (v1.0) */
function createAdventurer(slot: number): void {
  if (creatingAdv) return;
  creatingAdv = true;
  void (async () => {
    try {
      const v = await askText({ title: `모험가 ${slot + 1}번 칸: 이름을 지어 주세요 (2~12자)`, placeholder: '이름', maxLength: 12 });
      const name = cleanAdvName(v);
      if (v === null) return;
      if (name.length < 2) return void toast('이름은 2자 이상이어야 한다', 'err');
      const looks = [...FACES].sort((a, b) => (a.id === 1 ? -1 : b.id === 1 ? 1 : a.id - b.id)).filter((f) => ownsFace(profile.faces, f.id, myRecords().got));
      const look = await askChoice({
        title: `「${name}」의 모습`,
        lines: ['초상화는 나중에 언제든 바꿀 수 있다.'],
        choices: looks.map((f) => ({ label: f.name, sub: f.desc, img: portraitImageUrl(f.art) })),
        cancel: '그만두기',
      });
      if (look === null) return;
      const pick = await askChoice({
        title: `「${name}」의 처음 무기`,
        lines: ['고른 무기를 들고 시작한다. 전투 방식은 지금 든 무기 계열로 정해지고, 다른 무기를 구해 언제든 바꿀 수 있다.'],
        choices: ADV_FAMILY_CHOICES.map((c) => ({ label: c.label, sub: c.sub })),
        cancel: '그만두기',
      });
      if (pick === null) return;
      const family = ADV_FAMILY_CHOICES[pick]?.family ?? 'rogue';
      if (!isLobby() || adventurerAt(profile, slot) !== null) return;
      // 처음 장비: 고른 계열 무기 · 천 옷 (아이템 번호는 로비에 들어갈 때 새로 붙는다)
      const loadout: Partial<Record<EquipSlot, Item>> = {};
      for (const [sl, base] of Object.entries(advStarterKit(family).equip) as [EquipSlot, string][]) loadout[sl] = { id: 0, baseId: base, rarity: 'plain', options: [], unique: null };
      const id = `a${Date.now().toString(36)}${slot}`;
      saveLobby();
      profile = withAdventurer(profile, slot, { ...newAdventurer(id, name, looks[look]?.id ?? 0, loadout, family), supplyReady: true });
      saveProfile(profile);
      advSel = slot;
      advDraft = null;
      advPage = 0;
      openLobby(profile.lastClass, lobbyTab === 'home' ? 'home' : 'class');
      toast(`모험가 「${name}」이(가) 합류했다 · 홈에서 기본 보급(회복 물약)을 받을 수 있다`, 'ok');
      haptic('ok');
    } finally {
      creatingAdv = false;
    }
  })();
}

/** 모험가가 없으면 만들기를 띄우고 true (출정·훈련·파티·장비 앞에서 부른다) */
function needAdventurer(): boolean {
  const cur = currentAdv();
  if (cur !== null && cur.dispatch === undefined) return false;
  const list = adventurersOf(profile);
  const first = list.findIndex((a) => a !== null && a.dispatch === undefined);
  if (first >= 0) {
    // 쓸 수 있는 모험가는 있는데 고르지 않은 상태: 그 모험가로
    pickAdventurer(first);
    return true;
  }
  const empty = list.findIndex((a) => a === null);
  if (empty < 0) {
    toast('모든 모험가가 파견 중이다 · 상인 탭 조력자에서 돌아오기를 기다리세요', 'info');
    return true;
  }
  toast(list.some((a) => a !== null) ? '나머지 모험가가 파견 중이다 · 새 모험가를 만들 수 있다' : '먼저 모험가를 만들어 주세요', 'info');
  createAdventurer(empty);
  return true;
}

/** 출정 보험 주인 (모험가마다 따로) */
function insureKey(): string {
  const a = currentAdv();
  return a !== null ? `adv:${a.id}` : state.hero.classId;
}

function deleteAdventurer(): void {
  const a = currentAdv();
  const slot = state.hero.adv?.slot;
  if (a === null || slot === undefined) return;
  const gear = Object.keys(a.loadout).length;
  void askConfirm({
    title: `모험가 「${a.name}」을(를) 내보낼까요?`,
    lines: [
      `Lv ${advLevel(a)} · 연 퍽 ${a.perksOpen.length}개 · 연 스킬 ${a.skillsOpen.filter((s) => !ADV_BASIC_SKILLS.includes(s)).length}개가 모두 사라진다. 되돌릴 수 없다.`,
      gear > 0 ? `착용 중인 장비 ${gear}개는 창고로 옮긴다.` : '착용 중인 장비는 없다.',
    ],
    ok: '내보내기',
    cancel: '그만두기',
  }).then((ok) => {
    if (!ok || !isLobby() || state.hero.adv?.slot !== slot) return;
    // 착용 장비는 창고로
    const stash = accessibleContainer(state);
    if (stash !== undefined) for (const sl of EQUIP_SLOTS) {
      const it = state.equipment[sl];
      if (it !== null && sl !== 'pouch') pushStacked(stash.items, it);
      state.equipment[sl] = null;
    }
    profile = lobbySnapshot(profile, state);
    profile = { ...withAdventurer(profile, slot, null), lastAdv: null };
    saveProfile(profile);
    advSel = null;
    advDraft = null;
    openLobby(profile.lastClass, 'class');
    classListMode = 'adv';
    toast(`모험가 「${a.name}」을(를) 내보냈다`, 'info');
  });
}

/** 스탯 칩: 남은 포인트가 있으면 1씩 나눌 몫에 더한다 (확정해야 반영) */
/** 스탯 분배 창 (v0.98) */
let statAllocOpen = false;
let statAllocSel: StatKey | null = null;

function openStatAlloc(k: StatKey | null): void {
  if (currentAdv() === null) return;
  statAllocOpen = true;
  statAllocSel = k;
  advDraft = null;
  haptic('tap');
}

function closeStatAlloc(): void {
  statAllocOpen = false;
  advDraft = null;
}

function statAllocView(): StatAllocView | null {
  const a = currentAdv();
  if (a === null) return null;
  const lv = advLevel(a);
  let next: { level: number; gain: number } | null = null;
  for (let l = lv + 1; l <= MAX_LEVEL; l++) {
    const g = advPoints(l) - advPoints(l - 1);
    if (g > 0) {
      next = { level: l, gain: g };
      break;
    }
  }
  return { name: a.name, level: lv, points: advPointsLeft(a), draft: advDraft ?? {}, alloc: a.alloc, cur: state.hero.stats, sel: statAllocSel, next };
}

function onStatAllocDown(x: number, y: number): void {
  const hit = hitStatAlloc(cssW, cssH, x, y);
  const drafting = STAT_KEYS.some((k) => (advDraft?.[k] ?? 0) > 0);
  switch (hit.kind) {
    case 'plus':
      statAllocSel = hit.key;
      advTapStat(hit.key);
      return;
    case 'minus': {
      statAllocSel = hit.key;
      const cur = advDraft?.[hit.key] ?? 0;
      if (cur > 0) advDraft = { ...(advDraft ?? {}), [hit.key]: cur - 1 };
      haptic('tap');
      return;
    }
    case 'row':
      statAllocSel = hit.key;
      return;
    case 'ok':
      if (!drafting) return;
      advConfirmAlloc();
      closeStatAlloc();
      return;
    case 'reset':
      advDraft = null;
      return;
    case 'outside':
      if (drafting) return void toast('배분 중이다 · 확정하거나 취소를 누르세요', 'info');
      closeStatAlloc();
      return;
    case 'close':
      closeStatAlloc();
      return;
    case 'inside':
      return;
  }
}

function advTapStat(k: StatKey): void {
  const a = currentAdv();
  if (a === null) return;
  const used = advDraft === null ? 0 : STAT_KEYS.reduce((n, x) => n + (advDraft?.[x] ?? 0), 0);
  if (advPointsLeft(a) - used <= 0) return;
  const cur = advDraft?.[k] ?? 0;
  if (cur >= advStatRoom(a, k)) return void toast(`${STAT_NAMES[k]}은(는) ${ADV_STAT_MAX}까지만 올릴 수 있다`, 'err');
  advDraft = { ...(advDraft ?? {}), [k]: cur + 1 };
  haptic('tap');
}

function advConfirmAlloc(): void {
  const a = currentAdv();
  if (a === null || advDraft === null) return;
  const next = allocate(a, advDraft);
  const parts = STAT_KEYS.filter((k) => (advDraft?.[k] ?? 0) > 0).map((k) => `${STAT_NAMES[k]} +${advDraft?.[k] ?? 0}`);
  advDraft = null;
  if (next === null) return void toast('배분할 수 없다 (포인트·스탯 상한을 확인하세요)', 'err');
  updateAdv(next);
  toast(`스탯 배분: ${parts.join(' · ')}`, 'ok');
  haptic('ok');
}

/** 창고의 서적 중 이 모험가에게 새 것 */
function newBooksFor(a: AdventurerSave, kind: 'perk' | 'skill'): Item[] {
  const stash = accessibleContainer(state);
  if (stash === undefined) return [];
  const seen = new Set<string>();
  return stash.items.filter((it) => {
    const b = bookOf(it);
    if (b === null || b.kind !== kind || seen.has(b.id)) return false;
    const fresh = kind === 'perk' ? !a.perksOpen.includes(b.id) : !a.skillsOpen.includes(b.id as SkillId);
    if (fresh) seen.add(b.id);
    return fresh;
  });
}

function advReadBooks(kind: 'perk' | 'skill'): void {
  const a = currentAdv();
  if (a === null) return;
  const books = newBooksFor(a, kind);
  if (books.length === 0) return void toast(kind === 'perk' ? '창고에 이 모험가가 읽지 않은 퍽 서적이 없다' : '창고에 이 모험가가 읽지 않은 스킬 서적이 없다', 'info');
  void askConfirm({
    title: `「${a.name}」이(가) 서적 ${books.length}권을 읽는다`,
    lines: [books.map((it) => itemName(it)).join(' · '), '읽은 서적은 사라진다. 이미 아는 것은 읽지 않고 창고에 남긴다.'],
    ok: '읽기',
    cancel: '그만두기',
  }).then((ok) => {
    if (!ok || !isLobby()) return;
    let cur = currentAdv();
    const stash = accessibleContainer(state);
    if (cur === null || stash === undefined) return;
    const learned: string[] = [];
    for (const it of books) {
      const r = readBook(cur, it);
      if (r === null) continue;
      cur = r.next;
      learned.push(r.title);
      stash.items = stash.items.filter((x) => x.id !== it.id);
    }
    if (learned.length === 0) return;
    updateAdv(cur);
    toast(`새로 익혔다: ${learned.join(' · ')}`, 'ok');
    haptic('ok');
  });
}

function advTogglePerk(id: string): void {
  const a = currentAdv();
  const def = perkDef(id);
  if (a === null || def === undefined || !a.perksOpen.includes(id)) return;
  const lv = advLevel(a);
  if (a.perks.includes(id)) {
    updateAdv({ ...a, perks: a.perks.filter((x) => x !== id) });
    return void toast(`퍽을 뺐다: ${def.name}`, 'info');
  }
  if (a.perks.length >= perkSlots(lv)) return void toast('퍽 칸이 가득 찼다 · 낀 퍽을 눌러 빼고 다시 끼우세요', 'err');
  updateAdv({ ...a, perks: [...a.perks, id] });
  toast(`퍽 장착: ${def.name} · ${def.desc}`, 'ok');
}

function advToggleSkill(id: SkillId): void {
  const a = currentAdv();
  if (a === null || !a.skillsOpen.includes(id)) return;
  const sk = SKILLS[id];
  const fam = skillFamily(id);
  if (isSpell(id)) {
    if (a.spells.includes(id)) {
      updateAdv({ ...a, spells: a.spells.filter((x) => x !== id) });
      return void toast(`스크롤북에서 뺐다: ${sk.name}`, 'info');
    }
    if (a.spells.length >= SCROLLBOOK_SLOTS) return void toast(`스크롤북이 가득 찼다 (${SCROLLBOOK_SLOTS}칸)`, 'err');
    updateAdv({ ...a, spells: [...a.spells, id] });
    return void toast(`스크롤북 ${a.spells.length + 1}번에 등록: ${sk.name} · ${sk.desc ?? '마법 무기를 들었을 때 쓴다'}`, 'ok');
  }
  if (a.skills.includes(id)) {
    updateAdv({ ...a, skills: a.skills.filter((x) => x !== id) });
    return void toast(`스킬을 뺐다: ${sk.name}`, 'info');
  }
  if (a.skills.length >= ADV_SKILL_SLOTS) return void toast('스킬 칸이 가득 찼다 · 낀 스킬을 눌러 빼고 다시 끼우세요', 'err');
  updateAdv({ ...a, skills: [...a.skills, id] });
  toast(`스킬 장착: ${sk.name} · ${sk.desc ?? ''}${fam !== null ? ` (${FAMILY_NAME[fam]} 계열 무기)` : ''}`, 'ok');
}

/** 지금 모험가의 남은 스탯 포인트 (홈 카드 알림) */
function advPointsNow(): number {
  const a = currentAdv();
  return a === null ? 0 : advPointsLeft(a);
}

/** 지금 캐릭터(직업 또는 모험가)의 누적 경험치 */
function charXpNow(): number {
  const a = currentAdv();
  return a !== null ? a.xp : classXp(profile, state.hero.classId);
}

/** 지금 캐릭터가 낀 퍽 */
function charPerksNow(): string[] {
  const a = currentAdv();
  return a !== null ? a.perks : classPerks(profile, state.hero.classId);
}

/** 지금 캐릭터가 쓰는 스킬 (모험가는 지금 무기 계열 기준: 마법 무기면 스크롤북) */
function charSkillsNow(): SkillId[] {
  const a = currentAdv();
  if (a !== null) return advStyleSkills(a, state.hero.classId);
  return classSkillsOf(profile, state.hero.classId);
}

function charCanClaimSupply(): boolean {
  const a = currentAdv();
  return a !== null ? a.supplyReady : canClaimSupply(profile, state.hero.classId);
}

/** 지금 캐릭터 이름 (모험가는 지은 이름) */
function charName(): string {
  return state.hero.adv?.name ?? CLASSES[state.hero.classId].name;
}

/** 직업 탭 모험가 정보 */
function advTabInfo(): AdvTabInfo {
  const slots = adventurersOf(profile).map((a) => {
    if (a === null) return null;
    const lv = levelOf(a.xp);
    const main = a.loadout.main;
    const wid = main !== undefined && isWeaponId(main.baseId) ? main.baseId : 'shortsword';
    return { name: a.name, away: a.dispatch === undefined ? null : Date.now() >= a.dispatch.until ? '파견에서 돌아옴 · 은신처에서 받기' : `파견 중 · ${Math.ceil((a.dispatch.until - Date.now()) / 60_000)}분 남음`, portrait: a.portrait, level: lv.level, into: lv.into, need: lv.need, style: WEAPON_FAMILY[wid], pointsLeft: advPointsLeft(a) };
  });
  const sel = state.hero.adv?.slot ?? null;
  const save = currentAdv();
  return {
    slots,
    sel,
    save,
    pointsLeft: save !== null ? advPointsLeft(save) : 0,
    draft: advDraft,
    page: advPage,
    books: save !== null ? { perk: newBooksFor(save, 'perk').length, skill: newBooksFor(save, 'skill').length } : { perk: 0, skill: 0 },
  };
}

/** 나이트메어 입장비 확인창: 길잡이가 200골드를 요구한다 */
function confirmNightmareFee(party: boolean): Promise<boolean> {
  if (profile.gold < NIGHTMARE_FEE) {
    toast(`나이트메어 던전은 길잡이가 있어야 들어갈 수 있다 · 길잡이 비용 ${NIGHTMARE_FEE}골드가 모자란다 (지금 ${profile.gold}골드)`, 'err');
    haptic('err');
    return Promise.resolve(false);
  }
  return askConfirm({
    title: '나이트메어 던전 · 길잡이 고용',
    lines: [
      '나이트메어 던전으로 가는 길은 험하고 뒤틀려 있어, 길을 아는 길잡이 없이는 들어갈 수 없다.',
      `길잡이가 ${NIGHTMARE_FEE}골드를 요구한다. 입장하면 바로 빠져나간다 (지금 ${profile.gold}골드 → ${profile.gold - NIGHTMARE_FEE}골드).`,
      ...(party ? ['파티원도 각자 길잡이 비용을 낸다. 골드가 모자란 파티원은 함께 들어가지 못한다.'] : []),
    ],
    ok: `${NIGHTMARE_FEE}골드 내고 입장`,
    cancel: '그만두기',
  });
}

/** QA 10: 레인저는 활(단궁·곡궁·장궁)을 장착해야 던전·훈련장에 입장 가능 */
function rangerBowEntryError(): string | null {
  return rangerMissingBow(state) ? '레인저는 활(단궁·곡궁·장궁)을 장착해야 입장할 수 있다' : null;
}

/** QA 3-2: 일반 던전은 장착 장비·가방·안전 주머니 모두 최대 '매우 희귀' 등급까지만 입장 가능 */
function normalDungeonGearError(): string | null {
  const maxIdx = RARITIES.indexOf('rare');
  const isBlockedEquip = (it: Item): boolean => {
    const slot = itemBase(it).slot;
    if (slot === 'valuable' || slot === 'consumable' || slot === 'material' || slot === 'pouch' || slot === 'gold' || slot === 'bag') return false;
    return RARITIES.indexOf(it.rarity) > maxIdx;
  };
  for (const s2 of EQUIP_SLOTS) {
    if (s2 === 'pouch') continue;
    const it = state.equipment[s2];
    if (it !== null && isBlockedEquip(it)) {
      return `일반 던전은 매우 희귀 이하 장비만 입장 가능 (장착: [${RARITY_LABEL[it.rarity]}] ${itemName(it)})`;
    }
  }
  for (const e of state.bag) {
    if (isBlockedEquip(e.item)) {
      return `일반 던전은 매우 희귀 이하 장비만 입장 가능 (가방: [${RARITY_LABEL[e.item.rarity]}] ${itemName(e.item)})`;
    }
  }
  for (const e of state.pocket) {
    if (isBlockedEquip(e.item)) {
      return `일반 던전은 매우 희귀 이하 장비만 입장 가능 (주머니: [${RARITY_LABEL[e.item.rarity]}] ${itemName(e.item)})`;
    }
  }
  return null;
}

/** paid: 나이트메어 입장비 확인을 이미 받았다 */
/** 이번에 들어갈 던전의 변수와 임무 후보 (들어가기 전까지는 다시 열어도 그대로) */
let dealt: { mutator: MutatorId; offers: ContractId[] } | null = null;

function dealRun(): { mutator: MutatorId; offers: ContractId[] } {
  if (dealt !== null) return dealt;
  const pool = [...CONTRACT_IDS];
  const offers: ContractId[] = [];
  while (offers.length < 3) offers.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  dealt = { mutator: MUTATOR_IDS[Math.floor(Math.random() * MUTATOR_IDS.length)], offers };
  return dealt;
}

/** 임무를 고르고 출정한다 */
function pickContract(go: (deal: RunInfo) => void): void {
  const d = dealRun();
  const m = MUTATORS[d.mutator];
  const x = settings.difficulty === 'nightmare' ? 2 : 1;
  void askChoice({
    title: `이번 던전: ${m.name}`,
    lines: [`${m.desc}${m.good !== '' ? ` · ${m.good}` : ''}`, '임무를 하나 고르세요. 목표를 채우고 탈출하면 보상을 받습니다.'],
    choices: [...d.offers.map((id) => ({ label: `${CONTRACTS[id].name} · ${CONTRACTS[id].gold * x}G`, sub: CONTRACTS[id].desc })), { label: '임무 없이 출정', sub: '보상도 부담도 없다' }],
    cancel: '그만두기',
  }).then((pick) => {
    if (pick === null) return;
    dealt = null;
    go(newRun(d.mutator, d.offers[pick] ?? null));
  });
}

function startRun(paid = false, supplyAsked = false, deal?: RunInfo): void {
  if (isLobby() && currentAdv() === null) return void needAdventurer();
  preloadDungeonAssets(); // 늦게 받던 던전 그림이 아직이면 지금 받는다
  if (!isLobby()) return;
  if (maintenanceOn()) {
    toast('점검 중에는 던전에 들어갈 수 없다', 'err');
    return;
  }
  if (account === null && (!guestAllowsTheme(settings.dungeonTheme) || !guestAllowsDifficulty(settings.difficulty))) {
    settings.dungeonTheme = 'dungeon';
    settings.difficulty = 'normal';
    state.dungeonTheme = 'dungeon';
    saveSettings();
    return promptGuestLogin('저주받은 성 · 불타는 심연 및 나이트메어 던전은 Google 로그인 후 입장할 수 있습니다 (일반·지하미궁으로 전환됨).');
  }
  // v1.9: 받지 않은 무료 기본 보급품이 있으면 들어가기 전에 먼저 권한다 (무기·방어구 없이 들어가는 것 방지)
  if (!supplyAsked && charCanClaimSupply()) {
    const bare = state.equipment.main === null;
    void askChoice({
      title: '기본 보급품을 받고 출정할까요?',
      lines: [bare ? '지금 무기가 없다. 무료 기본 보급품(무기 · 방어구 · 물약)을 받고 들어가자.' : '아직 받지 않은 무료 기본 보급품(무기 · 방어구 · 물약)이 있다.'],
      choices: [{ label: '받고 출정', sub: '빈 칸에 장착하고 나머지는 가방 · 창고로' }, ...(bare ? [] : [{ label: '그냥 출정', sub: '보급품은 나중에 받는다' }])],
      cancel: '그만두기',
    }).then((pick) => {
      if (pick === null) return;
      if (pick === 0) claimStarterSupply();
      startRun(paid, true);
    });
    return;
  }
  if (state.equipment.main === null) {
    toast('무기 없이는 던전에 들어갈 수 없다 (창고에서 무기를 장착하세요)', 'err');
    haptic('err');
    return;
  }
  const bowErr = rangerBowEntryError();
  if (bowErr !== null) {
    toast(bowErr, 'err');
    haptic('err');
    return;
  }
  if (settings.difficulty === 'normal') {
    const gearErr = normalDungeonGearError();
    if (gearErr !== null) {
      toast(gearErr, 'err');
      haptic('err');
      return;
    }
  }
  const fee = settings.difficulty === 'nightmare' ? NIGHTMARE_FEE : 0;
  if (fee > 0 && !paid) {
    void confirmNightmareFee(false).then((go) => {
      if (go) startRun(true, true);
    });
    return;
  }
  if (profile.gold < fee) {
    toast(`길잡이 비용 ${fee}골드가 모자란다`, 'err');
    return;
  }
  if (deal === undefined) return pickContract((d) => startRun(paid, true, d));
  if (lobbyTutorial !== null) closeLobbyTutorial(true);
  newsUi.open = false;
  sortieModal = { open: false, soloOverride: false };
  workshopUi.open = false;
  workshopUi.reveal = null;
  placeChatInput(null, '', sendChat);
  (document.activeElement as HTMLElement | null)?.blur();
  resetCombatUiState();
  setCamp(state, effectiveCampOf(profile));
  const usedBless = goldSinks.activeBlessing;
  goldSinks = commitRunGoldSinks(goldSinks, insureKey(), state.equipment);
  saveGoldSinks(goldSinks);
  saveLobby();
  enterDungeon(state, settings.difficulty, settings.dungeonTheme, deal);
  if (usedBless !== null) toast(`출정 축복 「${BLESSINGS[usedBless].name}」 발동!`, 'gold');
  runXp = null;
  profile = onEnter(profile, state);
  beginRecords(myRecords());
  if (fee > 0) {
    profile = { ...profile, gold: profile.gold - fee };
    toast(`길잡이에게 ${fee}골드를 냈다 · 나이트메어 던전으로 들어간다`, 'gold');
  }
  saveProfile(profile);
  invOpen = false;
  inv.sel = null;
  for (const ev of state.events) handleEvent(ev);
}

/** 판이 끝나면 한 번만 결과를 저장한다 */
function finalizeRun(): void {
  if (finalized || trainingCtx !== null) return;
  finalized = true;
  const cls = state.hero.classId;
  const advRun = state.hero.adv;
  const xpBefore = charXp(profile, state);
  const before = levelOf(xpBefore).level;
  const blessXpPct = goldSinks.inRunBlessing === 'fortune' ? FORTUNE_XP_BONUS_PCT : 0;
  const signedInNow = account !== null;
  const rawXp = runXpGain(profile, state, blessXpPct);
  const xpAdj = capGuestXpGain(xpBefore, rawXp.gained, signedInNow);
  const trainBefore = { ...profile.trainXp };
  const herbBefore = profile.hideout.herbHalves;
  const bagRawForVoid = state.bag.map((e) => e.item).filter((it) => it.baseId !== 'goldPouch' && it.baseId !== 'dungeonGold');
  const voidSettled = settleVoidPouchesOnEnd(bagRawForVoid, state.phase === 'escaped');
  profile = onEnd(profile, state, blessXpPct, signedInNow);
  const book = settleRecords(myRecords(), state);
  profile = { ...profile, records: book.next };
  const bounty = contractGold(state);
  if (bounty > 0 && state.run?.contract != null) {
    profile = { ...profile, gold: profile.gold + bounty };
    state.endReason += ` · 임무 「${CONTRACTS[state.run.contract].name}」 완료 +${bounty}G`;
  } else if (state.phase === 'escaped' && state.run?.contract != null) state.endReason += ' · 임무는 실패했다';
  if ((state.run?.goals ?? 0) > 0) state.endReason += ` · 층 목표 ${state.run?.goals}개 달성`;
  if (state.phase !== 'escaped' && voidSettled.preserved.length > 0) {
    const vNames = voidSettled.preserved.map((it) => itemTitle(it)).join(', ');
    toast(`공허 주머니 ${voidSettled.consumedPouches}개 소멸 · 봉인된 ${voidSettled.preserved.length}개 창고 보존 (${vNames})`, 'gold');
  }
  const settled = settleRunGoldSinks(goldSinks, state.phase === 'escaped');
  goldSinks = settled.next;
  saveGoldSinks(goldSinks);
  if (settled.blessingReadyNow) {
    toast('마법 서적상 셀렌의 출정 축복이 다시 충전됐다!', 'info');
  }
  if (settled.recovered.length > 0) {
    profile = { ...profile, stash: [...profile.stash, ...settled.recovered] };
  }
  if (settled.recovered.length > 0 || settled.lostCount > 0) {
    const names = settled.recovered.map((it) => itemTitle(it)).join(', ');
    if (settled.recovered.length > 0) {
      toast(
        `장비 보험 정산 (${INSURANCE_RECOVERY_PCT}%): ${settled.recovered.length}개 창고 귀환 (${names})${settled.lostCount > 0 ? ` · ${settled.lostCount}개 소실` : ''}`,
        'gold',
      );
    } else {
      toast(`장비 보험 정산 (${INSURANCE_RECOVERY_PCT}%): 아쉽게도 ${settled.lostCount}개 모두 회수에 실패했다`, 'err');
    }
  }
  // 훈련 스킬 레벨 업 · 약초밭
  const trainUps = TRAIN_KEYS.filter((k) => trainLevel(profile.trainXp[k] ?? 0).level > trainLevel(trainBefore[k] ?? 0).level).map((k) => {
    const nl = trainLevel(profile.trainXp[k] ?? 0).level;
    return `${TRAIN_INFO[k].name} Lv ${nl} (${trainCurrentText(k, nl)})`;
  });
  if (trainUps.length > 0) toast(`훈련 스킬 레벨 업: ${trainUps.join(' · ')}`, 'ok');
  if (profile.hideout.herbHalves > herbBefore && herbStored(profile.hideout) > Math.floor(herbBefore / 2)) toast(`약초밭: 물약이 자랐다 (수확 가능 ${herbStored(profile.hideout)}개)`, 'info');
  const capNow = currentStashMax();
  if (profile.stash.length > capNow) toast(`창고가 넘쳤다 (${profile.stash.length}/${capNow}) · 전리품은 모두 넣어 두었다. ${capNow}개 이하로 정리할 때까지 구매·보상을 받을 수 없다${signedInNow ? '' : ' (Google 로그인 시 100칸으로 확장)'}`, 'err');
  saveProfile(profile);
  const after = levelOf(charXp(profile, state)).level;
  const unlocked: string[] = [];
  // 모험가는 레벨로 퍽이 열리지 않는다 (서적). 대신 스탯 포인트를 받는다
  if (advRun === undefined) {
    for (const p of CLASS_PERKS[cls]) if (p.level > before && p.level <= after) unlocked.push(`퍽 ${p.name}`);
  } else if (after > before) unlocked.push(`스탯 포인트 +${advPoints(after) - advPoints(before)} (모험가 탭 「스탯 분배」에서 나누기)`);
  const slotsUp = perkSlots(after) - perkSlots(before);
  if (slotsUp > 0) unlocked.push(`퍽 칸 +${slotsUp}`);
  runXp = { gained: xpAdj.gained, level: after, leveledUp: after > before, unlocked, boosted: rawXp.boosted && xpAdj.gained > 0, doubled: false, guestCapped: xpAdj.capped, news: bookNews(book.news) };
  if (after > before) {
    spawnFx('fx_levelup', cssW / 2, cssH * 0.45, Math.min(cssW, cssH) * 0.6, { durMs: 1300 });
    toast(`${advRun?.name ?? CLASSES[cls].name} 레벨 업! Lv ${after}${unlocked.length > 0 ? ` · ${unlocked.join(' · ')}` : ''}`, 'gold');
    haptic('ok');
  }
  if (xpAdj.capped) {
    toast(`[잠금] 게스트 상한 Lv ${GUEST_MAX_LEVEL} 도달 · Google 로그인 시 Lv 30까지 성장하고 기록이 영구 백업됩니다`, 'info');
  }
  invOpen = false;
  mapOpen = false;
  endedAt = performance.now();
  if (guest !== null) guest.stage = 'over';
  if (host !== null && matesStillIn() > 0) toast('파티원이 아직 던전에 있다 · 관전하며 기다릴 수 있다 (나가면 미궁이 닫힌다)', 'info');
}

// ---- 상인 ------------------------------------------------------------------

function merchMessage(text: string, kind: ToastKind = 'info'): void {
  toast(text, kind);
}

/** 판이 끝났거나 처음이면 상인들이 새로 들여놓는다 (Firebase 연동 후에는 서버가 정한다) */
function restockIfNeeded(): void {
  let changed = false;
  const merchants = { ...profile.merchants };
  for (const id of MERCHANT_IDS) {
    const st = merchants[id];
    if (st.stocked) continue;
    merchants[id] = { ...st, stock: rollStock(id, st.affinity), stocked: true };
    changed = true;
  }
  if (!changed) return;
  profile = { ...profile, merchants };
  saveProfile(profile);
}

/** 아이템을 이번 로비 상태의 새 id로 만들어 창고에 넣는다 */
/** 창고에 몇 개 더 넣을 수 있는지 (넘쳤으면 0) */
function stashFree(): number {
  const stash = accessibleContainer(state);
  return stash === undefined ? 0 : Math.max(0, currentStashMax() - stash.items.length);
}

function stashFullToast(): void {
  const n = accessibleContainer(state)?.items.length ?? 0;
  const cap = currentStashMax();
  const extra = account === null ? ' · Google 로그인 시 100칸으로 확장!' : '';
  toast(`창고가 가득 찼다 (${n}/${cap}) · 팔거나 정리한 뒤에 받을 수 있다${extra}`, 'err');
  haptic('err');
}

function addToStash(make: (ctx: { lootRng: number; nextItemId: number; phaseIdx: number }) => Item): Item | null {
  const stash = accessibleContainer(state);
  if (stash === undefined) return null;
  const ctx2 = { lootRng: 0, nextItemId: state.nextItemId, phaseIdx: 0 };
  const item = make(ctx2);
  if (!stashHasRoom(stash, item, currentStashMax())) {
    stashFullToast();
    return null;
  }
  state.nextItemId = ctx2.nextItemId;
  inv.revealed.add(item.id);
  pushStacked(stash.items, item);
  return item;
}

/** 창고 '모두 넣기': 가방의 장비·보물·재료를 창고로 옮긴다 (소모품은 다음 판 준비물이라 남긴다) [2026-12-13 QA] */
function storeAllToStash(): void {
  const stash = accessibleContainer(state);
  if (!isLobby() || stash === undefined || stash.kind !== 'stash') return;
  const list = state.bag.filter((e) => !isConsumable(e.item)).map((e) => e.item);
  let moved = 0;
  let full = false;
  for (const it of list) {
    if (!stashHasRoom(stash, it, currentStashMax())) {
      full = true;
      break;
    }
    inv.revealed.add(it.id);
    applyLobbyCmd(state, { kind: 'drop', itemId: it.id });
    if (!state.bag.some((e) => e.item.id === it.id)) moved++;
  }
  state.events.length = 0;
  inv.sel = null;
  if (sortActive(inv.sort)) stash.items = sortItems(stash.items, inv.sort);
  saveLobby();
  if (moved > 0) toast(`창고에 ${moved}개 넣었다${full ? ' · 창고가 가득 차서 나머지는 가방에 남았다' : ''} (소모품은 가방에 남긴다)`, full ? 'err' : 'ok');
  else if (full) stashFullToast();
}

function merchInfo(now = performance.now()): {
  gold: number;
  merchants: typeof profile.merchants;
  restockAds: number;
  dailyLeft: number;
  sellBonusPct: number;
  valuableBonusPct: number;
  mats: Record<string, number>;
  lobbyItems: Item[];
  workshop: WorkshopInfo;
  workshopUi: typeof workshopUi;
  companionBadges: Partial<Record<CompanionId, number>>;
} {
  return {
    gold: profile.gold,
    merchants: profile.merchants,
    restockAds: Math.max(0, AD_DAILY_LIMIT.restock - adsToday(profile, todayKey()).restock),
    dailyLeft: giftLeft(),
    sellBonusPct: sellBonusPct(profile.hideout),
    valuableBonusPct: brokerValuableBonusPct(profile.merchants.broker.affinity),
    mats: stashMats(),
    lobbyItems: lobbyInventoryItems(),
    workshop: workshopInfo(now),
    workshopUi,
    companionBadges: { ranger: dispatchBackCount() },
  };
}

// ---- 광고 보상 (지금은 테스트 광고) ------------------------------------------------

/** 상인: 광고를 보면 모든 상인이 새로 들여온다 (하루 3번) */
function adRestock(): void {
  const today = todayKey();
  if (AD_DAILY_LIMIT.restock - adsToday(profile, today).restock <= 0) return merchMessage('오늘은 더 볼 수 없다 (내일 다시)', 'err');
  void showRewarded('restock', '상인 모두 새로 들여오기').then((ok) => {
    if (!ok || !isLobby()) return;
    profile = withAdUse(profile, today, 'restock');
    profile = { ...profile, merchants: markRestock(profile.merchants) };
    restockIfNeeded();
    merch = { ...merch, sel: null, page: 0 };
    saveLobby();
    merchMessage('상인들이 새로 들여왔다', 'gold');
  });
}

function giftLeft(): number {
  return Math.max(0, AD_DAILY_LIMIT.daily - adsToday(profile, todayKey()).daily);
}

/** 일일 보상: 광고를 보면 회복 물약 2개 · 재료 2개 · 다음 판 경험치 +50% (하루 3번) */
function claimDaily(): void {
  if (!isLobby() || isAsking() || isAdOpen()) return;
  const left = giftLeft();
  if (left <= 0) return void toast('오늘 일일 보상을 모두 받았다 · 내일 다시', 'info');
  if (stashFree() < 3) return stashFullToast();
  void askConfirm({
    title: `일일 보상 (오늘 ${left}/${AD_DAILY_LIMIT.daily}번 남음)`,
    lines: [
      '광고를 끝까지 보면 받는다 (지금은 테스트 광고)',
      `회복 물약 2개 · 재료 2개(철 조각·질긴 가죽·마력 가루 중) → 창고`,
      `다음 판 경험치 +${XP_BOOST_PCT}% (최대 ${XP_BOOST_MAX}번까지 쌓임, 지금 ${profile.xpBoost}번)`,
      '재료는 은신처 시설 업그레이드와 보석 세공사 오린의 특수 장신구 제작에 쓴다',
    ],
    ok: '광고 보기',
    cancel: '닫기',
  }).then((go) => {
    if (!go) return;
    const today = todayKey();
    void showRewarded('daily', '물약 2 · 재료 2 · 경험치 +50%').then((ok) => {
      if (!ok || !isLobby() || giftLeft() <= 0) return;
      profile = withAdUse(profile, today, 'daily');
      addToStash((c) => makeItem(c, 'potion', 'common', 2));
      const got: string[] = [];
      for (let i = 0; i < 2; i++) {
        const id = COMMON_MATERIAL_IDS[Math.floor(Math.random() * COMMON_MATERIAL_IDS.length)];
        addToStash((c) => makeItem(c, id, 'common', 1));
        got.push(ITEM_BASES[id].name);
      }
      profile = { ...profile, xpBoost: Math.min(XP_BOOST_MAX, profile.xpBoost + 1) };
      saveLobby();
      toast(`일일 보상: 회복 물약 2 · ${got.join(' · ')} · 다음 판 경험치 +${XP_BOOST_PCT}%`, 'gold');
      haptic('ok');
    });
  });
}

function merchBuy(): void {
  if (merch.merchant === 'jeweler') return;
  const row = selectedRow(state, merch, merchInfo());
  if (row === null) return merchMessage('살 물건을 먼저 고르세요', 'err');
  if (profile.gold < row.price) return merchMessage(`골드가 부족하다 (${row.price - profile.gold}골드 모자람)`, 'err');
  const id = merch.merchant;
  if (row.consumable !== null) {
    const cid = row.consumable;
    if (addToStash((c) => makeItem(c, cid)) === null) return;
    profile.gold -= row.price;
    merchMessage(`${ITEM_BASES[cid].name}을(를) 샀다 → 창고 (창고·장비 탭에서 가방에 챙기기)`, 'gold');
  } else if (row.item !== null) {
    const bought = row.item;
    const item = addToStash((c) => cloneItem(c, bought));
    if (item === null) return;
    profile.gold -= row.price;
    const st = profile.merchants[id];
    profile = { ...profile, merchants: { ...profile.merchants, [id]: { ...st, stock: st.stock.filter((it) => it !== bought) } } };
    merch.sel = null;
    const p = merchFxPoint(cssW, cssH);
    spawnRevealFx(inv, item.rarity, p.x, p.y, performance.now(), p.s);
    merchMessage(`${itemTitle(item)}을(를) 샀다 → 창고`, 'gold');
  }
  saveLobby();
}


/** 보석 세공사 오린: 골드와 창고 재료를 소모해 특수 장신구 세트 부위를 제작한다 (QA 6) */
function craftJewel(): void {
  const recipe = selectedRecipe(merch);
  if (recipe === null) return;
  const mats = stashMats();
  if (!canCraftRecipe(recipe, profile.gold, mats)) {
    const miss: string[] = [];
    if (profile.gold < recipe.gold) miss.push(`골드 ${recipe.gold - profile.gold}`);
    for (const [m, need] of Object.entries(recipe.mats)) {
      const have = mats[m] ?? 0;
      if (have < (need ?? 0)) miss.push(`${ITEM_BASES[m].name} ${(need ?? 0) - have}`);
    }
    return merchMessage(`모자란 것: ${miss.join(' · ')}`, 'err');
  }
  if (stashFree() < 1) return stashFullToast();
  const base = ITEM_BASES[recipe.baseId];
  const setDef = JEWEL_SETS[recipe.setId];
  const costLine = `${recipe.gold}골드 · ${Object.entries(recipe.mats)
    .map(([m, n]) => `${ITEM_BASES[m].name} ${n}`)
    .join(' · ')}`;
  const worn = (['ring1', 'ring2', 'neck'] as const).some((sl) => state.equipment[sl]?.baseId === recipe.baseId);
  const owned = worn || lobbyInventoryItems().some((it) => it.baseId === recipe.baseId) || state.pocket.some((e) => e.item.baseId === recipe.baseId);
  const dupWarn = owned ? [`[주의] 이미 ${worn ? '착용' : '보유'} 중인 부위입니다 (3세트 효과는 서로 다른 3부위 착용 시 발동)`] : [];
  void askConfirm({
    title: `[${RARITY_LABEL[recipe.rarity]}] ${base.name} 제작`,
    lines: [`${setDef.name} 세트 (3부위: ${setDef.effectName} — ${setDef.effectDesc})`, `비용: ${costLine}`, ...dupWarn],
    ok: '제작하기',
    cancel: '취소',
  }).then((go) => {
    if (!go || !isLobby()) return;
    const nowMats = stashMats();
    if (!canCraftRecipe(recipe, profile.gold, nowMats)) return merchMessage('재료나 골드가 모자라다', 'err');
    if (accessibleContainer(state) === undefined) return;
    if (stashFree() < 1) return stashFullToast();
    // 창고·가방에서 재료 소모 (창고 우선, 작은 더미부터)
    for (const [m, n] of Object.entries(recipe.mats)) {
      consumeLobbyItems(m, n ?? 0);
    }
    const item = addToStash((c) => {
      const rngSeed = ((Date.now() ^ Math.imul(c.nextItemId + profile.gold, 2654435761)) >>> 0) || 1;
      const lctx = { ...c, lootRng: rngSeed };
      const built = rollItemOf(lctx, [recipe.baseId], recipe.rarity);
      c.nextItemId = lctx.nextItemId;
      return built;
    });
    if (item === null) return;
    profile.gold -= recipe.gold;
    const p = merchFxPoint(cssW, cssH);
    spawnRevealFx(inv, item.rarity, p.x, p.y, performance.now(), p.s);
    merchMessage(`${itemTitle(item)} 제작 완료! → 창고`, 'gold');
    saveLobby();
  });
}

function merchSell(): void {
  const stash = accessibleContainer(state);
  const row = selectedRow(state, merch, merchInfo());
  if (stash === undefined || row === null || row.item === null) return merchMessage('팔 물건을 먼저 고르세요', 'err');
  const item = row.item;
  if (hasSealedItem(item)) return merchMessage('봉인된 공허 주머니는 창고에서 내용물을 먼저 꺼낸 뒤 팔 수 있다', 'err');
  const hideBonus = sellBonusPct(profile.hideout);
  const valBonus = itemBase(item).slot === 'valuable' ? brokerValuableBonusPct(profile.merchants.broker.affinity) : 0;
  const bonus = hideBonus + valBonus;
  const price = bonus > 0 ? Math.floor((itemValue(item) * (100 + bonus)) / 100) : itemValue(item);
  stash.items = stash.items.filter((it) => it !== item);
  profile.gold += price;
  merch.sel = null;
  const note = bonus > 0 ? ` (판매가 +${bonus}%)` : '';
  merchMessage(`${itemTitle(item)}을(를) ${price}골드에 팔았다${note}`, 'gold');
  saveLobby();
}

function sellValuables(): void {
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  // 서적은 보물 일괄 판매에서 뺀다 (모험가가 읽을 수 있다 · 하나씩은 팔 수 있다)
  const isLoot = (it: Item): boolean => itemBase(it).slot === 'valuable' && !isBookBase(it.baseId);
  const sold = stash.items.filter(isLoot);
  if (sold.length === 0) return merchMessage('창고에 보물이 없다', 'err');
  const bonus = sellBonusPct(profile.hideout) + brokerValuableBonusPct(profile.merchants.broker.affinity);
  const total = sold.reduce((a, it) => a + (bonus > 0 ? Math.floor((itemValue(it) * (100 + bonus)) / 100) : itemValue(it)), 0);
  stash.items = stash.items.filter((it) => !isLoot(it));
  profile.gold += total;
  merchMessage(`보물 ${sold.length}개를 ${total}골드에 팔았다${bonus > 0 ? ` (판매가 +${bonus}%)` : ''}`, 'gold');
  saveLobby();
}

/** 의뢰 완료: 물건 의뢰는 창고에서 싼 것부터 내고, 보상(우호도·골드)을 받는다. 레벨이 오르면 바로 새로 들여놓는다 */
/** 의뢰 빠른 보기 줄들: 로비는 창고 기준, 던전에서는 이번 판 처치·가방 물건을 '탈출하면 반영'으로 따로 센다 */
function questRows(): QuestRow[] {
  const lobby = isLobby();
  const stash = lobby ? lobbyInventoryItems() : profile.stash;
  const carried = lobby ? [] : [...state.bag.map((e) => e.item), ...state.pocket.map((e) => e.item)];
  return MERCHANT_IDS.map((id) => {
    const st = profile.merchants[id];
    const q = currentQuest(id, st);
    const m = MERCHANTS[id];
    if (q === null) return { merchantId: id, merchant: m.name, color: m.color, text: '', have: 0, need: 1, pending: 0, ready: false, finished: true };
    const have = q.kind === 'fetch' ? fetchHave(stash, q) : st.progress;
    const pending = q.kind === 'fetch' ? fetchHave(carried, q) : lobby ? 0 : (state.kills[q.monster] ?? 0);
    return { merchantId: id, merchant: m.name, color: m.color, text: questText(q), have, need: q.count, pending, ready: lobby && questDone(st, q, stash), finished: false };
  });
}

function completeQuest(id: MerchantId): void {
  if (accessibleContainer(state) === undefined) return;
  const st = profile.merchants[id];
  const q = currentQuest(id, st);
  if (q === null) return;
  if (!questDone(st, q, lobbyInventoryItems())) {
    return merchMessage(q.kind === 'fetch' ? '창고·가방에 의뢰 물건이 모자라다' : '처치 수가 모자라다 (탈출해야 반영된다)', 'err');
  }
  if (q.kind === 'fetch') {
    consumeLobbyItems(q.baseId, q.count, true);
  }
  const before = affinityLevel(st.affinity);
  const affinity = st.affinity + q.affinity;
  const leveled = affinityLevel(affinity) > before;
  const next = { ...st, affinity, questIdx: st.questIdx + 1, progress: 0, stock: leveled ? rollStock(id, affinity) : st.stock };
  profile = { ...profile, gold: profile.gold + q.gold, merchants: { ...profile.merchants, [id]: next } };
  merchMessage(
    leveled
      ? `${MERCHANTS[id].name} 우호도 Lv${affinityLevel(affinity)}! ${levelPerk(id, affinity)} · 새 물건을 들여놓았다`
      : `의뢰 완료: 우호도 +${q.affinity} · ${q.gold}골드`,
    'ok',
  );
  saveLobby();
}

// ---- 시간 ------------------------------------------------------------------
let lastFrame = performance.now();
let acc = 0;

/** sim 기준 현재 시각(ms). 틱 사이도 보간한다 */
function simNowMs(): number {
  return state.tick * TICK_MS + acc + (performance.now() - lastFrame);
}

/** 판정용 입력 시각 (지연 보정 적용) */
function inputMs(): number {
  return simNowMs() - latencyMs;
}

// ---- 스킬체크 판정 -----------------------------------------------------------

function currentCheck(): Check | null {
  if (state.phase !== 'combat') return null;
  return activeCheck(state);
}

/** 처음 보는 판정 종류 설명 카드. 혼자 하는 판이면 시간을 멈춘다 (파티·관전은 멈추지 않고 잠깐 띄운다) */
let checkCard: { type: CheckType; paused: boolean; until: number } | null = null;
let lastCheckId = -1;

function watchNewCheck(now: number): void {
  const c = currentCheck();
  if (classTutorial !== null) {
    if (c !== null && TUTORIAL_STEPS[classTutorial.stepIdx] === 'defense' && classTutorial.shownDefenseId !== c.id) {
      const solo = guest === null && host === null && state.squad === null;
      if (solo || trainingCtx !== null) {
        classTutorial.shownDefenseId = c.id;
        classTutorial.defensePaused = true;
      }
    }
    return;
  }
  if (c === null) {
    lastCheckId = -1;
    return;
  }
  if (c.id === lastCheckId) return;
  lastCheckId = c.id;
  haptic(c.type === 'parry' || c.type === 'swap' ? 'heavy' : 'tap');
  if (settings.seenChecks.includes(c.type)) return;
  settings.seenChecks = [...settings.seenChecks, c.type];
  saveSettings();
  const solo = guest === null && host === null && state.squad === null;
  checkCard = { type: c.type, paused: solo, until: solo ? Infinity : now + 4500 };
}

/** 설명 카드를 닫는다 (닫았으면 true: 그 입력은 게임에 쓰지 않는다) */
function closeCheckCard(): boolean {
  if (checkCard === null || !checkCard.paused) return false;
  checkCard = null;
  // 일시정지를 풀 때 프레임 시간 누적(acc)과 기준 시각을 정리해 첫 패턴 타이밍이 튀지 않게 한다
  acc = 0;
  lastFrame = performance.now();
  return true;
}

/** 직업별 실전 상황형 인터랙티브 튜토리얼을 시작한다 (force=false면 해당 직업 최초 1회만 자동 시작) */
function openClassTutorial(classId: ClassId, force = false): void {
  if (!force && settings.seenClassTutorials.includes(classId)) return;
  if (!settings.seenClassTutorials.includes(classId)) {
    settings.seenClassTutorials = [...settings.seenClassTutorials, classId];
    saveSettings();
  }
  const solo = guest === null && host === null && state.squad === null;
  if (!solo && !force) {
    toast(`${CLASSES[classId].name} 조작 가이드: 로비 훈련장에서 실전 튜토리얼을 언제든 연습할 수 있다`, 'info');
    return;
  }
  classTutorial = { classId, stepIdx: 0, training: trainingCtx !== null, defensePaused: false, shownDefenseId: -1, startedAt: performance.now() };
  if (trainingCtx !== null) {
    state.hero.combatGauge = GAUGE_MAX;
    toast(`${CLASSES[classId].name} 실전 튜토리얼 시작! (1/4 공격부터 따라 해보세요)`, 'ok');
  }
}

function advanceTutorialStep(expected: (typeof TUTORIAL_STEPS)[number]): void {
  if (classTutorial === null) return;
  if (TUTORIAL_STEPS[classTutorial.stepIdx] !== expected) return;
  classTutorial.defensePaused = false;
  if (classTutorial.stepIdx + 1 >= TUTORIAL_STEPS.length) {
    const wasOnboarding = trainingCtx?.onboarding === true;
    closeClassTutorial();
    if (wasOnboarding) {
      finishTraining(true);
      toast('전투 훈련 완료! 이제 로비에서 출정 준비를 안내합니다', 'gold');
    } else {
      toast('실전 전투 튜토리얼 완료!', 'ok');
    }
    return;
  }
  classTutorial.stepIdx++;
  const next = TUTORIAL_STEPS[classTutorial.stepIdx];
  if (trainingCtx !== null) {
    if (next === 'skill') {
      state.hero.combatGauge = GAUGE_MAX;
    } else if (next === 'defense') {
      state.trainingPassive = false;
      trainingCtx.stats.passive = false;
      const enc = state.encounter;
      if (enc !== null) {
        const leader = state.monsters[enc.leaderId];
        if (leader !== undefined && leader.alive) leader.combatGauge = Math.max(leader.combatGauge, 880);
      }
    } else if (next === 'groggy') {
      forceTrainingGroggy(state);
      for (const ev of state.events) handleEvent(ev);
      state.events.length = 0;
    }
  }
}

function unpauseTutorialDefense(): void {
  if (classTutorial === null || !classTutorial.defensePaused) return;
  classTutorial.defensePaused = false;
  acc = 0;
  lastFrame = performance.now();
}

function openLobbyTutorial(): void {
  if (!isLobby() || lobbyTab !== 'home') return;
  lobbyTutorial = { stepIdx: 0, startedAt: performance.now() };
}

function closeLobbyTutorial(markDone = true): void {
  lobbyTutorial = null;
  if (markDone && !settings.onboardingDone) {
    settings.onboardingDone = true;
    saveSettings();
  }
}

function closeClassTutorial(): void {
  if (classTutorial === null) return;
  classTutorial = null;
  acc = 0;
  lastFrame = performance.now();
}

/** 근거리 수행형 방어(전사·바바리안·도적) 판정 결과 + 절단 잔상 이펙트 공통 처리 */
function applyMeleeDefenseResult(res: MeleeActionResult, c: Check): void {
  if (!res.hit || meleeDefense === null) return;
  if (res.cutFx !== undefined) {
    const cf = res.cutFx;
    spawnSlashCutFx(cf.lx1, cf.ly1, cf.lx2, cf.ly2, cf.sx1, cf.sy1, cf.sx2, cf.sy2, cf.ix, cf.iy, cf.precise);
    triggerScreenShake(cf.precise ? 6 : 4, 130);
  }
  // v1.8 이펙트: 전사 막기 → 방패, 도적 도약 → 그림자 도약, 바바리안 베기 → 작은 불똥
  const hp = meleeLastHitPoint(meleeDefense, meleeDefenseArena(cssW, cssH, isDefenseWindowless()));
  if (hp !== null) {
    if (meleeDefense.classId === 'warrior') spawnFx(hasFx('fx_shield_raise') ? 'fx_shield_raise' : 'fx_block', hp.x, hp.y, hp.size, { durMs: 420 });
    else if (meleeDefense.classId === 'rogue') spawnFx('fx_shadow_leap', hp.x, hp.y, hp.size, { durMs: 420 });
    else spawnFx('fx_hit_phys', hp.x, hp.y, hp.size * 0.6, { durMs: 300 });
  }
  if (res.fx !== undefined) {
    slashStart(res.fx.x1, res.fx.y1, 'melee');
    slashMove(res.fx.x2, res.fx.y2);
    slashEnd();
  }
  if (res.allDone) {
    const g = gradeMeleeComplete(meleeDefense, c, simNowMs());
    haptic(g === 'perfect' || g === 'great' ? 'ok' : 'tap');
    sendGrade(c, g, 0);
  } else {
    haptic('tap');
  }
}

function judgeFor(c: Check): { id: number; startTick: number; beats: Grade[]; sent: boolean } {
  if (judge === null || judge.id !== c.id || judge.startTick !== c.startTick) judge = { id: c.id, startTick: c.startTick, beats: [], sent: false };
  return judge;
}

/** 실전 던전 노-윈도우 방어 여부 (튜토리얼·훈련장은 기존 창 유지, 실전 던전은 배경 창 없이 넓은 영역 전개) */
function isDefenseWindowless(): boolean {
  return state.training !== true && classTutorial === null;
}

/** 아직 판정 결과가 전송되지 않은 활성 방어 체크가 있는지 */
function hasUnsentCheck(): boolean {
  const c = currentCheck();
  return c !== null && !judgeFor(c).sent;
}

/** 현재 그로기 피니시 입력이 가능한 상태인지 (미완료 방어 판정 창이 열려 있으면 방어 우선) */
function groggyReady(): boolean {
  if (state.phase !== 'combat' || state.encounter === null) return false;
  if (hasUnsentCheck()) return false;
  const leader = state.monsters[state.encounter.leaderId];
  return leader !== undefined && leader.alive && leader.groggy > 0 && (leader.groggyHitsLeft ?? 0) > 0;
}

/** 전사 '승리의 일격' 차징 진행률 (0~1) */
function warriorChargeProgress(now: number): number {
  if (warriorCharge === null || !groggyReady() || state.hero.classId !== 'warrior') return 0;
  return Math.min(1, Math.max(0.15, (now - warriorCharge.startedAt) / WARRIOR_CHARGE_MS));
}

/** 그로기 피니시 1타 입력 (직업별 정확도/차징 score 0~100, 도적 약점 번호 spot) */
function triggerGroggyHit(score = 65, spot?: number): boolean {
  if (!groggyReady()) return false;
  const now = performance.now();
  if (now - lastGroggyHitAt < 90) return false;
  lastGroggyHitAt = now;
  const cmd: Exclude<Cmd, null> = spot !== undefined ? { kind: 'groggyHit', score, spot } : { kind: 'groggyHit', score };
  pending.push(cmd);
  haptic(score >= 85 ? 'ok' : 'tap');
  return true;
}

function gapOn(): boolean {
  return (state.hero.pk?.gap ?? 0) > 0;
}

function bonusMs(): number {
  // 매의 눈(v1.2): 켜져 있는 동안 판정 여유 +40ms
  return state.hero.gear.judgeMs + ((state.hero.sk?.hawk ?? 0) > 0 ? 40 : 0);
}

function sendGrade(c: Check, grade: Grade, offsetMs: number): void {
  judgeFor(c).sent = true;
  pending.unshift({ kind: 'check', id: c.id, grade, offsetMs: Math.round(offsetMs) });
}

/** 매 프레임: 연속 터치에서 놓친 박자를 Miss로 채우고, 전사 차징은 그로기 종료 직전 자동 발동한다 */
function isTripleSlash(c: Check | null): boolean {
  return c !== null && c.type === 'multi' && c.bossTag === 'tripleSlash';
}

function syncJudge(dtMs = 16): void {
  const curCk = currentCheck();
  const meleePat = state.phase === 'combat' && isMeleePatternDefense(state);
  const rangerPat = !meleePat && state.phase === 'combat' && isRangerPatternDefense(state);
  const ranged = !meleePat && !rangerPat && state.phase === 'combat' && isRangedDefense(state);
  if (meleePat) {
    parryDrag = null;
    pendulum = null;
    rangedDodge = null;
    rangerIntercept = null;
  } else if (rangerPat) {
    parryDrag = null;
    pendulum = null;
    rangedDodge = null;
    meleeDefense = null;
  } else if (ranged) {
    parryDrag = null;
    pendulum = null;
    rangerIntercept = null;
    meleeDefense = null;
  } else {
    rangedDodge = null;
    rangerIntercept = null;
    meleeDefense = null;
  }
  if (parryDrag !== null && (curCk === null || curCk.id !== parryDrag.checkId || (curCk.type === 'multi' && !isTripleSlash(curCk)))) parryDrag = null;
  if (pendulum !== null && (curCk === null || curCk.id !== pendulum.checkId || curCk.type !== 'multi' || isTripleSlash(curCk))) pendulum = null;
  if (mageCircleMode(state) === null) {
    if (spellSelectedAction !== null) spellSelectedAction = null;
    if (spellDraw !== null) spellDraw = null;
  }
  const mAct = resolveMeleeAttackAction(state, meleeAttackAction);
  if (mAct === null) {
    if (meleeAttackAction !== null) meleeAttackAction = null;
    if (meleeAttack !== null) meleeAttack = null;
  } else {
    meleeAttack = syncMeleeAttackState(meleeAttack, state, mAct, performance.now());
  }
  if (warriorCharge !== null) {
    if (!groggyReady() || state.hero.classId !== 'warrior') {
      warriorCharge = null;
    } else if (warriorCharge.pointerId === -1 && state.encounter !== null) {
      // 키보드 SPACE 홀드 시에만 그로기 종료 직전 자동 발동 (포인터는 차징 원 밖 이탈로 발동)
      const leader = state.monsters[state.encounter.leaderId];
      if (leader !== undefined && leader.groggy <= 2) {
        const sc = Math.round(warriorChargeProgress(performance.now()) * 100);
        warriorCharge = null;
        triggerGroggyHit(sc);
      }
    }
  }
  const c = currentCheck();
  if (meleePat) {
    if (c === null) {
      meleeDefense = null;
      return;
    }
    if (meleeDefense === null || meleeDefense.checkId !== c.id || meleeDefense.startTick !== c.startTick || meleeDefense.classId !== state.hero.classId) {
      meleeDefense = createMeleeDefense(state, c);
    }
    if ((checkCard !== null && checkCard.paused) || (classTutorial !== null && classTutorial.defensePaused)) return;
    const j = judgeFor(c);
    if (j.sent) return;
    const leadMs = guest !== null || host !== null || state.squad !== null ? 140 : 80;
    const impactMs = c.impactTick * TICK_MS;
    if (inputMs() >= impactMs - leadMs) {
      const g = evaluateMeleeDefense(meleeDefense);
      haptic(g === 'perfect' || g === 'great' ? 'ok' : g === 'miss' ? 'err' : 'tap');
      sendGrade(c, g, 0);
    }
    return;
  }
  if (rangerPat) {
    if (c === null) {
      rangerIntercept = null;
      return;
    }
    if (rangerIntercept === null || rangerIntercept.checkId !== c.id || rangerIntercept.startTick !== c.startTick) {
      rangerIntercept = createRangerIntercept(state, c);
    }
    if ((checkCard !== null && checkCard.paused) || (classTutorial !== null && classTutorial.defensePaused)) return;
    const j = judgeFor(c);
    if (j.sent) return;
    const leadMs = guest !== null || host !== null || state.squad !== null ? 140 : 80;
    const impactMs = c.impactTick * TICK_MS;
    if (inputMs() >= impactMs - leadMs) {
      const g = evaluateRangerIntercept(rangerIntercept);
      haptic(g === 'perfect' || g === 'great' ? 'ok' : g === 'miss' ? 'err' : 'tap');
      sendGrade(c, g, 0);
    }
    return;
  }
  if (ranged) {
    if (c === null) {
      rangedDodge = null;
      return;
    }
    if (rangedDodge === null || rangedDodge.checkId !== c.id || rangedDodge.startTick !== c.startTick) {
      rangedDodge = createRangedDodge(c);
    }
    const arena = rangedArenaRect(cssW, cssH, isDefenseWindowless());
    const sNow = simNowMs();
    stepRangedDodge(rangedDodge, arena, state, c, sNow, dtMs);
    if ((checkCard !== null && checkCard.paused) || (classTutorial !== null && classTutorial.defensePaused)) return;
    const j = judgeFor(c);
    if (j.sent) return;
    const leadMs = guest !== null || host !== null || state.squad !== null ? 140 : 80;
    const nowIn = inputMs();
    if (c.type === 'multi') {
      const beats = beatTimesMs(c);
      while (!j.sent && j.beats.length < beats.length && nowIn >= beats[j.beats.length] - leadMs) {
        const idx = j.beats.length;
        const g = evaluateRangedStep(rangedDodge, arena, state, c, idx, beats[idx], bonusMs());
        j.beats.push(g);
        rangedDodge.lastFlash = { at: performance.now(), grade: g, nx: rangedDodge.px, ny: rangedDodge.py };
        rangedDodge.stepIdx = j.beats.length;
        rangedDodge.enteredSafeMs = -1;
        rangedDodge.moved = false;
        rangedDodge.wasInSafe = false;
        rangedDodge.mistakes = 0;
        haptic(g === 'perfect' || g === 'great' ? 'ok' : g === 'miss' ? 'err' : 'tap');
        if (j.beats.length >= beats.length) sendGrade(c, combineBeats(j.beats), 0);
      }
    } else {
      const impactMs = c.impactTick * TICK_MS;
      if (nowIn >= impactMs - leadMs) {
        const g = evaluateRangedStep(rangedDodge, arena, state, c, 0, impactMs, bonusMs());
        rangedDodge.lastFlash = { at: performance.now(), grade: g, nx: rangedDodge.px, ny: rangedDodge.py };
        haptic(g === 'perfect' || g === 'great' ? 'ok' : g === 'miss' ? 'err' : 'tap');
        sendGrade(c, g, 0);
      }
    }
    return;
  }
  if (c !== null && c.type === 'multi') flushExpiredMultiBeats(c);
}

/** 연속 공격(multi)에서 판정 창을 지난 박자를 Miss로 정리한다. 모두 끝나 전송했으면 true */
function flushExpiredMultiBeats(c: Check): boolean {
  if (c.type !== 'multi') return false;
  const j = judgeFor(c);
  if (j.sent) return true;
  const beats = beatTimesMs(c);
  const win = windowsFor(c, bonusMs(), gapOn());
  const now = inputMs();
  while (j.beats.length < beats.length && now > beats[j.beats.length] + win.bad) j.beats.push('miss');
  if (j.beats.length >= beats.length) {
    sendGrade(c, combineBeats(j.beats), 0);
    return true;
  }
  return false;
}

function onTap(fromKey = false): void {
  const c = currentCheck();
  if (c === null) {
    if (!groggyReady()) return;
    const cls = state.hero.classId;
    if (cls === 'rogue') {
      // 키보드 SPACE나 중앙 과녁 탭 시 남은 약점 중 첫 번째를 찌른다
      const sp = rogueGroggySpots(cssW, cssH, state).find((s) => !s.hit);
      if (sp !== undefined) {
        lastRogueHitPos = { x: sp.x, y: sp.y };
        triggerGroggyHit(fromKey ? 72 : 68, sp.index);
      }
      return;
    }
    if (cls === 'warrior') {
      if (fromKey && warriorCharge === null) {
        const wc = warriorChargeCircle(cssW, cssH, state);
        warriorCharge = {
          pointerId: -1,
          startedAt: performance.now(),
          cx: wc?.cx ?? 0,
          cy: wc?.cy ?? 0,
          r: wc?.r ?? 40,
          exitR: wc?.exitR ?? 45,
          x: wc?.cx ?? 0,
          y: wc?.cy ?? 0,
        };
      }
      return;
    }
    if (cls === 'barbarian') {
      if (fromKey) triggerGroggyHit(78);
      return;
    }
    if (cls === 'ranger') {
      const sn = rangerSnipeRing(cssW, cssH, state, performance.now());
      if (sn !== null) {
        lastRangerAimPos = { x: sn.cx, y: sn.cy };
        triggerGroggyHit(sn.timingScore);
      }
      return;
    }
    if (cls === 'mage') {
      triggerGroggyHit(fromKey ? 76 : 72);
      return;
    }
    triggerGroggyHit();
    return;
  }
  // 근거리 3직업 전용 수행형 방어: Space 키로 다음 방패 박스/궤적/발판 수행
  if (isMeleePatternDefense(state)) {
    const j = judgeFor(c);
    if (j.sent) return;
    if (meleeDefense === null || meleeDefense.checkId !== c.id || meleeDefense.startTick !== c.startTick) {
      meleeDefense = createMeleeDefense(state, c);
    }
    const res = meleeDefenseKey(meleeDefense, meleeDefenseArena(cssW, cssH, isDefenseWindowless()), 'space', performance.now());
    applyMeleeDefenseResult(res, c);
    return;
  }
  // 레인저(표적 요격) 및 원거리 무기(위험 구역 회피)에서는 스페이스바 리듬 탭을 비활성화한다
  if (isRangerPatternDefense(state) || isRangedDefense(state)) return;
  const j = judgeFor(c);
  if (j.sent) return;
  const now = inputMs();
  const win = windowsFor(c, bonusMs(), gapOn());
  if (c.type === 'multi') {
    if (flushExpiredMultiBeats(c)) return;
    const beats = beatTimesMs(c);
    const i = j.beats.length;
    if (i >= beats.length) return;
    const off = now - beats[i];
    if (off < -Math.min(BEAT_EARLY_IGNORE_MS, win.bad + 60)) return;
    j.beats.push(gradeOf(off, win));
    if (j.beats.length >= beats.length) sendGrade(c, combineBeats(j.beats), off);
    return;
  }
  if (c.type !== 'parry' && c.type !== 'support') return;
  const off = now - c.impactTick * TICK_MS;
  // 판정 구간(bad+90ms)에 들어오기 전 너무 이른 입력은 무시해 첫 패턴이 조용히 Miss로 잠기는 현상을 막는다
  if (off < -Math.min(EARLY_IGNORE_MS, win.bad + 90)) return;
  sendGrade(c, gradeOf(off, win), off);
}

function onSwap(): void {
  const c = currentCheck();
  if (c !== null && c.type === 'swap') {
    if (isMeleePatternDefense(state)) {
      const j = judgeFor(c);
      if (j.sent) return;
      if (meleeDefense === null || meleeDefense.checkId !== c.id || meleeDefense.startTick !== c.startTick) {
        meleeDefense = createMeleeDefense(state, c);
      }
      completeMeleeSwap(meleeDefense, performance.now());
      const g = gradeMeleeComplete(meleeDefense, c, simNowMs());
      haptic(g === 'perfect' || g === 'great' ? 'ok' : 'tap');
      sendGrade(c, g, 0);
      return;
    }
    if (isRangerPatternDefense(state)) {
      const j = judgeFor(c);
      if (j.sent) return;
      if (rangerIntercept === null || rangerIntercept.checkId !== c.id || rangerIntercept.startTick !== c.startTick) {
        rangerIntercept = createRangerIntercept(state, c);
      }
      completeRangerSwap(rangerIntercept, performance.now());
      const g = gradeRangerComplete(rangerIntercept, c, simNowMs());
      haptic(g === 'perfect' || g === 'great' ? 'ok' : 'tap');
      sendGrade(c, g, 0);
      return;
    }
    if (isRangedDefense(state)) {
      if (rangedDodge === null || rangedDodge.checkId !== c.id || rangedDodge.startTick !== c.startTick) {
        rangedDodge = createRangedDodge(c);
      }
      dashToSwapSafe(rangedDodge, rangedArenaRect(cssW, cssH, isDefenseWindowless()), state, c, simNowMs());
      haptic('ok');
      return;
    }
    const j = judgeFor(c);
    if (j.sent) return;
    const off = inputMs() - c.impactTick * TICK_MS;
    if (off < -EARLY_IGNORE_MS) return;
    sendGrade(c, gradeOf(off, windowsFor(c, bonusMs(), gapOn())), off);
    return;
  }
  pending.push({ kind: 'swap' });
}

/** 범위 공격 대응 긋기. 판정을 보냈으면 true */
function onSwipe(dir: SwipeDir): boolean {
  const c = currentCheck();
  if (c === null || c.type !== 'swipe') return false;
  const j = judgeFor(c);
  if (j.sent) return false;
  const off = inputMs() - c.impactTick * TICK_MS;
  if (off < -EARLY_IGNORE_MS) return false;
  sendGrade(c, dir === c.dir ? gradeOf(off, windowsFor(c, bonusMs(), gapOn())) : 'miss', off);
  return true;
}

/** 중앙 원을 목표 원(소켓)에 꽂아 넣었을 때 판정 전송 (parry · swipe · swap · support) */
function triggerSocketParry(c: Check, forceMiss = false, allowEarlyMiss = false): boolean {
  if (c.type === 'multi') return false;
  const j = judgeFor(c);
  if (j.sent) return false;
  const off = inputMs() - c.impactTick * TICK_MS;
  const win = windowsFor(c, bonusMs(), gapOn());
  if (!forceMiss) {
    const minOff = allowEarlyMiss ? -Math.min(EARLY_IGNORE_MS, win.bad + 120) : -win.bad;
    if (off < minOff) return false;
  }
  const grade: Grade = forceMiss ? 'miss' : gradeOf(off, win);
  sendGrade(c, grade, off);
  return true;
}

/** 해골 왕 「왕의 3연 참격」 3연속 슬링 패링 1박자 판정 */
function triggerTripleSlashBeat(c: Check, allowEarlyMiss = false): boolean {
  if (!isTripleSlash(c)) return false;
  if (flushExpiredMultiBeats(c)) return false;
  const j = judgeFor(c);
  if (j.sent) return false;
  const beats = beatTimesMs(c);
  const i = j.beats.length;
  if (i >= beats.length) return false;
  const win = windowsFor(c, bonusMs(), gapOn());
  const off = inputMs() - beats[i];
  const minOff = allowEarlyMiss ? -Math.min(BEAT_EARLY_IGNORE_MS, win.bad + 90) : -win.bad;
  if (off < minOff) return false;
  j.beats.push(gradeOf(off, win));
  if (j.beats.length >= beats.length) sendGrade(c, combineBeats(j.beats), off);
  return true;
}

/** 연속 공격(multi) 진자 왕복 흘려내기 1박자 판정 */
function triggerPendulumBeat(c: Check, dir: SwipeDir, x: number, y: number): boolean {
  if (c.type !== 'multi') return false;
  if (flushExpiredMultiBeats(c)) return false;
  const j = judgeFor(c);
  if (j.sent) return false;
  const beats = beatTimesMs(c);
  const i = j.beats.length;
  if (i >= beats.length) return false;
  const expectedDir: SwipeDir = i % 2 === 0 ? 'left' : 'right';
  if (dir !== expectedDir) return false;
  const win = windowsFor(c, bonusMs(), gapOn());
  const off = inputMs() - beats[i];
  // 왕복 준비 동작이 다음 박자의 조기 Miss로 소비되어 좌↔우 위상이 꼬이지 않도록 실제 판정 창 안만 받는다
  if (off < -win.bad) return false;
  j.beats.push(gradeOf(off, win));
  const style = slashStyleOf(state.hero.classId);
  slashStart(x + (dir === 'left' ? 18 : -18), y, style);
  slashMove(x + (dir === 'left' ? -24 : 24), y - 10);
  slashEnd();
  haptic('tap');
  if (j.beats.length >= beats.length) sendGrade(c, combineBeats(j.beats), off);
  return true;
}

function useItem(item: ItemId): void {
  pending.push({ kind: 'item', item });
}

/** 2번 키·버튼: 직업마다 던지는 것 (전사·바바리안 작은 손도끼 · 도적 투척 표창) */
function useThrowable(): void {
  const t = CLASSES[state.hero.classId].throwable;
  if (t !== null) useItem(t);
}

/** 이벤트 선택지 고르기 (opt -1: 그냥 지나간다) */
function chooseSite(opt: number): void {
  const site = openSite(state);
  if (site === null) return;
  pending.push({ kind: 'site', id: site.id, opt });
}

/** 전투 행동 버튼 (0 기본 공격 · 1 직업 스킬 1 · 2 무기 스킬 · 3 직업 스킬 2). 마법사 마법진 활성 시 1클릭=별자리 전환 · 재클릭/단축키=즉시(85%) */
// ---- 마법사 스크롤북 휠 ----------------------------------------------------------
// PC: Q·E를 누르고 있으면 휠이 열리고, 주문 쪽으로 마우스를 옮겨 키를 떼면 고른다 (짧게 누르면 예전처럼 비전탄·무기 스킬).
// 휴대폰·마우스: '스크롤북' 버튼을 누르면 휠이 열리고, 손가락을 주문 쪽으로 밀어 떼거나 주문을 누르면 고른다.
/** 열린 휠 (via key: 그 키를 떼면 고른다 · click: 주문을 누르거나 끌어서 떼면 고른다) */
let spellWheel: { via: 'key' | 'click'; code: string; hover: number | null } | null = null;
/** Q·E를 누르고 휠이 열리기 전 (이 안에 떼면 원래 행동) */
let wheelHold: { code: string; timer: number } | null = null;
const WHEEL_HOLD_MS = 200;

/** 지금 스크롤북 휠을 쓸 수 있나 */
function scrollbookUsable(): boolean {
  const h = state.hero;
  return h.classId === 'mage' && (h.classSkills?.length ?? 0) > 0 && (state.phase === 'combat' || state.phase === 'explore') && !mapOpen && !invOpen;
}

function openSpellWheel(via: 'key' | 'click', code: string): void {
  if (!scrollbookUsable()) return;
  spellWheel = { via, code, hover: null };
  haptic('tap');
}

/** 휠을 닫는다 (pick이 있으면 그 주문을 고른다) */
function closeSpellWheel(pick: number | null): void {
  spellWheel = null;
  if (pick === null || !scrollbookUsable()) return;
  const id = state.hero.classSkills[pick];
  if (id === undefined) return;
  pending.push({ kind: 'selectSpell', index: pick });
  if (state.phase === 'combat') {
    // 고른 주문으로 별자리 마법진을 펼친다 (쿨타임이면 기본 비전탄이 대신 뜬다)
    spellSelectedAction = 'classSkill';
    spellDraw = null;
    spellFeedback = null;
  }
  haptic('tap');
}

function spellWheelHoverAt(x: number, y: number): number | null {
  return spellWheelPick(cssW, cssH, state.hero.classSkills?.length ?? 0, x, y);
}

/** Q·E 누름: 잠깐 기다렸다가 휠을 연다 */
function startWheelHold(code: string): void {
  if (wheelHold !== null || spellWheel !== null) return;
  const timer = window.setTimeout(() => {
    if (wheelHold?.code !== code) return;
    wheelHold = null;
    openSpellWheel('key', code);
  }, WHEEL_HOLD_MS);
  wheelHold = { code, timer };
}

function heroAction(index: number, fromKey = false): void {
  const action = actionOrder(state.hero)[index];
  if (action === undefined || state.phase !== 'combat') return;
  // v2.0: 적 공격 패턴이 떠 있는 동안은 막기 차례 (공격 버튼 잠금)
  if (activeCheck(state) !== null && !(state.hero.classId === 'mage' && action === 'classSkill2')) {
    haptic('err');
    setBanner('지금은 막기 차례! 패턴을 먼저 막으세요', '#ff8a7a', 900);
    return;
  }
  // 마법사의 '직업 2' 칸은 스크롤북 휠 버튼
  if (state.hero.classId === 'mage' && action === 'classSkill2') {
    if (spellWheel === null) openSpellWheel('click', '');
    else closeSpellWheel(null);
    return;
  }
  const now = performance.now();
  pressedAction = { index, at: now };
  if (!fromKey && mageCircleMode(state) === 'cast' && state.encounter !== null) {
    const info = heroActionInfo(state, state.encounter)[action];
    if (!info.ok) return;
    const curAct = resolveSpellAction(state, spellSelectedAction);
    if (curAct === action) {
      spellSelectedAction = null;
      spellDraw = null;
      pending.push({ kind: 'act', action });
      haptic('tap');
    } else {
      spellSelectedAction = action;
      spellDraw = null;
      spellFeedback = null;
      haptic('tap');
    }
    return;
  }
  if (!fromKey && isMeleeAttackAction(state, action) && state.encounter !== null) {
    const curAct = resolveMeleeAttackAction(state, meleeAttackAction);
    if (curAct === action) {
      meleeAttackAction = null;
      meleeAttack = null;
      pending.push({ kind: 'act', action });
      haptic('tap');
    } else if (curAct !== null) {
      meleeAttackAction = action;
      meleeAttack = syncMeleeAttackState(null, state, action, now);
      haptic('tap');
    } else {
      pending.push({ kind: 'act', action });
    }
    return;
  }
  spellSelectedAction = null;
  spellDraw = null;
  meleeAttackAction = null;
  meleeAttack = null;
  pending.push({ kind: 'act', action });
}

/** 전 직업 공통 전투 거리 조절 (approach: 다가가기 · retreatStep: 물러나기/긴급 회피) */
function heroStepMove(action: 'approach' | 'retreatStep'): void {
  if (state.phase !== 'combat') return;
  spellSelectedAction = null;
  spellDraw = null;
  meleeAttackAction = null;
  meleeAttack = null;
  pending.push({ kind: 'act', action });
}

/** 턴제 던전 키: 공격 · 스킬 · 대기 */
const TURN_KEYS: Record<string, TurnAction | 'wait'> = { Space: 'basic', Digit3: 'classSkill', Digit4: 'classSkill2', Digit5: 'weaponSkill', KeyX: 'weaponSkill', KeyC: 'wait', KeyZ: 'wait', KeyV: 'kick' };

const PATTERN_KEYS: Record<string, PatDir> = { ArrowLeft: 0, KeyA: 0, ArrowUp: 1, KeyW: 1, ArrowRight: 2, KeyD: 2, ArrowDown: 3, KeyS: 3 };

// ---- 막기 패턴 · 보스의 이어지는 공격 (v4.1) ------------------------------------

/** 보스의 큰 기술을 막기 시작하면 끝날 때까지 이어서 막는다 (그 사이 다른 행동을 하면 풀린다) */
let guardChain: { tag: NonNullable<TurnWind['bossTag']>; i: number; total: number; at: number } | null = null;

function beginGuard(wind: TurnWind): void {
  const foe = state.monsters[wind.monsterId];
  const tag = wind.bossTag;
  let limit = foe?.tier === 'nightmare' ? 800 : foe !== undefined && defOf(state, foe).boss === true ? 880 : 1000;
  if (tag !== undefined) {
    if (guardChain === null || guardChain.tag !== tag) {
      const total = state.turn?.winds.filter((w) => w.bossTag === tag).length ?? 1;
      guardChain = { tag, i: 0, total, at: 0 };
    }
    guardChain.i++;
    // 왕의 3연 참격은 갈수록 빨라진다
    limit = tag === 'tripleSlash' ? 980 - guardChain.i * 100 : 950;
  }
  // 공격의 종류가 막는 모양을 정한다: 내려찍기 · 휩쓸기 · 연속 공격 · 날아오는 공격
  const far = foe !== undefined && Math.max(Math.abs(foe.x - state.hero.x), Math.abs(foe.y - state.hero.y)) > 1;
  const form: GuardForm = tag === 'tripleSlash' ? (guardChain?.i === 2 ? 'sweep' : 'heavy') : tag === 'bloodWave' ? 'sweep' : tag !== undefined ? 'shot' : wind.check === 'swipe' ? 'sweep' : wind.check === 'multi' ? 'flurry' : far && wind.charge !== true ? 'shot' : 'heavy';
  startGuard(
    {
      family: state.hero.classId,
      form,
      arm: wind.pull === true ? 'chain' : state.duel !== undefined ? (!far ? 'blade' : state.duel.foe.cls === 'ranger' ? 'arrow' : 'magic') : armOf(foe?.kind ?? 'goblin', far && wind.charge !== true),
      limitMs: limit,
      foe: wind.monsterId,
      label: wind.name,
      beat: fpsGuardBeat,
      ...(tag === 'bloodWave' ? { mod: 'feint' as const } : tag === 'hellEruption' ? { mod: 'double' as const } : {}),
      ...(guardChain !== null && guardChain.total > 1 ? { chain: `${guardChain.i}/${guardChain.total}` } : {}),
    },
    performance.now(),
    (grade) => {
      pending.push(mySlot() !== undefined ? { kind: 'guard', grade } : { kind: 'wait', grade });
      if (guardChain !== null) guardChain.at = performance.now() + 700;
    },
  );
}

/** 내가 고를 차례가 아니다: 동료를 기다리거나, 막기 패턴 중이거나, 보낸 행동의 답을 기다린다 */
function partyHold(): boolean {
  const p = mySlot();
  if (p === undefined) return false;
  return p.hold || p.guarding || (guest !== null && sentAt > 0 && performance.now() - sentAt < 450);
}

/** 이번 막기 차례에 패턴을 시작했다 · 막기 차례를 처음 본 시각 */
let guardTurn = -1;
let guardSeenAt = 0;
/** 동료의 「내려가자」에 이미 물어봤다 */
let askedDown = false;

/** 파티 판에서 매 프레임: 막기 차례가 오면 패턴을 띄우고, 동료가 내려가자고 하면 묻는다 */
function stepParty(now: number): void {
  const p = mySlot();
  const t = state.turn;
  if (p === undefined || t === undefined) return;
  if (!p.guarding) {
    guardSeenAt = 0;
    if (patternKind() === 'guard') cancelPattern();
    if (p.acted && patternKind() === 'finish') cancelPattern(); // 고르는 시간이 다 지났다
  } else if (guardTurn !== t.n) {
    if (guardSeenAt === 0) guardSeenAt = now;
    // 마지막에 행동한 사람의 동작이 보이고 나서 시작한다
    if (now - guardSeenAt > 380 && !fpsBusy()) {
      guardTurn = t.n;
      const here = state.hero.y * state.width + state.hero.x;
      const wind = t.winds.find((w) => w.delay <= 0 && w.tiles.includes(here));
      if (wind !== undefined) beginGuard(wind);
      else pending.push({ kind: 'guard', grade: 'good' });
    }
  }
  const mate = mateViews(state).find((m) => m.wantDown && !m.gone);
  if (mate === undefined || p.wantDown) askedDown = false;
  else if (!askedDown && state.phase === 'explore' && !patternActive() && !isAsking()) {
    askedDown = true;
    const from = state.floor;
    void askChoice({
      title: `${mate.name}: 아래층으로 내려가자`,
      lines: ['함께 내려갑니다. 아래로 갈수록 적이 강하고 전리품이 좋습니다. 한 번 내려가면 올라올 수 없습니다.'],
      choices: [{ label: '함께 내려간다', sub: '둘 다 체력을 12% 회복한다' }],
      cancel: '아직 둘러본다',
    }).then((pick) => {
      if (state.floor !== from || mySlot() === undefined) return;
      pending.push(pick === 0 ? { kind: 'descend' } : { kind: 'descend', no: true });
    });
  }
}

/** 다음 공격도 내 자리에 떨어지면 막기를 이어 간다 (매 프레임) */
function stepGuardChain(now: number): void {
  if (partyHold()) return;
  if (guardChain === null || patternActive() || pending.length > 0 || now < guardChain.at) return;
  const t = state.turn;
  const h = state.hero;
  const here = h.y * state.width + h.x;
  const tag = guardChain.tag;
  const wind = state.phase === 'explore' ? t?.winds.find((w) => w.bossTag === tag && w.delay <= 0 && w.tiles.includes(here)) : undefined;
  if (wind === undefined) guardChain = null;
  else if (mySlot() !== undefined) pending.push({ kind: 'wait' }); // 파티: 패턴은 막기 차례에 나온다
  else beginGuard(wind);
}

// ---- 스킬 조준 (v6.1): 짧게 누르면 바로, 길게 누르면 맞는 칸을 보고 고른다 --------------------

type SkillAct = 'basic' | 'classSkill' | 'classSkill2' | 'weaponSkill';
interface AimHold {
  act: SkillAct;
  /** 누르고 있는 키 또는 손가락 */
  code: string | null;
  pointer: number | null;
  since: number;
  /** 누르기 시작한 자리 · 지금 자리 */
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** 화면 쪽으로 끌었다 */
  moved: boolean;
}
let aimHold: AimHold | null = null;
/** 이만큼 누르고 있으면 조준이 보인다 (ms) */
const AIM_MS = 170;
/** 마우스의 지금 자리 (키로 조준할 때) */
let mouseAt = { x: -1, y: -1 };

/** 스킬 버튼을 눌렀다: 조준할 수 있으면 붙잡고, 아니면 바로 처리한다 */
function pressSkill(act: TurnAction | 'wait', code: string | null, pointerId: number | null, x: number, y: number): void {
  const id = act === 'classSkill' || act === 'classSkill2' || act === 'weaponSkill' ? turnSkillId(state, act) : undefined;
  const free = state.phase === 'explore' && state.turn !== undefined && !patternActive() && !partyHold();
  if (act === 'basic' && free && state.turn?.empty !== true) {
    // 공격은 닿는 적이 있으면 누르자마자 나간다. 없으면 누르고 있는 동안 이 무기가 닿는 칸을 보여 준다
    const sel = selectedMonster(state);
    if (!aimBasic(state, sel !== null ? { target: sel.id } : {}).ok) {
      aimHold = { act, code, pointer: pointerId, since: performance.now(), x0: x, y0: y, x, y, moved: false };
      return;
    }
  }
  if (id === undefined || !free || (act === 'classSkill2' && state.hero.classId === 'mage') || (state.hero.skillCds[id] ?? 0) > 0) return turnAct(act);
  aimHold = { act: act as SkillAct, code, pointer: pointerId, since: performance.now(), x0: x, y0: y, x, y, moved: false };
}

/** 지금 겨눈 행동이 닿는 곳과 이름 (빈 스킬 칸이면 null) */
function aimOf(act: SkillAct, want: { target?: number; tile?: number }): { aim: Aim; name: string } | null {
  if (act === 'basic') return { aim: aimBasic(state, want), name: `${currentWeapon(state.hero).name} 공격` };
  const id = turnSkillId(state, act);
  return id === undefined ? null : { aim: aimSkill(state, id, want), name: SKILLS[id].name };
}

/** 끌고 있는 자리가 가리키는 적이나 칸 */
function aimWant(a: AimHold): { target?: number; tile?: number } {
  if (a.moved) {
    // 손가락에 가리지 않게 조금 위를 겨눈다
    const y = a.pointer !== null && UI.touch ? a.y - 44 : a.y;
    const id = fpsMonsterAt(a.x, y);
    if (id !== null && state.monsters[id]?.alive === true) return { target: id, tile: state.monsters[id].y * state.width + state.monsters[id].x };
    const at = fpsTileAt(state, a.x, y);
    if (at !== null) return { tile: at.y * state.width + at.x };
  }
  const sel = selectedMonster(state);
  return sel !== null ? { target: sel.id } : {};
}
/** 버튼으로 되돌렸다: 놓으면 취소 */
function aimCancelled(a: AimHold): boolean {
  if (a.pointer === null || !a.moved) return false;
  const B = exploreLayout(cssW, cssH).turn;
  const q = a.act === 'basic' ? B.basic : a.act === 'classSkill' ? B.skill1 : a.act === 'classSkill2' ? B.skill2 : B.weapon;
  return inRect({ x: q.x - 10, y: q.y - 10, w: q.w + 20, h: q.h + 20 }, a.x, a.y);
}

/** 매 프레임: 조준 화면을 갱신한다. PC에서는 스킬 버튼에 올려만 두어도 맞는 칸이 보인다 */
function stepAim(now: number): void {
  const a = aimHold;
  if (state.phase !== 'explore' || state.turn === undefined || patternActive() || partyHold() || mapOpen || invOpen || isAsking()) {
    aimHold = null;
    setAimView(null);
    return;
  }
  if (a === null) {
    const B = exploreLayout(cssW, cssH).turn;
    const over = UI.touch ? null : hitTurnButton(B, mouseAt.x, mouseAt.y);
    const act = over === 'basic' || over === 'classSkill' || over === 'classSkill2' || over === 'weaponSkill' ? over : null;
    const sel = selectedMonster(state);
    const v = act === null || (act === 'classSkill2' && state.hero.classId === 'mage') ? null : aimOf(act, sel !== null ? { target: sel.id } : {});
    setAimView(v === null ? null : { ...v, cancel: false, hover: true });
    return;
  }
  const v = aimOf(a.act, aimWant(a));
  if (v === null) {
    aimHold = null;
    return;
  }
  if (now - a.since < AIM_MS && !a.moved) return;
  setAimView({ ...v, cancel: aimCancelled(a), hover: false });
}

/** 손을 뗐다: 겨눈 곳에 쓴다 */
function releaseAim(): void {
  const a = aimHold;
  aimHold = null;
  setAimView(null);
  if (a === null || aimCancelled(a)) return;
  const want = aimWant(a);
  const v = aimOf(a.act, want);
  if (v === null) return;
  if (a.act === 'basic' && !v.aim.ok && !a.moved && performance.now() - a.since >= AIM_MS) return; // 닿는 칸만 보고 놓았다
  if (a.act === 'basic' && !v.aim.ok && !a.moved && pending.length === 0 && !fpsBusy() && !partyHold() && stepCloser(v.aim.tiles)) return;
  if (a.moved && !v.aim.ok) {
    // 빗나간 자리에 놓았다: 쓰지 않고 까닭만 알려 준다
    toast(v.aim.why, 'info');
    return;
  }
  turnAct(a.act, want);
  if (a.act !== 'basic' && !settings.tips.includes('aim') && !a.moved && performance.now() - a.since < AIM_MS) {
    settings.tips.push('aim');
    saveSettings();
    toast(UI.touch ? '스킬 버튼을 길게 누른 채 화면으로 끌면 맞는 칸을 보고 고를 수 있습니다' : '스킬 키를 누르고 있으면 맞는 칸이 보입니다. 마우스로 옮기고 떼면 그 자리에 씁니다', 'info');
  }
}

function turnAct(act: TurnAction | 'wait', want?: { target?: number; tile?: number }): void {
  if (state.phase !== 'explore' || state.turn === undefined || pending.length > 0 || patternActive() || fpsBusy() || partyHold()) return;
  stopTravel();
  haptic('tap');
  if (act !== 'wait') guardChain = null;
  const h = state.hero;
  const t = state.turn;
  const now = performance.now();
  if (act === 'wait') {
    // 큰 공격이 지금 내 자리에 떨어진다: 막기 패턴
    const here = h.y * state.width + h.x;
    const wind = t.winds.find((w) => w.delay <= 0 && w.tiles.includes(here));
    if (wind === undefined || mySlot() !== undefined) {
      pending.push({ kind: 'wait' });
      return;
    }
    guardChain = null;
    beginGuard(wind);
    return;
  }
  if (act === 'basic') {
    const foe = finishTarget(state);
    if (foe !== null) {
      startFinish({ family: h.classId, big: defOf(state, foe).boss === true && state.training !== true, beat: (ang, at) => fpsFinishBeat(state, foe.id, ang, at) }, now, (grade) => {
        pending.push({ kind: 'tact', action: 'basic', target: foe.id, finish: grade });
        if (grade !== 'good') fpsBanner(grade === 'perfect' ? '완벽한 마무리!' : '마무리!', '#ffd24a');
      });
      return;
    }
  }
  if (act === 'classSkill2' && h.classId === 'mage') {
    const n = h.classSkills?.length ?? 0;
    if (n > 1) pending.push({ kind: 'selectSpell', index: ((h.spellSel ?? 0) + 1) % n });
  } else {
    const sel = selectedMonster(state);
    pending.push({ kind: 'tact', action: act, ...(want ?? (sel !== null ? { target: sel.id } : {})) });
  }
}

/** 눌러서 걷기: 처음 누를 때 바로 한 칸, 계속 누르면 이어서 걷는다. 적이 보이면 한 번에 한 칸만 */
const HOLD_FIRST_MS = 260;
const HOLD_STEP_MS = 150;
let stepAt = 0;
let stepDir: Dir | null = null;
/** 화면 기준 방향(위 앞 · 오른쪽 · 아래 뒤 · 왼쪽) → 지도 방향 */
const REL: Record<Dir, number> = { up: 0, right: 1, down: 2, left: 3 };
const screenDir = (d: Dir): Dir => relDir(state.turn?.facing ?? 'up', REL[d]);

/** 제자리에서 돌기 (턴을 쓰지 않는다): -1 왼쪽 · 1 오른쪽 */
function turnView(side: -1 | 1 | 2): void {
  if (state.turn === undefined || state.phase !== 'explore' || mapOpen || invOpen || pending.length > 1 || patternActive()) return;
  stopTravel();
  haptic('tap');
  // 이미 눌러 둔 돌기까지 이어서 센다
  const last = [...pending].reverse().find((c) => c?.kind === 'face');
  const from = last?.kind === 'face' ? last.dir : state.turn.facing;
  pending.push({ kind: 'face', dir: relDir(from, side === -1 ? 3 : side) });
}

function pressStep(dir: Dir, look = false): void {
  if (state.turn === undefined || state.phase !== 'explore' || mapOpen || invOpen || pending.length > 1 || patternActive() || partyHold()) return;
  stopTravel();
  guardChain = null;
  pending.push(look ? { kind: 'move', dir } : { kind: 'move', dir: screenDir(dir), keep: true });
  stepDir = look ? null : dir;
  stepAt = performance.now() + HOLD_FIRST_MS;
}

// ---- 칸을 눌러 걷기 · 몬스터 고르기 (v3.1) ---------------------------------------

let endSounded = false;
let travel: { x: number; y: number; at: number; stuck: number; px: number; py: number } | null = null;

/** 자동 탐험 중: 이미 가 본 끝 칸들과 처음부터 알던 것들 */
let roaming: { done: Set<number>; known: Set<string>; hp: number; floor: number | undefined } | null = null;

function stopTravel(): void {
  travel = null;
  roaming = null;
  setTravelPath([]);
}

/** 이 칸까지 걸어간다 (자동 탐험은 이어진다) */
function walkTo(x: number, y: number): boolean {
  const path = findPath(x, y);
  if (path === null) return false;
  travel = { x, y, at: 0, stuck: 0, px: state.hero.x, py: state.hero.y };
  setTravelPath(path);
  return true;
}

/** 저절로 걸을 수 있는 때인가. 아니면 까닭을 알려 준다 */
function canWalk(): boolean {
  if (state.turn === undefined || state.phase !== 'explore' || patternActive() || partyHold()) return false;
  if (!inDanger(state)) return true;
  toast('적이 가까이 있어 저절로 걸을 수 없다', 'err');
  haptic('err');
  return false;
}

/** 자동 탐험 (G): 안 가 본 가장 가까운 곳으로. 적이나 새로운 것이 보이면 멈춘다 */
function toggleRoam(): void {
  if (roaming !== null) return stopTravel();
  if (!canWalk()) return;
  stopTravel();
  haptic('tap');
  roaming = { done: new Set(), known: new Set(finds(state).keys()), hp: state.hero.hp, floor: state.floor };
  roamOn();
}
function roamOn(): void {
  const R = roaming;
  if (R === null) return;
  for (;;) {
    const goal = nextFrontier(state, R.done);
    if (goal === null) {
      const gate = spikeGate(state, R.done);
      if (gate !== null) {
        const at = gate[gate.length - 1];
        if (at !== undefined && walkTo(at % state.width, Math.floor(at / state.width))) return;
        stopTravel();
        toast('가시 바닥이 길을 막고 있다. 구멍이 붉지 않을 때 건너세요', 'info');
        return;
      }
      const stairs = knownPlace(state, 'stairs') !== null;
      const exit = knownPlace(state, 'exit') !== null;
      stopTravel();
      toast(`걸어갈 수 있는 곳은 다 둘러봤다${stairs || exit ? ` · 지도에서 ${stairs ? '계단' : ''}${stairs && exit ? '이나 ' : ''}${exit ? '탈출구' : ''}를 고르세요` : ''}`, 'info');
      return;
    }
    R.done.add(goal);
    if (walkTo(goal % state.width, Math.floor(goal / state.width))) return;
  }
}
/** 새로 보인 것이 있거나 다쳤으면 자동 탐험을 멈춘다 */
function roamStops(): boolean {
  const R = roaming;
  if (R === null) return false;
  if (state.hero.hp < R.hp || state.floor !== R.floor) {
    stopTravel();
    return true;
  }
  for (const [key, text] of finds(state)) {
    if (R.known.has(key)) continue;
    stopTravel();
    toast(text, 'gold');
    haptic('ok');
    return true;
  }
  return false;
}

/** 지도에서 아는 곳으로 걸어간다 */
function goPlace(what: Place): void {
  const p = knownPlace(state, what);
  if (p === null || !canWalk()) return;
  stopTravel();
  mapOpen = false;
  if (p.sure && walkTo(p.x, p.y)) return;
  // 정확한 자리를 모르거나 길이 끊겨 있다: 갈 수 있는 데까지
  const i = nearestTo(state, p.x, p.y);
  const h = state.hero;
  if (i === null || i === h.y * state.width + h.x) return void toast('여기서 이어지는 길을 아직 모른다. 둘레를 더 살펴보세요', 'info');
  walkTo(i % state.width, Math.floor(i / state.width));
  if (!p.sure) toast('탈출구 근처까지 걸어간다', 'info');
}

/** 지도: 크게 볼지와 밀어 옮긴 만큼 (열 때마다 내 자리로) */
let mapLook: MapLook = { big: null, dx: 0, dy: 0 };
let mapDrag: { id: number; x: number; y: number; moved: boolean } | null = null;
function openMap(): void {
  mapOpen = true;
  mapLook = { big: null, dx: 0, dy: 0 };
  mapDrag = null;
}

/** 지도 화면을 눌렀다 (밀지 않고 뗐을 때) */
function onMapDown(x: number, y: number): void {
  const b = mapView(cssW, cssH, state, mapLook).btns.find((q) => inRect(q.r, x, y));
  if (b !== undefined) {
    if (!b.on) return;
    haptic('tap');
    if (b.id === 'close') mapOpen = false;
    else if (b.id === 'zoom') mapLook = { big: !mapView(cssW, cssH, state, mapLook).big, dx: 0, dy: 0 };
    else if (b.id !== 'explore') goPlace(b.id);
    else if (canWalk()) {
      mapOpen = false;
      if (roaming === null) toggleRoam();
    }
    return;
  }
  const at = mapTileAt(cssW, cssH, state, mapLook, x, y);
  if (at === null) {
    mapOpen = false;
    return;
  }
  if (!canWalk()) return;
  const direct = walkable(state, at.y * state.width + at.x) ? findPath(at.x, at.y) : null;
  const near = direct !== null ? at.y * state.width + at.x : nearestTo(state, at.x, at.y, 3);
  if (near === null) return void toast('아직 갈 수 없는 곳이다', 'info');
  stopTravel();
  mapOpen = false;
  walkTo(near % state.width, Math.floor(near / state.width));
}

/** 탐험 중 작은 지도 왼쪽의 자동 탐험 단추 */
function roamRect(): Rect {
  const r = radarRect(cssW, cssH);
  const w = UI.touch ? 74 : 96;
  return { x: r.x - w - 8, y: r.y, w, h: UI.touch ? 44 : 36 };
}
const roamShown = (): boolean =>
  trainingCtx === null && state.turn !== undefined && state.phase === 'explore' && !mapOpen && !invOpen && !patternActive() && openSite(state) === null && openGoblinShop(state) === null && (roaming !== null || !inDanger(state));

// ---- 화면을 밀어 돌아보기 · 싸울 때 적 따라보기 · 예상 피해 (v6.8) -------------------------

/** 화면을 누르고 있다: 옆으로 밀면 돌고, 그냥 떼면 그 자리를 누른 것이다 */
let lookDrag: { id: number; x0: number; y0: number; used: boolean } | null = null;

/** 이때가 지나면 앞이 비었는지 보고 적 쪽으로 돈다 (0이면 안 함) */
let followAt = 0;
let wasDanger = false;
function stepFollow(now: number): void {
  const danger = inDanger(state);
  if (danger && !wasDanger && followAt === 0) followAt = now + 260; // 갑자기 나타났다
  wasDanger = danger;
  if (followAt === 0 || now < followAt) return;
  if (!settings.follow || !danger || state.turn === undefined || state.phase !== 'explore') {
    followAt = 0;
    return;
  }
  if (fpsBusy() || patternActive() || partyHold() || pending.length > 0 || aimHold !== null || lookDrag !== null || mapOpen || invOpen) return;
  followAt = 0;
  const h = state.hero;
  const [fx, fy] = DIR_VEC[state.turn.facing];
  const foes = state.monsters
    .filter((m) => m.alive && m.active && m.regroup <= 0 && Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 5 && hasLineOfSight(state, h.x, h.y, m.x, m.y))
    .map((m) => ({ m, d: Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)), front: (m.x - h.x) * fx + (m.y - h.y) * fy >= Math.max(1, Math.abs((m.x - h.x) * fy - (m.y - h.y) * fx)) }))
    .sort((a, b) => a.d - b.d || Number(b.front) - Number(a.front) || a.m.id - b.m.id);
  // 앞에 가까운 적이 있으면 그대로 둔다
  if (foes.length === 0 || foes.some((q) => q.front && q.d <= Math.max(2, foes[0].d))) return;
  pending.push({ kind: 'face', dir: dirTo(foes[0].m.x, foes[0].m.y) });
}

/** 닿는 적이 없는데 공격을 짧게 눌렀다: 가장 가까운 적에게 한 칸 다가간다 */
function stepCloser(tiles: readonly number[]): boolean {
  if (tiles.some((i) => state.ground?.[i] === G_BARREL || state.tiles[i] === TILE_CRACK)) return false;
  const h = state.hero;
  const sel = selectedMonster(state);
  const far = (m: { x: number; y: number }): number => Math.abs(m.x - h.x) + Math.abs(m.y - h.y);
  const foes = state.monsters.filter((m) => m.alive && m.active && isVisible(state, m.x, m.y)).sort((a, b) => Number(b === sel) - Number(a === sel) || far(a) - far(b));
  for (const m of foes) {
    const path = findPath(m.x, m.y);
    if (path === null || path.length < 2) continue;
    pending.push({ kind: 'move', dir: dirTo(path[0] % state.width, Math.floor(path[0] / state.width)) });
    guardChain = null;
    if (!settings.tips.includes('closer')) {
      settings.tips.push('closer');
      saveSettings();
      toast('닿는 적이 없으면 공격 버튼이 가까운 적에게 한 칸 다가갑니다', 'info');
    }
    return true;
  }
  return false;
}

/** 층 목표를 이뤘다: 위험하지 않을 때 보상을 고르게 한다. 미루면 스무 턴 뒤에 다시 묻는다 */
let boonLater = -1;
let boonBusy = false;
function stepBoon(): void {
  const t = state.turn;
  if (t === undefined || (state.hero.boons ?? 0) <= 0) {
    boonLater = -1;
    return;
  }
  if (boonBusy || state.phase !== 'explore' || inDanger(state) || isAsking() || invOpen || mapOpen || patternActive() || partyHold() || fpsBusy() || pending.length > 0 || openSite(state) !== null || openGoblinShop(state) !== null || t.n < boonLater) return;
  stopTravel();
  held.length = 0;
  pad = null;
  boonBusy = true;
  const mine = state;
  void askChoice({
    title: '층 목표 달성! 보상을 고르세요',
    lines: [],
    choices: BOONS.map((b) => ({ label: b.name, sub: b.desc })),
    cancel: '나중에 고른다',
  }).then((pick) => {
    boonBusy = false;
    if (state !== mine) return;
    boonLater = (state.turn?.n ?? 0) + (pick === null ? 20 : 1);
    if (pick !== null) {
      pending.push({ kind: 'boon', pick: BOONS[pick].id });
      haptic('ok');
    }
  });
}

/** 예상 피해: 판이 달라졌을 때만 다시 셈한다 */
let foreseenFor = '';
function stepForecast(): void {
  const t = state.turn;
  const live = t !== undefined && state.phase === 'explore' && !patternActive() && !fpsBusy() && !mapOpen && !invOpen && inDanger(state) && state.duel === undefined;
  if (!live) {
    if (foreseenFor !== '') setForecast(new Map());
    foreseenFor = '';
    return;
  }
  const h = state.hero;
  const sel = selectedMonster(state)?.id;
  const key = `${state.floor ?? 0}/${t.n}/${h.x},${h.y}/${t.facing}/${h.weaponIdx}/${h.hp}/${sel ?? -1}/${state.monsters.reduce((a, m) => (m.alive && m.active ? (a * 31 + m.hp * 7 + m.x * 131 + m.y) | 0 : a), 0)}`;
  if (key === foreseenFor) return;
  foreseenFor = key;
  setForecast(forecastBasic(state, sel));
}

const findPath = (tx: number, ty: number): number[] | null => walkPath(state, tx, ty);

const dirTo = (x: number, y: number): Dir => {
  const dx = x - state.hero.x;
  const dy = y - state.hero.y;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
};

/** 발밑이나 앞에 있는 것과 상호작용. 계단은 내려갈지 먼저 묻는다 */
function interactNow(): void {
  const what = interactTarget(state);
  if (what === null || pending.length > 0 || partyHold()) return;
  stopTravel();
  if (what.kind !== 'stairs') {
    pending.push({ kind: 'interact' });
    return;
  }
  const from = state.floor;
  const party = mySlot() !== undefined;
  void askChoice({
    title: what.label,
    lines: ['아래로 갈수록 적이 강하고 전리품이 좋습니다. 한 번 내려가면 올라올 수 없고, 탈출구는 그 층에서 다시 열려야 합니다.'],
    choices: [party ? { label: '함께 내려가자고 한다', sub: '동료도 좋다고 하면 내려간다 (모두 계단 다섯 칸 안)' } : { label: '내려간다', sub: '체력을 12% 회복한다' }],
    cancel: '아직 둘러본다',
  }).then((pick) => {
    if (pick === 0 && state.floor === from) pending.push({ kind: 'descend' });
  });
}

/** 처음 보는 지형을 한 번씩만 알려 준다 */
const GROUND_TIP: Readonly<Record<string, string>> = {
  [G_SPIKE]: '가시 바닥: 네 턴마다 솟는다. 구멍이 붉어지면 물러나세요. 적도 다칩니다',
  [G_PIT]: '구덩이: 적을 걷어차(V · 차기 버튼) 떨어뜨리세요. 직접 뛰어내리면 아래층으로 갑니다',
  [G_OIL]: '기름: 불이 닿으면 여섯 턴 동안 타오른다. 적을 꾀어 들이세요',
  [G_BARREL]: '폭발통: 걸어서 밀고, 때리면 한 턴 뒤 터진다. 걷어차면 굴러가 부딪히면 터집니다',
  [G_STAIRS]: '계단: 아래층은 더 위험하고 전리품이 좋다. 탈출할지 내려갈지 고르세요',
  [G_PILLAR]: '뼈 기둥: 왕의 함성을 막아 준다. 왕과 나 사이에 두고 숨거나, 걷어차서 왕 쪽으로 쓰러뜨리세요',
  [G_BRAZIER]: '화로: 앞에서 불을 피우면 둘레가 환해지고 처음 한 번 체력을 회복한다. 불 켜진 화로를 걷어차면 앞으로 불이 쏟아집니다',
  spikes: '지렛대: 바라보고 당기면 이 층의 가시가 멈춘다. 다시 당기면 움직입니다',
  gate: '지렛대: 바라보고 당겨 보세요. 어딘가의 숨은 방이 열립니다',
  bell: '종: 울리면 나를 모르는 적이 종 앞으로 몰려온다. 함정 곁으로 꾀어 보세요',
  tablet: '새긴 지도: 바라보고 읽으면 둘레와 계단이 지도에 표시됩니다',
  crack: '금 간 벽: 때리거나 걷어차면 무너진다. 뒤에 숨은 방이 있습니다',
  calm: '적이 아직 나를 모른다. 등 뒤에서 치면 피해가 두 배입니다. 어두운 곳에서는 눈에 잘 띄지 않아요',
  tour: '순찰: 방과 방 사이를 도는 적이다. 숨어서 지나 보내거나 길목에서 기습하세요',
  goal: '층 목표: 이루면 보상 하나를 고릅니다. 꼭 해야 하는 것은 아니니 체력을 보고 정하세요',
  hall: '판단하는 방: 앞에서 상호작용하면 규칙을 읽을 수 있다. 읽기만 하면 아무 일도 없습니다',
};

/** 파티 던전에 처음 들어왔을 때 한 번만 */
function partyTip(): void {
  if (settings.tips.includes('party')) return;
  settings.tips.push('party');
  saveSettings();
  toast('함께하는 던전: 내 행동은 바로 나가고, 둘 다 행동하면 적이 움직입니다', 'info');
  toast('적이 보일 때만 서로 10초까지 기다립니다. 시간이 지나면 막기로 넘어가요', 'info');
}

/** 처음 만나는 편성은 대처법을 한 번 알려 준다 (그 뒤로는 기록에만 남는다) */
function squadTip(id: string, text: string): void {
  const key = `sq_${id}`;
  if (settings.tips.includes(key)) return;
  settings.tips.push(key);
  saveSettings();
  toast(text, 'info');
}

function terrainTips(): void {
  if (state.turn === undefined || state.ground === undefined || state.phase !== 'explore') return;
  const seen = settings.tips;
  const h = state.hero;
  const tell = (key: string): boolean => {
    if (seen.includes(key)) return false;
    seen.push(key);
    saveSettings();
    toast(GROUND_TIP[key], 'info');
    return true;
  };
  for (let y = Math.max(0, h.y - 3); y <= Math.min(state.height - 1, h.y + 3); y++) {
    for (let x = Math.max(0, h.x - 3); x <= Math.min(state.width - 1, h.x + 3); x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const g = state.ground[i];
      if ((g !== 0 && g !== G_BRAZIER_LIT && tell(String(g))) || (state.tiles[i] === TILE_CRACK && tell('crack'))) return;
    }
  }
  for (const d of state.devices ?? []) if (Math.max(Math.abs(d.fx - h.x), Math.abs(d.fy - h.y)) <= 3 && isVisible(state, d.fx, d.fy) && tell(d.kind)) return;
  for (const m of state.monsters) {
    if (!m.alive || !isVisible(state, m.x, m.y)) continue;
    if (m.trait !== undefined && !seen.includes(`sq_t_${m.trait}`)) return squadTip(`t_${m.trait}`, `정예 「${TRAITS[m.trait].name}」: ${TRAITS[m.trait].desc}`);
    if (!m.active && m.tour !== undefined && tell('tour')) return;
  }
  for (const q of state.sites) if (isRoomKind(q.kind) && Math.max(Math.abs(q.x - h.x), Math.abs(q.y - h.y)) <= 3 && isVisible(state, q.x, q.y) && tell('hall')) return;
  if (state.goal !== undefined && state.goal.done !== true && state.goal.spots.some((q) => isVisible(state, q.x, q.y)) && tell('goal')) return;
  if (!seen.includes('calm') && state.monsters.some((m) => m.alive && !m.active && m.mood !== undefined && isVisible(state, m.x, m.y))) tell('calm');
}

/** 지도 칸을 눌렀다: 몬스터면 고르고(이미 고른 몬스터면 공격), 빈칸이면 걸어간다 */
function tapTile(sx: number, sy: number): void {
  if (state.turn === undefined) return;
  const h = state.hero;
  const hitId = fpsMonsterAt(sx, sy);
  const m = hitId === null ? undefined : state.monsters[hitId];
  if (m !== undefined) {
    const again = selectedMonster(state)?.id === m.id;
    selectMonster(m.id);
    stopTravel();
    const next = Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 1;
    if (next || again) turnAct('basic');
    else haptic('tap');
    return;
  }
  // 바로 앞의 횃불 · 화로 · 지렛대를 눌렀다
  const front = frontTarget(state);
  if (front !== null && front.kind !== 'oil' && Math.abs(sx / cssW - 0.5) < 0.16 && sy > cssH * 0.2 && sy < cssH * 0.72) return interactNow();
  // 화면 밖 적 화살표: 그쪽으로 돈다
  const cue = fpsCueAt(sx, sy);
  if (cue !== null) return turnView(cue);
  selectMonster(-1);
  const at = fpsTileAt(state, sx, sy);
  if (at === null) return;
  if (at.x === h.x && at.y === h.y) {
    interactNow();
    return;
  }
  if (groundAt(state, at.x, at.y) === G_BARREL) {
    // 폭발통: 원거리 무기는 쏘고, 바로 앞이면 친다. 멀면 그쪽을 바라본다
    const d = Math.max(Math.abs(at.x - h.x), Math.abs(at.y - h.y));
    const w = currentWeapon(h);
    if ((w.ranged || w.dmgType === 'magic') && d <= 5) pending.push({ kind: 'tact', action: 'basic', tile: at.y * state.width + at.x });
    else if (Math.abs(at.x - h.x) + Math.abs(at.y - h.y) === 1) pending.push({ kind: 'face', dir: dirTo(at.x, at.y) }, { kind: 'tact', action: 'basic', tile: at.y * state.width + at.x });
    else pending.push({ kind: 'face', dir: dirTo(at.x, at.y) });
    return;
  }
  const path = findPath(at.x, at.y);
  if (path === null || path.length === 0) {
    // 아직 못 본 곳: 그쪽으로 한 칸
    pressStep(dirTo(at.x, at.y), true);
    return;
  }
  if (inDanger(state)) {
    // 적이 보이면 누를 때마다 한 칸씩만
    pressStep(dirTo(path[0] % state.width, Math.floor(path[0] / state.width)), true);
    return;
  }
  travel = { x: at.x, y: at.y, at: 0, stuck: 0, px: h.x, py: h.y };
  setTravelPath(path);
}

/** 자동 걷기의 다음 한 칸 (적이 보이거나 길이 막히면 멈춘다) */
function travelCmd(): Cmd {
  if (travel === null || state.turn === undefined) return null;
  const h = state.hero;
  const now = performance.now();
  if (now < travel.at) return null;
  if (mapOpen || invOpen || inDanger(state) || openSite(state) !== null || openGoblinShop(state) !== null) {
    stopTravel();
    return null;
  }
  if (roaming !== null && roamStops()) return null;
  travel.stuck = h.x === travel.px && h.y === travel.py ? travel.stuck + 1 : 0;
  travel.px = h.x;
  travel.py = h.y;
  const path = travel.stuck > 3 ? null : findPath(travel.x, travel.y);
  if (path === null || path.length === 0) {
    if (roaming !== null) {
      travel = null;
      roamOn();
    } else stopTravel();
    return null;
  }
  setTravelPath(path);
  travel.at = now + HOLD_STEP_MS;
  return { kind: 'move', dir: dirTo(path[0] % state.width, Math.floor(path[0] / state.width)) };
}

function toggleSprint(): void {
  if (state.phase !== 'explore' || state.turn !== undefined) return;
  pending.push({ kind: 'sprint', on: !state.hero.sprint });
}

// ---- 인벤토리 ----------------------------------------------------------------

/** 인벤토리 화면 위쪽 여백 (로비에서는 탭 줄) */
function invTop(): number {
  return isLobby() ? lobbyLayout(cssW, cssH).top : 0;
}

/** 로비에서는 바로 적용하고 저장, 던전에서는 다음 틱에 sim으로 보낸다 */
function invCmd(cmd: Exclude<Cmd, null>): void {
  if (cmd.kind === 'drop') inv.revealed.add(cmd.itemId);
  if (isLobby()) {
    applyLobbyCmd(state, cmd);
    const stash = accessibleContainer(state);
    if (stash !== undefined) for (const it of stash.items) inv.revealed.add(it.id);
    for (const ev of state.events) handleEvent(ev);
    saveLobby();
  } else {
    pending.push(cmd);
  }
}

/** 창고 정렬 기준을 바꾸고 바로 적용한다 */
function setStashSort(next: SortSpec, msg: string): void {
  inv.sort = next;
  settings.stashSort = sortToString(next);
  saveSettings();
  inv.page = 0;
  inv.sel = null;
  const stash = accessibleContainer(state);
  if (stash !== undefined && stash.kind === 'stash' && sortActive(next)) stash.items = sortItems(stash.items, next);
  saveLobby();
  toast(msg, 'info');
}

function onInventoryDown(x: number, y: number, touch: boolean): void {
  if (inv.sortOpen) {
    const sh = hitSortPanel(state, inv, cssW, cssH, invTop(), x, y);
    if (sh === null) {
      inv.sortOpen = false;
      return;
    }
    const cur = inv.sort;
    switch (sh.kind) {
      case 'sortKey': {
        const on = cur.keys.includes(sh.key);
        const keys = on ? cur.keys.filter((k) => k !== sh.key) : [...cur.keys, sh.key];
        setStashSort({ ...cur, keys }, on ? `정렬에서 뺐다: ${SORT_LABEL[sh.key]}` : `정렬 ${keys.length}순위: ${SORT_LABEL[sh.key]}`);
        return;
      }
      case 'sortStat': {
        const on = cur.stat === sh.stat && cur.keys.includes('stat');
        const keys = on ? cur.keys.filter((k) => k !== 'stat') : cur.keys.includes('stat') ? cur.keys : [...cur.keys, 'stat' as const];
        setStashSort({ keys, stat: on ? null : sh.stat }, on ? `정렬에서 뺐다: ${sortStatLabel(sh.stat)}` : `${sortStatLabel(sh.stat)} 옵션이 높은 순으로 정렬`);
        return;
      }
      case 'sortClear':
        setStashSort({ keys: [], stat: null }, '정렬 끔: 들어온 순서대로 둔다');
        return;
      case 'sortInside':
        return;
    }
  }
  const hit = invPointerDown(state, inv, cssW, cssH, invTop(), x, y, touch);
  switch (hit.kind) {
    case 'close':
      invOpen = false;
      return;
    case 'takeAll':
      for (const cmd of takeAllCmds(state, inv)) invCmd(cmd);
      return;
    case 'storeAll':
      storeAllToStash();
      return;
    case 'sort': {
      // 정렬 창을 열고 닫는다. 기준은 여러 개를 켜고 끌 수 있고, 켜 두면 새 물건이 들어와도 계속 그 기준으로 정렬된다
      const stash = accessibleContainer(state);
      if (stash === undefined || stash.kind !== 'stash') return;
      inv.sortOpen = !inv.sortOpen;
      return;
    }
    case 'filter':
      inv.filter = hit.cat;
      inv.page = 0;
      inv.sel = null;
      return;
    case 'tidy':
      invCmd({ kind: 'tidy' });
      return;
    case 'page':
      inv.page = Math.max(0, inv.page + hit.delta);
      return;
    case 'select':
      return;
    case 'action': {
      const a = actionsFor(state, inv)[hit.index];
      if (a === undefined) return;
      if (a.cmd.kind === 'split') {
        const item = selectedItem(state, inv.sel);
        const total = item === null ? 0 : stackCount(item);
        const itemId = a.cmd.itemId;
        closePopup(inv);
        if (item === null || total <= 1) return;
        if (total === 2) {
          invCmd({ kind: 'split', itemId, count: 1 });
          inv.sel = null;
          return;
        }
        const half = Math.floor(total / 2);
        void askText({
          title: `${itemBase(item).name} 나누기 (1 ~ ${total - 1}개)`,
          placeholder: String(half),
          initial: String(half),
          numeric: true,
          maxLength: 2,
        }).then((v) => {
          if (v === null || v === '') return;
          const n = Math.floor(Number(v));
          if (!Number.isFinite(n) || n < 1 || n >= total) {
            toast(`1 ~ ${total - 1} 사이의 숫자를 입력하세요`, 'err');
            return;
          }
          invCmd({ kind: 'split', itemId, count: n });
          inv.sel = null;
        });
        return;
      }
      invCmd(a.cmd);
      if (a.cmd.kind !== 'equip') inv.sel = null;
      closePopup(inv);
      return;
    }
    case 'none':
      inv.sel = null;
      return;
  }
}

function onInventoryUp(): void {
  const cmd = invPointerUp(state, inv, cssW, cssH, invTop(), performance.now());
  if (cmd === null) return;
  invCmd(cmd);
  inv.sel = null;
  closePopup(inv);
}

// ---- 입력 ------------------------------------------------------------------
const KEY_DIRS: Record<string, Dir> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};
const held: Dir[] = [];
/** 마우스로 화면을 누르고 있는 이동 (PC) */
let pointer: { id: number; x: number; y: number } | null = null;
/** 가상 방향 패드를 누르고 있는 손가락 (터치) */
let pad: { id: number; dir: Dir | null } | null = null;
let swipe: { id: number; x0: number; y0: number; used: boolean } | null = null;
/** 로비·인벤토리를 다루는 손가락 하나 (다른 손가락은 무시) */
let primaryId: number | null = null;
/** 포인터 이벤트를 현재 캔버스 실제 표시 영역(전체화면·소수점 DPR 포함)에 1:1 정확히 변환한다 */
function pointerPos(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const rw = Math.max(1, rect.width);
  const rh = Math.max(1, rect.height);
  return { x: ((e.clientX - rect.left) * cssW) / rw, y: ((e.clientY - rect.top) * cssH) / rh };
}

function inventoryActive(): boolean {
  return (isLobby() && lobbyTab === 'gear') || (invOpen && state.phase === 'explore');
}

window.addEventListener('keydown', (e) => {
  if (isAsking() || isTyping() || isAdOpen()) return; // 입력 창·채팅칸에 쓰는 중이면 게임 키를 쓰지 않는다
  if (patternActive()) {
    // 1인칭 패턴: 방향키 · WASD · Space
    const d = PATTERN_KEYS[e.code];
    e.preventDefault();
    if (d !== undefined && !e.repeat) patternInput(d, performance.now());
    else if ((e.code === 'Space' || e.code === 'KeyC' || e.code === 'Enter') && !e.repeat) patternPress(performance.now());
    return;
  }
  // [ADMIN_HOOK] F9: 운영자 콘솔 토글 · 열려 있으면 Esc로 닫기
  if (isAdminNow()) {
    if (e.code === 'F9' && !e.repeat) {
      e.preventDefault();
      adminUi.open = !adminUi.open;
      return;
    }
    if (adminUi.open) {
      if (e.code === 'Escape' || e.code === 'Backspace') {
        e.preventDefault();
        adminUi.open = false;
      }
      return;
    }
  }
  if (classTutorial !== null && !e.repeat) {
    if (e.code === 'Escape') {
      e.preventDefault();
      closeClassTutorial();
      return;
    }
    if (classTutorial.defensePaused) unpauseTutorialDefense();
  }
  if (!e.repeat && closeCheckCard()) {
    e.preventDefault();
    return;
  }
  if (isLobby() && workshopUi.reveal !== null) {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
      e.preventDefault();
      if (!isRevealDone(workshopUi.reveal, performance.now())) workshopUi.reveal.skipped = true;
      else workshopUi.reveal = null;
    }
    return;
  }
  if (isLobby() && statAllocOpen) {
    if (e.code === 'Escape' || e.code === 'Backspace') closeStatAlloc();
    return;
  }
  if (isLobby() && sortieModal.open) {
    if (e.code === 'Escape' || e.code === 'Backspace') {
      sortieModal = { open: false, soloOverride: false };
    } else if (e.code === 'Enter' && !e.repeat) {
      confirmSortieLaunch();
    } else if (e.code === 'Digit1') {
      selectDungeonTheme('dungeon');
    } else if (e.code === 'Digit2') {
      selectDungeonTheme('castle');
    } else if (e.code === 'Digit3') {
      selectDungeonTheme('inferno');
    }
    return;
  }
  if (isLobby() && faceUi.open) {
    if (e.code === 'Escape' || e.code === 'Backspace') faceUi.open = false;
    return;
  }
  if (isLobby() && questPopupOpen) {
    if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyJ') questPopupOpen = false;
    return;
  }
  if (isLobby() && e.code === 'KeyJ' && !newsUi.open && document.activeElement?.tagName !== 'INPUT') {
    closeGoldWorkshop();
    questPopupOpen = true;
    return;
  }
  if (isLobby() && newsUi.open) {
    if (e.code === 'Escape' || e.code === 'Backspace') newsUi.open = false;
    else if (e.code === 'ArrowDown' || e.code === 'PageDown') newsUi.scroll += e.code === 'PageDown' ? 300 : 60;
    else if (e.code === 'ArrowUp' || e.code === 'PageUp') newsUi.scroll = Math.max(0, newsUi.scroll - (e.code === 'PageUp' ? 300 : 60));
    return;
  }
  if (isLobby() && maintenanceOn()) return;
  if (isLobby()) {
    if (lobbyTab === 'home' && lobbyTutorial !== null && !e.repeat) {
      if (e.code === 'Escape' || e.code === 'Backspace') {
        closeLobbyTutorial(true);
        return;
      }
      if (e.code === 'ArrowRight') {
        if (lobbyTutorial.stepIdx + 1 >= LOBBY_TUTORIAL_STEPS.length) {
          closeLobbyTutorial(true);
          toast('로비 가이드 완료! 이제 던전으로 출정해 보세요', 'gold');
        } else {
          lobbyTutorial.stepIdx++;
        }
        return;
      }
      if (e.code === 'ArrowLeft') {
        lobbyTutorial.stepIdx = Math.max(0, lobbyTutorial.stepIdx - 1);
        return;
      }
    }
    if (e.code === 'Enter' && !e.repeat) triggerLobbyEnter();
    // 1~6: 홈 카드 순서 (직업 · 창고 · 은신처 | 상인 · 거래 · 소셜), 0: 옵션
    if (lobbyTab === 'codex' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      turnCodex(e.code === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (e.code === 'Digit7' && !e.repeat) {
      toggleCodex();
      return;
    }
    const keys: Record<string, LobbyTab> = { Digit0: 'options' };
    LOBBY_TABS.forEach((t, i) => (keys[`Digit${i + 1}`] = t));
    const t = keys[e.code];
    if (t !== undefined) setLobbyTab(t);
    if (e.code === 'Escape' || e.code === 'Backspace') {
      // 상인 하나를 열어 둔 상태면 상인 목록으로, 아니면 홈으로
      if (lobbyTab === 'merchant' && merch.open) merch = { ...merch, open: false, companion: null };
      else setLobbyTab('home');
    }
    return;
  }
  if (guest !== null && guest.stage === 'joining') return;
  if (watching()) {
    if (e.code === 'Tab' || e.code === 'ArrowRight') {
      e.preventDefault();
      cycleWatch(1);
    } else if (e.code === 'ArrowLeft') cycleWatch(-1);
    else if (e.code === 'Escape') leaveEndedRun();
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (watchableMates() > 0 && (e.code === 'KeyW' || e.code === 'Tab')) {
      e.preventDefault();
      startWatch();
      return;
    }
    if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
      e.preventDefault();
      leaveEndedRun();
    }
    return;
  }
  if (state.phase === 'downed') {
    if (e.code === 'KeyM') mapOpen ? (mapOpen = false) : openMap();
    else if (e.code === 'Escape') mapOpen = false;
    return;
  }
  if (state.phase === 'combat') {
    const isSpace = e.code === 'Space' || e.key === ' ';
    if (isSpace) e.preventDefault();
    if (e.repeat) return;
    if (isSpace) {
      onTap(true);
      return;
    }
    switch (e.code) {
      // 스왑 R · 행동 Q W E F [2026-12-13 QA: Q W E R 순서로 맞춤]
      case 'KeyR':
        onSwap();
        break;
      case 'ArrowLeft':
      case 'KeyA': {
        e.preventDefault();
        const mck = isMeleePatternDefense(state) ? currentCheck() : null;
        if (mck !== null && !judgeFor(mck).sent) {
          if (meleeDefense === null || meleeDefense.checkId !== mck.id || meleeDefense.startTick !== mck.startTick) meleeDefense = createMeleeDefense(state, mck);
          const res = meleeDefenseKey(meleeDefense, meleeDefenseArena(cssW, cssH, isDefenseWindowless()), 'left', performance.now());
          applyMeleeDefenseResult(res, mck);
          break;
        }
        const ck = isRangedDefense(state) ? currentCheck() : null;
        if (ck !== null) {
          if (rangedDodge === null || rangedDodge.checkId !== ck.id || rangedDodge.startTick !== ck.startTick) rangedDodge = createRangedDodge(ck);
          stepRangedDodgeKey(rangedDodge, -0.34, 0);
        } else {
          onSwipe('left');
        }
        break;
      }
      case 'ArrowRight':
      case 'KeyD': {
        e.preventDefault();
        const mck = isMeleePatternDefense(state) ? currentCheck() : null;
        if (mck !== null && !judgeFor(mck).sent) {
          if (meleeDefense === null || meleeDefense.checkId !== mck.id || meleeDefense.startTick !== mck.startTick) meleeDefense = createMeleeDefense(state, mck);
          const res = meleeDefenseKey(meleeDefense, meleeDefenseArena(cssW, cssH, isDefenseWindowless()), 'right', performance.now());
          applyMeleeDefenseResult(res, mck);
          break;
        }
        const ck = isRangedDefense(state) ? currentCheck() : null;
        if (ck !== null) {
          if (rangedDodge === null || rangedDodge.checkId !== ck.id || rangedDodge.startTick !== ck.startTick) rangedDodge = createRangedDodge(ck);
          stepRangedDodgeKey(rangedDodge, 0.34, 0);
        } else {
          onSwipe('right');
        }
        break;
      }
      case 'ArrowUp':
      case 'KeyZ': {
        e.preventDefault();
        const ck = e.code === 'ArrowUp' && isRangedDefense(state) ? currentCheck() : null;
        if (ck !== null) {
          if (rangedDodge === null || rangedDodge.checkId !== ck.id || rangedDodge.startTick !== ck.startTick) rangedDodge = createRangedDodge(ck);
          stepRangedDodgeKey(rangedDodge, 0, -0.34);
        } else {
          heroStepMove('approach');
        }
        break;
      }
      case 'ArrowDown':
      case 'KeyS': {
        const ck = isRangedDefense(state) ? currentCheck() : null;
        if (ck !== null) {
          e.preventDefault();
          if (rangedDodge === null || rangedDodge.checkId !== ck.id || rangedDodge.startTick !== ck.startTick) rangedDodge = createRangedDodge(ck);
          stepRangedDodgeKey(rangedDodge, 0, 0.34);
        } else if (groggyReady() && state.hero.classId === 'barbarian') {
          e.preventDefault();
          triggerGroggyHit(85);
        } else if (e.code === 'ArrowDown') {
          e.preventDefault();
          heroStepMove('retreatStep');
        }
        break;
      }
      case 'KeyC':
        heroStepMove('retreatStep');
        break;
      case 'Digit1':
        useItem('potion');
        break;
      case 'Digit2':
        useThrowable();
        break;
      case 'KeyQ':
        if (scrollbookUsable()) startWheelHold('KeyQ');
        else heroAction(0, true);
        break;
      case 'KeyW':
        heroAction(1, true);
        break;
      case 'KeyE':
        if (scrollbookUsable()) startWheelHold('KeyE');
        else heroAction(2, true);
        break;
      case 'KeyF':
        heroAction(3, true);
        break;
      case 'KeyX':
        retreatOrForfeit();
        break;
      case 'Escape':
        if (spellWheel !== null) closeSpellWheel(null);
        else if (trainingCtx !== null) finishTraining(trainingCtx.onboarding === true);
        break;
    }
    return;
  }
  // 던전 인벤토리: E 또는 Esc로 닫는다 (v1.1.1, E가 발밑 상호작용보다 먼저)
  if (invOpen && (e.code === 'KeyE' || e.code === 'Escape')) {
    e.preventDefault();
    if (!e.repeat) {
      invOpen = false;
      inv.drag = null;
    }
    return;
  }
  // 탐험: 마법사는 Q를 누르고 있으면 스크롤북 휠 (탐험 중에도 다음 주문을 미리 고른다)
  if (e.code === 'KeyQ' && !e.repeat && state.turn === undefined && scrollbookUsable() && openSite(state) === null && openGoblinShop(state) === null) {
    openSpellWheel('key', 'KeyQ');
    return;
  }
  if (e.code === 'Escape' && spellWheel !== null) {
    closeSpellWheel(null);
    return;
  }
  // 고블린 상인 창: 숫자 키(1~5)로 구매하고 Esc로 닫는다
  if (openGoblinShop(state) !== null && !mapOpen && !invOpen) {
    const gm = openGoblinShop(state);
    const digit = /^Digit([1-5])$/.exec(e.code);
    if (digit !== null && gm !== null) {
      const off = gm.offers[Number(digit[1]) - 1];
      if (off !== undefined) pending.push({ kind: 'goblinBuy', offerId: off.id });
      return;
    }
    if (e.code === 'Escape') {
      pending.push({ kind: 'goblinClose' });
      return;
    }
  }
  // 이벤트 선택지: 숫자 키로 고르고 Esc로 지나간다
  if (openSite(state) !== null && !mapOpen && !invOpen) {
    const digit = /^Digit([1-4])$/.exec(e.code);
    if (digit !== null) {
      const n = Number(digit[1]) - 1;
      const site = openSite(state);
      const count = site === null ? 0 : siteOptions(state, site).length;
      if (n < count) chooseSite(n >= count - 1 ? -1 : n);
      return;
    }
    if (e.code === 'Escape') {
      chooseSite(-1);
      return;
    }
  }
  // 탐험 상호작용 (F · 적이 없을 때는 E와 Space도): 발밑 상자·시체·이벤트·미믹
  if (!mapOpen && !invOpen && openSite(state) === null && openGoblinShop(state) === null && (e.code === 'KeyF' || (e.code === 'Space' && !inDanger(state) && frontTarget(state) === null))) {
    if (interactTarget(state) !== null) {
      e.preventDefault();
      if (!e.repeat) interactNow();
      return;
    }
  }
  // 턴제 행동
  if (state.turn !== undefined && !mapOpen && !invOpen && (e.code === 'KeyQ' || e.code === 'KeyE')) {
    if (!e.repeat) turnView(e.code === 'KeyQ' ? -1 : 1);
    return;
  }
  if (state.turn !== undefined && !mapOpen && !invOpen) {
    const act = TURN_KEYS[e.code];
    if (act !== undefined) {
      e.preventDefault();
      if (act === 'wait') turnAct(act);
      else if (!e.repeat) pressSkill(act, e.code, null, mouseAt.x, mouseAt.y);
      return;
    }
  }
  if (e.code === 'KeyG' && !e.repeat && state.turn !== undefined && trainingCtx === null && !invOpen && openSite(state) === null && openGoblinShop(state) === null) {
    if (roaming !== null || canWalk()) {
      mapOpen = false;
      toggleRoam();
    }
    return;
  }
  if (state.duel !== undefined && (e.code === 'KeyM' || e.code === 'KeyJ' || e.code === 'KeyB' || e.code === 'KeyI')) return;
  if (e.code === 'KeyM') {
    mapOpen ? (mapOpen = false) : openMap();
    invOpen = false;
    return;
  }
  if (e.code === 'KeyJ') {
    questTrackOpen = !questTrackOpen;
    return;
  }
  if (e.code === 'KeyB' || e.code === 'KeyI') {
    invOpen = !invOpen;
    mapOpen = false;
    return;
  }
  if (e.code === 'Escape' && aimHold !== null) {
    aimHold = null;
    setAimView(null);
    return;
  }
  if (e.code === 'Escape') {
    if (trainingCtx !== null && !mapOpen && !invOpen) {
      leaveTraining();
      return;
    }
    mapOpen = false;
    invOpen = false;
    return;
  }
  const dir = KEY_DIRS[e.code];
  if (dir !== undefined) {
    e.preventDefault();
    if (!held.includes(dir)) {
      held.push(dir);
      pressStep(dir);
    }
    return;
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (!e.repeat) toggleSprint();
    return;
  }
  if (e.code === 'Digit1') useItem('potion');
  if (e.code === 'Digit2') useThrowable();
  if (e.code === 'KeyR') pending.push({ kind: 'swap' });
});

window.addEventListener('keyup', (e) => {
  if (patternActive()) patternRelease(performance.now());
  if (aimHold !== null && aimHold.code === e.code) {
    releaseAim();
    return;
  }
  if (wheelHold !== null && e.code === wheelHold.code) {
    // 짧게 눌렀다: 예전처럼 Q 비전탄 · E 무기 스킬
    window.clearTimeout(wheelHold.timer);
    const code = wheelHold.code;
    wheelHold = null;
    heroAction(code === 'KeyQ' ? 0 : 2, true);
    return;
  }
  if (spellWheel !== null && spellWheel.via === 'key' && e.code === spellWheel.code) {
    closeSpellWheel(spellWheel.hover);
    return;
  }
  if ((e.code === 'Space' || e.key === ' ') && warriorCharge !== null && warriorCharge.pointerId === -1) {
    const sc = Math.round(warriorChargeProgress(performance.now()) * 100);
    warriorCharge = null;
    triggerGroggyHit(sc);
    return;
  }
  const dir = KEY_DIRS[e.code];
  if (dir === undefined) return;
  const i = held.indexOf(dir);
  if (i >= 0) held.splice(i, 1);
});

// ---- 전체화면 ----------------------------------------------------------------

function showHint(text: string): void {
  toast(text, 'info');
}

function isFullscreen(): boolean {
  const d = document as Document & { webkitFullscreenElement?: Element | null };
  return (document.fullscreenElement ?? d.webkitFullscreenElement ?? null) !== null;
}

/** 브라우저 주소창·탭을 숨기고 게임만 꽉 채운다. 휴대폰은 가로로 고정까지 시도한다 */
/**
 * PC 전체화면에서 ESC가 전체화면을 풀지 않게 잡는다 [2026-12-13 QA: 인벤토리를 ESC로 닫는 사람이 많다].
 * 크롬·엣지만 된다 (Keyboard Lock API). 잡힌 동안 전체화면을 나가려면 ESC를 길게 누르거나 전체화면 버튼을 누른다.
 */
function lockEscape(): void {
  if (UI.touch) return;
  const kb = (navigator as Navigator & { keyboard?: { lock?: (keys?: string[]) => Promise<void> } }).keyboard;
  if (kb?.lock === undefined) return;
  kb.lock(['Escape']).catch(() => undefined);
}

function unlockEscape(): void {
  const kb = (navigator as Navigator & { keyboard?: { unlock?: () => void } }).keyboard;
  try {
    kb?.unlock?.();
  } catch {
    // 미지원 브라우저 무시
  }
}

function toggleFullscreen(): void {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const d = document as Document & { webkitExitFullscreen?: () => void };
  if (isFullscreen()) {
    unlockEscape();
    if (document.exitFullscreen !== undefined) void document.exitFullscreen().catch(() => undefined);
    else d.webkitExitFullscreen?.();
    return;
  }
  if (el.requestFullscreen !== undefined) {
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => {
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (UI.touch && o.lock !== undefined) o.lock('landscape').catch(() => undefined);
        lockEscape();
      })
      .catch(() => showHint('전체화면을 쓸 수 없는 브라우저예요. 공유 → 홈 화면에 추가로 앱처럼 열어 주세요'));
    return;
  }
  if (el.webkitRequestFullscreen !== undefined) {
    el.webkitRequestFullscreen();
    return;
  }
  // 아이폰 사파리는 웹 페이지 전체화면을 막아 둔다: 홈 화면에 추가하면 전체화면 앱으로 열린다
  showHint('아이폰은 공유 → 홈 화면에 추가로 열면 전체화면이 됩니다');
}

function onLobbyDown(x: number, y: number, touch: boolean): void {
  if (workshopUi.reveal !== null) {
    if (!isRevealDone(workshopUi.reveal, performance.now())) workshopUi.reveal.skipped = true;
    else workshopUi.reveal = null;
    return;
  }
  if (statAllocOpen) return onStatAllocDown(x, y);
  if (sortieModal.open) {
    const sh = hitSortieModal(cssW, cssH, x, y);
    if (sh.kind === 'close') {
      sortieModal = { open: false, soloOverride: false };
      haptic('tap');
    } else if (sh.kind === 'theme') {
      selectDungeonTheme(sh.t);
      haptic('tap');
    } else if (sh.kind === 'difficulty') {
      selectDifficulty(sh.d);
      haptic('tap');
    } else if (sh.kind === 'launch') {
      confirmSortieLaunch();
    }
    return;
  }
  if (newsUi.open) return onNewsDown(x, y);
  if (faceUi.open) return onFacesDown(x, y);
  if (questPopupOpen) {
    const rows = questRows();
    const qh = hitQuestPopup(cssW, cssH, rows, x, y);
    if (qh === null || qh.kind === 'close') questPopupOpen = false;
    else if (qh.kind === 'complete') {
      completeQuest(rows[qh.index].merchantId as MerchantId);
    }
    return;
  }
  if (maintenanceOn()) return onMaintDown(x, y);
  if (lobbyTab === 'home' && lobbyTutorial !== null) {
    const lh = hitLobbyTutorial(cssW, cssH, partyView(), charCanClaimSupply(), account !== null, x, y);
    if (lh === 'skip') {
      closeLobbyTutorial(true);
      haptic('tap');
      return;
    }
    if (lh === 'prev') {
      lobbyTutorial.stepIdx = Math.max(0, lobbyTutorial.stepIdx - 1);
      haptic('tap');
      return;
    }
    if (lh === 'next') {
      if (lobbyTutorial.stepIdx + 1 >= LOBBY_TUTORIAL_STEPS.length) {
        closeLobbyTutorial(true);
        toast('로비 가이드 완료! 이제 던전으로 출정해 보세요', 'gold');
      } else {
        lobbyTutorial.stepIdx++;
      }
      haptic('tap');
      return;
    }
    if (lh === 'bar') return;
  }
  const chrome = hitLobbyChrome(cssW, cssH, lobbyTab, x, y, account !== null);
  if (chrome !== null) {
    if (chrome.kind === 'enter') triggerLobbyEnter();
    else if (chrome.kind === 'login') {
      if (account === null) void runOnline((a) => a.signIn());
    }
    else if (chrome.kind === 'fullscreen') toggleFullscreen();
    else if (chrome.kind === 'options') setLobbyTab(lobbyTab === 'options' ? 'home' : 'options');
    else if (chrome.kind === 'news') openNews();
    else if (chrome.kind === 'codex') toggleCodex();
    else if (chrome.kind === 'quest') {
      closeGoldWorkshop();
      questPopupOpen = true;
    }
    else setLobbyTab('home');
    return;
  }
  switch (lobbyTab) {
    case 'home':
      onHomeDown(x, y);
      return;
    case 'options':
      onOptionsDown(x, y);
      return;
    case 'class': {
      const advNow = currentAdv();
      const hit = hitClassTab(cssW, cssH, state.hero.classId, classView, x, y, { listMode: classListMode, save: advNow, draft: advDraft !== null, page: advPage });
      if (hit === null) return;
      if (hit.kind !== 'stat') statSel = null;
      switch (hit.kind) {
        case 'mode':
          classListMode = hit.mode;
          return;
        case 'advPick':
          pickAdventurer(hit.slot);
          return;
        case 'faceOpen':
          openFaceWindow();
          return;
        case 'advDelete':
          deleteAdventurer();
          return;
        case 'allocOpen':
          openStatAlloc(null);
          return;
        case 'readBooks':
          advReadBooks(hit.book);
          return;
        case 'page':
          advPage++;
          return;
        case 'spellSlot': {
          const id = advNow?.spells[hit.index];
          if (id !== undefined) advToggleSkill(id);
          else toast('아래 목록에서 주문(마법사 계열 스킬)을 눌러 스크롤북에 등록하세요', 'info');
          return;
        }
        case 'class':
          switchClass(hit.id);
          return;
        case 'perk':
          if (advNow !== null) advTogglePerk(hit.id);
          else togglePerk(hit.id);
          return;
        case 'skill':
          if (advNow !== null) advToggleSkill(hit.id);
          else toggleSkill(hit.id);
          return;
        case 'view':
          classView = hit.view;
          advPage = 0;
          return;
        case 'stat':
          if (advNow !== null && classListMode === 'adv') return void openStatAlloc(hit.key);
          statSel = statSel === hit.key ? null : hit.key;
          return;
        case 'skillSlot': {
          if (advNow !== null) {
            const id = advNow.skills[hit.index];
            if (id !== undefined) advToggleSkill(id);
            else toast('아래 목록에서 스킬을 눌러 넣으세요 (스킬 서적을 읽으면 목록에 열린다)', 'info');
            return;
          }
          const cur = classSkillsOf(profile, state.hero.classId);
          const id = cur[hit.index];
          if (id !== undefined) toggleSkill(id);
          else if (state.hero.classId === 'mage') toast('아래 목록에서 주문을 눌러 스크롤북에 등록하세요 · 던전에서 「주문 바꿈」(4번 키)으로 고를 수 있다', 'info');
          else toast(`아래 목록에서 스킬을 눌러 넣으세요 (2번째 칸은 Lv ${classSkillLevel(state.hero.classId, 1)}에 열리는 스킬부터)`, 'info');
          return;
        }
        case 'slot': {
          if (advNow !== null) {
            const id = advNow.perks[hit.index];
            if (id !== undefined) advTogglePerk(id);
            else if (hit.index >= perkSlots(advLevel(advNow))) toast('아직 잠긴 퍽 칸이다 · 레벨을 올리면 열린다', 'info');
            return;
          }
          const cur = classPerks(profile, state.hero.classId);
          const id = cur[hit.index];
          if (id !== undefined) togglePerk(id);
          else if (hit.index >= perkSlots(classLevel(profile, state.hero.classId))) toast('아직 잠긴 퍽 칸이다 · 레벨을 올리면 열린다', 'info');
          return;
        }
        case 'none':
          return;
      }
      return;
    }
    case 'hideout': {
      const hInfo = hideoutInfo();
      const hit = hitHideout(cssW, cssH, x, y, hideoutTab, hideoutTrainPage, hInfo);
      if (hit === null) return;
      if (hit.kind === 'tab') {
        hideoutTab = hit.tab;
        return;
      }
      if (hit.kind === 'forgeSel') {
        forgeUi.selId = hit.itemId;
        return;
      }
      if (hit.kind === 'forgePage') {
        forgeUi.page = hit.page;
        return;
      }
      if (hit.kind === 'forgeEnhance') {
        doForgeEnhance(hit.itemId);
        return;
      }
      if (hit.kind === 'forgeInfusePick') {
        forgeUi.infusionSel = hit.id;
        return;
      }
      if (hit.kind === 'forgeInfuseDo') {
        doForgeInfuse(hit.itemId, hit.id);
        return;
      }
      if (hit.kind === 'forgeMode') {
        forgeUi.mode = hit.mode;
        return;
      }
      if (hit.kind === 'forgeCraftSel') {
        forgeUi.craftBaseId = hit.baseId;
        return;
      }
      if (hit.kind === 'forgeCraftPage') {
        forgeUi.craftPage = hit.page;
        return;
      }
      if (hit.kind === 'forgeCraftDo') {
        doForgeCraft(hit.baseId);
        return;
      }
      if (hit.kind === 'alchemySel') {
        alchemySel = hit.id;
        return;
      }
      if (hit.kind === 'alchemyCraftDo') {
        doCraftVoidPouch(hit.id);
        return;
      }
      if (hit.kind === 'trainPage') {
        const maxPage = Math.max(0, Math.ceil(TRAIN_KEYS.length / 5) - 1);
        hideoutTrainPage = Math.max(0, Math.min(maxPage, hideoutTrainPage + hit.delta));
        return;
      }
      if (hit.kind === 'upgrade') upgradeFacility(hit.id);
      else if (hit.kind === 'harvest') harvestHerbs();
      else {
        const t = TRAIN_INFO[hit.key];
        const lv = trainLevel(profile.trainXp[hit.key] ?? 0);
        toast(`${t.name} Lv ${lv.level} (현재 ${trainCurrentText(hit.key, lv.level)}): ${t.per} · 오르는 법: ${t.how}`, 'info');
      }
      return;
    }
    case 'gear':
      onInventoryDown(x, y, touch);
      return;
    case 'merchant': {
      const hit = hitMerchant(state, merch, merchInfo(performance.now()), cssW, cssH, x, y);
      if (hit === null) {
        if (merch.open && merch.companion !== null) {
          const ca = merchCompanionArea(cssW, cssH);
          const ch = hitCompanions(ca.area, ca.s, { ...companionsInfo(performance.now()), sel: merch.companion }, x, y, false);
          if (ch !== null) onCompanionHit(ch);
        }
        return;
      }
      switch (hit.kind) {
        case 'back':
          merch = { ...merch, open: false, companion: null };
          return;
        case 'companion':
          companionSel = hit.id;
          merch = { ...merch, open: true, companion: hit.id };
          return;
        case 'merchant':
          merch = { ...merch, open: true, companion: null };
          if (merch.merchant !== hit.id) {
            const firstSel = hit.id === 'jeweler' ? (JEWEL_RECIPES[0]?.baseId ?? null) : null;
            const keepService = merch.mode === 'service' && merchantServiceOf(hit.id) !== null;
            merch = { ...merch, merchant: hit.id, mode: keepService ? 'service' : 'buy', page: 0, sel: firstSel };
            workshopUi.selId = null;
            workshopUi.page = 0;
          }
          return;
        case 'craft':
          craftJewel();
          return;
        case 'mode':
          merch = { ...merch, mode: hit.mode, page: 0, sel: null };
          if (hit.mode === 'service') {
            workshopUi.selId = null;
            workshopUi.page = 0;
          }
          return;
        case 'service':
          handleServiceHit(hit.hit);
          return;
        case 'select':
          merch.sel = hit.key;
          return;
        case 'page':
          merch.page = Math.max(0, merch.page + hit.delta);
          return;
        case 'buy':
          merchBuy();
          return;
        case 'sell':
          merchSell();
          return;
        case 'sellValuables':
          sellValuables();
          return;
        case 'quest':
          if (merch.merchant !== 'jeweler') completeQuest(merch.merchant);
          return;
        case 'adRestock':
          adRestock();
          return;
        case 'daily':
          claimDaily();
          return;
      }
      return;
    }
    case 'trade':
      onTradeDown(x, y);
      return;
    case 'social':
      onSocialDown(x, y);
      return;
    case 'codex':
      onCodexDown(x, y);
      return;
  }
}

// [ADMIN_HOOK] 운영자 권한 판정 · 컨텍스트 · 테스트 액션 실행
function isAdminNow(): boolean {
  return isAdminAccount(account, serverStatus);
}

function adminContext(): AdminUiContext {
  const inLobby = isLobby();
  const inCombat = !inLobby && guest === null && state.encounter !== null && state.phase === 'combat';
  const inRealRun = !inLobby && trainingCtx === null && guest === null && state.phase !== 'dead' && state.phase !== 'escaped';
  return {
    where: inLobby ? 'lobby' : inCombat ? 'combat' : 'explore',
    lobbyTab,
    inRun: inRealRun,
    inCombat,
    accountName: account?.name ?? '',
    accountUid: account?.uid ?? '',
    flags: adminFlags,
  };
}

function adminPushItemsToStash(built: { items: Item[]; nextItemId: number }, label: string): void {
  const stash = accessibleContainer(state);
  if (stash === undefined) return void toast('로비 창고를 찾을 수 없다', 'err');
  state.nextItemId = built.nextItemId;
  for (const it of built.items) {
    inv.revealed.add(it.id);
    pushStacked(stash.items, it);
  }
  saveLobby();
  haptic('ok');
  toast(`[GM] ${label} (${built.items.length}개 창고 지급)`, 'gold');
}

function runAdminAction(id: AdminActionId): void {
  if (!isAdminNow()) {
    adminUi.open = false;
    return;
  }
  const cls = state.hero.classId;
  switch (id) {
    case 'gold100k':
      profile = { ...profile, gold: profile.gold + 100000 };
      saveProfile(profile);
      haptic('ok');
      toast('[GM] +100,000G 지급 완료', 'gold');
      return;
    case 'goldZero':
      profile = { ...profile, gold: 0 };
      saveProfile(profile);
      toast('[GM] 보유 골드 0G 초기화', 'info');
      return;
    case 'classLv20':
      profile = adminWithClassLevel(profile, cls, true);
      saveProfile(profile);
      if (isLobby()) openLobby(cls, lobbyTab);
      haptic('ok');
      toast(`[GM] ${CLASSES[cls].name} Lv 30 (MAX) 적용`, 'gold');
      return;
    case 'classLv1':
      profile = adminWithClassLevel(profile, cls, false);
      saveProfile(profile);
      if (isLobby()) openLobby(cls, lobbyTab);
      toast(`[GM] ${CLASSES[cls].name} Lv 1 초기화`, 'info');
      return;
    case 'allClassLv20':
      profile = adminWithAllClassesMax(profile);
      saveProfile(profile);
      if (isLobby()) openLobby(cls, lobbyTab);
      haptic('ok');
      toast('[GM] 전 직업 Lv 30 (MAX) 적용', 'gold');
      return;
    case 'trainMax':
      profile = adminWithTrainMax(profile);
      saveProfile(profile);
      refreshCamp();
      haptic('ok');
      toast('[GM] 훈련 스킬 10종 Lv 30 (MAX) 적용', 'gold');
      return;
    case 'hideoutMax':
      profile = adminWithHideoutLevel(profile, true);
      saveProfile(profile);
      refreshCamp();
      haptic('ok');
      toast('[GM] 은신처 12종 Lv 5 (MAX) 적용', 'gold');
      return;
    case 'hideoutZero':
      profile = adminWithHideoutLevel(profile, false);
      saveProfile(profile);
      refreshCamp();
      toast('[GM] 은신처 12종 Lv 0 초기화', 'info');
      return;
    case 'merchantsMax':
      profile = adminWithMerchantsMax(profile);
      saveProfile(profile);
      haptic('ok');
      toast('[GM] 상인 5인 우호도 Lv 3 + 재입고 완료', 'gold');
      return;
    case 'restockAll':
      profile = adminRestockMerchants(profile);
      goldSinks = adminRefillCratesAndBlessing(goldSinks);
      saveProfile(profile);
      saveGoldSinks(goldSinks);
      haptic('ok');
      toast('[GM] 상인 즉시 재입고 · 암시장 상자 3/3 충전', 'gold');
      return;
    case 'resetBlessingCd':
      goldSinks = { ...goldSinks, blessingCooldown: 0 };
      saveGoldSinks(goldSinks);
      toast('[GM] 출정 축복 쿨타임 0 초기화', 'ok');
      return;
    case 'resetTutorials':
      settings.seenClassTutorials = [];
      settings.onboardingDone = false;
      saveSettings();
      toast('[GM] 직업 튜토리얼·온보딩 기록 초기화 완료', 'info');
      return;
    case 'giveMaterials':
      adminPushItemsToStash(buildAdminMaterials(state.nextItemId, 20), '전체 재료 15종 ×20');
      return;
    case 'giveConsumables':
      adminPushItemsToStash(buildAdminConsumables(state.nextItemId), '물약·열쇠·투척 소모품');
      return;
    case 'giveKitUnique':
      adminPushItemsToStash(buildAdminClassKit(state.nextItemId, cls, 'unique'), `${CLASSES[cls].name} 유일한 풀세트`);
      return;
    case 'giveKitRare':
      adminPushItemsToStash(buildAdminClassKit(state.nextItemId, cls, 'rare'), `${CLASSES[cls].name} 매우희귀 풀세트`);
      return;
    case 'giveArtifacts':
      adminPushItemsToStash(buildAdminAllArtifacts(state.nextItemId), '전용 유물 12종 전체');
      return;
    case 'giveBossCraft':
      adminPushItemsToStash(buildAdminAllBossCraft(state.nextItemId), '보스 테마 제작 11종 전체');
      return;
    case 'giveJewelSets':
      adminPushItemsToStash(buildAdminAllJewelSets(state.nextItemId), '장신구 4세트(12종) 전체');
      return;
    case 'giveUniqueBag': {
      const bag = addToStash((c) => makeItem(c, 'expeditionPack', 'unique'));
      if (bag !== null) {
        saveLobby();
        haptic('ok');
        toast('[GM] 유일한 원정대 배낭(72칸) 지급 완료', 'gold');
      }
      return;
    }
    case 'enhanceWornMax': {
      const prevFps = new Map<EquipSlot, string>();
      for (const sl of EQUIP_SLOTS) {
        if (sl === 'bag' || sl === 'pouch') continue;
        const it = state.equipment[sl];
        if (it !== null) prevFps.set(sl, itemFingerprint(it));
      }
      const n = adminEnhanceWornMax(state);
      let insUpdated = false;
      for (const [sl, prevFp] of prevFps) {
        const it = state.equipment[sl];
        if (it !== null) {
          const nextGs = refreshInsuredAfterReroll(goldSinks, cls, sl, it, prevFp);
          if (nextGs !== goldSinks) {
            goldSinks = nextGs;
            insUpdated = true;
          }
        }
      }
      if (insUpdated) saveGoldSinks(goldSinks);
      recomputeHero(state);
      saveLobby();
      haptic('ok');
      toast(`[GM] 장착 장비 ${n}개 즉시 +3 정련 완료`, 'gold');
      return;
    }
    case 'clearStash': {
      const stash = accessibleContainer(state);
      if (stash !== undefined) {
        stash.items = [];
        saveLobby();
        toast('[GM] 창고를 모두 비웠다', 'info');
      }
      return;
    }
    case 'toggleGod':
      adminFlags.godMode = !adminFlags.godMode;
      if (adminFlags.godMode) applyAdminGodMode(state, adminFlags);
      haptic('tap');
      toast(`[GM] 무적 모드 ${adminFlags.godMode ? 'ON' : 'OFF'}`, adminFlags.godMode ? 'gold' : 'info');
      return;
    case 'toggleOneHit':
      adminFlags.oneHitKill = !adminFlags.oneHitKill;
      haptic('tap');
      toast(`[GM] 원킬 모드 ${adminFlags.oneHitKill ? 'ON' : 'OFF'}`, adminFlags.oneHitKill ? 'gold' : 'info');
      return;
    case 'fullHeal':
      state.hero.hp = state.hero.maxHp;
      state.hero.stamina = state.hero.derived.staminaMax;
      state.hero.debuffs = [];
      haptic('ok');
      toast('[GM] 체력·스태미나 100% 회복 및 디버프 해제', 'ok');
      return;
    case 'readyAndCds':
      adminResetHeroCombat(state);
      haptic('ok');
      toast('[GM] 행동 게이지 100% · 모든 쿨타임 초기화', 'ok');
      return;
    case 'forceGroggy':
      if (adminForceGroggy(state)) {
        haptic('ok');
        toast('[GM] 선두 적 즉시 그로기 발동!', 'gold');
      } else toast('전투 중인 적이 없다', 'err');
      return;
    case 'enemyHp1':
      if (adminSetEnemyHp1(state)) {
        haptic('ok');
        toast('[GM] 선두 적 HP를 1로 만들었다', 'gold');
      } else toast('전투 중인 적이 없다', 'err');
      return;
    case 'teleportBoss': {
      const bname = adminTeleportToBoss(state);
      if (bname !== null) {
        adminUi.open = false;
        haptic('ok');
        toast(`[GM] 보스 「${bname}」 앞으로 즉시 이동!`, 'gold');
      } else toast('탐험 중 살아있는 보스를 찾지 못했다', 'err');
      return;
    }
    case 'revealMap':
      adminRevealEntireMap(state);
      haptic('ok');
      toast('[GM] 던전 지도 전체를 밝혔다 (M으로 확인)', 'ok');
      return;
    case 'fillPouch': {
      const added = adminFillGoldPouch(state);
      toast(`[GM] 골드 주머니 +${added}G 충전`, 'gold');
      return;
    }
    case 'instantEscape':
      if (!isLobby() && trainingCtx === null && guest === null && state.phase !== 'dead' && state.phase !== 'escaped') {
        state.encounter = null;
        state.phase = 'escaped';
        state.endReason = '운영자 즉시 탈출';
        adminUi.open = false;
        finalizeRun();
        toast('[GM] 즉시 탈출 완료 (전리품·골드 정산)', 'gold');
      }
      return;
  }
}

// ---- 도감과 업적 (v6.4) --------------------------------------------------------

const NO_RECORDS = emptyRecords();
const myRecords = (): Records => profile.records ?? NO_RECORDS;
let readyMemo: { of: Records; n: number } | null = null;
/** 받을 수 있는 업적 보상 수 (기록이 바뀔 때만 다시 센다) */
function featsReady(): number {
  const of = myRecords();
  if (readyMemo?.of !== of) readyMemo = { of, n: featReady(of).length };
  return readyMemo.n;
}
/** 창고와 입고 있는 장비를 도감에 적는다 (사거나 바꿔 온 것도 들어가게) */
function noteOwned(): void {
  const now = myRecords();
  const next = noteItems(now, [...lobbyInventoryItems(), ...Object.values(state.equipment), ...adventurersOf(profile).flatMap((a) => (a === null ? [] : Object.values(a.loadout)))]);
  if (next === now) return;
  profile = { ...profile, records: next };
  saveProfile(profile);
}
function toggleCodex(): void {
  if (lobbyTab === 'codex') {
    setLobbyTab('home');
    return;
  }
  noteOwned();
  openCodex(myRecords());
  setLobbyTab('codex');
}
function onCodexDown(x: number, y: number): void {
  const act = hitCodex(cssW, cssH, myRecords(), x, y);
  haptic('tap');
  if (act === null) return;
  if (act.kind === 'wear') {
    profile = { ...profile, records: wearTitle(myRecords(), act.id) };
    const t = titleOf(profile.records);
    toast(t === '' ? '칭호를 뗐다' : `칭호 「${t}」${josa(t, '을', '를').slice(t.length)} 달았다. 채팅과 파티, 결투에서도 보인다`, 'ok');
    saveProfile(profile);
    tellFace();
    return;
  }
  const got = claimFeats(myRecords(), act.ids);
  if (got.gold <= 0) return;
  // 업적에 딸린 초상화도 함께 열린다
  const faces = got.next.got.slice(myRecords().got.length).flatMap((id) => faceOfFeat(id) ?? []);
  profile = { ...profile, gold: profile.gold + got.gold, records: got.next, ...(faces.length > 0 ? { faces: openFaces(profile.faces, faces.map((f) => f.id)) } : {}) };
  saveProfile(profile);
  for (const f of faces) toast(`초상화 「${f.name}」이(가) 열렸다 · 로비의 초상을 눌러 바꿀 수 있다`, 'gold');
  sfx('item');
  haptic('ok');
  toast(`업적 보상 +${got.gold}G`, 'gold');
}
/** 던전 안: 방금 이룬 업적과 연구를 알린다 */
function tellRecords(): void {
  if (trainingCtx !== null) return;
  const n = noteRecords(myRecords(), state);
  for (const f of n.feats) toast(`업적 달성! 「${f.name}」 · 돌아가서 도감에서 +${f.gold}G`, 'gold');
  if (n.feats.length > 0) {
    sfx('extra');
    haptic('ok');
  }
  for (const k of n.studied) toast(`도감 연구 완료: ${MONSTERS[k].name}`, 'ok');
}
function bookNews(n: ReturnType<typeof settleRecords>['news']): string {
  const out: string[] = [];
  if (n.feats.length > 0) out.push(`업적 달성: ${n.feats.map((f) => f.name).join(', ')}`);
  if (n.studied > 0) out.push(`연구 완료 ${n.studied}종`);
  if (n.fresh > 0) out.push(`도감 새 기록 ${n.fresh}개`);
  return out.join(' · ');
}

// ---- 초상화 (v6.5) -------------------------------------------------------------

/** 파티원이 고른 초상화 (uid별, 연결이 새로 이어지면 다시 받는다) */
const mateFaces = new Map<string, number>();
/** 파티원이 단 칭호 (업적 id) */
const mateTitles = new Map<string, string>();
const titleOfMember = (uid: string): string => (account !== null && uid === account.uid ? titleOf(profile.records) : titleText(mateTitles.get(uid)));
function noteMate(uid: string, m: { n: number; w?: string }): void {
  mateFaces.set(uid, cleanFace(m.n));
  mateTitles.set(uid, typeof m.w === 'string' ? m.w.slice(0, 16) : '');
}
const faceOfMember = (uid: string): number | undefined => (account !== null && uid === account.uid ? ((trainingCtx?.lobby ?? state).hero.adv?.portrait ?? 0) : mateFaces.get(uid));

/** 내가 고른 초상화를 연결된 파티원에게 알린다 */
function tellFace(): void {
  const p = social.party;
  if (p === null || account === null || link === null) return;
  const n = (trainingCtx?.lobby ?? state).hero.adv?.portrait ?? 0;
  for (const u of p.members) if (u !== account.uid && linkOpen(u)) link.send(u, { t: 'face', n, w: profile.records?.title ?? '' });
}
function faceInfo(now: number): FaceInfo {
  return {
    now,
    cur: state.hero.adv?.portrait ?? 0,
    faces: profile.faces,
    records: myRecords(),
    adsLeft: Math.max(0, AD_DAILY_LIMIT.face - (adsToday(profile, todayKey()).face ?? 0)),
    adTest: adProviderName() === 'test',
    signedIn: account !== null,
  };
}
function openFaceWindow(): void {
  if (needAdventurer() || state.hero.adv === undefined) return;
  faceUi = { open: true, sel: state.hero.adv.portrait ?? 0, pose: 0 };
  haptic('tap');
}
function onFacesDown(x: number, y: number): void {
  const hit = hitFaces(cssW, cssH, x, y);
  if (hit === null) return;
  haptic('tap');
  if (hit.kind === 'close') faceUi.open = false;
  else if (hit.kind === 'pick') faceUi = { ...faceUi, sel: hit.id, pose: 0 };
  else if (hit.kind === 'pose') faceUi.pose = hit.pose < 0 ? (faceUi.pose + 1) % 4 : hit.pose;
  else faceAct(faceUi.sel);
}
/** 큰 버튼: 가진 것은 쓰고, 광고로 여는 것은 광고를, 업적으로 여는 것은 업적 화면을 연다 */
function faceAct(id: number): void {
  const f = FACES[id];
  const adv = state.hero.adv;
  if (f === undefined || adv === undefined) return;
  if (ownsFace(profile.faces, id, myRecords().got)) {
    const a = adventurerAt(profile, adv.slot);
    if (a === null || adv.portrait === id) return;
    adv.portrait = id;
    profile = withAdventurer(profile, adv.slot, { ...a, portrait: id });
    saveProfile(profile);
    tellFace();
    toast(`초상화를 「${f.name}」(으)로 바꿨다`, 'ok');
    haptic('ok');
    return;
  }
  if (f.get.kind === 'feat') {
    faceUi.open = false;
    noteOwned();
    setLobbyTab('codex');
    showFeat(f.get.feat);
    return;
  }
  if (f.get.kind !== 'ad') return;
  const today = todayKey();
  if ((adsToday(profile, today).face ?? 0) >= AD_DAILY_LIMIT.face) return void toast('오늘은 더 볼 수 없다 (내일 다시)', 'err');
  void showRewarded('face', `초상화 「${f.name}」`).then((ok) => {
    if (!ok) return;
    const v = addFaceView(profile.faces, id);
    profile = { ...withAdUse(profile, today, 'face'), faces: v.next };
    saveProfile(profile);
    if (!v.opened) return;
    sfx('item');
    haptic('ok');
    toast(`초상화 「${f.name}」이(가) 열렸다!`, 'gold');
  });
}

// ---- 로비 홈 · 옵션 -----------------------------------------------------------

function homeInfo(now: number, sb: ReturnType<typeof socialBadges>): HomeInfo {
  const h = state.hero;
  const stash = accessibleContainer(state);
  const equipCount = EQUIP_SLOTS.filter((s2) => s2 !== 'pouch' && state.equipment[s2] !== null).length;
  const lobbyItems = lobbyInventoryItems();
  const questsReady = MERCHANT_IDS.filter((id) => {
    const st = profile.merchants[id];
    const q = currentQuest(id, st);
    return q !== null && questDone(st, q, lobbyItems);
  }).length;
  return {
    now,
    classId: h.classId,
    hp: h.maxHp,
    armorPct: h.gear.armorPct,
    equipCost: h.gear.equipCost,
    equipCount,
    bagUsed: usedCells(state.bag),
    bagCap: bagCapacity(state),
    stashCount: stash?.items.length ?? 0,
    runs: profile.runs,
    escapes: profile.escapes,
    signedIn: account !== null,
    onlineFriends: social.friends.filter((f) => f.status === 'accepted' && f.online).length,
    badges: { social: sb.friends + sb.chat + sb.party, trade: tradeBadge(), merchant: questsReady, hideout: herbStored(profile.hideout), class: advPointsNow() },
    questsReady,
    party: partyView(),
    chat: homeChat(),
    news: homeNews(),
    level: levelOf(charXpNow()),
    charName: state.hero.adv !== undefined ? state.hero.adv.name : '모험가 없음 (만들어 주세요)',
    title: titleOf(profile.records),
    advPortrait: state.hero.adv?.portrait,
    difficulty: social.party !== null && account !== null && social.party.leader !== account.uid ? partyDiff : settings.difficulty,
    dungeonTheme: social.party !== null && account !== null && social.party.leader !== account.uid ? partyTheme : settings.dungeonTheme,
    perkCount: charPerksNow().length,
    perkSlots: perkSlots(levelOf(charXpNow()).level),
    skills: charSkillsNow(),
    perks: charPerksNow(),
    loadoutSel: homeLoadoutSel,
    xpBoost: profile.xpBoost,
    hideoutLine: hideoutLine(),
    canClaimSupply: charCanClaimSupply(),
    ...(() => {
      const ws = goldWorkshopSummary(goldSinks, insureKey(), state.equipment);
      return { workshopNote: ws.text, workshopActive: ws.active };
    })(),
  };
}

function hideoutLine(): string {
  const hd = profile.hideout;
  const n = herbStored(hd);
  const tot = hideoutTotalLevel(hd);
  const maxTot = FACILITY_IDS.length * FACILITY_MAX;
  if (n > 0) return `약초밭 수확 ${n}개 · 시설 Lv ${tot}/${maxTot}`;
  return tot === 0
    ? account === null
      ? `시설 12종 · 대장간 정련(+${GUEST_ENHANCE_MAX} 상한)`
      : '시설 12종 · 대장간 정련·각인·제작'
    : `시설 총 Lv ${tot}/${maxTot} · 창고 ${currentStashMax()}칸`;
}

/** 로비에 보일 파티 (혼자면 null) */
function partyView(): HomeInfo['party'] {
  const p = social.party;
  if (p === null || account === null) return null;
  const me = account.uid;
  return {
    amLeader: p.leader === me,
    members: p.members.map((uid) => ({
      name: p.names[uid] ?? '?',
      leader: uid === p.leader,
      ready: p.ready[uid] === true,
      // 방장은 파티원마다 연결을 안다. 파티원은 방장과의 연결만 안다 (다른 파티원은 방장 쪽에서 확인)
      linked: p.leader === me ? uid === me || linkOpen(uid) : uid === me || uid === p.leader ? linkOpen(p.leader) : true,
      me: uid === me,
      face: faceOfMember(uid),
    })),
    trouble: linkTrouble(),
  };
}

/** 로비 무료 기본 보급품 수령 (최초 시작 · 던전 사망 후 1회) */
function claimStarterSupply(): void {
  if (!isLobby()) return;
  if (needAdventurer()) return;
  const cls = state.hero.classId;
  const adv = currentAdv();
  if (!charCanClaimSupply()) return void toast('이미 보급품을 받았다 (사망 후 다시 받을 수 있다)', 'info');
  const kit = adv !== null ? advStarterKit(adv.family) : null;
  const res = grantStarterSupplies(state, kit !== null ? { starter: kit.equip, supplies: kit.supplies } : undefined);
  const stash = accessibleContainer(state);
  if (stash !== undefined) for (const it of stash.items) inv.revealed.add(it.id);
  if (adv !== null && state.hero.adv !== undefined) {
    const slot = state.hero.adv.slot;
    profile = lobbySnapshot(profile, state);
    const cur = adventurerAt(profile, slot);
    if (cur !== null) profile = withAdventurer(profile, slot, { ...cur, supplyReady: false });
  } else profile = withSupplyReady(profile, cls, false);
  saveLobby();
  const parts: string[] = [];
  if (res.equipped > 0) parts.push(`장비 ${res.equipped}개 장착`);
  if (res.toBag > 0) parts.push(`가방 ${res.toBag}개`);
  if (res.toStash > 0) parts.push(`창고 ${res.toStash}개`);
  toast(`${charName()} 기본 보급품 수령: ${parts.join(' · ')}`, 'ok');
  haptic('ok');
}

function onHomeDown(x: number, y: number): void {
  const hit = hitHome(cssW, cssH, { party: partyView(), canClaimSupply: charCanClaimSupply(), signedIn: account !== null }, x, y);
  if (hit === null) {
    homeLoadoutSel = null;
    return;
  }
  if (hit.kind === 'face') {
    openFaceWindow();
    return;
  }
  if (hit.kind === 'loadoutSkill') {
    const sid = charSkillsNow()[hit.index];
    if (sid !== undefined && !(homeLoadoutSel?.kind === 'skill' && homeLoadoutSel.id === sid)) {
      homeLoadoutSel = { kind: 'skill', id: sid };
      haptic('tap');
      return;
    }
    homeLoadoutSel = null;
    classView = 'skill';
    setLobbyTab('class');
    return;
  }
  if (hit.kind === 'loadoutPerk') {
    const pid = charPerksNow()[hit.index];
    if (pid !== undefined && !(homeLoadoutSel?.kind === 'perk' && homeLoadoutSel.id === pid)) {
      homeLoadoutSel = { kind: 'perk', id: pid };
      haptic('tap');
      return;
    }
    homeLoadoutSel = null;
    classView = 'perk';
    setLobbyTab('class');
    return;
  }
  homeLoadoutSel = null;
  if (hit.kind === 'card') {
    if (hit.key === 'party' || (hit.key === 'social' && social.party !== null)) {
      socialUi = { ...socialUi, view: 'party', sel: null, page: 0 };
      setLobbyTab('social');
    } else setLobbyTab(hit.key);
    return;
  }
  if (hit.kind === 'supply') {
    claimStarterSupply();
    if (lobbyTutorial !== null && LOBBY_TUTORIAL_STEPS[lobbyTutorial.stepIdx] === 'supply') {
      lobbyTutorial.stepIdx++;
    }
    return;
  }
  if (hit.kind === 'training') {
    openPractice();
    return;
  }
  if (hit.kind === 'solo') {
    openSortieModal(true);
    return;
  }
  if (hit.kind === 'news') return openNews();
  if (hit.kind === 'chatCh') {
    settings.homeChat = hit.ch;
    saveSettings();
    if (hit.ch === 'party') partyChatSeen = Date.now();
    return;
  }
  if (hit.kind === 'login') {
    if (account === null) void runOnline((a) => a.signIn());
    return;
  }
  if (hit.kind === 'chatOpen') {
    socialUi = { ...socialUi, view: 'chat', chatCh: settings.homeChat === 'party' && social.party !== null ? 'party' : 'all', scroll: 0 };
    setLobbyTab('social');
    return;
  }
  triggerLobbyEnter();
}

function selectDungeonTheme(t: DungeonTheme): void {
  if (account === null && !guestAllowsTheme(t)) {
    promptGuestLogin(`「${THEME_LABEL[t]}」 던전 테마는 Google 로그인 후 입장할 수 있습니다.`);
    return;
  }
  if (settings.dungeonTheme !== t) {
    settings.dungeonTheme = t;
    state.dungeonTheme = t;
    saveSettings();
    tellPartyDifficulty();
    const desc =
      t === 'inferno'
        ? `${THEME_LABEL[t]} · 어려움 (Lv 12 이상 권장): 불과 용암이 가득하고 적 하나하나가 강하다`
        : t === 'castle'
          ? `${THEME_LABEL[t]} · 보통 (Lv 6 이상 권장): 돌진하고 반격하는 적이 많다`
          : `${THEME_LABEL[t]} · 쉬움: 처음이라면 여기부터`;
    toast(desc, t === 'dungeon' ? 'info' : 'gold');
  }
}

function selectDifficulty(d: Difficulty): void {
  if (account === null && !guestAllowsDifficulty(d)) {
    promptGuestLogin('「나이트메어」 던전 난이도는 Google 로그인 후 이용할 수 있습니다.');
    return;
  }
  if (settings.difficulty !== d) {
    settings.difficulty = d;
    saveSettings();
    tellPartyDifficulty();
    toast(difficultyNote(d), d === 'nightmare' ? 'gold' : 'info');
  }
}

function openSortieModal(soloOverride = false): void {
  if (!isLobby()) return;
  if (needAdventurer()) return;
  if (maintenanceOn()) {
    toast('점검 중에는 던전에 들어갈 수 없다', 'err');
    return;
  }
  closeGoldWorkshop();
  newsUi.open = false;
  questPopupOpen = false;
  homeLoadoutSel = null;
  primaryId = null;
  if (lobbyTutorial !== null) closeLobbyTutorial(true);
  sortieModal = { open: true, soloOverride };
  haptic('tap');
}

function sortieModalInfo(now: number): SortieModalInfo {
  const pv = partyView();
  const solo = sortieModal.soloOverride || pv === null || !pv.amLeader;
  const partyReady = solo ? 0 : pv.members.filter((m) => !m.leader && m.ready && m.linked).length;
  const partyLinking = solo ? 0 : pv.members.filter((m) => !m.leader && m.ready && !m.linked).length;
  const partyTotal = solo ? 1 : pv.members.length;
  const ws = goldWorkshopSummary(goldSinks, insureKey(), state.equipment);
  const bowErr = rangerBowEntryError();
  const gearErr = settings.difficulty === 'normal' ? normalDungeonGearError() : null;
  const goldErr = settings.difficulty === 'nightmare' && profile.gold < NIGHTMARE_FEE ? `나이트메어 입장비 ${NIGHTMARE_FEE}G가 부족하다` : null;
  return {
    theme: account === null && !guestAllowsTheme(settings.dungeonTheme) ? 'dungeon' : settings.dungeonTheme,
    difficulty: account === null && !guestAllowsDifficulty(settings.difficulty) ? 'normal' : settings.difficulty,
    signedIn: account !== null,
    gold: profile.gold,
    now,
    partyReady,
    partyLinking,
    partyTotal,
    soloOverride: sortieModal.soloOverride,
    activeBuffNote: ws.active ? ws.text : '',
    blockReason: bowErr ?? gearErr ?? goldErr,
  };
}

function confirmSortieLaunch(): void {
  const soloOverride = sortieModal.soloOverride;
  const pv = partyView();
  if (!soloOverride && pv !== null && pv.amLeader) {
    const ready = pv.members.filter((m) => !m.leader && m.ready && m.linked).length;
    const waiting = pv.members.filter((m) => !m.leader && m.ready && !m.linked);
    if (ready === 0 && waiting.length > 0) {
      relink();
      toast(`${waiting.map((m) => m.name).join(', ')}님은 준비했지만 아직 연결 중이다. 잠시 뒤 다시 눌러 주세요${linkTrouble() !== '' ? ` · ${linkTrouble()}` : ''}`, 'info');
      return;
    }
    sortieModal = { open: false, soloOverride: false };
    if (ready === 0) return startRun();
    return startPartyRun();
  }
  sortieModal = { open: false, soloOverride: false };
  startRun();
}

/** 로비 입장/준비 동작 공통화 (홈 큰 버튼 · 상단 입장 버튼 · 키보드 Enter가 같은 경로를 탄다) */
function triggerLobbyEnter(): void {
  const pv = partyView();
  if (pv !== null && !pv.amLeader) {
    const meReady = pv.members.find((m) => m.me)?.ready === true;
    setGuestReady(!meReady);
    return;
  }
  openSortieModal(false);
}

/** 파티원 준비: 방장이 나이트메어를 골랐으면 먼저 입장비를 확인한다 */
function setGuestReady(on: boolean): void {
  if (on) {
    const bowErr = rangerBowEntryError();
    if (bowErr !== null) {
      toast(bowErr, 'err');
      haptic('err');
      return;
    }
  }
  if (on && partyDiff === 'normal') {
    const gearErr = normalDungeonGearError();
    if (gearErr !== null) {
      toast(gearErr, 'err');
      haptic('err');
      return;
    }
  }
  // 준비할 때 방장과 아직 연결 전이면 바로 다시 잇는다
  if (on && social.party !== null && !linkOpen(social.party.leader)) relink();
  const go = (): void => {
    void runSocial((a) => a.social.setReady(on)).then((r) => {
      if (r !== null) {
        toast(on ? `준비 완료 (${THEME_LABEL[partyTheme]} · ${DIFFICULTY_LABEL[partyDiff]}) · 방장이 입장하면 함께 들어간다` : '준비를 풀었다', on ? 'ok' : 'info');
      }
    });
  };
  if (!on || partyDiff !== 'nightmare') return go();
  void confirmNightmareFee(true).then((ok) => {
    if (ok) go();
  });
}

function optionsInfo(): OptionsInfo {
  const nick = cleanNickname(profile.nickname) || (account?.hasNickname === true ? account.name : '');
  return { latencyMs, vibrate: settings.vibrate, soft: settings.soft, soundLabel: VOLUMES.find((x) => x.v === settings.sound)?.label ?? '보통', fontScale: UI.fontScale, viewLabel: VIEW_WIDTHS.find((x) => x.v === settings.view)?.label ?? '보통', lightLabel: VIEW_LIGHTS.find((x) => x.v === settings.light)?.label ?? '보통', follow: settings.follow, touch: UI.touch, signedIn: account !== null, account: account?.name ?? nick, nickname: nick, classId: state.hero.classId, charName: state.hero.adv?.name };
}

/** 닉네임 설정·변경 창 (Google 본명·이메일 노출 금지) */
function openNicknamePrompt(firstTime = false): void {
  const cur = cleanNickname(profile.nickname) || (account?.hasNickname === true ? account.name : '');
  void askText({
    title: firstTime ? '사용할 닉네임을 정해 주세요 (이메일·본명은 표시되지 않습니다)' : '새 닉네임 입력 (2~12자, @ 불가)',
    placeholder: cur !== '' ? cur : '예: 던전탐험가',
    initial: cur,
    maxLength: 12,
  }).then((raw) => {
    if (raw === null) return;
    const nick = cleanNickname(raw);
    if (nick === '') {
      toast('닉네임은 2~12자여야 하며 @는 넣을 수 없다', 'err');
      return;
    }
    profile = { ...profile, nickname: nick };
    saveProfile(profile);
    if (account !== null) {
      void runOnline((a) => a.setNickname(nick)).then((saved) => {
        if (saved !== null) toast(`닉네임을 "${saved}"(으)로 바꿨다`, 'ok');
      });
    } else {
      toast(`닉네임 "${nick}" 저장 완료 (로그인하면 자동 적용)`, 'ok');
    }
  });
}

function onOptionsDown(x: number, y: number): void {
  const hit = hitOptions(cssW, cssH, { touch: UI.touch, signedIn: account !== null }, x, y);
  switch (hit) {
    case null:
      return;
    case 'latMinus':
      setLatency(latencyMs - 10);
      return;
    case 'latPlus':
      setLatency(latencyMs + 10);
      return;
    case 'fontMinus':
    case 'fontPlus': {
      const i = FONT_SCALES.findIndex((f) => f.v === UI.fontScale);
      const j = Math.max(0, Math.min(FONT_SCALES.length - 1, (i < 0 ? 1 : i) + (hit === 'fontPlus' ? 1 : -1)));
      UI.fontScale = FONT_SCALES[j].v;
      settings.fontScale = UI.fontScale;
      saveSettings();
      toast(`글자 크기: ${FONT_SCALES[j].label}`, 'info');
      return;
    }
    case 'view': {
      const i = VIEW_WIDTHS.findIndex((z) => z.v === settings.view);
      settings.view = VIEW_WIDTHS[(i + 1) % VIEW_WIDTHS.length].v;
      setFpsView(settings.view, settings.light);
      saveSettings();
      return;
    }
    case 'light': {
      const i = VIEW_LIGHTS.findIndex((z) => z.v === settings.light);
      settings.light = VIEW_LIGHTS[(i + 1) % VIEW_LIGHTS.length].v;
      setFpsView(settings.view, settings.light);
      saveSettings();
      return;
    }
    case 'follow':
      settings.follow = !settings.follow;
      saveSettings();
      return;
    case 'sound': {
      const i = VOLUMES.findIndex((x) => x.v === settings.sound);
      settings.sound = VOLUMES[(i + 1) % VOLUMES.length].v;
      setSfxVolume(settings.sound);
      wakeSfx();
      saveSettings();
      sfx('hit', 40);
      return;
    }
    case 'soft':
      settings.soft = !settings.soft;
      setFpsSoft(settings.soft);
      saveSettings();
      return;
    case 'vibrate':
      settings.vibrate = !settings.vibrate;
      feedback.vibrate = settings.vibrate;
      saveSettings();
      toast(settings.vibrate ? '진동을 켰다' : '진동을 껐다', 'info');
      return;
    case 'login':
      if (account === null) void runOnline((a) => a.signIn());
      else void runOnline((a) => a.signOut()).then(() => toast('로그아웃했다 (이 기기의 기록으로 계속)', 'info'));
      return;
    case 'nickname':
      openNicknamePrompt(false);
      return;
    case 'resetClass':
      resetClass();
      return;
    case 'resetAll':
      void askText({ title: '모든 기록을 지우려면 "초기화"라고 입력하세요', placeholder: '초기화', maxLength: 6 }).then((v) => {
        if (v !== '초기화') {
          if (v !== null) toast('입력이 맞지 않아 취소했다', 'err');
          return;
        }
        profile = emptyProfile();
        advSel = null;
        saveProfile(profile);
        goldSinks = emptyGoldSinks();
        saveGoldSinks(goldSinks);
        openLobby(profile.lastClass, 'options');
        toast('모든 기록을 초기화했다', 'info');
      });
      return;
    case 'copyId': {
      if (account === null) return;
      const id = account.uid;
      void navigator.clipboard
        ?.writeText(id)
        .then(() => toast('계정 ID를 복사했다', 'ok'))
        .catch(() => toast(`계정 ID: ${id}`, 'info'));
      return;
    }
    case 'withdraw':
      void askText({ title: '회원 탈퇴: 계정과 서버 기록이 지워집니다. "탈퇴"라고 입력하세요', placeholder: '탈퇴', maxLength: 4 }).then((v) => {
        if (v !== '탈퇴') {
          if (v !== null) toast('입력이 맞지 않아 취소했다', 'err');
          return;
        }
        void runOnline((a) => a.deleteAccount()).then((r) => {
          if (r === null) return;
          profile = emptyProfile();
          advSel = null;
          saveProfile(profile);
          goldSinks = emptyGoldSinks();
          saveGoldSinks(goldSinks);
          openLobby(profile.lastClass, 'home');
          toast('탈퇴했다: 계정과 서버 기록을 지웠다', 'info');
        });
      });
      return;
  }
}

/** 지금 직업 초기화: 끼던 장비를 모두 해제해 창고로 옮긴다 (무한 보급 방지를 위해 보급 수령 여부는 바꾸지 않는다) */
function resetClass(): void {
  const cls = state.hero.classId;
  const who = charName();
  if (!window.confirm(`${who}의 착용 장비를 모두 해제해 창고로 옮길까요?`)) return;
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  for (const slot of EQUIP_SLOTS) {
    if (slot === 'pouch') continue;
    const it = state.equipment[slot];
    if (it === null || it.baseId === 'goldPouch') continue;
    state.equipment[slot] = null;
    stash.items.push(it);
  }
  saveLobby();
  // 모험가는 saveLobby가 모험가 칸에 빈 장비를 남긴다 (직업 장비는 건드리지 않는다)
  if (state.hero.adv === undefined) profile = { ...profile, loadouts: { ...profile.loadouts, [cls]: {} } };
  saveProfile(profile);
  openLobby(profile.lastClass, 'options');
  toast(`${who}의 착용 장비를 모두 창고로 옮겼다`, 'ok');
}

/** 로비 탭 바꾸기 (거래 탭은 매물을 새로 불러온다) */
function setLobbyTab(tab: LobbyTab): void {
  // 장비를 낄 모험가가 없으면 먼저 만든다 (빈 자리 영웅에 장비가 묶이지 않게)
  if (tab === 'gear' && isLobby() && (currentAdv() === null || isAway(currentAdv()))) {
    needAdventurer();
    return;
  }
  if (tab !== lobbyTab) tabChangedAt = performance.now();
  lobbyTab = tab;
  closeStatAlloc();
  homeLoadoutSel = null;
  sortieModal = { open: false, soloOverride: false };
  primaryId = null;
  faceUi.open = false;
  closeGoldWorkshop();
  closePopup(inv);
  if (tab === 'trade' && account !== null) void refreshListings();
}

canvas.addEventListener('pointerdown', (e) => {
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // 일부 브라우저에서 합성 이벤트는 잡을 수 없다
  }
  const { x, y } = pointerPos(e);
  const touch = e.pointerType !== 'mouse';
  if (patternActive()) {
    patternDown(x, y, performance.now());
    return;
  }
  // 키로 조준하는 중에 누르면 그 자리에 쓴다
  if (aimHold !== null && aimHold.pointer === null && e.button !== 2) {
    aimHold.x = x;
    aimHold.y = y;
    aimHold.moved = true;
    releaseAim();
    return;
  }
  pointerDown(x, y, !touch);
  // 스크롤북 휠이 열려 있으면: 주문을 누르면 고르고, 다른 곳을 누르면 닫는다
  if (spellWheel !== null) {
    closeSpellWheel(spellWheelHoverAt(x, y));
    return;
  }
  // [ADMIN_HOOK] 운영자 콘솔 모달 / 플로팅 GM 버튼 최우선 처리
  if (isAdminNow()) {
    const aCtx = adminContext();
    if (adminUi.open) {
      const ah = hitAdminModal(cssW, cssH, x, y, adminUi, aCtx);
      if (ah === null) return;
      if (ah.kind === 'close') adminUi.open = false;
      else if (ah.kind === 'tab') adminUi.tab = ah.tab;
      else runAdminAction(ah.id);
      haptic('tap');
      return;
    }
    if (hitAdminButton(cssW, cssH, x, y, aCtx.where, aCtx.lobbyTab)) {
      adminUi.open = true;
      haptic('tap');
      return;
    }
  }
  if (classTutorial !== null) {
    const th = hitClassTutorial(cssW, cssH, classTutorial, x, y);
    if (th === 'skip') {
      const wasOnboarding = trainingCtx?.onboarding === true;
      closeClassTutorial();
      if (wasOnboarding) finishTraining(true);
      return;
    }
    if (th === 'next') {
      advanceTutorialStep(TUTORIAL_STEPS[classTutorial.stepIdx]);
      return;
    }
    if (classTutorial.defensePaused) unpauseTutorialDefense();
  }
  if (closeCheckCard()) return;
  // 채팅칸 밖을 누르면 키보드를 닫는다 (채팅 화면 안에서는 그대로 둔다)
  if (isTyping() && !(isLobby() && lobbyTab === 'social' && socialUi.view === 'chat')) (document.activeElement as HTMLElement | null)?.blur();
  if (isLobby()) {
    if (primaryId !== null) return; // 두 번째 손가락은 무시
    primaryId = e.pointerId;
    onLobbyDown(x, y, touch);
    return;
  }
  if (guest !== null && guest.stage === 'joining') return;
  if (watching()) {
    const hit = hitWatchBar(cssW, host !== null && matesStillIn() > 1, x, y);
    if (hit === 'prev') cycleWatch(-1);
    else if (hit === 'next') cycleWatch(1);
    else if (hit === 'leave') leaveEndedRun();
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (watchableMates() > 0) {
      const hit = hitEndBar(cssW, cssH, x, y);
      if (hit === 'watch') startWatch();
      else if (hit === 'leave') leaveEndedRun();
      return;
    }
    if (account === null && hitEndLogin(cssW, cssH, state, runXp, false, x, y)) {
      void runOnline((a) => a.signIn());
      return;
    }
    leaveEndedRun();
    return;
  }
  if (state.phase === 'downed') {
    if (mapOpen) {
      mapOpen = false;
      return;
    }
    if (inRect(fullscreenButton(cssW, 'explore'), x, y)) return toggleFullscreen();
    const L = exploreLayout(cssW, cssH);
    if (inRect(L.map, x, y)) openMap();
    return;
  }
  if (invOpen && state.phase === 'explore') {
    if (primaryId !== null) return;
    primaryId = e.pointerId;
    onInventoryDown(x, y, touch);
    return;
  }
  if (state.phase === 'combat') {
    if (inRect(fullscreenButton(cssW, 'combat'), x, y)) return toggleFullscreen();
    if (trainingCtx !== null) {
      const th = hitTrainingHud(cssW, cssH, x, y);
      if (th !== null) {
        if (th === 'togglePassive') {
          const next = !(state.trainingPassive === true);
          state.trainingPassive = next;
          trainingCtx.stats.passive = next;
          toast(next ? '딜 체크 모드: 허수아비가 공격하지 않는다' : '패턴 연습 모드: 허수아비가 4종 패턴을 시전한다', 'info');
        } else if (th === 'groggy') {
          forceTrainingGroggy(state);
          for (const ev of state.events) handleEvent(ev);
          state.events.length = 0;
        } else if (th === 'reset') {
          trainingCtx.stats = { ...createTrainingStats(performance.now()), passive: state.trainingPassive === true, nightmare: state.difficulty === 'nightmare' };
          toast('딜 미터기를 초기화했다', 'info');
        } else if (th === 'difficulty') {
          const nm = state.difficulty !== 'nightmare';
          state.difficulty = nm ? 'nightmare' : 'normal';
          trainingCtx.stats.nightmare = nm;
          toast(nm ? '하이롤러 패턴: 나이트메어 패턴과 변형(기억·급습·가짜 표적 등)으로 연습한다' : '일반 패턴으로 연습한다', nm ? 'gold' : 'info');
        } else if (th === 'guide') {
          if (classTutorial !== null) closeClassTutorial();
          else openClassTutorial(state.hero.classId, true);
        }
        haptic('tap');
        return;
      }
    }
    const L = combatLayout(cssW, cssH);
    if (inRect(L.approach, x, y)) return heroStepMove('approach');
    if (inRect(L.retreatStep, x, y)) return heroStepMove('retreatStep');
    for (let i = 0; i < L.actions.length; i++) if (inRect(L.actions[i], x, y)) return heroAction(i, false);
    if (inRect(L.swap, x, y)) return onSwap();
    if (inRect(L.potion, x, y)) return useItem('potion');
    if (inRect(L.axe, x, y)) return useThrowable();
    if (inRect(L.retreat, x, y)) {
      retreatOrForfeit();
      return;
    }
    // 적 공격 방어: 아직 판정이 완료되지 않은 활성 패턴만 방어 입력을 받는다 (이미 전송된 잔여 틱은 그로기 클릭을 막지 않음)
    const ac = currentCheck();
    if (ac !== null && !judgeFor(ac).sent) {
      if (isMeleePatternDefense(state)) {
        const j = judgeFor(ac);
        if (j.sent) return;
        if (meleeDefense === null || meleeDefense.checkId !== ac.id || meleeDefense.startTick !== ac.startTick) {
          meleeDefense = createMeleeDefense(state, ac);
        }
        const res = meleeDefenseDown(meleeDefense, meleeDefenseArena(cssW, cssH, isDefenseWindowless()), x, y, e.pointerId, performance.now());
        applyMeleeDefenseResult(res, ac);
        return;
      }
      if (isRangerPatternDefense(state)) {
        const j = judgeFor(ac);
        if (j.sent) return;
        if (rangerIntercept === null || rangerIntercept.checkId !== ac.id || rangerIntercept.startTick !== ac.startTick) {
          rangerIntercept = createRangerIntercept(state, ac);
        }
        const arena = rangerInterceptArena(cssW, cssH, isDefenseWindowless());
        const now = performance.now();
        const res = shootRangerTarget(rangerIntercept, arena, state, ac, x, y, simNowMs(), now);
        slashStart(cssW / 2, cssH - 28, 'ranger');
        slashMove(res.tx, res.ty);
        slashEnd();
        if (res.hit) spawnFx(hasFx('fx_target_lock') ? 'fx_target_lock' : 'fx_hit_phys', res.tx, res.ty, 70 * combatLayout(cssW, cssH).s, { durMs: 380 });
        if (res.hit) {
          if (res.allDone) {
            const g = gradeRangerComplete(rangerIntercept, ac, simNowMs());
            haptic(g === 'perfect' || g === 'great' ? 'ok' : 'tap');
            sendGrade(ac, g, 0);
          } else {
            haptic('tap');
          }
        }
        return;
      }
      if (isRangedDefense(state)) {
        const arena = rangedArenaRect(cssW, cssH, isDefenseWindowless());
        const pad = UI.touch ? 24 : 16;
        if (x >= arena.x - pad && x <= arena.x + arena.w + pad && y >= arena.y - pad && y <= arena.y + arena.h + pad) {
          if (rangedDodge === null || rangedDodge.checkId !== ac.id || rangedDodge.startTick !== ac.startTick) {
            rangedDodge = createRangedDodge(ac);
          }
          const prevX = arena.x + 6 + rangedDodge.px * (arena.w - 12);
          const prevY = arena.y + 22 + rangedDodge.py * (arena.h - 28);
          const nextPos = moveRangedDodgeTo(rangedDodge, arena, x, y);
          rangedDodge.pointerId = e.pointerId;
          const style = slashStyleOf(state.hero.classId);
          slashStart(prevX, prevY, style);
          slashMove(nextPos.x, nextPos.y);
          slashEnd();
          haptic('tap');
        }
        return;
      }
      const triple = isTripleSlash(ac);
      if (triple) flushExpiredMultiBeats(ac);
      const pw = parryWidgetGeom(cssW, cssH, state, triple ? judgeFor(ac).beats.length : 0);
      if (pw !== null) {
        if (ac.type === 'multi' && !triple) {
          flushExpiredMultiBeats(ac);
          pendulum = { pointerId: e.pointerId, checkId: ac.id, beatIdx: judgeFor(ac).beats.length, pivotX: x, minX: x, maxX: x, offsetX: 0 };
          return;
        }
        // 반드시 중앙 원(코어) 근처를 잡아야 슬링 패링 시작 (목표 원 직접 클릭 우회 차단)
        const grabR = Math.min(pw.coreR * 1.65, pw.dist * 0.55);
        if (Math.hypot(x - pw.cx, y - pw.cy) <= grabR && Math.hypot(x - pw.sockX, y - pw.sockY) > pw.sockR * 1.15) {
          parryDrag = { pointerId: e.pointerId, checkId: ac.id, x, y, inSocket: false };
          haptic('tap');
          return;
        }
      }
      return;
    }
    // 그로기 상태: 직업별 피니시 기믹 (도적 약점 원 · 전사 꾹 눌러 차징 후 긋기 · 바바리안 위→아래 내려긋기)
    if (groggyReady()) {
      const cls = state.hero.classId;
      if (cls === 'rogue') {
        const spots = rogueGroggySpots(cssW, cssH, state).filter((s) => !s.hit);
        let best: { sp: (typeof spots)[number]; d: number } | null = null;
        for (const sp of spots) {
          const d = Math.hypot(x - sp.x, y - sp.y);
          if (d <= sp.r * 1.45 && (best === null || d < best.d)) best = { sp, d };
        }
        if (best !== null) {
          const score = Math.round(Math.max(10, Math.min(100, (1 - best.d / (best.sp.r * 1.15)) * 100)));
          lastRogueHitPos = { x, y };
          slashStart(x, y);
          slashEnd();
          triggerGroggyHit(score, best.sp.index);
          return;
        }
      } else if (cls === 'warrior') {
        const wc = warriorChargeCircle(cssW, cssH, state);
        if (wc !== null && Math.hypot(x - wc.cx, y - wc.cy) <= wc.r * 1.45) {
          warriorCharge = { pointerId: e.pointerId, startedAt: performance.now(), cx: wc.cx, cy: wc.cy, r: wc.r, exitR: wc.exitR, x, y };
          swipe = { id: e.pointerId, x0: x, y0: y, used: false };
          slashStart(x, y);
          haptic('tap');
          return;
        }
      } else if (cls === 'barbarian') {
        swipe = { id: e.pointerId, x0: x, y0: y, used: false };
        slashStart(x, y);
        return;
      } else if (cls === 'ranger') {
        const sn = rangerSnipeRing(cssW, cssH, state, performance.now());
        if (sn !== null) {
          const posDist = Math.hypot(x - sn.cx, y - sn.cy);
          if (posDist <= sn.outerR * 1.45) {
            const posScore = Math.max(25, Math.min(100, (1 - posDist / (sn.outerR * 1.2)) * 100));
            const finalScore = Math.round(sn.timingScore * 0.72 + posScore * 0.28);
            lastRangerAimPos = { x, y };
            triggerGroggyHit(finalScore);
            return;
          }
        }
      } else if (cls === 'mage') {
        const spec = activeConstellation(cssW, cssH, state, spellSelectedAction);
        const geom = spellCircleGeom(cssW, cssH);
        if (spec !== null && Math.hypot(x - geom.cx, y - geom.cy) <= geom.r * 1.55) {
          const now = performance.now();
          const pts: Pt[] = [{ x, y }];
          const adv = advanceConstellation(x, y, spec, 0, now, now, pts);
          if (adv.litNew) haptic('tap');
          spellDraw = { pointerId: e.pointerId, startedAt: now, litCount: adv.litCount, spec, pts };
          return;
        }
      }
    }
    if (mageCircleMode(state) === 'cast') {
      const spec = activeConstellation(cssW, cssH, state, spellSelectedAction);
      const geom = spellCircleGeom(cssW, cssH);
      if (spec !== null && Math.hypot(x - geom.cx, y - geom.cy) <= geom.r * 1.5) {
        const now = performance.now();
        const pts: Pt[] = [{ x, y }];
        const adv = advanceConstellation(x, y, spec, 0, now, now, pts);
        if (adv.litNew) haptic('tap');
        spellDraw = { pointerId: e.pointerId, startedAt: now, litCount: adv.litCount, spec, pts };
        return;
      }
    }
    const mAct = resolveMeleeAttackAction(state, meleeAttackAction);
    if (mAct !== null) {
      const now = performance.now();
      meleeAttack = syncMeleeAttackState(meleeAttack, state, mAct, now);
      const res = meleeAttackDown(meleeAttack, cssW, cssH, x, y, e.pointerId, now);
      if (res.handled) {
        if (res.haptic !== undefined) haptic(res.haptic);
        if (res.completed === true && res.action !== undefined) {
          meleeAttackAction = null;
          meleeAttack = null;
          pending.push({ kind: 'act', action: res.action, meleeScore: res.score });
        }
        return;
      }
    }
    const aim = rangerAimTarget(cssW, cssH, state, performance.now());
    if (aim !== null) {
      const dist = Math.hypot(x - aim.cx, y - aim.cy);
      if (dist <= aim.r * 1.3) {
        // v2.0: 바로 쏘지 않고 시위를 당긴다 (손을 뗄 때 발사)
        rangerPull = { id: e.pointerId, at: performance.now(), x0: x, y0: y, x, y };
        lastRangerAimPos = { x: aim.cx, y: aim.cy };
        haptic('tap');
        return;
      }
    }
    swipe = { id: e.pointerId, x0: x, y0: y, used: false };
    slashStart(x, y, slashStyleOf(state.hero.classId));
    return;
  }
  // 탐험: 지도가 열려 있으면 터치로 닫고, 버튼이면 누른 것을 한다
  if (mapOpen) {
    mapDrag = { id: e.pointerId, x, y, moved: false };
    return;
  }
  if (openGoblinShop(state) !== null) {
    const gh = hitGoblinShop(cssW, cssH, state, x, y);
    if (gh === null || gh.kind === 'close') pending.push({ kind: 'goblinClose' });
    else if (gh.kind === 'buy') pending.push({ kind: 'goblinBuy', offerId: gh.offerId });
    return;
  }
  if (openSite(state) !== null) {
    const hit = hitSitePrompt(ctx, cssW, cssH, state, x, y);
    if (hit !== null) {
      if (hit !== -2) chooseSite(hit);
      return;
    }
  }
  if (inRect(fullscreenButton(cssW, 'explore'), x, y)) return toggleFullscreen();
  if (state.duel !== undefined && onDuelDown(x, y)) return;
  if (trainingCtx !== null && state.duel === undefined) {
    const th = hitTurnTraining(cssW, turnTr, x, y);
    if (th !== null) {
      haptic('tap');
      if (th === 'exit') leaveTraining();
      else if (th === 'mode') {
        state.trainingPassive = state.trainingPassive !== true;
        toast(state.trainingPassive ? '허수아비가 공격하지 않는다' : '허수아비가 빨간 칸을 예고하며 공격한다', 'info');
      } else if (th === 'reset') turnTr = newTurnTraining(false);
      else endTurnTutorial(true);
      return;
    }
  }
  if (trainingCtx === null && hitQuestTracker(cssW, cssH, questTrackerTop(state), x, y)) {
    questTrackOpen = !questTrackOpen;
    return;
  }
  if (roamShown() && inRect(roamRect(), x, y)) return toggleRoam();
  if (state.turn !== undefined && trainingCtx === null && inRect(radarRect(cssW, cssH), x, y)) {
    openMap();
    haptic('tap');
    return;
  }
  const L = exploreLayout(cssW, cssH);
  if (openSite(state) === null && openGoblinShop(state) === null && interactTarget(state) !== null && inRect(L.interact, x, y)) {
    interactNow();
    return;
  }
  if (state.duel === undefined && inRect(L.map, x, y)) {
    openMap();
    return;
  }
  if (L.sprint !== null && inRect(L.sprint, x, y)) {
    toggleSprint();
    return;
  }
  if (state.duel === undefined && inRect(L.bag, x, y)) {
    invOpen = true;
    return;
  }
  if (state.duel === undefined && L.potion !== null && inRect(L.potion, x, y)) return useItem('potion');
  if (L.swap !== null && inRect(L.swap, x, y)) {
    pending.push({ kind: 'swap' });
    return;
  }
  if (state.turn !== undefined) {
    const act = hitTurnButton(L.turn, x, y);
    if (act !== null) {
      pressSkill(act, null, e.pointerId, x, y);
      return;
    }
  }
  if (L.dpad !== null && state.turn !== undefined) {
    // 패드 양옆: 돌기
    if (inRect(L.dpad.turnL, x, y)) return turnView(-1);
    if (inRect(L.dpad.turnR, x, y)) return turnView(1);
  }
  if (L.dpad !== null && inRect(L.dpad.area, x, y)) {
    pad = { id: e.pointerId, dir: dpadDir(L.dpad, x, y) };
    if (pad.dir !== null) pressStep(pad.dir);
    return;
  }
  // PC 단축 막대의 나머지 칸(투척·열쇠)은 눌러도 이동하지 않는다
  if (state.duel === undefined && L.hotbar !== null && inRect(L.hotbar.box, x, y)) {
    if (inRect(L.hotbar.throwable, x, y)) useThrowable();
    return;
  }
  if (aimHold !== null && e.button === 2) {
    aimHold = null;
    setAimView(null);
    return;
  }
  if (state.turn !== undefined && e.button === 2) {
    turnAct('wait');
    return;
  }
  if (state.turn !== undefined) {
    // 턴제: 칸을 누르면 걸어가고, 몬스터를 누르면 정보
    if (hitMonsterInfo(cssW, cssH, state, x, y)) selectMonster(-1);
    else if (openSite(state) === null && openGoblinShop(state) === null) lookDrag = { id: e.pointerId, x0: x, y0: y, used: false };
    return;
  }
  // 마우스(또는 패드가 없는 화면): 누른 방향으로 이동
  if (!touch || L.dpad === null) {
    pointer = { id: e.pointerId, x, y };
    const pd = pointerDir();
    if (pd !== null) pressStep(pd);
  }
});

canvas.addEventListener('pointermove', (e) => {
  const { x, y } = pointerPos(e);
  setPointer(x, y, e.pointerType === 'mouse');
  if (e.pointerType === 'mouse') mouseAt = { x, y };
  if (aimHold !== null && (aimHold.pointer === e.pointerId || (aimHold.pointer === null && e.pointerType === 'mouse'))) {
    aimHold.x = x;
    aimHold.y = y;
    if (Math.hypot(x - aimHold.x0, y - aimHold.y0) > (aimHold.pointer === null ? 10 : 30)) aimHold.moved = true;
    if (aimHold.pointer !== null) return;
  }
  if (mapDrag !== null && mapDrag.id === e.pointerId) {
    if (mapDrag.moved || Math.hypot(x - mapDrag.x, y - mapDrag.y) > 12) {
      mapLook = { ...mapLook, dx: mapLook.dx + x - mapDrag.x, dy: mapLook.dy + y - mapDrag.y };
      mapDrag = { id: e.pointerId, x, y, moved: true };
    }
    return;
  }
  if (lookDrag !== null && lookDrag.id === e.pointerId) {
    // 옆으로 밀면 그쪽으로 돌아본다. 이어서 밀면 계속 돈다
    const dx = x - lookDrag.x0;
    if (Math.abs(dx) > (lookDrag.used ? 110 : 48) && Math.abs(dx) > Math.abs(y - lookDrag.y0) * 1.2) {
      turnView(dx > 0 ? 1 : -1);
      lookDrag = { id: e.pointerId, x0: x, y0: y, used: true };
    }
    return;
  }
  if (patternActive()) {
    patternMove(x, y, performance.now());
    return;
  }
  if (meleeAttack !== null) meleeAttackMove(meleeAttack, e.pointerId, x, y);
  if (rangerPull !== null && rangerPull.id === e.pointerId) {
    rangerPull.x = x;
    rangerPull.y = y;
  }
  if (spellWheel !== null) spellWheel.hover = spellWheelHoverAt(x, y);
  if (newsUi.drag !== null) {
    newsUi.scroll = Math.max(0, newsUi.drag.s0 - (y - newsUi.drag.y0));
    return;
  }
  if (inventoryActive()) {
    if (e.pointerId === primaryId || (primaryId === null && e.pointerType === 'mouse')) invPointerMove(state, inv, cssW, cssH, invTop(), x, y);
    return;
  }
  if (pad !== null && e.pointerId === pad.id) {
    const L = exploreLayout(cssW, cssH);
    if (L.dpad !== null) pad.dir = dpadDir(L.dpad, x, y);
  }
  if (meleeDefense !== null && e.pointerId === meleeDefense.pointerId) {
    const c = currentCheck();
    if (c === null || !isMeleePatternDefense(state) || c.id !== meleeDefense.checkId) {
      meleeDefense = null;
      return;
    }
    if (judgeFor(c).sent) return;
    const res = meleeDefenseMove(meleeDefense, meleeDefenseArena(cssW, cssH, isDefenseWindowless()), x, y, e.pointerId, performance.now());
    applyMeleeDefenseResult(res, c);
    return;
  }
  if (rangedDodge !== null && e.pointerId === rangedDodge.pointerId) {
    const c = currentCheck();
    if (c === null || !isRangedDefense(state) || c.id !== rangedDodge.checkId) {
      rangedDodge = null;
      return;
    }
    moveRangedDodgeTo(rangedDodge, rangedArenaRect(cssW, cssH, isDefenseWindowless()), x, y);
    return;
  }
  if (parryDrag !== null && e.pointerId === parryDrag.pointerId) {
    const c = currentCheck();
    const triple = isTripleSlash(c);
    if (c !== null && triple && flushExpiredMultiBeats(c)) {
      parryDrag = null;
      return;
    }
    const pw = parryWidgetGeom(cssW, cssH, state, c !== null && triple ? judgeFor(c).beats.length : 0);
    if (c === null || pw === null || c.id !== parryDrag.checkId) {
      parryDrag = null;
      return;
    }
    parryDrag.x = x;
    parryDrag.y = y;
    const distToSock = Math.hypot(x - pw.sockX, y - pw.sockY);
    // 목표 원(소켓)에 판정 창 안으로 도달하면 즉시 발동, 판정 창 이전 조기 투입이면 해제 대기 상태로 유지
    if (distToSock <= pw.sockR * 1.28) {
      if (!parryDrag.inSocket) {
        const hit = triple ? triggerTripleSlashBeat(c, false) : triggerSocketParry(c, false, false);
        if (hit) {
          const style = slashStyleOf(state.hero.classId);
          slashStart(pw.cx, pw.cy, style);
          slashMove(pw.sockX, pw.sockY);
          slashEnd();
          haptic('ok');
          if (!triple || judgeFor(c).sent) parryDrag = null;
          else parryDrag.inSocket = false;
        } else {
          parryDrag.inSocket = true;
          haptic('tap');
        }
      }
      return;
    }
    if (parryDrag.inSocket && distToSock > pw.sockR * 1.45) {
      parryDrag.inSocket = false;
    }
    // 휩쓸기(swipe)에서 정반대 방향으로 크게 튕기면 즉시 오답 판정
    if (c.type === 'swipe' && !parryDrag.inSocket) {
      const oppDot = (x - pw.cx) * Math.cos(pw.angle) + (y - pw.cy) * Math.sin(pw.angle);
      if (oppDot < -pw.dist * 0.9 && triggerSocketParry(c, true, true)) {
        haptic('err');
        parryDrag = null;
      }
    }
    return;
  }
  if (pendulum !== null && e.pointerId === pendulum.pointerId) {
    const c = currentCheck();
    const pw = parryWidgetGeom(cssW, cssH, state);
    if (c === null || pw === null || c.id !== pendulum.checkId || c.type !== 'multi') {
      pendulum = null;
      return;
    }
    if (flushExpiredMultiBeats(c)) {
      pendulum = null;
      return;
    }
    const curBeatIdx = judgeFor(c).beats.length;
    if (curBeatIdx !== pendulum.beatIdx) {
      pendulum.beatIdx = curBeatIdx;
      pendulum.pivotX = x;
      pendulum.minX = x;
      pendulum.maxX = x;
    }
    if (x < pendulum.minX) pendulum.minX = x;
    if (x > pendulum.maxX) pendulum.maxX = x;
    // 방향 전환 감지: 왼쪽 끝에서 오른쪽으로 돌아서거나 오른쪽 끝에서 왼쪽으로 돌아서면 피벗 자동 갱신
    if (x - pendulum.minX >= 8 && pendulum.pivotX > pendulum.minX) {
      pendulum.pivotX = pendulum.minX;
      pendulum.maxX = x;
    } else if (pendulum.maxX - x >= 8 && pendulum.pivotX < pendulum.maxX) {
      pendulum.pivotX = pendulum.maxX;
      pendulum.minX = x;
    }
    pendulum.offsetX = Math.max(-1, Math.min(1, (x - pw.cx) / 72));
    const dx = x - pendulum.pivotX;
    const swingPx = UI.touch ? 16 : 20;
    if (Math.abs(dx) >= swingPx) {
      const swingDir: SwipeDir = dx < 0 ? 'left' : 'right';
      if (triggerPendulumBeat(c, swingDir, x, y)) {
        const j = judgeFor(c);
        if (j.sent) {
          pendulum = null;
        } else {
          pendulum.beatIdx = j.beats.length;
          pendulum.pivotX = x;
          pendulum.minX = x;
          pendulum.maxX = x;
        }
      }
    }
    return;
  }
  if (swipe !== null && e.pointerId === swipe.id) slashMove(x, y);
  if (spellDraw !== null && e.pointerId === spellDraw.pointerId) {
    const last = spellDraw.pts[spellDraw.pts.length - 1];
    if (last === undefined || Math.hypot(x - last.x, y - last.y) >= 4) {
      if (spellDraw.pts.length < 180) spellDraw.pts.push({ x, y });
    }
    const now = performance.now();
    const adv = advanceConstellation(x, y, spellDraw.spec, spellDraw.litCount, spellDraw.startedAt, now, spellDraw.pts);
    spellDraw.litCount = adv.litCount;
    if (adv.completed) {
      const doneSpec = spellDraw.spec;
      spellDraw = null;
      spellFeedback = null;
      if (doneSpec.action === 'groggy') {
        triggerGroggyHit(adv.score);
      } else {
        spellSelectedAction = null;
        pending.push({ kind: 'act', action: doneSpec.action, runeScore: adv.score });
      }
      haptic('ok');
      return;
    }
    if (adv.litNew) haptic('tap');
    return;
  }
  if (swipe !== null && e.pointerId === swipe.id) {
    const dx = x - swipe.x0;
    const dy = y - swipe.y0;
    const dist = Math.hypot(dx, dy);
    if (groggyReady()) {
      const cls = state.hero.classId;
      if (cls === 'warrior') {
        // 전사: 차징 원 안에서 눌러 모은 뒤 차징 원 바깥(exitR)을 벗어나면 '승리의 일격' 즉시 발동
        if (warriorCharge !== null && warriorCharge.pointerId === e.pointerId) {
          warriorCharge.x = x;
          warriorCharge.y = y;
          if (Math.hypot(x - warriorCharge.cx, y - warriorCharge.cy) > warriorCharge.exitR) {
            const sc = Math.round(warriorChargeProgress(performance.now()) * 100);
            warriorCharge = null;
            swipe.used = true;
            triggerGroggyHit(sc);
          }
        }
      } else if (cls === 'barbarian') {
        // 바바리안: 위에서 아래로 수직 내려긋기마다 '두개골 분쇄' 1타 (다시 위로 올리면 이어서 내려찍기 가능)
        if (y < swipe.y0 - 8) {
          swipe.x0 = x;
          swipe.y0 = y;
          swipe.used = false;
        } else if (!swipe.used) {
          const minDown = UI.touch ? 48 : 54;
          if (dy >= minDown && dy >= Math.abs(dx) * 1.05) {
            const sc = Math.round(Math.min(100, Math.max(35, (dy / 140) * 100)));
            swipe.used = true;
            swipe.x0 = x;
            swipe.y0 = y;
            triggerGroggyHit(sc);
          }
        }
      } else if (cls !== 'rogue') {
        // 예외 직업: 몬스터 주변 연속 드래그 난도질
        const gr = groggyTargetRect(cssW, cssH, state);
        const stepPx = UI.touch ? 36 : 42;
        if (dist >= stepPx && (gr === null || inRect(gr, x, y) || inRect(gr, swipe.x0, swipe.y0))) {
          swipe.x0 = x;
          swipe.y0 = y;
          triggerGroggyHit();
        }
      }
    } else if (!swipe.used) {
      // 마우스·터치 모두 짧게(20px) 그어 경쾌하게 방향 회피한다
      if (dist > 20) {
        if (Math.abs(dx) >= Math.abs(dy) * 0.7 && onSwipe(dx > 0 ? 'right' : 'left')) swipe.used = true;
        else {
          // 대응할 게 아직 없거나 너무 일렀으면 이 자리부터 다시 잰다 (같은 획으로 계속 그을 수 있게)
          swipe.x0 = x;
          swipe.y0 = y;
        }
      }
    }
  }
  if (pointer !== null && e.pointerId === pointer.id) pointer = { id: pointer.id, x, y };
});

const releasePointer = (e: PointerEvent): void => {
  pointerUp(e.pointerType === 'mouse');
  if (aimHold !== null && aimHold.pointer === e.pointerId) {
    if (e.type === 'pointercancel') {
      aimHold = null;
      setAimView(null);
    } else releaseAim();
    return;
  }
  if (mapDrag !== null && mapDrag.id === e.pointerId) {
    const q = mapDrag;
    mapDrag = null;
    if (mapOpen && !q.moved && e.type === 'pointerup') onMapDown(q.x, q.y);
    return;
  }
  if (lookDrag !== null && lookDrag.id === e.pointerId) {
    const q = lookDrag;
    lookDrag = null;
    const { x, y } = pointerPos(e);
    if (e.type === 'pointerup' && !q.used && Math.hypot(x - q.x0, y - q.y0) < 30 && !mapOpen && !invOpen && state.phase === 'explore' && openSite(state) === null && openGoblinShop(state) === null) tapTile(q.x0, q.y0);
    return;
  }
  // 스크롤북 버튼을 누른 채 주문 쪽으로 끌어서 떼면 바로 고른다 (그 자리에서 떼면 휠은 열어 둔다)
  if (spellWheel !== null && spellWheel.via === 'click' && e.type === 'pointerup') {
    const { x, y } = pointerPos(e);
    const pick = spellWheelHoverAt(x, y);
    if (pick !== null) closeSpellWheel(pick);
  }
  newsUi.drag = null;
  if (e.pointerId === primaryId) {
    if (inventoryActive()) onInventoryUp();
    primaryId = null;
  } else if (primaryId === null && e.pointerType === 'mouse' && inventoryActive()) {
    onInventoryUp();
  }
  if (!inventoryActive()) inv.drag = null;
  if (pointer !== null && e.pointerId === pointer.id) pointer = null;
  if (pad !== null && e.pointerId === pad.id) pad = null;
  if (parryDrag !== null && e.pointerId === parryDrag.pointerId) {
    const drag = parryDrag;
    parryDrag = null;
    if (e.type === 'pointerup') {
      const c = currentCheck();
      const triple = isTripleSlash(c);
      const pw = parryWidgetGeom(cssW, cssH, state, c !== null && triple ? judgeFor(c).beats.length : 0);
      if (c !== null && pw !== null && c.id === drag.checkId && (c.type !== 'multi' || triple)) {
        const { x: rx, y: ry } = pointerPos(e);
        const inSock = drag.inSocket || Math.hypot(rx - pw.sockX, ry - pw.sockY) <= pw.sockR * 1.28;
        const hit = inSock && (triple ? triggerTripleSlashBeat(c, true) : triggerSocketParry(c, false, true));
        if (hit) {
          const style = slashStyleOf(state.hero.classId);
          slashStart(pw.cx, pw.cy, style);
          slashMove(pw.sockX, pw.sockY);
          slashEnd();
          haptic('ok');
        }
      }
    }
  }
  if (pendulum !== null && e.pointerId === pendulum.pointerId) pendulum = null;
  if (meleeDefense !== null && e.pointerId === meleeDefense.pointerId) meleeDefenseUp(meleeDefense, e.pointerId, performance.now());
  if (rangedDodge !== null && e.pointerId === rangedDodge.pointerId) {
    const rc = currentCheck();
    if (rc !== null && isRangedDefense(state) && rc.id === rangedDodge.checkId) {
      finishRangedDodgeTap(rangedDodge, rangedArenaRect(cssW, cssH, isDefenseWindowless()), state, rc, simNowMs());
    }
    rangedDodge.pointerId = null;
  }
  if (spellDraw !== null && e.pointerId === spellDraw.pointerId) {
    const cur = spellDraw;
    spellDraw = null;
    if (cur.spec.action === 'groggy') {
      const frac = cur.spec.nodes.length > 0 ? cur.litCount / cur.spec.nodes.length : 0;
      const sc = cur.litCount >= 2 ? Math.max(58, Math.round(52 + frac * 42)) : 65;
      triggerGroggyHit(sc);
    } else if (cur.litCount > 0 && cur.litCount < cur.spec.nodes.length) {
      spellFeedback = { text: `1→${cur.spec.nodes.length}번 별을 끝까지 한 붓으로 이어주세요!`, color: '#ffb08a', until: performance.now() + 950 };
      haptic('tap');
    }
  }
  if (rangerPull !== null && rangerPull.id === e.pointerId) {
    const rp = rangerPull;
    rangerPull = null;
    const now = performance.now();
    const aim = rangerAimTarget(cssW, cssH, state, now, rp.at);
    if (aim !== null && state.phase === 'combat') {
      const sweetR = aim.r * aim.sweetRatio;
      const err = aim.ringR <= sweetR ? 0 : aim.ringR - sweetR;
      let aimScore = Math.max(25, Math.round(100 - (err / (aim.r * 0.85)) * 75));
      const drawn = rp.y - rp.y0;
      // 아래로 충분히 당기지 않으면 약한 화살
      if (drawn < 24 * combatLayout(cssW, cssH).s) aimScore = Math.min(aimScore, 40);
      pending.push({ kind: 'act', action: 'basic', aimScore });
      haptic(aimScore >= 80 ? 'ok' : 'tap');
    }
  }
  if (meleeAttack !== null && meleeAttack.chargePointerId === e.pointerId) {
    const up = pointerPos(e);
    const res = meleeAttackUp(meleeAttack, e.pointerId, performance.now(), cssW, cssH, up.x, up.y);
    if (res.handled) {
      if (res.haptic !== undefined) haptic(res.haptic);
      if (res.completed === true && res.action !== undefined) {
        meleeAttackAction = null;
        meleeAttack = null;
        pending.push({ kind: 'act', action: res.action, meleeScore: res.score });
      }
    }
  }
  if (warriorCharge !== null && e.pointerId === warriorCharge.pointerId) {
    const wcCur = warriorCharge;
    const { x: rx, y: ry } = pointerPos(e);
    const sc = Math.round(warriorChargeProgress(performance.now()) * 100);
    warriorCharge = null;
    // 차징 원 바깥으로 벗어난 상태에서 손을 뗀 경우에만 발동 (원 안에서 손을 떼면 취소)
    if (Math.hypot(rx - wcCur.cx, ry - wcCur.cy) > wcCur.exitR && groggyReady() && state.hero.classId === 'warrior') {
      triggerGroggyHit(sc);
    }
  }
  if (swipe !== null && e.pointerId === swipe.id) {
    swipe = null;
    slashEnd();
  }
};
canvas.addEventListener('pointerup', () => patternUp(performance.now()));
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') setPointer(-9999, -9999, true);
});
// 채팅은 마우스 휠로 위아래를 본다
canvas.addEventListener(
  'wheel',
  (e) => {
    if (guest !== null && guest.stage === 'joining') return;
    if (!isLobby() && state.phase === 'combat' && Math.abs(e.deltaY) >= 4) {
      const now = performance.now();
      if (now - lastWheelMoveAt >= 180) {
        lastWheelMoveAt = now;
        heroStepMove(e.deltaY < 0 ? 'approach' : 'retreatStep');
      }
      return;
    }
    if (isLobby() && newsUi.open) {
      newsUi.scroll = Math.max(0, newsUi.scroll + e.deltaY * 0.8);
      return;
    }
    if (isLobby() && lobbyTab === 'codex' && Math.abs(e.deltaY) >= 4) {
      const now = performance.now();
      if (now - lastWheelMoveAt >= 220) {
        lastWheelMoveAt = now;
        turnCodex(e.deltaY > 0 ? 1 : -1);
      }
      return;
    }
    if (!(isLobby() && lobbyTab === 'social' && socialUi.view === 'chat')) return;
    socialUi.scroll = Math.max(0, socialUi.scroll + (e.deltaY < 0 ? 2 : -2));
  },
  { passive: true },
);

/** 플레이어는 항상 화면 중앙이므로, 누른 위치의 방향(우세한 축)으로 이동한다 */
function pointerDir(): Dir | null {
  if (pointer === null) return null;
  const dx = pointer.x - cssW / 2;
  const dy = pointer.y - cssH / 2;
  if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

function nextCmd(): Cmd {
  const queued = pending.shift();
  if (queued !== undefined) return queued;
  if (state.phase !== 'explore' || patternActive() || partyHold()) return null;
  const dir = pointerDir() ?? pad?.dir ?? (held.length > 0 ? held[held.length - 1] : null);
  if (dir === null) return travelCmd();
  if (state.turn !== undefined) {
    stopTravel();
    const now = performance.now();
    if (dir !== stepDir) {
      stepDir = dir;
      stepAt = now + HOLD_FIRST_MS;
    } else if (now < stepAt || inDanger(state)) return null;
    else stepAt = now + HOLD_STEP_MS;
  }
  return state.turn !== undefined ? { kind: 'move', dir: screenDir(dir), keep: true } : { kind: 'move', dir };
}

// ---- 이벤트 → 기록·연출 -------------------------------------------------------

function addPopup(text: string, sub: string, color: string, ms: number): void {
  const now = performance.now();
  popups.push({ text, sub, color, born: now, until: now + ms });
}

function pushFeed(icon: string, actor: string, text: string, color: string): void {
  combatFeed.unshift({ id: nextFeedId++, icon, actor, text, color, born: performance.now() });
  if (combatFeed.length > 4) combatFeed.length = 4;
}

function setBanner(text: string, color: string, ms = 1200): void {
  const now = performance.now();
  combatBanner = { text, color, born: now, until: now + ms };
}

function triggerHitstop(ms = 70): void {
  const now = performance.now();
  hitstopFrozenMs = now;
  hitstopUntil = now + ms;
}

function spawnCombatVfx(st: GameState, fx: CombatFx, withPopup: boolean): void {
  if (st.encounter === null) return;
  const L = combatLayout(cssW, cssH);
  const dist = st.encounter.distance;
  const f = 1.06 - (dist - 1) * 0.26;
  const egSize = L.enemySize * f;
  if (fx.finisher !== undefined) {
    const sc = fx.score ?? 70;
    const egY = L.enemyGround - (dist - 1) * cssH * 0.068 - egSize * 0.48;
    if (fx.finisher === 'rogueStab') {
      const pos = withPopup && lastRogueHitPos !== null ? lastRogueHitPos : { x: L.enemyX, y: egY };
      if (withPopup) lastRogueHitPos = null;
      spawnRogueStab(pos.x, pos.y, sc);
      if (withPopup && sc >= 85) addPopup('약점 급소!', '정중앙 치명타!', '#ffd24a', 750);
    } else if (fx.finisher === 'warriorStrike') {
      const wc = warriorChargeCircle(cssW, cssH, st);
      spawnWarriorStrike(wc?.cx ?? L.enemyX, wc?.cy ?? egY, wc?.size ?? egSize, sc);
      if (withPopup) addPopup(sc >= 90 ? '승리의 일격 MAX!' : '승리의 일격!', `차징 ${sc}%`, '#ffd24a', 900);
    } else if (fx.finisher === 'barbarianCrush') {
      const bz = barbarianCrushZone(cssW, cssH, st);
      spawnBarbarianCrush(bz?.cx ?? L.enemyX, bz !== null ? (bz.topY + bz.botY) / 2 : egY, bz?.size ?? egSize, sc);
    } else if (fx.finisher === 'rangerSnipe') {
      const sn = rangerSnipeRing(cssW, cssH, st, performance.now());
      const pos = withPopup && lastRangerAimPos !== null ? lastRangerAimPos : sn !== null ? { x: sn.cx, y: sn.cy } : { x: L.enemyX, y: egY };
      if (withPopup) lastRangerAimPos = null;
      spawnRangerSnipe(pos.x, pos.y, sn?.size ?? egSize, sc, true);
      if (withPopup && sc >= 88) addPopup('심장 관통 급소!', `정밀도 ${sc}%`, '#ffd24a', 850);
    } else if (fx.finisher === 'mageCollapse') {
      const gCircle = spellCircleGeom(cssW, cssH);
      spawnMageSpell(L.enemyX, egY, egSize, sc, true);
      spawnSpellVfx('arcane', L.enemyX, egY, egSize * 1.15, sc, gCircle.cx, gCircle.cy);
      if (withPopup && sc >= 85) addPopup('비전 붕괴 완벽!', `오망성 결속 ${sc}%`, '#ffd24a', 900);
    }
  } else if (fx.aimGrade !== undefined && fx.aimGrade !== 'quick') {
    const egY = L.enemyGround - (dist - 1) * cssH * 0.068 - egSize * 0.5;
    const pos = withPopup && lastRangerAimPos !== null ? lastRangerAimPos : { x: L.enemyX, y: egY };
    if (withPopup) lastRangerAimPos = null;
    spawnRangerSnipe(pos.x, pos.y, egSize, fx.score ?? 70, false);
    if (withPopup && fx.aimGrade === 'bullseye') addPopup('급소 조준!', '정중앙 사격!', '#ffd24a', 700);
  } else if (fx.spellVfx !== undefined) {
    const gCircle = spellCircleGeom(cssW, cssH);
    const egY = L.enemyGround - (dist - 1) * cssH * 0.068 - egSize * 0.5;
    const sc = fx.score ?? (fx.runeGrade === 'quick' ? 70 : 80);
    if (fx.spellVfx === 'shield') {
      spawnSpellVfx('shield', L.portrait.x + L.portrait.w * 0.5, L.portrait.y + L.portrait.h * 0.4, Math.max(L.portrait.w * 0.6, 110 * L.s), sc, gCircle.cx, gCircle.cy);
    } else {
      spawnSpellVfx(fx.spellVfx, L.enemyX, egY, egSize, sc, gCircle.cx, gCircle.cy);
    }
    if (withPopup && fx.runeGrade === 'perfect') addPopup('과충전 시전!', `별자리 결속 ${sc}%`, '#72d8ff', 800);
  }
}

/** v1.7 이펙트 스프라이트: 사건마다 알맞은 그림을 띄운다 (그림이 없으면 아무것도 안 함) */
const DOT_LABELS: ReadonlySet<string> = new Set(Object.values(DEBUFF_LABEL));
/** 무기별 타격 이펙트 (v1.8: 검은 깔끔한 검기, 도끼는 두개골 부수기, 활은 옆에서 날아오는 꼬리 대신 꽂히는 이펙트) */
const TRAIL_FX: Record<ClassId, FxName | null> = {
  warrior: 'fx_sword_qi',
  barbarian: 'fx_skull_crush',
  rogue: 'fx_trail_dagger',
  ranger: 'fx_arrow_pierce',
  mage: 'fx_trail_magic',
};
const SPELL_FX: Record<string, FxName> = { fireball: 'fx_fire', meteor: 'fx_explode', frost: 'fx_ice', lightning: 'fx_bolt', arcane: 'fx_hit_magic' };

function spawnSpriteFxFor(ev: GameEvent): void {
  const fx = ev.fx;
  const enc = state.encounter;
  if (enc !== null && state.phase === 'combat' && fx !== undefined) {
    const L = combatLayout(cssW, cssH);
    const d = enc.distance;
    const egSize = L.enemySize * (1.06 - (d - 1) * 0.26);
    const ex = L.enemyX;
    const ey = L.enemyGround - (d - 1) * cssH * 0.068 - egSize * 0.5;
    const hx = L.portrait.x + L.portrait.w * 0.5;
    const hy = L.portrait.y + L.portrait.h * 0.45;
    const hs = Math.max(L.portrait.w * 0.9, 90 * L.s);
    const jit = (Math.random() - 0.5) * egSize * 0.18;
    if (fx.target === 'enemy' && (fx.kind === 'hit' || fx.kind === 'crit' || fx.kind === 'blocked')) {
      const dot = DOT_LABELS.has(fx.label);
      const cls = state.hero.classId;
      if (fx.finisher === 'rogueStab') {
        // 단검 그로기: 약점을 찌른 그 자리에 작게
        const pos = lastRogueHitPos ?? { x: ex, y: ey };
        spawnFx(hasFx('fx_stab_point') ? 'fx_stab_point' : 'fx_hit_phys', pos.x, pos.y, egSize * 0.42, { durMs: 300, rot: Math.random() * Math.PI * 2 });
        return;
      }
      if (fx.kind === 'blocked') spawnFx('fx_block', ex, ey, egSize * 0.9);
      else if (cls === 'warrior' || cls === 'barbarian') {
        // 검·도끼: 둥근 폭발 불꽃은 빼고 작은 불똥만 (검기·두개골 이펙트가 주인공)
        if (dot) spawnFx('fx_hit_phys', ex + jit, ey + jit, egSize * 0.4);
        if (fx.kind === 'crit' || fx.finisher !== undefined) spawnFx('fx_crit', ex, ey, egSize * 0.95, { durMs: 420 });
      } else {
        spawnFx(fx.magic === true ? 'fx_hit_magic' : 'fx_hit_phys', ex + jit, ey + jit, egSize * (dot ? 0.45 : 0.75), { rot: Math.random() * Math.PI * 2 });
        if (fx.kind === 'crit' || fx.finisher !== undefined) spawnFx('fx_crit', ex, ey, egSize * 1.1, { durMs: 480 });
      }
      if (!dot && ev.type === 'heroHit' && fx.spellVfx === undefined) {
        const tr = TRAIL_FX[cls];
        if (tr === 'fx_trail_magic') spawnFx(tr, ex - egSize * 0.35, ey, egSize * 1.1, { durMs: 320 });
        else if (tr === 'fx_arrow_pierce') spawnFx(tr, ex + jit, ey + jit, egSize * 0.8, { durMs: 360 });
        else if (tr === 'fx_skull_crush') spawnFx(tr, ex, ey - egSize * 0.15, egSize * 1.05, { durMs: 480 });
        else if (tr === 'fx_sword_qi') spawnFx(tr, ex, ey, egSize * 1.2, { durMs: 300, flip: Math.random() < 0.5, rot: (Math.random() - 0.5) * 0.5 });
        else if (tr !== null) spawnFx(tr, ex, ey, egSize * 1.1, { durMs: 300, flip: Math.random() < 0.5 });
      }
    }
    if (fx.spellVfx !== undefined) {
      if (fx.spellVfx === 'shield') spawnFx('fx_shield', hx, hy, hs, { durMs: 600 });
      else {
        const sp = SPELL_FX[fx.spellVfx];
        if (sp !== undefined) spawnFx(sp, ex, ey, egSize * (fx.spellVfx === 'meteor' ? 1.5 : 1.25), { durMs: 560 });
      }
    }
    if (fx.target === 'hero') {
      if (fx.kind === 'heal') spawnFx(fx.magic === true ? 'fx_shield' : 'fx_heal', hx, hy, hs, { durMs: 600 });
      else if (fx.kind === 'blocked') spawnFx('fx_block', hx, hy, hs * 0.9);
      else if ((fx.kind === 'hit' || fx.kind === 'crit') && fx.amount > 0) spawnFx('fx_hit_phys', hx + jit * 0.5, hy, hs * 0.8, { rot: Math.random() * Math.PI * 2 });
    }
  }
  if (enc !== null && state.phase === 'combat') {
    const L = combatLayout(cssW, cssH);
    const hx = L.portrait.x + L.portrait.w * 0.5;
    const hy = L.portrait.y + L.portrait.h * 0.45;
    const hs = Math.max(L.portrait.w * 0.9, 90 * L.s);
    if (ev.type === 'checkResolved' && ev.grade === 'perfect') spawnFx('fx_perfect', hx, hy, hs * 1.1, { durMs: 480 });
    if (ev.type === 'perk') spawnFx('fx_buff', hx, hy, hs, { durMs: 600 });
  }
  const cx = cssW / 2;
  const cy = cssH / 2;
  const big = Math.min(cssW, cssH) * 0.42;
  if (ev.type === 'container' && accessibleContainer(state)?.kind === 'chest') spawnFx('fx_chest', cx, cy - 10, big * 0.7, { durMs: 650 });
  else if (ev.type === 'extract') spawnFx('fx_extract', cx, cy, big * 0.8, { durMs: 900 });
  else if (ev.type === 'escaped') spawnFx('fx_extract', cx, cy, big * 1.3, { durMs: 1200 });
  else if (ev.type === 'collapse') {
    for (let i = 0; i < 4; i++) spawnFx('fx_collapse_dust', cssW * (0.2 + i * 0.2), cssH * (0.25 + (i % 2) * 0.3), big * 0.7, { durMs: 900, delayMs: i * 140 });
  }
}

function handleEvent(ev: GameEvent): void {
  spawnSpriteFxFor(ev);
  if (ev.squad !== undefined) squadTip(ev.squad, ev.text);
  if (ev.fx !== undefined) {
    combatFx.push({ ...ev.fx, born: performance.now() });
    if (combatFx.length > 24) combatFx.shift();
    spawnCombatVfx(state, ev.fx, true);
  }
  switch (ev.type) {
    case 'heroHit': {
      const fx = ev.fx;
      if (fx !== undefined && fx.target === 'enemy') {
        const hitNow = performance.now();
        lastHeroHitAt = hitNow;
        const crit = fx.kind === 'crit';
        if (trainingCtx !== null && fx.kind !== 'heal') {
          const ts = trainingCtx.stats;
          if (ts.firstHitAt === 0) ts.firstHitAt = hitNow;
          ts.lastHitAt = hitNow;
          ts.totalDmg += fx.amount;
          ts.hits++;
          if (crit) ts.crits++;
          if (fx.amount > ts.maxHit) ts.maxHit = fx.amount;
        }
        const blocked = fx.kind === 'blocked';
        const cleanLabel = fx.label.replace(/ \(치명타\)| \(급소 · 치명타\)| \(막힘\)/g, '');
        const tag = crit ? '!' : blocked ? ' (막힘)' : '';
        const dbTag = fx.debuff !== undefined ? ` · ${DEBUFF_LABEL[fx.debuff]}` : '';
        const col = crit ? '#ffd24a' : fx.debuff !== undefined ? DEBUFF_COLOR[fx.debuff] : blocked ? '#b0a283' : fx.magic === true ? '#9ce8ff' : '#f2e6c8';
        pushFeed(crit ? '!' : fx.magic === true ? '◈' : '▸', '나', `${cleanLabel} → ${fx.amount}${tag}${dbTag}`, col);
        setBanner(`${cleanLabel} ${fx.amount}${tag}${dbTag}`, col, 1200);
        const isCounter = cleanLabel.includes('반격');
        const isFinisher = fx.finisher !== undefined;
        const isBasic = cleanLabel.includes('기본 공격') || cleanLabel.includes('조준 사격') || cleanLabel.includes('속사') || cleanLabel.includes('비전탄');
        if (state.encounter !== null && fx.kind !== 'heal') {
          const Lh = combatLayout(cssW, cssH);
          const d = state.encounter.distance;
          const egSize = Lh.enemySize * (1.06 - (d - 1) * 0.26);
          const egY = Lh.enemyGround - (d - 1) * cssH * 0.068 - egSize * 0.5;
          const impKind = blocked ? 'blocked' : crit || isFinisher ? 'crit' : isCounter ? 'counter' : !isBasic ? 'skill' : 'hit';
          spawnHitImpact(Lh.enemyX, egY, egSize, impKind, col);
          if (blocked) {
            triggerHitstop(28);
            triggerScreenShake(3.2, 100, 0, -2);
          } else if (crit || isFinisher || isCounter) {
            triggerHitstop(95);
            triggerScreenShake(12, 230, 0, -6);
            triggerHitZoom(1.048, 220);
          } else if (!isBasic || fx.debuff !== undefined) {
            triggerHitstop(65);
            triggerScreenShake(7.5, 180, 0, -4);
            triggerHitZoom(1.03, 180);
          } else {
            triggerHitstop(38);
            triggerScreenShake(4.8, 130, 0, -2.5);
            triggerHitZoom(1.016, 130);
          }
        }
        if (classTutorial !== null) {
          if (isFinisher) advanceTutorialStep('groggy');
          else if (isBasic) advanceTutorialStep('attack');
          else if (!isCounter) advanceTutorialStep('skill');
        }
      }
      break;
    }
    case 'heroAct': {
      if (classTutorial !== null && state.phase === 'combat' && ev.fx?.kind === 'cast' && !ev.text.includes('다가가기') && !ev.text.includes('물러나기') && !ev.text.includes('기본 공격')) {
        advanceTutorialStep('skill');
      }
      if (state.phase === 'combat' && ev.text.includes('물러나기')) {
        const isEvade = ev.fx?.kind === 'evade';
        const col = isEvade ? '#7fe8ff' : '#ffb08a';
        pushFeed(isEvade ? '◁' : '▼', '나', ev.text, col);
        setBanner(ev.text, col, 1150);
      }
      break;
    }
    case 'monsterHit': {
      const fx = ev.fx;
      if (fx !== undefined && fx.target === 'hero') {
        if (fx.kind === 'evade') {
          pushFeed('◁', '적', '평타 → 회피!', '#7fd8ff');
          setBanner('적 평타 회피!', '#7fd8ff', 1000);
        } else {
          pushFeed('!', '적', `평타 → -${fx.amount}`, '#ff7a6a');
          setBanner(`적 평타 -${fx.amount}`, '#ff7a6a', 1100);
          triggerScreenShake(Math.min(13, 5 + fx.amount * 0.16), 190, 0, 5);
          triggerHitZoom(1.022, 160);
        }
      }
      break;
    }
    case 'checkResolved':
      if (ev.fx?.kind === 'evade') {
        const name = ev.fx.label;
        addPopup('긴급 회피!', '물러나기 성공', '#7fe8ff', 950);
        pushFeed('◁', '적', `${name} → 긴급 회피!`, '#7fe8ff');
        setBanner(`${name} 긴급 회피!`, '#7fe8ff', 1200);
        haptic('ok');
      } else if (ev.grade !== undefined) {
        if (trainingCtx !== null) {
          trainingCtx.stats.defTotal++;
          if (ev.grade === 'perfect') trainingCtx.stats.defPerfect++;
        }
        const gLab = GRADE_LABEL[ev.grade].toUpperCase();
        const counter = ev.text.includes('반격');
        const dmg = ev.fx?.amount ?? 0;
        const name = ev.fx?.label ?? '적 공격';
        const col = GRADE_COLOR[ev.grade];
        const counterTag = state.hero.classId === 'ranger' ? '요격 반격!' : state.hero.classId === 'mage' ? '역장 반격!' : '반격!';
        addPopup(gLab, counter ? counterTag : '', col, 900);
        pushFeed(counter ? '!' : '◎', '적', `${name} → ${gLab}${counter ? ` · ${counterTag}` : dmg > 0 ? ` (-${dmg})` : ' · 무효'}`, col);
        setBanner(counter ? `${gLab}! ${counterTag}` : `${gLab} · ${dmg > 0 ? `피해 ${dmg}` : '피해 없음'}`, col, 1200);
        if (counter) {
          triggerHitstop(85);
          triggerScreenShake(9.5, 195, 0, -4);
          triggerHitZoom(1.036, 190);
        } else if (ev.grade === 'miss' && dmg > 0) {
          triggerScreenShake(Math.min(14, 7 + dmg * 0.15), 220, 0, 6);
        }
        advanceTutorialStep('defense');
      }
      break;
    case 'groggy': {
      const cls = state.hero.classId;
      const sub =
        cls === 'rogue'
          ? '약점 원을 찔러라! (중앙일수록 추가 피해)'
          : cls === 'warrior'
            ? '원을 꾹 눌러 차징 후 그어 승리의 일격!'
            : cls === 'barbarian'
              ? '위에서 아래로 내려 그어 두개골 분쇄!'
              : cls === 'ranger'
                ? '수축 링이 심장에 겹칠 때 클릭 · SPACE로 심장 관통!'
                : cls === 'mage'
                  ? '1→5번 별을 한 붓으로 이어 비전 붕괴!'
                  : '연속 드래그 · 연타로 난도질!';
      const col = cls === 'rogue' ? '#d8a6ff' : cls === 'barbarian' ? '#ff725e' : cls === 'ranger' ? '#6fe08a' : cls === 'mage' ? '#72d8ff' : '#ffd24a';
      addPopup('그로기!', sub, col, 1300);
      pushFeed('◆', '적', '그로기! 피니시 기회', col);
      setBanner('그로기! 피니시 기회!', col, 1300);
      triggerHitstop(70);
      break;
    }
    case 'item':
      if (state.phase === 'combat' && ev.fx?.kind === 'heal') {
        const isShield = ev.fx.magic === true;
        const col = isShield ? '#72d8ff' : '#6fe08a';
        pushFeed(isShield ? '◎' : '+', '나', `${ev.fx.label} → +${ev.fx.amount}`, col);
        setBanner(`${ev.fx.label} +${ev.fx.amount}`, col, 1100);
      }
      break;
    case 'swap':
      if (state.phase === 'combat') {
        pushFeed('⇄', '나', `${ev.text.replace('무기 교체: ', '')} 교체`, '#8fd0ff');
      }
      break;
    case 'info':
      if (state.phase === 'combat' && ev.fx?.target === 'enemy' && ev.fx.kind === 'heal') {
        pushFeed('+', '적', `${ev.fx.label} +${ev.fx.amount}`, '#6fe08a');
        setBanner(`${ev.fx.label} +${ev.fx.amount}`, '#6fe08a', 1100);
      }
      if (state.phase === 'combat' && performance.now() - lastHeroHitAt < 180) {
        for (const k of ['bleed', 'poison', 'slow', 'weaken', 'burn'] as const) {
          const lb = DEBUFF_LABEL[k];
          if (ev.text.includes(`: ${lb}`)) {
            const add = ` · ${lb}!`;
            if (combatBanner !== null && !combatBanner.text.includes(lb)) {
              combatBanner = { ...combatBanner, text: `${combatBanner.text}${add}` };
            }
            if (combatFeed[0] !== undefined && combatFeed[0].actor === '나' && !combatFeed[0].text.includes(lb)) {
              combatFeed[0] = { ...combatFeed[0], text: `${combatFeed[0].text} (${lb})` };
            }
            break;
          }
        }
      }
      break;
    case 'kill': {
      if (lastLeaderSnap !== null && trainingCtx === null) {
        const snap = lastLeaderSnap;
        // 다수 전투에서 후위가 이어지는 경우에만 전투 화면 안에 쓰러짐 연출을 재생 (전투 종료 → 탐험 복귀 시 잔상 방지)
        if (state.encounter !== null && state.phase === 'combat') {
          defeatFx = { ...snap, born: performance.now(), life: snap.boss ? 1150 : 620 };
        } else {
          defeatFx = null;
        }
        if (snap.boss) {
          triggerScreenShake(14, 280, 0, 5);
          triggerHitZoom(1.045, 240);
        }
      }
      break;
    }
    case 'encounter': {
      resetCombatUiState();
      const enc = state.encounter;
      if (enc !== null && trainingCtx === null) addPopup('조우!', defOf(state, state.monsters[enc.leaderId]).name, '#ffb08a', 1100);
      held.length = 0;
      pointer = null;
      pad = null;
      mapOpen = false;
      invOpen = false;
      inv.drag = null;
      openClassTutorial(state.hero.classId, false);
      break;
    }
    case 'container':
      // 상자·시체 위에 서면 루팅 창이 열린다
      invOpen = true;
      mapOpen = false;
      held.length = 0;
      pointer = null;
      pad = null;
      inv.sel = null;
      inv.page = 0;
      break;
    case 'escaped':
    case 'dead':
      finalizeRun();
      break;
    case 'loot':
      if (ev.text.startsWith('고블린 상인 구매') || ev.text.startsWith('골드 주머니에') || ev.text.startsWith('보스 개인 보상')) toast(ev.text, 'gold');
      break;
    case 'inventory':
      if (ev.text.includes('정리')) toast(ev.text, ev.text.startsWith('가방을') ? 'ok' : 'err');
      else if (ev.text.includes('나누었다')) {
        const c = accessibleContainer(state);
        if (c !== undefined) for (const it of c.items) inv.revealed.add(it.id);
        toast(ev.text, 'ok');
      } else if (ev.text.includes('빈칸이 없다') || ev.text.includes('금화가 부족') || ev.text.includes('가득 찼다') || ev.text.includes('버리거나') || ev.text.includes('할 수 없다')) {
        toast(ev.text, 'err');
      }
      break;
    case 'party':
      toast(ev.text, ev.text.includes('어그로') || ev.text.includes('레이드') ? 'gold' : 'info');
      if (state.phase === 'combat' && (ev.text.includes('어그로') || ev.text.includes('레이드'))) {
        pushFeed('◆', '레이드', ev.text, '#ffd27a');
        setBanner(ev.text, '#ffd27a', 1400);
      }
      break;
    case 'downed':
      resetCombatUiState();
      pending.length = 0;
      addPopup('쓰러졌다', '파티원이 살려 줄 수 있다', '#ff8a72', 1600);
      haptic('heavy');
      held.length = 0;
      pointer = null;
      pad = null;
      invOpen = false;
      mapOpen = false;
      break;
    case 'revived':
      addPopup('살아났다!', '체력 30%', '#8fe06a', 1400);
      haptic('ok');
      break;
    case 'warn':
      // 네임드·보스·미믹·숨겨진 상자·잠긴 문·보스 기믹: 크게 알린다
      if ((state.turn === undefined || (!state.turn.fighting && !inDanger(state)))) toast(ev.text, ev.text.startsWith('잠긴 문') ? 'info' : 'gold');
      if (!ev.text.startsWith('잠긴 문')) haptic('heavy');
      if (ev.text.includes('미믹')) addPopup('미믹!', '보물상자가 덤벼든다', '#ffb08a', 1300);
      else if (state.phase === 'combat') {
        const k = ev.text.indexOf('!');
        const head = k >= 0 ? ev.text.slice(0, k + 1) : ev.text;
        const sub = k >= 0 ? ev.text.slice(k + 1).trim() : '';
        const col = ev.text.includes('파괴') || ev.text.includes('차단') || ev.text.includes('파훼') || ev.text.includes('격파') ? '#8fe06a' : '#ff8a72';
        addPopup(head, sub, col, 1300);
        pushFeed('!', '보스', ev.text, col);
        setBanner(ev.text, col, 1400);
      }
      break;
    case 'perk': {
      // 퍽 발동: "이름! 설명" → 큰 글씨 + 작은 설명
      const k = ev.text.indexOf('!');
      const title = k >= 0 ? ev.text.slice(0, k + 1) : ev.text;
      const sub = k >= 0 ? ev.text.slice(k + 1).trim() : '';
      addPopup(title, sub, '#ffd27a', 1100);
      if (state.phase !== 'combat' && (state.turn === undefined || (!state.turn.fighting && !inDanger(state)))) toast(ev.text, 'gold');
      haptic('ok');
      break;
    }
    case 'site':
      // 선택지 결과 (창이 열릴 때의 설명은 창에 이미 보인다)
      if (openSite(state) === null && openGoblinShop(state) === null) toast(ev.text, 'info');
      break;
    default:
      break;
  }
}

function tickOnce(): void {
  if (state.encounter !== null) {
    const lm = state.monsters[state.encounter.leaderId];
    if (lm !== undefined && lm.alive) {
      const ld = defOf(state, lm);
      lastLeaderSnap = { kind: lm.kind, name: ld.name, color: ld.color, boss: ld.boss === true && lm.kind !== 'stalker' && lm.kind !== 'rival' };
    }
  }
  if (state.squad !== null && host !== null) return; // 파티 판은 hostFrame이 돌린다
  const cmd = nextCmd();
  if (cmd !== null) inputLog.push({ tick: state.tick + 1, cmd });
  // [ADMIN_HOOK] 운영자 원킬 준비(정상 시뮬레이션 처치 루트 유지) · 무적 유지
  if (isAdminNow()) applyAdminOneHitPrep(state, cmd, adminFlags);
  step(state, cmd);
  if (isAdminNow()) applyAdminGodMode(state, adminFlags);
  if (cmd !== null && state.turn !== undefined && cmd.kind === 'move' && !state.turn.acted) sfx('step');
  if (cmd !== null) {
    noteTurn(state, performance.now(), cmd);
    // 걷는 동안에는 돌리지 않는다 (물러나는 방향이 바뀌지 않게)
    if (cmd.kind === 'tact' || cmd.kind === 'wait' || cmd.kind === 'guard') followAt = performance.now() + 420;
    tellRecords();
  }
  if (cmd !== null && trainingCtx !== null) watchTraining(cmd);
  if (cmd !== null) terrainTips();
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (!endSounded) sfx(state.phase === 'dead' ? 'dead' : 'win', 250);
    endSounded = true;
    stopTravel();
  } else endSounded = false;
  for (const ev of state.events) handleEvent(ev);
}

// ---- 루프 ------------------------------------------------------------------

let cssW = 0;
let cssH = 0;
/** 휴대폰 세로 화면이면 가로 안내를 띄우고(HTML) 게임을 멈춘다 */
const portraitQuery = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

/** 화면 모드: 손가락 조작인지, 휴대폰처럼 작은 화면인지 (?ui=mobile|pc로 강제 가능) */
function detectUi(): void {
  const coarse = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
  if (forcedUi === 'mobile' || forcedUi === 'pc') {
    UI.touch = forcedUi === 'mobile';
    UI.compact = forcedUi === 'mobile';
    return;
  }
  UI.touch = coarse;
  UI.compact = coarse && Math.min(cssW, cssH) < 600;
}

/** QA 5: 전체화면 전환·배율 변경·소수점 DPR에서도 캔버스 크기와 변환 행렬을 정확히 동기화한다 */
let lastWinW = 0;
let lastWinH = 0;
let lastDpr = 0;

function syncCanvasSize(force = false): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  if (!force && winW === lastWinW && winH === lastWinH && dpr === lastDpr && canvas.width > 0 && canvas.height > 0) return;
  lastWinW = winW;
  lastWinH = winH;
  lastDpr = dpr;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const pw = Math.max(1, Math.round(rect.width * dpr));
  const ph = Math.max(1, Math.round(rect.height * dpr));
  if (!force && w === cssW && h === cssH && pw === canvas.width && ph === canvas.height) return;
  cssW = w;
  cssH = h;
  canvas.width = pw;
  canvas.height = ph;
  ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
  detectUi();
}

function resize(): void {
  syncCanvasSize(true);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 150));
window.visualViewport?.addEventListener('resize', resize);
document.addEventListener('fullscreenchange', () => {
  if (!isFullscreen()) unlockEscape();
  resize();
  setTimeout(resize, 120);
  setTimeout(resize, 350);
});
document.addEventListener('webkitfullscreenchange', () => {
  resize();
  setTimeout(resize, 120);
});
resize();

// 이전 던전이 창 닫기·새로고침으로 중단됐다면 잔류 보험(50% 회수)·축복을 사망 종료로 정산한다
let startupSettleMsg: { text: string; kind: ToastKind } | null = null;
if (hasPendingInRunGoldSinks(goldSinks)) {
  const settled = settleRunGoldSinks(goldSinks, false);
  goldSinks = settled.next;
  saveGoldSinks(goldSinks);
  if (settled.recovered.length > 0) {
    profile = { ...profile, stash: [...profile.stash, ...settled.recovered] };
    saveProfile(profile);
    const names = settled.recovered.map((it) => itemTitle(it)).join(', ');
    startupSettleMsg = {
      text: `중단된 판 장비 보험 정산 (${INSURANCE_RECOVERY_PCT}%): ${settled.recovered.length}개 창고 귀환 (${names})${settled.lostCount > 0 ? ` · ${settled.lostCount}개 소실` : ''}`,
      kind: 'gold',
    };
  } else if (settled.lostCount > 0) {
    startupSettleMsg = {
      text: `중단된 판 장비 보험 정산 (${INSURANCE_RECOVERY_PCT}%): ${settled.lostCount}개 회수 실패`,
      kind: 'err',
    };
  }
}

const urlClass = params.get('class');
if (urlClass !== null && PLAYABLE_CLASSES.includes(urlClass as ClassId) && urlClass !== state.hero.classId) openLobby(urlClass as ClassId, 'gear');
else openLobby(state.hero.classId, lobbyTab);
if (startupSettleMsg !== null) toast(startupSettleMsg.text, startupSettleMsg.kind);

/**
 * 화면 갱신 상한 (초당). 120Hz 같은 고주사율 휴대폰에서 매 화면을 다 그리면 발열·배터리가 두 배로 든다.
 * 게임 시간·판정은 실제 시각(inputMs)으로 재므로 그리는 횟수를 줄여도 판정 정확도는 그대로다.
 * 시험용: 주소에 ?fps=0 이면 상한 없음, ?fps=30 이면 30.
 */
const FPS_CAP = ((): number => {
  const v = Number(params.get('fps') ?? '60');
  return Number.isFinite(v) && v >= 0 ? v : 60;
})();
const FRAME_GAP_MS = FPS_CAP > 0 ? 1000 / FPS_CAP : 0;
/** 다음에 그릴 차례 (고르게 나누기: 90Hz 화면에서도 평균 60이 되게) */
let nextDrawAt = 0;

/**
 * 매 프레임. 본문에서 오류가 나도 다음 프레임은 반드시 예약한다 (예전에는 오류 한 번이면 루프가 멈춰 화면이 굳었다).
 * 오류가 계속 이어지면 crashGuard가 오류 화면을 띄우고 진행을 멈춘다.
 */
function frame(now: number): void {
  if (FRAME_GAP_MS > 0) {
    // 1ms 여유: 60Hz 화면의 vsync 흔들림으로 한 장씩 건너뛰지 않게
    if (now < nextDrawAt - 1) {
      requestAnimationFrame(frame);
      return;
    }
    // 오래 멈췄다 돌아오면(탭 전환 등) 밀린 만큼 몰아 그리지 않게 기준을 다시 잡는다
    nextDrawAt = now - nextDrawAt > FRAME_GAP_MS * 3 ? now + FRAME_GAP_MS : nextDrawAt + FRAME_GAP_MS;
  }
  if (!isCrashStuck()) {
    try {
      frameBody(now);
      frameOk();
    } catch (e) {
      frameFailed(e, now);
      resetContext(ctx);
    }
  } else {
    lastFrame = now;
    acc = 0;
  }
  try {
    drawCrash(ctx, cssW, cssH, now);
  } catch {
    // 오류 표시 자체가 실패해도 루프는 이어 간다
  }
  requestAnimationFrame(frame);
}

function frameBody(now: number): void {
  const rawDt = Math.max(0, now - lastFrame);
  const dt = Math.min(rawDt, 250);
  lastFrame = now;
  if (portraitQuery.matches) {
    // 세로 화면: 시간을 멈추고 누르던 입력을 놓는다 (가로 안내가 화면을 덮는다)
    acc = 0;
    held.length = 0;
    pointer = null;
    pad = null;
    placeChatInput(null, '', sendChat);
    return;
  }
  // 매 프레임 캔버스 크기 동기화 · 변환 행렬 완전 리셋 · 전체 지우기 (전체화면 잔상 및 누적 화면 밀림 원천 차단)
  syncCanvasSize();
  const scaleX = canvas.width / Math.max(1, cssW);
  const scaleY = canvas.height / Math.max(1, cssH);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  beginUiFrame(now);
  acc += dt;
  syncLink();
  pumpHostPrep(now);
  if (guest !== null) {
    guestFrame(now);
    if (guest?.stage === 'run') {
      syncJudge(dt);
      watchNewCheck(now);
    }
  } else if (!isLobby()) {
    const combatPaused = (checkCard !== null && checkCard.paused) || (classTutorial !== null && classTutorial.defensePaused);
    if (combatPaused) {
      acc = 0;
      if (trainingCtx !== null && trainingCtx.stats.firstHitAt > 0) {
        trainingCtx.stats.firstHitAt += rawDt;
        trainingCtx.stats.lastHitAt += rawDt;
      }
    }
    if (state.duel !== undefined) {
      acc = 0;
      duelFrame(now);
    }
    if (state.squad !== null && host !== null) hostFrame(now);
    while (acc >= TICK_MS) {
      acc -= TICK_MS;
      tickOnce();
    }
    syncJudge(dt);
    watchNewCheck(now);
  } else {
    acc = 0;
  }
  popups = popups.filter((p) => p.until > now);
  combatFx = combatFx.filter((f) => now - f.born < FX_LIFE_MS);
  if (watchFx.length > 0) watchFx = watchFx.filter((f) => now - f.born < FX_LIFE_MS).slice(-24);
  // 체력 변화로 얼굴 표정을 바꾼다 (전투·붕괴 피해, 물약 모두)
  if (lastHp >= 0 && state.hero.hp < lastHp) hurtAt = now;
  if (lastHp >= 0 && state.hero.hp > lastHp) healAt = now;
  lastHp = state.hero.hp;

  let chatRect: ReturnType<typeof chatInputRectNow> = null;
  let chatPh = chatPlaceholder();
  let chatSend: (text: string) => void = sendChat;
  if (isLobby() && maintenanceOn() && serverStatus !== null) {
    drawMaintenance(ctx, cssW, cssH, { status: serverStatus, signedIn: account !== null, account: account?.name ?? '', newsBadge: newsBadge(), now });
    if (newsUi.open) drawNews(ctx, cssW, cssH, newsUi, newsInfo(now));
  } else if (isLobby()) {
    // 새 버전으로 처음 켰으면 바뀐 점을 한 번 띄운다
    if (showPatchOnLobby) {
      showPatchOnLobby = false;
      openNews('patch');
      toast(`업데이트됐다: v${VERSION} · ${PATCH_LATEST.title}`, 'gold');
    }
    // 판 도중에 확정·취소된 거래가 있으면 로비에 돌아왔을 때 정리한다
    if (now > nextSettleCheck) {
      nextSettleCheck = now + 2000;
      autoSettle();
    }
    const sInfo = socialInfo(now);
    const sb = socialBadges(sInfo);
    drawLobbyChrome(ctx, cssW, cssH, {
      tab: lobbyTab,
      gold: profile.gold,
      classId: state.hero.classId,
      isFull: isFullscreen(),
      account: account === null ? '' : account.name,
      newsBadge: newsBadge(),
      now,
      questReady: questRows().filter((q) => q.ready).length,
      featReady: featsReady(),
      onlineCount: account === null ? null : social.onlineCount,
      party: partyView(),
      signedIn: account !== null,
    });
    if (lobbyTab === 'home') {
      const hInfo = homeInfo(now, sb);
      drawHome(ctx, cssW, cssH, hInfo);
      if (lobbyTutorial !== null && workshopUi.reveal === null && !newsUi.open && !questPopupOpen && !sortieModal.open) {
        drawLobbyTutorial(ctx, cssW, cssH, lobbyTutorial, hInfo, now);
      }
      if (hInfo.chat.ch === 'party') partyChatSeen = Date.now();
      if (account !== null && onlineStatus === 'signedIn' && !isAsking() && !newsUi.open && !sortieModal.open && workshopUi.reveal === null) {
        chatRect = homeChatInputRect(cssW, cssH, hInfo.party);
        chatPh = hInfo.chat.ch === 'party' ? '파티원에게 (Enter)' : '모두에게 (Enter)';
        chatSend = sendHomeChat;
      }
    } else if (lobbyTab === 'codex') {
      drawCodex(ctx, cssW, cssH, myRecords());
    } else if (lobbyTab === 'options') {
      drawOptions(ctx, cssW, cssH, optionsInfo());
    } else if (lobbyTab === 'class') {
      const savedGear: Partial<Record<ClassId, number>> = {};
      for (const id of CLASS_IDS) savedGear[id] = Object.keys(profile.loadouts[id] ?? {}).length;
      const levels: Partial<Record<ClassId, ReturnType<typeof levelOf>>> = {};
      for (const id of CLASS_IDS) levels[id] = levelOf(classXp(profile, id));
      drawClassTab(ctx, cssW, cssH, {
        now,
        selected: state.hero.classId,
        savedGear,
        stash: profile.stash,
        pocket: profile.pocket,
        runs: profile.runs,
        escapes: profile.escapes,
        levels,
        perks: classPerks(profile, state.hero.classId),
        skills: classSkillsOf(profile, state.hero.classId),
        hero: state.hero,
        view: classView,
        statSel,
        signedIn: account !== null,
        listMode: classListMode,
        adv: classListMode === 'adv' ? advTabInfo() : null,
      });
      if (statAllocOpen) {
        const v = statAllocView();
        if (v === null) closeStatAlloc();
        else drawStatAlloc(ctx, cssW, cssH, v, now);
      }
    } else if (lobbyTab === 'hideout') {
      drawHideout(ctx, cssW, cssH, hideoutInfo(), hideoutTab, hideoutTrainPage);
    } else if (lobbyTab === 'gear') {
      updateReveal(state, inv, dt, cssW, cssH, invTop(), now);
      drawInventory(ctx, cssW, cssH, state, inv, now, invTop());
    } else if (lobbyTab === 'merchant') {
      drawMerchantTab(ctx, cssW, cssH, state, merch, merchInfo(now), inv, now);
      if (merch.open && merch.companion !== null) {
        const ca = merchCompanionArea(cssW, cssH);
        drawCompanions(ctx, ca.area, ca.s, { ...companionsInfo(now), sel: merch.companion }, false);
      }
    } else if (lobbyTab === 'trade') {
      drawTradeTab(ctx, cssW, cssH, tradeUi, tradeInfo(), now);
    } else {
      if (socialUi.view === 'chat' && socialUi.chatCh === 'dm') markDmsRead();
      drawSocialTab(ctx, cssW, cssH, socialUi, sInfo);
      chatRect = chatInputRectNow();
    }
    fadeIn(ctx, contentRect(cssW, cssH), tabChangedAt);
    if (workshopUi.reveal !== null) drawCrateRevealOverlay(ctx, cssW, cssH, workshopUi.reveal, now);
    else if (sortieModal.open) {
      chatRect = null;
      drawSortieModal(ctx, cssW, cssH, sortieModalInfo(now));
    } else if (newsUi.open) drawNews(ctx, cssW, cssH, newsUi, newsInfo(now));
    else if (faceUi.open) drawFaces(ctx, cssW, cssH, faceUi, faceInfo(now));
    else if (questPopupOpen) drawQuestPopup(ctx, cssW, cssH, questRows());
    drawFxSprites(ctx, now); // 레벨업 같은 로비 이펙트
  } else if (guest !== null && guest.stage === 'joining') {
    drawBackdrop(ctx, cssW, cssH);
    const dots = '.'.repeat(1 + (Math.floor(now / 400) % 3));
    txt(ctx, `방장의 던전으로 들어가는 중${dots}`, cssW / 2, cssH / 2 - 10, 20, TH.gold, { align: 'center', bold: true, title: true, shadow: true });
    txt(ctx, `${partyName(guest.leader)}님 기기에서 판이 열린다`, cssW / 2, cssH / 2 + 22, 13, TH.textDim, { align: 'center' });
  } else if (watching()) {
    drawWatch(now);
  } else if (state.encounter !== null && (state.phase === 'combat' || state.phase === 'dead')) {
    // v2.0 적 공격 예고가 시작되면 한 번 진동
    const wu = enemyWindup(state);
    if (wu !== null && !windupBuzzed) {
      windupBuzzed = true;
      haptic('tap');
    } else if (wu === null) windupBuzzed = false;
    drawCombat(ctx, cssW, cssH, state, {
      simMs: simNowMs(),
      realMs: now,
      popups,
      beatGrades: judge !== null ? judge.beats : [],
      fx: combatFx,
      pressed: pressedAction,
      warriorCharge: warriorChargeProgress(now),
      warriorChargePos: warriorCharge !== null && warriorCharge.pointerId !== -1 ? { x: warriorCharge.x, y: warriorCharge.y } : null,
      rangerPull: rangerPull !== null ? { at: rangerPull.at, x0: rangerPull.x0, y0: rangerPull.y0, x: rangerPull.x, y: rangerPull.y } : null,
      feed: combatFeed,
      banner: combatBanner,
      fxMs: now < hitstopUntil ? hitstopFrozenMs : now,
      spellGuide:
        mageCircleMode(state) !== null
          ? { selectedAction: spellSelectedAction, litCount: spellDraw?.litCount ?? 0, trail: spellDraw?.pts ?? [], feedback: spellFeedback }
          : null,
      parryDrag: parryDrag !== null ? { x: parryDrag.x, y: parryDrag.y, armed: parryDrag.inSocket } : null,
      pendulumOffset: pendulum !== null ? pendulum.offsetX : 0,
      rangedDodge,
      rangerIntercept,
      meleeAttack,
      meleeAttackAction,
      meleeDefense,
      defenseWindowless: isDefenseWindowless(),
    });
    if (state.encounter !== null) {
      const lm = state.monsters[state.encounter.leaderId];
      if (lm !== undefined && lm.alive) {
        const ld = defOf(state, lm);
        lastLeaderSnap = { kind: lm.kind, name: ld.name, color: ld.color, boss: ld.boss === true && lm.kind !== 'stalker' && lm.kind !== 'rival' };
      }
    }
    if (defeatFx !== null) {
      if (now - defeatFx.born >= defeatFx.life) defeatFx = null;
      else drawDefeatFx(ctx, cssW, cssH, defeatFx, now);
    }
    drawSlash(ctx, now);
    drawFxSprites(ctx, now);
    if (trainingCtx !== null) {
      drawTrainingHud(ctx, cssW, cssH, trainingCtx.stats, now, classTutorial !== null);
    }
    if (classTutorial !== null) {
      drawClassTutorial(ctx, cssW, cssH, classTutorial, {
        state,
        simMs: simNowMs(),
        realMs: now,
        meleeDefense,
        rangerIntercept,
        rangedDodge,
        spellSelectedAction,
      });
    } else if (checkCard !== null) {
      if (now > checkCard.until) checkCard = null;
      else {
        const introMode = isMeleePatternDefense(state)
          ? (state.hero.classId as 'warrior' | 'barbarian' | 'rogue')
          : isRangerPatternDefense(state)
            ? 'ranger'
            : isRangedDefense(state);
        drawCheckIntro(ctx, cssW, cssH, checkCard.type, checkCard.paused, now, introMode);
      }
    }
    if (state.phase === 'dead') {
      const n = watchableMates();
      drawEndOverlay(ctx, cssW, cssH, state, n > 0 ? (host !== null ? '파티원이 남아 있다 · 관전하며 기다리거나 나가기 (나가면 미궁이 닫힌다)' : '파티원이 남아 있다 · 관전하거나 로비로') : undefined, runXp, account !== null);
      if (n > 0) drawEndBar(ctx, cssW, cssH, n, host !== null);
    } else drawFullscreenButton(ctx, fullscreenButton(cssW, 'combat'), isFullscreen());
  } else {
    if (defeatFx !== null) defeatFx = null;
    drawExplore(ctx, cssW, cssH, state, { seed, realMs: now, hurtAt, healAt, padDir: pad?.dir ?? null, party: state.duel !== undefined ? undefined : mySlot() });
    if (patternActive() && (state.phase !== 'explore' || state.turn === undefined)) cancelPattern();
    tickPattern(now);
    stepAim(now);
    stepFollow(now);
    stepForecast();
    stepBoon();
    stepParty(now);
    stepGuardChain(now);
    drawPattern(ctx, cssW, cssH, now);
    drawFxSprites(ctx, now);
    if (state.phase === 'dead' || state.phase === 'escaped') {
      const n = watchableMates();
      drawEndOverlay(ctx, cssW, cssH, state, n > 0 ? (host !== null ? '파티원이 남아 있다 · 관전하며 기다리거나 나가기 (나가면 미궁이 닫힌다)' : '파티원이 남아 있다 · 관전하거나 로비로') : undefined, runXp, account !== null);
      if (n > 0) drawEndBar(ctx, cssW, cssH, n, host !== null);
    }
    else if (mapOpen) drawMap(ctx, cssW, cssH, state, now, mapLook);
    else if (invOpen) {
      updateReveal(state, inv, dt, cssW, cssH, 0, now);
      drawInventory(ctx, cssW, cssH, state, inv, now, 0);
    } else {
      if (state.duel !== undefined) drawDuelHud(ctx, cssW, cssH, state.duel, duelHud(now));
      else if (trainingCtx !== null) drawTurnTraining(ctx, cssW, state, turnTr);
      if (state.phase === 'explore' && trainingCtx === null) drawQuestTracker(ctx, cssW, cssH, questTrackerTop(state), questRows(), questTrackOpen);
      if (roamShown()) button(ctx, roamRect(), roaming !== null ? '멈추기' : UI.touch ? '자동 탐험' : '자동 탐험 (G)', { size: 12, active: roaming !== null });
      drawSitePrompt(ctx, cssW, cssH, state, now);
      drawGoblinShop(ctx, cssW, cssH, state, now);
      drawFullscreenButton(ctx, fullscreenButton(cssW, 'explore'), isFullscreen());
      if (state.duel !== undefined) drawDuelEnd(ctx, cssW, cssH, state.duel, duelHud(now));
    }
  }
  // [ADMIN_HOOK] 운영자 모달이 열려 있으면 HTML 채팅 입력창이 모달 위에 겹치지 않게 숨긴다
  if (adminUi.open) chatRect = null;
  placeChatInput(chatRect, chatPh, chatSend);
  // [ADMIN_HOOK] 운영자 플로팅 GM 버튼 및 전용 테스트 콘솔 모달
  if (isAdminNow()) {
    const aCtx = adminContext();
    drawAdminButton(ctx, cssW, cssH, aCtx);
    if (adminUi.open) drawAdminModal(ctx, cssW, cssH, adminUi, aCtx);
  }
  if (spellWheel !== null) {
    if (scrollbookUsable()) drawSpellWheel(ctx, cssW, cssH, state, spellWheel.hover);
    else spellWheel = null;
  }
  drawToasts(ctx, cssW, isLobby() ? lobbyLayout(cssW, cssH).top : state.duel !== undefined ? (UI.compact ? 112 : 128) : aimHold !== null ? 98 : 50);
  canvas.style.cursor = endUiFrame(ctx) ? 'pointer' : 'default';
}

// ---- 온라인 (Firebase: Google 로그인 · 서버 저장 · 경매장 · 1:1 거래) ---------------------------

let api: OnlineApi | null = null;

/** 다른 기기·탭이 이 계정 기록을 바꿔, 이 화면은 더 저장하지 않는다 (다시 불러와야 한다) */
let accountStale = false;
let staleShown = false;

/** 다른 기기·탭에서 계정 기록이 바뀌었다고 알리고 다시 불러온다 */
function showAccountStale(): void {
  accountStale = true;
  if (staleShown) return;
  // 다른 창이 떠 있으면 닫힐 때까지 기다렸다가 띄운다
  if (isAsking()) {
    setTimeout(showAccountStale, 500);
    return;
  }
  staleShown = true;
  void showNotice(
    '다른 곳에서 이 계정을 쓰고 있다',
    [
      '다른 기기나 다른 탭에서 이 계정의 기록이 바뀌었다.',
      '서로 덮어써서 진행이 사라지거나 물건이 겹치지 않도록, 이 화면의 진행은 더 저장하지 않는다.',
      '다시 불러오면 최신 기록으로 이어서 할 수 있다.',
    ],
    '다시 불러오기',
  ).then(() => window.location.reload());
}
let onlineStatus: OnlineStatus = 'loading';
let listings: Listing[] = [];
let myListings: Listing[] = [];
let trades: Trade[] = [];
let tradeUi: TradeUi = createTradeUi();
/** 지금 정리(받기·돌려받기) 중인 거래 */
const settling = new Set<string>();
let nextSettleCheck = 0;

function tradeMessage(text: string, kind: ToastKind = 'info'): void {
  toast(text, kind);
}

/** 거래 탭 알림: 받은 1:1 거래 신청 + 대금을 안 받은 매물 */
function tradeBadge(): number {
  if (account === null) return 0;
  const uid = account.uid;
  return trades.filter((t) => t.status === 'pending' && t.b === uid).length + myListings.filter((l) => l.status === 'sold' && !l.collected).length;
}

function tradeInfo(): TradeInfo {
  return { status: onlineStatus, account, listings, myListings, trades, stash: accessibleContainer(state)?.items ?? [], gold: profile.gold };
}

/**
 * 서버 작업 결과(창고·골드가 바뀐 프로필)를 받아들인다. 로비를 다시 만들지 않고 창고만 바꿔서,
 * 진행 중인 1:1 거래 제안이 가리키는 아이템 id가 그대로 유지되게 한다.
 */
function adoptStash(p: Profile): void {
  const stash = accessibleContainer(state);
  profile = { ...profile, gold: p.gold };
  if (!isLobby() || stash === undefined) {
    profile = { ...profile, stash: p.stash };
    saveProfile(profile);
    return;
  }
  const used = new Set<number>();
  for (const e of state.bag) used.add(e.item.id);
  for (const e of state.pocket) used.add(e.item.id);
  for (const it of Object.values(state.equipment)) if (it !== null) used.add(it.id);
  const maxId = Math.max(state.nextItemId, ...p.stash.map((it) => it.id + 1));
  state.nextItemId = maxId;
  stash.items = p.stash.map((it) => {
    const copy = { ...it };
    if (copy.id <= 0 || used.has(copy.id)) copy.id = state.nextItemId++;
    used.add(copy.id);
    inv.revealed.add(copy.id);
    return copy;
  });
  tradeUi.sel = null;
  saveLobby();
}

/** 서버 작업 하나 (그동안 거래 탭 입력을 막는다) */
async function runOnline<T>(fn: (a: OnlineApi) => Promise<T>): Promise<T | null> {
  if (api === null) {
    tradeMessage('서버에 아직 연결되지 않았다', 'err');
    return null;
  }
  if (tradeUi.busy) return null;
  tradeUi.busy = true;
  try {
    return await fn(api);
  } catch (e) {
    tradeMessage(e instanceof Error ? e.message : String(e), 'err');
    return null;
  } finally {
    tradeUi.busy = false;
  }
}

async function refreshListings(): Promise<void> {
  const list = await runOnline((a) => a.fetchListings());
  if (list !== null) listings = list;
}

/** 확정된 거래는 받고, 취소된 거래는 맡긴 것을 돌려받는다 (로비에 있을 때 자동으로) */
function autoSettle(): void {
  if (api === null || account === null || !isLobby()) return;
  // 등록 기한(3일)이 지난 내 매물은 창고로 돌려받는다
  for (const l of myListings) {
    if (!listingExpired(l) || settling.has(l.id)) continue;
    settling.add(l.id);
    void api
      .cancelListing(l.id)
      .then((p) => {
        adoptStash(p);
        tradeMessage(`기한이 지난 매물을 돌려받았다: ${itemTitle(l.item)}`, 'info');
      })
      .catch(() => undefined)
      .finally(() => settling.delete(l.id));
  }
  for (const t of trades) {
    const me = t.a === account.uid ? 'a' : 'b';
    const need = (t.status === 'locked' && !t[`${me}Claimed`]) || (t.status === 'cancelled' && t[`${me}Escrowed`]);
    if (!need || settling.has(t.id)) continue;
    settling.add(t.id);
    const a = api;
    void a
      .settleTrade(t.id)
      .then((p) => {
        if (p === null) return;
        adoptStash(p);
        tradeMessage(t.status === 'locked' ? '거래 완료: 받은 물건이 창고에 들어왔다' : '거래 취소: 맡긴 것을 돌려받았다', t.status === 'locked' ? 'ok' : 'info');
      })
      .catch((e: unknown) => tradeMessage(e instanceof Error ? e.message : String(e), 'err'))
      .finally(() => settling.delete(t.id));
  }
}

function startOnline(): void {
  // 다른 곳에서 계정 기록이 바뀐 뒤에는 이 화면 기록을 올리지 않는다
  setProfileSaveHook((p) => {
    if (!accountStale) api?.pushProfile(p);
  });
  import('./online/online')
    .then((m) =>
      m.initOnline({
        onAccount(acc) {
          account = acc;
          onlineStatus = acc === null ? 'signedOut' : 'signedIn';
          socialSince = performance.now();
          if (acc === null) {
            trades = [];
            myListings = [];
            listings = [];
            if (!guestAllowsTheme(settings.dungeonTheme) || !guestAllowsDifficulty(settings.difficulty)) {
              settings.dungeonTheme = 'dungeon';
              settings.difficulty = 'normal';
              saveSettings();
            }
          }
          if (isLobby()) {
            state.stashMax = currentStashMax();
            if (acc === null) state.dungeonTheme = 'dungeon';
          }
        },
        onServerProfile(p, behind) {
          const localNick = cleanNickname(profile.nickname);
          if (p !== null && trainingCtx?.onboarding === true) {
            settings.onboardingDone = true;
            saveSettings();
            closeClassTutorial();
            finishTraining(false);
          }
          if (p !== null && behind && !isLobby()) {
            // 판 도중인데 이 기기 기록이 서버보다 옛것이다: 올리면 다른 기기에서 한 진행을 덮어쓴다
            showAccountStale();
            return;
          }
          if (p === null || !isLobby()) {
            // 계정에 저장본이 없거나 판 도중이면 지금 기기의 기록을 올린다
            api?.pushProfile(profile);
            void api?.flush();
            if (account !== null && !account.hasNickname) {
              if (localNick !== '') void api?.setNickname(localNick).catch(() => undefined);
              else if (isLobby() && nickPromptedUid !== account.uid) {
                nickPromptedUid = account.uid;
                openNicknamePrompt(true);
              }
            }
            return;
          }
          const mergedNick = cleanNickname(p.nickname) || localNick;
          profile = mergedNick !== '' ? { ...p, nickname: mergedNick } : p;
          saveProfile(profile);
          advSel = profile.lastAdv ?? null;
          advDraft = null;
          openLobby(PLAYABLE_CLASSES.includes(p.lastClass) ? p.lastClass : 'warrior', lobbyTab);
          if (account !== null && !account.hasNickname) {
            if (mergedNick !== '') {
              void api?.setNickname(mergedNick).catch(() => undefined);
            } else if (nickPromptedUid !== account.uid) {
              nickPromptedUid = account.uid;
              openNicknamePrompt(true);
            }
          }
          tradeMessage(`${account?.name ?? ''} 계정의 기록을 불러왔다`, 'ok');
          if (lobbyTab === 'trade') void refreshListings();
        },
        onTrades(list) {
          trades = list;
          autoSettle();
        },
        onStale() {
          showAccountStale();
        },
        onMyListings(list) {
          myListings = list;
        },
        onSocial(st) {
          onSocialState(st);
        },
        onStatus(s) {
          onServerStatus(s);
        },
        onNotices(list) {
          const fresh = list.some((n) => n.at > settings.seenNoticeAt);
          if (fresh && notices.length > 0 && list[0]?.id !== notices[0]?.id) toast(`새 공지: ${list[0].title}`, 'gold');
          notices = list;
        },
        onError(message) {
          tradeMessage(message, 'err');
        },
      }),
    )
    .then((a) => {
      api = a;
      if (account === null) onlineStatus = 'signedOut';
    })
    .catch(() => {
      onlineStatus = 'offline';
    });
}

function onTradeDown(x: number, y: number): void {
  const hit = hitTrade(tradeUi, tradeInfo(), cssW, cssH, x, y);
  if (hit === null) return;
  const stash = accessibleContainer(state);
  switch (hit.kind) {
    case 'view':
      tradeUi = { ...tradeUi, view: hit.view, page: 0, sel: null };
      return;
    case 'login':
      if (account === null) void runOnline((a) => a.signIn());
      else void runOnline((a) => a.signOut());
      return;
    case 'mode':
      tradeUi = { ...tradeUi, mode: hit.mode, page: 0, sel: null };
      if (hit.mode === 'buy') void refreshListings();
      return;
    case 'filter':
      tradeUi = { ...tradeUi, filter: hit.filter, page: 0, sel: null };
      return;
    case 'refresh':
      void refreshListings();
      return;
    case 'select': {
      tradeUi.sel = hit.key;
      // 팔기: 고르면 상인 구매가(가치의 3배)를 기본 가격으로
      if (tradeUi.mode === 'sell' && hit.key.startsWith('i:')) {
        const it = stash?.items.find((i2) => `i:${i2.id}` === hit.key);
        if (it !== undefined) tradeUi.price = Math.max(1, itemValue(it) * 3);
      }
      return;
    }
    case 'page':
      tradeUi.page = Math.max(0, tradeUi.page + hit.delta);
      return;
    case 'buy': {
      const id = tradeUi.sel;
      if (id === null) return tradeMessage('살 매물을 고르세요', 'err');
      void runOnline((a) => a.buyListing(id)).then((p) => {
        if (p === null) return;
        adoptStash(p);
        listings = listings.filter((l) => l.id !== id);
        tradeMessage('구매했다 → 창고', 'gold');
      });
      return;
    }
    case 'price':
      tradeUi.price = Math.max(1, tradeUi.price + hit.delta);
      return;
    case 'priceInput':
      void askText({ title: '판매 가격 (골드)', numeric: true, initial: String(tradeUi.price), maxLength: 7 }).then((v) => {
        const n = Number(v);
        if (v !== null && Number.isInteger(n) && n > 0) tradeUi.price = n;
      });
      return;
    case 'list': {
      const key = tradeUi.sel;
      if (key === null || !key.startsWith('i:')) return tradeMessage('올릴 물건을 고르세요', 'err');
      const itemId = Number(key.slice(2));
      const listIt = stash?.items.find((x) => x.id === itemId);
      if (listIt !== undefined && hasSealedItem(listIt)) return tradeMessage('봉인된 공허 주머니는 먼저 내용물을 꺼낸 뒤 등록할 수 있다', 'err');
      const price = tradeUi.price;
      void runOnline((a) => a.createListing(itemId, price)).then((p) => {
        if (p === null) return;
        adoptStash(p);
        tradeMessage(`${price}골드에 올렸다 (내 물건 탭에서 확인)`, 'ok');
      });
      return;
    }
    case 'collect':
      void runOnline((a) => a.collectSales()).then((r) => {
        if (r === null) return tradeMessage('받을 대금이 없다', 'err');
        adoptStash(r.profile);
        tradeMessage(`대금 ${r.gold}골드를 받았다 (${r.count}건, 수수료 제외)`, 'gold');
      });
      return;
    case 'cancelListing': {
      const id = tradeUi.sel;
      const l = myListings.find((x) => x.id === id);
      if (id === null || l === undefined || l.status !== 'open') return tradeMessage('내릴 매물을 고르세요', 'err');
      void runOnline((a) => a.cancelListing(id)).then((p) => {
        if (p === null) return;
        adoptStash(p);
        tradeMessage('내렸다 → 창고', 'ok');
      });
      return;
    }
    case 'requestTrade':
      if (activeTrade(tradeInfo()) !== null) return tradeMessage('진행 중인 거래를 먼저 끝내 주세요', 'err');
      void askText({ title: '거래할 상대의 코드 (6자리)', placeholder: '예: AB3CDE', maxLength: 6 }).then((code) => {
        if (code === null || code === '') return;
        void runOnline((a) => a.requestTrade(code)).then((r) => {
          if (r !== null) tradeMessage('거래를 신청했다. 상대가 수락하면 시작된다', 'ok');
        });
      });
      return;
    case 'respond':
      if (hit.accept && activeTrade(tradeInfo()) !== null) return tradeMessage('진행 중인 거래를 먼저 끝내 주세요', 'err');
      void runOnline((a) => a.respondTrade(hit.id, hit.accept));
      return;
    case 'toggleOffer':
    case 'gold': {
      const t = activeTrade(tradeInfo());
      if (t === null || account === null || stash === undefined) return;
      const me = t.a === account.uid ? 'a' : 'b';
      let items = [...t[`${me}Items`]];
      let gold = t[`${me}Gold`];
      if (hit.kind === 'toggleOffer') {
        const has = items.some((it) => it.id === hit.itemId);
        const it = stash.items.find((x) => x.id === hit.itemId);
        if (has) items = items.filter((x) => x.id !== hit.itemId);
        else if (it !== undefined) {
          if (hasSealedItem(it)) return tradeMessage('봉인된 공허 주머니는 먼저 내용물을 꺼낸 뒤 거래할 수 있다', 'err');
          items.push(it);
        }
      } else {
        gold = Math.max(0, Math.min(profile.gold, gold + hit.delta));
      }
      void runOnline((a) => a.setOffer(t.id, items, gold));
      return;
    }
    case 'lock': {
      const t = activeTrade(tradeInfo());
      if (t === null || account === null || t.status !== 'open') return;
      const me = t.a === account.uid ? 'a' : 'b';
      if (t[`${me}Locked`]) {
        void runOnline((a) => a.unlockOffer(t.id, false)).then((p) => {
          if (p !== null) adoptStash(p);
        });
      } else {
        void runOnline((a) => a.lockOffer(t.id)).then((p) => {
          if (p === null) return;
          adoptStash(p);
          tradeMessage('확정했다: 제안한 물건과 골드를 거래에 맡겼다. 상대도 확정하면 교환된다', 'ok');
        });
      }
      return;
    }
    case 'cancelTrade': {
      const t = activeTrade(tradeInfo());
      if (t === null) return;
      if (hit.refundOnly) {
        void runOnline((a) => a.unlockOffer(t.id, true)).then((p) => {
          if (p === null) return;
          adoptStash(p);
          tradeMessage('맡긴 것을 돌려받았다. 제안을 다시 고를 수 있다', 'info');
        });
      } else {
        void runOnline((a) => a.cancelTrade(t.id)).then((p) => {
          if (p !== null) adoptStash(p);
          tradeMessage('거래를 취소했다', 'info');
        });
      }
      return;
    }
  }
}


// ---- 소셜 ------------------------------------------------------------------

const BAD_WORDS = ['씨발', '시발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새끼', '좆', '존나', 'fuck', 'shit', 'bitch'];

/** 욕설은 *로 가린다 (간단한 목록. 신고·차단이 함께 있다) */
function cleanWords(text: string): string {
  let out = text;
  for (const w of BAD_WORDS) out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '*'.repeat(w.length));
  return out;
}

function socialInfo(now: number): SocialInfo {
  const classId = (trainingCtx?.lobby ?? state).hero.classId;
  return {
    status: onlineStatus,
    account,
    social,
    blocked,
    dmSeen: settings.dmSeen,
    myClass: classId,
    faceOf: faceOfMember,
    titleOf: titleOfMember,
    now,
  };
}

function chatInputRectNow(): ReturnType<typeof chatInputRect> {
  if (account === null || onlineStatus !== 'signedIn' || isAsking()) return null;
  if (socialUi.chatCh === 'party' && social.party === null) return null;
  return chatInputRect(cssW, cssH, socialUi);
}

function chatPlaceholder(): string {
  if (socialUi.chatCh === 'party') return '파티원에게 말하기 (Enter)';
  if (socialUi.chatCh === 'dm') return socialUi.dmTo === null ? '친구 목록이나 채팅에서 이름을 눌러 받는 사람을 고르세요' : `${socialUi.dmTo.name}님에게 귓속말 (Enter)`;
  return '모두에게 말하기 (Enter · 2초에 한 번)';
}

function markDmsRead(): void {
  let last = settings.dmSeen;
  for (const m of social.dms) if (!m.out && m.at > last) last = m.at;
  if (last > settings.dmSeen) {
    settings.dmSeen = last;
    saveSettings();
  }
}

const seenRequests = new Set<string>();
const seenInvites = new Set<string>();
let notifiedDm = 0;

/** 서버에서 소셜 상태가 바뀌었다: 새 친구 요청·파티 초대·귓속말은 로비에 있을 때 알림으로 */
function onSocialState(st: SocialState): void {
  const quiet = performance.now() - socialSince < 5000 || !isLobby();
  const viewingDm = isLobby() && lobbyTab === 'social' && socialUi.view === 'chat' && socialUi.chatCh === 'dm';
  for (const f of st.friends) {
    if (f.status !== 'pending' || !f.incoming || seenRequests.has(f.id)) continue;
    seenRequests.add(f.id);
    if (!quiet) toast(`${f.name}님이 친구 요청을 보냈다 (소셜 탭)`, 'info');
  }
  for (const p of st.invites) {
    if (seenInvites.has(p.id)) continue;
    seenInvites.add(p.id);
    if (!quiet) toast(`${p.names[p.leader] ?? '?'}님이 파티에 초대했다 (소셜 탭)`, 'info');
  }
  for (const m of st.dms) {
    if (m.out || m.at <= notifiedDm || blocked.has(m.uid)) continue;
    notifiedDm = m.at;
    if (!quiet && !viewingDm) toast(`귓속말 · ${m.name}: ${m.text}`, 'info');
  }
  notePartyChange(social.party, st.party, quiet);
  social = st;
  if (st.party === null) socialUi.invitePick = false;
  // 파티를 막 만들었으면 기다리던 초대를 보낸다
  if (pendingInvite !== null && st.party !== null && account !== null && st.party.leader === account.uid) {
    const uid = pendingInvite;
    pendingInvite = null;
    void runSocial((a) => a.social.inviteParty(uid)).then((r) => {
      if (r !== null) toast('파티를 만들고 초대를 보냈다', 'ok');
    });
  }
}

/** 내가 직접 나가거나 해산하는 중 (그때는 해산 알림을 띄우지 않는다) */
let leavingParty = false;

/** 파티 해산·나감·내보냄을 알린다 [2026-12-13 QA: 해산 때 따로 보이는 게 없었다] */
function notePartyChange(before: SocialState['party'], after: SocialState['party'], quiet: boolean): void {
  if (quiet || account === null || before === null) return;
  const me = account.uid;
  if (after === null || after.id !== before.id) {
    if (leavingParty) return;
    const leaderName = before.names[before.leader] ?? '방장';
    if (before.leader === me) return;
    void showNotice('파티 해산', [`${leaderName}님의 파티가 해산됐거나, 파티에서 내보내졌다.`, '다시 함께하려면 소셜 탭에서 새로 초대를 받으세요.'], '확인');
    return;
  }
  // 방장: 파티원이 나갔다
  if (before.leader === me) {
    for (const uid of before.members) {
      if (uid !== me && !after.members.includes(uid)) toast(`${before.names[uid] ?? '파티원'}님이 파티를 나갔다`, 'info');
    }
  }
  // 방장이 바뀌지는 않는다 (방장이 나가면 해산)
}

/** 소셜 서버 작업 하나 (그동안 소셜 탭 입력을 막는다). 실패하면 알림을 띄우고 null */
async function runSocial<T>(fn: (a: OnlineApi) => Promise<T>): Promise<{ v: T } | null> {
  if (api === null || account === null) {
    toast('먼저 Google로 로그인해 주세요 (거래 탭)', 'err');
    return null;
  }
  if (socialUi.busy) return null;
  socialUi.busy = true;
  try {
    return { v: await fn(api) };
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), 'err');
    return null;
  } finally {
    socialUi.busy = false;
  }
}

function sendChat(text: string): void {
  sendChatTo(socialUi.chatCh, text);
}

/** 로비 홈 채팅 상자에서 보내기 (전체·파티) */
function sendHomeChat(text: string): void {
  sendChatTo(homeChatCh(), text);
}

function homeChatCh(): 'all' | 'party' {
  return settings.homeChat === 'party' && social.party !== null ? 'party' : 'all';
}

function sendChatTo(ch: ChatChannel, text: string): void {
  if (api === null || account === null) return;
  if (text.trim() === '') return;
  if (ch === 'dm' && socialUi.dmTo === null) return toast('귓속말 받을 사람을 먼저 고르세요', 'err');
  if (ch === 'party' && social.party === null) return toast('파티에 들어가 있지 않다', 'err');
  const body = cleanWords(text);
  clearChatInput();
  void api.social
    .sendChat(ch, body, ch === 'dm' ? (socialUi.dmTo ?? undefined) : undefined, profile.records?.title ?? '')
    .then(() => {
      socialUi.scroll = 0;
    })
    .catch((e: unknown) => toast(e instanceof Error ? e.message : String(e), 'err'));
}

// ---- 운영: 공지·패치노트(확성기) · 점검 화면 · 업데이트 알림 ------------------------------

let serverStatus: ServerStatus | null = null;
let notices: Notice[] = [];
let newsUi: NewsUi = createNewsUi();
/** 배포된 새 버전이 있다 (새로고침하면 적용) */
let updateReady = false;
let maintWarned = false;
/** 파티 채팅을 마지막으로 본 시각 (홈 채팅 상자의 빨간 점) */
let partyChatSeen = Date.now();
/** 새 버전으로 처음 켰다: 로비에 오면 패치노트를 한 번 띄운다 */
let showPatchOnLobby = settings.seenVersion !== VERSION && (settings.seenVersion !== '' || profile.runs > 0);
if (settings.seenVersion === '' && !showPatchOnLobby) {
  // 처음 하는 사람에게는 업데이트 알림 대신 그냥 지금 버전으로 둔다
  settings.seenVersion = VERSION;
  saveSettings();
}

/** 점검 중이고 이 계정은 허용 목록에 없다 */
function maintenanceOn(): boolean {
  if (serverStatus === null || !serverStatus.maintenance) return false;
  return !(account !== null && serverStatus.allow.includes(account.uid));
}

function unseenNotice(): boolean {
  return notices.some((n) => n.at > settings.seenNoticeAt);
}

function unseenPatch(): boolean {
  return settings.seenVersion !== VERSION;
}

function newsBadge(): boolean {
  return unseenNotice() || unseenPatch() || updateReady;
}

function markNewsSeen(tab: NewsTab): void {
  if (tab === 'patch') settings.seenVersion = VERSION;
  else settings.seenNoticeAt = Math.max(settings.seenNoticeAt, ...notices.map((n) => n.at));
  saveSettings();
}

function openNews(tab?: NewsTab): void {
  closeGoldWorkshop();
  sortieModal = { open: false, soloOverride: false };
  primaryId = null;
  const t = tab ?? (unseenNotice() ? 'notice' : 'patch');
  newsUi = { ...newsUi, open: true, tab: t, scroll: 0, drag: null };
  markNewsSeen(t);
}

function newsInfo(now: number): NewsInfo {
  loadPatchNotes();
  return { notices, patches: patchList ?? [PATCH_LATEST], unseenNotice: unseenNotice(), unseenPatch: unseenPatch(), updateReady, version: VERSION, now };
}

function onNewsDown(x: number, y: number): void {
  const hit = hitNews(cssW, cssH, updateReady, x, y);
  switch (hit) {
    case 'outside':
    case 'close':
      newsUi.open = false;
      return;
    case 'notice':
    case 'patch':
      if (newsUi.tab !== hit) newsUi = { ...newsUi, tab: hit, scroll: 0 };
      markNewsSeen(hit);
      return;
    case 'up':
      newsUi.scroll = Math.max(0, newsUi.scroll - 160);
      return;
    case 'down':
      newsUi.scroll += 160;
      return;
    case 'reload':
      saveLobby();
      window.location.reload();
      return;
    case 'body':
      newsUi.drag = { y0: y, s0: newsUi.scroll };
      return;
    default:
      return;
  }
}

function onMaintDown(x: number, y: number): void {
  const hit = hitMaintenance(cssW, cssH, x, y);
  if (hit === 'news') openNews();
  else if (hit === 'fullscreen') toggleFullscreen();
  else if (hit === 'login') {
    if (account === null) void runOnline((a) => a.signIn());
    else void runOnline((a) => a.signOut());
  }
}

/** 점검 상태가 바뀌었다 */
function onServerStatus(s: ServerStatus | null): void {
  const was = maintenanceOn();
  serverStatus = s;
  const now = maintenanceOn();
  if (now && !was) {
    if (!isLobby()) {
      if (!maintWarned) toast('점검이 시작됐다 · 이 판은 끝까지 할 수 있고, 끝나면 점검 화면이 뜬다', 'err');
      maintWarned = true;
    } else newsUi.open = false;
  }
  if (!now) maintWarned = false;
}

/** 배포된 version.json의 빌드 번호가 지금 것과 다르면 새 업데이트 */
async function checkVersion(): Promise<void> {
  if (updateReady || window.location.protocol === 'file:') return;
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.json()) as { build?: unknown };
    if (typeof v.build === 'string' && v.build !== __BUILD_ID__) {
      updateReady = true;
      toast(isLobby() ? '새 업데이트가 나왔다 · 확성기에서 새로고침하면 적용된다' : '새 업데이트가 나왔다 · 이 판이 끝나고 로비에서 새로고침', 'gold');
    }
  } catch {
    // 개발 서버·오프라인이면 무시
  }
}
setTimeout(() => void checkVersion(), 15000);
setInterval(() => void checkVersion(), 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void checkVersion();
});

/** 로비 홈 오른쪽 아래 소식: 안 본 공지가 있으면 공지, 아니면 최신 패치 */
function homeNews(): HomeInfo['news'] {
  const n = notices[0];
  if (n !== undefined && (unseenNotice() || !unseenPatch())) {
    return { title: `공지 · ${n.title}`, lines: n.body.split('\n').slice(0, 4), badge: unseenNotice() };
  }
  const p = PATCH_LATEST;
  return { title: `v${p.version} · ${p.title}`, lines: p.items.slice(0, 4).map((t) => `• ${t}`), badge: unseenPatch() || updateReady };
}

function homeChat(): HomeInfo['chat'] {
  const ch = homeChatCh();
  const src = ch === 'party' ? social.partyChat : social.all;
  const me = account?.uid ?? '';
  return {
    signedIn: account !== null,
    ch,
    inParty: social.party !== null,
    lines: [...src]
      .filter((m) => !blocked.has(m.uid))
      .sort((a, b) => a.at - b.at)
      .slice(-14)
      .map((m) => ({ name: m.name, title: titleText(m.w), text: m.text, mine: m.uid === me })),
    unreadParty: social.partyChat.some((m) => m.at > partyChatSeen && m.uid !== me),
  };
}

function openWhisper(uid: string, name: string): void {
  if (account !== null && uid === account.uid) return;
  if (socialUi.view !== 'chat') tabChangedAt = performance.now();
  socialUi = { ...socialUi, view: 'chat', chatCh: 'dm', dmTo: { uid, name }, msgSel: null, scroll: 0 };
  setTimeout(focusChatInput, 80);
}

function onSocialDown(x: number, y: number): void {
  const hit = hitSocial(socialUi, socialInfo(performance.now()), cssW, cssH, x, y);
  if (hit === null) {
    socialUi.msgSel = null;
    return;
  }
  switch (hit.kind) {
    case 'view':
      if (hit.view !== socialUi.view) tabChangedAt = performance.now();
      socialUi = { ...socialUi, view: hit.view, sel: null, page: 0, invitePick: false, msgSel: null };
      return;
    case 'addFriend':
      void askText({ title: '친구의 코드 (6자리)', placeholder: '예: AB3CDE', maxLength: 6 }).then((code) => {
        if (code === null || code === '') return;
        void runSocial((a) => a.social.addFriend(code)).then((r) => {
          if (r !== null) toast(r.v, 'ok');
        });
      });
      return;
    case 'selFriend':
      socialUi.sel = socialUi.sel === hit.id ? null : hit.id;
      return;
    case 'page':
      socialUi.page = Math.max(0, socialUi.page + hit.delta);
      return;
    case 'friendAct': {
      const f = hit.friend;
      switch (hit.act) {
        case 'accept':
          void runSocial((a) => a.social.respondFriend(f.id, true)).then((r) => {
            if (r !== null) toast(`${f.name}님과 친구가 되었다`, 'ok');
          });
          return;
        case 'decline':
          void runSocial((a) => a.social.respondFriend(f.id, false)).then((r) => {
            if (r !== null) toast('친구 요청을 거절했다', 'info');
          });
          return;
        case 'remove':
          if (f.status === 'accepted' && !window.confirm(`${f.name}님과 친구를 끊을까요?`)) return;
          void runSocial((a) => a.social.removeFriend(f.id)).then((r) => {
            if (r !== null) toast(f.status === 'accepted' ? '친구를 끊었다' : '요청을 취소했다', 'info');
          });
          socialUi.sel = null;
          return;
        case 'whisper':
          openWhisper(f.uid, f.name);
          return;
        case 'trade':
          if (activeTrade(tradeInfo()) !== null) return toast('진행 중인 1:1 거래를 먼저 끝내 주세요 (거래 탭)', 'err');
          if (f.code === '') return toast('친구 코드를 아직 못 받았다. 잠시 뒤 다시', 'err');
          void runOnline((a) => a.requestTrade(f.code)).then((r) => {
            if (r === null) return;
            setLobbyTab('trade');
            tradeUi = { ...tradeUi, view: 'direct', page: 0, sel: null };
            toast(`${f.name}님에게 거래를 신청했다`, 'ok');
          });
          return;
        case 'invite':
          if (social.party === null) {
            pendingInvite = f.uid;
            void runSocial((a) => a.social.createParty()).then((r) => {
              if (r === null) pendingInvite = null;
            });
            return;
          }
          void runSocial((a) => a.social.inviteParty(f.uid)).then((r) => {
            if (r !== null) toast(`${f.name}님을 파티에 초대했다`, 'ok');
          });
          return;
      }
      return;
    }
    case 'channel':
      socialUi = { ...socialUi, chatCh: hit.ch, scroll: 0, msgSel: null };
      if (hit.ch === 'dm') markDmsRead();
      return;
    case 'scroll':
      socialUi.scroll = Math.max(0, socialUi.scroll + hit.delta);
      return;
    case 'msg': {
      const m = [...social.all, ...social.partyChat, ...social.dms].find((x) => x.id === hit.id);
      if (m === undefined || (m.uid === account?.uid && m.ch !== 'dm')) return;
      socialUi.msgSel = socialUi.msgSel === hit.id ? null : hit.id;
      return;
    }
    case 'msgAct': {
      const m = hit.msg;
      const target = m.ch === 'dm' ? { uid: m.peerUid ?? m.uid, name: m.peerName ?? m.name } : { uid: m.uid, name: m.name };
      socialUi.msgSel = null;
      switch (hit.act) {
        case 'whisper':
          openWhisper(target.uid, target.name);
          return;
        case 'friend':
          void runSocial((a) => a.social.addFriendUid(target.uid, target.name)).then((r) => {
            if (r !== null) toast(r.v, 'ok');
          });
          return;
        case 'block':
          if (blocked.has(target.uid)) {
            blocked.delete(target.uid);
            toast(`${target.name}님 차단을 풀었다`, 'info');
          } else {
            blocked.add(target.uid);
            toast(`${target.name}님을 차단했다: 글과 귓속말이 보이지 않는다`, 'info');
          }
          blocked = new Set(blocked);
          saveSettings();
          return;
        case 'report':
          void askText({ title: `${target.name}님 신고 (사유)`, placeholder: '욕설, 도배, 사기 등', maxLength: 100 }).then((reason) => {
            if (reason === null) return;
            void runSocial((a) => a.social.report(target, `${reason} | 글: ${m.text}`)).then((r) => {
              if (r !== null) toast('신고했다. 확인 후 조치합니다', 'ok');
            });
          });
          return;
        case 'close':
          return;
      }
      return;
    }
    case 'clearDm':
      socialUi.dmTo = null;
      return;
    case 'send':
      sendChat(chatInputText());
      return;
    case 'createParty':
      void runSocial((a) => a.social.createParty()).then((r) => {
        if (r !== null) toast('파티를 만들었다 · 친구를 초대하세요', 'ok');
      });
      return;
    case 'partyInvite':
      void runSocial((a) => a.social.respondParty(hit.id, hit.accept)).then((r) => {
        if (r !== null) toast(hit.accept ? '파티에 들어갔다' : '초대를 거절했다', hit.accept ? 'ok' : 'info');
      });
      return;
    case 'ready': {
      const on = !(account !== null && social.party?.ready[account.uid] === true);
      if (social.party !== null && account !== null && social.party.leader !== account.uid) setGuestReady(on);
      else void runSocial((a) => a.social.setReady(on));
      return;
    }
    case 'invitePick':
      socialUi.invitePick = !socialUi.invitePick;
      return;
    case 'inviteFriend': {
      const name = social.friends.find((f) => f.uid === hit.uid)?.name ?? '';
      socialUi.invitePick = false;
      void runSocial((a) => a.social.inviteParty(hit.uid)).then((r) => {
        if (r !== null) toast(`${name}님을 초대했다`, 'ok');
      });
      return;
    }
    case 'leave': {
      const leader = account !== null && social.party?.leader === account.uid;
      const others = (social.party?.members.length ?? 1) - 1;
      void askConfirm({
        title: leader ? '파티 해산' : '파티 나가기',
        lines: leader
          ? [others > 0 ? `파티원 ${others}명이 모두 파티에서 빠진다.` : '파티를 없앤다.', '해산하면 파티 채팅도 사라진다.']
          : ['파티에서 나간다. 다시 들어가려면 방장에게 초대를 받아야 한다.'],
        ok: leader ? '해산하기' : '나가기',
        cancel: '그만두기',
        danger: true,
      }).then((go) => {
        if (!go) return;
        leavingParty = true;
        void runSocial((a) => a.social.leaveParty()).then((r) => {
          // 서버 알림이 늦게 올 수 있어 잠시 뒤에 푼다
          setTimeout(() => (leavingParty = false), 4000);
          if (r !== null) void showNotice(leader ? '파티를 해산했다' : '파티에서 나왔다', [leader ? '파티원에게도 해산 알림이 간다.' : '혼자 입장할 수 있다.'], '확인');
        });
      });
      return;
    }
    case 'kick': {
      const name = social.party?.names[hit.uid] ?? '';
      if (!window.confirm(`${name}님을 파티에서 내보낼까요?`)) return;
      void runSocial((a) => a.social.kick(hit.uid));
      return;
    }
    case 'partyGo': {
      const p = social.party;
      if (p !== null && account !== null && p.leader === account.uid) {
        const me = account.uid;
        const hasReady = p.members.some((u) => u !== me && p.ready[u] === true);
        if (hasReady) {
          triggerLobbyEnter();
          return;
        }
      }
      setLobbyTab('home');
      return;
    }
  }
}

/** 로비 훈련장(허수아비) 시작: 피해 0 · 실시간 딜 체크 · 4종 패턴 & 그로기 연습 */
/** 모험가 없이 들어가는 첫 훈련장 (온보딩): 검을 든 견습 모험가 */
const TRAINEE: AdvHero = { slot: 0, name: '견습 모험가', portrait: 0, base: { agi: 10, det: 8, dex: 10, str: 12, int: 8, vit: 12, wil: 8 }, skills: ['advStrike', 'advFirstAid'], spells: [] };
const TRAINEE_LOADOUT: Partial<Record<EquipSlot, Item>> = {
  main: { id: 0, baseId: 'longsword', rarity: 'plain', options: [], unique: null },
  chest: { id: 0, baseId: 'robe', rarity: 'plain', options: [], unique: null },
};

/** 훈련장: 어떤 무기로 연습할지 고른다 (v1.5: 없는 무기도 연습할 수 있다) */
function startTraining(onboarding = false): void {
  if (onboarding) {
    enterTraining(true, null);
    return;
  }
  if (!isLobby() || trainingCtx !== null) return;
  if (needAdventurer()) return;
  void askChoice({
    title: '훈련장 · 연습할 무기',
    lines: ['가지고 있지 않은 무기도 빌려서 연습할 수 있다. 빌린 무기는 훈련장 안에서만 쓰고 돌려준다.'],
    choices: [{ label: '내 장비 그대로', sub: '지금 든 무기와 스킬로' }, ...ADV_FAMILY_CHOICES.map((c) => ({ label: `${c.label} 빌리기`, sub: c.sub })), { label: '기본 조작 배우기', sub: '움직이기 · 공격 · 스킬 · 피하기 · 막기' }],
    cancel: '그만두기',
  }).then((pick) => {
    if (pick === null) return;
    if (pick > ADV_FAMILY_CHOICES.length) {
      enterTraining(false, null);
      if (trainingCtx === null) return;
      turnTr = newTurnTraining(true);
      state.trainingPassive = true;
      return;
    }
    enterTraining(false, pick === 0 ? null : (ADV_FAMILY_CHOICES[pick - 1]?.family ?? null));
  });
}

function enterTraining(onboarding: boolean, borrow: ClassId | null): void {
  preloadDungeonAssets(); // 늦게 받던 던전 그림이 아직이면 지금 받는다
  if (!isLobby() || trainingCtx !== null) return;
  if (!onboarding && needAdventurer()) return;
  const bowErr = borrow === null ? rangerBowEntryError() : null;
  if (bowErr !== null) {
    toast(bowErr, 'err');
    haptic('err');
    return;
  }
  closeGoldWorkshop();
  if (!onboarding) saveLobby();
  const lobby = state;
  const advT = currentAdv();
  const advSlotT = state.hero.adv?.slot;
  let advHero = advT !== null && advSlotT !== undefined ? advHeroOf(advT, advSlotT) : TRAINEE;
  let loadout = advT !== null ? advT.loadout : TRAINEE_LOADOUT;
  if (borrow !== null) {
    // 빌린 무기: 주무기만 바꾸고 보조 무기는 비운다. 마법 무기인데 주문이 없으면 연습용 주문을 빌려준다
    const mainId = CLASSES[borrow].starter.main ?? 'longsword';
    loadout = { ...loadout, main: { id: 0, baseId: mainId, rarity: 'plain', options: [], unique: null } };
    delete loadout.sub;
    if (borrow === 'mage' && advHero.spells.length === 0) advHero = { ...advHero, spells: CLASS_SKILLS.mage.slice(0, 2) };
  }
  const classId = borrow ?? state.hero.classId;
  state = createTraining({
    seed: Date.now() >>> 0 || 1,
    classId,
    adventurer: advHero,
    loadout,
    perks: advT !== null ? advT.perks : [],
    classSkills: [],
    camp: campBonusOf(profile.hideout, profile.trainXp),
  });
  trainingCtx = { lobby, stats: createTrainingStats(performance.now()), onboarding };
  placeChatInput(null, '', sendChat);
  inputLog = [];
  pending.length = 0;
  resetCombatUiState();
  held.length = 0;
  pointer = null;
  pad = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  addPopup(onboarding ? '어비스 본 첫 훈련' : '훈련장 입장', onboarding ? '전투 조작을 익힌 뒤 로비로 이동합니다' : '피해를 받지 않는 연습장', '#6fe08a', 1400);
  turnTr = newTurnTraining(onboarding);
  state.trainingPassive = onboarding;
}

// ---- 턴제 훈련 · 튜토리얼 (v3.0) ----------------------------------------------

let turnTr: TurnTraining = newTurnTraining(false);

function leaveTraining(): void {
  if (trainingCtx?.duel !== undefined) return leaveDuel();
  const ob = trainingCtx?.onboarding === true;
  finishTraining(ob);
  if (ob) toast('로비로 이동했습니다 · 가이드를 따라 출정 준비를 해보세요!', 'info');
}

function endTurnTutorial(skipped: boolean): void {
  if (trainingCtx?.onboarding === true) {
    leaveTraining();
    return;
  }
  turnTr = newTurnTraining(false);
  state.trainingPassive = false;
  if (!skipped) toast('기본 조작을 모두 익혔다! 마음껏 연습하세요', 'gold');
}

/** 훈련 기록과 튜토리얼 단계 */
function watchTraining(cmd: Exclude<Cmd, null>): void {
  const t = state.turn;
  if (t === undefined) return;
  const dealt = t.hits.filter((x) => !x.hero);
  const sum = dealt.reduce((a, x) => a + x.amount, 0);
  if (sum > 0 || turnTr.total > 0) turnTr.turns++;
  turnTr.total += sum;
  turnTr.hits += dealt.length;
  for (const x of dealt) turnTr.best = Math.max(turnTr.best, x.amount);
  const st = TURN_TUT[turnTr.step];
  if (st === undefined) return;
  let ok = false;
  if (st.step === 'move') {
    if (cmd.kind === 'move') turnTr.moves++;
    ok = turnTr.moves >= 3;
  } else if (st.step === 'attack') ok = dealt.length > 0;
  else if (st.step === 'skill') ok = cmd.kind === 'tact' && cmd.action !== 'basic' && t.acted;
  else if (st.step === 'dodge') ok = state.events.some((e) => e.text.includes('회피 성공'));
  else if (st.step === 'guard') ok = cmd.kind === 'wait' && cmd.grade !== undefined;
  else ok = cmd.kind === 'tact' && cmd.finish !== undefined;
  if (!ok) return;
  haptic('ok');
  turnTr.step++;
  // 피하기 단계부터 허수아비가 공격한다
  state.trainingPassive = TURN_TUT[turnTr.step]?.step !== 'dodge' && TURN_TUT[turnTr.step]?.step !== 'guard';
  if (TURN_TUT[turnTr.step]?.step === 'finish') {
    // 마무리 단계: 허수아비를 무력화해 둔다
    const m = state.monsters[0];
    m.groggy = 99999;
    m.groggyHitsLeft = 1;
    t.winds = [];
  }
  if (turnTr.step >= TURN_TUT.length) endTurnTutorial(false);
  else setBanner(`잘했어요! 다음: ${TURN_TUT[turnTr.step].title}`, '#8fd06a', 1200);
}

/** 훈련장 종료: 아이템·골드·기록 변동 없이 로비 홈으로 즉시 복귀 */
function finishTraining(startLobbyGuide = false): void {
  if (trainingCtx === null) return;
  const wasOnboarding = trainingCtx.onboarding === true;
  closeDuel(trainingCtx.duel);
  state = trainingCtx.lobby;
  trainingCtx = null;
  resetCombatUiState();
  pending.length = 0;
  held.length = 0;
  pointer = null;
  pad = null;
  lastHp = -1;
  lobbyTab = 'home';
  tabChangedAt = performance.now();
  saveLobby();
  if (wasOnboarding) {
    settings.onboardingDone = true;
    saveSettings();
    if (startLobbyGuide) openLobbyTutorial();
  }
}

// ---- 투기장 1:1 (v7.2) ---------------------------------------------------------
// 훈련장처럼 로비를 맡겨 두고 들어간다. 장비 · 골드는 걸지 않고, 잃는 것도 없다.
// 파티원과의 결투는 파티 연결을 그대로 쓴다: 방장 기기가 두 판을 돌리고, 파티원은 고른 것만 보낸다.

interface DuelRun {
  mode: 'solo' | 'host' | 'guest';
  /** 두 사람의 판 (파티원 기기에는 없다) */
  d: Duel | null;
  /** 검투사의 순서 (0부터, 사람이면 -1) */
  rank: number;
  mind: Mind | null;
  uid: string;
  queue: Exclude<Cmd, null>[];
  cache: ViewCache;
  /** 이번 차례가 시작된 시각 · 막기 차례가 열린 시각 */
  turnAt: number;
  guardAt: number;
  noteAt: number;
  overAt: number;
  /** 마지막으로 받은 소식 · 보낸 신호 · 보낸 행동의 시각 */
  heardAt: number;
  beatAt: number;
  sentAt: number;
  /** 이번에 고른 것 (연출에 쓴다): 나 · 상대 */
  last: Exclude<Cmd, null> | null;
  lastFoe: Exclude<Cmd, null> | null;
  /** 끝난 창의 글 */
  tail: string;
  /** 한 번 더: 내가 · 상대가 바란다 · 상대가 나갔다 */
  again: boolean;
  foeAgain: boolean;
  gone: boolean;
}
const DUEL_PICK_MS = 15000;
const DUEL_GUARD_MS = 6500;
const DUEL_SILENT_MS = 20000;
/** 겨루자고 묻고 기다리는 중 */
let duelAsk: { uid: string; gear: DuelGear; until: number } | null = null;

/** 로비의 「훈련 · 투기장」 */
function openPractice(): void {
  if (lobbyTutorial !== null) return startTraining();
  if (!isLobby() || trainingCtx !== null) return;
  void askChoice({
    title: '훈련 · 투기장',
    lines: ['어느 쪽도 장비와 골드를 잃지 않습니다.'],
    choices: [
      { label: '투기장', sub: `1:1 대결 · 이긴 검투사 ${gladCount()}/${DUELISTS.length}` },
      { label: '훈련장', sub: '허수아비를 상대로 연습' },
    ],
    cancel: '닫기',
  }).then((pick) => {
    if (pick === 0) openArena();
    else if (pick === 1) startTraining();
  });
}

const gladCount = (): number => Math.min(DUELISTS.length, myRecords().d.glad ?? 0);
/** 연결된 파티원 (없으면 null) */
function duelMate(): string | null {
  const p = social.party;
  if (p === null || account === null) return null;
  return p.members.find((u) => u !== account?.uid && linkOpen(u)) ?? null;
}

const duelistChoice = (i: number): { label: string; sub: string; img: string } => {
  const q = DUELISTS[i];
  return { label: `${i + 1}. ${q.name} · ${q.title}`, sub: `Lv ${q.level} · 「${q.line}」`, img: portraitImageUrl(FACES[q.portrait].art) };
};

function openArena(): void {
  if (!isLobby() || trainingCtx !== null) return;
  const n = gladCount();
  const next = Math.min(n, DUELISTS.length - 1);
  const mate = duelMate();
  void askChoice({
    title: '투기장',
    lines: ['둘이 동시에 고르고 한꺼번에 부딪힙니다. 공격은 차기를, 차기는 막기를, 막기는 공격을 이깁니다.'],
    choices: [
      { ...duelistChoice(next), label: n >= DUELISTS.length ? `챔피언과 다시: ${DUELISTS[next].name}` : `다음 상대: ${DUELISTS[next].name} · ${DUELISTS[next].title}` },
      { label: '이긴 검투사와 다시', sub: n > 0 ? `${n}명 가운데 고르기` : '아직 이긴 검투사가 없다' },
      { label: '파티원과 결투', sub: mate !== null ? `${partyName(mate)}님에게 신청` : '소셜 탭에서 파티를 맺고 연결되면 할 수 있다' },
      { label: '규칙 보기', sub: '이동 · 비틀거림 · 달아오르는 바닥' },
    ],
    cancel: '돌아가기',
  }).then((pick) => {
    if (pick === 0) return startDuelist(next);
    if (pick === 1) return n > 0 ? pickBeaten(n) : toast('아직 이긴 검투사가 없다', 'info');
    if (pick === 2) return challengeMate();
    if (pick === 3) void showNotice('투기장의 규칙', DUEL_RULES, '알겠다').then(openArena);
  });
}
const DUEL_RULES = [
  '둘이 동시에 고르고 한꺼번에 부딪힌다. 공격 > 차기 > 막기 > 공격.',
  '막기: 패턴을 잘 맞출수록 덜 맞고, 가까이에서 잘 막으면 되받아친다.',
  '차기: 막는 상대의 자세를 무너뜨려 다음 차례를 쉬게 한다. 공격하는 상대를 차면 먼저 맞는다.',
  '이동: 공격을 피한다. 넓은 공격이나 아직 닿는 거리면 조금 맞는다. 멀리서 다가갈 때는 두 칸을 달린다.',
  '상대의 지난 선택과 스킬 재사용이 위에 보인다. 버릇을 읽고 다음 수를 맞혀 보자.',
  '경기장: 다섯 곳이 있고 지형이 다르다. 구덩이나 화로를 등진 상대를 걷어차면 떨어지거나 불이 붙는다. 가시는 네 차례마다 솟는다.',
  '18차례부터는 바닥이 달아올라 둘 다 체력이 닳는다.',
];

function pickBeaten(n: number): void {
  void askChoice({ title: '이긴 검투사와 다시', choices: Array.from({ length: n }, (_, i) => duelistChoice(i)), cancel: '돌아가기' }).then((i) => (i === null ? openArena() : startDuelist(i)));
}

/** 내 모험가 그대로 */
function myFighter(name = ''): Fighter | null {
  const a = currentAdv();
  const slot = state.hero.adv?.slot;
  if (a === null || slot === undefined) return null;
  return { name: name || a.name, classId: state.hero.classId, portrait: a.portrait, adv: advHeroOf(a, slot), perks: [...state.hero.perks], loadout: a.loadout };
}

function startDuelist(rank: number): void {
  if (!isLobby() || trainingCtx !== null || needAdventurer()) return;
  saveLobby();
  const me = myFighter();
  if (me === null) return;
  const seedNow = Date.now() >>> 0 || 1;
  enterDuel({ mode: 'solo', d: createDuelMatch(seedNow, me, duelistFighter(rank), DUELISTS[rank].arena), rank, mind: newMind(DUELISTS[rank].habit, seedNow), uid: '' });
}

function enterDuel(o: Pick<DuelRun, 'mode' | 'd' | 'rank' | 'mind' | 'uid'>, view?: GameState): void {
  preloadDungeonAssets();
  closeGoldWorkshop();
  const lobby = state;
  const now = performance.now();
  state = o.d !== null ? o.d.st[0] : (view ?? state);
  trainingCtx = {
    lobby,
    stats: createTrainingStats(now),
    duel: { ...o, queue: [], cache: newCache(), turnAt: now + 600, guardAt: 0, noteAt: -9999, overAt: 0, heardAt: now, beatAt: now, sentAt: 0, last: null, lastFoe: null, tail: '', again: false, foeAgain: false, gone: false },
  };
  duelAsk = null;
  placeChatInput(null, '', sendChat);
  inputLog = [];
  pending.length = 0;
  resetCombatUiState();
  held.length = 0;
  pointer = null;
  pad = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  guardTurn = -1;
  guardChain = null;
  const foe = state.duel?.foe.name ?? '상대';
  addPopup(`${foe}`, state.duel?.arena ?? '투기장', '#ffd98a', 1700);
  if (o.mode === 'host') sendDuel(null, [], true, true);
}

function duelSlot(): SlotExtra {
  const v = state.duel;
  const run = trainingCtx?.duel;
  const wait = run?.mode === 'guest' && run.sentAt > 0 && performance.now() - run.sentAt < 900;
  return { downTicks: 0, revive: 0, acted: v?.picked === true, hold: v === undefined || v.picked || v.reel || v.stage === 'over' || wait === true, guarding: v?.guarding === true, wantDown: false, due: null };
}

const duelTurnKind = (c: Exclude<Cmd, null>): boolean => c.kind === 'move' || c.kind === 'tact' || c.kind === 'wait' || c.kind === 'swap';

/** 매 프레임: 고른 것을 모으고, 둘 다 골랐으면 부딪힌다 */
function duelFrame(now: number): void {
  const run = trainingCtx?.duel;
  if (run === undefined) return;
  if (state.duel?.stage === 'over') {
    pending.length = 0;
    return;
  }
  if (run.mode === 'guest') {
    if (now - run.heardAt > DUEL_SILENT_MS) return duelPeerLost();
    for (let k = 0; k < 4; k++) {
      const c = nextCmd();
      if (c === null) return;
      if (duelTurnKind(c)) {
        run.last = c;
        run.sentAt = now;
      }
      link?.send(run.uid, { t: 'dcmd', c } satisfies GuestMsg);
    }
    return;
  }
  const d = run.d;
  if (d === null) return;
  if (run.mode === 'host' && now - run.beatAt > BEAT_MS) sendDuel(null, [], false);
  // 내가 고른 것
  for (let k = 0; k < 4; k++) {
    const c = nextCmd();
    if (c === null) break;
    const ok = duelPick(d, 0, c);
    if (c.kind === 'face') noteTurn(state, performance.now(), c);
    else if (!ok) for (const e of state.events) if (e.type === 'info') toast(e.text, 'info');
    if (ok && duelTurnKind(c)) {
      run.last = c;
      haptic('ok');
      if (run.mode === 'host') sendDuel(null, [], false);
    }
  }
  // 상대가 고른 것
  if (run.mode === 'host') {
    while (run.queue.length > 0) {
      const c = run.queue.shift();
      if (c === undefined) break;
      if (duelPick(d, 1, c) && duelTurnKind(c)) run.lastFoe = c;
      sendDuel(null, d.st[1].events, false);
    }
  } else if (run.mind !== null) {
    if (d.stage === 'pick' && !d.reel[1] && d.picks[1] === null && (d.picks[0] !== null || d.reel[0])) mindPick(d, run.mind);
    if (d.stage === 'guard' && d.guarding[1] && now - run.guardAt > 420) duelPick(d, 1, { kind: 'guard', grade: mindGuard(run.mind) });
  }
  if (now < run.turnAt || fpsBusy()) return;
  if (d.stage === 'pick') {
    if (now - run.turnAt > 650) duelAuto(d);
    if (run.mode === 'host' && now - run.turnAt > DUEL_PICK_MS) for (const i of [0, 1] as const) duelIdle(d, i);
    if (!duelReady(d) || (d.picks[1]?.move === 'stun' && now - run.turnAt < 650)) return;
    if (duelOpenGuards(d)) {
      run.guardAt = now;
      sendDuel(null, [], false);
      return;
    }
    clashDuel(now);
  } else if (d.stage === 'guard') {
    if (now - run.guardAt > DUEL_GUARD_MS) for (const i of [0, 1] as const) duelIdle(d, i);
    if (guardsReady(d)) clashDuel(now);
  }
}

function clashDuel(now: number): void {
  const run = trainingCtx?.duel;
  const d = run?.d;
  if (run === undefined || d === undefined || d === null) return;
  duelResolve(d);
  sendDuel(run.lastFoe, d.st[1].events, true);
  showDuel(run.last);
  run.last = null;
  run.lastFoe = null;
  run.turnAt = now + 520;
}

/** 부딪힌 결과를 화면에 */
function showDuel(cmd: Cmd): void {
  const run = trainingCtx?.duel;
  if (run === undefined) return;
  const now = performance.now();
  if (cmd !== null && cmd.kind === 'move' && state.turn?.acted !== true) sfx('step');
  noteTurn(state, now, cmd);
  followAt = now + 420;
  run.noteAt = now + 330;
  for (const ev of [...state.events]) handleEvent(ev);
  if (state.duel?.stage === 'over') endDuel();
}

/** 승부가 났다: 이긴 기록을 남긴다 */
function endDuel(): void {
  const run = trainingCtx?.duel;
  const v = state.duel;
  if (run === undefined || v === undefined || run.overAt > 0) return;
  run.overAt = performance.now();
  if (patternActive()) cancelPattern();
  const win = v.result === 'win';
  sfx(win ? 'win' : 'dead', 500);
  if (run.mode !== 'solo') run.tail = win ? '좋은 승부였다. 한 번 더 겨룰 수 있다.' : '한 번 더 겨뤄서 갚아 줄 수 있다.';
  else if (!win) run.tail = `${v.foe.name}의 버릇을 떠올려 보세요: ${v.foe.hint}`;
  else if (run.rank + 1 >= DUELISTS.length) run.tail = '투기장에 남은 상대가 없다. 이제 이 모래는 당신의 것이다.';
  else run.tail = `다음 상대: ${DUELISTS[run.rank + 1].name} · ${DUELISTS[run.rank + 1].title}`;
  if (!win && v.shoved === 0) return;
  const before = featReady(myRecords()).length;
  profile = { ...profile, records: noteDuel(myRecords(), { shoved: v.shoved, ...(!win ? {} : run.mode === 'solo' ? { rank: run.rank + 1 } : { pvp: true }) }) };
  saveProfile(profile);
  if (featReady(myRecords()).length > before) toast('업적을 이뤘다! 도감에서 보상을 받으세요', 'gold');
}

function duelHud(now: number): DuelHud {
  const run = trainingCtx?.duel;
  const v = state.duel;
  const live = run !== undefined && run.mode !== 'solo' && v !== undefined && v.stage !== 'over';
  const from = v?.stage === 'guard' ? run?.guardAt : run?.turnAt;
  const span = v?.stage === 'guard' ? DUEL_GUARD_MS : DUEL_PICK_MS;
  const win = v?.result === 'win';
  return {
    now,
    left: live && from !== undefined ? Math.max(0, Math.min(1, 1 - (now - from) / span)) : null,
    noteAt: run?.noteAt ?? -9999,
    overAt: run?.overAt ?? 0,
    tail: run?.tail ?? '',
    rematch: run === undefined || run.mode === 'solo' ? undefined : run.gone ? 'gone' : run.again ? 'sent' : run.foeAgain ? 'asked' : 'open',
    again: run === undefined ? null : run.mode !== 'solo' ? (run.gone ? '상대가 나갔다' : run.again ? '상대를 기다리는 중' : run.foeAgain ? '한 번 더 (상대가 원한다)' : '한 번 더') : win && run.rank + 1 < DUELISTS.length ? '다음 상대' : '다시 겨루기',
    exit: run?.mode === 'solo' ? '나가기' : '항복',
  };
}

/** 투기장 버튼을 눌렀으면 true */
function onDuelDown(x: number, y: number): boolean {
  const run = trainingCtx?.duel;
  if (run === undefined) return false;
  const R = duelRects(cssW, cssH);
  if (state.duel?.stage !== 'over') {
    if (!inRect(R.exit, x, y)) return false;
    haptic('tap');
    leaveDuel();
    return true;
  }
  if (run.overAt === 0 || performance.now() - run.overAt < 1500) return true;
  if (inRect(R.leave, x, y)) {
    haptic('tap');
    finishTraining();
  } else if (run.mode !== 'solo' && inRect(R.again, x, y)) {
    if (run.gone || run.again) return true;
    haptic('tap');
    run.again = true;
    link?.send(run.uid, { t: 'dagain' });
    tryRematch();
  } else if (run.mode === 'solo' && inRect(R.again, x, y)) {
    haptic('tap');
    const next = state.duel?.result === 'win' ? Math.min(DUELISTS.length - 1, run.rank + 1) : run.rank;
    finishTraining();
    startDuelist(next);
  }
  return true;
}

function leaveDuel(): void {
  const run = trainingCtx?.duel;
  if (run === undefined) return;
  if (run.mode === 'solo' || state.duel?.stage === 'over') return finishTraining();
  if (isAsking()) return;
  void askConfirm({ title: '항복할까요?', lines: ['지금 나가면 이 결투는 패배로 끝납니다. 잃는 것은 없습니다.'], ok: '항복한다', cancel: '계속 싸운다' }).then((yes) => {
    if (yes && trainingCtx?.duel === run) finishTraining();
  });
}

/** 결투를 닫을 때: 아직 싸우는 중이면 상대에게 알린다 */
function closeDuel(run: DuelRun | undefined): void {
  if (run === undefined) return;
  if (patternActive()) cancelPattern();
  if (run.mode !== 'solo' && !run.gone) link?.send(run.uid, { t: 'dbye' });
}

/** 둘 다 「한 번 더」를 눌렀다: 방장 기기가 같은 싸움꾼으로 새 판을 연다 */
function tryRematch(): void {
  const run = trainingCtx?.duel;
  if (run === undefined || run.mode !== 'host' || run.d === null || !run.again || !run.foeAgain || run.gone) return;
  // 한 번 더 겨룰 때는 다른 경기장에서
  const again = Date.now() >>> 0 || 1;
  run.d = createDuelMatch(again, run.d.f[0], run.d.f[1], pickArena(again, run.d.arena));
  state = run.d.st[0];
  run.cache = newCache();
  resetDuelRun(run);
  sendDuel(null, [], true, true);
}

/** 새 판을 위해 기록과 화면을 비운다 */
function resetDuelRun(run: DuelRun): void {
  const now = performance.now();
  Object.assign(run, { queue: [], turnAt: now + 600, guardAt: 0, noteAt: -9999, overAt: 0, heardAt: now, beatAt: now, sentAt: 0, last: null, lastFoe: null, tail: '', again: false, foeAgain: false });
  resetCombatUiState();
  inputLog = [];
  pending.length = 0;
  held.length = 0;
  lastHp = -1;
  guardTurn = -1;
  guardChain = null;
  followAt = 0;
  // 방장은 새 판이, 파티원은 받은 판이 이미 들어와 있다
  addPopup('한 번 더!', state.duel?.arena ?? '투기장', '#ffd98a', 1700);
}

function duelAgainAsked(uid: string): void {
  const run = trainingCtx?.duel;
  if (run === undefined || run.mode === 'solo' || run.uid !== uid || state.duel?.stage !== 'over') return;
  run.foeAgain = true;
  tryRematch();
}

/** 상대가 나갔거나 연결이 끊겼다: 남은 사람이 이긴 것으로 친다 */
function duelPeerLost(why = '상대와 연결이 끊겼다'): void {
  duelAsk = null;
  const run = trainingCtx?.duel;
  if (run === undefined || run.mode === 'solo' || state.duel === undefined) return;
  run.gone = true;
  if (state.duel.stage === 'over') return;
  if (run.d !== null) duelForfeit(run.d, 1, why);
  else state.duel = { ...state.duel, stage: 'over', result: 'win', why, guarding: false };
  endDuel();
}

// -- 파티원과의 결투 --

function sendDuel(c: Cmd, ev: readonly GameEvent[], fresh: boolean, first = false): void {
  const run = trainingCtx?.duel;
  if (run === undefined || run.mode !== 'host' || run.d === null || link === null) return;
  run.beatAt = performance.now();
  const st = run.d.st[1];
  const v = diffView(st, run.cache, {});
  if (first) link.send(run.uid, { t: 'dstart', v: v ?? {}, name: account?.name ?? '방장' } satisfies HostMsg);
  else link.send(run.uid, { t: 'dsnap', v, ev: ev.map((e) => ({ ...e })), c, fresh } satisfies HostMsg);
}

/** 싸우러 나갈 준비: 조건과 무기를 고른다. 그만두면 null */
async function chooseGear(even: boolean | null, title: string, lines: string[]): Promise<DuelGear | null> {
  let fair = even;
  if (fair === null) {
    const k = await askChoice({ title, lines, choices: [{ label: '같은 조건 (추천)', sub: '둘 다 Lv 12와 빌린 장비 · 무기만 고른다' }, { label: '내 장비 그대로', sub: '각자의 모험가와 장비로 싸운다' }], cancel: '그만두기' });
    if (k === null) return null;
    fair = k === 0;
  }
  const name = account?.name ?? '모험가';
  const face = currentAdv()?.portrait ?? 0;
  const badge = profile.records?.title ?? '';
  if (fair) {
    const w = await askChoice({ title: even === null ? '어떤 무기로 싸울까요?' : title, lines: even === null ? [] : lines, choices: ADV_FAMILY_CHOICES.map((q) => ({ label: q.label, sub: q.sub })), cancel: even === null ? '그만두기' : '거절한다' });
    return w === null ? null : { even: true, name, title: badge, face, family: ADV_FAMILY_CHOICES[w].family };
  }
  if (even !== null) {
    const k = await askChoice({ title, lines, choices: [{ label: '받아들인다', sub: '지금 모험가와 장비로' }], cancel: '거절한다' });
    if (k === null) return null;
  }
  if (!isLobby()) return null;
  const f = myFighter(name);
  if (f === null) {
    toast('내 장비로 싸우려면 먼저 모험가를 만들어 주세요', 'err');
    return null;
  }
  return { even: false, name, title: badge, face: f.portrait, family: f.classId, perks: [...f.perks], adv: f.adv, loadout: f.loadout };
}

/** 받은 싸움꾼을 검사해서 만든다 (파티 입장과 같은 검사) */
function cleanGear(raw: unknown, even: boolean): Fighter | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const g = raw as Partial<DuelGear>;
  const family = PLAYABLE_CLASSES.includes(g.family as ClassId) ? (g.family as ClassId) : 'warrior';
  const name = String(g.name ?? '상대').slice(0, 24);
  const face = cleanFace(g.face);
  const title = titleText(g.title);
  if (even) return { ...evenFighter(name, family, face), title };
  const adv = cleanAdvHero(g.adv);
  if (adv === null) return null;
  const rawPerks = Array.isArray(g.perks) ? g.perks.slice(0, 4) : [];
  return { name, title, classId: family, portrait: face, adv, perks: rawPerks.filter((id, i) => typeof id === 'string' && perkDef(id) !== undefined && rawPerks.indexOf(id) === i), loadout: cleanLoadout(g.loadout) };
}

function challengeMate(): void {
  const uid = duelMate();
  if (uid === null || account === null) {
    toast('파티를 맺고 연결된 파티원이 있어야 한다 (소셜 탭)', 'info');
    return;
  }
  void chooseGear(null, `${partyName(uid)}님과 결투`, ['장비와 골드는 걸지 않습니다.']).then((gear) => {
    if (gear === null || !isLobby() || link === null || !linkOpen(uid)) return;
    const ask = { uid, gear, until: performance.now() + 60000 };
    duelAsk = ask;
    window.setTimeout(() => {
      if (duelAsk !== ask) return;
      duelAsk = null;
      toast('답이 없어 결투 신청을 거뒀다', 'info');
    }, 60000);
    if (social.party?.leader === account?.uid) link.send(uid, { t: 'dask', build: __BUILD_ID__, even: gear.even } satisfies HostMsg);
    else link.send(uid, { t: 'dwish', build: __BUILD_ID__, f: gear } satisfies GuestMsg);
    toast(`${partyName(uid)}님의 답을 기다리는 중…`, 'info');
  });
}

/** 지금 결투 신청을 받을 수 없는 까닭 (받을 수 있으면 빈 글) */
function duelBusy(build: string): string {
  if (build !== __BUILD_ID__) return '게임 버전이 다르다 (둘 다 새로고침 필요)';
  if (!isLobby() || trainingCtx !== null || host !== null || guest !== null || isAsking()) return '다른 걸 하는 중이다';
  return '';
}

function startHostDuel(uid: string, mine: DuelGear, theirs: unknown): void {
  const a = cleanGear(mine, mine.even);
  const b = cleanGear(theirs, mine.even);
  if (a === null || b === null || !isLobby() || trainingCtx !== null || host !== null) {
    link?.send(uid, { t: 'dno', why: '결투를 시작하지 못했다' } satisfies HostMsg);
    return;
  }
  saveLobby();
  enterDuel({ mode: 'host', d: createDuelMatch(Date.now() >>> 0 || 1, a, b), rank: -1, mind: null, uid });
}

/** 방장이 받은 결투 소식. 결투 소식이면 true */
function onDuelGuestMsg(uid: string, m: GuestMsg): boolean {
  const run = trainingCtx?.duel;
  switch (m.t) {
    case 'dwish': {
      const why = duelBusy(String(m.build));
      const no = (text: string): void => link?.send(uid, { t: 'dno', why: text } satisfies HostMsg);
      if (why !== '') no(why);
      else {
        const even = m.f?.even === true;
        void chooseGear(even, `${partyName(uid)}님이 결투를 신청했다`, [even ? '같은 조건 · 무기를 고르면 시작합니다.' : '각자의 장비로 싸웁니다. 잃는 것은 없습니다.']).then((g) => (g === null ? no('결투를 거절했다') : startHostDuel(uid, g, m.f)));
      }
      return true;
    }
    case 'dyes':
      if (duelAsk?.uid === uid && duelAsk.until > performance.now() && isLobby()) startHostDuel(uid, duelAsk.gear, m.f);
      else link?.send(uid, { t: 'dno', why: '신청이 이미 끝났다' } satisfies HostMsg);
      return true;
    case 'dno':
      if (duelAsk !== null) toast(`${partyName(uid)}: ${String(m.why).slice(0, 40)}`, 'info');
      duelAsk = null;
      return true;
    case 'dcmd': {
      const c = cleanGuestCmd(m.c);
      if (run?.mode === 'host' && run.uid === uid && c !== null && run.queue.length < 12) run.queue.push(c);
      return true;
    }
    case 'dagain':
      duelAgainAsked(uid);
      return true;
    case 'dbye':
      if (run?.uid === uid) duelPeerLost('상대가 항복했다');
      return true;
    default:
      return false;
  }
}

/** 파티원이 받은 결투 소식. 결투 소식이면 true */
function onDuelHostMsg(m: HostMsg): boolean {
  const run = trainingCtx?.duel;
  const uid = social.party?.leader ?? '';
  if (run !== undefined) run.heardAt = performance.now();
  switch (m.t) {
    case 'dask': {
      const why = duelBusy(String(m.build));
      const no = (text: string): void => link?.send(uid, { t: 'dno', why: text } satisfies GuestMsg);
      if (why !== '') no(why);
      else
        void chooseGear(m.even === true, `${partyName(uid)}님이 결투를 신청했다`, [m.even === true ? '같은 조건 · 무기를 고르면 시작합니다.' : '각자의 장비로 싸웁니다. 잃는 것은 없습니다.']).then((g) => {
          if (g === null) return no('결투를 거절했다');
          duelAsk = { uid, gear: g, until: performance.now() + 15000 };
          link?.send(uid, { t: 'dyes', build: __BUILD_ID__, f: g } satisfies GuestMsg);
        });
      return true;
    }
    case 'dno':
      if (duelAsk !== null) toast(`${partyName(uid)}: ${String(m.why).slice(0, 40)}`, 'info');
      duelAsk = null;
      return true;
    case 'dstart': {
      const view = {} as GameState;
      const open = (): void => {
        applyView(view, m.v);
        Object.assign(view, { party: null, squad: null, stashLeft: [], events: [], rng: 0, lootRng: 0, mates: [] });
        view.rival = duelRivalDef(String(m.name).slice(0, 24));
      };
      // 한 번 더: 서 있던 자리에서 새 판을 받는다
      if (run?.mode === 'guest' && run.again && state.duel?.stage === 'over') {
        open();
        state = view;
        resetDuelRun(run);
        return true;
      }
      if (duelAsk === null || duelAsk.until < performance.now() || !isLobby() || trainingCtx !== null) {
        link?.send(uid, { t: 'dbye' } satisfies GuestMsg);
        return true;
      }
      saveLobby();
      open();
      enterDuel({ mode: 'guest', d: null, rank: -1, mind: null, uid }, view);
      return true;
    }
    case 'dsnap': {
      if (run?.mode !== 'guest') return true;
      if (m.v !== null) applyView(state, m.v);
      state.events = Array.isArray(m.ev) ? m.ev : [];
      if (m.fresh || state.events.length > 0 || state.duel?.picked === true) run.sentAt = 0;
      if (state.duel?.stage === 'guard') run.guardAt = run.guardAt < run.turnAt ? performance.now() : run.guardAt;
      if (m.fresh) {
        showDuel(m.c);
        run.last = null;
        run.turnAt = performance.now() + 520;
      } else for (const e of state.events) if (e.type === 'info') toast(e.text, 'info');
      if (state.duel?.stage === 'over') endDuel();
      return true;
    }
    case 'dagain':
      duelAgainAsked(uid);
      return true;
    case 'dbye':
      duelPeerLost('상대가 항복했다');
      return true;
    default:
      return false;
  }
}

/** 후퇴 (훈련장에서는 즉시 로비로) */
function retreatOrForfeit(): void {
  if (trainingCtx !== null) {
    const ob = trainingCtx.onboarding === true;
    finishTraining(ob);
    if (ob) toast('로비로 이동했습니다 · 가이드를 따라 출정 준비를 해보세요!', 'info');
    return;
  }
  pending.push({ kind: 'retreat' });
}

// ---- 파티 플레이 (임시: 아래 partyplay 연결 전) ----------------------------------
// ---- 파티 플레이 (방장 기기가 서버, WebRTC로 파티원과 직접 연결) ----------------------------
// 방장: 판 전체를 돌리고 파티원마다 보이는 모습을 매 틱 보낸다. 파티원: 입력만 보내고 받은 모습을 그린다.
// 방장이 나가거나 연결이 끊기면 파티원 판은 취소되고 들고 간 것은 그대로 돌려받는다.

let link: NetLink | null = null;
let linkKey = '';

interface HostRun {
  run: string;
  stage: 'prep' | 'run';
  waiting: Set<string>;
  joins: Map<string, Extract<GuestMsg, { t: 'join' }>>;
  deadline: number;
  /** uid → 칸 번호 */
  slots: Map<string, number>;
  caches: Map<string, ViewCache>;
  queues: Map<number, Exclude<Cmd, null>[]>;
  /** 이번 던전의 변수와 임무 (방장이 고른 것) */
  deal: RunInfo;
  /** 이번 턴에 처음 행동한 시각 (없으면 0) · 막기 차례가 열린 시각 */
  turnAt: number;
  guardAt: number;
  /** 남은 시간을 세는 번호 · 칸마다 몇 ms 안에 고르면 되는지 · 시간을 거듭 넘긴 횟수 */
  dueKey: number;
  due: Map<number, { key: number; ms: number }>;
  misses: Map<number, number>;
  /** 누군가 위험하다: 모두 고를 때까지 기다린다 */
  tense: boolean;
  /** 화면에 이미 보여 준 소식 번호 */
  shown: number;
  /** 살아 있다는 신호를 마지막으로 보낸 시각 */
  beatAt: number;
  /** 판이 끝나 관전 중인 파티원: 보고 있는 칸과 그 칸용 캐시 */
  watch: Map<string, { slot: number; cache: ViewCache }>;
}
let host: HostRun | null = null;

// 관전 (내 판이 끝났는데 파티원이 남아 있을 때)
/** 방장: 보고 있는 칸 */
let watchSlot: number | null = null;
/** 파티원: 방장이 보내 주는 다른 파티원 모습 */
let gWatch: { on: boolean; state: GameState | null; name: string } = { on: false, state: null, name: '' };
let watchFx: FxView[] = [];
/** 내 판이 끝난 시각 (사망 직후 키 연타로 바로 나가지 않게) */
let endedAt = -99999;

interface GuestRun {
  run: string;
  stage: 'joining' | 'run' | 'over';
  leader: string;
  /** 입장 전 기록 (판이 취소되면 이것으로 되돌린다) */
  preRun: Profile;
  /** 입장 전 골드 공방 상태 (보험·축복 원복용) */
  preGoldSinks: GoldSinksState;
  stashLeft: Item[];
  deadline: number;
  /** 방장에게서 마지막으로 무언가 받은 시각 */
  lastMsgAt: number;
}
let guest: GuestRun | null = null;

/** 방장이 이만큼 아무것도 보내지 않으면 방장 쪽이 멈춘 것으로 본다 */
const HOST_SILENT_MS = 45000;
/** 내 쪽 연결 문제(오프라인·앱 전환·통신망 바뀜)가 보인 뒤 이 시간 안에 끊기면 내 쪽 끊김으로 본다 */
const MY_TROUBLE_WINDOW_MS = 30000;
/** 내 쪽 연결 문제가 마지막으로 보인 시각 */
let myNetTroubleAt = -Infinity;
const markMyNetTrouble = (): void => {
  myNetTroubleAt = performance.now();
};
window.addEventListener('offline', markMyNetTrouble);
window.addEventListener('online', markMyNetTrouble);
// 화면을 내렸다가 돌아온 때도 (휴대폰은 앱을 내리면 연결이 끊기기 쉽다)
document.addEventListener('visibilitychange', markMyNetTrouble);
// 와이파이↔데이터처럼 통신망이 바뀐 때 (지원하는 브라우저만)
(navigator as unknown as { connection?: EventTarget }).connection?.addEventListener?.('change', markMyNetTrouble);

/** 지금 끊기면 내 쪽 문제로 볼까 */
function myNetTroubled(): boolean {
  return document.hidden || navigator.onLine === false || performance.now() - myNetTroubleAt < MY_TROUBLE_WINDOW_MS;
}

function randId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** 파티 연결 실패 기록 (로비에 이유를 보여 준다) */
let linkFails: { count: number; why: string } = { count: 0, why: '' };

/** 연결이 안 될 때 사람이 읽을 이유. 없으면 '' */
function linkTrouble(): string {
  if (linkFails.why === 'denied') return '서버 규칙이 연결을 막는다 (firestore.rules 게시 필요)';
  if (linkFails.count >= 2) return '연결이 잘 안 된다: 같은 와이파이에서 해 보거나, 통신사 데이터망이면 와이파이로 바꿔 보세요';
  return '';
}

/** 연결을 처음부터 다시 잇는다 (입장 버튼을 눌렀는데 아직 연결 전일 때) */
function relink(): void {
  if (host !== null || guest !== null) return;
  linkKey = '#';
  syncLink();
}

/** 파티가 바뀌면 연결을 다시 잇는다 (판 도중에는 그대로 둔다) */
function syncLink(): void {
  if (host !== null || guest !== null) return;
  const p = social.party;
  const key = api === null || account === null || p === null || p.members.length < 2 ? '' : `${p.id}|${p.leader}|${account.uid}`;
  if (key === linkKey) return;
  link?.close();
  link = null;
  linkKey = key;
  mateFaces.clear();
  mateTitles.clear();
  if (key === '' || api === null) {
    partyDiff = 'normal';
    partyTheme = 'dungeon';
    return;
  }
  const amLeader = p?.leader === account?.uid;
  linkFails = { count: 0, why: '' };
  try {
    link = api.social.link({
      onOpen: (uid) => {
        linkFails = { count: 0, why: '' };
        tellFace();
        if (amLeader) link?.send(uid, { t: 'diff', d: settings.difficulty, theme: settings.dungeonTheme } satisfies HostMsg);
      },
      onFail: (_uid, why) => {
        linkFails = { count: linkFails.count + 1, why };
      },
      onClose: (uid) => {
        duelPeerLost();
        if (amLeader) onGuestGone(uid);
        else guestLinkLost();
      },
      onMessage: (uid, m) => (amLeader ? onGuestMsg(uid, m as GuestMsg) : onHostMsg(m as HostMsg)),
    });
  } catch {
    link = null;
  }
}

/** 방장: 고른 난이도를 파티원에게 알린다 (나이트메어면 파티원도 준비할 때 입장비를 확인한다) */
function tellPartyDifficulty(): void {
  const p = social.party;
  if (p === null || account === null || p.leader !== account.uid || link === null) return;
  for (const u of p.members) if (u !== account.uid && linkOpen(u)) link.send(u, { t: 'diff', d: settings.difficulty, theme: settings.dungeonTheme } satisfies HostMsg);
}

/** 파티원: 방장이 고른 난이도와 던전 테마 */
let partyDiff: Difficulty = 'normal';
let partyTheme: DungeonTheme = 'dungeon';

function linkOpen(uid: string): boolean {
  return link?.isOpen(uid) === true;
}

function partyName(uid: string): string {
  return social.party?.names[uid] ?? '파티원';
}

// -- 방장 --

/** 방장: 준비한 파티원에게 입장을 알리고, 받아 주면 함께 들어간다 */
function startPartyRun(paid = false, deal?: RunInfo): void {
  const p = social.party;
  if (!isLobby() || p === null || account === null || link === null) return startRun();
  if (needAdventurer()) return;
  if (host !== null) {
    toast('파티원을 기다리는 중…', 'info');
    return;
  }
  const bowErr = rangerBowEntryError();
  if (bowErr !== null) {
    toast(bowErr, 'err');
    haptic('err');
    return;
  }
  if (settings.difficulty === 'normal') {
    const gearErr = normalDungeonGearError();
    if (gearErr !== null) {
      toast(gearErr, 'err');
      haptic('err');
      return;
    }
  }
  if (settings.difficulty === 'nightmare' && !paid) {
    void confirmNightmareFee(true).then((go) => {
      if (go) startPartyRun(true, deal);
    });
    return;
  }
  const me = account.uid;
  const want = p.members.filter((u) => u !== me && p.ready[u] === true && linkOpen(u)).slice(0, PARTY_SIZE - 1);
  if (want.length === 0) {
    toast(
      settings.difficulty === 'nightmare'
        ? '함께 들어올 파티원이 없어 파티 입장을 취소했다 (입장비는 차감되지 않았다)'
        : '함께 들어올 파티원이 없어 파티 입장을 취소했다',
      'info',
    );
    haptic('err');
    return;
  }
  if (deal === undefined) return pickContract((d) => startPartyRun(paid, d));
  const run = randId();
  host = { run, stage: 'prep', waiting: new Set(want), joins: new Map(), deadline: performance.now() + 8000, slots: new Map(), caches: new Map(), queues: new Map(), deal, turnAt: 0, guardAt: 0, dueKey: 0, due: new Map(), misses: new Map(), tense: false, shown: 0, beatAt: 0, watch: new Map() };
  for (const u of want) link.send(u, { t: 'prep', run, difficulty: settings.difficulty, dungeonTheme: settings.dungeonTheme, build: __BUILD_ID__ } satisfies HostMsg);
  toast(`파티원 ${want.length}명을 기다리는 중…`, 'info');
}

/** 매 프레임: 모두 답했거나 시간이 지나면 출발 */
function pumpHostPrep(now: number): void {
  if (host === null || host.stage !== 'prep') return;
  if (host.waiting.size > 0 && now < host.deadline) return;
  const h = host;
  for (const u of h.waiting) link?.send(u, { t: 'cancel', why: '시간 안에 준비되지 않았다' } satisfies HostMsg);
  const joins = [...h.joins.entries()];
  if (joins.length === 0 || account === null || !isLobby()) {
    host = null;
    for (const [u] of joins) link?.send(u, { t: 'cancel', why: '방장이 입장하지 못했다' } satisfies HostMsg);
    if (isLobby()) {
      toast(
        settings.difficulty === 'nightmare'
          ? '함께 들어올 파티원이 없어 파티 입장을 취소했다 (입장비는 차감되지 않았다)'
          : '함께 들어올 파티원이 없어 파티 입장을 취소했다',
        'info',
      );
      haptic('err');
    }
    return;
  }
  startRun(true, true, h.deal);
  if (isLobby()) {
    host = null;
    for (const [u] of joins) link?.send(u, { t: 'cancel', why: '방장이 입장하지 못했다' } satisfies HostMsg);
    return;
  }
  initParty(state, account.uid, account.name);
  for (const [uid, j] of joins) {
    const classId = PLAYABLE_CLASSES.includes(j.classId) ? j.classId : 'warrior';
    // 모험가(v1.0): 퍽은 아무 직업 것이나 최대 4개 · 스탯·스킬은 cleanAdvHero가 범위를 지킨다 (레벨은 그 기기를 믿는다)
    const adv = cleanAdvHero(j.adv);
    const rawPerks = Array.isArray(j.perks) ? j.perks.slice(0, 4) : [];
    const perks = adv !== null ? rawPerks.filter((id, i) => typeof id === 'string' && perkDef(id) !== undefined && rawPerks.indexOf(id) === i) : validPerks(classId, 20, rawPerks);
    const classSkills = adv !== null ? [] : cleanClassSkills(classId, Array.isArray(j.skills) ? j.skills.slice(0, 8) : []);
    const slot = addMember(state, {
      uid,
      name: String(j.name).slice(0, 24),
      classId,
      perks,
      classSkills,
      camp: cleanCamp(j.camp),
      adv: adv ?? undefined,
      loadout: cleanLoadout(j.loadout),
      bag: cleanItemList(j.bag, 80),
      pocket: cleanItemList(j.pocket, 10),
    });
    h.slots.set(uid, slot);
    h.caches.set(uid, newCache());
    h.queues.set(slot, []);
  }
  h.stage = 'run';
  h.queues.set(state.me, []);
  h.tense = (state.squad ?? []).some((_, i) => tense(state, i));
  for (const [uid, slot] of h.slots) sendView(uid, slot, true);
  toast(`파티 ${h.slots.size + 1}명이 함께 입장했다`, 'ok');
  partyTip();
}

/** 파티원 한 명이 보는 판을 보낸다 (처음이면 전체, 아니면 바뀐 것만) */
function sendView(uid: string, slot: number, first: boolean): void {
  if (host === null || state.squad === null || link === null) return;
  const cache = host.caches.get(uid);
  if (cache === undefined) return;
  const { v, ev } = viewOf(slot, cache);
  if (first) link.send(uid, { t: 'start', run: host.run, v: v ?? {} } satisfies HostMsg);
  else if (v !== null || ev.length > 0) link.send(uid, { t: 'snap', v, ev } satisfies HostMsg);
}

/** 칸 하나가 보는 판 (지난번 보낸 것과 달라진 부분) */
function viewOf(slot: number, cache: ViewCache): { v: ViewDelta | null; ev: GameEvent[] } {
  const P = state.squad as NonNullable<GameState['squad']>;
  const back = state.me;
  saveSlot(state);
  loadSlot(state, slot);
  try {
    const p = P[slot];
    const v = diffView(state, cache, { _slot: slotExtra(slot, p) });
    return { v, ev: state.events };
  } finally {
    // 오류가 나도 보는 칸은 내 칸으로 (안 그러면 방장 화면·조작이 파티원 영웅으로 넘어간다)
    loadSlot(state, back);
  }
}

/** 관전할 수 있는 칸 (except 제외, from 다음부터 차례로) */
function nextWatchable(except: number, from = -1): number {
  const P = state.squad ?? [];
  for (let k = 1; k <= P.length; k++) {
    const i = (((from < 0 ? -1 : from) + k) % P.length + P.length) % P.length;
    if (i !== except && !isDone(P[i]) && !P[i].gone) return i;
  }
  return -1;
}

/** 함께 고르는 시간: 위험할 때 · 위험에서 떨어져 있을 때 · 시간을 거듭 넘겼을 때 · 적이 없을 때 기다리는 짧은 틈 · 막기 패턴 */
const PICK_MS = 10000;
const PICK_FAR_MS = 3000;
const PICK_AWAY_MS = 3000;
const CALM_MS = 340;
const GUARD_MS = 6000;
const BEAT_MS = 5000;

function slotExtra(i: number, p: NonNullable<GameState['squad']>[number]): SlotExtra {
  // 이미 고른 사람에게는 동료의 남은 시간을 알려 준다
  const due = host?.due.get(i) ?? (p.acted ? [...(host?.due.values() ?? [])][0] : undefined);
  return { downTicks: Math.max(0, p.downTicks), revive: p.revive, acted: p.acted, hold: p.acted && host?.tense === true, guarding: p.guarding, wantDown: p.wantDown, due: due === undefined ? null : { key: due.key, ms: due.ms } };
}

/** 방장 매 프레임: 온 명령을 처리하고, 모두 행동했거나 시간이 지나면 세상을 한 턴 돌린다 */
function hostFrame(now: number): void {
  const h = host;
  const P = state.squad;
  if (h === null || P === null || h.stage !== 'run') return;
  // 아무도 움직이지 않으면 보낼 것이 없다: 파티원이 끊긴 줄 알지 않게 가끔 신호를 보낸다
  if (now - h.beatAt > BEAT_MS) {
    h.beatAt = now;
    for (const uid of h.slots.keys()) if (linkOpen(uid)) link?.send(uid, { t: 'snap', v: null, ev: [] } satisfies HostMsg);
  }
  if (!isActive(P[state.me])) pending.length = 0;
  const mine = isActive(P[state.me]) ? nextCmd() : null;
  if (mine !== null) h.queues.get(state.me)?.push(mine);
  // 먼저 온 사람이 늘 유리하지 않게 턴마다 차례를 바꿔 본다
  const order = [...h.queues.keys()].sort((a, b) => ((state.turn?.n ?? 0) % 2 === 0 ? a - b : b - a));
  for (const i of order) {
    const q = h.queues.get(i) ?? [];
    for (let k = 0; k < 6 && q.length > 0; k++) {
      const c = q[0];
      let ok = accepts(state, i, c);
      if (ok === 'later' && state.squadTurn?.stage === 'act' && !h.tense) {
        // 적이 없으면 서로 기다리지 않는다: 바로 한 턴을 넘기고 이어서 걷는다
        endPartyTurn(now);
        ok = accepts(state, i, c);
      }
      q.shift();
      if (ok !== 'now') continue;
      partyCmd(state, i, c);
      if (isTurnCmd(c)) {
        h.misses.set(i, 0);
        h.tense = P.some((_, j) => tense(state, j));
      }
      const seq = h.shown;
      afterParty(i, c);
      // 막힌 걸음처럼 아무 일도 없었어도 답은 보낸다 (파티원이 다음 행동을 기다리지 않게)
      if (i !== state.me && isTurnCmd(c) && h.shown === seq) for (const [uid, slot] of h.slots) if (slot === i) link?.send(uid, { t: 'snap', v: null, ev: [] } satisfies HostMsg);
    }
  }
  pumpTurn(now);
}

/** 차례 넘기기: 모두 골랐는지, 기다릴 만큼 기다렸는지 */
function pumpTurn(now: number): void {
  const h = host;
  const P = state.squad;
  if (h === null || P === null || state.squadTurn === undefined || !P.some(isActive)) return;
  if (state.squadTurn.stage === 'guard') {
    // 시간 안에 못 했으면 보통 막기로 친다 (partyEndTurn이 자세를 푼다)
    if (guardsDone(state) || now - h.guardAt > GUARD_MS) finishPartyTurn();
    return;
  }
  if (!P.some((p) => p.acted)) return;
  if (h.turnAt === 0) h.turnAt = now;
  if (!everyoneActed(state)) {
    let left = false;
    let asked = false;
    P.forEach((p, i) => {
      if (!isActive(p) || p.acted) return;
      const near = h.tense && tense(state, i);
      const ms = !h.tense ? CALM_MS : (h.misses.get(i) ?? 0) >= 2 ? (near ? PICK_AWAY_MS : PICK_AWAY_MS / 3) : near ? PICK_MS : PICK_FAR_MS;
      if (now - h.turnAt < ms) {
        left = true;
        if (h.tense && !h.due.has(i)) {
          h.due.set(i, { key: ++h.dueKey, ms });
          asked = true;
        }
        return;
      }
      if (h.tense) h.misses.set(i, (h.misses.get(i) ?? 0) + 1);
      partyIdle(state, i, near);
    });
    if (asked) broadcast();
    if (left) return;
  }
  endPartyTurn(now);
}

function endPartyTurn(now: number): void {
  const h = host;
  if (h === null) return;
  h.due.clear();
  if (openGuards(state)) {
    h.guardAt = now;
    broadcast();
    return;
  }
  finishPartyTurn();
}

function finishPartyTurn(): void {
  const h = host;
  if (h === null || state.squad === null) return;
  h.due.clear();
  h.turnAt = 0;
  partyEndTurn(state);
  h.tense = state.squad.some((_, i) => tense(state, i));
  afterParty(-1, null);
}

/** 한 가지 일이 끝날 때마다: 내 화면에 보여 주고 파티원에게 보낸다 */
function afterParty(by: number, cmd: Cmd): void {
  const h = host;
  if (h === null) return;
  const seq = state.squadTurn?.seq ?? 0;
  showParty(seq !== h.shown, by === state.me ? cmd : null);
  h.shown = seq;
  for (const ev of [...state.events]) handleEvent(ev);
  broadcast();
}

/** 새 소식이 있으면 연출과 소리를 낸다 (방장 · 파티원 공통). cmd는 내가 한 행동 */
function showParty(fresh: boolean, cmd: Cmd): void {
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (!endSounded) sfx(state.phase === 'dead' ? 'dead' : 'win', 250);
    endSounded = true;
    stopTravel();
  } else endSounded = false;
  if (!fresh && state.events.length === 0) return;
  if (cmd !== null && cmd.kind === 'move' && state.turn?.acted !== true) sfx('step');
  noteTurn(state, performance.now(), fresh ? cmd : null);
  if (fresh && cmd !== null && (cmd.kind === 'tact' || cmd.kind === 'wait' || cmd.kind === 'guard')) followAt = performance.now() + 420;
  if (fresh) tellRecords();
  if (fresh && cmd !== null) terrainTips();
}

/** 파티원마다 보이는 모습을 보내고, 방장이 관전 중이면 그 화면도 챙긴다 */
function broadcast(): void {
  const h = host;
  const P = state.squad;
  if (h === null || P === null) return;
  // 방장이 관전 중: 보던 파티원이 끝나면 다음 사람, 아무도 없으면 관전 끝
  if (watchSlot !== null) {
    if (isDone(P[watchSlot]) || P[watchSlot].gone) {
      const n = nextWatchable(state.me, watchSlot);
      watchSlot = n < 0 ? null : n;
      watchFx = [];
      slashClear();
      if (n < 0) toast('남은 파티원이 없다 · 관전을 마쳤다', 'info');
    }
    if (watchSlot !== null && state.squad !== null) {
      const back = state.me;
      saveSlot(state);
      loadSlot(state, watchSlot);
      try {
        for (const ev of P[watchSlot].events) if (ev.fx !== undefined) watchFx.push({ ...ev.fx, born: performance.now() });
      } finally {
        loadSlot(state, back);
      }
    }
  }
  for (const [uid, slot] of h.slots) {
    if (P[slot].gone || !linkOpen(uid)) continue;
    const w = h.watch.get(uid);
    if (w === undefined) {
      sendView(uid, slot, false);
      continue;
    }
    // 관전 중인 파티원에게는 보고 있는 파티원의 모습과 전투 연출 이벤트를 함께 보낸다
    let reset = false;
    if (w.slot < 0 || isDone(P[w.slot]) || P[w.slot].gone) {
      const t = nextWatchable(slot, w.slot);
      if (t < 0) {
        link?.send(uid, { t: 'unwatch' } satisfies HostMsg);
        h.watch.delete(uid);
        sendView(uid, slot, false);
        continue;
      }
      w.slot = t;
      w.cache = newCache();
      reset = true;
    }
    const { v, ev } = viewOf(w.slot, w.cache);
    const fxEv = ev.filter((e) => e.fx !== undefined);
    if (reset || v !== null || fxEv.length > 0) {
      link?.send(uid, { t: 'watch', v: v ?? {}, reset, name: P[w.slot].name, ...(fxEv.length > 0 ? { ev: fxEv } : {}) } satisfies HostMsg);
    }
  }
}

function onGuestMsg(uid: string, m: GuestMsg): void {
  if (typeof m !== 'object' || m === null) return;
  if (m.t === 'face') {
    noteMate(uid, m);
    return;
  }
  if (onDuelGuestMsg(uid, m)) return;
  if (host === null) {
    if (m.t === 'join') link?.send(uid, { t: 'cancel', why: '방장이 아직 입장하지 않았다' } satisfies HostMsg);
    return;
  }
  const slot = host.slots.get(uid);
  switch (m.t) {
    case 'join':
      if (host.stage === 'prep' && m.run === host.run && host.waiting.has(uid)) {
        host.waiting.delete(uid);
        // 게임 버전이 다르면 sim이 달라 함께 돌릴 수 없다
        if (m.build !== __BUILD_ID__) {
          link?.send(uid, { t: 'cancel', why: '게임 버전이 다르다 (새로고침 필요)' } satisfies HostMsg);
          toast(`${partyName(uid)}: 게임 버전이 달라 함께 들어가지 못했다 (새로고침 필요)`, 'err');
          return;
        }
        host.joins.set(uid, m);
      } else link?.send(uid, { t: 'cancel', why: '이미 출발했다' } satisfies HostMsg);
      return;
    case 'nojoin':
      if (m.run === host.run && host.waiting.delete(uid)) toast(`${partyName(uid)}: ${String(m.why).slice(0, 40)}`, 'info');
      return;
    case 'cmd': {
      if (slot === undefined) return;
      // 모양이 틀린 입력은 버린다 (그대로 넣으면 방장 판이 오류로 멈출 수 있다)
      const c = cleanGuestCmd(m.c);
      if (c === null) return;
      const q = host.queues.get(slot) ?? [];
      if (q.length >= 20) return;
      q.push(c);
      host.queues.set(slot, q);
      return;
    }
    case 'leave':
      onGuestGone(uid);
      return;
    case 'watch':
      if (slot === undefined) return;
      if (m.on) host.watch.set(uid, { slot: -1, cache: newCache() });
      else host.watch.delete(uid);
      broadcast(); // 다음 턴을 기다리지 않고 바로 보여 준다
      return;
    default:
      return;
  }
}

/** 파티원 연결이 끊기거나 나갔다 */
function onGuestGone(uid: string): void {
  if (host === null) return;
  if (host.stage === 'prep') {
    host.waiting.delete(uid);
    host.joins.delete(uid);
    return;
  }
  const slot = host.slots.get(uid);
  if (slot === undefined || state.squad === null) return;
  const p = state.squad[slot];
  const wasPlaying = !isDone(p) && !p.gone;
  dropMember(state, slot);
  host.slots.delete(uid);
  host.watch.delete(uid);
  host.queues.delete(slot);
  host.due.delete(slot);
  if (wasPlaying) toast(`${p.name}님과 연결이 끊겼다`, 'err');
  broadcast(); // 관전 중이었으면 다음 사람으로 넘긴다
}

/** 방장이 판을 떠난다: 남은 파티원 판은 취소 */
function endHostRun(why: string): void {
  if (host === null) return;
  for (const uid of host.slots.keys()) link?.send(uid, { t: 'end', why } satisfies HostMsg);
  host = null;
  watchSlot = null;
}

/** 방장: 아직 던전에 있는 파티원 수 */
function matesStillIn(): number {
  if (host === null || state.squad === null) return 0;
  return state.squad.filter((p, i) => i !== state.me && !isDone(p) && !p.gone).length;
}

// -- 파티원 --

function onHostMsg(m: HostMsg): void {
  if (typeof m !== 'object' || m === null) return;
  if (guest !== null) guest.lastMsgAt = performance.now();
  if (onDuelHostMsg(m)) return;
  switch (m.t) {
    case 'prep': {
      const pt: DungeonTheme = m.dungeonTheme === 'castle' || m.dungeonTheme === 'inferno' ? m.dungeonTheme : 'dungeon';
      guestPrep(m.run, m.difficulty === 'nightmare' ? 'nightmare' : 'normal', pt, typeof m.build === 'string' ? m.build : '');
      return;
    }
    case 'face':
      if (social.party !== null) noteMate(social.party.leader, m);
      return;
    case 'diff': {
      const nextDiff: Difficulty = m.d === 'nightmare' ? 'nightmare' : 'normal';
      const nextTheme: DungeonTheme = m.theme === 'castle' || m.theme === 'inferno' ? m.theme : 'dungeon';
      const diffChanged = partyDiff !== nextDiff;
      const changed = diffChanged || partyTheme !== nextTheme;
      partyDiff = nextDiff;
      partyTheme = nextTheme;
      if (changed && isLobby() && social.party !== null && account !== null && social.party.leader !== account.uid) {
        if (diffChanged && social.party.ready[account.uid] === true) {
          void api?.social.setReady(false).catch(() => undefined);
          toast(`방장이 난이도를 ${DIFFICULTY_LABEL[partyDiff]}(으)로 바꿔 준비가 해제됐다 · 다시 준비해 주세요`, partyDiff === 'nightmare' ? 'gold' : 'info');
        } else {
          toast(`방장 설정: ${THEME_LABEL[partyTheme]} · ${DIFFICULTY_LABEL[partyDiff]}`, partyDiff === 'nightmare' ? 'gold' : 'info');
        }
      }
      return;
    }
    case 'start':
      guestStart(m.run, m.v);
      return;
    case 'snap':
      guestSnap(m.v, Array.isArray(m.ev) ? m.ev : []);
      return;
    case 'cancel':
      guestAbort(`판이 취소됐다 (${String(m.why).slice(0, 40)})`);
      return;
    case 'end':
      guestAbort('방장이 던전을 나갔다');
      return;
    case 'watch':
      guestWatchView(m.v, m.reset === true, String(m.name).slice(0, 24), Array.isArray(m.ev) ? m.ev : []);
      return;
    case 'unwatch':
      if (gWatch.on) toast('남은 파티원이 없다 · 관전을 마쳤다', 'info');
      gWatch = { on: false, state: null, name: '' };
      watchFx = [];
      slashClear();
      return;
    default:
      return;
  }
}

/** 파티원: 관전 화면 받기 */
function guestWatchView(v: ViewDelta, reset: boolean, name: string, ev: readonly GameEvent[] = []): void {
  if (guest === null || !gWatch.on) return;
  let ws = gWatch.state;
  const before = ws?.tick ?? 0;
  if (reset || ws === null) {
    ws = {} as GameState;
    applyView(ws, v);
    ws.party = null;
    ws.squad = null;
    ws.stashLeft = [];
    ws.events = [];
    ws.rival = null;
    ws.rng = 0;
    ws.lootRng = 0;
    ws.mates ??= [];
    watchFx = [];
    slashClear();
    acc = 0;
  } else {
    applyView(ws, v);
    const dtTicks = ws.tick - before;
    if (dtTicks > 0) acc = Math.max(0, Math.min(TICK_MS, acc - dtTicks * TICK_MS));
  }
  for (const e of ev) {
    if (e.fx !== undefined) {
      watchFx.push({ ...e.fx, born: performance.now() });
      spawnCombatVfx(ws, e.fx, false);
    }
  }
  gWatch = { on: true, state: ws, name };
}

/** 지금 관전 중인지 */
function watching(): boolean {
  return (host !== null && watchSlot !== null && state.squad !== null) || (guest !== null && gWatch.on);
}

/** 내 판이 끝났을 때 관전할 수 있는 파티원 수 */
function watchableMates(): number {
  if (host !== null && state.squad !== null) return matesStillIn();
  if (guest !== null) return (state.mates ?? []).filter((m) => !m.gone && m.phase !== 'escaped' && m.phase !== 'dead').length;
  return 0;
}

function startWatch(): void {
  if (host !== null && state.squad !== null) {
    const n = nextWatchable(state.me);
    if (n < 0) return toast('관전할 파티원이 없다', 'info');
    watchSlot = n;
    watchFx = [];
    slashClear();
    return;
  }
  if (guest !== null && link !== null) {
    gWatch = { on: true, state: null, name: '' };
    watchFx = [];
    slashClear();
    link.send(guest.leader, { t: 'watch', on: true } satisfies GuestMsg);
  }
}

/** 관전 대상 바꾸기 (방장만: 파티원은 방장이 정한다) */
function cycleWatch(dir: 1 | -1): void {
  if (watchSlot === null || state.squad === null) return;
  const P = state.squad;
  for (let k = 1; k < P.length; k++) {
    const i = (((watchSlot + dir * k) % P.length) + P.length) % P.length;
    if (i !== state.me && !isDone(P[i]) && !P[i].gone) {
      watchSlot = i;
      watchFx = [];
      slashClear();
      return;
    }
  }
}

/** 관전 화면: 보고 있는 파티원의 판을 그린다 */
function drawWatch(now: number): void {
  let ws: GameState | null = null;
  let name = '';
  const me = state.me;
  const hostView = host !== null && watchSlot !== null && state.squad !== null;
  if (hostView) {
    saveSlot(state);
    loadSlot(state, watchSlot as number);
    ws = state;
    name = state.squad?.[watchSlot as number].name ?? '';
  } else if (gWatch.state !== null) {
    ws = gWatch.state;
    name = gWatch.name;
  }
  try {
    if (ws === null) {
      drawBackdrop(ctx, cssW, cssH);
      txt(ctx, '파티원 화면을 받는 중…', cssW / 2, cssH / 2, 18, TH.gold, { align: 'center', bold: true, title: true, shadow: true });
    } else {
      const simMs = ws.tick * TICK_MS + acc + (performance.now() - lastFrame);
      if (ws.encounter !== null && ws.phase === 'combat') {
        drawCombat(ctx, cssW, cssH, ws, { simMs, realMs: now, popups: [], beatGrades: [], fx: watchFx, pressed: null });
        drawSlash(ctx, now);
      } else {
        drawExplore(ctx, cssW, cssH, ws, { seed: ws.seed, realMs: now, hurtAt: -99999, healAt: -99999, padDir: null, spectating: true });
      }
      const h = ws.hero;
      drawWatchBar(ctx, cssW, cssH, {
        name,
        hp: h.hp,
        maxHp: h.maxHp,
        status: ws.phase === 'downed' ? '쓰러짐' : ws.phase === 'combat' ? '전투 중' : ws.extract !== null ? '탈출 중' : '',
        many: hostView && matesStillIn() > 1,
        host: host !== null,
        now,
      });
    }
  } finally {
    // 그리다 오류가 나도 보는 칸은 내 칸으로 되돌린다
    if (hostView) loadSlot(state, me);
  }
}

/** 방장이 입장한다: 지금 장비·가방을 챙겨 들어간다 (입장과 같다) */
function guestPrep(run: string, difficulty: Difficulty = 'normal', dungeonTheme: DungeonTheme = 'dungeon', build = ''): void {
  preloadDungeonAssets(); // 늦게 받던 던전 그림이 아직이면 지금 받는다
  const p = social.party;
  if (p === null || account === null || link === null) return;
  const no = (why: string): void => link?.send(p.leader, { t: 'nojoin', run, why } satisfies GuestMsg);
  if (!isLobby() || guest !== null) return no('다른 걸 하는 중이다');
  if (p.ready[account.uid] !== true) return no('준비하지 않았다');
  if (maintenanceOn()) return no('점검 중이다');
  if (isAsking()) return no('다른 창을 보고 있다');
  if (build !== __BUILD_ID__) {
    toast('방장과 게임 버전이 달라 함께 들어가지 못했다 · 둘 다 새로고침해 주세요', 'err');
    return no('게임 버전이 다르다 (새로고침 필요)');
  }
  if (currentAdv() === null) {
    toast('파티로 들어가려면 먼저 모험가를 만들어 주세요', 'err');
    return no('모험가가 없다');
  }
  const bowErr = rangerBowEntryError();
  if (bowErr !== null) {
    toast(bowErr, 'err');
    return no('레인저가 활을 장착하지 않았다');
  }
  if (difficulty === 'normal') {
    const gearErr = normalDungeonGearError();
    if (gearErr !== null) {
      toast(gearErr, 'err');
      return no('일반 던전 허용 등급 초과 장비를 보유 중');
    }
  }
  const fee = difficulty === 'nightmare' ? NIGHTMARE_FEE : 0;
  if (profile.gold < fee) {
    toast(`나이트메어 길잡이 비용 ${fee}골드가 모자라 함께 들어가지 못했다`, 'err');
    return no(`길잡이 비용 ${fee}골드가 모자란다`);
  }
  setCamp(state, effectiveCampOf(profile));
  const preGoldSinks = goldSinks;
  const usedBless = goldSinks.activeBlessing;
  goldSinks = commitRunGoldSinks(goldSinks, insureKey(), state.equipment);
  saveGoldSinks(goldSinks);
  saveLobby();
  const preRun = profile;
  enterDungeon(state, difficulty, dungeonTheme);
  if (usedBless !== null) toast(`출정 축복 「${BLESSINGS[usedBless].name}」 발동!`, 'gold');
  const loadout: Partial<Record<EquipSlot, Item>> = {};
  for (const s2 of EQUIP_SLOTS) {
    if (s2 === 'pouch') continue;
    const it = state.equipment[s2];
    if (it !== null && it.baseId !== 'goldPouch') loadout[s2] = it;
  }
  const join: GuestMsg = {
    t: 'join',
    run,
    build: __BUILD_ID__,
    name: account.name,
    classId: state.hero.classId,
    perks: state.hero.perks,
    skills: state.hero.classSkills,
    camp: state.hero.camp,
    loadout,
    bag: state.bag.map((e) => e.item),
    pocket: state.pocket.map((e) => e.item),
    adv: state.hero.adv,
  };
  guest = { run, stage: 'joining', leader: p.leader, preRun, preGoldSinks, stashLeft: state.stashLeft, deadline: performance.now() + 20000, lastMsgAt: performance.now() };
  profile = onEnter(profile, state);
  beginRecords(myRecords());
  if (fee > 0) {
    profile = { ...profile, gold: profile.gold - fee };
    toast(`길잡이에게 ${fee}골드를 냈다 · 방장과 나이트메어 던전으로`, 'gold');
  }
  saveProfile(profile);
  newsUi.open = false;
  questPopupOpen = false;
  sortieModal = { open: false, soloOverride: false };
  workshopUi.open = false;
  workshopUi.reveal = null;
  placeChatInput(null, '', sendChat);
  (document.activeElement as HTMLElement | null)?.blur();
  held.length = 0;
  pointer = null;
  pad = null;
  invOpen = false;
  mapOpen = false;
  link.send(p.leader, join);
  void api?.social.setReady(false).catch(() => undefined);
}

function guestStart(run: string, v: ViewDelta): void {
  if (guest === null || guest.stage !== 'joining' || run !== guest.run) return;
  const s2 = {} as GameState;
  applyView(s2, v);
  s2.party = null;
  s2.squad = null;
  s2.stashLeft = guest.stashLeft;
  s2.events = [];
  s2.rival = null;
  s2.rng = 0;
  s2.lootRng = 0;
  s2.mates ??= [];
  guestSeq = s2.squadTurn?.seq ?? 0;
  guestCmd = null;
  sentAt = 0;
  state = s2;
  seed = s2.seed;
  guest.stage = 'run';
  inputLog = [];
  pending.length = 0;
  resetCombatUiState();
  held.length = 0;
  pointer = null;
  pad = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  inv = createInvUi();
  inv.sort = sortFromString(settings.stashSort);
  runXp = null;
  finalized = false;
  acc = 0;
  applySlotExtra();
  toast(`방장의 ${THEME_LABEL[s2.dungeonTheme ?? 'dungeon']} · ${DIFFICULTY_LABEL[s2.difficulty ?? 'normal']} 던전에 들어왔다`, 'ok');
  if (s2.run != null) toast(`${MUTATORS[s2.run.mutator].name}: ${MUTATORS[s2.run.mutator].desc}`, 'gold');
  partyTip();
}

/** 파티원: 마지막으로 보여 준 소식 번호 · 마지막으로 보낸 내 행동과 보낸 시각 (답이 오면 0) */
let guestSeq = 0;
let guestCmd: Cmd = null;
let sentAt = 0;

function applySlotExtra(): void {
  const ex = mySlot();
  setGuestDown(ex?.downTicks ?? 0, ex?.revive ?? 0);
}

/** 내 칸의 정보 (방장은 판에서, 파티원은 받은 것에서). 혼자면 undefined */
function mySlot(): SlotExtra | undefined {
  if (state.duel !== undefined) return duelSlot();
  if (state.squad !== null && host !== null) return slotExtra(state.me, state.squad[state.me]);
  return guest === null ? undefined : (state as unknown as { _slot?: SlotExtra })._slot;
}

function guestSnap(v: ViewDelta | null, ev: GameEvent[]): void {
  if (guest === null || guest.stage === 'joining') return;
  const before = state.tick;
  if (v !== null) applyView(state, v);
  applySlotExtra();
  // 방장 시계에 맞춘다 (음수 역행 없이 틱 사이만 부드럽게 보간)
  const dtTicks = state.tick - before;
  if (dtTicks > 0) acc = Math.max(0, Math.min(TICK_MS, acc - dtTicks * TICK_MS));
  state.events = ev;
  const seq = state.squadTurn?.seq ?? 0;
  const fresh = seq !== guestSeq;
  const mine = fresh && state.squadTurn?.by === state.me;
  if (fresh || ev.length > 0 || v === null) sentAt = 0;
  showParty(fresh, mine ? guestCmd : null);
  guestSeq = seq;
  for (const e of ev) handleEvent(e);
}

/** 매 프레임: 입력을 방장에게 보낸다 */
function guestFrame(now: number): void {
  if (guest === null) return;
  if (guest.stage === 'joining') {
    if (now > guest.deadline) guestAbort('방장이 응답하지 않는다');
    return;
  }
  acc = Math.min(acc, TICK_MS * 2);
  if (guest.stage !== 'run' || link === null) return;
  // 방장이 오래 아무것도 보내지 않는다 (방장 앱이 멈췄거나 꺼졌다): 내 쪽 문제가 아니면 판을 접고 돌려받는다
  if (now - guest.lastMsgAt > HOST_SILENT_MS && !myNetTroubled()) {
    link.send(guest.leader, { t: 'leave' } satisfies GuestMsg);
    guestAbort('방장이 응답하지 않는다');
    return;
  }
  if (state.phase !== 'explore') {
    pending.length = 0;
    return;
  }
  for (let k = 0; k < 6; k++) {
    const c = nextCmd();
    if (c === null) break;
    if (isTurnCmd(c)) {
      guestCmd = c;
      sentAt = now;
    }
    link.send(guest.leader, { t: 'cmd', c } satisfies GuestMsg);
  }
}

/**
 * 파티원: 방장과 연결이 끊겼다.
 * 판 도중 내 쪽 문제(오프라인·앱 전환·통신망 바뀜)로 보이면 사망과 같다 (판은 방장 기기에 있다).
 * 그 밖에는 방장 쪽 문제로 보고 들고 간 것을 돌려받는다.
 */
function guestLinkLost(): void {
  if (guest === null) return;
  if (guest.stage === 'run' && myNetTroubled()) {
    guestDropDead();
    return;
  }
  guestAbort(guest.stage === 'run' ? '방장 쪽 연결이 끊겼다' : '방장과 연결이 끊겼다');
}

/** 파티원: 내 쪽 연결이 끊겨 사망으로 처리한다 (들고 간 것과 주운 것을 잃는다) */
function guestDropDead(): void {
  const g = guest;
  if (g === null || g.stage !== 'run') return;
  gWatch = { on: false, state: null, name: '' };
  watchFx = [];
  state.encounter = null;
  state.extract = null;
  state.hero.hp = 0;
  state.phase = 'dead';
  state.endReason = '연결 끊김';
  setGuestDown(0, 0);
  resetCombatUiState();
  finalizeRun();
  guest = null;
  toast('내 쪽 연결이 끊겨 사망으로 처리됐다 · 들고 간 것을 잃었다', 'err');
}

/** 파티원: 판이 취소됐다 (방장이 나감·방장 쪽 연결 끊김). 이미 끝난 판이면 결과는 그대로 */
function guestAbort(msg: string): void {
  if (guest === null) return;
  const g = guest;
  guest = null;
  gWatch = { on: false, state: null, name: '' };
  if (g.stage === 'over') {
    toast(msg, 'info');
    return;
  }
  profile = g.preRun;
  saveProfile(profile);
  goldSinks = g.preGoldSinks;
  saveGoldSinks(goldSinks);
  openLobby(profile.lastClass, 'home');
  toast(`${msg} · 들고 간 것은 그대로 돌려받았다`, 'err');
}

/** 판이 끝난 화면(또는 관전)에서 로비로. 방장은 파티원이 남아 있으면 경고창으로 확인한다 */
function leaveEndedRun(): void {
  if (performance.now() - endedAt < 1200 || isAsking()) return; // 쓰러지는 순간 누르던 키로 바로 나가지 않게
  const n = host !== null ? matesStillIn() : 0;
  if (n > 0) {
    void askConfirm({
      title: '나가면 미궁이 닫힌다',
      lines: [
        `파티원 ${n}명이 아직 던전에 있다.`,
        '지금 나가면 방장 기기가 판을 끝내서 파티원을 포함해 미궁이 닫힌다. 남은 파티원의 판은 취소되고, 들고 간 것은 그대로 돌려받는다.',
        '관전하면서 파티원이 끝낼 때까지 기다릴 수 있다.',
      ],
      ok: '나가기 (미궁 닫기)',
      cancel: '관전하며 기다리기',
      danger: true,
    }).then((ok) => {
      if (ok) leaveNow();
      else if (watchSlot === null) startWatch();
    });
    return;
  }
  leaveNow();
}

function leaveNow(): void {
  if (host !== null) endHostRun('방장이 던전을 나갔다');
  if (guest !== null) {
    link?.send(guest.leader, { t: 'leave' } satisfies GuestMsg);
    guest = null;
  }
  const wasDead = state.phase === 'dead';
  watchSlot = null;
  gWatch = { on: false, state: null, name: '' };
  watchFx = [];
  openLobby(state.hero.classId, wasDead ? 'home' : 'gear');
  syncLink();
}

// 창 포커스 이탈(확인창·알림·탭 전환 등) 시 포인터·키·전투/인벤토리 드래그 고착을 방지한다
window.addEventListener('blur', () => {
  aimHold = null;
  primaryId = null;
  pointer = null;
  pad = null;
  held.length = 0;
  newsUi.drag = null;
  inv.drag = null;
  swipe = null;
  parryDrag = null;
  pendulum = null;
  spellDraw = null;
  warriorCharge = null;
  if (meleeAttack !== null) meleeAttack.chargePointerId = null;
  if (meleeDefense !== null && meleeDefense.pointerId !== null) meleeDefenseUp(meleeDefense, meleeDefense.pointerId);
  if (rangedDodge !== null) rangedDodge.pointerId = null;
  slashEnd();
  pointerUp(true);
});

// 방장이 창을 닫으면 남은 파티원에게 알린다 (방장이 나간 것이므로 파티원은 들고 간 것을 돌려받는다)
window.addEventListener('pagehide', () => {
  if (host === null || link === null) return;
  if (host.stage === 'prep') {
    for (const u of [...host.waiting, ...host.joins.keys()]) link.send(u, { t: 'cancel', why: '방장이 창을 닫았다' } satisfies HostMsg);
    return;
  }
  for (const uid of host.slots.keys()) link.send(uid, { t: 'end', why: '방장이 창을 닫았다' } satisfies HostMsg);
});

// 판 도중에 창을 닫으려 하면 브라우저가 한 번 더 묻는다 (혼자: 사망과 같음 / 방장: 미궁이 닫힘 · 훈련장·결투장 제외)
window.addEventListener('beforeunload', (e) => {
  if (accountStale) return; // 이미 저장하지 않는 화면: 다시 불러오기를 막지 않는다
  const inRun = !isLobby() && !finalized && trainingCtx === null;
  if (inRun || (host !== null && matesStillIn() > 0)) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// 화면을 내려도(다른 탭) 방장 판은 계속 흐르게 (브라우저가 1초에 한 번쯤으로 늦춘다)
setInterval(() => {
  if (!document.hidden || host === null || host.stage !== 'run') return;
  const now = performance.now();
  lastFrame = now;
  hostFrame(now);
}, 250);

// 그림 미리 불러오기: 로비에 바로 보이는 것(배경·아이콘·초상화·테마 그림)을 먼저 받고,
// 던전에서만 쓰는 큰 그림(몬스터 약 1.9MB·타일)은 로비가 뜬 뒤 조금 늦게 받는다 (첫 화면과 온라인 기능 내려받기를 먼저 끝내도록).
// 던전에 들어가면 그 전에라도 바로 받는다(preloadDungeonAssets). 각 함수는 한 번만 실행된다.
function preloadDungeonAssets(): void {
  preloadFxSprites();
  preloadMonsterImages();
  preloadDungeonImages();
  preloadCastleImages();
  preloadInfernoImages();
  preloadPropImages();
}
preloadLobbyBg();
preloadUiIcons();
preloadPortraitImages();
preloadSkillIcons();
preloadPerkIcons();
preloadThemeBanners();
if (isFreshStart && !settings.onboardingDone && profile.runs === 0 && params.get('class') === null) preloadDungeonAssets();
else setTimeout(preloadDungeonAssets, 2500);
// 완전 최초 접속(저장본 없음 · 기존 설정 없음): 바로 훈련장 전투 튜토리얼로 시작해 완료 후 로비 고스트 가이드로 이어진다
if (isFreshStart && !settings.onboardingDone && profile.runs === 0 && params.get('class') === null) {
  showPatchOnLobby = false;
  startTraining(true);
} else if (!settings.onboardingDone) {
  settings.onboardingDone = true;
  saveSettings();
}
startOnline();
// 제목용 명조 글꼴을 미리 불러 둔다 (못 불러오면 기본 명조로)
void document.fonts?.load('700 16px "Gowun Batang"').catch(() => undefined);

requestAnimationFrame(frame);
// 시작 완료 표시: index.html의 시작 실패 안내는 이 뒤로 뜨지 않는다
(window as unknown as { __abyssStarted?: boolean }).__abyssStarted = true;
document.getElementById('bootfail')?.setAttribute('hidden', '');
