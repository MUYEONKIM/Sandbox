import { paintFairBanks } from './fairWater';
import { TOWN_TONES } from './townPalette';
import type { StormWalls } from '../game/cliffWall';
import { TILE_H, TILE_W } from '../config';
import { MAX_LEVEL, STAIR_STEPS, TERRACE, type HillView, type HillViewCell } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { HILL_LOOKS, type HillLook, type HillLookId } from './hillLook';
import { flowSide } from './caveLook';
import { hash2 } from './pixels';
import type { FloorShaders } from './workGround';

/**
 * 언덕 그리기(2026-12-19 언덕 1단계): 평평하게 다 칠한 바닥 그림(길·풀·눈 얼룩) 위에 높은 칸의 윗면, 절벽, 비탈, 돌계단을 칠한다.
 * - 윗면은 바닥 그림의 그 칸 픽셀을 단 높이만큼 올려 옮긴다(길과 눈 얼룩이 그대로 이어짐). 비탈은 바닥 무늬를 화면 픽셀마다 다시 불러 늘어지지 않는다.
 * - 바닥 그림 한 장에 같이 구우므로 매 프레임 드는 비용이 없다. 뒤의 낮은 땅을 가리는 칸(HillView.covers)만 같은 픽셀을 작은 그림 모음에도 담아
 *   장면에 세운다(뒤에 선 사람·나무·블록을 가림). 맵 id는 모른다.
 * - 절벽은 흙에 돌이 박힌 벽과 회색 바위벽 두 가지를 자리마다 섞고, 높은 절벽에는 한 단마다 바위 띠가 지난다(FaceArt). 물 칸의 앞면은 폭포다.
 * - 색은 시험 그림이다. 절벽 그림을 따로 받으면 FaceArt·STONE 색만 바꾼다.
 */

/** 가리는 칸 그림 하나(화면에서 옆으로 나란한, 깊이가 같은 칸 RUN개까지 한 장): 모음 그림 안의 자리와 월드 픽셀 왼쪽 위 */
export interface HillCover {
  /** 담긴 월드 칸(화면 왼쪽부터) */
  cells: { x: number; y: number }[];
  sx: number;
  sy: number;
  w: number;
  h: number;
  left: number;
  top: number;
}

export interface HillCovers {
  canvas: HTMLCanvasElement;
  runs: HillCover[];
}

/** 빛은 왼쪽 위에서 온다: 앞 왼쪽 면과 앞 오른쪽 면의 밝기(cube.ts와 같은 비) */
export const FACE_LEFT = 0.94;
export const FACE_RIGHT = 0.72;
/** 단이 하나 오를 때마다 윗면이 밝아지는 만큼 */
export const LEVEL_LIGHT = 0.045;

const DIRT = [0x8d6741, 0x9b734a, 0x7f5b39];
const ROCK = [0xa39a88, 0x938a79];
const CRAG = [0x96938c, 0x8a8780, 0xa29f97, 0x7f7c76];
const CRAG_JOINT = 0x615d57;
const VINE = [0x4c7f2c, 0x3f6f28, 0x62973a];
const FALL = [0x7fc0d8, 0xa8dced, 0xe9f8ff, 0x93cfe3];
// 원래 물 그림의 녹색 채널을 수심·물결·살얼음의 여덟 단계로 나눈다.
function streamColors(colors: readonly number[]) {
  const water = new Uint32Array(256);
  [0, 94, 116, 138, 159, 179, 201, 226].forEach((start, i) => water.fill(colors[i], start));
  return water;
}

const RIDGE = {
  winter: {
    dirt: [0x998579, 0x907a72, 0x86726a], rock: [0xaca7a4, 0x9d9798], crag: [0x8e97a5, 0x7b8393, 0xa4acb7, 0x777380], joint: 0x535b6f,
    tuft: [0x54716a, 0x395557, 0x718995], vine: [0x33494b, 0x42645d, 0x628372],
    fall: [0x6799b8, 0xa4d0e4, 0xe4f2fa, 0x81b6d1],
    water: streamColors([0x305978, 0x396c8d, 0x4782a2, 0x5896b2, 0x75a9c0, 0x9dcbd7, 0xc8e2ed, 0xe4f2fa]),
  },
  autumn: {
    dirt: [0x907157, 0xa27853, 0x84634b], rock: [0xbca58e, 0xa99580], crag: [0xa39787, 0x94897c, 0xb2a999, 0x85735f], joint: 0x655646,
    tuft: [0x70712b, 0x546029, 0x939637], vine: [0x414927, 0x637328, 0x879234],
    fall: [0x5989a6, 0x94c5cb, 0xdeeade, 0x75a9b2],
    water: streamColors([0x34516d, 0x346281, 0x406b8b, 0x52879e, 0x6394aa, 0x83b5bc, 0x94c5cb, 0xdeeade]),
  },
};
/** 쌓은 돌담(HillMap.logStairs)의 빛깔: 갓돌과 돌, 틈, 담쟁이, 잔꽃. 물은 뒷산과 같다. */
const WALL = {
  winter: { ...RIDGE.winter, stone: [0x8b8784, 0x9a9591, 0xa9a39c, 0x7f7c80, 0x948b83], cap: 0xbcb6ae, gap: 0x4d4a50 },
  autumn: { ...RIDGE.autumn, stone: [0x9a9080, 0xa99d8a, 0xb7aa95, 0x8b8276, 0xa0917c], cap: 0xcdc0a8, gap: 0x5a4c3e },
};
const IVY = [0x2f4a2c, 0x446b33, 0x5f8c3d, 0x86ab4c];
const BLOOMS = [0xf6d95c, 0xf3a9b8, 0xfbf3e4];
type Ridge = keyof typeof RIDGE;
/** 절벽을 칠하는 법: 뒷산의 바위 비탈, 쌓은 돌담 */
export type CliffKind = 'crag' | 'wall';
const TUFT = [0x5d9436, 0x4c7f2c, 0x6ba543];
const SNOW = [0xf2f7fd, 0xdfe9f5];
/** 눈이 깊은 맵의 절벽 윗변에 얹힌 눈: 볕 받은 앞면부터 아래 그늘까지, 그 아래로 늘어진 고드름 */
const DEEP_CAP = [0xf9fcff, 0xe7eff7, 0xc9d7e7];
const ICICLE = [0xe2f1fa, 0xbcdaeb, 0x9cc4dc];
const STONE = [0xb7af9d, 0xaca391, 0xc1baa9];
const FROST = 0xeef6ff;
const FROST_ALPHA = 0.2;

/** 흔들다리: 널빤지와 밧줄의 색, 난간 밧줄의 높이(px, 두 끝과 가운데), 말뚝 높이 */
const PLANK = [0xa9824f, 0x9c7646, 0xb58f5b, 0x8f6b3f];
const PLANK_END = 0x5f4227;
const ROPE = [0xd8bd86, 0x8f6f42];
const POST = [0x7a5532, 0x5b3d24, 0x9a7145];
const ROPE_HIGH = 12;
const ROPE_LOW = 7;
const POST_UP = 15;
/** 흔들다리 칸 하나에 놓이는 널 수 */
const DECK_BOARDS = 4;

/** 천연 돌다리 가운데의 두께(px). 두 끝으로 갈수록 두꺼워져 골 벽에 붙는다. */
const ARCH_THIN = 19;
/** 지은 돌다리(look.archBridge): 난간과 끝 기둥의 높이, 아치 꼭대기 위에 남는 두께, 교각이 시작되는 자리(가운데 0, 끝 1) */
const ARCH_RAIL = 5;
const ARCH_POST = 10;
const ARCH_CROWN = 9;
const ARCH_PIER = 0.84;

/** 한 번에 쓰는 시간(ms, workGround.ts와 같음) */
const STEP_MS = 2.5;
/** 바닥 그림을 한 번에 읽고 쓰는 줄 수 */
const STRIP = 160;
const SHEET_W = TILE_W * 32;
/** 한 장으로 묶는 칸 수. 많을수록 장면에 세우는 그림이 줄지만, 내 앞을 흐리게 할 때 같이 흐려지는 폭이 넓어진다. */
const RUN = 4;

/** 폭풍 구름으로 내려가는 벽의 밝기: under는 0단에서 내려온 px. 아래로 갈수록 어둡다. */
export const wallDark = (under: number) => 1 - 0.8 * Math.min(1, Math.max(0, (under + 30) / 170));

export function mul(c: number, f: number) {
  const r = Math.min(255, ((c >> 16) & 255) * f);
  const g = Math.min(255, ((c >> 8) & 255) * f);
  const b = Math.min(255, (c & 255) * f);
  return (r << 16) | (g << 8) | b;
}

export function mix(a: number, b: number, t: number) {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
}

/** 절벽 무늬 한 장의 가로(px, 이만큼마다 되풀이)와 세로(땅에서 잰 높이) */
const FACE_W = 256;
const FACE_H = TERRACE * MAX_LEVEL;

/** 가로로 FACE_W마다 되풀이되는 물결(−1~1) */
const ripple = (x: number, seed: number) =>
  (Math.sin(((x + seed * 31) * Math.PI * 2 * 3) / FACE_W) + Math.sin(((x + seed * 57) * Math.PI * 2 * 7) / FACE_W) * 0.6 + Math.sin(((x + seed * 13) * Math.PI * 2 * 17) / FACE_W) * 0.35) / 1.95;

/**
 * 절벽 면 무늬: 흙벽(돌이 박힌 흙)과 바위벽(회색 바위) 두 장을 한 번 그려 두고 픽셀마다 찾아 쓴다. 자리는 [면을 따라 잰 px, 땅에서 잰 높이].
 * 한 단 높이마다 밝은 바위 띠가 물결치며 지나, 높은 절벽도 켜켜이 쌓인 것처럼 보인다.
 */
class FaceArt {
  readonly dirt = new Int32Array(FACE_W * FACE_H);
  readonly crag = new Int32Array(FACE_W * FACE_H);
  /** 물에 닿은 턱의 광물 벽. 겉모습에 없으면 null */
  readonly crust: Int32Array | null = null;
  /** 쌓은 벽 칸의 면. 겉모습에 없으면 null */
  readonly built: Int32Array | null = null;
  /** 윗변에서 늘어진 덩굴의 길이(px). 없으면 0 */
  readonly vine = new Uint8Array(FACE_W);

  /** 겉모습(hillLook.ts)이 있으면 그 절벽 빛깔 */
  private readonly soil: readonly number[];
  private readonly rock: readonly number[];
  private readonly boulder: readonly number[];
  private readonly joint: number;

