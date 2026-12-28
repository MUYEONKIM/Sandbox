import type { HillMap } from '../game/hillMaps';
import { propArt } from '../game/interiorTurn';
import type { Outland, TentWall } from '../game/outland';
import type { Hill, HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { combFrom, sandAt, shaded, sunFrom, windFrom } from './boneLook';
import { hueField } from './hueField';
import { type Caster, MOON, moonField, moonReach } from './moonShade';
import { hash2 } from './pixels';
import { soft } from './plainLook';
import { hasSprite, sprite as picture, spritePixels } from './sprites';
import { mix, mul } from './terrainArt';

/**
 * 맵 밖의 모래밭(Outland.dune, 2026-12-28): 걷는 바닥에서 모래가 혀처럼 비탈로 흘러내려 달안개에 잠긴 골짜기로 이어지고, 그 너머에 물마루가 날카로운 언덕들이 있다.
 * 땅의 높낮이는 월드 칸으로 한 번 셈해(landOf) 네 방향이 함께 쓴다. 걷는 바닥을 가리지 않는 높이로 묶어 두므로 어느 방향에서도 앞의 언덕이 사람을 덮지 않는다. 방향마다 한 번 굽는다.
 */
const DEEP = 0x0a101d;
const MIST = 0x243048;
/** 그늘진 비탈의 마루에 남는 달빛 */
const LAST_LIGHT = 0x967a4e;
const PAD = 44;
const FINE = 4;
/** 걷는 바닥에서 이만큼(칸) 멀면 달안개뿐이다 */
const GONE = 41;
/** 한 토막에 쓰는 시간(ms) */
const STEP_MS = 2.5;
const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 0~1을 여덟 단으로 끊고 사이는 점 무늬로 */
const steps = (t: number, X: number, Y: number) => Math.max(0, Math.min(1, Math.floor(t * 8 + (BAYER[(X & 3) + (Y & 3) * 4] + 0.5) / 16) / 8));
const ease = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 걷는 바닥을 깔 때 이미 필요한 것: 걷는 바닥까지의 거리(칸)와 먼 것들이 선 자리(z는 그 땅의 높이) */
interface Site {
  n: number;
  far: Float32Array;
  ruins: (Caster & { z: number })[];
}
const sites = new WeakMap<HillMap, Site>();
interface Land extends Site {
  /** 땅 높이(px, 걷는 바닥이 0), 달빛의 밝기, 바람결의 자리와 세기 */
  z: Float32Array;
  light: Float32Array;
  comb: Float32Array;
  wind: Float32Array;
  /** 넓은 얼룩(sunAt)에 비탈의 방향을 더한 달빛의 금빛 */
  sun: Float32Array;
}
const lands = new WeakMap<HillMap, Land>();

/** 언덕의 옆모습: 바람을 받는 쪽은 길고 완만하고, 물마루 너머는 짧고 가파르다. */
const ridge = (p: number) => {
  const t = p - Math.floor(p);
  return t < 0.72 ? (t / 0.72) ** 1.5 : 1 - ease(0, 1, (t - 0.72) / 0.28);
};

/**
 * soft를 땅의 격자(FINE)에서 한 줄씩 셈한다. 값은 soft와 같고, 칸마다 다시 구하던 난수와 가로 자리를 한 번만 구한다.
 * 돌려주는 줄은 다음에 부를 때 덮어쓴다.
 */
function softRows(n: number, add: number, span: number, seed: number) {
  const at = new Int32Array(n);
  const us = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / FINE - PAD + add) / span + seed;
    at[i] = Math.floor(x);
    const t = x - at[i];
    us[i] = t * t * (3 - 2 * t);
  }
  const first = at[0];
  const many = at[n - 1] - first + 2;
  let upper = new Float64Array(many);
  let lower = new Float64Array(many);
  let now = NaN;
  const fill = (to: Float64Array, row: number) => {
    for (let i = 0; i < many; i++) to[i] = hash2(first + i, row);
  };
  const out = new Float64Array(n);
  return (j: number) => {
    const y = (j / FINE - PAD + add) / span + seed;
    const row = Math.floor(y);
    const t = y - row;
    const v = t * t * (3 - 2 * t);
    if (row !== now) {
      if (row === now + 1) [upper, lower] = [lower, upper];
      else fill(upper, row);
      fill(lower, row + 1);
      now = row;
    }
    for (let i = 0; i < n; i++) {
      const k = at[i] - first;
      const u = us[i];
      out[i] = (upper[k] * (1 - u) + upper[k + 1] * u) * (1 - v) + (lower[k] * (1 - u) + lower[k + 1] * u) * v;
    }
    return out;
  };
}

