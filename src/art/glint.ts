/**
 * 강물의 윤슬(2026-12-25 강변, hillMaps.ts glints). 처음 쓸 때 몇 장을 그려 두고 돌려 쓴다. 그림 파일은 없다.
 * 흰 점으로만 그리고 빛깔과 진하기는 시간대마다 틴트로 바꾼다(GLINT_TONES): 낮은 흰 반짝임, 노을은 금빛, 밤은 등불이 비친 옅은 빛, 새벽은 옅은 물안개.
 */
import { hash2 } from './pixels';

export const GLINT_FRAMES = 6;
/** 한 장을 보이는 시간(ms) */
export const GLINT_MS = 280;
const W = 64;
const H = 34;
const SPARKS = 9;

/** 시간대마다 윤슬의 빛깔과 진하기. mist면 네 장에 하나는 물안개(김 그림)로 바꾼다. */
export const GLINT_TONES = {
  morning: { tint: 0xffffff, alpha: 0.85, mist: false },
  sunset: { tint: 0xffc36e, alpha: 0.95, mist: false },
  evening: { tint: 0xffdf9a, alpha: 0.6, mist: false },
  dawn: { tint: 0xe6f0f4, alpha: 0.5, mist: true },
} as const;

/** 윤슬 한 장: 마름모 두 칸 넓이 안에 짧은 가로 줄과 십자 반짝임이 차례로 켜졌다 꺼진다. */
export function glintArt(frame: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = ctx.createImageData(W, H);
  const dot = (x: number, y: number, a: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const at = (x + y * W) * 4;
    image.data[at] = image.data[at + 1] = image.data[at + 2] = 255;
    image.data[at + 3] = Math.max(image.data[at + 3], a);
  };
  for (let i = 0; i < SPARKS; i++) {
    // 마름모 안의 자리(가운데에서 가로 ±26, 세로 ±12)
    const u = hash2(i * 13 + 3, 7) - 0.5;
    const v = hash2(i * 29 + 5, 11) - 0.5;
    const x = Math.round(W / 2 + (u - v) * 27);
    const y = Math.round(H / 2 + (u + v) * 13);
    const on = (frame + Math.floor(hash2(i, 31) * GLINT_FRAMES)) % GLINT_FRAMES;
    if (on > 2) continue;
    const a = on === 1 ? 255 : 150;
    const half = on === 1 ? 2 + (i % 2) : 1;
    for (let k = -half; k <= half; k++) dot(x + k, y, a);
    if (on === 1 && i % 3 === 0) {
      dot(x, y - 1, 200);
      dot(x, y + 1, 200);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
