import type { Cues, Script } from './room';

const sky = { site: 'sky', load: () => import('./sky') };
const wreck = { site: 'wreck', load: () => import('./wreck') };
const castle = { site: 'castle', load: () => import('./castle') };
const tree = { site: 'tree', load: () => import('./tree') };
const cape = { site: 'cape', load: () => import('./cape') };
const ice = { site: 'ice', load: () => import('./ice') };
const pagoda = { site: 'pagoda', load: () => import('./pagoda') };
const buried = { site: 'buried', load: () => import('./buried') };
const old = { site: 'old', load: () => import('./old') };
const white = { site: 'white', load: () => import('./white') };
const geode = { site: 'geode', load: () => import('./geode') };
const bone = { site: 'bone', load: () => import('./bone') };
const wind = { site: 'wind', load: () => import('./wind') };
const train = { site: 'train', load: () => import('./train') };
const mush = { site: 'mush', load: () => import('./mush') };
const tea = { site: 'tea', load: () => import('./tea') };
const cliff = { site: 'cliff', load: () => import('./cliff') };
const volcano = { site: 'volcano', load: () => import('./volcano') };
const coral = { site: 'coral', load: () => import('./coral') };
const mist = { site: 'mist', load: () => import('./mist') };
const snow = { site: 'snow', load: () => import('./snow') };
const maple = { site: 'maple', load: () => import('./maple') };
const lake = { site: 'lake', load: () => import('./lake') };
const hill = { site: 'hill', load: () => import('./hill') };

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
  lm_bamboo: pagoda,
  lm_sutra: pagoda,
  lm_belfry: pagoda,
  lm_desert: buried,
  lm_sandpass: buried,
  lm_sandwell: buried,
  lm_oldtemple: old,
  lm_cloister: old,
  lm_relics: old,
  lm_skyfalls: white,
  lm_pool: white,
  lm_wind: white,
  lm_crystal: geode,
  lm_mine: geode,
  lm_resonance: geode,
  lm_bonevale: bone,
  lm_jaw: bone,
  lm_bone_camp: bone,
  lm_windisle: wind,
  lm_bake: wind,
  lm_saltflat: train,
  lm_dining: train,
  lm_mushwood: mush,
  lm_spores: mush,
  lm_hotspring: tea,
  lm_baths: tea,
  lm_redcanyon: cliff,
  lm_pottery: cliff,
  lm_volcano: volcano,
  lm_records: volcano,
  lm_lagoon: coral,
  lm_coral: coral,
  lm_mistpeak: mist,
  lm_retreat: mist,
  lm_snowfield: snow,
  lm_ski: snow,
  lm_maplewood: maple,
  lm_studio: maple,
  lm_lakeside: lake,
  lm_fishing: lake,
  lm_backhill: hill,
  lm_herbs: hill,
};
