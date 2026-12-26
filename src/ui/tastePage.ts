import './stamps.css';
import './stalls.css';
import { snackAt, snackIcon } from '../game/stalls';
import type { Taste } from '../net/stalls';
import { element } from './dom';

/**
 * 도감의 '맛본 음식' 묶음(2026-12-26): 도시 도장(stampPage.ts)과 같은 수첩 한 쪽. 가게마다 한 줄이고,
 * 먹은 것은 그림, 이름, 먹은 횟수, 아직인 것은 이름 없이 흐린 윤곽이다.
 */
export function paintTastePage(list: HTMLElement, tastes: readonly Taste[]) {
  // 이 화면이 그림을 모르는 음식은 그리지 않는다.
  const shown = tastes.filter((taste) => snackAt(taste.id) >= 0);
  if (!shown.length) return;
  const card = element('sb-map sb-city', list);
  element('sb-map-name', card).textContent = '맛본 음식';
  const page = element('stamp-page', card);
  for (const stall of new Set(shown.map((taste) => taste.stall))) {
    const items = shown.filter((taste) => taste.stall === stall);
    const row = element('stamp-zone', page);
    element('stamp-zone-name', row).textContent = items[0].place;
    const slots = element('stamp-slots', row);
    for (const item of items) {
      const got = item.count > 0;
      const slot = element(got ? 'taste-slot got' : 'taste-slot', slots);
      snackIcon(slot, item.id);
      element('stamp-name', slot).textContent = got ? item.name : '';
      element('stamp-date', slot).textContent = got ? `${item.count.toLocaleString()}번` : '';
    }
  }
}
