import './storyGuide.css';
import { arrowUrl } from '../art/guideArt';
import { element } from '../ui/dom';
import { anyModalOpen } from '../ui/modal';

/**
 * 하던 이야기의 할 일(2026-12-31 사용자 "뭘 해야하는지 감을 못잡겠다"): 위쪽 가운데의 한 줄과, 다음 자리가 화면 밖일 때 가장자리의 화살표.
 * 자리 위의 금빛 화살표와 바닥의 빛은 느낌표(pressMarks.ts next)가 그린다. 글이나 자리가 바뀔 때만 고친다.
 */
export class StoryGuide {
  private readonly line: HTMLButtonElement;
  private readonly text: HTMLElement;
  private readonly way: HTMLButtonElement;
  private known = '';
  private rest = false;
  private spot = '';

  constructor(root: HTMLElement, go: () => void) {
    const make = (cls: string) => {
      const button = element(cls, root, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.tabIndex = -1;
      button.hidden = true;
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        go();
      });
      return button;
    };
    this.line = make('story-line');
    this.text = element('story-line-text', this.line, 'span');
    this.way = make('story-way');
    this.way.setAttribute('aria-label', '다음 자리');
    this.way.style.backgroundImage = `url(${arrowUrl()})`;
  }

  /** 보일 줄. rest면 걷다가 멈춘 것이라 단추 모양이다. 창이 떠 있는 동안은 그대로 두었다가, 닫히면 바꾸고 한 번 빛난다. 바뀌었으면 true */
  show(text: string, rest = false) {
    if ((text === this.known && rest === this.rest) || (text && anyModalOpen())) return false;
    this.known = text;
    this.rest = rest;
    this.line.classList.toggle('rest', rest);
    this.line.hidden = !text;
    if (!text) {
      this.point(null);
      return true;
    }
    this.text.textContent = text;
    this.line.classList.remove('new');
    void this.line.offsetWidth;
    this.line.classList.add('new');
    return true;
  }

  /** 한 줄의 아래 끝(화면 px) */
  get bottom() {
    return this.line.getBoundingClientRect().bottom;
  }

  /** 화면 가장자리의 화살표(화면 px 가운데와 가리키는 각도). 다음 자리가 화면에 보이면 null */
  point(at: { x: number; y: number; angle: number } | null) {
    const spot = at ? `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%) rotate(${Math.round((at.angle * 180) / Math.PI / 5) * 5 - 90}deg)` : '';
    if (spot === this.spot) return;
    this.spot = spot;
    this.way.hidden = !at;
    if (at) this.way.style.transform = spot;
  }
}
