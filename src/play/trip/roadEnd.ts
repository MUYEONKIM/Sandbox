import { heroBook, type RunView } from '../../net/run';
import { sound } from '../../sound/engine';
import { roadHelp } from '../../ui/helpText';
import { growthEnd, growthStyle, type GrowthView } from './growthPage';
import { ink } from './ink';
import { arrival, arrived, envelope } from './letters';
import letters from './letters.css?inline';
import { called, load, tripKit } from './kit';
import { paint, stamp } from './motion';
import { palBand, palButton } from './pals';
import { arrows, failText, roadApp, windowOf, type RoadHost, type RoadWindow } from './road';
import { readyBrush } from './roadInk';
import { bookRun, roadMap, UNROLL_MS, type RoadBook } from './roadMap';
import { tripShell } from './shell';

/** 한 층의 길이 그어지는 시간 */
const STEP_MS = 230;
export type RoadEndRun = GrowthView & Pick<RunView, 'id' | 'status' | 'end' | 'people' | 'pal'>;
const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** 판의 끝(2026-12-27): 지나온 길을 위에서부터 붓이 따라 내려가고 화면도 함께 내려간다. 끝난 자리에서 멈추면 아래 칸에 결과가 적힌다. 눌러도 넘어가지 않는다. 돌아가기, 닫기, 뒤로 가기가 모두 back으로 이어진다. dream은 진 판을 되돌리는 길동무의 한 번이고, 되면 back 없이 닫힌다 */
export function openRoadEnd(host: RoadHost, book: RoadBook, view: RoadEndRun, back: () => void, { name = '', meeting = false, dream }: { name?: string; meeting?: boolean; dream?: () => Promise<void> } = {}): RoadWindow {
  const won = view.status === 'won';
  const shell = tripShell(host.parent, won ? '승리' : '패배', { help: roadHelp(view.land), cover: host.cover });
  const { root, modal } = shell;
  const R = bookRun(book);
  // 만남 이야기가 이어지면 여기서는 초대장만 보인다. 이름은 그 뒤 깃발에서 편성을 새로 읽을 때 받는다.
  const { joined: newcomers = [], earned = 0 } = (won && view.people) || {};
  const joined = meeting ? [] : newcomers;
  const met = joined.length ? heroBook().then((mine) => joined.flatMap((id) => (mine?.roster[id]?.name ? [{ id, name: mine.roster[id].name! }] : []))) : Promise.resolve([]);
  const map = roadMap(R, { ...view, next: [], ...(won && { at: null }) }, name, true);
  const skip = new AbortController();
  const end = view.path.at(-1) ?? null;
  const app = roadApp(shell, 'way', {
    onSize: () => {
      skip.abort();
      map.draw();
      map.seek(end);
    },
    onClose: () => {
      skip.abort();
      if (!woke) back();
    },
  });
  let woke = false;
  app.dataset.end = won ? 'won' : 'lost';
  app.innerHTML = `<div class="way-foot sum">${ink('pool', 0, '', 'spill')}<h2 class="nm">${ink('stroke', 2)}<span>${won ? '승리' : '패배'}</span></h2>
    <dl><div><dt>걸린 때</dt><dd>${clock(view.end?.ms ?? 0)}</dd></div><div><dt>지나온 칸</dt><dd>${view.path.length}</dd></div><div><dt>이긴 싸움</dt><dd>${view.end?.wins ?? 0}</dd></div>${view.end?.opened ? `<div class="opened"><dt>열린 지역</dt><dd>${view.end.opened.name}</dd></div>` : ''}</dl>
    ${dream && view.pal?.can ? palButton(view.pal) : ''}<button type="button" class="go">돌아가기</button></div>`;
  app.prepend(map.el, growthEnd(R, tripKit(R), view));
  growthStyle(app);
  if (earned) app.querySelector('.way-bag')!.insertAdjacentHTML('beforeend', `<span class="up">${envelope()}<b>+${earned}</b></span>`);
  const style = document.createElement('style');
  style.textContent = letters;
  app.append(style);
  const go = app.querySelector<HTMLButtonElement>('.go')!;
  go.onclick = () => {
    sound.play('ui_click');
    modal.close();
  };
  const wake = app.querySelector<HTMLButtonElement>('.pal-go');
  if (wake)
    wake.onclick = async () => {
      wake.disabled = go.disabled = true;
      shell.say('');
      try {
        await Promise.all([dream!(), palBand(app, view.pal!)]);
        woke = true;
        modal.close();
      } catch (e) {
        if (!modal.isOpen) return;
        shell.say(failText(e));
        sound.play('deny');
        wake.disabled = go.disabled = false;
      }
    };
  arrows(root, () => (wake ? [wake, go] : [go]));
  const lord = map.el.querySelector<HTMLElement>('.wn[data-k=boss]')!;

  void Promise.all([readyBrush(), load(`ink-map-${view.land}`), load('map-paper')]).then(async () => {
    if (!modal.isOpen) return;
    map.draw(true);
    app.classList.add('ready');
    map.unroll();
    if (view.path.length) await Promise.race([new Promise((r) => setTimeout(r, UNROLL_MS * 0.7)), new Promise((r) => skip.signal.addEventListener('abort', r))]);
    let from: number | null = null;
    for (const id of view.path) {
      await map.reach(from, id, STEP_MS, true, skip.signal);
      from = id;
    }
    if (!modal.isOpen) return;
    app.classList.add('told');
    // 아래 칸이 펼쳐져 지도가 줄어도, 바로 끝으로 왔어도 끝난 자리가 보인다
    map.seek(end);
    stamp(app.querySelector('h2')!, 220);
    paint(app.querySelector('dl')!, 260, 140);
    paint(app.querySelector('.gw-end')!, 260, 240);
    paint(go, 240, 320);
    if (wake) paint(wake, 240, 260);
    if (!won || !modal.isOpen) return;
    lord.insertAdjacentHTML('beforeend', ink('slash', 1, '', 'fell'));
    paint(lord.lastElementChild!, 180);
    const came = await met;
    if (!modal.isOpen) return;
    const bag = app.querySelector('.way-bag')!;
    const kit = tripKit(R, (id) => came.find((p) => p.id === id)?.name);
    for (const p of came) bag.insertAdjacentHTML('afterbegin', `<span class="up">${kit.face(p.id, 1)}<b>${called(p.name)}</b></span>`);
    if ((came.length || earned) && !arrived(view.id)) await arrival(app, view.id, came, earned, R);
  });
  return windowOf(shell);
}
