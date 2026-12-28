import type { Script } from './room';
export const script: Script = {
  sky_dome: {
    telescope: [0, '보기'], globe: [1, '돌리기'], atlas: [2, '잇기'], dial: [3, '열기'],
    orrery: [4, '돌리기'], 'npc-1': [9, '말걸기'], seat: [12, '앉기'], desk: [10, '찍기'], 'npc-4': [14, '감기'],
  },
  sky_archive: { reading: [7, '읽기'], ledger: [8, '읽기'], starchart: [11, '잇기'] },
  sky_rail: { sundial: [5, '보기'], stargaze: [6, '보기'], spyglass: [13, '보기'] },
};