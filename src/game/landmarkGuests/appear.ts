import * as signs from './signPlots';
import type { SignKind } from '../../net/landmarkEvents';
import type { SfxKey } from '../../sound/catalog';
import { clamp, ease, lot, TAU, type Plot } from './dots';

/** 방 안에서 손님이 나타나는 한 번의 연출. 뒤에 까는 도트 한 벌(plot)과 사람의 움직임(who), 소리 */
export interface Appear {
  ms: number;
  w: number;
  h: number;
  /** 장 안에서 사람의 발이 놓이는 점 */
  foot: readonly [number, number];
  /** 물건의 칸에서 서는 칸까지 */
  seat: readonly [number, number];
  plot: Plot;
  /** 사람 곁이 아니라 물건 위에 까는 연출이면 그 물건 그림의 맨 아래 가운데가 놓이는 점 */
  onSpot?: true;
  /** 앉아 있는 사람 */
  sits?: true;
  /** p(0~1)일 때 사람: 발에서 옮긴 자리, 진하기, 물들이는 색, 뒤집기 */
  who(p: number): { dx?: number; dy?: number; alpha: number; tint?: number; flip?: boolean };
  sounds: readonly (readonly [number, SfxKey])[];
}

/** 사람 자리를 두 점 단위로 끊어 옮긴다 */
const step = (v: number) => Math.round(v / 2) * 2;

/** 수정: 그림자가 돌아서고, 면을 지나 걸어 나오면 수정이 조각으로 흩어진다 */
const facet: Appear = {
  ms: 1900, w: 132, h: 132, foot: [66, 112], seat: [1, 3],
  plot: (x, y, t, put) => {
    const dx = x - 66, up = 112 - y;
    const gone = ease(t, 0.58, 0.95), born = ease(t, 0, 0.12);
    // 뒤에서 새는 빛
    const ray = Math.abs(dx + Math.sin(up * 0.02) * 4) / (10 + up * 0.34);
    if (up > 0 && ray < 1) put(0xb67cff, (1 - ray) * 0.55 * ease(t, 0.25, 0.6) * (1 - gone * 0.8) * (1 - up / 122));
    for (let i = 0; i < 5; i++) {
      // 가운데 큰 것과 곁의 넷
      const cx = [0, -27, 27, -43, 43][i], tall = [94, 60, 66, 36, 32][i], half = [21, 10, 10, 7, 7][i];
      const fly = gone * (14 + i * 7);
      const px = dx - cx - Math.sign(cx || (x % 2 ? 1 : -1)) * fly * 0.4, py = up - fly * 0.7;
      const cap = tall - half * 1.5;
      if (py < 0 || py > tall * born || Math.abs(px) > (py > cap ? half * (1 - (py - cap) / (half * 1.5)) : half - (py < 5 ? (5 - py) * 0.7 : 0))) continue;
      const w = py > cap ? half * (1 - (py - cap) / (half * 1.5)) : half;
      const edge = w - Math.abs(px) < 1.4 || py < 1.4;
      const side = px < -half * 0.3 ? 0 : px < half * 0.38 ? 1 : 2;
      const glint = Math.abs(px + py * 0.5 - t * 190 + 40) < 5;
      const cell = lot(Math.floor(px / 5) * 7 + Math.floor(py / 7) * 31 + i);
      const left = 1 - gone * (0.7 + cell);
      if (left <= 0) continue;
      put(glint ? 0xffffff : edge ? 0xf4e4ff : [0xd9b8ff, 0x9b62ea, 0x6d3cc0][side], left * (glint ? 0.9 : edge ? 0.95 : i ? 0.75 : 0.62));
    }
    for (let i = 0; i < 26; i++) {
      const a = lot(i) * TAU, far = gone * (24 + lot(i + 30) * 42);
      const d = Math.abs(dx - Math.round(Math.cos(a) * far)) + Math.abs(up - 34 - Math.round(Math.sin(a) * far * 0.8));
      if (gone > 0.05 && d < 2) put(d ? 0xc89cff : 0xffffff, (1 - gone) * 1.3);
    }
  },
  who: (p) => ({
    flip: p < 0.3, dy: p < 0.42 ? -10 : step(-10 * (1 - ease(p, 0.42, 0.66))),
    alpha: p < 0.1 ? 0 : p < 0.46 ? 0.62 : 0.62 + 0.38 * ease(p, 0.46, 0.62),
    tint: p < 0.46 ? 0x5a2fa8 : p < 0.6 ? 0xc9a4ff : undefined,
  }),
  sounds: [[0, 'trip_veil'], [0.32, 'run_glint'], [0.6, 'trip_unveil']],
};

