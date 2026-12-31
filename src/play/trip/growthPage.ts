import type { RunView } from '../../net/run';
import type { TripGift } from '../../game/tripRules';
import { sound } from '../../sound/engine';
import { roadHelp } from '../../ui/helpText';
import { gearPic } from './bag';
import { changesOf, crewIn, growthOf, teamGrowth, worded, type Change, type Growth, type GrowthRun } from './growth';
import skin from './growth.css?inline';
import { TRAITS } from './heroes';
import { ink } from './ink';
import { sealOf, tripKit, type TripKit } from './kit';
import { paint } from './motion';
import { roadApp, windowOf, type RoadHost, type RoadWindow } from './road';
import { bookRun, type RoadBook, type RoadRun } from './roadMap';
import type { TripRun } from './run';
import { tripShell } from './shell';

/** 내 성장(2026-12-30): 사람마다의 지금 값과 그 출처, 모두에게 드는 힘, 챙긴 것. 지도와 챙기기 위에 펼쳐지고, 작은 맵에서는 따로 뜬다. 셈은 growth.ts */
export type GrowthView = RoadRun & GrowthRun;

const PARTS = ['기본', '마을 스텟', '장비', '이번 원정'];
const hit = (n: number, hits: number) => (hits > 1 ? `${n}×${hits}` : `${n}`);
const arrow = (was: string, now: string) => `${was}<i class="gw-to" aria-label="에서">→</i><b>${now}</b>`;
const styled = (app: Element) => {
  const style = document.createElement('style');
  style.textContent = skin;
  app.append(style);
};

/** 붓 자국의 길이. 깊은 원정(renew)은 여러 번 치는 것을 합으로 잰다 */
const reach = (g: Growth, renew: boolean) => g.now * (renew ? g.hits : 1);
/** 값 하나: 이름, 지금 값, 출처대로 색이 나뉜 붓 자국, 그 셈(바뀐 기술이면 하는 일). most는 가장 긴 줄의 값 */
function row(g: Growth, most: number, renew: boolean) {
  const parts = g.parts.map((n, i) => ({ n, i })).filter(({ n, i }) => n || !i);
  const from = parts.map(({ n, i }) => `${PARTS[i]} ${n}`).join(', ');
  return `<li><span class="gw-name">${g.name ? `<small>${g.label}</small>${g.name}` : g.label}</span><b class="gw-now">${g.now ? hit(g.now, g.hits) : ''}</b><span class="gw-from" role="img" aria-label="${g.text ?? from}"><span class="gw-bar" style="width:${Math.max(14, Math.min(100, (reach(g, renew) / most) * 100)).toFixed(1)}%">${parts.filter(({ n }) => n > 0).map(({ n, i }) => `<i class="gw${i}" style="flex:${n}"></i>`).join('')}</span><span class="gw-sum">${g.text ? `<span class="gw-does">${g.text}</span>` : parts.map(({ n, i }, k) => `<span class="gw${i}">${k ? (n < 0 ? '− ' : '+ ') : ''}${k ? Math.abs(n) : n}</span>`).join('')}${g.more.map((c) => `<span class="gw3">${c.word} ${c.was} → ${c.now}</span>`).join('')}</span></span></li>`;
}

