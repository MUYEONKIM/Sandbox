/**
 * 놀이공원 탈것의 자리(2026-12-30): 가운데 칸, 발자리, 한 바퀴(초), 땅의 단. 공유 노트 places-1230/park/tools/gen_sectors.py가 맵과 함께 만든다. 손으로 고치지 않는다.
 * 맵 위의 그림(fairRides.ts)과 타면 열리는 3D(view3d/scenes)가 같은 자리를 읽는다.
 */
export const FAIR_LOTS = {
  carousel: { x: 41, z: 65, w: 6, d: 6, seconds: 60, level: 0 },
  wheel: { x: 75, z: 13, w: 4, d: 2, seconds: 120, level: 0 },
  coaster: { x: 19, z: 47, w: 5, d: 8, seconds: 70, level: 0 },
  flume: { x: 26.5, z: 23, w: 7, d: 4, seconds: 60, level: 0 },
  swan: { x: 75.5, z: 28, w: 5, d: 2, seconds: 60, level: 0 },
  drop: { x: 57.5, z: 10.5, w: 5, d: 5, seconds: 40, level: 1 },
  swing: { x: 45, z: 11, w: 8, d: 8, seconds: 45, level: 1 },
  ship: { x: 87, z: 37.5, w: 10, d: 7, seconds: 45, level: 0 },
  cups: { x: 84.5, z: 53.5, w: 9, d: 9, seconds: 45, level: 0 },
  bump: { x: 83, z: 73, w: 12, d: 10, seconds: 45, level: 0 },
  train: { x: 35, z: 93, w: 6, d: 4, seconds: 30, level: 0 },
} as const;

export type FairLot = keyof typeof FAIR_LOTS;
