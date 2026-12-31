import type { Cues, Script } from './room';

export const script: Script = {
  lm_volcano: {
    'seismograph': [0, '보기'],
    'kit': [1, '돌리기'],
    'sulfur': [2, '털기'],
    'pot': [3, '불기', true],
    'sample': [5, '보기'],
    'rock': [6, '보기'],
    'journal': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'npc-3': [14, '살피기'],
  },
  lm_records: {
    'test': [4, '누르기'],
    'case': [8, '읽기'],
    'globe': [11, '불기'],
    'register': [12, '쉬기'],
    'cart': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/st-gear', 'roll', undefined, { do:'turn', direction:'out', how:'가운데 손잡이를 돌려 바늘을 옮기세요', at:[[.5,.41]] }],
  2: ['ruin/v-char', 'fall', undefined, { do:'rub', direction:'out', how:'재받이의 재를 문질러 터세요', at:[[.5,.53]] }],
  3: ['ruin/v-lava-a', 'light', undefined, { do:'pull', direction:'down', how:'풀무를 아래로 눌러 바람을 넣으세요', at:[[.135,.38],[.13,.59]] }],
  5: ['ruin/f-puff', 'rise', undefined, { watch:[['haze',.43,.28],['light',.7,.18]], grow:[[.45,.23]], focus:[.55,.33] }],
  6: ['ruin/v-lava-b', 'light', undefined, { watch:[['flicker',.46,.61],['flicker',.48,.39]], focus:[.47,.5] }],
  10: ['ruin/b-tea', 'tilt', '잡기', { do:'pull', direction:'left', how:'잔을 받침 위로 옮기세요', at:[[.5,.58],[.35,.63]] }],
  13: ['ruin/v-cinder', 'rise', undefined, { watch:[['haze',.45,.2]], grow:[[.46,.23]], focus:[.46,.26] }],
  14: ['ruin/o-peg', 'slide', '열기', { do:'pull', direction:'right', how:'환기창을 오른쪽으로 여세요', at:[[.46,.47],[.65,.47]] }],
};
