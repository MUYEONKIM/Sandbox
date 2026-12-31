import { element } from './dom';
import './tale.css';

export interface Tale {
  /** 글 끝에 작은 한마디를 덧붙이고 읽을 시간을 다시 준다 */
  note(text: string): void;
  close(): void;
}

let shown: Tale | null = null;

/**
 * 맵에서 물건을 눌렀을 때 행동 단추 곁에 펴지는 종이 띠(2026-12-30): 이름과 글 두 줄까지. 걷는 것을 막지 않는다.
 * 맵에서는 5~9초 뒤나 누를 때 접힌다. 그림 안(parent)에서는 그림과 함께 닫힌다.
 */
export function tellTale(title: string, text: string, parent?: HTMLElement): Tale {
  shown?.close();
  const box = element('act-tale', parent ?? document.getElementById('hud')!, 'button');
  (box as HTMLButtonElement).type = 'button';
  if (title) element('act-tale-title', box, 'span').textContent = title;
  const body = element('act-tale-text', box, 'span');
  body.textContent = text;
  let timer = 0;
  const wait = () => {
    if (parent) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => tale.close(), Math.min(9000, Math.max(5000, 2500 + body.textContent!.length * 130)));
  };
  const tale: Tale = {
    note(more) {
      element('act-tale-note', body, 'span').textContent = more;
      wait();
    },
    close() {
      window.clearTimeout(timer);
      if (shown === tale) shown = null;
      box.classList.add('folding');
      window.setTimeout(() => box.remove(), 200);
    },
  };
  if (!parent) box.onclick = () => tale.close();
  wait();
  return (shown = tale);
}
