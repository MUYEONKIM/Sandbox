import { isAdventure, isDungeon, isMapId, portalsOf, type MapId, type Portal } from './maps';
import { isPlainMap } from './plainMaps';
import { isRunMap } from './runMaps';
import type { JourneyStep } from '../net/guestJourney';
import type { QuestPlace } from './questPlaces';
import type { StoryTask } from './storyTasks';
import { VILLA_ROOMS, villaRoomId } from './tower';

/**
 * 지금 가는 일(2026-12-31): 퀘스트나 이야기의 줄을 누르면 다른 맵이라도 문과 길 끝을 지나 이어서 걸어간다.
 * 여기는 어느 맵으로 나갈지만 정한다. 걷는 것은 GameScene.walkTrail이다. 새로고침하면 남지 않는다.
 */
export interface Trail {
  /** 퀘스트 목록의 어느 줄인가(부탁의 id나 이야기의 줄) */
  key: string;
  /** 찾아가는 사람과 그 이름. 이야기면 없다 */
  who?: string;
  name: string;
  /** 찾아가는 이야기. 사람이면 없다 */
  task?: StoryTask;
  journey?: JourneyStep;
  /** 찾아가는 부탁의 곳. 사람이나 이야기면 없다 */
  place?: QuestPlace;
  /** 하러 가던 일(errand.ts errandKey). 지나는 맵에서 다른 일로 바뀌지 않게 한다 */
  kept?: string;
  /** 걸어서 닿지 않는 작업장이라 노동청 직원에게 간다 */
  desk?: boolean;
  /** 한 번이라도 걸었다. 끝낸 부탁의 다음 일은 눌러야 걷는다 */
  begun?: boolean;
  /** 저절로 걷는 중. 플레이어가 움직이면 꺼지고 화살표와 한 줄만 남는다 */
  walking: boolean;
  /** 길을 찾아 둔 맵. 지금 맵과 다르면 다시 찾는다 */
  map: string;
  /** 다음 맵. 찾는 것이 이 맵에 있으면 없다 */
  next?: MapId;
  /** 저절로 걸어 지나온 맵 */
  passed: Set<string>;
  /** 이 맵에서 걸어서 닿지 못한 이음(wayTo) */
  shut: Set<string>;
  /** 와서 기다려도 그 사람이 없던 맵 */
  absent: string;
  /** 다음에 다시 걸어 볼 때와, 같은 칸에서 거듭 해 본 횟수 */
  retryAt: number;
  tries: number;
  from: string;
}

/** 지금 가는 일이 퀘스트 목록의 어느 줄이고 걷는 중인지. 바뀔 때만 알린다 */
export const going = {
  key: '',
  walking: false,
  begun: false,
  changed: undefined as (() => void) | undefined,
  tell({ key, walking, begun = false }: Pick<Trail, 'key' | 'walking' | 'begun'> = { key: '', walking: false }) {
    if (key === going.key && walking === going.walking && begun === going.begun) return;
    Object.assign(going, { key, walking, begun });
    going.changed?.();
  },
};

const homes: ReadonlySet<string> = new Set(VILLA_ROOMS.map(villaRoomId));
/** 걸어서 지나가지 않는 맵: 모험과 원정, 싸우는 곳, 사람들의 집 */
const closed = (id: MapId) => isAdventure(id) || isDungeon(id) || isRunMap(id) || isPlainMap(id) || homes.has(id);

/** 길로 쓰는 포탈이면 가는 맵. 숨은 입구는 쓰지 않는다(길 끝의 칸들도 secret이지만 edge나 light가 있다) */
export function trailExit(portal: Portal): MapId | undefined {
  const { to } = portal;
  if (!isMapId(to) || portal.adventure || portal.old || (portal.secret && !portal.edge && !portal.light)) return undefined;
  return closed(to) ? undefined : to;
}

export const shutKey = (from: string, to: string) => `${from}>${to}`;

/** from에서 targets 가운데 가장 가까운 맵까지의 첫 맵. 이미 그 맵이면 null, 길이 없으면 undefined */
export function wayTo(from: MapId, targets: readonly string[], shut: ReadonlySet<string>): MapId | null | undefined {
  if (targets.includes(from)) return null;
  if (closed(from) && !homes.has(from)) return undefined;
  const first = new Map<MapId, MapId | null>([[from, null]]);
  for (const [id, via] of first) {
    if (targets.includes(id)) return via;
    for (const portal of portalsOf(id)) {
      const to = trailExit(portal);
      if (to && !first.has(to) && !shut.has(shutKey(id, to))) first.set(to, via ?? to);
    }
  }
  return undefined;
}
