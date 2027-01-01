import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { press } from '../trip/motion';
import { tellAll } from './story';
import { pageOf, type Page, type Stage } from './stage';

/** 지난 이야기(2026-12-31): 본 에피소드가 챕터마다 한 줄씩 선다. 누르면 앞과 뒤의 이야기를 이어 본다 */
export function talesPage(stage: Stage): Page {
  const { saga } = stage;
  const list = saga.book.episodes.filter((e) => e.before.length + e.after.length > 0 && (e.wins > 0 || e.open));
  const parts = saga.book.chapters.map((c) => ({ c, own: list.filter((e) => e.chapter === c.no) })).filter((x) => x.own.length);
  const el = pageOf('ch-tales', `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="tk-dim"></i><div class="ch-list">${parts.map(({ c, own }) => `<h2 data-chapter="${c.no}"><small>${c.no}챕터</small>${c.name}</h2><div>${own.map((e, i) => `<button type="button" class="ch-tale" data-at="${e.chapter}.${e.no}">${ink('stroke', i % 4)}<span><small>${e.chapter}-${e.no}</small>${e.title}</span></button>`).join('')}</div>`).join('') || '<p>아직 본 이야기가 없습니다</p>'}</div>`, 'ch');
  let busy = false;
  el.addEventListener('click', async (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('.ch-tale');
    if (!b || busy) return;
    busy = true;
    sound.play('paper');
    press(b);
    const [chapter, no] = b.dataset.at!.split('.').map(Number);
    const e = saga.episode({ chapter, no })!;
    await tellAll(stage, [...e.before, ...e.after]);
    busy = false;
  });
  return {
    el,
    ready: load('bg-camp-ruin'),
    shown() {
      const list = el.querySelector<HTMLElement>('.ch-list')!;
      const row = list.querySelector<HTMLElement>(`h2[data-chapter="${saga.at.chapter}"]`);
      if (row) list.scrollTop = row.offsetTop - parseFloat(getComputedStyle(list).paddingTop);
    },
  };
}
