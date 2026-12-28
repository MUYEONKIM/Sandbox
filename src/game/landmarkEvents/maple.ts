import type { Cues, Script } from './room';

export const script: Script = {
  lm_maplewood: {
    'pages': [1, '넘기기'],
    'hearth': [2, '피우기', true],
    'basket': [3, '기울이기'],
    'palette': [5, '보기'],
    'book': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'mat': [12, '쉬기'],
    'shelf': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_studio: {
    'paint': [0, '보기'],
    'study': [4, '맞추기'],
    'sketch': [6, '보기'],
    'letter': [8, '읽기'],
    'brush': [11, '찍기'],
  },
};

export const cues: Cues = {
  1: ['ruin/y-petals', 'rise'],
  2: ['ruin/v-char', 'light'],
  3: ['ruin/wt-nuts', 'roll'],
  5: ['ruin/f-drop', 'fall'],
  6: ['ruin/y-star', 'light'],
  10: ['ruin/y-books', 'tilt', '덮기'],
  13: ['ruin/y-petals', 'fall'],
  14: ['ruin/oc-broom', 'rise', '쓸기'],
};
