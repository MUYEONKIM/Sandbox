import { ROOM_LOOKS, type RoomLook } from '../art/roomLook';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import { DOWN_ROOMS, DOWN_SEATS, OLD_ROOM_DRESS, type RoomDress } from './rooms/down';

/**
 * 예전부터 있던 건물 안(tower.ts FLOORS의 방)에 얹는 꾸밈(2026-12-25 다시 꾸미기). 맵 이름과 제 바닥·벽 그림(interior.ts의 style)은 그대로 두고,
 * 자료로 더한 방(cityRooms.ts RoomDef)과 같은 꼴의 구역 바닥·벽 장식·소품·가구를 그 위에 얹는다. 칸은 방 뒤 모서리(RoomDress.at)에서 잰다.
 * 자료는 rooms/down.ts에 있다.
 */
const dressOf = (id: unknown): RoomDress | undefined => (typeof id === 'string' && Object.hasOwn(OLD_ROOM_DRESS, id) ? OLD_ROOM_DRESS[id as keyof typeof OLD_ROOM_DRESS] : undefined);

/** 여러 칸 소품(맵 안 좌표) */
export function dressProps(id: unknown): { sprite: SpriteName; x: number; y: number; w: number; d: number }[] {
  const dress = dressOf(id);
  if (!dress) return [];
  const [ax, ay] = dress.at;
  return (dress.props ?? []).map(([sprite, x, y, w, d]) => ({ sprite, x: ax + x, y: ay + y, w, d }));
}

/** 방 꾸미기 블록 그림으로 놓는 가구(맵 안 좌표) */
export function dressFurniture(id: unknown): { id: BlockId; x: number; y: number }[] {
  const dress = dressOf(id);
  if (!dress) return [];
  const [ax, ay] = dress.at;
  return (dress.furniture ?? []).map(([block, x, y]) => ({ id: block as BlockId, x: ax + x, y: ay + y }));
}

/** 처음에 읽지 않아(sprites.ts skipped의 city/) 이 방에 들어가기 전에 읽어야 하는 그림 */
export function dressSprites(id: unknown): SpriteName[] {
  return [...new Set(dressProps(id).map((p) => p.sprite))].filter((name) => name.startsWith('city/'));
}

/** 구역 바닥과 벽 장식을 칠할 때 쓰는 겉모습(장식의 색은 겉모습에서 온다). 얹는 꾸밈이 없는 방이면 undefined */
export function dressLook(id: unknown): RoomLook | undefined {
  const dress = dressOf(id);
  return dress && { ...ROOM_LOOKS[dress.look], zones: dress.zones, decor: dress.walls };
}

/** 창이 있어 밤낮이 바뀌면 방 그림을 다시 구워야 하는 방들 */
export const DRESS_VIEW_ROOMS: readonly string[] = Object.keys(OLD_ROOM_DRESS).filter((id) =>
  OLD_ROOM_DRESS[id as keyof typeof OLD_ROOM_DRESS].walls?.some(([, kind]) => kind === 'window' || kind === 'sash' || kind === 'shoji'),
);

/** 방 그림(바닥과 벽)을 들어가기 전, 화면이 어두워지는 동안 나눠 굽는 방: 얹어 꾸민 옛 방과 같은 파일의 새 방 */
export const bakesAhead = (id: unknown): boolean => typeof id === 'string' && (Object.hasOwn(OLD_ROOM_DRESS, id) || Object.hasOwn(DOWN_ROOMS, id));

/** 그 방의 소품 앉는 자리(campfire.ts PROP_SEATS가 쓴다) */
export function dressSeats(id: keyof typeof DOWN_SEATS) {
  return (DOWN_SEATS[id] ?? []).map(([x, y, face, z, fx, fy]) => ({ x, y, cx: x + 0.5, cy: y + 0.5, dx: 0, dy: 0, z, face, turns: true, from: { x: fx, y: fy } }));
}
