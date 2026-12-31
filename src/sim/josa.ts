// 받침에 맞는 조사 고르기 (v8.1.6). 「석궁(으)로」 → 「석궁으로」, 「단검을(를)」 → 「단검을」
// 글을 쓸 때는 을(를) · 이(가) · 은(는) · 과(와) · (으)로 라고만 적으면 된다. 알림과 창과 던전 기록이 모두 fixJosa를 거친다.

/** 소리의 끝: 0 받침 없음 · 1 받침 있음 · 2 ㄹ 받침 · null 읽는 법을 모른다 */
function ending(c: string): 0 | 1 | 2 | null {
  const n = c.charCodeAt(0) - 0xac00;
  if (n >= 0 && n < 11172) return n % 28 === 0 ? 0 : n % 28 === 8 ? 2 : 1;
  // 숫자: 영 일 이 삼 사 오 육 칠 팔 구
  if (c >= '0' && c <= '9') return ([1, 2, 0, 1, 0, 0, 1, 2, 2, 0] as const)[Number(c)];
  // 영문 이름: 엘 엠 엔으로 끝나는 말만 받침으로 읽는다
  if (/[a-z]/i.test(c)) return /l/i.test(c) ? 2 : /[mn]/i.test(c) ? 1 : 0;
  return null;
}
/** 닫는 따옴표와 괄호는 건너뛰고 앞 글자를 본다 */
const CLOSERS = '」』"”\'’)\\]';
const TAIL = new RegExp(`(\\S)[${CLOSERS}]*$`);
const MARK = new RegExp(`([^\\s${CLOSERS}])([${CLOSERS}]*)(이\\(가\\)|을\\(를\\)|은\\(는\\)|과\\(와\\)|\\(으\\)로)`, 'g');

/** 낱말에 조사를 붙인다. yes 받침이 있을 때 · no 없을 때 */
export function josa(word: string, yes: string, no: string): string {
  const c = TAIL.exec(word)?.[1];
  const e = c === undefined ? null : ending(c);
  return word + (e === null || e === 0 || (e === 2 && yes === '으로') ? no : yes);
}

/** 다 쓴 글에서 을(를) 같은 표기를 하나로 고른다. 읽는 법을 모르는 글자 뒤는 그대로 둔다 */
export function fixJosa(s: string): string {
  if (!s.includes('(')) return s;
  return s.replace(MARK, (all: string, c: string, close: string, j: string) => {
    const e = ending(c);
    if (e === null) return all;
    if (j === '(으)로') return `${c}${close}${e === 1 ? '으로' : '로'}`;
    return c + close + (e === 0 ? j[2] : j[0]);
  });
}
