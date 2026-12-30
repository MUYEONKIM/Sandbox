import type { HillLook, LookPoint, WaterPoint } from './hillLook';
import { hash2 } from './pixels';
import type { SpriteName } from './sprites';

/**
 * 강변의 겉모습(2026-12-30 큰 맵 하나). hillLook.ts에서는 타입만 가져온다. 칸 값(hillMaps.ts built)은 종류 × 16 + 덧값이고 맵 생성기(공유 노트의 gen_river.py)와 같다.
 * 무늬는 fieldCity.ts의 river가 그린다. 여기에는 종류, 다리와 마당의 자리, 지도에 칠하는 한 빛깔, 물빛이 있다.
 *   1 나무 데크(덧값 0은 널이 x로, 1은 y로 뻗음)   2 자전거길(덧값 = 길을 가로질러 몇째 칸인지, 두 칸 폭)   3 산책로(덧값 = 몇째 칸인지, 세 칸 폭)
 *   4 깎은 잔디   5 돌 물가   6 다리 앞 마당   7 모래와 자갈   8 가게 거리   9 흙길   10 낙엽 숲   11 다리와 남북 큰길   12 바위 언덕
 */
export const RIVER = { deck: 1, bike: 2, walk: 3, lawn: 4, quay: 5, court: 6, sand: 7, street: 8, trail: 9, leaf: 10, bridge: 11, rock: 12 } as const;
/** 다리와 남북 큰길의 가운데 x(칸, 폭 4) */
export const ROAD = 32;
/** 이 줄부터 남쪽은 울타리 밖의 시내다. */
export const SOUTH = 84;
/** 다리 앞 마당에 새긴 물결의 가운데(칸) */
export const PLAZA = [32, 59.5] as const;

const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const PLAIN: Record<number, number> = {
  [RIVER.deck]: 0xb98d5e, [RIVER.bike]: 0xb86850, [RIVER.walk]: 0xe5d8c7, [RIVER.lawn]: 0x8fae52, [RIVER.quay]: 0xb9b3a6, [RIVER.court]: 0xd6ccc0, [RIVER.sand]: 0xcbbd97,
  [RIVER.street]: 0xc08a7c, [RIVER.trail]: 0xb59468, [RIVER.leaf]: 0xb87434, [RIVER.bridge]: 0xefe4d2, [RIVER.rock]: 0x9d998c,
};
const MEADOW = [0x8a9f50, 0x95a858, 0x7f9449] as const;

/** 미니맵과 도시 지도에 칠하는 빛깔 */
function ground(p: LookPoint): number {
  const type = (p.built ?? 0) >> 4;
  return PLAIN[type] ?? pick(MEADOW, p.wide * 0.6 + p.fine * 0.4);
}

const blend = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, t));
  const one = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return one(16) | one(8) | one(0);
};
const DEEP = 0x2f6f96;
const RUN = 0x9fd6df;

/**
 * 동서로 흐르는 큰 강: 가운데로 갈수록 짙푸른 물길이고, 얕은 여울에는 흐름을 따라 길게 늘어진 밝은 결이 선다.
 * 맵 밖의 물(outlandArt.ts)은 바탕 물빛만 쓰므로 양 끝 네 칸에서 바탕으로 돌아간다.
 */
function bed(p: WaterPoint): number {
  if (p.gy < 28 || p.gy > 50) return p.c;
  const inward = Math.min(1, Math.min(p.gx, 92 - p.gx) / 5);
  if (inward <= 0) return p.c;
  const mid = 39 + Math.sin(p.gx * 0.09) * 1.8;
  const depth = 1 - Math.abs(p.gy - mid) / 9.5;
  let c = blend(p.c, DEEP, (depth - 0.05) * 0.78 * inward);
  // 물결의 결: 흐름(x)으로 길고 폭(y)으로 가는 줄. 화면 두 픽셀 단위로 뜯는다.
  const lane = Math.floor(p.gy * 3.2 + Math.sin(p.gx * 0.35) * 0.7);
  const along = p.gx * 0.42 + hash2(lane, 7) * 9;
  const one = hash2(Math.floor(along), lane + 31);
  const t = along - Math.floor(along);
  if (one < 0.34 && t < 0.3 + one && Math.abs(p.gy * 3.2 + Math.sin(p.gx * 0.35) * 0.7 - lane - 0.5) < 0.16) c = blend(c, RUN, (depth > 0.5 ? 0.3 : 0.5) * inward);
  return c;
}

