import type { SpriteName } from '../art/sprites';
import { HANGINGS, ROOM_LOOKS, type RoomDecor, type RoomLook, type RoomLookId, type RoomZone } from '../art/roomLook';
import type { BlockId } from '../blocks';
import type { HillRide } from './hillMaps';
import type { Area, MapId, Portal } from './maps';
import { ROOM_SETS } from './rooms';

/**
 * 자료로 더하는 건물 안 방(2026-12-24 건물 틀). 방 하나가 맵 하나이고, 건물 한 채의 방들을 파일 하나(rooms/<건물>.ts)에 적어 rooms/index.ts에 한 줄 넣는다.
 * 이름·색(MAPS), 바닥과 문(tower.ts FLOORS), 나가는 문 그림 자리(EXIT_DOORS), 화면 회전(TURN_FLOORS), 지붕(INDOOR), 소품과 가구가 모두 여기서 나온다.
 *
 * tower.ts의 FLOORS·ROOM_PROPS·EXIT_DOORS에 방마다 줄을 더하는 쪽과 견주어 새 파일로 뗀 까닭:
 * - 방 하나를 더하려면 그쪽은 다섯 곳(TowerId, FLOORS, EXIT_DOORS, ROOM_PROPS, maps.ts의 MAPS·INDOOR)과 문 그림 자리 셈을 손으로 맞춰야 한다. 여기서는 자료 한 덩이다.
 * - 칸 좌표를 방 안쪽 (0, 0)부터 적는다. 맵 안의 자리(ROOM_AT)와 문 그림 자리는 여기서 셈한다.
 * - 그리는 길은 그대로 건물 안 층의 것(interior.ts, GameScene.showInterior)을 쓴다. 새로 그리는 코드는 겉모습(art/roomLook.ts)뿐이다.
 * 방이 늘어도 처음 접속 때 읽는 것은 이 글자 자료뿐이다. 소품 그림(city/로 시작하는 이름)은 그 방에 들어갈 때 읽는다(roomSprites).
 */

/** 바깥으로 나가는 문 그림(doors/exit-doors의 줄): 나무 두 짝, 흰 유리, 가게 유리, 쇠, 관청, 헛간, 축사의 널문 */
const EXIT_ROWS = { wood: 648, glass: 486, shop: 0, iron: 81, office: 162, barn: 243, plank: 729 } as const;
/** 나가는 문 그림 한 장의 높이(tower.ts EXIT_DOOR_FRAME.h) */
const EXIT_H = 81;

export interface RoomSpot {
  id: string;
  x: number;
  y: number;
  stand: readonly [number, number];
  face: 'SW' | 'SE' | 'NE' | 'NW';
}