/** 걷는 바닥에서 d칸 떨어진 (x, y)의 땅 높이(px) */
function heightFrom(out: Outland, x: number, y: number, d: number, lobe: number, long: number, warp: number, swell: number) {
  if (d <= 0) return 0;
  if (d > GONE) return -70;
  // 혀: 어떤 데는 멀리까지 뻗고 어떤 데는 바로 흘러내린다.
  const start = 0.1 + Math.max(0, lobe - 0.36) * 1.9;
  const run = 4.5 + long * 7;
  let h = -ease(start, start + run, d) * (84 + long * 40);
  // 골짜기 너머의 언덕
  if (d > 3) h += ridge((x * MOON.x + y * MOON.y + warp) / 13) * 42 * ease(3, 11, d);
  if (d > 8) h += (swell - 0.4) * 70 * ease(8, 22, d);
  for (const [hx, hy, reach, tall] of out.dune!.hills ?? []) {
    const along = (x - hx) * MOON.x + (y - hy) * MOON.y;
    const side = -(x - hx) * MOON.y + (y - hy) * MOON.x;
    if (Math.abs(side) >= reach * 1.2) continue;
    const bend = along + side * side * 0.05;
    const t = Math.hypot(bend > 0 ? bend / (reach * 0.62) : bend / (reach * 1.35), side / (reach * 1.2));
    if (t < 1) h += (1 - t) ** (bend > 0 ? 0.9 : 1.3) * tall * ease(0.2, 3, d);
  }
  return Math.min(h, d * 7);
}
const heightAt = (out: Outland, x: number, y: number, d: number) => {
  const seed = out.seed ?? 0;
  const warp = soft(x + 90, y + 90, 11, 21 + seed) * 22 + soft(x + 90, y + 90, 4, 23 + seed) * 2.6;
  return Math.fround(heightFrom(out, x, y, d, soft(x + 70, y + 70, 5.4, 3 + seed), soft(x + 70, y + 70, 8, 9 + seed), warp, soft(x + 90, y + 90, 15, 27 + seed)));
};

