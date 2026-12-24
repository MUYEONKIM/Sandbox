import type { Sight } from '../sights';

/** 망원경(2026-12-25): 북, 동, 남, 서 네 쪽 풍경. 어느 망원경이든 네 장을 넘겨 볼 수 있고, 처음 뜨는 장이 그 망원경이 보는 쪽이다. */
const VIEWS = ['n', 'e', 's', 'w'].map((side) => ({ day: `sights/tw-${side}-day.png`, night: `sights/tw-${side}-night.png` }));
const scope = (id: string, name: string, x: number, y: number, start: number): Sight => ({ id, name, x, y, pictures: VIEWS, start });

export const TOWER_SIGHTS: Record<string, readonly Sight[]> = {
  citytower: [
    scope('scope-n', '북쪽 망원경', 25, 4, 0),
    scope('scope-e', '동쪽 망원경', 32, 9, 1),
    scope('scope-s', '남쪽 망원경', 31, 17, 2),
    scope('scope-w', '서쪽 망원경', 19, 16, 3),
    scope('scope-rest', '전망대 망원경', 41, 30, 1),
  ],
  tw_deck: [
    scope('deck-n', '북쪽 망원경', 11, 0, 0),
    scope('deck-e', '동쪽 망원경', 21, 11, 1),
    scope('deck-s', '남쪽 망원경', 11, 21, 2),
    scope('deck-w', '서쪽 망원경', 0, 11, 3),
  ],
};
