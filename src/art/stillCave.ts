import type { HillMap } from '../game/hillMaps';
import type { CaveWall, Outland } from '../game/outland';
import { lineGap } from '../game/rifts';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { flowSide } from './caveLook';
import { HILL_LOOKS, type LookPoint } from './hillLook';
import { hueField } from './hueField';
import { hash2 } from './pixels';
import { spritePixels, type SpriteName } from './sprites';
import { putMirror, type StillThing } from './stillSea';
import { mix, mul } from './terrainArt';
import { noise } from './workGround';

/**
 * 동굴 맵의 바깥(Outland.still.cave, 2026-12-28): 검은 지하 강, 촛농처럼 겹겹이 흘러내린 바닥의 둘레, 벽화가 그려진 바위벽.
 * 벽은 보는 방향에서 뒤에 오는 변만 높이 서고, 앞에 오는 변은 발목 높이의 턱만 남아 사람을 가리지 않는다. 방향마다 한 번 굽고 매 프레임 하는 일은 없다.
 */
const DARK = 0x0d0906;
const PALE = 0x1d140d;
const AMBER = 0xf0a24a;
/** 바닥 둘레의 층: 땅에서 이만큼(칸)까지가 그 높이(px)다. 마지막 아래가 강물이다. */
const LEDGES = [
  [0.4, 0],
  [0.8, -4],
  [1.25, -8],
] as const;
const RIVER = -12;
const PAD = 6;
const FINE = 8;
/** 벽의 색 한 벌: 어두운 윤곽에서 등잔 앞의 밝은 돌까지. 사이 색을 섞지 않는다. */
const WALL = [0x190f0a, 0x2a1b12, 0x3b281b, 0x4f3627, 0x674732, 0x7f5b3f, 0x98724e, 0xae855a, 0xc39a69, 0xd8af78, 0xe8c48a];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dots = (X: number, Y: number) => BAYER[(X & 3) + (Y & 3) * 4];

const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const unpack = (v: number) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
const mix1 = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 벽의 두 끝(월드 칸)과 방 안쪽을 보는 방향 */
function wallLine({ side, at, from, to }: CaveWall) {
  const upright = side === 'east' || side === 'west';
  const inward = side === 'east' || side === 'south' ? -1 : 1;
  return upright ? { a: { x: at, y: from }, b: { x: at, y: to }, dx: inward, dy: 0 } : { a: { x: from, y: at }, b: { x: to, y: at }, dx: 0, dy: inward };
}

/** 땅과 벽 밑까지의 거리(칸)를 1/8칸마다 재고 조금 문질러 둔 것. 네 방향이 함께 쓴다. */
const fields = new WeakMap<HillMap, { d: Float32Array; n: number }>();
function* gapField(data: HillMap, view: HillView): Generator<void, { d: Float32Array; n: number }, void> {
  const kept = fields.get(data);
  if (kept) return kept;
  const { hill } = view;
  const { size } = hill;
  const n = (size + PAD * 2) * FINE + 1;
  const raw = new Float32Array(n * n).fill(9);
  const reach = 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (hill.isOutside(x, y)) continue;
      // 둘레의 칸만 둘레로 번진다. 안쪽 칸은 제 자리만 채운다.
      const inner = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < size && y + b < size && !hill.isOutside(x + a, y + b));
      const far = inner ? 0 : reach;
      for (let j = Math.max(0, Math.floor((y - far + PAD) * FINE)); j <= Math.min(n - 1, (y + 1 + far + PAD) * FINE); j++) {
        for (let i = Math.max(0, Math.floor((x - far + PAD) * FINE)); i <= Math.min(n - 1, (x + 1 + far + PAD) * FINE); i++) {
          const px = i / FINE - PAD;
          const py = j / FINE - PAD;
          const v = Math.hypot(Math.max(x - px, 0, px - x - 1), Math.max(y - py, 0, py - y - 1));
          if (v < raw[i + j * n]) raw[i + j * n] = v;
        }
      }
    }
    if ((y & 7) === 7) yield;
  }
  for (const wall of data.outland?.still?.cave?.walls ?? []) {
    const { a, b } = wallLine(wall);
    for (let j = Math.max(0, Math.floor((a.y - 2 + PAD) * FINE)); j <= Math.min(n - 1, (b.y + 2 + PAD) * FINE); j++) {
      for (let i = Math.max(0, Math.floor((a.x - 2 + PAD) * FINE)); i <= Math.min(n - 1, (b.x + 2 + PAD) * FINE); i++) {
        const v = 0.46 + lineGap([[a.x, a.y], [b.x, b.y]], i / FINE - PAD, j / FINE - PAD);
        if (v < raw[i + j * n]) raw[i + j * n] = v;
      }
    }
  }
  yield;
  // 오목한 모서리도 둥글어지게 가로와 세로로 한 번씩 문지른다.
  const d = new Float32Array(raw);
  for (const step of [1, n]) {
    const from = Float32Array.from(d);
    for (let k = step * 3; k < n * n - step * 3; k++) d[k] = (from[k - step * 3] + from[k - step * 2] + from[k - step] + from[k] + from[k + step] + from[k + step * 2] + from[k + step * 3]) / 7;
    yield;
  }
  const made = { d, n };
  fields.set(data, made);
  return made;
}

