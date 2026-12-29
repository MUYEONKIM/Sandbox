import { FRUIT_POINTS } from './orchardFruitPoints';

export const ORCHARD_STAGES = ['sapling', 'young', 'leaf', 'bloom', 'small', 'ripe'] as const;
export type OrchardStage = typeof ORCHARD_STAGES[number];
export const ORCHARD_FRUITS = [
  'apple', 'tangerine', 'cherry', 'pear', 'peach', 'persimmon',
  'star_apple', 'honey_tangerine', 'dew_cherry', 'moon_pear', 'rose_peach', 'dusk_persimmon',
] as const;
export type OrchardFruit = typeof ORCHARD_FRUITS[number];
export const TREE_FRAME = { width: 128, height: 144, footX: 64, footY: 136 } as const;
export const TREE_HEIGHT = { sapling: 32, young: 67, leaf: 128, bloom: 128, small: 128, ripe: 128 };

export function treeFrame(stage: OrchardStage, snow: boolean) {
  return ORCHARD_STAGES.indexOf(stage) + (snow ? 6 : 0);
}

// 발 중심 기준 아트 픽셀. 나무와 겹치는 빛도 같은 원점을 쓴다.
export function fruitPoints(fruit: string): readonly { x: number; y: number }[] {
  const i = ORCHARD_FRUITS.indexOf(fruit as OrchardFruit);
  return i < 0 ? [] : FRUIT_POINTS[i % 6];
}
