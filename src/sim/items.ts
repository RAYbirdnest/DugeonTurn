// 아이템 베이스와 드랍. 등급(커먼~유니크) · 랜덤 옵션 · 칸 크기.
// 소모품(회복 물약·손도끼)도 칸을 차지하는 아이템이고, 같은 종류끼리 3개까지 겹쳐 쌓인다.
// 인게임 골드 주머니(goldPouch)와 던전 금화(dungeonGold)는 던전 파밍·고블린 상인 거래에 쓰인다.
import { deepOf, deepRelic } from './deep';
import { lootShift } from './run';
import type { RunInfo } from './types';
import { BAG_DIMS, CHEST_ITEM_MAX, CHEST_ITEM_MIN, CHEST_POTION_PCT, GOLD_POUCH_MAX, LUCK_MAX, MONSTER_DROP_PCT, PLATE_AGI_PENALTY, PLATE_SPEED_PENALTY_PCT } from './constants';
import { isWeaponId, PLAYABLE_CLASSES, WEAPONS, type ClassId, type Difficulty, type MonsterKind, type NamedLoot } from './data';
import { defOf } from './monsters';
import { ARTIFACT_IDS, ARTIFACTS, artifactOf, type ArtifactId } from './artifacts';
import { enhanceLevelOf, forgeCategoryOfSlot, forgeCraftOfBase, infusionOf, isForgeCraftBase } from './forge';
import { isVoidPouch, isVoidPouchBase, voidPouchOf } from './voidPouch';
import { ITEM_SET_BY_BASE, jewelSetOfBase } from './sets';
import { WEAPON_SHAPES } from './shapes';
import { STAT_NAMES, type StatKey } from './stats';
import { rngNext } from './rng';
import { bookLines, bookRarity, bookTargetAt, bookWeightTotal, isBookBase, SEALED_BOOK } from './books';
import type { Container, GameState, Item, ItemOption, Monster, OptionKey, Rarity } from './types';

export type Material = 'cloth' | 'leather' | 'plate';
export type SlotKind = 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'cloak' | 'ring' | 'neck' | 'bag' | 'weapon' | 'valuable' | 'consumable' | 'material' | 'pouch' | 'gold';

export const SLOT_LABEL: Record<SlotKind, string> = {
  head: '머리',
  chest: '가슴',
  legs: '다리',
  feet: '신발',
  hands: '손',
  cloak: '망토',
  ring: '반지',
  neck: '목걸이',
  bag: '가방',
  weapon: '무기',
  valuable: '보물',
  consumable: '소모품',
  material: '재료',
  pouch: '주머니',
  gold: '금화',
};

export const MATERIAL_LABEL: Record<Material, string> = { cloth: '천', leather: '가죽', plate: '판금' };
/** 장비 착용 코스트 (부위당) */
export const MATERIAL_COST: Record<Material, number> = { cloth: 1, leather: 3, plate: 6 };

export interface ItemBase {
  name: string;
  /** 칸 인벤토리에서 표시할 짧은 이름 */
  short: string;
  slot: SlotKind;
  material: Material | null;
  /** 차지하는 칸 (가로 × 세로) */
  w: number;
  h: number;
  /** 기본 가치(골드) */
  value: number;
  armor: number;
  damage: number;
  /** 착용(소모품은 사용) 가능 직업 (null이면 전 직업) */
  classes: readonly ClassId[] | null;
  /** 한 칸에 겹쳐 쌓을 수 있는 최대 개수 (소모품 3, 나머지 1) */
  stack: number;
  /** 소모품 설명 */
  desc: string;
}

const PLATE: readonly ClassId[] = ['warrior', 'barbarian'];
const LEATHER: readonly ClassId[] = ['warrior', 'barbarian', 'rogue', 'ranger', 'mage'];

function eq(name: string, short: string, slot: SlotKind, material: Material | null, w: number, h: number, value: number, armor: number, classes: readonly ClassId[] | null = null): ItemBase {
  return { name, short, slot, material, w, h, value, armor, damage: 0, classes, stack: 1, desc: '' };
}

function weapon(name: string, short: string, w: number, h: number, value: number, damage: number, classes: readonly ClassId[]): ItemBase {
  return { name, short, slot: 'weapon', material: null, w, h, value, armor: 0, damage, classes, stack: 1, desc: '' };
}

function valuable(name: string, short: string, w: number, h: number, value: number): ItemBase {
  return { name, short, slot: 'valuable', material: null, w, h, value, armor: 0, damage: 0, classes: null, stack: 1, desc: '' };
}

/** 소모품: 1×1, 3개까지 겹침. classes는 사용할 수 있는 직업 */
function consumable(name: string, short: string, value: number, desc: string, classes: readonly ClassId[] | null = null): ItemBase {
  return { name, short, slot: 'consumable', material: null, w: 1, h: 1, value, armor: 0, damage: 0, classes, stack: CONSUMABLE_STACK, desc };
}

/** 재료: 1×1, 10개까지 겹침. 장비 제작·강화(다음 단계)에 쓴다 */
function material(name: string, short: string, value: number, desc: string): ItemBase {
  return { name, short, slot: 'material', material: null, w: 1, h: 1, value, armor: 0, damage: 0, classes: null, stack: MATERIAL_STACK, desc };
}

export const MATERIAL_STACK = 10;

/** 소모품 한 칸에 쌓이는 최대 개수 */
export const CONSUMABLE_STACK = 3;

