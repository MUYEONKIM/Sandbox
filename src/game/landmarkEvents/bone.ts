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
  1: ['ruin/bv-ribs', 'tilt', undefined, { do:'order', direction:'right', how:'갈비뼈를 차례로 두드리세요', at:[[.37,.48],[.5,.51],[.61,.55]] }],
  2: ['ruin/bv-lamp', 'rise', undefined, { do:'rub', direction:'out', how:'재를 문질러 불씨를 살리세요', at:[[.55,.77]], textTop:true }],
  3: ['ruin/bv-bone', 'grow', undefined, { do:'pull', direction:'fade', how:'턱뼈를 위로 들어 올리세요', at:[[.5,.57],[.5,.32]] }],
  5: ['ruin/bv-claw', 'light', undefined, { watch:[['light',.5,.59]], grow:[[.19,.28],[.72,.27]] }],
  6: ['ruin/bv-ribs', 'shade', undefined, { watch:[['flicker',.37,.73]], grow:[[.37,.73]] }],
  10: ['ruin/bv-lamp', 'light', '비추기', { do:'turn', direction:'right', how:'횃불을 돌려 발자국을 비추세요', at:[[.44,.56]] }],
  13: ['ruin/bv-grass', 'roll', undefined, { watch:[['tumble',.5,.73]] }],
  14: ['ruin/d-cloth', 'rise', '펼치기', { do:'place', direction:'fade', how:'천을 오른쪽으로 펼치세요', at:[[.38,.52],[.6,.52]] }],
};
