// 던전 이벤트: 위에서 상호작용하면 선택지 창이 뜬다. 선택지마다 스탯 조건이 붙는다.
// 문턱형: 스탯이 기준 이상이어야 고를 수 있다 (예: 힘 23+, 나이트메어는 +5)
// 확률형: 스탯이 높을수록 성공률이 오른다 (나이트메어는 -15%p)
// 결과는 체력 회복·피해 · 아이템(발밑 더미) · 열쇠 · 이 판 버프·저주 · 소음 · 기습 · 지도 공개.
// 한 번 고르면 그 자리는 끝난다. '그냥 지나간다'는 창만 닫는다 (다시 와서 고를 수 있다).
import { hurtHero, startEncounter } from './combat';
import { CLASSES, MONSTER_KIND_LIST, type MonsterKind } from './data';
import { defOf } from './monsters';
import { createMonster } from './dungeon';
import { addTrainXp } from './camp';
import { addToBag, giveHere, recomputeHero } from './inventory';
import { COMMON_MATERIAL_IDS, makeItem, rewardItems } from './items';
import { rngNext, rngPercent } from './rng';
import type { Stats } from './stats';
import type { EventType, GameState, Site, SiteKind } from './types';
import { clamp, manhattan, pct } from './util';

export interface SiteInfo {
  name: string;
  desc: string;
  /** 지도·탐험 화면 표시용 한 글자 */
  glyph: string;
  color: string;
}

export const SITE_INFO: Record<SiteKind, SiteInfo> = {
  altar: { name: '피의 제단', desc: '말라붙은 피가 겹겹이 쌓인 제단. 무언가가 대가를 원한다.', glyph: '제', color: '#d04848' },
  fountain: { name: '이상한 샘', desc: '희미하게 빛나는 물이 고여 있다. 마실 수 있을까?', glyph: '샘', color: '#5ab0e0' },
  rubble: { name: '무너진 석상', desc: '쓰러진 석상 아래로 반짝이는 것이 보인다.', glyph: '석', color: '#b0a088' },
  strongbox: { name: '함정 금고', desc: '자물쇠가 셋 달린 철제 금고. 바늘 구멍이 수상하다.', glyph: '금', color: '#c8a040' },
  prisoner: { name: '갇힌 모험가', desc: '쇠사슬에 묶인 누군가가 도와 달라고 속삭인다.', glyph: '포', color: '#e0c090' },
  runes: { name: '봉인 문자', desc: '벽에 새겨진 문자가 푸르게 깜빡인다.', glyph: '문', color: '#7a9aff' },
  campfire: { name: '꺼진 모닥불', desc: '아직 온기가 남은 잿더미. 누군가 서둘러 떠났다.', glyph: '불', color: '#e08a3a' },
  demon: { name: '악마의 거래', desc: '그림자 속 목소리가 거래를 제안한다. "피를 조금만 다오."', glyph: '악', color: '#ff3a6a' },
  // ---- 2026-12-13 추가 ----
  shrine: { name: '잊힌 성소', desc: '이끼 낀 작은 성소. 헌금함에 녹슨 동전이 몇 닢 남아 있다.', glyph: '성', color: '#e8d27a' },
  fallen: { name: '쓰러진 모험가', desc: '먼저 온 누군가가 벽에 기댄 채 숨을 거두었다. 짐이 그대로다.', glyph: '유', color: '#a8b0b8' },
  cache: { name: '무너진 보급 창고', desc: '무너진 판자 너머로 상자 몇 개가 보인다. 틈새가 좁다.', glyph: '창', color: '#b88a4a' },
  mirror: { name: '검은 거울', desc: '벽에 걸린 검은 거울에 던전의 다른 곳이 어른거린다.', glyph: '경', color: '#9a7ae0' },
};

type StatKey = keyof Stats;

const STAT_NAME: Record<StatKey, string> = { agi: '민첩', det: '탐지력', dex: '재주', str: '힘', int: '지능', vit: '활력', wil: '의지' };

/** QA 7차: 나이트메어 던전은 문턱 요구 스탯 +5 · 확률형 성공률 -15%p 차등 */
const NIGHTMARE_GATE_BONUS = 5;
const NIGHTMARE_CHANCE_PENALTY = 15;

