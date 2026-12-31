import { sound } from '../../sound/engine';
import type { RunOdd } from '../../net/run';
import { ink } from '../trip/ink';
import { GLYPH, load, src } from '../trip/kit';
import { paint, press, rise, stamp } from '../trip/motion';
import { arrows } from '../trip/road';
import { NOOK_BACKS } from '../trip/runBack';
import { act, tight } from './parts';
import { click, pageOf, type Page, type Stage } from './stage';

/** 낯선 곳(2026-12-31): 그 자리의 그림 한 장 위에서 둘 가운데 하나를 고른다. 고르면 얻은 것이 그 자리에 찍히고, [계속]으로 지도에 돌아간다. 모양은 평원의 낯선 곳(trip/plain.ts)과 같다 */
export function oddPage(stage: Stage): Page {
  const { trek, shell, R, kit } = stage;
  const { id, who, say, a, b } = trek.r.odd!;
  const back = NOOK_BACKS[id] ?? 'bg-ruin';
  const el = pageOf('talk', `<div id="back" class="found" aria-hidden="true"><img class="on" src="${src(back)}" alt=""></div><main id="screen"></main>`, 'tk-odd');
  const screen = el.querySelector<HTMLElement>('#screen')!;
  const show = (text: string, opts: readonly string[], extra = '') => (screen.innerHTML = `<section class="talk one nook"><div class="cast">${kit.stand(who)}</div>${kit.box(who, text, opts)}${extra}</section>`);
  show(say, [a, b]);
  let busy = false;
  click(el, '.opts button', async (chosen) => {
    if (busy) return;
    busy = true;
    sound.play('ui_click');
    press(chosen);
    let got: RunOdd | null = null;
    if (await stage.ask(async () => void (got = await trek.odd(chosen.dataset.v === '0' ? 'a' : 'b')))) tell(got);
    else busy = false;
  });
  function tell(got: RunOdd | null) {
    if (!got) return stage.next();
    sound.play(got.gift ? 'item_drop' : got.n < 0 ? 'trip_hurt' : 'trip_heal');
    show(
      got.text,
      [],
      got.gift ? `<div class="mend got"><span>${ink('splat', 2)}${kit.giftIcon(got.gift)}</span></div>` : '',
    );
    // 잃은 것과 얻은 것은 글 바로 아래에 나란히 놓인다
    const gift = got.gift && R.gift(got.gift);
    const gains = `${got.n < 0 && got.who ? `<span class="lost">${kit.face(got.who, 2)}<b>−${-got.n}</b></span>` : ''}${got.n > 0 ? `<span class="heal">${GLYPH.heal}<b>+${got.n}</b></span>` : ''}${gift ? `<span class="gift">${kit.giftIcon(gift.id)}<span><b>${gift.name}</b><small>${tight(gift.text)}</small></span></span>` : ''}`;
    screen.querySelector('.box')!.insertAdjacentHTML('beforeend', `${gains ? `<div class="tk-gain">${gains}</div>` : ''}${act('red', '계속')}`);
    screen.querySelectorAll('.mend > span, .tk-gain > span').forEach((s, n) => stamp(s, 220, 60 + n * 110));
    paint(screen.querySelector('.tk-go')!, 220, 160);
    click(screen, '.tk-go', (go) => {
      sound.play('ui_click');
      press(go);
      stage.next();
    });
  }
  arrows(shell.root, () => (el.isConnected ? [...screen.querySelectorAll<HTMLButtonElement>('button')] : []));
  return {
    el,
    ready: Promise.all([back, who].map(load)),
    shown() {
      sound.play('nook_in');
      rise(screen.querySelector('.floor')!, 300);
      paint(screen.querySelector('.box > .nm')!, 240, 120);
      screen.querySelectorAll('.br').forEach((x, n) => paint(x, 240, 180 + n * 60, n % 2 === 1));
    },
  };
}
