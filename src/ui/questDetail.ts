import type { Entry } from '../net/quests';
import { storyPortrait } from '../game/npcPortrait';
import { element } from './dom';
import { task } from './quests';

export function questDetail(pages: HTMLElement, current: Entry, done: boolean, confirm: boolean, quit: () => void) {
  const detail = element('q-detail', pages);
  element('q-heading', detail).textContent = current.title;
  const cast = element('q-cast', detail);
  for (const [id, name] of Object.entries(current.cast)) {
    const member = element('q-member', cast);
    const face = element('q-face', member);
    void storyPortrait(id)?.load.then(image => {
      if (image && face.isConnected) (element('', face, 'img') as HTMLImageElement).src = image.src;
    });
    element('', member).textContent = name;
  }
  for (const line of current.story.slice(-3)) element('q-story', detail).textContent = line;
  for (const g of current.goals) element('q-goal', detail).textContent = task(g);
  if (current.ready && !current.goals.some(g => g.to === current.next)) {
    element('q-goal', detail).textContent = current.cast[current.next];
  }
  if (done) return;
  const button = element('q-quit', detail, 'button');
  button.textContent = confirm ? '그만두기 확정' : '그만두기';
  button.onclick = quit;
}
