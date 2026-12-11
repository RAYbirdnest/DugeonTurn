import { defineConfig } from 'vite';

// GitHub Pages(https://raybirdnest.github.io/DugeonTurn/)처럼 하위 경로에서도 열리도록 상대 경로로 빌드한다
export default defineConfig({
  base: './',
  build: {
    // Firebase(로그인·DB)는 첫 화면 뒤에 따로 불러오는 큰 덩어리(약 600kB)라 경고 기준을 올려 둔다
    chunkSizeWarningLimit: 700,
  },
});
