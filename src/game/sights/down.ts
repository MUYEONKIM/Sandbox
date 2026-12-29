import type { Sight } from '../sights';

/**
 * 큰 번화가의 볼거리(2026-12-30): 백화점 옥상의 망원경 둘, 시계탑 꼭대기 창. 지금은 시내를 내려다본 그림을 넘겨 본다.
 * 셋 다 나중에 3D 화면(src/view3d)이 들어올 자리다. 그림은 게임 안 번화가를 네 방향에서 담은 것이다.
 */
const TOWN = ['s', 'w', 'n', 'e'].map((side) => ({ day: `sights/dt-${side}-day.png`, night: `sights/dt-${side}-night.png` }));

export const DOWN_SIGHTS: Record<string, readonly Sight[]> = {
  down_roof: [
    { id: 'down-scope-a', name: '망원경', x: 19, y: 2, pictures: TOWN },
    { id: 'down-scope-b', name: '망원경', x: 2, y: 12, pictures: TOWN, start: 1 },
  ],
  down_clock: [{ id: 'down-clock-window', name: '꼭대기 창', x: 6, y: 2, pictures: TOWN }],
};
