import { WRECKBEACH_ROOMS } from './lmWreckbeach';
import { SKYISLE_ROOMS } from './lmSkyisle';

export const LANDMARK_ROOMS = {
  ...WRECKBEACH_ROOMS,
  ...SKYISLE_ROOMS,
};

export const isLandmarkRoom = (id: string) => Object.hasOwn(LANDMARK_ROOMS, id);
