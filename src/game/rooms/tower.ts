import type { RoomDef } from '../cityRooms';

/** 전망 탑과 승강장 둘의 안(2026-12-25). */
export const TOWER_ROOMS = {
  tw_lobby: { name: '타워 로비', size: [20, 16], look: 'hall', out: { at: 8, to: 'citytower', art: 'glass' }, lift: { x: 9, y: 0, group: 'tower', floor: '1층 로비', stand: [9, 1] } },
  tw_deck: { name: '전망층', size: [22, 22], look: 'hall', lift: { x: 10, y: 10, group: 'tower', floor: '전망층', stand: [10, 11] } },
  tw_low: { name: '아래 승강장', size: [14, 10], look: 'hall', out: { at: 5, to: 'citytower', art: 'glass' } },
  tw_up: { name: '위 승강장', size: [14, 10], look: 'hall', out: { at: 5, to: 'citytower', art: 'glass' } },
} satisfies Record<string, RoomDef>;