  constructor(side: number, look: HillLook | null = null, readonly ridge?: typeof RIDGE[Ridge], readonly wallTone?: typeof WALL[Ridge]) {
    if (wallTone) this.stack(wallTone, side);
    this.soil = ridge?.dirt ?? look?.cliff.dirt ?? DIRT;
    this.rock = ridge?.rock ?? look?.cliff.rock ?? ROCK;
    this.boulder = ridge?.crag ?? look?.cliff.crag ?? CRAG;
    this.joint = ridge?.joint ?? look?.cliff.joint ?? CRAG_JOINT;
    const masonry = look?.cliff.masonry ?? false;
    const strata = look?.cliff.strata;
    const broken = look?.cliff.broken ? this.broken(side) : null;
    if (look?.cliff.crust) this.crust = this.flow(look.cliff.crust, side);
    if (look?.cliff.built) this.built = this.wall(look.cliff.built, side);
    for (let x = 0; x < FACE_W; x++) {
      if (hash2(x >> 3, side + 70) > 0.8 && hash2(x, side + 71) > 0.35) this.vine[x] = 5 + Math.floor(hash2(x, side + 72) * 12);
      const sway = Math.round(ripple(x, side) * 2.4);
      const width = 4 + Math.round(ripple(x, side + 5) * 1.6);
      for (let z = 0; z < FACE_H; z++) {
        const at = x + z * FACE_W;
        // 한 단마다 지나는 바위 띠(맨 아래 단은 띠 없음)
        const band = z + sway - Math.floor((z + sway) / TERRACE) * TERRACE;
        const tier = Math.floor((z + sway) / TERRACE);
        const ledge = tier > 0 && band < width;
        this.dirt[at] = masonry ? this.ashlar(x, z, side) : ledge ? this.ledge(x, z, band, width, side, this.rock) : tier > 0 && band === TERRACE - 1 ? mul(this.earth(x, z, side), 0.72) : this.earth(x, z, side);
        if (strata) {
          this.dirt[at] = this.layer(x, z + sway * 0.7, strata, 0);
          this.crag[at] = this.layer(x, z + sway * 0.7, strata, side);
          continue;
        }
        this.crag[at] = broken ? broken[at] : ledge ? this.ledge(x, z, band, width, side, [this.boulder[2], this.boulder[0]]) : this.stone(x, z, side);
      }
    }
  }

  /** 크기가 들쭉날쭉한 돌을 층층이 쌓은 담. 층마다 높이 5~6px, 돌의 너비 6~13px */
  private stack({ stone, gap }: typeof WALL[Ridge], side: number) {
    const art = (this.stones = new Int32Array(FACE_W * FACE_H));
    for (let row = 0; row * 6 < FACE_H; row++) {
      for (let x0 = 0, i = 0; x0 < FACE_W; i++) {
        const w = Math.min(FACE_W - x0, 6 + Math.floor(hash2(i, row + side * 61) * 8));
        const base = stone[Math.floor(hash2(i + 7, row + side * 67) * stone.length)];
        for (let k = 0; k < w; k++) {
          for (let n = 0; n < 6 && row * 6 + n < FACE_H; n++) {
            const corner = (k === 1 || k === w - 1) && (n === 1 || n === 5);
            let c = k === 0 || n === 0 || corner ? gap : n === 5 ? mul(base, 1.16) : n === 1 || k === w - 1 ? mul(base, 0.84) : base;
            if (c === base && hash2(x0 + k, row * 6 + n + side) > 0.9) c = mul(base, 0.92);
            art[x0 + k + (row * 6 + n) * FACE_W] = c;
          }
        }
        x0 += w;
      }
    }
  }
  private stones: Int32Array | null = null;

