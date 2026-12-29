import { assetUrl } from '../assetUrl';
import type { Seen } from '../net/night';
import { element } from './dom';
import { openHeartReplay } from './heartScene';
import { Modal } from './modal';
import './night.css';

export const nightArt = (kind: 'near' | 'card' | 'looks', guest: string) => assetUrl(`${import.meta.env.BASE_URL}sprites/night/${kind}/${guest}.webp`);

/** 따라온 손님의 카드 한 장과 이름. 한 번 누르면 닫힌다. */
function card(root: HTMLElement, { guest, label = '' }: Seen) {
  return new Promise<void>((closed) => {
    const modal = new Modal(root, 'night-card', '');
    const button = element('night-card-face', modal.box, 'button') as HTMLButtonElement;
    button.type = 'button';
    const image = element('', button, 'img') as HTMLImageElement;
    image.src = nightArt('card', guest);
    image.alt = '';
    element('night-card-name', button).textContent = label;
    modal.box.parentElement!.addEventListener('click', () => modal.close());
    modal.whenClosed(closed);
    button.focus({ preventScroll: true });
  });
}

/** 손님 곁의 큰 그림 위로 글이 한 줄씩 나온다. 이야기 창을 인물 없이 쓴다. 따라온 날에는 이어서 카드가 나온다. */
export async function nightScene(root: HTMLElement, seen: Seen, cover: (on: boolean) => void) {
  const { lines = [] } = seen;
  if (lines.length) {
    await new Promise<void>((done) => {
      openHeartReplay(root, {
        npc: '', seq: 0, title: '', slot: 'night', backdrop: null, ending: false, again: false, flags: {}, memory: {}, cast: {},
        script: lines.map((지문) => ({ 지문 })),
      }, { me: '', slot: 'night', portraitOf: () => undefined, fond: () => false, backdrop: nightArt('near', seen.guest), cover, closed: () => done() });
    });
  }
  if (seen.step === 5) await card(root, seen);
}
