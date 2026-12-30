import type { HillLook, LookPoint } from './hillLook';
import { FAIRGATE } from '../game/hills/fairgate';
import { hash2 } from './pixels';

/**
 * 놀이동산의 겉모습(2026-12-25): 크림빛 광장 돌, 붉은 벽돌 길, 청록과 크림 바둑판(놀이 기구 둘레), 깎은 잔디, 자갈. hillLook.ts에서는 타입만 가져온다.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값).
 *   1 광장 돌(크림빛 판석)   2 붉은 벽돌 길   3 바둑판(청록과 크림)   4 깎은 잔디   5 자갈   6 기차 선로
 * 구역의 바닥(2026-12-30): 7 바위산의 널   8 물가의 선착장 널   9 하늘 언덕의 푸른 타일   10 동화 마을의 비늘 타일
 *   11 밤의 골목의 어두운 돌   12 번개 마당의 남색 타일   13 꽃길
 * 값이 0인 칸(적지 않은 칸)은 꽃이 섞인 풀밭이다.
 */
export const FAIR = { plaza: 1, brick: 2, check: 3, lawn: 4, gravel: 5, track: 6, plank: 7, dock: 8, sky: 9, pink: 10, night: 11, bolt: 12, bloom: 13 } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const PAVE = [0xf0e2c4, 0xe8d9b8, 0xf5ead0, 0xe1d1ae];
const PAVE_GAP = 0xb8a47c;
const BRICK = [0xc0604a, 0xb65743, 0xc96a53, 0xad503d, 0xbb5c48];
const BRICK_GAP = 0x8a4333;
const TEAL = [0x4f9f9a, 0x489590, 0x57a8a2];
const CREAM = [0xf3e8cf, 0xece0c4, 0xf8efdb];
const CHECK_GAP = 0x3d7d79;
const LAWN = [0x8ec466, 0x85bb5e, 0x97cc6f, 0x7fb559];
const GRASS = [0x9cc56c, 0x93bd64, 0xa5cd76, 0x8ab65c];
const GRASS_DARK = 0x74a04c;
const BLOOM = [0xffffff, 0xffe27a, 0xf06a5a, 0xfff0b0];
const GRAVEL = [0xe2d6ba, 0xd8cbac, 0xebe0c8, 0xcdbf9e];

function meadow(p: LookPoint) {
  const { sx, sy, h } = p;
  if (p.foot < 0.2) return GRASS_DARK;
  if (h > 0.99) return pick(BLOOM, hash2(sy, sx));
  if (h < 0.05) return GRASS_DARK;
  return pick(GRASS, p.wide * 0.6 + p.fine * 0.3 + h * 0.1);
}

export function plaza(gx: number, gy: number, h: number) {
  if (frac(gx * 2) < 0.07 || frac(gy * 2) < 0.07) return PAVE_GAP;
  const c = pick(PAVE, hash2(Math.floor(gx * 2) + 11, Math.floor(gy * 2) + 5) * 0.999);
  return h > 0.965 ? shade(c, 0.92) : c;
}

function brick(gx: number, gy: number, h: number) {
  // 벽돌 한 장은 반 칸 × 1/4 칸, 줄마다 반 장 어긋난다
  const row = Math.floor(gy * 4);
  const u = gx * 2 + (row & 1) * 0.5;
  if (frac(u) < 0.08 || frac(gy * 4) < 0.14) return BRICK_GAP;
  const c = pick(BRICK, hash2(Math.floor(u) + 3, row + 17) * 0.999);
  return h > 0.95 ? shade(c, 0.9) : c;
}

const PLANK = [0xa8764a, 0x9c6b41, 0xb38154, 0x93633b];
const DOCK = [0xc9b594, 0xbda886, 0xd4c1a2, 0xb39d7b];
const SKY = [0xf2f7f8, 0x9fd0e6, 0x6fb0d4, 0xd6eaf3];
const PINK = [0xf4c1c4, 0xfae3d3, 0xe9a3ae, 0xfdf0e2];
const NIGHT = [0x55506a, 0x4b475d, 0x5f5a75, 0x464257, 0x545470];
const BOLT = [0x3f4a6e, 0x37415f, 0x49557c];
/** 구역 바닥의 가장자리 돌 */
const CURB: Partial<Record<number, number>> = { 1: 0xcbb68c, 7: 0x6e4726, 8: 0x8a7252, 9: 0xffffff, 10: 0xfff6ea, 11: 0x33303f, 12: 0xf0c04a };

