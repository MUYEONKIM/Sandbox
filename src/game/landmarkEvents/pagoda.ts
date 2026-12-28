import type { Cues, Script } from './room';

export const script: Script = {
  lm_bamboo: {
    'scrolls': [5, '보기'],
    'teapot': [6, '보기'],
    'npc-1': [9, '말걸기'],
    'basket': [10, '살피기'],
    'jars': [11, '치기'],
    'bench': [12, '쉬기'],
    'cup': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_sutra: {
    'roll': [2, '걷기', true],
    'script': [7, '읽기'],
    'ink': [8, '읽기'],
  },
  lm_belfry: {
    'bell': [0, '울리기'],
    'chimes': [1, '흔들기'],
    'offering': [3, '피우기'],
    'drum': [4, '치기'],
  },
};

export const cues: Cues = {
  1: ['ruin/b-jar', 'tilt'],
  2: ['ruin/b-bamboo-a', 'rise'],
  3: ['ruin/b-lamp', 'light'],
  5: ['ruin/b-fern', 'shade'],
  6: ['ruin/b-lantern', 'light'],
  10: ['ruin/b-fern', 'fall', '감싸기'],
  13: ['ruin/i-cotton', 'fall'],
  14: ['ruin/f-chime', 'roll', '풀기'],
};