export interface RoomDef {
  /** 방 안 기준 물건 자리와 그 앞에서 물건을 바라보는 방향 */
  spots?: readonly RoomSpot[];
  /** 맵 이름(화면 왼쪽 위와 미니맵) */
  name: string;
  /** 바닥 칸 수(x, y). 한 변 4~44칸(28칸을 넘으면 interiorTurn.ts BIG_FLOORS에도 적는다) */
  size: readonly [w: number, d: number];
  look: RoomLookId;
  windowRow?: number;
  /** 미니맵 바닥색. 적지 않으면 겉모습의 첫 바닥 색 */
  color?: number;
  /**
   * 바깥으로 나가는 문: 앞 오른쪽 변(x 끝)의 가운데 칸 y와 나가는 맵. 그 맵에 이 방으로 들어오는 건물 문이 있어야 한다(hillMaps.ts HillBuilding.door).
   * 문 앞 발판 세 칸(y − 1 ~ y + 1)은 비워 둔다.
   */
  out?: { at: number; to: string; art?: keyof typeof EXIT_ROWS; sheet?: SpriteName };
  /** 뒤 오른쪽 벽(y 0 변)에 난 방 문: 문 두 칸의 첫 x와 가는 방. 그 방에도 이 방으로 오는 문이 있어야 한다. */
  doors?: readonly { at: number; to: string; sheet?: SpriteName }[];
  /** 방 문의 여닫는 그림(네 장). 없으면 villa/door-room-frames */
  doorArt?: SpriteName;
  /** 밟으면 넘어가는 칸(계단 끝): 가는 방과 이름표, 그 방에서 넘어와 서는 칸 */
  steps?: readonly { x: number; y: number; to: string; label: string; stand: readonly [number, number] }[];
  /** 계단 무늬를 칠하는 칸 사각형과 오르는 쪽(tower.ts Flight) */
  flights?: readonly { area: readonly [number, number, number, number]; up: 'x-' | 'y-' | 'y+' }[];
  /** 엘리베이터 칸: 같은 group을 적은 방들 가운데 골라 간다. floor는 고르는 창에 뜨는 층 이름, stand는 내려서 서는 칸 */
  lift?: { x: number; y: number; group: string; floor: string; stand: readonly [number, number] };
  /** 에스컬레이터(9 × 2칸, x가 큰 쪽이 아래 끝): 오르는 것과 바닥 아래로 내려가는 것. 밟는 칸은 steps에, 막는 칸은 closed에 적는다(game/storeLife.ts) */
  escalators?: readonly { kind: 'up' | 'down'; x: number; y: number }[];
  /** 뚫린 바닥: 막는 칸은 난간 소품과 closed에 따로 적는다. below 방의 바닥과 소품이 그 칸으로 내려다보인다 */
  well?: { area: readonly [number, number, number, number]; below: string };
  /**
   * 방 안의 타는 곳(2026-12-25): 이 칸 옆에서 F(휴대폰은 누르기)를 하면 map으로 나가 그 맵의 탈것(HillRide.id)을 바로 탄다. name은 칸 위 이름표다.
   * 칸에는 아무것도 놓지 않는다(소품으로 막지 않음).
   */
  boards?: readonly { x: number; y: number; name: string; map: string; ride: string }[];
  /** 이 방 안에서 타는 놀이 기구(2026-12-30 옥상 회전목마): 자리는 방 안쪽 칸. 막는 칸은 closed에 적는다. 부품 그림은 fairRides.ts가 놓는다 */
  rides?: readonly HillRide[];
  /** 여러 칸 소품(건물처럼 놓고 칸을 막음): 그림, 위쪽 귀퉁이 칸, 칸 수 */
  props?: readonly (readonly [sprite: SpriteName, x: number, y: number, w: number, d: number])[];
  /** 소품으로 놓지 않고 코드가 세우는 그림(2026-12-30 성의 인형과 갑옷, fairFun.ts): 들어가기 전에 함께 읽는다 */
  art?: readonly SpriteName[];
  /** 방 꾸미기 블록 그림으로 놓는 가구(치울 수 없음, 납작한 깔개는 밟고 지나감) */
  furniture?: readonly (readonly [id: string, x: number, y: number])[];
  /** 구역마다 다른 바닥(2026-12-25): 칸 사각형과 바닥 이름(art/roomLook.ts ROOM_FLOORS). 뒤에 적은 것이 위에 깔린다. */
  zones?: readonly RoomZone[];
  /** 벽에 칠하는 장식(2026-12-25): 기둥, 창, 액자, 시계, 벽등 들(art/roomLook.ts RoomDecor). 그 벽이 앞 변이 되는 방향에서는 함께 사라진다. */
  walls?: readonly RoomDecor[];
  /** 그림 없이 막는 칸 사각형(탈것이 서는 낮은 바닥처럼 바닥 무늬만 있고 들어가면 안 되는 곳) */
  closed?: readonly (readonly [x0: number, y0: number, x1: number, y1: number])[];
}

/** 방 바닥의 뒤 모서리 칸(맵 안). 단독주택 방(homes.ts HOME_ROOM)과 같은 자리다. */
export const ROOM_AT = 15;

export const CITY_ROOMS: Readonly<Record<string, RoomDef>> = ROOM_SETS;
export type CityRoomId = keyof typeof ROOM_SETS;
export const CITY_ROOM_IDS = Object.keys(CITY_ROOMS) as CityRoomId[];