/** 종소리: 고리가 한 층씩 내려오고 마지막 고리에서 계단을 내려온다 */
const toll: Appear = {
  ms: 2000, w: 150, h: 150, foot: [75, 122], seat: [2, 3],
  plot: (x, y, t, put) => {
    const dx = x - 75;
    for (let i = 0; i < 5; i++) {
      const p = (t - i * 0.115) / 0.3;
      if (p <= 0 || p >= 1) continue;
      const cy = 122 - (4 - i) * 26;
      const r = Math.hypot(dx, (y - cy) * 2.3), off = Math.abs(r - (12 + (1 - (1 - p) ** 2) * (34 + i * 6)));
      if (off < 3.4) put(off < 1.3 ? 0xf6ffe9 : 0x35c496, (1 - p) ** 0.6 * (y < cy - 2 ? 0.45 : 1));
      if (r < 26 * (1 - p)) put(0xa8f4d0, (1 - r / 26) * 0.4 * (1 - p));
    }
    // 옥빛 계단 넷: 밟고 내려온 뒤 스러진다
    for (let i = 0; i < 4; i++) {
      const on = ease(t, 0.4 + i * 0.05, 0.46 + i * 0.05) * (1 - ease(t, 0.7 + i * 0.06, 0.86 + i * 0.05));
      const sx = dx + (3 - i) * 11, sy = y - (124 - (3 - i) * 9);
      const d = Math.abs(sx) / 10 + Math.abs(sy) / 5;
      if (on > 0 && d < 1) put(sy < 0 ? 0xe2ffee : 0x7be6b8, on * 0.95);
      else if (on > 0 && Math.abs(sx) < 10 && sy > 0 && sy < 4 + (1 - Math.abs(sx) / 10) * 5) put(0x2a9c76, on * 0.9);
    }
  },
  who: (p) => {
    const down = clamp(Math.floor((p - 0.52) / 0.09), 0, 3);
    return { dx: (down - 3) * 11, dy: (down - 3) * 9, alpha: ease(p, 0.46, 0.54), tint: p < 0.56 ? 0xa8ffd8 : undefined };
  },
  sounds: [[0, 'trip_ring'], [0.115, 'trip_ring'], [0.23, 'trip_ring'], [0.345, 'trip_ring'], [0.46, 'run_gong']],
};

