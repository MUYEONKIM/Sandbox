import { orchardOpen, ORCHARD_FARM_ROAD } from './orchardGate';
import { fieldPlant } from '../art/fieldLeaves';
import type { SpriteName } from '../art/sprites';
import { FARM_FENCE_SHEET, FARM_PROPS, farmFences } from './farmLayout';
import { ranchOpen } from './ranchGate';

/**
 * 농장 바깥의 들판(2026-12-24 농장 다시 디자인, 사용자 "지금 농장도 디자인이나 배경같은 부분을 좀 업그레이드 하면 좋을텐데").
 * 떠 있는 판이 아니라 넓은 들판 가운데의 농장으로 보이게, 맵 밖에 이어지는 땅을 월드 칸 좌표로 적는다. 그림으로만 쓴다(art/farmOutland.ts):
 * 걷기·블록·총알·미니맵·서버는 이 땅을 모른다. 월드 좌표로 셈해 어느 방향에서 보아도 같은 땅이다.
 * - 북쪽: 완만한 언덕 위의 풍차와 밀밭. 동쪽: 냇물과 물레방아, 해바라기밭. 서쪽: 과수원과 농가, 라벤더밭. 남쪽: 헛간과 사일로, 이웃 밭, 연못.
 * - 포탈이 있는 귀퉁이에서 마을로 가는 길이 나가고, 농장을 한 바퀴 도는 샛길이 네 곳을 잇는다.
 * - 자리와 크기는 모두 제가 정한 것이다. 큰 건물은 맵에서 그 키(px) / 16칸보다 멀리 두어, 어느 쪽이 앞이 되어도 맵 위로 올라오지 않는다.
 */

export const FARM_SPAN = 46;
/** 틀에서 이만큼(칸) 더 나간 데까지 셈한다. 배율 1의 2560 × 1440 화면을 네 방향 모두 덮는다. */
export const FARM_PAD = 58;
/** 멀리 흐려지는 안개. 그림 밖(카메라 바탕)도 이 색이다. */
export const FARM_FOG = 0xb9d3b4;
export const FARM_FOG_SNOW = 0xdbe6ee;

type Pt = readonly [number, number];

/** 흙길(가운데 선). 마을로 가는 길, 남쪽 샛길, 서쪽 샛길, 북동쪽 샛길, 풍차로 오르는 오솔길 */
export const FARM_ROADS: readonly { points: readonly Pt[]; half: number }[] = [
  { half: 0.9, points: [[0.3, 45.7], [-3.5, 48.6], [-8.5, 50.8], [-15, 52], [-24, 56.5], [-36, 59], [-70, 67]] },
  { half: 0.8, points: [[-3.5, 48.6], [3, 51.2], [12, 52.3], [22, 52.4], [32, 52.2], [42, 52.6], [47.5, 51.2], [50.5, 49.3], [55.5, 49.1], [61, 48.2], [70, 45], [110, 37]] },
  { half: 0.8, points: [[-3.5, 48.6], [-6.2, 42], [-7.2, 33], [-7, 24], [-6.5, 12], [-5.5, 2], [-5, -4], [1, -7.6], [10, -8.6], [16, -6.6], [23.5, -5.4], [31, -6.6], [40, -8], [46.5, -6.2], [49, -0.5], [48.8, 12], [48.9, 24], [48.6, 36], [48.9, 45], [50.5, 49.3]] },
  { half: 0.45, points: [[23.5, -5.4], [24.4, -10], [23.9, -16.6]] },
  { half: 0.45, points: [[-7.1, 28], [-8.6, 27.6]] },
  { half: 0.6, points: [[19.5, 52.4], [19.8, 55.6]] },
];

/** 목장이 열려 있을 때만 있는 것(2026-12-29): 동쪽 띠의 빈 두 줄에서 나무 문을 지나 북동쪽으로 가는 흙길과 그 문, 길가의 등 */
const RANCH_ROAD: { points: readonly Pt[]; half: number } = { half: 0.95, points: [[45, 7], [48.9, 7.1], [55, 7], [58.4, 4.6], [60.4, -3], [62.6, -14], [66, -28], [74, -52]] };
export const FARM_RANCH_GATE = { sprite: 'ranch/place/gate' as SpriteName, x: 53, y: 5, w: 1, d: 4, face: [1, 0] as Pt, side: 'right' as const };
export const FARM_RANCH_LAMPS: readonly Pt[] = [[50.6, 5.4], [57.4, 3.4]];
export function farmRoads() {
  const roads = ranchOpen() ? [...FARM_ROADS, RANCH_ROAD] : FARM_ROADS;
  return orchardOpen() ? [...roads, ORCHARD_FARM_ROAD] : roads;
}

