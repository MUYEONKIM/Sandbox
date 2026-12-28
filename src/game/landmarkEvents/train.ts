import type { Cues, Script } from './room';

export const script: Script = {
  lm_saltflat: {
    'model': [0, '보기'],
    'board': [1, '찍기'],
    'wheel': [2, '울리기'],
    'bags': [3, '열기'],
    'timetable': [4, '밟기'],
    'lantern': [5, '보기'],
    'seat': [7, '읽기'],
    'npc-1': [9, '말걸기'],
    'npc-3': [14, '살피기'],
  },
  lm_dining: {
    'dinner': [6, '보기'],
    'beans': [8, '읽기'],
    'cake': [10, '살피기'],
    'bar': [11, '타기'],
    'tea': [12, '쉬기'],
    'galley': [13, '보기'],
  },
};

export const cues: Cues = {
  1: ['ruin/u-signal', 'tilt'],
  2: ['ruin/f-cloudlet', 'rise'],
  3: ['ruin/u-basket', 'grow'],
  5: ['ruin/u-wheel', 'light'],
  6: ['ruin/u-lamp', 'light'],
  10: ['ruin/n-ring', 'tilt', '잡기'],
  13: ['ruin/i-cotton', 'fall'],
  14: ['ruin/u-basket', 'rise', '올리기'],
};