/** 창: 불 켜진 창이 한 칸씩 이쪽으로 다가온다 */
const carriage: Appear = {
  ms: 2000, w: 190, h: 124, foot: [146, 104], seat: [1, 3],
  plot: (x, y, t, put) => {
    const out = 1 - ease(t, 0.78, 1);
    for (let i = 0; i < 6; i++) {
      const on = ease(t, 0.04 + i * 0.1, 0.09 + i * 0.1);
      if (!on) continue;
      // 창은 바닥의 결을 따라 오른쪽 아래로 이어진다
      const cx = 20 + i * 24, cy = 18 + i * 12;
      const u = x - cx, v = y - cy - u * 0.5;
      if (u >= -9 && u <= 9 && v >= -13 && v <= 13) {
        const rim = u < -7 || u > 7 || v < -11 || v > 11;
        const bar = Math.abs(u) < 1 || Math.abs(v + 1) < 1;
        put(rim ? 0x6a3c1c : bar ? 0xc47820 : v < -2 ? 0xfff8cc : 0xffd766, on * out);
      } else {
        const d = Math.hypot(u, v * 0.8);
        if (d < 24) put(0xffa838, (1 - d / 24) * 0.5 * on * out);
      }
      // 바닥에 떨어진 창의 빛
      const fx = x - cx - 16, fy = y - cy - 50;
      if (Math.abs(fx) / 15 + Math.abs(fy) / 8 < 1) put(0xffc95c, 0.42 * on * out);
    }
    for (let i = 0; i < 12; i++) {
      const p = (t - 0.62 - lot(i) * 0.12) / 0.26;
      if (p <= 0 || p >= 1) continue;
      const d = Math.hypot(x - 146 - (lot(i + 5) - 0.5) * 54 * p - (i % 2 ? 7 : -7), (y - 102 + lot(i + 9) * 14 * p) * 1.4) / (4 + p * 9);
      if (d < 1) put(0xffffff, (1 - p) * 0.72 * (d < 0.7 ? 1 : 0.6));
    }
  },
  who: (p) => ({ dx: step(-12 * (1 - ease(p, 0.6, 0.78))), dy: step(-6 * (1 - ease(p, 0.6, 0.78))), alpha: ease(p, 0.58, 0.68), tint: p < 0.7 ? 0xffd070 : undefined }),
  sounds: [[0, 'switch_on'], [0.14, 'switch_on'], [0.24, 'switch_on'], [0.34, 'switch_on'], [0.44, 'switch_on'], [0.58, 'run_puff']],
};

/** 물결: 푸른 물이 얕게 찼다가 빠지고, 빠진 자리에 서 있다 */
const tide: Appear = {
  ms: 2100, w: 196, h: 118, foot: [98, 74], seat: [0, -2],
  plot: (x, y, t, put) => {
    const full = ease(t, 0, 0.36) * (1 - ease(t, 0.52, 0.94));
    const dx = (x - 98) / 94, dy = (y - 74) / 42;
    const a = Math.atan2(dy, dx);
    const d = Math.hypot(dx, dy) / (full * (0.92 + Math.sin(a * 5 + t * 9) * 0.05 + Math.sin(a * 9 - t * 13) * 0.03) + 0.001);
    if (d < 1) {
      const foam = d > 0.93 || Math.abs(((d * 3.2 - t * 5) % 1) - 0.1) < 0.045;
      const ripple = Math.sin(x * 0.32 + y * 0.9 + t * 30) > 0.86;
      put(foam ? 0xe4ffff : ripple ? 0x8cf0ff : d < 0.5 ? 0x1f7fd2 : 0x3aa6e8, foam ? 0.9 : 0.68);
    } else if (t > 0.52 && Math.hypot(dx, dy) < 0.86 && lot(x * 13 + y * 101) > 0.93) put(0x9ae6ff, (1 - ease(t, 0.7, 1)) * 0.8);
    for (let i = 0; i < 9; i++) {
      const p = (t - 0.3 - lot(i) * 0.3) / 0.36;
      if (p <= 0 || p >= 1) continue;
      const fx = x - 98 - (lot(i + 4) - 0.5) * 60 - Math.sin(p * 6 + i) * 3, fy = y - 74 + p * 52 + lot(i + 8) * 8;
      const r = Math.hypot(fx * 1.5, fy) / (6 * (1 - p) + 1.5);
      if (r < 1) put(r < 0.5 ? 0xeaffff : 0x3fb4ff, (1 - p) * 0.95);
    }
  },
  who: (p) => ({ alpha: ease(p, 0.44, 0.7), tint: p < 0.76 ? 0x74dcff : undefined }),
  sounds: [[0, 'run_rise'], [0.52, 'run_sink']],
};

