// 도감과 업적 (v6.4). 판에서 한 일(sim/deeds.ts)과 만난 것을 저장 데이터에 모은다. 화면은 render/codexUi.ts.
import { DEEP_MAX, deepAfter, deepDone, deepKey, deepOpen } from './sim/deep';
import { GOALS, type GoalId } from './sim/goals';
import { isRoomKind, ROOM_KINDS, type RoomKind } from './sim/rooms';
import { SITE_INFO } from './sim/sites';
import {
  CASTLE_BOSS_KINDS,
  CASTLE_MONSTER_KIND_LIST,
  CASTLE_NAMED_KINDS,
  BOSS_KINDS,
  INFERNO_BOSS_KINDS,
  INFERNO_MONSTER_KIND_LIST,
  INFERNO_NAMED_KINDS,
  MONSTERS,
  MONSTER_KIND_LIST,
  NAMED_KINDS,
  type DungeonTheme,
  type MonsterKind,
} from './sim/data';
import { ARTIFACT_IDS } from './sim/artifacts';
import { TILE_CRACK } from './sim/constants';
import type { DeedId } from './sim/deeds';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_OIL, G_PILLAR, G_PIT, G_SPIKE, G_STAIRS, LAST_FLOOR } from './sim/ground';
import { LESSONS, type LessonId } from './sim/lessons';
import { fullPact, PACT_IDS, PACT_KINDS, PACTS, type PactId, type PactKind } from './sim/pacts';
import { contractMet, MUTATORS, type MutatorId } from './sim/run';
import { WEAPON_SHAPES } from './sim/shapes';
import { torchAhead } from './sim/torch';
import type { GameState, Item } from './sim/types';
import { hasLineOfSight, isVisible } from './sim/vision';

/** 판 끝에 한 번 세는 것 */
type EndId = 'esc' | 'esc3' | 'esc3dungeon' | 'esc3castle' | 'esc3inferno' | 'night' | 'deep_dungeon' | 'deep_castle' | 'deep_inferno' | 'edge' | 'sober' | 'bare' | 'task' | 'duo';
type CountId = DeedId | EndId | `les_${LessonId}`;

export interface Records {
  /** 한 일의 횟수 (deeds.ts + 판 끝) */
  d: Partial<Record<CountId, number>>;
  /** 종류별 처치 수 */
  k: Partial<Record<MonsterKind, number>>;
  /** 발견한 것: m:몬스터 · b:보스 단계 · w:무기 · a:유물 · n:이름난 장비 · s:장치 · u:겪은 변수 · p:맺은 맹약 · q:완성한 갈래 */
  seen: string[];
  /** 보상을 받은 업적 */
  got: string[];
  /** 달고 있는 칭호 (업적 id) */
  title?: string;
}
export const emptyRecords = (): Records => ({ d: {}, k: {}, seen: [], got: [] });

// ---- 몬스터 -------------------------------------------------------------------

export const MON_PAGES: Readonly<Record<DungeonTheme, readonly MonsterKind[]>> = {
  dungeon: [...MONSTER_KIND_LIST, 'mimic', 'stalker', ...NAMED_KINDS, ...BOSS_KINDS],
  castle: [...CASTLE_MONSTER_KIND_LIST, ...CASTLE_NAMED_KINDS, ...CASTLE_BOSS_KINDS],
  inferno: [...INFERNO_MONSTER_KIND_LIST, ...INFERNO_NAMED_KINDS, ...INFERNO_BOSS_KINDS],
};
const ALL_MON: readonly MonsterKind[] = [...MON_PAGES.dungeon, ...MON_PAGES.castle, ...MON_PAGES.inferno];
const BOSSES: readonly MonsterKind[] = [...BOSS_KINDS, ...CASTLE_BOSS_KINDS, ...INFERNO_BOSS_KINDS];
const NAMEDS: readonly MonsterKind[] = [...NAMED_KINDS, ...CASTLE_NAMED_KINDS, ...INFERNO_NAMED_KINDS];

/** 연구에 필요한 처치 수: [대응법과 공격, 정확한 수치] */
export function researchNeed(kind: MonsterKind): readonly [number, number] {
  if (MONSTERS[kind].named !== undefined) return [1, 2];
  if (MONSTERS[kind].boss === true || kind === 'mimic' || kind === 'stalker') return [1, 3];
  return [3, 10];
}
/** 0 모름 · 1 만났다 · 2 대응법까지 · 3 연구 완료 */
export function researchLevel(r: Records, kind: MonsterKind): 0 | 1 | 2 | 3 {
  const n = r.k[kind] ?? 0;
  const [a, b] = researchNeed(kind);
  if (n >= b) return 3;
  if (n >= a) return 2;
  return n > 0 || r.seen.includes(`m:${kind}`) ? 1 : 0;
}

// ---- 장비 --------------------------------------------------------------------

export const WEAPON_LIST: readonly string[] = Object.keys(WEAPON_SHAPES);
export const NAMED_LIST = NAMEDS;

/** 손에 넣은 장비를 도감 이름으로 */
function itemMarks(items: Iterable<Item | null | undefined>): string[] {
  const out: string[] = [];
  for (const it of items) {
    if (it === null || it === undefined) continue;
    if (it.artifactId !== undefined) out.push(`a:${it.artifactId}`);
    else {
      if (Object.prototype.hasOwnProperty.call(WEAPON_SHAPES, it.baseId)) out.push(`w:${it.baseId}`);
      const by = it.name === undefined ? undefined : NAMEDS.find((k) => MONSTERS[k].named?.title === it.name);
      if (by !== undefined) out.push(`n:${by}`);
    }
  }
  return out;
}

