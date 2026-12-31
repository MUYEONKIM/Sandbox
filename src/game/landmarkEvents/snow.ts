import type { Cues, Script } from './room';

export const script: Script = {
  lm_snowfield: {
    'stove': [0, '보기'],
    'fire': [2, '피우기', true],
    'ski': [5, '보기'],
    'cushion': [6, '보기'],
    'logs': [7, '읽기'],
    'bags': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'bench': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_ski: {
    'boots': [1, '털기'],
    'heater': [3, '말리기'],
    'pair': [4, '따라가기'],
    'sled': [11, '타기'],
    'broom': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/i-ski', 'tilt', '털기', { do:'rub', how:'장화에 묻은 눈을 문질러 터세요', at:[[.5,.68]], textTop:true }],
  2: ['ruin/i-stove', 'light', '피우기', { do:'hold', direction:'out', how:'솔방울을 꾹 눌러 불을 피우세요', at:[[.5,.68]] }],
  3: ['ruin/f-drop', 'fall', '말리기', { do:'pull', direction:'fade', how:'장갑을 빨랫줄에 걸어 주세요', at:[[.4,.62],[.4,.26]] }],
  5: ['ruin/i-cotton', 'grow', undefined, { watch:[['light',.56,.47]], grow:[[.28,.85],[.78,.02]], focus:[.46,.5] }],
  6: ['ruin/i-spike', 'light', undefined, { watch:[['shimmer',.5,.59],['glint',.54,.61]], focus:[.5,.37] }],
  10: ['ruin/i-cotton', 'slide', '살피기', { do:'pull', direction:'fade', how:'장갑을 토끼 쪽으로 끌어 주세요', at:[[.49,.76],[.49,.53]] }],
  13: ['ruin/i-spike', 'fall', undefined, { watch:[['drop',.505,.602],['glint',.59,.5]] }],
  14: ['ruin/u-shovel', 'tilt', '치우기', { do:'pull', direction:'fade', how:'삽으로 눈을 오른쪽으로 미세요', at:[[.49,.55],[.6,.55]] }],
};
