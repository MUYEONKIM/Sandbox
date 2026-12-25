import type { Sight } from '../sights';

/**
 * 미술관의 그림 여덟 장(2026-12-25): 이미 있는 대화 배경 그림을 액자에 건 것. 그림 앞 칸 옆에서 열면 그 그림부터 보이고 좌우로 여덟 장을 넘긴다.
 * 칸은 방 안쪽 (0, 0)부터 센다(뒤 오른쪽 벽의 다섯은 y 0 줄, 왼쪽 벽의 셋은 x 0 줄). 벽의 액자 자리(rooms/arts.ts walls)와 같은 차례다.
 */
const WORKS = [
  ['밤의 호수', 'lake-night', 1, 0],
  ['곶의 아침', 'cape-morning', 5, 0],
  ['언덕', 'hill', 9, 0],
  ['버섯 숲', 'mushwood', 13, 0],
  ['하늘 섬', 'skyisle', 17, 0],
  ['빙하', 'glacier', 0, 3],
  ['온천', 'hotspring', 0, 7],
  ['모닥불', 'campfire', 0, 11],
] as const;
const PICTURES = WORKS.map(([, file]) => ({ day: `sprites/talk-bg/${file}.webp` }));
const TITLES = WORKS.map(([name]) => name);

export const ARTS_SIGHTS: Record<string, readonly Sight[]> = {
  arts_gallery: WORKS.map(([name, , x, y], i) => ({ id: `arts-gallery-${i + 1}`, name, x, y, pictures: PICTURES, start: i, titles: TITLES })),
};
