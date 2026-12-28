import type { Cues, Script } from './room';

export const script: Script = {
  lm_mushwood: {
    'jar': [2, '비우기', true],
    'fiddle': [3, '흔들기'],
    'stool': [7, '읽기'],
    'table': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'kettle': [11, '끓이기'],
    'seat': [12, '쉬기'],
    'basket': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_spores: {
    'puff': [0, '보기'],
    'gather': [1, '만지기'],
    'log': [4, '따라가기'],
    'egg': [5, '보기'],
    'violet': [6, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/f-drop', 'fall'],
  2: ['ruin/wt-jar', 'tilt'],
  3: ['ruin/wt-knob', 'roll'],
  5: ['ruin/wt-shoot', 'grow'],
  6: ['ruin/pr-star-blue', 'light'],
  10: ['ruin/o-fern', 'slide', '비켜주기'],
  13: ['ruin/cg-moss', 'grow'],
  14: ['ruin/f-drop', 'fall', '물주기'],
};
