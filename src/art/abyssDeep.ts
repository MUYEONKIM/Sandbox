import { propArt } from '../game/interiorTurn';
import type { Outland } from '../game/outland';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { ledge, SAND } from './abyssLook';
import { hash2 } from './pixels';
import { soft } from './plainLook';
import { hasSprite, spritePixels, type SpriteName } from './sprites';
import { FACE_LEFT, FACE_RIGHT, mix, mul, SLAB_DROP } from './terrainArt';

/**
 * 맵 밖으로 꺼지는 물속 골짜기(Outland.deep, 2026-12-28): 걷는 바닥 밑으로 모래 턱이 두세 층 내려가고, 턱마다 무너진 도시의 것들이 서 있고, 그 밑은 어둠에 묻힌 골짜기 바닥이다.
 * 턱은 월드 칸으로 셈해 어느 방향에서 보아도 같은 골짜기다. 깊을수록 물빛에 잠기고, 잠기는 단은 흐림 대신 점 무늬로 섞는다. 방향마다 한 번 굽는다.
 */
const DEEP = 0x03191f;
const WATER = 0x0a2c31;
const SHAFT = 0x4f9c8d;
/** 턱마다 0단에서 내려간 만큼(px)과 물빛에 잠긴 정도 */
const DROPS = [0, 30, 68, 116];
const SUNK = [0.12, 0.44, 0.66, 0.82];
/** 턱의 옆면이 어둠에 다 묻히는 길이(px) */
const GONE = 150;
/** 맵 둘레로 셈하는 칸과 한 칸을 나눈 수 */
const PAD = 26;
const FINE = 4;
/** 한 토막에 쓰는 시간(ms) */
const STEP_MS = 2.5;
const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const unpack = (v: number) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 0~1을 여덟 단으로 끊고 사이는 점 무늬로 */
const steps = (t: number, X: number, Y: number) => Math.max(0, Math.min(1, Math.floor(t * 8 + (BAYER[(X & 3) + (Y & 3) * 4] + 0.5) / 16) / 8));

/** 턱마다 그 자리가 턱 안쪽으로 들어온 만큼(칸, 0보다 작으면 밖) */
function* shelves(view: HillView, out: Outland): Generator<void, { read(m: number, x: number, y: number): number; land(x: number, y: number): boolean; seed: number }, void> {
  const { hill } = view;
  const { size } = hill;
  const n = (size + PAD * 2) * FINE;
  const far = new Float32Array(n * n).fill(99);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = Math.floor(i / FINE) - PAD;
      const y = Math.floor(j / FINE) - PAD;
      if (x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y)) far[i + j * n] = 0;
    }
  }
  yield;
  const a = 1 / FINE;
  const b = Math.SQRT2 / FINE;
  for (let j = 1; j < n - 1; j++) {
    for (let k = 1 + j * n; k < n - 1 + j * n; k++) far[k] = Math.min(far[k], far[k - 1] + a, far[k - n] + a, far[k - n - 1] + b, far[k - n + 1] + b);
    if ((j & 63) === 63) yield;
  }
  yield;
  for (let j = n - 2; j > 0; j--) {
    for (let k = n - 2 + j * n; k > j * n; k--) far[k] = Math.min(far[k], far[k + 1] + a, far[k + n] + a, far[k + n + 1] + b, far[k + n - 1] + b);
    if ((j & 63) === 63) yield;
  }
  yield;
  const seed = out.seed ?? 0;
  const { steep, pit } = out.deep!;
  const made = [far, new Float32Array(n * n), new Float32Array(n * n), new Float32Array(n * n)];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i / FINE - PAD;
      const y = j / FINE - PAD;
      const at = (span: number, s: number) => soft(x + 60, y + 60, span, s + seed);
      const rough = (at(1.1, 11) - 0.5) * 0.7;
      // 바로 꺼지는 쪽에는 턱이 없다.
      const cut = steep ? Math.max(0, Math.min(1, (steep === 'north' ? 3 - y : steep === 'south' ? y - size + 3 : steep === 'west' ? 3 - x : x - size + 3) / 3)) * 12 : pit ? Math.max(0, pit[2] * 1.7 - Math.hypot(x - pit[0], y - pit[1])) * 6 : 0;
      const r1 = Math.max(0, at(4.5, 3) - 0.3) * 6 + rough - cut;
      const r2 = Math.max(r1 + 0.6, 1 + Math.max(0, at(6, 5) - 0.22) * 9 + rough - cut);
      const r3 = Math.max(r2 + 0.8, 3 + Math.max(0, at(8, 7) - 0.18) * 15 + rough * 1.4 - cut);
      const k = i + j * n;
      made[1][k] = r1 - far[k];
      made[2][k] = r2 - far[k];
      made[3][k] = r3 - far[k];
    }
    if ((j & 7) === 7) yield;
  }
  const read = (m: number, x: number, y: number) => {
    const u = (x + PAD) * FINE - 0.5;
    const v = (y + PAD) * FINE - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -9;
    const f = made[m];
    const k = i + j * n;
    const p = u - i;
    const q = v - j;
    return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + n] * (1 - p) + f[k + n + 1] * p) * q;
  };
  /** m번째 턱이 그 자리에 있는지. 0은 걷는 땅 */
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(Math.floor(x), Math.floor(y));
  return { read, land, seed };
}

