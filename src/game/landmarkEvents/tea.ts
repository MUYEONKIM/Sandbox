import type { Cues, Script } from './room';

export const script: Script = {
  lm_hotspring: {
    'steam': [0, '보기'],
    'tea': [1, '따르기'],
    'rack': [2, '젓기'],
    'cup': [5, '보기'],
    'lime': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'tub': [11, '우리기'],
    'bench': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_baths: {
    'pipe': [3, '돌리기', true],
    'pail': [4, '기울이기'],
    'bath': [6, '보기'],
    'towels': [8, '읽기'],
    'rest': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/b-tea', 'tilt'],
  2: ['ruin/b-shoot', 'roll'],
  3: ['ruin/u-wheel', 'roll'],
  5: ['ruin/f-puff', 'rise'],
  6: ['ruin/b-lantern', 'light'],
  10: ['ruin/b-fern', 'fall', '줍기'],
  13: ['ruin/y-petals', 'fall'],
  14: ['ruin/v-char', 'light', '살리기'],
};
