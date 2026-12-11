import { defineConfig } from 'vite';

// GitHub Pages(https://raybirdnest.github.io/DugeonTurn/)처럼 하위 경로에서도 열리도록 상대 경로로 빌드한다
export default defineConfig({
  base: './',
});