// ---- 장치와 변수 ---------------------------------------------------------------

export interface SiteInfo {
  id: string;
  name: string;
  /** 그림 (없으면 화면이 도형을 그린다) */
  art?: string;
  desc: string;
  tip: string;
}
export const SITES: readonly SiteInfo[] = [
  { id: 'barrel', name: '폭발통', art: 'props/barrel.webp', desc: '맞거나 불이 닿으면 둘레 3×3이 터진다. 옆의 폭발통도 이어서 터진다', tip: '걷어차면 부딪힐 때까지 굴러간다. 적에게 닿으면 바로 터진다' },
  { id: 'oil', name: '기름', desc: '불이 닿으면 이어진 기름이 모두 6턴 동안 탄다', tip: '기름을 마주 보고 상호작용하면 불을 붙일 수 있다. 나는 기름 밖에 서 있어야 한다' },
  { id: 'pit', name: '구덩이', desc: '적을 밀어 넣으면 그대로 떨어진다. 짐은 가장자리에 걸린다', tip: '걷어차기는 두 칸을 민다. 방패 후려치기와 밀어내는 스킬도 통한다' },
  { id: 'spike', name: '가시', art: 'props/spike.webp', desc: '몇 턴마다 솟아올라 위에 선 모두를 찌른다', tip: '바닥이 붉어지면 다음 턴에 솟는다. 적을 그 위로 밀어 보자' },
  { id: 'torch', name: '벽 횃불', desc: '둘레를 밝힌다. 끄면 적이 나를 늦게 알아챈다', tip: '끄고 다가가면 기습하기 쉽고, 이졸데와 싸울 때는 켜 두는 편이 낫다' },
  { id: 'brazier', name: '화로', art: 'props/brazier.webp', desc: '불을 피우면 처음 한 번 체력이 8% 찬다', tip: '켠 화로를 걷어차면 앞으로 세 칸 불이 쏟아진다' },
  { id: 'lever', name: '지렛대', art: 'props/lever_up.webp', desc: '그 층의 가시를 모두 멈추거나, 멀리 있는 숨은 방을 연다', tip: '당기기 전에는 어느 쪽인지 모른다. 숨은 방이 열리면 지도에 표시된다' },
  { id: 'bell', name: '경종', art: 'props/bell.webp', desc: '치면 나를 모르는 적이 종 앞으로 모인다', tip: '종 옆에 폭발통이 있으면 더할 나위 없다. 숨어서 맞이하자' },
  { id: 'tablet', name: '새긴 지도', art: 'props/tablet.webp', desc: '읽으면 둘레와 계단이 지도에 나타난다', tip: '층에 내려가자마자 찾으면 길을 크게 아낀다' },
  { id: 'crack', name: '금 간 벽', desc: '뒤에 숨은 방이 있다', tip: '걷어차거나 폭발로 무너뜨린다. 지렛대가 대신 열어 주기도 한다' },
  { id: 'lock', name: '잠긴 방', desc: '녹슨 열쇠로 열고, 좋은 상자가 들어 있다', tip: '열쇠는 엘리트와 네임드, 보스, 상자에서 드물게 나온다' },
  { id: 'pillar', name: '뼈 기둥', art: 'props/bone_pillar.webp', desc: '해골 왕의 방에 솟는다. 망자의 함성을 막아 준다', tip: '왕과 나 사이에 두고 숨거나, 걷어차서 왕 쪽으로 쓰러뜨리자' },
  { id: 'stairs', name: '계단', art: 'props/stairs.webp', desc: '더 깊은 층으로 내려간다. 올라올 수는 없다', tip: '깊을수록 경험치와 전리품이 좋아진다. 물약이 남았을 때 내려가자' },
];
/** 층 목표와 판단하는 방 (v7.1). 그림이 없으면 화면이 글자 문양을 그린다 */
export interface HallInfo extends SiteInfo {
  glyph: string;
  color: string;
  goal: boolean;
}
const GOAL_TIP: Readonly<Record<GoalId, [string, string]>> = {
  seals: ['깨기 전에 그 방의 적부터 살피자. 자고 있으면 기습하고 나서 깨뜨리는 편이 낫다', 'props/seal_stone.webp'],
  captive: ['풀어 준 모험가가 계단과 상자의 자리를 알려 준다. 층에 내려가자마자 하면 이득이 크다', 'props/cage.webp'],
  hunt: ['표적은 방 사이를 떠돈다. 길목에서 기다렸다가 기습하면 크게 앞선다', ''],
  altar: ['불을 붙이기 전에 체력을 채우고, 벽을 등질 자리를 정해 두자', 'props/goal_altar.webp'],
  beacons: ['첫 봉화는 셋 가운데 가장 먼 곳부터. 가는 길의 적을 먼저 치워 두자', 'props/brazier.webp'],
};
const ROOM_TIP: Readonly<Record<RoomKind, [string, string]>> = {
  hoard: ['집을 때마다 보물이 늘고 무너질 위험도 커진다. 무너지면 모은 것을 모두 잃는다', '첫 하나는 언제나 안전하다. 넷째부터는 등급이 오르지만 절반 가까이 무너진다'],
  liars: ['세 상자의 글 가운데 하나만 참말이다. 틀리면 엘리트 문지기가 나온다', '보물이 금 · 은 · 동에 있다고 하나씩 가정해 보자. 참말이 딱 하나가 되는 상자가 답이다'],
  arena: ['불러낼 영혼을 하나 · 셋 · 다섯 가운데 고른다. 모두 쓰러뜨려야 상을 준다', '고른 뒤에는 무를 수 없다. 체력과 스킬이 찼을 때 부르자'],
  furnace: ['가방의 장비를 한 등급 높게 다시 만들거나 재로 만든다', '등급이 낮을수록 잘된다. 쓰지 않을 흔한 장비를 가져가자'],
  twins: ['두 유산 가운데 하나를 든다. 둘 다 들면 문지기가 셋 나온다', '가방에 넣기 전에 등급을 보자. 문지기는 엘리트다'],
  hourglass: ['안개가 다가오는 시간을 보물이나 체력과 바꾼다', '곧 탈출할 생각이면 시간을 팔고, 더 둘러볼 생각이면 사자'],
};
export const HALLS: readonly HallInfo[] = [
  ...(Object.keys(GOALS) as GoalId[]).map((g) => ({ id: g, name: GOALS[g].name, desc: GOALS[g].how, tip: GOAL_TIP[g][0], art: GOAL_TIP[g][1] === '' ? undefined : GOAL_TIP[g][1], glyph: GOALS[g].name.slice(0, 1), color: '#7af0c0', goal: true })),
  ...ROOM_KINDS.map((k) => ({ id: k, name: SITE_INFO[k].name, desc: ROOM_TIP[k][0], tip: ROOM_TIP[k][1], art: `props/room_${k}.webp`, glyph: SITE_INFO[k].glyph, color: SITE_INFO[k].color, goal: false })),
];
export const MUTATOR_LIST: readonly MutatorId[] = (Object.keys(MUTATORS) as MutatorId[]).filter((m) => m !== 'none');

