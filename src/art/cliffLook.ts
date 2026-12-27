import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, ring, soft } from './plainLook';

/**
 * 벼랑 맵의 겉모습(2026-12-27): 먹빛과 청회색 바위, 밝게 닳은 돌길, 바위틈의 마른 금빛 풀. 맵 밖으로는 큰 벽이 폭풍 구름 속까지 내려간다(pillars).
 * 땅은 어둡게, 길은 밝게 두어 밤에도 길이 먼저 보인다. hillLook.ts에서는 타입만 가져온다(plainLook.ts와 같음).
 */
const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const blend = (a: number, b: number, t: number) => {
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return at(16) | at(8) | at(0);
};
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];

/** 맵마다 다른 빛깔: slate 바위 바닥, crack 갈라진 금, road 닳은 돌길, grit 잔돌과 흙, straw 마른 풀, tufts 풀이 자라는 정도(0~1), crag 벽 */
interface Tones {
  slate: readonly number[];
  crack: number;
  road: readonly number[];
  grit: readonly number[];
  straw: readonly number[];
  tufts: number;
  crag: readonly number[];
}

const JOINT = 0x40444e;

/** 바닥에 굽는 마른 풀 포기 한 픽셀: 바람에 오른쪽으로 누웠다. 빈 자리는 -1 */
function blade(sx: number, sy: number, share: number, straw: readonly number[]) {
  const col = Math.floor(sx / 10);
  const row = Math.floor(sy / 7);
  if (hash2(col + 531, row + 87) > share) return -1;
  const x = sx - col * 10 - 1 - Math.floor(hash2(col, row + 31) * 4);
  const y = sy - row * 7 - 1 - Math.floor(hash2(col + 17, row) * 2);
  if (y < 0 || y > 3) return -1;
  const lean = 3 - y;
  if (x !== lean && x !== lean + 2 && !(y > 1 && x === lean + 1)) return -1;
  return shade(straw[Math.floor(hash2(col + 3, row + x) * straw.length)], y === 3 ? 0.62 : y === 0 ? 1.12 : 0.92);
}

const look = (t: Tones, rim: readonly number[], sheen = 0x8794ab): HillLook => ({
  ground({ gx, gy, sx, sy, h, level, foot, lip = 1, path, wide, fine, stone, grass, dirt, built, court }) {
    if (built) {
      const c = flag(gx * 1.5, gy * 1.5, h, 0, t.road, JOINT);
      return shade(c, 0.82);
    }
    if (court) {
      const c = ring(gx - court.x, gy - court.y, court.r, h, t.road, JOINT, shade(t.road[3], 1.08));
      if (c >= 0) return shade(c, 0.92);
    }
    if (stone) {
      const c = flag(gx, gy, h, 0.12, t.road, JOINT);
      if (c >= 0) return shade(c, 0.86);
    }
    if (path > 0) {
      // 닳은 돌길: 가운데는 매끈하고 밝고, 가장자리는 돌이 빠지고 잔돌이 섞인다.
      const c = flag(gx * 1.35, gy * 1.35, h, path < 0.22 ? 0.4 : 0.03, t.road, blend(JOINT, t.road[0], 0.35));
      if (c >= 0) return path < 0.16 ? shade(c, 0.86) : h > 0.97 ? shade(c, 1.1) : c;
      return pick(t.grit, h);
    }
    // 벽 밑에 흘러내린 부스러기
    if (foot < 0.26) return h > 0.82 ? 0x77808e : h > 0.5 ? pick(t.grit, fine) : shade(t.slate[0], 0.72);
    // 아래 단은 먹빛, 위로 갈수록 밝은 청회색
    const lit = 0.82 + level * 0.06;
    const airy = level * 0.045;
    // 마른 풀은 벽 밑, 턱 가장자리, 풀 얼룩에만 무더기로 난다. 나머지는 빈 바위다.
    const tuft = soft(gx, gy, 1.9, 13);
    const edgy = Math.min(foot - 0.2, lip * 0.9);
    const lush = grass ? 0.62 + tuft * 0.3 : edgy < 0.5 && tuft > 0.52 ? (0.5 - edgy) * 1.7 * t.tufts * 2 : 0;
    if (lush > 0) {
      const straw = blade(sx, sy, lush, t.straw);
      if (straw >= 0) return shade(straw, 0.9 + level * 0.04);
    }
    if (dirt) return shade(hash2(sx >> 1, sy) > 0.93 ? 0x868e9a : pick(t.grit, fine * 0.6 + h * 0.4), lit);
    if (grass && tuft > 0.36) return shade(blend(pick(t.slate, fine), t.straw[0], 0.3 + (h - 0.5) * 0.12), lit);
    // 큰 판석: 두세 칸 너비의 곧은 판이 줄마다 어긋나게 놓이고, 판마다 밝기가 조금 다르다. 이음매는 옅다.
    const row = Math.floor(gy / 2.1 + hash2(3, 5));
    const v = gy / 2.1 + hash2(3, 5) - row;
    const long = gx / 2.9 + hash2(row, 17) + (gy - row * 2.1) * 0.03;
    const u = long - Math.floor(long);
    const slab = hash2(Math.floor(long) + 91, row + 37);
    // 판 셋에 하나는 비스듬히 한 번 더 갈라졌다.
    const split = slab > 0.66 && Math.abs(u - 0.3 - v * 0.42 - (h - 0.5) * 0.01) < 0.009;
    const c = blend(pick(t.slate, slab * 0.5 + fine * 0.2 + wide * 0.26 + (h - 0.5) * 0.12), sheen, airy);
    if (u < 0.011 || v < 0.016 || split) return shade(blend(c, t.crack, 0.62), lit);
    if (u < 0.024 || v < 0.034) return shade(c, lit * 1.09);
    return shade(h > 0.988 ? 0x7c8593 : c, lit);
  },
  lips: true,
  bank: [0x4d5361, 0x3d424e, 0x30343f],
  water: { shallow: 0x5d6f86, mid: 0x3c4a60, deep: 0x262f42, foam: 0xaeb9c9, foamWide: 0.05 },
  cliff: {
    tuft: [t.straw[0], shade(t.straw[0], 0.78), t.slate[2]],
    vine: null,
    dirt: [0x3c404c, 0x343843, 0x454a57],
    rock: [0x565d6b, 0x474d5a],
    broken: true,
    crag: t.crag,
    joint: 0x1c1f28,
    built: { kind: 'ashlar', colors: [0x5b616e, 0x4f5562, 0x676d7a], joint: 0x2a2e38, cap: 0x8b919d },
  },
  stairs: [0x9a9da6, 0x8b8f99, 0xa8abb3],
  rim,
  sky: [0x5a5470, 0x3d3a50, 0x2c2a3c],
  pillars: true,
  ropes: { boards: [0x7d6a55, 0x6f5d4b, 0x8a765f, 0x635343], end: 0x3f342b, rope: [0xa8987a, 0x685a45], post: [0x5a4c3e, 0x3f352c, 0x786653] },
});

