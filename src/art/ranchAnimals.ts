export type RanchSpecies = 'hen' | 'duck' | 'pig' | 'sheep' | 'goat' | 'cow';
export type RanchColor = 'a' | 'b' | 'c';
export type RanchAction = keyof typeof RANCH_MOTIONS;

/** 한 줄에 동작 하나. 앞모습 여섯 줄 다음에 같은 순서로 뒷모습이 온다. */
export const RANCH_FRAME = { width: 48, height: 40, footX: 24, footY: 34, columns: 8 } as const;

function motion(row: number, ms: number | Record<RanchSpecies, number>) {
  return { row, frames: RANCH_FRAME.columns, ms } as const;
}

export const RANCH_MOTIONS = {
  idle: motion(0, 260),
  walk: motion(1, { hen: 70, duck: 85, pig: 100, sheep: 110, goat: 90, cow: 135 }),
  eat: motion(2, { hen: 95, duck: 120, pig: 140, sheep: 170, goat: 135, cow: 200 }),
  sleep: motion(3, 360),
  happy: motion(4, 95),
  // 둥지, 헤엄, 진흙 목욕, 함께 졸기, 올라서기, 되새김질 순서.
  special: motion(5, { hen: 270, duck: 140, pig: 220, sheep: 320, goat: 180, cow: 230 }),
} as const;

function size(shadowW: number, shadowH: number, height: number) {
  return { shadowW, shadowH, height } as const;
}

const sizes = {
  hen:   [size(12, 5, 15), size(8, 4, 9)],
  duck:  [size(14, 6, 15), size(9, 4, 9)],
  pig:   [size(21, 9, 17), size(14, 6, 12)],
  sheep: [size(23, 10, 21), size(15, 7, 15)],
  goat:  [size(21, 9, 26), size(14, 6, 19)],
  cow:   [size(29, 12, 26), size(19, 8, 16)],
} as const;

export function animalSize(species: RanchSpecies, young: boolean) {
  return sizes[species][young ? 1 : 0];
}

export function animalSheet(species: RanchSpecies, color: RanchColor, young: boolean): string {
  return `sprites/ranch/animals/${species}-${color}${young ? '-young' : ''}.webp`;
}

/** 화면 방향은 facing.ts 순서. 오른쪽을 보는 1, 2는 호출부에서 좌우를 뒤집는다. */
export function animalFrame(species: RanchSpecies, action: RanchAction, screenFacing: number, elapsedMs: number): number {
  const motion = RANCH_MOTIONS[action];
  const ms = typeof motion.ms === 'number' ? motion.ms : motion.ms[species];
  const row = motion.row + (screenFacing >= 2 ? 6 : 0);
  return row * RANCH_FRAME.columns + Math.floor(elapsedMs / ms) % motion.frames;
}
