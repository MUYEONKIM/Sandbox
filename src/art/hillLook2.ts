import type { HillLook } from './hillLook';
import { hash2 } from './pixels';

/**
 * 2026-12-24에 더한 언덕 맵의 겉모습. hillLook.ts가 길어져 새 것은 여기에 두고 HILL_LOOKS에 이름만 넣는다.
 * hillLook.ts에서는 타입만 가져온다(값을 가져오면 서로 물린다).
 */
const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

/** 어긋나게 깐 돌판: 줄눈이면 gap, 빠진 돌이면 -1 */
function flag(gx: number, gy: number, per: number, h: number, missing: number, stone: readonly number[], gap: number, stain: number) {
  const v = gy * per;
  const row = Math.floor(v);
  const u = gx * per * 0.75 + (row & 1) * 0.5;
  const at = Math.floor(u);
  const one = hash2(at + 211, row + 57);
  if (one < missing) return -1;
  const inU = u - at;
  const inV = v - row;
  const edge = 0.07 * per;
  if (inU < edge * 0.75 || inV < edge) return gap;
  const c = stone[(((one * 97.3) % 1) * stone.length) | 0];
  if (inV < edge * 2) return shade(c, 1.08);
  if (inV > 1 - edge * 0.8) return shade(c, 0.88);
  return hash2(Math.floor(gx * 9), Math.floor(gy * 9)) > 0.86 ? stain : h > 0.94 ? shade(c, 0.9) : c;
}

// ---- 안개 봉우리: 이슬 젖은 짙은 솔빛 풀, 푸른 기가 도는 회색 석회암, 안개. 하늘 섬의 흰 돌·연두, 대나무 산골의 논과 다르게.
const PINE_GRASS = [0x4f8466, 0x58906f, 0x477a5d, 0x629a78];
const DEW_GRASS = [0x6aa581, 0x74b08b, 0x5f9a77];
const KARST = [0x8f9aa0, 0x848f96, 0x9aa5aa, 0x7a858d];
const KARST_FLOOR = [0x9aa4a8, 0x8e999e, 0xa6afb2, 0x848f95];
const NEEDLES = [0x7a6a4a, 0x6c5d40, 0x877653];

export const mist: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, dirt, grass }) {
    if (stone) {
      const c = flag(gx, gy, 1, h, 0.05, KARST_FLOOR, 0x5d6970, 0x5f9a77);
      if (c >= 0) return c;
    }
    if (path > 0) {
      // 봉우리를 잇는 길: 닳은 돌판이 군데군데 빠져 풀이 올라온다.
      const c = flag(gx, gy, 2, h, path < 0.2 ? 0.55 : 0.2, KARST_FLOOR, 0x5d6970, 0x5f9a77);
      if (c >= 0) return c;
    }
    if (near < 0.2) return h > 0.6 ? 0xc9d6d4 : 0x7d8b90;
    // 벼랑 밑은 바위가 드러난다.
    if (foot < 0.22) return h > 0.72 ? pick(KARST, fine) : 0x3f6a50;
    // 솔잎이 깔린 자리
    if (dirt) return hash2(sx >> 1, sy) > 0.45 ? pick(NEEDLES, hash2(sx, sy >> 1)) : pick(PINE_GRASS, fine);
    // 드러난 바위 등: 풀밭 사이로 비스듬히 갈라진 회색 바위
    if (wide > 0.8 && fine > 0.46) {
      const u = Math.abs(frac(gx * 0.6 + gy * 0.27 + wide * 2) - 0.5);
      return u < 0.035 ? 0x5d6970 : pick(KARST, fine * 0.6 + h * 0.4);
    }
    if (h > 0.995) return 0xf4f7f2;
    const c = pick(grass ? DEW_GRASS : PINE_GRASS, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    // 높은 봉우리일수록 조금 밝다.
    return shade(c, 0.96 + level * 0.03);
  },
  bank: [0xa6afb2, 0x8e999e, 0x7a858d],
  water: { shallow: 0xbfe6e2, mid: 0x7fc4c8, deep: 0x4f97a8, foam: 0xffffff, foamWide: 0.12, fall: [0xd8f0ee, 0xa9dcdc, 0xffffff, 0xc2e8e6] },
  cliff: {
    tuft: [0x58906f, 0x477a5d, 0x6aa581],
    vine: [0x477a5d, 0x3a6a4e, 0x62a07c],
    dirt: [0x7d7868, 0x6f6a5c, 0x8a8574],
    rock: [0x8f9aa0, 0x77838a],
    broken: true,
    crag: [0x88939a, 0x7d8890, 0x949fa5, 0x717c85],
    joint: 0x4a555d,
  },
  stairs: [0xa6afb2, 0x99a3a7, 0xb3bbbd],
  rim: [0x58906f, 0x477a5d],
  sky: [0xf4f7f5, 0xe3ebe8, 0xcfdad6],
  pillars: true,
};

