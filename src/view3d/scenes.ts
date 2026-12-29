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
  'city-scope': () => import('./scenes/city-scope'),
  'cable-car': () => import('./scenes/cable-car'),
  'river-boat': () => import('./scenes/river-boat'),
  'park-swan': () => import('./scenes/park-swan'),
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
} satisfies Record<string, () => Promise<SceneModule>>;