/** 냇물(가운데 선): 북동쪽에서 내려와 물레방아를 돌리고 동쪽 변을 따라 흐른 뒤 다리 밑을 지나 연못에 든다. */
export const FARM_STREAM: readonly Pt[] = [[88, -52], [74, -22], [65.5, 0], [62.5, 13], [60.4, 19.4], [56.5, 20.9], [52.8, 21.6], [51.3, 25.5], [51.5, 34], [52.7, 43], [53, 49.2], [54.2, 53], [51, 60], [44, 66.5], [30, 70.5], [10, 72.5], [-12, 78], [-44, 96]];
export const FARM_STREAM_HALF = 1.0;
export const FARM_POND = { x: 55.2, y: 55.6, r: 4.1 };

/** 언덕: 가운데와 반지름. 3단까지 층지고 꼭대기에 풍차가 선다. */
export const FARM_KNOLL = { x: 23.5, y: -18.5, r: 9.6 };
/** 한 단의 높이(px). 언덕 맵의 절벽(8px)보다 낮아 비탈로 보인다. */
export const FARM_STEP = 6;
export const FARM_MAX_LEVEL = 3;

/** 밭과 마당(칸 사각형 x0, y0 ~ x1, y1, 끝 칸은 들지 않음) */
export const Zone = { Meadow: 0, Wheat: 1, Cabbage: 2, Lavender: 3, Sunflower: 4, Orchard: 5, Corn: 6, Yard: 7, Hay: 8 } as const;
export type Zone = (typeof Zone)[keyof typeof Zone];
export const FARM_ZONES: readonly (readonly [number, number, number, number, Zone])[] = [
  [35, -25, 47, -12, Zone.Wheat],
  [0, -27, 12, -14, Zone.Wheat],
  [60, 25, 73, 38, Zone.Sunflower],
  [-21, 1, -9, 22, Zone.Orchard],
  [-14, 24, -8, 32, Zone.Yard],
  [-23, 35, -10, 45, Zone.Lavender],
  [26, 55, 41, 64, Zone.Cabbage],
  [1, 55, 13, 66, Zone.Corn],
  [15, 54, 25, 62, Zone.Yard],
  [-22, 61, -5, 73, Zone.Hay],
  [52, 14, 60, 19, Zone.Yard],
];

/**
 * 큰 건물. (x, y)는 차지하는 칸의 위쪽 모서리, w·d는 칸 수, face는 그림의 얼굴(문, 물레방아 바퀴)이 보는 월드 방향이다.
 * side는 받은 그림에서 얼굴이 놓인 면: 'right'는 오른쪽 앞 면(문), 'left'는 왼쪽 앞 면(물레방아 바퀴). 보기를 돌리면 그 면이 가는 쪽의 그림(-x, -back, -x-back)을 쓴다.
 */
export interface FarmSite {
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
  face: Pt;
  side: 'right' | 'left';
}
export const FARM_MILL: FarmSite = { sprite: 'land/fm-mill', x: 22, y: -20, w: 3, d: 3, face: [0, 1], side: 'right' };
export const FARM_SITES: readonly FarmSite[] = [
  FARM_MILL,
  { sprite: 'land/fm-water', x: 54.5, y: 16.2, w: 4, d: 3, face: [0, 1], side: 'left' },
  { sprite: 'land/fm-house', x: -12.5, y: 26, w: 3, d: 3, face: [1, 0], side: 'right' },
  { sprite: 'land/fm-barn', x: 17, y: 56, w: 4, d: 4, face: [1, 0], side: 'right' },
  { sprite: 'land/fm-silo', x: 22, y: 57.5, w: 2, d: 2, face: [1, 0], side: 'right' },
];
/** 냇물을 건너는 나무다리(남쪽 샛길). 상판이 월드 x 방향으로 놓인다. */
export const FARM_BRIDGE: FarmSite = { sprite: 'land/fm-bridge', x: 51.4, y: 48.2, w: 3, d: 2, face: [0, 1], side: 'left' };

/** 풍차 날개 그림(land/fm-sails): 가로로 8장, 90도를 8로 나눈 것. 축 끝은 풍차 그림(100 × 178, 밑변 가운데가 땅 점) 안의 (92, 43)이다. */
export const FARM_SAILS = { sheet: 'land/fm-sails' as SpriteName, frames: 8, width: 104, height: 172, hubX: 92, hubY: 43, towerW: 100, towerH: 178, frameMs: 130 };

