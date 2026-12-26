import type { HillMap } from '../hillMaps';
import { CITYTOWER_PARTS } from './citytowerParts';

/**
 * 전망 탑이 선 산(2026-12-25). 땅, 바닥, 나무와 꾸밈은 citytowerParts.ts(도구가 만듦)에 있고 여기에는 건물, 정류장, 길 끝, 맵 밖을 적는다.
 * 건물 안은 rooms/tower.ts다.
 */
/** 줄이 지나는 점: [칸 x, 칸 y, 그 칸의 땅에서 줄까지 px]. 아래 승강장 뒤 아치에서 기둥 셋을 거쳐 위 승강장 앞 아치까지 */
const ROPE: readonly (readonly [number, number, number])[] = [
  [16, 51.2, 58],
  [16, 45.5, 68],
  [16, 34.5, 80],
  [16, 23.5, 90],
  [16, 13.8, 58],
];
const ROPE_GAP = 1.3;
/** 객차 그림의 키(px): 그림 맨 위가 줄에 걸리므로 탈것 길의 높이는 줄 높이에서 이만큼 뺀다. */
const CABIN_TALL = 56;
/** 타고 가는 길: 올라갈 때는 오른쪽 가닥(side 1), 내려올 때는 왼쪽 가닥(side −1). 빈 객차(cableLine.ts)가 다니는 가닥과 같다. */
const strand = (side: 1 | -1) => ROPE.map(([x, y, up]): [number, number, number] => [x - 0.5 + (ROPE_GAP / 2) * side, y - 0.5, up - CABIN_TALL]);

/**
 * 맵 밖 먼 불빛: 남쪽 기슭 아래로 두 줄, 동서로 한 줄씩. 줄마다 조금씩 어긋나게 놓는다.
 * 바깥 풍경이 또렷이 그려지는 안쪽(맵 끝에서 여섯 칸 안)에만 둔다. 안개 속에 놓으면 불빛만 떠서 흰 구름처럼 보인다.
 */
const FAR_LIGHTS: (readonly [number, number])[] = [];
for (let row = 0; row < 2; row++) for (let x = -3 + row * 3; x < 52; x += 6) FAR_LIGHTS.push([x + ((x * 7 + row * 3) % 3), 69 + row * 3 + ((x * 5) % 2)]);
for (let y = 42; y < 68; y += 5) FAR_LIGHTS.push([50 + (y % 3), y], [-3 - (y % 3), y + 2]);

export const CITYTOWER: HillMap = {
  info: { name: '타워 산', color: 0x6c9440, accent: 0xd9ccb0, links: {} },
  look: 'towerhill',
  offMap: true,
  ...CITYTOWER_PARTS,
  // 남쪽에서 올라오는 차도의 가운데 줄. 맵 밖의 길도 이 폭으로 그린다(art/cityLook.ts의 OUT_HALF).
  paths: [[[24.5, 60], [24.5, 68]]],
  pathHalf: 3.6,
  exits: [
    { side: 'east', from: 45, width: 2 },
    { side: 'south', from: 23, width: 3 },
  ],
  buildings: [
    { sprite: 'city/tw-tower', x: 23, y: 6, w: 4, d: 4, name: '전망 타워', door: { to: 'tw_lobby', face: 'y', at: 1, nudge: 18 } },
    { sprite: 'city/tw-station', x: 14, y: 51, w: 4, d: 5, name: '아래 승강장', door: { to: 'tw_low', face: 'y', at: 2 } },
    { sprite: 'city/tw-upper', x: 14, y: 9, w: 4, d: 5, name: '위 승강장', door: { to: 'tw_up', face: 'x', at: 2 } },
  ],
  stops: [{ name: '타워 산 승강장', x: 20, y: 61, stand: [21, 61], sprite: 'city/tw-stop' }],
  rides: [
    { id: 'tower-cable-up', name: '올라가는 케이블카', sprite: 'city/tw-gate', x: 18, y: 56, w: 1, d: 1, stand: [19, 56], car: 'city/tw-cabin', straight: true, path: strand(1), ms: 30_000, to: { at: [19, 14] } },
    { id: 'tower-cable-down', name: '내려가는 케이블카', sprite: 'city/tw-gate', x: 18, y: 14, w: 1, d: 1, stand: [19, 14], car: 'city/tw-cabin', straight: true, path: strand(-1).reverse(), ms: 30_000, to: { at: [19, 56] } },
  ],
  cables: [{ points: ROPE, gap: ROPE_GAP, car: 'city/tw-cabin', ms: 50_000 }],
  // 기슭 아래와 양옆 먼 마을의 불빛 띠
  farLights: FAR_LIGHTS,
  outland: {
    fog: 0xe4e2d4,
    flat: true,
    lit: true,
    woods: [['camp/fir-s', 5], ['camp/fir-m', 4], ['town/street-tree', 4, 'orange'], ['town/street-tree', 3, 'gold'], ['town/street-tree', 2, 'red'], ['land/ct-far-a', 2], ['land/ct-far-a-x', 1], ['land/ct-far-b', 2], ['land/ct-far-b-x', 1], ['land/ct-far-c', 2], ['land/ct-far-d', 1], ['land/ct-far-d-x', 1], ['city/tw-far-e', 1], ['city/tw-far-f', 1], ['city/tw-far-f-x', 1], ['city/tw-far-g', 1], ['city/tw-far-g-x', 1]],
    brush: ['work-bush'],
    cover: 0.5,
  },
};
