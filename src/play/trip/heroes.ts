import { buffText, foodIconUrl, loadFoodIcons } from '../../game/cooking';
import { heroEquip, heroPromote, type GearSlot, type HeroBook, type HeroPicks, type HeroRoster, runLunches } from '../../net/run';
import { TripError } from '../../net/trip';
import type { SfxKey } from '../../sound/catalog';
import { sound } from '../../sound/engine';
import type { TripSkill } from '../../game/tripRules';
import { TRIP_ART as Art } from './art';
import { bagPage, gearPic, readGear, wornBy, type BagPage, type GearStore } from './bag';
import { ink } from './ink';
import { load, markOf, numbersOf, sealOf, src, titled, tripKit, word } from './kit';
import { paint, rise, shake, stamp } from './motion';
import type { TripRun } from './run';
import css from './heroes.css?inline';

/**
 * 네 기술 원정의 편성(2026-12-29): 함께 갈 둘(team)과 한 사람(soul). 화면을 이끄는 것은 사람의 큰 그림이고 나머지는 먹과 가죽 위에 작게 놓는다.
 * 값은 모두 서버의 heroOpen이고, 바꾼 것은 서버가 돌려준 목록으로 다시 그린다. 가만히 있을 때 도는 것은 CSS의 transform과 opacity뿐이다.
 */
export interface HeroScreen {
  destroy(): void;
  /** 한 단계 뒤로. 첫 화면이면 false */
  back(): boolean;
}
export interface HeroScreenOptions {
  R: TripRun;
  book: HeroBook;
  /** 배경 그림 이름 */
  back: string;
  two?: readonly string[];
  /** 떠난다(거절은 TripError) */
  leave(two: readonly string[], food: string | null): Promise<void>;
  /** 쉼터의 동료 바꾸기: 이 사람들 가운데 둘만 고른다. 도시락과 한 사람 화면은 없다 */
  swap?: readonly string[];
  /** 첫 화면인지, 한 사람을 보고 있는지가 바뀌었다 */
  onPlace?(at: 'team' | 'soul'): void;
}

const TWO_KEY = 'trip-two';
/** 함께 떠난 사람들(최근 차례). 사람이 많을 때 얼굴 줄의 앞에 선다 */
const LATE_KEY = 'trip-late';
/** 이보다 많으면 최근에 함께 간 사람이 앞에 서고, 모두를 펼치는 단추가 나온다 */
const MANY = 6;
const ERRORS: Record<string, string> = {
  off: '지금은 떠날 수 없습니다.',
  'player is down': '쓰러져 있습니다.',
  'not enough shards': '조각이 모자랍니다.',
  'not enough scrap': '재료가 모자랍니다.',
  'bad piece': '짐이 바뀌었습니다.',
  'bad food': '도시락에 담을 음식이 없습니다.',
};
const FAILED = '서버에 닿지 못했습니다. 다시 해 주세요.';
const why = (e: unknown) => (e instanceof TripError && ERRORS[e.message]) || FAILED;

/** 띠에 꽂는 자리: 갈래와 이름. 다섯째는 필살기 */
const PLACES = [
  { act: 'attack', label: '공격' },
  { act: 'skill', label: '스킬' },
  { act: 'skill', label: '스킬' },
  { act: 'guard', label: '방어' },
] as const;
const GEAR = [
  { slot: 'weapon', label: '무기' },
  { slot: 'coat', label: '옷' },
  { slot: 'accessory', label: '악세서리' },
] as const;

