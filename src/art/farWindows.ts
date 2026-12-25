import type Phaser from 'phaser';
import { sprite, type SpriteName } from './sprites';
import { hash2 } from './pixels';

/**
 * 맵 밖 먼 건물 그림의 창 자리(2026-12-25): 밤에 그 창에만 따뜻한 불을 켠다(game/outlandLayer.ts).
 * 창 하나는 [x, y, 길이]를 이어 적은 가로 줄들이다(그림 왼쪽 위가 0, 0). 좌우를 뒤집은 그림(-x)은 같은 자리를 뒤집어 쓴다.
 * 그림을 바꾸면 이 자리도 다시 뽑는다.
 */
const FAR_WINDOWS: Record<string, readonly (readonly number[])[]> = {
  'city/tw-far-e': [
    [44, 83, 4, 44, 84, 4, 44, 85, 4, 44, 86, 4, 44, 87, 4, 44, 88, 4, 44, 89, 4, 44, 90, 4, 44, 91, 4, 44, 92, 4, 44, 93, 4, 44, 94, 3],
    [56, 77, 4, 55, 78, 5, 55, 79, 5, 55, 80, 5, 55, 81, 5, 55, 82, 5, 55, 83, 5, 55, 84, 5, 55, 85, 5, 55, 86, 5, 55, 87, 5, 55, 88, 4],
  ],
  'city/tw-far-f': [
    [14, 21, 2, 14, 22, 2, 14, 23, 2, 14, 24, 2, 14, 25, 2],
    [8, 32, 4, 8, 33, 4, 8, 34, 4, 8, 35, 4, 8, 36, 4, 8, 37, 4],
    [19, 34, 3, 19, 35, 3, 19, 36, 3, 19, 37, 3, 19, 38, 3, 19, 39, 3],
    [8, 49, 4, 8, 50, 4, 8, 51, 4, 10, 52, 2],
    [19, 52, 3, 19, 53, 3, 19, 54, 3, 19, 55, 3, 19, 56, 3, 19, 57, 3],
    [36, 41, 4, 36, 42, 4, 36, 43, 4, 36, 44, 4, 36, 45, 4, 36, 46, 4],
    [35, 58, 4, 35, 59, 4, 35, 60, 4, 35, 61, 4],
    [60, 42, 2, 58, 43, 2, 61, 43, 1, 60, 44, 1, 58, 45, 4, 58, 46, 4],
    [55, 60, 5, 55, 61, 5, 55, 62, 5, 55, 63, 5, 55, 64, 5, 55, 65, 5, 55, 66, 5],
    [72, 60, 4, 72, 61, 4, 72, 62, 4, 72, 63, 4, 72, 64, 4, 72, 65, 4, 72, 66, 4, 72, 67, 4, 72, 68, 4],
  ],
  'city/tw-far-g': [
    [13, 29, 4, 13, 30, 4, 13, 31, 4, 13, 32, 4, 13, 33, 4, 14, 34, 3],
    [31, 34, 3, 31, 35, 3, 31, 36, 3, 31, 37, 3, 31, 38, 3],
    [56, 30, 1, 56, 31, 1, 56, 32, 1, 56, 33, 1, 56, 34, 1, 56, 35, 1],
    [56, 50, 1, 56, 51, 1, 56, 52, 1, 56, 53, 1, 56, 54, 1],
    [58, 67, 1, 58, 68, 1, 58, 69, 1, 58, 70, 1, 58, 71, 1, 58, 72, 1, 58, 73, 1],
    [13, 53, 4, 13, 54, 4, 13, 55, 4, 14, 56, 3, 13, 57, 3],
    [15, 77, 4, 15, 78, 4, 15, 79, 4, 15, 80, 4, 15, 81, 4, 15, 82, 4, 15, 83, 4],
    [28, 76, 5, 28, 77, 5, 28, 78, 5, 28, 79, 5, 28, 80, 5, 28, 81, 5, 30, 82, 3],
  ],
  'land/ct-far-a': [
    [16, 32, 1, 20, 32, 1, 16, 33, 1, 18, 33, 3, 16, 34, 1, 18, 34, 3, 16, 35, 1, 18, 35, 3, 18, 36, 3, 19, 37, 2],
    [34, 33, 1, 29, 34, 1, 29, 35, 2, 29, 36, 2, 32, 36, 2, 29, 37, 2, 32, 37, 3, 28, 38, 3, 32, 38, 2, 29, 39, 2, 32, 39, 3, 33, 40, 2],
    [15, 49, 1, 15, 50, 2, 19, 50, 2, 15, 51, 2, 18, 51, 1, 15, 52, 2, 18, 52, 2, 15, 53, 2, 18, 53, 2, 15, 54, 2, 18, 54, 2, 18, 55, 1],
    [33, 54, 1, 29, 56, 4, 29, 57, 3, 29, 58, 1, 31, 58, 1, 31, 59, 1],
    [53, 51, 1, 52, 52, 2, 49, 53, 1, 51, 53, 3, 49, 54, 6, 49, 55, 6, 49, 56, 3, 53, 56, 1, 49, 57, 2],
  ],
  'land/ct-far-b': [
    [15, 28, 4, 15, 29, 2, 15, 30, 1, 15, 31, 2, 16, 32, 2, 18, 33, 1],
    [20, 29, 3, 20, 30, 1, 22, 30, 1, 23, 31, 1, 22, 32, 2, 20, 33, 4, 21, 34, 3],
    [16, 46, 1, 16, 47, 3, 16, 48, 3, 16, 49, 3, 16, 50, 2, 16, 51, 3, 17, 52, 2],
    [21, 48, 3, 21, 49, 3, 21, 50, 3, 21, 51, 3, 21, 52, 3, 21, 53, 3, 23, 54, 1],
    [31, 73, 2, 33, 74, 2, 30, 75, 1, 33, 75, 1, 30, 76, 1, 33, 76, 1, 30, 77, 1, 33, 77, 1, 30, 78, 5, 32, 79, 4],
    [16, 76, 2, 16, 77, 2, 16, 78, 3, 16, 79, 4, 16, 80, 5, 16, 81, 5, 16, 82, 5, 17, 83, 4],
  ],
  'land/ct-far-c': [
    [55, 28, 1, 54, 29, 2, 54, 30, 2, 54, 31, 2, 54, 32, 2, 54, 33, 2, 54, 34, 1],
    [51, 30, 2, 51, 31, 2, 51, 32, 2, 51, 33, 2, 51, 34, 2, 51, 35, 2, 51, 36, 1],
    [20, 32, 1, 20, 33, 1, 20, 34, 1, 20, 35, 1],
    [22, 32, 1, 22, 33, 3, 22, 34, 3, 22, 35, 3, 24, 36, 1],
    [29, 33, 1, 30, 34, 1, 29, 35, 2, 29, 36, 2],
    [36, 34, 2, 36, 35, 2, 36, 36, 2, 36, 37, 2, 36, 38, 2, 36, 39, 2],
    [39, 35, 2, 39, 36, 2, 39, 37, 3, 39, 38, 3, 39, 39, 3, 39, 40, 3],
  ],
  'land/ct-far-d': [
    [10, 24, 3, 10, 25, 3, 10, 26, 3, 10, 27, 3, 10, 28, 3, 11, 29, 2],
    [14, 25, 2, 14, 26, 3, 14, 27, 3, 14, 28, 3, 14, 29, 3, 14, 30, 3],
    [31, 31, 1, 31, 32, 3, 31, 33, 3, 31, 34, 3, 31, 35, 3, 31, 36, 3],
    [27, 46, 3, 27, 47, 3, 27, 48, 3, 27, 49, 3, 27, 50, 3, 28, 51, 2],
    [31, 48, 3, 31, 49, 3, 31, 50, 3, 31, 51, 3, 31, 52, 3, 33, 53, 1],
    [58, 53, 1, 57, 54, 2, 57, 55, 2, 57, 56, 2],
    [10, 56, 3, 10, 57, 3, 10, 58, 3, 10, 59, 3, 10, 60, 3],
    [14, 57, 2, 14, 58, 3, 14, 59, 3, 14, 60, 3, 14, 61, 3, 15, 62, 2],
    [58, 68, 1, 57, 69, 2, 57, 70, 3, 57, 71, 2, 57, 72, 1],
    [24, 78, 1, 24, 79, 3, 24, 80, 3, 24, 81, 4, 24, 82, 4, 24, 83, 4, 24, 84, 4, 24, 85, 4, 26, 86, 2],
    [29, 80, 2, 29, 81, 4, 29, 82, 4, 29, 83, 4, 29, 84, 4, 29, 85, 4, 29, 86, 4, 29, 87, 4, 31, 88, 2],
  ],
};

