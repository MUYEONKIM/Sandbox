import { builtCells, type HillMap } from '../game/hillMaps';
import type { CastleHall, Outland, OutlandSide } from '../game/outland';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { glossOf } from './castleLook';
import { HILL_LOOKS, type LookPoint } from './hillLook';
import { hueField } from './hueField';
import { hash2 } from './pixels';
import { spritePixels, type SpriteName } from './sprites';
import type { StillThing } from './stillSea';
import { mix, mul } from './terrainArt';
import { noise } from './workGround';

/**
 * 성 안 맵의 바깥(Outland.still.hall, 2026-12-28): 방의 벽, 벽에 붙은 창과 문과 가구, 잘린 앞벽의 턱, 그 아래로 내려다보이는 아래층의 어둠.
 * 벽은 보는 방향에서 뒤에 오는 변만 높이 서고 앞에 오는 변은 바닥 높이의 턱만 남는다. 벽에 붙는 것은 똑바로 본 그림(정면)을 벽의 세로줄마다 옮겨 찍으므로 기울기가 벽과 늘 같다.
 * 방향마다 한 번 굽는다. 창의 비와 바닥의 비침처럼 위에 얹을 것은 hallBits로 건네고 game/castleAir.ts가 놓는다.
 */
const DARK = 0x0c090b;
/** 방의 둘레는 칸의 끝에서 이만큼(칸) 더 나간다. 가구가 벽에서 튀어나올 자리다. */
const EDGE = 0.36;
/** 잘린 앞벽의 두께(칸)와 그 바깥 면이 내려가 어둠에 묻히는 높이(px) */
const THICK = 0.42;
const DROP = 58;
/** 앞쪽 문밖으로 보이는 바닥의 길이(칸) */
const REACH = 3;
/** 아래층 바닥까지(px) */
const BELOW = 190;
/** 그림의 이 색은 뚫린 자리다: 창이면 비 오는 밤, 문이면 그 너머의 복도 */
const isHole = (r: number, g: number, b: number) => g > 200 && r < 90 && b < 90;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dots = (X: number, Y: number) => BAYER[(X & 3) + (Y & 3) * 4];

const WOOD = [0x0f0a09, 0x1a1210, 0x261a16, 0x32231c, 0x402d24, 0x51392c, 0x674a38, 0x836146, 0xa27c59];
const WINE = [0x14080a, 0x1f0c10, 0x2c1116, 0x3a161c, 0x491c22, 0x5a262a, 0x6e3634, 0x875045, 0xa36f5a];
const GREEN = [0x0c100f, 0x141c19, 0x1e2a25, 0x293831, 0x36483f, 0x455a4e, 0x576e60, 0x6f8675, 0x8a9f8c];
const GOLD = [0x1d130b, 0x35230f, 0x553a19, 0x755225, 0x967038, 0xb68f4d, 0xd2ae69, 0xe8cd8d, 0xf6e6b6];
const STONE = [0x150e0b, 0x241812, 0x35251b, 0x473326, 0x5a4231, 0x6f533e, 0x86674d, 0xa08062, 0xbb9b7a];
/** 지하실의 잿빛 돌 */
const VAULT = [0x121011, 0x1d1a1b, 0x2b2728, 0x3a3535, 0x4a4442, 0x5b5450, 0x6f665f, 0x877c72, 0xa1958a];
const MARBLE = [0x0f1016, 0x191b23, 0x252832, 0x333743, 0x434856, 0x545a69, 0x676d7c, 0x7c818e, 0x979ba4];
const WARM = 0xffcf8a;

const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const unpack = (v: number) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mod = (v: number, n: number) => ((v % n) + n) % n;

const arts = new Map<string, ImageData>();
const artOf = (name: SpriteName) => {
  const kept = arts.get(name) ?? spritePixels(name);
  arts.set(name, kept);
  return kept;
};

/** 그림에서 채워진 점이 폭의 일곱 할을 넘는 첫 줄 */
function bodyTop({ data, width, height }: ImageData) {
  for (let j = 0; j < height; j++) {
    let full = 0;
    for (let i = 0; i < width; i++) if (data[(i + j * width) * 4 + 3] >= 128) full++;
    if (full > width * 0.7) return j;
  }
  return height;
}

/** 벽 하나: 방의 side 쪽 변. at은 금, from~to는 그 변을 따라 잰 칸 */
interface Side {
  side: OutlandSide;
  at: number;
  from: number;
  to: number;
  dx: number;
  dy: number;
}

