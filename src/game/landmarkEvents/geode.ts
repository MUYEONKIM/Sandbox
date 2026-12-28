import type { Cues, Script } from './room';

export const script: Script = {
  lm_crystal: {
    'twin': [1, '두드리기'],
    'cart': [2, '밀기'],
    'lamp': [3, '비추기'],
    'chime': [4, '치기'],
    'flower': [5, '보기'],
    'arch': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'pick': [14, '살피기'],
  },
  lm_mine: {
    'wagon': [8, '읽기'],
    'hammer': [10, '살피기'],
    'tone': [11, '연주하기'],
  },
  lm_resonance: {
    'spire': [0, '울리기'],
    'lichen': [6, '보기'],
    'low': [12, '쉬기'],
    'high': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/cg-shard-a', 'rise'],
  2: ['ruin/cg-cart', 'slide'],
  3: ['ruin/f-prism', 'light'],
  5: ['ruin/cg-shard-b', 'light'],
  6: ['ruin/cg-shard-c', 'light'],
  10: ['ruin/cg-chime', 'tilt', '울리기'],
  13: ['ruin/cg-bloom', 'grow'],
  14: ['ruin/cg-shard-a', 'roll', '잇기'],
};
