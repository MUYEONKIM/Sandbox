import type { Cues, Script } from './room';

const sky = { site: 'sky', load: () => import('./sky') };
const wreck = { site: 'wreck', load: () => import('./wreck') };
const castle = { site: 'castle', load: () => import('./castle') };
const tree = { site: 'tree', load: () => import('./tree') };
const cape = { site: 'cape', load: () => import('./cape') };
const ice = { site: 'ice', load: () => import('./ice') };

export const locations: Record<string, {site: string; load: () => Promise<{script: Script; cues?: Cues}>}> = {
  sky_dome: sky,
  sky_archive: sky,
  sky_rail: sky,
  wreck_cabin: wreck,
  wreck_hold: wreck,
  wreck_bow: wreck,
  lm_oldcastle: castle,
  lm_armory: castle,
  lm_cellar: castle,
  lm_worldtree: tree,
  lm_rings: tree,
  lm_nest: tree,
  lm_cape: cape,
  lm_spiral: cape,
  lm_lens: cape,
  lm_glacier: ice,
  lm_floe: ice,
  lm_camp: ice,
};