export function isCityRoom(id: unknown): id is CityRoomId {
  return typeof id === 'string' && Object.hasOwn(CITY_ROOMS, id);
}

const at = (x: number, y: number) => ({ x: ROOM_AT + x, y: ROOM_AT + y });

export function roomArea({ size: [w, d] }: RoomDef): Area {
  return [ROOM_AT, ROOM_AT, ROOM_AT + w - 1, ROOM_AT + d - 1];
}

/** 방의 겉모습: 겉모습 자료에 그 방의 구역 바닥과 벽 장식을 얹는다. */
export function roomLook(id: CityRoomId): RoomLook {
  const { look, zones, walls, closed, windowRow, well } = CITY_ROOMS[id];
  const style: RoomLook = ROOM_LOOKS[look];
  if (closed && style.formation) return { ...style, zones, decor: walls, margins: closed };
  return zones || walls ? { ...ROOM_LOOKS[look], zones, decor: walls, windowRow, well } : ROOM_LOOKS[look];
}

// 소품 앞에서 일을 보거나 걸어 다니는 칸은 열어 두되, 플레이어 블록은 놓을 수 없다.
export function roomReserved(id: unknown): { x: number; y: number }[] {
  if (!isCityRoom(id)) return [];
  return (CITY_ROOMS[id].spots ?? []).flatMap(({ id, x, y, stand }) => {
    const cells = [at(...stand)];
    const width = id === 'works' ? 4 : 1;
    for (let j = 0; j < width; j++) for (let i = 0; i < width; i++) cells.push(at(x + i, y + j));
    return cells;
  });
}

/** 그림 없이 막는 칸들(맵 안 좌표) */
export function roomClosed(id: unknown): { x: number; y: number }[] {
  if (!isCityRoom(id)) return [];
  return (CITY_ROOMS[id].closed ?? []).flatMap(([x0, y0, x1, y1]) => {
    const cells = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push(at(x, y));
    return cells;
  });
}

/** 밖이 보이는 방들(통유리 벽이거나 벽 장식에 창·아치가 있음): 밤낮이 바뀌면 방 그림을 다시 굽는다. */
export const VIEW_ROOMS: readonly CityRoomId[] = CITY_ROOM_IDS.filter(
  (id) => 'view' in ROOM_LOOKS[CITY_ROOMS[id].look] || ['parkTower', 'palace', 'ballroom'].includes(CITY_ROOMS[id].look) || 'roof' in ROOM_LOOKS[CITY_ROOMS[id].look] || CITY_ROOMS[id].walls?.some(([, kind]) => kind === 'window' || kind === 'view' || kind === 'arch' || kind === 'sash' || kind === 'shoji' || kind === 'pane' || kind === 'dial' || kind === 'tallwin'),
);

/** 엘리베이터 포탈이 여는 창 이름(maps.ts Portal.to) */
export const LIFT = 'lift';

/**
 * 방의 포탈. 차례가 뜻이 있다: 첫 포탈 앞이 쓰러진 뒤 일어나는 칸이고(tower.ts FloorPlan.portals), 나가는 문은 가운데 칸이 먼저다.
 * 나가는 문 → 방 문 → 계단 → 엘리베이터 차례다.
 */
export function roomPortals(id: CityRoomId): Portal[] {
  const room = CITY_ROOMS[id];
  const [, , x1] = roomArea(room);
  const portals: Portal[] = [];
  if (room.out) {
    const { at: mid, to } = room.out;
    for (const k of [mid, mid - 1, mid + 1]) portals.push({ x: x1 + 1, y: ROOM_AT + k, to: to as MapId, door: true, front: true, landing: { x: x1, y: ROOM_AT + k } });
  }
  for (const door of room.doors ?? []) {
    for (const x of [door.at, door.at + 1]) portals.push({ x: ROOM_AT + x, y: ROOM_AT - 1, to: door.to as MapId, door: true, landing: at(x, 0) });
  }
  for (const step of room.steps ?? []) portals.push({ ...at(step.x, step.y), to: step.to as MapId, label: step.label, landing: at(...stepStand(step.to, id)) });
  if (room.lift) portals.push({ ...at(room.lift.x, room.lift.y), to: LIFT, landing: at(...room.lift.stand) });
  return portals;
}

