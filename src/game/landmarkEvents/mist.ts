import type { Cues, Script } from './room';

export const script: Script = {
  lm_mistpeak: {
    'board': [0, '돌리기'],
    'bell': [3, '울리기'],
    'drum': [6, '보기'],
    'cup': [7, '읽기'],
    'books': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'stones': [11, '그리기'],
    'bench': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_retreat: {
    'tea': [1, '열기'],
    'beat': [2, '쓸기', true],
    'gong': [4, '닦기'],
    'cairn': [5, '보기'],
    'meditate': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/b-tea', 'tilt'],
  2: ['ruin/oc-broom', 'slide'],
  3: ['ruin/n-bell', 'tilt'],
  5: ['ruin/f-drop', 'fall'],
  6: ['ruin/f-cloudlet', 'light'],
  10: ['ruin/f-mist', 'rise', '걷기'],
  13: ['ruin/f-cloudlet', 'slide'],
  14: ['ruin/fm-birdhouse', 'grow', '안내하기'],
};
