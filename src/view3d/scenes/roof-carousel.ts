import type { Kit } from '../viewer';
import { make } from './fair-carousel';
import { onboard } from './midway';
import { loadMachine } from './paintwork';
import { load as town, roofTown } from './roof-town';

/** 백화점 옥상의 회전목마: 말과 지붕은 놀이공원 것(fair-carousel)과 같고 둘레만 옥상과 시내다. */
const machine = loadMachine('carousel', 'floors', 'ride-detail');
export const load = async () => { await Promise.all([town(), machine()]); };
export const view = 'ride';
export const build = (kit: Kit) => onboard(kit, 'carousel', make, roofTown);
