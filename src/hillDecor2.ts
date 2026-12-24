/**
 * 2026-12-24에 더한 언덕 맵 둘(안개 봉우리, 거인 뼈 골짜기)의 한 칸짜리 소품을 꾸미기 장식품으로. hillDecor.ts와 같은 규칙이고, 다른 작업과 겹치지 않게 파일과 시트를 따로 둔다.
 * 공유 노트 new-maps-2-tools-1224/decor2.py가 만드는 파일이다. 손으로 고치면 다시 만들 때 사라진다.
 * - 그림은 맵에 세우는 public/sprites/ruin/mp-*(안개 봉우리)·bv-*(거인 뼈 골짜기)와 같고, 시트 room/room-decor-hills-2.png에 내용 상자로 잘라 넣었다.
 *   frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 칸 가운데 바닥.
 * - 처음부터 무제한, 한 방향, 놓으면 막는 칸. 등은 빛난다(art/glow.ts LIGHT_BLOCKS).
 * - 여러 칸을 차지하는 큰 그림(정자, 오두막, 돌기둥 봉우리, 머리뼈, 갈비뼈, 천막 등)은 그 맵에서만 볼 수 있게 넣지 않았다.
 */

export const HILL_DECOR2_SHEET = 'room/room-decor-hills-2' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: true, art: { kind: 'room', sheet: HILL_DECOR2_SHEET, slot: 'floor', frame } }) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const HILL_DECOR2_BLOCKS = {
  hd2_mist_pine: prop('굽은 소나무', [0, 0, 33, 72, 14, 69, 1, 1]),
  hd2_mist_pine_low: prop('누운 소나무', [34, 0, 33, 41, 7, 38, 1, 1]),
  hd2_mist_fir: prop('어린 솔', [68, 0, 33, 39, 16, 36, 1, 1]),
  hd2_mist_lantern: prop('돌등', [102, 0, 32, 53, 17, 50, 1, 1]),
  hd2_mist_stele: prop('글 새긴 비석', [135, 0, 33, 44, 17, 41, 1, 1]),
  hd2_mist_flag: prop('봉우리 깃발', [169, 0, 33, 46, 3, 43, 1, 1]),
  hd2_mist_needle: prop('뾰족 바위', [203, 0, 33, 89, 10, 86, 1, 1]),
  hd2_mist_cairn: prop('봉우리 돌탑', [0, 90, 33, 37, 15, 34, 1, 1]),
  hd2_mist_azalea: prop('흰 철쭉', [34, 90, 33, 26, 16, 23, 1, 1]),
  hd2_mist_tuft: prop('이슬 억새', [68, 90, 33, 31, 16, 28, 1, 1]),
  hd2_mist_rock: prop('이끼 낀 바위', [102, 90, 33, 27, 16, 24, 1, 1]),
  hd2_mist_seat: prop('돌 걸상', [136, 90, 33, 19, 14, 16, 1, 1]),
  hd2_mist_bush: prop('노간주 덤불', [170, 90, 33, 24, 16, 21, 1, 1]),
  hd2_mist_drum: prop('붉은 북', [204, 90, 33, 40, 15, 37, 1, 1]),
  hd2_bone_ribs: prop('갈비뼈 조각', [0, 131, 33, 34, 21, 31, 1, 1]),
  hd2_bone_vertebra: prop('등뼈 마디', [34, 131, 33, 30, 12, 27, 1, 1]),
  hd2_bone_big: prop('큰 뼈', [68, 131, 33, 24, 9, 21, 1, 1]),
  hd2_bone_claw: prop('발톱 뼈', [102, 131, 33, 43, 10, 40, 1, 1]),
  hd2_bone_lamp: prop('발굴터 등', [136, 131, 33, 59, 3, 56, 1, 1]),
  hd2_bone_flag: prop('발굴터 깃발', [170, 131, 32, 59, 4, 56, 1, 1]),
  hd2_bone_tree: prop('마른 나무', [203, 131, 33, 57, 13, 54, 1, 1]),
  hd2_bone_crate: prop('발굴 상자', [0, 191, 33, 33, 16, 30, 1, 1]),
  hd2_bone_tools: prop('발굴 삽과 체', [34, 191, 33, 37, 13, 34, 1, 1]),
  hd2_bone_sage: prop('마른 쑥', [68, 191, 33, 25, 16, 22, 1, 1]),
  hd2_bone_grass: prop('마른 억새', [102, 191, 33, 31, 16, 28, 1, 1]),
  hd2_bone_bloom: prop('노란 들꽃', [136, 191, 33, 30, 14, 27, 1, 1]),
  hd2_bone_rock: prop('층진 돌', [170, 191, 33, 26, 14, 23, 1, 1]),
  hd2_bone_stack: prop('층돌 탑', [204, 191, 33, 44, 12, 41, 1, 1]),
};

/** 인벤토리 꾸미기 › 장식품 탭에 내는 차례 */
export const HILL_DECOR2_TAB = Object.keys(HILL_DECOR2_BLOCKS) as readonly (keyof typeof HILL_DECOR2_BLOCKS)[];
