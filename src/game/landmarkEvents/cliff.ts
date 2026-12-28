import type { Cues, Script } from './room';

export const script: Script = {
  lm_redcanyon: {
    'loom': [0, '돌리기'],
    'weft': [1, '당기기'],
    'glaze': [2, '열기', true],
    'pots': [3, '기울이기'],
    'wheel': [4, '싣기'],
    'glyph': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'rest': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_pottery: {
    'kiln': [5, '보기'],
    'pottery': [6, '보기'],
    'dye': [8, '읽기'],
    'turntable': [11, '옮기기'],
    'stool': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/n-ring', 'rise'],
  2: ['ruin/c-banner', 'slide'],
  3: ['ruin/f-drop', 'fall'],
  5: ['ruin/c-spire-a', 'light'],
  6: ['ruin/c-lantern', 'light'],
  10: ['ruin/c-bloom-a', 'grow', '받기'],
  13: ['ruin/c-grass-a', 'rise'],
  14: ['ruin/d-cloth', 'slide', '내리기'],
};
