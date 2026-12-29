import type { Kit } from './viewer';

export interface World {
  update(t: number, dt: number): void;
  pause?(): void;
  dispose(): void;
}

export interface SceneModule {
  view: 'ride' | 'scope' | 'seat' | 'room';
  leave?: string;
  load?(): Promise<void>;
  build(kit: Kit): World;
}

export const scenes = {
  gallery: () => import('./scenes/gallery'),
  piano: () => import('./scenes/piano'),
  theater: () => import('./scenes/theater'),
  'fair-coaster': () => import('./scenes/fair-coaster'),
  'fair-wheel': () => import('./scenes/fair-wheel'),
  'fair-ship': () => import('./scenes/fair-ship'),
  'fair-swing': () => import('./scenes/fair-swing'),
  'fair-cups': () => import('./scenes/fair-cups'),
  'fair-drop': () => import('./scenes/fair-drop'),
  'fair-swan': () => import('./scenes/fair-swan'),
  'fair-carousel': () => import('./scenes/fair-carousel'),
  'fair-flume': () => import('./scenes/fair-flume'),
  'fair-bump': () => import('./scenes/fair-bump'),
  'fair-train': () => import('./scenes/fair-train'),
  telescope: () => import('./scenes/telescope'),
  'hill-cape': () => import('./scenes/hill-cape'),
  'hill-wind': () => import('./scenes/hill-wind'),
  'hill-cliff': () => import('./scenes/hill-cliff'),
  'hill-coral': () => import('./scenes/hill-coral'),
  'hill-train': () => import('./scenes/hill-train'),
  'hill-snow': () => import('./scenes/hill-snow'),
  'hill-castle': () => import('./scenes/hill-castle'),
  'hill-ice': () => import('./scenes/hill-ice'),
  'hill-pagoda': () => import('./scenes/hill-pagoda'),
  'hill-volcano': () => import('./scenes/hill-volcano'),
  'hill-white': () => import('./scenes/hill-white'),
  'hill-mist': () => import('./scenes/hill-mist'),
  'hill-geode': () => import('./scenes/hill-geode'),
  'hill-mush': () => import('./scenes/hill-mush'),
} satisfies Record<string, () => Promise<SceneModule>>;