export const ITEM_BASES: Record<string, ItemBase> = {
  hood: eq('천 두건', '두건', 'head', 'cloth', 2, 2, 8, 1),
  leatherCap: eq('가죽 모자', '가죽모자', 'head', 'leather', 2, 2, 12, 3, LEATHER),
  plateHelm: eq('판금 투구', '투구', 'head', 'plate', 2, 2, 20, 6, PLATE),
  robe: eq('천 로브', '로브', 'chest', 'cloth', 2, 3, 12, 2),
  leatherArmor: eq('가죽 갑옷', '가죽갑옷', 'chest', 'leather', 2, 3, 18, 5, LEATHER),
  plateCuirass: eq('판금 흉갑', '흉갑', 'chest', 'plate', 2, 3, 30, 10, PLATE),
  clothPants: eq('천 바지', '천바지', 'legs', 'cloth', 2, 2, 8, 1),
  leatherPants: eq('가죽 바지', '가죽바지', 'legs', 'leather', 2, 2, 12, 3, LEATHER),
  plateGreaves: eq('판금 각반', '각반', 'legs', 'plate', 2, 2, 20, 6, PLATE),
  clothShoes: eq('천 신발', '천신발', 'feet', 'cloth', 2, 2, 6, 1),
  leatherBoots: eq('가죽 장화', '장화', 'feet', 'leather', 2, 2, 10, 2, LEATHER),
  plateSabatons: eq('판금 철화', '철화', 'feet', 'plate', 2, 2, 16, 4, PLATE),
  clothGloves: eq('천 장갑', '천장갑', 'hands', 'cloth', 2, 2, 6, 1),
  leatherGloves: eq('가죽 장갑', '가죽장갑', 'hands', 'leather', 2, 2, 10, 2, LEATHER),
  gauntlets: eq('판금 건틀릿', '건틀릿', 'hands', 'plate', 2, 2, 16, 4, PLATE),
  travelCloak: eq('여행자 망토', '망토', 'cloak', 'cloth', 2, 2, 10, 1),
  // 0.15: 부위·재질마다 한두 종류 더
  wizardHat: eq('마법사 모자', '마법모자', 'head', 'cloth', 2, 2, 10, 1),
  hornedHelm: eq('뿔 투구', '뿔투구', 'head', 'leather', 2, 2, 16, 4, LEATHER),
  greatHelm: eq('대투구', '대투구', 'head', 'plate', 2, 2, 26, 8, PLATE),
  paddedJacket: eq('누비 갑옷', '누비갑옷', 'chest', 'cloth', 2, 3, 14, 3),
  studdedArmor: eq('징 박힌 가죽 갑옷', '징갑옷', 'chest', 'leather', 2, 3, 24, 7, LEATHER),
  chainMail: eq('사슬 갑옷', '사슬갑옷', 'chest', 'plate', 2, 3, 26, 8, PLATE),
  fullPlate: eq('풀 플레이트', '풀판금', 'chest', 'plate', 2, 3, 40, 13, PLATE),
  silkPants: eq('비단 바지', '비단바지', 'legs', 'cloth', 2, 2, 10, 1),
  studdedPants: eq('징 박힌 바지', '징바지', 'legs', 'leather', 2, 2, 16, 4, LEATHER),
  chainLeggings: eq('사슬 각반', '사슬각반', 'legs', 'plate', 2, 2, 18, 5, PLATE),
  softBoots: eq('부드러운 장화', '부드러운화', 'feet', 'cloth', 2, 2, 9, 1),
  ridingBoots: eq('승마 장화', '승마장화', 'feet', 'leather', 2, 2, 14, 3, LEATHER),
  ironBoots: eq('강철 장화', '강철장화', 'feet', 'plate', 2, 2, 20, 5, PLATE),
  silkGloves: eq('비단 장갑', '비단장갑', 'hands', 'cloth', 2, 2, 9, 1),
  studdedGloves: eq('징 박힌 장갑', '징장갑', 'hands', 'leather', 2, 2, 14, 3, LEATHER),
  chainGauntlets: eq('사슬 건틀릿', '사슬장갑', 'hands', 'plate', 2, 2, 20, 5, PLATE),
  shadowCloak: eq('그림자 망토', '그림자망토', 'cloak', 'cloth', 2, 2, 16, 1),
  furCloak: eq('모피 망토', '모피망토', 'cloak', 'leather', 2, 2, 18, 2, LEATHER),
  copperRing: eq('구리 반지', '구리반지', 'ring', null, 1, 1, 14, 0),
  silverRing: eq('은 반지', '은반지', 'ring', null, 1, 1, 22, 0),
  goldRing: eq('금반지', '금반지', 'ring', null, 1, 1, 30, 0),
  garnetRing: eq('석류석 반지', '석류반지', 'ring', null, 1, 1, 36, 0),
  boneNecklace: eq('뼈 목걸이', '목걸이', 'neck', null, 1, 1, 18, 0),
  silverAmulet: eq('은 부적', '은부적', 'neck', null, 1, 1, 26, 0),
  holyPendant: eq('성스러운 펜던트', '펜던트', 'neck', null, 1, 1, 40, 0),
  // 0.46 (QA 6): 파밍 재미를 위한 전 부위·전 재질 신규 장비 46종 추가
  scholarCap: eq('학자의 모자', '학자모자', 'head', 'cloth', 2, 2, 13, 2),
  mysticCirclet: eq('비전 서클릿', '서클릿', 'head', 'cloth', 2, 2, 18, 2),
  rangerHood: eq('사냥꾼 두건', '사냥두건', 'head', 'leather', 2, 2, 15, 3, LEATHER),
  wolfMask: eq('늑대 가죽 투구', '늑대투구', 'head', 'leather', 2, 2, 22, 5, LEATHER),
  knightVisor: eq('기사 바이저', '바이저', 'head', 'plate', 2, 2, 30, 9, PLATE),
  crownHelm: eq('왕관 철투구', '왕관투구', 'head', 'plate', 2, 2, 36, 11, PLATE),
  velvetCoat: eq('벨벳 코트', '벨벳코트', 'chest', 'cloth', 2, 3, 18, 3),
  archmageRobe: eq('대마법사 예복', '대마법복', 'chest', 'cloth', 2, 3, 28, 4),
  brigandine: eq('브리간딘', '브리간딘', 'chest', 'leather', 2, 3, 28, 8, LEATHER),
  shadowVest: eq('그림자 조끼', '그림자조끼', 'chest', 'leather', 2, 3, 32, 9, LEATHER),
  scaleMail: eq('비늘 갑옷', '비늘갑옷', 'chest', 'plate', 2, 3, 34, 11, PLATE),
  gothicPlate: eq('고딕 풀플레이트', '고딕판금', 'chest', 'plate', 2, 3, 48, 15, PLATE),
  linenTrousers: eq('아마 바지', '아마바지', 'legs', 'cloth', 2, 2, 12, 2),
  runicSkirt: eq('룬 하의', '룬하의', 'legs', 'cloth', 2, 2, 18, 2),
  hunterLeggings: eq('사냥꾼 각반', '사냥각반', 'legs', 'leather', 2, 2, 19, 4, LEATHER),
  curedChaps: eq('강화 가죽 바지', '강화바지', 'legs', 'leather', 2, 2, 24, 5, LEATHER),
  steelCuisses: eq('강철 다리갑옷', '강철다리', 'legs', 'plate', 2, 2, 26, 7, PLATE),
  knightGreaves: eq('기사 철각반', '기사각반', 'legs', 'plate', 2, 2, 32, 9, PLATE),
  velvetSlippers: eq('벨벳 단화', '벨벳단화', 'feet', 'cloth', 2, 2, 11, 1),
  arcaneBoots: eq('비전 장화', '비전장화', 'feet', 'cloth', 2, 2, 17, 2),
  stalkerBoots: eq('추적자 장화', '추적장화', 'feet', 'leather', 2, 2, 18, 3, LEATHER),
  swiftTreads: eq('경량 가죽화', '경량장화', 'feet', 'leather', 2, 2, 22, 4, LEATHER),
  warBoots: eq('전투 철화', '전투철화', 'feet', 'plate', 2, 2, 24, 6, PLATE),
  crusaderBoots: eq('성전사 철화', '성전철화', 'feet', 'plate', 2, 2, 30, 7, PLATE),
  woolMitts: eq('모직 장갑', '모직장갑', 'hands', 'cloth', 2, 2, 11, 1),
  runeWraps: eq('룬 붕대', '룬붕대', 'hands', 'cloth', 2, 2, 17, 2),
  archerBracers: eq('궁수 완갑', '궁수완갑', 'hands', 'leather', 2, 2, 18, 3, LEATHER),
  assassinGloves: eq('암살자 장갑', '암살장갑', 'hands', 'leather', 2, 2, 22, 4, LEATHER),
  steelVambraces: eq('강철 완갑', '강철완갑', 'hands', 'plate', 2, 2, 24, 6, PLATE),
  titanGauntlets: eq('거인 건틀릿', '거인장갑', 'hands', 'plate', 2, 2, 30, 7, PLATE),
  velvetCape: eq('벨벳 망토', '벨벳망토', 'cloak', 'cloth', 2, 2, 14, 1),
  astralMantle: eq('성좌의 외투', '성좌외투', 'cloak', 'cloth', 2, 2, 24, 2),
  wolfPeltCloak: eq('늑대 가죽 망토', '늑대망토', 'cloak', 'leather', 2, 2, 22, 3, LEATHER),
  knightBannerCloak: eq('기사단 망토', '기사망토', 'cloak', 'leather', 2, 2, 28, 3, LEATHER),
  ironRing: eq('철 반지', '철반지', 'ring', null, 1, 1, 16, 0),
  emeraldRing: eq('에메랄드 반지', '에메반지', 'ring', null, 1, 1, 34, 0),
  obsidianRing: eq('흑요석 반지', '흑요반지', 'ring', null, 1, 1, 42, 0),
  rubySignet: eq('루비 인장 반지', '루비인장', 'ring', null, 1, 1, 48, 0),
  cloverRing: eq('네잎 클로버 반지', '클로버링', 'ring', null, 1, 1, 38, 0),
  leatherChoker: eq('가죽 초커', '가죽초커', 'neck', null, 1, 1, 16, 0),
  amberCharm: eq('호박 부적', '호박부적', 'neck', null, 1, 1, 28, 0),
  sapphireLocket: eq('사파이어 로켓', '사파로켓', 'neck', null, 1, 1, 36, 0),
  crimsonMedallion: eq('진홍 메달리온', '진홍메달', 'neck', null, 1, 1, 46, 0),
  fortuneTalisman: eq('행운의 부적', '행운부적', 'neck', null, 1, 1, 42, 0),
  // 0.52 (QA 6): 보석 세공사 오린 전용 특수 제작 장신구 4세트(12종)
  kingBastionRing: eq('왕의 성채 반지', '성채반지', 'ring', null, 1, 1, 60, 0),
  knightVowRing: eq('기사의 맹세 반지', '맹세반지', 'ring', null, 1, 1, 60, 0),
  sovereignAegisNeck: eq('왕관의 수호 목걸이', '수호목걸이', 'neck', null, 1, 1, 85, 0),
  golemHeartRing: eq('핵심 맥동 반지', '맥동반지', 'ring', null, 1, 1, 60, 0),
  toxinPurgeRing: eq('해독 결정 반지', '해독반지', 'ring', null, 1, 1, 60, 0),
  immortalCoreNeck: eq('불멸의 핵 목걸이', '핵목걸이', 'neck', null, 1, 1, 85, 0),
  crimsonFangRing: eq('진홍 송곳니 반지', '송곳니링', 'ring', null, 1, 1, 65, 0),
  bloodMoonRing: eq('적월의 인장 반지', '적월반지', 'ring', null, 1, 1, 65, 0),
  vladChaliceNeck: eq('진홍 성배 목걸이', '성배목걸이', 'neck', null, 1, 1, 90, 0),
  goblinLuckyRing: eq('고블린 행운 반지', '고블린링', 'ring', null, 1, 1, 55, 0),
  greedSeekerRing: eq('탐욕의 나침반 반지', '탐욕반지', 'ring', null, 1, 1, 55, 0),
  gildedRelicNeck: eq('황금 유물 목걸이', '황금목걸이', 'neck', null, 1, 1, 75, 0),
  // 가방: 장비 가방 칸에 끼우면 등급에 따라 가방이 커진다 (능력치·랜덤 옵션 없음)
  backpack: eq('모험가 배낭', '배낭', 'bag', null, 2, 2, 15, 0),
  scoutPack: eq('정찰병 배낭', '정찰배낭', 'bag', null, 2, 2, 18, 0),
  expeditionPack: eq('원정대 배낭', '원정배낭', 'bag', null, 2, 2, 24, 0),
  longsword: weapon('한손검', '한손검', 1, 3, 20, 14, ['warrior']),
  roundShield: weapon('원형 방패', '방패', 2, 2, 16, 7, ['warrior']),
  shortbow: weapon('단궁', '단궁', 2, 3, 20, 11, ['ranger']),
  recurveBow: weapon('곡궁', '곡궁', 2, 3, 23, 14, ['ranger']),
  longbow: weapon('장궁', '장궁', 2, 4, 26, 19, ['ranger']),
  crossbow: weapon('석궁', '석궁', 2, 3, 28, 20, ['ranger', 'warrior']),
  shortsword: weapon('숏소드', '숏소드', 1, 2, 14, 10, ['warrior', 'ranger', 'rogue']),
  greataxe: weapon('양손 전투도끼', '전투도끼', 2, 4, 26, 20, ['barbarian']),
  handaxe: weapon('한손 도끼', '한손도끼', 1, 3, 18, 13, ['barbarian']),
  dagger: weapon('단검', '단검', 1, 2, 14, 10, ['rogue', 'ranger']),
  broadsword: weapon('브로드소드', '브로드', 1, 3, 26, 16, ['warrior']),
  falchion: weapon('팔시온', '팔시온', 1, 3, 24, 15, ['warrior', 'barbarian']),
  kiteShield: weapon('카이트 실드', '카이트', 2, 3, 24, 6, ['warrior']),
  zweihander: weapon('양손검', '양손검', 1, 4, 30, 22, ['warrior', 'barbarian']),
  rapier: weapon('레이피어', '레이피어', 1, 3, 24, 12, ['rogue']),
  stiletto: weapon('스틸레토', '스틸레토', 1, 2, 18, 9, ['rogue']),
  staff: weapon('참나무 지팡이', '지팡이', 1, 4, 20, 13, ['mage']),
  grimoire: weapon('비전 마도서', '마도서', 2, 2, 18, 11, ['mage']),
  crystalStaff: weapon('수정 지팡이', '수정지팡이', 1, 4, 28, 17, ['mage']),
  arcaneWand: weapon('비전 마법봉', '마법봉', 1, 3, 24, 15, ['mage']),
  ancientTome: weapon('고대 마도서', '고대서', 2, 2, 26, 14, ['mage']),
  emberWand: weapon('화염의 완드', '화염완드', 1, 2, 19, 12, ['mage']),
  frostWand: weapon('서리 마법봉', '서리봉', 1, 3, 25, 15, ['mage']),
  runicStaff: weapon('룬 긴 지팡이', '룬지팡이', 1, 4, 30, 18, ['mage']),
  archmageStaff: weapon('대현자의 장지팡이', '장지팡이', 1, 4, 36, 21, ['mage']),
  // 0.77 (대장간·제작 2/2): 보스·몬스터 테마 전용 제작 무기 5종 & 공용 방어구 3종
  bossKingSword: weapon('망자의 장검', '망자장검', 1, 3, 52, 17, ['warrior']),
  bossGolemAxe: weapon('파쇄자의 대형 도끼', '파쇄도끼', 2, 4, 70, 23, ['barbarian']),
  bossVladDagger: weapon('선혈의 쌍단검', '선혈단검', 1, 2, 64, 13, ['rogue']),
  bossVladBow: weapon('적월의 장궁', '적월장궁', 2, 4, 74, 21, ['ranger']),
  bossVladTome: weapon('진홍빛 마도서', '진홍마도서', 2, 2, 72, 17, ['mage']),
  bossKingPlate: eq('군주의 판금 흉갑', '군주흉갑', 'chest', 'plate', 2, 3, 62, 15, PLATE),
  bossGolemCoat: eq('재생의 가죽 외투', '재생외투', 'chest', 'leather', 2, 3, 72, 11, LEATHER),
  bossVladRobe: eq('적월의 비전 로브', '적월로브', 'chest', 'cloth', 2, 3, 76, 6),
  // 0.82 (불타는 심연 2/2): 지옥군주 말로크 테마 전용 대장간 제작 3종
  bossMalokBlade: weapon('심연군주의 화염 대검', '화염대검', 1, 4, 82, 24, ['warrior', 'barbarian']),
  bossMalokStaff: weapon('말로크의 업화 지팡이', '업화지팡이', 1, 4, 82, 22, ['mage']),
  bossMalokPlate: eq('흑요석 용암 흉갑', '용암흉갑', 'chest', 'plate', 2, 3, 84, 17, PLATE),
  goldCoins: valuable('금화 주머니', '금화', 1, 1, 25),
  // 모험가 서적 (v0.96): 이름은 아이템마다 '퍽 서적: ○○'으로 붙는다
  perkBook: { ...valuable('퍽 서적', '퍽서적', 1, 1, 60), desc: '모험가가 로비 모험가 탭에서 읽으면 이 퍽이 영구히 열린다' },
  skillBook: { ...valuable('스킬 서적', '스킬서적', 1, 1, 80), desc: '모험가가 로비 모험가 탭에서 읽으면 이 스킬이 영구히 열린다' },
  sealedBook: { ...valuable('봉인된 서적', '봉인서적', 1, 1, 40), desc: '내용을 알 수 없는 서적. 상인 탭 조력자 해독가에게 맡기면 무엇이 열리는지 드러난다' },
  ruby: valuable('루비', '루비', 1, 1, 40),
  silverGoblet: valuable('은 잔', '은잔', 1, 2, 35),
  ancientScroll: valuable('고대 두루마리', '두루마리', 1, 2, 50),
  goldIdol: valuable('황금 우상', '우상', 2, 2, 120),
  silverCoins: valuable('은화 꾸러미', '은화', 1, 1, 12),
  spices: valuable('향신료 주머니', '향신료', 1, 1, 20),
  goldChain: valuable('금사슬', '금사슬', 1, 1, 30),
  ancientCoin: valuable('고대 동전', '고대동전', 1, 1, 35),
  sapphire: valuable('사파이어', '사파이어', 1, 1, 45),
  emerald: valuable('에메랄드', '에메랄드', 1, 1, 55),
  manaCrystal: valuable('마력 수정', '수정', 1, 1, 65),
  silverCandle: valuable('은 촛대', '촛대', 1, 2, 40),
  ivoryFigure: valuable('상아 조각상', '조각상', 1, 2, 60),
  skullChalice: valuable('해골 성배', '성배', 1, 2, 70),
  oldMap: valuable('낡은 보물 지도', '보물지도', 2, 1, 30),
  dragonScale: valuable('용의 비늘', '용비늘', 2, 2, 140),
  jeweledCrown: valuable('보석 왕관', '왕관', 2, 2, 160),
  potion: consumable('회복 물약', '물약', 10, '최대 체력의 35%를 회복하고 출혈·독을 멈춘다 · 탐험·전투 중 사용 (1번 키)'),
  axe: consumable('작은 손도끼', '손도끼', 6, '던져서 물리 피해 12 · 전사·바바리안만 쓸 수 있다 (2번 키)', ['warrior', 'barbarian']),
  star: consumable('투척 표창', '표창', 6, '던져서 물리 피해 9 · 무력화 피해가 크다 · 도적만 쓸 수 있다 (2번 키)', ['rogue']),
  ironScrap: material('철 조각', '철조각', 5, '기본 재료 · 은신처 시설(침상·훈련장·대장간 모루·대형 금고) 및 제작에 쓰인다'),
  toughLeather: material('질긴 가죽', '가죽', 5, '기본 재료 · 은신처 시설(침상·약초밭·보물 감정대) 및 제작에 쓰인다'),
  arcaneDust: material('마력 가루', '마력가루', 8, '기본 재료 · 은신처 시설(약초밭·지도 탁자·연금술·서재) 및 제작에 쓰인다'),
  // 0.51 (QA 1): 몬스터 특색별 드랍 재료 10종 (일반·네임드 7종 + 보스 전용 3종)
  goblinGear: material('고블린 톱니', '톱니', 7, '고블린·두목 그루크 드랍 · 대장간 모루·대형 금고 및 장신구 제작 재료'),
  rottenBone: material('부패한 뼈', '부패뼈', 7, '해골·구울·식인귀 모르그 드랍 · 보물 감정대·전술 서재 및 장신구 제작 재료'),
  venomGland: material('독샘', '독샘', 8, '동굴 거미·거대 쥐·산성 점액 드랍 · 연금술 작업대 및 장신구 제작 재료'),
  wraithEssence: material('망령의 정수', '망령정수', 10, '망령·원혼 밴시·광신도 드랍 · 연금술 작업대·전술 서재 및 장신구 제작 재료'),
  orcFang: material('오크 송곳니', '송곳니', 10, '오크 도끼병·미믹·추격자 드랍 · 대장간 모루·대형 금고 및 장신구 제작 재료'),
  cursedPlate: material('저주받은 철편', '저주철편', 12, '저주받은 성 기사·가고일 드랍 · 대장간 모루·대형 금고 및 고급 제작 재료'),
  crimsonCrystal: material('핏빛 결정', '핏빛결정', 14, '흡혈귀 귀족·영주 발레리안 드랍 · 보물 감정대·전술 서재 및 고급 제작 재료'),
  kingCrownShard: material('왕관의 파편', '왕관파편', 30, '보스 「해골 왕」 확정 드랍 · 최고급 은신처 시설 및 전설 장신구 제작 재료'),
  golemCore: material('살덩이 핵', '살덩이핵', 30, '보스 「살덩이 골렘」 확정 드랍 · 최고급 은신처 시설 및 전설 장신구 제작 재료'),
  vladChaliceShard: material('진홍의 성배 조각', '성배조각', 35, '보스 「백작 블라드」 확정 드랍 · 최고급 은신처 시설 및 전설 장신구 제작 재료'),
  // 0.82 (불타는 심연 2/2): 지옥 테마 전용 재료 2종 (일반·네임드 + 보스 말로크 확정)
  infernoEmber: material('심연의 불씨', '심연불씨', 16, '불타는 심연 몬스터·잿빛 처형자 드랍 · 대장간 「업화 각인」 및 말로크 보스 제작 재료'),
  malokHeart: material('말로크의 용암 심장', '용암심장', 40, '보스 「지옥군주 말로크」 확정 드랍 · 대장간 모루 Lv 4 지옥군주 장비 제작 재료'),
  key: consumable('녹슨 열쇠', '열쇠', 60, '가방에 넣고 잠긴 방의 문으로 걸어가면 문이 열린다 (1개 소모) · 엘리트·네임드·보스·상자에서 드물게 나온다'),
  goldPouch: {
    name: '골드 주머니',
    short: '골드주머니',
    slot: 'pouch',
    material: null,
    w: 1,
    h: 1,
    value: 0,
    armor: 0,
    damage: 0,
    classes: null,
    stack: GOLD_POUCH_MAX,
    desc: '장비창 골드 주머니 전용 칸(가방 칸 미차지 · 상한 없음) · 탈출 시 보유 골드로 자동 합산',
  },
  voidPouchS: {
    name: '소형 공허 주머니',
    short: '소형공허',
    slot: 'pouch',
    material: null,
    w: 1,
    h: 1,
    value: 180,
    armor: 0,
    damage: 0,
    classes: null,
    stack: 1,
    desc: '최대 2칸 이하 아이템 1개 봉인 · 사망 시 주머니 소멸 + 봉인 아이템 창고 자동 보존',
  },
  voidPouchM: {
    name: '중형 공허 주머니',
    short: '중형공허',
    slot: 'pouch',
    material: null,
    w: 1,
    h: 2,
    value: 380,
    armor: 0,
    damage: 0,
    classes: null,
    stack: 1,
    desc: '최대 4칸 이하 아이템 1개 봉인 · 사망 시 주머니 소멸 + 봉인 아이템 창고 자동 보존',
  },
  voidPouchL: {
    name: '대형 공허 주머니',
    short: '대형공허',
    slot: 'pouch',
    material: null,
    w: 2,
    h: 2,
    value: 700,
    armor: 0,
    damage: 0,
    classes: null,
    stack: 1,
    desc: '크기 무관 모든 아이템 1개 봉인 · 사망 시 주머니 소멸 + 봉인 아이템 창고 자동 보존',
  },
  dungeonGold: {
    name: '금화',
    short: '금화',
    slot: 'gold',
    material: null,
    w: 1,
    h: 1,
    value: 1,
    armor: 0,
    damage: 0,
    classes: null,
    stack: GOLD_POUCH_MAX,
    desc: '던전에서 발견한 금화 · 획득 시 골드 주머니에 자동으로 합산된다',
  },
};

