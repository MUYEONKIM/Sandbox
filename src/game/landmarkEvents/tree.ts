import type { Cues, Script } from './room';

export const script: Script = {
  lm_worldtree: {
    'fruit': [1, '받기'],
    'seed': [4, '잇기'],
    'lamp': [6, '보기'],
    'nuts': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'acorn': [10, '살피기'],
    'bench': [12, '쉬기'],
    'basket': [14, '살피기'],
  },
  lm_rings: {
    'rings': [0, '보기'],
    'sprout': [3, '만지기'],
    'light': [5, '보기'],
    'jar': [8, '읽기'],
  },
  lm_nest: {
    'nest': [2, '살피기'],
    'kernel': [11, '기르기'],
    'egg': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/f-drop', 'fall', undefined, { do:'rub', direction:'down', how:'수액 방울을 아래로 문지르세요', at:[[.51,.5]] }],
  2: ['land/nest', 'rise', undefined, { do:'page', direction:'fade', how:'둥지를 덮은 잎을 왼쪽으로 젖히세요', at:[[.59,.5],[.43,.5]] }],
  3: ['ruin/wt-shoot', 'grow', undefined, { do:'hold', direction:'out', how:'뿌리 아래를 꾹 누르세요', at:[[.5,.79]], textTop:true }],
  5: ['ruin/f-drop', 'rise', undefined, { watch:[['glint',.51,.57]], grow:[[.5,.85]] }],
  6: ['ruin/wt-leaves', 'light', undefined, { watch:[['glint',.73,.37]], grow:[[.28,.42],[.79,.32]], focus:[.66,.5] }],
  10: ['ruin/wt-nuts', 'roll', '돌려주기', { do:'place', direction:'fade', how:'도토리를 다람쥐에게 돌려주세요', at:[[.54,.68],[.61,.35]] }],
  13: ['ruin/wt-young', 'grow', undefined, { watch:[['light',.51,.49]], grow:[[.3,.73],[.76,.16]], focus:[.33,.5] }],
  14: ['land/cl-nest', 'tilt', '받치기', { do:'pull', direction:'fade', how:'바구니를 둥지까지 밀어 올리세요', at:[[.47,.67],[.56,.44]] }],
};
