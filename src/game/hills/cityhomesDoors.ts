import type { HillBuilding, HillMap } from '../hillMaps';

/**
 * 집이 있는 동네 시안(cityhomes)의 집과 가게에 다는 문(2026-12-25, 시험용). 시안(cityhomes.ts)은 도구가 만드는 파일이라 고치지 않고, 등록할 때(hillMaps.ts) 이 줄들을 얹는다.
 * 시안에서 소품(props)인 집을 같은 그림·같은 자리의 건물(buildings)로 옮기고 문을 단다. 배치와 그림은 그대로다.
 * 겉모습이 정해지면 이 표의 자리와 문 칸만 새 건물 줄에 옮겨 적는다. 방 자료(rooms/cityhomes.ts)는 그대로 쓴다.
 * 줄: 건물의 위쪽 귀퉁이 칸(x, y), 문이 난 면과 그 면을 따라 센 칸, 들어가는 방.
 */
export const CITYHOME_DOORS: readonly { x: number; y: number; face: 'x' | 'y'; at: number; to: string; name?: string }[] = [
  { x: 2, y: 20, face: 'y', at: 0, to: 'ch_h01' },
  { x: 6, y: 20, face: 'y', at: 0, to: 'ch_h02' },
  { x: 13, y: 20, face: 'y', at: 1, to: 'ch_h03' },
  { x: 17, y: 20, face: 'y', at: 0, to: 'ch_h04' },
  { x: 21, y: 20, face: 'y', at: 0, to: 'ch_h05' },
  { x: 44, y: 20, face: 'y', at: 0, to: 'ch_h06' },
  { x: 3, y: 11, face: 'y', at: 1, to: 'ch_h07' },
  { x: 13, y: 11, face: 'y', at: 0, to: 'ch_h08' },
  { x: 17, y: 11, face: 'y', at: 0, to: 'ch_h09' },
  { x: 33, y: 11, face: 'y', at: 0, to: 'ch_h10' },
  { x: 34, y: 5, face: 'y', at: 1, to: 'ch_h11' },
  { x: 41, y: 5, face: 'y', at: 1, to: 'ch_h12' },
  { x: 32, y: 22, face: 'y', at: 1, to: 'ch_shop', name: '동네 가게' },
];

/** 맵 자료에 문을 얹는다: 표에 있는 자리의 소품을 건물로 옮긴다. 표의 자리에 소품이 없으면 그 줄은 건너뛴다. */
export function withDoors(map: HillMap, doors: typeof CITYHOME_DOORS): HillMap {
  const at = (x: number, y: number) => doors.find((door) => door.x === x && door.y === y);
  const moved: HillBuilding[] = (map.props ?? []).flatMap((prop) => {
    const door = at(prop.x, prop.y);
    return door ? [{ ...prop, name: door.name, door: { to: door.to, face: door.face, at: door.at } }] : [];
  });
  return { ...map, props: (map.props ?? []).filter((prop) => !at(prop.x, prop.y)), buildings: [...(map.buildings ?? []), ...moved] };
}
