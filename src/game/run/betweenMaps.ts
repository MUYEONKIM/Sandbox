import type { HillMap } from '../hillMaps';
import { at, bog } from './small';

/** 한 길을 따라 세네 걸음이면 마주치는 곳. 바깥 길과 서리, 모래의 결도 안쪽과 잇는다. */
const lane = [
  '       .........', '     ..............', '   ..................', '  ....................',
  '  .....................', ' ......................', ' .......................', '........................',
  '........................', '........................', '........................', '........................',
  '........................', '........................', '........................', '........................',
  ' .......................', ' ......................', '  .....................', '  ....................',
  '   ..................', '    ...............', '     .............', '      ..........',
] as const;

const road = {
  rows: lane, offMap: true, snowless: true, sunless: true, exits: [], pathHalf: 1.5,
  paths: [[[11, 24], [11.2, 19.8], [12.5, 16.2], [12.5, 11.5]]],
  run: { enter: { at: [12, 16], face: [0, -1] } },
} as const;
const fields = {
  flat: true, smooth: true, roads: [{ from: [11, 23.5], to: [0, 1] }], cover: 0.33,
} as const;

/** 전투 없이 잠시 들르는 길목. 잔교 한쪽은 배가 댈 수 있도록 비운다. */
function place({ info, ...data }: Omit<HillMap, 'info'> & { info: Omit<HillMap['info'], 'links'> }): HillMap {
  return { ...data, info: { ...info, links: {} } };
}
export const BETWEEN_MAPS = {
  marshrun_fog: { ...bog('안개 나루', 'isle', {
    rows: [
      '      ~~~~~~~~~~~~',
      '    ~~~~~~~~~~~~~~~~',
      '  ~~~~~~~~~~~~~~~~~~~~',
      ' ~~~~~~~~~~~~~~~~~~~~~~',
      ' ~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~...~~~===~~~~~~~~~~',
      '~~~~.....~~===~~~~~~~~~~',
      '~~~......~~===~~~~~~~~~~',
      '~~.......~~===~~~~~~~~~~',
      '~~........~===~~~..~~~~~',
      '~~~............~.....~~~',
      '~~~~..................~~',
      ' ~~~~................~~',
      '  ~~~................~',
      '  ~~~~..............~~',
      '    ~~~............~',
      '    ~~~~~~.....~~~~~',
      '     ~~~~~...~~~~~~',
    ],
    paths: [[[10.8, 24], [11.2, 21.5], [12.3, 19.4], [12.5, 16.2]]],
    soils: [['gravel', 11.8, 16.1, 2.8], ['gravel', 6.7, 12.2, 2.7], ['sand', 15.6, 16.8, 1.9],
      ['glow', 14.1, 11.4, 2.9], ['grass', 17.7, 19.4, 3], ['stone', 8, 19.3, 2], ['dirt', 13, 21.8, 2.7]],
    trees: [
      ...at('ruin/ms-tree-a', [6, 18], [20, 17]),
      ...at('ruin/ms-tree-b', [8, 21], [16, 22]),
      ...at('ruin/ms-tree-c', [4, 15], [19, 20]),
      ...at('ruin/ms-stump-a', [9, 16], [15, 19]),
      ...at('ruin/ms-rocks', [5, 14], [7, 19], [10, 21], [17, 16], [18, 19]),
    ],
    tall: [
      ...at('ruin/ms-reeds-b', [8, 14], [6, 13], [15, 16], [18, 15]),
      ...at('ruin/ms-reeds-a', [5, 13], [8, 17], [14, 16], [17, 15]),
      ...at('ruin/ms-reeds-c', [4, 13], [9, 15], [17, 17]),
    ],
    run: { enter: { at: [12, 14], face: [0, -1] } },
    lakes: [[12, 2, 18], [7, -22, 23], [34, 4, 18], [-12, 4, 17], [21, 24, 7], [3, 24, 6]],
    seed: 114,
    leave: [{ from: [10.8, 23.5], to: [0, 1] }],
  }), look: 'ferry', sunless: true, mist: { color: 0x65909f, amount: 0.22, thick: [[10, 2, 11, 0.54], [21, 10, 8, 0.42]] } },
  starrun_starfall: place({
    ...road, info: { name: '별이 떨어진 자리', color: 0x7279a1, accent: 0xffce74, background: '#212950' },
    look: 'starSand', pathHalf: 0.94, run: { enter: { at: [12, 15], face: [0, -1] } },
    soils: [['gravel', 8, 12, 4], ['gravel', 14, 10, 3], ['gravel', 16, 16, 2]],
    trees: [], mist: { color: 0x242958, amount: 0.54, thick: [[3, 2, 12, 1], [20, 5, 10, 1], [6, 22, 9, 1]] },
    outland: { ...fields, seed: 463, fog: 0x272e57, woods: [], brush: [] },
  }),
  abyssrun_harbor: place({
    ...road, info: { name: '얼어붙은 항구', color: 0x264561, accent: 0xb9dcf7, background: '#112039' },
    look: 'frozenPier', run: { enter: { at: [12, 14], face: [0, -1] } }, rows: [
      ...Array<string>(6).fill('~~~~~~~~~~~~~~~~~~~~~~~~'),
      '~~~~~~~~~~======~~~~~~~~', '~~~~~~~~~~======~~~~~~~~', '~~~~~~~~~~======~~~~~~~~',
      '~~~~~~~~~~~======~~~~~~~', '~~~~~~~~~~========~~~~~~', '~~~~~~~~~~========~~~~~~',
      '~~~~~~~~~~========~~~~~~', '~~~~~~~~~~======~~~~~~~~', '~~~~~~~~~~=====~~~~~~~~~',
      '~~~~~~~~~~~====~~~~~~~~~', '~~~~~~~~~~~====~~~~~~~~~', '~~~~~~~~~~~~==~~~~~~~~~~',
      ...Array<string>(6).fill('~~~~~~~~~~~~~~~~~~~~~~~~'),
    ],
    trees: [],
    mist: { color: 0x486098, amount: 0.21, thick: [[5, 1, 8, 1.3], [23, 3, 11, 1.6]] },
    outland: { ...fields, roads: [], seed: 971, fog: 0x192a46, woods: [], brush: [],
      waters: [{ lake: [12, 12], r: 56 }], stillWaters: true },
  }),
  hellrun_darktown: place({
    ...road, info: { name: '불 꺼진 마을', color: 0x393353, accent: 0xeee2b8, background: '#101127' },
    look: 'unlitLane', paths: [...road.paths, [[12.5, 11.5], [12.4, 9], [10, 6], [6, 4], [2, 3]]],
    soils: [['stone', 6, 14, 4], ['stone', 17, 12, 6], ['stone', 10, 6, 4], ['stone', 14, 17, 3]],
    trees: [], mist: { color: 0x131126, amount: 0.72, thick: [[5, 2, 12, 1], [22, 12, 9, 1], [5, 23, 11, 1]] },
    outland: { ...fields, seed: 233, fog: 0x101127, woods: [], brush: [] },
  }),
} as const;

export type BetweenMap = keyof typeof BETWEEN_MAPS;
export const BETWEEN_ROADS: Partial<Record<string, { to: string; stop: BetweenMap }>> = {
  marsh: { to: 'cliff', stop: 'marshrun_fog' },
  star: { to: 'bone', stop: 'starrun_starfall' },
  abyss: { to: 'dragon', stop: 'abyssrun_harbor' },
  hell: { to: 'castle', stop: 'hellrun_darktown' },
};
export const isBetweenMap = (map: string): map is BetweenMap => Object.hasOwn(BETWEEN_MAPS, map);