/** 널: 폭 half칸, 길이 long칸, 줄마다 어긋난다 */
function boards(u: number, v: number, half: number, long: number, colors: readonly number[], gap: number, h: number) {
  const row = Math.floor(v / half);
  const along = u / long + hash2(row, 71);
  if (frac(v / half) < 0.1 || frac(along) < 0.03) return gap;
  const c = pick(colors, hash2(Math.floor(along) + 9, row + 31) * 0.999);
  const end = frac(along);
  if ((end < 0.09 || end > 0.94) && Math.abs(frac(v / half) - 0.55) < 0.12) return shade(gap, 0.85);
  return h > 0.9 ? shade(c, 0.93) : frac(v / half) > 0.86 ? shade(c, 0.94) : c;
}

function skyTile(gx: number, gy: number, h: number) {
  const u = frac(gx) - 0.5;
  const v = frac(gy) - 0.5;
  // 칸마다 바람개비: 네 날개가 번갈아 희고 푸르다
  if (Math.abs(u) > 0.475 || Math.abs(v) > 0.475) return 0xbfdbe6;
  const blade = (Math.floor(((Math.atan2(v, u) / Math.PI) * 4 + 8) % 8) + ((Math.floor(gx) + Math.floor(gy)) & 1)) & 1;
  if (u * u + v * v < 0.012) return 0xf2c85a;
  const c = blade ? ((Math.floor(gx / 3) + Math.floor(gy / 3)) & 1 ? SKY[1] : SKY[2]) : SKY[0];
  return h > 0.93 ? shade(c, 0.96) : c;
}

function scales(gx: number, gy: number, h: number) {
  // 물고기 비늘처럼 겹친 둥근 타일
  const row = Math.floor(gy * 2);
  for (const k of [1, 0]) {
    const y = gy * 2 - (row + k) + 1;
    const off = ((row + k) & 1) * 0.5;
    const x = frac(gx + off) - 0.5;
    const d = Math.sqrt(x * x * 4 + (y - 0.05) * (y - 0.05));
    if (y >= 0 && d < 1) {
      if (d > 0.9) return 0xd58c98;
      if (d > 0.74 && d < 0.8) return 0xfff6ec;
      const c = pick(PINK, hash2(Math.floor(gx + off) + 5, row + k + 23) * 0.999);
      return h > 0.94 ? shade(c, 0.96) : c;
    }
  }
  return pick(PINK, hash2(Math.floor(gx) + 5, row + 29) * 0.999);
}

/** 울퉁불퉁한 돌: 칸 안에서 흔들린 점에 가장 가까운 돌 */
function cobbles(gx: number, gy: number, h: number) {
  const x = gx * 1.8;
  const y = gy * 1.8;
  let best = 9;
  let next = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = Math.floor(x) + i;
    const cy = Math.floor(y) + j;
    const r = hash2(cx + 7, cy + 3);
    const d = (cx + 0.2 + 0.6 * r - x) ** 2 + (cy + 0.2 + 0.6 * hash2(cy + 41, cx + 11) - y) ** 2;
    if (d < best) { next = best; best = d; id = r; } else if (d < next) next = d;
  }
  const seam = Math.sqrt(next) - Math.sqrt(best);
  if (seam < 0.09) return h > 0.7 ? 0x4f6150 : 0x2f2c3a;
  const c = pick(NIGHT, id * 0.999);
  return seam < 0.17 ? shade(c, 0.86) : h > 0.92 ? shade(c, 1.12) : c;
}

