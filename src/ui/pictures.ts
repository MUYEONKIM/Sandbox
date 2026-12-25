import { element } from './dom';
import { Modal } from './modal';
import { byInput } from './touch';

/**
 * 그림 넘기는 화면(2026-12-25): 큰 그림 한 장과 좌우 넘기기뿐이다. 망원경, 전시, 탈것 창밖처럼 그림을 보여 주는 곳이 함께 쓴다.
 * 그림은 열 때 읽는다(public/ 아래 주소). 보이는 글은 제목과 쪽 번호뿐이다.
 * 넘기기: 양옆 단추, 방향키와 A·D, 휴대폰은 좌우로 밀기. 닫기: 단추와 Esc.
 */
export function openPictures(root: HTMLElement, title: string, urls: readonly string[], start = 0, titles?: readonly string[]): Modal {
  const modal = new Modal(root, 'pictures', title);
  const frame = element('pictures-frame', modal.box);
  const image = element('pictures-image', frame, 'img') as HTMLImageElement;
  image.alt = '';
  image.draggable = false;
  const side = (className: string, text: string, step: number) => {
    const button = element(`pictures-turn ${className}`, frame, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', () => show(at + step));
    return button;
  };
  const turns = urls.length > 1 ? [side('prev', '‹', -1), side('next', '›', 1)] : [];
  const count = element('pictures-count', modal.box);
  let at = 0;
  const show = (index: number) => {
    at = (index + urls.length) % urls.length;
    image.src = urls[at];
    // 그림마다 제목이 있으면(미술관) 넘길 때 창 제목도 바꾼다.
    const head = titles?.[at] === undefined ? null : modal.box.querySelector('.modal-title');
    if (head) head.textContent = titles![at];
    count.textContent = urls.length > 1 ? `${at + 1} / ${urls.length}` : '';
    // 다음 장을 미리 읽어 넘길 때 비어 보이지 않게 한다.
    if (urls.length > 1) new Image().src = urls[(at + 1) % urls.length];
  };
  show(start);

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' || e.code === 'KeyA' ? -1 : e.key === 'ArrowRight' || e.code === 'KeyD' ? 1 : 0;
    if (!step || !turns.length) return;
    e.preventDefault();
    e.stopPropagation();
    show(at + step);
  };
  window.addEventListener('keydown', onKey, true);
  let downX: number | null = null;
  frame.addEventListener('pointerdown', (e) => (downX = e.clientX));
  frame.addEventListener('pointerup', (e) => {
    const moved = downX === null ? 0 : e.clientX - downX;
    downX = null;
    if (turns.length && Math.abs(moved) > 36) show(at + (moved < 0 ? 1 : -1));
  });
  modal.button(byInput('닫기 (Esc)', '닫기'), () => undefined);
  modal.whenClosed(() => window.removeEventListener('keydown', onKey, true));
  return modal;
}
