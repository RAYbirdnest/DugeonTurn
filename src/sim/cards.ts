// 카드 전투 시험 (훈련장 전용): 공격은 손패에서 카드를 골라 내고, 막기와 그로기 마무리는 지금 조작 그대로 한다.
// 여기에는 카드 자료와 덱 규칙만 둔다. 카드 효과는 combat.ts playCard가 처리한다. 본 게임 전투는 state.cards가 없어 영향을 받지 않는다.
import { rngNext } from './rng';

export type CardId = 'slash' | 'guard' | 'rend' | 'break' | 'riposte' | 'breath' | 'verdict';

export interface CardDef {
  name: string;
  kind: 'attack' | 'defense' | 'utility';
  /** 카드 가운데 크게 보이는 글자 */
  big: string;
  /** 짧은 설명 (줄 단위) */
  lines: readonly string[];
}

export const CARDS: Readonly<Record<CardId, CardDef>> = {
  slash: { name: '베기', kind: 'attack', big: '100%', lines: ['기본 공격'] },
  guard: { name: '방패 세우기', kind: 'defense', big: '보호막', lines: ['체력의 18%'] },
  rend: { name: '가르기', kind: 'attack', big: '80%', lines: ['출혈 8초'] },
  break: { name: '갑옷 깨기', kind: 'attack', big: '60%', lines: ['무력화를 크게 깎음'] },
  riposte: { name: '반격 태세', kind: 'defense', big: '250%', lines: ['다음 Perfect·Great', '막기에 추가 반격'] },
  breath: { name: '숨 고르기', kind: 'utility', big: '2장 뽑기', lines: ['행동 게이지 절반 유지'] },
  verdict: { name: '심판의 일격', kind: 'attack', big: '60%', lines: ['방패 각인 전부 소모', '각인마다 +130%'] },
};

/** 검 덱 10장 */
export const SWORD_DECK: readonly CardId[] = ['slash', 'slash', 'slash', 'guard', 'guard', 'rend', 'break', 'riposte', 'breath', 'verdict'];

export const HAND_SIZE = 4;
export const HAND_MAX = 5;

export interface CardFight {
  draw: CardId[];
  hand: CardId[];
  discard: CardId[];
  /** 반격 태세 준비됨 */
  riposte: boolean;
  /** 적이 다음에 쓸 기술 순번 (미리 보여 준다) */
  enemyStep: number;
  /** 결과 화면용 기록 */
  played: number;
  perfects: number;
  startTick: number;
}

function shuffle(holder: { rng: number }, list: CardId[]): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rngNext(holder) * (i + 1)));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

/** 손패가 upTo장이 될 때까지 뽑는다. 뽑을 더미가 비면 버린 더미를 섞어 다시 쓴다 */
export function drawTo(holder: { rng: number }, c: CardFight, upTo: number): void {
  const want = Math.min(HAND_MAX, upTo);
  while (c.hand.length < want) {
    if (c.draw.length === 0) {
      if (c.discard.length === 0) return;
      c.draw = c.discard;
      c.discard = [];
      shuffle(holder, c.draw);
    }
    c.hand.push(c.draw.pop() as CardId);
  }
}

export function createCardFight(holder: { rng: number }, tick: number): CardFight {
  const c: CardFight = { draw: [...SWORD_DECK], hand: [], discard: [], riposte: false, enemyStep: 0, played: 0, perfects: 0, startTick: tick };
  shuffle(holder, c.draw);
  drawTo(holder, c, HAND_SIZE);
  return c;
}