/** 맹약 (v9.6): 갈래끼리 나란히 */
export const PACT_LIST: readonly PactId[] = [...PACT_IDS].sort((a, b) => Object.keys(PACT_KINDS).indexOf(PACTS[a].kind) - Object.keys(PACT_KINDS).indexOf(PACTS[b].kind));
/** 셋을 모아 완성할 수 있는 갈래 */
export const PACT_PATHS = (Object.keys(PACT_KINDS) as PactKind[]).filter((k) => k !== 'peril');

const GROUND_SITE: Readonly<Record<number, string>> = { [G_BARREL]: 'barrel', [G_OIL]: 'oil', [G_PIT]: 'pit', [G_SPIKE]: 'spike', [G_BRAZIER]: 'brazier', [G_BRAZIER_LIT]: 'brazier', [G_PILLAR]: 'pillar', [G_STAIRS]: 'stairs' };

/** 도감 전체에서 찾은 수 */
export function codexCount(r: Records): { have: number; all: number } {
  const seen = new Set(r.seen);
  const have =
    ALL_MON.filter((k) => researchLevel(r, k) > 0).length +
    WEAPON_LIST.filter((w) => seen.has(`w:${w}`)).length +
    ARTIFACT_IDS.filter((a) => seen.has(`a:${a}`)).length +
    NAMEDS.filter((n) => seen.has(`n:${n}`)).length +
    SITES.filter((s) => seen.has(`s:${s.id}`)).length +
    HALLS.filter((s) => seen.has(`h:${s.id}`)).length +
    MUTATOR_LIST.filter((m) => seen.has(`u:${m}`)).length +
    PACT_LIST.filter((m) => seen.has(`p:${m}`)).length;
  return { have, all: ALL_MON.length + WEAPON_LIST.length + ARTIFACT_IDS.length + NAMEDS.length + SITES.length + HALLS.length + MUTATOR_LIST.length + PACT_LIST.length };
}

// ---- 업적 --------------------------------------------------------------------

export type FeatCat = 'fight' | 'trap' | 'delve' | 'boss' | 'codex';
export const FEAT_CATS: readonly { id: FeatCat; name: string }[] = [
  { id: 'fight', name: '전투' },
  { id: 'trap', name: '함정' },
  { id: 'delve', name: '던전' },
  { id: 'boss', name: '보스' },
  { id: 'codex', name: '도감' },
];
export interface Feat {
  id: string;
  cat: FeatCat;
  name: string;
  desc: string;
  need: number;
  count: (r: Records) => number;
  gold: number;
  /** 달성하면 달 수 있는 칭호 */
  title?: string;
  /** 달성할 때까지 조건을 숨긴다 (hint만 보인다) */
  hint?: string;
}
const total = (r: Records): number => Object.values(r.k).reduce((a: number, b) => a + (b ?? 0), 0);
const d = (id: CountId) => (r: Records): number => r.d[id] ?? 0;
const ofMin = (ids: readonly CountId[], each: number) => (r: Records): number => ids.filter((i) => (r.d[i] ?? 0) >= each).length;
/** 깊은 악몽에서 해낸 단계: 가장 깊은 것 · n단계를 해낸 던전의 수 (v10.1) */
const DEEP_KEYS = ['deep_dungeon', 'deep_castle', 'deep_inferno'] as const;
const deepest = (r: Records): number => Math.max(...DEEP_KEYS.map((k) => deepDone(r.d[k])));
const deepAt = (n: number) => (r: Records): number => DEEP_KEYS.filter((k) => deepDone(r.d[k]) >= n).length;
const studied = (list: readonly MonsterKind[]) => (r: Records): number => list.filter((k) => researchLevel(r, k) === 3).length;
const seenN = (prefix: string) => (r: Records): number => r.seen.filter((s) => s.startsWith(prefix)).length;

