import type { TrekCard } from '../../net/trek';
import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { paint, press, rise, stamp } from '../trip/motion';
import { arrows } from '../trip/road';
import { runBack } from '../trip/runBack';
import { cardHtml, growing } from './cards';
import { trekGuide } from './guide';
import { artOf, named } from './parts';
import { riseScene, warmRise } from './rise';
import { click, pageOf, wait, type Page, type Stage } from './stage';
import { tallyOf } from './tally';
import { teamHtml } from './team';

/** 고른 카드만 남고 나머지가 물러나는 때 */
const GONE_MS = 190;
/** 싸움이 끝나고 카드가 놓인 뒤 누르기를 받기까지 */
const HOLD_MS = 600;

/** 하나를 고르는 화면 셋(2026-12-31): 떠나기 전(동료 셋), 이긴 뒤와 보물(셋 중 하나), 쉼터(모두 회복이나 별 하나). 카드 그림 전체가 단추다 */
export function pickPage(stage: Stage): Page {
  const { trek, signal } = stage;
  const run = trek.r;
  const start = run.stage === 'start';
  const rest = run.stage === 'rest';
  const deeds = run.fought && !start ? tallyOf(trek.rules, run.fought) : null;
  const at = run.road.find((n) => n.id === run.at);
  const back = start ? 'bg-camp-ruin' : runBack(run.land, rest ? { kind: 'rest' } : (at ?? { kind: 'fight' }));
  const { best } = run;
  const title = start ? '깊은 원정' : rest ? '쉼터' : at?.kind === 'chest' ? '보물' : '';
  const record = start && best ? `<p class="tk-best"><small>가장 멀리</small>${trek.landName(best.land)} <b>${best.floor >= 8 ? '군주' : `${best.floor}`}</b><small>이긴 싸움</small><b>${best.wins}</b></p>` : '';
  const el = pageOf(
    'tk-pick',
    `<img class="tk-back" src="${src(back)}" alt=""><i class="tk-dim"></i>${title ? `<h1 class="tk-title">${named(title, 1)}</h1>` : ''}${record}
    <div class="tk-picks n${run.offer.length}">${run.offer.map((c, i) => cardHtml(stage, run, c, i)).join('')}</div>
    ${start ? '' : `<div class="tk-foot">${ink('pool', 0, '', 'spill')}${deeds ? '<small class="tk-last">방금 싸움에서</small>' : ''}${teamHtml(stage, { deeds })}${run.reroll ? `<button type="button" class="tk-re">${ink('stroke', 3)}<span>다시 고르기</span></button>` : ''}</div>`}`,
    `${start ? 'start' : rest ? 'rest' : 'gift'}`,
  );
  const cards = [...el.querySelectorAll<HTMLButtonElement>('.tk-pick')];
  let busy = false;
  const choose = async (b: HTMLButtonElement, card: TrekCard) => {
    if (busy) return;
    busy = true;
    sound.play(card.kind === 'heal' ? 'camp_rest' : 'run_take');
    press(b);
    el.classList.add('chosen');
    b.classList.add('on');
    const up = card.kind === 'tier' ? growing(trek.rules, run, card) : null;
    const asked = stage.ask(() => trek.take(card.id));
    // 답이 오는 동안 장면이 지나간다. 거절되면 장면은 창이 치운다
    if (up) await riseScene(stage, el, b, up);
    else await wait(GONE_MS + 130, signal);
    if (await asked) stage.next();
    else if (!signal.aborted) {
      el.classList.remove('chosen');
      b.classList.remove('on');
      busy = false;
    }
  };
  cards.forEach((b, i) => b.addEventListener('click', () => void choose(b, run.offer[i])));
  click(el, '.tk-re', async (b) => {
    if (busy) return;
    busy = true;
    sound.play('ui_click');
    press(b);
    if (await stage.ask(() => trek.reroll())) stage.next();
    else busy = false;
  });
  arrows(stage.shell.root, () => (el.isConnected ? cards : []));

  const pictures = run.offer.flatMap((c) => (c.kind === 'hero' ? [c.who] : c.kind === 'tier' ? [artOf({ id: c.who, tier: (c.tier - 1) as 1 | 2 })] : []));
  // 별이 오르는 장면의 그림은 보는 동안 미리 읽는다
  for (const c of run.offer) if (c.kind === 'tier') warmRise(c.who, c.tier);
  return {
    el,
    ready: Promise.all([back, ...pictures, ...run.team.map(artOf), 'marks', 'marks-more', 'marks-forks', 'states'].map(load)),
    shown() {
      if (run.fought && !start) stage.hold(HOLD_MS);
      cards.forEach((b, i) => {
        rise(b.querySelector('.tk-pic')!.firstElementChild!, 300, 30 + i * 60);
        paint(b.querySelector('.tk-word')!, 240, 90 + i * 60);
      });
      el.querySelectorAll('.tk-pick .tk-stars .new').forEach((s) => stamp(s, 240, 380));
      el.querySelectorAll('.tk-deed').forEach((s, i) => paint(s, 320, 260 + i * 40));
      const title1 = el.querySelector('.tk-title');
      if (title1) paint(title1, 240, 60);
      window.setTimeout(() => !signal.aborted && trekGuide(stage, start ? 'hero' : 'card', () => cards, () => busy), 560);
    },
  };
}