function page(R: TripRun, kit: TripKit, view: GrowthView, renew = false) {
  const r = R.rules;
  const crew = crewIn(view).map((who) => ({ who, rows: growthOf(r, view, who, renew) }));
  // 기술과 체력은 크기가 달라 따로 견준다
  const top = (life: boolean) => Math.max(1, ...crew.flatMap(({ rows }) => rows.filter((g) => !g.skill === life).map((g) => reach(g, renew))));
  const [skill, life] = [top(false), top(true)];
  const traits = (who: string) => Object.entries(r.heroes[who].perks ?? {}).flatMap(([key, n]) => (TRAITS[key] ? [`<span>${TRAITS[key](n)}</span>`] : []));
  const box = document.createElement('section');
  box.className = 'gw';
  box.setAttribute('aria-label', '내 성장');
  box.innerHTML = `<h1>${ink('stroke', 1)}<span>내 성장</span></h1><div class="gw-in" tabindex="-1">
    <p class="gw-key">${PARTS.map((name, i) => `<span class="gw${i}">${name}</span>`).join('')}</p>
    ${crew.map(({ who, rows }) => `<article><h2>${kit.face(who)}<span>${kit.short(who)}</span></h2><ul>${rows.map((g) => row(g, g.skill ? skill : life, renew)).join('')}</ul>${traits(who).length ? `<p class="gw-perk">${traits(who).join('')}</p>` : ''}</article>`).join('')}
    <div class="gw-team">${ink('pool', 0, '', 'spill')}${teamGrowth(r, view).map(({ word, was, now, unit }) => `<span>${word} ${was === now ? `<b>${now}${unit}</b>` : arrow(`${was}${unit}`, `${now}${unit}`)}</span>`).join('')}</div>
    ${view.bag.length ? `<ul class="gw-bag">${view.bag.map((id) => { const g = R.gift(id); return `<li>${kit.giftIcon(id)}<span><b>${g.name}</b>${g.fork ? `<small>${r.skills[g.skill!].name}</small>` : ''}<em>${g.text}</em></span></li>`; }).join('')}</ul>` : ''}</div>`;
  return box;
}

/** 챙긴 것 곁의 단추 */
export const growthButton = () => `<button type="button" class="gw-open" aria-expanded="false">${ink('stroke', 3)}<span>내 성장</span></button>`;
/** 단추를 누르면 그 창 위에 펼치고 접는다. 펼친 동안의 자판은 여기서만 받는다. 다른 자판보다 먼저 건다. renew면(깊은 원정) 갈래로 바뀐 기술을 새 이름과 새 숫자로만 적는다 */
export function growthOver(app: HTMLElement, root: ShadowRoot, R: TripRun, view: GrowthView, renew = false) {
  const b = app.querySelector<HTMLButtonElement>('.gw-open')!;
  styled(app);
  let box: HTMLElement | null = null;
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopImmediatePropagation();
    toggle();
  };
  function toggle() {
    sound.play('ui_click');
    if (box) {
      box.remove();
      box = null;
      window.removeEventListener('keydown', esc, true);
    } else {
      box = page(R, tripKit(R), view, renew);
      app.append(box);
      paint(box, 260);
      window.addEventListener('keydown', esc, true);
    }
    b.setAttribute('aria-expanded', `${!!box}`);
    b.querySelector('span')!.textContent = box ? '접기' : '내 성장';
  }
  b.onclick = toggle;
  root.addEventListener('trip-key', (e) => {
    if (!box) return;
    e.stopImmediatePropagation();
    const { key } = (e as CustomEvent<KeyboardEvent>).detail;
    if (key === 'ArrowDown' || key === 'ArrowUp') box.lastElementChild!.scrollBy({ top: key === 'ArrowDown' ? 120 : -120 });
  });
  return () => window.removeEventListener('keydown', esc, true);
}

/** 작은 맵에서 여는 창 */
export function openGrowth(host: RoadHost, book: RoadBook, view: GrowthView): RoadWindow {
  const shell = tripShell(host.parent, '내 성장', { help: roadHelp(view.land), cover: host.cover });
  const R = bookRun(book);
  const app = roadApp(shell, 'grow');
  styled(app);
  const box = page(R, tripKit(R), view);
  app.append(box);
  paint(box, 260);
  shell.root.addEventListener('trip-key', (e) => {
    const { key } = (e as CustomEvent<KeyboardEvent>).detail;
    if (key === 'ArrowDown' || key === 'ArrowUp') box.lastElementChild!.scrollBy({ top: key === 'ArrowDown' ? 120 : -120 });
  });
  return windowOf(shell);
}