/** to 방에서 from 방으로 넘어왔을 때 서는 칸: to 방의 계단이 적은 stand가 아니라, 넘어온 계단(from 방의 것)이 적은 stand다. */
function stepStand(to: string, from: string): readonly [number, number] {
  const back = CITY_ROOMS[to]?.steps?.find((s) => s.to === from);
  const own = CITY_ROOMS[from].steps!.find((s) => s.to === to)!;
  // 이 포탈의 landing은 "이 방으로 돌아왔을 때 서는 칸"이다. 건너편 계단이 그 칸을 적는다. 건너편에 계단이 없으면 계단 칸 옆에 선다.
  return back ? back.stand : [own.x, own.y + 1];
}

/**
 * 나가는 문 그림 자리(tower.ts EXIT_DOORS와 같은 값): 그림 왼쪽 위 = 바닥 뒤 모서리 + (u, v).
 * 문 세 칸이 걸친 앞 오른쪽 변의 왼쪽 끝이 그림 왼쪽 아래다. 상점(14칸, 가운데 22)이면 (80, 103), 단독주택(10칸, 가운데 20)이면 (48, 55)로 예전 값과 같다.
 */
export function roomExitArt(id: CityRoomId): { u: number; v: number; row: number } | undefined {
  const room = CITY_ROOMS[id];
  if (!room.out) return undefined;
  const w = room.size[0];
  const far = room.out.at + 2;
  return { u: (w - far) * 16, v: (w + far) * 8 - EXIT_H, row: EXIT_ROWS[room.out.art ?? 'wood'] };
}

/** 뒤 오른쪽 벽의 방 문들: 문 그림 자리(GameScene.placeBackDoor의 x·u·top)와 그 문의 포탈이 가는 방 */
export function roomBackDoors(id: CityRoomId) {
  return (CITY_ROOMS[id].doors ?? []).map((door) => ({ to: door.to, sheet: door.sheet, x: [ROOM_AT + door.at, ROOM_AT + door.at + 1] as const, u: door.at * 16 + 1, top: 50 }));
}

export function roomProps(id: unknown): { sprite: SpriteName; x: number; y: number; w: number; d: number }[] {
  if (!isCityRoom(id)) return [];
  return (CITY_ROOMS[id].props ?? []).map(([sprite, x, y, w, d]) => ({ sprite, ...at(x, y), w, d }));
}

export function roomBoards(id: unknown): { x: number; y: number; name: string; map: string; ride: string }[] {
  if (!isCityRoom(id)) return [];
  return (CITY_ROOMS[id].boards ?? []).map((b) => ({ ...b, ...at(b.x, b.y) }));
}

/** 방 안의 놀이 기구(맵 안 좌표) */
export function roomRides(id: unknown): HillRide[] {
  if (!isCityRoom(id)) return [];
  const move = ([x, y]: readonly [number, number]) => [ROOM_AT + x, ROOM_AT + y] as const;
  return (CITY_ROOMS[id].rides ?? []).map((r) => ({ ...r, ...at(r.x, r.y), stand: move(r.stand), path: r.path.map(([x, y, up]) => [ROOM_AT + x, ROOM_AT + y, up] as const), to: { ...r.to, at: move(r.to.at) } }));
}

export function roomFurniture(id: unknown): { id: BlockId; x: number; y: number }[] {
  if (!isCityRoom(id)) return [];
  return (CITY_ROOMS[id].furniture ?? []).map(([block, x, y]) => ({ id: block as BlockId, ...at(x, y) }));
}

