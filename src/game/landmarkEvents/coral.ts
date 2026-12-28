import type { Cues, Script } from './room';

export const script: Script = {
  lm_lagoon: {
    'boat': [0, '보기'],
    'vests': [1, '열기', true],
    'towel': [2, '걷기'],
    'clam': [4, '짚기'],
    'cooler': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'hammock': [12, '쉬기'],
    'oars': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_coral: {
    'shell': [3, '듣기'],
    'coral': [5, '보기'],
    'canoe': [6, '보기'],
    'cloth': [7, '읽기'],
    'workbench': [11, '뜨기'],
  },
};

export const cues: Cues = {
  1: ['ruin/i-flag', 'tilt'],
  2: ['ruin/ct-laundry', 'slide'],
  3: ['ruin/shell-a', 'roll'],
  5: ['ruin/coral-a', 'grow'],
  6: ['ruin/coral-b', 'light'],
  10: ['ruin/shell-c', 'slide', '돌려보내기'],
  13: ['ruin/coral-c', 'rise'],
  14: ['ruin/d-cloth', 'rise', '잡기'],
};
