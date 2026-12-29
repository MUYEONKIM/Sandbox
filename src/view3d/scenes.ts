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
  telescope: () => import('./scenes/telescope'),
} satisfies Record<string, () => Promise<SceneModule>>;