function* siteOf(data: HillMap, out: Outland, hill: Hill): Generator<void, Site, void> {
  const old = sites.get(data);
  if (old) return old;
  const { size } = hill;
  const n = (size + PAD * 2) * FINE;
  const far = new Float32Array(n * n).fill(99);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = Math.floor(i / FINE) - PAD;
      const y = Math.floor(j / FINE) - PAD;
      if (x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y)) far[i + j * n] = 0;
    }
    if ((j & 63) === 63) yield;
  }
  yield;
  const a = 1 / FINE;
  const b = Math.SQRT2 / FINE;
  for (let j = 1; j < n - 1; j++) {
    for (let k = 1 + j * n; k < n - 1 + j * n; k++) far[k] = Math.min(far[k], far[k - 1] + a, far[k - n] + a, far[k - n - 1] + b, far[k - n + 1] + b);
    if ((j & 63) === 63) yield;
  }
  for (let j = n - 2; j > 0; j--) {
    for (let k = n - 2 + j * n; k > j * n; k--) far[k] = Math.min(far[k], far[k + 1] + a, far[k + n] + a, far[k + n + 1] + b, far[k + n - 1] + b);
    if ((j & 63) === 63) yield;
  }
  yield;
  const seed = out.seed ?? 0;
  const { ruins = [] } = out.dune!;
  const site: Site = { n, far, ruins: [] };
  // 모래에 묻힌 먼 것들: 둘셋씩 모여 서고 사이는 넓게 빈다. 그림자는 바닥과 함께 새긴다.
  const total = ruins.reduce((sum, [, , , share]) => sum + share, 0);
  const STEP = 4;
  for (let j = -28; total && j < size + 28; j += STEP) {
    for (let i = -28; i < size + 28; i += STEP) {
      if (soft(i + 60, j + 60, 9, seed + 19) < 0.52 || hash2(i * 7 + seed * 3 + 211, j * 11 + 57) > 0.6) continue;
      let pick = hash2(i + 9, j + seed + 77) * total;
      const [sprite, w, d] = ruins.find(([, , , share]) => (pick -= share) < 0) ?? ruins[0];
      const x = Math.floor(i + hash2(i, j + 3) * STEP);
      const y = Math.floor(j + hash2(i + 3, j) * STEP);
      const { name } = propArt(sprite, w, d, hasSprite, 0);
      if (!hasSprite(name)) continue;
      yield;
      const ai = Math.floor((x + w / 2 + PAD) * FINE);
      const aj = Math.floor((y + d / 2 + PAD) * FINE);
      const at = ai + aj * n;
      if (at < 0 || at >= n * n) continue;
      // 걷는 바닥에 겹치지 않을 만큼 떨어진 것만
      if (far[at] < 4) continue;
      const z = heightAt(out, ai / FINE - PAD, aj / FINE - PAD, far[at]);
      if (z + picture(name).height > far[at] * 9) continue;
      if (site.ruins.some((o) => Math.hypot(o.x - x, o.y - y) < 3)) continue;
      site.ruins.push({ sprite, x, y, w, d, z });
    }
  }
  if (site.ruins.length || !total) sites.set(data, site);
  return site;
}

