import type { Cues, Script } from './room';

export const script: Script = {
  lm_bonevale: {
    'fossil': [0, '보기'],
    'tusk': [4, '막기'],
    'claw': [5, '보기'],
    'frame': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'tools': [10, '살피기'],
    'table': [12, '쉬기'],
    'npc-3': [14, '살피기'],
  },
  lm_jaw: {
    'spine': [1, '울리기'],
    'joint': [3, '들기'],
    'ivory': [6, '보기'],
    'talon': [11, '불기'],
  },
  lm_bone_camp: {
    'tent': [2, '살리기', true],
    'diary': [8, '읽기'],
    'display': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/bv-ribs', 'tilt'],
  2: ['ruin/bv-lamp', 'rise'],
  3: ['ruin/bv-bone', 'grow'],
  5: ['ruin/bv-claw', 'light'],
  6: ['ruin/bv-ribs', 'shade'],
  10: ['ruin/bv-lamp', 'light', '비추기'],
  13: ['ruin/bv-grass', 'roll'],
  14: ['ruin/d-cloth', 'rise', '펼치기'],
};
