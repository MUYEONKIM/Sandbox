import { onMap, type Cues, type Script } from './room';
export const script: Script = {
  wreck_cabin: {
    hammock: [1, '눕기'], chart: [2, '펼치기'], lantern: [3, '켜기'], chest: [7, '읽기'],
    'npc-1': [9, '말걸기'], bench: [12, '쉬기'], wheel: [10, '듣기'], 'npc-4': [14, '건지기'],
    tide: [6, '보기'],
  },
  wreck_hold: { casket: [4, '당기기'], haul: [5, '보기'], net: [11, '낚기'] },
  wreck_bow: { prow: [0, '보기'], locker: [8, '읽기'], signal: [13, '보기'] },
};

export const cues: Cues = {
  1: onMap({ do:'pull', direction:'fade', how:'해먹을 왼쪽으로 당기세요', at:[[.54,.61],[.39,.48]] }),
  2: onMap({ do:'page', direction:'fade', how:'해도를 오른쪽으로 펼치세요', at:[[.43,.4],[.61,.47]] }),
  3: onMap({ do:'hold', direction:'out', how:'등불 심지를 꾹 눌러 켜세요', at:[[.6,.55]] }),
  5: onMap({ watch:[['swim',.5,.56]] }),
  6: onMap({ watch:[['shimmer',.5,.61]], grow:[[.33,.89]] }),
  10: onMap({ do:'order', direction:'out', how:'선체를 세 번 두드려 답하세요', at:[[.45,.5],[.5,.5],[.56,.5]] }, '켜기'),
  13: onMap({ watch:[['leap',.5,.47]] }),
  14: onMap({ do:'turn', direction:'fade', how:'병마개를 돌려 여세요', at:[[.5,.26]] }),
};
