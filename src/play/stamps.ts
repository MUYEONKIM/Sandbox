import { stampBook } from '../net/stamps';
import { paintStampPage } from '../ui/stampPage';
import { element } from '../ui/dom';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

/**
 * 관광 안내소 창구(2026-12-25, 역 대합실): 도감에 있는 도시 도장 쪽(ui/stampPage.ts)을 그대로 보여 준다.
 * 새 도장도 보상도 없다. 열 때와 도장 목록이 바뀔 때만 그린다.
 */
/** 지금 열린 창의 그리기. 도장 목록에는 듣는 것을 한 번만 건다(떼는 길이 없다). */
let live: (() => void) | null = null;
let listening = false;

export function openStamps(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'stamps', ctx.spot.name);
  const list = element('sb-list', element('sb-body', shell.body));
  const paint = () => {
    list.replaceChildren();
    paintStampPage(list, stampBook.all);
    if (!list.childElementCount) element('sb-empty', list).textContent = '불러오지 못했습니다.';
  };
  paint();
  live = paint;
  if (!listening) {
    listening = true;
    stampBook.onChange(() => live?.());
  }
  shell.onClose(() => {
    if (live === paint) live = null;
  });
  void stampBook.load();
  return shell;
}
