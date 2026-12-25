import type { RoomDef } from '../cityRooms';

/**
 * 번화가의 새 건물 넷에 들어가는 임시 방(2026-12-25). 바깥 맵의 문을 드나들어 보려고 둔 빈 방이다.
 * 방을 만드는 작업(rooms-down)이 같은 이름의 방을 제 파일에 만들면 이 파일과 rooms/index.ts의 두 줄을 지운다.
 * 나가는 맵: 모퉁이 카페 → 사거리(citydown), 옷 가게·사진관·오락실 → 가게 거리(downshops).
 */
export const DOWN_TEMP_ROOMS = {
  down_cafe: { name: '모퉁이 카페', size: [14, 12], look: 'home', out: { at: 6, to: 'citydown' } },
  down_wear: { name: '옷 가게', size: [14, 12], look: 'home', out: { at: 6, to: 'downshops' } },
  down_photo: { name: '사진관', size: [12, 10], look: 'home', out: { at: 5, to: 'downshops' } },
  down_arcade: { name: '오락실', size: [14, 12], look: 'home', out: { at: 6, to: 'downshops' } },
} satisfies Record<string, RoomDef>;