const arts = new Map<string, ImageData>();
const artOf = (name: SpriteName) => {
  const kept = arts.get(name) ?? spritePixels(name);
  arts.set(name, kept);
  return kept;
};

/** 벽의 바위 한 점의 밝기(3~8). t: 벽을 따라 잰 px, z: 밑에서 잰 높이, end: 가까운 끝까지의 칸 */
function rock(t: number, z: number, end: number, seed: number) {
  const n = (a: number, b: number) => noise((t + a) / 34 + 40 + seed * 9, (z + b) / 26 + 40, 61) * 0.65 + noise((t + a) / 11 + 40, (z + b) / 9 + 40 + seed, 62) * 0.35;
  const slope = n(-2, 2) - n(2, -2);
  // 밑동과 두 끝은 촛농 줄기가 흘러내린 돌이다.
  const drape = end < 0.8 + noise(z / 14 + 3, seed, 65) * 1.2 || z < noise(t / 7 + 7, 3, 64) * 34 - 5;
  if (drape) {
    const at = t + Math.sin(z * 0.07 + t * 0.03) * 2.2;
    const fold = 0.5 + 0.5 * Math.sin(at * 0.4 + Math.sin(at * 0.13) * 2.6);
    return (fold < 0.07 ? 2.4 : 4 + fold * 2) + (hash2(Math.round(at / 9), z >> 2) > 0.8 ? 0.6 : 0);
  }
  return Math.max(4, 5.1 + slope * 4.6);
}

