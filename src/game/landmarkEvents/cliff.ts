import type { Cues, Script } from './room';

export const script: Script = {
  lm_redcanyon: {
    'loom': [0, '돌리기'],
    'weft': [1, '당기기'],
    'glaze': [2, '열기', true],
    'pots': [3, '기울이기'],
    'wheel': [4, '맞추기'],
    'glyph': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'rest': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_pottery: {
    'kiln': [5, '보기'],
    'pottery': [6, '보기'],
    'dye': [8, '읽기'],
    'turntable': [11, '옮기기'],
    'stool': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/n-ring', 'rise', undefined, { do:'pull', direction:'fade', how:'밧줄을 위로 당기세요', at:[[.54,.58],[.54,.39]] }],
  2: ['ruin/c-banner', 'slide', undefined, { do:'pull', direction:'fade', how:'덧문을 오른쪽으로 여세요', at:[[.5,.35],[.67,.35]] }],
  3: ['ruin/f-drop', 'fall', undefined, { do:'pour', direction:'fade', how:'물독을 왼쪽으로 기울이세요', at:[[.5,.51],[.4,.48]] }],
  5: ['ruin/c-spire-a', 'light', undefined, { watch:[['light',.76,.26]], grow:[[.68,.13]], focus:[.69,.38] }],
  6: ['ruin/c-lantern', 'light', undefined, { watch:[['blink',.62,.36]], focus:[.62,.4] }],
  10: ['ruin/c-bloom-a', 'grow', '받기', { do:'pull', direction:'fade', how:'꽃을 물독에 띄우세요', at:[[.55,.78],[.49,.46]] }],
  13: ['ruin/c-grass-a', 'rise', undefined, { watch:[['swim',.69,.43]], focus:[.68,.46] }],
  14: ['ruin/d-cloth', 'slide', '내리기', { do:'pull', direction:'fade', how:'장대로 남색 빨래를 내려 주세요', at:[[.46,.36],[.46,.58]] }],
};
