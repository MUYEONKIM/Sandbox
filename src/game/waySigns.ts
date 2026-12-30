import type { SpriteName } from '../art/sprites';
import type { HillSign } from './hillMaps';
import { gateOpen, type LinkGate } from './mapLinks';
import type { MapId } from './maps';
import { townFloorCode } from './townPlan';

/**
 * 길 안내(2026-12-26 사용자 "시작마을에서 길이 어디로 안내되는지 모호하다"): 갈림길 이정표와 길 끝 표지.
 * 맵마다 아래 두 표에 한 줄씩 더하면 그림, 이름표, 미니맵과 지도의 이름이 함께 생긴다(어느 맵이든 됨).
 * 표지 그림이 서는 칸은 저절로 막힌다(map.ts). 그 칸은 서버의 블록 금지 칸이어야 한다: 시작마을은 townPlan.ts RESERVED_ROWS·DECOR_ROWS와 plains_reserved·plains_decor_code,
 * 언덕 방식 맵은 map_closed_rows. 칸을 바꾸면 SQL도 맞춘다.
 */

/** 길 끝 하나 */
export interface WayEnd {
  /** 이어지는 맵(이 맵으로 가는 포탈의 '→ 이름'은 달지 않는다) */
  to: MapId | 'adventure';
  name: string;
  /** 이름표가 서는 땅 점(칸 좌표, 소수 가능)과 땅에서 올린 높이(px) */
  at: readonly [gx: number, gy: number];
  lift: number;
  /** 길 양옆에 서는 표지(한 칸씩 막음). 이미 문이 그려진 곳은 비운다. */
  marks?: readonly (readonly [sprite: SpriteName, x: number, y: number])[];
  /** 이 이음이 닫혀 있으면 이름표를 달지 않는다(mapLinks.ts gateOpen). 표지 그림은 그대로 서서 막는 칸이 바뀌지 않는다. */
  gate?: LinkGate;
}

