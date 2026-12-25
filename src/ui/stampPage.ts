import './stamps.css';
import { hillMap, isHillMap } from '../game/hillMaps';
import type { CityStamp } from '../net/stamps';
import { element } from './dom';
import { loadStampArt, stampArt } from './stampArt';

/**
 * 도감의 '도시' 묶음(2026-12-25): 여행 수첩 한 쪽. 구역마다 한 줄이고, 찍은 것은 도장 그림과 처음 찍은 날,
 * 아직인 것은 옅은 빈 자리와 이름이다. 찍는 방법, 보상, 비율 글은 넣지 않는다.
 * 구역과 차례는 서버 목록에서 나온다. 이 화면이 모르는 맵의 도장은 그리지 않는다.
 */
/** 도장마다 조금씩 다르게 기운다(도장 이름으로 정해져 다시 그려도 같다). */
function tilt(id: string) {
  let sum = 0;
  for (const ch of id) sum = (sum * 31 + ch.charCodeAt(0)) % 997;
  return (sum % 13) - 6;
}

export function paintStampPage(list: HTMLElement, stamps: readonly CityStamp[]) {
  const shown = stamps.filter((stamp) => isHillMap(stamp.zone));
  if (!shown.length) return;
  void loadStampArt();
  const card = element('sb-map sb-city', list);
  element('sb-map-name', card).textContent = '도시';
  const page = element('stamp-page', card);
  const zones = [...new Set(shown.map((stamp) => stamp.zone))];
  for (const zone of zones) {
    const row = element('stamp-zone', page);
    element('stamp-zone-name', row).textContent = isHillMap(zone) ? hillMap(zone).info.name : '';
    const slots = element('stamp-slots', row);
    for (const stamp of shown) {
      if (stamp.zone !== zone) continue;
      const slot = element(stamp.got ? 'stamp-slot got' : 'stamp-slot', slots);
      const spot = element('stamp-spot', slot);
      if (stamp.got) {
        const art = stampArt(stamp.art);
        art.style.transform = `rotate(${tilt(stamp.id)}deg)`;
        spot.append(art);
      }
      element('stamp-name', slot).textContent = stamp.name;
      if (stamp.got) element('stamp-date', slot).textContent = stamp.at;
    }
  }
}
