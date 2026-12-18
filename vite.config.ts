import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { PATCH_NOTES } from './src/patchNotes';

// 빌드마다 다른 번호. 게임은 이 번호를 들고 있고, 배포된 version.json의 번호가 다르면 "새 업데이트"를 알린다
const BUILD_ID = String(Date.now());

function versionFile(): Plugin {
  return {
    name: 'dungeonturn-version',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) });
    },
  };
}

// 그림 파일별 내용 번호 (src/render/assetUrl.ts). 내용이 같으면 배포해도 주소가 같아 브라우저 캐시를 그대로 쓴다
function assetHashes(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out[relative(dir, p).split('\\').join('/')] = createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 8);
    }
  };
  walk(dir);
  return out;
}

// GitHub Pages(https://raybirdnest.github.io/DugeonTurn/)처럼 하위 경로에서도 열리도록 상대 경로로 빌드한다
export default defineConfig({
  base: './',
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    __ASSET_HASH__: JSON.stringify(assetHashes('public/assets')),
    // 패치노트 전문(약 100kB)은 소식 창을 열 때 import()로 불러온다. 첫 화면에는 맨 위 항목만 넣는다
    __PATCH_LATEST__: JSON.stringify(PATCH_NOTES[0]),
  },
  plugins: [versionFile()],
  build: {
    // Firebase(로그인·DB)는 첫 화면 뒤에 따로 불러오는 큰 덩어리(약 600kB)라 경고 기준을 올려 둔다
    chunkSizeWarningLimit: 700,
  },
});