/** 던지는 소모품의 피해와 무력화 피해 */
export const THROW_STATS: Readonly<Partial<Record<string, { damage: number; poise: number }>>> = {
  axe: { damage: 12, poise: 10 },
  star: { damage: 9, poise: 18 },
};

const ITEM_BASE_IDS: readonly string[] = Object.keys(ITEM_BASES);
/** 지금 고를 수 있는 직업 중 하나라도 쓸 수 있는 아이템인지 */
export function isPlayableBase(b: ItemBase): boolean {
  return b.classes === null || b.classes.some((c) => PLAYABLE_CLASSES.includes(c));
}

/** 무작위 드랍 후보 (소모품·재료·주머니·금화는 따로 나온다) */
const DROP_IDS: readonly string[] = ITEM_BASE_IDS.filter(
  (id) =>
    ITEM_BASES[id].slot !== 'consumable' &&
    ITEM_BASES[id].slot !== 'material' &&
    ITEM_BASES[id].slot !== 'pouch' &&
    ITEM_BASES[id].slot !== 'gold' &&
    !(id in ITEM_SET_BY_BASE) &&
    !isForgeCraftBase(id) &&
    !isBookBase(id) &&
    isPlayableBase(ITEM_BASES[id]),
);
/** 전체 재료 종류 (기본 3종 + 몬스터 특색 8종 + 보스 전용 4종 = 15종) */
export const MATERIAL_IDS: readonly string[] = ITEM_BASE_IDS.filter((id) => ITEM_BASES[id].slot === 'material');
/** 상자·기본 이벤트에 나오는 공통 재료 3종 */
export const BASE_MATERIAL_IDS: readonly string[] = ['ironScrap', 'toughLeather', 'arcaneDust'];
/** 보스 처치 전용 희귀 재료 4종 */
export const BOSS_MATERIAL_IDS: readonly string[] = ['kingCrownShard', 'golemCore', 'vladChaliceShard', 'malokHeart'];
/** 보스 전용을 제외한 일반/몬스터 재료 11종 (일일 보상·유품 이벤트용) */
export const COMMON_MATERIAL_IDS: readonly string[] = MATERIAL_IDS.filter((id) => !BOSS_MATERIAL_IDS.includes(id));

