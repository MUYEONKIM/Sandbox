import type { Cues, Script } from './room';

export const script: Script = {
  lm_backhill: {
    'herbs': [0, '보기'],
    'fireplace': [2, '피우기', true],
    'meal': [3, '펴기'],
    'bin': [4, '따라가기'],
    'bread': [7, '읽기'],
    'desk': [8, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-2': [10, '살피기'],
    'range': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_herbs: {
    'garlic': [1, '울리기'],
    'drying': [5, '보기'],
    'spice': [6, '보기'],
    'mortar': [11, '몰기'],
    'harvest': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/wt-bell', 'tilt'],
  2: ['ruin/oc-lamp', 'light'],
  3: ['ruin/w-ear', 'fall'],
  5: ['ruin/f-drop', 'grow'],
  6: ['ruin/w-puff', 'light'],
  10: ['ruin/w-puff', 'roll', '따라가기'],
  13: ['ruin/w-daisy', 'grow'],
  14: ['ruin/o-peg', 'tilt', '묶기'],
};