/** 특성이 하는 일 한 줄 */
const TRAITS: Record<string, (n: number) => string> = {
  firstShield: (n) => `첫 차례 ${word('guard', n)}`,
  firstBoost: (n) => `첫 차례 ${word('boost', `+${n}`)}`,
  firstEnergy: (n) => `첫 차례 ${word('energy', `+${n}`)}`,
  guardShield: (n) => `방어할 때 ${word('guard', `+${n}`)}`,
  lowDamage: (n) => `체력 절반 이하 ${word('hit', `+${n}`)}`,
  attackDamage: (n) => `공격 ${word('hit', `+${n}`)}`,
  weakDamage: (n) => `약해진 적 ${word('hit', `+${n}`)}`,
  vsFire: (n) => `불붙은 적 ${word('hit', `+${n}`)}`,
  burnBreak: (n) => `불붙은 적 ${word('brk', `+${n}`)}`,
  extraBurn: (n) => `붙이는 불 ${word('burn', `+${n}`)}`,
  extraBoost: (n) => `공격 보정 ${word('boost', `+${n}`)}`,
  extraSummon: (n) => `부른 것 ${word('hit', `+${n}`)}`,
  diagnose: (n) => `위급한 사람 ${word('heal', `×${n / 100}`)}`,
  overflow: () => `넘친 회복만큼 ${word('guard', '')}`,
  extraCounter: (n) => `반격 ${word('counter', `+${n}`)}`,
  extraDrain: (n) => `흡수 ${word('drain', `+${n}%`)}`,
  extraShield: (n) => `주는 방패 ${word('guard', `+${n}`)}`,
  extraHeal: (n) => `주는 회복 ${word('heal', `+${n}`)}`,
  healShield: (n) => `회복할 때 ${word('guard', `+${n}`)}`,
  lowShield: (n) => `체력 절반 이하, 방어 ${word('guard', `+${n}`)}`,
  lead: (n) => `맨 먼저 때리면 ${word('brk', `+${n}`)}`,
  breakDmg: (n) => `끊는 기술 ${word('hit', `+${n}`)}`,
  delayDamage: (n) => `미루는 기술 ${word('hit', `+${n}`)}`,
  single: (n) => `한 명을 노린 기술 ${word('hit', `+${n}`)}`,
  skillDmg: (n) => `스킬 ${word('hit', `+${n}`)}`,
  tide: (n) => `둘째와 셋째 차례 ${word('hit', `+${n}`)}`,
  slowTide: (n) => `셋째와 다섯째 차례 ${word('hit', `+${n}`)}`,
  sketch: () => `앞사람의 타격을 밑그림으로 ${word('trace', '')}`,
  clearSap: () => `회복할 때 ${word('sap', '')} 털기`,
  clearSand: () => '회복할 때 모래 털기',
  clearWet: () => '회복할 때 젖음 털기',
  reclaim: () => '적의 흡혈 절반',
  extraPack: (n) => `쉼터 소모품 <b>+${n}</b>`,
  extraDoor: (n) => `갈림길 문 <b>+${n}</b>`,
};

