import type { Cues, Script } from './room';

export const script: Script = {
  lm_saltflat: {
    'model': [0, '보기'],
    'board': [1, '찍기'],
    'wheel': [2, '울리기'],
    'bags': [3, '열기'],
    'timetable': [4, '밟기'],
    'lantern': [5, '보기'],
    'seat': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-3': [14, '살피기'],
  },
  lm_dining: {
    'dinner': [6, '보기'],
    'beans': [8, '읽기'],
    'cake': [10, '살피기'],
    'bar': [11, '타기'],
    'tea': [12, '쉬기'],
    'galley': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/u-signal', 'tilt', undefined, { do:'hold', direction:'fade', how:'검표기 손잡이를 꾹 누르세요', at:[[.74,.13],[.61,.25]] }],
  2: ['ruin/f-cloudlet', 'rise', undefined, { do:'turn', direction:'fade', how:'기차 경적의 밸브를 돌리세요', at:[[.38,.49]] }],
  3: ['ruin/u-basket', 'grow', undefined, { do:'page', direction:'fade', how:'짐칸 덮개를 아래로 여세요', at:[[.51,.45],[.51,.74]] }],
  5: ['ruin/u-wheel', 'light', undefined, { watch:[['light',.5,.49],['glint',.57,.65]] }],
  6: ['ruin/u-lamp', 'light', undefined, { watch:[['sweep',.5,.52]] }],
  10: ['ruin/n-ring', 'tilt', '잡기', { do:'pull', direction:'fade', how:'손잡이를 왼쪽으로 당기세요', at:[[.51,.49],[.31,.71]] }],
  13: ['ruin/i-cotton', 'fall', undefined, { watch:[['shimmer',.28,.48]], grow:[[.27,.44]], focus:[.28,.5] }],
  14: ['ruin/u-basket', 'rise', '올리기', { do:'place', direction:'fade', how:'가방을 짐칸에 올리세요', at:[[.41,.63],[.4,.22]] }],
};