/** 건물마다 켜진 창이 다르게 보이는 가짓수(창 여럿을 섞은 모습). 그 뒤 번호(FAR_LIT_KINDS + i)는 창 i 하나만 켠 모습이다. */
export const FAR_LIT_KINDS = 3;
export const FAR_LIT_TEXTURE = 'far-lit';
const GLASS = [0xffdc8c, 0xffe9b0, 0xf7c26e];

/** 좌우를 뒤집은 그림이면 원래 그림 이름과 뒤집혔는지 */
export function farLitBase(name: string): { base: string; mirror: boolean } | null {
  const mirror = name.endsWith('-x');
  const base = mirror ? name.slice(0, -2) : name;
  return FAR_WINDOWS[base] ? { base, mirror } : null;
}

export const farWindowCount = (base: string) => FAR_WINDOWS[base].length;

/** 그 그림의 kind번째 모습에서 켜진 창 번호들 */
export function farLitWindows(base: string, kind: number): number[] {
  const count = FAR_WINDOWS[base].length;
  if (kind >= FAR_LIT_KINDS) return [kind - FAR_LIT_KINDS];
  const on: number[] = [];
  for (let i = 0; i < count; i++) if (hash2(i * 7 + kind * 31 + base.length, kind * 13 + i) < 0.5) on.push(i);
  return on.length ? on : [kind % count];
}

