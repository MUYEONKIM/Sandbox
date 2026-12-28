import { isPlot } from '../game/farm';
import { FARM_KNOLL, FARM_MAX_LEVEL, FARM_PAD, FARM_POND, FARM_ROADS, FARM_SPAN, FARM_STREAM, FARM_STREAM_HALF, FARM_ZONES, Zone } from '../game/farmLand';
import { FARM_PROPS, isGate, plotFenceStyle } from '../game/farmLayout';
import { fieldAt, fieldSample, screenStep, type FieldPattern } from './fieldPattern';
import { frac, hash2, type Color } from './pixels';
import { TOWN_TONES } from './townPalette';

/**
 * 농장의 땅 그림(2026-12-24 농장 다시 디자인). 맵 안 바닥(farmGround, workGround.ts가 구움)과 맵 밖 들판(farmBeyond, farmOutland.ts가 구움)의 색을
 * 월드 칸 좌표로 고른다. 두 그림이 같은 풀밭 함수(farmMeadow)를 써서 맵 가장자리에서 이어진다. 보기 방향과 상관없이 같은 땅이다.
 * - 구획 25개는 울타리 종류(farmLayout.ts fenceStyle)마다 아직 안 산 땅의 풀과 둑이 다르다. 산 땅은 FarmField의 밭 타일과 작물이 덮는다.
 * - 구획 사이 길은 돌길(16~17), 흙길(24~25, 40~41), 바퀴 자국이 난 풀길(8~9, 32~33)이다. 입구 앞에는 디딤돌이 놓인다.
 * - 앞쪽 띠: 포탈 앞 돌 마당, 모퉁이 건초 마당, 꽃과 채소 소품 밑의 흙 두둑. 뒤쪽 가장자리: 꽃 띠(소품 없음).
 * - 크리스마스(snow)에는 눈 덮인 땅이다. 길은 밟힌 눈, 안 산 땅은 고랑 그늘이 진 눈이라 밭 타일과 작물이 또렷하다.
 * 색과 무늬는 모두 제가 정한 것이다.
 */

