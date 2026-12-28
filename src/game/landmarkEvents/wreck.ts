import type { Script } from './room';
export const script: Script = {
  wreck_cabin: {
    hammock: [1, '눕기'], chart: [2, '펼치기'], lantern: [3, '켜기'], chest: [7, '읽기'],
    'npc-1': [9, '말걸기'], bench: [12, '쉬기'], wheel: [10, '듣기'], 'npc-4': [14, '건지기'],
    tide: [6, '보기'],
  },
  wreck_hold: { casket: [4, '당기기'], haul: [5, '보기'], net: [11, '낚기'] },
  wreck_bow: { prow: [0, '보기'], locker: [8, '읽기'], signal: [13, '보기'] },
};