/** 몬스터 종류별 고유 드랍 재료 매핑 (QA 1) */
export const MONSTER_MATERIAL: Readonly<Partial<Record<MonsterKind, string>>> = {
  goblin: 'goblinGear',
  namedGoblin: 'goblinGear',
  skeletonArcher: 'rottenBone',
  skeletonWarrior: 'rottenBone',
  ghoul: 'rottenBone',
  namedGhoul: 'rottenBone',
  rat: 'venomGland',
  spider: 'venomGland',
  slime: 'venomGland',
  wraith: 'wraithEssence',
  namedWraith: 'wraithEssence',
  cultist: 'wraithEssence',
  banshee: 'wraithEssence',
  orc: 'orcFang',
  namedOrc: 'orcFang',
  mimic: 'orcFang',
  stalker: 'orcFang',
  cursedKnight: 'cursedPlate',
  gargoyle: 'cursedPlate',
  vampireNoble: 'crimsonCrystal',
  lordValerian: 'crimsonCrystal',
  boneKing: 'kingCrownShard',
  fleshGolem: 'golemCore',
  countVlad: 'vladChaliceShard',
  hellImp: 'infernoEmber',
  hellhound: 'infernoEmber',
  magmaGolem: 'infernoEmber',
  abyssDemon: 'infernoEmber',
  ashExecutioner: 'infernoEmber',
  lordMalok: 'malokHeart',
  boltGuard: 'cursedPlate',
  candleMaid: 'crimsonCrystal',
  graveHound: 'crimsonCrystal',
  duchessIsolde: 'vladChaliceShard',
  ashShaman: 'infernoEmber',
  chainWarden: 'infernoEmber',
  emberWisp: 'infernoEmber',
  boneCaller: 'wraithEssence',
  tunnelWorm: 'venomGland',
  hollowArmor: 'cursedPlate',
  bloodBat: 'crimsonCrystal',
  ashHusk: 'infernoEmber',
  doomRinger: 'infernoEmber',
  warlordAskar: 'malokHeart',
};
const VALUABLE_IDS: readonly string[] = DROP_IDS.filter((id) => ITEM_BASES[id].slot === 'valuable');
const EQUIP_IDS: readonly string[] = DROP_IDS.filter((id) => ITEM_BASES[id].slot !== 'valuable');

/** 8등급 정렬 순서 (유물 > 네임드 > 유일한 > 전설적 > 매우 희귀 > 희귀 > 흔함 > 평범) */
export const RARITIES: readonly Rarity[] = ['plain', 'common', 'uncommon', 'rare', 'legendary', 'unique', 'named', 'artifact'];
/** 일반 드랍 테이블 등급 순서 (네임드는 네임드 개체 전용 확정 드랍) */
const DROP_RARITIES: readonly Rarity[] = ['plain', 'common', 'uncommon', 'rare', 'legendary', 'unique', 'artifact'];
export const RARITY_LABEL: Record<Rarity, string> = {
  plain: '평범',
  common: '흔함',
  uncommon: '희귀',
  rare: '매우 희귀',
  legendary: '전설적',
  unique: '유일한',
  artifact: '유물',
  named: '네임드',
};
export const RARITY_COLOR: Record<Rarity, string> = {
  plain: '#e6e6e6',
  common: '#5fd16a',
  uncommon: '#5aa0ff',
  rare: '#b978ff',
  legendary: '#ff9838',
  unique: '#ffd24a',
  artifact: '#ff4a5a',
  named: '#d470ff',
};
const RARITY_VALUE_MULT: Record<Rarity, number> = {
  plain: 1,
  common: 2,
  uncommon: 3,
  rare: 5,
  legendary: 9,
  unique: 15,
  named: 18,
  artifact: 28,
};
/**
 * 등급별 랜덤 옵션 수 [최소, 최대] (장착 장비만, 보물·가방·소모품은 없음).
 * 평범 0 · 흔함 1 · 희귀 2 · 매우 희귀 3 · 전설적 4 · 유일한 5 · 유물 5(+고유 옵션) · 네임드 3(+고유 옵션·특수 이펙트)
 */
const OPTION_COUNT: Record<Rarity, readonly [number, number]> = {
  plain: [0, 0],
  common: [1, 1],
  uncommon: [2, 2],
  rare: [3, 3],
  legendary: [4, 4],
  unique: [5, 5],
  artifact: [5, 5],
  named: [3, 3],
};
const NAMED_OPTION_COUNT: readonly [number, number] = [3, 3];

const STAT_OPTIONS: readonly OptionKey[] = ['agi', 'det', 'dex', 'str', 'int', 'vit', 'wil'];
/** 부위별 옵션 풀: 모든 장비·장신구에 행운(luck) 추가 가능 */
/** 무기에는 '모든 스탯'이 붙지 않고, 대신 '물리 공격력'(최대 3)이 붙는다 [2026-12-13 QA] */
const WEAPON_OPTIONS: readonly OptionKey[] = [...STAT_OPTIONS, 'atk', 'power', 'atkSpd', 'poise', 'crit', 'cdr', 'debuffDur', 'luck'];
const ARMOR_OPTIONS: readonly OptionKey[] = [...STAT_OPTIONS, 'all', 'hp', 'reduce', 'evade', 'debuffRes', 'cdr', 'luck'];
const JEWEL_OPTIONS: readonly OptionKey[] = [...STAT_OPTIONS, 'all', 'hp', 'power', 'reduce', 'atkSpd', 'crit', 'evade', 'cdr', 'debuffDur', 'debuffRes', 'luck'];

/** 행운 수치(0~500) → 고등급 장비 드랍률 보너스(0.00% ~ +5.00%) */
export function luckDropBonusPct(luck: number): number {
  return (Math.max(0, Math.min(LUCK_MAX, luck)) * 5) / LUCK_MAX;
}

function optionPool(slot: SlotKind): readonly OptionKey[] {
  if (slot === 'weapon') return WEAPON_OPTIONS;
  if (slot === 'ring' || slot === 'neck') return JEWEL_OPTIONS;
  return ARMOR_OPTIONS;
}

export const OPTION_NAME: Record<OptionKey, string> = {
  agi: '민첩',
  det: '탐지력',
  dex: '재주',
  str: '힘',
  int: '지능',
  vit: '활력',
  wil: '의지',
  all: '모든 스탯',
  atk: '물리 공격력',
  hp: '최대 체력',
  power: '주는 피해',
  reduce: '받는 피해',
  cdr: '쿨타임',
  atkSpd: '행동 속도',
  poise: '무력화 피해',
  crit: '치명타 피해',
  evade: '회피',
  debuffDur: '거는 디버프 지속',
  debuffRes: '받는 디버프 지속',
  extract: '탈출 충전 시간',
  potion: '물약 회복량',
  luck: '행운',
  judge: '막기 효과',
  counter: '반격 피해',
  retreat: '몸놀림 (회피)',
  killHeal: '처치 시 체력 회복',
};

/** 줄어드는 쪽이 좋은 옵션 (- 로 표시) */
const MINUS_OPTIONS: ReadonlySet<OptionKey> = new Set<OptionKey>(['reduce', 'cdr', 'debuffRes', 'extract']);
const PCT_OPTIONS: ReadonlySet<OptionKey> = new Set<OptionKey>(['power', 'reduce', 'cdr', 'atkSpd', 'poise', 'crit', 'debuffDur', 'debuffRes', 'extract', 'potion', 'counter', 'killHeal']);

export function optionText(o: ItemOption): string {
  const unit = PCT_OPTIONS.has(o.key) ? '%' : o.key === 'judge' ? '%p' : o.key === 'retreat' || o.key === 'evade' ? '%p' : '';
  return `${OPTION_NAME[o.key] ?? o.key} ${MINUS_OPTIONS.has(o.key) ? '-' : '+'}${o.value}${unit}`;
}

/**
 * QA 3-1: 장비별 고유 스탯 (추가 랜덤 옵션과 별개, 등급이 오를수록 수치가 높아진다).
 * 예: 천 바지 → 민첩, 판금 흉갑 → 활력, 마법사 모자 → 지능, 반지·목걸이·무기 포함.
 */
export const INNATE_MAX = 2;
const RARITY_INNATE_STEP: Record<Rarity, number> = {
  plain: 0,
  common: 1,
  uncommon: 2,
  rare: 3,
  legendary: 4,
  unique: 5,
  named: 5,
  artifact: 6,
};

