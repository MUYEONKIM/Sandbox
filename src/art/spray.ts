/**
 * 세 단 분수의 움직이는 물줄기(2026-12-25, hillMaps.ts fountains). 분수 그림 위에 겹치는 얇은 덧그림 네 장을 처음 쓸 때 한 번 그려 돌려 쓴다. 그림 파일은 없다.
 * 분수 그림(100 × 95, 3 × 3칸 소품)과 같은 크기이고 좌우가 같아서, 돌린 화면의 뒤집힌 그림 위에도 그대로 겹친다. 바닥 가운데(50, 71)가 소품이 덮는 칸들의 가운데다.
 */
export const SPRAY_FRAMES = 4;
/** 한 장을 보이는 시간(ms) */
export const SPRAY_MS = 150;
export const SPRAY_W = 100;
export const SPRAY_H = 95;
/** 덧그림에서 소품 바닥 가운데의 자리 */
export const SPRAY_FOOT = { x: 50, y: 71 };

/** 위 대접에서 가운데 대접으로, 가운데 대접에서 못으로 떨어지는 물줄기의 가로 자리(가운데에서 잰 px)와 세로 범위 */
const UPPER = { xs: [2, 10, 13], from: 18, to: 34 };
const LOWER = { xs: [3, 14, 17, 22, 25], from: 41, to: 64 };
const WHITE = [255, 255, 255, 235];
const PALE = [206, 240, 250, 205];

export function sprayArt(frame: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SPRAY_W;
  canvas.height = SPRAY_H;
  // CPU 캔버스(steam.ts와 같은 까닭)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = ctx.createImageData(SPRAY_W, SPRAY_H);
  const dot = (x: number, y: number, c: readonly number[]) => {
    if (x < 0 || y < 0 || x >= SPRAY_W || y >= SPRAY_H) return;
    image.data.set(c, (Math.round(x) + Math.round(y) * SPRAY_W) * 4);
  };
  // 떨어지는 물줄기: 줄기마다 밝은 토막이 8픽셀 간격으로 내려간다.
  for (const { xs, from, to } of [UPPER, LOWER]) {
    xs.forEach((off, i) => {
      for (const side of [-1, 1]) {
        const x = SPRAY_FOOT.x + off * side;
        const start = (frame * 2 + i * 3 + (side > 0 ? 4 : 0)) % 8;
        for (let y = from + start; y < to; y += 8) {
          dot(x, y, WHITE);
          dot(x, y + 1, WHITE);
          dot(x, y + 2, PALE);
        }
        // 물줄기가 닿는 자리의 물보라
        const splash = frame % 2 === i % 2 ? 1 : -1;
        dot(x + splash, to + 1, WHITE);
        dot(x - splash * 2, to + 2, PALE);
      }
    });
  }
  // 꼭대기에서 솟는 물: 방울이 양쪽으로 솟았다 떨어진다.
  for (let k = 0; k < 3; k++) {
    const t = (frame / SPRAY_FRAMES + k / 3) % 1;
    const rise = 9 * 4 * t * (1 - t);
    for (const side of [-1, 1]) dot(SPRAY_FOOT.x + side * (1 + t * 6), 9 - rise + t * 4, k === 0 ? WHITE : PALE);
  }
  dot(SPRAY_FOOT.x, frame % 2 ? 1 : 2, WHITE);
  // 못의 잔물결: 장마다 자리를 바꾸는 반짝임
  for (let k = 0; k < 10; k++) {
    if ((k + frame) % 2) continue;
    const a = (k / 10) * Math.PI * 2 + frame * 0.35;
    dot(SPRAY_FOOT.x + Math.cos(a) * 30, 63 + Math.sin(a) * 9, WHITE);
    dot(SPRAY_FOOT.x + Math.cos(a) * 30 + 1, 63 + Math.sin(a) * 9, PALE);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