export const FEATS: readonly Feat[] = [
  // 전투
  { id: 'kill10', cat: 'fight', name: '첫 사냥', desc: '몬스터 10마리 처치', need: 10, count: total, gold: 50 },
  { id: 'kill200', cat: 'fight', name: '던전의 사냥꾼', desc: '몬스터 200마리 처치', need: 200, count: total, gold: 200, title: '사냥꾼' },
  { id: 'kill1000', cat: 'fight', name: '심연이 두려워하는 이름', desc: '몬스터 1000마리 처치', need: 1000, count: total, gold: 600, title: '심연의 악몽' },
  { id: 'ambush', cat: 'fight', name: '그림자 속에서', desc: '나를 모르는 적을 기습 30번', need: 30, count: d('ambush'), gold: 180, title: '그림자' },
  { id: 'perfect', cat: 'fight', name: '흔들리지 않는 방패', desc: '완벽한 막기 50번', need: 50, count: d('perfect'), gold: 180, title: '철벽' },
  { id: 'finish', cat: 'fight', name: '숨통 끊기', desc: '무력화된 적을 마무리 40번', need: 40, count: d('finish'), gold: 150 },
  { id: 'triple', cat: 'fight', name: '한 번에 셋', desc: '공격 한 번으로 셋 이상 맞히기 20번', need: 20, count: d('triple'), gold: 150 },
  { id: 'arms', cat: 'fight', name: '무기를 가리지 않는다', desc: '검·방패, 도끼, 단검, 활, 마법으로 각각 20마리 처치', need: 5, count: ofMin(['by_warrior', 'by_barbarian', 'by_rogue', 'by_ranger', 'by_mage'], 20), gold: 400, title: '만능 무인' },
  { id: 'drill', cat: 'fight', name: '기본기', desc: `훈련장의 수련 ${LESSONS.length}가지를 모두 마치기`, need: LESSONS.length, count: ofMin(LESSONS.map((l) => `les_${l.id}` as const), 1), gold: 60, title: '수련생' },
  { id: 'glad3', cat: 'fight', name: '이름을 알리다', desc: '투기장에서 검투사 3명을 차례로 이기기', need: 3, count: d('glad'), gold: 200 },
  { id: 'glad6', cat: 'fight', name: '모래 위의 별', desc: '투기장에서 검투사 6명을 차례로 이기기', need: 6, count: d('glad'), gold: 400, title: '검투사' },
  { id: 'glad8', cat: 'fight', name: '빈 왕좌', desc: '이름 없는 챔피언까지 모두 이기기', need: 8, count: d('glad'), gold: 800, title: '투기장의 주인' },
  { id: 'dpit', cat: 'fight', name: '발밑을 조심해', desc: '투기장에서 상대를 구덩이나 화로로 5번 밀어 넣기', need: 5, count: d('dpit'), gold: 200, title: '벼랑 끝 싸움꾼' },
  { id: 'dwin', cat: 'fight', name: '주먹으로 맺은 사이', desc: '파티원과의 결투에서 이기기', need: 1, count: d('dwin'), gold: 100 },
  { id: 'undoom', cat: 'fight', name: '아직은 때가 아니다', desc: '종말의 종지기가 세는 종말을 5번 끊기', need: 5, count: d('undoom'), gold: 180 },
  { id: 'cover', cat: 'fight', name: '등을 맡긴 사이', desc: '동료에게 떨어지는 공격을 완벽한 막기로 대신 막기 10번', need: 10, count: d('cover'), gold: 200, title: '수호자' },
  { id: 'revive', cat: 'fight', name: '아직 끝나지 않았다', desc: '쓰러진 동료 일으키기 5번', need: 5, count: d('revive'), gold: 150 },
  // 함정
  { id: 'pit', cat: 'trap', name: '발밑을 조심해', desc: '구덩이로 떨어뜨려 처치 10마리', need: 10, count: d('pit'), gold: 150 },
  { id: 'blast', cat: 'trap', name: '화약 냄새', desc: '폭발로 처치 20마리', need: 20, count: d('blast'), gold: 150, title: '화약꾼' },
  { id: 'spike', cat: 'trap', name: '가시밭길', desc: '솟아오른 가시로 처치 10마리', need: 10, count: d('spike'), gold: 150 },
  { id: 'fire', cat: 'trap', name: '불장난', desc: '불길로 처치 15마리', need: 15, count: d('fire'), gold: 150 },
  { id: 'bump', cat: 'trap', name: '벽과의 대화', desc: '벽이나 물건, 다른 적에게 부딪혀 처치 10마리', need: 10, count: d('bump'), gold: 150 },
  { id: 'traps', cat: 'trap', name: '던전이 곧 무기', desc: '구덩이 · 폭발 · 가시 · 불 · 충돌로 각각 5마리 처치', need: 5, count: ofMin(['pit', 'blast', 'spike', 'fire', 'bump'], 5), gold: 300, title: '덫의 장인' },
  { id: 'chain', cat: 'trap', name: '꼬리를 문 불꽃', desc: '한 번의 폭발로 셋 이상 처치', need: 1, count: d('chain'), gold: 250, hint: '폭발통은 하나씩 터지지 않아도 된다' },
  { id: 'bell', cat: 'trap', name: '손님맞이', desc: '경종 5번 치기', need: 5, count: d('bell'), gold: 100 },
  // 던전
  { id: 'esc1', cat: 'delve', name: '살아서 돌아오다', desc: '던전에서 처음 탈출', need: 1, count: d('esc'), gold: 80 },
  { id: 'esc20', cat: 'delve', name: '길을 아는 사람', desc: '던전에서 20번 탈출', need: 20, count: d('esc'), gold: 350, title: '베테랑' },
  { id: 'esc3', cat: 'delve', name: '바닥까지', desc: '3층까지 내려갔다가 탈출 3번', need: 3, count: d('esc3'), gold: 250 },
  { id: 'esc3all', cat: 'delve', name: '세 던전의 끝', desc: '세 던전에서 각각 3층까지 내려갔다가 탈출', need: 3, count: ofMin(['esc3dungeon', 'esc3castle', 'esc3inferno'], 1), gold: 500, title: '심연 정복자' },
  { id: 'night', cat: 'delve', name: '악몽을 걷는 자', desc: '나이트메어 던전에서 탈출 5번', need: 5, count: d('night'), gold: 600, title: '악몽을 걷는 자' },
  { id: 'deep1', cat: 'delve', name: '더 깊은 잠', desc: '깊은 악몽 1단계에서 3층 보스를 쓰러뜨리고 탈출', need: 1, count: deepest, gold: 200 },
  { id: 'deep5', cat: 'delve', name: '밤을 건넌 자', desc: '깊은 악몽 5단계를 해내기', need: 5, count: deepest, gold: 600, title: '밤을 건넌 자' },
  { id: 'deep10', cat: 'delve', name: '새벽을 본 자', desc: '깊은 악몽 10단계를 해내기', need: DEEP_MAX, count: deepest, gold: 1500, title: '새벽을 본 자' },
  { id: 'deepAll', cat: 'delve', name: '악몽의 끝', desc: '세 던전에서 모두 깊은 악몽 10단계를 해내기', need: 3, count: deepAt(DEEP_MAX), gold: 3000, title: '악몽의 끝' },
  { id: 'edge', cat: 'delve', name: '종이 한 장 차이', desc: '체력 10% 아래로 탈출', need: 1, count: d('edge'), gold: 200, hint: '아슬아슬하게 살아 나오면' },
  { id: 'sober', cat: 'delve', name: '약은 사양', desc: '물약을 마시지 않고 탈출 5번', need: 5, count: d('sober'), gold: 200 },
  { id: 'bare', cat: 'delve', name: '맨몸의 용기', desc: '무기만 들고 방어구와 장신구 없이 탈출', need: 1, count: d('bare'), gold: 300, title: '맨몸의 용사', hint: '무거운 것은 모두 벗어 두고' },
  { id: 'crack', cat: 'delve', name: '벽 너머의 바람', desc: '숨은 방 10곳 찾기', need: 10, count: d('crack'), gold: 150 },
  { id: 'lock', cat: 'delve', name: '열쇠 구멍', desc: '잠긴 방 5곳 열기', need: 5, count: d('lock'), gold: 150 },
  { id: 'light', cat: 'delve', name: '불을 지키는 사람', desc: '횃불이나 화로에 불 켜기 30번', need: 30, count: d('light'), gold: 120, title: '불지기' },
  { id: 'chest', cat: 'delve', name: '뚜껑을 여는 손', desc: '보물상자 60개 열기', need: 60, count: d('chest'), gold: 200 },
  { id: 'mimic', cat: 'delve', name: '물지 마세요', desc: '미믹 5마리 처치', need: 5, count: (r) => r.k.mimic ?? 0, gold: 180 },
  { id: 'task', cat: 'delve', name: '맡은 일은 끝낸다', desc: '던전 임무 10번 완료', need: 10, count: d('task'), gold: 300 },
  { id: 'moods', cat: 'delve', name: '던전의 변덕', desc: `던전 변수 ${MUTATOR_LIST.length}가지를 모두 겪기`, need: MUTATOR_LIST.length, count: seenN('u:'), gold: 250 },
  { id: 'pact1', cat: 'delve', name: '첫 약속', desc: '맹약 한 갈래를 처음 완성', need: 1, count: seenN('q:'), gold: 100 },
  { id: 'pact6', cat: 'delve', name: '여섯 갈래의 길', desc: '여섯 갈래의 맹약을 한 번씩 완성', need: PACT_PATHS.length, count: seenN('q:'), gold: 400, title: '맹약자' },
  { id: 'goal10', cat: 'delve', name: '시키지 않은 일까지', desc: '층 목표 10번 이루기', need: 10, count: d('goal'), gold: 200 },
  { id: 'goal5', cat: 'delve', name: '무엇이든 해내는 사람', desc: '다섯 가지 층 목표를 모두 이루기', need: 5, count: ofMin(['goal_seals', 'goal_captive', 'goal_hunt', 'goal_altar', 'goal_beacons'], 1), gold: 250, title: '해결사' },
  { id: 'goal3', cat: 'delve', name: '빈틈없는 탐험', desc: '한 판에서 세 층의 목표를 모두 이루기', need: 1, count: d('goal3'), gold: 400 },
  { id: 'riddle', cat: 'delve', name: '참말을 고르는 귀', desc: '거짓말하는 세 상자를 3번 맞히기', need: 3, count: d('riddle'), gold: 180, title: '수수께끼꾼' },
  { id: 'arena5', cat: 'delve', name: '다섯 영혼의 노래', desc: '영혼 투기장에서 다섯 영혼을 모두 쓰러뜨리기', need: 1, count: d('arena5'), gold: 250 },
  { id: 'greed', cat: 'delve', name: '하나만 더', desc: '보물 더미에서 5개 이상 챙겨 나오기', need: 1, count: d('greed'), gold: 250, hint: '욕심이 늘 벌을 받는 것은 아니다' },
  { id: 'duo', cat: 'delve', name: '함께 돌아오다', desc: '파티로 탈출 3번', need: 3, count: d('duo'), gold: 200 },
  // 보스
  { id: 'pillar', cat: 'boss', name: '왕의 기둥', desc: '뼈 기둥을 걷어차 해골 왕을 맞히기', need: 1, count: d('pillar'), gold: 180 },
  { id: 'whiff', cat: 'boss', name: '투우사', desc: '보스의 돌진을 비켜서 헛돌게 하기 5번', need: 5, count: d('whiff'), gold: 180, title: '투우사' },
  { id: 'starve', cat: 'boss', name: '굶주린 백작', desc: '핏빛 웅덩이를 모두 없애 블라드를 굶기기', need: 1, count: d('starve'), gold: 180 },
  { id: 'dirge', cat: 'boss', name: '끝까지 들은 노래', desc: '빛 안에서 이졸데의 장송곡을 넘기기', need: 1, count: d('dirge'), gold: 180 },
  { id: 'sink', cat: 'boss', name: '가라앉는 방', desc: '방이 두 번 가라앉은 뒤 말로크 처치', need: 1, count: d('sink'), gold: 250 },
  { id: 'askar', cat: 'boss', name: '선물은 돌려드립니다', desc: '화약통으로 아스카르를 맞히기', need: 1, count: d('askar'), gold: 180 },
  { id: 'slam', cat: 'boss', name: '덩치가 크면 크게 넘어진다', desc: '휘청이는 보스를 걷어차 벽이나 물건에 처박기 10번', need: 10, count: d('slam'), gold: 250, title: '거인 사냥꾼' },
  { id: 'six', cat: 'boss', name: '여섯 개의 빈 왕좌', desc: '보스 여섯을 모두 처치', need: BOSSES.length, count: (r) => BOSSES.filter((k) => (r.k[k] ?? 0) > 0).length, gold: 600, title: '왕을 끌어내린 자' },
  { id: 'clean', cat: 'boss', name: '상처 없는 승리', desc: '보스가 나타난 뒤 한 번도 다치지 않고 처치', need: 1, count: d('clean'), gold: 600, title: '흠 없는 검' },
  { id: 'named', cat: 'boss', name: '이름난 사냥감', desc: `네임드 ${NAMEDS.length}마리를 모두 처치`, need: NAMEDS.length, count: (r) => NAMEDS.filter((k) => (r.k[k] ?? 0) > 0).length, gold: 500, title: '현상금 사냥꾼' },
  // 도감
  { id: 'bookD', cat: 'codex', name: '지하미궁 연구', desc: '지하미궁의 몬스터를 모두 연구 완료', need: MON_PAGES.dungeon.length, count: studied(MON_PAGES.dungeon), gold: 500, title: '미궁 학자' },
  { id: 'bookC', cat: 'codex', name: '저주받은 성 연구', desc: '저주받은 성의 몬스터를 모두 연구 완료', need: MON_PAGES.castle.length, count: studied(MON_PAGES.castle), gold: 500, title: '성의 기록관' },
  { id: 'bookI', cat: 'codex', name: '불타는 심연 연구', desc: '불타는 심연의 몬스터를 모두 연구 완료', need: MON_PAGES.inferno.length, count: studied(MON_PAGES.inferno), gold: 500, title: '심연 학자' },
  { id: 'arms15', cat: 'codex', name: '무기 구경', desc: '서로 다른 무기 15종 손에 넣기', need: 15, count: seenN('w:'), gold: 200 },
  { id: 'armsAll', cat: 'codex', name: '무기고지기', desc: `무기 ${WEAPON_LIST.length}종을 모두 손에 넣기`, need: WEAPON_LIST.length, count: seenN('w:'), gold: 600, title: '무기고지기' },
  { id: 'relic3', cat: 'codex', name: '유물의 부름', desc: '서로 다른 유물 3점 손에 넣기', need: 3, count: seenN('a:'), gold: 500, title: '유물 탐구자' },
  { id: 'pactAll', cat: 'codex', name: '모든 약속', desc: `맹약 ${PACT_LIST.length}가지를 모두 맺어 보기`, need: PACT_LIST.length, count: seenN('p:'), gold: 600, title: '약속의 수집가' },
  { id: 'sites', cat: 'codex', name: '던전 사용 설명서', desc: `던전의 장치와 지형 ${SITES.length}가지를 모두 보기`, need: SITES.length, count: seenN('s:'), gold: 200 },
];
const FEAT_OF = new Map(FEATS.map((f) => [f.id, f]));
export const featDone = (r: Records, f: Feat): boolean => f.count(r) >= f.need;
/** 받을 보상이 있는 업적 */
export const featReady = (r: Records): Feat[] => FEATS.filter((f) => !r.got.includes(f.id) && featDone(r, f));
export const titleOf = (r: Records | undefined): string => (r?.title === undefined ? '' : (FEAT_OF.get(r.title)?.title ?? ''));

