import type { Cues, Script } from './room';

export const script: Script = {
  lm_skyfalls: {
    'lotus': [1, '세우기'],
    'fountain': [4, '돌리기'],
    'prism': [5, '보기'],
    'bell': [7, '읽기'],
    'chime': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'seat': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_pool: {
    'arch': [0, '보기'],
    'lily': [2, '띄우기'],
    'light': [6, '보기'],
  },
  lm_wind: {
    'wind': [3, '걷기'],
    'greatbell': [10, '살피기'],
    'glass': [11, '띄우기'],
    'bench': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/f-vase', 'tilt'],
  2: ['ruin/f-lily', 'slide'],
  3: ['ruin/f-mist', 'rise'],
  5: ['ruin/f-prism', 'light'],
  6: ['ruin/f-rose', 'shade'],
  10: ['ruin/f-puff', 'fall', '받기'],
  13: ['ruin/f-bloom', 'rise'],
  14: ['ruin/f-drop', 'fall', '비우기'],
};
