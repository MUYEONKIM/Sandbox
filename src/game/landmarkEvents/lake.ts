import type { Cues, Script } from './room';

export const script: Script = {
  lm_lakeside: {
    'chart': [0, '보기'],
    'work': [1, '감기', true],
    'oars': [3, '젓기'],
    'cooler': [5, '보기'],
    'rack': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'bench': [12, '쉬기'],
    'fish': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_fishing: {
    'net': [2, '들기'],
    'pots': [4, '당기기'],
    'skiff': [6, '보기'],
    'box': [8, '읽기'],
    'paddle': [11, '낚기'],
  },
};

export const cues: Cues = {
  1: ['ruin/w-reel', 'roll'],
  2: ['ruin/n-fish', 'rise'],
  3: ['ruin/n-ring', 'slide'],
  5: ['ruin/f-mist', 'rise'],
  6: ['ruin/pr-star-blue', 'light'],
  10: ['ruin/fm-birdhouse', 'tilt', '열기'],
  13: ['ruin/n-fish', 'slide'],
  14: ['ruin/w-reel', 'roll', '풀기'],
};
