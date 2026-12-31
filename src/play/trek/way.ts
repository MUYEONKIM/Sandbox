import { sound } from '../../sound/engine';
import { growthButton, growthOver } from '../trip/growthPage';
import { ink } from '../trip/ink';
import { load } from '../trip/kit';
import { paint, press, stamp } from '../trip/motion';
import { readyBrush } from '../trip/roadInk';
import { roadMap, UNROLL_MS } from '../trip/roadMap';
import { trekGuide } from './guide';
import { artOf } from './parts';
import { thingsHtml, tellThings } from './things';
import { click, pageOf, roadRun, wait, type Page, type Stage } from './stage';
import { teamHtml } from './team';

/** 누른 뒤 붓이 칸까지 가는 시간 */
const DRAW_MS = 360;

/** 길 지도(2026-12-31). 두루마리는 갈림길의 것(roadMap.ts)이고, 아래 칸에 팀이 모두 선다. 팀에서 누르면 그 자리에서 싸울 사람이 바뀐다 */
export function wayPage(stage: Stage): Page {
  const { trek, shell, R, kit, signal } = stage;
  const run = trek.r;
  const view = roadRun(run, trek.front);
  const map = roadMap(R, view, trek.landName(run.land));
  const el = pageOf('way', `<div class="tk-foot">${ink('pool', 0, '', 'spill')}<div class="tk-have">${thingsHtml(R, kit, view.bag)}${growthButton()}</div>${teamHtml(stage, { front: trek.front })}</div>`, 'tk-way');
  // 내 성장은 팀 모두의 것을 적는다
  const shut = growthOver(el, shell.root, R, { ...view, party: run.team.slice(1).map((m) => m.id) }, true);
  tellThings(el, shell.root, R, signal);
  el.prepend(map.el);
  const mates = [...el.querySelectorAll<HTMLButtonElement>('.tk-mate')];

  let busy = false;
  let swapped = false;
  async function choose(b: HTMLButtonElement) {
    if (busy || !el.classList.contains('ready')) return;
    busy = true;
    const id = +b.dataset.id!;
    sound.play('run_brush');
    el.classList.add('chosen');
    b.classList.add('on');
    press(b.querySelector('.fig')!);
    const [ok] = await Promise.all([stage.ask(() => trek.go(id)), map.reach(run.at, id, DRAW_MS), wait(DRAW_MS, signal)]);
    if (ok) return stage.next();
    if (signal.aborted) return;
    el.classList.remove('chosen');
    b.classList.remove('on');
    map.draw();
    busy = false;
  }
  for (const b of map.open) b.onclick = () => void choose(b);

  click(el, '.tk-mate', (b) => {
    if (busy) return;
    const was = [...trek.front];
    if (!trek.swap(b.dataset.id!)) {
      sound.play('ui_click');
      press(b);
      return;
    }
    swapped = true;
    sound.play('trip_pick');
    for (const m of mates) {
      const id = m.dataset.id!;
      const on = id === 'me' || trek.front.includes(id);
      m.classList.toggle('on', on);
      m.classList.toggle('off', !on);
      m.setAttribute('aria-pressed', `${on}`);
      m.setAttribute('aria-label', `${kit.name(id)}, ${on ? '싸움' : '쉼'}`);
      if (on && id !== 'me' && !was.includes(id)) paint(m.querySelector('.tk-flame')!, 200);
    }
    const us = map.el.querySelector('.wn .us');
    if (us) us.innerHTML = ['me', ...trek.front].map((id) => kit.face(id)).join('');
  });

  // 위아래는 두루마리를 밀고, 왼쪽과 오른쪽은 갈 수 있는 칸 사이를 옮긴다
  shell.root.addEventListener(
    'trip-key',
    (event) => {
      const { root } = shell;
      const e = (event as CustomEvent<KeyboardEvent>).detail;
      const up = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (up) {
        e.preventDefault();
        return map.push(up);
      }
      // 판마다 좌우가 뒤집히므로 보이는 차례로 옮긴다
      const open = [...map.open].sort((a, b) => a.offsetLeft - b.offsetLeft);
      const at = open.indexOf(root.activeElement as HTMLButtonElement);
      if (!open.length || (!side && (e.key !== 'Enter' || e.repeat || root.activeElement))) return;
      e.preventDefault();
      const to = open[at < 0 ? (side < 0 ? open.length - 1 : 0) : (at + side + open.length) % open.length];
      to.focus({ preventScroll: true });
      map.show(+to.dataset.id!);
    },
    { signal },
  );

  return {
    el,
    ready: Promise.all([readyBrush(), ...['map-paper', 'map-edge', `ink-map-${run.land}`, 'way-marks', ...run.team.map(artOf)].map(load)]),
    size() {
      map.draw();
      map.seek(run.at);
      // 팀이 아래를 차지해 지도가 낮다. 갈 수 있는 칸은 이름까지 모두 보여야 한다(군주 칸은 멀리 있다)
      const box = map.el.getBoundingClientRect();
      const low = Math.max(...map.open.map((b) => (b.querySelector('.nm') ?? b).getBoundingClientRect().bottom)) + 10 - box.top - box.height;
      if (low > 0) map.top += low;
    },
    shown() {
      el.classList.add('ready');
      // 두루마리는 그 땅에 막 들어왔을 때만 펴진다
      const first = !run.path.length;
      const late = first ? UNROLL_MS * 0.6 : 60;
      if (first) map.unroll();
      map.open.forEach((b, i) => {
        stamp(b.querySelector('.fig')!, 200, late + i * 50);
        paint(b.querySelector('.nm')!, 220, late + 100 + i * 50, i % 2 === 1);
      });
      window.setTimeout(() => {
        if (!signal.aborted && !busy && mates.some((m) => m.classList.contains('off'))) trekGuide(stage, 'swap', () => mates.filter((m) => m.classList.contains('off')), () => swapped);
      }, late + 420);
    },
    close: shut,
  };
}