/** 지금 보기(회전 r)에서 그 건물에 쓸 그림 이름의 꼬리: 얼굴이 오른쪽 앞이면 '', 왼쪽 앞이면 '-x', 뒤로 가면 '-back', '-x-back' */
export function siteView({ face, side }: FarmSite, r: number): { tail: '' | '-x' | '-back' | '-x-back'; front: boolean } {
  // 월드 방향을 보기 방향으로(iso.ts viewDir와 같은 셈)
  let [dx, dy] = face;
  for (let k = 0; k < r; k++) [dx, dy] = [-dy, dx];
  // 받은 그림에서 얼굴이 오른쪽 앞 면(보기 +x)에 있으면 그대로, 왼쪽 앞 면(보기 +y)에 있으면 두 축을 바꿔 본다.
  if (side === 'left') [dx, dy] = [dy, dx];
  if (dx > 0) return { tail: '', front: true };
  if (dy > 0) return { tail: '-x', front: true };
  return dx < 0 ? { tail: '-back', front: false } : { tail: '-x-back', front: false };
}

/**
 * 바깥 건물 그림마다 불이 켜지는 창의 가운데(그림 안 픽셀). 그림이 방향마다 따로 그려져 창 자리가 달라 그림에서 잰 값이다.
 * 적지 않은 그림은 그 방향에서 켜지 않는다: 물레방아 뒷모습은 창이 없고, 바퀴가 오른쪽에 오는 방향은 창이 버드나무에 가린다. 헛간 다락 창은 사일로에 가려 뺐다. 빛은 art/farmOutland.ts farmSiteGlows가 놓는다.
 */
export const FARM_WINDOWS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  'land/fm-mill': [[33, 124], [38, 76]],
  'land/fm-mill-x': [[67, 124], [61, 76]],
  'land/fm-mill-back': [[43, 77]],
  'land/fm-mill-x-back': [[57, 77]],
  'land/fm-water': [[92, 79]],
  // 목장으로 가는 나무 문에 건 등
  'ranch/place/gate': [[5, 40]],
  'ranch/place/gate-x': [[87, 40]],
  'land/fm-house': [[20, 75], [40, 82]],
  'land/fm-house-x': [[79, 75], [60, 82]],
  'land/fm-house-back': [[29, 74]],
  'land/fm-house-x-back': [[67, 74]],
  'land/fm-barn': [[31, 109]],
  'land/fm-barn-x': [[102, 109]],
  'land/fm-barn-back': [[100, 103]],
  'land/fm-barn-x-back': [[34, 103]],
};

/** 밤에 켜는 빛(lights.ts enter에 소품처럼 넘김, glow.ts FIXED_LIGHTS의 'fm-post'): 울타리의 작은 등 */
export function farmGlows(): { sprite: string; x: number; y: number; lift?: number }[] {
  const out: { sprite: string; x: number; y: number; lift?: number }[] = [];
  for (const { x, y, side, look } of farmFences()) {
    if (look === undefined || look % 3 !== 2) continue;
    // 등은 조각 가운데 기둥에 달렸다: 변의 가운데
    out.push({ sprite: 'fm-post', x: side === 'top' ? x : x - 0.5, y: side === 'top' ? y - 0.5 : y });
  }
  return out;
}

/** 바깥 들판에 서는 나무와 작은 것(그림 이름). 키가 큰 것은 맵에서 먼 자리에만 선다(art/farmOutland.ts). */
export const FARM_WOODS = {
  oak: 'land/fm-oak',
  oakSmall: 'land/fm-oak-b',
  apple: 'land/fm-apple',
  willow: 'land/fm-willow',
  poplar: 'ruin/fm-poplar',
  birch: 'ruin/fm-birch',
  shrub: 'ruin/fm-shrub',
  reeds: 'ruin/fm-reeds',
  rock: 'ruin/fm-rock',
  stook: 'ruin/fm-stook',
  hayroll: 'ruin/fm-hayroll',
  haystack: 'farm-haystack',
  boat: 'land/fm-boat',
  woodpile: 'land/fm-woodpile',
  sign: 'ruin/fm-sign',
  lamp: 'ruin/fm-lamp',
  sunflower: 'ruin/fm-sunflower',
  pumpkins: 'ruin/fm-pumpkins',
} as const satisfies Record<string, SpriteName>;

/** 농장에 들어갈 때 읽어 둘 그림(처음에 읽지 않는 land/·ruin/ 것): 맵 안 소품, 울타리 시트, 바깥 건물과 나무, 풍차 날개 */
export function farmSprites(): SpriteName[] {
  const names = new Set<SpriteName>([FARM_FENCE_SHEET as SpriteName, FARM_SAILS.sheet, FARM_BRIDGE.sprite]);
  for (const { sprite } of FARM_PROPS) names.add(sprite);
  for (const { sprite } of FARM_SITES) names.add(sprite);
  if (ranchOpen()) names.add(FARM_RANCH_GATE.sprite).add('ranch/place/gate-x').add('ranch/place/sign');
  for (const name of Object.values(FARM_WOODS)) names.add(name);
  return [...names].map(fieldPlant).filter((name) => /^(field|land|ruin|ranch)\//.test(name));
}
