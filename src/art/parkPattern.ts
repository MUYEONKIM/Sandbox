import { sprite } from './sprites';

/**
 * 공원 바닥 타일 시트(room/room-tiles-park, src/parkTiles.ts)의 재질 무늬를 되살린다(2026-12-19 뒷산 바닥). 무늬는 화면 축으로 192 × 96px마다 되풀이되고,
 * 시트는 그 무늬를 칸 그림 72가지로 자른 것이라 제자리에 붙이면 무늬 한 장이 된다(bareGround.ts bareTex와 같은 셈, 이쪽은 재질 넷 모두).
 */
export const PARK_W = 192;
export const PARK_H = 96;
/** 시트의 재질 차례: 마른 풀, 낙엽, 흙, 돌길 */
export const PARK_MATS = { dry: 0, leaf: 1, dirt: 2, stone: 3 } as const;
export type ParkMat = keyof typeof PARK_MATS;

let sheet: ImageData | null = null;
const made = new Map<string, Int32Array>();

/** 재질 무늬 한 장(0xRRGGBB, PARK_W × PARK_H). 무늬 자리 (0, 0)은 맵 위 귀퉁이(월드 ORIGIN)다. snow면 눈 판 */
export function parkPattern(mat: ParkMat, snow: boolean) {
  const key = `${mat}:${snow}`;
  const had = made.get(key);
  if (had) return had;
  if (!sheet) {
    const image = sprite('room/room-tiles-park');
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    sheet = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
  const { data, width } = sheet;
  const out = new Int32Array(PARK_W * PARK_H);
  const group = PARK_MATS[mat] * 2 + (snow ? 1 : 0);
  let k = 0;
  for (let a = 0; a < 12; a++) {
    for (let b = a % 2; b < 12; b += 2, k++) {
      const fx = (k % 24) * 35;
      const fy = (group * 3 + Math.floor(k / 24)) * 20;
      for (let j = 0; j < 19; j++) {
        for (let i = 0; i < 34; i++) {
          const s = ((fy + j) * width + fx + i) * 4;
          if (!data[s + 3]) continue;
          const x = (a * 16 - 17 + i + PARK_W) % PARK_W;
          const y = (b * 8 - 2 + j + PARK_H) % PARK_H;
          out[x + y * PARK_W] = (data[s] << 16) | (data[s + 1] << 8) | data[s + 2];
        }
      }
    }
  }
  made.set(key, out);
  return out;
}
