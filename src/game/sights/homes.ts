import type { Sight } from '../sights';

/** 집이 있는 동네의 전망 쉼터 망원경(2026-12-25): 언덕 아래 동네, 동쪽 작은 마을, 북쪽 공원과 탑 세 장. 낮 그림과 밤 그림이 따로 있다. */
const VIEWS = ['a', 'b', 'c'].map((view) => ({ day: `sights/ch-${view}-day.png`, night: `sights/ch-${view}-night.png` }));

export const HOMES_SIGHTS: Record<string, readonly Sight[]> = {
  cityhomes: [{ id: 'homes-lookout', name: '쉼터 망원경', x: 5, y: 10, pictures: VIEWS, start: 0 }],
};
