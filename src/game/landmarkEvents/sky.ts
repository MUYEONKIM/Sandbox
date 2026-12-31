import { onMap, type Cues, type Script } from './room';
export const script: Script = {
  sky_dome: {
    telescope: [0, '보기'], globe: [1, '돌리기'], atlas: [2, '잇기'], dial: [3, '열기'],
    orrery: [4, '돌리기'], 'npc-1': [9, '말걸기'], seat: [12, '앉기'], desk: [10, '찍기'], 'npc-4': [14, '감기'],
  },
  sky_archive: { reading: [7, '읽기'], ledger: [8, '읽기'], starchart: [11, '잇기'] },
  sky_rail: { sundial: [5, '보기'], stargaze: [6, '보기'], spyglass: [13, '보기'] },
};

export const cues: Cues = {
  1: onMap({ do:'turn', direction:'fade', how:'천구의 고리를 돌리세요', at:[[.5,.5]] }),
  2: onMap({ do:'rub', direction:'right', how:'별 지도를 문질러 점을 이으세요', at:[[.48,.49]] }),
  3: onMap({ do:'pull', direction:'fade', how:'돔의 손잡이를 위로 올리세요', at:[[.5,.41],[.5,.23]] }),
  5: onMap({ watch:[['light',.49,.6]], grow:[[.52,.93]] }),
  6: onMap({ watch:[['current',.5,.63],['glint',.49,.61]] }),
  10: onMap({ do:'order', direction:'right', how:'혜성 꼬리를 따라 점을 찍으세요', at:[[.45,.55],[.52,.49],[.58,.43]] }),
  13: onMap({ watch:[['glint',.28,.26]], grow:[[.28,.26]], focus:[.35,.47] }),
  14: onMap({ do:'hold', direction:'out', how:'천구의 태엽을 꾹 눌러 감으세요', at:[[.5,.46]] }),
};
