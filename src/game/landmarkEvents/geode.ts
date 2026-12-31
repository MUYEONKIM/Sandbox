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
  1: ['ruin/cg-shard-a', 'rise', undefined, { do:'order', direction:'out', how:'수정을 차례로 두드리세요', at:[[.45,.44],[.54,.37]] }],
  2: ['ruin/cg-cart', 'slide', undefined, { do:'pull', direction:'fade', how:'수레를 오른쪽으로 미세요', at:[[.42,.58],[.57,.58]] }],
  3: ['ruin/f-prism', 'light', undefined, { do:'turn', direction:'out', how:'프리즘을 돌려 빛을 나누세요', at:[[.5,.5]] }],
  5: ['ruin/cg-shard-b', 'light', undefined, { watch:[['light',.52,.32],['glint',.52,.32]] }],
  6: ['ruin/cg-shard-c', 'light', undefined, { watch:[['glint',.5,.28]], grow:[[.48,.77]] }],
  10: ['ruin/cg-chime', 'tilt', '울리기', { do:'hold', direction:'out', how:'풍경을 꾹 눌러 울리세요', at:[[.48,.51]] }],
  13: ['ruin/cg-bloom', 'grow', undefined, { watch:[['glint',.48,.41]], grow:[[.5,.48]] }],
  14: ['ruin/cg-shard-a', 'roll', '잇기', { do:'place', direction:'fade', how:'수정 조각을 맞춰 주세요', at:[[.36,.74],[.53,.41]] }],
};
