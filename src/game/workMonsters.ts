import { mapSize } from './map';
import { portalsOf, type WorkId } from './maps';
import type { Tile, World } from './world';

/**
 * 작업장 몬스터(2026-11-29, 무한 방치 막기). 작업장마다 던전 몬스터 한 마리(종류는 서버 workplace_monsters 표)가 다니고,
 * 죽으면 서버가 정한 때(3시간) 뒤에 다시 생긴다. 움직임과 공유는 던전 MonsterField 그대로다.
 *
 * 포탈 도착 칸 둘레는 던전처럼 쉼터다(몬스터가 들어오지도, 그 안의 사람을 쫓지도 않음). 쓰러진 사람이 다시 일어나는 칸이다.
 * 크기는 던전과 같은 7칸이되, 쉼터 안에서 손이 닿는 자원 칸이 있으면 쉼터에서 방치 채집이 되므로 그 작업장만 줄였다(제가 정한 것):
 * 채집장 (35, 43)·벌목장 (36, 40)의 자원이 도착 칸 (42, 44)에서 7칸쯤이라 둘은 5칸, 채석장·낚시터는 7칸.
 *
 * 블록에 막힐 때(2026-11-29 사용자 "다른 사용자가 블록으로 몹을 가둬놓을수도 있으니깐 특정시간 이상 몬스터가 안움직이면
 * 같은맵 다른곳으로 이동하는걸로", 30초, 스스로 막은 사람은 "곁으로 옮겨 감"): 몬스터는 넓은 땅(workOpenArea)에만 생긴다.
 * 가려는 곳에 30초 동안 가지 못하면 MonsterField가 넓은 땅의 다른 칸이나 닿지 못하는 사람 곁으로 옮긴다(monsters.ts STUCK_MS).
 */
export const WORK_SAFE_RADIUS: Record<WorkId, number> = { gathering: 5, quarry: 7, logging: 5, fishing: 7 };

/** 맵 가장자리에서 이만큼 안쪽에만 생긴다(던전과 같음). */
const EDGE = 2;

/** 칸이 작업장 포탈 앞 쉼터 안인지 */
export function inWorkSafeZone(id: WorkId, x: number, y: number) {
  const [exit] = portalsOf(id);
  return Math.hypot(x - exit.landing.x, y - exit.landing.y) <= WORK_SAFE_RADIUS[id];
}

/** 몬스터가 생길 수 있는 칸: 쉼터 밖이고 맵 가장자리에서 떨어진 칸. 막힌 칸인지는 부르는 쪽이 본다. */
export function workSpawnCandidates(id: WorkId): Tile[] {
  const size = mapSize(id);
  const tiles: Tile[] = [];
  for (let y = EDGE + 1; y < size - EDGE - 1; y++) {
    for (let x = EDGE + 1; x < size - EDGE - 1; x++) if (!inWorkSafeZone(id, x, y)) tiles.push({ x, y });
  }
  return tiles;
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * 넓은 땅: 포탈 도착 칸에서 사람 걸음(world.canStep, 포탈 칸은 지나지 않음)으로 닿는 칸. 블록으로 둘러싸인 곳은 빠진다.
 * 몬스터가 생길 때와 갇혀서 옮길 때만 부른다(46×46 맵을 한 번 훑음).
 */
export function workOpenArea(world: World, id: WorkId): (x: number, y: number) => boolean {
  const { size } = world.map;
  const seen = new Uint8Array(size * size);
  const [{ landing }] = portalsOf(id);
  const queue = [landing.x + landing.y * size];
  seen[queue[0]] = 1;
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i] % size;
    const y = Math.floor(queue[i] / size);
    for (const [dx, dy] of DIRS) {
      const next = x + dx + (y + dy) * size;
      if (seen[next] || !world.canStep({ x, y }, dx, dy) || world.portalAt(x + dx, y + dy)) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return (x, y) => x >= 0 && y >= 0 && x < size && y < size && seen[x + y * size] === 1;
}
