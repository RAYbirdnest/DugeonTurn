import { shovePath } from './sim/shove';
import { isRealBoss } from './sim/boss';
import { pushable } from './sim/terrain';
import { josa } from './sim/josa';
import { createDuelMatch, duelAuto, duelForfeit, duelIdle, duelOpenGuards, duelPick, duelReady, duelResolve, duelRivalDef, guardsReady, pickArena, type Duel, type Fighter } from './sim/duel';
import { mindGuard, mindPick, newMind, type Mind } from './sim/duelAi';
import { DUELISTS, duelistFighter, evenFighter } from './duelists';
import { drawDuelEnd, drawDuelHud, duelRects, type DuelHud } from './render/duelUi';
import type { DuelGear } from './net/sync';
import { isRoomKind } from './sim/rooms';
import { TRAITS } from './sim/squads';
import { type BoonId, BOONS } from './sim/goals';
import { assetUrl } from './render/assetUrl';
import { MONSTERS } from './sim/data';
import { afterLesson, beforeLesson, isDrill, LESSONS, lessonSkills, lessonOf, type LessonId, type LessonRun, newLesson, setLesson } from './sim/lessons';
import { costNow, costText, hasMomentum, isQuick, momentumOf } from './sim/momentum';
import { momentumHelp } from './render/momentumUi';
import { hitPacts, pactArtUrl, pactStep } from './render/pactUi';
import { PACT_FULL, PACT_KINDS, pactCount, PACTS } from './sim/pacts';
import { showPacts } from './ui/pactBook';
import { beginRecords, lessonsDone, liveRecords, noteLesson, claimFeats, emptyRecords, featReady, noteDuel, titleText, noteItems, noteRecords, settleRecords, titleOf, wearTitle, type Records } from './codex';
import { drawCodex, hitCodex, openCodex, showFeat, turnCodex } from './render/codexUi';
import { createFaceUi, drawFaces, hitFaces, type FaceInfo } from './render/faceUi';
import { addFaceView, cleanFace, faceOfFeat, FACES, openFaces, ownsFace } from './faces';
import { portraitImageUrl } from './render/portraitImages';
import type { Account, Listing, OnlineApi, Trade } from './online/online';
import type { ChatChannel, NetLink, Notice, ServerStatus, SocialState } from './online/socialTypes';
import { createNewsUi, drawMaintenance, drawNews, hitMaintenance, hitNews, type NewsInfo, type NewsTab, type NewsUi } from './render/news';
import type { PatchNote } from './patchNotes';
import { drawCrash, frameFailed, frameOk, installCrashGuard, isCrashStuck, resetContext } from './crashGuard';
import { applyView, diffView, newCache, type GuestMsg, type HostMsg, type SlotExtra, type ViewCache, type ViewDelta } from './net/sync';
import { cleanGuestCmd } from './net/guestCmd';
import { BOOK_BASE, bookOf, bookRarity, bookTitle, DECIPHER_FEE, EXCHANGE_COUNT, EXCHANGE_FEE, isBookBase, MERGE_FEE, pickBookOfKind, pickBookOfRarity, SEALED_BOOK, type BookRarity } from './sim/books';
import { advGrade, DISPATCH_DEATH, DISPATCH_MS, DISPATCH_NIGHTMARE_FEE, dispatchResult } from './dispatch';
import { drawCompanions, hitCompanions, type CompanionHit, type CompanionId, type CompanionsInfo } from './render/companions';
import { accepts, addMember, dropMember, everyoneActed, giveUpMember, guardsDone, initParty, isActive, isDone, isTurnCmd, loadSlot, mateViews, openGuards, PARTY_SIZE, partyCmd, partyEndTurn, partyIdle, saveSlot, tense } from './sim/party';
import { listingExpired } from './online/config';
import { adventurerAt, adventurersOf, charXp, withAdventurer, adsToday, canClaimSupply, classLevel, classPerks, classSkillsOf, classXp, cleanItemList, cleanLoadout, cleanNickname, emptyProfile, hasSavedProfile, NIGHTMARE_FEE, loadProfile, lobbySnapshot, onEnd, onEnter, onResume, kitOf, refundRun, runXpGain, saveProfile, setProfileSaveHook, setSaveFailHook, withAdUse, withPerks, withSkills, withSupplyReady, XP_BOOST_MAX, XP_BOOST_PCT, type Profile } from './profile';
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
import { applyBlessingToCamp, BLESSINGS, canRerollItem, commitRunGoldSinks, consumeCrateStock, CRATES, emptyGoldSinks, FORTUNE_XP_BONUS_PCT, goldWorkshopSummary, hasPendingInRunGoldSinks, INSURANCE_RECOVERY_PCT, insuranceCostOf, isInsurableSlot, isSlotInsured, itemFingerprint, loadGoldSinks, nextRerollCost, refreshInsuredAfterReroll, REROLL_MAX, rerollCountOf, rollCrateItem, saveGoldSinks, settleRunGoldSinks, undoRunGoldSinks, type BlessingId, type CrateTier, type GoldSinksState } from './goldSinks';
import { buildRevealStages, createWorkshopUi, drawCrateRevealOverlay, isRevealDone, merchantServiceOf, type RerollEntry, type WorkshopHit, type WorkshopInfo } from './render/goldSinksUi';
import { cleanCamp, TRAIN_INFO, TRAIN_KEYS, trainCurrentText, trainLevel } from './sim/camp';
import { canCraftForgeRecipe, ENHANCE_MAX, enhanceEffectText, enhanceLevelOf, enhanceStepCost, FORGE_CRAFT_RECIPES, forgeCategoryOfSlot, forgeCraftOfBase, INFUSIONS, type InfusionId } from './sim/forge';
import { canCraftVoidPouch, hasSealedItem, settleVoidPouchesOnEnd, VOID_POUCH_IDS, voidPouchOf, type VoidPouchId } from './sim/voidPouch';
import { canAfford, drawHideout, hitHideout, type ForgeUiState, type HideoutInfo, type HideoutTab } from './render/hideout';
// [ADMIN_HOOK] 운영자 전용 슈퍼계정 모듈 (제거 시 src/admin.ts · src/render/adminUi.ts 삭제 후 ADMIN_HOOK 블록만 제거)
import { adminEnhanceWornMax, adminFillGoldPouch, adminForceGroggy, adminSetEnemyHp1, adminRefillCratesAndBlessing, adminResetHeroCombat, adminRestockMerchants, adminRevealEntireMap, adminTeleportToBoss, adminWithAllClassesMax, adminWithClassLevel, adminWithHideoutLevel, adminWithMerchantsMax, adminWithTrainMax, applyAdminGodMode, applyAdminOneHitPrep, buildAdminAllArtifacts, buildAdminAllBossCraft, buildAdminAllJewelSets, buildAdminClassKit, buildAdminConsumables, buildAdminMaterials, createAdminUi, emptyAdminFlags, isAdminAccount, type AdminActionId } from './admin';
import { drawAdminButton, drawAdminModal, hitAdminButton, hitAdminModal, type AdminUiContext } from './render/adminUi';
import { STAT_KEYS, STAT_NAMES, type StatKey, type Stats } from './sim/stats';
import { ADV_FAMILY_CHOICES, advStarterKit, cleanAdvHero, advHeroOf, advLevel, advPointsLeft, advPointsUsed, advStatRoom, allocate, cleanAdvName, isSpell, newAdventurer, readBook, zeroStats, type AdventurerSave } from './adventurer';
import { AD_DAILY_LIMIT, adProviderName, isAdOpen, showRewarded, todayKey } from './ads';
import { CLASS_PERKS, levelOf, perkDef, perkSlots, validPerks } from './sim/perks';
import { drawSitePrompt, hitSitePrompt, openSite } from './render/sitePrompt';
import { siteOptions } from './sim/sites';
import { difficultyNote, diffName, heldOf, merchCompanionArea, type AdvTabInfo } from './render/lobby';
import { drawLoadoutTip, type LoadoutTip, TIP_MS } from './render/loadoutTip';
import { drawMastery, masteryDown, type MasteryHit, masteryMove, masterySel, masteryUp, type MasteryView, masteryWheel, openMastery } from './render/masteryUi';
import { invest, mastKey, MASTERY_KEYS, masteryPoints, type MasterySave, masteryUsed, nodeOf, rankOf, reachable, toggleKey, WAY_INFO, type WayId, WAYS } from './sim/mastery';
import { drawStatAlloc, hitStatAlloc, type StatAllocView } from './render/statAlloc';
import { chatInputText, clearChatInput, focusChatInput, isTyping, placeChatInput } from './ui/chatInput';
import { createSocialUi, drawSocialTab, hitSocial, socialBadges, type SocialInfo, type SocialUi } from './render/social';
import { beginUiFrame, button, drawBackdrop, drawNotice, drawToasts, dropTips, endUiFrame, fadeIn, feedback, haptic, pointerDown, pointerUp, setPointer, T as TH, tapNotice, tipToast, toast, txt, type ToastKind } from './render/theme';
import { activeTrade, createTradeUi, drawTradeTab, hitTrade, type OnlineStatus, type TradeInfo, type TradeUi } from './render/trade';
import { askChoice, askConfirm, askText, isAsking, showNotice } from './ui/prompt';
import { drawEndBar, drawWatchBar, hitEndBar, hitWatchBar } from './render/spectate';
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
import { dpadDir, exploreLayout, FONT_SCALES, fullscreenButton, inRect, MAP_ZOOMS, UI, VIEW_LIGHTS, VIEW_WIDTHS, type Rect } from './render/layout';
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
  type OptionsHit,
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
import { drawDungeonMenu, drawMenuButton, hitDungeonMenu, menuButton } from './render/dungeonMenu';
import { drawQuestPopup, drawQuestTracker, hitQuestPopup, hitQuestTracker, type QuestRow } from './render/quests';
import { DIR_VEC } from './sim/shapes';
import { drawFullscreenButton, drawMap, mapTileAt, mapView, type MapLook } from './render/overlays';
import { chatInputRect } from './render/social';
import { setSfxVolume, sfx, VOLUMES, wakeSfx } from './render/sfx';
import { TILE_CRACK } from './sim/constants';
import { frontTarget } from './sim/devices';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_OIL, G_PILLAR, G_PIT, G_SPIKE, G_STAIRS, groundAt } from './sim/ground';
import { DEEP_MAX, DEEP_RULES, deepDone, deepFee, deepGainText, deepKey, deepOpen, deepPrize } from './sim/deep';
import { CONTRACT_IDS, CONTRACTS, contractGold, contractPay, MUTATOR_IDS, MUTATORS, newRun, type ContractId, type MutatorId } from './sim/run';
import { hasLineOfSight, isVisible } from './sim/vision';
import { cancelPattern, drawPattern, type GuardForm, type PatDir, patternActive, patternDown, patternKind, patternInput, patternMove, patternPress, patternRelease, patternUp, startFinish, startGuard, tickPattern } from './render/fpsPattern';
import { armOf } from './render/impact';
import { finishTarget, fpsBanner, fpsBusy, fpsFinishBeat, fpsGuardBeat, fpsMonsterAt, fpsChestReady, fpsOpenChest, fpsStopChest, fpsCueAt, fpsTileAt, radarRect, setAimView, setForecast, setFpsSoft, setFpsView, relDir , armsNames, warmArms } from './render/fps';
import { preloadShare, startPreload } from './render/preload';
import { dropRun, freeRun, holdRun, keepKit, keepRun, readRun, spoilRun, type RunMeta, type SavedRun } from './runSave';
import { type Aim, aimBasic, aimSkill } from './sim/shapes';
import { own as freshTurnView, hitMonsterInfo, selectedMonster, selectMonster, setTravelPath, drawLesson, drawTurnTraining, hitLesson, hitTurnButton, hitTurnTraining, newTurnTraining, noteTurn, TURN_TUT, TUT_MOVES, type TurnTraining } from './render/turnMap';
import { inDanger, turnSkillId } from './sim/turn';
import { drawFxSprites, preloadFxSprites, spawnFx } from './render/fxSprites';
import { createTrainingStats, drawLobbyTutorial, hitLobbyTutorial, lobbyGuideBottom, lobbyGuideStep, LOBBY_TUTORIAL_STEPS, type LobbyTutorialState, type TrainingStats } from './render/tutorial';
import { preloadMonsterImages } from './render/monsterImages';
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
import { movesOf } from './sim/moves';
import { currentWeapon, giveUpRun } from './sim/combat';
import { drawExplore, heroHudRight, questTrackerTop, setGuestDown } from './render/render';
import { drawRunEnd, endToastTop, hitEndLogin, hitEndPacts, runEndDone, type RunXpView, skipRunEnd } from './render/runEnd';
import { MAX_LEVEL, TICK_MS } from './sim/constants';
import { CLASSES, CLASS_IDS, PLAYABLE_CLASSES, SKILL_SLOTS, SKILLS, skillCoef, THEME_LABEL, type ClassId, type Difficulty, type DungeonTheme, type ItemId, CLASS_SKILLS, classSkillLevel, SCROLLBOOK_SLOTS, type SkillId, ADV_BASIC_SKILLS, advStyleSkills, ADV_SKILL_SLOTS, ADV_STAT_MAX, advPoints, FAMILY_NAME, skillFamily, WEAPON_FAMILY, isWeaponId } from './sim/data';
import { accessibleContainer, bagCapacity, bagDims, entryDims, EQUIP_SLOTS, pushStacked, rangerMissingBow, recomputeHero, SORT_LABEL, sortActive, sortFromString, sortItems, sortStatLabel, sortToString, stashHasRoom, usedCells, type SortSpec } from './sim/inventory';
import { cloneItem, COMMON_MATERIAL_IDS, isConsumable, ITEM_BASES, itemBase, itemName, itemTitle, itemValue, makeItem, MATERIAL_IDS, RARITIES, RARITY_LABEL, rerollItemOptions, rollItemOf, stackCount } from './sim/items';
import { canCraftRecipe, JEWEL_RECIPES, JEWEL_SETS } from './sim/sets';
import { applyLobbyCmd, cleanClassSkills, createGame, createTraining, enterDungeon, grantStarterSupplies, interactTarget, setCamp, setClassSkills, setPerks, step } from './sim/sim';
import type { TurnWind, TurnAction, SkillSlot, AdvHero, CampBonus, Rarity, Cmd, Dir, EquipSlot, GameEvent, GameState, InputLogEntry, Item, RunInfo } from './sim/types';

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