export const river: HillLook = {
  ground,
  straightRoads: true,
  street: { brick: false, kind: 'river' },
  bank: [0xb3aa98, 0x9d9484, 0x857d70],
  // 큰 다리: 밝은 화강암 상판과 잿빛 교각
  archBridge: { deck: [0xd9d6cf, 0xcfccc4, 0xe2dfd9], stone: [0xbfbab0, 0xb3aea3, 0xc9c5bc], joint: 0x7f7a70, cap: 0xeeebe5 },
  water: { shallow: 0x9ad0cf, mid: 0x5aa3b8, deep: 0x4f98b2, foam: 0xeef8f5, foamWide: 0.06, bed },
  cliff: {
    tuft: [0x8fbf62, 0x80b055, 0x98c76b],
    vine: [0x6f9f4a, 0x639340, 0x80ae58],
    dirt: [0xc9bda6, 0xbdb19a, 0xd3c8b2, 0xb1a58e],
    rock: [0xd3c8b2, 0xb1a58e],
    crag: [0xbab09c, 0xaea490, 0xc5bca9, 0xa29884],
    joint: 0x7d735f,
    posts: RIVER.deck,
    earthy: [RIVER.lawn, RIVER.trail, RIVER.leaf, RIVER.rock, RIVER.sand],
    built: { kind: 'ashlar', colors: [0xcfc6b2, 0xc4baa5, 0xd8d0be, 0xb9af9a], joint: 0x8a806c, cap: 0xe6dfd0 },
  },
  stairs: [0xddd5c3, 0xd1c8b5, 0xe6dfd0],
  rim: [MEADOW[0], MEADOW[1]],
};

/** 야시장과 야영장의 전등 줄: 기둥에서 기둥까지 [x, y, x, y] 칸(맵 생성기의 STRINGS와 같다) */
export const RIVER_STRINGS = [
  [40, 55, 46, 55], [46, 55, 51, 55], [40, 59, 46, 59], [46, 59, 51, 59], [40, 63, 46, 63], [46, 63, 51, 63],
  [67, 9, 72, 6], [72, 6, 77, 6], [77, 6, 83, 10], [83, 10, 82, 17], [82, 17, 68, 17], [68, 17, 67, 9],
] as const;

/** 스스로 움직이는 것들(game/riverSide.ts)이 쓰는 그림. 맵을 그리기 전에 읽는다 */
export const RIVER_ART = [
  ...Array.from({ length: 8 }, (_, i) => [`city/rg-wheel-${i}`, `city/rg-wheel-x-${i}`, `city/rg-paddle-${i}`, `city/rg-paddle-x-${i}`]).flat(),
  ...['crane', 'gazebo-top', 'lantern-a', 'lantern-b', 'lantern-c', 'lantern-d', 'kite-a', 'kite-b', 'kite-c', 'bike', 'bike-back', 'bike-over', 'bike-over-back', 'shut'].map((name) => `city/rg-${name}`),
  'campfire/flame2',
] as SpriteName[];

/**
 * 밤에 켜는 빛(hillMaps.ts hillGlows). deck은 다리 상판을 비추는 빛이다: 상판 그림이 바닥보다 앞이라 웅덩이를 밤 덮개 위에 깐다(over).
 */
export const riverGlows = () => [
  ...RIVER_STRINGS.map(([x, y, u, v]) => ({ sprite: 'rg-string', x: Math.round((x + u) / 2), y: Math.round((y + v) / 2) })),
  ...[[31, 33], [31, 38], [31, 45]].map(([x, y]) => ({ sprite: 'rg-deck', x, y, over: true })),
  { sprite: 'rg-gazebo', x: 18, y: 74 },
  // 방앗간과 등대의 문 앞
  { sprite: 'rg-door', x: 57, y: 17 },
  { sprite: 'rg-door', x: 89, y: 37 },
];
