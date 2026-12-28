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
    'water': [4, '달기'],
    'flower': [13, '보기'],
    'mat': [12, '쉬기'],
  },
};

export const cues: Cues = {
  1: ['ruin/d-jars', 'roll'],
  2: ['ruin/o-slab', 'grow'],
  3: ['ruin/d-rose', 'grow'],
  5: ['ruin/f-drop', 'light'],
  6: ['ruin/d-lamp', 'light'],
  10: ['ruin/d-rocks-a', 'slide', '따라가기'],
  13: ['ruin/d-col-a', 'shade'],
  14: ['ruin/d-tuft', 'rise', '꺼내기'],
};
