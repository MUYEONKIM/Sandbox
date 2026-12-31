import type { Cues, Script } from './room';

export const script: Script = {
  lm_desert: {
    'sun': [1, '뒤집기'],
    'obelisk': [7, '읽기'],
    'ram': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'rose': [10, '살피기'],
    'jars': [11, '쌓기'],
    'npc-3': [14, '살피기'],
  },
  lm_sandpass: {
    'slab': [2, '털기', true],
    'urn': [3, '기울이기'],
    'fire': [5, '보기'],
    'guardian': [6, '보기'],
  },
  lm_sandwell: {
    'well': [0, '보기'],
    'water': [4, '맞추기'],
    'flower': [13, '보기'],
    'mat': [12, '쉬기'],
  },
};

export const cues: Cues = {
  1: ['ruin/d-jars', 'roll', undefined, { do:'turn', direction:'fade', how:'둥글게 끌어 모래시계를 뒤집으세요', at:[[.5,.5]] }],
  2: ['ruin/o-slab', 'grow', undefined, { do:'rub', direction:'right', how:'석판의 먼지를 털어 내세요', at:[[.65,.54]] }],
  3: ['ruin/d-rose', 'grow', undefined, { do:'pour', direction:'fade', how:'항아리를 오른쪽으로 기울이세요', at:[[.46,.42],[.65,.74]] }],
  5: ['ruin/f-drop', 'light', undefined, { watch:[['glint',.51,.55],['shimmer',.48,.66]] }],
  6: ['ruin/d-lamp', 'light', undefined, { watch:[['shimmer',.5,.76],['glint',.51,.76]] }],
  10: ['ruin/d-rocks-a', 'slide', '따라가기', { do:'order', direction:'up', how:'발자국을 따라 차례로 누르세요', at:[[.48,.74],[.55,.56],[.51,.43]] }],
  13: ['ruin/d-col-a', 'shade', undefined, { watch:[['haze',.5,.48]], grow:[[.5,.61]] }],
  14: ['ruin/d-tuft', 'rise', '꺼내기', { do:'pull', direction:'fade', how:'도마뱀을 위로 끌어 올리세요', at:[[.5,.55],[.5,.35]] }],
};