const mix = (a: Color, b: Color, t: number): Color => {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

/** 부드러운 값 잡음(0~1, workGround.ts noise와 같은 셈) */
function vnoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const s = seed * 7919;
  const a = hash2(xi + s, yi);
  const b = hash2(xi + 1 + s, yi);
  const c = hash2(xi + s, yi + 1);
  const d = hash2(xi + 1 + s, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const MEADOW = [0x6aa844, 0x74b24c, 0x7ebc54];
const FLOWERS = [0xffffff, 0xffd84d, 0xff9ad0, 0xb79cff];
const SNOWY = [0xd6e1ec, 0xe1e9f3, 0xebf2f8, 0xf3f8fc];
const TRODDEN = [0xb3b8c3, 0xbcc1cb, 0xabb0bc];
const DIRT = [0xa98154, 0xb38a5b, 0xbd9462];
const SETTS = [0xb9b3a6, 0xa9a396, 0xc7c1b3, 0x9d978b];
const FLAGS = [0xc9bfa8, 0xbbb19a, 0xd4cab4, 0xb0a690];
const ICE = [0x86b4d3, 0x97c2dc, 0xa9cfe4, 0xbcdcec];

/** 들풀밭: 맵 안 풀밭과 맵 밖 들판이 같이 쓴다. */
export function farmMeadow(gx: number, gy: number, sx: number, sy: number, snow: boolean): Color {
  const n = vnoise(gx / 3, gy / 3, 11);
  const h = hash2(sx, sy);
  if (snow) {
    let c = SNOWY[Math.min(3, (n * 4.6) | 0)];
    if (vnoise(gx / 2, gy / 2, 12) > 0.74) c = 0xcbd8e6;
    if (h < 0.022) c = 0x8ea27a;
    else if (h > 0.992) c = 0xffffff;
    return c;
  }
  let c = vnoise(gx / 2, gy / 2, 12) > 0.7 ? 0x5f9a3c : MEADOW[Math.min(2, (n * 3) | 0)];
  if (vnoise(gx / 7, gy / 7, 13) > 0.62) c = mix(c, 0xa8cc58, 0.28);
  if (h > 0.987) return FLOWERS[(hash2(sy, sx) * FLOWERS.length) | 0];
  if (h < 0.06) c = 0x5a8c36;
  return c;
}

/** 돌길 무늬: a는 길을 따라, b는 길을 가로질러 잰 칸 좌표. scale은 한 칸에 놓이는 돌 수 */
function setts(a: number, b: number, scale: number, list: readonly Color[], snow: boolean, sx: number, sy: number): Color {
  const j = Math.floor(b * scale);
  const aa = a * scale * 0.5 + (j & 1) * 0.5;
  const i = Math.floor(aa);
  const fa = aa - i;
  const fb = b * scale - j;
  if (fa < 0.12 || fb < 0.2) return snow ? 0x9aa3ae : 0x7f786c;
  let c = list[(hash2(i * 3 + 1, j * 5 + 2) * list.length) | 0];
  if (snow) c = hash2(i + 11, j + 7) > 0.45 || hash2(sx, sy) > 0.7 ? mix(c, 0xf1f6fb, 0.82) : mix(c, 0xdfe7ef, 0.35);
  return c;
}

const LANE_KIND = [2, 0, 1, 2, 1] as const; // 0 돌길, 1 흙길, 2 풀길 (8~9, 16~17, 24~25, 32~33, 40~41)
const laneOf = (v: number) => (v >= 2 && v <= 41 && (v - 2) % 8 >= 6 ? (v - 2) >> 3 : -1);
const BEDS = /fm-(tulips|daisies|lavender|sunflower|cabbage|tomato|pumpkins|berry|wheat)$/;

/** 풀 둑의 폭(칸): 구획 가장자리에서 길 쪽으로 */
const BANK = 0.22;

const K_PLOT = 0;
const K_LANE = 1;
const K_MEADOW = 2;
const K_PLAZA = 3;
const K_YARD = 4;
const K_BED = 5;
const K_BORDER = 6;

/** 맵 안 바닥. field가 있으면 견본 자리(fieldPattern.ts)는 시작마을과 같은 무늬로 칠한다. */
export function farmGround(size: number, snow: boolean, field: FieldPattern | null = null): (gx: number, gy: number, sx: number, sy: number, back?: number) => Color {
  const kinds = new Uint8Array(size * size);
  const near = new Uint8Array(size * size);
  const gates = new Uint8Array(size * size);
  const styles = new Int8Array(size * size);
  const inside = (v: number) => v >= 2 && v <= 41;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = x + y * size;
      const sides: readonly [number, number][] = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      styles[i] = plotFenceStyle(x, y);
      if (isPlot(x, y)) {
        kinds[i] = K_PLOT;
        continue;
      }
      sides.forEach(([px, py], bit) => {
        if (!isPlot(px, py)) return;
        near[i] |= 1 << bit;
        styles[i] = plotFenceStyle(px, py);
        if (isGate(px, py)) gates[i] |= 1 << bit;
      });
      if ((laneOf(x) >= 0 && inside(y)) || (laneOf(y) >= 0 && inside(x))) kinds[i] = K_LANE;
      else if (x <= 6 && y >= 42) kinds[i] = K_PLAZA;
      else if (x >= 42 && y >= 42) kinds[i] = K_YARD;
      else if (x < 2 || y < 2) kinds[i] = K_BORDER;
      else kinds[i] = K_MEADOW;
    }
  }
  for (const { sprite, x, y } of FARM_PROPS) if (BEDS.test(sprite) && kinds[x + y * size] === K_MEADOW) kinds[x + y * size] = K_BED;

  const plot = (gx: number, gy: number, sx: number, sy: number, style: number): Color => {
    const fx = frac(gx);
    const fy = frac(gy);
    // 칸 모서리의 말뚝 점: 칸 경계를 짐작하게 한다.
    const peg = (fx < 0.07 || fx > 0.93) && (fy < 0.07 || fy > 0.93);
    const h = hash2(sx, sy);
    if (snow) {
      if (peg) return 0x8fa3b8;
      let c = SNOWY[1 + Math.min(2, (vnoise(gx / 2, gy / 2, 21) * 3) | 0)];
      if (style === 1) c = (gx | 0) & 1 ? 0xe6edf5 : 0xf1f6fb;
      else if (style === 2 || style === 3) {
        if (h < 0.03) c = style === 2 ? 0xa9a07a : 0x86a078;
      } else {
        const row = frac((style === 4 ? gx : gy) * 3);
        if (row < 0.16) c = 0xc3d1e2;
        else if (row > 0.84) c = 0xfafcff;
      }
      return c;
    }
    if (peg) return 0x5f8f40;
    const n = vnoise(gx / 2, gy / 2, 21);
    if (style === 1) {
      // 깎은 잔디: 칸마다 번갈아 밝은 줄
      let c = (gx | 0) & 1 ? 0x9fd06a : 0x93c660;
      if (h > 0.975) c = 0xb6e07e;
      return c;
    }
    if (style === 2) {
      // 들풀: 노란 꽃이 섞임
      let c = [0x8fc058, 0x99c95f, 0xa5d168][Math.min(2, (n * 3) | 0)];
      if (h > 0.975) c = 0xf2d84a;
      else if (h < 0.05) c = 0x76a548;
      return c;
    }
    if (style === 3) {
      // 토끼풀: 짙은 풀에 흰 점
      let c = [0x86bb55, 0x8fc45c, 0x99cc63][Math.min(2, (n * 3) | 0)];
      if (h > 0.972) c = 0xf4f8ec;
      else if (h < 0.08) c = 0x6fa446;
      return c;
    }
    if (style === 4) {
      // 그루터기: 누런 풀에 짧은 줄
      const row = frac(gx * 3);
      let c = [0xa9c860, 0xb3cf68, 0xbdd672][Math.min(2, (n * 3) | 0)];
      if (row < 0.16) c = 0x94b552;
      if (h > 0.975) c = 0xdcd486;
      return c;
    }
    // 고랑 진 풀
    const row = frac(gy * 3);
    let c = [0x93c45c, 0x9bcb63, 0xa3d16b][Math.min(2, (n * 3) | 0)];
    if (row < 0.16) c = 0x82b752;
    else if (row > 0.84) c = mix(c, 0xb4dc7a, 0.5);
    if (h > 0.97) c = 0x6f9f44;
    return c;
  };

  const bankColor = (bank: number, style: number, sx: number, sy: number): Color => {
    const h = hash2(sx, sy);
    if (snow) {
      if (bank > BANK - 0.05) return 0xbfcde0;
      if (style === 2) return h > 0.7 ? 0xa7abb0 : 0xe9eff6;
      if (style === 3) return h > 0.8 ? 0x6f9a62 : 0xeef4fa;
      return h > 0.9 ? 0xffffff : 0xeef4fa;
    }
    if (style === 2) return bank > BANK - 0.05 ? 0x7d776b : [0xa7a396, 0xb9b5a8, 0x959184][(h * 3) | 0];
    if (bank > BANK - 0.05) return style === 3 ? 0x3f7430 : 0x5a8f38;
    if (style === 1) return h > 0.86 ? 0xffffff : h > 0.6 ? 0x9fd06a : 0x8cc85e;
    if (style === 3) return h > 0.75 ? 0x6aa644 : 0x4f8a34;
    if (style === 4) return h > 0.8 ? 0xe0cc7e : h < 0.15 ? 0x8c7440 : 0xb89a5a;
    return h > 0.93 ? FLOWERS[(hash2(sy, sx) * 4) | 0] : h > 0.75 ? 0x8cc85e : 0x74b24c;
  };

  const lane = (gx: number, gy: number, sx: number, sy: number): Color => {
    const lx = laneOf(gx | 0);
    const ly = laneOf(gy | 0);
    const kx = lx >= 0 && inside(gy | 0) ? LANE_KIND[lx] : 9;
    const ky = ly >= 0 && inside(gx | 0) ? LANE_KIND[ly] : 9;
    const kind = Math.min(kx, ky);
    // 길을 따라가는 축: 더 센 길의 축. 같은 길끼리 만나는 네거리는 무늬 없이 둔다.
    const cross = kx === ky;
    const alongY = kx <= ky;
    const across = alongY ? gx - (lx * 8 + 8) : gy - (ly * 8 + 8);
    const along = alongY ? gy : gx;
    const h = hash2(sx, sy);
    if (kind === 0) {
      if (!cross && (across < 0.1 || across > 1.9)) return snow ? 0xa6afba : 0x8a8478;
      return setts(along, across, 4, SETTS, snow, sx, sy);
    }
    const rut = !cross && (Math.abs(across - 0.55 - (vnoise(along / 2, 0, 31) - 0.5) * 0.12) < 0.085 || Math.abs(across - 1.45 - (vnoise(along / 2, 5, 31) - 0.5) * 0.12) < 0.085);
    if (kind === 1) {
      if (snow) {
        let c = TRODDEN[Math.min(2, (vnoise(gx * 1.5, gy * 1.5, 22) * 3) | 0)];
        if (rut) c = 0x9a9590;
        else if (h > 0.9) c = 0xd9e0e8;
        else if (h < 0.03) c = 0x8d857c;
        return c;
      }
      let c = DIRT[Math.min(2, (vnoise(gx * 1.5, gy * 1.5, 22) * 3) | 0)];
      if (rut) c = 0x8e6a40;
      else if (h > 0.985) c = 0xd2c2a0;
      else if (h < 0.02) c = 0x7a5a36;
      return c;
    }
    // 풀길: 풀밭에 바퀴 자국 두 줄
    if (snow) return rut ? (h > 0.75 ? 0x9a9590 : 0xb3b8c3) : cross ? TRODDEN[(h * 3) | 0] : h > 0.93 ? 0xffffff : SNOWY[1 + Math.min(2, (vnoise(gx / 2, gy / 2, 23) * 3) | 0)];
    if (rut || (cross && vnoise(gx * 1.3, gy * 1.3, 24) > 0.45)) return h > 0.8 ? 0x9a7a4c : DIRT[(vnoise(gx * 2, gy * 2, 22) * 3) | 0];
    let c = [0x7ab650, 0x84c058, 0x8ec860][Math.min(2, (vnoise(gx / 2, gy / 2, 23) * 3) | 0)];
    if (h < 0.07) c = 0x64a040;
    else if (h > 0.99) c = 0xffffff;
    return c;
  };

  const sampled = field && fieldSample('farm');
  const kindAt = (x: number, y: number) => (x < 0 || y < 0 || x >= size || y >= size ? K_MEADOW : kinds[(x | 0) + (y | 0) * size]);
  /** 돌이 깔리는 자리인지: 돌길과 포탈 앞 마당, 구획 입구 앞 */
  const paved = (gx: number, gy: number) => {
    const kind = kindAt(gx, gy);
    if (kind === K_PLAZA) return true;
    if (kind !== K_LANE) return false;
    const lx = laneOf(gx | 0);
    const ly = laneOf(gy | 0);
    if ((lx >= 0 && LANE_KIND[lx] === 0 && inside(gy | 0)) || (ly >= 0 && LANE_KIND[ly] === 0 && inside(gx | 0))) return true;
    return gates[(gx | 0) + (gy | 0) * size] !== 0;
  };
  const { herbs, mus, gravel, powder, trace, straw } = TOWN_TONES;
  const fieldGround = (f: FieldPattern, gx: number, gy: number, sx: number, sy: number, back: number): Color => {
    const at = fieldAt(sx, sy);
    const rag = f.rag[at];
    const kind = kindAt(gx, gy);
    const fx = frac(gx);
    const fy = frac(gy);
    if (kind === K_PLOT) {
      // 심을 수 있는 땅: 이랑이 진 묵은 밭. 칸마다 가는 고랑으로 나뉘고 모서리에 말뚝이 선다.
      const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
      const corner = Math.max(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy));
      if (corner < 0.07) return snow ? straw[0] : gravel[0];
      if (corner < 0.12) return snow ? powder[8] : gravel[5];
      const n = f.drift[at];
      const across = styles[(gx | 0) + (gy | 0) * size] === 4 ? fx : fy;
      const row = frac(across * 3);
      const tuft = f.verge[at];
      if (edge < 0.045 && rag > -0.12) return snow ? powder[3] : herbs[1];
      if (snow) {
        // 눈 밑으로 이랑이 비치고, 고랑에는 그루터기가 드문드문 남는다.
        if (row < 0.24) return rag > 0.2 ? straw[n > 0 ? 2 : 1] : powder[n < -0.3 ? 3 : n < 0.35 ? 4 : 5];
        if (row < 0.4 && rag > 0.3) return straw[3];
        return rag > (n < -0.3 ? -0.1 : 0.3) ? tuft : powder[row > 0.75 && n > -0.2 ? 7 : n < -0.1 ? 5 : 6];
      }
      if (rag > (n < -0.2 ? -0.05 : 0.14)) return tuft;
      if (row < 0.22) return rag < -0.3 ? gravel[0] : herbs[n < 0 ? 1 : 2];
      return (n > 0.1 ? mus : herbs)[row > 0.75 ? 5 : n < -0.4 ? 3 : 4];
    }
    const m = near[(gx | 0) + (gy | 0) * size];
    // 울타리 밑: 풀이 무성하다.
    let bank = 9;
    if (m & 1) bank = fx;
    if (m & 2) bank = Math.min(bank, 1 - fx);
    if (m & 4) bank = Math.min(bank, fy);
    if (m & 8) bank = Math.min(bank, 1 - fy);
    const isGateway = gates[(gx | 0) + (gy | 0) * size] !== 0;
    if (!isGateway && bank < 0.2 + rag * 0.22) return f.verge[at];
    const soft = () => (bank < 0.42 + rag * 0.5 && !isGateway ? f.verge[at] : f.lawn[at]);
    const id = f.stoneId[at];
    // 돌은 가운데가 길 위에 있으면 통째로 놓인다.
    const step = id ? screenStep(f.toX[at], f.toY[at], back) : { x: 0, y: 0 };
    if (paved(gx + step.x, gy + step.y) && (id || paved(gx, gy))) return f.stone[at];
    if (kind === K_LANE) {
      const lx = laneOf(gx | 0);
      const ly = laneOf(gy | 0);
      const kx = lx >= 0 && inside(gy | 0) ? LANE_KIND[lx] : 9;
      const ky = ly >= 0 && inside(gx | 0) ? LANE_KIND[ly] : 9;
      const alongY = kx <= ky;
      const off = Math.abs((alongY ? gx - (lx * 8 + 8) : gy - (ly * 8 + 8)) - 1);
      if (Math.min(kx, ky) === 1) {
        if (off > 0.78 + rag * 0.45) return soft();
        if (kx !== ky && Math.abs(off - 0.45) < 0.075 + rag * 0.05) return snow ? trace[0] : gravel[0];
        return f.soil[at];
      }
      // 풀길: 바퀴 자국 두 줄만 흙이 드러난다.
      const worn = kx === ky ? off < 0.55 + rag * 0.7 : Math.abs(off - 0.45) < 0.15 + rag * 0.16;
      return worn ? f.soil[at] : soft();
    }
    if (kind === K_YARD) return Math.min(gx - 42.1, gy - 42.1) + rag * 0.6 > 0 ? f.soil[at] : f.lawn[at];
    return kind === K_BORDER ? f.verge[at] : soft();
  };

  return (gx, gy, sx, sy, back = 0) => {
    const cx = gx | 0;
    const cy = gy | 0;
    const i = cx + cy * size;
    const kind = kinds[i];
    if (sampled && kind !== K_BED && sampled(gx, gy)) return fieldGround(field, gx, gy, sx, sy, back);
    if (kind === K_PLOT) return plot(gx, gy, sx, sy, styles[i]);
    // 구획까지의 거리(칸): 둑과 입구 디딤돌
    const m = near[i];
    if (m) {
      const fx = frac(gx);
      const fy = frac(gy);
      let bank = 9;
      let side = 0;
      if (m & 1) bank = fx;
      if (m & 2 && 1 - fx < bank) (bank = 1 - fx), (side = 1);
      if (m & 4 && fy < bank) (bank = fy), (side = 2);
      if (m & 8 && 1 - fy < bank) (bank = 1 - fy), (side = 3);
      if (gates[i] & (1 << side)) {
        const l = (side < 2 ? fy : fx) - 0.5;
        const d1 = Math.hypot(bank - 0.36, l * 0.9);
        const d2 = Math.hypot(bank - 0.78, l * 0.9 + 0.08);
        if (d1 < 0.21 || d2 < 0.17) {
          const rim = d1 < 0.21 ? d1 > 0.15 : d2 > 0.11;
          if (snow) return rim ? 0x8f99a6 : hash2(sx, sy) > 0.4 ? 0xf1f6fb : 0xb9c2cc;
          return rim ? 0x8f897c : hash2(sx, sy) > 0.85 ? 0xb5af9f : 0xcdc7b8;
        }
      }
      if (bank < BANK) return bankColor(bank, styles[i], sx, sy);
    }
    if (kind === K_LANE) return lane(gx, gy, sx, sy);
    if (kind === K_PLAZA) {
      // 포탈 앞 돌 마당: 풀밭 쪽 가장자리는 들쭉날쭉하게 풀이 든다.
      const edge = Math.min(6.9 - gx, gy - 42.1) + (vnoise(gx * 1.7, gy * 1.7, 41) - 0.5) * 0.5;
      if (edge > 0) return setts(gx + gy * 0.5, gy, 2.5, FLAGS, snow, sx, sy);
    } else if (kind === K_YARD) {
      // 건초 마당: 다진 흙에 지푸라기
      const edge = Math.min(gx - 42.1, gy - 42.1) + (vnoise(gx * 1.7, gy * 1.7, 42) - 0.5) * 0.5;
      if (edge > 0) {
        const h = hash2(sx, sy);
        if (snow) return h > 0.9 ? 0xd8c98c : h > 0.55 ? 0xe4eaf1 : TRODDEN[(vnoise(gx * 1.5, gy * 1.5, 22) * 3) | 0];
        return h > 0.93 ? 0xe6cf7a : h < 0.03 ? 0x8c7046 : [0xb99b66, 0xc4a76e, 0xcdb078][Math.min(2, (vnoise(gx * 1.5, gy * 1.5, 22) * 3) | 0)];
      }
    } else if (kind === K_BED) {
      // 꽃과 채소 밑의 흙 두둑: 돌 테두리를 두른 네모
      const d = Math.max(Math.abs(frac(gx) - 0.5), Math.abs(frac(gy) - 0.5));
      if (d < 0.46) {
        if (d > 0.39) return snow ? 0xc9d0d8 : hash2((gx * 6) | 0, (gy * 6) | 0) > 0.5 ? 0xb7b0a0 : 0x9d9686;
        const row = frac(gx * 4) < 0.28;
        if (snow) return hash2(sx, sy) > 0.55 ? 0xeef4fa : row ? 0x5c4632 : 0x77593c;
        return row ? 0x5f452d : hash2(sx, sy) > 0.9 ? 0x94714a : 0x7a5a3a;
      }
    } else if (kind === K_BORDER) {
      // 뒤쪽 가장자리의 꽃 띠
      const drift = vnoise(gx * 0.9, gy * 0.9, 31);
      if (drift > 0.5) {
        const h = hash2(sx, sy);
        if (snow) {
          if (h > 0.93) return 0xc8503c;
          if (h < 0.12) return 0x8d9a6c;
        } else {
          if (h > 0.78) return FLOWERS[(vnoise(gx / 2.5, gy / 2.5, 32) * 3.99) | 0];
          if (h < 0.2) return 0x4f8a34;
        }
      }
    }
    return farmMeadow(gx, gy, sx, sy, snow);
  };
}

