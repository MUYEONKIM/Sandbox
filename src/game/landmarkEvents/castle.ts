import type { Cues, Script } from './room';

export const script: Script = {
  lm_oldcastle: {
    'throne': [0, '보기'],
    'rack': [1, '치기'],
    'brazier': [3, '켜기'],
    'visor': [4, '세우기'],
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
  1: ['ruin/oc-banner', 'rise', undefined, { do:'order', direction:'right', how:'건반을 차례로 누르세요', at:[[.48,.78],[.56,.77]] }],
  2: ['ruin/oc-helmet', 'tilt', undefined, { do:'pull', direction:'fade', how:'투구를 위로 들어 보세요', at:[[.44,.42],[.44,.23]] }],
  3: ['ruin/oc-lamp', 'light', undefined, { do:'hold', direction:'out', how:'심지를 꾹 눌러 불을 켜세요', at:[[.47,.23]] }],
  5: ['land/oc-window-b', 'shade', undefined, { watch:[['light',.51,.61]], grow:[[.49,.18]] }],
  6: ['city/mk-bowls', 'shade', undefined, { watch:[['haze',.51,.48]], grow:[[.5,.32]] }],
  10: ['camp/chair', 'slide', '옮기기', { do:'place', direction:'fade', how:'의자를 식탁 맞은편에 놓으세요', at:[[.5,.61],[.71,.4]] }],
  13: ['ruin/i-cotton', 'fall', undefined, { watch:[['snow',.5,.51]], grow:[[.48,.63]] }],
  14: ['ruin/oc-lamp', 'light', '밝히기', { do:'rub', direction:'right', how:'성냥을 문질러 촛불을 켜세요', at:[[.43,.79]] }],
};