const INNATE_STAT_BY_BASE: Readonly<Partial<Record<string, { key: StatKey; base: number }>>> = {
  // 머리
  hood: { key: 'det', base: 1 },
  wizardHat: { key: 'int', base: 1 },
  scholarCap: { key: 'int', base: 1 },
  mysticCirclet: { key: 'wil', base: 2 },
  leatherCap: { key: 'det', base: 1 },
  hornedHelm: { key: 'str', base: 1 },
  rangerHood: { key: 'det', base: 2 },
  wolfMask: { key: 'agi', base: 2 },
  plateHelm: { key: 'vit', base: 1 },
  greatHelm: { key: 'vit', base: 2 },
  knightVisor: { key: 'str', base: 2 },
  crownHelm: { key: 'wil', base: 2 },
  // 가슴
  robe: { key: 'int', base: 1 },
  paddedJacket: { key: 'vit', base: 1 },
  velvetCoat: { key: 'wil', base: 1 },
  archmageRobe: { key: 'int', base: 2 },
  leatherArmor: { key: 'agi', base: 1 },
  studdedArmor: { key: 'dex', base: 1 },
  brigandine: { key: 'vit', base: 2 },
  shadowVest: { key: 'agi', base: 2 },
  plateCuirass: { key: 'vit', base: 1 },
  chainMail: { key: 'str', base: 1 },
  fullPlate: { key: 'vit', base: 2 },
  scaleMail: { key: 'str', base: 2 },
  gothicPlate: { key: 'vit', base: 2 },
  // 다리 (천 바지 → 민첩!)
  clothPants: { key: 'agi', base: 1 },
  silkPants: { key: 'agi', base: 2 },
  linenTrousers: { key: 'wil', base: 1 },
  runicSkirt: { key: 'int', base: 2 },
  leatherPants: { key: 'agi', base: 1 },
  studdedPants: { key: 'dex', base: 1 },
  hunterLeggings: { key: 'det', base: 2 },
  curedChaps: { key: 'vit', base: 2 },
  plateGreaves: { key: 'vit', base: 1 },
  chainLeggings: { key: 'str', base: 1 },
  steelCuisses: { key: 'vit', base: 2 },
  knightGreaves: { key: 'str', base: 2 },
  // 신발
  clothShoes: { key: 'agi', base: 1 },
  softBoots: { key: 'det', base: 1 },
  velvetSlippers: { key: 'wil', base: 1 },
  arcaneBoots: { key: 'int', base: 2 },
  leatherBoots: { key: 'agi', base: 1 },
  ridingBoots: { key: 'det', base: 1 },
  stalkerBoots: { key: 'det', base: 2 },
  swiftTreads: { key: 'agi', base: 2 },
  plateSabatons: { key: 'vit', base: 1 },
  ironBoots: { key: 'str', base: 1 },
  warBoots: { key: 'str', base: 2 },
  crusaderBoots: { key: 'vit', base: 2 },
  // 손
  clothGloves: { key: 'dex', base: 1 },
  silkGloves: { key: 'int', base: 1 },
  woolMitts: { key: 'wil', base: 1 },
  runeWraps: { key: 'int', base: 2 },
  leatherGloves: { key: 'dex', base: 1 },
  studdedGloves: { key: 'str', base: 1 },
  archerBracers: { key: 'dex', base: 2 },
  assassinGloves: { key: 'agi', base: 2 },
  gauntlets: { key: 'str', base: 1 },
  chainGauntlets: { key: 'dex', base: 1 },
  steelVambraces: { key: 'str', base: 2 },
  titanGauntlets: { key: 'str', base: 2 },
  // 망토
  travelCloak: { key: 'det', base: 1 },
  shadowCloak: { key: 'agi', base: 1 },
  furCloak: { key: 'vit', base: 1 },
  velvetCape: { key: 'wil', base: 1 },
  astralMantle: { key: 'int', base: 2 },
  wolfPeltCloak: { key: 'str', base: 2 },
  knightBannerCloak: { key: 'vit', base: 2 },
  // 반지
  copperRing: { key: 'dex', base: 1 },
  silverRing: { key: 'int', base: 1 },
  goldRing: { key: 'wil', base: 1 },
  garnetRing: { key: 'str', base: 1 },
  ironRing: { key: 'vit', base: 1 },
  emeraldRing: { key: 'agi', base: 2 },
  obsidianRing: { key: 'str', base: 2 },
  rubySignet: { key: 'vit', base: 2 },
  cloverRing: { key: 'det', base: 2 },
  // 목걸이
  boneNecklace: { key: 'vit', base: 1 },
  silverAmulet: { key: 'wil', base: 1 },
  holyPendant: { key: 'int', base: 2 },
  leatherChoker: { key: 'agi', base: 1 },
  amberCharm: { key: 'det', base: 1 },
  sapphireLocket: { key: 'int', base: 2 },
  crimsonMedallion: { key: 'str', base: 2 },
  fortuneTalisman: { key: 'wil', base: 2 },
  // 특수 제작 장신구 세트 12종 고유 스탯
  kingBastionRing: { key: 'vit', base: 2 },
  knightVowRing: { key: 'str', base: 2 },
  sovereignAegisNeck: { key: 'wil', base: 3 },
  golemHeartRing: { key: 'vit', base: 2 },
  toxinPurgeRing: { key: 'wil', base: 2 },
  immortalCoreNeck: { key: 'vit', base: 3 },
  crimsonFangRing: { key: 'agi', base: 2 },
  bloodMoonRing: { key: 'int', base: 2 },
  vladChaliceNeck: { key: 'dex', base: 3 },
  goblinLuckyRing: { key: 'det', base: 2 },
  greedSeekerRing: { key: 'dex', base: 2 },
  gildedRelicNeck: { key: 'wil', base: 3 },
  // 무기
  longsword: { key: 'str', base: 1 },
  broadsword: { key: 'str', base: 2 },
  falchion: { key: 'dex', base: 1 },
  zweihander: { key: 'str', base: 2 },
  roundShield: { key: 'vit', base: 1 },
  kiteShield: { key: 'vit', base: 2 },
  greataxe: { key: 'str', base: 2 },
  handaxe: { key: 'str', base: 1 },
  dagger: { key: 'agi', base: 1 },
  shortsword: { key: 'dex', base: 1 },
  rapier: { key: 'dex', base: 2 },
  stiletto: { key: 'agi', base: 2 },
  shortbow: { key: 'agi', base: 1 },
  recurveBow: { key: 'dex', base: 1 },
  longbow: { key: 'str', base: 2 },
  crossbow: { key: 'dex', base: 2 },
  staff: { key: 'int', base: 1 },
  grimoire: { key: 'wil', base: 1 },
  crystalStaff: { key: 'int', base: 2 },
  arcaneWand: { key: 'int', base: 2 },
  ancientTome: { key: 'wil', base: 2 },
  emberWand: { key: 'int', base: 1 },
  frostWand: { key: 'wil', base: 2 },
  runicStaff: { key: 'int', base: 2 },
  archmageStaff: { key: 'int', base: 3 },
  // 보스 테마 제작 장비 11종 고유 스탯
  bossKingSword: { key: 'str', base: 2 },
  bossGolemAxe: { key: 'str', base: 3 },
  bossVladDagger: { key: 'agi', base: 3 },
  bossVladBow: { key: 'dex', base: 3 },
  bossVladTome: { key: 'int', base: 3 },
  bossKingPlate: { key: 'vit', base: 3 },
  bossGolemCoat: { key: 'agi', base: 3 },
  bossVladRobe: { key: 'int', base: 3 },
  bossMalokBlade: { key: 'str', base: 3 },
  bossMalokStaff: { key: 'int', base: 3 },
  bossMalokPlate: { key: 'vit', base: 3 },
};

function defaultInnateStat(b: ItemBase): { key: StatKey; base: number } | null {
  if (b.slot === 'valuable' || b.slot === 'bag' || b.slot === 'consumable' || b.slot === 'material' || b.slot === 'pouch' || b.slot === 'gold') return null;
  if (b.slot === 'ring') return { key: 'dex', base: 1 };
  if (b.slot === 'neck') return { key: 'wil', base: 1 };
  if (b.slot === 'weapon') return { key: 'str', base: 1 };
  if (b.material === 'plate') return { key: 'vit', base: 1 };
  if (b.material === 'leather') return { key: 'agi', base: 1 };
  return { key: 'int', base: 1 };
}

/** 아이템의 등급 비례 고유 스탯 (장비·장신구·무기 대상, 보물·배낭·소모품은 null) */
export function itemInnateStat(item: Item): { key: StatKey; value: number } | null {
  const b = ITEM_BASES[item.baseId];
  if (b === undefined) return null;
  const spec = INNATE_STAT_BY_BASE[item.baseId] ?? defaultInnateStat(b);
  if (spec === null) return null;
  // v9.8: 고유 스탯도 2까지. 평범~희귀는 1, 좋은 장비와 매우 희귀부터는 2 (장신구 정련은 체력을 올린다)
  const step = RARITY_INNATE_STEP[item.rarity] ?? 0;
  return { key: spec.key, value: step >= 3 || (step >= 1 && spec.base >= 2) ? INNATE_MAX : 1 };
}

export function itemBase(item: Item): ItemBase {
  return ITEM_BASES[item.baseId];
}

/** 겹쳐 쌓이는 것 (소모품·재료·금화) */
export function isConsumable(item: Item): boolean {
  const s = itemBase(item).slot;
  return s === 'consumable' || s === 'material' || s === 'gold';
}

/** 겹쳐 있는 개수 (소모품이 아니면 1) */
export function stackCount(item: Item): number {
  return item.count ?? 1;
}

/** 이 칸에 더 쌓을 수 있는 개수 */
export function stackRoom(item: Item): number {
  return Math.max(0, itemBase(item).stack - stackCount(item));
}

/** 같은 소모품끼리 합칠 수 있는지 */
export function canStack(a: Item, b: Item): boolean {
  return a !== b && a.baseId === b.baseId && isConsumable(a) && stackRoom(b) > 0;
}

/** src에서 into로 들어갈 만큼 옮긴다. 옮긴 개수를 돌려준다 (src가 0개가 되면 호출한 쪽이 치운다) */
export function moveStack(src: Item, into: Item): number {
  if (!canStack(src, into)) return 0;
  const moved = Math.min(stackRoom(into), stackCount(src));
  into.count = stackCount(into) + moved;
  src.count = stackCount(src) - moved;
  return moved;
}

/**
 * 목록 안의 같은 소모품을 최대 개수까지 합친 새 목록 (원본 아이템은 건드리지 않는다).
 * 창고처럼 칸이 없는 목록을 저장할 때 쓴다.
 */
export function compactStacks(items: readonly Item[]): Item[] {
  const out: Item[] = [];
  for (const it of items) {
    const copy: Item = { ...it };
    if (isConsumable(copy)) {
      for (const kept of out) if (stackCount(copy) > 0) moveStack(copy, kept);
      if (stackCount(copy) <= 0) continue;
    }
    out.push(copy);
  }
  return out;
}

export function itemTitle(item: Item): string {
  if (item.baseId === 'goldPouch') return `골드 주머니 (${stackCount(item)}G)`;
  if (isVoidPouch(item)) {
    const baseName = itemBase(item).name;
    if (item.sealed !== null && item.sealed !== undefined) return `${baseName} [봉인: ${itemName(item.sealed)}]`;
    return `${baseName} (비어 있음)`;
  }
  if (item.baseId === 'dungeonGold') return `금화 ${stackCount(item)}골드`;
  if (isConsumable(item)) return `${itemBase(item).name} ×${stackCount(item)}`;
  const enh = enhanceLevelOf(item);
  const enhTag = enh > 0 ? ` +${enh}` : '';
  const art = artifactOf(item);
  if (art !== null) return `[유물] ${art.name}${enhTag}`;
  if (item.name !== undefined) return `[네임드] ${item.name}${enhTag}`;
  if (itemBase(item).slot === 'valuable') return `[${RARITY_LABEL[item.rarity]}] ${itemBase(item).name} (보물)`;
  return `[${RARITY_LABEL[item.rarity]}] ${itemBase(item).name}${enhTag}`;
}