// ───────────────────────────── 맵 밖 들판 ─────────────────────────────

/** 미리 셈한 값 격자의 한 칸 나눔 수 */
const RES = 2;
const LO = -FARM_PAD;
const CELLS = FARM_SPAN + FARM_PAD * 2;
const N = CELLS * RES + 1;

export interface FarmBeyond {
  /** 그 자리의 땅 색(높이는 치지 않음) */
  color(gx: number, gy: number, sx: number, sy: number): Color;
  /** 언덕의 단(0~FARM_MAX_LEVEL) */
  level(gx: number, gy: number): number;
  /** 길 가장자리까지(칸, 길 안은 음수) */
  road(gx: number, gy: number): number;
  /** 물 가장자리까지(칸, 물 안은 음수) */
  water(gx: number, gy: number): number;
  /** 밭 종류(Zone)와 그 밭의 번호(없으면 −1) */
  zone(gx: number, gy: number): number;
  zoneIndex(gx: number, gy: number): number;
  /** 맵 틀에서 떨어진 거리(칸) */
  away(gx: number, gy: number): number;
  /** 숲이 시작되는 거리(칸) */
  woods(gx: number, gy: number): number;
}

function segDist(px: number, py: number, pts: readonly (readonly [number, number])[]) {
  let best = 99;
  for (let k = 0; k + 1 < pts.length; k++) {
    const ax = pts[k][0];
    const ay = pts[k][1];
    const dx = pts[k + 1][0] - ax;
    const dy = pts[k + 1][1] - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
    if (d < best) best = d;
  }
  return best;
}