/** 우물: 물이 차오르며 둘레에 물그림자가 흔들린다. 물은 우물 위에, 사람은 그 곁에 앉아 있다 */
const well: Appear = {
  ms: 2100, w: 210, h: 170, foot: [96, 152], seat: [0, -4], onSpot: true, sits: true,
  plot: (x, y, t, put) => {
    const on = ease(t, 0.05, 0.4) * (1 - ease(t, 0.8, 1));
    // 벽에 어른거리는 물그물
    const wide = Math.hypot((x - 105) / 104, (y - 66) / 64);
    if (wide < 1) {
      const a = Math.sin(x * 0.16 + Math.sin(y * 0.11 + t * 9) * 2.2), b = Math.sin(y * 0.2 - x * 0.05 + Math.sin(x * 0.09 - t * 7) * 2.4);
      const net = Math.min(Math.abs(a), Math.abs(b));
      if (net < 0.2) put(net < 0.09 ? 0xe8fcff : 0x7cd6f4, on * (1 - wide) * 1.05);
    }
    // 솟았다 떨어지는 물방울과 물마루
    const ux = x - 96, uy = 122 - y;
    const rise = ease(t, 0.12, 0.46) * (1 - ease(t, 0.62, 0.86));
    const r = Math.hypot(ux / 17, uy / 8);
    if (r < 1) put(r > 0.8 ? 0xe4fbff : (x + y + Math.floor(t * 30)) % 7 < 2 ? 0xa6e8fa : 0x2f93d4, on * 0.95);
    const tall = rise * 44;
    if (uy > 0 && uy < tall && Math.abs(ux + Math.sin(uy * 0.2 - t * 30) * 1.4) < 3.5 - (uy / tall) * 1.6) put(ux < 0 ? 0xffffff : 0x7fd4f4, 0.96);
    for (let i = 0; i < 26; i++) {
      const p = (t * 2.4 + lot(i)) % 1;
      if (rise < 0.2 || t > 0.8) break;
      const d = Math.abs(ux - Math.round((lot(i + 60) - 0.5) * 62 * p)) + Math.abs(uy - Math.round(tall + 8 * p - p * p * (tall + 8)));
      if (d < 2) put(d ? 0x58b8e4 : 0xffffff, 0.95);
    }
  },
  who: (p) => ({ alpha: ease(p, 0.46, 0.68), tint: p < 0.72 ? 0x9fe4ff : undefined }),
  sounds: [[0, 'run_bubble'], [0.18, 'run_squirt'], [0.6, 'run_drip']],
};

/** 날개: 얼음 너머의 날개 그림자가 접히며 작아지고, 얼음이 맑아진다 */
const wing: Appear = {
  ms: 2200, w: 200, h: 150, foot: [100, 128], seat: [2, 0],
  plot: (x, y, t, put) => {
    const fold = ease(t, 0.2, 0.62), clear = ease(t, 0.52, 0.86);
    const dx = Math.abs(x - 100), up = 128 - y;
    // 얼음 벽: 각진 칸마다 다르게 맑아진다
    const pane = Math.max(Math.abs(x - 100) / 74, Math.abs(up - 56) / 62);
    if (pane < 1 - lot(Math.floor(y / 9)) * 0.08) {
      const cell = lot(Math.floor((x + y * 0.5) / 15) * 17 + Math.floor((y - x * 0.4) / 19) * 5);
      const left = ease(t, 0, 0.12) * clamp(1 - (clear * 1.7 - cell * 0.7));
      const crack = Math.abs((((x + y * 0.5) % 15) + 15) % 15) < 1 || Math.abs((((y - x * 0.4) % 19) + 19) % 19) < 1;
      if (left > 0) put(crack ? 0xffffff : cell > 0.6 ? 0xd2ecff : cell > 0.3 ? 0xa9d3f6 : 0x86bbeb, left * (crack ? 0.8 : 0.5));
    }
    // 날개: 어깨에서 위로 뻗은 뼈와 물결진 자락
    const span = 88 * (1 - fold * 0.86), lift = 1 - fold * 0.55;
    if (dx < span && t < 0.72) {
      const u = dx / span;
      const top = (44 + Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62) * 66) * lift - u * u * 26 * lift;
      const low = (30 + u * 24) * lift + Math.abs(Math.sin(u * Math.PI * 3.2)) * 17 * lift - (1 - u) * 14;
      if (up < top && up > low) {
        const bone = top - up < 3 || Math.abs(Math.sin(u * Math.PI * 3.2)) < 0.13;
        const h = (up - low) / (top - low + 1);
        put(bone ? 0xe8fff4 : h > 0.66 ? 0x4fe0a6 : h > 0.33 ? 0x4aa4e6 : 0xa074f0, (1 - ease(t, 0.58, 0.72)) * ease(t, 0.02, 0.16) * (bone ? 0.95 : 0.8));
      }
    }
    for (let i = 0; i < 24; i++) {
      const p = (t - 0.5 - lot(i) * 0.2) / 0.32;
      if (p <= 0 || p >= 1) continue;
      const d = Math.abs(x - 100 - Math.round((lot(i + 3) - 0.5) * 120 * (0.4 + p))) + Math.abs(up - 90 * lot(i + 6) + Math.round(p * 22));
      if (d < 2) put(d ? 0xa6e4ff : 0xffffff, 1 - p);
    }
  },
  who: (p) => ({ alpha: p < 0.5 ? 0 : 0.3 + 0.7 * ease(p, 0.5, 0.82), tint: p < 0.8 ? 0x9fd0ff : undefined }),
  sounds: [[0, 'run_breath'], [0.24, 'trip_wing'], [0.56, 'run_thaw']],
};

