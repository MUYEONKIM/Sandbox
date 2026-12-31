import type { Cues, Script } from './room';

export const script: Script = {
  lm_bamboo: {
    'scrolls': [5, '보기'],
    'teapot': [6, '보기'],
    'npc-1': [9, '말걸기'],
    'basket': [10, '살피기'],
    'jars': [11, '치기'],
    'bench': [12, '쉬기'],
    'cup': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_sutra: {
    'roll': [2, '걷기', true],
    'script': [7, '읽기'],
    'ink': [8, '읽기'],
  },
  lm_belfry: {
    'bell': [0, '울리기'],
    'chimes': [1, '흔들기'],
    'offering': [3, '피우기'],
    'drum': [4, '치기'],
  },
};

export const cues: Cues = {
  1: ['ruin/b-jar', 'tilt', undefined, { do:'order', direction:'fade', how:'나무패를 차례로 두드리세요', at:[[.48,.58],[.57,.57],[.66,.56]] }],
  2: ['ruin/b-bamboo-a', 'rise', undefined, { do:'pull', direction:'fade', how:'대나무 발을 위로 걷으세요', at:[[.56,.7],[.56,.29]] }],
  3: ['ruin/b-lamp', 'light', undefined, { do:'hold', direction:'up', how:'향 끝을 꾹 눌러 불을 붙이세요', at:[[.51,.33]] }],
  5: ['ruin/b-fern', 'shade', undefined, { watch:[['light',.23,.25]], grow:[[.06,.32]], focus:[.16,.5] }],
  6: ['ruin/b-lantern', 'light', undefined, { watch:[['flicker',.63,.29]], grow:[[.62,.43]], focus:[.62,.42] }],
  10: ['ruin/b-fern', 'fall', '감싸기', { do:'place', direction:'fade', how:'댓잎으로 엽서를 감싸세요', at:[[.41,.55],[.6,.59]] }],
  13: ['ruin/i-cotton', 'fall', undefined, { watch:[['snow',.42,.44]], grow:[[.56,.29]] }],
  14: ['ruin/f-chime', 'roll', '풀기', { do:'turn', direction:'fade', how:'풍경 끈을 돌려 풀어 주세요', at:[[.5,.31]] }],
};
