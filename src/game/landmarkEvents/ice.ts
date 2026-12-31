import type { Cues, Script } from './room';

export const script: Script = {
  lm_glacier: {
    'frost': [3, '닦기'],
    'sample': [4, '녹이기'],
    'lamp': [6, '보기'],
    'crate': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'ski': [10, '살피기'],
    'platform': [14, '살피기'],
  },
  lm_floe: {
    'core': [0, '보기'],
    'tusk': [1, '두드리기'],
    'ledge': [2, '밟기'],
    'bridge': [5, '보기'],
  },
  lm_camp: {
    'sled': [8, '읽기'],
    'drill': [11, '깎기'],
    'campseat': [12, '쉬기'],
    'tent': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/f-drop', 'fall', undefined, { do:'order', direction:'right', how:'고드름 세 개를 차례로 두드리세요', at:[[.31,.47],[.49,.39],[.67,.36]] }],
  2: ['ruin/i-shard', 'grow', undefined, { do:'hold', direction:'out', how:'빙판 한가운데를 꾹 누르세요', at:[[.51,.45]] }],
  3: ['ruin/i-spike', 'light', undefined, { do:'rub', direction:'out', how:'얼음창의 서리를 문질러 닦으세요', at:[[.5,.5]] }],
  5: ['ruin/f-drop', 'rise', undefined, { watch:[['glint',.4,.54],['glint',.51,.23]] }],
  6: ['ruin/f-mist', 'rise', undefined, { watch:[['aurora',.5,.2]] }],
  10: ['ruin/f-cloudlet', 'rise', '불기', { do:'pull', direction:'right', how:'입김을 오른쪽으로 불어 주세요', at:[[.55,.47],[.76,.44]] }],
  13: ['ruin/i-spike', 'grow', undefined, { watch:[['glint',.54,.48]], grow:[[.54,.82]] }],
  14: ['ruin/i-cotton', 'fall', '메우기', { do:'place', direction:'right', how:'눈을 옮겨 금 간 곳을 메우세요', at:[[.18,.58],[.38,.57]] }],
};
