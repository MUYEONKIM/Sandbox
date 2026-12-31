import type { Cues, Script } from './room';

export const script: Script = {
  lm_cape: {
    'bell': [1, '울리기'],
    'range': [3, '켜기'],
    'meal': [5, '보기'],
    'log': [7, '읽기'],
    'map': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'tools': [10, '살피기'],
    'npc-3': [14, '살피기'],
  },
  lm_spiral: {
    'ring': [2, '비추기'],
    'wrench': [4, '맞추기'],
    'chime': [13, '보기'],
  },
  lm_lens: {
    'beacon': [0, '돌리기'],
    'chart': [6, '보기'],
    'toolbox': [11, '비추기'],
    'seat': [12, '쉬기'],
  },
};

export const cues: Cues = {
  1: ['ruin/n-bell', 'tilt', undefined, { do:'pull', direction:'down', how:'나팔의 줄을 아래로 당기세요', at:[[.39,.59],[.39,.79]] }],
  2: ['ruin/f-prism', 'roll', undefined, { do:'turn', direction:'right', how:'렌즈를 돌려 빛을 비추세요', at:[[.54,.4]] }],
  3: ['ruin/n-lamp', 'light', undefined, { do:'hold', direction:'out', how:'등잔 심지를 꾹 눌러 켜세요', at:[[.49,.3]] }],
  5: ['ruin/n-lamp', 'shade', undefined, { watch:[['light',.39,.2]], grow:[[.98,.33]], focus:[.8,.45] }],
  6: ['land/n-boat', 'light', undefined, { watch:[['blink',.56,.26]], focus:[.56,.45] }],
  10: ['ruin/wt-leaves', 'fall', '줍기', { do:'place', direction:'up', how:'젖은 깃털을 둥지에 놓으세요', at:[[.44,.75],[.5,.51]] }],
  13: ['ruin/f-cloudlet', 'slide', undefined, { watch:[['rain',.7,.34]], focus:[.69,.47] }],
  14: ['ruin/n-lamp', 'light', '켜기', { do:'page', direction:'right', how:'불꽃을 오른쪽 예비등으로 옮기세요', at:[[.35,.43],[.49,.44]] }],
};