const ENDS: Partial<Record<MapId, readonly WayEnd[]>> = {
  plains: [
    { to: 'backhill', name: '뒷산', at: [49.5, 0.5], lift: 66, marks: [['town/way-hill', 47, 0], ['town/way-hill', 52, 0]] },
    { to: 'farm', name: '농장', at: [63.5, 28], lift: 58 },
    { to: 'orchard', name: '과수원', at: [63.5, 33], lift: 58, gate: 'orchard' },
    { to: 'adventure', name: '모험하기', at: [63.5, 49.5], lift: 66, marks: [['town/way-adv', 63, 47], ['town/way-adv', 63, 52]] },
    { to: 'forest', name: '전쟁터', at: [10.5, 63.5], lift: 66, marks: [['town/way-war', 8, 63], ['town/way-war', 12, 63]] },
    { to: 'cityhomes', name: '주택가', at: [0.5, 40], lift: 60, marks: [['town/way-homes', 0, 38], ['town/way-homes', 0, 41]] },
    { to: 'campfire', name: '캠프파이어', at: [0.5, 33], lift: 76, marks: [['campfire/woodpile', 0, 31], ['work-lantern', 0, 34]] },
  ],
  backhill: [{ to: 'plains', name: '시작마을', at: [46.5, 72.5], lift: 66, marks: [['town/way-town', 48, 71]] }],
  cityhomes: [{ to: 'plains', name: '시작마을', at: [49.5, 30], lift: 66, marks: [['town/way-town', 49, 28], ['town/way-town', 49, 31]] }],
  citydown: [
    { to: 'cityhomes', name: '주택가', at: [79.5, 40], lift: 60, marks: [['city/dt-post', 78, 37], ['city/dt-post', 78, 42]] },
    { to: 'cityriver', name: '강변', at: [0.5, 40], lift: 60, marks: [['city/dt-post', 1, 37], ['city/dt-post', 1, 42]] },
    { to: 'citytower', name: '타워 산', at: [40.5, 0.5], lift: 60, marks: [['city/dt-post', 38, 1], ['city/dt-post', 42, 1]] },
    { to: 'citymarket', name: '시장 골목', at: [40, 79.5], lift: 60, marks: [['city/dt-post', 38, 78], ['city/dt-post', 41, 78]] },
  ],
  citymarket: [{ to: 'cityschool', name: '학교 정문 앞', at: [39.5, 18.5], lift: 60, marks: [['city/dt-post', 38, 16], ['city/dt-post', 38, 20]] }],
  cityschool: [{ to: 'citymarket', name: '시장 골목', at: [0.5, 18.5], lift: 60, marks: [['city/dt-post', 2, 16], ['city/dt-post', 2, 20]] }],
  cityriver: [
    { to: 'citydown', name: '번화가', at: [91.5, 52], lift: 60, marks: [['city/dt-post', 90, 49], ['city/dt-post', 90, 54]] },
    { to: 'fairgate', name: '놀이공원', at: [32, 0.5], lift: 60, marks: [['city/dt-post', 29, 1], ['city/dt-post', 34, 1]] },
    { to: 'citygate', name: '역 앞 광장', at: [32, 83.5], lift: 60, marks: [['city/dt-post', 29, 82], ['city/dt-post', 34, 82]] },
  ],
  orchard: [{ to: 'plains', name: '시작마을', at: [0.5, 25], lift: 66, gate: 'orchard' }],
  campfire: [{ to: 'plains', name: '시작마을', at: [23, 37.5], lift: 76 }],
  duskfield: [
    { to: 'plains', name: '시작마을', at: [0.5, 13], lift: 60, marks: [['ruin/pl-post', 1, 10], ['ruin/pl-post', 1, 15]] },
    { to: 'bramble', name: '덤불 샛길', at: [36, 0.5], lift: 60, marks: [['ruin/pl-post', 33, 1], ['ruin/pl-post', 38, 1]] },
    { to: 'goldpath', name: '금빛 풀길', at: [59.5, 28], lift: 60, marks: [['ruin/pl-post', 58, 25], ['ruin/pl-post', 58, 30]] },
  ],
  goldpath: [
    { to: 'duskfield', name: '어스름 들판', at: [0.5, 28], lift: 60, marks: [['ruin/pl-post', 1, 25], ['ruin/pl-post', 1, 30]] },
    { to: 'bramble', name: '덤불 샛길', at: [11.5, 0.5], lift: 60, marks: [['ruin/pl-post', 9, 1], ['ruin/pl-post', 13, 1]] },
    { to: 'beasthill', name: '괴수의 언덕', at: [42, 0.5], lift: 60, marks: [['ruin/pl-post', 39, 1], ['ruin/pl-post', 44, 1]] },
  ],
  bramble: [
    { to: 'duskfield', name: '어스름 들판', at: [22, 61.5], lift: 60, marks: [['ruin/pl-post', 19, 60], ['ruin/pl-post', 24, 60]] },
    { to: 'goldpath', name: '금빛 풀길', at: [47.5, 61.5], lift: 60, marks: [['ruin/pl-post', 45, 60], ['ruin/pl-post', 49, 60]] },
    { to: 'beasthill', name: '괴수의 언덕', at: [59.5, 19.5], lift: 60, marks: [['ruin/pl-post', 58, 17], ['ruin/pl-post', 58, 21]] },
  ],
  beasthill: [
    { to: 'goldpath', name: '금빛 풀길', at: [30, 59.5], lift: 60, marks: [['ruin/pl-post', 27, 58], ['ruin/pl-post', 32, 58]] },
    { to: 'bramble', name: '덤불 샛길', at: [0.5, 32.5], lift: 60, marks: [['ruin/pl-post', 1, 30], ['ruin/pl-post', 1, 34]] },
    { to: 'marshgate', name: '안개 늪 어귀', at: [28.5, 0.5], lift: 60, gate: 'marsh', marks: [['ruin/pl-post', 26, 2], ['ruin/pl-post', 30, 2]] },
  ],
  marshgate: [
    { to: 'beasthill', name: '괴수의 언덕', at: [39.5, 59.5], lift: 60, marks: [['ruin/ms-lamp-a', 37, 58], ['ruin/ms-lamp-b', 41, 58]] },
    { to: 'isleway', name: '외딴 섬길', at: [0.5, 34], lift: 60, marks: [['ruin/ms-lamp-a', 1, 31], ['ruin/ms-lamp-b', 1, 36]] },
    { to: 'blackpool', name: '검은 웅덩이', at: [43, 0.5], lift: 60, marks: [['ruin/ms-lamp-a', 40, 1], ['ruin/ms-lamp-b', 45, 1]] },
  ],
  isleway: [
    { to: 'marshgate', name: '안개 늪 어귀', at: [61.5, 30], lift: 60, marks: [['ruin/ms-lamp-a', 60, 27], ['ruin/ms-lamp-b', 60, 32]] },
    { to: 'blackpool', name: '검은 웅덩이', at: [47.5, 0.5], lift: 60, marks: [['ruin/ms-lamp-a', 45, 1], ['ruin/ms-lamp-b', 49, 1]] },
    { to: 'wraithfen', name: '망령의 늪', at: [11, 0.5], lift: 60, marks: [['ruin/ms-lamp-a', 8, 1], ['ruin/ms-lamp-b', 13, 1]] },
  ],
  blackpool: [
    { to: 'marshgate', name: '안개 늪 어귀', at: [49, 61.5], lift: 60, marks: [['ruin/ms-lamp-a', 46, 60], ['ruin/ms-lamp-b', 51, 60]] },
    { to: 'isleway', name: '외딴 섬길', at: [0.5, 47.5], lift: 60, marks: [['ruin/ms-lamp-a', 1, 45], ['ruin/ms-lamp-b', 1, 49]] },
    { to: 'wraithfen', name: '망령의 늪', at: [0.5, 12.5], lift: 60, marks: [['ruin/ms-lamp-a', 1, 10], ['ruin/ms-lamp-b', 1, 14]] },
  ],
  wraithfen: [
    { to: 'isleway', name: '외딴 섬길', at: [15, 61.5], lift: 60, marks: [['ruin/ms-lamp-a', 12, 60], ['ruin/ms-lamp-b', 17, 60]] },
    { to: 'blackpool', name: '검은 웅덩이', at: [59.5, 34.5], lift: 60, marks: [['ruin/ms-lamp-a', 58, 32], ['ruin/ms-lamp-b', 58, 36]] },
    { to: 'rootgate', name: '뿌리 어귀', at: [30, 0.5], lift: 60, gate: 'forest', marks: [['ruin/ms-lamp-a', 27, 1], ['ruin/ms-lamp-b', 32, 1]] },
  ],
  rootgate: [
    { to: 'wraithfen', name: '망령의 늪', at: [29, 59.5], lift: 60, gate: 'forest', marks: [['ruin/pl-post', 26, 58], ['ruin/pl-post', 31, 58]] },
    { to: 'gladeway', name: '달빛 빈터', at: [0.5, 21], lift: 60, marks: [['ruin/pl-post', 1, 18], ['ruin/pl-post', 1, 23]] },
    { to: 'thornway', name: '가시 골짜기', at: [39, 0.5], lift: 60, marks: [['ruin/pl-post', 36, 1], ['ruin/pl-post', 41, 1]] },
  ],
  gladeway: [
    { to: 'rootgate', name: '뿌리 어귀', at: [63.5, 45], lift: 60, marks: [['ruin/pl-post', 62, 42], ['ruin/pl-post', 62, 47]] },
    { to: 'thornway', name: '가시 골짜기', at: [48.5, 0.5], lift: 60, marks: [['ruin/pl-post', 46, 1], ['ruin/pl-post', 50, 1]] },
    { to: 'oldgrove', name: '고목의 뜰', at: [9.5, 0.5], lift: 60, marks: [['ruin/pl-post', 7, 1], ['ruin/pl-post', 11, 1]] },
  ],
  thornway: [
    { to: 'rootgate', name: '뿌리 어귀', at: [31, 63.5], lift: 60, marks: [['ruin/pl-post', 28, 62], ['ruin/pl-post', 33, 62]] },
    { to: 'gladeway', name: '달빛 빈터', at: [0.5, 47.5], lift: 60, marks: [['ruin/pl-post', 1, 45], ['ruin/pl-post', 1, 49]] },
    { to: 'oldgrove', name: '고목의 뜰', at: [0.5, 12.5], lift: 60, marks: [['ruin/pl-post', 1, 10], ['ruin/pl-post', 1, 14]] },
  ],
  oldgrove: [
    { to: 'gladeway', name: '달빛 빈터', at: [18.5, 62.5], lift: 60, marks: [['ruin/pl-post', 16, 61], ['ruin/pl-post', 20, 61]] },
    { to: 'thornway', name: '가시 골짜기', at: [59.5, 38.5], lift: 60, marks: [['ruin/pl-post', 58, 36], ['ruin/pl-post', 58, 40]] },
    { to: 'cragfoot', name: '벼랑 어귀', at: [31.5, 0.5], lift: 60, gate: 'cliff', marks: [['ruin/pl-post', 29, 1], ['ruin/pl-post', 33, 1]] },
  ],
  cragfoot: [
    { to: 'oldgrove', name: '고목의 뜰', at: [26.5, 59.5], lift: 60, gate: 'cliff', marks: [['ruin/cl-lamp-a', 24, 58], ['ruin/cl-lamp-b', 28, 58]] },
    { to: 'ledgepath', name: '바위 난간길', at: [0.5, 11.5], lift: 60, marks: [['ruin/cl-lamp-a', 1, 9], ['ruin/cl-lamp-b', 1, 13]] },
    { to: 'windgap', name: '바람골', at: [41.5, 0.5], lift: 60, marks: [['ruin/cl-lamp-a', 39, 1], ['ruin/cl-lamp-b', 43, 1]] },
  ],
  ledgepath: [
    { to: 'cragfoot', name: '벼랑 어귀', at: [59.5, 51.5], lift: 60, marks: [['ruin/cl-lamp-a', 58, 49], ['ruin/cl-lamp-b', 58, 53]] },
    { to: 'windgap', name: '바람골', at: [59.5, 29.5], lift: 60, marks: [['ruin/cl-lamp-a', 58, 27], ['ruin/cl-lamp-b', 58, 31]] },
    { to: 'cragtop', name: '낭떠러지 끝', at: [11.5, 0.5], lift: 60, marks: [['ruin/cl-lamp-a', 9, 1], ['ruin/cl-lamp-b', 13, 1]] },
  ],
  windgap: [
    { to: 'cragfoot', name: '벼랑 어귀', at: [15.5, 59.5], lift: 60, marks: [['ruin/cl-lamp-a', 13, 58], ['ruin/cl-lamp-b', 17, 58]] },
    { to: 'ledgepath', name: '바위 난간길', at: [0.5, 31.5], lift: 60, marks: [['ruin/cl-lamp-a', 1, 29], ['ruin/cl-lamp-b', 1, 33]] },
    { to: 'cragtop', name: '낭떠러지 끝', at: [49.5, 0.5], lift: 60, marks: [['ruin/cl-lamp-a', 47, 1], ['ruin/cl-lamp-b', 51, 1]] },
  ],
  cragtop: [
    { to: 'ledgepath', name: '바위 난간길', at: [16.5, 63.5], lift: 60, marks: [['ruin/cl-lamp-a', 14, 62], ['ruin/cl-lamp-b', 18, 62]] },
    { to: 'windgap', name: '바람골', at: [51.5, 47.5], lift: 60, marks: [['ruin/cl-lamp-a', 50, 45], ['ruin/cl-lamp-b', 50, 49]] },
  ],
};