function* landOf(data: HillMap, out: Outland, hill: Hill): Generator<void, Land, void> {
  const old = lands.get(data);
  if (old) return old;
  const site = yield* siteOf(data, out, hill);
  const { n, far } = site;
  const seed = out.seed ?? 0;
  const z = new Float32Array(n * n);
  const comb = new Float32Array(n * n);
  const wind = new Float32Array(n * n);
  const sun = new Float32Array(n * n);
  const suns = softRows(n, 50, 6.5, 53);
  const rows = [softRows(n, 70, 5.4, 3 + seed), softRows(n, 70, 8, 9 + seed), softRows(n, 90, 11, 21 + seed), softRows(n, 90, 4, 23 + seed), softRows(n, 90, 15, 27 + seed)];
  const combs = [softRows(n, 80, 13, 5), softRows(n, 60, 3.4, 17)];
  const winds = [softRows(n, 40, 5.6, 31), softRows(n, 40, 1.7, 37)];
  for (let j = 0; j < n; j++) {
    const [lobes, longs, warps, folds, swells] = rows.map((row) => row(j));
    const [wide, small] = combs.map((row) => row(j));
    const [calm, torn] = winds.map((row) => row(j));
    const bright = suns(j);
    for (let i = 0; i < n; i++) {
      const k = i + j * n;
      const x = i / FINE - PAD;
      const y = j / FINE - PAD;
      const d = far[k];
      // 아주 먼 데는 달안개뿐이라 바람결을 셈하지 않는다.
      if (d < 38) {
        comb[k] = combFrom(x, y, wide[i], small[i]);
        wind[k] = windFrom(calm[i], torn[i]);
        sun[k] = sunFrom(bright[i]);
      }
      if (d <= 0) continue;
      if (d > GONE) {
        z[k] = -70;
        continue;
      }
      z[k] = heightFrom(out, x, y, d, lobes[i], longs[i], warps[i] * 22 + folds[i] * 2.6, swells[i]);
    }
    if ((j & 15) === 15) yield;
  }
  // 달빛: 달 쪽을 보는 비탈은 밝고 등진 비탈은 어둡다. 언덕이 드리우는 그림자는 달에서 먼 쪽으로 훑어 구한다.
  const light = new Float32Array(n * n).fill(1);
  const top = new Float32Array(n * n).fill(-999);
  /** 마루에서 그늘을 따라 온 거리(칸) */
  const reach = new Float32Array(n * n);
  const lean = MOON.y / MOON.x;
  for (let i = 1; i < n - 1; i++) {
    for (let j = 1; j < n - 1; j++) {
      const k = i + j * n;
      const from = j - lean;
      const q = Math.floor(from);
      const t = from - q;
      const up = q < 0 ? -999 : top[i - 1 + q * n] * (1 - t) + top[i - 1 + Math.min(n - 1, q + 1) * n] * t;
      const slope = ((z[k + 1] - z[k - 1]) * MOON.x + (z[k + n] - z[k - n]) * MOON.y) * (FINE / 2);
      const line = up - 2.1;
      top[k] = Math.max(z[k], line);
      const under = line > z[k];
      reach[k] = under ? reach[i - 1 + Math.max(0, q) * n] * (1 - t) + reach[i - 1 + Math.min(n - 1, Math.max(0, q + 1)) * n] * t + 1 / FINE : 0;
      // 언덕의 그늘은 마루에서 또렷하게 시작해 모래 위로 스러진다.
      const hid = ease(0.2, 1.1, line - z[k]) * (1 - ease(0.8, 6.5, reach[k]));
      // 마루: 오르던 땅이 꺾여 내려가는 자리만 달빛을 받아 희다.
      const back = k - 3 >= 0 ? z[k] - z[k - 3] : 0;
      const ahead = k + 3 < n * n ? z[k + 3] - z[k] : 0;
      const crest = ease(5, 13, back - ahead) * ease(-1, 3, back) * ease(6, 9, far[k]);
      light[k] = (1 + crest * 0.5 + Math.max(-0.26, Math.min(0.16, slope * 0.016))) * (1 - hid * (0.2 + 0.26 * ease(5, 12, far[k])));
    }
    if ((i & 31) === 31) yield;
  }
  const land: Land = { ...site, z, light, comb, wind, sun };
  if (sites.get(data) === site) lands.set(data, land);
  return land;
}

/** 바닥과 맵 밖이 함께 읽는 그림자 */
export function* duneShade(data: HillMap, hill: Hill, r: number) {
  const { ruins, far, n } = yield* siteOf(data, data.outland!, hill);
  // 바닥에는 그림자가 닿을 만한 것만 있으면 된다. 나머지는 맵 밖을 구울 때 마저 새긴다.
  const near = ruins.filter((one) => far[Math.floor((one.x + one.w / 2 + PAD) * FINE) + Math.floor((one.y + one.d / 2 + PAD) * FINE) * n] < moonReach(one) + 3);
  return yield* moonField(data, hill.size, r, near);
}