function boltTile(gx: number, gy: number, h: number) {
  const u = frac(gx / 2);
  const v = frac(gy / 2);
  const corner = Math.min(u, 1 - u) + Math.min(v, 1 - v);
  if (corner < 0.13) return corner > 0.105 ? 0x2a3049 : 0xf5c64e;
  if (Math.min(u, 1 - u) < 0.022 || Math.min(v, 1 - v) < 0.022) return 0x2a3049;
  const mid = Math.abs(u - 0.5) + Math.abs(v - 0.5);
  if (Math.abs(mid - 0.3) < 0.02) return 0x7d8bb5;
  const c = pick(BOLT, hash2(Math.floor(gx / 2) + 13, Math.floor(gy / 2) + 7) * 0.999);
  return h > 0.9 ? shade(c, 1.07) : c;
}

function blooms(gx: number, gy: number, sx: number, sy: number, h: number) {
  // 디딤돌 사이로 핀 꽃
  const x = frac(gx) - 0.5 + 0.2 * (hash2(Math.floor(gx), Math.floor(gy)) - 0.5);
  const y = frac(gy) - 0.5;
  const d = x * x + y * y;
  if (d < 0.1) return d > 0.082 ? 0xb8a47c : h > 0.9 ? 0xe1d1ae : 0xf0e2c4;
  const f = hash2((sx >> 1) + 5, (sy >> 1) + 9);
  if (f > 0.72) return [0xf28ba0, 0xffd45e, 0xffffff, 0xc48ae0, 0xf4694f][Math.floor(hash2(sx >> 1, (sy >> 1) + 3) * 4.99)];
  return pick([0x6f9f4a, 0x7fb559, 0x639340], hash2(sx, sy));
}

/** 칸마다의 바닥 종류. 다른 바닥과 맞닿은 칸은 그 너머까지 섞어 톱니 대신 둥근 가장자리를 낸다. */
const kinds = new Uint8Array(10000);
for (const [x0, y0, x1, y1, v] of FAIRGATE.built ?? []) for (let y = y0; y <= y1; y++) kinds.fill(v >> 4, x0 + y * 100, x1 + 1 + y * 100);
const mixed = new Uint8Array(10000);
for (let y = 1; y < 99; y++) for (let x = 1; x < 99; x++) {
  const k = kinds[x + y * 100];
  if (k === FAIR.track || FAIRGATE.rows[y][x] !== '.' && FAIRGATE.rows[y][x] !== '1') continue;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const at = x + i + (y + j) * 100;
    if (kinds[at] !== k && kinds[at] !== FAIR.track) mixed[x + y * 100] = 1;
  }
}
/** [이긴 종류, 둘째 종류와의 차이, 둘째 종류] */
const won = { kind: 0, lead: 1, other: 0 };
function blend(gx: number, gy: number) {
  const i = Math.floor(gx - 0.5);
  const j = Math.floor(gy - 0.5);
  const u = gx - 0.5 - i;
  const v = gy - 0.5 - j;
  const weight = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
  const kind = [0, 1, 100, 101].map((d) => kinds[i + j * 100 + d]);
  for (let a = 1; a < 4; a++) for (let b = 0; b < a; b++) if (kind[a] === kind[b] && weight[b] >= 0) { weight[b] += weight[a]; weight[a] = -1; }
  let first = 0;
  for (let a = 1; a < 4; a++) if (weight[a] > weight[first]) first = a;
  let second = -1;
  for (let a = 0; a < 4; a++) if (a !== first && weight[a] >= 0 && (second < 0 || weight[a] > weight[second])) second = a;
  won.kind = kind[first];
  won.lead = second < 0 ? 1 : weight[first] - weight[second];
  won.other = second < 0 ? won.kind : kind[second];
}

/** 성과 중앙 광장을 감싸는 둥근 길의 가운데 선까지 잰 거리(칸): 양 끝이 반원인 긴 고리 */
export const RING = { x: 50, top: 39.5, bottom: 62.5, r: 15.8 } as const;
const ringAt = (gx: number, gy: number) => Math.hypot(gx - RING.x, Math.min(gy - RING.top, 0) + Math.max(gy - RING.bottom, 0));

// 나무 밑동과 화단 가장자리에만 눈이 남는다.
const snow = new Uint8Array(10000);
for (const t of [...FAIRGATE.trees, ...(FAIRGATE.props ?? [])]) {
  if (t.sprite === 'city/fr-bed') snow[t.x + 100 * t.y] = snow[t.x + 1 + 100 * t.y] = 2;
  else if (/tree-|willow/.test(t.sprite)) snow[t.x + 100 * t.y] = 1;
}

