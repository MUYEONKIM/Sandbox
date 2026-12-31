import type { ChapterBoxed } from '../../net/chapter';
import type { RunGear } from '../../net/run';
import { sound } from '../../sound/engine';
import { foodIconUrl } from '../../game/cooking';
import { gearPic } from '../trip/bag';
import { ink } from '../trip/ink';
import { sealOf } from '../trip/kit';
import { envelope } from '../trip/letters';
import { paint, stamp } from '../trip/motion';
import { shard } from '../trek/parts';
import { num, push, short } from './parts';
import type { Saga } from './client';
import type { Stage } from './stage';

/** 장비가 하는 일 한 줄: 무기는 공격력, 옷은 체력, 악세서리는 그 효과. 느는 수는 끼울 사람이 정해져야 안다(wear.ts) */
export const strength = (g: RunGear, more?: number) => (g.slot === 'accessory' ? (g.description[0] ?? '') : `${g.slot === 'weapon' ? '공격력' : '체력'}${more === undefined ? '' : ` +${num(more)}`}`);
type Foods = readonly { id: string; name: string; count: number }[];
/** 받은 것 한 줄: 조각은 사람마다, 장비와 요리는 그림과 이름으로. 장비는 누르면 하는 일이 보인다(tellGear) */
export const lootHtml = (saga: Saga, shards: Record<string, { was: number; got: number }>, gear: readonly RunGear[], invites = 0, foods: Foods = []) => `${Object.entries(shards).filter(([, s]) => s.got > 0).map(([id, s]) => `<span class="ch-got">${shard}<em>조각</em><b>+${s.got}</b><small>${short(saga.name(id))}</small></span>`).join('')}${gear.map((g) => `<button type="button" class="ch-got gear" data-grade="${g.grade}" data-note="${g.name} · ${strength(g)}">${gearPic(g, 96)}<small>${g.name}</small></button>`).join('')}${foods.map((f) => `<span class="ch-got food"><img src="${foodIconUrl(f.id)}" alt="" draggable="false"><b>+${f.count}</b><small>${f.name}</small></span>`).join('')}${invites ? `<span class="ch-got">${envelope()}<b>+${invites}</b><small>초대장</small></span>` : ''}`;

/** 받은 장비를 누르면 그 줄 아래에 이름과 힘이 보인다. 다시 누르면 접는다 */
export function tellGear(root: ParentNode) {
  for (const b of root.querySelectorAll<HTMLElement>('.ch-got.gear'))
    b.onclick = () => {
      sound.play('ui_click');
      const line = b.closest('.ch-loot')!;
      const old = line.querySelector('.ch-note');
      old?.remove();
      if (old?.textContent === b.dataset.note) return;
      const note = document.createElement('p');
      note.className = 'ch-note';
      note.textContent = b.dataset.note!;
      note.insertAdjacentHTML('afterbegin', sealOf(b.dataset.grade!, 'small'));
      line.append(note);
      paint(note, 180);
    };
}

/** 별 상자를 연 뒤: 받은 것이 먹 위에 찍힌다. [받기]를 누르면 닫힌다 */
export function boxed({ saga, signal }: Stage, page: HTMLElement, got: ChapterBoxed) {
  const el = document.createElement('div');
  el.className = 'ch-open';
  el.innerHTML = `<div>${ink('claw', 1)}${ink('claw', 1, '', 'turn')}<span class="ch-loot">${lootHtml(saga, got.shards, got.gear ? [got.gear] : [], got.invites)}</span>${push('red', '받기', 5)}</div>`;
  page.append(el);
  tellGear(el);
  sound.play('trip_star_3');
  paint(el.firstElementChild!, 260);
  el.querySelectorAll('.ch-got').forEach((x, i) => stamp(x, 220, 180 + i * 110));
  return new Promise<void>((done) => {
    const shut = () => {
      el.remove();
      done();
    };
    el.querySelector<HTMLButtonElement>('.ch-go')!.onclick = () => {
      sound.play('ui_click');
      shut();
    };
    signal.addEventListener('abort', shut, { once: true });
  });
}
