import type { Cues, Script } from './room';

export const script: Script = {
  lm_volcano: {
    'seismograph': [0, '보기'],
    'kit': [1, '돌리기'],
    'sulfur': [2, '털기'],
    'pot': [3, '불기', true],
    'sample': [5, '보기'],
    'rock': [6, '보기'],
    'journal': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'npc-3': [14, '살피기'],
  },
  lm_records: {
    'test': [4, '누르기'],
    'case': [8, '읽기'],
    'globe': [11, '불기'],
    'register': [12, '쉬기'],
    'cart': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/st-gear', 'roll'],
  2: ['ruin/v-char', 'fall'],
  3: ['ruin/v-lava-a', 'light'],
  5: ['ruin/f-puff', 'rise'],
  6: ['ruin/v-lava-b', 'light'],
  10: ['ruin/b-tea', 'tilt', '잡기'],
  13: ['ruin/v-cinder', 'rise'],
  14: ['ruin/o-peg', 'slide', '열기'],
};