/** 갈림길 이정표. 판마다 화살표와 이름이 있고 화살표는 to(칸 방향)가 화면에 놓이는 쪽을 가리킨다. */
const POSTS: Partial<Record<MapId, readonly HillSign[]>> = {
  citymarket: [post(24, 20, [[1, 0], '학교 정문 앞'], [[-1, 0], '역 앞 광장'], [[0.4, 1], '시장 안뜰'])],
  cityschool: [post(9, 16, [[-1, 0.4], '시장 골목'], [[0, -1], '학교'], [[1, 0.4], '빌라촌'], [[1, -1], '주택가'])],
  plains: [
    // 광장 남서쪽(접속해서 서는 칸 (21, 27) 곁)
    post(23, 30, [[1, -1], '뒷산'], [[1, 0], '농장 · 목장 · 과수원'], [[0, 1], '모험하기 · 전쟁터'], [[-1, 1], '주택가 · 캠프파이어']),
    // 광장 동쪽 길과 장터 큰길이 만나는 곳
    post(51, 22, [[0, -1], '뒷산'], [[1, 0.4], '농장 · 목장 · 과수원'], [[0, 1], '모험하기'], [[-1, 0], '광장']),
    // 농장 거리의 갈림목: 축사, 과수원 문, 농장으로 갈라진다.
    { ...post(58, 28, [[0, -1], '목장'], [[1, 0], '농장'], [[0.5, 1], '과수원']), lift: 30 },
    // 광장 남쪽 길과 서쪽 길이 만나는 곳
    post(23, 41, [[-1, 0], '주택가 · 캠프파이어'], [[0, 1], '모험하기 · 전쟁터'], [[0, -1], '광장']),
    // 광장 남쪽 길과 남쪽 큰길이 만나는 곳
    post(26, 48, [[1, 0], '모험하기'], [[-1, 0], '전쟁터'], [[0, -1], '광장']),
    // 서쪽 길에서 캠프파이어로 꺾는 곳
    post(10, 38, [[-1, 0], '주택가'], [[-1, -1], '캠프파이어'], [[1, 0], '광장']),
  ],
  duskfield: [post(31, 29, [[0, -1], '덤불 샛길'], [[1, 0], '금빛 풀길'])],
  goldpath: [post(16, 25, [[0, -1], '덤불 샛길'], [[1, 0], '괴수의 언덕'], [[-1, 0], '어스름 들판'])],
  bramble: [post(35, 39, [[0, -1], '괴수의 언덕'], [[1, 1], '금빛 풀길'], [[-1, 1], '어스름 들판'])],
  beasthill: [post(26, 50, [[0, 1], '금빛 풀길'], [[-1, -0.6], '덤불 샛길'])],
  marshgate: [post(36, 39, [[-1, 0], '외딴 섬길'], [[0, -1], '검은 웅덩이'], [[0, 1], '괴수의 언덕'])],
  isleway: [post(35, 32, [[1, 0], '안개 늪 어귀'], [[0.6, -1], '검은 웅덩이'], [[-1, 0], '망령의 늪'])],
  blackpool: [
    post(41, 49, [[1, 1], '안개 늪 어귀'], [[-1, 0], '외딴 섬길'], [[1, -1], '망령의 늪']),
    post(21, 43, [[-1, 0], '외딴 섬길'], [[-0.4, -1], '망령의 늪'], [[1, 0], '안개 늪 어귀']),
  ],
  wraithfen: [post(27, 39, [[-1, 0.6], '외딴 섬길'], [[1, -0.4], '검은 웅덩이'])],
  rootgate: [post(31, 28, [[-1, 0], '달빛 빈터'], [[1, -1], '가시 골짜기'], [[-0.4, 1], '망령의 늪'])],
  gladeway: [post(41, 42, [[1, 0.4], '뿌리 어귀'], [[0.3, -1], '가시 골짜기'], [[-1, -1], '고목의 뜰'])],
  thornway: [post(27, 53, [[0, 1], '뿌리 어귀'], [[-1, 0], '달빛 빈터'], [[1, -1], '고목의 뜰'])],
  oldgrove: [post(27, 49, [[-1, 1], '달빛 빈터'], [[1, -0.4], '가시 골짜기'])],
  cragfoot: [post(27, 14, [[-1, 0], '바위 난간길'], [[1, -0.6], '바람골'], [[0, 1], '고목의 뜰'])],
  ledgepath: [post(46, 29, [[1, 0], '바람골'], [[0, -1], '낭떠러지 끝'], [[-1, 0.4], '벼랑 어귀'])],
  windgap: [
    post(18, 41, [[0, 1], '벼랑 어귀'], [[-1, -0.6], '바위 난간길'], [[1, 0], '낭떠러지 끝']),
    post(43, 34, [[0.3, -1], '낭떠러지 끝'], [[-1, 0], '바위 난간길 · 벼랑 어귀']),
  ],
  cragtop: [post(22, 45, [[-0.4, 1], '바위 난간길'], [[1, 0], '바람골'])],
};