  /** 돌담 면의 한 픽셀: 갓돌, 담쟁이와 잔꽃, 얇은 눈 */
  masonry(along: number, z: number, down: number, up: number, side: number, snow: boolean) {
    const x = ((along % FACE_W) + FACE_W) % FACE_W;
    const tone = this.wallTone!;
    const clump = ripple(along * 0.55, side + 90) + ripple(along * 1.7, side + 91) * 0.5;
    const hang = clump > 0.15 ? 4 + (clump - 0.15) * 15 + hash2(along >> 1, side + 92) * 4 : 0;
    if (down < hang && up > 0) {
      const h = hash2(along, down + side * 13);
      if (hash2(along >> 1, (down >> 1) + side * 29) > 0.93) return BLOOMS[Math.floor(hash2(along >> 1, (down >> 1) + 5) * 3)];
      if (snow && down < 2 && h > 0.35) return SNOW[1];
      return IVY[h < 0.2 ? 0 : down > hang - 2 ? 0 : h < 0.55 ? 1 : h < 0.85 ? 2 : 3];
    }
    if (down < 4) {
      if (snow && down < 2 && ripple(along * 0.8, side + 95) > -0.35) return SNOW[down];
      const joint = x % 11 === 0;
      return down === 3 ? mul(tone.gap, 0.9) : joint ? tone.gap : down === 0 ? mul(tone.cap, 1.1) : down === 2 ? mul(tone.cap, 0.82) : tone.cap;
    }
    const c = this.stones![x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
    if (up < 3 && hash2(along >> 1, up + side * 7) > 0.35 + up * 0.18) return IVY[1 + (along & 1)];
    return up < 2 ? mul(c, 0.8) : c;
  }

  private ledge(x: number, z: number, band: number, width: number, side: number, colors: readonly number[]) {
    if (band === width - 1) return mul(colors[0], 1.16);
    if (band === 0) return mul(colors[1], 0.66);
    return hash2(x >> 2, z + side * 9) > 0.86 ? mul(colors[1], 0.82) : colors[hash2(x >> 1, z) > 0.6 ? 1 : 0];
  }

  private earth(x: number, z: number, side: number) {
    const row = Math.floor(z / 5);
    const shift = Math.floor(hash2(row, side + 40) * 8);
    const stone = Math.floor((x + shift) / 8);
    const inX = x + shift - stone * 8;
    const inZ = z - row * 5;
    if (hash2(stone % (FACE_W / 8), row * 3 + side) > 0.66 && inX > 0 && inX < 7 && !((inX === 1 || inX === 6) && (inZ < 1 || inZ >= 4))) {
      return inZ >= 4 ? mul(this.rock[0], 1.1) : inZ < 1 ? mul(this.rock[1], 0.84) : this.rock[hash2(x, z) > 0.8 ? 1 : 0];
    }
    return this.soil[Math.floor(hash2(x >> 1, Math.floor(z / 2) + side * 5) * this.soil.length)];
  }

  /** 지층 한 픽셀: 두께가 제각각인 가로 줄. cracks가 있으면 세로로도 깊게 갈라진 바위벽이다. */
  private layer(x: number, at: number, strata: readonly number[], cracks: number) {
    const z = at + 24;
    const pair = Math.floor(z / 9);
    const cut = pair * 9 + 3 + Math.floor(hash2(pair, 451) * 4);
    const row = pair * 2 + (z >= cut ? 1 : 0);
    const from = z >= cut ? cut : pair * 9;
    const to = z >= cut ? pair * 9 + 9 : cut;
    let c = strata[Math.floor(hash2(row, 97) * strata.length)];
    if (cracks) {
      const inX = (x + Math.floor(hash2(x >> 5, cracks + 60) * 9)) % 16;
      if (inX === 0) return this.joint;
      if (inX === 1) c = mul(c, 1.14);
      else if (inX > 12) c = mul(c, 0.86);
    }
    if (z >= to - 1) return mul(c, 1.14);
    if (z < from + 1) return mul(c, 0.74);
    return hash2(x >> 1, Math.floor(z) + 7) > 0.9 ? mul(c, 0.88) : c;
  }

  /**
   * 깨진 자연 바위: 크기가 제각각인 모난 조각들이 비스듬히 맞물린다. 조각마다 왼쪽 위가 밝고 오른쪽 아래가 어두우며, 금은 어두운 쪽에만 군데군데 있다.
   * 세로로도 FACE_H마다 되풀이되어, 하늘 섬의 긴 밑동에 이음매가 없다.
   */
  private broken(side: number) {
    const art = new Int32Array(FACE_W * FACE_H);
    const wide = 16;
    const tall = 18;
    const cols = FACE_W / wide;
    const rows = FACE_H / tall;
    // 조각마다 [가로 자리, 세로 자리, 기울기]. 픽셀마다 난수를 다시 뽑으면 100ms 넘게 멈춘다.
    const spots = Array.from({ length: cols * rows }, (_, at) => {
      const key = at + side * 977;
      return [(0.1 + hash2(key, 601) * 0.8) * wide, (0.1 + hash2(key, 602) * 0.8) * tall, hash2(key, 603) * 0.9 - 0.2];
    });
    for (let z = 0; z < FACE_H; z++) {
      for (let x = 0; x < FACE_W; x++) {
        const i0 = Math.floor(x / wide);
        const j0 = Math.floor(z / tall);
        let near = Infinity;
        let next = Infinity;
        let one = 0;
        let dx = 0;
        let dz = 0;
        for (let j = j0 - 1; j <= j0 + 1; j++) {
          for (let i = i0 - 2; i <= i0 + 2; i++) {
            const at = ((i + cols) % cols) + ((j + rows) % rows) * cols;
            const spot = spots[at];
            // 조각은 세로로 길고 저마다 다르게 기운다.
            const ez = z - j * tall - spot[1];
            const ex = x - i * wide - spot[0] + ez * spot[2];
            const d = Math.abs(ex) + Math.abs(ez) * 0.55 + Math.max(Math.abs(ex) * 0.5, Math.abs(ez) * 0.4);
            if (d < near) {
              next = near;
              near = d;
              one = at + side * 977;
              dx = ex;
              dz = ez;
            } else if (d < next) next = d;
          }
        }
        let c = this.boulder[Math.floor(hash2(one, 604) * this.boulder.length)];
        const lit = dz * 0.9 - dx;
        c = mul(c, lit > 7 ? 1.1 : lit > 0 ? 1.02 : lit > -7 ? 0.93 : 0.84);
        if (next - near < 1.5) c = lit > 1 ? mul(c, 1.07) : hash2(one, 605) > 0.3 ? mix(c, this.joint, 0.62) : mul(c, 0.9);
        // 결을 따라 난 잔금
        else if (hash2(one, 606) > 0.55 && Math.abs(dx - dz * 0.35 - 2) < 0.5 && dz < 3) c = mul(c, 0.87);
        art[x + z * FACE_W] = hash2(x, z + side * 3) > 0.94 ? mul(c, 0.93) : c;
      }
    }
    return art;
  }

  /** 광물이 흘러내려 굳은 벽: 윗변은 둥근 혹이 이어지고, 길이가 제각각인 굵은 줄기가 드리워지며, 줄기 사이와 밑은 누렇게 물들었다. */
  private flow(tones: readonly number[], side: number) {
    const art = new Int32Array(FACE_W * FACE_H);
    // 줄기마다 [왼쪽 끝, 너비]
    const drips: [number, number][] = [];
    for (let x = 0; x < FACE_W; ) {
      const w = Math.min(FACE_W - x, 4 + Math.floor(hash2(x, side + 640) * 5));
      drips.push([x, w]);
      x += w;
    }
    for (const [from, w] of drips) {
      for (let z = 0; z < FACE_H; z++) {
        const tier = Math.floor(z / TERRACE);
        const down = TERRACE - 1 - (z - tier * TERRACE);
        const key = from + tier * FACE_W;
        const long = 7 + Math.floor(hash2(key, side + 641) * 8);
        for (let k = 0; k < w; k++) {
          const round = Math.abs((k + 0.5) / w - 0.5) * 2;
          const tip = long - round * round * 3.5;
          const x = from + k;
          let c: number;
          if (down < tip) {
            // 줄기: 왼쪽이 밝고 오른쪽 골이 어둡다. 아래로 갈수록 누렇다.
            const aged = down / TERRACE + hash2(from, side + 642) * 0.35;
            c = aged < 0.45 ? tones[1] : aged < 0.85 ? mix(tones[1], tones[2], 0.7) : tones[2];
            if (k === 0) c = mix(c, tones[0], 0.75);
            else if (k === w - 1) c = mix(c, tones[3], 0.75);
            if (down > tip - 1.5) c = tones[3];
          } else {
            // 줄기 뒤의 벽: 켜켜이 굳은 가로 결
            c = (down + Math.round(ripple(x, side + 9) * 1.5)) % 4 === 0 ? tones[3] : mix(tones[3], tones[4], 0.6);
            if (down < tip + 2) c = mul(tones[4], 0.86);
          }
          art[x + z * FACE_W] = hash2(x, z + side * 5) > 0.93 ? mul(c, 0.95) : c;
        }
      }
    }
    return art;
  }

  /** 쌓은 벽 칸의 면: 나무껍질은 굵기가 제각각인 세로 골이 비스듬히 흐르고, 돌벽은 단마다 두 줄로 어긋나게 쌓은 돌이다. */
  private wall({ kind, colors, joint }: NonNullable<HillLook['cliff']['built']>, side: number) {
    const art = new Int32Array(FACE_W * FACE_H);
    if (kind === 'bark') {
      // 골과 골 사이의 껍질 줄마다 [왼쪽 끝, 너비]
      const ribs: [number, number][] = [];
      for (let x = 0; x < FACE_W; ) {
        const w = Math.min(FACE_W - x, 5 + Math.floor(hash2(x, side + 660) * 7));
        ribs.push([x, w]);
        x += w;
      }
      for (let z = 0; z < FACE_H; z++) {
        const lean = Math.round(ripple(z * 2 + side * 40, 61) * 2.2);
        for (const [from, w] of ribs) {
          const base = colors[Math.floor(hash2(from, side + 661) * colors.length)];
          // 껍질 줄은 군데군데 가로로 갈라진다.
          const crack = hash2(from, Math.floor((z + from * 3) / 13) + side * 41) > 0.62 && (z + from * 3) % 13 < 1;
          for (let k = 0; k < w; k++) {
            const x = (from + k + lean + FACE_W) % FACE_W;
            let c = k === 0 ? joint : k === 1 ? mul(base, 1.16) : k >= w - 2 ? mul(base, 0.8) : base;
            if (crack && k) c = mix(c, joint, 0.6);
            art[x + z * FACE_W] = hash2(x >> 1, (z >> 2) + side * 23) > 0.86 ? mul(c, 0.9) : c;
          }
        }
      }
      return art;
    }
    for (let z = 0; z < FACE_H; z++) {
      const row = Math.floor(z / 9);
      const inZ = z - row * 9;
      for (let x = 0; x < FACE_W; x++) {
        const at = (x + (row & 1) * 8 + side * 5) % FACE_W;
        const block = Math.floor(at / 16);
        const inX = at - block * 16;
        const one = hash2(block + side * 47, row + 311);
        let c = colors[Math.floor(((one * 71.3) % 1) * colors.length)];
        if (inX === 0 || inZ === 0) c = joint;
        else if (one > 0.95) c = mul(joint, 0.8);
        else if (inZ === 8) c = mul(c, 1.12);
        else if (inX === 15 || inZ === 1) c = mul(c, 0.87);
        else if (hash2(x, z + side * 3) > 0.92) c = mul(c, 0.91);
        art[x + z * FACE_W] = c;
      }
    }
    return art;
  }

  /** 네모난 돌을 어긋나게 쌓은 벽: 한 단(18px)에 두 줄. 군데군데 빠진 돌과 이끼 */
  private ashlar(x: number, z: number, side: number) {
    const row = Math.floor(z / 9);
    const at = (x + (row & 1) * 8 + side * 5) % FACE_W;
    const block = Math.floor(at / 16);
    const inX = at - block * 16;
    const inZ = z - row * 9;
    const one = hash2(block + side * 31, row + 211);
    if (inX === 0 || inZ === 0) return this.joint;
    if (one > 0.93) return mul(this.joint, inZ === 8 ? 0.7 : 0.86);
    const c = this.soil[Math.floor(((one * 89.7) % 1) * this.soil.length)];
    if (inZ === 8) return mul(c, 1.13);
    if (inX === 15 || inZ === 1) return mul(c, 0.86);
    if (hash2(x >> 2, (z >> 1) + side * 19) > 0.9) return mix(c, 0x5f7a3c, 0.55);
    return hash2(x, z + side * 3) > 0.92 ? mul(c, 0.9) : c;
  }

  /** 크기가 들쭉날쭉한 바윗덩이: 세로로 금이 가고 윗면이 밝다. */
  private stone(x: number, z: number, side: number) {
    const row = Math.floor(z / 9);
    const shift = row * 7 + side * 3;
    const block = Math.floor((x + shift) / 16) % (FACE_W / 16);
    const lean = Math.floor((z - row * 9) / 4);
    const inX = (x + shift + lean) % 16;
    const cut = 5 + Math.floor(hash2(block, row + side * 11) * 7);
    const inZ = z - row * 9 + (hash2(block, row + side * 11 + 5) > 0.5 ? 1 : 0);
    if (inX === 0 || inX === cut || inZ <= 0) return this.joint;
    const c = this.boulder[Math.floor(hash2(block * 2 + (inX > cut ? 1 : 0), row + side * 17) * this.boulder.length)];
    if (inZ >= 8) return mul(c, 1.16);
    if (inX === 1 || inX === cut + 1) return mul(c, 1.08);
    return hash2(x, z + side * 3) > 0.9 ? mul(c, 0.86) : c;
  }
}

/** 겉모습마다 앞 왼쪽 면과 앞 오른쪽 면 */
const FACES = new Map<string, FaceArt[]>();

export function facesOf(look?: HillLookId, ridge?: Ridge, cliff: CliffKind = 'crag') {
  const key = (ridge && cliff + ridge) ?? look ?? '';
  let faces = FACES.get(key);
  if (!faces) {
    const art = look ? HILL_LOOKS[look] : null;
    const palette = ridge && RIDGE[ridge];
    FACES.set(key, (faces = [1, 2].map((side) => new FaceArt(side, art, palette, ridge && cliff === 'wall' ? WALL[ridge] : undefined))));
  }
  return faces;
}

/** 월드 자리마다 바위벽이 되는 정도(0~1, 몇 칸 크기로 부드럽게 바뀜) */
export function cragAt(x: number, y: number) {
  const gx = x / 5 + 40;
  const gy = y / 5 + 40;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const u = ease(gx - x0);
  const v = ease(gy - y0);
  const at = (i: number, j: number) => hash2(x0 + i + 907, y0 + j);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/**
 * 절벽 면의 한 픽셀. along: 면을 따라 잰 px, z: 땅에서 잰 높이 px, down: 윗변에서 내려온 px, up: 아랫변에서 올라온 px, crag: 바위벽인 자리.
 * 위쪽 몇 px은 풀(눈이 쌓인 맵은 눈)이 들쭉날쭉 내려온다. deep(눈이 깊은 맵)이면 두꺼운 눈과 고드름이고 바위 빛깔도 차다.
 */
export function face(art: FaceArt, along: number, z: number, down: number, up: number, side: number, snow: boolean, crag: boolean, deep: boolean, look: HillLook | null, wet = false, built = false) {
  if (art.wallTone) return art.masonry(along, z, down, up, side, snow);
  const x = ((along % FACE_W) + FACE_W) % FACE_W;
  if (wet && art.crust) {
    const c = art.crust[x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
    return down < 2 ? mix(c, look!.cliff.crust![0], down ? 0.5 : 0.9) : up < 2 ? mul(c, 0.86) : c;
  }
  if (deep) {
    const cap = 4 + Math.round((ripple(x, side + 21) + 1) * 1.6) + (hash2(along >> 1, side * 7 + 3) > 0.6 ? 1 : 0);
    if (down < cap) return DEEP_CAP[down < cap - 3 ? 0 : down < cap - 1 ? 1 : 2];
    if (down < cap + art.vine[x] - 4 && up > 3) return ICICLE[Math.floor(hash2(x, down >> 1) * ICICLE.length)];
    const bare = (crag ? art.crag : art.dirt)[x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
    // 발치에 쌓인 눈
    if (up < 2 + Math.round(ripple(x, side + 33) + 1)) return DEEP_CAP[up ? 1 : 2];
    return mix(down < cap + 2 ? mul(bare, 0.78) : bare, 0x8ea2bb, 0.22);
  }
  const tuft = 2 + Math.floor(hash2(along >> 1, side * 7 + 3) * 3);
  if (built && art.built) {
    if (snow && down < tuft - 1) return SNOW[down ? 1 : 0];
    if (down < 2) return down ? mul(look!.cliff.built!.cap, 0.82) : look!.cliff.built!.cap;
    const c = art.built[x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
    return down < 4 || up < 2 ? mul(c, 0.78) : c;
  }
  if (snow && down < tuft - 1) return SNOW[down ? 1 : 0];
  const tones = art.ridge ?? (look?.street ? RIDGE[snow ? 'winter' : 'autumn'] : null);
  const grass = tones?.tuft ?? look?.cliff.tuft ?? TUFT;
  if (down < tuft) return grass[Math.floor(hash2(along, down + side * 13) * grass.length)];
  const vine = look && !look.cliff.vine ? null : tones?.vine ?? look?.cliff.vine ?? VINE;
  if (tones && vine && up > 3 && down < art.vine[x & ~1]) {
    const lit = ((x + (down >> 1)) & 1) === 0;
    return vine[lit ? (down % 4 === 0 ? 2 : 1) : 0];
  }
  if (!tones && vine && down < art.vine[x] && up > 3) return vine[Math.floor(hash2(x, down) * vine.length)];
  let c = (crag ? art.crag : art.dirt)[x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
  if (down < tuft + 2) c = mul(c, 0.8);
  return up < 2 ? mul(c, 0.78) : c;
}

const STILT = [0x5a3d28, 0x7a5638, 0x946b46, 0x6b4a30] as const;
/** 물 위에 말뚝을 박은 나무 마루의 앞면: 널 끝, 가로보, 반 칸마다 선 말뚝, 그 사이 어두운 물 */
function stilts(along: number, down: number, up: number): number {
  if (down < 3) return along % 4 === 0 ? STILT[0] : down ? 0xa67a50 : 0xc79a6a;
  if (down < 6) return down === 3 ? 0x4a3222 : along % 32 === 9 ? STILT[0] : 0x84603e;
  const x = along & 15;
  if (x < 4) return up < 2 ? 0x3c3a34 : mul(STILT[x === 0 ? 3 : x === 1 ? 2 : x === 2 ? 1 : 0], down === 6 ? 0.7 : 1);
  if (up < 1) return hash2(along >> 1, 3) > 0.4 ? 0x9cc7d0 : 0x3d7089;
  return hash2(along >> 2, down) > 0.9 ? 0x35627a : down < 9 ? 0x1d3646 : 0x28495c;
}

/** 물 위의 돌판(HillLook.slab)이 물에서 떠 있는 높이(px). 0단의 바닥도 이만큼 옆면이 보인다. */
export const SLAB_DROP = 8;
/** 돌판의 옆면 한 픽셀. down: 윗변에서 내려온 px, thick: 옆면의 높이. 밝은 윗돌 아래로 두 칸 너비의 큰 돌이 이어지고, 한 단 넘게 높으면 놋쇠 띠가 지난다. 물에 닿는 두 줄은 젖어 어둡다. */
export function slabSide(look: HillLook, along: number, down: number, thick: number) {
  if (look.cliff.side) return look.cliff.side(along, down);
  const { colors, joint, cap } = look.cliff.built!;
  if (down < 1) return cap;
  if (down < 4) return mul(cap, down < 3 ? 0.62 : 0.5);
  if (down === 4) return joint;
  const course = Math.floor((down - 5) / 11);
  const at = along + (course & 1) * 16 + 4096;
  const stone = colors[Math.floor(hash2(at >> 5, course + 3) * colors.length)];
  if (thick > 20 && course === 0 && down > 10 && down < 14) return down === 11 ? 0x857a52 : at % 32 === 6 ? 0x2c2a20 : 0x5a5439;
  let c = at % 32 === 0 || (down - 5) % 11 === 10 ? joint : stone;
  if (hash2(along >> 1, down) > 0.93) c = mul(c, 0.9);
  return thick - down <= 2 ? mul(c, 0.55) : mul(c, 1 - Math.min(0.22, down * 0.008));
}

/** 폭포 한 픽셀: 세로로 흐르는 물줄기, 맨 위는 물마루, 맨 아래는 물거품 */
export function fall(along: number, z: number, down: number, up: number, tones: readonly number[] = FALL) {
  if (down < 2) return tones[2];
  if (up < 3 + Math.floor(hash2(along, 5) * 4)) return hash2(along, z) > 0.3 ? 0xf4fbff : tones[1];
  const streak = Math.floor(hash2(along, 91 + Math.floor((z + hash2(along, 7) * 12) / 14)) * tones.length);
  return tones[streak];
}

/** 하늘에 뜬 섬 하나: 이 보기에서 화면 가로 범위와 밑면 깊이 */
interface Isle {
  id: number;
  mid: number;
  half: number;
  /** 가운데 밑면이 내려오는 만큼(px) */
  drop: number;
  /** 가장 낮은 단 */
  low: number;
}

/** 땅 칸마다 그 칸이 든 섬(다리는 빼고 이어진 칸들). 열쇠는 월드 칸 번호다. */
function islesOf(view: HillView) {
  const { size } = view.hill;
  const found = new Map<number, Isle>();
  for (let start = 0; start < size * size; start++) {
    const first = view.at(start % size, Math.floor(start / size));
    if (!first || first.hollow || found.has(first.x + first.y * size)) continue;
    const isle: Isle = { id: first.x * 7 + first.y, mid: 0, half: 0, drop: 0, low: MAX_LEVEL };
    let x0 = Infinity;
    let x1 = -Infinity;
    let id = Infinity;
    const todo = [first];
    found.set(first.x + first.y * size, isle);
    while (todo.length) {
      const c = todo.pop()!;
      const p = projectView(c.vx, c.vy);
      x0 = Math.min(x0, p.x - 16);
      x1 = Math.max(x1, p.x + 16);
      id = Math.min(id, c.x + c.y * size);
      isle.low = Math.min(isle.low, c.level);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = view.at(c.vx + dx, c.vy + dy);
        if (!n || n.hollow || found.has(n.x + n.y * size)) continue;
        found.set(n.x + n.y * size, isle);
        todo.push(n);
      }
    }
    isle.id = id;
    isle.mid = (x0 + x1) / 2;
    isle.half = (x1 - x0) / 2;
    isle.drop = Math.max(16, Math.min(78, isle.half * 0.62));
  }
  return found;
}

/** 섬 안에 갇힌 빈 칸(바깥 하늘과 이어지지 않은 구멍)의 보기 칸 번호. 그 둘레는 밑면을 짧게 그려 구멍 아래 구름이 보이게 한다(2026-12-22 하늘 폭포의 구름 웅덩이). */
function holesOf(view: HillView) {
  const { size } = view.hill;
  const open = (vx: number, vy: number) => {
    const c = view.at(vx, vy);
    return !c || c.hollow;
  };
  const sky = new Set<number>();
  const todo: number[] = [];
  for (let k = 0; k < size; k++) for (const [vx, vy] of [[k, 0], [k, size - 1], [0, k], [size - 1, k]]) if (open(vx, vy) && !sky.has(vx + vy * size)) sky.add(vx + vy * size), todo.push(vx + vy * size);
  while (todo.length) {
    const k = todo.pop()!;
    const vx = k % size;
    const vy = (k - vx) / size;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = vx + dx;
      const y = vy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size || sky.has(x + y * size) || !open(x, y)) continue;
      sky.add(x + y * size);
      todo.push(x + y * size);
    }
  }
  const holes = new Set<number>();
  for (let k = 0; k < size * size; k++) if (!sky.has(k) && open(k % size, Math.floor(k / size))) holes.add(k);
  return holes;
}

/** 섬 사이 빈 하늘의 뭉게구름: 투명한 픽셀에만 칠해 섬 뒤에 깔린다. 바닥 그림에 같이 구우므로 매 프레임 비용은 없다. */
function* paintClouds(dst: Uint32Array, W: number, H: number, tones: readonly number[], pack: (c: number) => number, left: number): Generator<void, void, void> {
  const GAP_X = 236;
  const GAP_Y = 118;
  for (let j = 0; j * GAP_Y < H; j++) {
    for (let i = 0; i * GAP_X < W; i++) {
      if (hash2(i + 5, j + 17) < 0.3) continue;
      const wide = 30 + hash2(i, j + 31) * 40;
      const cx = Math.round((i + 0.2 + hash2(i + 3, j) * 0.6) * GAP_X + (j & 1) * 90);
      const cy = Math.round((j + 0.3 + hash2(i, j + 3) * 0.5) * GAP_Y);
      if (cx - wide - 16 < 0 || cx + wide + 16 > W || cy - 34 < 0 || cy + 8 > H) continue;
      // 둥근 덩이를 이웃끼리 겹치게 한 줄로 놓고(가운데가 크다) 밑은 납작하다.
      const count = 4 + Math.floor(wide / 16);
      const puffs = Array.from({ length: count }, (_, k) => {
        const at = (k / (count - 1)) * 2 - 1;
        return { x: cx + at * wide, r: Math.max(wide / (count - 1) + 3, (13 + hash2(i * 9 + k, j) * 11) * (1 - Math.abs(at) * 0.62)) };
      });
      for (let y = cy - 34; y <= cy + 4; y++) {
        for (let x = Math.floor(cx - wide - 14); x <= cx + wide + 14; x++) {
          if (x < 0 || x >= W || dst[x + y * W] >>> 24) continue;
          let inside = -1;
          for (const { x: px, r } of puffs) {
            const dy = (y - (cy - r * 0.55)) * 1.15;
            const d = 1 - Math.hypot(x - px, dy) / r;
            if (d > inside) inside = d;
          }
          if (inside < 0 || y > cy + 1) continue;
          const low = (y - (cy - 24)) / 25;
          const tone = low > 0.9 ? 2 : low > 0.62 + (hash2((x + left) >> 2, y >> 1) - 0.5) * 0.2 ? 1 : 0;
          dst[x + y * W] = pack(tones[inside < 0.07 ? Math.min(2, tone + 1) : tone]);
        }
      }
      if (i % 4 === 3) yield;
    }
  }
}

/**
 * canvas(평평하게 칠한 바닥, 왼쪽 끝 = 월드 left)에 view의 언덕을 칠하고 가리는 칸 그림 모음을 돌려준다. shaders는 그 바닥을 칠한 무늬, snow는 눈이 쌓인 맵이다.
 * bare면 맵의 테두리에 바탕 타일의 옆면을 남기지 않는다(바깥 땅이 이어지는 맵, outlandArt.ts가 벼랑을 그림).
 * flush면 맵 밖이 맵의 끝과 같은 높이로 이어진다(outland.ts flat): 맵 끝의 앞 변에 절벽을 그리지 않고, 뒤 변을 벼랑 끝처럼 밝히지 않는다.
 * brim은 월드 칸이 바깥의 넓은 물인지(outland.ts outlandBrim). 맵의 물과 바깥 물 사이를 4픽셀 틈 없이 잇는다.
 * yield마다 몇 ms씩 나눠 칠한다(FloorBaker).
 */
export function* paintHillSteps(canvas: HTMLCanvasElement, left: number, view: HillView, { ground: shader, over = shader, field }: FloorShaders, snow: boolean, deep = false, lookId?: HillLookId, bare = false, brim: ((x: number, y: number) => boolean) | null = null, built: Uint8Array | null = null, flush = false, walls: StormWalls | null = null, ridge: CliffKind | null = null): Generator<void, HillCovers, void> {
  const look = lookId ? HILL_LOOKS[lookId] : null;
  const stairStone = field?.risers ?? look?.stairs ?? STONE;
  const season = snow ? 'winter' : 'autumn';
  const falls = ridge ? RIDGE[season].fall : look?.water.fall;
  const stream = ridge ? RIDGE[season].water : null;
  const { size } = view.hill;
  const back = (4 - view.r) % 4;
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  // 한 장을 한 번에 읽고 쓰면 30ms 넘게 멈춰 띠로 나눈다. 첫 1픽셀은 밀린 그리기를 먼저 끝내게 한다.
  ctx.getImageData(0, 0, 1, 1);
  yield;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  for (let y = 0; y < H; y += STRIP) {
    dst.set(new Uint32Array(ctx.getImageData(0, y, W, Math.min(STRIP, H - y)).data.buffer), y * W);
    yield;
  }
  const src = dst.slice();
  yield;

  // 가리는 칸 그림 모음: 깊이가 같고 나란한 칸을 묶은 뒤, 높이가 같은 묶음끼리 줄을 짓는다.
  const runs: HillCover[] = [];
  const runOf = new Map<number, HillCover>();
  for (let sum = 0; sum <= (size - 1) * 2; sum++) {
    let run: HillCover | null = null;
    for (let vx = Math.max(0, sum - size + 1); vx <= Math.min(size - 1, sum); vx++) {
      const c = view.at(vx, sum - vx);
      const key = c ? c.x + c.y * size : -1;
      if (!c || !view.covers.has(key)) {
        run = null;
        continue;
      }
      const p = projectView(c.vx, c.vy);
      const top = view.top(c);
      if (!run || run.cells.length === RUN) runs.push((run = { cells: [], sx: 0, sy: 0, w: 0, h: 0, left: p.x - 16, top: p.y }));
      run.cells.push({ x: c.x, y: c.y });
      run.w += TILE_W;
      // 흔들다리는 난간과 말뚝이 바닥 위로 솟는다.
      const up = c.deck ? top + POST_UP : top;
      run.h = Math.max(run.h, TILE_H + up);
      run.top = Math.min(run.top, p.y - up);
      runOf.set(key, run);
    }
  }
  let sheetX = 0;
  let sheetY = 0;
  let rowH = 0;
  for (const run of [...runs].sort((a, b) => b.h - a.h)) {
    if (sheetX + run.w > SHEET_W) {
      sheetX = 0;
      sheetY += rowH;
      rowH = 0;
    }
    run.sx = sheetX;
    run.sy = sheetY;
    sheetX += run.w;
    rowH = Math.max(rowH, run.h);
  }
  const sheet = new ImageData(SHEET_W, Math.max(1, sheetY + rowH));
  const cut = new Uint32Array(sheet.data.buffer);
  yield;
  const faces = facesOf(lookId, ridge ? season : undefined, ridge ?? undefined);
  yield;

  const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;
  const unpack = (p: number) => ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255);

  /** 변 너머 칸이 이 칸 변보다 얼마나 높은지(px, 보기 축 자리 u, v) */
  const rise = (c: HillViewCell, nx: number, ny: number, u: number, v: number, nu: number, nv: number) => {
    const n = view.at(c.vx + nx, c.vy + ny);
    return (n ? view.height(n, nu, nv) : 0) - view.height(c, u, v);
  };

  /** 뒤의 높은 절벽이 이 칸에 드리우는 그늘(밝기 배수) */
  const shadow = (c: HillViewCell, u: number, v: number) => {
    let f = 1;
    if (v < 0.2 && rise(c, 0, -1, u, v, u, 1) > 4) f *= 0.76 + v * 1.2;
    const right = rise(c, -1, 0, u, v, 1, v);
    if (right > 4) {
      // 빛이 왼쪽 위에서 와서 앞 오른쪽 면 아래로 그림자가 진다(높은 절벽이면 더 길게).
      const reach = 0.3 * Math.min(3, right / TERRACE);
      if (u < reach) f *= 0.76;
      else if (u < reach + 0.08) f *= 0.88;
    }
    return f;
  };

  let t0 = performance.now();
  const late = () => {
    if (performance.now() - t0 < STEP_MS) return false;
    return true;
  };

  // 하늘에 뜬 섬: 평평한 바닥 그림에서 0단의 윗면만 남기고 지운다(높은 칸은 아래에서 다시 칠하고, 섬 둘레는 hang이 밑면을 그린다).
  const isles = look?.sky ? islesOf(view) : null;
  const holes = isles ? holesOf(view) : null;
  if (isles) {
    dst.fill(0);
    for (let k = 0; k < size * size; k++) {
      const c = view.at(k % size, Math.floor(k / size));
      if (!c || c.hollow || view.floorTop(c) > 0) continue;
      const p = projectView(c.vx, c.vy);
      for (let col = 0; col < TILE_W; col++) {
        const r0 = Math.floor(Math.abs(col - 15.5) / 2 + 0.5);
        const X = p.x - left - 16 + col;
        for (let row = r0; row < TILE_H - r0; row++) dst[X + (p.y + row) * W] = src[X + (p.y + row) * W];
      }
    }
    yield;
    t0 = performance.now();
  }

  // 바깥 땅이 이어지는 맵: 0단에 칸이 없는 픽셀(바탕 타일의 옆면과 밖으로 나온 풀)을 지운다. 맵 가장자리 칸만 훑는다.
  if (bare) {
    const back = (4 - view.r) % 4;
    const brimAt = (vx: number, vy: number) => {
      const { x, y } = turnPoint(vx, vy, back, size - 1);
      return brim!(x, y);
    };
    for (let k = 0; k < size * size; k++) {
      const vx = k % size;
      const vy = Math.floor(k / size);
      if (!view.at(vx, vy) || (view.at(vx - 1, vy) && view.at(vx + 1, vy) && view.at(vx, vy - 1) && view.at(vx, vy + 1))) continue;
      const p = projectView(vx, vy);
      for (let Y = Math.max(0, p.y - 10); Y < p.y + TILE_H + 18 && Y < H; Y++) {
        for (let X = Math.max(0, p.x - left - 18); X < p.x - left + 18 && X < W; X++) {
          const u = (X + left + 0.5 - ORIGIN_X) / 16;
          const v = (Y + 0.5 - ORIGIN_Y) / 8;
          const lx = Math.floor((u + v) / 2);
          const ly = Math.floor((v - u) / 2);
          const l = view.at(lx, ly);
          if (!brim) {
            if (!l) dst[X + Y * W] = 0;
            continue;
          }
          if (l && !l.water) continue;
          // 물 윗면은 땅보다 4픽셀 낮다. 그 높이에서 본 칸
          const w = v - 0.5;
          const ax = Math.floor((u + w) / 2);
          const ay = Math.floor((w - u) / 2);
          const a = view.at(ax, ay);
          // 맵 물의 뒤쪽 띠는 비워 바깥 물이나 바깥 땅의 둑이 보이게 하고, 앞쪽 띠는 바깥 물 위로 남긴다.
          if (l ? a : a?.water && brimAt(lx, ly)) continue;
          dst[X + Y * W] = 0;
        }
      }
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
    yield;
    t0 = performance.now();
  }

  // 눈이 깊은 맵과 겉모습을 정한 맵: 바탕 타일 둘레에 남은 풀도 그 맵의 빛깔이다(맵 가장자리 칸만 훑는다).
  const rim = deep ? DEEP_CAP : look?.rim;
  if (rim && !isles) {
    for (let k = 0; k < size * size; k++) {
      const vx = k % size;
      const vy = Math.floor(k / size);
      const edge = view.at(vx, vy);
      if (!edge || (view.at(vx - 1, vy) && view.at(vx + 1, vy) && view.at(vx, vy - 1) && view.at(vx, vy + 1))) continue;
      const p = projectView(vx, vy);
      for (let Y = Math.max(0, p.y - 10); Y < p.y + TILE_H + 10 && Y < H; Y++) {
        for (let X = Math.max(0, p.x - left - 18); X < p.x - left + 18 && X < W; X++) {
          const c = dst[X + Y * W];
          if (!(c >>> 24)) continue;
          const g = (c >> 8) & 255;
          if (look) {
            // 칸 윗면은 이미 그 맵의 무늬라 밖으로 나온 풀 끝만 바꾼다.
            const u = (X + left + 0.5 - ORIGIN_X) / 16;
            const v = (Y + 0.5 - ORIGIN_Y) / 8;
            const over = view.at(Math.floor((u + v) / 2), Math.floor((v - u) / 2));
            if (look.openSea && edge.water) {
              // 물 윗면은 땅보다 4픽셀 낮다. 그 높이에 칸이 없으면 물 타일의 옆면이다.
              if (over && !over.water) continue;
              const w = v - 0.5;
              if (!view.at(Math.floor((u + w) / 2), Math.floor((w - u) / 2))) dst[X + Y * W] = 0;
              continue;
            }
            if (over) continue;
          }
          if (g > (c & 255) + 16 && g > ((c >> 16) & 255) + 24) dst[X + Y * W] = pack(g > 150 ? rim[0] : rim[1]);
        }
      }
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
    yield;
    t0 = performance.now();
  }

  // 1. 낮은 땅(0단)에 지는 그늘
  for (let vy = 0; vy < size; vy++) {
    for (let vx = 0; vx < size; vx++) {
      const c = view.at(vx, vy);
      if (!c || c.hollow || view.floorTop(c) > 0) continue;
      const a = view.at(vx - 1, vy);
      const b = view.at(vx, vy - 1);
      if (!(a && view.floorTop(a)) && !(b && view.floorTop(b))) continue;
      const p = projectView(vx, vy);
      for (let col = 0; col < TILE_W; col++) {
        const sx = col - 15.5;
        const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
        const X = p.x - left - 16 + col;
        for (let row = r0; row < TILE_H - r0; row++) {
          const u = (sx / 16 + (row + 0.5) / 8) / 2;
          const v = ((row + 0.5) / 8 - sx / 16) / 2;
          const f = shadow(c, u, v);
          if (f === 1) continue;
          const at = X + (p.y + row) * W;
          dst[at] = pack(mul(unpack(src[at]), f));
        }
      }
    }
    if (late()) {
      yield;
      t0 = performance.now();
    }
  }

  type Put = (col: number, Y: number, rgb: number) => void;
  /** 천연 돌다리 한 칸: 물에 지는 그늘, 땅과 같은 무늬의 윗면, 앞쪽 옆면의 바위 아치(두 끝으로 갈수록 두꺼움) */
  const paintArch = (c: HillViewCell, put: Put) => {
    const alongU = (view.hill.crossingAxis(c.x, c.y) === 'x') === (view.r % 2 === 0);
    const high = c.deck * TERRACE;
    const p = projectView(c.vx, c.vy);
    const same = (along: number, across: number) => {
      const n = view.at(c.vx + (alongU ? along : across), c.vy + (alongU ? across : along));
      return n?.arch === true && n.deck === c.deck;
    };
    let before = 0;
    let after = 0;
    while (same(-before - 1, 0)) before++;
    while (same(after + 1, 0)) after++;
    const length = before + after + 1;
    const far = !same(0, -1);
    const near = !same(0, 1);
    // 눈은 더 밝아지면 무늬가 뭉개진다.
    const light = field && snow ? 1 : 1 + c.deck * LEVEL_LIGHT;
    // 시작마을의 돌빛으로 칠하는 맵: 윗면은 바닥 무늬가 이어진다.
    const grey = (snow ? TOWN_TONES.snowRocks : TOWN_TONES.rocks)[0];
    const made = field && look?.archBridge && look.archBridge.garden === undefined ? { deck: grey, stone: [grey[4], grey[3], grey[5]], joint: grey[0], cap: grey[6], garden: undefined } : look?.archBridge;
    for (let col = 0; col < TILE_W; col++) {
      const sx = col - 15.5;
      const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
      for (let row = r0; row < TILE_H - r0; row++) {
        const at = p.x - left - 16 + col + (p.y + row - view.floorTop(c)) * W;
        if (dst[at] >>> 24) dst[at] = pack(mul(unpack(dst[at]), 0.62));
      }
      const back2 = (sx > 0) === alongU;
      for (let row = r0; row < TILE_H - r0; row++) {
        const u = (sx / 16 + (row + 0.5) / 8) / 2;
        const v = ((row + 0.5) / 8 - sx / 16) / 2;
        const w = turnPoint(c.vx + u, c.vy + v, back, size);
        let rgb = over(w.x, w.y, p.x - left - 16 + col, p.y + row, back);
        if (made && made.garden === undefined && !field) {
          // 지은 다리의 윗면: 반 칸짜리 판석
          const fx = w.x * 2 - Math.floor(w.x * 2);
          const fy = w.y * 2 - Math.floor(w.y * 2);
          rgb = made.deck[Math.floor(hash2(Math.floor(w.x * 2), Math.floor(w.y * 2) + 5) * made.deck.length)];
          if (fx < 0.09 || fy < 0.09) rgb = mul(rgb, 0.87);
        }
        if (snow && !field) rgb = mix(rgb, FROST, FROST_ALPHA);
        if (far && back2 && row <= r0 + 1) rgb = mul(rgb, row === r0 ? 1.3 : 1.12);
        else if (near && !back2 && row === TILE_H - r0 - 1) rgb = mul(rgb, 1.14);
        put(col, p.y + row - high, mul(rgb, light));
      }
      if (made?.garden !== undefined && (back2 ? far : near)) {
        // 정원 난간: 밝은 손잡이, 사이가 트인 배흘림 기둥, 밑돌, 두 끝과 가운데의 네모 기둥. 맵의 난간 그림과 같은 빛깔과 테두리다.
        const tt = back2 ? (alongU ? sx / 16 : -sx / 16) : alongU ? 1 + sx / 16 : 1 - sx / 16;
        const px = Math.floor(tt * 16);
        const run = before * 16 + px;
        const end = Math.min(run, after * 16 + 15 - px);
        const mid = Math.abs(run - length * 8 + 0.5);
        const post = end < 5 ? end : length > 1 && mid < 2.5 ? Math.round(2 - mid) + 1 : -1;
        const base = back2 ? p.y + r0 - high : p.y + TILE_H - r0 - 1 - high;
        const shade = alongU ? 1 : 0.86;
        const up = post >= 0 ? 15 : 11;
        const slot = run % 5;
        for (let k = 0; k <= up; k++) {
          let rgb: number;
          if (k === up || (post === 0 && k < up - 2) || (end >= 5 && post === 1 && k < up - 3)) rgb = made.garden;
          else if (post >= 0) rgb = k >= up - 2 ? made.cap : k === up - 3 ? made.stone[2] : mul(made.stone[post < 3 ? 0 : 1], k < 2 ? 0.8 : 1);
          else if (k >= up - 2) rgb = k === up - 1 ? made.cap : made.stone[0];
          else if (k === up - 3) rgb = made.garden;
          else if (k < 2) rgb = k ? made.stone[0] : made.stone[2];
          else if (slot < 1 || slot > 3) continue;
          else if (slot === 2) rgb = k === 6 ? made.stone[1] : made.cap;
          else if (k > 2 && k < 6) rgb = slot === 1 ? made.stone[0] : made.stone[2];
          else rgb = made.garden;
          put(col, base - k, mul(rgb, shade));
        }
      } else if (made && (back2 ? far : near)) {
        // 낮은 돌난간: 앞 변과 뒤 변에서 조금 솟고, 다리 두 끝에는 기둥이 선다. 바닥 그림이라 다리 위 사람을 가리지 않는다.
        const tt = back2 ? (alongU ? sx / 16 : -sx / 16) : alongU ? 1 + sx / 16 : 1 - sx / 16;
        const px = Math.floor(tt * 16);
        const end = Math.min(before * 16 + px, after * 16 + 15 - px);
        const post = end < 3 || (before * 16 + px) % 16 < 2;
        const up = end < 3 ? ARCH_POST : post ? ARCH_RAIL + 1 : ARCH_RAIL;
        const base = back2 ? p.y + r0 - high : p.y + TILE_H - r0 - 1 - high;
        const shade = alongU ? FACE_LEFT : FACE_RIGHT;
        for (let k = 1; k <= up; k++) {
          const cap = k === up || (end < 3 && k === up - 1);
          const rgb = cap ? (snow ? FROST : made.cap) : mul(made.stone[(before * 16 + px) >> 3 & 1], shade * (!post && k > 1 && k < up - 1 && px % 4 < 2 ? 0.74 : 1));
          put(col, base - k, rgb);
        }
      }
      if (back2 || !near) continue;
      const t = alongU ? 1 + sx / 16 : 1 - sx / 16;
      const where = Math.abs(((before + t) / length) * 2 - 1);
      const along = alongU ? c.vx * 16 + Math.floor(t * 16) : c.vy * 16 + Math.floor(t * 16);
      if (made) {
        // 지은 다리의 옆면: 두 끝의 교각 사이에 둥근 아치가 열리고, 아치 둘레에 밝은 홍예석이 돈다.
        const full = high - view.floorTop(c);
        const open = where < ARCH_PIER ? Math.round((high - ARCH_CROWN) * Math.sqrt(1 - (where / ARCH_PIER) ** 2)) : 0;
        const thick = Math.min(full, open ? high - open : full);
        const shade = alongU ? FACE_LEFT : FACE_RIGHT;
        for (let k = 0; k < thick; k++) {
          const up = thick - 1 - k;
          const course = Math.floor(k / 5);
          const brick = along + (course % 2) * 5;
          let rgb = made.stone[Math.floor(hash2(Math.floor(brick / 10), course + 3) * made.stone.length)];
          if (k % 5 === 4 || brick % 10 === 0) rgb = mix(rgb, made.joint, 0.45);
          if (k < 2) rgb = k ? mul(made.cap, 0.9) : made.cap;
          else if (open && up < 5) rgb = up === 0 ? mul(made.joint, 0.8) : along % 5 === 0 ? mix(made.cap, made.joint, 0.4) : made.cap;
          put(col, p.y + TILE_H - r0 - high + k, mul(rgb, shade));
        }
        continue;
      }
      const thick = Math.min(high - view.floorTop(c), Math.round(ARCH_THIN + (high - ARCH_THIN) * where ** 2.8 + ripple(along, 3) * 2.6 + (hash2(along >> 2, 9) - 0.5) * 3));
      const side = alongU ? 1 : 2;
      for (let k = 0; k < thick; k++) {
        const up = thick - 1 - k;
        const rgb = face(faces[side - 1], along, high - k - 1, k, up + 3, side, snow, true, false, look);
        // 아치 밑동은 그늘져 어둡다.
        put(col, p.y + TILE_H - r0 - high + k, mul(rgb, (alongU ? FACE_LEFT : FACE_RIGHT) * (up < 2 ? 0.55 : up < 5 ? 0.78 : 1)));
      }
    }
  };

  /** 하늘에 뜬 섬의 앞 변 한 줄: 윗변에서 흙과 바위가 내려오고 아래는 뾰족하게 끝난다. 물 칸이면 물줄기가 더 길게 떨어지다 흩어진다. */
  const hang = (c: HillViewCell, col: number, Y: number, level: number, along: number, leftSide: boolean, put: Put, slotEnd: number, pit: boolean) => {
    if (look?.slab || look?.flow) {
      // 물 위의 돌판: 옆면은 그 단만큼만 보이고 바로 물이다. 물에 닿는 두 줄은 젖어 어둡다. 흘러내린 석회(flow)는 0단까지만 칠한다.
      const thick = level * TERRACE + (look.slab && !look.melt ? SLAB_DROP : 0);
      const X0 = projectView(c.vx, c.vy).x - 16 + col - left;
      for (let k = 0; k < thick && Y + k < H; k++) {
        const gu = (X0 + left + 0.5 - ORIGIN_X) / 16;
        const gv = (Y + k + 0.5 - ORIGIN_Y) / 8;
        const over = view.at(Math.floor((gu + gv) / 2), Math.floor((gv - gu) / 2));
        if (over && !over.hollow && view.floorTop(over) === 0) continue;
        const rgb = mul(look.flow ? (look.flow === true ? flowSide : look.flow)(along, k, thick) : slabSide(look, along, k, thick), leftSide ? FACE_LEFT : FACE_RIGHT);
        if (Y + k < slotEnd) put(col, Y + k, rgb);
        else if (X0 >= 0 && X0 < W) dst[X0 + (Y + k) * W] = pack(rgb);
      }
      return;
    }
    const isle = isles!.get(c.x + c.y * size)!;
    const X = projectView(c.vx, c.vy).x - 16 + col;
    const t = (X + 0.5 - isle.mid) / isle.half;
    const deepAt = Math.sqrt(Math.max(0, 1 - t * t));
    // 몇 픽셀 너비의 바위 줄기마다 길이가 다르다.
    const spike = hash2(X >> 3, isle.id + 3) * 0.55 + hash2(X >> 1, isle.id + 7) * 0.2 + hash2(X >> 5, isle.id + 11) * 0.5;
    // 구멍 둘레는 흙과 바위 테두리만 짧게 내려온다.
    // 돌기둥(look.pillars)은 떠 있지 않다: 섬의 너비와 상관없이 길게 내려가고, 아래로 갈수록 안개빛에 잠긴다.
    const pillar = !pit && look?.pillars === true;
    // 폭풍 구름 위의 벼랑: 0단 아래와 바깥 벽은 바깥 그림(outlandArt.ts)이 구름과 함께 그린다. 여기서는 사람을 가리는 0단까지만 칠한다.
    const beside = walls ? Math.max(0, walls.seen(c.vx + (leftSide ? 0 : 1), c.vy + (leftSide ? 1 : 0)) ?? 0) : 0;
    const rock = (pit ? 7 + Math.round(spike * 7) : pillar ? 132 + Math.round(spike * 44) : 9 + Math.round(deepAt * isle.drop * (0.42 + spike * 0.62))) + (level - isle.low) * TERRACE;
    const end = Y + (walls ? Math.max(0, level - beside) * TERRACE : c.water ? rock + 46 : rock);
    const vault = !pit && !c.water && look?.archBridge?.garden !== undefined && built?.[c.x + c.y * size] ? look.archBridge : null;
    if (vault) {
      // 섬과 섬을 잇는 넓은 돌다리(built): 네 칸마다 교각 하나, 그 사이에 둥근 아치가 열리고 교각 끝은 부서져 구름에 잠긴다.
      const t = Math.abs(((((along + 32) % 64) + 64) % 64) - 31.5) / 32;
      const open = t < 0.78;
      const deep = (open ? 15 + Math.round(30 * (1 - Math.sqrt(1 - (t / 0.78) ** 2))) : 52 + Math.round(hash2(along >> 1, 5) * 9 + hash2(along >> 3, 6) * 8)) + (level - 1) * TERRACE;
      for (let k = 0; k < deep && Y + k < H; k++) {
        const up = deep - 1 - k;
        const course = Math.floor(k / 6);
        const brick = along + (course % 2) * 6;
        let rgb = vault.stone[Math.floor(hash2(Math.floor(brick / 12) + 9, course + 3) * vault.stone.length)];
        if (k % 6 === 5 || ((brick % 12) + 12) % 12 === 0) rgb = mix(rgb, vault.joint, 0.55);
        if (k < 3) rgb = k === 2 ? mul(vault.joint, 0.8) : mul(vault.cap, k ? 0.86 : 1);
        else if (open && up < 6) rgb = up === 0 ? mul(vault.joint, 0.7) : ((along % 6) + 6) % 6 === 0 ? vault.joint : mul(vault.cap, 0.9);
        const y = Y + k;
        const X0 = X - left;
        if (X0 < 0 || X0 >= W) continue;
        const color = mul(rgb, (leftSide ? FACE_LEFT : FACE_RIGHT) * (1 - 0.6 * Math.min(1, k / 62)));
        if (y < slotEnd) put(col, y, color);
        else dst[X0 + y * W] = pack(color);
      }
      return;
    }
    const haze = pillar ? look!.sky![1] : 0;
    const side = leftSide ? 1 : 2;
    const f = leftSide ? FACE_LEFT : FACE_RIGHT;
    for (let y = Y; y < end && y < H; y++) {
      const k = y - Y;
      if (c.water && k > rock * 0.6 && hash2(along, y) < (k - rock * 0.6) / (end - Y - rock * 0.6)) continue;
      const at = X - left + y * W;
      if (X - left < 0 || X - left >= W) continue;
      // 앞쪽에 있는 0단의 땅은 덮지 않는다.
      const gu = (X + 0.5 - ORIGIN_X) / 16;
      const gv = (y + 0.5 - ORIGIN_Y) / 8;
      const over = view.at(Math.floor((gu + gv) / 2), Math.floor((gv - gu) / 2));
      if (over && !over.hollow && view.floorTop(over) === 0) continue;
      const rgb = c.water ? mul(fall(along, -k, k, 99, falls), leftSide ? 1 : 0.9) : mul(face(faces[side - 1], along, FACE_H - 1 - (k % FACE_H), k, rock - k + 2, side, snow, k > 10 + ripple(along, 4) * 3, false, look), f * (1 - 0.38 * Math.min(1, k / 70)) * (rock - k < 3 ? 0.72 : 1));
      if (walls) {
        put(col, y, mul(face(faces[side - 1], along, FACE_H - 1 - (k % FACE_H), k, 9, side, snow, k > 10 + ripple(along, 4) * 3, false, look), f * wallDark(k - level * TERRACE)));
        continue;
      }
      if (pillar) {
        // 밑동 3분의 1은 안개에 녹는다: 점점 안개빛이 되고 끝은 성기게 흩어진다.
        const sunk = (k - (rock - 64)) / 64;
        if (sunk > 0.55 && hash2(X >> 1, y >> 1) < (sunk - 0.55) * 2.4) continue;
        const veiled = sunk > 0 ? mix(rgb, haze, Math.min(0.9, sunk * 1.1)) : rgb;
        if (y < slotEnd) put(col, y, veiled);
        else dst[at] = pack(veiled);
        continue;
      }
      if (y < slotEnd) put(col, y, rgb);
      else dst[at] = pack(rgb);
    }
  };

  const planks = look?.ropes ?? { boards: PLANK, end: PLANK_END, rope: ROPE, post: POST };
  /** 흔들다리 한 칸: 물에 지는 그늘, 틈이 벌어진 널, 양쪽으로 늘어진 밧줄 난간, 두 끝의 말뚝. 널 사이로는 밑의 물이 비친다. */
  const paintDeck = (c: HillViewCell, put: Put) => {
    const alongU = (view.hill.crossingAxis(c.x, c.y) === 'x') === (view.r % 2 === 0);
    const high = c.deck * TERRACE;
    const p = projectView(c.vx, c.vy);
    const next = (along: number, across: number) => view.at(c.vx + (alongU ? along : across), c.vy + (alongU ? across : along));
    const same = (along: number, across: number) => next(along, across)?.deck === c.deck;
    let before = 0;
    let after = 0;
    while (same(-before - 1, 0)) before++;
    while (same(after + 1, 0)) after++;
    const length = before + after + 1;
    const far = !same(0, -1);
    const near = !same(0, 1);
    for (let col = 0; col < TILE_W; col++) {
      const sx = col - 15.5;
      const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
      for (let row = r0; row < TILE_H - r0; row++) {
        const at = p.x - left - 16 + col + (p.y + row - view.floorTop(c)) * W;
        if (!(dst[at] >>> 24)) continue;
        if (field) {
          // 물에 지는 다리 그늘은 옅고, 가장자리와 물결마다 끊긴다.
          const X = p.x - left - 16 + col;
          const Y = p.y + row;
          const u = (sx / 16 + (row + 0.5) / 8) / 2;
          const v = ((row + 0.5) / 8 - sx / 16) / 2;
          const across = alongU ? v : u;
          const rim = Math.min(far ? across : 1, near ? 1 - across : 1) + Math.sin(Y * 0.9 + (X >> 2) * 0.35) * 0.14;
          if (rim < 0.16 || hash2(X >> 3, Y) > 0.8) continue;
          dst[at] = pack(mul(unpack(dst[at]), rim < 0.34 ? 0.93 : 0.87));
        } else dst[at] = pack(mul(unpack(dst[at]), 0.74));
      }
      for (let row = r0; row < TILE_H - r0; row++) {
        const u = (sx / 16 + (row + 0.5) / 8) / 2;
        const v = ((row + 0.5) / 8 - sx / 16) / 2;
        const along = (alongU ? u : v) * DECK_BOARDS;
        const across = alongU ? v : u;
        const board = Math.floor(along) + (alongU ? c.vx : c.vy) * DECK_BOARDS;
        // 널 끝은 들쭉날쭉하다.
        const ragged = hash2(board, 5) * 0.09;
        if ((far && across < ragged) || (near && across > 1 - ragged)) continue;
        if (along - Math.floor(along) < 0.2) continue;
        let rgb = planks.boards[Math.floor(hash2(board, 23) * planks.boards.length)];
        if (along - Math.floor(along) > 0.8) rgb = mul(rgb, 1.12);
        if (hash2(col + c.vx * 32, row + c.vy * 16) > 0.94) rgb = mul(rgb, 0.8);
        if (snow && hash2(col + c.vx * 32, row + c.vy * 16) > 0.35) rgb = mix(rgb, FROST, 0.5);
        put(col, p.y + row - high, rgb);
      }
      const back = (sx > 0) === alongU;
      const t = alongU ? (back ? sx / 16 : 1 + sx / 16) : back ? -sx / 16 : 1 - sx / 16;
      const where = (before + t) / length;
      const line = back ? r0 : TILE_H - r0 - 1;
      if (back ? !far : !near) continue;
      const y = p.y + line - high;
      // 앞쪽은 널 끝의 두께가 보인다.
      if (!back) for (let k = 1; k <= 2; k++) put(col, y + k, k === 1 ? planks.end : mul(planks.end, 0.75));
      const rise = Math.round(ROPE_HIGH - (ROPE_HIGH - ROPE_LOW) * 4 * where * (1 - where));
      // 밧줄을 널에 매단 줄: 한 칸에 둘
      if (Math.floor(t * 16) % 8 === 4) for (let k = 1; k < rise; k++) put(col, y - k, planks.rope[1]);
      put(col, y - rise, snow ? FROST : planks.rope[0]);
      put(col, y - rise + 1, planks.rope[1]);
      const end = Math.min(before + t, after + 1 - t) * 16;
      if (end < 3) for (let k = 0; k < POST_UP; k++) put(col, y - k, k === POST_UP - 1 ? (snow ? FROST : planks.post[2]) : planks.post[end < 1 || end >= 2 ? 1 : 0]);
    }
  };

  // 2. 높은 칸을 뒤에서 앞으로. 칸마다 화면 세로줄 32개를 뒤에서 앞으로 훑어, 윗면이 내려앉는 자리는 세로 면으로 채운다.
  for (let sum = 0; sum <= (size - 1) * 2; sum++) {
    for (let vx = Math.max(0, sum - size + 1); vx <= Math.min(size - 1, sum); vx++) {
      const c = view.at(vx, sum - vx);
      const top = c ? view.floorTop(c) : 0;
      if (!c || (!top && !c.deck && !isles)) continue;
      // 성의 섬과 다리는 칸별 절벽 대신 같은 곡선을 따라 한 번에 세운다.
      if (lookId === 'fair' && c.x >= 36 && c.x <= 63 && c.y >= 26 && c.y <= 52) continue;
      const p = projectView(c.vx, c.vy);
      const X0 = p.x - left - 16;
      let slot = -1;
      let slotTop = 0;
      const run = runOf.get(c.x + c.y * size);
      if (run) {
        slot = run.sx + (p.x - 16 - run.left) + run.sy * sheet.width;
        slotTop = run.top;
      }
      const put = (col: number, Y: number, rgb: number) => {
        const value = pack(rgb);
        const X = X0 + col;
        if (Y < 0 || Y >= H || X < 0 || X >= W) return;
        dst[X + Y * W] = value;
        if (slot >= 0) cut[slot + col + (Y - slotTop) * sheet.width] = value;
      };
      const slotEnd = run ? slotTop + run.h : -Infinity;
      if (c.hollow || (!top && c.deck)) {
        // 돌기둥 봉우리(look.pillars): 빈 하늘 위의 다리는 세우는 그림이 없어, 뒤의 높은 벼랑 그림이 다리 바닥을 덮어 그린다. 다리가 놓이는 픽셀은 뒤 그림에서 비운다.
        const behind = look?.pillars && !c.arch ? runs.filter((b) => b !== run && b.left < p.x + 16 && b.left + b.w > p.x - 16) : null;
        const lay = behind?.length
          ? (col: number, Y: number, rgb: number) => {
              put(col, Y, rgb);
              for (const b of behind) {
                const u = p.x - 16 + col - b.left;
                const v = Y - b.top;
                if (u >= 0 && u < b.w && v >= 0 && v < b.h) cut[b.sx + u + (b.sy + v) * sheet.width] = 0;
              }
            }
          : put;
        if (c.arch) paintArch(c, put);
        else paintDeck(c, lay);
        continue;
      }
      const flat = !c.dx && !c.dy;
      // 눈이 깊은 맵은 흰 바닥이 더 밝아질 자리가 없어, 단마다의 밝기를 바닥 무늬가 이미 담고 있다(workGround.ts snowfield).
      // 도시 맵의 눈은 두 단까지만 밝힌다. 전망대처럼 높은 곳에서 무늬가 뭉개진다.
      const light = deep ? 1 : 1 + (field && snow && look?.street ? Math.min(c.level, 2) : c.level) * LEVEL_LIGHT;
      // 비탈 면이 바라보는 쪽(내려가는 쪽)에 따라 밝기가 조금 다르다.
      const tilt = flat ? 1 : c.dy < 0 ? 0.96 : c.dx < 0 ? 0.82 : 0.95;
      const water = c.water ? stream : null;
      const behindL = view.at(c.vx - 1, c.vy);
      const behindR = view.at(c.vx, c.vy - 1);
      for (let col = 0; col < TILE_W; col++) {
        const sx = col - 15.5;
        const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
        const leftSide = sx < 0;
        const eu = leftSide ? 1 + sx / 16 : 1;
        const ev = leftSide ? 1 : 1 - sx / 16;
        const ahead = view.at(c.vx + (leftSide ? 0 : 1), c.vy + (leftSide ? 1 : 0));
        const front = ahead?.hollow ? undefined : ahead;
        const edge = view.height(c, eu, ev);
        // 같은 높이의 돌다리로 이어지는 변: 절벽은 다리 밑의 어두운 안쪽 벽이다.
        const onto = front?.arch === true && front.deck * TERRACE === top;
        const next = front ? (leftSide ? view.height(front, eu, 0) : view.height(front, 0, ev)) : flush && !ahead ? edge : 0;
        const along = leftSide ? c.vx * 16 + Math.floor(eu * 16) : c.vy * 16 + Math.floor(ev * 16);
        // 뒤가 낮은 가장자리: 윗면의 첫 줄을 밝게 해 절벽 끝을 알린다.
        const behind = leftSide ? behindL : behindR;
        const bu = leftSide ? 0 : sx / 16;
        const bv = leftSide ? -sx / 16 : 0;
        const rim = !(behind?.deck && behind.deck * TERRACE === top) && view.height(c, bu, bv) - (behind ? (leftSide ? view.height(behind, 1, bv) : view.height(behind, bu, 1)) : flush ? 99 : 0) > 4;
        // 그 바로 위(절벽 너머 낮은 땅)는 조금 어둡게 눌러 높이 차가 보이게 한다. 바닥 그림에만 칠하고 세우는 그림에는 담지 않는다.
        if (rim && !(isles && c.water)) {
          const y0 = p.y + r0 - Math.round(view.height(c, bu, bv));
          for (let k = 1; k <= 4; k++) {
            const at = X0 + col + (y0 - k) * W;
            if (dst[at] >>> 24) dst[at] = pack(mul(unpack(dst[at]), k <= 2 ? 0.72 : 0.86));
          }
        }
        let last: number;
        if (!top) {
          // 하늘 섬의 0단: 윗면은 이미 있다.
          if (front) continue;
          last = TILE_H - r0;
        } else if (flat) {
          for (let row = r0; row < TILE_H - r0; row++) {
            // 물 윗면은 땅보다 4픽셀 낮게 칠해져, 뒤가 맵 밖이면 첫 네 줄에 물이 없다.
            const from = X0 + col + (p.y + row + (c.water && !behind && row < r0 + 4 ? 4 : 0)) * W;
            let s = src[from];
            // 톱니 모양 섬 끝의 귀퉁이에는 물 그림이 없거나 옆 칸 테두리의 어두운 점이 있다. 그러면 바로 아래 물빛을 쓴다(안 그러면 검은 점이나 남색 줄이 남는다).
            const corner = isles && c.water && Math.abs(sx) < 4 && row < r0 + 6 && (!behindL || !behindR || !view.at(c.vx - 1, c.vy - 1));
            if (c.water) for (let d = 1; d <= 8 && (!(s >>> 24) || (corner && (s & 255) + ((s >> 8) & 255) + ((s >> 16) & 255) < 170)); d++) s = src[from + d * W];
            const u = (sx / 16 + (row + 0.5) / 8) / 2;
            const v = ((row + 0.5) / 8 - sx / 16) / 2;
            let f = light * shadow(c, u, v);
            if (rim && row <= r0 + 1) f *= row === r0 ? 1.34 : 1.14;
            else if (!onto && edge - next > 4 && row === TILE_H - r0 - 1) f *= 1.14;
            const color = water ? water[(s >> 8) & 255] : unpack(s);
            put(col, p.y + row - top, mul(color, f));
          }
          last = TILE_H - r0 - top;
        } else {
          last = -Infinity;
          let before = 0;
          for (let s = r0 + 0.125; s < TILE_H - r0; s += 0.25) {
            const u = (sx / 16 + s / 8) / 2;
            const v = (s / 8 - sx / 16) / 2;
            const h = view.height(c, u, v);
            const y = Math.floor(s - h);
            if (last !== -Infinity && before - h > 1) {
              // 돌계단의 앞면
              for (let k = last; k < y; k++) {
                const stone = stairStone[Math.floor(hash2(X0 + col, k) * 2)];
                put(col, p.y + k, mul(k === last ? stone : mul(stone, k === y - 1 ? 0.8 : 0.9), leftSide || c.dy ? FACE_LEFT * 0.86 : FACE_RIGHT));
              }
            }
            if (y >= last || last === -Infinity || y < last - 1) {
              let rgb: number;
              if (c.stairs) {
                const climb = (c.dx ? (c.dx > 0 ? u : 1 - u) : c.dy > 0 ? v : 1 - v) * STAIR_STEPS;
                const step = Math.floor(climb);
                const cross = c.dx ? v : u;
                const joint = Math.abs(cross - (step % 2 ? 0.34 : 0.68)) < 0.035;
                rgb = joint ? 0x8f8777 : stairStone[Math.floor(hash2((X0 + col) >> 1, p.y + y) * stairStone.length)];
                if (field) rgb = field.tread(X0 + col, p.y + y, step, climb - step, cross, c.x + c.y * 31);
                else if (snow) rgb = mix(rgb, FROST, hash2(X0 + col, p.y + y) > 0.75 ? 0.65 : 0.25);
              } else {
                const w = turnPoint(c.vx + u, c.vy + v, back, size);
                rgb = shader(w.x, w.y, X0 + col, p.y + y, back);
                if (snow && !deep && !field) rgb = mix(rgb, FROST, FROST_ALPHA);
                rgb = mul(rgb, tilt);
                // 오르막 결: 네 줄의 옅은 턱(위는 어둡게, 바로 아래는 밝게)
                const climb = (c.dx ? (c.dx > 0 ? u : 1 - u) : c.dy > 0 ? v : 1 - v) * 4;
                const band = climb - Math.floor(climb);
                if (hash2(X0 + col, Math.floor(climb) + c.vx * 5 + c.vy * 11) > 0.22) rgb = mul(rgb, band < 0.24 ? 0.84 : band > 0.78 ? 1.08 : 1);
              }
              put(col, p.y + y, mul(rgb, light * shadow(c, u, v)));
            }
            last = y + 1;
            before = h;
          }
          if (last === -Infinity) last = TILE_H - r0 - Math.round(edge);
        }
        // 앞 변 아래로 드러난 절벽
        const bottom = TILE_H - r0 - Math.round(next);
        const start = Math.min(last, bottom);
        if (start >= bottom && (front || !isles)) continue;
        const f = leftSide ? FACE_LEFT : FACE_RIGHT;
        const side = leftSide ? 1 : 2;
        if (isles && !front) {
          hang(c, col, p.y + last, c.level, along, leftSide, put, slotEnd, holes!.has(c.vx + (leftSide ? 0 : 1) + (c.vy + (leftSide ? 1 : 0)) * size));
          continue;
        }
        if (look?.slab || look?.flow) {
          for (let y = start; y < bottom; y++) put(col, p.y + y, mul(look.flow ? (look.flow === true ? flowSide : look.flow)(along, y - start, bottom - start) : slabSide(look, along, y - start, bottom - start + 3), f));
          continue;
        }
        // 바위벽인 자리는 월드 칸으로 정해 이웃 칸과 이어진다.
        const w = turnPoint(c.vx + eu, c.vy + ev, back, size);
        const crag = cragAt(w.x, w.y) + (hash2(along >> 1, 23) - 0.5) * 0.06 > 0.54;
        // 물에 닿은 턱. 맵 밖으로 떨어지는 절벽은 아니다.
        const kind = built ? built[c.x + c.y * size] : 0;
        const walled = kind > 0 && !look?.cliff.earthy?.includes(kind >> 4);
        const posts = kind > 0 && look?.cliff.posts === kind >> 4 && !c.water && !c.stairs;
        const wet = look?.cliff.crust !== undefined && front !== undefined && front !== null && (front.water || view.hill.isNearWater(c.x, c.y, 1));
        for (let y = start; y < bottom; y++) {
          const z = TILE_H - r0 - y - 1;
          const up = bottom - 1 - y;
          if (onto) {
            // 세우는 그림(covers)에 담으면 다리 윗면 위로 비어져 나와, 바닥 그림에만 칠한다.
            const X = X0 + col;
            const Y = p.y + y;
            if (X >= 0 && X < W && Y >= 0 && Y < H) dst[X + Y * W] = pack(mul(face(faces[side - 1], along, z, y - start, up, side, snow, crag, deep, look, false, walled), f * 0.5));
            continue;
          }
          if (posts) {
            put(col, p.y + y, mul(stilts(along, y - start, up), f));
            continue;
          }
          put(col, p.y + y, c.water ? mul(fall(along, z, y - start, up, falls), leftSide ? 1 : 0.88) : mul(face(faces[side - 1], along, z, y - start, up, side, snow, crag, deep, look, wet, walled), wet ? f * 1.08 : f));
        }
      }
      if (c.deck) {
        if (c.arch) paintArch(c, put);
        else paintDeck(c, put);
      }
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
  }
  if (lookId === 'fair') yield* paintFairBanks(dst, W, left, view.r, pack);
  if (look?.openSea === 'river') {
    // 바깥 강으로 이어지는 물 칸의 뒤쪽 귀퉁이에 남은 검은 점을 물빛으로 바꾼다(맵 끝의 물 칸만 훑는다).
    const mid = pack(look.water.mid);
    for (let k = 0; k < size * size; k++) {
      const vx = k % size;
      const vy = Math.floor(k / size);
      if (!view.at(vx, vy)?.water || (view.at(vx - 1, vy) && view.at(vx, vy - 1))) continue;
      const p = projectView(vx, vy);
      for (let Y = Math.max(0, p.y - 8); Y < p.y + TILE_H && Y < H; Y++) {
        for (let X = Math.max(0, p.x - left - 20); X < p.x - left + 20 && X < W; X++) {
          const c = dst[X + Y * W];
          if (c >>> 24 && ((c >> 16) & 255) >= (c & 255) && (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255) < 110) dst[X + Y * W] = mid;
        }
      }
    }
  }
  if (isles && !walls && look!.sky!.length) {
    yield* paintClouds(dst, W, H, look!.sky!, pack, left);
    yield;
  }
  for (let y = 0; y < H; y += STRIP) {
    ctx.putImageData(image, 0, 0, 0, y, W, Math.min(STRIP, H - y));
    yield;
  }
  const out = document.createElement('canvas');
  out.width = sheet.width;
  out.height = sheet.height;
  // CPU 캔버스: GPU 캔버스는 텍스처로 올릴 때 다시 읽어 와 멈춘다(adventureField.ts CPU_CANVAS와 같음).
  out.getContext('2d', { willReadFrequently: true })!.putImageData(sheet, 0, 0);
  return { canvas: out, runs };
}
