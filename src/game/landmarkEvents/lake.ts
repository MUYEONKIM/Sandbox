import type { Cues, Script } from './room';

export const script: Script = {
  lm_lakeside: {
    'chart': [0, '보기'],
    'work': [1, '감기', true],
    'oars': [3, '젓기'],
    'cooler': [5, '보기'],
    'rack': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'bench': [12, '쉬기'],
    'fish': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_fishing: {
    'net': [2, '들기'],
    'pots': [4, '누르기'],
    'skiff': [6, '보기'],
    'box': [8, '읽기'],
    'paddle': [11, '낚기'],
  },
};

export const cues: Cues = {
  1: ['ruin/w-reel', 'roll', undefined, { do:'turn', direction:'fade', how:'릴을 돌려 줄을 감으세요', at:[[.5,.51]] }],
  2: ['ruin/n-fish', 'rise', undefined, { do:'pull', direction:'fade', how:'뜰채를 위로 들어 올리세요', at:[[.5,.68],[.5,.35]] }],
  3: ['ruin/n-ring', 'slide', undefined, { do:'pull', direction:'fade', how:'노를 아래로 저으세요', at:[[.43,.28],[.49,.68]], textTop:true }],
  5: ['ruin/f-mist', 'rise', undefined, { watch:[['haze',.38,.38],['light',.29,.22]], grow:[[.29,.45]], focus:[.35,.42] }],
  6: ['ruin/pr-star-blue', 'light', undefined, { watch:[['shimmer',.5,.52]], grow:[[.5,.54]], focus:[.5,.44] }],
  10: ['ruin/fm-birdhouse', 'tilt', '열기', { do:'pull', direction:'fade', how:'창문을 위로 여세요', at:[[.5,.66],[.5,.33]] }],
  13: ['ruin/n-fish', 'slide', undefined, { watch:[['current',.52,.55]], grow:[[.38,.55]], focus:[.5,.55] }],
  14: ['ruin/w-reel', 'roll', '풀기', { do:'rub', direction:'fade', how:'엉킨 낚싯줄을 문질러 푸세요', at:[[.48,.49]] }],
};
