import { TILE_H, TILE_W } from '../config';
import type { HillMap } from '../game/hillMaps';
import { OUT_PAD, type Outland, type OutlandPlan } from '../game/outland';
import { riftAt } from '../game/rifts';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { hueField } from './hueField';
import type { OutlandFrame } from './outlandArt';
import { hash2 } from './pixels';
import { soft } from './plainLook';
import { PATH_EARTH, pathStone } from './prismLook';
import type { SpriteName } from './sprites';

/**
 * 맵 밖의 어두운 들판(Outland.night): 검은 풀밭이 멀리 뻗어 어둠에 묻히고, 드문드문 선 먼 나무 밑에 옅은 빛깔이 번진다.
 * 땅의 틈(Outland.rifts)은 맵 안의 빈 칸까지 여기서 그린다: 뒤쪽 벽이 깨진 유리처럼 빛나는 모서리에서 시작해 검은 바닥으로 잠긴다.
 * 방향마다 그림 한 장을 나눠 굽는다. 매 프레임 하는 일은 없다.
 */
const STEP_MS = 2.5;
/** 밝기와 빛깔은 이 크기(px)의 토막마다 한 번 셈한다. */
const BW = 4;
const BH = 2;
/** 어둠에 다 묻히는 거리(칸) */
const FAR = 46;
/** 틈의 벽이 다 어두워지는 깊이(px) */
const DEEP = 74;
const PIT = 0x04060a;
const RIM = [0xb9cbe0, 0x8399b5];

/** 나무 그림의 픽셀(outlandArt.ts stampOf) */
export interface NightStamp {
  xs: Int16Array;
  ys: Int16Array;
  rgb: Int32Array;
  tall: number;
}

/** 검은 풀밭 무늬(256 × 128px, 이어 붙는다): 어두운 바탕에 눕지 않은 잔풀 획과 드문 유리 조각 */
const PW = 256;
const PH = 128;
let grass: Uint8Array | null = null;
function grassPattern() {
  if (grass) return grass;
  grass = new Uint8Array(PW * PH * 3);
  const base = [[23, 31, 41], [26, 35, 46], [21, 28, 38]];
  const put = (x: number, y: number, c: readonly number[], f: number) => {
    const at = ((x & (PW - 1)) + (y & (PH - 1)) * PW) * 3;
    for (let k = 0; k < 3; k++) grass![at + k] = c[k] * f;
  };
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) put(x, y, base[Math.floor(hash2(x >> 2, y >> 1) * 3)], 0.94 + hash2(x, y) * 0.12);
  for (let k = 0; k < 760; k++) {
    const x = Math.floor(hash2(k, 71) * PW);
    const y = Math.floor(hash2(k, 72) * PH);
    const tall = 3 + Math.floor(hash2(k, 73) * 4);
    const lean = hash2(k, 74) > 0.5 ? 1 : -1;
    const lit = 0.9 + hash2(k, 75) * 0.5;
    for (let up = 0; up < tall; up++) put(x + (up > tall - 3 ? lean : 0), y - up, [31, 43, 56], up ? lit : 0.55);
  }
  return grass;
}

