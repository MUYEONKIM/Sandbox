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
  1: ['ruin/f-drop', 'fall'],
  2: ['ruin/i-shard', 'grow'],
  3: ['ruin/i-spike', 'light'],
  5: ['ruin/f-drop', 'rise'],
  6: ['ruin/f-mist', 'rise'],
  10: ['ruin/f-cloudlet', 'rise', '불기'],
  13: ['ruin/i-spike', 'grow'],
  14: ['ruin/i-cotton', 'fall', '메우기'],
};