/** 업적 보상을 받는다. 받을 수 없으면 골드 0 */
export function claimFeats(r: Records, ids: readonly string[]): { next: Records; gold: number } {
  const list = featReady(r).filter((f) => ids.includes(f.id));
  return { next: { ...r, got: [...r.got, ...list.map((f) => f.id)] }, gold: list.reduce((a, f) => a + f.gold, 0) };
}
/** 칭호를 달거나 뗀다 */
export function wearTitle(r: Records, id: string): Records {
  const f = FEAT_OF.get(id);
  if (f?.title === undefined || !r.got.includes(id)) return r;
  const { title: worn, ...rest } = r;
  return worn === id ? rest : { ...rest, title: id };
}

// ---- 저장 데이터 ----------------------------------------------------------------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const known = new Set<string>([
  ...ALL_MON.map((k) => `m:${k}`),
  ...BOSSES.flatMap((k) => [2, 3].map((n) => `b:${k}${n}`)),
  ...WEAPON_LIST.map((w) => `w:${w}`),
  ...ARTIFACT_IDS.map((a) => `a:${a}`),
  ...NAMEDS.map((n) => `n:${n}`),
  ...SITES.map((s) => `s:${s.id}`),
  ...HALLS.map((s) => `h:${s.id}`),
  ...MUTATOR_LIST.map((m) => `u:${m}`),
  ...PACT_LIST.map((m) => `p:${m}`),
  ...PACT_PATHS.map((k) => `q:${k}`),
]);
/** 모르는 이름과 이상한 숫자는 버린다 */
export function cleanRecords(raw: unknown): Records {
  const out = emptyRecords();
  if (!isObj(raw)) return out;
  const nums = (v: unknown, ok: (k: string) => boolean): Record<string, number> => {
    const o: Record<string, number> = {};
    if (isObj(v)) for (const [k, n] of Object.entries(v)) if (ok(k) && typeof n === 'number' && Number.isFinite(n) && n > 0) o[k] = Math.min(9_999_999, Math.floor(n));
    return o;
  };
  out.d = nums(raw.d, (k) => /^[a-z0-9_]{2,14}$/i.test(k));
  out.k = nums(raw.k, (k) => (ALL_MON as readonly string[]).includes(k));
  if (Array.isArray(raw.seen)) out.seen = [...new Set(raw.seen.filter((s): s is string => typeof s === 'string' && known.has(s)))];
  if (Array.isArray(raw.got)) out.got = [...new Set(raw.got.filter((s): s is string => typeof s === 'string' && FEAT_OF.has(s)))];
  if (typeof raw.title === 'string' && out.got.includes(raw.title) && FEAT_OF.get(raw.title)?.title !== undefined) out.title = raw.title;
  return out;
}

