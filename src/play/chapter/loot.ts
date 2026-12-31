import type { ChapterBoxed } from '../../net/chapter';
import type { RunGear } from '../../net/run';
import { sound } from '../../sound/engine';
import { gearPic } from '../trip/bag';
import { ink } from '../trip/ink';
import { envelope } from '../trip/letters';
import { paint, stamp } from '../trip/motion';
import { shard } from '../trek/parts';
import { push, short } from './parts';
import type { Saga } from './client';
import type { Stage } from './stage';

/** 받은 것 한 줄: 조각은 사람마다, 장비는 그림과 이름으로 */
export const lootHtml = (saga: Saga, shards: Record<string, { was: number; got: number }>, gear: readonly RunGear[], invites = 0) => `${Object.entries(shards).filter(([, s]) => s.got > 0).map(([id, s]) => `<span class="ch-got">${shard}<b>+${s.got}</b><small>${short(saga.name(id))}</small></span>`).join('')}${gear.map((g) => `<span class="ch-got gear">${gearPic(g, 96)}<small>${g.name}</small></span>`).join('')}${invites ? `<span class="ch-got">${envelope()}<b>+${invites}</b><small>초대장</small></span>` : ''}`;

/** 별 상자를 연 뒤: 받은 것이 먹 위에 찍힌다. [받기]를 누르면 닫힌다 */
export function boxed({ saga, signal }: Stage, page: HTMLElement, got: ChapterBoxed) {
  const el = document.createElement('div');
  el.className = 'ch-open';
  el.innerHTML = `<div>${ink('claw', 1)}${ink('claw', 1, '', 'turn')}<span class="ch-loot">${lootHtml(saga, got.shards, got.gear ? [got.gear] : [], got.invites)}</span>${push('red', '받기', 5)}</div>`;
  page.append(el);
  sound.play('trip_star_3');
  paint(el.firstElementChild!, 260);
  el.querySelectorAll('.ch-got').forEach((x, i) => stamp(x, 220, 180 + i * 110));
  return new Promise<void>((done) => {
    const shut = () => {
      el.remove();
      done();
    };
    el.querySelector('button')!.onclick = () => {
      sound.play('ui_click');
      shut();
    };
    signal.addEventListener('abort', shut, { once: true });
  });
}