export function roomFlights(id: CityRoomId): { area: Area; up: 'x-' | 'y-' | 'y+' }[] {
  return (CITY_ROOMS[id].flights ?? []).map(({ area: [x0, y0, x1, y1], up }) => ({ area: [ROOM_AT + x0, ROOM_AT + y0, ROOM_AT + x1, ROOM_AT + y1], up }));
}

/** 뚫린 바닥으로 내려다보이는 아래층(그 아래층까지)의 소품: 층이 하나 내려갈 때마다 floor가 1씩 커진다 */
export function wellProps(id: unknown, floor = 1): { sprite: SpriteName; x: number; y: number; w: number; d: number; floor: number }[] {
  const well = isCityRoom(id) ? CITY_ROOMS[id].well : undefined;
  if (!well) return [];
  const [x0, y0, x1, y1] = well.area;
  const seen = (CITY_ROOMS[well.below].props ?? []).filter(([, x, y, w, d]) => x + w > x0 - 5 && x <= x1 + 5 && y + d > y0 - 5 && y <= y1 + 5);
  return [...seen.map(([sprite, x, y, w, d]) => ({ sprite, x, y, w, d, floor })), ...wellProps(well.below, floor + 1)];
}

/** 처음에 읽지 않아(sprites.ts skipped의 city/, kroom/, shoproom/) 이 방에 들어가기 전에 읽어야 하는 그림 */
export function roomSprites(id: unknown): SpriteName[] {
  const names = new Set(roomProps(id).map((p) => p.sprite));
  if (isCityRoom(id)) {
    const room = CITY_ROOMS[id];
    if (room.walls?.some(([, kind]) => kind === 'schoolFrame')) names.add('city/sg-gallery');
    if (room.walls?.some(([, kind]) => kind === 'dragon')) names.add('city/lm-dragon');
    for (const [, kind, , n = 0] of room.walls ?? []) if (kind === 'art') names.add(HANGINGS[n][0]);
    for (const name of room.art ?? []) names.add(name);
    if (room.windowRow !== undefined) names.add('city/lm-views');
    if (room.look === 'cabin') names.add('city/lm-hull');
    if (room.look === 'parkTower') names.add('city/bf-view');
    if (room.look === 'balcony') names.add('city/lm-islands');
    if (id === 'down_clock') names.add('city/dt-r-gears');
    if (id === 'down_depart') names.add('city/st-r-chandelier');
    if (id === 'river_mill') names.add('city/rg-r-millgears');
    if (room.rides) names.add('city/fr-blank');
    for (const { sprite } of wellProps(id)) names.add(sprite);
    for (const { kind } of room.escalators ?? []) names.add(kind === 'up' ? 'city/st-r-esc-up' : 'city/st-r-esc-dn');
    if (room.zones?.some(([, , , , floor]) => floor === 'track')) names.add('city/st-r-train');
    for (const door of room.doors ?? []) if (door.sheet) names.add(door.sheet);
    if (room.out?.sheet) names.add(room.out.sheet);
    if (room.walls?.some(([, kind]) => kind === 'breach')) names.add('city/lm-breach');
  }
  if (names.has('land/st-orrery-base')) names.add('land/st-orrery-rings');
  return [...names].filter((name) => /^(city|kroom|shoproom|orchard|ranch|land|ruin)\//.test(name));
}

/** 이 방 엘리베이터가 서는 방들(자료에 적은 차례)과 그 방에서 내려 서는 칸. 엘리베이터가 없는 방이면 빈 배열 */
export function liftStops(id: unknown): { map: CityRoomId; floor: string; stand: { x: number; y: number } }[] {
  const group = isCityRoom(id) ? CITY_ROOMS[id].lift?.group : undefined;
  if (!group) return [];
  return CITY_ROOM_IDS.flatMap((map) => {
    const lift = CITY_ROOMS[map].lift;
    return lift?.group === group ? [{ map, floor: lift.floor, stand: at(...lift.stand) }] : [];
  });
}

/**
 * 자료가 맞물리는지 본다(개발 서버에서만 부름): 가는 맵이 있는지, 문마다 짝이 있는지, 문 앞과 서는 칸이 바닥 안이고 소품에 막히지 않는지.
 * 틀린 것마다 글 한 줄. 비어 있으면 통과다.
 */
export function checkCityRooms(isMap: (id: string) => boolean, doorsInto: (map: string, room: string) => number): string[] {
  const problems: string[] = [];
  for (const id of CITY_ROOM_IDS) {
    const room = CITY_ROOMS[id];
    const [w, d] = room.size;
    const say = (text: string) => problems.push(`방 ${id}: ${text}`);
    if ((id as string).length > 32) say('맵 이름은 32자까지입니다(서버 profiles.map).');
    if (w < 4 || d < 4 || w > 44 || d > 44) say('한 변은 4~44칸입니다.');
    const blocked = new Set<string>();
    for (const [, x, y, pw, pd] of room.props ?? []) for (let j = y; j < y + pd; j++) for (let i = x; i < x + pw; i++) blocked.add(`${i},${j}`);
    for (const [x0, y0, x1, y1] of room.closed ?? []) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) blocked.add(`${i},${j}`);
    const open = (x: number, y: number, what: string) => {
      if (x < 0 || y < 0 || x >= w || y >= d) say(`${what} (${x}, ${y})가 바닥 밖입니다.`);
      else if (blocked.has(`${x},${y}`)) say(`${what} (${x}, ${y})가 소품에 막힙니다.`);
    };
    const ids = new Set<string>();
    for (const { id, x, y, stand: [sx, sy], face } of room.spots ?? []) {
      if (ids.has(id)) say(`같은 자리가 두 번 있습니다(${id}).`);
      ids.add(id);
      open(sx, sy, id);
      const [dx, dy] = { NE: [0, -1], SW: [0, 1], NW: [-1, 0], SE: [1, 0] }[face];
      if (x !== sx + dx || y !== sy + dy) say(`${id} 앞에서 물건을 바라보지 않습니다.`);
      if (id === 'works') {
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) open(x + i, y + j, id);
      } else if (id.startsWith('npc-') || id.startsWith('find-')) open(x, y, id);
    }
    if (room.out) {
      if (!isMap(room.out.to)) say(`나가는 맵 ${room.out.to}가 없습니다.`);
      else if (!doorsInto(room.out.to, id)) say(`${room.out.to}에 이 방으로 들어오는 건물 문이 없습니다.`);
      for (const k of [-1, 0, 1]) open(w - 1, room.out.at + k, '나가는 문 앞');
    }
    for (const door of room.doors ?? []) {
      if (!isCityRoom(door.to)) say(`방 문이 가는 ${door.to}가 없습니다.`);
      else if (!CITY_ROOMS[door.to].doors?.some((b) => b.to === id)) say(`${door.to}에 이 방으로 돌아오는 문이 없습니다.`);
      for (const x of [door.at, door.at + 1]) open(x, 0, '방 문 앞');
    }
    for (const step of room.steps ?? []) {
      if (!isCityRoom(step.to)) say(`계단이 가는 ${step.to}가 없습니다.`);
      open(step.x, step.y, '계단 칸');
      if (isCityRoom(step.to)) {
        const there = CITY_ROOMS[step.to];
        const [sx, sy] = step.stand;
        if (sx < 0 || sy < 0 || sx >= there.size[0] || sy >= there.size[1]) say(`계단으로 넘어가 서는 칸 (${sx}, ${sy})가 ${step.to} 바닥 밖입니다.`);
      }
    }
    for (const board of room.boards ?? []) {
      open(board.x, board.y, '타는 곳');
      if (!isMap(board.map)) say(`타는 곳이 가는 맵 ${board.map}가 없습니다.`);
    }
    if (room.lift) {
      open(room.lift.x, room.lift.y, '엘리베이터 칸');
      open(...room.lift.stand, '엘리베이터 앞');
      if (liftStops(id).length < 2) say('같은 엘리베이터(group)를 적은 방이 하나뿐입니다.');
    }
  }
  return problems;
}
