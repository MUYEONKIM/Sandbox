/**
 * 친밀도 눈금(2026-12-20, SQL 20261220400000_affinity_200.sql): 최대치와 단계 경계. 접속할 때 npc_affinity_view가 준 값으로 바꾼다(net/npcAffinity.ts load).
 * 최대치는 content_settings의 affinity.max_points(200), 단계 경계는 할인과 같은 content_affinity_stages.min_points(0·40·80·120·160)다.
 * 받기 전과 예전 서버 함수일 때는 예전 값(100, 20점마다 한 단계).
 */
let max = 100;
let stages: readonly number[] = [0, 20, 40, 60, 80];

export function setAffinityScale(newMax: unknown, newStages: unknown) {
  if (typeof newMax === 'number' && newMax > 0) max = newMax;
  if (Array.isArray(newStages) && newStages.length === stages.length && newStages.every((v) => typeof v === 'number')) stages = newStages as number[];
}

export const maxAffinity = () => max;

/** 대화창 이름 옆 하트 수(2026-12-12 사용자 "이름 옆에 '하트' 아이콘단계로 빈하트, 꽉찬하트", 개수는 PM이 정한 것). 최대치를 똑같이 나눠 하나씩 찬다(200이면 40점마다) */
export const HEART_COUNT = 5;

/** 꽉 찬 하트 수 0~5 */
export function fullHearts(points: number) {
  return Math.max(0, Math.min(HEART_COUNT, Math.floor((points * HEART_COUNT) / max)));
}

/** 친밀도 단계(01_SYSTEM_v2): 0 낯선, 1 안면, 2 친숙, 3 친구, 4 가까운 친구 */
export function affinityStage(points: number) {
  let stage = 0;
  for (let i = 1; i < stages.length; i++) if (points >= stages[i]) stage = i;
  return stage as 0 | 1 | 2 | 3 | 4;
}