/** 창 하나의 픽셀(그림 좌표 x, y를 이어 적음) */
export function farWindowPixels(base: string, window: number) {
  const runs = FAR_WINDOWS[base][window];
  const out: number[] = [];
  for (let i = 0; i < runs.length; i += 3) for (let k = 0; k < runs[i + 2]; k++) out.push(runs[i] + k, runs[i + 1]);
  return out;
}

export const farLitFrame = (base: string, kind: number) => `${base}:${kind}`;

/** 켜진 창만 찍은 그림(나머지는 투명)을 한 장에 모아 둔다. 처음 쓸 때 한 번 만든다. */
export function ensureFarLit(scene: Phaser.Scene) {
  if (scene.textures.exists(FAR_LIT_TEXTURE)) return;
  const names = Object.keys(FAR_WINDOWS);
  const sizes = names.map((name) => sprite(name as SpriteName));
  const kinds = FAR_LIT_KINDS + Math.max(...names.map(farWindowCount));
  const width = sizes.reduce((sum, s) => sum + s.width + 1, 0);
  const tall = Math.max(...sizes.map((s) => s.height)) + 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = tall * kinds;
  const ctx = canvas.getContext('2d')!;
  const texture = scene.textures.addCanvas(FAR_LIT_TEXTURE, canvas)!;
  let x0 = 0;
  names.forEach((base, n) => {
    for (let kind = 0; kind < FAR_LIT_KINDS + farWindowCount(base); kind++) {
      const y0 = kind * tall;
      for (const w of farLitWindows(base, kind)) {
        const runs = FAR_WINDOWS[base][w];
        for (let i = 0; i < runs.length; i += 3) {
          // 창 윗줄은 조금 밝게, 창마다 빛깔을 조금 다르게
          ctx.fillStyle = '#' + GLASS[runs[i + 1] === runs[1] ? 1 : w % 3 === 2 ? 2 : 0].toString(16).padStart(6, '0');
          ctx.fillRect(x0 + runs[i], y0 + runs[i + 1], runs[i + 2], 1);
        }
      }
      texture.add(farLitFrame(base, kind), 0, x0, y0, sizes[n].width, sizes[n].height);
    }
    x0 += sizes[n].width + 1;
  });
  texture.refresh();
}
