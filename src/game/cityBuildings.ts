import { hillMap, isHillMap, type HillBuilding, type HillMapId } from './hillMaps';
import type { MapId, Portal, VillageDoor } from './maps';
import type { TowerId } from './tower';
import { barnNo, myBarn } from './ranchGate';
import { VILLAGE_ART } from './villageTurn';
import { villaSite } from './villaSite';

/**
 * 언덕 방식 맵의 건물(2026-12-24 건물 틀, hillMaps.ts HillBuilding): 맵 자료의 건물을 시작마을 건물과 같은 그리기(GameScene.showVillageBuilding)와
 * 같은 문 포탈(걸어서 지나가는 문, maps.ts Portal.door)로 바꿔 준다. 맵 id를 아는 코드는 없다.
 */

/**
 * 빌라 건물(시작마을 것과 같은 그림·같은 문 그림 줄, maps.ts VILLA·VILLAGE_DOORS). 옮겼을 때 그 맵의 건물 목록에 낀다(villaSite.ts).
 * 문 칸은 그려진 문 바로 아래인 여섯째 칸이다(2026-12-25, 시작마을에서는 넷째 칸이라 그림의 문보다 두 칸 왼쪽이었다).
 */
const VILLA_AWAY = (x: number, y: number): HillBuilding => ({
  sprite: 'villa/house',
  x,
  y,
  w: 8,
  d: 6,
  name: '빌라',
  door: { to: 'villa1', face: 'y', at: 5, nudge: 2, swing: { w: 17, h: 34, x: 82, y: 163, row: 291 } },
});

/** 이 맵에 서는 건물들: 맵 자료에 적은 것과, 이 맵으로 옮긴 빌라 */
export function hillBuildings(id: MapId | string): HillBuilding[] {
  if (!isHillMap(id)) return [];
  const site = villaSite();
  const own = hillMap(id).buildings ?? [];
  return site?.map === id ? [...own, VILLA_AWAY(site.x, site.y)] : [...own];
}

/** 문이 들어가는 맵. 목장의 축사 문은 내 축사로 간다(ranchGate.ts). */
const doorTo = (to: string) => (barnNo(to) ? (myBarn() ?? to) : to);

/** 문 앞 칸과 거기서 문 칸으로 들어가는 쪽 */
export function doorSpot({ x, y, w, d, door }: HillBuilding) {
  if (!door) return null;
  return door.face === 'y'
    ? { front: { x: x + door.at, y: y + d + (door.gap ?? 0) }, walkIn: { dx: 0, dy: -1 } }
    : { front: { x: x + w + (door.gap ?? 0), y: y + door.at }, walkIn: { dx: -1, dy: 0 } };
}

/** 건물 문 포탈: 문 칸이 x·y, 문 앞 칸이 landing(maps.ts villageDoorPortal과 같은 꼴) */
export function hillDoorPortals(id: HillMapId): Portal[] {
  return hillBuildings(id).flatMap((b): Portal[] => {
    const spot = doorSpot(b);
    // 받은 축사가 없으면 목장의 축사 문은 아직 닫혀 있다.
    if (!spot || !b.door || (barnNo(b.door.to) && !myBarn())) return [];
    return [{ x: spot.front.x + spot.walkIn.dx, y: spot.front.y + spot.walkIn.dy, to: doorTo(b.door.to) as MapId, door: true, landing: spot.front }];
  });
}

/** 건물 하나를 그릴 때 시작마을 고정 자료(VILLAGE_DOORS·VILLAGE_ART·PLAIN_SIGNS) 대신 읽는 것 */
export interface BuildingSpec {
  name?: string;
  door?: VillageDoor;
  /** 방향 그림의 이름표·굴뚝 자리. 없으면 이름표는 그림 위 가운데 */
  art(name: string): { sign?: { x: number; y: number }; chimney?: { x: number; y: number } } | undefined;
}

/** 맵의 건물 목록에서 이 자리·그림의 건물을 찾아 그리기 자료로 바꾼다. 건물(HillBuilding)이 아닌 소품이면 undefined */
export function buildingSpec(id: MapId, at: { sprite: string; x: number; y: number }): BuildingSpec | undefined {
  const b = hillBuildings(id).find((h) => h.sprite === at.sprite && h.x === at.x && h.y === at.y);
  if (!b) return undefined;
  const spot = doorSpot(b);
  const swing = b.door?.swing;
  const door: VillageDoor | undefined =
    spot && b.door
      ? {
          to: doorTo(b.door.to) as TowerId,
          building: { sprite: b.sprite, x: b.x, y: b.y },
          front: spot.front,
          walkIn: spot.walkIn,
          old: spot.front,
          ...(b.door.nudge ? { nudge: b.door.nudge } : {}),
          ...(swing ? { frame: { w: swing.w, h: swing.h }, art: { x: swing.x, y: swing.y }, row: swing.row, sheet: swing.sheet } : {}),
        }
      : undefined;
  return { name: b.name, door, art: (name) => b.art?.[name] ?? VILLAGE_ART[name] };
}

/** 이 맵에서 room으로 들어가는 건물 문의 수(cityRooms.ts checkCityRooms) */
export const doorsInto = (map: string, room: string) => hillBuildings(map).filter((b) => b.door?.to === room).length;

/**
 * 건물 자료가 맞는지 본다(개발 서버에서만 부름): 들어가는 맵이 있는지, 그 맵에 나오는 문이 있는지, 같은 방으로 가는 문이 한 맵에 둘이 아닌지,
 * 이름표가 겹치지 않는지. 틀린 것마다 글 한 줄.
 */
export function checkCityBuildings(maps: readonly HillMapId[], isMap: (id: string) => boolean, exitsTo: (room: string) => string | undefined): string[] {
  const problems: string[] = [];
  for (const id of maps) {
    const names = new Set<string>();
    const rooms = new Set<string>();
    for (const b of hillBuildings(id)) {
      const say = (text: string) => problems.push(`${id}의 건물 (${b.x}, ${b.y}): ${text}`);
      if (b.name) {
        if (names.has(b.name)) say(`이름표 '${b.name}'가 겹칩니다.`);
        names.add(b.name);
      }
      if (!b.door) continue;
      const along = b.door.face === 'y' ? b.w : b.d;
      if (b.door.at < 0 || b.door.at >= along) say('문 칸이 그 면 밖입니다.');
      if (!isMap(b.door.to)) say(`들어가는 맵 ${b.door.to}가 없습니다.`);
      else if (exitsTo(b.door.to) !== id) say(`${b.door.to}의 나가는 문이 이 맵으로 오지 않습니다.`);
      if (rooms.has(b.door.to)) say(`${b.door.to}로 가는 문이 이 맵에 둘입니다.`);
      rooms.add(b.door.to);
    }
  }
  return problems;
}
