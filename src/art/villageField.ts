import { PLAINS_SIZE, TILE_H, TILE_W } from '../config';
import { XMAS } from '../game/xmasFlag';
import { TOWN_STEPS } from '../game/waySigns';
import { ORIGIN_Y, turnPoint } from '../iso';

/** 디딤돌 하나(22 × 12, 바닥 그림에 구운 작은 디딤돌과 같은 꼴에 조금 크다): 어두운 둘레, 윗면, 밝은 윗부분 */
const STONE = XMAS ? ['#8a8f9c', '#c3c8d2', '#e4e8ee'] : ['#6f7066', '#a9aba0', '#c4c6ba'];
function paintStone(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  const oval = (rx: number, ry: number, dy: number, color: string) => {
    ctx.fillStyle = color;
    for (let y = -ry; y < ry; y++) {
      const half = Math.round(rx * Math.sqrt(1 - ((y + 0.5) / ry) ** 2));
      ctx.fillRect(cx - half, cy + dy + y, half * 2, 1);
    }
  };
  oval(11, 6, 0, STONE[0]);
  oval(10, 5, -1, STONE[1]);
  oval(7, 3, -2, STONE[2]);
}

// 마을과 바깥 땅을 한 장으로 굽고, 가운데 2048 × 1112 기준으로 디딤돌을 더한다.
export function* paintVillageField(image: ImageBitmap | HTMLImageElement | HTMLCanvasElement, r: number): Generator<void, HTMLCanvasElement, void> {
  const canvas = document.createElement('canvas');
  const width = PLAINS_SIZE * TILE_W;
  const height = ORIGIN_Y + PLAINS_SIZE * TILE_H + 16;
  canvas.width = image.width;
  canvas.height = image.height;
  yield;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  ctx.translate((canvas.width - width) / 2, (canvas.height - height) / 2);
  for (const [x, y] of TOWN_STEPS) {
    const v = turnPoint(x, y, r, PLAINS_SIZE - 1);
    paintStone(ctx, 1024 + (v.x - v.y) * (TILE_W / 2), ORIGIN_Y + (v.x + v.y + 1) * (TILE_H / 2));
  }
  ctx.resetTransform();
  return canvas;
}