/** 가지고 있는 장비를 도감에 적는다. 새로 적은 것이 없으면 같은 것을 돌려준다 */
export function noteItems(r: Records, items: Iterable<Item | null | undefined>): Records {
  const have = new Set(r.seen);
  const add = [...new Set(itemMarks(items))].filter((m) => !have.has(m));
  return add.length === 0 ? r : { ...r, seen: [...r.seen, ...add] };
}

// ---- 던전 안 ------------------------------------------------------------------

let live = new Set<string>();
let told = new Set<string>();
let open = false;

/** 던전에 들어갈 때 */
/** 이번 판에 처음 본 것 (이어하기에 함께 저장한다) */
export const liveRecords = (): string[] => [...live];

export function beginRecords(r: Records, seen: readonly string[] = []): void {
  live = new Set(seen);
  told = new Set(FEATS.filter((f) => r.got.includes(f.id) || featDone(r, f)).map((f) => f.id));
  open = true;
}

/** 맺은 맹약과 완성한 갈래 */
function markPacts(state: GameState): void {
  for (const id of state.hero.pacts ?? []) live.add(`p:${id}`);
  for (const k of PACT_PATHS) if (fullPact(state.hero, k)) live.add(`q:${k}`);
}

/** 눈에 들어온 몬스터와 장치 */
function look(state: GameState): void {
  const h = state.hero;
  const near = (x: number, y: number, n: number): boolean => Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) <= n;
  for (const m of state.monsters) {
    if (!m.alive || m.kind === 'rival' || !near(m.x, m.y, 7)) continue;
    const id = `m:${m.kind}`;
    if (!live.has(id) && (m.active || hasLineOfSight(state, h.x, h.y, m.x, m.y))) live.add(id);
    for (let s = 2; s <= (m.boss?.stage ?? 1); s++) live.add(`b:${m.kind}${s}`);
  }
  for (let y = Math.max(0, h.y - 2); y <= Math.min(state.height - 1, h.y + 2); y++) {
    for (let x = Math.max(0, h.x - 2); x <= Math.min(state.width - 1, h.x + 2); x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const site = GROUND_SITE[state.ground?.[i] ?? 0];
      if (site !== undefined) live.add(`s:${site}`);
      if (state.tiles[i] === TILE_CRACK && near(x, y, 1)) live.add('s:crack');
    }
  }
  if (torchAhead(state) >= 0) live.add('s:torch');
  for (const v of state.devices ?? []) if (near(v.fx, v.fy, 1)) live.add(v.kind === 'bell' ? 's:bell' : v.kind === 'tablet' ? 's:tablet' : 's:lever');
  if ((h.deeds?.crack ?? 0) > 0) live.add('s:crack');
  if ((h.deeds?.lock ?? 0) > 0) live.add('s:lock');
  for (const q of state.sites) if (isRoomKind(q.kind) && near(q.x, q.y, 1)) live.add(`h:${q.kind}`);
  const g = state.goal;
  if (g !== undefined && (g.count > 0 || g.done === true || g.spots.some((q) => near(q.x, q.y, 2)) || (g.foe !== undefined && state.monsters[g.foe]?.alive === true && isVisible(state, state.monsters[g.foe].x, state.monsters[g.foe].y)))) live.add(`h:${g.id}`);
  const mu = state.run?.mutator;
  if (mu !== undefined && mu !== 'none') live.add(`u:${mu}`);
  markPacts(state);
}