export function* paintDeepSteps(out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const back = (4 - r) % 4;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  /** 픽셀마다 그 땅의 앞뒤(보기 칸 x + y) */
  const front = new Float32Array(W * H).fill(-999);
  const { read, land, seed } = yield* shelves(view, out);
  yield;
  // 골짜기의 물빛: 넓게 번지는 짙은 청록
  for (let Y = 0; Y < H; Y++) {
    let v = 0;
    for (let X = 0; X < W; X++) {
      if (!(X & 3)) v = soft((X + left) / 150 + 40, (Y + top) / 70 + 40, 1, 61 + seed);
      dst[X + Y * W] = pack(mix(DEEP, WATER, steps(Math.max(0, v - 0.3) * 0.9, X, Y)));
    }
    if ((Y & 15) === 15) yield;
  }
  let t0 = performance.now();
  const inside = (m: number, x: number, y: number) => (m ? read(m, x, y) > 0 : land(x, y));
  // 깊은 턱부터 걷는 바닥의 옆면까지. 세로줄마다 위에서 아래로 훑는다.
  for (let m = 3; m >= 0; m--) {
    const drop = DROPS[m];
    const sink = SUNK[m];
    for (let X = 0; X < W; X++) {
      let edge = -1;
      let long = 0;
      let fx = 0;
      let fy = 0;
      let leftSide = true;
      let along = 0;
      // 한 세로줄 안에서 땅의 자리는 곧게 변한다(1px 내려가면 두 축 모두 1/16칸).
      const a = (X + left + 0.5 - ORIGIN_X) / 16;
      const b0 = (top + 0.5 - drop - ORIGIN_Y) / 8;
      const from = turnPoint((a + b0) / 2, (b0 - a) / 2, back, size);
      const next = turnPoint((a + b0) / 2 + 1 / 16, (b0 - a) / 2 + 1 / 16, back, size);
      const dx = next.x - from.x;
      const dy = next.y - from.y;
      for (let Y = 0; Y < H; Y++) {
        const wx = from.x + dx * Y;
        const wy = from.y + dy * Y;
        const deepIn = m ? read(m, wx, wy) : land(wx, wy) ? 1 : -1;
        if (deepIn <= 0 && (edge < 0 || (long && Y - edge > long))) {
          // 턱에서 멀면 닿지 않을 만큼 건너뛴다(1px에 0.09칸).
          if (m) Y += Math.max(0, Math.min(40, Math.floor(-deepIn * 5) - 1));
          continue;
        }
        const vx = (a + b0) / 2 + Y / 16;
        const vy = (b0 - a) / 2 + Y / 16;
        const at = X + Y * W;
        if (deepIn > 0) {
          edge = Y;
          long = 0;
          fx = vx;
          fy = vy;
          if (!m) continue;
          front[at] = vx + vy;
          const n = soft(wx + 50, wy + 50, 1.6, 9);
          const comb = (wx * 0.9 + wy * 1.7 + n * 2.6) * 1.2;
          let c = SAND[Math.min(3, (n * 0.7 + hash2(X, Y) * 0.3) * 4) | 0];
          if (comb - Math.floor(comb) < 0.14) c = mul(c, 0.82);
          if (deepIn < 0.12) c = mul(c, 1.35);
          else if (hash2(X >> 1, Y + m * 7) > 0.992) c = mul(c, 1.4);
          // 턱의 안쪽(윗 턱의 발치)은 그늘지고, 바깥 끝으로 갈수록 물빛에 잠긴다.
          const near = read(m - 1 || 1, wx, wy);
          const foot = m > 1 && near > -0.5 ? 0.78 : 1;
          dst[at] = pack(mix(mul(c, foot), unpack(dst[at]), sink + (1 - sink) * steps(Math.max(0, 0.5 - deepIn * 0.4) * 0.5, X, Y)));
          continue;
        }
        const down = Y - edge;
        if (!long) {
          // 앞 변이 왼쪽을 보는지 오른쪽을 보는지, 바로 밑에 어느 턱이 있는지
          const l = turnPoint(fx, fy + 0.3, back, size);
          const rr = turnPoint(fx + 0.3, fy, back, size);
          leftSide = !inside(m, l.x, l.y) && (inside(m, rr.x, rr.y) || Math.floor(fx * 4) % 2 === 0 || m === 0);
          along = Math.round((leftSide ? fx : fy) * 16) + (leftSide ? 0 : 640);
          long = GONE;
          for (let k = m + 1; k < 4; k++) {
            const f = turnPoint(fx + 0.12, fy + 0.12, back, size);
            if (read(k, f.x, f.y) > 0) {
              long = DROPS[k] - drop;
              break;
            }
          }
        }
        if (down > long) continue;
        front[at] = fx + fy;
        if (!m && down <= SLAB_DROP) continue;
        const t = down / GONE;
        const c = mul(ledge(m ? X + left + 4096 : along, down, !m), leftSide ? FACE_LEFT : FACE_RIGHT);
        dst[at] = pack(mix(c, unpack(dst[at]), sink + (1 - sink) * steps(long < GONE ? t * 1.5 : t * 1.25 - 0.02, X, Y)));
      }
      if (performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
  }
  yield* standRuins(out, view, { dst, front, W, H, left, top }, read, seed);
  if (out.deep!.pit) {
    // 구덩이: 걷는 바닥보다 한참 밑에서 옥빛이 새어 오르고, 가장자리로 갈수록 검다.
    const [px, py, reach] = out.deep!.pit;
    const v = turnPoint(px, py, r, size);
    const p = projectView(v.x, v.y);
    const wide = reach * 22;
    const cx = p.x - left;
    const cy = p.y - top + 34;
    for (let Y = Math.max(0, Math.floor(cy - wide * 0.9)); Y < Math.min(H, cy + wide * 0.9); Y++) {
      if (Y % 24 === 0) yield;
      for (let X = Math.max(0, Math.floor(cx - wide * 1.5)); X < Math.min(W, cx + wide * 1.5); X++) {
        const d = Math.hypot((X - cx) / wide, (Y - cy) / (wide * 0.56));
        if (d >= 1.5) continue;
        const at = X + Y * W;
        const c = mix(unpack(dst[at]), 0x010a0d, steps(Math.min(1, (1.5 - d) * 1.6), X, Y) * 0.8);
        const ray = 0.7 + 0.3 * Math.sin(X * 0.21 + Math.sin(X * 0.07) * 2);
        dst[at] = pack(mix(c, 0x2f9f7c, steps(Math.max(0, 1 - d * 1.35) * ray, X, Y) * 0.6));
      }
    }
    yield;
  }
  // 빛줄기 둘: 왼쪽 위에서 비스듬히 내려와 옅어진다.
  const middle = W / 2 + (hash2(seed, 5) - 0.5) * 260;
  for (let Y = 0; Y < H; Y++) {
    const low = Y / (H * 0.78);
    if (low >= 1) break;
    for (const [from, wide, power] of [[-210, 54, 0.15], [-60, 26, 0.1], [250, 40, 0.08]]) {
      const x0 = middle + from + Y * 0.52;
      const half = wide * (0.7 + low * 0.9);
      for (let X = Math.max(0, Math.ceil(x0 - half)); X < Math.min(W, x0 + half); X++) {
        const k = steps((1 - Math.abs(X - x0) / half) * 0.9, X, Y) * power * (1 - low);
        dst[X + Y * W] = pack(mix(unpack(dst[X + Y * W]), SHAFT, k));
      }
    }
    if ((Y & 31) === 31) yield;
  }
  for (let y = 0; y < H; y++) {
    fade(dst, y);
    if ((y & 63) === 63) yield;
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

/** 턱에 선 무너진 도시의 것들. 걷는 바닥에 잘리거나 바닥을 가리는 것은 세우지 않는다. */
function* standRuins(out: Outland, view: HillView, { dst, front, W, H, left, top }: { dst: Uint32Array; front: Float32Array; W: number; H: number; left: number; top: number }, read: (m: number, x: number, y: number) => number, seed: number): Generator<void, void, void> {
  const { r, hill } = view;
  const { size } = hill;
  const { ruins } = out.deep!;
  const total = ruins.reduce((sum, [, , , share]) => sum + share, 0);
  if (!total) return;
  const put: { name: SpriteName; flip: boolean; vx: number; vy: number; w: number; d: number; m: number }[] = [];
  const STEP = 3;
  for (let j = -18; j < size + 18; j += STEP) {
    for (let i = -18; i < size + 18; i += STEP) {
      const one = hash2(i * 7 + seed * 3 + 211, j * 11 + 57);
      // 둘셋씩 모여 서고 사이는 빈다.
      if (soft(i + 60, j + 60, 7, seed + 19) < 0.46 || one > 0.74) continue;
      let pick = hash2(i + 9, j + seed + 77) * total;
      const [sprite, w, d] = ruins.find(([, , , share]) => (pick -= share) < 0) ?? ruins[0];
      const x = Math.floor(i + hash2(i, j + 3) * STEP);
      const y = Math.floor(j + hash2(i + 3, j) * STEP);
      const m = [1, 2, 3].find((k) => read(k, x + w / 2, y + d / 2) > 0);
      if (!m || (m > 1 && read(m - 1, x + w / 2, y + d / 2) > -1)) continue;
      if (![[0, 0], [w, 0], [0, d], [w, d]].every(([p, q]) => read(m, x + p, y + q) > 0.1)) continue;
      const { name, flip } = propArt(sprite, w, d, hasSprite, r);
      if (!hasSprite(name)) continue;
      const a = turnPoint(x, y, r, size);
      const b = turnPoint(x + w, y + d, r, size);
      put.push({ name, flip, vx: Math.min(a.x, b.x), vy: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), d: Math.abs(a.y - b.y), m });
    }
  }
  put.sort((a, b) => b.m - a.m || a.vx + a.w + a.vy + a.d - b.vx - b.w - b.vy - b.d);
  for (const { name, flip, vx, vy, w, d, m } of put) {
    const art = spritePixels(name);
    const p = projectView(vx + w, vy + d);
    const x0 = Math.round(p.x - left - (w - d) * 8 - art.width / 2);
    const y0 = p.y - top + DROPS[m] - art.height;
    const deep = vx + vy + (w + d) / 2;
    // 걷는 바닥 위에 겹치는 것은 어느 쪽이든 잘려 보인다.
    let clash = 0;
    let whole = 0;
    const seen: number[] = [];
    for (let j = 0; j < art.height; j++) {
      const Y = y0 + j;
      if (Y < 0 || Y >= H) continue;
      for (let i = 0; i < art.width; i++) {
        const X = x0 + i;
        const from = ((flip ? art.width - 1 - i : i) + j * art.width) * 4;
        if (X < 0 || X >= W || art.data[from + 3] < 128) continue;
        whole++;
        const at = X + Y * W;
        const a = (X + left + 0.5 - ORIGIN_X) / 16;
        const b = (Y + top + 0.5 - ORIGIN_Y) / 8;
        const cell = view.at(Math.floor((a + b) / 2), Math.floor((b - a) / 2));
        if (cell && !cell.hollow && deep > (cell.vx + cell.vy)) clash++;
        // 제 터의 앞쪽 바닥에는 가리지 않는다.
        if (front[at] <= vx + vy + w + d + 0.5) seen.push(at, from);
      }
    }
    yield;
    // 턱 뒤에 거의 다 숨는 것은 조각만 남아 보이므로 뺀다.
    if (clash > 6 || seen.length < whole * 1.3) continue;
    const sink = SUNK[m] - 0.06;
    for (let k = 0; k < seen.length; k += 2) {
      const [at, from] = [seen[k], seen[k + 1]];
      const c = (art.data[from] << 16) | (art.data[from + 1] << 8) | art.data[from + 2];
      dst[at] = pack(mix(mul(c, 0.8), mix(DEEP, WATER, 0.6), sink));
    }
  }
  yield;
}