// ---- 거인 뼈 골짜기: 바랜 회갈색 진흙땅과 켜켜이 쌓인 마른 언덕. 붉은 협곡의 붉은 바위, 모래 사막의 금빛 모래와 다르게 잿빛과 뼈빛.
const CLAY = [0xb3a68f, 0xa99c85, 0xbcb09a, 0x9f927c];
const CLAY_HIGH = [0xc2b59d, 0xb8ab93, 0xcabea8, 0xaea189];
const DUST = [0xd6cdbb, 0xcdc3b0, 0xddd5c5];
const DUG = [0x8f8371, 0x857967, 0x998d7b];
const SAGE_DRY = [0x9a9f7e, 0x8d9372, 0xa6aa8a];
const SHALE = [0xa39a8a, 0x978e7f, 0xafa696, 0x8b8273];

export const bone: HillLook = {
  ground({ gx, gy, sx, sy, h, level, foot, path, wide, fine, stone, dirt, grass }) {
    if (stone) {
      // 발굴터에 깐 넓적한 돌
      const c = flag(gx, gy, 1.1, h, 0.08, SHALE, 0x6f6759, 0x8d9372);
      if (c >= 0) return c;
    }
    if (path > 0) {
      // 밟아 다져진 흰 흙길: 가장자리는 진흙땅에 섞인다.
      if (path > 0.25 || hash2(sx, sy) < path * 3) return h > 0.97 ? 0xf0eadc : pick(DUST, fine * 0.7 + h * 0.3);
    }
    // 파낸 자리의 어두운 흙
    if (dirt) return hash2(sx >> 1, sy) > 0.5 ? pick(DUG, hash2(sx, sy >> 1)) : pick(DUG, fine);
    // 벼랑 밑에 흘러내린 부스러기
    if (foot < 0.2) return h > 0.6 ? pick(SHALE, fine) : 0x8b8273;
    // 마른 풀이 붙은 자리
    if (grass) return h > 0.55 ? pick(SAGE_DRY, fine) : pick(CLAY, wide);
    // 말라 갈라진 진흙: 넓은 판 사이의 가는 금
    const u = gx * 1.7 + Math.sin(gy * 2.1 + wide * 4) * 0.35;
    const v = gy * 1.7 + Math.sin(gx * 1.8 - wide * 3) * 0.35 + (Math.floor(u) & 1) * 0.5;
    if (wide > 0.42 && (frac(u) < 0.06 || frac(v) < 0.07)) return shade(0x91867a, 0.9 + level * 0.04);
    if (h > 0.992) return 0xe9e2d2;
    const c = pick(level >= 2 ? CLAY_HIGH : CLAY, fine * 0.65 + wide * 0.4 + (h - 0.5) * 0.18);
    return shade(c, 0.88 + level * 0.035);
  },
  bank: [0xb0a591, 0x978e7f, 0x857967],
  water: { shallow: 0x9fc9c2, mid: 0x6fa7a6, deep: 0x4c7f88, foam: 0xe9efe6, foamWide: 0.06 },
  cliff: {
    tuft: [0xc2b8a5, 0xb0a591, 0xcfc6b4],
    vine: null,
    dirt: [0xb3a892, 0xa69b86, 0xbfb5a0],
    rock: [0x978e7f, 0x857c6d],
    strata: [0xa89c88, 0x8a8071, 0xc6baa3, 0x776e61, 0xb59c7c, 0x938979, 0xd2c7b1, 0x6f665a, 0xa88a6a],
    crag: [0xa39a8a, 0x978e7f, 0xafa696, 0x8b8273],
    joint: 0x5f574b,
  },
  stairs: [0xc2b8a5, 0xb4aa97, 0xcec5b3],
  rim: [0xb9ae9a, 0xa79c88],
};