const beyonds = new Map<boolean, FarmBeyond>();

/** 맵 밖 들판의 색 함수를 만든다(길·물까지의 거리를 미리 셈한다, 여러 프레임에 나눠서). 눈 올 때와 아닐 때 하나씩 두고 다시 쓴다. */
export function* farmBeyondSteps(snow: boolean): Generator<void, FarmBeyond, void> {
  const had = beyonds.get(snow);
  if (had) return had;
  const roadF = new Float32Array(N * N);
  const waterF = new Float32Array(N * N);
  let t0 = performance.now();
  for (let j = 0; j < N; j++) {
    const y = LO + j / RES;
    for (let i = 0; i < N; i++) {
      const x = LO + i / RES;
      let road = 99;
      for (const { points, half } of FARM_ROADS) {
        const d = segDist(x, y, points) - half;
        if (d < road) road = d;
      }
      roadF[i + j * N] = road;
      waterF[i + j * N] = Math.min(segDist(x, y, FARM_STREAM) - FARM_STREAM_HALF, Math.hypot(x - FARM_POND.x, y - FARM_POND.y) - FARM_POND.r);
    }
    if ((j & 7) === 7 && performance.now() - t0 > 2.5) {
      yield;
      t0 = performance.now();
    }
  }
  const zones = new Int8Array(CELLS * CELLS).fill(-1);
  FARM_ZONES.forEach(([x0, y0, x1, y1], index) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) zones[x - LO + (y - LO) * CELLS] = index;
  });
  // 언덕의 단: 가운데에서 멀어질수록 낮고, 가장자리는 잡음으로 굽이진다. 한 칸에 4로 나눈 격자
  const KR = 4;
  const k0x = Math.floor(FARM_KNOLL.x - FARM_KNOLL.r - 2);
  const k0y = Math.floor(FARM_KNOLL.y - FARM_KNOLL.r - 2);
  const kn = Math.ceil(FARM_KNOLL.r * 2 + 4) * KR;
  const levels = new Uint8Array(kn * kn);
  for (let j = 0; j < kn; j++) {
    for (let i = 0; i < kn; i++) {
      const x = k0x + (i + 0.5) / KR;
      const y = k0y + (j + 0.5) / KR;
      const d = Math.hypot(x - FARM_KNOLL.x, y - FARM_KNOLL.y) / FARM_KNOLL.r + (vnoise(x / 2.5, y / 2.5, 41) - 0.5) * 0.2;
      levels[i + j * kn] = d < 0.34 ? FARM_MAX_LEVEL : d < 0.64 ? 2 : d < 0.96 ? 1 : 0;
    }
  }
  yield;

  const sample = (f: Float32Array, gx: number, gy: number) => {
    let x = (gx - LO) * RES;
    let y = (gy - LO) * RES;
    if (x < 0) x = 0;
    else if (x > N - 1.001) x = N - 1.001;
    if (y < 0) y = 0;
    else if (y > N - 1.001) y = N - 1.001;
    const i = x | 0;
    const j = y | 0;
    const fx = x - i;
    const fy = y - j;
    const o = i + j * N;
    const a = f[o];
    const b = f[o + 1];
    const c = f[o + N];
    const d = f[o + N + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const zoneIndex = (gx: number, gy: number) => {
    const x = Math.floor(gx) - LO;
    const y = Math.floor(gy) - LO;
    return x < 0 || y < 0 || x >= CELLS || y >= CELLS ? -1 : zones[x + y * CELLS];
  };
  const level = (gx: number, gy: number) => {
    const i = Math.floor((gx - k0x) * KR);
    const j = Math.floor((gy - k0y) * KR);
    return i < 0 || j < 0 || i >= kn || j >= kn ? 0 : levels[i + j * kn];
  };
  const away = (gx: number, gy: number) => {
    const dx = gx < 0 ? -gx : gx > FARM_SPAN ? gx - FARM_SPAN : 0;
    const dy = gy < 0 ? -gy : gy > FARM_SPAN ? gy - FARM_SPAN : 0;
    return dx && dy ? Math.sqrt(dx * dx + dy * dy) : dx + dy;
  };
  const woods = (gx: number, gy: number) => 19 + vnoise(gx / 6, gy / 6, 51) * 7;

  const field = (kind: number, gx: number, gy: number, sx: number, sy: number, edge: number): Color => {
    const h = hash2(sx, sy);
    if (kind === Zone.Yard) {
      const rag = edge + (vnoise(gx * 1.7, gy * 1.7, 42) - 0.5) * 0.7;
      if (rag < 0.3) return -1;
      if (snow) return h > 0.5 ? 0xe4eaf1 : TRODDEN[(vnoise(gx * 1.5, gy * 1.5, 22) * 3) | 0];
      return h > 0.95 ? 0xe6cf7a : h < 0.03 ? 0x8c7046 : [0xb99b66, 0xc4a76e, 0xcdb078][Math.min(2, (vnoise(gx * 1.5, gy * 1.5, 22) * 3) | 0)];
    }
    if (kind === Zone.Orchard) {
      if (snow) return -1;
      // 과수원: 깎은 풀에 줄
      return frac(gy / 3) < 0.5 ? (h < 0.06 ? 0x6aa644 : 0x86c058) : h < 0.06 ? 0x64a040 : 0x7cb650;
    }
    if (edge < 0.28) return snow ? 0xc3d1e2 : kind === Zone.Wheat || kind === Zone.Hay ? 0x9a8f44 : 0x4f7f34;
    if (kind === Zone.Wheat) {
      const row = frac(gx * 2.5);
      if (snow) return row < 0.3 ? (h > 0.5 ? 0xcdbb8a : 0xb9a877) : SNOWY[1 + ((vnoise(gx / 2, gy / 2, 61) * 2.99) | 0)];
      const wave = vnoise(gx / 3 + gy / 5, gy / 2, 61);
      let c = wave > 0.62 ? 0xeed27a : wave < 0.36 ? 0xd0a640 : 0xe0bd56;
      if (row < 0.22) c = 0xb98f36;
      else if (h > 0.95) c = 0xf6e29a;
      return c;
    }
    if (kind === Zone.Hay) {
      if (snow) return frac(gx / 1.5) < 0.5 ? 0xe6edf5 : 0xf1f6fb;
      const band = frac((gx + gy * 0.15) / 1.5) < 0.5;
      return h > 0.96 ? 0xe2d88a : band ? 0xb9cf6a : 0xa9c45c;
    }
    if (kind === Zone.Lavender) {
      const row = frac(gy * 1.5);
      if (snow) return row < 0.55 ? (h > 0.6 ? 0xb9a9d8 : 0xe6e4f2) : 0xd6e1ec;
      if (row > 0.6) return h > 0.8 ? 0x4f7f34 : 0x5f8f3c;
      return h > 0.7 ? 0xb49aec : h < 0.25 ? 0x7458b0 : 0x8f72cc;
    }
    if (kind === Zone.Cabbage) {
      const fx = frac(gx * 2) - 0.5;
      const fy = frac(gy * 2) - 0.5;
      const d = fx * fx + fy * fy;
      if (d < 0.09) return snow ? (d < 0.03 ? 0xf1f6fb : 0x8fb27a) : d < 0.02 ? 0xc4e88a : d < 0.05 ? 0x8cc85a : 0x5f9a3c;
      if (snow) return h > 0.4 ? 0xe4eaf1 : 0x8a7560;
      return frac(gy * 2) < 0.14 ? 0x59402a : h > 0.9 ? 0x8a6a46 : 0x6e4f33;
    }
    if (kind === Zone.Corn) {
      const row = frac(gx * 2);
      if (snow) return row < 0.3 ? (h > 0.5 ? 0xc9b57e : 0xa8966a) : 0xe6edf5;
      if (row < 0.2) return 0x3c6f2c;
      return h > 0.93 ? 0xf0d050 : h < 0.3 ? 0x4c8c38 : 0x5ea044;
    }
    // 해바라기밭
    const fx = frac(gx * 2 + (Math.floor(gy * 2) & 1) * 0.5) - 0.5;
    const fy = frac(gy * 2) - 0.5;
    const d = fx * fx + fy * fy;
    if (snow) return d < 0.03 ? 0x8a6a46 : h > 0.2 ? 0xe9eff6 : 0x9aa27a;
    if (d < 0.012) return 0x7a4e24;
    if (d < 0.07) return 0xf4c832;
    return h < 0.3 ? 0x3f7a30 : 0x4f8a34;
  };

  const color = (gx: number, gy: number, sx: number, sy: number): Color => {
    const h = hash2(sx, sy);
    // 물
    const w = sample(waterF, gx, gy);
    if (w < 0) {
      const pond = Math.hypot(gx - FARM_POND.x, gy - FARM_POND.y) < FARM_POND.r + 0.2;
      if (snow) {
        if (pond) {
          const n = vnoise(gx * 1.2, gy * 1.2, 71);
          if (Math.abs(frac(gx * 0.8 + gy * 0.45 + n) - 0.5) < 0.03) return 0xe4f2fa;
          return w > -0.3 ? 0xdbe9f3 : ICE[Math.min(3, (n * 4) | 0)];
        }
        if (w > -0.28) return h > 0.4 ? 0xdbe9f3 : 0xb7d3e6;
        return vnoise(gx * 2.5, gy * 0.9, 72) > 0.76 ? 0x7fa9c6 : w > -0.6 ? 0x4a7a9c : 0x2f5f86;
      }
      if (w > -0.16) return 0x9ad0dc;
      if (pond && w < -1.2) {
        // 수련 잎
        const cx = Math.floor(gx * 1.4);
        const cy = Math.floor(gy * 1.4);
        if (hash2(cx + 7, cy + 3) > 0.8) {
          const dx = frac(gx * 1.4) - 0.5;
          const dy = frac(gy * 1.4) - 0.5;
          const d = dx * dx + dy * dy;
          if (d < 0.05) return d < 0.006 && hash2(cx, cy) > 0.5 ? 0xffc0dc : 0x5fa850;
        }
      }
      const glint = vnoise(gx * (pond ? 1.6 : 2.6), gy * (pond ? 1.6 : 0.9), 72);
      if (glint > 0.78) return 0xa8dcea;
      return w > -0.42 ? 0x68b2cc : w > -0.85 ? 0x3a7fae : glint < 0.25 ? 0x1f4e7a : 0x2a628f;
    }
    if (w < 0.3) return snow ? (h > 0.3 ? 0xe9eff6 : 0xa9b6c4) : h > 0.8 ? 0x5a8c36 : h > 0.5 ? 0xa39274 : 0x8e8270;
    // 길
    const r = sample(roadF, gx, gy);
    if (r < 0) {
      const n = vnoise(gx * 1.5, gy * 1.5, 22);
      if (snow) {
        if (r > -0.16) return 0xcfd6df;
        return h > 0.92 ? 0xdfe6ee : h < 0.04 ? 0x8d857c : TRODDEN[Math.min(2, (n * 3) | 0)];
      }
      if (r > -0.14) return 0x94744a;
      if (vnoise(gx * 3, gy * 3, 25) > 0.8) return 0x9c7a4e;
      return h > 0.985 ? 0xd2c2a0 : h < 0.02 ? 0x7a5a36 : DIRT[Math.min(2, (n * 3) | 0)];
    }
    // 밭과 마당
    const zi = zoneIndex(gx, gy);
    if (zi >= 0) {
      const [x0, y0, x1, y1, kind] = FARM_ZONES[zi];
      const c = field(kind, gx, gy, sx, sy, Math.min(gx - x0, x1 - gx, gy - y0, y1 - gy));
      if (c >= 0) return c;
    }
    if (r < 0.22 && !snow && h > 0.5) return 0x5a8c36;
    // 숲 바닥
    const d = away(gx, gy);
    if (d > woods(gx, gy)) {
      if (snow) return h > 0.9 ? 0xf1f6fb : vnoise(gx / 2, gy / 2, 52) > 0.5 ? 0xc6d3e2 : 0xd3deea;
      return h > 0.93 ? 0x6a9a44 : h < 0.12 ? 0x3c6f2c : vnoise(gx / 2, gy / 2, 52) > 0.5 ? 0x4f8a3a : 0x467f34;
    }
    return farmMeadow(gx, gy, sx, sy, snow);
  };

  const made: FarmBeyond = {
    color,
    level,
    road: (gx, gy) => sample(roadF, gx, gy),
    water: (gx, gy) => sample(waterF, gx, gy),
    zone: (gx, gy) => {
      const zi = zoneIndex(gx, gy);
      return zi < 0 ? -1 : FARM_ZONES[zi][4];
    },
    zoneIndex,
    away,
    woods,
  };
  beyonds.set(snow, made);
  return made;
}
