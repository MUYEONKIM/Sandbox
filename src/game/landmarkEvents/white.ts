import type { Cues, Script } from './room';

export const script: Script = {
  lm_skyfalls: {
    'lotus': [1, '세우기'],
    'fountain': [4, '잇기'],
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
  1: ['ruin/f-vase', 'tilt', undefined, { do:'pull', direction:'fade', how:'꽃병을 똑바로 세우세요', at:[[.47,.63],[.49,.43]] }],
  2: ['ruin/f-lily', 'slide', undefined, { do:'turn', direction:'out', how:'물을 휘저어 꽃잎을 띄우세요', at:[[.5,.47]] }],
  3: ['ruin/f-mist', 'rise', undefined, { do:'pull', direction:'fade', how:'휘장을 위로 걷으세요', at:[[.5,.49],[.5,.27]] }],
  5: ['ruin/f-prism', 'light', undefined, { watch:[['glint',.5,.16],['current',.5,.35]], grow:[[.34,.34],[.66,.34]], focus:[.5,.33] }],
  6: ['ruin/f-rose', 'shade', undefined, { watch:[['shimmer',.59,.36]], grow:[[.6,.32]], focus:[.52,.4] }],
  10: ['ruin/f-puff', 'fall', '받기', { do:'hold', direction:'fade', how:'비둘기 앞을 꾹 눌러 기다리세요', at:[[.5,.53]] }],
  13: ['ruin/f-bloom', 'rise', undefined, { watch:[['dust',.51,.34]], grow:[[.5,.53]], focus:[.51,.39] }],
  14: ['ruin/f-drop', 'fall', '비우기', { do:'pull', direction:'fade', how:'마개를 위로 뽑으세요', at:[[.5,.46],[.5,.3]] }],
};
