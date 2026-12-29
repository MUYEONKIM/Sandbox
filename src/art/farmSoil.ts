import { XMAS } from '../game/xmasFlag';
import { sprite, type SpriteName } from './sprites';
import { TOWN_TONES } from './townPalette';

/**
 * 밭의 흙, 작물, 울타리 그림을 시작마을 색표에 맞춘다(2026-12-29). 그림의 모양은 그대로 두고 읽을 때 한 번 색만 바꾼다.
 * 빈 밭은 마른 밝은 흙, 심은 밭은 물기를 머금은 짙은 흙이라 심은 칸과 빈 칸이 한눈에 갈린다.
 */
/** tiles.png 한 칸(ground.ts TILE_CELL과 같은 값. 그 파일을 읽으면 farm.ts와 서로 물린다) */
export const SOIL_CELL = 32;
const DRY = [0x6b4630, 0x875c3c, 0x9f7048, 0xb58657, 0xc99c69];
const WET = [0x2f1d1c, 0x412822, 0x553529, 0x694332];
const HEDGE = [0x364421, 0x526127, 0x66752a, 0x7f8d2d, 0x98a13b];
const PICKET = [0x6e573f, 0xa78d72, 0xc4ae94, 0xe0d0b4, 0xf0e4cc];

type Recolor = (r: number, g: number, b: number) => number;

function repaint(image: CanvasImageSource, box: readonly [number, number, number, number], canvas: HTMLCanvasElement, left: number, color: Recolor) {
  const [x, y, w, h] = box;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, x, y, w, h, left, 0, w, h);
  const area = ctx.getImageData(left, 0, w, h);
  const { data } = area;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const c = color(data[i], data[i + 1], data[i + 2]);
    if (c < 0) continue;
    data[i] = c >> 16;
    data[i + 1] = (c >> 8) & 255;
    data[i + 2] = c & 255;
  }
  ctx.putImageData(area, left, 0);
}

const canvasOf = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });
const light = (r: number, g: number, b: number) => r * 0.3 + g * 0.59 + b * 0.11;
const step = (ramp: readonly number[], t: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(t * ramp.length)))];

/** 빈 밭 두 가지(가로로 나란히). 풀 자국은 흙으로 덮어 새싹과 헷갈리지 않게 한다. */
export function soilSheet(tiles: readonly number[]) {
  const canvas = canvasOf(SOIL_CELL * tiles.length, SOIL_CELL);
  tiles.forEach((tile, i) =>
    repaint(sprite('tiles'), [(tile % 11) * SOIL_CELL, Math.floor(tile / 11) * SOIL_CELL, SOIL_CELL, SOIL_CELL], canvas, i * SOIL_CELL, (r, g, b) => (g > r ? DRY[g > 130 ? 3 : 2] : step(DRY, (light(r, g, b) - 30) / 105))),
  );
  return canvas;
}

/** 작물 그림: 흙은 젖은 흙빛으로, 잎과 열매는 한 단 밝게 */
export function cropSheet() {
  const image = sprite('farm/crops');
  const canvas = canvasOf(image.width, image.height);
  repaint(image, [0, 0, image.width, image.height], canvas, 0, (r, g, b) => {
    const l = light(r, g, b);
    if (r > g * 1.12 && g >= b && l < 66 && r < 105) return step(WET, l / 62);
    const up = (v: number, k: number) => Math.min(255, Math.round(v * k + 8));
    return g >= r ? (up(r, 1.3) << 16) | (up(g, 1.2) << 8) | up(b, 0.95) : (up(r, 1.1) << 16) | (up(g, 1.1) << 8) | up(b, 0.95);
  });
  return canvas;
}

/** 구획 울타리: 산울타리는 마을 산울타리의 초록, 흰 말뚝은 볕에 바랜 나무, 돌담은 마을 돌 */
export function fenceSheet(name: SpriteName) {
  const image = sprite(name);
  const canvas = canvasOf(image.width, image.height);
  const stone = (XMAS ? TOWN_TONES.snowRocks : TOWN_TONES.rocks)[2];
  repaint(image, [0, 0, image.width, image.height], canvas, 0, (r, g, b) => {
    const l = light(r, g, b);
    if (g > r * 1.15 && g > b * 1.15) return step(HEDGE, (l - 30) / 130);
    if (l > 205 && r - b < 40) return step(PICKET, (l - 120) / 125);
    if (Math.abs(r - b) < 26 && l > 80) return step(stone, (l - 70) / 130);
    return -1;
  });
  return canvas;
}
