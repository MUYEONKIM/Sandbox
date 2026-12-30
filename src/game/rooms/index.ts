import type { RoomDef } from '../cityRooms';
import { TOWER_ROOMS } from './tower';
import { PARK_ROOMS } from './park';
import { CITYHOME_ROOMS } from './cityhomes';
import { DOWN_ROOMS } from './down';
import { SCHOOL_ROOMS } from './school';
import { SCHOOL_HALLS } from './schoolHalls';
import { TOWN_ROOMS } from './town';
import { RIVER_ROOMS } from './river';
import { ARTS_ROOMS } from './arts';
import { LANE_ROOMS } from './lanes';
import { MARKET_ROOMS } from './market';
import { FAIR_ROOMS } from './fair';
import { LANDMARK_ROOMS } from './landmarks';
import { GATE_ROOMS } from './gate';
import { RANCH_ROOMS } from './ranch';

/**
 * 건물 안 방 묶음(cityRooms.ts). 건물 한 채의 방들을 rooms/<건물>.ts에 적고 여기에 펼쳐 넣는다.
 * 방 이름(맵 id)은 건물 앞머리를 붙여 겹치지 않게 짓는다(예: hall_1f, hall_2a). 32자까지다.
 */
export const ROOM_SETS = { ...TOWER_ROOMS, ...PARK_ROOMS, ...CITYHOME_ROOMS, ...DOWN_ROOMS, ...SCHOOL_ROOMS, ...SCHOOL_HALLS, ...TOWN_ROOMS, ...RIVER_ROOMS, ...LANE_ROOMS, ...MARKET_ROOMS, ...FAIR_ROOMS, ...ARTS_ROOMS, ...GATE_ROOMS, ...RANCH_ROOMS, ...LANDMARK_ROOMS } satisfies Record<string, RoomDef>;
