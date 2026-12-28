import type { Cues, Script } from './room';

export const script: Script = {
  lm_windisle: {
    'vane': [0, '보기'],
    'mill': [1, '갈기', true],
    'basket': [2, '치기'],
    'wheat': [3, '붓기'],
    'pulley': [4, '달기'],
    'board': [7, '읽기'],
    'reel': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_bake: {
    'dough': [5, '보기'],
    'oven': [6, '보기'],
    'loaf': [10, '살피기'],
    'pastry': [11, '반죽하기'],
    'spice': [12, '쉬기'],
  },
};

export const cues: Cues = {
  1: ['ruin/w-puff', 'grow'],
  2: ['ruin/w-puff', 'fall'],
  3: ['ruin/w-ear', 'grow'],
  5: ['ruin/w-puff', 'rise'],
  6: ['ruin/w-vane', 'shade'],
  10: ['ruin/w-lean', 'tilt', '열기'],
  13: ['ruin/w-ear', 'grow'],
  14: ['ruin/w-vane', 'roll', '불기'],
};