export function* paintDuneSteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const back = (4 - r) % 4;
  const land = yield* landOf(data, out, hill);
  const cast = yield* moonField(data, size, r, land.ruins, yield* duneShade(data, hill, r));
  yield;
  const { n, z, light, comb, wind, sun, far } = land;
  const hues = data.hues ? hueField(data, size) : null;
  const hue = [0, 0, 0];
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer).fill(pack(DEEP));
  /** 픽셀마다 그 땅의 앞뒤(보기 칸 x + y) */
  const front = new Float32Array(W * H).fill(-999);
  // 달안개의 옅고 짙은 띠: 넓고 느린 무늬라 가로 8px, 세로 4px마다 한 번 셈한다.
  const MW = (W >> 3) + 1;
  const mist = new Float32Array(MW * ((H >> 2) + 1));
  for (let y = 0; y <= H >> 2; y++) for (let x = 0; x < MW; x++) mist[x + y * MW] = soft((x * 8 + left) / 120 + 50, (y * 4 + top) / 26 + 50, 1, 71);
  yield;
  let t0 = performance.now();
  // 세로줄마다 뒤에서 앞으로 땅을 훑는다. 앞의 땅이 뒤를 덮으므로 솟은 언덕이 저절로 앞뒤로 겹친다.
  for (let X = 0; X < W; X++) {
    const a = (X + left + 0.5 - ORIGIN_X) / 16;
    const b0 = (top - 60 + 0.5 - ORIGIN_Y) / 8;
    const from = turnPoint((a + b0) / 2, (b0 - a) / 2, back, size);
    const next = turnPoint((a + b0) / 2 + 1 / 16, (b0 - a) / 2 + 1 / 16, back, size);
    const dx = (next.x - from.x) * FINE;
    const dy = (next.y - from.y) * FINE;
    let u = (from.x + PAD) * FINE;
    let v = (from.y + PAD) * FINE;
    let last = -1;
    for (let g = 0; g < H + 200; g++, u += dx, v += dy) {
      if (u < 1 || v < 1 || u >= n - 2 || v >= n - 2) continue;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const k = i + j * n;
      // 걷는 바닥에 덮이는 자리
      if (far[k] + far[k + 1] + far[k + n] + far[k + n + 1] === 0) {
        last = g - 60;
        if (last >= 0 && last < H) front[X + last * W] = b0 + g / 8;
        continue;
      }
      const p = u - i;
      const q = v - j;
      const read = (f: Float32Array) => (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + n] * (1 - p) + f[k + n + 1] * p) * q;
      const high = read(z);
      const Y = Math.round(g - 60 - high);
      const start = last >= 0 && Y > last + 1 ? last + 1 : Y;
      last = Y;
      if (Y < 0 || start >= H) continue;
      const wx = u / FINE - PAD;
      const wy = v / FINE - PAD;
      const away = read(far);
      const depth = b0 + g / 8;
      // 낮을수록, 멀수록 달안개에 잠긴다.
      const low = Math.max(0, -high - 26) / 104;
      const haze = Math.min(1, low * 0.86 + Math.max(0, away - 7) / 34);
      let c: number;
      if (haze >= 1) c = DEEP;
      else {
        const sx = X + left;
        const sy = Y + top;
        const glare = read(light);
        // 달을 보는 비탈과 마루는 금빛, 등진 비탈은 푸른빛
        const gold = Math.max(0, Math.min(1, read(sun) * (1 - ease(1, 6, away)) + (0.45 + (glare - 1) * 4.5) * ease(1, 6, away) - haze * 0.8));
        c = sandAt(read(comb), read(wind) * (0.72 - ease(0, 5, away) * 0.34), sx, sy, hash2(sx, sy), gold);
        // 밝기는 몇 단으로 끊고, 그늘은 달그림자와 같은 푸른 빛깔로 물든다.
        const tone = (Math.floor(glare * 14 + (BAYER[(X & 3) + (Y & 3) * 4] + 0.5) / 16) + 0.5) / 14;
        // 걷는 바닥, 가까운 비탈, 먼 언덕의 차례로 어둡다.
        c = mul(c, 1 - ease(0, 2.4, away) * 0.26 - ease(4, 16, away) * 0.16);
        c = shaded(tone > 1 ? mul(c, tone) : c, Math.max(cast.read(wx, wy), Math.min(1, (1 - tone) * 1.75)));
        // 그늘진 비탈에도 바람결 몇 줄의 마루에는 달빛이 걸린다. 줄은 군데군데 끊긴다.
        if (tone < 1 && away > 1) {
          const line = read(comb);
          const row = Math.floor(line);
          if (line - row > 0.84 && hash2(row + 512, 7) < 0.13) c = mix(c, LAST_LIGHT, ease(0.45, 0.95, read(sun)) * ease(1, 3, away) * (1 - ease(6, 12, away)) * ease(0, 0.2, 1 - tone) * 0.62);
        }
        if (hues) {
          const glow = hues.read(wx, wy, hue);
          if (glow > 0.02) {
            const add = (Math.min(1, glow) / glow) * 74;
            c = (Math.min(255, (c >> 16) + hue[0] * add) << 16) | (Math.min(255, ((c >> 8) & 255) + hue[1] * add) << 8) | Math.min(255, (c & 255) + hue[2] * add);
          }
        }
      }
      for (let y = Math.max(0, start); y <= Y && y < H; y++) {
        const at = X + y * W;
        const veil = steps(haze, X, y);
        const pale = veil > 0 ? 0.3 + 0.7 * steps(mist[(X >> 3) + (y >> 2) * MW], X, y) : 0;
        dst[at] = pack(veil > 0 ? mix(c, mix(DEEP, MIST, pale * (1 - Math.min(1, low * 0.7)) * 0.75), veil) : c);
        front[at] = depth;
      }
    }
    if (performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  yield* standRuins(land, view, { dst, front, W, H, left, top });
  if (out.dune!.tent) yield* putTent(data, out.dune!.tent, view, { dst, front, W, H, left, top });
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

interface Sheet {
  dst: Uint32Array;
  front: Float32Array;
  W: number;
  H: number;
  left: number;
  top: number;
}

/** 먼 모래밭에 묻힌 갈비뼈와 돌들. 앞의 언덕에 가리고, 달안개에 땅만큼 잠긴다. */
function* standRuins({ ruins, far, n }: Land, view: HillView, { dst, front, W, H, left, top }: Sheet): Generator<void, void, void> {
  const { r, hill } = view;
  const { size } = hill;
  const put = ruins.map((one) => {
    const { name, flip } = propArt(one.sprite, one.w, one.d, hasSprite, r);
    const a = turnPoint(one.x, one.y, r, size);
    const b = turnPoint(one.x + one.w, one.y + one.d, r, size);
    return { ...one, name, flip, vx: Math.min(a.x, b.x), vy: Math.min(a.y, b.y), vw: Math.abs(a.x - b.x), vd: Math.abs(a.y - b.y) };
  });
  put.sort((a, b) => a.vx + a.vw + a.vy + a.vd - b.vx - b.vw - b.vy - b.vd);
  for (const { name, flip, vx, vy, vw, vd, x, y, w, d, z } of put) {
    if (!hasSprite(name)) continue;
    const art = spritePixels(name);
    const p = projectView(vx + vw, vy + vd);
    const x0 = Math.round(p.x - left - (vw - vd) * 8 - art.width / 2);
    const y0 = Math.round(p.y - top - z - art.height);
    const depth = vx + vy + vw + vd;
    const away = far[Math.floor((x + w / 2 + PAD) * FINE) + Math.floor((y + d / 2 + PAD) * FINE) * n];
    const haze = Math.min(0.86, (Math.max(0, -z - 26) / 104) * 0.8 + Math.max(0, away - 7) / 36);
    for (let j = 0; j < art.height; j++) {
      const Y = y0 + j;
      if (Y < 0 || Y >= H) continue;
      for (let i = 0; i < art.width; i++) {
        const X = x0 + i;
        const from = ((flip ? art.width - 1 - i : i) + j * art.width) * 4;
        if (X < 0 || X >= W || art.data[from + 3] < 128) continue;
        // 밑동은 모래에 들쭉날쭉 묻힌다.
        if (art.height - j < 3 + hash2(X >> 1, vx) * 4 && Math.abs(i - art.width / 2) < art.width) if (art.height - j < 4) continue;
        const at = X + Y * W;
        if (front[at] > depth + 0.6) continue;
        const c = (art.data[from] << 16) | (art.data[from + 1] << 8) | art.data[from + 2];
        dst[at] = pack(mix(mul(c, 0.82), mix(DEEP, MIST, 0.4), haze));
      }
    }
    yield;
  }
}

/** 천막 벽의 높이(px)와 장대 사이(px) */
const TALL = 92;
const POLE = 64;
const CLOTH = [0x5e3430, 0x6c3d35, 0x7a493c, 0x52302f];
const BANDS = [0xb9a27e, 0x8c3f34, 0x2c3a4e];
/** 천막의 한 변: 보기에서 뒤에 오면 천 벽이 서고, 앞에 오면 말아 놓은 밑자락과 말뚝만 남는다. */
function* putTent(data: HillMap, { box: [x0, y0, x1, y1], open, door }: TentWall, view: HillView, { dst, W, H, left, top }: Sheet): Generator<void, void, void> {
  const { r, hill } = view;
  const { size } = hill;
  const hues = hueField(data, size);
  const hue = [0, 0, 0];
  const screen = (x: number, y: number) => {
    const v = turnPoint(x, y, r, size);
    const p = projectView(v.x, v.y);
    return { x: p.x - left, y: p.y - top };
  };
  const plot = (X: number, Y: number, c: number) => {
    if (X >= 0 && Y >= 0 && X < W && Y < H) dst[X + Y * W] = pack(c);
  };
  const middle = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  const SIDES = { north: [x0, y0, x1, y0], east: [x1, y0, x1, y1], south: [x1, y1, x0, y1], west: [x0, y1, x0, y0] } as const;
  const list = (Object.keys(SIDES) as (keyof typeof SIDES)[]).map((side) => {
    const [ax, ay, bx, by] = SIDES[side];
    const c = screen(middle.x, middle.y);
    const m = screen((ax + bx) / 2, (ay + by) / 2);
    return { side, ax, ay, bx, by, behind: m.y < c.y };
  });
  for (const { side, ax, ay, bx, by, behind } of list.sort((a, b) => Number(b.behind) - Number(a.behind))) {
    // 앞에 오는 변은 바닥에 가리지 않게 조금 바깥에 둔다.
    const out = behind ? 0 : 0.62;
    const ox = (ax === bx ? Math.sign(ax - middle.x) : 0) * out;
    const oy = (ay === by ? Math.sign(ay - middle.y) : 0) * out;
    let a = { ...screen(ax + ox, ay + oy), wx: ax, wy: ay };
    let b = { ...screen(bx + ox, by + oy), wx: bx, wy: by };
    if (a.x > b.x) [a, b] = [b, a];
    const long = Math.round(b.x - a.x);
    const many = Math.max(1, Math.round(long / POLE));
    const span = long / many;
    // 안쪽으로 조금 들어온 자리의 불빛을 받는다.
    const ix = Math.sign(middle.x - ax) * (ax === bx ? 0.8 : 0);
    const iy = Math.sign(middle.y - ay) * (ay === by ? 0.8 : 0);
    for (let k = 0; k <= long; k++) {
      const t = k / long;
      const X = Math.round(a.x + k);
      const foot = Math.round(a.y + (b.y - a.y) * t);
      const cell = (k % span) / span;
      const post = Math.min(k % span, span - (k % span)) < 2 || k > long - 2;
      // 트인 자리의 가운데가 0, 양 끝이 ±1
      const at0 = ax === bx ? a.wy + (b.wy - a.wy) * t : a.wx + (b.wx - a.wx) * t;
      const gap = side === open ? (at0 - (door[0] + door[1]) / 2) / ((door[1] - door[0]) / 2) : 9;
      const jamb = Math.abs(Math.abs(gap) - 1) * (door[1] - door[0]) * 8 < 2.5;
      if (!behind) {
        // 말아 놓은 밑자락. 드나드는 쪽은 비운다.
        if (Math.abs(gap) < 1) continue;
        for (let h = 0; h < 8; h++) plot(X, foot - h, h === 0 || h === 7 ? 0x231a22 : mul(((k + h * 2) >> 3) % 5 === 0 ? BANDS[0] : CLOTH[(h >> 1) & 3], (h > 4 ? 1 : 0.72) * 0.8));
        if (Math.round(k % 48) < 3) for (let h = 0; h < 12; h++) plot(X, foot - h, k % 48 < 1 ? 0x8a6a4a : 0x4a3428);
        continue;
      }
      // 걷어서 묶은 자락: 위는 넓게 드리우고 허리 높이에서 문설주로 모인다.
      const tied = (h: number) => (h > 40 ? 0.1 + ((h - 40) / (TALL - 40)) ** 1.6 * 0.62 : 0.1 + (1 - h / 40) * 0.1);
      if (Math.abs(gap) < 1 && !jamb) {
        // 트인 쪽: 위에 늘어진 자락만 남기고 바깥 모래밭이 보인다.
        const sag = 1 - gap * gap;
        const drop = 9 + Math.abs(Math.sin(k * 0.12)) * 5;
        for (let h = 0; h < drop; h++) plot(X, Math.round(foot - TALL + sag * 6 + h), h === 0 || h > drop - 1.4 ? 0x231a22 : h > drop - 4 ? BANDS[0] : CLOTH[(k >> 4) & 1]);
        const inner = 1 - Math.abs(gap);
        for (let h = 0; h < TALL - drop - sag * 6 + 1; h++) {
          if (inner > tied(h)) continue;
          const rim = tied(h) - inner < 0.035;
          const crease = Math.sin((inner / tied(h)) * 11) * 0.12;
          plot(X, foot - h, rim ? 0x231a22 : Math.abs(h - 40) < 3 ? BANDS[0] : mul(CLOTH[h > 40 ? 1 : 0], 0.86 + crease));
        }
        continue;
      }
      const wx = a.wx + (b.wx - a.wx) * t + ix;
      const wy = a.wy + (b.wy - a.wy) * t + iy;
      const glow = hues.read(wx, wy, hue);
      const sag = Math.sin(cell * Math.PI) * 7;
      const high = Math.round(TALL - sag);
      // 주름: 넓은 것과 잔 것이 겹치고, 아래로 갈수록 벌어진다.
      for (let h = 0; h < high; h++) {
        const bend = Math.sin(k * 0.21 + Math.sin(k * 0.043) * 3) * 0.6 + Math.sin(k * 0.47 + h * 0.012) * 0.4;
        let c = CLOTH[Math.max(0, Math.min(3, Math.floor((bend * 0.5 + 0.5) * 3.99)))];
        // 짜 넣은 띠 둘: 가는 줄 사이에 마름모와 지그재그
        const at = h - 48;
        const zig = Math.abs(((k + 1000) % 12) - 6);
        if (at >= 0 && at < 15) c = at < 1 || at > 13 ? BANDS[0] : at < 3 || at > 11 ? BANDS[1] : Math.abs(at - 7) + 0 < zig - 1 ? BANDS[2] : Math.abs(at - 7) < zig + 1 ? BANDS[0] : BANDS[1];
        else if (h > high - 9) c = h > high - 2 ? 0x2a1d22 : (h - high + 9) < Math.abs(((k + 1000) % 10) - 5) ? CLOTH[0] : BANDS[0];
        else if (h < 7) c = h === 0 ? 0x1b151d : h > 5 ? BANDS[0] : BANDS[1];
        const fold = 0.86 + bend * 0.16;
        // 불빛은 아래쪽 벽을 데우고, 위로 갈수록 어둠에 묻힌다.
        const dim = 0.5 * (1 - steps((h - 30) / 110, X, foot - h) * 0.6);
        const warm = Math.min(1, glow) * (1 - (h / TALL) * 0.55);
        const q = steps(warm, X, foot - h);
        const f = fold * (dim + q * 0.72);
        plot(X, foot - h, (Math.min(255, (c >> 16) * f * (1 + q * 0.14)) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f * (1 - q * 0.12)));
      }
      if (post || jamb) for (let h = 0; h < TALL + 7; h++) plot(X, foot - h, mul(k % span < 1 || k > long - 1 || (jamb && Math.abs(gap) > 1) ? 0x9a744e : 0x6a4c34, 0.62 + Math.min(1, glow) * 0.5 - (h / TALL) * 0.16));
    }
    yield;
  }
}
