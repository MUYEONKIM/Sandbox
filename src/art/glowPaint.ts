import { hash2 } from './pixels';

/** 가장자리(0)부터 가운데까지 여섯 단계 진하기 */
const STEPS = [0, 0.095, 0.185, 0.28, 0.38, 0.48];

/** (left, top)부터 w×h 칸에 빛 한 장을 칠한다. dist는 가운데에서의 거리(0~1, 1 이상이면 칠하지 않음), power는 가장자리로 갈수록 옅어지는 정도. */
export function paint(data: ImageData, left: number, top: number, w: number, h: number, color: number, power: number, dist: (x: number, y: number) => number) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const grain = (hash2(x >> 2, y >> 1) - 0.5) * 0.073 + (hash2(x >> 3, y >> 2) - 0.5) * 0.054;
      const d = Math.max(0, dist(x + 0.5, y + 0.5) + grain);
      if (d >= 1) continue;
      const a = STEPS[Math.round((1 - d) ** power * (STEPS.length - 1))];
      const i = ((top + y) * data.width + left + x) * 4;
      data.data[i] = (color >> 16) & 255;
      data.data[i + 1] = (color >> 8) & 255;
      data.data[i + 2] = color & 255;
      data.data[i + 3] = Math.round(a * 255);
    }
  }
}

/** 빛 아틀라스 한 장의 짜임: 크기와 빛마다의 자리(pool은 바닥 웅덩이, 아니면 둥근 빛무리) */
export interface GlowPlan {
  width: number;
  height: number;
  spots: { x: number; y: number; w: number; h: number; color: number; pool: boolean }[];
}

export function paintAtlas({ width, height, spots }: GlowPlan) {
  const data = new ImageData(width, height);
  for (const { x, y, w, h, color, pool } of spots) {
    if (!w || !h) continue;
    if (pool) paint(data, x, y, w, h, color, 1.4, (px, py) => Math.hypot((px - w / 2) / (w / 2), (py - h / 2) / (h / 2)));
    else paint(data, x, y, w, h, color, 1.8, (px, py) => Math.hypot(px - w / 2, py - h / 2) / (w / 2));
  }
  return data;
}