/** 방(칸 사각형)들의 합집합에서 바깥 변만 남긴다. */
function sidesOf({ rooms }: CastleHall): Side[] {
  const boxes = rooms.map(([x0, y0, x1, y1]) => [x0 - EDGE, y0 - EDGE, x1 + EDGE, y1 + EDGE] as const);
  const out: Side[] = [];
  boxes.forEach(([x0, y0, x1, y1], n) => {
    const add = (side: OutlandSide, at: number, a: number, b: number, dx: number, dy: number) => {
      let runs = [[a, b]];
      boxes.forEach((o, k) => {
        if (k === n) return;
        const [lo, hi, u0, u1] = dx ? [o[0], o[2], o[1], o[3]] : [o[1], o[3], o[0], o[2]];
        if (at <= lo - 0.01 || at >= hi + 0.01) return;
        // 같은 금에서 나란히 만나는 변은 먼저 적은 방의 것만 남긴다.
        if ((Math.abs(at - lo) < 0.01 || Math.abs(at - hi) < 0.01) && k > n) return;
        runs = runs.flatMap(([p, q]) => [[p, Math.min(q, u0)], [Math.max(p, u1), q]].filter(([s, e]) => e - s > 0.05));
      });
      for (const [p, q] of runs) out.push({ side, at, from: p, to: q, dx, dy });
    };
    add('north', y0, x0, x1, 0, 1);
    add('south', y1, x0, x1, 0, -1);
    add('west', x0, y0, y1, 1, 0);
    add('east', x1, y0, y1, -1, 0);
  });
  return out;
}

/** 방 밖으로 나간 거리(칸). 안이면 0보다 작다. 모난 방은 귀퉁이도 모나게 잰다. */
export function hallGap({ rooms, round }: CastleHall, x: number, y: number) {
  if (round) return Math.hypot(x - round[0], y - round[1]) - round[2] - EDGE;
  let best = 99;
  for (const [x0, y0, x1, y1] of rooms) best = Math.min(best, Math.max(x0 - EDGE - x, x - x1 - EDGE, y0 - EDGE - y, y - y1 - EDGE));
  return best;
}

/** 위에 얹을 것: 창유리 자리들(비가 흐름), 바닥의 비침 한 장, 불꽃 자리. 자리는 월드 px */
export interface HallBits {
  panes: { x: number; y: number; w: number; h: number; mask: Uint8Array }[];
  mirror: { canvas: HTMLCanvasElement; x: number; y: number } | null;
  fires: { x: number; y: number; w: number; h: number }[];
}
const bits = new WeakMap<HillMap, (HallBits | undefined)[]>();
export const hallBits = (data: HillMap, r: number) => bits.get(data)?.[r];
/** 떠난 맵의 조각을 버린다. */
export const dropHall = (data: HillMap) => void bits.delete(data);

/** 비 오는 밤: 위는 짙고 아래로 갈수록 옅은 청회색. 먼 탑의 그림자와 굳은 빗줄기가 있다. */
function rainyNight(along: number, z: number, low: number, high: number) {
  const t = (z - low) / Math.max(1, high - low);
  let c = mix(0x4a6285, 0x1b2a45, smooth(0, 0.9, t + (noise(along / 14 + 9, z / 9 + 9, 41) - 0.5) * 0.3));
  const ridge = 0.16 + noise(along / 9 + 40, 3, 42) * 0.14 + (hash2(Math.floor(along / 7) + 90, 5) > 0.72 ? 0.16 : 0);
  if (t < ridge) c = mix(0x1a222b, 0x2c3844, t / ridge);
  if (hash2(along + 7, (z + along * 3) >> 3) > 0.86) c = mix(c, 0xb9c8d4, 0.34);
  return c;
}

