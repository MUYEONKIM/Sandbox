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

/** 작은 맵 하나의 자료: 모두 같은 것(맵 밖 풍경, 길 끝 없음)을 채운다. leave는 흙길이 맵 밖으로 이어지는 자리와 쪽이다. */
export function small(name: string, look: HillLookId, color: number, fog: number, tone: keyof typeof TONES, { leave, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'run'> & { leave: Outland['roads'] }): HillMap {
  const [ear, tuft, wide] = TONES[tone];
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
      woods: [['ruin/d-acacia', 2], [ear, 5], [tuft, 5], [wide, 4]],
      brush: [tuft, 'ruin/t-rocks-a', ear, 'ruin/t-half-b', 'ruin/t-rocks-b'],
      sides: { north: { rise: 2.4 }, east: { rise: 2 }, west: { rise: 1.6 }, south: { rise: 1.2 } },
      cover: 0.62,
      flat: true,
      bank: true,
      roads: leave,
    },
  };
}
