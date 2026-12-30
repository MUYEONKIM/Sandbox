import type { Sight } from '../sights';

/**
 * 큰 강변의 볼거리(2026-12-30): 등대의 등실 창 앞에 있는 망원경. 지금은 강변을 내려다본 그림을 넘겨 본다.
 * 나중에 3D 화면(src/view3d)이 들어올 자리다. 그림은 게임 안 강변을 네 방향에서 담은 것이다.
 */
const RIVER = ['s', 'w', 'n', 'e'].map((side) => ({ day: `sights/rg-${side}-day.png`, night: `sights/rg-${side}-night.png` }));

export const RIVER_SIGHTS: Record<string, readonly Sight[]> = {
  river_light: [{ id: 'river-scope', name: '등대 망원경', x: 13, y: 1, pictures: RIVER }],
};