function rosette(x: number, y: number, radius: number, h: number) {
  const r = Math.sqrt(x * x + y * y) / radius;
  if (r > 1) return;
  const a = Math.atan2(y, x) * 4 / Math.PI;
  const spoke = Math.abs(frac(a + 0.5) - 0.5);
  const edge = Math.abs(r - 0.95) < 0.014 || Math.abs(r - 0.78) < 0.014 || Math.abs(r - 0.17) < 0.02;
  if (edge || frac(a * 4) < 0.045 && r > 0.78) return 0xa5763a;
  const c = r > 0.95 || r < 0.17 ? 0xe7b355 : r > 0.78 ? spoke < 0.25 ? 0x438e91 : 0x60b5ac
    : r < 0.77 - spoke * 0.96 ? frac(a) < 0.5 ? 0xe2bd77 : 0xf3d99c : 0xfff3d6;
  return h < 0.17 ? shade(c, 0.95) : c;
}

// 물과 땅이 같은 원을 그린다. 발판, 이동 판정은 원래 칸 그대로다.
function quay(r: number, gx: number, gy: number, h: number) {
  if (r < 12.94) return r > 12.83 + h * 0.06 ? 0xe5f5ec : h < 0.5 ? 0x95cecf : 0x99d1d1;
  if (r < 13.07) return 0x9c8a67;
  if (r < 13.37) return r > 13.3 ? 0xb89d71 : 0xffefc8;
  return plaza(gx, gy, h);
}

function ground(p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  if (p.out) {
    // 맵 밖: 길 끝에서 나가는 길은 붉은 벽돌, 그 밖은 풀밭. p.path = 길 반폭(3.6) - 길 가운데에서의 거리(칸)
    const d = 3.6 - p.path;
    if (d < 1.5) return brick(gx, gy, h);
    if (d < 1.62) return BRICK_GAP;
    return meadow(p);
  }
  const type = (p.built ?? 0) >> 4;
  const drift = snow[Math.floor(gx) + Math.floor(gy) * 100];
  if (drift) {
    const x = frac(gx) - 0.5;
    const y = frac(gy) - (drift === 1 ? 0.57 : 0.84);
    const d = x * x * (drift === 1 ? 1 : 0.24) + y * y * (drift === 1 ? 1.6 : 4)
      + hash2(sx >> 2, sy >> 1) * 0.08;
    if (d < 0.2) return d > 0.15 ? 0xcddfe7 : h < 0.3 ? 0xeaf2f4 : 0xfffdf5;
  }
  const x = gx - 50;
  const y = gy - 39.5;
  if (Math.abs(x) < 6 && gy >= 52) {
    const medallion = gy < 60 ? rosette(x, gy - 56, 3.1, h) : gy < 72 ? rosette(x, gy - 66, 5.4, h) : gy > 86 ? rosette(x, gy - 91, 3.4, h) : undefined;
    if (medallion !== undefined) return medallion;
  }
  const rr = x * x + y * y;
  if (gy < 53 && rr > 144 && rr < 13.65 * 13.65) return quay(Math.sqrt(rr), gx, gy, h);
  let kind = type;
  if (mixed[Math.floor(gx) + Math.floor(gy) * 100]) {
    blend(gx, gy);
    kind = won.kind;
    const ring = kind === FAIR.brick || kind === FAIR.plaza;
    if (won.lead < 0.16 && !(ring && (won.other === FAIR.brick || won.other === FAIR.plaza))) {
      const curb = CURB[Math.max(kind, won.other)];
      if (curb !== undefined) return h > 0.8 ? shade(curb, 0.92) : curb;
    }
  }
  if (kind === FAIR.brick || kind === FAIR.plaza) {
    const edge = Math.min(Math.abs(ringAt(gx, gy) - RING.r) - 1.6, gy >= 54 ? Math.abs(x) - 2.7 : 100);
    if (edge < 0) return brick(gx, gy, h);
    if (edge < 0.5) return edge < 0.09 || edge > 0.41 ? 0xbb904d : 0xfff1cc;
    return plaza(gx, gy, h);
  }
  if (type === FAIR.track) {
    const axis = (p.built ?? 0) & 3;
    const rail = (v: number) => Math.abs(Math.abs(frac(v) - 0.5) - 0.29);
    const edge = Math.min(axis & 1 ? rail(gx) : 1, axis & 2 ? rail(gy) : 1);
    if (edge < 0.065) return edge < 0.032 ? 0xe8d4a8 : 0x544541;
    return frac((axis & 1 ? gy : gx) * 2) < 0.55 ? 0x896048 : pick(GRAVEL, h);
  }
  switch (kind) {
    case FAIR.plank: return boards(gx, gy, 0.5, 3, PLANK, 0x5d3b20, h);
    case FAIR.dock: return boards(gy, gx, 1 / 3, 2.4, DOCK, 0x7d6748, h);
    case FAIR.sky: return skyTile(gx, gy, h);
    case FAIR.pink: return scales(gx, gy, h);
    case FAIR.night: return cobbles(gx, gy, h);
    case FAIR.bolt: return boltTile(gx, gy, h);
    case FAIR.bloom: return blooms(gx, gy, sx, sy, h);
  }
  if (type === FAIR.check) {
    if (frac(gx) < 0.05 || frac(gy) < 0.05) return CHECK_GAP;
    return pick((Math.floor(gx) + Math.floor(gy)) & 1 ? TEAL : CREAM, hash2(sx >> 1, sy >> 1) * 0.999);
  }
  if (type === FAIR.lawn) {
    if (h > 0.994) return pick(BLOOM, hash2(sy, sx));
    const band = frac((gx + gy) * 0.5) < 0.5 ? 1 : 0.955;
    return shade(pick(LAWN, hash2(sx >> 1, sy >> 1) * 0.999), band);
  }
  if (type === FAIR.gravel) return h > 0.93 ? shade(pick(GRAVEL, hash2(sy, sx)), 0.88) : pick(GRAVEL, hash2(sx >> 1, sy) * 0.999);
  return meadow(p);
}

