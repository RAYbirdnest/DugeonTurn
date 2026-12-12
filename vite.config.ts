import { defineConfig, type Plugin } from 'vite';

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

// GitHub Pages(https://raybirdnest.github.io/DugeonTurn/)처럼 하위 경로에서도 열리도록 상대 경로로 빌드한다
export default defineConfig({
  base: './',
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [versionFile()],
  build: {
    // Firebase(로그인·DB)는 첫 화면 뒤에 따로 불러오는 큰 덩어리(약 600kB)라 경고 기준을 올려 둔다
    chunkSizeWarningLimit: 700,
  },
});
