import type { RoomDef } from '../cityRooms';
import { BARN_COUNT, barnLevel, barnNo, type BarnLevel } from '../ranchGate';
import { BARN_OPEN_X, BARN_SIZE } from '../ranchPlan';

/**
 * 축사 안(2026-12-29, barn1~barn60). 예순 채가 모두 같은 방이고 넓힌 정도(1, 2, 3)에 따라 소품과 막힌 자리만 다르다. 크기는 서버가 준 값이다(ranchGate.ts barnLevel).
 * 뒤 오른쪽 벽과 앞 왼쪽 변을 따라 우리가 여섯씩 서고 가운데가 통로다. 문 쪽 여덟 칸은 우유 선반과 작업대, 닭의 홰와 둥지 자리다.
 * 아직 넓히지 않은 안쪽은 판자로 막혀 있고 그 뒤로 짐과 건초가 보인다. 자리는 ranchPlan.ts와 함께 바꾼다.
 */
type One = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type BarnId = `barn${One}` | `barn${'1' | '2' | '3' | '4' | '5'}${'0' | One}` | 'barn60';

const DIVIDERS = [2, 5, 8, 11, 14, 17];

function barn(level: BarnLevel): RoomDef {
  const open = BARN_OPEN_X[level];
  // 판자는 막힌 두 칸(open - 2, open - 1)에 서고, 그보다 안쪽에 짐이 쌓인다.
  const shut = level < 3;
  const back = open - 3;
  const cargo: NonNullable<RoomDef['props']> = [
    ['ranch/place/crates', 0, 0, 2, 2],
    ['ranch/place/bales', 1, 4, 2, 2],
    ['ranch/place/bales-x', 1, 15, 2, 2],
    ['ruin/fm-barrel', 0, 19, 1, 1],
    ['ranch/place/crates-x', 5, 1, 2, 2],
    ['land/fm-wagon', 5, 5, 2, 1],
    ['ranch/place/bales', 6, 9, 2, 2],
    ['ruin/fm-hayroll', 5, 13, 1, 1],
    ['ruin/fm-hayroll', 7, 14, 1, 1],
    ['ranch/place/crates', 6, 18, 2, 2],
    ['ruin/fm-sacks', 4, 20, 1, 1],
    ['ruin/fm-sacks', 3, 1, 1, 1],
  ];
  return {
    name: '축사',
    size: BARN_SIZE,
    look: 'barn',
    out: { at: 11, to: 'ranch', art: 'plank' },
    zones: [
      // 가운데 널 통로와 문 앞, 우리마다 두툼한 짚
      [open, 9, 25, 12, 'barn_walk'],
      [18, 0, 25, 2, 'barn_walk'],
      ...DIVIDERS.filter((x) => x > open).flatMap((x): NonNullable<RoomDef['zones']>[number][] => [[x - 2, 0, x - 1, 3, 'bedding'], [x - 2, 18, x - 1, 21, 'bedding']]),
      [18, 17, 22, 21, 'bedding'],
      ...(level === 3 ? [[0, 6, 2, 15, 'bedding'] as const] : []),
      ...(shut ? [[0, 0, open - 1, 21, 'barn_dim'] as const] : []),
      // 밤: 기둥 등과 문 앞의 불빛
      ...[5, 11, 17].filter((x) => x > open).flatMap((x): NonNullable<RoomDef['zones']>[number][] => [[x - 3, 1, x + 4, 7, 'lantern'], [x - 3, 14, x + 4, 20, 'lantern']]),
      [20, 7, 26, 15, 'lantern'],
      // 창으로 든 볕
      [12, 5, 13, 8, 'sun'],
      [18, 4, 20, 8, 'sun'],
      ...(open <= 6 ? [[7, 5, 8, 8, 'sun'] as const] : []),
      ...(open === 0 ? [[2, 5, 3, 8, 'sun'] as const] : []),
    ],
    walls: [
      ...[0.4, 5.5, 11.5, 17.5, 25.6].map((x) => ['right', 'beam', x] as const),
      ...[2.5, 8.5, 14.5].map((x) => ['right', 'pane', x - 1, 2] as const),
      ['right', 'tack', 20.5],
      ['right', 'pane', 22, 2],
      ...[0.4, 7, 15, 21.6].map((y) => ['left', 'beam', y] as const),
      ['left', 'pane', 2.6, 2],
      ['left', 'pane', 17, 2],
      ...[0.4, 7, 15, 21.6].map((y) => ['frontRight', 'beam', y] as const),
      ['frontRight', 'pane', 3, 2],
      ['frontRight', 'pane', 17, 2],
      ...[0.4, 5.5, 11.5, 17.5, 25.6].map((x) => ['frontLeft', 'beam', x] as const),
      ...[2.5, 8.5, 14.5, 21].map((x) => ['frontLeft', 'pane', x - 1, 2] as const),
    ],
    props: [
      // 우리의 칸막이와 통로 쪽 기둥
      ...DIVIDERS.filter((x) => x > open).flatMap((x): NonNullable<RoomDef['props']>[number][] => [['ranch/place/stall-x', x, 1, 1, 3], ['ranch/place/stall-x', x, 18, 1, 3]]),
      ...[5, 11, 17].filter((x) => x > open).flatMap((x): NonNullable<RoomDef['props']>[number][] => [['ranch/place/post', x, 4, 1, 1], ['ranch/place/post', x, 17, 1, 1]]),
      // 문 쪽: 우유 선반, 작업대, 사료 통, 홰, 수레
      ['ranch/place/milkshelf', 19, 0, 3, 1],
      ['ranch/place/bench', 22, 0, 3, 1],
      ['ruin/fm-milk', 22, 1, 1, 1],
      ['ranch/place/bin-x', 25, 4, 1, 2],
      ['ruin/fm-sacks', 25, 7, 1, 1],
      ['ranch/place/roost', 19, 18, 3, 1],
      ['ranch/place/barrow', 23, 19, 2, 1],
      ['ruin/fm-barrel', 25, 16, 1, 1],
      // 건초 다락은 가장 안쪽 벽에 있고, 막혀 있어도 판자 너머로 보인다
      ['ranch/place/loft-x', 0, 7, 2, 6],
      ...(level === 3 ? ([['ranch/place/bales', 0, 14, 2, 2], ['ruin/fm-hayroll', 2, 6, 1, 1]] as const) : []),
      ...(shut ? cargo.filter(([, x, , w]) => x + w <= back + 1) : []),
      ...(shut ? [0, 3, 6, 9, 12, 15, 18].map((y) => ['ranch/place/blocked-x', open - 2, y, 2, 3] as const) : []),
    ],
    closed: shut ? [[0, 0, open - 1, 21]] : [],
  };
}

const SIZES: Readonly<Record<BarnLevel, RoomDef>> = { 1: barn(1), 2: barn(2), 3: barn(3) };

/** 이 방의 지금 자료: 축사는 넓힌 정도를 따르고 다른 방은 그대로다 */
export const barnNow = (id: string): RoomDef | null => {
  const no = barnNo(id);
  return no ? SIZES[barnLevel(no)] : null;
};

export const BARN_ROOMS = Object.fromEntries(Array.from({ length: BARN_COUNT }, (_, i) => [`barn${i + 1}`, SIZES[1]])) as Record<BarnId, RoomDef>;
