import { TRIP_ART as Art } from './art';
import { STOREYS } from './guestScenes';
import { isGuest } from './guests';
import { GLYPH, load, maskAt, src } from './kit';
import type { TripRun } from './run';

/**
 * 랜드마크의 손님이 있는 전투에 서 있는 것들: 종탑과 우물은 그 사람의 칸 위, 과녁은 적의 발밑, 다른 모습의 얼굴은 칸 안에 있다.
 * 판은 먼저 끝까지 가 있으므로 사건을 따라 하나씩 바꾸고(bell, aim, well, form), 다 보인 뒤에 상태에 맞춘다(sync). 손님이 없는 판에서는 만들지 않는다.
 */
export type GuestMarks = ReturnType<typeof guestMarks>;
const P = (name: string) => maskAt(Art.guestSigns[name], 12, 6);
const PAGODA = maskAt(15, 12, 6);
const RETICLE = maskAt(28, 12, 6);
/** 우물의 물 높이(남은 차례 0~3): 위에서 잘라 낼 비율 */
const LEVELS = [1, 0.8, 0.6, 0];

export function guestMarks(R: TripRun, mates: readonly HTMLElement[], foes: readonly HTMLElement[], energy: HTMLElement) {
  const seven = R.s.party.some(h => Art.guests.indexOf(h.id) >= 6);
  const seat = (who: string) => mates.find((m) => m.dataset.hero === who)!;
  const flag = (el: Element, name: string, on: boolean) => void (el.classList.contains(name) !== on && el.classList.toggle(name, on));
  /** 그 자리에 있는 것. 처음 쓸 때 만든다 */
  function made(at: HTMLElement, cls: string, html: string, first = false) {
    let el = at.querySelector<HTMLElement>(`:scope > .${cls}`);
    if (!el) {
      el = document.createElement('span');
      el.className = cls;
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = html;
      if (first) at.prepend(el);
      else at.append(el);
    }
    return el;
  }
  const stand = (who: string, cls: string, p: string, on: boolean, cut: number) => {
    const at = seat(who);
    if (!on && !at.querySelector(`:scope > .${cls}`)) return null;
    const el = made(at, cls, `<i class="gp back" style="${p}"></i><i class="gp" style="${p}"></i><i class="gp full" style="${p}"></i>`);
    flag(el, 'on', on);
    const v = `inset(${(cut * 100).toFixed(1)}% 0 0 0)`;
    const full = el.lastElementChild as HTMLElement;
    if (full.style.clipPath !== v) full.style.clipPath = v;
    return el;
  };
  /** n층까지 불이 켜진 종탑. null이면 없다 */
  const bell = (who: string, n: number | null) => stand(who, 'gs-tower', PAGODA, n !== null, n ? STOREYS[n - 1] : 1);
  /** 물이 n번 남은 우물. 0이면 마른 채로 있다가 sync에서 사라진다 */
  const well = (who: string, n: number | null) => stand(who, 'gs-well', P('spring'), n !== null, LEVELS[n ?? 0]);
  let aimed = -1;
  /** i번 적의 발밑에 점이 n개인 과녁. i가 -1이면 걷는다 */
  function aim(i: number, n: number) {
    if (i !== aimed && aimed >= 0) foes[aimed].querySelectorAll('.gs-aim, .gs-dots').forEach((el) => flag(el, 'on', false));
    aimed = i;
    if (i < 0) return null;
    const art = foes[i].querySelector<HTMLElement>('.art')!;
    const el = made(art, 'gs-aim', `<i class="gp" style="${RETICLE}"></i>`, true);
    // 점은 적의 앞에, 예상 피해의 숫자 위에 선다
    const row = made(art, 'gs-dots', '<i></i>'.repeat(5));
    [...row.children].forEach((d, k) => flag(d, 'on', k < n));
    flag(el, 'on', true);
    flag(row, 'on', true);
    return el;
  }
  /** 얼굴 칸의 다른 모습 */
  const form = (who: string, other: boolean) => flag(seat(who), 'gs-other', other);
  /** 한 번 더 움직이는 사람 */
  const again = (who: string, on: boolean) => flag(seat(who), 'gs-again', on);

  for (const { id } of R.s.party) {
    if (!R.rules.heroes[id].skills.some((k) => R.rules.skills[k].form)) continue;
    const beast = made(seat(id).querySelector<HTMLElement>('.pic')!, 'gs-beast', '');
    void load(`${id}-great`).then(() => (beast.style.backgroundImage = `url(${src(`${id}-great`)})`));
  }
  return {
    bell,
    well,
    aim,
    form,
    again,
    sync(loose: ReadonlyMap<number, number>) {
      const f = R.fight!;
      let on = -1;
      let dots = 0;
      for (const h of R.s.party) {
        const fx = f.fx?.[h.id];
        const live = h.hp > 0 && !R.over;
        if (isGuest(h.id)) {
          bell(h.id, live && fx?.bell !== undefined ? fx.bell : null);
          well(h.id, live && fx?.well ? fx.well : null);
          form(h.id, !!fx?.guise);
          if (live && fx?.aim !== undefined && f.foes[fx.aim]?.hp > 0) [on, dots] = [fx.aim, fx.rounds ?? 0];
        }
        again(h.id, live && !!fx?.encore && !h.acted);
      }
      aim(on, dots);
      if (!seven) return;
      const fx = f.fx ?? {};
      const badge = (host: HTMLElement, kind: string, n: number, number = true) => {
        const key = 'gs-' + kind;
        if (!n || R.over) {
          host.querySelector(':scope > .' + key)?.remove();
          return;
        }
        const el = made(host, key, GLYPH[kind] + '<b></b>');
        const label = el.querySelector('b')!;
        if (number && label.textContent !== String(n)) label.textContent = String(n);
        return el;
      };
      const bank = fx.visitor_07?.bank ?? 0;
      const bag = badge(energy, 'bank', bank);
      if (bag) bag.style.scale = String(.86 + Math.min(bank, f.energy, 4) * .08);
      const mate = fx.visitor_11?.mate;
      const owner = mates.findIndex(m => m.dataset.hero === 'visitor_11');
      const other = mates.findIndex(m => m.dataset.hero === mate);
      mates.forEach((m, i) => {
        const h = R.s.party[i];
        badge(m, 'bud', h.hp ? fx[h.id]?.bud ?? 0 : 0);
        const cup = badge(m, 'join', Number(other >= 0 && (i === owner || i === other)), false);
        if (cup) {
          const end = i === Math.min(other, owner) ? mates[Math.max(other, owner)] : null;
          cup.style.setProperty('--tie', end ? (end.offsetLeft - m.offsetLeft) + 'px' : '0px');
        }
      });
      foes.forEach((foe, i) => {
        const n = fx.visitor_13?.pins?.[i];
        const arrow = badge(foe, 'pin', f.foes[i]?.hp && n ? loose.get(i) ?? n : 0);
        if (arrow) flag(arrow, 'ready', loose.has(i));
      });
    },
  };
}
