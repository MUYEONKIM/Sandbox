import type { Cues, Script } from './room';

export const script: Script = {
  lm_oldcastle: {
    'throne': [0, '보기'],
    'rack': [1, '치기'],
    'brazier': [3, '켜기'],
    'visor': [4, '돌리기'],
    'guard': [5, '보기'],
    'table': [7, '읽기'],
    'npc-1': [9, '말걸기'],
  },
  lm_armory: {
    'armor': [2, '들기'],
    'weapons': [8, '읽기'],
    'tools': [11, '연주하기'],
    'rest': [12, '쉬기'],
  },
  lm_cellar: {
    'wine': [6, '보기'],
    'cart': [10, '살피기'],
    'supper': [13, '보기'],
    'bread': [14, '살피기'],
  },
};

export const cues: Cues = {
  1: ['ruin/oc-banner', 'rise'],
  2: ['ruin/oc-helmet', 'tilt'],
  3: ['ruin/oc-lamp', 'light'],
  5: ['land/oc-window-b', 'shade'],
  6: ['city/mk-bowls', 'shade'],
  10: ['camp/chair', 'slide', '옮기기'],
  13: ['ruin/i-cotton', 'fall'],
  14: ['ruin/oc-lamp', 'light', '밝히기'],
};
