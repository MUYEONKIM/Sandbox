import type { HillLookId } from '../../art/hillLook';
import type { SpriteName } from '../../art/sprites';
import type { HillMap } from '../hillMaps';
import type { Outland } from '../outland';

/** 같은 그림을 여러 칸에 세운다. */
export const at = (sprite: SpriteName, ...cells: readonly (readonly [number, number])[]) => cells.map(([x, y]) => ({ sprite, x, y }));

/** 맵 밖 들판에 서는 것: 빛깔마다 이삭, 낮은 풀, 넓은 풀 */
const TONES = {
  gold: ['ruin/w-ear', 'ruin/u-tuft', 'ruin/k-grass'],
  dusk: ['ruin/pl-ear-dusk', 'ruin/pl-tuft-dusk', 'ruin/pl-blade-dusk'],
  ridge: ['ruin/pl-ear-ridge', 'ruin/pl-tuft-ridge', 'ruin/pl-blade-ridge'],
  scrub: ['ruin/pl-ear-scrub', 'ruin/pl-tuft-scrub', 'ruin/pl-bramble'],
} as const satisfies Record<string, readonly SpriteName[]>;

/** 맵 밖 숲에 섞이는 큰 나무와 기둥의 비율. seed로 셋 가운데 하나를 고른다. */
const WOODS = [
  [['ruin/d-acacia', 2]],
  [['ruin/pl-dead-a', 1.2], ['ruin/d-acacia', 0.6], ['ruin/pl-dead-b', 0.8]],
  [['ruin/d-acacia', 1], ['ruin/t-column', 0.5], ['ruin/t-rocks-a', 1]],
] as const satisfies readonly Outland['woods'][];
/** 길이 들어오는 쪽에서 가장 낮고 맞은편이 가장 높다. */
const RISE = [1.2, 1.6, 2.4, 2];
const ROUND = ['south', 'west', 'north', 'east'] as const;

/** 작은 맵 하나의 자료: 모두 같은 것(맵 밖 풍경, 길 끝 없음)을 채운다. leave는 흙길이 맵 밖으로 이어지는 자리와 쪽(첫째가 들어오는 길), seed는 맵 밖 풍경의 모양이다. */
export function small(name: string, look: HillLookId, color: number, fog: number, tone: keyof typeof TONES, { leave, seed, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'run'> & { leave: NonNullable<Outland['roads']>; seed: number }): HillMap {
  const [ear, tuft, wide] = TONES[tone];
  const [dx, dy] = leave[0].to;
  const from = dy > 0 ? 0 : dx < 0 ? 1 : dy < 0 ? 2 : 3;
  return {
    info: { name, color, accent: 0xf0dc9a, background: `#${fog.toString(16).padStart(6, '0')}`, links: {} },
    look,
    snowless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: {
      fog,
      woods: [...WOODS[seed % WOODS.length], [ear, 5], [tuft, 5], [wide, 4]],
      brush: [tuft, 'ruin/t-rocks-a', ear, 'ruin/t-half-b', 'ruin/t-rocks-b'],
      sides: Object.fromEntries(ROUND.map((side, i) => [side, { rise: RISE[(i - from + 4) % 4] }])),
      seed,
      cover: 0.62,
      flat: true,
      bank: true,
      roads: leave,
    },
  };
}

/** 숲의 땅마다 겉모습, 맵 빛깔, 맵 밖의 안개색, 그늘의 짙기, 맵 밖 벼랑 밑의 낮은 것 */
const GROVES = {
  gate: { look: 'forestGate', color: 0x35532f, fog: 0x1b2a24, amount: 0.4, low: 'ruin/fo-knot' },
  glade: { look: 'forestGlade', color: 0x3f6a45, fog: 0x18272b, amount: 0.52, low: 'ruin/fo-knot' },
  thorn: { look: 'forestThorn', color: 0x4a5638, fog: 0x1c2624, amount: 0.36, low: 'ruin/fo-thorn-a' },
  old: { look: 'forestOld', color: 0x8a4a2a, fog: 0x221f22, amount: 0.42, low: 'ruin/fo-knot' },
} as const satisfies Record<string, { look: HillLookId; color: number; fog: number; amount: number; low: SpriteName }>;

/** 숲의 작은 맵 하나: 나무 그늘과 달빛 줄기(beams)가 있고 맵 밖은 키 큰 숲이다. lane은 길에 남는 어둡기다. */
export function grove(name: string, tone: keyof typeof GROVES, { leave, seed, beams, lane, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'built' | 'props' | 'trees' | 'tall' | 'run'> & { leave: NonNullable<Outland['roads']>; seed: number; beams: NonNullable<HillMap['shade']>['beams']; lane?: number }): HillMap {
  const { look, color, fog, amount, low } = GROVES[tone];
  const [dx, dy] = leave[0].to;
  const from = dy > 0 ? 0 : dx < 0 ? 1 : dy < 0 ? 2 : 3;
  return {
    info: { name, color, accent: 0xf0dc9a, background: `#${fog.toString(16).padStart(6, '0')}`, links: {} },
    look,
    snowless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    shade: { color: 0x0b1420, amount, moon: 0xbcd6ff, beams, ...(lane !== undefined && { lane }) },
    outland: {
      fog,
      woods: [['ruin/fo-tree-a', 5], ['ruin/fo-tree-b', 4], ['ruin/fo-tree-c', 5]],
      brush: ['ruin/fo-fern', 'ruin/fo-rock', low, 'ruin/fo-stub'],
      sides: Object.fromEntries(ROUND.map((side, i) => [side, { rise: RISE[(i - from + 4) % 4] }])),
      seed,
      cover: 0.85,
      flat: true,
      bank: true,
      roads: leave,
    },
  };
}