const ROAD = [0x9b9a99, 0xa5a4a2, 0x92918f, 0xb0aeaa];
const STRAW = [0x9c8348, 0xb5984f, 0xcbb064, 0x85703f];
const CRAG = [0x4a505e, 0x3f4451, 0x565d6c, 0x353945];

/** 어귀: 청회색 바위와 마른 풀 */
export const cliffFoot = look({ slate: [0x3f4552, 0x474d5b, 0x505766, 0x596070], crack: 0x2b2f3a, road: ROAD, grit: [0x55534f, 0x625f59, 0x4a4845], straw: STRAW, tufts: 0.5, crag: CRAG }, [0x596070, 0x3f4552]);
/** 난간길: 가장 짙은 먹빛 벽 */
export const cliffLedge = look({ slate: [0x393e4a, 0x414753, 0x4a505e, 0x535a69], crack: 0x262a34, road: ROAD, grit: [0x4f4d4c, 0x5b5855, 0x444342], straw: STRAW, tufts: 0.3, crag: [0x434856, 0x383d49, 0x4f5564, 0x2f333f] }, [0x535a69, 0x393e4a]);
/** 바람골: 바람에 깎인 옅은 청회색 */
export const cliffGap = look({ slate: [0x404959, 0x485262, 0x515c6c, 0x5b6676], crack: 0x2c333f, road: [0x9ea1a4, 0xa8abad, 0x95989b, 0xb4b6b6], grit: [0x5a5c5e, 0x66686a, 0x4e5053], straw: STRAW, tufts: 0.42, crag: [0x4f5a6b, 0x434d5d, 0x5d687a, 0x394250] }, [0x586476, 0x465061]);
/** 끝: 보랏빛 폭풍에 물든 바위 */
export const cliffTop = look({ slate: [0x423f50, 0x4a475a, 0x545065, 0x5e5a70], crack: 0x2c2938, road: [0x9c9799, 0xa6a1a2, 0x938e91, 0xb1abab], grit: [0x57525a, 0x635d64, 0x4b474f], straw: STRAW, tufts: 0.36, crag: [0x4b475a, 0x3f3b4c, 0x585369, 0x34313f] }, [0x545065, 0x423f50], 0x8d86a6);