const POST_SPRITE: SpriteName = 'town/way-post';

function post(x: number, y: number, ...ways: (readonly [readonly [number, number], string])[]): HillSign {
  // 판의 아래 끝이 기둥 가운데쯤에 온다(그림 높이 66px)
  return { x, y, lift: 20, ways: ways.map(([to, text]) => ({ to, text })) };
}

export const wayEnds = (id: MapId): readonly WayEnd[] => (ENDS[id] ?? []).filter(({ gate }) => !gate || gateOpen(gate));
export const wayPosts = (id: MapId): readonly HillSign[] => POSTS[id] ?? [];

/** 이정표와 길 끝 표지의 그림(map.ts가 한 칸 소품으로 세우고 칸을 막음) */
export function waySprites(id: MapId): { sprite: SpriteName; x: number; y: number }[] {
  return [
    ...wayPosts(id).map(({ x, y }) => ({ sprite: POST_SPRITE, x, y })),
    ...(ENDS[id] ?? []).flatMap(({ marks = [] }) => marks.map(([sprite, x, y]) => ({ sprite, x, y }))),
  ];
}

/**
 * 시작마을 흙바닥에 까는 디딤돌(서쪽 길에서 캠프파이어 문까지). 바닥 그림을 옮길 때 한 번 얹는다(art/villageField.ts).
 * 걷는 바닥 그대로라 칸을 막지 않고 서버 판(plains_floor_code)도 그대로다. 그 칸의 바닥을 지우면 돌도 같이 지워진다.
 */
export const TOWN_STEPS: readonly (readonly [x: number, y: number])[] = [[8, 37], [7, 36], [6, 36], [5, 35], [4, 35], [3, 34], [2, 34], [1, 33]];

/** 시작마을의 포장한 길과 광장 칸인지(미니맵이 길을 칠함) */
export const isTownRoad = (x: number, y: number) => 'TSP'.includes(townFloorCode(x, y));
