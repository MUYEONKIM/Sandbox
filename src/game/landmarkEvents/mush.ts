import type { Cues, Script } from './room';

export const script: Script = {
  lm_mushwood: {
    'jar': [2, '비우기', true],
    'fiddle': [3, '흔들기'],
    'stool': [7, '읽기'],
    'table': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'kettle': [11, '끓이기'],
    'seat': [12, '쉬기'],
    'basket': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_spores: {
    'puff': [0, '보기'],
    'gather': [1, '만지기'],
    'log': [4, '따라가기'],
    'egg': [5, '보기'],
    'violet': [6, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/f-drop', 'fall', undefined, { do:'hold', direction:'out', how:'버섯갓을 꾹 눌러 보세요', at:[[.5,.48]] }],
  2: ['ruin/wt-jar', 'tilt', undefined, { do:'pour', direction:'fade', how:'병을 오른쪽으로 기울이세요', at:[[.48,.45],[.58,.61]] }],
  3: ['ruin/wt-knob', 'roll', undefined, { do:'rub', direction:'fade', how:'말린 버섯을 좌우로 흔드세요', at:[[.5,.53]] }],
  5: ['ruin/wt-shoot', 'grow', undefined, { watch:[['glint',.49,.65]], grow:[[.49,.73]], focus:[.49,.58] }],
  6: ['ruin/pr-star-blue', 'light', undefined, { watch:[['shimmer',.51,.7]], grow:[[.43,.78],[.56,.57]], focus:[.5,.59] }],
  10: ['ruin/o-fern', 'slide', '비켜주기', { do:'pull', direction:'fade', how:'잎을 달팽이 앞으로 옮기세요', at:[[.49,.73],[.56,.52]] }],
  13: ['ruin/cg-moss', 'grow', undefined, { watch:[['light',.48,.34],['dust',.55,.47]], grow:[[.5,.73]] }],
  14: ['ruin/f-drop', 'fall', '물주기', { do:'pour', direction:'fade', how:'물뿌리개를 오른쪽으로 기울이세요', at:[[.39,.49],[.49,.65]], textTop:true }],
};
