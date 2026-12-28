import type { Cues, Script } from './room';

export const script: Script = {
  lm_cape: {
    'bell': [1, '울리기'],
    'range': [3, '켜기'],
    'meal': [5, '보기'],
    'log': [7, '읽기'],
    'map': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'tools': [10, '살피기'],
    'npc-3': [14, '살피기'],
  },
  lm_spiral: {
    'ring': [2, '비추기'],
    'wrench': [4, '맞추기'],
    'chime': [13, '보기'],
  },
  lm_lens: {
    'beacon': [0, '돌리기'],
    'chart': [6, '보기'],
    'toolbox': [11, '비추기'],
    'seat': [12, '쉬기'],
  },
};

export const cues: Cues = {
  1: ['ruin/n-bell', 'tilt'],
  2: ['ruin/f-prism', 'roll'],
  3: ['ruin/n-lamp', 'light'],
  5: ['ruin/n-lamp', 'shade'],
  6: ['land/n-boat', 'light'],
  10: ['ruin/wt-leaves', 'fall', '줍기'],
  13: ['ruin/f-cloudlet', 'slide'],
  14: ['ruin/n-lamp', 'light', '켜기'],
};
