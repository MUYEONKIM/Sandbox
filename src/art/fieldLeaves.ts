import type { SpriteName } from './sprites';
import type { HillMap } from '../game/hillMaps';

/** 맵에 서 있는 것만 계절 그림으로 바꾼다. 같은 그림을 쓰는 방과 장식은 원래 이름을 쓴다. */
const plants = [
  'camp/bush-a', 'camp/bush-b', 'camp/fir-m', 'camp/fir-s',
  'city/dn-bulbtree', 'city/dn-flowerstall', 'city/dn-flowerstall-x', 'city/dn-planter',
  'city/fr-bed', 'city/hm-potshelf', 'city/hm-tree-a', 'city/hm-tree-b',
  'city/hm-veg-cabbage', 'city/hm-veg-carrot', 'city/hm-veg-lettuce', 'city/hm-veg-pumpkin',
  'city/hm-veg-tomato', 'city/ln-potsteps', 'city/pk-bigtree', 'city/pk-daisies',
  'city/pk-hydrangea', 'city/pk-lotus', 'city/pk-marigold', 'city/pk-reeds',
  'city/pk-roses', 'city/pk-topiary', 'city/pk-tulips', 'city/pk-urn',
  'city/pk-willow', 'city/rv-pampas-a', 'city/rv-pampas-b', 'city/sc-sunflower',
  'firtree', 'land/fm-apple', 'land/fm-oak', 'land/fm-oak-b',
  'land/fm-willow', 'oaktree', 'pinetree', 'ruin/b-persim',
  'ruin/ct-pots', 'ruin/fm-berry', 'ruin/fm-birch', 'ruin/fm-cabbage',
  'ruin/fm-daisies', 'ruin/fm-lavender', 'ruin/fm-poplar', 'ruin/fm-reeds',
  'ruin/fm-shrub', 'ruin/fm-sunflower', 'ruin/fm-tomato', 'ruin/fm-tulips',
  'ruin/y-cherry', 'town/street-tree', 'work-bush', 'work-fruittree',
] as const;

export type FieldSprite = `field/${(typeof plants)[number] | 'beds'}`;
const names = new Set<string>(plants);
export const fieldPlant = (name: SpriteName): SpriteName => names.has(name) ? `field/${name}` as FieldSprite : name;
export function fieldProp<T extends { sprite: SpriteName }>(p: T): T {
  const sprite = fieldPlant(p.sprite);
  return sprite === p.sprite ? p : { ...p, sprite };
}

/** 원래 프레임의 크기와 발끝을 그대로 쓰는 맵 전용 화단 시트. */
export const bedFrames: Readonly<Record<string, readonly [number, number]>> = {
  'bush:0': [0, 0], 'bush:1': [27, 0],
  'thicket:0': [58, 0], 'thicket:1': [87, 0], 'thicket:2': [114, 0], 'thicket:3': [149, 0],
  'leafy_bush:0': [181, 0], 'leafy_bush:1': [214, 0], 'leafy_bush:2': [0, 29], 'leafy_bush:3': [29, 29],
  'vine_mound:0': [59, 29], 'vine_mound:1': [85, 29],
  'weed:0': [110, 29], 'weed:1': [134, 29], 'weed:2': [156, 29],
  'flower:0': [181, 29], 'flower:1': [205, 29], 'flower:2': [229, 29], 'flower:3': [0, 56],
  street_tree: [24, 56], planter_stone: [82, 56],
  hd_bluebell: [115, 56], hd_camellia: [140, 56], hd_cherry_sapling: [173, 56], hd_cherry_tree: [201, 56],
  hd_hydrangea_1: [0, 154], hd_hydrangea_2: [33, 154], hd_hydrangea_3: [66, 154],
  hd_iris: [99, 154], hd_lily: [127, 154], hd_lupine: [153, 154], hd_tulip: [178, 154], hd_white_rose: [206, 154],
};

export function withFieldPlants(map: HillMap): HillMap {
  const out = map.outland;
  return {
    ...map,
    fieldBeds: map.pieces?.some(({ id }) => bedFrames[id] || bedFrames[id + ':0']),
    trees: map.trees.map(fieldProp),
    props: map.props?.map(fieldProp),
    outland: out && {
      ...out,
      woods: out.woods.map(([name, share, tone]) => [fieldPlant(name), share, tone]),
      autumnWoods: out.autumnWoods?.map(([name, share]) => [fieldPlant(name), share]),
      brush: out.brush.map(fieldPlant),
    },
  };
}
