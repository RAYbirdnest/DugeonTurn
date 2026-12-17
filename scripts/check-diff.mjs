// 손상 점검: 기준(main)과 비교해서 공백만 뭉개졌거나 깨진 글자·이모지가 섞인 파일을 찾는다.
// 사용: node scripts/check-diff.mjs [기준 ref, 기본 origin/main]   (실패하면 종료 코드 1)
// GitHub Actions(.github/workflows/check.yml)가 neon-* 브랜치에서 돌린다. 점검 기준은 MUSE.md 4-1과 같다.
import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'origin/main';
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const gitBuf = (...a) => execFileSync('git', a, { maxBuffer: 1 << 28 });
const mergeBase = git('merge-base', base, 'HEAD').trim();

const sum = (out) => {
  if (out.trim() === '') return 0; // 변경 없음
  const [add, del] = out.trim().split(/\s+/);
  return add === '-' ? null : Number(add) + Number(del); // 바이너리는 null
};
const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
const files = git('diff', '--name-status', '--diff-filter=M', mergeBase, 'HEAD').split('\n').filter(Boolean)
  .map((l) => l.split('\t')[1]).filter((f) => f && !f.startsWith('참고/neon-context-'));
const addedSrcFiles = git('diff', '--name-status', '--diff-filter=A', mergeBase, 'HEAD').split('\n').filter(Boolean)
  .map((l) => l.split('\t')[1]).filter((f) => f && f.startsWith('src/'));

const fails = [];
const warns = [];
for (const f of files) {
  const A = sum(git('diff', '--numstat', mergeBase, 'HEAD', '--', f));
  if (A === null) continue; // 바이너리
  const B = sum(git('diff', '-w', '--ignore-blank-lines', '--numstat', mergeBase, 'HEAD', '--', f)) ?? 0;
  if (A - B > 10 && A > 2 * B) fails.push(`${f}: 공백 변경이 대부분 (전체 ${A}줄 중 실제 변경 ${B}줄)`);
  else if (A >= 100 && B <= A / 3) fails.push(`${f}: 들여쓰기 일괄 변경 의심 (전체 ${A}줄 중 실제 변경 ${B}줄)`);
  const added = git('diff', '-U0', mergeBase, 'HEAD', '--', f).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'));
  if (added.some((l) => l.includes('�'))) fails.push(`${f}: 깨진 글자(U+FFFD)가 추가됨`);
  const oldBuf = gitBuf('show', `${mergeBase}:${f}`);
  const newBuf = gitBuf('show', `HEAD:${f}`);
  if (!oldBuf.includes(13) && newBuf.includes(13)) fails.push(`${f}: 줄 끝 문자(CR)가 새로 생김`);
  const oldTxt = oldBuf.toString('utf8');
  const newTxt = newBuf.toString('utf8');
  const e0 = (oldTxt.match(emojiRe) ?? []).length;
  const e1 = (newTxt.match(emojiRe) ?? []).length;
  if (f.startsWith('src/')) {
    if (e1 > 0) fails.push(`${f}: src/ 코드에 이모지·장식 기호 ${e1}개 금지 (이모지 전면 금지 규칙)`);
  } else if (e1 > e0) {
    fails.push(`${f}: 이모지·장식 기호 추가 금지 (${e0}개 → ${e1}개)`);
  }
  const l0 = oldTxt.split('\n').length;
  const l1 = newTxt.split('\n').length;
  if (l0 - l1 > 50) warns.push(`${f}: ${l0}줄 → ${l1}줄로 ${l0 - l1}줄 짧아졌다 (끝이 잘렸는지 확인)`);
}
for (const f of addedSrcFiles) {
  const newBuf = gitBuf('show', `HEAD:${f}`);
  if (newBuf.includes(13)) fails.push(`${f}: 줄 끝 문자(CR)가 포함됨`);
  const newTxt = newBuf.toString('utf8');
  if (newTxt.includes('\uFFFD')) fails.push(`${f}: 깨진 글자(U+FFFD)가 포함됨`);
  const e1 = (newTxt.match(emojiRe) ?? []).length;
  if (e1 > 0) fails.push(`${f}: 새 src/ 파일에 이모지·장식 기호 ${e1}개 금지 (이모지 전면 금지 규칙)`);
}
for (const w of warns) console.log(`::warning::${w}`);
for (const x of fails) console.log(`::error::${x}`);
console.log(`점검한 수정 파일 ${files.length}개 / 신규 src ${addedSrcFiles.length}개 / 실패 ${fails.length} / 주의 ${warns.length}`);
process.exit(fails.length > 0 ? 1 : 0);
