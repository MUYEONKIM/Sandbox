import type { Cues, Script } from './room';

export const script: Script = {
  lm_mistpeak: {
    'board': [0, '돌리기'],
    'bell': [3, '울리기'],
    'drum': [6, '보기'],
    'cup': [7, '읽기'],
    'books': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'stones': [11, '그리기'],
    'bench': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_retreat: {
    'tea': [1, '열기'],
    'beat': [2, '쓸기', true],
    'gong': [4, '닦기'],
    'cairn': [5, '보기'],
    'meditate': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/b-tea', 'tilt', undefined, { do:'pull', direction:'up', how:'차통 뚜껑을 들어 올리세요', at:[[.5,.5],[.5,.31]] }],
  2: ['ruin/oc-broom', 'slide', undefined, { do:'pull', direction:'right', how:'빗자루로 물기를 오른쪽으로 쓸어내세요', at:[[.49,.63],[.66,.67]] }],
  3: ['ruin/n-bell', 'tilt', undefined, { do:'pull', direction:'right', how:'나무를 오른쪽으로 밀어 종을 치세요', at:[[.38,.62],[.49,.62]] }],
  5: ['ruin/f-drop', 'fall', undefined, { watch:[['glint',.54,.44],['glint',.62,.55]], grow:[[.51,.43]] }],
  6: ['ruin/f-cloudlet', 'light', undefined, { watch:[['shimmer',.51,.22]], grow:[[.51,.22]], focus:[.51,.26] }],
  10: ['ruin/f-mist', 'rise', '걷기', { do:'rub', direction:'out', how:'부채를 좌우로 흔드세요', at:[[.48,.77]] }],
  13: ['ruin/f-cloudlet', 'slide', undefined, { watch:[['haze',.64,.49]], grow:[[.66,.69]], focus:[.61,.46] }],
  14: ['ruin/fm-birdhouse', 'grow', '안내하기', { do:'hold', direction:'out', how:'작은 종을 꾹 눌러 울리세요', at:[[.5,.5]] }],
};
