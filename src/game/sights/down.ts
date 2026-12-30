import type { Sight } from '../sights';

/**
 * 큰 번화가의 볼거리(2026-12-30): 백화점 옥상의 망원경 둘, 시계탑 꼭대기 창. 셋 다 3D 둘러보기(view3d/scenes/roof-scope.ts)로 연다.
 * 3D를 열 수 없는 기기에서는 게임 안 번화가를 네 방향에서 담은 그림을 넘겨 본다.
 */
const TOWN = ['s', 'w', 'n', 'e'].map((side) => ({ day: `sights/dt-${side}-day.png`, night: `sights/dt-${side}-night.png` }));

/** roof-scope 장면의 0, 1, 2번 자리 */
export const DOWN_SCOPES: readonly string[] = ['down-scope-a', 'down-scope-b', 'down-clock-window'];

export const DOWN_SIGHTS: Record<string, readonly Sight[]> = {
  down_roof: [
    { id: 'down-scope-a', name: '망원경', x: 29, y: 16, pictures: TOWN },
    { id: 'down-scope-b', name: '망원경', x: 2, y: 10, pictures: TOWN, start: 1 },
  ],
  down_clock: [{ id: 'down-clock-window', name: '꼭대기 창', x: 6, y: 2, pictures: TOWN }],
};