/** 선택지 하나: gate 문턱형 · chance 확률형 */
interface OptDef {
  label: string;
  gate?: { stat: StatKey; min: number };
  chance?: { stat: StatKey; base: number; per: number };
  /** 체력 비용 (현재 체력 %) */
  hpCost?: number;
  /** 결과 미리보기 */
  hint: string;
}

// QA 7차: 장비 없이 기본 스탯만으로 쉽게 통과하던 문턱(14~18)을 18~23으로 상향하고 확률형 기본치도 소폭 낮췄다
const OPTIONS: Record<SiteKind, readonly OptDef[]> = {
  altar: [
    { label: '피를 바친다', hpCost: 25, hint: '현재 체력 25% → 레어 이상 1개 (유니크 확률 높음)' },
    { label: '속삭임을 버틴다', gate: { stat: 'wil', min: 21 }, hint: '이 판 동안 주는 피해 +10%' },
  ],
  fountain: [
    { label: '마신다', chance: { stat: 'vit', base: 15, per: 2 }, hint: '성공: 체력 25% 회복 · 실패: 독 (체력 15% 피해)' },
    { label: '병에 담는다', hint: '회복 물약 1개 (가방에 자리 필요)' },
  ],
  rubble: [
    { label: '힘으로 들어 올린다', gate: { stat: 'str', min: 23 }, hint: '보물 2개' },
    { label: '조심히 파낸다', chance: { stat: 'dex', base: 10, per: 2 }, hint: '성공: 보물 1개 · 실패: 돌에 깔림(체력 10%) + 소음' },
  ],
  strongbox: [
    { label: '자물쇠를 딴다', chance: { stat: 'dex', base: 5, per: 2 }, hint: '성공: 레어 이상 1개 · 실패: 독침 (체력 12%)' },
    { label: '부순다', gate: { stat: 'str', min: 22 }, hint: '언커먼 이상 1개 · 큰 소음 (주변 몬스터가 깨어남)' },
  ],
  prisoner: [
    { label: '풀어 준다', chance: { stat: 'wil', base: 30, per: 2 }, hint: '성공: 열쇠나 물약 · 실패: 함정 (엘리트에게 기습)' },
    { label: '정체를 살핀다', gate: { stat: 'int', min: 18 }, hint: '안전하게 물약 1개와 이야기를 듣는다' },
  ],
  runes: [
    { label: '해독한다', gate: { stat: 'int', min: 19 }, hint: '지도에 탈출구 위치가 정확히 드러난다' },
    { label: '만져 본다', chance: { stat: 'wil', base: 20, per: 2 }, hint: '성공: 이 판 피해 +15% · 실패: 최대 체력 -10%' },
  ],
  campfire: [
    { label: '잠시 쉰다', hint: '체력 20% 회복 · 연기로 주변 몬스터가 깨어남' },
    { label: '재를 뒤진다', gate: { stat: 'det', min: 22 }, hint: '숨겨 둔 보물 1개' },
  ],
  demon: [
    { label: '계약한다', hint: '이 판 최대 체력 -20% → 유니크 1개 확정' },
    { label: '거절하고 빼앗는다', gate: { stat: 'wil', min: 22 }, hint: '레어 이상 1개' },
  ],
  shrine: [
    { label: '기도한다', chance: { stat: 'wil', base: 20, per: 2 }, hint: '성공: 이 판 동안 주는 피해 +5% · 30초 동안 조우하지 않음 · 실패: 아무 일도 없다' },
    { label: '헌금함을 턴다', gate: { stat: 'dex', min: 21 }, hint: '보물 1개 · 하지만 성소의 저주 (이 판 최대 체력 -5%)' },
  ],
  fallen: [
    { label: '짐을 뒤진다', chance: { stat: 'det', base: 20, per: 2 }, hint: '성공: 재료 2~3개 + 물약 1개 · 실패: 시체에 깃든 독 (체력 8% 피해)' },
    { label: '묻어 준다', gate: { stat: 'wil', min: 19 }, hint: '시간이 걸린다(소음) · 그가 남긴 열쇠나 장비 1개' },
  ],
  cache: [
    { label: '판자를 뜯는다', gate: { stat: 'str', min: 21 }, hint: '회복 물약 1개 + 투척 무기 2개 · 큰 소음' },
    { label: '틈으로 손을 넣는다', chance: { stat: 'agi', base: 15, per: 2 }, hint: '성공: 재료 3개 · 실패: 숨어 있던 거미에 물림 (체력 8% 피해)' },
  ],
  mirror: [
    { label: '들여다본다', chance: { stat: 'int', base: 15, per: 2 }, hint: '성공: 보스방·잠긴 방·탈출구가 지도에 드러난다 · 실패: 거울 속 환영이 기습' },
    { label: '깨뜨린다', gate: { stat: 'str', min: 20 }, hint: '거울 뒤의 보물 1개 (레어 이상) · 소음' },
  ],
};