/** 표시 이름 (유물·네임드는 고유 이름) */
export function itemName(item: Item): string {
  return artifactOf(item)?.name ?? item.name ?? itemBase(item).name;
}

/** 가치(골드). 소모품은 개수만큼 */
export function itemValue(item: Item): number {
  if (item.baseId === 'goldPouch') return 0;
  if (isVoidPouchBase(item.baseId)) return itemBase(item).value;
  if (item.baseId === 'dungeonGold') return stackCount(item);
  const enh = enhanceLevelOf(item);
  const inf = infusionOf(item);
  return itemBase(item).value * RARITY_VALUE_MULT[item.rarity] * stackCount(item) + enh * 60 + (inf !== null ? 120 : 0);
}

/** 기본 정보 한 줄 + 옵션 줄들 */
export function itemLines(item: Item): string[] {
  const b = itemBase(item);
  if (b.slot === 'pouch') {
    if (isVoidPouch(item)) {
      const def = voidPouchOf(item.baseId);
      const capLine = `공허 주머니 (${b.w}×${b.h}) · ${def?.capLabel ?? ''}`;
      if (item.sealed !== null && item.sealed !== undefined) {
        return [
          capLine,
          `◆ 봉인 중: ${itemTitle(item.sealed)}`,
          ...itemLines(item.sealed).slice(0, 4),
          '사망 시 주머니 소멸 · 봉인 아이템 창고 자동 보존 / 탈출 시 주머니 유지',
        ];
      }
      return [
        capLine,
        b.desc,
        '던전에서 가방·상자 물건을 끌어다 놓거나 상세 버튼으로 1개 봉인',
        '사망 시 주머니 소멸 · 봉인 아이템 창고 자동 보존 / 탈출 시 주머니 유지',
      ];
    }
    return [`장비 전용 칸 · ${stackCount(item)} 골드`, b.desc, '가방 칸을 차지하지 않는다 · 입장 전 충전 불가 · 탈출 시 합산 · 사망 시 소실'];
  }
  if (b.slot === 'gold') {
    return [`금화 · ${stackCount(item)} 골드`, b.desc];
  }
  if (b.slot === 'consumable') {
    return [`소모품 · 개당 ${b.value}골드 · ${stackCount(item)}/${b.stack}개`, b.desc, '같은 소모품 위에 끌어다 놓으면 합쳐진다'];
  }
  if (b.slot === 'material') {
    return [`재료 · 개당 ${b.value}골드 · ${stackCount(item)}/${b.stack}개`, b.desc, '같은 재료 위에 끌어다 놓으면 합쳐진다'];
  }
  if (b.slot === 'bag') {
    const [c, r] = BAG_DIMS[item.rarity];
    return [`가방 · 담는 양 ${c * r} · ${itemValue(item)}골드`, '장비의 가방 칸에 끼우면 가방이 커진다 (가방 없음: 30)', '능력치는 오르지 않는다 · 등급이 높을수록 크다 (35 ~ 72칸)'];
  }
  if (b.slot === 'valuable') return bookLines(item, itemValue(item)) ?? [`보물 · ${itemValue(item)}골드`, '팔면 골드가 된다 (상인에게 판다)'];
  const enh = enhanceLevelOf(item);
  const cat = forgeCategoryOfSlot(b.slot);
  const head = [SLOT_LABEL[b.slot]];
  if (b.material !== null) head.push(MATERIAL_LABEL[b.material]);
  if (b.armor > 0) head.push(`방어도 ${b.armor}`);
  if (b.damage > 0) {
    const wdef = isWeaponId(item.baseId) ? WEAPONS[item.baseId] : undefined;
    const isMagic = wdef?.dmgType === 'magic';
    const wDmg = b.damage + (cat === 'weapon' ? enh : 0);
    head.push(`${isMagic ? '마법' : '물리'} 피해 ${wDmg}${cat === 'weapon' && enh > 0 ? ` (+${enh})` : ''}`);
    if (wdef !== undefined) {
      const spd = wdef.speedPct ?? 0;
      if (spd > 0) head.push(`속도 +${spd}%`);
      else if (spd < 0) head.push(`속도 ${spd}%`);
      else if (wdef.bow === true) head.push('속도 보통');
      if (wdef.guardPct > 0) head.push(`받는 피해 -${wdef.guardPct}%`);
    }
  }
  head.push(`${itemValue(item)}골드`);
  const lines = [head.join(' · ')];
  if (isWeaponId(item.baseId)) lines.push(`기본 공격 · ${WEAPON_SHAPES[item.baseId].tag}`);
  const innate = itemInnateStat(item);
  if (innate !== null) lines.push(`고유 스탯 · ${STAT_NAMES[innate.key]} +${innate.value}`);
  if (b.material === 'plate') lines.push(`판금: 민첩 -${PLATE_AGI_PENALTY} · 행동 속도 -${PLATE_SPEED_PENALTY_PCT}%`);
  const art = artifactOf(item);
  if (art !== null) lines.push(`전용 유물 · ${itemBase(item).name}`);
  else if (item.name !== undefined) lines.push(`네임드 · ${itemBase(item).name}`);
  for (const o of item.options) lines.push(optionText(o));
  if (art !== null) lines.push(`◆ 유물 패시브 (${art.passiveName}): ${art.passiveDesc}`);
  else if (item.unique !== null) lines.push(`◆ ${optionText(item.unique)}`);
  const setDef = jewelSetOfBase(item.baseId);
  if (setDef !== null) lines.push(`◆ ${setDef.name} 세트 (3부위: ${setDef.effectName} — ${setDef.effectDesc})`);
  const craftDef = forgeCraftOfBase(item.baseId);
  if (craftDef !== null) lines.push(`◆ 보스 제작 (${craftDef.bossName} · ${craftDef.traitName}): ${craftDef.traitDesc}`);
  if (enh > 0 && cat !== null) {
    const eff = cat === 'weapon' ? `기본 피해 +${enh}` : cat === 'armor' ? `받는 피해 감소 +${enh}%` : `고유 스탯 +${enh}`;
    lines.push(`대장간 정련 +${enh}: ${eff}`);
  }
  const inf = infusionOf(item);
  if (inf !== null) {
    lines.push(`◆ ${inf.name} (${inf.materialName}): ${inf.desc}`);
  }
  if ((item.rerollCount ?? 0) > 0) lines.push(`옵션 재감정: ${item.rerollCount}/3회`);
  return lines;
}

/** 드랍을 굴리는 데 필요한 것. GameState가 그대로 맞고, 상점처럼 판 밖에서 굴릴 때는 따로 만든다 */
export interface LootCtx {
  lootRng: number;
  nextItemId: number;
  phaseIdx: number;
  /** 나이트메어 던전은 등급 분포가 좋다 (상점 등 판 밖에서는 없음) */
  difficulty?: Difficulty;
  /** 행운 수치 (GameState 전달 시 hero.gear.luck 자동 반영) */
  luck?: number;
  hero?: { gear: { luck: number } };
  /** 던전 층과 변수 (v5.0) */
  floor?: number;
  run?: RunInfo;
}

export function makeItem(state: LootCtx, baseId: string, rarity: Rarity = 'plain', count = 1): Item {
  const stackable = ITEM_BASES[baseId].stack > 1;
  const it: Item = { id: state.nextItemId++, baseId, rarity: stackable ? 'plain' : rarity, options: [], unique: null };
  if (stackable) {
    const minCount = baseId === 'goldPouch' ? 0 : 1;
    it.count = Math.max(minCount, Math.min(ITEM_BASES[baseId].stack, count));
  }
  return it;
}

/** 저장된 아이템을 새 판에 들여올 때 id만 새로 붙인다 */
export function cloneItem(state: LootCtx, it: Item): Item {
  const copy: Item = { id: state.nextItemId++, baseId: it.baseId, rarity: it.rarity, options: it.options.map((o) => ({ ...o })), unique: it.unique === null ? null : { ...it.unique } };
  if (it.count !== undefined) copy.count = it.count;
  if (it.name !== undefined) copy.name = it.name;
  if (it.artifactId !== undefined) copy.artifactId = it.artifactId;
  if (it.rerollCount !== undefined && it.rerollCount > 0) copy.rerollCount = it.rerollCount;
  if (it.enhance !== undefined && it.enhance > 0) copy.enhance = it.enhance;
  if (it.infusion !== undefined) copy.infusion = it.infusion;
  if (it.book !== undefined) copy.book = it.book;
  if (it.sealed !== undefined && it.sealed !== null && isVoidPouchBase(it.baseId) && !isVoidPouchBase(it.sealed.baseId)) {
    copy.sealed = cloneItem(state, it.sealed);
  }
  return copy;
}

// ---- 드랍 ------------------------------------------------------------------

function lootRandom(state: LootCtx): number {
  const holder = { rng: state.lootRng };
  const v = rngNext(holder);
  state.lootRng = holder.rng;
  return v;
}

export function lootInt(state: LootCtx, lo: number, hi: number): number {
  return lo + Math.floor(lootRandom(state) * (hi - lo + 1));
}

function luckOf(state: LootCtx): number {
  const v = state.luck ?? state.hero?.gear?.luck ?? 0;
  return Math.max(0, Math.min(LUCK_MAX, Math.floor(v)));
}

function capRarityForDifficulty(r: Rarity, diff?: Difficulty): Rarity {
  if (diff === 'nightmare' || r === 'named') return r;
  return DROP_RARITIES.indexOf(r) > DROP_RARITIES.indexOf('legendary') ? 'legendary' : r;
}