export function* paintNightSteps(data: HillMap, plan: OutlandPlan, out: Outland, view: HillView, frame: OutlandFrame, stampOf: (name: SpriteName) => NightStamp, fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { r } = view;
  const { size, span, away, land } = plan;
  const { left, top, width: W, height: H } = frame;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const fog = [(out.fog >> 16) & 255, (out.fog >> 8) & 255, out.fog & 255];
  const pattern = grassPattern();
  const hues = hueField(data, size);
  const back = (4 - r) % 4;
  const hue = [0, 0, 0];
  yield;

  const farAt = (x: number, y: number) => {
    const gx = Math.max(0, Math.min(span - 1.001, x + OUT_PAD - 0.5));
    const gy = Math.max(0, Math.min(span - 1.001, y + OUT_PAD - 0.5));
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const a = gx - i;
    const b = gy - j;
    const at = i + j * span;
    return (away[at] * (1 - a) + away[at + 1] * a) * (1 - b) + (away[at + span] * (1 - a) + away[at + span + 1] * a) * b;
  };
  /** 그 거리에서 어둠에 묻히지 않고 남는 비율 */
  const keepAt = (d: number) => {
    const t = Math.max(0, Math.min(1, (d - 3) / (FAR - 3)));
    return (1 - t) * (1 - t);
  };

  // 맵 밖으로 나가는 길: 시작 점에서 곧게 뻗다가 어둠에 묻힌다.
  const roads = out.roads ?? [];
  const seed = (out.seed ?? 0) * 23;
  const roadGap = (x: number, y: number) => {
    let best = 9;
    for (const { from: [fx, fy], to: [tx, ty] } of roads) {
      const along = (x - fx) * tx + (y - fy) * ty;
      if (along < -2) continue;
      const side = (x - fx) * ty - (y - fy) * tx + (soft(along + 60, seed + 60, 15, 3) - 0.5) * Math.min(7, Math.max(0, along) * 0.4);
      best = Math.min(best, Math.abs(side));
    }
    return best;
  };

  // 1. 들판
  let t0 = performance.now();
  for (let Y = 0; Y < H; Y += BH) {
    const at = (X: number) => {
      const a = (X + left + BW / 2 - ORIGIN_X) / 16;
      const b = (Y + top + BH / 2 - ORIGIN_Y) / 8;
      return turnPoint((a + b) / 2, (b - a) / 2, back, size);
    };
    const p0 = at(0);
    const p1 = at(BW);
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    for (let X = 0, i = 0; X < W; X += BW, i++) {
      const x = p0.x + dx * i;
      const y = p0.y + dy * i;
      const d = farAt(x, y);
      const keep = keepAt(d);
      const glow = hues.read(x, y, hue);
      // 맵의 끝에서는 걷는 땅과 밝기가 같고 일곱 칸에 걸쳐 한 단계 어두워진다(끝이 곧은 선으로 보이지 않게).
      const off = Math.min(1, d / 7);
      const light = (0.98 - off * 0.32 + (soft(x + 200, y + 200, 5.5, 5) - 0.4) * 0.3 * off) * keep;
      const lit = Math.min(1, glow * 1.1) * 84 * keep;
      const k0 = glow > 0 ? (hue[0] / glow) * lit : 0;
      const k1 = glow > 0 ? (hue[1] / glow) * lit : 0;
      const k2 = glow > 0 ? (hue[2] / glow) * lit : 0;
      const f0 = fog[0] * (1 - keep);
      const f1 = fog[1] * (1 - keep);
      const f2 = fog[2] * (1 - keep);
      const lane = roads.length && keep > 0.05 ? roadGap(x, y) + (soft(x + 70, y + 70, 1.4, 6) - 0.5) * 0.5 : 9;
      for (let v = Y; v < Y + BH && v < H; v++) {
        for (let u = X; u < X + BW && u < W; u++) {
          const c = (((u + left) & (PW - 1)) + ((v + top) & (PH - 1)) * PW) * 3;
          const part = 0.55 + pattern[c + 1] / 78;
          if (lane < 1.3) {
            // 블록 안의 픽셀마다 칸 자리를 조금씩 옮긴다.
            const a = (u - X - BW / 2 + 0.5) / 32;
            const b = (v - Y - BH / 2 + 0.5) / 16;
            const q = turnPoint(a + b, b - a, back, 0);
            const s = pathStone(x + q.x, y + q.y, hash2(u, v));
            const stone = s < 0 || (lane > 1 && hash2(u >> 1, v) > 0.5) ? PATH_EARTH : s;
            const dim = keep * 0.8;
            dst[u + v * W] = (0xff000000 | (Math.min(255, (stone & 255) * dim + k2 * 0.8 + f2) << 16) | (Math.min(255, ((stone >> 8) & 255) * dim + k1 * 0.8 + f1) << 8) | Math.min(255, (stone >> 16) * dim + k0 * 0.8 + f0)) >>> 0;
            continue;
          }
          dst[u + v * W] = (0xff000000 | (Math.min(255, pattern[c + 2] * light + k2 * part + f2) << 16) | (Math.min(255, pattern[c + 1] * light + k1 * part + f1) << 8) | Math.min(255, pattern[c] * light + k0 * part + f0)) >>> 0;
        }
      }
    }
    if ((Y & 14) === 0 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }

  // 2. 틈: 뒤의 칸부터 앞으로. 픽셀마다 바로 위 픽셀에서 이어진 깊이를 센다.
  const rifts = out.rifts ?? [];
  if (rifts.length) {
    const split = new Uint8Array(span * span);
    const { hill } = view;
    for (let k = 0; k < span * span; k++) {
      if (land[k]) continue;
      const x = (k % span) - OUT_PAD;
      const y = Math.floor(k / span) - OUT_PAD;
      const [x0, y0, x1, y1] = hill.bounds;
      if (riftAt(rifts, x, y, x >= x0 && y >= y0 && x <= x1 && y <= y1)) split[k] = 1;
    }
    yield;
    t0 = performance.now();
    const depth = new Uint8Array(W * H);
    const side = new Uint8Array(W * H);
    let n = 0;
    for (let sum = -OUT_PAD * 2; sum < (size + OUT_PAD) * 2; sum++) {
      for (let vx = Math.max(-OUT_PAD, sum - size - OUT_PAD + 1); vx <= Math.min(size + OUT_PAD - 1, sum + OUT_PAD); vx++) {
        const vy = sum - vx;
        const c = turnPoint(vx, vy, back, size - 1);
        const k = c.x + OUT_PAD + (c.y + OUT_PAD) * span;
        if (!split[k]) continue;
        const p = projectView(vx, vy);
        const X0 = p.x - left - TILE_W / 2;
        const Y0 = p.y - top;
        if (X0 < 0 || Y0 < 1 || X0 + TILE_W > W || Y0 + TILE_H > H) continue;
        const keep = keepAt(away[k]);
        const glow = hues.read(c.x + 0.5, c.y + 0.5, hue);
        const tint = Math.min(1, glow);
        for (let col = 0; col < TILE_W; col++) {
          const r0 = Math.floor(Math.abs(col - 15.5) / 2 + 0.5);
          for (let row = r0; row < TILE_H - r0; row++) {
            const at = X0 + col + (Y0 + row) * W;
            const above = depth[at - W];
            const d = above ? Math.min(255, above + 1) : 1;
            const wall = above ? side[at - W] : col < 16 ? 1 : 2;
            depth[at] = d;
            side[at] = wall;
            const X = X0 + col + left;
            // 비스듬히 깨진 면: 세로로 긴 조각마다 밝기가 다르고, 모서리에 가는 빛줄이 선다.
            const chip = 7 + (wall === 1 ? 3 : 0);
            const lean = X + (wall === 1 ? d * 0.3 : -d * 0.24);
            const one = Math.floor(lean / chip);
            const cut = 9 + hash2(one, 40 + wall) * 34;
            const facet = hash2(one + (d > cut ? 57 : 0), 90 + wall);
            const t = Math.min(1, d / DEEP);
            let f = (0.5 + facet * 0.75) * (wall === 1 ? 1 : 0.72) * (1 - t) * (1 - t);
            let rgb = [44, 58, 78];
            if (d <= 2) {
              const c = RIM[d - 1];
              rgb = [c >> 16, (c >> 8) & 255, c & 255];
              f = wall === 1 ? 0.92 : 0.7;
            } else if (lean - one * chip < 1 && facet > 0.45) {
              rgb = [112, 136, 168];
              f *= 0.9;
            }
            const spill = glow > 0 ? (tint / glow) * 150 * Math.exp(-d / 17) * (0.5 + facet * 0.7) : 0;
            const dark = 1 - f;
            const part = (v: number, pit: number, h: number, far: number) => Math.min(255, (v * f + pit * Math.max(0, dark) + h * spill) * keep + far * (1 - keep));
            dst[at] = (0xff000000 | (part(rgb[2], PIT & 255, hue[2], fog[2]) << 16) | (part(rgb[1], (PIT >> 8) & 255, hue[1], fog[1]) << 8) | part(rgb[0], PIT >> 16, hue[0], fog[0])) >>> 0;
          }
        }
        if ((++n & 7) === 0 && performance.now() - t0 > STEP_MS) {
          yield;
          t0 = performance.now();
        }
      }
    }
  }

  // 3. 먼 나무와 그 밑의 빛깔. 맵을 가리지 않게 키만큼 떨어져 선다.
  const { trees } = out.night!;
  if (trees.length) {
    const list: { X: number; Y: number; tree: number; keep: number }[] = [];
    for (let j = 2; j < span - 2; j += 3) {
      for (let i = 2; i < span - 2; i += 3) {
        const x = i + Math.floor(hash2(i, j + 5) * 3) - OUT_PAD;
        const y = j + Math.floor(hash2(i + 9, j) * 3) - OUT_PAD;
        const k = x + OUT_PAD + (y + OUT_PAD) * span;
        const d = away[k];
        if (d < 4 || land[k] || riftAt(rifts, x, y, false) || (roads.length && roadGap(x, y) < 2.4) || hash2(i + 3 + seed, j + 7) > 0.05 + soft(x + 90 + seed, y + 90, 9, 21) * 0.24) continue;
        // 가까이 모인 나무는 빛깔이 같다.
        const hueOf = Math.floor(soft(x + 300 + seed, y + 300, 15, 33) * 0.999 * trees.length + (hash2(i, j) - 0.5) * 0.9);
        const tree = Math.max(0, Math.min(trees.length - 1, hueOf));
        if (stampOf(trees[tree][0]).tall > d * 16 - 18) continue;
        const v = turnPoint(x + 0.5, y + 0.5, r, size);
        const p = projectView(v.x, v.y);
        list.push({ X: Math.round(p.x) - left, Y: Math.round(p.y) - top, tree, keep: Math.min(0.62, 0.12 + keepAt(d) * 0.8) });
      }
    }
    list.sort((a, b) => a.Y - b.Y);
    yield;
    t0 = performance.now();
    for (const { X, Y, tree, keep } of list) {
      const color = trees[tree][1];
      const [R, G, B] = [color >> 16, (color >> 8) & 255, color & 255];
      for (let y = Math.max(0, Y - 34); y < Math.min(H, Y + 34); y++) {
        for (let x = Math.max(0, X - 68); x < Math.min(W, X + 68); x++) {
          const q = Math.hypot(x - X, (y - Y) * 2) / 68 + (hash2(x >> 1, y) - 0.5) * 0.05;
          if (q >= 1) continue;
          const a = (1 - q) * (1 - q) * 0.34 * keep;
          const o = dst[x + y * W];
          dst[x + y * W] = (0xff000000 | (Math.min(255, ((o >> 16) & 255) + B * a) << 16) | (Math.min(255, ((o >> 8) & 255) + G * a) << 8) | Math.min(255, (o & 255) + R * a)) >>> 0;
        }
      }
      const { xs, ys, rgb } = stampOf(trees[tree][0]);
      for (let k = 0; k < xs.length; k++) {
        const x = X + xs[k];
        const y = Y + ys[k];
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const o = dst[x + y * W];
        const mix = (c: number, under: number) => c * keep + under * (1 - keep);
        dst[x + y * W] = (0xff000000 | (mix(rgb[k] & 255, (o >> 16) & 255) << 16) | (mix((rgb[k] >> 8) & 255, (o >> 8) & 255) << 8) | mix(rgb[k] >> 16, o & 255)) >>> 0;
      }
      if (performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
  }

  // 화면이 그림보다 크면 가장자리를 어둠에 묻는다.
  if (!frame.covers) {
    for (let y = 0; y < H; y++) {
      fade(dst, y);
      if ((y & 7) === 0 && performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  yield;
  for (let y = 0; y < H; y += 160) {
    ctx.putImageData(image, 0, 0, 0, y, W, Math.min(160, H - y));
    yield;
  }
  return canvas;
}
