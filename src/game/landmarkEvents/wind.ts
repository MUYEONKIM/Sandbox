import type { Cues, Script } from './room';

export const script: Script = {
  lm_windisle: {
    'vane': [0, '보기'],
    'mill': [1, '갈기', true],
    'basket': [2, '치기'],
    'wheat': [3, '붓기'],
    'pulley': [4, '맞추기'],
    'board': [7, '읽기'],
    'reel': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [13, '보기'],
    'npc-3': [14, '살피기'],
  },
  lm_bake: {
    'dough': [5, '보기'],
    'oven': [6, '보기'],
    'loaf': [10, '살피기'],
    'pastry': [11, '반죽하기'],
    'spice': [12, '쉬기'],
  },
};

export const cues: Cues = {
  1: ['ruin/w-puff', 'grow', undefined, { do:'turn', direction:'fade', how:'맷돌 손잡이를 돌리세요', at:[[.54,.64]] }],
  2: ['ruin/w-puff', 'fall', undefined, { do:'pull', direction:'fade', how:'체를 오른쪽으로 흔드세요', at:[[.42,.53],[.57,.53]] }],
  3: ['ruin/w-ear', 'grow', undefined, { do:'pour', direction:'fade', how:'자루를 오른쪽 아래로 기울이세요', at:[[.4,.36],[.53,.7]] }],
  5: ['ruin/w-puff', 'rise', undefined, { watch:[['dust',.5,.5],['light',.43,.35]] }],
  6: ['ruin/w-vane', 'shade', undefined, { watch:[['blades',.52,.28]] }],
  10: ['ruin/w-lean', 'tilt', '열기', { do:'page', direction:'fade', how:'자루 입구를 왼쪽으로 젖히세요', at:[[.64,.45],[.49,.52]] }],
  13: ['ruin/w-ear', 'grow', undefined, { watch:[['breeze',.5,.47]], grow:[[.18,.43]] }],
  14: ['ruin/w-vane', 'roll', '불기', { do:'hold', direction:'fade', how:'날개를 꾹 눌러 바람을 보내세요', at:[[.5,.34]] }],
};
