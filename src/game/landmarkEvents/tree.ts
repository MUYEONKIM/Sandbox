import type { Cues, Script } from './room';

export const script: Script = {
  lm_worldtree: {
    'fruit': [1, '받기'],
    'seed': [4, '잇기'],
    'lamp': [6, '보기'],
    'nuts': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'acorn': [10, '살피기'],
    'bench': [12, '쉬기'],
    'basket': [14, '살피기'],
  },
  lm_rings: {
    'rings': [0, '보기'],
    'sprout': [3, '만지기'],
    'light': [5, '보기'],
    'jar': [8, '읽기'],
  },
  lm_nest: {
    'nest': [2, '살피기'],
    'kernel': [11, '기르기'],
    'egg': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/f-drop', 'fall'],
  2: ['land/nest', 'rise'],
  3: ['ruin/wt-shoot', 'grow'],
  5: ['ruin/f-drop', 'rise'],
  6: ['ruin/wt-leaves', 'light'],
  10: ['ruin/wt-nuts', 'roll', '돌려주기'],
  13: ['ruin/wt-young', 'grow'],
  14: ['land/cl-nest', 'tilt', '받치기'],
};
