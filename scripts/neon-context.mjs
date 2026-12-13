// Gemini용 코드 묶음 만들기: 구글 드라이브가 .ts를 동영상으로 인식해서 못 읽으므로, 소스를 .txt 몇 개로 합친다.
// 사용: npm run context   (출력: 참고/neon-context-*.txt, 기존 묶음은 덮어쓴다)
// neon-* 브랜치에 올리면 GitHub Actions(.github/workflows/check.yml)가 점검 통과 뒤 실행하고, 이 파일들만 담은 커밋을 하나 더 만든다.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2] ?? '참고';
const sh = (c) => execSync(c, { encoding: 'utf8' }).trim();
const head = sh('git rev-parse --short=7 HEAD');
const version = (readFileSync('src/patchNotes.ts', 'utf8').match(/version: '([^']+)'/) ?? [])[1] ?? '?';
const files = sh('git ls-files').split('\n').filter(Boolean);
const EXTRA = ['index.html', 'vite.config.ts', 'tsconfig.json', 'package.json', 'firestore.rules'];
const code = files.filter((f) => (f.startsWith('src/') && f.endsWith('.ts')) || EXTRA.includes(f)).sort();
const group = (f) => (f.startsWith('src/sim/') ? '01-sim' : f.startsWith('src/render/') ? '02-render' : f === 'src/main.ts' ? '03-main' : '04-rest');
const groups = new Map();
for (const f of code) groups.set(group(f), [...(groups.get(group(f)) ?? []), f]);

mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (/^neon-context-.*\.txt$/.test(f)) rmSync(join(outDir, f));

const note = `코드 기준 커밋 ${head} (v${version}). 이 묶음을 넣은 커밋은 '참고/' 파일만 더하고 코드는 바꾸지 않는다. BASE는 사용자(또는 muse)가 알려 주는 main 최신 커밋이다.`;
const assets = files.filter((f) => f.startsWith('public/assets/')).map((f) => f.replace('public/assets/', ''));
const idx = [
  'DungeonTurn 코드 묶음 인덱스',
  note,
  "드라이브가 .ts를 동영상으로 인식하는 문제를 피하려고 .txt로 합친 것이다. 각 파일은 '===== FILE: 경로 (N줄) =====' 줄로 시작한다.",
  `이미지 에셋 (public/assets/): ${assets.length > 0 ? assets.join(', ') : '없음'}`,
  '',
];
for (const [g, list] of [...groups].sort()) {
  let tot = 0;
  const body = [];
  const lines = [];
  for (const f of list) {
    const t = readFileSync(f, 'utf8');
    const n = t.split('\n').length;
    tot += n;
    body.push(`\n\n===== FILE: ${f} (${n}줄) =====\n${t}`);
    const ex = [...t.matchAll(/^export (?:async )?(?:function|const|class|interface|type|enum) ([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
    lines.push(`- ${f} (${n}줄)${ex.length > 0 ? `: ${ex.slice(0, 40).join(', ')}${ex.length > 40 ? ' …' : ''}` : ''}`);
  }
  const name = `neon-context-${g}.txt`;
  writeFileSync(join(outDir, name), `# ${name} · ${note} · 파일 ${list.length}개 · ${tot}줄\n${body.join('')}`);
  idx.push(`## ${name} (${list.length}개 파일, ${tot}줄)`, ...lines, '');
}
writeFileSync(join(outDir, 'neon-context-00-index.txt'), idx.join('\n'));
console.log(`${outDir}/neon-context-*.txt  (코드 ${head}, v${version}, 파일 ${code.length}개)`);