function arrival(plot: Plot, ms: number, voice: SfxKey, sits = false): Appear {
  return {
    ms, w: 112, h: 96, foot: [56, 78], seat: [0, 1], sits: sits || undefined,
    plot(x, y, t, put) {
      for (const s of [-1, 1]) {
        const u = x - 32 - s * step(ease(t, .06, .74) * 24);
        const v = y - 37 + step(24 * Math.sin(t * Math.PI));
        if (u >= 0 && u < 48 && v >= 0 && v < 40) plot(u, v, t, (c, a) => put(c, a * (1 - ease(t, .7, 1))));
      }
    },
    who: t => ({ dy: step(9 * (1 - ease(t, .2, .74))), alpha: ease(t, .18, .62) }),
    sounds: [[.2, voice]],
  };
}

export const APPEAR: Readonly<Record<SignKind, Appear>> = { beam: facet, bell: toll, window: carriage, ghost: tide, spring: well, breath: wing,
  v07: arrival(signs.v07, 1300, 'run_puff'),
  v08: arrival(signs.v08, 1600, 'run_drip'),
  v09: arrival(signs.v09, 1400, 'trip_ring'),
  v10: arrival(signs.v10, 1500, 'run_glint'),
  v11: arrival(signs.v11, 1700, 'trip_ring'),
  v12: arrival(signs.v12, 1200, 'run_puff'),
  v13: arrival(signs.v13, 1450, 'run_breath', true),
};

/** 수정 속의 얼굴: 옆모습, 반쯤 돌아선 모습, 이쪽을 보는 모습(장 셋). 만나기 전의 며칠 동안 비친다 */
export const FACE = { w: 34, h: 40, n: 3 };
export const facePlot: Plot = (x, y, t, put) => {
  const at = Math.round(t * 3), dx = x - 17;
  const glow = Math.hypot(dx / 17, (y - 20) / 20);
  if (glow < 1) put(0xc79cff, (1 - glow) * 0.75);
  // 두건: 옆모습은 앞(왼쪽)으로 튀어나오고, 돌아설수록 가운데로 온다
  const lean = [-4, -2, 0][at];
  const half = y < 8 ? 0 : y < 28 ? 4 + Math.min(7, (y - 8) * 0.75) : 11 + (y - 28) * 0.45;
  const mid = lean * clamp((26 - y) / 16);
  if (Math.abs(dx - mid) < half && y < 39) {
    const rim = half - Math.abs(dx - mid) < 1.5 || y < 10;
    put(rim ? 0xffffff : dx - mid < 0 ? 0xdcc2ff : 0xa67be2, 0.95);
    const hole = [[-7, 3.4], [-4, 5], [0, 6]][at];
    if (Math.hypot((dx - hole[0]) / hole[1], (y - 20) / 6.5) < 1) put(0x35176a, 1);
    if ((y === 19 || y === 20) && (at === 2 ? dx === -3 || dx === 3 : at === 1 && dx === -6)) put(0xffffff, 1);
  }
};
