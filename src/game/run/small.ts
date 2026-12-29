import type { HillLookId } from '../../art/hillLook';
import type { SpriteName } from '../../art/sprites';
import type { HillMap } from '../hillMaps';
import type { AshGround, CastleHall, CaveWater, CityYard, IceDen, Outland } from '../outland';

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

/** 어두운 꽃밭의 작은 맵 하나: 해가 없고 맵 밖은 어둠에 묻히는 들판이다. far는 들판에 드문드문 선 먼 나무와 그 밑에 번지는 빛깔 */
export function dark(name: string, color: number, far: NonNullable<Outland['night']>['trees'], { leave, seed, rifts = [], ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'hues' | 'run'> & { leave: NonNullable<Outland['roads']>; seed: number; rifts?: Outland['rifts'] }): HillMap {
  return {
    info: { name, color, accent: 0xc9d8f0, background: '#06090f', links: {} },
    look: 'prism',
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: { fog: 0x06090f, woods: [], brush: [], flat: true, night: { trees: far }, rifts, seed, roads: leave },
  };
}

/** 벼랑의 작은 맵 하나: 맵 밖은 폭풍 구름이고 storm에 적은 쪽으로만 바위벽이 이어져 올라간다(cliffWall.ts). */
export function crag(name: string, look: HillLookId, color: number, fog: number, { storm, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'spots' | 'run'> & { storm: NonNullable<Outland['storm']> }): HillMap {
  return {
    info: { name, color, accent: 0xf0dc9a, background: `#${fog.toString(16).padStart(6, '0')}`, links: {} },
    look,
    snowless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: { fog, woods: [], brush: [], sky: true, mist: true, storm },
  };
}

/** 늪의 땅마다: 겉모습, 미니맵 빛깔, 멀리 흐려지는 빛깔, 안개 빛깔과 진하기(큰 맵 넷과 같은 값) */
const BOGS = {
  gate: { look: 'marshGate', color: 0x4d5c36, fog: 0x66766c, mist: 0xb4c2b6, amount: 0.46 },
  isle: { look: 'marshIsle', color: 0x47633d, fog: 0x5f756f, mist: 0xaec6be, amount: 0.48 },
  pool: { look: 'marshPool', color: 0x3a3b43, fog: 0x5b666e, mist: 0xa9b6c0, amount: 0.36 },
  fen: { look: 'marshFen', color: 0x466756, fog: 0x546c69, mist: 0xa6c0bb, amount: 0.5 },
} as const satisfies Record<string, { look: HillLookId; color: number; fog: number; mist: number; amount: number }>;

/** 늪의 작은 맵 하나. lakes는 맵 밖으로 이어지는 물(못마다 가운데 칸과 반지름), thick은 안개가 더 짙은 자리다. 나머지는 small과 같다. */
export function bog(name: string, tone: keyof typeof BOGS, { leave, seed, lakes, thick, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'run'> & { leave: NonNullable<Outland['roads']>; seed: number; lakes: readonly (readonly [x: number, y: number, r: number])[]; thick?: NonNullable<HillMap['mist']>['thick'] }): HillMap {
  const { look, color, fog, mist, amount } = BOGS[tone];
  return {
    info: { name, color, accent: 0xf0dc9a, background: `#${fog.toString(16).padStart(6, '0')}`, links: {} },
    look,
    snowless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    mist: { color: mist, amount, ...(thick && { thick }) },
    outland: {
      fog,
      woods: [['ruin/ms-tree-a', 4], ['ruin/ms-tree-b', 3], ['ruin/ms-tree-c', 4], ['ruin/ms-stump-a', 2], ['ruin/ms-reeds-b', 5], ...(tone === 'fen' ? ([['ruin/ms-half-a', 2], ['ruin/ms-col-b', 1]] as const) : [])],
      brush: ['ruin/ms-reeds-a', 'ruin/ms-reeds-c', 'ruin/ms-stump-b', 'ruin/ms-rocks', ...(tone === 'pool' ? (['ruin/ms-grave-a', 'ruin/ms-grave-c'] as const) : [])],
      seed: seed + 20,
      cover: 0.4,
      flat: true,
      roads: leave,
      stillWaters: true,
      smooth: true,
      waters: lakes.map(([x, y, r]) => ({ lake: [x, y], r })),
    },
  };
}

/** 숲의 땅마다 겉모습, 맵 빛깔, 맵 밖의 안개색, 그늘의 짙기, 맵 밖 벼랑 밑의 낮은 것 */
const GROVES = {
  gate: { look: 'forestGate', color: 0x35532f, fog: 0x131e1a, amount: 0.4, low: 'ruin/fo-knot' },
  glade: { look: 'forestGlade', color: 0x3f6a45, fog: 0x111c1f, amount: 0.52, low: 'ruin/fo-knot' },
  thorn: { look: 'forestThorn', color: 0x4a5638, fog: 0x141c1a, amount: 0.36, low: 'ruin/fo-thorn-a' },
  old: { look: 'forestOld', color: 0x8a4a2a, fog: 0x191718, amount: 0.42, low: 'ruin/fo-knot' },
} as const satisfies Record<string, { look: HillLookId; color: number; fog: number; amount: number; low: SpriteName }>;

/** 숲의 작은 맵 하나: 나무 그늘과 달빛 줄기(beams)가 있고 맵 밖은 키 큰 숲이다. lane은 길에 남는 어둡기다. */
export function grove(name: string, tone: keyof typeof GROVES, { leave, seed, beams, lane, warm, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'built' | 'props' | 'trees' | 'tall' | 'run'> & { leave: NonNullable<Outland['roads']>; seed: number; beams: NonNullable<HillMap['shade']>['beams']; lane?: number; warm?: NonNullable<HillMap['shade']>['warm'] }): HillMap {
  const { look, color, fog, amount, low } = GROVES[tone];
  return {
    info: { name, color, accent: 0xf0dc9a, background: `#${fog.toString(16).padStart(6, '0')}`, links: {} },
    look,
    snowless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    shade: { color: 0x0b1420, amount, moon: 0xbcd6ff, beams, ...(lane !== undefined && { lane }), ...(warm && { warm }) },
    outland: {
      fog,
      woods: [['ruin/fo-tree-a', 5], ['ruin/fo-tree-b', 4], ['ruin/fo-tree-c', 5]],
      brush: ['ruin/fo-fern', 'ruin/fo-fern', low, 'ruin/fo-rock'],
      seed,
      flat: true,
      bank: true,
      thicket: true,
      roads: leave,
    },
  };
}

/** 별이 비친 검은 물 위의 작은 맵 하나: 해가 없고 맵 밖은 잔잔한 물이다. seed는 물에 비친 별의 자리다. */
export function adrift(name: string, { seed, eclipse, thick, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'built' | 'props' | 'trees' | 'tall' | 'hues' | 'run'> & { seed: number; eclipse?: readonly [x: number, y: number, r: number]; thick?: true }): HillMap {
  return {
    info: { name, color: 0x323d50, accent: 0xc9d8f0, background: '#0a101c', links: {} },
    look: 'star',
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: { fog: 0x0a101c, woods: [], brush: [], sky: true, still: { ...(eclipse && { eclipse }), ...(thick && { thick }) }, seed },
  };
}

/** 벽화가 남은 석회 동굴의 작은 맵 하나: 해가 없고 맵 밖은 검은 지하 강이다. 벽(walls)은 뒤에 오는 변만 높이 선다. */
export function hollow(name: string, { seed, walls, far, worms, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'hues' | 'run'> & { seed: number } & CaveWater): HillMap {
  return {
    info: { name, color: 0x6b5441, accent: 0xf0dc9a, background: '#0d0906', links: {} },
    look: 'cave',
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 0.95,
    exits: [],
    ...data,
    outland: { fog: 0x0d0906, woods: [], brush: [], sky: true, still: { cave: { walls, far, ...(worms && { worms }) } }, seed },
  };
}

/** 비 오는 밤 옛 성 안의 작은 맵 하나: 해가 없고 방의 둘레는 벽이다. 벽은 뒤에 오는 변만 높이 선다. seed는 아래층 어둠의 모양이다. */
export function hallway(name: string, { seed, hall, ...data }: Pick<HillMap, 'rows' | 'plazas' | 'built' | 'props' | 'trees' | 'hues' | 'run'> & { seed: number; hall: CastleHall }): HillMap {
  return {
    info: { name, color: 0x5a4134, accent: 0xf0dc9a, background: '#0c090b', links: {} },
    look: 'castle',
    snowless: true,
    sunless: true,
    offMap: true,
    // 길은 그리지 않는다(융단이 길이다).
    paths: [[]],
    pathHalf: 0.95,
    exits: [],
    ...data,
    outland: { fog: 0x0c090b, woods: [], brush: [], sky: true, still: { hall }, seed },
  };
}

/** 담으로 둘린 잿빛 마당의 작은 맵 하나: 해가 없고 맵 밖은 붉은 안개에 잠긴 지붕들이다. 담(walls)은 뒤에 오는 변만 선다. */
export function ward(name: string, { seed, walls, ways, chains, bridge, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'built' | 'props' | 'trees' | 'tall' | 'hues' | 'run'> & { seed: number } & CityYard): HillMap {
  return {
    info: { name, color: 0x5b585c, accent: 0xf0c9c0, background: '#1a0d10', links: {} },
    look: 'hell',
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: { fog: 0x1a0d10, woods: [], brush: [], sky: true, still: { city: { walls, ways, chains, bridge } }, seed },
  };
}

/** 재가 앉은 검은 돌기둥 땅의 작은 맵 하나: 해가 없고 맵 밖은 검은 껍질이 덮인 용암이다. */
export function ashen(name: string, { seed, ash, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'props' | 'trees' | 'tall' | 'hues' | 'steams' | 'run'> & { seed: number; ash: AshGround }): HillMap {
  return {
    info: { name, color: 0x55524f, accent: 0xf0c090, background: '#1b1a1c', links: {} },
    look: 'cinder',
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: { fog: 0x1b1a1c, woods: [], brush: [], sky: true, still: { ash }, seed },
  };
}

/** 얼어붙은 산속 굴의 작은 맵 하나: 해가 없고 맵 밖은 찬 안개가 고인 얼음 틈이다. 굴벽(walls)은 뒤에 오는 변만 높이 선다. */
export function frozen(name: string, { seed, walls, open, steam, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'built' | 'props' | 'trees' | 'tall' | 'hues' | 'run'> & { seed: number } & IceDen): HillMap {
  return {
    info: { name, color: 0x3a4a60, accent: 0xd8c48c, background: '#0a111c', links: {} },
    look: 'dragon',
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 1,
    exits: [],
    ...data,
    outland: { fog: 0x0a111c, woods: [], brush: [], sky: true, still: { den: { walls, ...(open && { open }), ...(steam && { steam }) } }, seed },
  };
}

/** 구름 위에 뜬 정원의 작은 맵 하나: 해가 없고 맵 밖은 먹구름 바다다. gale은 번개가 치는 자리(outland.ts)다. */
export function aloft(name: string, { gale, ...data }: Pick<HillMap, 'rows' | 'paths' | 'plazas' | 'soils' | 'built' | 'props' | 'trees' | 'tall' | 'hues' | 'rain' | 'run'> & { gale: NonNullable<Outland['gale']> }): HillMap {
  return {
    info: { name, color: 0x5a6478, accent: 0xc9d8f0, background: '#111b2e', links: {} },
    look: 'cloud',
    pale: true,
    snowless: true,
    sunless: true,
    offMap: true,
    pathHalf: 1.05,
    exits: [],
    ...data,
    outland: { fog: 0x111b2e, woods: [], brush: [], sky: true, gale },
  };
}
