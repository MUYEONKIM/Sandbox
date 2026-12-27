import type { HillMap } from '../game/hillMaps';
import type { Hill } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { MIST_SCALE, mistFrame } from './mist';
import { soft } from './plainLook';

/**
 * 숲의 그늘과 달빛 줄기 한 장(2026-12-27, hillMaps.ts shade). 안개(mist.ts)와 같은 틀과 크기로 굽고 부드럽게 키워 깐다.
 * 맵 가장자리와 나무 사이는 어둡고, 길과 빛버섯 둘레는 밝다. 달빛은 빈터에 둥글게 고이고 오른쪽 위에서 비스듬히 내려온다.
 * 들어갈 때와 화면을 돌릴 때만 굽는다. 매 프레임 하는 일은 없다.
 */
const FADE = 300;

const step = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const made = new WeakMap<HillMap, ReturnType<typeof cells>>();

/** 칸마다의 어둡기(0~1) */
function cells(data: HillMap, hill: Hill, size: number) {
  const n = size + 2;
  const raw = new Float32Array(n * n);
  const lines = [...(data.roads ?? []).map((r) => r.points), ...data.paths];
  const lights = data.trees.filter(({ sprite }) => sprite.startsWith('ruin/fo-glow') || sprite === 'work-campfire');
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x - 0.5;
      const py = y - 0.5;
      if (hill.isOutside(x - 1, y - 1)) {
        raw[x + y * n] = 1;
        continue;
      }
      let far = 99;
      for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
          const [ax, ay] = line[i - 1];
          const dx = line[i][0] - ax;
          const dy = line[i][1] - ay;
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
          far = Math.min(far, Math.hypot(px - ax - t * dx, py - ay - t * dy));
        }
      }
      let v = 0.12 + 0.88 * step(1.2, 8, far);
      for (const [bx, by, r] of data.shade!.beams) v *= 0.1 + 0.9 * step(r * 0.7, r * 1.5, Math.hypot(px - bx, py - by));
      for (const lamp of lights) v *= 0.35 + 0.65 * step(1.5, 4, Math.hypot(px - lamp.x - 0.5, py - lamp.y - 0.5));
      raw[x + y * n] = v;
    }
  }
  // 둘레 세 칸으로 한 번 고르게
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const from = raw.slice();
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let sum = 0;
        for (let k = -1; k <= 1; k++) sum += from[Math.max(0, Math.min(n - 1, x + dx * k)) + Math.max(0, Math.min(n - 1, y + dy * k)) * n];
        raw[x + y * n] = sum / 3;
      }
    }
  }
  return { raw, n };
}

/** 보기 회전 r에서 본 그늘과 달빛 */
export function paintShade(data: HillMap, hill: Hill, size: number, r: number): HTMLCanvasElement {
  const { left, top, width, height } = mistFrame(size);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const field = made.get(data) ?? cells(data, hill, size);
  made.set(data, field);
  const { raw, n } = field;
  const { color, amount, moon, beams } = data.shade!;
  // 달빛마다 화면의 바닥 자리와 반지름(px)
  const spots = beams.map(([x, y, reach]) => {
    const at = turnPoint(x, y, r, size);
    const p = projectView(at.x, at.y);
    return { x: p.x, y: p.y - hill.levelAt(Math.floor(x), Math.floor(y)) * 18, w: reach * 21 };
  });
  const back = (4 - r) % 4;
  for (let y = 0; y < height; y++) {
    const wy = top + (y + 0.5) * MIST_SCALE;
    const v = (wy - ORIGIN_Y) / 8;
    const ey = Math.min(1, (Math.min(y + 0.5, height - y - 0.5) * MIST_SCALE) / FADE);
    for (let x = 0; x < width; x++) {
      const wx = left + (x + 0.5) * MIST_SCALE;
      const u = (wx - ORIGIN_X) / 16;
      const p = turnPoint((u + v) / 2, (v - u) / 2, back, size);
      const cx = Math.max(0, Math.min(n - 1.001, p.x + 0.5));
      const cy = Math.max(0, Math.min(n - 1.001, p.y + 0.5));
      const i = Math.floor(cx);
      const j = Math.floor(cy);
      const a = cx - i;
      const b = cy - j;
      const at = i + j * n;
      const dark = (raw[at] * (1 - a) + raw[at + 1] * a) * (1 - b) + (raw[at + n] * (1 - a) + raw[at + n + 1] * a) * b;
      const drift = 0.8 + soft(p.x + 200, p.y + 200, 6, 3) * 0.4;
      let alpha = Math.min(0.92, dark * drift) * amount * Math.min(1, (Math.min(x + 0.5, width - x - 0.5) * MIST_SCALE) / FADE) * ey;
      // 달빛: 바닥에 고인 타원과, 거기서 오른쪽 위로 비스듬히 오르며 옅어지는 줄기
      let glow = 0;
      for (const s of spots) {
        const pool = Math.hypot((wx - s.x) / s.w, ((wy - s.y) * 2) / s.w);
        glow = Math.max(glow, 0.2 * (1 - step(0.35, 1.05, pool)));
        const up = s.y - wy;
        const tall = s.w * 2.6;
        if (up < -s.w * 0.4 || up > tall) continue;
        const across = (wx - s.x - up * 0.5) / (s.w * 0.86);
        if (Math.abs(across) > 1) continue;
        // 줄기 안의 굵고 가는 결
        const ray = 0.45 + 0.55 * soft(across * 3.2 + 40, s.x * 0.01, 1, 7);
        glow = Math.max(glow, 0.3 * ray * (1 - step(0.45, 1, Math.abs(across))) * (1 - step(0.25, 1, up / tall)) * step(-0.4, 0.1, up / s.w));
      }
      // 어두운 막 위에 밝은 빛을 덮은 값
      const total = glow + alpha * (1 - glow);
      const t = total ? glow / total : 0;
      alpha = total;
      const k = (x + y * width) * 4;
      for (let c = 0; c < 3; c++) {
        const s = 16 - c * 8;
        image.data[k + c] = ((color >> s) & 255) * (1 - t) + ((moon >> s) & 255) * t;
      }
      image.data[k + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
