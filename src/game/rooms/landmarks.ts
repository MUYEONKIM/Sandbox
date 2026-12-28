import { WRECKBEACH_ROOMS } from './lmWreckbeach';
import { SKYISLE_ROOMS } from './lmSkyisle';
import { OLDCASTLE_ROOMS } from './lmOldcastle';
import { WORLDTREE_ROOMS } from './lmWorldtree';
import { CAPE_ROOMS } from './lmCape';
import { GLACIER_ROOMS } from './lmGlacier';
import { BAMBOO_ROOMS } from './lmBamboo';
import { DESERT_ROOMS } from './lmDesert';
import { OLDTEMPLE_ROOMS } from './lmOldtemple';
import { SKYFALLS_ROOMS } from './lmSkyfalls';
import { CRYSTAL_ROOMS } from './lmCrystal';
import { BONEVALE_ROOMS } from './lmBonevale';
import { WINDISLE_ROOMS } from './lmWindisle';
import { SALTFLAT_ROOMS } from './lmSaltflat';
import { MUSHWOOD_ROOMS } from './lmMushwood';
import { HOTSPRING_ROOMS } from './lmHotspring';
import { REDCANYON_ROOMS } from './lmRedcanyon';
import { VOLCANO_ROOMS } from './lmVolcano';
import { LAGOON_ROOMS } from './lmLagoon';
import { MISTPEAK_ROOMS } from './lmMistpeak';
import { SNOWFIELD_ROOMS } from './lmSnowfield';
import { MAPLEWOOD_ROOMS } from './lmMaplewood';
import { LAKESIDE_ROOMS } from './lmLakeside';
import { BACKHILL_ROOMS } from './lmBackhill';

export const LANDMARK_ROOMS = {
  ...WRECKBEACH_ROOMS,
  ...SKYISLE_ROOMS,
  ...OLDCASTLE_ROOMS,
  ...WORLDTREE_ROOMS,
  ...CAPE_ROOMS,
  ...GLACIER_ROOMS,
  ...BAMBOO_ROOMS,
  ...DESERT_ROOMS,
  ...OLDTEMPLE_ROOMS,
  ...SKYFALLS_ROOMS,
  ...CRYSTAL_ROOMS,
  ...BONEVALE_ROOMS,
  ...WINDISLE_ROOMS,
  ...SALTFLAT_ROOMS,
  ...MUSHWOOD_ROOMS,
  ...HOTSPRING_ROOMS,
  ...REDCANYON_ROOMS,
  ...VOLCANO_ROOMS,
  ...LAGOON_ROOMS,
  ...MISTPEAK_ROOMS,
  ...SNOWFIELD_ROOMS,
  ...MAPLEWOOD_ROOMS,
  ...LAKESIDE_ROOMS,
  ...BACKHILL_ROOMS,
};

export const isLandmarkRoom = (id: string) => Object.hasOwn(LANDMARK_ROOMS, id);