/** 챙기기의 한 칸 아래: 하는 일과 바뀌는 숫자. 사람마다 바뀌면 얼굴마다, 아니면 한 줄씩 */
export function giftGrowth(R: TripRun, kit: TripKit, view: GrowthView, g: TripGift) {
  const list = changesOf(R.rules, view, g);
  const each = new Map<string, Change[]>();
  for (const c of list) if (c.who) each.set(c.word, [...(each.get(c.word) ?? []), c]);
  const one = (c: Change) => `<span class="gw-ch"><small>${c.word}</small>${arrow(c.was, c.now)}</span>`;
  const text = worded(g, list) ? `<span class="does">${g.text}</span>` : '';
  if (g.skill) return `${text}<span class="gw-own">${kit.face(g.who ?? R.rules.skills[g.skill].who)}<span>${list.map(one).join('')}</span></span>`;
  const people = [...each].map(([word, all]) => `<span class="gw-each"><small>${word}</small>${all.map((c) => `<span>${kit.face(c.who!)}<span>${arrow(c.was, c.now)}</span></span>`).join('')}</span>`).join('');
  return `${text}${people}${list.filter((c) => !c.who).map(one).join('')}`;
}

/** 고를 카드들: 크게 찍은 표식, 이름, 하는 일(road.css의 .lt) */
export const giftCards = (R: TripRun, kit: TripKit, view: GrowthView, ids: readonly string[]) =>
  ids
    .map((id, i) => {
      const g = R.gift(id) as TripGift;
      return `<button type="button" class="lt ${g.fine ? 'fine' : ''}${g.fork ? ' forked' : ''}" data-v="${id}"><span class="pic">${ink('splat', i)}${g.fine ? ink('splat', i + 1, '', 'more') : ''}${kit.giftIcon(id)}</span><span class="tx"><b class="nm">${ink('stroke', i + 1)}<span>${g.name}</span></b>${g.fork ? `<small class="from">${R.rules.skills[g.skill!].name}</small>` : ''}${giftGrowth(R, kit, view, g)}</span></button>`;
    })
    .join('');

/** 판의 끝: 떠날 때와 지금, 남는 것과 사라지는 것 */
export function growthEnd(R: TripRun, kit: TripKit, view: GrowthView & Pick<RunView, 'status' | 'end'>) {
  const box = document.createElement('section');
  box.className = 'gw-end';
  const { gear, gains = {} } = view.end ?? {};
  const won = view.status === 'won';
  const mates = crewIn(view).slice(1);
  const say = (g: Growth) => (g.was === g.now && g.hits === g.hitsWas ? `<b>${hit(g.now, g.hits)}</b>` : arrow(hit(g.was, g.hitsWas), hit(g.now, g.hits)));
  const stay = [
    ...(gear ?? []).map((g) => `<span class="gw-gear">${gearPic(g)}${sealOf(g.grade, 'small')}<b>${g.name}</b></span>`),
    ...(won && gear ? mates.map((id) => `<span>${kit.face(id)}<b>조각 +1</b></span>`) : []),
    ...Object.entries(gains).flatMap(([id, n]) => (n > 0 ? [`<span class="up">${kit.face(id, 1)}<b>친밀도 +${n}</b></span>`] : [])),
  ];
  box.innerHTML = `${crewIn(view).map((who) => `<div class="gw-one">${kit.face(who)}<span>${growthOf(R.rules, view, who).map((g) => `<span class="gw-ch"><small>${g.name || g.label}</small>${say(g)}${g.more.map((c) => `<small class="gw-and">${c.word}</small>${arrow(c.was, c.now)}`).join('')}</span>`).join('')}</span></div>`).join('')}
    <div class="gw-keep"><h3>남는 것</h3><div class="way-bag">${stay.join('')}</div></div>
    ${view.bag.length ? `<div class="gw-gone"><h3>사라지는 것</h3><div>${view.bag.map((id) => `<span>${kit.giftIcon(id)}<b>${R.gift(id).name}</b></span>`).join('')}</div></div>` : ''}`;
  return box;
}
export { styled as growthStyle };
