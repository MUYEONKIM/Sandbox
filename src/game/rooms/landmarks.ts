import { WRECKBEACH_ROOMS } from './lmWreckbeach';
import { SKYISLE_ROOMS } from './lmSkyisle';
import { OLDCASTLE_ROOMS } from './lmOldcastle';
import { WORLDTREE_ROOMS } from './lmWorldtree';
import { CAPE_ROOMS } from './lmCape';
import { GLACIER_ROOMS } from './lmGlacier';

export const LANDMARK_ROOMS = {
  ...WRECKBEACH_ROOMS,
  ...SKYISLE_ROOMS,
  ...OLDCASTLE_ROOMS,
  ...WORLDTREE_ROOMS,
  ...CAPE_ROOMS,
  ...GLACIER_ROOMS,
};

export const isLandmarkRoom = (id: string) => Object.hasOwn(LANDMARK_ROOMS, id);
