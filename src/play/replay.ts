import { element } from '../ui/dom';
import { heartBook, type HeartSeen } from '../net/heartScene';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

/**
 * 작은 극장의 상영(2026-12-25): 객석에 앉아 열면 내가 이미 본 하트 장면이 사람마다 한 줄로 나오고, 고르면 창을 닫고 그 장면을 다시 본다.
 * 본 기록은 접속할 때 받은 것(net/heartScene.ts heartBook.seen)을 읽기만 한다. 다시 보기는 도감 '추억'과 같은 길이라 친밀도, 보상, 기록을 바꾸지 않는다.
 * 본 장면이 없으면 '본 장면 없음' 한 줄뿐이다. 목록을 열면 도장이다.
 */
export function openReplay(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'replay', '상영');
  const list = element('replay-list', shell.body);
  let buttons: HTMLButtonElement[] = [];
  let at = 0;

  const focus = (index: number) => {
    if (!buttons.length) return;
    at = (index + buttons.length) % buttons.length;
    buttons[at].focus({ preventScroll: false });
  };

  const paint = (seen: readonly HeartSeen[]) => {
    list.replaceChildren();
    buttons = [];
    if (!seen.length) {
      element('replay-empty', list).textContent = '본 장면 없음';
      return;
    }
    const people = new Map<string, HeartSeen[]>();
    for (const item of seen) people.set(item.npc, [...(people.get(item.npc) ?? []), item]);
    for (const [, items] of people) {
      const row = element('replay-row', list);
      element('replay-who', row, 'span').textContent = items[0].name;
      const titles = element('replay-titles', row);
      for (const item of [...items].sort((a, b) => a.seq - b.seq)) {
        const button = element(item.ending ? 'replay-title ending' : 'replay-title', titles, 'button') as HTMLButtonElement;
        button.type = 'button';
        button.textContent = item.title;
        button.addEventListener('click', () => {
          shell.close();
          ctx.host.replay(item.npc, item.seq);
        });
        buttons.push(button);
      }
    }
    focus(0);
  };

  // 고르는 키는 뗄 때 받는다: 누르고 있는 키가 창이 닫힌 뒤 게임으로 새지 않게 한다.
  let armed = '';
  shell.keys((code, down) => {
    if (!buttons.length) return;
    const pick = code === 'Enter' || code === 'Space' || code === 'KeyF';
    if (down) {
      if (code === 'ArrowDown' || code === 'ArrowRight' || code === 'KeyS' || code === 'KeyD') focus(at + 1);
      else if (code === 'ArrowUp' || code === 'ArrowLeft' || code === 'KeyW' || code === 'KeyA') focus(at - 1);
      else if (pick) armed = code;
    } else if (pick && armed === code) {
      armed = '';
      buttons[at]?.click();
    }
  });

  paint(heartBook.seen);
  // 다른 기기에서 본 장면이 있을 수 있어 한 번 더 받는다(읽기만 한다).
  void heartBook.load(true).then(() => {
    if (shell.isOpen) paint(heartBook.seen);
  });
  ctx.done();
  return shell;
}