export function heroScreen(root: ShadowRoot, options: HeroScreenOptions): HeroScreen {
  const { R, book } = options;
  const { name, short, face, stand, setMood } = tripKit(R, (id) => book.roster[id]?.name);
  const app = document.createElement('div');
  app.id = 'app';
  app.className = 'heroes';
  app.innerHTML = `<style>${css}</style><div id="back" aria-hidden="true"><img class="on" src="${src(options.back)}" alt=""></div><div id="veil" aria-hidden="true"></div><main id="screen"></main>`;
  app.style.setProperty('--paper', `url(${new URL(src('map/paper'), location.href).href})`);
  root.append(app);
  const screen = app.querySelector<HTMLElement>('#screen')!;
  const $ = <T extends Element = HTMLElement>(q: string, at: Element = screen) => at.querySelector<T>(q)!;
  const $$ = <T extends Element = HTMLElement>(q: string, at: Element = screen) => [...at.querySelectorAll<T>(q)];
  const play = (key: SfxKey) => sound.play(key);
  const off = new AbortController();
  let dead = false;
  const store: GearStore = { bag: null };
  void readGear(store).then(() => !dead && app.dataset.at === 'soul' && drawWorn());
  let bag: BagPage | null = null;
  /** 가진 요리. 서버가 도시락을 모르면 null이고 상자도 없다 */
  let dishes: Awaited<ReturnType<typeof runLunches>> | null = null;
  let food: string | null = null;
  const readLunch = () =>
    runLunches().then(
      (all) => {
        dishes = all;
        if (food && !all.some((d) => d.id === food)) food = null;
        if (!dead && app.dataset.at === 'team') drawLunch();
      },
      () => undefined,
    );
  loadFoodIcons();
  if (!options.swap) void readLunch();
  const saved = (key = TWO_KEY): string[] => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  /** 온 사람들. 여섯까지는 늘 같은 차례이고, 더 많으면 지금 고른 둘과 최근에 함께 간 사람이 앞에 선다. 화면을 연 동안에는 차례가 바뀌지 않는다 */
  const met = [...new Set([...R.rules.crew, ...Art.folk])].filter((id) => book.roster[id] && (!options.swap || options.swap.includes(id)));
  const people = met.length > MANY ? [...new Set([...(options.two?.length === 2 ? options.two : saved()), ...saved(LATE_KEY), ...met])].filter((id) => met.includes(id)) : met;
  /** 바꾼 편성은 book에 남아, 지도에 다녀와도 그대로다 */
  const keep = (roster: HeroRoster) => void (book.roster = roster);
  /** 서 있는 둘의 자리. 바꿔도 남은 사람은 제자리에 있다 */
  const pair: (string | null)[] = [null, null];
  const first = [...new Set([...(options.two?.length === 2 ? options.two : saved()), ...people])].filter((id) => people.includes(id));
  [pair[0], pair[1]] = [first[0] ?? null, first[1] ?? null];
  /** 다음에 비켜 줄 자리 */
  let older = 0;
  let rowAt = 0;

  // ── 함께 갈 둘 ──
  const seal = (id: string) => (book.roster[id].grade ? sealOf(book.roster[id].grade, 'small') : '');
  const plate = (id: string, n: number) => `${stand(id)}<b class="nm">${ink('stroke', n, '--c:var(--blood)')}<span>${titled(name(id))}</span>${seal(id)}</b>`;
  const mug = (id: string, n: number) => `<button type="button" class="mug" data-id="${id}" aria-pressed="false" aria-label="${name(id)}">${ink('stroke', n, '--c:var(--blood)', 'under')}${face(id)}${seal(id)}<span>${short(id)}</span></button>`;
  function team() {
    app.dataset.at = 'team';
    options.onPlace?.('team');
    screen.innerHTML = `<section class="team"><h1>${options.swap ? '동료 바꾸기' : '동료 원정'}</h1><div class="stage"><button type="button" class="fig f0"></button><button type="button" class="fig me" data-id="me" data-tone="me" aria-label="나">${stand('me')}<b class="nm">${ink('stroke', 2, '--c:var(--umber)')}<span>나</span></b></button><button type="button" class="fig f1"></button></div>
      <div class="deck">${ink('pool', 0, '', 'floor')}<div class="row" role="group" aria-label="동료">${people.map(mug).join('')}</div>
      <div class="leave"><p class="rec" role="status"></p>${met.length > MANY ? '<button type="button" class="every" aria-expanded="false">모두</button>' : ''}<button type="button" class="lunch" aria-label="도시락" aria-expanded="false" hidden></button><button type="button" class="go">${options.swap ? '바꾸기' : '떠나기'}</button></div></div></section>`;
    const row = $('.row');
    row.scrollLeft = rowAt;
    row.addEventListener('scroll', () => (rowAt = row.scrollLeft), { passive: true });
    // 마우스로도 옆으로 민다
    row.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || row.scrollWidth <= row.clientWidth) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY;
    });
    for (const b of $$<HTMLButtonElement>('.mug')) b.onclick = () => choose(b.dataset.id!);
    for (const b of $$<HTMLButtonElement>('.fig')) b.onclick = () => b.dataset.id && !options.swap && soul(b.dataset.id);
    $<HTMLButtonElement>('.go').onclick = () => void go();
    $<HTMLButtonElement>('.lunch').onclick = () => spreadLunch(!screen.querySelector('.dishes:not(.all)'));
    const every = screen.querySelector<HTMLButtonElement>('.every');
    if (every) every.onclick = () => spreadAll(!screen.querySelector('.dishes.all'));
    drawLunch();
    drawPair();
    rise($('.floor'), 300);
    $$('.fig > .nm').forEach((el, n) => paint(el, 240, 160 + n * 70));
  }
  function drawPair(came?: number) {
    for (const n of [0, 1] as const) {
      const el = $<HTMLButtonElement>(`.f${n}`);
      const id = pair[n];
      el.disabled = !id;
      if ((el.dataset.id ?? '') === (id ?? '')) continue;
      el.innerHTML = id ? plate(id, n) : '';
      if (!id) {
        delete el.dataset.id;
        continue;
      }
      el.dataset.id = el.dataset.tone = id;
      el.setAttribute('aria-label', name(id));
      if (came !== n) continue;
      setMood($('.pt', el), 'smile');
      void load(id).then(() => {
        if (dead || pair[n] !== id || !el.isConnected) return;
        $('.pt', el).animate([{ transform: `translateX(${n ? 14 : -14}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
        paint($('.nm', el), 240, 120);
      });
    }
    for (const b of $$('.mug')) {
      const on = pair.includes(b.dataset.id!);
      if (on && !b.classList.contains('on')) paint($('.under', b), 220);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    $<HTMLButtonElement>('.go').disabled = pair.includes(null);
  }
  function choose(id: string) {
    play('trip_pick');
    const at = pair.indexOf(id);
    if (at >= 0) {
      pair[at] = null;
      return drawPair();
    }
    const to = pair.includes(null) ? pair.indexOf(null) : older;
    pair[to] = id;
    older = 1 - to;
    drawPair(to);
  }
  /** 음식 그림은 묶음을 읽은 뒤에 뜬다 */
  const dish = (id: string) => {
    const at = document.createElement('img');
    at.alt = '';
    at.className = 'dish';
    const draw = (left: number) => {
      const url = foodIconUrl(id);
      if (url) at.src = url;
      else if (left && !dead) window.setTimeout(() => draw(left - 1), 80);
    };
    draw(60);
    return at;
  };
  /** 떠나기 옆의 상자: 담은 요리가 보인다 */
  function drawLunch(came = false) {
    const b = $<HTMLButtonElement>('.lunch');
    b.hidden = !dishes;
    const one = dishes?.find((d) => d.id === food);
    b.innerHTML = `${ink('face', 1, '', 'bed')}${markOf('lunchbox')}`;
    b.classList.toggle('full', !!one);
    b.setAttribute('aria-label', one ? `도시락 ${one.name}` : '도시락');
    if (!one) return;
    const at = dish(one.id);
    b.append(at);
    if (came) stamp(at, 240);
  }
  /** 펼친 천(요리나 모든 사람)을 걷는다 */
  function fold() {
    screen.querySelector('.dishes')?.remove();
    for (const b of $$('.leave [aria-expanded]')) b.setAttribute('aria-expanded', 'false');
  }
  /** 모든 사람을 한 장의 천에 펼친다. 고르는 동안 열려 있다 */
  function spreadAll(on: boolean) {
    play('ui_tab');
    fold();
    if (!on) return;
    $('.every').setAttribute('aria-expanded', 'true');
    const el = document.createElement('div');
    el.className = 'dishes cloth all';
    el.innerHTML = `<div class="plates" role="group" aria-label="모든 동료">${met.map(mug).join('')}</div>`;
    for (const b of el.querySelectorAll<HTMLButtonElement>('.mug')) b.onclick = () => choose(b.dataset.id!);
    $('.team').append(el);
    drawPair();
    paint(el, 220);
    el.querySelector<HTMLButtonElement>('.mug')?.focus({ preventScroll: true });
  }
  function spreadLunch(on: boolean) {
    play('ui_tab');
    fold();
    const b = $<HTMLButtonElement>('.lunch');
    b.setAttribute('aria-expanded', String(on));
    if (!on || !dishes) return;
    const el = document.createElement('div');
    el.className = 'dishes cloth';
    el.innerHTML = `<div class="plates" role="group" aria-label="도시락">${dishes.map((d) => `<button type="button" class="plate" data-id="${d.id}" aria-pressed="${d.id === food}">${ink('splat', 1, '', 'under')}<span class="tx"><b>${d.name}</b><small>${buffText(d.stat, d.pct)}</small></span><em>${d.count}</em></button>`).join('') || '<p class="none">가진 요리 없음</p>'}</div>`;
    for (const p of el.querySelectorAll<HTMLButtonElement>('.plate')) {
      p.querySelector('.under')!.after(dish(p.dataset.id!));
      p.onclick = () => {
        // 담은 것을 다시 누르면 비운다
        food = food === p.dataset.id ? null : p.dataset.id!;
        spreadLunch(false);
        play(food ? 'item_drop' : 'ui_click');
        drawLunch(true);
        b.focus({ preventScroll: true });
      };
    }
    $('.team').append(el);
    paint(el, 220);
    el.querySelector<HTMLButtonElement>('.plate')?.focus({ preventScroll: true });
  }
  async function go() {
    const two = pair.filter((id): id is string => !!id);
    const b = $<HTMLButtonElement>('.go');
    b.disabled = true;
    play('ui_click');
    try {
      localStorage.setItem(TWO_KEY, JSON.stringify(two));
      localStorage.setItem(LATE_KEY, JSON.stringify([...new Set([...two, ...saved(LATE_KEY)])].slice(0, MANY)));
    } catch {
      // 저장소를 못 쓰면 고른 것을 기억하지 않는다
    }
    try {
      await options.leave(two, food);
    } catch (e) {
      if (dead || !b.isConnected) return;
      $('.rec').innerHTML = `<span class="bad">${why(e)}</span>`;
      play('deny');
      b.disabled = false;
      if (e instanceof TripError && e.message === 'bad food') void readLunch();
    }
  }

  // ── 한 사람 ──
  let who = '';
  /** 펼친 자리. 없으면 넷과 필살기가 모두 보인다 */
  let open: number | null = null;
  let busy = false;
  const move = (id: string) => book.moves[id];
  /** 기본값(표에 없는 값은 0, 타수는 1) */
  const words = (id: string) => {
    const n = numbersOf(move(id).effect as Partial<TripSkill>);
    return n.all + n.main + n.rest;
  };
  const cost = (id: string) => {
    const n = (move(id).effect as Partial<TripSkill>).cost ?? 0;
    return n ? `<span class="cost" role="img" aria-label="기력 ${n}">${ink('tick').repeat(n)}</span>` : '';
  };
  const full = (id: string) => {
    const h = book.roster[id];
    return !!h.grade && h.cost > 0 && h.shards >= h.cost;
  };
  const seeing = (id: string) => !dead && who === id && app.dataset.at === 'soul';

  function soul(id: string) {
    play('ui_click');
    bag?.destroy();
    bag = null;
    who = id;
    open = null;
    app.dataset.at = 'soul';
    options.onPlace?.('soul');
    const all = ['me', ...people];
    const h = book.roster[id];
    screen.innerHTML = `<section class="soul" data-tone="${id}"><div class="body">${stand(id)}</div><div class="wash" aria-hidden="true">${ink('pool')}</div>
      <div class="worn">${GEAR.map(({ slot, label }, n) => `<button type="button" class="thing" data-slot="${slot}" aria-label="${label}" aria-pressed="false">${ink('face', n, '', 'bed')}<span></span></button>`).join('')}</div>
      <div class="bag" hidden></div><div class="page"><header><div class="who-is"><h2 class="nm">${ink('stroke', 1, '--c:var(--blood)')}<span>${titled(name(id))}</span></h2><div class="hearts" ${id === 'me' ? 'hidden' : ''} role="img" aria-label="하트 ${h.hearts}">${[0, 1, 2, 3].map((n) => `<span class="${n < h.hearts ? 'on' : ''}">♥</span>`).join('')}</div></div><div class="rank"></div></header>
      <div class="belt"><div class="strap" aria-hidden="true"></div><div class="loops"></div><div class="told"></div></div>
      <ul class="traits"></ul><p class="rec" role="status"></p></div>
      <button type="button" class="turn prev" aria-label="앞 사람">${ink('tick')}${ink('tick')}</button><button type="button" class="turn next" aria-label="다음 사람">${ink('tick')}${ink('tick')}</button></section>`;
    const turn = (by: number) => {
      const slot = bag && $('.thing[aria-pressed=true]').dataset.slot;
      soul(all[(all.indexOf(who) + by + all.length) % all.length]);
      if (slot) unpack(slot as GearSlot);
    };
    for (const b of $$<HTMLButtonElement>('.thing')) b.onclick = () => (play('ui_tab'), b.getAttribute('aria-pressed') === 'true' ? pack() : unpack(b.dataset.slot as GearSlot));
    drawWorn();
    $<HTMLButtonElement>('.prev').onclick = () => turn(-1);
    $<HTMLButtonElement>('.next').onclick = () => turn(1);
    drawRank();
    drawBelt();
    drawTraits();
    void load(id).then(() => {
      if (seeing(id)) $('.body .pt').animate([{ transform: 'translateX(-7%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
    paint($('.who-is .nm'), 260, 80);
    $$('.loop').forEach((el, n) => stamp(el, 180, 120 + n * 45));
  }
  /** 몸 옆의 장비 셋: 입은 것은 물건으로, 빈 자리는 흐린 표식으로 */
  function drawWorn(changed?: string) {
    for (const b of $$<HTMLButtonElement>('.thing')) {
      const slot = b.dataset.slot!;
      const g = wornBy(store, who, slot);
      b.disabled = !store.bag;
      b.classList.toggle('full', !!g);
      b.setAttribute('aria-label', `${GEAR.find((x) => x.slot === slot)!.label}${g ? ` ${g.name}` : ''}`);
      const at = $('span', b);
      at.innerHTML = g ? `${gearPic(g)}${sealOf(g.grade, 'small')}` : markOf(slot);
      if (slot === changed && g) stamp(at, 220);
    }
  }
  /** 천을 펼친다. 글이 있던 자리에 놓인다 */
  function unpack(slot: GearSlot) {
    if (!store.bag) return;
    bag?.destroy();
    app.dataset.at = 'bag';
    $('.page').hidden = true;
    $('.bag').hidden = false;
    for (const b of $$('.thing')) b.setAttribute('aria-pressed', String(b.dataset.slot === slot));
    bag = bagPage($('.bag'), { store, who, slot, face, name, why, onWorn: () => drawWorn(slot) });
  }
  function pack() {
    bag?.destroy();
    bag = null;
    app.dataset.at = 'soul';
    $('.bag').hidden = true;
    $('.page').hidden = false;
    for (const b of $$('.thing')) b.setAttribute('aria-pressed', 'false');
  }
  function drawRank() {
    const h = book.roster[who];
    const el = $('.rank');
    if (!h.grade) return void (el.innerHTML = '');
    const ready = full(who);
    el.innerHTML = `<button type="button" class="press ${ready ? 'ready' : ''}" ${ready ? '' : 'disabled'} aria-label="${h.grade}">${ready ? '<i class="halo" aria-hidden="true"></i>' : ''}${sealOf(h.grade)}</button>${h.cost ? `<small>조각 <b>${h.shards}</b> / ${h.cost}</small>` : h.shards ? `<small>조각 <b>${h.shards}</b></small>` : ''}`;
    $<HTMLButtonElement>('.press').onclick = () => ask();
  }
  function drawTraits() {
    $('.traits').innerHTML = book.roster[who].traits
      .map((id) => {
        const all = (Object.entries(move(id).effect) as [string, number][]).map(([key, n]) => TRAITS[key]?.(n)).filter(Boolean);
        return `<li><b>${move(id).name}</b><span>${all.map((t, i) => `<span>${t}${i < all.length - 1 ? ',' : ''}</span>`).join(' ')}</span></li>`;
      })
      .join('');
  }
  const line = (id: string, tag = '') => `<span class="ln1">${tag && `<small>${tag}</small>`}<b>${move(id).name}</b>${cost(id)}</span><span class="ws">${words(id)}</span>`;
  function drawBelt() {
    const h = book.roster[who];
    $('.loops').innerHTML = `${PLACES.map(({ label }, n) => `<button type="button" class="loop" data-n="${n}" aria-label="${label} ${move(h.skills[n]).name}" aria-expanded="false">${markOf(h.skills[n])}</button>`).join('')}${h.special ? `<span class="loop last">${markOf(h.special)}</span>` : '<span class="loop last none"></span>'}`;
    for (const b of $$<HTMLButtonElement>('button.loop')) b.onclick = () => unfold(+b.dataset.n!);
    drawTold();
  }
  function unfold(n: number) {
    play('ui_tab');
    open = open === n ? null : n;
    drawTold();
    $$('.told > *').forEach((el, i) => paint(el, 200, i * 40));
  }
  function drawTold() {
    const h = book.roster[who];
    const told = $('.told');
    $$('.loop').forEach((b, n) => {
      b.classList.toggle('off', open !== null && open !== n);
      if (n < 4) b.setAttribute('aria-expanded', String(open === n));
    });
    told.classList.toggle('many', open !== null);
    if (open === null) {
      told.innerHTML = `${PLACES.map(({ label }, n) => `<button type="button" class="tell" data-n="${n}" tabindex="-1">${line(h.skills[n], label)}</button>`).join('')}${h.special ? `<div class="tell">${line(h.special, '필살기')}</div>` : ''}`;
      for (const b of $$<HTMLButtonElement>('button.tell')) b.onclick = () => unfold(+b.dataset.n!);
      return;
    }
    const at = open;
    const { act } = PLACES[at];
    const known = h.learned.filter((id) => move(id).act === act);
    const more = Object.values(book.moves).filter((m) => m.hero === who && m.act === act && m.pos <= 8).length - known.length;
    told.innerHTML = `${known.map((id) => `<button type="button" class="spare ${h.skills[at] === id ? 'on' : ''}" data-id="${id}" aria-pressed="${h.skills[at] === id}">${markOf(id)}<span class="tx">${line(id)}</span></button>`).join('')}${more > 0 ? `<div class="rings">${'<i></i>'.repeat(more)}</div>` : ''}`;
    for (const b of $$<HTMLButtonElement>('.spare')) b.onclick = () => void carry(at, b.dataset.id!);
  }
  async function carry(at: number, id: string) {
    if (busy) return;
    const old = book.roster[who].skills;
    if (old[at] === id) return unfold(at);
    // 다른 칸에 있던 것이면 둘을 맞바꾼다
    const next = old.map((x, n) => (n === at ? id : x === id ? old[at] : x)) as unknown as HeroPicks;
    const me = who;
    const before = book.roster;
    busy = true;
    // 먼저 바뀐 모습으로 그리고, 서버가 거절하면 되돌린다
    keep({ ...before, [me]: { ...before[me], skills: next } });
    open = null;
    play('equip');
    $('.rec').textContent = '';
    drawBelt();
    stamp($$('.loop')[at], 200);
    try {
      keep(await heroEquip(me, next));
    } catch (e) {
      keep(before);
      if (seeing(me)) {
        drawBelt();
        refuse(e);
      }
    }
    busy = false;
  }
  function refuse(e: unknown) {
    $('.rec').innerHTML = `<span class="bad">${why(e)}</span>`;
    play('deny');
  }

  // ── 봉인을 올린다 ──
  function ask() {
    if (busy || !full(who)) return;
    play('ui_click');
    const h = book.roster[who];
    const next = book.ranks[h.level + 1];
    void load('seals-big');
    $('.rank').innerHTML = `<div class="sure"><span class="to">${sealOf(h.grade!)}${ink('tick')}${sealOf(next.label)}</span><small>조각 <b>${h.cost}</b></small><span class="yn"><button type="button" class="br main yes">${ink('stroke', 0)}<span>올리기</span></button><button type="button" class="br no">${ink('stroke', 3)}<span>그만</span></button></span></div>`;
    $<HTMLButtonElement>('.yes').onclick = () => void promote();
    $<HTMLButtonElement>('.no').onclick = () => {
      play('ui_click');
      drawRank();
      $<HTMLButtonElement>('.press').focus({ preventScroll: true });
    };
    $<HTMLButtonElement>('.yes').focus({ preventScroll: true });
  }
  async function promote() {
    busy = true;
    const id = who;
    const was = book.roster[id].grade!;
    for (const b of $$<HTMLButtonElement>('.sure button')) b.disabled = true;
    try {
      keep(await heroPromote(id, was));
      if (seeing(id)) await rite(was, book.roster[id].grade!);
    } catch (e) {
      if (seeing(id)) refuse(e);
    }
    busy = false;
    if (!seeing(id)) return;
    drawRank();
    drawBelt();
    drawTraits();
  }
  /** 1.2초: 옛 봉인에 금이 가고 깨져 흩어지면 새 봉인이 눌린다 */
  async function rite(was: string, now: string) {
    const place = $('.soul');
    const el = document.createElement('div');
    el.className = 'rite';
    const cuts = ['0 0, 58% 0, 44% 46%, 0 38%', '58% 0, 100% 0, 100% 42%, 44% 46%', '0 38%, 44% 46%, 30% 100%, 0 100%', '44% 46%, 72% 100%, 30% 100%', '44% 46%, 100% 42%, 100% 100%, 72% 100%'];
    el.innerHTML = `<i class="dim"></i><div class="spot">${ink('splat', 1, '--c:var(--clot)', 'burst')}<div class="old">${cuts.map((p) => `<span style="clip-path:polygon(${p})">${sealOf(was, 'big')}</span>`).join('')}</div><div class="new">${sealOf(now, 'big')}</div></div>`;
    place.append(el);
    setMood($('.body .pt'), 'smile');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const act = (q: Element, frames: Keyframe[], from: number, to: number, easing = 'linear') => q.animate(calm ? frames.map(({ opacity = 1, offset }) => ({ opacity, offset })) : frames, { delay: from, duration: to - from, easing, fill: 'both' });
    act($('.dim', el), [{ opacity: 0 }, { opacity: 1 }], 0, 160);
    act($('.old', el), [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 0, 180, 'cubic-bezier(.2,.8,.3,1)');
    const fly = [[-70, -50, -34], [66, -62, 28], [-58, 74, -22], [6, 96, 14], [78, 50, 40]];
    $$('.old > span', el).forEach((s, n) => {
      const [x, y, r] = fly[n];
      act(s, [{ transform: 'none', opacity: 1 }, { transform: `translate(${x * 0.05}%, ${y * 0.05}%)`, opacity: 1, offset: 0.35 }, { transform: `translate(${x * 1.5}%, ${y * 1.7}%) rotate(${r * 2}deg)`, opacity: 0 }], 260, 700, 'cubic-bezier(.4,0,.8,.6)');
    });
    act($('.new', el), [{ transform: 'scale(2.6) rotate(-9deg)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], 640, 840, 'cubic-bezier(.5,0,.9,.5)');
    act($('.burst', el), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 800, 940, 'cubic-bezier(.1,.9,.2,1)');
    play('strike_stone');
    window.setTimeout(() => !dead && play('trip_crack'), 300);
    window.setTimeout(() => {
      if (dead || !place.isConnected) return;
      play('forge_success');
      if (!calm) shake($('.body', place), 1.4);
    }, 800);
    await act(el, [{ opacity: 1 }, { opacity: 0 }], 1040, 1200).finished.catch(() => undefined);
    el.remove();
  }

  // ── 자판과 뒤로 ──
  const back = () => {
    if (screen.querySelector('.dishes')) {
      const last = $('.leave [aria-expanded=true]');
      play('ui_tab');
      fold();
      last.focus({ preventScroll: true });
      return true;
    }
    if (app.dataset.at === 'team') return false;
    if (bag) {
      if (bag.back()) return true;
      const last = $('.thing[aria-pressed=true]');
      play('ui_click');
      pack();
      last.focus({ preventScroll: true });
      return true;
    }
    play('ui_click');
    if (open !== null) {
      open = null;
      drawTold();
      return true;
    }
    team();
    ($$('.fig').find((el) => el.dataset.id === who) ?? $$('.mug').find((el) => el.dataset.id === who))?.focus({ preventScroll: true });
    return true;
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !back()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    { capture: true, signal: off.signal },
  );
  // 나머지는 초점이 어디에 있든 shell.ts가 보낸다
  root.addEventListener(
    'trip-key',
    (event) => {
      const e = (event as CustomEvent<KeyboardEvent>).detail;
      if (bag && e.key.startsWith('Arrow')) {
        e.preventDefault();
        return bag.step(e.key);
      }
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!by) return;
      if (app.dataset.at === 'soul') return void $<HTMLButtonElement>(by > 0 ? '.next' : '.prev').click();
      const mugs = $$(screen.querySelector('.dishes.all') ? '.all .mug' : '.row .mug');
      const at = mugs.indexOf(root.activeElement as HTMLElement);
      const to = mugs[at < 0 ? (by > 0 ? 0 : mugs.length - 1) : (at + by + mugs.length) % mugs.length];
      to.focus({ preventScroll: true });
      to.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    { signal: off.signal },
  );

  for (const n of ['marks', 'marks-more', 'states', 'faces', 'seals', 'seals-small']) void load(n);
  team();
  return {
    back,
    destroy() {
      dead = true;
      bag?.destroy();
      off.abort();
      app.remove();
    },
  };
}
