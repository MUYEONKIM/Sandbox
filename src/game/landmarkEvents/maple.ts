import type { Cues, Script } from './room';

export const script: Script = {
  lm_maplewood: {
    'pages': [1, '넘기기'],
    'hearth': [2, '피우기', true],
    'basket': [3, '기울이기'],
    'palette': [5, '보기'],
    'book': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'mat': [12, '쉬기'],
    'shelf': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_studio: {
    'paint': [0, '보기'],
    'study': [4, '맞추기'],
    'sketch': [6, '보기'],
    'letter': [8, '읽기'],
    'brush': [11, '찍기'],
  },
};

export const cues: Cues = {
  1: ['ruin/y-petals', 'rise', undefined, { do:'page', direction:'left', how:'책장을 왼쪽으로 넘기세요', at:[[.53,.46],[.42,.46]] }],
  2: ['ruin/v-char', 'light', undefined, { do:'hold', direction:'out', how:'숯을 꾹 눌러 불을 피우세요', at:[[.5,.62]] }],
  3: ['ruin/wt-nuts', 'roll', undefined, { do:'pour', direction:'right', how:'바구니를 오른쪽으로 기울이세요', at:[[.46,.58],[.57,.64]] }],
  5: ['ruin/f-drop', 'fall', undefined, { watch:[['glint',.49,.84]], grow:[[.5,.52]], focus:[.49,.65] }],
  6: ['ruin/y-star', 'light', undefined, { watch:[['shimmer',.5,.44]], focus:[.5,.42] }],
  10: ['ruin/y-books', 'tilt', '덮기', { do:'order', direction:'right', how:'흩어진 종이를 왼쪽부터 누르세요', at:[[.35,.3],[.49,.35],[.63,.41]] }],
  13: ['ruin/y-petals', 'fall', undefined, { watch:[['breeze',.62,.35]], grow:[[.66,.12]], focus:[.63,.38] }],
  14: ['ruin/oc-broom', 'rise', '쓸기', { do:'pull', direction:'up', how:'굴뚝을 막은 나뭇가지를 뽑으세요', at:[[.49,.42],[.49,.25]] }],
};
