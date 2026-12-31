import { guestTasks } from '../net/landmarkEvents';
import { HILL_MAP_IDS, hillMap, type HillMapId } from './hillMaps';
import { isLandmarkRoom, LANDMARK_ROOMS } from './rooms/landmarks';
import type { RoomDef } from './cityRooms';

/** 하던 이야기 하나. 글은 서버(guest_todos)의 "랜드마크 이름 · 할 일" 한 줄에서만 온다 */
export interface StoryTask {
  /** 퀘스트 목록에 보이는 줄 그대로 */
  line: string;
  todo: string;
  /** 그 랜드마크가 서 있는 맵과, 그 맵에서 들어가는 방 */
  map: HillMapId;
  entry: string;
  /** 그 건물의 가운데 칸 */
  x: number;
  y: number;
}

const rooms: Readonly<Record<string, RoomDef>> = LANDMARK_ROOMS;
const exits = (id: string) => [...(rooms[id].steps ?? []), ...(rooms[id].doors ?? [])].map(({ to }) => to).filter(isLandmarkRoom);

/** 방에서 방까지 가려면 처음 지나야 하는 방. 이미 그 방이거나 길이 없으면 undefined */
export function firstRoom(from: string, to: string): string | undefined {
  const via = new Map<string, string>([[from, '']]);
  for (const id of via.keys()) {
    if (id === to) return via.get(id) || undefined;
    for (const next of exits(id)) if (!via.has(next)) via.set(next, via.get(id) || next);
  }
  return undefined;
}

let doors: Omit<StoryTask, 'line' | 'todo'>[] | undefined;
/** 랜드마크마다 서 있는 맵과 들어가는 방 */
const entries = () =>
  (doors ??= HILL_MAP_IDS.flatMap((map) =>
    (hillMap(map).buildings ?? []).flatMap(({ door, x, y, w, d }) => (door && isLandmarkRoom(door.to) ? [{ map, entry: door.to, x: x + w / 2, y: y + d / 2 }] : [])),
  ));

/** 그 방이 든 랜드마크의 맵. 방이 아니면 그 맵 그대로 */
export function landmarkMap(id: string): string {
  if (!isLandmarkRoom(id)) return id;
  const seen = new Set([id]);
  for (const room of seen) {
    const { out } = rooms[room];
    if (out) return out.to;
    for (const next of exits(room)) seen.add(next);
  }
  return id;
}

/** 방 안의 목표는 대륙 지도에서 건물이 선 곳을 짚는다. */
export function landmarkPin(room: string) {
  if (!isLandmarkRoom(room)) return;
  const map = landmarkMap(room);
  return entries().find(door => door.map === map);
}

const shared = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
};

/** 랜드마크의 이름은 서 있는 맵의 이름으로 시작한다("대나무 산골 …"). 가장 길게 겹치는 맵을 고른다 */
export function readTask(line: string): StoryTask | undefined {
  if (guestTasks.journeys.some(j => j.line === line)) return undefined;
  const cut = line.indexOf(' · ');
  if (cut < 0) return undefined;
  const best = entries()
    .map((door) => ({ ...door, n: shared(line.slice(0, cut), hillMap(door.map).info.name) }))
    .sort((a, b) => b.n - a.n)[0];
  return best && best.n > 1 ? { line, todo: line.slice(cut + 3), map: best.map, entry: best.entry, x: best.x, y: best.y } : undefined;
}

let read: { lines: readonly string[]; tasks: StoryTask[] } = { lines: [], tasks: [] };

/** 지금 있는 맵이나 방의 랜드마크에서 하던 이야기 */
export function storyTaskAt(id: string, line?: string): StoryTask | undefined {
  if (read.lines !== guestTasks.lines) read = { lines: guestTasks.lines, tasks: guestTasks.lines.flatMap((line) => readTask(line) ?? []) };
  if (!read.tasks.length) return undefined;
  if (line) return read.tasks.find(task => task.line === line);
  const map = landmarkMap(id);
  return read.tasks.find((task) => task.map === map);
}