export interface SiteOptionView {
  label: string;
  /** 조건·확률 한 줄 */
  cond: string;
  hint: string;
  ok: boolean;
}

/** 난이도를 반영한 문턱 요구 스탯 (나이트메어는 +5) */
function gateMin(state: GameState, baseMin: number): number {
  return baseMin + (state.difficulty === 'nightmare' ? NIGHTMARE_GATE_BONUS : 0);
}

/** 지금 이 영웅이 보는 선택지 (마지막은 늘 '그냥 지나간다') */
export function siteOptions(state: GameState, site: Site): SiteOptionView[] {
  const h = state.hero;
  const out = OPTIONS[site.kind].map((o) => {
    let ok = true;
    let cond = '';
    if (o.gate !== undefined) {
      const v = h.stats[o.gate.stat];
      const need = gateMin(state, o.gate.min);
      ok = v >= need;
      cond = `${STAT_NAME[o.gate.stat]} ${need}+ (지금 ${v})`;
    } else if (o.chance !== undefined) {
      cond = `성공 ${chanceOf(state, o)}% (${STAT_NAME[o.chance.stat]})`;
    } else if (o.hpCost !== undefined) {
      ok = h.hp > 1;
      cond = `체력 -${Math.max(1, pct(h.hp, o.hpCost))}`;
    }
    return { label: o.label, cond, hint: o.hint, ok };
  });
  out.push({ label: '그냥 지나간다', cond: '', hint: '나중에 다시 올 수 있다', ok: true });
  return out;
}

function chanceOf(state: GameState, o: OptDef): number {
  if (o.chance === undefined) return 100;
  const h = state.hero;
  const pen = state.difficulty === 'nightmare' ? NIGHTMARE_CHANCE_PENALTY : 0;
  return clamp(Math.floor(o.chance.base + h.stats[o.chance.stat] * o.chance.per) + (h.mods?.eventPct ?? 0) - pen, 5, 95);
}

export function siteAt(state: GameState, x: number, y: number): Site | undefined {
  return state.sites.find((s) => s.x === x && s.y === y && !s.used);
}

/** 이벤트 자리와 상호작용했다: 선택지 창을 연다 */
export function openSiteHere(state: GameState): void {
  const h = state.hero;
  const s = siteAt(state, h.x, h.y);
  if (s === undefined) {
    h.siteId = -1;
    return;
  }
  h.siteId = s.id;
  log(state, 'site', `${SITE_INFO[s.kind].name}: ${SITE_INFO[s.kind].desc}`);
}

/** 선택지를 고른다 (opt -1 또는 마지막: 그냥 지나간다) */
export function chooseSite(state: GameState, id: number, opt: number): void {
  const h = state.hero;
  const site = state.sites.find((s) => s.id === id);
  if (site === undefined || site.used || h.siteId !== id || site.x !== h.x || site.y !== h.y) return;
  const opts = OPTIONS[site.kind];
  if (opt < 0 || opt >= opts.length) {
    h.siteId = -1;
    return;
  }
  const view = siteOptions(state, site)[opt];
  if (!view.ok) {
    log(state, 'site', `조건이 맞지 않는다: ${view.cond}`);
    return;
  }
  const o = opts[opt];
  const success = o.chance === undefined || rngPercent(state) < chanceOf(state, o);
  site.used = true;
  h.siteId = -1;
  addTrainXp(state, 'survival', success ? 8 : 4);
  resolve(state, site.kind, opt, success);
}

