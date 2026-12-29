import type { LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 번화가의 바닥(2026-12-30). hillLook.ts에서는 타입만 가져온다. 칸 값(hillMaps.ts built)은 종류 × 16이고 맵 생성기(공유 노트의 gen_down.py)와 같다.
 * 무늬는 fieldCity.ts의 down이 그린다. 여기에는 종류, 선로와 둥근 광장의 자리, 지도에 칠하는 한 빛깔이 있다.
 */
export const DOWN = { avenue: 1, walk: 2, ring: 3, court: 4, plaza: 5, arcade: 6, alley: 7, lawn: 8, path: 9, terrace: 10, street: 11 } as const;

/** 두 큰길이 만나는 가운데(칸), 큰길의 반폭, 둥근 교차로의 반지름 */
export const HUB = 40;
export const AVENUE_HALF = 4;
export const RING_R = 11.2;
/** 분수 광장의 가운데와 반지름 */
export const FOUNTAIN = [62.5, 64.5, 13.4] as const;
/** 백화점 앞마당: 문에서 큰길까지의 가운데 x, 둥근 문양의 y */
export const COURT = [22.5, 30.5] as const;
/** 유리 지붕 상가: 남북 끝 */
export const ARCADE = [14, 20] as const;

/** 뒷골목 마당을 가로지르는 붉은 등 줄: 등 기둥에서 등 기둥까지 [x, y, x, y] 칸 */
export const DOWN_STRINGS = [[16, 69, 12, 78], [20, 72, 17, 78], [29, 70, 20, 72], [25, 72, 22, 78]] as const;
/** 등불이 비치는 물웅덩이: 가운데(칸), 반지름 둘(칸) */
export const PUDDLES = [[15.4, 75.2, 1.7, 1.1], [26.6, 74.4, 1.2, 1.8]] as const;

/** 밤에 켜는 빛(hillMaps.ts hillGlows): 등 줄마다 셋째와 둘째 자리에 하나씩, 등이 비치는 웅덩이 */
export const downGlows = () => [
  ...DOWN_STRINGS.flatMap(([x, y, u, v]) => [0.3, 0.72].map((t) => ({ sprite: 'dt-string', x: Math.round(x + (u - x) * t), y: Math.round(y + (v - y) * t) }))),
  ...PUDDLES.map(([x, y]) => ({ sprite: 'dt-puddle', x: Math.floor(x), y: Math.floor(y) })),
];

/** 전차 길: 시계탑을 도는 원의 반지름, 큰길에서 원으로 휘는 곡선의 가운데와 반지름 */
const LOOP = 8;
const BEND = [11.3, 4] as const;
/** 길 가운데에서 선로 한 가닥까지(칸) */
const GAUGE = 0.56;

/** 전차 길의 세 선까지의 거리(칸): 큰길 가운데의 곧은 길, 시계탑을 도는 원, 그 사이의 휜 길. 멀거나 없는 선은 9 */
const lines = { straight: 9, loop: 9, bend: 9 };
function measure(gx: number, gy: number) {
  const dx = Math.abs(gx - HUB);
  const dy = Math.abs(gy - HUB);
  const a = Math.max(dx, dy);
  const b = Math.min(dx, dy);
  lines.straight = a >= BEND[0] ? b : 9;
  lines.loop = a >= BEND[0] ? 9 : Math.abs(Math.hypot(a, b) - LOOP);
  // 휜 길은 큰길에 닿는 점부터 원에 닿는 점(가운데에서 두 원의 가운데를 이은 선)까지만
  lines.bend = a < BEND[0] && BEND[1] * (a - BEND[0]) > BEND[0] * (b - BEND[1]) ? Math.abs(Math.hypot(a - BEND[0], b - BEND[1]) - BEND[1]) : 9;
}
/** 전차 길 가운데까지의 거리(칸) */
export function trackAt(gx: number, gy: number): number {
  measure(gx, gy);
  return Math.min(lines.straight, lines.loop, lines.bend);
}
/** 가장 가까운 쇠 선로까지의 거리(칸). 갈림에서는 두 길의 선로가 엇갈려 지나간다. */
export function railAt(gx: number, gy: number): number {
  measure(gx, gy);
  return Math.min(Math.abs(lines.straight - GAUGE), Math.abs(lines.loop - GAUGE), Math.abs(lines.bend - GAUGE));
}

const FLAT: Record<number, number> = {
  [DOWN.avenue]: 0xb77a5e, [DOWN.walk]: 0xdfd0b4, [DOWN.ring]: 0xd9b39a, [DOWN.court]: 0xe6dac2, [DOWN.plaza]: 0xe2cda9, [DOWN.arcade]: 0xc9cbc4,
  [DOWN.alley]: 0x6d6864, [DOWN.lawn]: 0x9db45e, [DOWN.path]: 0xd2bd9c, [DOWN.terrace]: 0xe6decd, [DOWN.street]: 0xa39a92,
};
/** 도시 지도의 작은 그림에 칠하는 빛깔(맵의 바닥은 fieldCity.ts가 칠한다) */
export function downFlat(p: LookPoint): number {
  const type = (p.built ?? 0) >> 4;
  const c = FLAT[type] ?? FLAT[DOWN.lawn];
  if (type === DOWN.avenue && trackAt(p.gx, p.gy) < 1) return 0x87807a;
  const f = 0.96 + hash2(p.sx >> 1, p.sy) * 0.08;
  return (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
}
