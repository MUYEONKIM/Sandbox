import { groundPoint, sprite, type SpriteName } from './sprites';

/**
 * 있는 나무 그림의 잎만 가을 빛깔로 바꾼 사본(2026-12-19 단풍 숲, hillMaps.ts trees의 leaf). 새 그림 파일은 없고, 그림마다 한 번 만들어 텍스처로 쓴다.
 * 줄기는 그대로 두고 잎의 밝기 차례만 아래 색 다섯에 옮긴다. 시작마을 가로수(town/street-tree)는 발밑의 철판 받침을 지워 숲에 선 나무로 쓰고,
 * 길가에 세울 어린 나무(young)는 줄기 가운데를 덜어 낮춘다(뒤에 선 사람을 덜 가림).
 */
/** green은 사철 푸른 숲(옛 신전 터), blossom은 꽃 핀 나무(하늘 섬). 가로수 그림이 가을 빛깔뿐이라 초록으로 되돌린다. */
export type LeafTone = 'orange' | 'red' | 'gold' | 'green' | 'moss' | 'blossom' | 'fresh';
export interface Leaf {
  tone: LeafTone;
  young?: true;
}

/** 어두운 잎부터 밝은 잎까지 */
const TONES: Record<LeafTone, readonly number[]> = {
  orange: [0x7c2a16, 0xb53d18, 0xe0641a, 0xf68f1e, 0xffc03c],
  red: [0x651a1c, 0x98231f, 0xc23a22, 0xdd5a2a, 0xf28a44],
  gold: [0x86541a, 0xb27c1e, 0xd9a228, 0xf0c03a, 0xffe07a],
  green: [0x1f4420, 0x2f6328, 0x458231, 0x649f3c, 0x8fc052],
  moss: [0x2c4119, 0x435f22, 0x5f7d2c, 0x809a38, 0xaaba52],
  blossom: [0xa8527c, 0xcf779f, 0xeb9dbd, 0xf8c2d6, 0xffe6ee],
  fresh: [0x2f6a3c, 0x46904a, 0x66b257, 0x8fcf6c, 0xbfe88e],
};

/** 가로수 그림에서 받침이 시작하는 줄부터 줄기로 남길 가로 범위 [첫 줄, 왼쪽, 오른쪽], 아래 줄부터 */
const STREET_TRUNK: readonly (readonly [y: number, x0: number, x1: number])[] = [[78, 1, 0], [75, 23, 33], [72, 24, 32], [67, 25, 31]];
/** 가로수 줄기가 땅에 닿는 줄, 어린 나무에서 덜어 내는 줄기의 첫 줄과 줄 수 */
const STREET_FOOT = 77;
const YOUNG_FROM = 52;
const YOUNG_CUT = 15;

const streetTree = (name: SpriteName) => name === 'town/street-tree' || name === 'field/town/street-tree';

export const leafKey = (name: SpriteName, { tone, young }: Leaf) => `${name}@${tone}${young ? '-young' : ''}`;

/** 물들인 그림에서 땅에 닿는 점 */
export function leafFoot(name: SpriteName, { young }: Leaf) {
  return streetTree(name) ? { x: sprite(name).width / 2, y: STREET_FOOT - (young ? YOUNG_CUT : 0) } : groundPoint(name);
}

export function leafArt(name: SpriteName, { tone, young }: Leaf) {
  const image = sprite(name);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = pixels;
  const baked = name.startsWith('field/');
  const street = streetTree(name);
  // 잎: 초록 나무는 초록이 가장 센 색, 가로수는 위쪽의 주황·노랑
  const isLeaf = (i: number, y: number) => {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    return street ? y < 51 && r > 140 && r - b > 90 : g >= r && g >= b - 4 && g > 60;
  };
  const light = (i: number) => data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  let low = 255;
  let high = 0;
  const leaves: number[] = [];
  for (let y = 0; y < height; y++) {
    const trunk = street ? STREET_TRUNK.find(([from]) => y >= from) : undefined;
    for (let x = 0; x < width; x++) {
      const i = (x + y * width) * 4;
      if (!data[i + 3]) continue;
      if (trunk && (x < trunk[1] || x > trunk[2])) data[i + 3] = 0;
      else if (!baked && isLeaf(i, y)) {
        leaves.push(i);
        low = Math.min(low, light(i));
        high = Math.max(high, light(i));
      }
    }
  }
  const ramp = TONES[tone];
  for (const i of leaves) {
    const rgb = ramp[Math.round(((light(i) - low) / Math.max(1, high - low)) * (ramp.length - 1))];
    data[i] = rgb >> 16;
    data[i + 1] = (rgb >> 8) & 255;
    data[i + 2] = rgb & 255;
  }
  ctx.putImageData(pixels, 0, 0);
  if (young && street) {
    const trunk = ctx.getImageData(0, YOUNG_FROM + YOUNG_CUT, width, height - YOUNG_FROM - YOUNG_CUT);
    ctx.clearRect(0, YOUNG_FROM, width, height - YOUNG_FROM);
    ctx.putImageData(trunk, 0, YOUNG_FROM);
  }
  return canvas;
}
