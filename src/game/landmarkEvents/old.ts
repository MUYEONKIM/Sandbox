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
  1: ['ruin/o-fern', 'slide'],
  2: ['ruin/o-urn', 'tilt'],
  3: ['ruin/o-brazier', 'light'],
  5: ['ruin/o-slab', 'light'],
  6: ['ruin/o-idol', 'slide'],
  10: ['ruin/f-drop', 'fall', '닦기'],
  13: ['ruin/o-lotus', 'grow'],
  14: ['ruin/o-slab', 'rise', '받치기'],
};
