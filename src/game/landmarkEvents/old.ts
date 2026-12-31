import type { Cues, Script } from './room';

export const script: Script = {
  lm_oldtemple: {
    'relief': [0, '보기'],
    'urn': [2, '빻기'],
    'fire': [3, '밝히기'],
    'idol': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'dig': [11, '찍기'],
    'seat': [12, '쉬기'],
    'fount': [13, '보기'],
  },
  lm_cloister: {
    'spring': [5, '보기'],
    'lotus': [6, '보기'],
    'vessel': [10, '살피기'],
  },
  lm_relics: {
    'brush': [1, '털기'],
    'relic': [4, '닦기'],
    'notes': [8, '읽기'],
    'pit': [14, '살피기'],
  },
};

export const cues: Cues = {
  1: ['ruin/o-fern', 'slide', undefined, { do:'pull', direction:'left', how:'붓으로 돌가루를 왼쪽으로 터세요', at:[[.53,.58],[.36,.58]] }],
  2: ['ruin/o-urn', 'tilt', undefined, { do:'turn', direction:'fade', how:'절굿공이를 돌려 물감을 빻으세요', at:[[.5,.49]] }],
  3: ['ruin/o-brazier', 'light', undefined, { do:'pull', direction:'fade', how:'횃불을 벽등까지 올리세요', at:[[.42,.62],[.5,.33]] }],
  5: ['ruin/o-slab', 'light', undefined, { watch:[['light',.5,.28],['dust',.43,.29]], grow:[[.44,.24]], focus:[.5,.36] }],
  6: ['ruin/o-idol', 'slide', undefined, { watch:[['flicker',.43,.4]], grow:[[.52,.36]], focus:[.53,.39] }],
  10: ['ruin/f-drop', 'fall', '닦기', { do:'rub', direction:'out', how:'물자국을 따라 돌을 문지르세요', at:[[.56,.72]], textTop:true }],
  13: ['ruin/o-lotus', 'grow', undefined, { watch:[['glint',.49,.79]], grow:[[.5,.81]], focus:[.5,.7] }],
  14: ['ruin/o-slab', 'rise', '받치기', { do:'hold', direction:'fade', how:'나무 쐐기를 꾹 눌러 돌판을 받치세요', at:[[.5,.77]], textTop:true }],
};
