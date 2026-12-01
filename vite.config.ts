import { defineConfig, loadEnv } from 'vite';
// 모험 시험 조작판(로컬 전용, scripts/adv-testkit/README.md). apply: 'serve'라 `npm run build`에는 붙지 않는다.
import { advDevPanel } from './scripts/adv-testkit/devpanel.mjs';

// base를 상대 경로로 두면 GitHub Pages처럼 하위 경로에 배포해도 동작한다.
export default defineConfig(({ mode }) => ({
  base: './',
  // public 그림 주소 뒤에 붙여 배포마다 새로 받게 하는 값(src/assetUrl.ts)
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  server: { port: 5173, strictPort: true },
  plugins: [advDevPanel(loadEnv(mode, process.cwd(), 'VITE_'))],
}));