/** 벽의 바탕 한 점: 색 한 벌과 그 안의 단(0~8) */
let tone = 0;
function cover(kind: CastleHall['cover'], along: number, z: number, seed: number, high: number): readonly number[] {
  if (kind === 'stone' || kind === 'cellar') {
    const row = Math.floor(z / 10);
    const at = along / 19 + (row & 1 ? 0.5 : 0) + hash2(row, seed) * 0.2;
    const u = mod(at, 1) * 19;
    const v = z - row * 10;
    const block = hash2(Math.floor(at) + 31, row + seed);
    tone = u < 1 || v < 1 ? 2 : 3.6 + block * 1.5 + (v > 8 ? 0.7 : 0) - (v < 2 ? 0.5 : 0) + (noise(along / 6 + 40, z / 5 + 40, 7) - 0.5);
    return kind === 'cellar' ? VAULT : STONE;
  }
  const marble = kind === 'marble';
  const wood = marble ? MARBLE : WOOD;
  // 허리까지의 징두리판: 네모난 틀이 되풀이된다.
  if (z < 4) return (tone = z < 1 ? 1 : z === 3 ? 5.6 : 3.6), wood;
  if (z < 38) {
    const u = mod(along, 26);
    const edge = Math.min(u - 3, 25 - u, z - 7, 34 - z);
    const grain = marble ? noise(along / 9 + 40, z / 5 + 40, 11) * 0.9 - 0.4 : hash2(along, z >> 3) > 0.84 ? -0.5 : 0;
    if (edge < 0) tone = 4.4 + grain;
    else if (edge < 1) tone = u < 13 === z < 20 ? 2.4 : u < 13 || z > 20 ? 2.2 : 5.8;
    else if (edge < 3) tone = 3.4 + grain;
    else if (edge < 4) tone = z > 20 || u < 13 ? 5.6 : 2.8;
    else tone = 4 + grain;
    if (marble) tone += 0.3;
    return wood;
  }
  if (z < 42) return (tone = z === 38 ? 1.6 : z === 41 ? 5.8 : 4.6), GOLD;
  if (kind === 'oak' || marble) {
    // 높은 판벽: 길쭉한 틀과 그 사이의 붙임기둥
    const u = mod(along, 52);
    if (u < 9) {
      tone = [2.2, 4.4, 5.6, 5, 4.2, 5.4, 4.4, 3.4, 2][Math.floor(u)] + (marble ? 0.8 : 0);
      return wood;
    }
    // 틀은 벽이 어둠에 묻히기 전에 가로대로 끝난다.
    const top = Math.floor(high * 0.64);
    if (z >= top + 4) return (tone = z < top + 6 ? 5.2 : z < top + 8 ? 2 : 3.4), wood;
    const edge = Math.min(u - 13, 48 - u, z - 47, top - z);
    const grain = marble ? noise((along + z) / 16 + 40, z / 30 + 40, 11) * 1.6 - 0.8 : hash2(along, z >> 4) > 0.8 ? -0.5 : 0;
    // 틀 안쪽에 가는 금줄
    if (Math.floor(edge) === 4) return (tone = 3.6), GOLD;
    tone = edge < 0 ? 4 : edge < 1 ? (u < 30 ? 2.2 : 5.4) : edge < 2 ? 5 : 3.3 + grain;
    if (marble) tone += 0.4;
    return wood;
  }
  // 무늬가 든 벽지: 잎 모양이 엇갈려 되풀이된다.
  const row = Math.floor(z / 22);
  const a = Math.abs(mod(along + (row & 1 ? 9 : 0), 18) - 8.5);
  const b = Math.abs(mod(z, 22) - 10.5);
  const leaf = a / 6.4 + (b / 9.4) ** 1.6;
  tone = leaf < 0.24 ? 5.1 : leaf < 0.5 ? 3.7 : leaf < 0.78 ? 4.6 : 3.7;
  if (mod(along, 18) === 0 && row & 1) tone -= 0.2;
  return kind === 'green' ? GREEN : WINE;
}

/** 보는 방향에서 뒤에 선 벽: 화면 세로줄마다의 자리 */
interface Wall {
  x0: number;
  count: number;
  /** 세로줄마다: 벽을 따라 잰 px(늘 화면의 오른쪽으로 커진다), 밑의 화면 y, 월드 자리 */
  along: Float32Array;
  foot: Float32Array;
  wx: Float32Array;
  wy: Float32Array;
  high: Float32Array;
  nx: (i: number) => { x: number; y: number };
  /** 벽을 따라 잰 자리(칸, 둥근 방은 도)를 along으로 */
  toAlong: (t: number) => number;
  holds: (side: OutlandSide | 'round', t: number) => boolean;
  /** 왼쪽과 오른쪽 끝이 트였는지(다른 뒷벽과 만나지 않음) */
  open: [boolean, boolean];
  shade: number;
  seed: number;
}