function rollRarity(state: LootCtx, floor: Rarity): Rarity {
  const r = lootInt(state, 0, 999);
  const shift = state.phaseIdx + lootShift(state);
  const nm = state.difficulty === 'nightmare';
  // 행운 0~500 → 고등급(매우 희귀 이상) 드랍률 0.0% ~ +5.0% (0~50 permille)
  const luckPts = Math.floor((luckOf(state) * 50) / LUCK_MAX);
  // v0.67: 유물은 나이트메어 보스(1.5%) · 숨겨진 상자(1%) · 잠긴 방 금고(0.5%) · 암시장 상자에서만 드랍 (그 외 0%)
  const artifact = 0;
  // v1.9 밸런스: 고등급 드랍을 낮춘다 (예전 나이트메어 고유 22+4p · 전설 60+10p · 매우 희귀 155+14p / 일반 전설 3+p · 매우 희귀 80+10p · 희귀 195+12p)
  const unique = nm ? 13 + shift * 3 + Math.floor(luckPts * 0.14) : 0;
  const legendary = nm ? 38 + shift * 7 + Math.floor(luckPts * 0.24) : 1 + Math.floor(shift / 2) + Math.floor(luckPts * 0.1);
  const rare = nm
    ? 115 + shift * 10 + (luckPts - Math.floor(luckPts * 0.14) - Math.floor(luckPts * 0.24))
    : 52 + shift * 7 + (luckPts - Math.floor(luckPts * 0.1));
  const uncommon = (nm ? 235 : 170) + (nm ? 0 : shift * 10);
  const common = nm ? 290 : 340;
  let rarity: Rarity =
    r < artifact
      ? 'artifact'
      : r < artifact + unique
        ? 'unique'
        : r < artifact + unique + legendary
          ? 'legendary'
          : r < artifact + unique + legendary + rare
            ? 'rare'
            : r < artifact + unique + legendary + rare + uncommon
              ? 'uncommon'
              : r < artifact + unique + legendary + rare + uncommon + common
                ? 'common'
                : 'plain';
  const effFloor = capRarityForDifficulty(floor === 'named' ? 'rare' : floor, state.difficulty);
  if (DROP_RARITIES.indexOf(rarity) < DROP_RARITIES.indexOf(effFloor)) rarity = effFloor;
  const out = capRarityForDifficulty(rarity, state.difficulty);
  return out === 'artifact' ? 'unique' : out;
}

export const OPTION_MAX: Partial<Record<OptionKey, number>> = {
  // v9.8: 장비 하나가 올리는 스탯은 2까지 (예전 3)
  agi: 2,
  det: 2,
  dex: 2,
  str: 2,
  int: 2,
  vit: 2,
  wil: 2,
  all: 1,
  atk: 2,
  power: 15,
  reduce: 15,
  cdr: 15,
  atkSpd: 15,
  poise: 15,
  crit: 15,
  debuffDur: 15,
  debuffRes: 15,
  counter: 15,
  killHeal: 1,
  hp: 20,
  evade: 5,
  luck: 75,
  retreat: 15,
  judge: 30,
};

/** 없앤 옵션(v9.8)은 비슷한 값의 다른 옵션으로 바꾼다: 물약 회복량 → 최대 체력 · 탈출 충전 시간 → 회피 */
const GONE: Partial<Record<OptionKey, (v: number) => ItemOption>> = {
  potion: (v) => ({ key: 'hp', value: 4 + Math.floor(v / 2) }),
  extract: (v) => ({ key: 'evade', value: 1 + Math.floor(v / 6) }),
};
/** 저장된 옵션 목록에서 없앤 옵션을 바꾼다 (바꾼 옵션이 이미 있으면 버린다) */
export function swapGone(list: readonly ItemOption[]): ItemOption[] {
  const out = list.filter((o) => GONE[o.key] === undefined).map((o) => ({ ...o }));
  for (const o of list) {
    const to = GONE[o.key]?.(o.value);
    if (to !== undefined && !out.some((x) => x.key === to.key)) out.push(to);
  }
  return out;
}

export function clampOption(o: ItemOption): ItemOption {
  const max = OPTION_MAX[o.key];
  return max === undefined ? o : { key: o.key, value: Math.max(1, Math.min(max, o.value)) };
}

function optionValue(state: LootCtx, key: OptionKey, tier: number): number {
  const v = optionRoll(state, key, tier);
  return clampOption({ key, value: v }).value;
}

function optionRoll(state: LootCtx, key: OptionKey, tier: number): number {
  switch (key) {
    case 'all':
      return 1;
    case 'atk':
      return lootInt(state, 1, Math.min(2, 1 + tier));
    case 'hp':
      return lootInt(state, 3 + 2 * tier, 6 + 4 * tier);
    case 'power':
      return lootInt(state, 1 + tier, 3 + 2 * tier);
    case 'reduce':
      return lootInt(state, 1 + tier, 2 + tier);
    case 'cdr':
      return lootInt(state, 1, 2 + tier);
    case 'atkSpd':
      return lootInt(state, 1 + tier, 2 + 2 * tier);
    case 'poise':
    case 'crit':
    case 'debuffDur':
    case 'debuffRes':
      return lootInt(state, 3 + 2 * tier, 6 + 3 * tier);
    case 'evade':
      return lootInt(state, 1, Math.min(5, 1 + Math.floor(tier / 2)));
    case 'luck': {
      const t = Math.max(1, Math.min(6, tier));
      return lootInt(state, 6 + t * 7, 14 + t * 10);
    }
    case 'judge':
      return lootInt(state, 10, 20);
    case 'counter':
      return lootInt(state, 8, 15);
    case 'retreat':
      return lootInt(state, 5, 12);
    case 'killHeal':
      return 1;
    default:
      return lootInt(state, tier >= 3 ? 2 : 1, Math.min(2, 1 + tier));
  }
}

/** 전용 유물 1종을 생성한다 (고유 이름 + 발동형 패시브 + 5랜덤 옵션) */
export function makeArtifactItem(state: LootCtx, forcedId?: ArtifactId): Item {
  const aid = forcedId ?? ARTIFACT_IDS[lootInt(state, 0, ARTIFACT_IDS.length - 1)];
  const def = ARTIFACTS[aid];
  const slot = ITEM_BASES[def.baseId].slot;
  const item: Item = { id: state.nextItemId++, baseId: def.baseId, rarity: 'artifact', options: [], unique: null, name: def.name, artifactId: aid };
  const keys = [...optionPool(slot)];
  const [lo, hi] = OPTION_COUNT.artifact;
  const count = Math.min(5, lootInt(state, lo, hi));
  for (let i = 0; i < count && keys.length > 0; i++) {
    const key = keys.splice(lootInt(state, 0, keys.length - 1), 1)[0];
    item.options.push({ key, value: optionValue(state, key, key === 'luck' ? 6 : 4) });
  }
  return item;
}

/** 무작위 드랍 한 번에 서적이 나올 확률 (천분율, 난이도별) */
// v1.9 밸런스: 서적이 너무 안 나와 루즈하던 것 → 약 2배 (예전 일반 25 · 나이트메어 40)
const BOOK_DROP_PER_MILLE: Record<Difficulty, number> = { normal: 55, nightmare: 75 };

/** 서적 아이템 하나 (가중치 뽑기) */
/** v1.0 2-2: 던전 서적은 봉인된 채로 나온다 (등급만 보인다 · 내용은 해독가가 정한다). 뽑기 가중치·난수 소비는 예전과 같다 */
export function makeBookItem(state: LootCtx, roll: number): Item {
  const t = bookTargetAt(roll);
  const it = makeItem(state, SEALED_BOOK, 'plain');
  it.rarity = bookRarity(t.level);
  return it;
}

/** pool: any 전부 · valuable 보물만 · equip 장비만 (유물은 나이트메어 보스·숨겨진 상자 전용 롤에서만 등장) */
export function rollItem(state: LootCtx, floor: Rarity = 'plain', pool: 'any' | 'valuable' | 'equip' = 'any'): Item {
  // 모험가 서적: 던전 드랍에서만 (difficulty가 없는 상점 등에서는 나오지 않는다)
  if (pool !== 'equip' && state.difficulty !== undefined && lootInt(state, 0, 999) < BOOK_DROP_PER_MILLE[state.difficulty]) {
    return makeBookItem(state, lootInt(state, 0, bookWeightTotal() - 1));
  }
  const rarity = rollRarity(state, floor);
  if (rarity === 'artifact') {
    if (pool === 'valuable') return rollItemOf(state, VALUABLE_IDS, 'unique');
    return makeArtifactItem(state);
  }
  const ids = pool === 'valuable' ? VALUABLE_IDS : pool === 'equip' ? EQUIP_IDS : DROP_IDS;
  return rollItemOf(state, ids, rarity);
}

/** 조건에 맞는 아이템 베이스 id 목록 (상인 판매 목록 등) */
export function baseIdsWhere(pred: (b: ItemBase) => boolean): string[] {
  return ITEM_BASE_IDS.filter((id) => pred(ITEM_BASES[id]));
}

/** 정해진 베이스 목록에서 정해진 등급으로 하나 (등급에 맞는 랜덤 옵션 포함). count: 옵션 수 [최소, 최대]를 바꿀 때 */
/** 기존 장비의 랜덤 옵션만 등급에 맞춰 새로 굴린다 (고유 스탯·유물 패시브·세트 유지, 직전과 완전 동일 방지) */
export function rerollItemOptions(state: LootCtx, item: Item): ItemOption[] {
  const b = ITEM_BASES[item.baseId];
  if (b === undefined) return item.options.map((o) => ({ ...o }));
  const count = Math.max(0, Math.min(5, item.options.length));
  if (count === 0) return [];
  const rawTier = Math.max(0, DROP_RARITIES.indexOf(item.rarity === 'named' ? 'legendary' : item.rarity));
  const statTier = item.rarity === 'artifact' ? 4 : Math.min(4, Math.max(0, Math.round((rawTier * 4) / 6)));
  const prevSig = item.options.map((o) => `${o.key}:${o.value}`).join(',');
  let best: ItemOption[] = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const keys = [...optionPool(b.slot)];
    const rolled: ItemOption[] = [];
    for (let i = 0; i < count && keys.length > 0; i++) {
      const key = keys.splice(lootInt(state, 0, keys.length - 1), 1)[0];
      rolled.push({ key, value: optionValue(state, key, key === 'luck' ? rawTier : statTier) });
    }
    best = rolled;
    if (rolled.map((o) => `${o.key}:${o.value}`).join(',') !== prevSig) break;
  }
  return best;
}

