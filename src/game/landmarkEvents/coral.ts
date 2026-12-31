import type { Cues, Script } from './room';

export const script: Script = {
  lm_lagoon: {
    'boat': [0, '보기'],
    'vests': [1, '열기', true],
    'towel': [2, '걷기'],
    'clam': [4, '누르기'],
    'cooler': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'hammock': [12, '쉬기'],
    'oars': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_coral: {
    'shell': [3, '듣기'],
    'coral': [5, '보기'],
    'canoe': [6, '보기'],
    'cloth': [7, '읽기'],
    'workbench': [11, '뜨기'],
  },
};

export const cues: Cues = {
  1: ['ruin/i-flag', 'tilt', undefined, { do:'pull', direction:'fade', how:'덧문을 오른쪽으로 여세요', at:[[.54,.4],[.67,.4]] }],
  2: ['ruin/ct-laundry', 'slide', undefined, { do:'pull', direction:'fade', how:'수건 끝을 들어 올리세요', at:[[.52,.63],[.52,.42]] }],
  3: ['ruin/shell-a', 'roll', undefined, { do:'hold', direction:'out', how:'소라를 꾹 눌러 소리를 들으세요', at:[[.5,.51]] }],
  5: ['ruin/coral-a', 'grow', undefined, { watch:[['light',.5,.37],['glint',.48,.36]], grow:[[.51,.23]] }],
  6: ['ruin/coral-b', 'light', undefined, { watch:[['shimmer',.46,.54]], grow:[[.46,.64]], focus:[.46,.54] }],
  10: ['ruin/shell-c', 'slide', '돌려보내기', { do:'pull', direction:'fade', how:'게를 오른쪽 바닷물로 옮기세요', at:[[.49,.54],[.7,.54]] }],
  13: ['ruin/coral-c', 'rise', undefined, { watch:[['dust',.48,.48]], grow:[[.48,.64]] }],
  14: ['ruin/d-cloth', 'rise', '잡기', { do:'pull', direction:'fade', how:'편지를 아래로 당기세요', at:[[.49,.45],[.49,.65]], textTop:true }],
};
