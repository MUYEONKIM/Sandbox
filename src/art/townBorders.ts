import type Phaser from 'phaser';
import { hash2 } from './pixels';
import { XMAS } from '../game/xmasFlag';

type Border = 'hedge' | 'wall' | 'rose';
const runs: readonly [number, number, number, 'x' | 'y', Border][] = [
  [55, 14, 9, 'x', 'wall'],
  [53, 18, 11, 'x', 'wall'],
  [63, 15, 3, 'y', 'wall'],
  [53, 15, 3, 'y', 'wall'],
  [52, 8, 3, 'x', 'rose'],
  [55, 8, 2, 'x', 'hedge'],
  [56, 7, 1, 'y', 'hedge'],
  [56, 20, 2, 'x', 'rose'],
  [58, 20, 1, 'x', 'hedge'],
  [58, 21, 4, 'y', 'hedge'],
  [41, 16, 4, 'y', 'hedge'],
  [42, 16, 2, 'x', 'rose'],
  [44, 16, 2, 'x', 'hedge'],
  [37, 28, 6, 'y', 'hedge'],
  [38, 33, 4, 'x', 'rose'],
  [16, 12, 3, 'y', 'hedge'],
  [17, 14, 3, 'x', 'rose'],
  [19, 12, 2, 'y', 'hedge'],
  [16, 35, 4, 'y', 'hedge'],
  [17, 35, 2, 'x', 'hedge'],
  [19, 35, 3, 'x', 'rose'],
  [38, 4, 4, 'x', 'hedge'],
  [41, 5, 2, 'y', 'rose'],
];

export const TOWN_BORDERS = runs.flatMap(([x, y, length, axis, kind]) =>
  Array.from({ length }, (_, i) => ({ x: x + (axis === 'x' ? i : 0), y: y + (axis === 'y' ? i : 0), axis, kind })),
);

/** 정원 가장자리 한 칸. 중앙을 따라 자란 잎과 돌을 앞뒤가 이어지는 반 칸 너비로 굽는다. */
function paintBorder(ctx: CanvasRenderingContext2D, kind: Border, variant: number) {
  const snow = ['#8994b5', '#b9cae0', '#e1ebf8', '#f6f9fd'];
  const stone = ['#654739', '#946f5e', '#ac8671', '#c49f84', '#e7caa6'];
  const leaf = ['#364421', '#526127', '#708027', '#98a931', '#c7ca50'];
  const flowers = ['#be4931', '#e35936', '#ffa32f', '#fff198'];
  const dot = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  for (let i = -4; i <= 4; i++) {
    for (let j = -8; j < 8; j++) {
      const x = 16 + j - i;
      const y = 24 + Math.floor((j + i) / 2);
      const n = hash2(i + 10, j + 16 + 37 * variant);
      const seam = (j + 8) % 8 === 0;
      const wall = kind === 'wall';
      const h = wall ? 7 : 3;
      dot(x, y - h - 1, stone[0], 1, h + 2);
      if (wall || kind === 'rose') {
        dot(x, y - h, stone[seam ? 0 : n < 0.43 ? 1 : 2], 1, h);
        dot(x, y - h, stone[seam ? 1 : i === 4 || n > 0.8 ? 4 : 3], 1, 2);
        if (wall && XMAS) dot(x, y - h - 1, snow[i === 4 ? 1 : 2], 1, 2);
        if (wall) continue;
      }
      if (kind === 'rose' && Math.abs(i) > 2) continue;
      const top = y - (kind === 'rose' ? 7 : 10) - Math.floor(n * 3);
      dot(x, top, leaf[0], 1, y - top - (kind === 'rose' ? 4 : 0));
      dot(x, top + 1, leaf[1], 1, 4);
      dot(x, top + 1, (XMAS ? snow : leaf)[i === 4 ? 1 : n < 0.38 ? 2 : 3], 2, 2);
      if (n > 0.72) dot(x, top, XMAS ? snow[3] : leaf[4], 2);
      if (kind === 'rose' && n < 0.18) {
        dot(x - 1, top - 2, flowers[(variant + j + 9) % 3], 3, 3);
        dot(x, top - 2, flowers[3], 2);
      }
    }
  }
  if (kind === 'wall') {
    for (let i = -4; i <= 4; i++) {
      for (let j = -8; j < 8; j++) {
        const n = hash2(i + 9, j + variant);
        const cap = XMAS ? snow : stone;
        const shade = (j + 8) % 8 === 0 ? 1 : i === 4 || n > 0.8 ? cap.length - 1 : n < 0.22 ? 2 : 3;
        dot(16 + j - i, 16 + Math.floor((j + i) / 2), cap[shade], 1, 2);
      }
    }
  }
}

export function borderTexture(scene: Phaser.Scene) {
  const key = 'town-borders';
  if (scene.textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const frames: [string, number, number][] = [];
  for (const [row, kind] of (['hedge', 'wall', 'rose'] as const).entries()) {
    for (let i = 0; i < 3; i++) {
      ctx.setTransform(1, 0, 0, 1, i * 32, row * 32);
      paintBorder(ctx, kind, i);
      frames.push([`${kind}-${i}`, i * 32, row * 32]);
    }
  }
  const texture = scene.textures.addCanvas(key, canvas)!;
  for (const [name, x, y] of frames) texture.add(name, 0, x, y, 32, 32);
  return key;
}