// ?seed=123 같은 던전 · ?class=warrior|ranger 직업 지정 · ?fast=1 페이즈 시간 1/4
// ?ui=mobile|pc 화면 모드 강제 (기본은 기기에 맞춰 자동)
const params = new URLSearchParams(window.location.search);
const fixedSeed = Number(params.get('seed')) || 0;
const timeScalePct = params.get('fast') === '1' ? 25 : 100;
const forcedUi = params.get('ui');

// ---- 설정 (진동 · 창고 정렬 · 귓속말 읽음 · 차단) ------------------------------
const SETTINGS_KEY = 'dungeonturn.settings';

interface Settings {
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
  /** 마지막으로 고른 깊은 악몽의 단계 (v10.1) */
  deep: number;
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
  const out: Settings = { vibrate: true, soft: false, tips: [], sound: 0.7, stashSort: '', dmSeen: 0, blocked: [], seenVersion: '', seenNoticeAt: 0, homeChat: 'all', deep: 0, difficulty: 'normal', dungeonTheme: 'dungeon', seenChecks: [], seenClassTutorials: [], fontScale: 1, mapZoom: 1.5, view: 0.9, light: 1, follow: true, onboardingDone: false };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw !== null) {
      const v = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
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
      if (typeof v.deep === 'number' && Number.isInteger(v.deep)) out.deep = Math.max(0, Math.min(DEEP_MAX, v.deep));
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
/** 전투 연출 (피해 숫자·번쩍임·기술 이름) */
/** 얼굴 표정용: 마지막으로 체력이 줄었을/늘었을 때 */
let hurtAt = -99999;
let healAt = -99999;
let lastHp = -1;
let mapOpen = false;
let invOpen = false;
/** 던전 안 메뉴 (옵션 · 로비로 나가기) */
let menuOpen = false;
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
/** 전투 마우스 휠 거리 조절 쓰로틀(ms) */
let lastWheelMoveAt = 0;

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
  /** 수련 (v9.6) */
  lesson?: LessonRun;
}
let trainingCtx: TrainingCtx | null = null;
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
  menuOpen = false;
  lobbyTab = tab;
  inputLog = [];
  pending.length = 0;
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
    toast(`스크롤북 ${next.length}번에 등록: ${sk.name} · ${costText(id)}`, 'ok');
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
  if (it.infusion === infId) return void toast(`이미 「${def.name}」이(가) 적용돼 있다`, 'info');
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
    ok: lv === 0 ? '짓기' : '업그레이드',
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
function currentAdv(of: GameState = state): AdventurerSave | null {
  const a = of.hero.adv;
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
  return Math.max(100, Math.min(MAX_LEVEL, advLevel(a)) * 100);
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
      toast(`모험가 「${name}」이(가) 합류했다${lobbyTutorial === null ? ' · 홈에서 기본 보급(회복 물약)을 받을 수 있다' : ''}`, 'ok');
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
  if (profile.openRun?.who === `adv:${a.id}`) {
    toast('끝나지 않은 던전에 나가 있는 모험가는 내보낼 수 없다', 'err');
    return;
  }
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

// ---- 마스터리 그물망 창 (v10.0) ---------------------------------------------------

let masteryOpen = false;
/** 창을 열 때의 모습 (무르기는 여기까지 되돌린다) */
let masteryWas: MasterySave | undefined;
const MASTERY_RESET_GOLD = 50;

const heldWay = (): WayId => WAYS.find((w) => WAY_INFO[w].family === state.hero.classId) ?? 'sw';
const masteryLeft = (a: AdventurerSave | null): number => (a === null ? 0 : Math.max(0, masteryPoints(advLevel(a)) - masteryUsed(a.mastery)));
function openMasteryWindow(): void {
  const a = currentAdv();
  if (a === null) return;
  masteryOpen = true;
  masteryWas = a.mastery;
  openMastery(heldWay());
  haptic('tap');
}
function masteryView(): MasteryView | null {
  const a = currentAdv();
  if (a === null) return null;
  const level = advLevel(a);
  return {
    name: a.name, level, points: masteryPoints(level), save: a.mastery, mods: state.hero.mast, held: heldWay(),
    changed: JSON.stringify(a.mastery) !== JSON.stringify(masteryWas), resetCost: (a.masteryResets ?? 0) === 0 ? 0 : masteryUsed(a.mastery) * MASTERY_RESET_GOLD, gold: profile.gold,
  };
}
/** 바꾼 것을 저장한다. 「덧댄 가방」을 끄려면 늘어난 줄이 비어 있어야 한다 */
function putMastery(a: AdventurerSave, next: MasterySave | undefined): boolean {
  const extra = mastKey(state.hero, 'ltBag') && next?.k.includes('ltBag') !== true;
  if (extra) {
    const rows = bagDims(state)[1] - 1;
    if (state.bag.some((e) => e.y + entryDims(e)[1] > rows)) {
      toast('「덧댄 가방」을 끄려면 가방 맨 아랫줄을 먼저 비우세요', 'err');
      haptic('err');
      return false;
    }
  }
  const out = { ...a, mastery: next };
  if (next === undefined) delete out.mastery;
  updateAdv(out);
  return true;
}
function masteryInvest(id: string, n: number): void {
  const a = currentAdv();
  if (a === null) return;
  const next = invest(a.mastery, id, n, masteryPoints(advLevel(a)));
  if (next === null) {
    haptic('err');
    const node = nodeOf(id);
    if (node !== undefined && rankOf(a.mastery, id) < node.max) toast(!reachable(a.mastery, id) ? '이어진 칸을 먼저 찍어야 한다' : `점수가 모자란다 (${node.cost}점 필요)`, 'info');
    return;
  }
  if (putMastery(a, next)) haptic('ok');
}
function masteryReset(a: AdventurerSave): void {
  const used = masteryUsed(a.mastery);
  if (used === 0) return;
  const cost = masteryView()?.resetCost ?? 0;
  void askConfirm({
    title: '마스터리를 모두 되돌릴까요?',
    lines: [`쓴 점수 ${used}점을 모두 돌려받는다.`, cost > 0 ? `비용 ${cost}골드 (1점에 ${MASTERY_RESET_GOLD}골드)` : '처음 한 번은 무료다. 다음부터는 1점에 50골드가 든다.'],
    ok: cost > 0 ? `${cost}골드 내기` : '되돌리기',
    cancel: '그만두기',
  }).then((ok) => {
    const cur = currentAdv();
    if (!ok || !isLobby() || cur === null || cur.id !== a.id) return;
    if (cost > 0 && profile.gold < cost) return void toast(`골드가 모자란다 (${cost}골드 필요)`, 'err');
    if (!putMastery({ ...cur, masteryResets: (cur.masteryResets ?? 0) + 1 }, undefined)) return;
    if (cost > 0) spendGold(cost);
    masteryWas = undefined;
    haptic('ok');
    toast(`점수 ${used}점을 돌려받았다`, 'ok');
  });
}
function onMasteryHit(hit: MasteryHit): void {
  const a = currentAdv();
  if (a === null) return void (masteryOpen = false);
  const node = nodeOf(masterySel());
  switch (hit.kind) {
    case 'close':
      masteryOpen = false;
      return;
    case 'one':
      if (node !== undefined) masteryInvest(node.id, 1);
      return;
    case 'all':
      if (node !== undefined && node.key === undefined) masteryInvest(node.id, node.max);
      return;
    case 'again':
      // 이미 고른 칸을 다시 눌렀다: 작은 칸은 1점, 핵심 칸은 켜고 끄기
      if (node?.key !== undefined && rankOf(a.mastery, node.id) > 0) return onMasteryHit({ kind: 'key' });
      if (node !== undefined && node.key === undefined) masteryInvest(node.id, 1);
      return;
    case 'key': {
      if (node?.key === undefined || a.mastery === undefined) return;
      const next = toggleKey(a.mastery, node.key);
      if (next === null) return void toast(`핵심 칸은 ${MASTERY_KEYS}개까지 켤 수 있다 · 다른 것을 먼저 끄세요`, 'info');
      if (putMastery(a, next)) haptic('ok');
      return;
    }
    case 'undo':
      if (putMastery(a, masteryWas)) haptic('tap');
      return;
    case 'reset':
      masteryReset(a);
      return;
    default:
  }
}
canvas.addEventListener('pointermove', (e) => {
  if (masteryOpen && isLobby()) masteryMove(cssW, cssH, e.offsetX, e.offsetY);
});
canvas.addEventListener('pointerup', (e) => {
  if (masteryOpen && isLobby() && !isAsking()) onMasteryHit(masteryUp(cssW, cssH, e.offsetX, e.offsetY));
});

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
    held: save !== null ? heldOf([save.loadout.main, save.loadout.sub]) : [],
    webLeft: masteryLeft(save),
  };
}

