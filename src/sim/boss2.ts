// 보스별 상태 확인: 이졸데는 빛과 어둠, 아스카르는 화약통에 약하다. 단계와 공격은 bossStage.ts
import { deedAll } from './deeds';
import { isLit } from './torch';
import type { GameState, Monster } from './types';

/** 이졸데가 어둠 속에 있다 */
export function isoldeInDark(state: GameState, m: Monster): boolean {
  return state.turn !== undefined && !isLit(state, m.x, m.y);
}

/** 폭발에 휘말린 아스카르는 크게 휘청인다 */
export function askarBlasted(state: GameState, m: Monster): void {
  if (m.kind !== 'warlordAskar' || !m.alive || m.boss === undefined) return;
  m.boss.vulnTicks = 40;
  deedAll(state, 'askar');
  m.stun = Math.max(m.stun, 10);
  m.castingCheckId = -1;
  state.events.push({ type: 'groggy', text: '아스카르가 제 화약에 당했다! 4턴 동안 피해 +45%' });
}
