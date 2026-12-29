import type { scenes } from './scenes';

/** 뒷산의 곳(landmarkEvents의 site) → 전경(사건 0)을 볼 때 여는 장면. 없는 곳은 지금의 그림을 연다 */
export const places: Partial<Record<string, keyof typeof scenes>> = {
  sky: 'telescope',
  cape: 'hill-cape',
  wind: 'hill-wind',
  cliff: 'hill-cliff',
  coral: 'hill-coral',
  train: 'hill-train',
  snow: 'hill-snow',
  castle: 'hill-castle',
  ice: 'hill-ice',
  pagoda: 'hill-pagoda',
  volcano: 'hill-volcano',
  white: 'hill-white',
  mist: 'hill-mist',
  geode: 'hill-geode',
  mush: 'hill-mush',
  hill: 'hill-hill',
  maple: 'hill-maple',
  lake: 'hill-lake',
  tree: 'hill-tree',
  buried: 'hill-buried',
  bone: 'hill-bone',
  old: 'hill-old',
  wreck: 'hill-wreck',
  tea: 'hill-tea',
};
