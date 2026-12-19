// v1.6 나이트메어 패턴 변형 이름 (근접·레인저·마법 방어 화면이 함께 쓴다)
import type { CheckAffix } from '../sim/types';

/** 변형 이름 (패턴 위에 작게) */
export const AFFIX_LABEL: Record<CheckAffix, string> = {
  memory: '기억',
  haste: '급습',
  decoy: '가짜 표적',
  drift: '떠도는 표적',
  blink: '깜박임',
  reverse: '역회전',
  chain: '연쇄',
};