export function rollItemOf(state: LootCtx, ids: readonly string[], rarity: Rarity, count0?: readonly [number, number]): Item {
  if (rarity === 'artifact') {
    const isEquip = (id: string): boolean => {
      const sl = ITEM_BASES[id]?.slot;
      return sl !== undefined && sl !== 'valuable' && sl !== 'bag' && sl !== 'consumable' && sl !== 'material' && sl !== 'pouch' && sl !== 'gold';
    };
    if (!ids.some(isEquip)) return rollItemOf(state, ids, 'unique', count0);
    const matching = ARTIFACT_IDS.filter((aid) => ids.includes(ARTIFACTS[aid].baseId));
    const pool = matching.length > 0 ? matching : ARTIFACT_IDS;
    return makeArtifactItem(state, pool[lootInt(state, 0, pool.length - 1)]);
  }
  const rawTier = Math.max(0, DROP_RARITIES.indexOf(rarity === 'named' ? 'legendary' : rarity));
  const statTier = Math.min(4, Math.max(0, Math.round((rawTier * 4) / 6)));
  const baseId = ids[lootInt(state, 0, ids.length - 1)];
  const item: Item = { id: state.nextItemId++, baseId, rarity, options: [], unique: null };
  const slot = ITEM_BASES[baseId].slot;
  if (slot === 'valuable' || slot === 'bag' || slot === 'consumable' || slot === 'material' || slot === 'pouch' || slot === 'gold') return item;
  const [lo, hi] = count0 ?? OPTION_COUNT[rarity];
  const count = Math.min(5, lootInt(state, lo, hi));
  const keys = [...optionPool(slot)];
  for (let i = 0; i < count && keys.length > 0; i++) {
    const key = keys.splice(lootInt(state, 0, keys.length - 1), 1)[0];
    item.options.push({ key, value: optionValue(state, key, key === 'luck' ? rawTier : statTier) });
  }
  return item;
}

function bump(r: Rarity): Rarity {
  const idx = DROP_RARITIES.indexOf(r === 'named' ? 'legendary' : r);
  return DROP_RARITIES[Math.min(DROP_RARITIES.length - 1, Math.max(0, idx) + 1)];
}

function maybeMaterial(state: GameState, pct: number, max: number, out: Item[], fixedId?: string): void {
  if (pct <= 0 || lootInt(state, 0, 99) >= pct) return;
  const id = fixedId ?? BASE_MATERIAL_IDS[lootInt(state, 0, BASE_MATERIAL_IDS.length - 1)];
  if (id === undefined || ITEM_BASES[id] === undefined) return;
  out.push(makeItem(state, id, 'plain', lootInt(state, 1, max)));
}

function maybeKey(state: GameState, pct: number, out: Item[]): void {
  if (pct > 0 && lootInt(state, 0, 99) < pct) out.push(makeItem(state, 'key'));
}

function maybeGold(state: GameState, pct: number, lo: number, hi: number, out: Item[]): void {
  if (pct > 0 && lootInt(state, 0, 99) < pct) {
    out.push(makeItem(state, 'dungeonGold', 'common', lootInt(state, lo, hi)));
  }
}

/**
 * 보물상자 내용물 (처음 열 때 정해진다).
 * 잠긴 방 상자는 레어 이상 3~4개, 숨겨진 상자는 유니크 1개 확정 + 레어 이상 3개.
 */
export function rollChestItems(state: GameState, c?: Container, bonusPct = 0): Item[] {
  const items: Item[] = [];
  const nm = state.difficulty === 'nightmare';
  const luckBonus = Math.floor(luckDropBonusPct(luckOf(state)));
  if (c?.tier === 'hidden') {
    const hr = lootInt(state, 0, 99);
    if (nm) {
      if (hr < 1) items.push(makeArtifactItem(state));
      else if (hr < 22 + luckBonus) items.push(rollItemOf(state, EQUIP_IDS, 'unique'));
      else items.push(rollItemOf(state, EQUIP_IDS, 'legendary'));
    } else {
      items.push(rollItemOf(state, EQUIP_IDS, hr < 5 + Math.floor(luckBonus / 2) ? 'legendary' : 'rare'));
    }
    for (let i = 0; i < 3; i++) items.push(rollItem(state, 'uncommon', 'any'));
    items.push(rollItem(state, 'rare', 'valuable'));
    maybeKey(state, 35, items);
    maybeMaterial(state, 100, 4, items);
    maybeGold(state, 100, 50, 90, items);
    return items;
  }
  if (c?.tier === 'vault') {
    const n = lootInt(state, 3, 4);
    // 나이트메어 잠긴 방 금고에서만 낮은 확률(0.5% = 5/1000)로 전용 유물 드랍
    const vaultArt = nm && lootInt(state, 0, 999) < 5;
    const maxR: Rarity = nm ? 'unique' : 'legendary';
    for (let i = 0; i < n; i++) {
      if (i === 0 && vaultArt) {
        items.push(makeArtifactItem(state));
        continue;
      }
      const it = rollItem(state, nm ? 'rare' : 'uncommon', 'any');
      const upPct = nm ? 10 + luckBonus : 4 + Math.floor(luckBonus / 2);
      const bumped = capRarityForDifficulty(bump(it.rarity), state.difficulty);
      const capped: Rarity = bumped === 'artifact' ? 'unique' : bumped;
      items.push(lootInt(state, 0, 99) < upPct && it.rarity !== maxR ? rerollAt(state, it, capped) : it);
    }
    maybeKey(state, 10, items);
    maybeMaterial(state, 100, 3, items);
    maybeGold(state, 100, 35, 65, items);
    return items;
  }
  const n = lootInt(state, CHEST_ITEM_MIN, CHEST_ITEM_MAX) + (bonusPct > 0 && lootInt(state, 0, 99) < bonusPct ? 1 : 0);
  for (let i = 0; i < n; i++) items.push(rollItem(state));
  if (lootInt(state, 0, 99) < CHEST_POTION_PCT) items.push(makeItem(state, 'potion'));
  maybeKey(state, state.difficulty === 'nightmare' ? 4 : 2, items);
  maybeMaterial(state, state.difficulty === 'nightmare' ? 45 : 30, 2, items);
  if (state.difficulty === 'nightmare') maybeGold(state, 70, 14, 34, items);
  else maybeGold(state, 65, 8, 22, items);
  return items;
}

/** 저주받은 행운(v1.3): 장비마다 25% 확률로 한 등급 위 */
export function cursedLuckBump(state: GameState, items: Item[]): number {
  let n = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!EQUIP_IDS.includes(it.baseId) || lootInt(state, 0, 99) >= 25) continue;
    const up = capRarityForDifficulty(bump(it.rarity), state.difficulty);
    if (up === 'artifact' || up === it.rarity) continue;
    items[i] = rerollAt(state, it, up);
    n++;
  }
  return n;
}

/** 봉인된 서적 하나 (도굴꾼) */
export function rollSealedBook(state: LootCtx): Item {
  return makeBookItem(state, lootInt(state, 0, bookWeightTotal() - 1));
}

function rerollAt(state: LootCtx, it: Item, rarity: Rarity): Item {
  return rollItemOf(state, [it.baseId], rarity);
}

export function namedItem(state: LootCtx, loot: NamedLoot): Item {
  const it = rollItemOf(state, [loot.baseId], 'named', NAMED_OPTION_COUNT);
  it.unique = { key: loot.unique.key, value: loot.unique.value };
  it.name = loot.title;
  return it;
}

/**
 * 몬스터 시체에 남는 것. 등급이 높을수록 더 많이·더 좋게.
 */
export function monsterLoot(state: GameState, m: Monster): Item[] {
  if (m.kind === 'rival') return [];
  const def = defOf(state, m);
  const items: Item[] = [];
  const themeMat = MONSTER_MATERIAL[m.kind];
  if (m.kind === 'stalker') {
    const out = [rollItem(state, 'rare'), rollItem(state, 'rare'), rollItem(state, 'uncommon', 'valuable')];
    maybeMaterial(state, 100, 2, out, themeMat);
    maybeGold(state, 100, 35, 60, out);
    return out;
  }
  if (def.named !== undefined) {
    items.push(namedItem(state, def.named), rollItem(state, 'rare'));
    maybeKey(state, 25, items);
    maybeMaterial(state, 100, 4, items, themeMat);
    maybeGold(state, 100, 40, 70, items);
    return items;
  }
  if (def.boss === true) {
    const nm = state.difficulty === 'nightmare';
    const lb = Math.floor(luckDropBonusPct(luckOf(state)));
    const br = lootInt(state, 0, 999);
    if (nm) {
      if (br < deepRelic(15, deepOf(state))) items.push(makeArtifactItem(state));
      else if (br < 180 + lb * 10) items.push(rollItemOf(state, EQUIP_IDS, 'unique'));
      else if (br < 450 + lb * 10) items.push(rollItemOf(state, EQUIP_IDS, 'legendary'));
      else items.push(rollItemOf(state, EQUIP_IDS, 'rare'));
    } else {
      items.push(rollItemOf(state, EQUIP_IDS, br < 50 + Math.floor(lb / 2) * 10 ? 'legendary' : 'rare'));
    }
    for (let i = 0; i < 2; i++) items.push(rollItem(state, 'uncommon', 'any'));
    items.push(rollItem(state, 'rare', 'valuable'));
    maybeKey(state, 50, items);
    maybeMaterial(state, 100, 5, items);
    if (themeMat !== undefined) items.push(makeItem(state, themeMat, 'plain', nm ? 2 : 1));
    maybeGold(state, 100, 70, 120, items);
    return items;
  }
  if (m.kind === 'mimic') {
    const n = lootInt(state, 3, 4);
    for (let i = 0; i < n; i++) items.push(rollItem(state, 'uncommon'));
    maybeKey(state, 10, items);
    maybeMaterial(state, 65, 2, items, themeMat);
    maybeGold(state, 100, 20, 40, items);
    return items;
  }
  if (m.tier === 'nightmare') {
    items.push(rollItem(state, 'rare'), rollItem(state, 'rare'), rollItem(state, 'uncommon', 'valuable'));
    maybeKey(state, 8, items);
    maybeMaterial(state, 75, 3, items, themeMat);
    maybeGold(state, 100, 25, 45, items);
    return items;
  }
  if (m.tier === 'elite') {
    items.push(rollItem(state, 'uncommon'));
    if (lootInt(state, 0, 99) < 40) items.push(rollItem(state));
    maybeKey(state, 3, items);
    maybeMaterial(state, 55, 2, items, themeMat);
    maybeGold(state, 85, 14, 28, items);
    return items;
  }
  if (lootInt(state, 0, 99) < MONSTER_DROP_PCT) items.push(rollItem(state));
  if (lootInt(state, 0, 99) < MONSTER_DROP_PCT / 2) items.push(rollItem(state));
  maybeMaterial(state, 32, 1, items, themeMat);
  if (state.difficulty === 'nightmare') maybeGold(state, 65, 8, 18, items);
  else maybeGold(state, 55, 4, 12, items);
  return items;
}

/** 이벤트 보상용: 정해진 등급 이상 아이템 n개 */
export function rewardItems(state: GameState, n: number, floor: Rarity, pool: 'any' | 'valuable' | 'equip' = 'any'): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < n; i++) out.push(rollItem(state, floor, pool));
  return out;
}