export function* paintHallSteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, things: readonly StillThing[], fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const hall = out.still!.hall!;
  const back = (4 - r) % 4;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const put = (X: number, Y: number, c: number) => {
    if (X >= 0 && Y >= 0 && X < W && Y < H) dst[X + Y * W] = pack(c);
  };
  const screen = (x: number, y: number) => {
    const v = turnPoint(x, y, r, size);
    return { x: ORIGIN_X + (v.x - v.y) * 16 - left, y: ORIGIN_Y + (v.x + v.y) * 8 - top };
  };
  const world = (X: number, Y: number) => {
    const u = (X + left + 0.5 - ORIGIN_X) / 16;
    const v = (Y + top + 0.5 - ORIGIN_Y) / 8;
    return turnPoint((u + v) / 2, (v - u) / 2, back, size);
  };
  const hues = hueField(data, size);
  const hue = [0, 0, 0];
  const cells = builtCells(data, size) ?? new Uint8Array(size * size);
  const look = HILL_LOOKS[data.look!];
  const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 1, foot: 1, path: -1, wide: 0, fine: 0, stone: false, grass: false, dirt: false, hue };
  /** 방 둘레의 바닥은 가장 가까운 칸의 바닥을 잇는다. */
  const kindAt = (x: number, y: number) => {
    let i = Math.floor(x);
    let j = Math.floor(y);
    for (let k = 0; k < 3 && (i < 0 || j < 0 || i >= size || j >= size || hill.isOutside(i, j)); k++) {
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].find(([a, b]) => i + a >= 0 && j + b >= 0 && i + a < size && j + b < size && !hill.isOutside(i + a, j + b) && Math.abs(i + a + 0.5 - x) < 1.6 && Math.abs(j + b + 0.5 - y) < 1.6);
      if (!near) break;
      i += near[0];
      j += near[1];
    }
    return cells[Math.max(0, Math.min(size - 1, i)) + Math.max(0, Math.min(size - 1, j)) * size];
  };
  const floor = (X: number, Y: number, x: number, y: number, kind: number) => {
    point.gx = x;
    point.gy = y;
    point.sx = X + left;
    point.sy = Y + top;
    point.built = kind;
    point.court = data.plazas?.find((p) => Math.hypot(x - p.x, y - p.y) < p.r) ?? null;
    point.glow = hues.read(x, y, hue);
    return look.ground(point);
  };

  // 아래층: 큰 바둑판 바닥이 어둠 속에 아주 옅게 보이고 드문드문 촛불이 고여 있다.
  const seed = out.seed ?? 0;
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const p = world(X, Y - BELOW);
      const a = Math.floor(p.x / 2.4);
      const b = Math.floor(p.y / 2.4);
      let k = (a + b) % 2 === 0 ? 0.16 : 0.44;
      if (mod(p.x + seed * 3, 14) < 2.6) k = 0.3;
      const n = noise(p.x / 7 + 60, p.y / 7 + 60, 21 + seed);
      k *= smooth(0.34, 0.74, n);
      const cx = Math.floor(p.x / 9);
      const cy = Math.floor(p.y / 9);
      const lx = (cx + 0.3 + hash2(cx + 50, cy + seed) * 0.4) * 9;
      const ly = (cy + 0.3 + hash2(cx + 9, cy + 70 + seed) * 0.4) * 9;
      const warm = hash2(cx + 31, cy + 17 + seed) > 0.62 ? Math.exp(-((Math.hypot(p.x - lx, p.y - ly) / 2.5) ** 2)) : 0;
      const step = Math.floor((k + warm * 0.13) * 7 + dots(X, Y) * 0.7) / 7;
      dst[X + Y * W] = pack(mix(DARK, mix(0x35292a, 0x6b4c34, warm), step));
    }
    if ((Y & 31) === 31) yield;
  }

  // 방의 바닥 둘레와 잘린 앞벽의 윗면
  const corners = hall.round
    ? [0, 1, 2, 3].map((q) => screen(hall.round![0] + [-1, 1, 1, -1][q] * (hall.round![2] + 2), hall.round![1] + [-1, -1, 1, 1][q] * (hall.round![2] + 2)))
    : hall.rooms.flatMap(([x0, y0, x1, y1]) => [screen(x0 - 2, y0 - 2), screen(x1 + 2, y0 - 2), screen(x0 - 2, y1 + 2), screen(x1 + 2, y1 + 2)]);
  const X0 = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.x))));
  const X1 = Math.min(W, Math.ceil(Math.max(...corners.map((p) => p.x))));
  const Y0 = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.y))));
  const Y1 = Math.min(H, Math.ceil(Math.max(...corners.map((p) => p.y))));
  const sides = sidesOf(hall);
  /** 문: 벽 밖으로 이어지는 복도의 가운데와 나가는 쪽 */
  const doors = hall.marks.filter(([, name]) => name.includes('-door')).map(([side, name, t]) => {
    const bare = name.includes('stone');
    if (side === 'round') {
      const a = (t / 180) * Math.PI;
      const [cx, cy, rad] = hall.round!;
      return { x: cx + Math.cos(a) * (rad + EDGE), y: cy + Math.sin(a) * (rad + EDGE), dx: Math.cos(a), dy: Math.sin(a), bare };
    }
    const w = sides.find((s) => s.side === side && s.from <= t && s.to >= t)!;
    return w.dx ? { x: w.at, y: t, dx: -w.dx, dy: 0, bare } : { x: t, y: w.at, dx: 0, dy: -w.dy, bare };
  });
  /** 문 너머 복도의 바닥: 가운데 융단, 양옆 마루. 돌문 너머는 방의 바닥이 그대로 이어진다. 복도 밖이면 null */
  const corridor = (X: number, Y: number, x: number, y: number, door: (typeof doors)[number]) => {
    const off = (x - door.x) * -door.dy + (y - door.y) * door.dx;
    if (Math.abs(off) > 1.42) return null;
    const from = door.bare ? kindAt(door.x - door.dx, door.y - door.dy) : 128;
    if (from < 128) return floor(X, Y, x, y, from);
    const edge = 1 - Math.abs(off);
    // 융단은 방 안의 융단과 같은 칸에 놓인다.
    const kind = edge > 0 ? 128 | (edge < 1 && Math.abs(off) < 1 ? (Math.abs(door.dx) > 0.5 ? (y < door.y ? 1 : 4) : x < door.x ? 8 : 2) : 0) : 0;
    return floor(X, Y, x, y, kind);
  };
  const inside = new Int16Array(W * H).fill(-1);
  const low = new Int32Array(W).fill(-1);
  /** 문밖으로 이어지는 바닥이 놓인 점 */
  const porch = new Uint8Array(W * H);
  for (let Y = Y0; Y < Y1; Y++) {
    for (let X = X0; X < X1; X++) {
      const p = world(X, Y);
      const gap = hallGap(hall, p.x, p.y);
      if (gap <= 0) {
        const kind = kindAt(p.x, p.y);
        inside[X + Y * W] = kind;
        dst[X + Y * W] = pack(floor(X, Y, p.x, p.y, kind));
        low[X] = Y;
        continue;
      }
      const door = doors.find((d) => Math.abs((p.x - d.x) * -d.dy + (p.y - d.y) * d.dx) < 1.42 && (p.x - d.x) * d.dx + (p.y - d.y) * d.dy > -0.1);
      if (door && gap < REACH) {
        // 앞쪽 문: 턱이 끊기고 바닥이 문밖으로 이어지다 어둠에 묻힌다.
        const c = corridor(X, Y, p.x, p.y, door);
        porch[X + Y * W] = 1;
        if (c !== null && smooth(0.6, REACH, gap) <= dots(X, Y)) dst[X + Y * W] = pack(mul(c, 1 - (gap / REACH) * 0.55));
        continue;
      }
      if (gap <= THICK) {
        // 벽을 자른 자리: 안쪽 금줄, 어두운 속
        dst[X + Y * W] = pack(gap < 0.09 ? GOLD[4] : gap < 0.16 ? WOOD[1] : gap > THICK - 0.07 ? WOOD[6] : WOOD[3 + (hash2((X + left) >> 2, Y) > 0.85 ? 1 : 0)]);
        low[X] = Y;
      }
    }
    if ((Y & 15) === 15) yield;
  }
  // 잘린 벽의 바깥 면: 몰딩 아래로 돌벽이 내려가며 점점이 어둠에 묻힌다.
  for (let X = X0; X < X1; X++) {
    if (low[X] < 0) continue;
    const p = world(X, low[X]);
    const q = world(X + 1, low[X]);
    const o = world(X - 1, low[X]);
    const right = hallGap(hall, q.x, q.y) > hallGap(hall, o.x, o.y);
    const v = turnPoint(p.x, p.y, r, size);
    const along = Math.floor((right ? v.y : v.x) * 16);
    for (let k = 1; k <= DROP && low[X] + k < H; k++) {
      const Y = low[X] + k;
      if (porch[X + Y * W] || smooth(12, DROP, k) > dots(X, Y)) continue;
      const row = Math.floor((k - 9) / 9);
      const joint = k > 9 && ((k - 9) % 9 === 0 || mod(along + (row & 1 ? 8 : 0), 17) === 0);
      const c = k < 9 ? WOOD[[0, 5, 6, 4, 2, 3, 4, 2, 0][k]] : joint ? STONE[0] : STONE[hash2(Math.floor((along + (row & 1 ? 8 : 0)) / 17), row + 4) > 0.6 ? 2 : 1];
      dst[X + Y * W] = pack(mul(c, right ? 0.8 : 1));
    }
  }
  yield;

  // 뒤에 선 벽들
  const walls: Wall[] = [];
  const blank = (x0: number, count: number) => ({ x0, count, along: new Float32Array(count), foot: new Float32Array(count), wx: new Float32Array(count), wy: new Float32Array(count), high: new Float32Array(count) });
  if (hall.round) {
    const [cx, cy, rad] = hall.round;
    const R = rad + EDGE;
    const mid = screen(cx, cy);
    const reach = Math.SQRT2 * R * 16;
    const x0 = Math.ceil(mid.x - reach);
    const w = blank(x0, Math.floor(mid.x + reach) - x0);
    for (let i = 0; i < w.count; i++) {
      const du = (x0 + i + 0.5 - mid.x) / 16;
      const s = -Math.sqrt(Math.max(0, 2 * R * R - du * du));
      // 보기에서 잰 각: 왼쪽 끝 135°에서 뒤를 돌아 오른쪽 끝 315°까지 커진다.
      const a = mod(Math.atan2((s - du) / 2, (s + du) / 2), Math.PI * 2);
      const d = turnPoint(Math.cos(a), Math.sin(a), back, 0);
      w.along[i] = a * R * 16;
      w.foot[i] = mid.y + s * 8;
      w.wx[i] = cx + d.x * R;
      w.wy[i] = cy + d.y * R;
    }
    const viewed = (t: number) => mod((t / 180) * Math.PI + (r * Math.PI) / 2, Math.PI * 2);
    walls.push({ ...w, nx: (i) => ({ x: (cx - w.wx[i]) / R, y: (cy - w.wy[i]) / R }), toAlong: (t) => viewed(t) * R * 16, holds: (side, t) => side === 'round' && viewed(t) > 2.5 && viewed(t) < 5.35, open: [true, true], shade: 1, seed: 3 });
  }
  if (!hall.round)
    for (const s of sides) {
      const face = turnPoint(s.dx, s.dy, r, 0);
      if (face.x + face.y <= 0) continue;
      const a = s.dx ? screen(s.at, s.from) : screen(s.from, s.at);
      const b = s.dx ? screen(s.at, s.to) : screen(s.to, s.at);
      const sign = b.x > a.x ? 1 : -1;
      const x0 = Math.round(Math.min(a.x, b.x));
      const w = blank(x0, Math.round(Math.max(a.x, b.x)) - x0);
      for (let i = 0; i < w.count; i++) {
        const t = s.from + ((x0 + i + 0.5 - a.x) / (b.x - a.x)) * (s.to - s.from);
        w.along[i] = t * 16 * sign;
        w.wx[i] = s.dx ? s.at : t;
        w.wy[i] = s.dx ? t : s.at;
        w.foot[i] = screen(w.wx[i], w.wy[i]).y;
      }
      const meets = (x: number, y: number) => sides.some((o) => {
        if (o === s) return false;
        const f = turnPoint(o.dx, o.dy, r, 0);
        const ends = o.dx ? [[o.at, o.from], [o.at, o.to]] : [[o.from, o.at], [o.to, o.at]];
        return f.x + f.y > 0 && ends.some(([p, q]) => Math.hypot(p - x, q - y) < 0.1);
      });
      const [p, q] = (s.dx ? [[s.at, s.from], [s.at, s.to]] : [[s.from, s.at], [s.to, s.at]]).map(([x, y]) => !meets(x, y));
      walls.push({ ...w, nx: () => ({ x: s.dx, y: s.dy }), toAlong: (t) => t * 16 * sign, holds: (side, t) => side === s.side && t > s.from && t < s.to, open: sign > 0 ? [p, q] : [q, p], shade: face.x ? 0.9 : 1, seed: s.dx ? 5 : 1 });
    }
  for (const w of walls) {
    // 벽 너머에 방의 다른 바닥이 있으면 그 바닥을 가리지 않는 높이까지만 선다.
    for (let i = 0; i < w.count; i++) {
      w.high[i] = hall.high;
      for (let h = 10; h < hall.high; h += 6) {
        const p = world(w.x0 + i, Math.round(w.foot[i]) - h);
        if (hallGap(hall, p.x, p.y) < -0.1) {
          w.high[i] = h < 40 ? 4 : h - 8;
          break;
        }
      }
    }
  }
  walls.sort((a, b) => Math.min(...a.foot) - Math.min(...b.foot));

  // 벽에 붙은 것
  const marks = hall.marks.flatMap(([side, name, t, z = 0, deep = 1]) => walls.filter((w) => w.holds(side, t)).map((wall) => ({ wall, name, art: artOf(name), mid: Math.round(wall.toAlong(t)), z, deep, lamp: name.includes('sconce') || name.includes('hearth') || name.includes('fireplace') })));
  const made: HallBits = { panes: [], mirror: null, fires: [] };
  const roof = (z: number, X: number, Y: number, along: number) => !hall.beam && smooth(0.6, 0.99, z / hall.high + (noise(along / 30 + 9, z / 20 + 9, 73) - 0.5) * 0.12) > dots(X, Y);
  for (const w of walls) {
    const near = marks.filter((m) => m.wall === w && m.lamp);
    for (let i = 0; i < w.count; i++) {
      const X = w.x0 + i;
      if (X < 0 || X >= W) continue;
      const foot = Math.round(w.foot[i]);
      const n = w.nx(i);
      const glow = hues.read(w.wx[i] + n.x * 1.1, w.wy[i] + n.y * 1.1, hue);
      const cool = glow > 0 && hue[2] > hue[0];
      const along = Math.floor(w.along[i]);
      const end = Math.min(w.open[0] ? i : 999, w.open[1] ? w.count - 1 - i : 999);
      const nook = Math.min(w.open[0] ? 999 : i, w.open[1] ? 999 : w.count - 1 - i);
      for (let z = 0; z < w.high[i]; z++) {
        const Y = foot - z;
        if (Y < 0 || Y >= H) continue;
        if (roof(z, X, Y, along)) continue;
        let ramp = cover(hall.cover, along, z, w.seed, hall.high);
        let v = tone;
        if (end < 12) {
          // 트인 끝은 굵은 붙임기둥으로 마무리한다.
          v = [1, 4, 6, 6.4, 5.6, 4.6, 4.4, 5.2, 4.6, 3.6, 2.4, 1.2][end];
          ramp = hall.cover === 'cellar' ? VAULT : hall.cover === 'stone' ? STONE : hall.cover === 'marble' ? MARBLE : WOOD;
          if (z < 9) v = z === 8 ? 6 : 3.4;
          if (ramp !== STONE && ramp !== VAULT && (z === 40 || z === 9)) ramp = GOLD;
        }
        if (hall.beam && z > hall.high - 14) {
          ramp = WOOD;
          v = z > hall.high - 3 ? 5.8 : z < hall.high - 12 ? 1.2 : 3.6 + (hash2(along >> 2, z) > 0.75 ? 0.6 : 0);
        }
        let light = glow * Math.exp(-((z / 74) ** 2)) * (cool ? 1.1 : 2.3);
        for (const m of near) light += 2.6 * Math.exp(-(((along - m.mid) / 34) ** 2) - ((z - m.z - m.art.height * 0.7) / 40) ** 2);
        if (nook < 12) v -= (12 - nook) * 0.11;
        const index = Math.max(0, Math.min(8, Math.floor(v * w.shade + Math.min(2.6, light) + (dots(X, Y) - 0.5) * 0.5 + 0.35)));
        dst[X + Y * W] = pack(light > 0.5 && !cool ? mix(ramp[index], WARM, Math.min(0.16, light * 0.05)) : ramp[index]);
      }
    }
    yield;
    for (const m of marks) {
      if (m.wall !== w) continue;
      const { art, mid, z: up, deep } = m;
      const door = m.name.includes('-door');
      const first = w.along.findIndex((a) => a >= mid - art.width / 2);
      const centre = w.along.findIndex((a) => a >= mid);
      if (centre < 0) continue;
      const n = w.nx(centre);
      const face = turnPoint(n.x, n.y, r, 0);
      const glow = hues.read(w.wx[centre] + n.x * 1.1, w.wy[centre] + n.y * 1.1, hue);
      const bright = Math.min(1.25, 0.9 + (hue[0] >= hue[2] ? glow : glow * 0.3) * 0.5) * (w.shade < 1 ? 0.94 : 1);
      const passage = door ? doors[hall.marks.filter(([, name]) => name.includes('-door')).findIndex(([side, name, t]) => name === m.name && w.holds(side, t) && Math.round(w.toAlong(t)) === mid)] : null;
      const pane = { x0: 1e9, x1: -1, y0: 1e9, y1: -1, at: [] as number[] };
      // 두께: 벽에서 앞면까지 한 줄씩 밀어 찍으면 옆면과 윗면이 남는다. 끝에 앞면을 찍는다.
      // 위에 얹힌 단지나 초, 꼭대기 장식에는 두께를 주지 않는다: 폭의 일곱 할을 넘는 첫 줄부터 몸통이다.
      const steps = Math.max(1, deep);
      const body = bodyTop(art);
      for (let k = 0; k <= steps; k++) {
        const sx = Math.round((k * (face.x - face.y)) / Math.max(0.7, Math.abs(face.x - face.y)));
        const sy = Math.round((k * (face.x + face.y)) / Math.max(1, Math.abs(face.x - face.y)) / 2);
        for (let i = Math.max(0, first); i < w.count; i++) {
          const col = Math.floor(w.along[i] - mid + art.width / 2);
          if (col < 0) continue;
          if (col >= art.width) break;
          const foot = Math.round(w.foot[i]);
          const X = w.x0 + i + sx;
          for (let j = 0; j < art.height; j++) {
            const at = (col + j * art.width) * 4;
            if (art.data[at + 3] < 128) continue;
            const z = up + art.height - 1 - j;
            const Y = foot - z + sy;
            if (X < 0 || Y < 0 || X >= W || Y >= H || z > w.high[i] || roof(z, X, Y, Math.floor(w.along[i]))) continue;
            const [cr, cg, cb] = [art.data[at], art.data[at + 1], art.data[at + 2]];
            const hole = isHole(cr, cg, cb);
            if (k < steps) {
              if (!hole && j >= body) put(X, Y, WOOD[k === 0 ? 0 : 2]);
              continue;
            }
            if (!hole) {
              put(X, Y, mul((cr << 16) | (cg << 8) | cb, Math.round(bright * 12) / 12));
              continue;
            }
            if (passage) {
              const p = world(X, Y);
              const c = corridor(X, Y, p.x, p.y, passage);
              const far = (p.x - passage.x) * passage.dx + (p.y - passage.y) * passage.dy;
              // 복도의 옆벽은 허리띠와 널의 금이 있고, 안쪽 어딘가의 촛불이 옅게 번진다.
              const lamp = Math.exp(-(((col - art.width * 0.62) / 13) ** 2) - ((z - up - art.height * 0.52) / 17) ** 2);
              const side = passage.bare ? STONE[z % 9 === 0 ? 0 : 1] : WOOD[z === 30 ? 4 : z < 30 && col % 9 === 0 ? 1 : z % 24 === 0 ? 1 : 2];
              put(X, Y, c === null ? mix(side, 0x9a7448, Math.floor(lamp * 5 + dots(X, Y) * 0.8) / 11) : mix(c, DARK, Math.min(0.8, 0.12 + far * 0.1)));
              continue;
            }
            put(X, Y, rainyNight(Math.floor(w.along[i]), z, up, up + art.height));
            pane.at.push(X, Y);
            pane.x0 = Math.min(pane.x0, X);
            pane.x1 = Math.max(pane.x1, X);
            pane.y0 = Math.min(pane.y0, Y);
            pane.y1 = Math.max(pane.y1, Y);
          }
        }
      }
      if (pane.x1 >= 0) {
        const pw = pane.x1 - pane.x0 + 1;
        const ph = pane.y1 - pane.y0 + 1;
        const mask = new Uint8Array(pw * ph);
        for (let i = 0; i < pane.at.length; i += 2) mask[pane.at[i] - pane.x0 + (pane.at[i + 1] - pane.y0) * pw] = 1;
        made.panes.push({ x: pane.x0 + left, y: pane.y0 + top, w: pw, h: ph, mask });
      }
      if (m.name.includes('hearth')) made.fires.push({ x: w.x0 + centre + left, y: Math.round(w.foot[centre]) - up - art.height * 0.24 + top, w: art.width * 0.5, h: art.height * 0.42 });
    }
    yield;
  }

  made.mirror = yield* mirrorOf(walls);
  const kept = bits.get(data) ?? [];
  kept[r] = made;
  bits.set(data, kept);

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

  /** 윤나는 바닥의 비침: 뒷벽의 아랫도리와 서 있는 물건이 발밑에서 거꾸로 옅어진다. 융단과 판석에는 비치지 않는다. */
  function* mirrorOf(list: readonly Wall[]): Generator<void, HallBits['mirror'], void> {
    const w = X1 - X0;
    const h = Y1 - Y0;
    if (w <= 0 || h <= 0) return null;
    const sheet = new ImageData(w, h);
    const px = new Uint32Array(sheet.data.buffer);
    let any = false;
    const drop = (X: number, Y: number, c: number, k: number) => {
      if (X < X0 || Y < Y0 || X >= X1 || Y >= Y1) return;
      const kind = inside[X + Y * W];
      if (kind < 0) return;
      const a = k * glossOf(kind);
      if (a < 0.03) return;
      any = true;
      px[X - X0 + (Y - Y0) * w] = ((Math.round(a * 255) << 24) | (pack(c) & 0xffffff)) >>> 0;
    };
    for (const one of list) {
      for (let i = 0; i < one.count; i++) {
        const X = one.x0 + i;
        const foot = Math.round(one.foot[i]);
        if (X < 0 || X >= W || one.high[i] < 40) continue;
        // 허리 높이까지는 그대로, 그 위의 창빛은 줄여서 비춘다.
        for (let z = 0; z < 46; z++) {
          const from = foot - (z < 30 ? z : 30 + (z - 30) * 3) - 1;
          if (from < 0 || foot + z >= H) break;
          const sway = z > 10 ? Math.round(Math.sin((z >> 2) * 0.9)) : 0;
          if (X + sway < 0 || X + sway >= W) continue;
          drop(X + sway, foot + z, unpack(dst[X + from * W]), 0.42 * (1 - z / 46));
        }
      }
      yield;
    }
    for (const { name, flip, vx, vy, w: tw, d: td } of things) {
      if (name.includes('chest') || name.includes('rug')) continue;
      const art = artOf(name);
      const p = projectView(vx + tw, vy + td);
      const ox = p.x - left;
      const oy = p.y - top;
      const x0 = Math.round(ox - (tw - td) * 8 - art.width / 2);
      const reach = Math.min(40, art.height * 0.6);
      for (let i = 0; i < art.width; i++) {
        const X = x0 + i;
        const edge = Math.round(oy - Math.abs(X + 0.5 - ox) / 2);
        const col = flip ? art.width - 1 - i : i;
        // 그림의 맨 아래에서부터 거꾸로 찍는다.
        let start = -1;
        for (let j = art.height - 1; j >= 0; j--) {
          const at = (col + j * art.width) * 4;
          if (art.data[at + 3] < 128) continue;
          const z = edge - (oy - art.height + j);
          if (start < 0) start = z;
          const deep = z - start;
          if (z < 0 || deep > reach) continue;
          drop(X, Math.round(edge - start + deep) + 1, (art.data[at] << 16) | (art.data[at + 1] << 8) | art.data[at + 2], 0.4 * (1 - deep / reach));
        }
      }
      yield;
    }
    if (!any) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.putImageData(sheet, 0, 0);
    return { canvas: c, x: X0 + left, y: Y0 + top };
  }
}
