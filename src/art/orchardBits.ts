/** 땅마다 되풀이해 쓰는 작은 그림들: 이름 → [평소 그림, 눈 온 그림] (public/sprites/orchard/ 아래) */
const bush = (color: string, n: number) => [`bush/${color}-${n}.webp`, `bush/${color}-${n}-snow.webp`] as const;
const same = (file: string) => [`place/${file}`, `place/${file}`] as const;
export const ORCHARD_BITS = {
  'yellow-1': bush('yellow', 1), 'yellow-2': bush('yellow', 2), 'yellow-3': bush('yellow', 3),
  'pink-1': bush('pink', 1), 'pink-2': bush('pink', 2), 'pink-3': bush('pink', 3),
  'violet-1': bush('violet', 1), 'violet-2': bush('violet', 2), 'violet-3': bush('violet', 3),
  arch: same('arch.webp'), 'arch-x': same('arch-x.webp'), 'arch-mine': same('arch-mine.webp'), 'arch-mine-x': same('arch-mine-x.webp'),
  bed: ['place/bed.png', 'place/bed-snow.png'],
  basket: same('basket.png'), ladder: same('ladder.png'),
} as const satisfies Record<string, readonly [plain: string, snow: string]>;
export type OrchardBits = keyof typeof ORCHARD_BITS;