function endMarks(state: GameState): EndId[] {
  if (state.phase !== 'escaped') return [];
  const out: EndId[] = ['esc'];
  const h = state.hero;
  if ((state.floor ?? 1) >= LAST_FLOOR) out.push('esc3', `esc3${state.dungeonTheme ?? 'dungeon'}`);
  if (state.difficulty === 'nightmare') out.push('night');
  if (h.hp * 10 <= h.maxHp) out.push('edge');
  if ((h.deeds?.potion ?? 0) === 0) out.push('sober');
  if (Object.entries(state.equipment).every(([slot, it]) => it === null || slot === 'main' || slot === 'sub' || slot === 'bag' || slot === 'pouch')) out.push('bare');
  if (contractMet(state)) out.push('task');
  if (state.squad !== null && state.squad.length > 1) out.push('duo');
  return out;
}

/** 지금까지의 기록에 이번 판을 더한다 */
function withRun(r: Records, state: GameState, ended: boolean): Records {
  const nd = { ...r.d };
  for (const [k, n] of Object.entries(state.hero.deeds ?? {}) as [DeedId, number][]) if (k !== 'bossAt') nd[k] = (nd[k] ?? 0) + n;
  if (ended) {
    for (const k of endMarks(state)) nd[k] = (nd[k] ?? 0) + 1;
    const key = deepKey(state.dungeonTheme ?? 'dungeon');
    const deep = deepAfter(nd[key], state);
    if (deep > 0) nd[key] = deep;
  }
  const nk = { ...r.k };
  for (const [k, n] of Object.entries(state.kills) as [MonsterKind, number][]) if (k !== 'rival') nk[k] = (nk[k] ?? 0) + n;
  return { ...r, d: nd, k: nk, seen: live.size === 0 ? r.seen : [...new Set([...r.seen, ...live])] };
}