export function* paintCaveSteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, things: readonly StillThing[], fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const cave = out.still!.cave!;
  const back = (4 - r) % 4;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const sheet = { dst, W, H };
  const blend = (X: number, Y: number, c: number, k: number) => {
    if (X < 0 || Y < 0 || X >= W || Y >= H || k <= 0) return;
    dst[X + Y * W] = pack(mix(unpack(dst[X + Y * W]), c, Math.min(1, k)));
  };
  const screen = (x: number, y: number) => {
    const v = turnPoint(x, y, r, size);
    return { x: Math.round(ORIGIN_X + (v.x - v.y) * 16 - left), y: Math.round(ORIGIN_Y + (v.x + v.y) * 8 - top) };
  };
  const { d: gaps, n } = yield* gapField(data, view);
  const gapAt = (x: number, y: number) => {
    const u = (x + PAD) * FINE;
    const v = (y + PAD) * FINE;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return 9;
    const at = i + j * n;
    const a = u - i;
    const b = v - j;
    return (gaps[at] * (1 - a) + gaps[at + 1] * a) * (1 - b) + (gaps[at + n] * (1 - a) + gaps[at + n + 1] * a) * b;
  };
  const hues = hueField(data, size);
  const hue = [0, 0, 0];

  // 강물: 거의 검은 먹갈색이 가로로 길게 번진다.
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const v = noise((X + left) / 260 + 40, (Y + top) / 60 + 40, 61) * 0.65 + noise((X + left) / 80 + 40, (Y + top) / 9 + 40, 62) * 0.35;
      dst[X + Y * W] = pack(mix(DARK, PALE, Math.round(Math.max(0, Math.min(1, (v - 0.3) * 1.8)) * 6) / 6));
    }
    if ((Y & 31) === 31) yield;
  }

  const lands: { x: number; y: number }[] = [];
  for (let vy = 0; vy < size; vy++) for (let vx = 0; vx < size; vx++) if (view.at(vx, vy)) lands.push({ x: ORIGIN_X + (vx - vy) * 16 - left, y: ORIGIN_Y + (vx + vy) * 8 - top });
  // 벽: 뒤에 오는 변만 세운다. 먼저 px마다의 높이를 정한다.
  const lines = cave.walls
    .map((wall) => ({ wall, ...wallLine(wall) }))
    .filter(({ dx, dy }) => {
      const face = turnPoint(dx, dy, r, 0);
      return face.x + face.y > 0;
    })
    .map(({ wall, a, b, dx, dy }, _, all) => {
      const ends = [a, b].map((p) => {
        const v = turnPoint(p.x, p.y, r, size);
        return ORIGIN_X + (v.x - v.y) * 16 - left;
      });
      const open = [a, b].map((p) => !all.some((o) => o.wall !== wall && [o.a, o.b].some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.6)));
      const long = wall.to - wall.from;
      const seed = wall.at + wall.from * 3 + (dx ? 50 : 0);
      const x0 = Math.ceil(Math.min(...ends));
      const count = Math.ceil(Math.max(...ends)) - x0;
      const at = (i: number) => wall.from + ((x0 + i + 0.5 - ends[0]) / (ends[1] - ends[0])) * long;
      const room = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const t = at(i);
        const end = Math.max(0, Math.min(open[0] ? t - wall.from : 9, open[1] ? wall.to - t : 9, 2.3)) / 2.3;
        room[i] = wall.high * (0.9 + noise(t * 0.8 + 40, seed, 71) * 0.2) * Math.sqrt(1 - (1 - end) ** 2);
        // 벽 너머에 땅이 있으면(들어오는 길, 작은 섬) 그 땅을 가리지 않는 높이까지만 선다.
        const foot = screen(dx ? wall.at : t, dx ? t : wall.at).y;
        for (const c of lands) if (Math.abs(c.x - x0 - i) < 20 && c.y + 8 < foot - 6) room[i] = Math.min(room[i], Math.max(0, foot - c.y - 30));
      }
      // 낮은 데는 가파르게, 높은 데는 완만하게 이어 등성이가 둥글어진다.
      const rise = (h: number) => 3.4 - Math.min(2, h / 45);
      for (let i = 1; i < count; i++) room[i] = Math.min(room[i], room[i - 1] + rise(room[i - 1]));
      for (let i = count - 2; i >= 0; i--) room[i] = Math.min(room[i], room[i + 1] + rise(room[i + 1]));
      // 넉넉히 높은 데가 네 칸도 안 되게 남은 조각은 세우지 않는다.
      for (let i = 0; i < count; i++) {
        if (room[i] < 8) room[i] = 0;
        let j = i;
        let tall = 0;
        for (; j < count && room[j] >= 8; j++) if (room[j] >= 60) tall++;
        if (tall < 64) room.fill(0, i, j);
        else {
          // 끝에 낮게 끌리는 토막은 잘라 내고, 잘린 자리는 둥글게 솟게 한다.
          for (const [from, step] of [[i, 1], [j - 1, -1]] as const) {
            let k = from;
            while (room[k] < 34) (room[k] = 0), (k += step);
            if (k !== from) for (let n = 0; n < 26; n++) room[k + n * step] *= Math.sqrt(1 - (1 - (n + 0.5) / 26) ** 2);
          }
        }
        i = j;
      }
      // 등성이는 촛농 줄기마다 둥글게 솟는다.
      const high = Array.from(room, (h, i) => {
        const along = at(i) * 16;
        const bump = Math.abs(Math.sin(along * 0.19 + Math.sin(along * 0.06) * 2));
        return Math.round(h < 3 ? 0 : h - (1 - bump) * Math.min(6, h * 0.12));
      });
      return { wall, dx, dy, ends, open, long, seed, x0, high };
    });
  yield;

  // 먼 기둥: 어둠에 거의 묻힌 돌기둥과 그 밑의 작은 등잔. 땅보다 앞에 오는 방향에서는 세우지 않는다.
  const lamps: { x: number; y: number; power: number }[] = [];
  const far = cave.far.map(([x, y, kind]) => ({ ...screen(x, y), kind })).sort((a, b) => a.y - b.y);
  for (const { x, y, kind } of far) {
    const art = artOf(kind === 2 ? 'land/cv-pillar-thin' : 'land/cv-pillar');
    const x0 = x - (art.width >> 1);
    if (lines.some((l) => l.high.some((h, i) => h > 30 && l.x0 + i > x0 && l.x0 + i < x0 + art.width))) continue;
    if (lands.some((c) => c.x + 16 > x0 && c.x - 16 < x0 + art.width && c.y < y && c.y + 16 > y - art.height)) continue;
    for (let j = 0; j < art.height; j++) {
      for (let i = 0; i < art.width; i++) {
        const at = (i + j * art.width) * 4;
        if (art.data[at + 3] < 128) continue;
        const c = mix(DARK, (art.data[at] << 16) | (art.data[at + 1] << 8) | art.data[at + 2], 0.2 * smooth(0, art.height * 0.6, j) + 0.03);
        // 밑동은 물과 어둠에 점점이 묻힌다.
        if (smooth(20, 3, art.height - j + Math.abs(i - art.width / 2) * 0.25) < dots(x0 + i, y + j)) blend(x0 + i, y - art.height + j, c, 1);
      }
    }
    if (kind) lamps.push({ x: x + (kind === 2 ? 14 : 24), y: y - 2, power: 0.6 });
  }
  yield;

  // 빛벌레: 무리 지어 매달린 가는 실에 작은 빛이 구슬처럼 맺히고, 그 밑의 물에 점점이 비친다.
  if (cave.worms) {
    for (let j = 0; j < H / 130; j++) {
      for (let i = 0; i < W / 150; i++) {
        if (hash2(i * 7 + 3, j * 11 + 5) < 0.45) continue;
        const cx = (i + 0.2 + hash2(i + 9, j + 2) * 0.6) * 150;
        const cy = (j + 0.2 + hash2(i + 4, j + 60) * 0.5) * 130;
        const many = 7 + Math.floor(hash2(i + 5, j + 71) * 8);
        for (let m = 0; m < many; m++) {
          const off = hash2(i * 31 + m, j * 17 + 9) + hash2(i * 13 + m, j * 5 + 40) - 1;
          const X = Math.round(cx + off * 46);
          const Y = Math.round(cy + hash2(i * 3 + m, j + 80) * 12);
          const long = Math.round((1 - Math.abs(off)) * 34 + 8 + hash2(i + m, j * 3 + 6) * 14);
          for (let k = 0; k < long; k++) blend(X, Y + k, 0xb8ad84, 0.05 + 0.13 * (k / long));
          for (let k = long; k > 3; k -= 6 + (m % 3)) blend(X, Y + k, 0xf4e6b0, 0.3 + 0.5 * (k / long));
          blend(X, Y + long + 1, 0xf4e6b0, 0.3);
          blend(X + (m & 1), Y + long + 34, 0xd8c890, 0.22);
        }
      }
    }
  }
  yield;

  // 물건의 비침. 층과 바닥이 나중에 그 위를 덮는다.
  const order = [...things].sort((a, b) => a.vx + a.w + a.vy + a.d - b.vx - b.w - b.vy - b.d);
  for (const thing of order) if (thing.w === thing.d) putMirror(sheet, thing, left, top, -RIVER, 0x3a2716, 22);
  yield;

  // 바닥의 둘레: 위에서부터 내려가며 처음 닿는 층을 찾는다.
  const dry = new Uint8Array(W * H);
  const look = HILL_LOOKS[data.look!];
  const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 1, foot: 1, path: -1, wide: 0, fine: 0, stone: false, grass: false, dirt: false, hue };
  const ledge = (x: number, y: number) => {
    const g = gapAt(x, y);
    if (g <= 0.02) return 0;
    if (g > 2.3) return RIVER;
    for (let k = 0; k < LEDGES.length; k++) if (g < LEDGES[k][0] + (noise(x * 0.9 + 40 + k * 7, y * 0.9 + 40, 91 + k) - 0.5) * 0.62) return LEDGES[k][1];
    return RIVER;
  };
  const Y0 = Math.max(0, ORIGIN_Y - PAD * 8 - top);
  const Y1 = Math.min(H, ORIGIN_Y + (size * 2 + PAD) * 8 - top);
  const half = (data.pathHalf ?? 1) + 0.0001;
  for (let Y = Y0; Y < Y1; Y++) {
    for (let X = 0; X < W; X++) {
      const u = (X + left + 0.5 - ORIGIN_X) / 16;
      for (let z = 0; z > RIVER; z--) {
        const v = (Y + top + 0.5 + z - ORIGIN_Y) / 8;
        const p = turnPoint((u + v) / 2, (v - u) / 2, back, size);
        const g = gapAt(p.x, p.y);
        if (g > 2.3) break;
        const high = ledge(p.x, p.y);
        if (high < z) continue;
        let c: number;
        if (high === z) {
          point.gx = p.x;
          point.gy = p.y;
          point.sx = X + left;
          point.sy = Y + top;
          point.path = z ? -1 : half - data.paths.reduce((best, line) => Math.min(best, lineGap(line, p.x, p.y)), 9);
          point.glow = hues.read(p.x, p.y, hue);
          c = mul(look.ground(point), z ? 0.9 + z * 0.03 : 1);
        } else {
          const e = 0.14;
          const q = turnPoint((u + v) / 2 + e, (v - u) / 2 - e, back, size);
          const o = turnPoint((u + v) / 2 - e, (v - u) / 2 + e, back, size);
          const turn = Math.max(-1, Math.min(1, (gapAt(q.x, q.y) - gapAt(o.x, o.y)) * 3));
          const glow = hues.read(p.x, p.y, hue);
          c = mul(flowSide(Math.floor(turn > 0 ? p.x * 16 + 300 : p.y * 16), high - z, high - RIVER), 0.8 - turn * 0.1 + z * 0.012);
          if (glow > 0) c = mix(c, AMBER, Math.min(0.3, glow * 0.4));
        }
        dst[X + Y * W] = pack(c);
        dry[X + Y * W] = 1;
        break;
      }
    }
    if ((Y & 7) === 7) yield;
  }

  for (const { wall, dx, dy, x0, ends, long, seed, open, high } of lines) {
    const face = turnPoint(dx, dy, r, 0);
    const marks = wall.marks
      .map(([name, t, z, flip]) => ({ art: artOf(name), mid: Math.round(ends[0] + ((t - wall.from) / long) * (ends[1] - ends[0])), z, flip: !!flip, open: name === 'land/cv-m-crack' }))
      // 벽이 낮아져 다 담기지 않는 그림은 그리지 않는다.
      .filter(({ art, mid, z }) => {
        for (let i = 3 - (art.width >> 1); i < (art.width >> 1) - 3; i++) if ((high[mid + i - x0] ?? 0) < z + art.height * 0.8) return false;
        return true;
      });
    for (let i = 0; i < high.length; i++) {
      const X = x0 + i;
      if (X < 0 || X >= W || high[i] < 3) continue;
      const t = wall.from + ((X + 0.5 - ends[0]) / (ends[1] - ends[0])) * long;
      const wx = dx ? wall.at : t;
      const wy = dx ? t : wall.at;
      const foot = screen(wx, wy).y;
      const end = Math.min(open[0] ? t - wall.from : 9, open[1] ? wall.to - t : 9);
      const corner = Math.min(open[0] ? 9 : t - wall.from, open[1] ? 9 : wall.to - t);
      const along = Math.floor(t * 16);
      const glow = hues.read(wx + dx * 0.9, wy + dy * 0.9, hue);
      const side = (face.x ? 0.92 : 1) * (corner < 0.8 ? 0.75 + corner * 0.31 : 1);
      // 이어진 모서리 쪽은 윤곽을 두르지 않는다.
      const edge = Math.min(high[i - 1] ?? (corner < 1 ? 999 : 0), high[i + 1] ?? (corner < 1 ? 999 : 0));
      for (let z = 0; z < high[i]; z++) {
        const Y = foot - z;
        if (Y < 0 || Y >= H) continue;
        dry[X + Y * W] = 1;
        // 위쪽은 점 무늬로 성기어지며 어둠에 묻힌다.
        const gone = smooth(0.46, 0.98, z / wall.high + (noise(along / 26 + 9, z / 18 + 9, 73) - 0.5) * 0.2);
        if (gone > dots(X, Y)) continue;
        const warm = glow * Math.exp(-((z / 62) ** 2));
        const light = (0.84 + warm * 0.62) * side * (1 - gone * 0.45);
        const rim = z >= high[i] - 1 || z >= edge;
        const lip = !rim && z >= Math.min(high[i], edge) - 3 ? 1 : 0;
        // 그림이 있는 자리의 돌은 고르게 닦여 있다.
        let flat = 0;
        for (const { art, mid, z: up, open: gap } of marks) if (!gap) flat = Math.max(flat, smooth(1.5, 0.75, Math.hypot((X - mid) / (art.width * 0.6), (z - up - art.height / 2) / (art.height * 0.7))));
        let c = z < 2 ? WALL[1] : WALL[rim ? 0 : Math.max(1, Math.min(WALL.length - 1, Math.round((mix1(rock(along, z, end, seed), 5.7, flat) + lip) * light)))];
        for (const { art, mid, z: up, flip, open: gap } of rim ? [] : marks) {
          const col = X - mid + (art.width >> 1);
          const j = art.height - 1 - (z - up);
          if (col < 0 || j < 0 || col >= art.width || j >= art.height) continue;
          const at = ((flip ? art.width - 1 - col : col) + j * art.width) * 4;
          if (art.data[at + 3] < 128) continue;
          const paint = (art.data[at] << 16) | (art.data[at + 1] << 8) | art.data[at + 2];
          c = gap ? paint : mix(c, mul(paint, Math.round(light * 6) / 6), 0.88);
        }
        dst[X + Y * W] = pack(c);
      }
      // 벽 앞이 물이면 벽이 옅게 비친다.
      for (let z = 0; z < Math.min(40, high[i]); z++) {
        const Y = foot - RIVER + z + 4;
        if (Y < 0 || Y >= H || foot - z < 0 || dry[X + Y * W]) continue;
        blend(X + Math.round(Math.sin((Y >> 2) * 0.42)), Y, unpack(dst[X + (foot - z) * W]), 0.4 * (1 - z / 40));
      }
    }
    yield;
  }

  // 층 바로 밑의 비침과 끊어진 물금
  for (let X = 0; X < W; X++) {
    for (let Y = Math.max(1, Y0); Y < Y1; Y++) {
      if (dry[X + Y * W] || !dry[X + (Y - 1) * W]) continue;
      for (let k = 0; k < 12 && Y + k < H && !dry[X + (Y + k) * W]; k++) blend(X, Y + k, unpack(dst[X + Math.max(0, Y - 1 - k) * W]), 0.44 * (1 - k / 12));
      if (noise(X / 8 + 30, Y / 5 + 30, 83) > 0.5) blend(X, Y, 0xa98a63, 0.42);
      if (noise(X / 12 + 60, Y / 5 + 30, 84) > 0.6) blend(X, Y + 4, 0x8a6e4e, 0.24);
    }
  }
  yield;

  // 등잔 빛이 강에 길게 비친다.
  const afar = lamps.length;
  for (const { half: reach, power, line } of data.hues ?? []) if (line?.length === 1 && reach < 4) lamps.push({ ...screen(line[0][0], line[0][1]), power: power * 1.6 });
  for (const { x, y, power } of lamps) {
    let run = 0;
    for (let Y = Math.max(0, y); Y < Math.min(H, y + 190) && run < 84; Y++) {
      if (x < 1 || x >= W - 1 || dry[x + Y * W]) continue;
      run++;
      if (run % 5 === 4 || hash2(Y >> 1, x) < run / 150) continue;
      const wide = 1.2 + run / 20 + hash2(Y, x + 3) * 1.6;
      const sway = Math.round(Math.sin((Y >> 1) * 0.8) * Math.min(1.6, run / 14));
      for (let k = -Math.ceil(wide); k <= wide; k++) if (!dry[x + k + sway + Y * W]) blend(x + k + sway, Y, run < 12 && Math.abs(k) < 1 ? 0xffd890 : AMBER, power * (1 - run / 84) * (1 - Math.abs(k) / (wide + 1)) * 0.95);
    }
  }
  // 먼 기둥 밑의 작은 불꽃
  for (const { x, y } of lamps.slice(0, afar)) {
    if (dry[x + y * W]) continue;
    for (let j = -14; j <= 14; j++) for (let i = -22; i <= 22; i++) blend(x + i, y - 5 + j, AMBER, 0.34 * Math.max(0, 1 - Math.hypot(i / 22, j / 14)) ** 1.6);
    for (let j = 0; j < 5; j++) blend(x, y - 4 - j, j > 1 ? 0xffd890 : 0xfff0c4, 0.95);
    blend(x - 1, y - 5, AMBER, 0.9);
    blend(x + 1, y - 5, AMBER, 0.9);
  }
  yield;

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

