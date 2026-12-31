import type { Cues, Script } from './room';

export const script: Script = {
  lm_backhill: {
    'herbs': [0, '보기'],
    'fireplace': [2, '피우기', true],
    'meal': [3, '펴기'],
    'bin': [4, '따라가기'],
    'bread': [7, '읽기'],
    'desk': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'range': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_herbs: {
    'garlic': [1, '울리기'],
    'drying': [5, '보기'],
    'spice': [6, '보기'],
    'mortar': [11, '몰기'],
    'harvest': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/wt-bell', 'tilt', undefined, { do:'pull', direction:'fade', how:'방울 끈을 아래로 당기세요', at:[[.47,.52],[.47,.72]] }],
  2: ['ruin/oc-lamp', 'light', undefined, { do:'hold', direction:'out', how:'불씨를 꾹 눌러 불을 피우세요', at:[[.46,.63]] }],
  3: ['ruin/w-ear', 'fall', undefined, { do:'page', direction:'fade', how:'담요를 오른쪽으로 펴세요', at:[[.45,.54],[.56,.54]] }],
  5: ['ruin/f-drop', 'grow', undefined, { watch:[['glint',.43,.72],['glint',.6,.66]], focus:[.51,.61] }],
  6: ['ruin/w-puff', 'light', undefined, { watch:[['flicker',.49,.55]], grow:[[.49,.63]], focus:[.49,.57] }],
  10: ['ruin/w-puff', 'roll', '따라가기', { do:'pull', direction:'fade', how:'양털을 따라 문까지 끌어 보세요', at:[[.47,.75],[.53,.44]] }],
  13: ['ruin/w-daisy', 'grow', undefined, { watch:[['breeze',.48,.63]], grow:[[.49,.67]], focus:[.47,.55] }],
  14: ['ruin/o-peg', 'tilt', '묶기', { do:'turn', direction:'fade', how:'밧줄을 돌려 빗장에 감으세요', at:[[.5,.54]] }],
};
