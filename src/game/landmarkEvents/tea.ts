import type { Cues, Script } from './room';

export const script: Script = {
  lm_hotspring: {
    'steam': [0, '보기'],
    'tea': [1, '따르기'],
    'rack': [2, '젓기'],
    'cup': [5, '보기'],
    'lime': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'tub': [11, '우리기'],
    'bench': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_baths: {
    'pipe': [3, '돌리기', true],
    'pail': [4, '기울이기'],
    'bath': [6, '보기'],
    'towels': [8, '읽기'],
    'rest': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/b-tea', 'tilt', undefined, { do:'pour', direction:'right', how:'주전자를 오른쪽으로 기울이세요', at:[[.49,.49],[.6,.61]] }],
  2: ['ruin/b-shoot', 'roll', undefined, { do:'turn', direction:'out', how:'차선을 돌려 거품을 내세요', at:[[.5,.51]] }],
  3: ['ruin/u-wheel', 'roll', undefined, { do:'pull', direction:'down', how:'물레방아 왼쪽 날개를 아래로 미세요', at:[[.41,.4],[.41,.61]] }],
  5: ['ruin/f-puff', 'rise', undefined, { watch:[['haze',.5,.37],['glint',.45,.29]], grow:[[.5,.52]] }],
  6: ['ruin/b-lantern', 'light', undefined, { watch:[['light',.5,.31]], grow:[[.5,.32]], focus:[.5,.37] }],
  10: ['ruin/b-fern', 'fall', '줍기', { do:'pull', direction:'up', how:'찻잎을 들어 향을 맡으세요', at:[[.5,.56],[.5,.36]] }],
  13: ['ruin/y-petals', 'fall', undefined, { watch:[['shimmer',.5,.52],['glint',.5,.51]] }],
  14: ['ruin/v-char', 'light', '살리기', { do:'hold', direction:'out', how:'숯을 꾹 눌러 불을 살리세요', at:[[.5,.76]], textTop:true }],
};