/** 보는 방향 r에서 뒤에 선 벽의 바로 뒤라 벽에 가리는 자리인지 */
export function behindWall(walls: readonly CaveWall[], r: number, x: number, y: number) {
  return walls.some((wall) => {
    const { dx, dy } = wallLine(wall);
    const face = turnPoint(dx, dy, r, 0);
    const behind = dx ? (wall.at - x) * dx : (wall.at - y) * dy;
    const along = dx ? y : x;
    return face.x + face.y > 0 && behind > 0 && behind < 15 && along > wall.from - 15 && along < wall.to + 15;
  });
}

/** 물방울이 떨어질 강 위의 자리(월드 칸): 바닥 둘레의 층에서 벗어난 물 */
export function dripSpots(view: HillView): { x: number; y: number }[] {
  const { hill } = view;
  const { size } = hill;
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);
  const out: { x: number; y: number }[] = [];
  for (let y = -3; y < size + 3; y += 2) {
    for (let x = -3; x < size + 3; x += 2) {
      let close = false;
      let clear = true;
      for (let b = -4; b <= 4; b++) {
        for (let a = -4; a <= 4; a++) {
          if (!land(x + a, y + b)) continue;
          close = true;
          if (Math.abs(a) < 3 && Math.abs(b) < 3) clear = false;
        }
      }
      if (close && clear) out.push({ x: x + 0.5, y: y + 0.5 });
    }
  }
  return out;
}
