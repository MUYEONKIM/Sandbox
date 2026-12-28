import type { Cues, Script } from './room';

export const script: Script = {
  lm_snowfield: {
    'stove': [0, '보기'],
    'fire': [2, '피우기', true],
    'ski': [5, '보기'],
    'cushion': [6, '보기'],
    'logs': [7, '읽기'],
    'bags': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'bench': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_ski: {
    'boots': [1, '털기'],
    'heater': [3, '말리기'],
    'pair': [4, '밟기'],
    'sled': [11, '타기'],
    'broom': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/i-ski', 'tilt'],
  2: ['ruin/i-stove', 'light'],
  3: ['ruin/f-drop', 'fall'],
  5: ['ruin/i-cotton', 'grow'],
  6: ['ruin/i-spike', 'light'],
  10: ['ruin/i-cotton', 'slide', '털기'],
  13: ['ruin/i-spike', 'fall'],
  14: ['ruin/u-shovel', 'tilt', '치우기'],
};