/** 나이트메어 입장비 확인창: 길잡이가 200골드를 요구한다 */
function confirmNightmareFee(party: boolean, deep = myDeep()): Promise<boolean> {
  const fee = deepFee(NIGHTMARE_FEE, deep);
  if (profile.gold < fee) {
    toast(`나이트메어 던전은 길잡이가 있어야 들어갈 수 있다 · 길잡이 비용 ${fee}골드가 모자란다 (지금 ${profile.gold}골드)`, 'err');
    haptic('err');
    return Promise.resolve(false);
  }
  return askConfirm({
    title: deep > 0 ? `깊은 악몽 ${deep}단계 · 길잡이 고용` : '나이트메어 던전 · 길잡이 고용',
    lines: [
      ...(deep > 0 ? [`걸린 규칙: ${DEEP_RULES.slice(0, deep).map((q) => q.name).join(' · ')}`, deepGainText(deep)] : []),
      '나이트메어 던전으로 가는 길은 험하고 뒤틀려 있어, 길을 아는 길잡이 없이는 들어갈 수 없다.',
      `길잡이가 ${fee}골드를 요구한다. 입장하면 바로 빠져나간다 (지금 ${profile.gold}골드 → ${profile.gold - fee}골드).`,
      ...(party ? ['파티원도 각자 길잡이 비용을 낸다. 골드가 모자란 파티원은 함께 들어가지 못한다.'] : []),
    ],
    ok: `${fee}골드 내고 입장`,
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

/** 처음 두 판 (v9.7): 적이 모두 깨어나거나 화약이 널린 던전은 새로 시작한 사람의 사망이 두 배가 넘었다 */
const GENTLE_RUNS = 2;
const GENTLE_MUTATORS: readonly MutatorId[] = ['none', 'thin'];
function gentleRun(): boolean {
  return profile.runs < GENTLE_RUNS && settings.difficulty === 'normal';
}

function dealRun(): { mutator: MutatorId; offers: ContractId[] } {
  if (dealt !== null) return dealt;
  if (gentleRun()) {
    dealt = { mutator: GENTLE_MUTATORS[Math.floor(Math.random() * GENTLE_MUTATORS.length)], offers: ['swift', 'hoard'] };
    return dealt;
  }
  const pool = [...CONTRACT_IDS];
  const offers: ContractId[] = [];
  while (offers.length < 3) offers.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  dealt = { mutator: MUTATOR_IDS[Math.floor(Math.random() * MUTATOR_IDS.length)], offers };
  return dealt;
}

/** 임무를 고르고 출정한다 */
function pickContract(go: (deal: RunInfo) => void, deep = 0): void {
  const d = dealRun();
  const m = MUTATORS[d.mutator];
  const nm = settings.difficulty === 'nightmare';
  void askChoice({
    title: `이번 던전: ${m.name}`,
    lines: [`${m.desc}${m.good !== '' ? ` · ${m.good}` : ''}`, '임무를 하나 고르세요. 목표를 채우고 탈출하면 보상을 받습니다.', ...(gentleRun() ? ['처음 두 번은 순한 던전과 쉬운 임무만 나옵니다.'] : [])],
    choices: [...d.offers.map((id) => ({ label: `${CONTRACTS[id].name} · ${contractPay(id, nm, deep)}G`, sub: CONTRACTS[id].desc })), { label: '임무 없이 출정', sub: '보상도 부담도 없다' }],
    cancel: '그만두기',
  }).then((pick) => {
    if (pick === null) return;
    dealt = null;
    const easy = gentleRun();
    go({ ...newRun(d.mutator, d.offers[pick] ?? null), ...(easy ? { ease: true as const } : {}) });
  });
}

// ---- 이어하기 (v9.4, runSave.ts) -------------------------------------------------
// 혼자 하는 판은 한 턴마다 기기에 적어 둔다. 창이 닫혔다 켜지면 로비에서 묻고 그 턴부터 잇는다.
// 프로필의 openRun 번호와 같은 판만 잇는다: 끝난 판, 다른 기기에서 포기한 판은 저절로 쓸모없어진다.

/** 계정 기록을 기다리는 시간 (인터넷이 느려도 이만큼 지나면 이 기기 기록으로 묻는다) */
const RESUME_WAIT_MS = 8000;
/** 지금 하는 혼자 판 (로비 · 파티 · 훈련장 · 결투장이면 null) */
let runMeta: RunMeta | null = null;
/** 이 창이 저장 자리를 잡았다 (다른 창이 판을 하고 있으면 적지 않는다) */
let runHeld = false;
/** 마지막 턴이 기기에 적혔다 */
let runKept = false;
let runSpoiled = false;
let savedRun: SavedRun | null = readRun(VERSION);
/** 로비에 있는데 아직 정하지 않은 판이 있다 */
const runPending = (): boolean => savedRun !== null || (profile.openRun ?? null) !== null;
/** 묻는 중이거나, 나중에 정하기로 했다 (출정을 누르면 다시 묻는다) */
let resumeLater = false;
/** 계정 기록이 이 화면에 들어왔다 */
let serverSeen = false;

/** 판에 번호를 붙이고 저장을 시작한다 (프로필 저장 바로 앞에서 부른다) */
function beginKeep(): void {
  const id = `${Date.now().toString(36)}-${Math.floor(Math.random() * 2 ** 32).toString(36)}`;
  profile = { ...profile, openRun: { id, at: Date.now(), who: insureKey() } };
  const m: RunMeta = { id, uid: account?.uid ?? null };
  runMeta = m;
  runKept = false;
  runSpoiled = false;
  const kit = kitOf(state);
  void holdRun().then((ok) => {
    runHeld = ok;
    if (!ok || runMeta !== m) return;
    dropRun();
    keepKit(m, kit);
    keepNow();
  });
}

/** 지금 턴을 적는다 (끝난 판은 finalizeRun이 지운다) */
function keepNow(): void {
  if (runMeta === null || !runHeld || finalized || state.phase !== 'explore' || trainingCtx !== null) return;
  // 판 도중에 로그인됐으면 그 계정의 판이 된다
  if (account !== null) runMeta = { ...runMeta, uid: account.uid };
  runKept = keepRun(runMeta, state, VERSION, liveRecords());
}

/** 판이 끝났다: 저장을 지우고 자리를 내준다 */
function endKeep(): void {
  if (runMeta === null) return;
  runMeta = null;
  runKept = false;
  if (runHeld) dropRun();
  runHeld = false;
  freeRun();
  void api?.flush();
}

/** 로그인하고 하던 판은 계정 기록이 들어온 다음에 정한다 (다른 기기에서 포기했을 수 있다) */
function resumeReady(now: number): boolean {
  if (savedRun !== null && savedRun.uid === null) return true;
  return onlineStatus === 'signedOut' || onlineStatus === 'offline' || serverSeen || now > RESUME_WAIT_MS;
}

/** 남아 있는 판을 정해야 새로 들어갈 수 있다 */
function runLeft(): boolean {
  if (!runPending()) return false;
  resumeLater = false;
  if (!resumeReady(performance.now())) toast('하던 던전이 남아 있는지 확인하는 중이다', 'info');
  return true;
}

/** 남아 있던 저장을 치운다. 쓰러진 것으로 치지 않으므로 보험은 쓰지 않고 축복은 되돌린다 */
function forgetRun(text: string, kind: ToastKind): void {
  if (hasPendingInRunGoldSinks(goldSinks)) {
    goldSinks = undoRunGoldSinks(goldSinks);
    saveGoldSinks(goldSinks);
  }
  dropRun();
  freeRun();
  savedRun = null;
  toast(text, kind);
}

/** 로비에서 프레임마다: 남아 있는 판을 어떻게 할지 묻는다 */
function stepResume(now: number): void {
  if (resumeLater || isAsking() || trainingCtx !== null || maintenanceOn() || accountStale) return;
  const s = savedRun;
  const uid = account?.uid ?? null;
  if (!resumeReady(now)) return;
  const open = profile.openRun ?? null;
  if (s !== null && s.uid !== null && uid === null && onlineStatus === 'signedOut') return askResumeLogin();
  if (s !== null && s.uid !== null && uid !== null && s.uid !== uid) {
    // 다른 계정이 하던 판: 그대로 두고, 새로 들어가려 할 때만 알린다
    if (open !== null) return askElsewhere();
    return askOtherAccount();
  }
  if (s !== null && s.id !== open?.id) {
    forgetRun('기록이 바뀌어 하던 던전을 이을 수 없다', 'info');
    return;
  }
  if (s !== null) return void askResume(s);
  if (uid !== null) return askElsewhere();
  // 로그인하지 않았는데 저장이 없다: 기기에 적지 못한 판이다
  profile = { ...profile, openRun: null };
  saveProfile(profile);
  toast('지난 던전은 기기에 저장되지 않아 잇지 못했다', 'err');
}

/** 이 기기에 남은 내 판 */
async function askResume(seen: SavedRun): Promise<void> {
  resumeLater = true;
  if (!(await holdRun())) {
    void showNotice('다른 창에서 던전을 하고 있다', ['같은 기기의 다른 창이나 탭에서 이 던전을 하는 중이다.', '그 창에서 이어서 하거나, 그 창을 닫고 여기서 「던전 입장」을 누르면 이어서 할 수 있다.']);
    return;
  }
  // 자리를 잡은 다음 다시 읽는다 (다른 창이 그사이 더 진행했을 수 있다)
  const s = readRun(VERSION);
  savedRun = s;
  if (s === null || s.id !== seen.id) {
    freeRun();
    if (s === null && account === null) {
      // 다른 창에서 그 판을 끝냈다: 이 창의 기록은 옛것이다
      void showNotice('다른 창에서 던전을 끝냈다', ['이 창에는 그 결과가 들어 있지 않다. 다시 불러오면 최신 기록이 보인다.'], '다시 불러오기').then(() => window.location.reload());
    } else resumeLater = false;
    return;
  }
  const st = s.state;
  const lost = st?.hero.adv !== undefined && profile.openRun?.who !== `adv:${adventurerAt(profile, st.hero.adv.slot)?.id ?? ''}`;
  if (st === null || lost) {
    profile = refundRun(profile, s.kit);
    saveProfile(profile);
    openLobby(state.hero.classId, lobbyTab);
    forgetRun(`하던 던전을 이을 수 없게 되어 들고 간 물건 ${s.kit.length}개를 창고로 돌려받았다`, 'gold');
    void api?.flush();
    return;
  }
  const where = `${THEME_LABEL[st.dungeonTheme ?? 'dungeon']} ${st.floor ?? 1}층 · ${st.turn?.n ?? 0}턴`;
  const body = [`체력 ${Math.max(0, Math.ceil(st.hero.hp))}/${st.hero.maxHp}`, ...((st.hero.pacts?.length ?? 0) > 0 ? [`맹약 ${st.hero.pacts?.length}개`] : [])].join(' · ');
  for (;;) {
    const pick = await askChoice({
      title: '하던 던전이 있습니다',
      lines: [`${st.hero.adv?.name ?? CLASSES[st.hero.classId].name} · ${where} · ${body}`],
      choices: [{ label: '이어서 하기', sub: '창이 닫힌 그 턴부터 그대로 이어진다' }],
      cancel: '포기하기',
    });
    if (!isLobby() || savedRun !== s) return;
    // 묻는 사이 계정 기록이 바뀌었으면 처음부터 다시 본다
    if (profile.openRun?.id !== s.id) break;
    if (pick === 0) return resumeRun(s, st);
    const sure = await askConfirm({
      title: '하던 던전을 포기할까요?',
      lines: ['쓰러진 것과 똑같이 처리된다. 들고 간 장비와 가방 속 물건, 금화를 잃는다.', '장비 보험, 귀환의 부적, 공허 주머니는 쓰러졌을 때와 똑같이 쓰인다.'],
      ok: '포기하기',
      cancel: '돌아가기',
      danger: true,
    });
    if (!isLobby() || savedRun !== s) return;
    if (profile.openRun?.id !== s.id) break;
    if (!sure) continue;
    resumeRun(s, st, true);
    giveUpRun(state);
    finalizeRun();
    return;
  }
  freeRun();
  resumeLater = false;
}

/** 저장해 둔 턴으로 돌아간다 */
function resumeRun(s: SavedRun, st: GameState, quiet = false): void {
  preloadDungeonAssets();
  if (lobbyTutorial !== null) closeLobbyTutorial(true);
  saveLobby();
  newsUi.open = false;
  questPopupOpen = false;
  closeGoldWorkshop();
  sortieModal = { open: false, soloOverride: false };
  placeChatInput(null, '', sendChat);
  (document.activeElement as HTMLElement | null)?.blur();
  inputLog = [];
  pending.length = 0;
  held.length = 0;
  pointer = null;
  pad = null;
  primaryId = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  menuOpen = false;
  inv = createInvUi();
  inv.sort = sortFromString(settings.stashSort);
  for (const e of st.bag) inv.revealed.add(e.item.id);
  state = st;
  seed = st.seed;
  finalized = false;
  runXp = null;
  // 그사이 게임이 바뀌었으면 장비와 퍽의 값을 새 규칙으로 다시 센다
  if (s.version !== VERSION) recomputeHero(state);
  profile = onResume(profile, state);
  runMeta = { id: s.id, uid: account?.uid ?? s.uid };
  runHeld = true;
  runKept = true;
  runSpoiled = false;
  savedRun = null;
  resumeLater = false;
  beginRecords(myRecords(), s.live);
  saveProfile(profile);
  keepNow();
  tellFace();
  if (!quiet) toast('하던 던전을 이어서 한다', 'ok');
}

/** 로그인하고 하던 판인데 지금은 로그인하지 않았다 */
function askResumeLogin(): void {
  resumeLater = true;
  void askChoice({
    title: '하던 던전이 있습니다',
    lines: ['Google 계정으로 하던 던전이다. 로그인하면 그 턴부터 이어서 할 수 있다.'],
    choices: [{ label: '로그인하고 이어서 하기' }],
    cancel: '나중에',
  }).then((pick) => {
    if (pick === 0 && account === null) void runOnline((a) => a.signIn());
  });
}

/** 이 기기에 남은 판이 다른 계정의 것이다: 새로 들어가면 자리를 덮어쓴다 */
function askOtherAccount(): void {
  resumeLater = true;
  void askConfirm({
    title: '다른 계정이 하던 던전이 이 기기에 남아 있다',
    lines: ['한 기기에는 한 판만 남는다. 이 계정으로 새로 들어가면 그 판은 더 이상 이어서 할 수 없다.'],
    ok: '지우고 새로 하기',
    cancel: '그대로 두기',
    danger: true,
  }).then((ok) => {
    if (!ok || !isLobby()) return;
    forgetRun('다른 계정이 하던 던전을 지웠다', 'info');
    resumeLater = false;
  });
}

/** 계정에는 하던 판이 적혀 있는데 이 기기에는 없다 */
function askElsewhere(): void {
  resumeLater = true;
  const id = profile.openRun?.id;
  void askChoice({
    title: '끝나지 않은 던전이 있습니다',
    lines: ['이 기기에는 그 판이 남아 있지 않다. 다른 기기에서 하던 판이면 그 기기에서 이어서 할 수 있다.', '그대로 두면 이 기기에서는 던전에 들어갈 수 없다.'],
    choices: [{ label: '그 던전을 포기하기', sub: '들고 간 장비와 가방을 모두 잃고, 여기서 새로 들어갈 수 있다' }],
    cancel: '그대로 두기',
  }).then((pick) => {
    if (pick !== 0) return undefined;
    return askConfirm({
      title: '그 던전을 포기할까요?',
      lines: ['들고 간 장비와 가방을 모두 잃는다. 장비 보험도 쓰이지 않는다.', '하던 기기에서도 더는 이어서 할 수 없다.'],
      ok: '포기하기',
      cancel: '돌아가기',
      danger: true,
    }).then((ok) => {
      if (!ok || !isLobby() || profile.openRun?.id !== id) return;
      profile = { ...profile, openRun: null };
      saveProfile(profile);
      void api?.flush();
      resumeLater = false;
      toast('그 던전을 포기했다', 'info');
    });
  });
}

function startRun(paid = false, supplyAsked = false, deal?: RunInfo): void {
  if (isLobby() && currentAdv() === null) return void needAdventurer();
  preloadDungeonAssets(); // 늦게 받던 던전 그림이 아직이면 지금 받는다
  if (!isLobby() || runLeft()) return;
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
  // 파티 출정이면 동료를 부를 때 정한 단계
  const deep = host === null ? myDeep() : deal?.deep ?? 0;
  const fee = settings.difficulty === 'nightmare' ? deepFee(NIGHTMARE_FEE, deep) : 0;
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
  if (deal === undefined) return pickContract((d) => startRun(paid, true, d), deep);
  if (lobbyTutorial !== null) closeLobbyTutorial(true);
  newsUi.open = false;
  sortieModal = { open: false, soloOverride: false };
  workshopUi.open = false;
  workshopUi.reveal = null;
  placeChatInput(null, '', sendChat);
  (document.activeElement as HTMLElement | null)?.blur();
  setCamp(state, effectiveCampOf(profile));
  const usedBless = goldSinks.activeBlessing;
  goldSinks = commitRunGoldSinks(goldSinks, insureKey(), state.equipment);
  saveGoldSinks(goldSinks);
  saveLobby();
  enterDungeon(state, settings.difficulty, settings.dungeonTheme, deep > 0 ? { ...deal, deep } : deal);
  if (usedBless !== null) toast(`출정 축복 「${BLESSINGS[usedBless].name}」 발동!`, 'gold');
  runXp = null;
  profile = onEnter(profile, state);
  beginRecords(myRecords());
  if (fee > 0) {
    profile = { ...profile, gold: profile.gold - fee };
    toast(`길잡이에게 ${fee}골드를 냈다 · 나이트메어 던전으로 들어간다`, 'gold');
  }
  beginKeep();
  saveProfile(profile);
  void api?.flush();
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
  if (book.news.deepDone > 0) {
    const prize = deepPrize(book.news.deepDone);
    profile = { ...profile, gold: profile.gold + prize };
    state.endReason += ` · 깊은 악몽 ${book.news.deepDone}단계 첫 성공 +${prize}G`;
  }
  if (book.news.deepNew > 0) state.endReason += ` · 깊은 악몽 ${book.news.deepNew}단계가 열렸다`;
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
  profile = { ...profile, openRun: null };
  if (profile.stash.length > capNow) toast(`창고가 넘쳤다 (${profile.stash.length}/${capNow}) · 전리품은 모두 넣어 두었다. ${capNow}개 이하로 정리할 때까지 구매·보상을 받을 수 없다${signedInNow ? '' : ' (Google 로그인 시 100칸으로 확장)'}`, 'err');
  saveProfile(profile);
  endKeep();
  const after = levelOf(charXp(profile, state)).level;
  const unlocked: string[] = [];
  // 모험가는 레벨로 퍽이 열리지 않는다 (서적). 대신 스탯 포인트를 받는다
  if (advRun === undefined) {
    for (const p of CLASS_PERKS[cls]) if (p.level > before && p.level <= after) unlocked.push(`퍽 ${p.name}`);
  } else if (after > before) {
    const stat = advPoints(after) - advPoints(before);
    const web = masteryPoints(after) - masteryPoints(before);
    if (stat > 0) unlocked.push(`스탯 포인트 +${stat} (모험가 탭 「스탯 분배」에서 나누기)`);
    if (web > 0) unlocked.push(`마스터리 점수 +${web} (모험가 탭 「마스터리」에서 찍기)`);
  }
  const slotsUp = perkSlots(after) - perkSlots(before);
  if (slotsUp > 0) unlocked.push(`퍽 칸 +${slotsUp}`);
  runXp = { gained: xpAdj.gained, level: after, leveledUp: after > before, unlocked, from: levelOf(xpBefore), to: levelOf(charXp(profile, state)), boosted: rawXp.boosted && xpAdj.gained > 0, guestCapped: xpAdj.capped, news: bookNews(book.news) };
  // 레벨 업은 결과 화면의 경험치 막대가 알린다 (알림을 따로 띄우면 제목을 가린다)
  if (after > before) haptic('ok');
  if (xpAdj.capped) {
    toast(`[잠금] 게스트 상한 Lv ${GUEST_MAX_LEVEL} 도달 · Google 로그인 시 Lv 500까지 성장하고 기록이 영구 백업됩니다`, 'info');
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

// ---- 스킬체크 판정 -----------------------------------------------------------

function openLobbyTutorial(): void {
  if (!isLobby() || lobbyTab !== 'home') return;
  lobbyTutorial = { stepIdx: 0, startedAt: performance.now() };
}

/** 가이드가 지금 보여 줄 단계 (모험가를 만들고 물약을 받으면 저절로 넘어간다) */
function guideStep(): number {
  return lobbyTutorial === null ? 0 : lobbyGuideStep(lobbyTutorial, state.hero.adv !== undefined, charCanClaimSupply());
}

/** 가이드의 앞으로 단추: 그 단계에서 할 일을 바로 한다 (v9.7) */
function guideNext(): void {
  if (lobbyTutorial === null) return;
  const i = guideStep();
  const step = LOBBY_TUTORIAL_STEPS[i];
  if (step === 'make') needAdventurer();
  else if (step === 'supply') claimStarterSupply();
  else if (step === 'look') lobbyTutorial.stepIdx = i + 1;
  else triggerLobbyEnter();
}

function guideBack(): void {
  if (lobbyTutorial !== null) lobbyTutorial.stepIdx = Math.max(2, guideStep() - 1);
}

function closeLobbyTutorial(markDone = true): void {
  lobbyTutorial = null;
  if (markDone && !settings.onboardingDone) {
    settings.onboardingDone = true;
    saveSettings();
  }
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

/** 턴제 던전 키: 공격 · 스킬 · 대기 */
const TURN_KEYS: Record<string, TurnAction | 'wait'> = { Space: 'basic', Digit3: 'classSkill', Digit4: 'classSkill2', Digit5: 'classSkill3', Digit6: 'classSkill4', Digit7: 'weaponSkill', KeyX: 'weaponSkill', KeyC: 'wait', KeyZ: 'wait', KeyV: 'kick' };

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

type SkillAct = 'basic' | SkillSlot | 'weaponSkill';
const isSkillAct = (a: TurnAction | 'wait' | null): a is SkillSlot | 'weaponSkill' => a === 'weaponSkill' || (SKILL_SLOTS as readonly (string | null)[]).includes(a);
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
/** 이보다 오래 가만히 누르고 있었으면 설명을 읽은 것으로 보고, 떼도 쓰지 않는다 (ms) */
const READ_MS = 520;
/** 마우스의 지금 자리 (키로 조준할 때) */
let mouseAt = { x: -1, y: -1 };

/** 스킬 버튼을 눌렀다: 조준할 수 있으면 붙잡고, 아니면 바로 처리한다 */
function pressSkill(act: TurnAction | 'wait', code: string | null, pointerId: number | null, x: number, y: number): void {
  const id = isSkillAct(act) ? turnSkillId(state, act) : undefined;
  const free = state.phase === 'explore' && state.turn !== undefined && !patternActive() && !partyHold();
  if (act === 'basic' && free && state.turn?.empty !== true) {
    // 공격은 닿는 적이 있으면 누르자마자 나간다. 없으면 누르고 있는 동안 이 무기가 닿는 칸을 보여 준다
    const sel = selectedMonster(state);
    if (!aimBasic(state, sel !== null ? { target: sel.id } : {}).ok) {
      aimHold = { act, code, pointer: pointerId, since: performance.now(), x0: x, y0: y, x, y, moved: false };
      return;
    }
  }
  if (id === undefined || !free || (state.hero.skillCds[id] ?? 0) > 0 || ((state.hero.mods?.bloodPricePct ?? 0) <= 0 && costNow(state, id, CLASS_SKILLS.mage.includes(id)) > momentumOf(state.hero))) {
    // 지금 못 쓰는 스킬도 꾹 누르면 설명을 볼 수 있다. 짧게 누르면 까닭을 알려 준다
    if (id !== undefined && pointerId !== null) return holdTip({ kind: 'skill', id }, x, y, () => turnAct(act));
    return turnAct(act);
  }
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
  const q = a.act === 'basic' ? B.basic : a.act === 'weaponSkill' ? B.weapon : B.skills[SKILL_SLOTS.indexOf(a.act)];
  return inRect({ x: q.x - 10, y: q.y - 10, w: q.w + 20, h: q.h + 20 }, a.x, a.y);
}

/** 매 프레임: 조준 화면을 갱신한다. PC에서는 스킬 버튼에 올려만 두어도 맞는 칸이 보인다 */
function stepAim(now: number): void {
  const a = aimHold;
  if (state.phase !== 'explore' || state.turn === undefined || patternActive() || partyHold() || mapOpen || invOpen || menuOpen || isAsking()) {
    aimHold = null;
    setAimView(null);
    return;
  }
  if (a === null) {
    const B = exploreLayout(cssW, cssH).turn;
    const over = UI.touch ? null : hitTurnButton(B, mouseAt.x, mouseAt.y, state);
    const act = over === 'basic' || isSkillAct(over) ? over : null;
    const sel = selectedMonster(state);
    const v = act === null ? null : aimOf(act, sel !== null ? { target: sel.id } : {});
    setAimView(v === null ? null : { ...v, cancel: false, hover: true });
    return;
  }
  const v = aimOf(a.act, aimWant(a));
  if (v === null) {
    aimHold = null;
    return;
  }
  if (now - a.since < AIM_MS && !a.moved) return;
  // 가만히 오래 누르면 설명이 뜬다: 떼도 쓰지 않으니 「놓으면 사용」 글을 감춘다
  const reading = a.act !== 'basic' && !a.moved && now - a.since >= READ_MS;
  setAimView({ ...v, cancel: aimCancelled(a), hover: reading });
}

/** 손을 뗐다: 겨눈 곳에 쓴다 */
function releaseAim(): void {
  const a = aimHold;
  aimHold = null;
  setAimView(null);
  if (a === null || aimCancelled(a)) return;
  if (a.act !== 'basic' && !a.moved && performance.now() - a.since >= READ_MS) return; // 설명을 읽고 놓았다
  const want = aimWant(a);
  const v = aimOf(a.act, want);
  if (v === null) return;
  if (a.act === 'basic' && !v.aim.ok && !a.moved && performance.now() - a.since >= AIM_MS) return; // 닿는 칸만 보고 놓았다
  if (!v.aim.ok && v.aim.turn !== undefined && !a.moved && pending.length === 0 && !fpsBusy() && !partyHold() && !v.aim.tiles.some((i) => state.ground?.[i] === G_BARREL || state.tiles[i] === TILE_CRACK)) {
    // 앞에는 적이 없고 다른 쪽에 있다: 먼저 그쪽을 바라본다 (시간은 흐르지 않는다). 한 번 더 누르면 나간다
    stopTravel();
    pending.push({ kind: 'face', dir: v.aim.turn });
    if (!settings.tips.includes('lookfirst')) {
      settings.tips.push('lookfirst');
      saveSettings();
      tipToast('바라보는 쪽의 적만 때릴 수 있습니다. 적이 다른 쪽에 있으면 먼저 돌아보고, 한 번 더 누르면 공격합니다');
    }
    return;
  }
  if (a.act === 'basic' && !v.aim.ok && !a.moved && pending.length === 0 && !fpsBusy() && !partyHold() && stepCloser(v.aim.tiles)) return;
  if (a.moved && !v.aim.ok) {
    // 빗나간 자리에 놓았다: 쓰지 않고 까닭만 알려 준다
    toast(v.aim.why, 'info');
    return;
  }
  turnAct(a.act, want);
  if (a.act !== 'basic' && !settings.tips.includes('aim') && !inTutorial() && !a.moved && performance.now() - a.since < AIM_MS) {
    settings.tips.push('aim');
    saveSettings();
    tipToast(UI.touch ? '스킬 버튼을 길게 누른 채 화면으로 끌면 맞는 칸을 보고 고를 수 있습니다' : '스킬 키를 누르고 있으면 맞는 칸이 보입니다. 마우스로 옮기고 떼면 그 자리에 씁니다');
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
  const sel = selectedMonster(state);
  pending.push({ kind: 'tact', action: act, ...(want ?? (sel !== null ? { target: sel.id } : {})) });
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
  if (state.turn === undefined || state.phase !== 'explore' || mapOpen || invOpen || menuOpen || pending.length > 1 || patternActive()) return;
  stopTravel();
  haptic('tap');
  // 이미 눌러 둔 돌기까지 이어서 센다
  const last = [...pending].reverse().find((c) => c?.kind === 'face');
  const from = last?.kind === 'face' ? last.dir : state.turn.facing;
  pending.push({ kind: 'face', dir: relDir(from, side === -1 ? 3 : side) });
}

function pressStep(dir: Dir, look = false): void {
  if (state.turn === undefined || state.phase !== 'explore' || mapOpen || invOpen || menuOpen || pending.length > 1 || patternActive() || partyHold()) return;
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
      toast(`걸어갈 수 있는 곳은 다 둘러봤다${stairs || exit ? ` · 지도에서 ${stairs ? '계단' : ''}${stairs && exit ? '이나 ' : ''}${exit ? '탈출구를' : '을'} 고르세요` : ''}`, 'info');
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
  trainingCtx === null && state.turn !== undefined && state.phase === 'explore' && !mapOpen && !invOpen && !menuOpen && !patternActive() && openSite(state) === null && openGoblinShop(state) === null && (roaming !== null || !inDanger(state));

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
  if (fpsBusy() || patternActive() || partyHold() || pending.length > 0 || aimHold !== null || lookDrag !== null || mapOpen || invOpen || menuOpen) return;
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
    if (!settings.tips.includes('closer') && !inTutorial()) {
      settings.tips.push('closer');
      saveSettings();
      tipToast('닿는 적이 없으면 공격 버튼이 가까운 적에게 한 칸 다가갑니다');
    }
    return true;
  }
  return false;
}

const BOON_LOOK: Readonly<Record<BoonId, { img: string; tone: string }>> = {
  loot: { img: 'dungeon/chest_vault.webp', tone: '#6fb6ff' },
  power: { img: 'perks/ap_blood_pact.webp', tone: '#ffb04a' },
  heal: { img: 'items/potion.webp', tone: '#ff6a5a' },
  exit: { img: 'dungeon/portal.webp', tone: '#5fe0b8' },
};
/** 지금 고르면 무엇이 얼마나 달라지는지 */
function boonNote(id: BoonId): string | null {
  const h = state.hero;
  if (id === 'heal') return `체력을 ${Math.min(h.maxHp, h.hp + Math.floor((h.maxHp * 60) / 100))}까지 채우고 (지금 ${h.hp}) 회복 물약 2개를 얻는다`;
  return null;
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
  if (boonBusy || state.phase !== 'explore' || inDanger(state) || isAsking() || invOpen || mapOpen || menuOpen || patternActive() || partyHold() || fpsBusy() || pending.length > 0 || openSite(state) !== null || openGoblinShop(state) !== null || t.n < boonLater) return;
  stopTravel();
  held.length = 0;
  pad = null;
  boonBusy = true;
  const mine = state;
  void askChoice({
    title: '층 목표 달성! 보상을 고르세요',
    lines: [],
    cards: true,
    choices: BOONS.map((b) => ({ label: b.name, sub: boonNote(b.id) ?? b.desc, img: assetUrl(BOON_LOOK[b.id].img), tone: BOON_LOOK[b.id].tone })),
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

/** 맹약 고르기: 위험하지 않을 때 카드 세 장을 놓는다. 미루면 스무 턴 뒤에 다시 묻고, 왼쪽 위의 + 를 눌러도 열린다 */
let pactLater = -1;
/** 방금 보낸 답: 파티원은 방장의 답이 올 때까지 같은 카드를 다시 열지 않는다 */
let pactSent = { key: '', at: 0 };
function stepPact(): void {
  const t = state.turn;
  const h = state.hero;
  const deal = h.pactDeal;
  if (t === undefined || (h.pactDue ?? 0) <= 0 || deal === undefined) {
    pactLater = -1;
    return;
  }
  if (boonBusy || state.phase !== 'explore' || inDanger(state) || isAsking() || invOpen || mapOpen || menuOpen || patternActive() || partyHold() || fpsBusy() || pending.length > 0 || openSite(state) !== null || openGoblinShop(state) !== null || t.n < pactLater) return;
  const key = `${h.pactSeen ?? 0}:${deal.join()}`;
  if (key === pactSent.key && performance.now() - pactSent.at < 3000) return;
  stopTravel();
  held.length = 0;
  pad = null;
  boonBusy = true;
  const mine = state;
  const first = (h.pacts ?? []).length === 0;
  void askChoice({
    title: '던전과 맹약을 하나 맺으세요',
    lines: first ? ['이 판이 끝날 때까지 이어집니다. 같은 갈래를 셋 모으면 완성 효과가 더해집니다'] : [],
    cards: true,
    choices: deal.map((id) => {
      const p = PACTS[id];
      const k = PACT_KINDS[p.kind];
      const full = p.kind !== 'peril' && pactCount(h, p.kind) + 1 >= PACT_FULL;
      return { label: p.name, sub: p.desc, img: pactArtUrl(id), tone: k.color, tag: pactStep(h, p.kind, 1), foot: p.kind === 'peril' ? '강한 대신 대가가 따른다' : `${full ? '완성' : '셋 모으면'}: ${k.full}` };
    }),
    cancel: '나중에 고른다',
  }).then((pick) => {
    boonBusy = false;
    if (state !== mine) return;
    pactLater = (state.turn?.n ?? 0) + (pick === null ? 20 : 0);
    if (pick !== null) {
      pending.push({ kind: 'pact', pick: deal[pick] });
      pactSent = { key, at: performance.now() };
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
  momentum: '기세: 기본 공격과 막기로 마름모를 모아 스킬에 씁니다. 다섯 칸이 가득 차면 다음 스킬이 폭발합니다. 마름모를 누르면 자세한 설명이 나와요',
  quick: '「즉시」가 붙은 준비 스킬: 써도 시간이 흐르지 않습니다. 쓰고 나서 바로 공격하세요 (한 턴에 한 번)',
  rest: '보스의 숨 고르기: 큰 기술을 막거나 피하면 보스가 한 턴 쉽니다. 이때 다가가 때리세요',
  calm: '적이 아직 나를 모른다. 등 뒤에서 치면 피해가 두 배입니다. 어두운 곳에서는 눈에 잘 띄지 않아요',
  shove: '밀쳐 내기: 큰 몬스터의 큰 기술에 맞으면 뒤로 밀려난다. 피하거나 막으면 버팁니다. 나도 적을 구덩이나 화로로 걷어찰 수 있어요',
  bossKick: '휘청이는 보스: 바로 앞에서 걷어차면 함께 달려들어 부딪힐 때까지 밀어붙입니다. 벽보다 화로 · 구덩이 · 기둥이 훨씬 아파요',
  tour: '순찰: 방과 방 사이를 도는 적이다. 숨어서 지나 보내거나 길목에서 기습하세요',
  goal: '층 목표: 이루면 보상 하나를 고릅니다. 꼭 해야 하는 것은 아니니 체력을 보고 정하세요',
  hall: '판단하는 방: 앞에서 상호작용하면 규칙을 읽을 수 있다. 읽기만 하면 아무 일도 없습니다',
};

/** 파티 던전에 처음 들어왔을 때 한 번만 */
function partyTip(): void {
  if (settings.tips.includes('party')) return;
  settings.tips.push('party');
  saveSettings();
  tipToast('함께하는 던전: 내 행동은 바로 나가고, 둘 다 행동하면 적이 움직입니다');
  tipToast('적이 보일 때만 서로 10초까지 기다립니다. 시간이 지나면 막기로 넘어가요');
}

/** 처음 만나는 편성은 대처법을 한 번 알려 준다 (그 뒤로는 기록에만 남는다) */
function squadTip(id: string, text: string): void {
  const key = `sq_${id}`;
  if (settings.tips.includes(key)) return;
  settings.tips.push(key);
  saveSettings();
  tipToast(text);
}

/** 방금 답을 알려 준 기술 (이어지는 동안 두 번 말하지 않는다) */
let moveTold = '';
function terrainTips(): void {
  if (state.turn === undefined || state.ground === undefined || state.phase !== 'explore') return;
  const seen = settings.tips;
  const h = state.hero;
  const tell = (key: string): boolean => {
    if (seen.includes(key)) return false;
    seen.push(key);
    saveSettings();
    tipToast(GROUND_TIP[key]);
    return true;
  };
  // 처음 보는 기술은 두 번까지 답을 알려 준다 (그 뒤로는 도감과 적 정보에서 본다)
  for (const w of state.turn.winds) {
    const m = state.monsters[w.monsterId];
    const q = m === undefined ? undefined : movesOf(m.kind).find((x) => x.name === w.name);
    if (q === undefined || moveTold === `${w.monsterId}${w.name}`) continue;
    const n = ['mv_', 'mv2_'].find((k) => !seen.includes(`${k}${q.name}`));
    if (n === undefined) continue;
    seen.push(`${n}${q.name}`);
    saveSettings();
    moveTold = `${w.monsterId}${w.name}`;
    return tipToast(`${q.name}: ${q.tip}`);
  }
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
  // 보스가 처음 휘청일 때 한 번
  if (!seen.includes('bossKick') && state.monsters.some((m) => m.alive && m.active && isRealBoss(m) && pushable(m) && isVisible(state, m.x, m.y)) && tell('bossKick')) return;
  // 보스의 큰 기술을 처음 받아 냈을 때 · 준비 스킬을 처음 쓸 수 있을 때 한 번
  if (!seen.includes('rest') && state.monsters.some((m) => m.alive && m.winded === true && isVisible(state, m.x, m.y)) && tell('rest')) return;
  if (!seen.includes('quick') && seen.includes('momentum') && state.turn.fighting && (h.classSkills ?? []).some((id) => isQuick(state, id)) && tell('quick')) return;
  // 처음으로 밀려날 뻔할 때 한 번
  if (!seen.includes('shove') && state.turn.winds.some((w) => shovePath(state, w) !== null) && tell('shove')) return;
  for (const q of state.sites) if (isRoomKind(q.kind) && Math.max(Math.abs(q.x - h.x), Math.abs(q.y - h.y)) <= 3 && isVisible(state, q.x, q.y) && tell('hall')) return;
  if (state.goal !== undefined && state.goal.done !== true && state.goal.spots.some((q) => isVisible(state, q.x, q.y)) && tell('goal')) return;
  if (!seen.includes('momentum') && state.turn.fighting && hasMomentum(state) && tell('momentum')) return;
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
  if (mapOpen || invOpen || menuOpen || inDanger(state) || openSite(state) !== null || openGoblinShop(state) !== null) {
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
  if (isLobby() && masteryOpen) {
    if (e.code === 'Escape' || e.code === 'Backspace') masteryOpen = false;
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
      if (e.code === 'ArrowRight' || (e.code === 'Enter' && !isAsking())) {
        guideNext();
        return;
      }
      if (e.code === 'ArrowLeft') {
        guideBack();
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
      if (e.repeat || skipEnding()) return;
      leaveEndedRun();
    }
    return;
  }
  if (menuOpen) {
    if ((e.code === 'Escape' || e.code === 'Backspace') && !e.repeat) menuOpen = false;
    return;
  }
  if (state.phase === 'downed') {
    if (e.code === 'KeyM') mapOpen ? (mapOpen = false) : openMap();
    else if (e.code === 'Escape' && !e.repeat) mapOpen ? (mapOpen = false) : openMenu();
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
    if (!mapOpen && !invOpen && !e.repeat) openMenu();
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

// 꾹 눌러 설명 보기 (v9.8, 전에는 휴대폰의 모험가 화면에만 있었다): 스킬과 퍽은 누르고 있는 동안 설명이 뜨고,
// 짧게 눌렀다 떼면 제 할 일(장착 · 빼기 · 옮겨 가기)을 한다
interface TipHold {
  tip: LoadoutTip;
  at: number;
  x: number;
  y: number;
  run: () => void;
  shown: boolean;
}
let tipHold: TipHold | null = null;
const holdTip = (tip: LoadoutTip, x: number, y: number, run: () => void): void => void (tipHold = { tip, at: performance.now(), x, y, run, shown: false });
/** 손가락에 가리지 않게 누른 자리 둘레를 비운다 */
const tipAnchor = (x: number, y: number): Rect => ({ x: x - 22, y: y - 26, w: 44, h: 52 });

/** 누르고 있는 스킬 · 퍽의 설명 (매 프레임 맨 위에) */
function drawHoldTip(now: number): void {
  const fams = state.hero.weapons.map((id) => WEAPON_FAMILY[id]);
  const q = tipHold;
  if (q !== null && now - q.at >= TIP_MS) {
    if (!q.shown) haptic('tap');
    q.shown = true;
    if (isLobby() && lobbyTab === 'home' && !UI.touch) return; // 홈은 마우스를 올리기만 해도 나온다
    return drawLoadoutTip(ctx, q.tip, tipAnchor(q.x, q.y), cssW, cssH, fams, 6);
  }
  const a = aimHold;
  if (a === null || a.moved || a.act === 'basic' || now - a.since < READ_MS || state.phase !== 'explore') return;
  const id = turnSkillId(state, a.act);
  if (id === undefined) return;
  const B = exploreLayout(cssW, cssH).turn;
  const r = a.act === 'weaponSkill' ? B.weapon : B.skills[SKILL_SLOTS.indexOf(a.act)];
  drawLoadoutTip(ctx, { kind: 'skill', id }, r, cssW, cssH, fams, 6, a.pointer !== null ? '그대로 떼면 쓰지 않는다 · 화면으로 끌면 겨눠서 쓴다' : '그대로 떼면 쓰지 않는다 · 쓸 곳을 누르면 나간다');
}
function stepTipHint(): void {
  if (lobbyTab !== 'class' || isAsking() || tipHold !== null || settings.tips.includes('hold2')) return;
  settings.tips.push('hold2');
  saveSettings();
  tipToast('퍽과 스킬은 짧게 누르면 장착하고, 꾹 누르고 있으면 설명이 나옵니다');
}
canvas.addEventListener('pointerup', () => {
  const q = tipHold;
  tipHold = null;
  if (q !== null && !q.shown && !isAsking()) q.run();
});
canvas.addEventListener('pointercancel', () => (tipHold = null));
canvas.addEventListener('pointermove', (e) => {
  // 짧게 움직인 것은 손떨림으로 본다. 설명이 뜬 뒤에는 움직여도 그대로 둔다
  if (tipHold !== null && !tipHold.shown && Math.hypot(e.offsetX - tipHold.x, e.offsetY - tipHold.y) > 14) tipHold = null;
});

function onLobbyDown(x: number, y: number, touch: boolean): void {
  if (workshopUi.reveal !== null) {
    if (!isRevealDone(workshopUi.reveal, performance.now())) workshopUi.reveal.skipped = true;
    else workshopUi.reveal = null;
    return;
  }
  if (statAllocOpen) return onStatAllocDown(x, y);
  if (masteryOpen) {
    const v = masteryView();
    return v === null ? void (masteryOpen = false) : onMasteryHit(masteryDown(cssW, cssH, x, y, v));
  }
  if (sortieModal.open) {
    const sh = hitSortieModal(cssW, cssH, x, y, sortieDeepInfo()?.open ?? null);
    if (sh.kind === 'close') {
      sortieModal = { open: false, soloOverride: false };
      haptic('tap');
    } else if (sh.kind === 'theme') {
      selectDungeonTheme(sh.t);
      haptic('tap');
    } else if (sh.kind === 'difficulty') {
      selectDifficulty(sh.d);
      haptic('tap');
    } else if (sh.kind === 'deep') {
      selectDeep(sh.n);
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
      guideBack();
      haptic('tap');
      return;
    }
    if (lh === 'next') {
      guideNext();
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
        case 'webOpen':
          openMasteryWindow();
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
          if (id !== undefined) holdTip({ kind: 'skill', id }, x, y, () => advToggleSkill(id));
          else toast('아래 목록에서 주문(마법사 계열 스킬)을 눌러 스크롤북에 등록하세요', 'info');
          return;
        }
        case 'class':
          switchClass(hit.id);
          return;
        case 'perk':
          holdTip({ kind: 'perk', id: hit.id }, x, y, () => (advNow !== null ? advTogglePerk(hit.id) : togglePerk(hit.id)));
          return;
        case 'skill':
          holdTip({ kind: 'skill', id: hit.id }, x, y, () => (advNow !== null ? advToggleSkill(hit.id) : toggleSkill(hit.id)));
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
            if (id !== undefined) holdTip({ kind: 'skill', id }, x, y, () => advToggleSkill(id));
            else toast('아래 목록에서 스킬을 눌러 넣으세요 (스킬 서적을 읽으면 목록에 열린다)', 'info');
            return;
          }
          const cur = classSkillsOf(profile, state.hero.classId);
          const id = cur[hit.index];
          if (id !== undefined) toggleSkill(id);
          else if (state.hero.classId === 'mage') toast('아래 목록에서 주문을 눌러 스크롤북에 등록하세요 · 던전에서 네 주문을 바로 쓸 수 있다', 'info');
          else toast(`아래 목록에서 스킬을 눌러 넣으세요 (2번째 칸은 Lv ${classSkillLevel(state.hero.classId, 1)}에 열리는 스킬부터)`, 'info');
          return;
        }
        case 'slot': {
          if (advNow !== null) {
            const id = advNow.perks[hit.index];
            if (id !== undefined) holdTip({ kind: 'perk', id }, x, y, () => advTogglePerk(id));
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
  const inCombat = !inLobby && guest === null && inDanger(state);
  const inRealRun = !inLobby && trainingCtx === null && guest === null && state.phase !== 'dead' && state.phase !== 'escaped';
  return {
    where: inLobby ? 'lobby' : 'explore',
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
        toast('[GM] 가장 가까운 적 즉시 그로기 발동!', 'gold');
      } else toast('전투 중인 적이 없다', 'err');
      return;
    case 'enemyHp1':
      if (adminSetEnemyHp1(state)) {
        haptic('ok');
        toast('[GM] 가장 가까운 적 HP를 1로 만들었다', 'gold');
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
  else if (hit.kind === 'pose') faceUi.pose = hit.pose < 0 ? (faceUi.pose + 1) % 5 : hit.pose;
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
    drills: `${lessonsDone(myRecords())}/${LESSONS.length}`,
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
    charName: state.hero.adv !== undefined ? state.hero.adv.name : '모험가를 만드세요',
    noAdv: state.hero.adv === undefined,
    title: titleOf(profile.records),
    advPortrait: state.hero.adv?.portrait,
    difficulty: social.party !== null && account !== null && social.party.leader !== account.uid ? partyDiff : settings.difficulty,
    dungeonTheme: social.party !== null && account !== null && social.party.leader !== account.uid ? partyTheme : settings.dungeonTheme,
    deep: social.party !== null && account !== null && social.party.leader !== account.uid ? partyDeep : myDeep(),
    perkCount: charPerksNow().length,
    perkSlots: perkSlots(levelOf(charXpNow()).level),
    gear: EQUIP_SLOTS.map((q) => state.equipment[q]),
    skills: charSkillsNow(),
    perks: charPerksNow(),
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
      ? `시설 12종 · 정련 +${GUEST_ENHANCE_MAX}까지`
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
  if (runLeft()) return;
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
  const pots = (kit ?? CLASSES[cls]).supplies.potion ?? 0;
  if (pots > 0) parts.push(`회복 물약 ${pots}병`);
  if (res.toStash > 0) parts.push(`가방이 좁아 ${res.toStash}개는 창고로`);
  toast(`${charName()} 기본 보급품 수령: ${parts.join(' · ')}`, 'ok');
  haptic('ok');
}

function onHomeDown(x: number, y: number): void {
  const hit = hitHome(cssW, cssH, { party: partyView(), canClaimSupply: charCanClaimSupply(), signedIn: account !== null }, x, y);
  if (hit === null) {
    return;
  }
  if (hit.kind === 'face') {
    openFaceWindow();
    return;
  }
  if (hit.kind === 'loadoutSkill') {
    const sid = charSkillsNow()[hit.index];
    const go = (): void => {
      classView = 'skill';
      setLobbyTab('class');
    };
    if (sid === undefined) go();
    else holdTip({ kind: 'skill', id: sid }, x, y, go);
    return;
  }
  if (hit.kind === 'loadoutPerk') {
    const pid = charPerksNow()[hit.index];
    const go = (): void => {
      classView = 'perk';
      setLobbyTab('class');
    };
    if (pid === undefined) go();
    else holdTip({ kind: 'perk', id: pid }, x, y, go);
    return;
  }
  if (hit.kind === 'card') {
    if (hit.key === 'party' || (hit.key === 'social' && social.party !== null)) {
      socialUi = { ...socialUi, view: 'party', sel: null, page: 0 };
      setLobbyTab('social');
    } else setLobbyTab(hit.key);
    return;
  }
  if (hit.kind === 'supply') {
    claimStarterSupply();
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
        ? `${THEME_LABEL[t]} · 매우 어려움 (Lv 24 이상 권장): 불과 용암이 가득하고 적 하나하나가 강하다`
        : t === 'castle'
          ? `${THEME_LABEL[t]} · 어려움 (Lv 14 이상 권장): 돌진하고 반격하는 적이 많다`
          : `${THEME_LABEL[t]} · 보통: 처음이라면 여기부터`;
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

/** 깊은 악몽 (v10.1): 이 던전에서 열린 단계 */
const deepOpenNow = (): number => deepOpen(myRecords().d[deepKey(settings.dungeonTheme)]);
/** 지금 출정하면 걸리는 단계 (열리지 않은 단계는 열린 데까지만) */
const myDeep = (): number => (account !== null && settings.difficulty === 'nightmare' ? Math.min(settings.deep, deepOpenNow()) : 0);
function sortieDeepInfo(): SortieModalInfo['deep'] {
  if (account === null || settings.difficulty !== 'nightmare') return null;
  const v = myRecords().d[deepKey(settings.dungeonTheme)];
  return { step: myDeep(), open: deepOpen(v), done: deepDone(v) };
}
function selectDeep(n: number): void {
  const D = sortieDeepInfo();
  if (D === null) return;
  if (n > D.open) {
    toast(n === 1 ? '이 던전의 나이트메어에서 3층 보스를 쓰러뜨리고 탈출하면 열린다' : `${n}단계 「${DEEP_RULES[n - 1].name}」은(는) ${n - 1}단계를 해내면 열린다`, 'info');
    haptic('err');
    return;
  }
  settings.deep = n;
  saveSettings();
  tellPartyDifficulty();
  haptic('tap');
}

function openSortieModal(soloOverride = false): void {
  if (!isLobby() || runLeft()) return;
  if (needAdventurer()) return;
  if (maintenanceOn()) {
    toast('점검 중에는 던전에 들어갈 수 없다', 'err');
    return;
  }
  closeGoldWorkshop();
  newsUi.open = false;
  questPopupOpen = false;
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
  const fee = deepFee(NIGHTMARE_FEE, myDeep());
  const goldErr = settings.difficulty === 'nightmare' && profile.gold < fee ? `나이트메어 입장비 ${fee}G가 부족하다` : null;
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
    deep: sortieDeepInfo(),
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
  const deep = partyDeep;
  const go = (): void => {
    if (on) readyDeep = deep;
    void runSocial((a) => a.social.setReady(on)).then((r) => {
      if (r !== null) {
        toast(on ? `준비 완료 (${THEME_LABEL[partyTheme]} · ${diffName(partyDiff, partyDeep)}) · 방장이 입장하면 함께 들어간다` : '준비를 풀었다', on ? 'ok' : 'info');
      }
    });
  };
  if (!on || partyDiff !== 'nightmare') return go();
  void confirmNightmareFee(true, deep).then((ok) => {
    if (!ok) return;
    if (partyDeep > deep) return toast('그사이 방장이 더 깊은 단계를 골랐다 · 다시 준비해 주세요', 'info');
    go();
  });
}

function optionsInfo(): OptionsInfo {
  const nick = cleanNickname(profile.nickname) || (account?.hasNickname === true ? account.name : '');
  return { vibrate: settings.vibrate, soft: settings.soft, soundLabel: VOLUMES.find((x) => x.v === settings.sound)?.label ?? '보통', fontScale: UI.fontScale, viewLabel: VIEW_WIDTHS.find((x) => x.v === settings.view)?.label ?? '보통', lightLabel: VIEW_LIGHTS.find((x) => x.v === settings.light)?.label ?? '보통', follow: settings.follow, touch: UI.touch, signedIn: account !== null, account: account?.name ?? nick, nickname: nick, classId: state.hero.classId, charName: state.hero.adv?.name };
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

// ---- 던전 안 메뉴 (v7.9) ----------------------------------------------------------

function openMenu(): void {
  if (isLobby() || patternActive() || isAsking() || guardChain !== null || (state.phase !== 'explore' && state.phase !== 'downed')) return;
  stopTravel();
  held.length = 0;
  pad = null;
  aimHold = null;
  mapOpen = invOpen = false;
  menuOpen = true;
  haptic('tap');
}
/** 나가기 단추의 이름 (훈련장과 경기장은 잃는 것이 없다) */
const quitLabel = (): string => (trainingCtx?.duel !== undefined ? '경기장 나가기' : trainingCtx?.lesson !== undefined ? '수련 그만하기' : trainingCtx !== null ? '훈련장 나가기' : '로비로 나가기');

function onMenuDown(x: number, y: number): void {
  const hit = hitDungeonMenu(cssW, cssH, x, y);
  if (hit === null) return;
  haptic('tap');
  if (hit === 'close' || hit === 'resume') menuOpen = false;
  else if (hit === 'quit') quitDungeon();
  else changeOption(hit);
}

/** 던전을 포기하고 나간다: 살아서 나간 것이 아니므로 사망과 같다 */
function quitDungeon(): void {
  if (trainingCtx !== null) {
    menuOpen = false;
    leaveTraining();
    return;
  }
  const run = state;
  const mates = host !== null ? matesStillIn() : guest !== null ? (state.mates ?? []).length : 0;
  const n = state.bag.filter((e) => e.item.baseId !== 'goldPouch' && e.item.baseId !== 'dungeonGold').length;
  void askConfirm({
    title: '던전을 포기하고 나갈까요?',
    lines: [
      `지금 나가면 사망한 것과 똑같이 처리된다. 착용한 장비와 가방 속 물건 ${n}개, 금화를 잃는다.`,
      '물건을 지키려면 탈출구로 나가야 한다. 장비 보험, 귀환의 부적, 공허 주머니는 사망했을 때와 똑같이 쓰인다.',
      ...(runMeta !== null && runKept ? ['잠시 쉬려는 것이면 나가지 말고 창을 닫으면 된다. 다시 켜면 이 턴부터 이어서 할 수 있다.'] : []),
      ...(host !== null && mates > 0 ? ['파티원은 이어서 할 수 있다. 결과 화면에서 관전하며 기다리면 되고, 그 화면에서도 나가면 미궁이 닫힌다.'] : guest !== null ? ['남은 파티원은 이어서 할 수 있다.'] : []),
    ],
    ok: '포기하고 나가기',
    cancel: '계속하기',
    danger: true,
  }).then((ok) => {
    if (!ok || state !== run || isLobby() || finalized || (state.phase !== 'explore' && state.phase !== 'downed')) return;
    menuOpen = false;
    pending.length = 0;
    cancelPattern();
    if (guest !== null) {
      link?.send(guest.leader, { t: 'leave' } satisfies GuestMsg);
      guestDropDead('던전을 포기했다', '');
      return;
    }
    if (state.squad !== null) giveUpMember(state, state.me);
    else giveUpRun(state);
    finalizeRun();
    if (host !== null) broadcast();
  });
}

function onOptionsDown(x: number, y: number): void {
  const hit = hitOptions(cssW, cssH, { touch: UI.touch, signedIn: account !== null }, x, y);
  if (hit !== null) changeOption(hit);
}

function changeOption(hit: Exclude<OptionsHit, null>): void {
  switch (hit) {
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
  masteryOpen = false;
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
      else skipEnding();
      return;
    }
    if (account === null && hitEndLogin(cssW, cssH, x, y)) {
      void runOnline((a) => a.signIn());
      return;
    }
    if (hitEndPacts(x, y)) return void showPacts(state.hero, true);
    if (skipEnding()) return;
    leaveEndedRun();
    return;
  }
  if (menuOpen) {
    onMenuDown(x, y);
    return;
  }
  if (!mapOpen && !invOpen && state.duel?.stage !== 'over' && inRect(menuButton(cssW), x, y)) return openMenu();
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
  if (tapNotice(x, y)) return haptic('tap');
  // 상자를 여는 동안 누르면 기다리지 않고 바로 연다
  if (bagAt > 0) {
    bagAt = 1;
    return;
  }
  if (state.duel !== undefined && onDuelDown(x, y)) return;
  if (trainingCtx?.lesson !== undefined) {
    const th = hitLesson(cssW, x, y);
    if (th !== null) {
      haptic('tap');
      if (th === 'exit') leaveTraining();
      else if (trainingCtx.lesson.done) openLessons();
      else enterLesson(trainingCtx.lesson.id);
      return;
    }
  } else if (trainingCtx !== null && state.duel === undefined) {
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
  if (hitPacts(x, y) && !isAsking()) {
    haptic('tap');
    // 미뤄 둔 것이 있으면 바로 고르게 하고, 없으면 목록을 보여 준다
    if ((state.hero.pactDue ?? 0) > 0 && !inDanger(state)) pactLater = -1;
    else if ((state.hero.pacts ?? []).length > 0) void showPacts(state.hero);
    return;
  }
  if (hasMomentum(state) && inRect(L.momentum, x, y)) {
    haptic('tap');
    for (const line of momentumHelp(state)) tipToast(line);
    return;
  }
  if (state.turn !== undefined) {
    const act = hitTurnButton(L.turn, x, y, state);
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
    if (isLobby() && masteryOpen) return masteryWheel(e.deltaY);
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

function spawnSpriteFxFor(ev: GameEvent): void {
  const cx = cssW / 2;
  const cy = cssH / 2;
  const big = Math.min(cssW, cssH) * 0.42;
  if (ev.type === 'container' && accessibleContainer(state)?.kind === 'chest' && !fpsChestReady()) spawnFx('fx_chest', cx, cy - 10, big * 0.7, { durMs: 650 });
  else if (ev.type === 'extract') spawnFx('fx_extract', cx, cy, big * 0.8, { durMs: 900 });
  else if (ev.type === 'escaped') spawnFx('fx_extract', cx, cy, big * 1.3, { durMs: 1200 });
  else if (ev.type === 'collapse') {
    for (let i = 0; i < 4; i++) spawnFx('fx_collapse_dust', cssW * (0.2 + i * 0.2), cssH * (0.25 + (i % 2) * 0.3), big * 0.7, { durMs: 900, delayMs: i * 140 });
  }
}

/** 상자를 여는 장면이 끝나고 가방 창을 열 때 (0이면 없음) */
let bagAt = 0;
let openedIn: GameState | null = null;
const openedChests = new Set<number>();
function openScene(): number {
  const c = accessibleContainer(state);
  if (openedIn !== state) openedChests.clear();
  openedIn = state;
  if (c === undefined || c.kind !== 'chest' || openedChests.has(c.id)) return 0;
  openedChests.add(c.id);
  if (state.turn === undefined || inDanger(state)) return 0;
  const ms = fpsOpenChest();
  return ms === 0 ? 0 : performance.now() + ms - 80;
}
/** 장면이 끝나면 가방 창을 연다. 자리를 떠나면 그만둔다 */
function stepBag(now: number): void {
  if (bagAt === 0) return;
  if (state.phase !== 'explore' || accessibleContainer(state) === undefined) {
    bagAt = 0;
    fpsStopChest();
  } else if (now >= bagAt || inDanger(state)) {
    bagAt = 0;
    invOpen = true;
  }
}

function handleEvent(ev: GameEvent): void {
  spawnSpriteFxFor(ev);
  if (ev.squad !== undefined) squadTip(ev.squad, ev.text);
  switch (ev.type) {
    case 'heroHit': {
      const fx = ev.fx;
      if (fx !== undefined && fx.target === 'enemy') {
        const hitNow = performance.now();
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
      }
      break;
    }
    case 'heroAct': {
      break;
    }
    case 'monsterHit': {
      break;
    }
    case 'checkResolved':
      if (ev.fx?.kind === 'evade') {
        haptic('ok');
      } else if (ev.grade !== undefined) {
        if (trainingCtx !== null) {
          trainingCtx.stats.defTotal++;
          if (ev.grade === 'perfect') trainingCtx.stats.defPerfect++;
        }
      }
      break;
    case 'groggy': {
      break;
    }
    case 'item':
      break;
    case 'swap':
      break;
    case 'info':
      break;
    case 'kill': {
      break;
    }
    case 'encounter': {
      held.length = 0;
      pointer = null;
      pad = null;
      mapOpen = false;
      invOpen = false;
      inv.drag = null;
      break;
    }
    case 'container':
      // 상자·시체 위에 서면 루팅 창이 열린다. 처음 여는 상자는 두 손으로 뚜껑을 여는 장면을 먼저 보여 준다
      bagAt = openScene();
      invOpen = bagAt === 0;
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
      break;
    case 'downed':
      pending.length = 0;
      haptic('heavy');
      held.length = 0;
      pointer = null;
      pad = null;
      invOpen = false;
      mapOpen = false;
      break;
    case 'revived':
      haptic('ok');
      break;
    case 'warn':
      // 네임드·보스·미믹·숨겨진 상자·잠긴 문·보스 기믹: 크게 알린다
      if (state.turn === undefined || (!state.turn.fighting && !inDanger(state))) toast(ev.text, ev.text.startsWith('잠긴 문') ? 'info' : 'gold');
      if (!ev.text.startsWith('잠긴 문')) haptic('heavy');
      break;
    case 'perk': {
      if (state.turn === undefined || (!state.turn.fighting && !inDanger(state))) toast(ev.text, 'gold');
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
  if (state.squad !== null && host !== null) return; // 파티 판은 hostFrame이 돌린다
  const cmd = nextCmd();
  if (cmd !== null) inputLog.push({ tick: state.tick + 1, cmd });
  // [ADMIN_HOOK] 운영자 원킬 준비(정상 시뮬레이션 처치 루트 유지) · 무적 유지
  if (isAdminNow()) applyAdminOneHitPrep(state, adminFlags);
  if (cmd !== null && trainingCtx?.lesson !== undefined) beforeLesson(state, trainingCtx.lesson);
  step(state, cmd);
  if (isAdminNow()) applyAdminGodMode(state, adminFlags);
  if (cmd !== null && state.turn !== undefined && cmd.kind === 'move' && !state.turn.acted) sfx('step');
  if (cmd !== null) {
    noteTurn(state, performance.now(), cmd);
    // 걷는 동안에는 돌리지 않는다 (물러나는 방향이 바뀌지 않게)
    if (cmd.kind === 'tact' || cmd.kind === 'wait' || cmd.kind === 'guard') followAt = performance.now() + 420;
    tellRecords();
  }
  if (cmd !== null && trainingCtx?.lesson !== undefined) return watchLesson(cmd);
  if (cmd !== null && trainingCtx !== null) watchTraining(cmd);
  if (cmd !== null) terrainTips();
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (!endSounded) sfx(state.phase === 'dead' ? 'dead' : 'win', 250);
    endSounded = true;
    stopTravel();
  } else endSounded = false;
  for (const ev of state.events) handleEvent(ev);
  if (cmd !== null) keepNow();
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
// 이어서 할 판이 있으면 정산하지 않고 로비에서 묻는다 (v9.4)
if (hasPendingInRunGoldSinks(goldSinks) && (savedRun === null || profile.openRun?.id !== savedRun.id)) {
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
  if (isCrashStuck() && runMeta !== null && !runSpoiled) {
    runSpoiled = true;
    spoilRun(runMeta.id);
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
  } else if (!isLobby()) {
    if (state.duel !== undefined) {
      acc = 0;
      duelFrame(now);
    }
    if (state.squad !== null && host !== null) hostFrame(now);
    while (acc >= TICK_MS) {
      acc -= TICK_MS;
      tickOnce();
    }
  } else {
    acc = 0;
  }
  if (isLobby()) {
    stepTipHint();
    stepDrillTip();
  }
  if (isLobby() && runPending()) stepResume(now);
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
      preload: preloadShare(),
      party: partyView(),
      signedIn: account !== null,
    });
    if (lobbyTab === 'home') {
      const hInfo = homeInfo(now, sb);
      drawHome(ctx, cssW, cssH, hInfo);
      if (lobbyTutorial !== null && workshopUi.reveal === null && !newsUi.open && !questPopupOpen && !sortieModal.open) {
        drawLobbyTutorial(ctx, cssW, cssH, guideStep(), hInfo, now);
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
      if (masteryOpen) {
        const v = masteryView();
        if (v === null) masteryOpen = false;
        else drawMastery(ctx, cssW, cssH, v, now, settings.soft);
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
  } else {
    drawExplore(ctx, cssW, cssH, state, { seed, realMs: now, hurtAt, healAt, padDir: pad?.dir ?? null, party: state.duel !== undefined ? undefined : mySlot() });
    if (patternActive() && (state.phase !== 'explore' || state.turn === undefined)) cancelPattern();
    // 막기 차례가 오거나 판이 끝나면 메뉴를 닫는다
    if (menuOpen && (patternActive() || state.duel?.stage === 'over' || (state.phase !== 'explore' && state.phase !== 'downed'))) menuOpen = false;
    tickPattern(now);
    stepAim(now);
    stepFollow(now);
    stepForecast();
    stepBag(now);
    stepBoon();
    stepPact();
    stepParty(now);
    stepGuardChain(now);
    drawPattern(ctx, cssW, cssH, now);
    drawFxSprites(ctx, now);
    if (state.phase !== 'dead' && state.phase !== 'escaped') endShownAt = -1;
    if (state.phase === 'dead' || state.phase === 'escaped') {
      const n = watchableMates();
      if (endShownAt < 0) endShownAt = now;
      drawRunEnd(ctx, cssW, cssH, {
        state, at: endShownAt, now, xp: runXp, signedIn: account !== null, soft: settings.soft,
        party: n > 0 ? (host !== null ? '파티원이 남아 있다 · 관전하며 기다리거나 나가기 (나가면 미궁이 닫힌다)' : '파티원이 남아 있다 · 관전하거나 로비로') : undefined,
      });
      if (n > 0) drawEndBar(ctx, cssW, cssH, n, host !== null);
    }
    else if (mapOpen) drawMap(ctx, cssW, cssH, state, now, mapLook);
    else if (invOpen) {
      updateReveal(state, inv, dt, cssW, cssH, 0, now);
      drawInventory(ctx, cssW, cssH, state, inv, now, 0);
    } else {
      if (state.duel !== undefined) drawDuelHud(ctx, cssW, cssH, state.duel, duelHud(now));
      else if (trainingCtx?.lesson !== undefined) drawLesson(ctx, cssW, state, trainingCtx.lesson);
      else if (trainingCtx !== null) drawTurnTraining(ctx, cssW, state, turnTr);
      if (state.phase === 'explore' && trainingCtx === null) drawQuestTracker(ctx, cssW, cssH, questTrackerTop(state), questRows(), questTrackOpen);
      if (roamShown()) button(ctx, roamRect(), roaming !== null ? '멈추기' : UI.touch ? '자동 탐험' : '자동 탐험 (G)', { size: 12, active: roaming !== null });
      drawSitePrompt(ctx, cssW, cssH, state, now);
      drawGoblinShop(ctx, cssW, cssH, state, now);
      drawFullscreenButton(ctx, fullscreenButton(cssW, 'explore'), isFullscreen());
      if (state.duel?.stage !== 'over') drawMenuButton(ctx, cssW);
      if (state.duel !== undefined) drawDuelEnd(ctx, cssW, cssH, state.duel, duelHud(now));
      if (menuOpen) drawDungeonMenu(ctx, cssW, cssH, optionsInfo(), quitLabel(), runMeta !== null && runKept);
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
  if (isLobby()) dropTips();
  if (inDungeonView()) drawNotice(ctx, noticeArea(), patternActive() || isAsking());
  else {
    drawNotice(ctx, noticeArea(), true);
    drawToasts(ctx, cssW, isLobby() ? (lobbyTab === 'home' && lobbyTutorial !== null ? lobbyGuideBottom(cssW, cssH, lobbyLayout(cssW, cssH).top) : lobbyLayout(cssW, cssH).top) : endShownAt >= 0 ? endToastTop(cssW, cssH, account !== null) : state.duel !== undefined ? (UI.compact ? 112 : 128) : 50);
  }
  drawHoldTip(now);
  canvas.style.cursor = endUiFrame(ctx) ? 'pointer' : 'default';
}

/** 가방 · 지도 · 메뉴 같은 창 없이 던전을 보고 있다 */
function inDungeonView(): boolean {
  return state.turn !== undefined && (state.phase === 'explore' || state.phase === 'downed') && !watching() && guest?.stage !== 'joining' && !mapOpen && !invOpen && !menuOpen && openSite(state) === null && openGoblinShop(state) === null;
}

/** 안내 칸 자리: 내 상태판과 메뉴 단추 사이. 훈련장과 결투는 위쪽 판 아래 */
function noticeArea(): { cx: number; y: number; w: number } {
  const left = heroHudRight() + 8;
  const right = menuButton(cssW).x - 8;
  if (state.duel !== undefined) return { cx: cssW / 2, y: UI.compact ? 112 : 128, w: Math.min(520, cssW * 0.6) };
  const y = isDrill(state) ? 76 : 3;
  // 휴대폰은 빈자리 한가운데, PC는 화면 한가운데
  if (UI.compact) return { cx: (left + right) / 2, y, w: Math.min(620, right - left) };
  return { cx: cssW / 2, y, w: Math.min(640, 2 * Math.min(cssW / 2 - left, right - cssW / 2)) };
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
    // 판이 끝나면 창고를 판이 들고 있던 것으로 덮어쓰므로 그것도 같이 바꾼다
    if (runMeta !== null) state.stashLeft = p.stash.map((it) => cloneItem(state, it));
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
          const wasUid = account?.uid;
          account = acc;
          onlineStatus = acc === null ? 'signedOut' : 'signedIn';
          socialSince = performance.now();
          if (acc?.uid !== wasUid) resumeLater = false;
          if (acc === null) {
            serverSeen = false;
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
          serverSeen = true;
          resumeLater = false;
          const localNick = cleanNickname(profile.nickname);
          if (p !== null && trainingCtx?.onboarding === true) {
            settings.onboardingDone = true;
            saveSettings();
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
  held.length = 0;
  pointer = null;
  pad = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  turnTr = newTurnTraining(onboarding);
  state.trainingPassive = onboarding;
}

// ---- 턴제 훈련 · 튜토리얼 (v3.0) ----------------------------------------------

let turnTr: TurnTraining = newTurnTraining(false);

/** 기본 조작을 배우는 중: 다른 안내는 미룬다 (허수아비의 공격 이름을 가린다) */
function inTutorial(): boolean {
  return trainingCtx !== null && turnTr.step >= 0;
}

function leaveTraining(): void {
  if (trainingCtx?.duel !== undefined) return leaveDuel();
  const ob = trainingCtx?.onboarding === true;
  finishTraining(ob);
  if (ob) toast('이제 모험가를 만들어 첫 출정을 준비하세요', 'ok');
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
    // 걷지 않고 바로 때려도 다음으로 넘어간다
    ok = turnTr.moves >= TUT_MOVES || dealt.length > 0;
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
  state.trainingDodge = TURN_TUT[turnTr.step]?.step === 'dodge';
  if (TURN_TUT[turnTr.step]?.step === 'finish') {
    // 마무리 단계: 허수아비를 무력화해 둔다
    const m = state.monsters[0];
    m.groggy = 99999;
    m.groggyHitsLeft = 1;
    t.winds = [];
  }
  if (turnTr.step >= TURN_TUT.length) endTurnTutorial(false);
}

/** 훈련장 종료: 아이템·골드·기록 변동 없이 로비 홈으로 즉시 복귀 */
function finishTraining(startLobbyGuide = false): void {
  if (trainingCtx === null) return;
  const wasOnboarding = trainingCtx.onboarding === true;
  closeDuel(trainingCtx.duel);
  state = trainingCtx.lobby;
  trainingCtx = null;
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

// ---- 수련 (v9.6, sim/lessons.ts) -------------------------------------------------

/** 수련 하나를 처음 마치면 받는 골드 */
const LESSON_GOLD = 40;

/** 첫 판을 마치고 로비에 돌아왔을 때 한 번 */
function stepDrillTip(): void {
  if (lobbyTab !== 'home' || settings.tips.includes('drill') || profile.runs < 1 || isAsking() || lobbyTutorial !== null || runPending()) return;
  settings.tips.push('drill');
  saveSettings();
  if (lessonsDone(myRecords()) === 0) tipToast(`「훈련 · 투기장」의 수련에서 차기 · 기습 · 맹약을 짧게 배울 수 있습니다. 처음 마칠 때마다 ${LESSON_GOLD}골드를 받습니다`);
}

/** 어느 수련을 할지 고른다 (로비에서도, 수련을 마친 자리에서도 연다) */
function openLessons(): void {
  if (!isLobby() && trainingCtx?.lesson === undefined) return;
  const r = myRecords();
  const was = trainingCtx;
  void askChoice({
    title: `수련 · ${lessonsDone(r)}/${LESSONS.length}`,
    lines: ['한 가지에 1~4턴이면 됩니다. 들고 있는 무기로 하고, 필요한 스킬은 빌려줍니다. 수련하는 동안에는 쓰러지지 않습니다.'],
    choices: LESSONS.map((l, i) => ({ label: `${i + 1}. ${l.name}`, sub: `${l.sub} · ${(r.d[`les_${l.id}`] ?? 0) > 0 ? '마쳤다' : `처음 마치면 ${LESSON_GOLD}골드`}` })),
    cancel: '닫기',
  }).then((pick) => {
    if (pick === null || trainingCtx !== was) return;
    enterLesson(LESSONS[pick].id);
  });
}

/** 수련 방에 들어간다. 이미 수련 중이면 그 자리에서 새로 차린다 */
function enterLesson(id: LessonId): void {
  if (trainingCtx === null) {
    if (!isLobby()) return;
    preloadDungeonAssets();
    closeGoldWorkshop();
    saveLobby();
  } else if (trainingCtx.lesson === undefined) return;
  const lobby = trainingCtx?.lobby ?? state;
  const adv = currentAdv(lobby);
  const slot = lobby.hero.adv?.slot;
  const base = adv !== null && slot !== undefined ? advHeroOf(adv, slot) : TRAINEE;
  // 들고 있는 무기로. 무기가 없거나 활을 제대로 들지 않았으면 그 계열의 기본 무기를 빌려준다
  const family = adv === null ? 'warrior' : lobby.hero.classId;
  const own = adv?.loadout ?? TRAINEE_LOADOUT;
  const lent: Item = { id: 0, baseId: CLASSES[family].starter.main ?? 'longsword', rarity: 'plain', options: [], unique: null };
  const loadout: Partial<Record<EquipSlot, Item>> = own.main !== undefined ? { ...own } : { main: lent };
  if (family === 'ranger' && (loadout.main === undefined || !isWeaponId(loadout.main.baseId) || WEAPON_FAMILY[loadout.main.baseId] !== 'ranger')) loadout.main = lent;
  delete loadout.pouch;
  const lentSkills = lessonSkills(id, family);
  const next = createGame({
    seed: 5,
    classId: family,
    lobby: true,
    adventurer: { ...base, skills: family === 'mage' ? base.skills : lentSkills, spells: family === 'mage' ? lentSkills : base.spells },
    loadout,
    perks: [],
  });
  enterDungeon(next, 'normal', 'dungeon', newRun('none', null));
  setLesson(next, id);
  state = next;
  trainingCtx = { lobby, stats: createTrainingStats(performance.now()), onboarding: false, lesson: newLesson(id) };
  freshTurnView(state);
  placeChatInput(null, '', sendChat);
  inputLog = [];
  pending.length = 0;
  held.length = 0;
  pointer = null;
  pad = null;
  hurtAt = -99999;
  healAt = -99999;
  lastHp = -1;
  mapOpen = false;
  invOpen = false;
  menuOpen = false;
}

/** 수련 중의 한 턴: 마쳤는지, 어긋나서 다시 차려야 하는지 본다 */
function watchLesson(cmd: Exclude<Cmd, null>): void {
  const run = trainingCtx?.lesson;
  if (run === undefined) return;
  const step = run.step;
  const res = afterLesson(state, run, cmd);
  for (const ev of state.events) handleEvent(ev);
  if (res === 'reset') {
    toast(run.id === 'ambush' ? '들켰다! 등 뒤로 돌아가 다시 해 보세요' : '다시 차렸습니다. 한 번 더 해 보세요', 'info');
    enterLesson(run.id);
    return;
  }
  if (run.step !== step) haptic('ok');
  if (res !== 'done') return;
  const l = lessonOf(run.id);
  const next = noteLesson(myRecords(), run.id);
  haptic('ok');
  sfx('win', 120);
  if (next !== null) {
    profile = { ...profile, records: next, gold: profile.gold + LESSON_GOLD };
    saveProfile(profile);
    toast(`수련 「${l.name}」을 마쳤다 · 골드 +${LESSON_GOLD} · ${lessonsDone(next)}/${LESSONS.length}`, 'gold');
    if (lessonsDone(next) >= LESSONS.length) toast('수련을 모두 마쳤다! 도감의 업적에서 칭호 「수련생」을 받으세요', 'gold');
  } else toast(`수련 「${l.name}」을 마쳤다`, 'ok');
  tipToast(l.tip);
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
      { label: '수련', sub: `차기 · 기습 · 맹약처럼 꼭 알아 둘 것 ${LESSONS.length}가지 · 마친 수련 ${lessonsDone(myRecords())}/${LESSONS.length}` },
    ],
    cancel: '닫기',
  }).then((pick) => {
    if (pick === 0) openArena();
    else if (pick === 1) startTraining();
    else if (pick === 2) openLessons();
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
  inputLog = [];
  pending.length = 0;
  held.length = 0;
  lastHp = -1;
  guardTurn = -1;
  guardChain = null;
  followAt = 0;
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
/** 내 판이 끝난 시각 (사망 직후 키 연타로 바로 나가지 않게) */
let endedAt = -99999;
/** 결과 화면이 처음 뜬 때 (차례로 나타나는 연출의 시작). 판이 끝나지 않았으면 -1 */
let endShownAt = -1;
/** 아직 나타나는 중이면 한꺼번에 보여 준다 (그때의 누르기는 나가기로 쓰지 않는다) */
function skipEnding(): boolean {
  const t = performance.now();
  if (endShownAt < 0 || runEndDone(endShownAt, t)) return false;
  // 쓰러지는 순간 누르던 키로 연출이 통째로 넘어가지 않게
  if (t - endShownAt > 500) skipRunEnd(endShownAt);
  return true;
}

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
    partyDeep = readyDeep = 0;
    return;
  }
  const amLeader = p?.leader === account?.uid;
  linkFails = { count: 0, why: '' };
  try {
    link = api.social.link({
      onOpen: (uid) => {
        linkFails = { count: 0, why: '' };
        tellFace();
        if (amLeader) link?.send(uid, { t: 'diff', d: settings.difficulty, theme: settings.dungeonTheme, deep: myDeep() } satisfies HostMsg);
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
  for (const u of p.members) if (u !== account.uid && linkOpen(u)) link.send(u, { t: 'diff', d: settings.difficulty, theme: settings.dungeonTheme, deep: myDeep() } satisfies HostMsg);
}

/** 파티원: 방장이 고른 난이도와 던전 테마 */
let partyDiff: Difficulty = 'normal';
let partyTheme: DungeonTheme = 'dungeon';
/** 파티원: 방장이 고른 깊은 악몽의 단계 · 내가 준비하면서 받아들인 단계 (v10.2) */
let partyDeep = 0;
let readyDeep = 0;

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
  if (runLeft() || needAdventurer()) return;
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
  if (deal === undefined) return pickContract((d) => startPartyRun(paid, d), myDeep());
  const deep = myDeep();
  if (deep > 0) deal = { ...deal, deep };
  const run = randId();
  host = { run, stage: 'prep', waiting: new Set(want), joins: new Map(), deadline: performance.now() + 8000, slots: new Map(), caches: new Map(), queues: new Map(), deal, turnAt: 0, guardAt: 0, dueKey: 0, due: new Map(), misses: new Map(), tense: false, shown: 0, beatAt: 0, watch: new Map() };
  for (const u of want) link.send(u, { t: 'prep', run, difficulty: settings.difficulty, dungeonTheme: settings.dungeonTheme, build: __BUILD_ID__, deep } satisfies HostMsg);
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
  startRun(true, true, { ...h.deal, mates: joins.length });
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
      if (n < 0) toast('남은 파티원이 없다 · 관전을 마쳤다', 'info');
    }
    if (watchSlot !== null && state.squad !== null) saveSlot(state);
  }
  for (const [uid, slot] of h.slots) {
    if (P[slot].gone || !linkOpen(uid)) continue;
    const w = h.watch.get(uid);
    if (w === undefined) {
      sendView(uid, slot, false);
      continue;
    }
    // 관전 중인 파티원에게는 보고 있는 파티원의 모습을 보낸다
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
    const { v } = viewOf(w.slot, w.cache);
    if (reset || v !== null) {
      link?.send(uid, { t: 'watch', v: v ?? {}, reset, name: P[w.slot].name } satisfies HostMsg);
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
      guestPrep(m.run, m.difficulty === 'nightmare' ? 'nightmare' : 'normal', pt, typeof m.build === 'string' ? m.build : '', cleanDeep(m.deep));
      return;
    }
    case 'face':
      if (social.party !== null) noteMate(social.party.leader, m);
      return;
    case 'diff': {
      const nextDiff: Difficulty = m.d === 'nightmare' ? 'nightmare' : 'normal';
      const nextTheme: DungeonTheme = m.theme === 'castle' || m.theme === 'inferno' ? m.theme : 'dungeon';
      const nextDeep = nextDiff === 'nightmare' ? cleanDeep(m.deep) : 0;
      const diffChanged = partyDiff !== nextDiff;
      const changed = diffChanged || partyTheme !== nextTheme || partyDeep !== nextDeep;
      partyDiff = nextDiff;
      partyTheme = nextTheme;
      partyDeep = nextDeep;
      if (changed && isLobby() && social.party !== null && account !== null && social.party.leader !== account.uid) {
        // 준비할 때 받아들인 단계보다 깊어져도 다시 물어본다
        if ((diffChanged || partyDeep > readyDeep) && social.party.ready[account.uid] === true) {
          void api?.social.setReady(false).catch(() => undefined);
          toast(`방장이 난이도를 ${diffName(partyDiff, partyDeep)}(으)로 바꿔 준비가 해제됐다 · 다시 준비해 주세요`, partyDiff === 'nightmare' ? 'gold' : 'info');
        } else {
          toast(`방장 설정: ${THEME_LABEL[partyTheme]} · ${diffName(partyDiff, partyDeep)}`, partyDiff === 'nightmare' ? 'gold' : 'info');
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
      guestWatchView(m.v, m.reset === true, String(m.name).slice(0, 24));
      return;
    case 'unwatch':
      if (gWatch.on) toast('남은 파티원이 없다 · 관전을 마쳤다', 'info');
      gWatch = { on: false, state: null, name: '' };
      return;
    default:
      return;
  }
}

/** 파티원: 관전 화면 받기 */
function guestWatchView(v: ViewDelta, reset: boolean, name: string): void {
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
    acc = 0;
  } else {
    applyView(ws, v);
    const dtTicks = ws.tick - before;
    if (dtTicks > 0) acc = Math.max(0, Math.min(TICK_MS, acc - dtTicks * TICK_MS));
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
    return;
  }
  if (guest !== null && link !== null) {
    gWatch = { on: true, state: null, name: '' };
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
      drawExplore(ctx, cssW, cssH, ws, { seed: ws.seed, realMs: now, hurtAt: -99999, healAt: -99999, padDir: null, spectating: true });
      const h = ws.hero;
      drawWatchBar(ctx, cssW, cssH, {
        name,
        hp: h.hp,
        maxHp: h.maxHp,
        status: ws.phase === 'downed' ? '쓰러짐' : (ws.extract !== null ? '탈출 중' : ''),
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

/** 받은 단계를 0 ~ 10으로 */
const cleanDeep = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) ? Math.max(0, Math.min(DEEP_MAX, v)) : 0);

/** 방장이 입장한다: 지금 장비·가방을 챙겨 들어간다 (입장과 같다) */
function guestPrep(run: string, difficulty: Difficulty = 'normal', dungeonTheme: DungeonTheme = 'dungeon', build = '', deep = 0): void {
  preloadDungeonAssets(); // 늦게 받던 던전 그림이 아직이면 지금 받는다
  const p = social.party;
  if (p === null || account === null || link === null) return;
  const no = (why: string): void => link?.send(p.leader, { t: 'nojoin', run, why } satisfies GuestMsg);
  if (!isLobby() || guest !== null) return no('다른 걸 하는 중이다');
  if (p.ready[account.uid] !== true) return no('준비하지 않았다');
  if (maintenanceOn()) return no('점검 중이다');
  if (runPending()) return no('하던 던전이 남아 있다');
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
  if (deep > readyDeep) {
    toast(`방장이 깊은 악몽 ${deep}단계로 들어갔다 · 그 단계로 다시 준비해 주세요`, 'err');
    return no('깊은 악몽의 단계를 확인하지 않았다');
  }
  const fee = difficulty === 'nightmare' ? deepFee(NIGHTMARE_FEE, deep) : 0;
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
    toast(`길잡이에게 ${fee}골드를 냈다 · 방장과 ${deep > 0 ? `깊은 악몽 ${deep}단계로` : '나이트메어 던전으로'}`, 'gold');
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
  toast(`방장의 ${THEME_LABEL[s2.dungeonTheme ?? 'dungeon']} · ${diffName(s2.difficulty ?? 'normal', s2.run?.deep)}(으)로 들어왔다`, 'ok');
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
function guestDropDead(reason = '연결 끊김', note = '내 쪽 연결이 끊겨 사망으로 처리됐다 · 들고 간 것을 잃었다'): void {
  const g = guest;
  if (g === null || g.stage !== 'run') return;
  gWatch = { on: false, state: null, name: '' };
  state.encounter = null;
  state.extract = null;
  state.hero.hp = 0;
  state.phase = 'dead';
  state.endReason = reason;
  setGuestDown(0, 0);
  finalizeRun();
  guest = null;
  if (note !== '') toast(note, 'err');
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

// 판 도중에 창을 닫으려 하면 브라우저가 한 번 더 묻는다 (파티: 사망과 같음 / 방장: 미궁이 닫힘 · 훈련장·결투장 제외).
// 혼자 하는 판은 다시 켜면 이어서 할 수 있으므로, 저장하지 못했을 때만 묻는다
window.addEventListener('beforeunload', (e) => {
  if (accountStale) return; // 이미 저장하지 않는 화면: 다시 불러오기를 막지 않는다
  const inRun = !isLobby() && !finalized && trainingCtx === null && !(runMeta !== null && runKept);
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
preloadSkillIcons();
preloadPerkIcons();
preloadThemeBanners();
// 로비에서 다른 일을 하는 동안 뒤에서 받는다 (preload.ts): 지금 든 무기와 고른 던전 것부터
const beginPreload = (): void =>
  startPreload(() => ({
    weapons: armsNames(state.hero),
    theme: isLobby() ? settings.dungeonTheme : (state.dungeonTheme ?? settings.dungeonTheme),
    busy: !isLobby(),
    onBasics: () => {
      preloadDungeonAssets();
      warmArms(state.hero);
    },
  }));
if (isFreshStart && !settings.onboardingDone && profile.runs === 0 && params.get('class') === null) {
  preloadDungeonAssets();
  beginPreload();
} else setTimeout(beginPreload, 1200);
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
