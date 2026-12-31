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
import { calm, pageOf, roadRun, wait, type Page, type Stage } from './stage';
import { lined, teamHtml } from './team';

/** 누른 뒤 붓이 칸까지 가는 시간 */
const DRAW_MS = 360;

/** 길 지도(2026-12-31). 두루마리는 갈림길의 것(roadMap.ts)이고, 아래 칸에 팀이 모두 선다. 팀에서 두 사람을 누르면 그 자리에서 싸울 사람이 바뀐다 */
export function wayPage(stage: Stage): Page {
  const { trek, shell, R, kit, signal } = stage;
  const run = trek.r;
  const view = roadRun(run, trek.front);
  const map = roadMap(R, view, trek.landName(run.land));
  const el = pageOf('way', `<div class="tk-foot">${ink('pool', 0, '', 'spill')}<div class="tk-have">${thingsHtml(R, kit, view.bag)}${growthButton()}</div>${teamHtml(stage, { swap: true })}</div>`, 'tk-way');
  // 내 성장은 팀 모두의 것을 적는다
  const shut = growthOver(el, shell.root, R, { ...view, party: lined(trek).slice(1).map((m) => m.id) }, true);
  tellThings(el, shell.root, (b) => R.gift(b.dataset.id!), signal);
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

  // 자리 바꾸기: 한 사람을 고르고, 바꿀 사람을 고른다. 바꿀 사람이 하나뿐이면 바로 바뀐다
  const fights = (m: HTMLElement) => trek.front.includes(m.dataset.id!);
  const others = (m: HTMLElement) => (m.dataset.id === 'me' ? [] : mates.filter((o) => o.dataset.id !== 'me' && fights(o) !== fights(m)));
  let held: HTMLButtonElement | null = null;
  function hold(b: HTMLButtonElement | null) {
    held = b;
    const to = b ? others(b) : [];
    for (const m of mates) {
      m.classList.toggle('held', m === b);
      m.classList.toggle('to', to.includes(m));
    }
    to.forEach((m, i) => stamp(m.querySelector('.tk-swap')!, 180, i * 60));
  }
  function exchange(a: HTMLButtonElement, b: HTMLButtonElement) {
    const [out, into] = fights(a) ? [a, b] : [b, a];
    hold(null);
    swapped = true;
    sound.play('trip_pick');
    trek.swap(out.dataset.id!, into.dataset.id!);
    const from = [out.offsetLeft, into.offsetLeft];
    const gap = document.createComment('');
    out.replaceWith(gap);
    into.replaceWith(out);
    gap.replaceWith(into);
    [out, into].forEach((m, i) => {
      const on = m === into;
      m.classList.toggle('on', on);
      m.classList.toggle('off', !on);
      m.setAttribute('aria-pressed', `${on}`);
      m.setAttribute('aria-label', `${kit.name(m.dataset.id!)}, ${on ? '싸움' : '쉼'}`);
      if (!calm()) m.animate([{ translate: `${from[i] - m.offsetLeft}px 0`, zIndex: on ? 2 : 1 }, { translate: '0 0', zIndex: on ? 2 : 1 }], { duration: 300, easing: 'cubic-bezier(.3,.1,.2,1)' });
    });
    paint(into.querySelector('.tk-flame')!, 200, 220);
    const us = map.el.querySelector('.wn .us');
    if (us) us.innerHTML = ['me', ...trek.front].map((id) => kit.face(id)).join('');
  }
  el.addEventListener('click', (e) => {
    if (busy) return hold(null);
    const b = (e.target as Element).closest<HTMLButtonElement>('.tk-mate');
    if (!b) return void (held && hold(null));
    if (held?.dataset.id !== b.dataset.id && b.classList.contains('to')) return exchange(held!, b);
    const to = others(b);
    if (to.length === 1) return exchange(b, to[0]);
    sound.play('ui_click');
    if (held === b || !to.length) {
      hold(null);
      return void press(b.querySelector('.tk-pic')!);
    }
    hold(b);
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
        if (!signal.aborted && !busy && mates.some((m) => m.classList.contains('off'))) trekGuide(stage, 'swap', () => (held ? others(held) : mates.filter((m) => m.classList.contains('off'))), () => swapped);
      }, late + 420);
    },
    close: shut,
  };
}