export const fair: HillLook = {
  ground,
  straightRoads: true,
  street: { brick: false, kind: 'fair' },
  bank: [0xd9cfb8, 0xc9bea6, 0xb5aa92],
  bankAt(gx, gy, h) {
    const rr = (gx - 50) ** 2 + (gy - 39.5) ** 2;
    if (rr > 144 && rr < 196) return quay(Math.sqrt(rr), gx, gy, h);
  },
  archBridge: { deck: [0xf2dbad, 0xeed3a1, 0xffebc4], stone: [0xd79a3d, 0xb6772d, 0xe9b957], joint: 0x885524, cap: 0xffdf83 },
  water: { shallow: 0x9ad0cf, mid: 0x5aa3b8, deep: 0x4f98b2, foam: 0xeef8f5, foamWide: 0.06,
    bed(p) {
      const rr = (p.gx - 50) ** 2 + (p.gy - 39.5) ** 2;
      if (rr < 144 || rr > 196) return p.c;
      p.dry = true;
      return quay(Math.sqrt(rr), p.gx, p.gy, p.h);
    },
  },
  cliff: {
    tuft: [0x8ec466, 0x7fb559, 0x97cc6f],
    vine: [0x6f9f4a, 0x639340, 0x80ae58],
    dirt: [0xd6c8ab, 0xcabb9d, 0xdfd3b9, 0xbdae90],
    rock: [0xdfd3b9, 0xbdae90],
    masonry: true,
    crag: [0xc9bda3, 0xbdb096, 0xd3c8b0, 0xb0a389],
    joint: 0x857a62,
    built: { kind: 'ashlar', colors: [0xe6dcc4, 0xdacfb5, 0xeee6d2, 0xcfc3a8], joint: 0x9a8e74, cap: 0xf6f0e0 },
  },
  stairs: [0xe9e0cb, 0xddd3bc, 0xf1ead9],
  rim: [GRASS[0], GRASS[1]],
};