function resolve(state: GameState, kind: SiteKind, opt: number, ok: boolean): void {
  const h = state.hero;
  const name = SITE_INFO[kind].name;
  switch (kind) {
    case 'altar':
      if (opt === 0) {
        const cost = Math.max(1, pct(h.hp, 25));
        h.hp = Math.max(1, h.hp - cost);
        const items = rewardItems(state, 1, 'rare', 'equip');
        const upChance = state.difficulty === 'nightmare' ? 35 : 15;
        if (items[0].rarity === 'rare' && rngPercent(state) < upChance) {
          items[0] = rewardItems(state, 1, 'legendary', 'equip')[0];
        }
        say(state, `${name}: 피를 바쳤다 (체력 -${cost})`);
        giveHere(state, `${name}의 보상`, items);
      } else {
        h.buffPower = (h.buffPower ?? 0) + 10;
        say(state, `${name}: 속삭임을 버텼다 · 이 판 동안 주는 피해 +10%`);
      }
      return;
    case 'fountain':
      if (opt === 0) {
        if (ok) {
          // 회복은 물약이 주인공: 샘은 조금만 (2026-12-13 QA)
          const heal = Math.min(h.maxHp - h.hp, pct(h.maxHp, 25));
          h.hp += heal;
          say(state, `${name}: 상쾌하다! 체력 +${heal}`, heal);
        } else {
          const dmg = Math.max(1, pct(h.maxHp, 15));
          say(state, `${name}: 독이 섞여 있었다 · 피해 ${dmg}`);
          hurtHero(state, dmg, '독이 든 샘물을 마셨다');
        }
      } else {
        const potion = makeItem(state, 'potion');
        if (addToBag(state, potion) === 'none') giveHere(state, `${name}의 물약`, [potion]);
        say(state, `${name}: 물을 병에 담았다 · 회복 물약 +1`);
      }
      return;
    case 'rubble':
      if (opt === 0) {
        say(state, `${name}: 석상을 들어 올렸다`);
        giveHere(state, `${name} 아래`, rewardItems(state, 2, 'uncommon', 'valuable'));
      } else if (ok) {
        say(state, `${name}: 조심히 파냈다`);
        giveHere(state, `${name} 아래`, rewardItems(state, 1, 'uncommon', 'valuable'));
      } else {
        const dmg = Math.max(1, pct(h.maxHp, 10));
        say(state, `${name}: 돌이 무너졌다! 피해 ${dmg} · 소리가 울린다`);
        wake(state, 10);
        hurtHero(state, dmg, '무너진 석상에 깔렸다');
      }
      return;
    case 'strongbox':
      if (opt === 0) {
        if (ok) {
          say(state, `${name}: 자물쇠가 풀렸다`);
          giveHere(state, `${name}`, rewardItems(state, 1, 'rare'));
        } else {
          const dmg = Math.max(1, pct(h.maxHp, 12));
          say(state, `${name}: 독침이 튀어나왔다! 피해 ${dmg}`);
          hurtHero(state, dmg, '금고의 독침에 찔렸다');
        }
      } else {
        const woke = wake(state, 14);
        say(state, `${name}: 금고를 부쉈다 · 쾅! ${woke > 0 ? `${woke}마리가 깨어났다` : ''}`);
        giveHere(state, `${name}`, rewardItems(state, 1, 'uncommon'));
      }
      return;
    case 'prisoner':
      if (opt === 0) {
        if (ok) {
          const gift = rngNext(state) < 0.5 ? [makeItem(state, 'key')] : [makeItem(state, 'potion', 'common', 2)];
          say(state, `${name}: "고맙소! 이거라도 받으시오."`);
          giveHere(state, `${name}의 선물`, gift);
        } else {
          say(state, `${name}: 함정이다! 사슬을 벗은 것은 괴물이었다`);
          ambush(state);
        }
      } else {
        say(state, `${name}: 거짓은 없었다. 그는 물약을 건네고 떠났다`);
        giveHere(state, `${name}의 선물`, [makeItem(state, 'potion')]);
      }
      return;
    case 'runes':
      if (opt === 0) {
        revealExits(state);
        say(state, `${name}: 문자가 길을 보여 준다 · 지도에 탈출구가 정확히 드러났다`);
      } else if (ok) {
        h.buffPower = (h.buffPower ?? 0) + 15;
        say(state, `${name}: 힘이 흘러든다 · 이 판 동안 주는 피해 +15%`);
      } else {
        h.hpCutPct = Math.min(40, h.hpCutPct + 10);
        recomputeHero(state);
        say(state, `${name}: 저주가 스며든다 · 이 판 동안 최대 체력 -10%`);
      }
      return;
    case 'campfire':
      if (opt === 0) {
        const heal = Math.min(h.maxHp - h.hp, pct(h.maxHp, 20));
        h.hp += heal;
        const woke = wake(state, 12);
        say(state, `${name}: 몸을 녹였다 · 체력 +${heal}${woke > 0 ? ` · 연기에 ${woke}마리가 깨어났다` : ''}`, heal);
      } else {
        say(state, `${name}: 재 속에서 무언가를 찾았다`);
        giveHere(state, `${name}의 재`, rewardItems(state, 1, 'rare', 'valuable'));
      }
      return;
    case 'demon':
      if (opt === 0) {
        h.hpCutPct = Math.min(40, h.hpCutPct + 20);
        recomputeHero(state);
        say(state, `${name}: 계약이 맺어졌다 · 이 판 동안 최대 체력 -20%`);
        giveHere(state, `${name}의 대가`, rewardItems(state, 1, state.difficulty === 'nightmare' ? 'unique' : 'legendary', 'equip'));
      } else {
        say(state, `${name}: 목소리가 비명을 지르며 사라졌다`);
        giveHere(state, `${name}`, rewardItems(state, 1, 'rare'));
      }
      return;
    case 'shrine':
      if (opt === 0) {
        if (ok) {
          h.buffPower = (h.buffPower ?? 0) + 5;
          h.encounterImmune = Math.max(h.encounterImmune, 300);
          say(state, `${name}: 따뜻한 빛이 감싼다 · 이 판 동안 주는 피해 +5% · 30초 동안 몬스터가 다가오지 않는다`);
        } else {
          say(state, `${name}: 아무 대답도 없다`);
        }
      } else {
        h.hpCutPct = Math.min(40, h.hpCutPct + 5);
        recomputeHero(state);
        say(state, `${name}: 동전을 챙겼다 · 등 뒤가 서늘하다 (이 판 최대 체력 -5%)`);
        giveHere(state, `${name}의 헌금함`, rewardItems(state, 1, 'uncommon', 'valuable'));
      }
      return;
    case 'fallen':
      if (opt === 0) {
        if (ok) {
          const n = 2 + (rngNext(state) < 0.5 ? 1 : 0);
          const mats = Array.from({ length: n }, () => makeItem(state, COMMON_MATERIAL_IDS[Math.floor(rngNext(state) * COMMON_MATERIAL_IDS.length)], 'common', 1));
          say(state, `${name}: 쓸 만한 것을 찾았다`);
          giveHere(state, `${name}의 짐`, [...mats, makeItem(state, 'potion')]);
        } else {
          const dmg = Math.max(1, pct(h.maxHp, 8));
          say(state, `${name}: 시체에서 독기가 피어올랐다 · 피해 ${dmg}`);
          hurtHero(state, dmg, '시체의 독기를 마셨다');
        }
      } else {
        const woke = wake(state, 8);
        say(state, `${name}: 그를 묻어 주었다. 품에서 무언가가 나왔다${woke > 0 ? ` · 그사이 ${woke}마리가 깨어났다` : ''}`);
        giveHere(state, `${name}의 유품`, rngNext(state) < 0.4 ? [makeItem(state, 'key')] : rewardItems(state, 1, 'uncommon', 'equip'));
      }
      return;
    case 'cache':
      if (opt === 0) {
        const woke = wake(state, 12);
        const t = CLASSES[h.classId].throwable;
        const items = [makeItem(state, 'potion'), ...(t !== null ? [makeItem(state, t, 'common', 2)] : [])];
        say(state, `${name}: 판자를 뜯어냈다 · 쿵!${woke > 0 ? ` ${woke}마리가 깨어났다` : ''}`);
        giveHere(state, `${name}`, items);
      } else if (ok) {
        const mats = Array.from({ length: 3 }, () => makeItem(state, COMMON_MATERIAL_IDS[Math.floor(rngNext(state) * COMMON_MATERIAL_IDS.length)], 'common', 1));
        say(state, `${name}: 손끝에 재료 꾸러미가 걸렸다`);
        giveHere(state, `${name}`, mats);
      } else {
        const dmg = Math.max(1, pct(h.maxHp, 8));
        say(state, `${name}: 틈 속의 거미에게 물렸다! 피해 ${dmg}`);
        hurtHero(state, dmg, '보급 창고의 거미에게 물렸다');
      }
      return;
    case 'mirror':
      if (opt === 0) {
        if (ok) {
          revealExits(state);
          revealSpecialRooms(state);
          say(state, `${name}: 거울 속에 던전이 비친다 · 보스방·잠긴 방·탈출구가 지도에 드러났다`);
        } else {
          say(state, `${name}: 거울 속의 무언가가 손을 뻗었다!`);
          ambush(state);
        }
      } else {
        wake(state, 10);
        say(state, `${name}: 거울이 산산조각 났다 · 뒤에 숨겨진 것이 있다`);
        giveHere(state, `${name} 뒤`, rewardItems(state, 1, 'rare', 'valuable'));
      }
      return;
  }
}

