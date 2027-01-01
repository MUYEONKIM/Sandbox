import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { spritePack } from './scripts/sprite-pack.ts';

// 아직 그림이 오지 않은 장면에서는 요청하지 않고 대신 쓸 배경을 고른다.
const sceneArt = ['talk-bg', 'guest-acts', 'trip', 'npc-talk', 'npc-talk/mood'].flatMap((dir) =>
  readdirSync(new URL(`./public/sprites/${dir}/`, import.meta.url))
    .filter((f) => f.endsWith('.webp') && (dir !== 'trip' || /^(bg|nook)-/.test(f)))
    .map((f) => `${dir}/${f.slice(0, -5)}`),
);

// base를 상대 경로로 두면 GitHub Pages처럼 하위 경로에 배포해도 동작한다.
export default defineConfig({
  base: './',
  plugins: [spritePack()],
  // public 그림 주소 뒤에 붙여 배포마다 새로 받게 하는 값(src/assetUrl.ts)
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)), __SCENE_ART__: JSON.stringify(sceneArt) },
  server: {
    port: 5173,
    strictPort: true,
    // dev 서버 파일 감시에서 뺄 곳(vite 기본 .git·node_modules 등 뒤에 붙는다). 2026-12-02 본 저장소 5173 서버가 .claude/worktrees 아래
    // 서브에이전트 worktree의 dist를 끝없이 다시 읽어 CPU 2.7코어를 쓰던 것을 PM이 찾음. art-source·dist도 게임 코드가 아니라 뺀다.
    watch: { ignored: ['**/.claude/**', '**/art-source/**', '**/dist/**'] },
  },
});