/** 한 턴이 지난 뒤: 새로 이룬 업적과 막 끝난 연구를 돌려준다 */
export function noteRecords(r: Records, state: GameState): { feats: Feat[]; studied: MonsterKind[] } {
  if (!open || state.training === true || state.turn === undefined || state.phase !== 'explore') return { feats: [], studied: [] };
  look(state);
  const now = withRun(r, state, false);
  const feats = FEATS.filter((f) => !told.has(f.id) && featDone(now, f));
  for (const f of feats) told.add(f.id);
  const kinds = (Object.keys(state.kills) as MonsterKind[]).filter((k) => k !== 'rival' && !told.has(`k:${k}`) && researchLevel(now, k) === 3);
  for (const k of kinds) told.add(`k:${k}`);
  return { feats, studied: kinds.filter((k) => researchLevel(r, k) < 3) };
}

export interface RunNews {
  /** 이번 판에 이룬 업적 */
  feats: Feat[];
  /** 도감에 새로 적은 수 · 연구를 마친 수 */
  fresh: number;
  studied: number;
  /** 깊은 악몽: 처음 해낸 단계 (없으면 0) · 새로 열린 단계 (없으면 0) */
  deepDone: number;
  deepNew: number;
}
/** 판이 끝났을 때 한 번: 저장할 기록과 결과 화면에 보일 소식 */
export function settleRecords(r: Records, state: GameState): { next: Records; news: RunNews } {
  if (open) markPacts(state);
  const gear = [...state.bag.map((e) => e.item), ...state.pocket.map((e) => e.item), ...Object.values(state.equipment)];
  const next = noteItems(withRun(r, state, true), gear);
  open = false;
  live = new Set();
  const key = deepKey(state.dungeonTheme ?? 'dungeon');
  const was = r.d[key] ?? 0;
  const is = next.d[key] ?? 0;
  return {
    next,
    news: {
      deepDone: deepDone(is) > deepDone(was) ? deepDone(is) : 0,
      deepNew: deepOpen(is) > deepOpen(was) ? deepOpen(is) : 0,
      feats: FEATS.filter((f) => featDone(next, f) && !featDone(r, f)),
      fresh: next.seen.filter((s) => !r.seen.includes(s) && !s.startsWith('b:') && !s.startsWith('q:')).length,
      studied: ALL_MON.filter((k) => researchLevel(next, k) === 3 && researchLevel(r, k) < 3).length,
    },
  };
}

/** 다른 사람이 보낸 칭호 id → 글자 (모르는 것은 빈 글). 글자를 직접 받지 않아 아무 말이나 달 수 없다 */
export const titleText = (id: unknown): string => (typeof id === 'string' ? (FEAT_OF.get(id)?.title ?? '') : '');

/** 마친 수련의 수 */
export const lessonsDone = (r: Records): number => LESSONS.filter((l) => (r.d[`les_${l.id}`] ?? 0) > 0).length;
/** 수련을 마쳤다. 처음이면 새 기록, 이미 마쳤으면 null */
export function noteLesson(r: Records, id: LessonId): Records | null {
  return (r.d[`les_${id}`] ?? 0) > 0 ? null : { ...r, d: { ...r.d, [`les_${id}`]: 1 } };
}

/** 투기장 결과를 적는다. rank: 이긴 검투사의 순서(1부터), pvp: 다른 사람에게 이겼다 */
export function noteDuel(r: Records, o: { rank?: number; pvp?: boolean; shoved?: number }): Records {
  const nd = { ...r.d };
  if (o.rank !== undefined) nd.glad = Math.max(nd.glad ?? 0, o.rank);
  if (o.pvp === true) nd.dwin = (nd.dwin ?? 0) + 1;
  if ((o.shoved ?? 0) > 0) nd.dpit = (nd.dpit ?? 0) + (o.shoved ?? 0);
  return { ...r, d: nd };
}