/** 검은 거울: 보스방·잠긴 방을 지도에 드러낸다 */
function revealSpecialRooms(state: GameState): void {
  const bossRoom = state.monsters.find((m) => m.roomSpawn && defOf(state, m).boss === true)?.roomId ?? -1;
  for (const r of state.rooms) {
    if (!r.locked && r.id !== bossRoom) continue;
    for (let y = Math.max(0, r.y - 1); y <= Math.min(state.height - 1, r.y + r.h); y++) {
      for (let x = Math.max(0, r.x - 1); x <= Math.min(state.width - 1, r.x + r.w); x++) state.explored[y * state.width + x] = 1;
    }
  }
}

/** 소리: 반경 안의 잠든 몬스터를 깨운다 */
function wake(state: GameState, radius: number): number {
  const h = state.hero;
  let n = 0;
  for (const m of state.monsters) {
    if (!m.alive || m.active || manhattan(m.x, m.y, h.x, h.y) > radius) continue;
    m.active = true;
    n++;
  }
  return n;
}

/** 함정: 옆 칸에 엘리트가 나타나 기습한다 */
function ambush(state: GameState): void {
  const h = state.hero;
  const kinds: readonly MonsterKind[] = MONSTER_KIND_LIST;
  const kind = kinds[Math.floor(rngNext(state) * kinds.length)];
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const x = h.x + dx;
    const y = h.y + dy;
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || state.tiles[y * state.width + x] !== 1) continue;
    if (state.monsters.some((m) => m.alive && m.x === x && m.y === y)) continue;
    const m = createMonster(state.monsters.length, kind, x, y, state.roomOf[y * state.width + x], state.difficulty === 'nightmare' ? 'nightmare' : 'elite');
    m.active = true;
    state.monsters.push(m);
    startEncounter(state, m, 1, true);
    return;
  }
}

/** 지도 공개: 열린 탈출구의 정확한 자리 + 숨은 고정 탈출구 */
function revealExits(state: GameState): void {
  for (const e of state.exits) {
    e.hintX = e.x;
    e.hintY = e.y;
    state.explored[e.y * state.width + e.x] = 1;
  }
}

function say(state: GameState, text: string, heal = 0): void {
  log(state, 'site', text);
  if (heal > 0) state.events.push({ type: 'item', text: `체력 +${heal}`, fx: { target: 'hero', kind: 'heal', amount: heal, label: '회복' } });
}

function log(state: GameState, type: EventType, text: string): void {
  state.events.push({ type, text });
}
