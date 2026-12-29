import type { RoomDef } from '../cityRooms';
import { HALL_DOOR, HALL_SIZE, STAND } from '../ranchPlan';

type Zones = NonNullable<RoomDef['zones']>[number][];
type Props = NonNullable<RoomDef['props']>[number][];
type Walls = NonNullable<RoomDef['walls']>[number][];

/**
 * 큰 축사(2026-12-29): 모두가 함께 쓰는 헛간 하나. 문을 들어서면 앞마당 칸과 보리의 가판대가 있고, 널 통로 둘이 안쪽으로 뻗는다.
 * 통로 양쪽의 구역 열여섯(자리표는 ranchPlan.ts)은 두툼한 짚이고, 울타리와 여물통, 이름 팻말은 주인에 따라 달라 ranchPens.ts가 놓는다.
 * 소품은 통로와 구역에 놓지 않는다: 가장 안쪽 세 칸, 가운데 기둥 줄(y 16), 앞마당의 벽 쪽만.
 */
const COLUMNS = [3, 11, 19, 27];
const ROWS = [0, 10, 17, 27];
const POSTS = [2, 10, 18, 26, 34];

export const RANCH_ROOMS = {
  ranch: {
    name: '목장',
    size: HALL_SIZE,
    look: 'barn',
    out: { at: HALL_DOOR, to: 'plains', art: 'plank' },
    zones: [
      [3, 6, 43, 9, 'barn_walk'],
      [3, 23, 43, 26, 'barn_walk'],
      [35, 3, 43, 29, 'barn_walk'],
      ...COLUMNS.flatMap((x): Zones => ROWS.map((y) => [x, y, x + 7, y + 5, 'bedding'] as const)),
      [0, 0, 2, 5, 'bedding'],
      [0, 27, 2, 32, 'bedding'],
      // 밤: 기둥 등과 가판대의 불빛
      ...POSTS.flatMap((x): Zones => [[x - 4, 5, x + 4, 13, 'lantern'], [x - 4, 19, x + 4, 27, 'lantern']]),
      [34, 10, 43, 22, 'lantern'],
      // 창으로 든 볕
      ...COLUMNS.flatMap((x): Zones => [[x + 1, 2, x + 2, 5, 'sun'], [x + 5, 2, x + 6, 5, 'sun']]),
      [38, 4, 40, 8, 'sun'],
    ],
    walls: [
      ...([0.4, 11, 19, 27, 35, 43.6] as const).flatMap((x): Walls => [['right', 'beam', x], ['frontLeft', 'beam', x]]),
      ...COLUMNS.flatMap((x): Walls => [['right', 'pane', x + 1, 2], ['right', 'pane', x + 5, 2], ['frontLeft', 'pane', x + 1, 2], ['frontLeft', 'pane', x + 5, 2]]),
      ['right', 'tack', 1.8],
      ['right', 'tack', 36.6],
      ['right', 'pane', 38.5, 2],
      ['frontLeft', 'tack', 36.6],
      ['frontLeft', 'pane', 38.5, 2],
      ...([0.4, 6, 10, 23, 27, 32.6] as const).map((y) => ['left', 'beam', y] as const),
      ['left', 'pane', 2, 2],
      ['left', 'pane', 7, 2],
      ['left', 'pane', 24, 2],
      ['left', 'pane', 29, 2],
      ...([0.4, 6, 11, 22, 27, 32.6] as const).map((y) => ['frontRight', 'beam', y] as const),
      ['frontRight', 'pane', 2.5, 2],
      ['frontRight', 'tack', 8.4],
      ['frontRight', 'tack', 24.4],
      ['frontRight', 'pane', 28.5, 2],
    ],
    props: [
      // 가장 안쪽: 건초 다락 둘과 짐
      ['ranch/place/loft-x', 0, 10, 2, 6],
      ['ranch/place/loft-x', 0, 17, 2, 6],
      ['ranch/place/bales', 0, 0, 2, 2],
      ['ranch/place/bales-x', 0, 2, 2, 2],
      ['ruin/fm-hayroll', 0, 4, 1, 1],
      ['ruin/fm-hayroll', 1, 5, 1, 1],
      ['land/fm-wagon', 0, 7, 2, 1],
      ['ruin/fm-sacks', 0, 9, 1, 1],
      ['ranch/place/barrow', 0, 24, 2, 1],
      ['ruin/fm-sacks', 0, 26, 1, 1],
      ['ruin/fm-hayroll', 1, 27, 1, 1],
      ['ruin/fm-hayroll', 0, 28, 1, 1],
      ['ranch/place/bales', 0, 29, 2, 2],
      ['ranch/place/crates', 0, 31, 2, 2],
      // 가운데 줄: 들보를 받치는 기둥과 그 사이의 짐
      ...POSTS.map((x) => ['ranch/place/post', x, 16, 1, 1] as const),
      ...([[5, 'hayroll'], [6, 'hayroll'], [8, 'barrel'], [13, 'sacks'], [14, 'sacks'], [16, 'milk'], [21, 'barrel'], [22, 'hayroll'], [24, 'sacks'], [29, 'hayroll'], [30, 'milk'], [32, 'barrel']] as const).map(([x, name]) => [`ruin/fm-${name}`, x, 16, 1, 1] as const),
      // 앞마당: 뒤쪽 벽에 우유 선반과 작업대, 앞쪽 벽에 짐, 문 양옆의 등
      ['ranch/place/milkshelf', 35, 0, 3, 1],
      ['ruin/fm-milk', 38, 0, 1, 1],
      ['ruin/fm-milk', 39, 0, 1, 1],
      ['ranch/place/bench', 40, 0, 3, 1],
      ['ruin/fm-barrel', 43, 0, 1, 1],
      ['ranch/place/bin-x', 43, 3, 1, 2],
      ['ruin/fm-sacks', 43, 5, 1, 1],
      ['ranch/place/post', 43, 12, 1, 1],
      ['ranch/place/post', 43, 20, 1, 1],
      ['land/fm-wagon-x', 43, 25, 1, 2],
      ['ranch/place/bales', 42, 31, 2, 2],
      ['ruin/fm-hayroll', 41, 32, 1, 1],
      ['ranch/place/crates', 38, 31, 2, 2],
      ['ruin/fm-barrel', 37, 32, 1, 1],
      ['ranch/place/bales-x', 35, 31, 2, 2],
      ['ranch/place/stand-x', STAND.x - 15, STAND.y - 15, STAND.w, STAND.d],
    ] satisfies Props,
  },
} as const satisfies Record<string, RoomDef>;
