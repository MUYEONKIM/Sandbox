import { FRUIT_POINTS } from './orchardFruitPoints';

export const ORCHARD_STAGES = ['sapling', 'young', 'leaf', 'bloom', 'small', 'ripe'] as const;
export type OrchardStage = typeof ORCHARD_STAGES[number];
export const ORCHARD_FRUITS = [
  'apple', 'tangerine', 'cherry', 'pear', 'peach', 'persimmon',
  'star_apple', 'honey_tangerine', 'dew_cherry', 'moon_pear', 'rose_peach', 'dusk_persimmon',
] as const;
export type OrchardFruit = typeof ORCHARD_FRUITS[number];
/** 심은 나무의 칸. 한 땅에 여덟 그루가 서도 서로 덜 가리는 크기다(다 자라면 키 88). */
export const TREE_FRAME = { width: 88, height: 99, footX: 44, footY: 94 } as const;
export const TREE_HEIGHT = { sapling: 22, young: 46, leaf: 88, bloom: 88, small: 88, ripe: 88 };
/** 늘 서 있는 큰 나무(sprites/orchard/wild)의 칸: 열매 달린 모습 하나씩, 평소와 눈 */
export const WILD_FRAME = { width: 128, height: 144, footY: 136, tall: 128 } as const;

export function treeFrame(stage: OrchardStage, snow: boolean) {
  return ORCHARD_STAGES.indexOf(stage) + (snow ? 6 : 0);
}

// 발 중심 기준 아트 픽셀. 나무와 겹치는 빛도 같은 원점을 쓴다.
export function fruitPoints(fruit: string): readonly { x: number; y: number }[] {
  const i = ORCHARD_FRUITS.indexOf(fruit as OrchardFruit);
  return i < 0 ? [] : FRUIT_POINTS[i % 6];
}
