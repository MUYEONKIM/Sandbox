import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runnerImport, type Plugin } from 'vite';

/**
 * 접속할 때 처음 읽는 그림(src/art/sprites.ts firstSprites) 수백 개를 파일 하나로 묶는다(2026-12-29 접속 빠르게).
 * 짜임: 머리 길이(4바이트, 리틀 엔디언) + 머리(JSON [[이름, 바이트 수], ...]) + 그림 파일 바이트 그대로. 읽는 쪽은 src/art/spritePack.ts.
 * 이름 끝은 내용의 해시라 그림이나 목록이 바뀔 때만 달라진다. 개발 서버에서는 만들지 않고 이름이 빈 글자다.
 */
export function spritePack(): Plugin {
  let file = '';
  let bytes: Buffer;
  return {
    name: 'sprite-pack',
    async config(_, { command }) {
      if (command === 'build') {
        const root = new URL('..', import.meta.url);
        const { module } = await runnerImport<typeof import('../src/art/sprites')>(new URL('src/art/sprites.ts', root).pathname.replace(/^\/(\w:)/, '$1'));
        const files = module.firstSprites().map((name) => [name, readFileSync(new URL(`public/${module.spriteFile(name)}`, root))] as const);
        const head = Buffer.from(JSON.stringify(files.map(([name, data]) => [name, data.length])));
        const size = Buffer.alloc(4);
        size.writeUInt32LE(head.length);
        bytes = Buffer.concat([size, head, ...files.map(([, data]) => data)]);
        file = `assets/sprites-${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.bin`;
      }
      return { define: { __SPRITE_PACK__: JSON.stringify(file) } };
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: file, source: bytes });
    },
  };
}
