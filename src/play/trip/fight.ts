import { sound } from '../../sound/engine';
import type { SfxKey } from '../../sound/catalog';
import type { TripEvent, TripFoe } from '../../game/tripRules';
import { aimAlly, aimFoe, aimHurt } from './aim';
import { TRIP_ART as Art } from './art';
import { cell, COMMANDS, commandsOf, GLYPH, load, src, type TripKit } from './kit';
import type { TripRun } from './run';

/**
 * 전투 화면(2026-12-27 ui.ts에서 나눔): 적, 사람 셋, 지금 고른 사람의 명령 넷. 규칙은 TripRun에게만 묻는다.
 * 고른 것은 바로 적용되고 명령 줄은 다음 사람으로 넘어간다. 움직임은 그 뒤를 따라가며, 다시 누르면 남은 움직임을 건너뛴다.
 * 움직임은 transform과 opacity만 쓰고 끝나면 스스로 치운다. 아무것도 누르지 않으면 하는 일이 없다.
 */
export interface FightHost {
  R: TripRun;
  app: HTMLElement;
  screen: HTMLElement;
  /** 큰 기술과 군주의 등장이 나오는 곳 */
  cut: HTMLElement;
  kit: TripKit;
  calm: MediaQueryList;
  /** 창이 닫힐 때 함께 끊긴다 */
  signal: AbortSignal;
  /** 자판(shell.ts가 보내는 trip-key)이 오는 곳 */
  root: ShadowRoot;
  /** 싸움이 끝나고 움직임도 다 보였다 */
  over(): Promise<void> | void;
}
export interface FightScreen {
  size(): void;
  close(): void;
}

const FX: Record<string, string> = { cut: 'slash', flurry: 'slash', pour: 'fire', hammer: 'thud', forge: 'thud', point: 'star', dose: 'ice', meteor: 'star', ray: 'star', pick: 'ice', gale: 'ice', rope: 'thud', pan: 'thud', flame: 'fire' };
export const LORD = 'minotaur';
/** 같은 명령을 이보다 빨리 다시 누르면 다음 사람에게 넘기지 않는다 */
const TWICE_MS = 280;
const STILL = { transform: 'none' };

interface Pick {
  /** 기술이나 아이템 */
  id: string;
  item?: boolean;
  /** 적 번호나 사람 */
  at?: number | string;
}

/** 무리의 자리: 가로 자리와 바닥에서 들린 높이(둘 다 들판의 비율), 한 몸이 쓸 수 있는 너비와 높이 */
const TALL_SPOTS: [number, number][][] = [[[0.5, 0.12]], [[0.29, 0.3], [0.7, 0.06]], [[0.22, 0.47], [0.78, 0.38], [0.5, 0.01]]];
const WIDE_SPOTS: [number, number][][] = [[[0.48, 0.04]], [[0.27, 0.1], [0.72, 0.03]], [[0.17, 0.05], [0.5, 0.13], [0.83, 0.03]]];
const TALL_ROOM = [[0.84, 0.6], [0.58, 0.42], [0.48, 0.32]];
const WIDE_ROOM = [[0.6, 0.62], [0.46, 0.56], [0.33, 0.5]];

/** line: 군주를 보고 한마디 하는 사람. fresh: 막 들어왔는지(이어 하기면 아니다) */
export function fightScreen({ R, app, screen, cut, kit, calm, signal, root, over }: FightHost, line: string | null, fresh: boolean): FightScreen {
  const { name, icon, giftIcon, itemIcon, face, bust, setMood, low, words } = kit;
  const $ = <T extends Element = HTMLElement>(q: string, at: Element = screen) => at.querySelector<T>(q)!;
  const $$ = <T extends Element = HTMLElement>(q: string, at: Element = screen) => [...at.querySelectorAll<T>(q)];
  const play1 = (key: SfxKey) => sound.play(key);
  const f0 = R.fight!;
  const boss = f0.kind === 'boss';
  const elite = f0.kind === 'elite';
  const party = R.s.party;
  const ends = new AbortController();
  const stop = AbortSignal.any([signal, ends.signal]);
  const gone = () => stop.aborted;

  // ── 시간: 누르면 남은 움직임을 건너뛴다. 닫힌 뒤에는 이어지지 않는다 ──
  let hurry = false;
  const waits = new Set<{ r: () => void; t: number }>();
  const wait = (ms: number) =>
    new Promise<void>((r) => {
      if (gone()) return;
      if (hurry) return r();
      const e = { r, t: window.setTimeout(() => (waits.delete(e), r()), ms * (calm.matches ? 0.6 : 1)) };
      waits.add(e);
    });
  const skip = () => {
    hurry = true;
    for (const e of waits) {
      clearTimeout(e.t);
      e.r();
    }
    waits.clear();
  };

  let busy = false;
  /** 적이 움직이는 중: 누르면 건너뛰기만 한다 */
  let theirs = false;
  let queued: 'end' | Pick | null = null;
  let cur = '';
  let aim: number | null = null;
  /** 받을 사람을 고르는 중인 것 */
  let pending: (Pick & { at: string }) | null = null;
  let list = false;
  let last = { slot: -1, t: 0 };
  let skipped = false;

  const hero = (id: string) => R.s.party.find((p) => p.id === id)!;
  const alive = (i: number) => R.fight!.foes[i]?.hp > 0;
  const foeNow = () => (aim !== null && alive(aim) ? aim : aimFoe(R));
  const aimAt = (foe: TripFoe) => {
    const c = R.fight!.cover;
    if (c && hero(c).hp > 0) return c;
    return foe.at && hero(foe.at).hp > 0 ? foe.at : R.up()[0]?.id;
  };
  const skillsOf = (id: string) => commandsOf(R, id);
  const canMove = (id: string) => skillsOf(id).some((k) => R.canUse(k));
  /** 다음에 움직일 사람: 지금 사람부터 차례로 */
  function nextOf(from: string) {
    const i = party.findIndex((p) => p.id === from);
    const ring = [0, 1, 2].map((n) => R.s.party[(i + n) % 3]);
    return (ring.find((p) => canMove(p.id)) ?? ring.find((p) => p.hp > 0 && !p.acted) ?? ring.find((p) => p.hp > 0) ?? ring[0]).id;
  }
  /** 이번 차례에 더 할 것이 있는지. 기력을 채우는 아이템으로 움직일 수 있는 사람도 센다 */
  function more() {
    if (R.s.party.some((p) => canMove(p.id))) return true;
    const extra = Math.max(0, ...R.items().filter((it) => it.energy && R.canItem(it.id)).map((it) => it.energy));
    return !!extra && R.s.party.some((p) => p.hp > 0 && !p.acted && skillsOf(p.id).some((k) => R.skill(k).cost <= R.fight!.energy + extra));
  }

  // ── 그리기 ──
  const pips = (left: number, all: number) => `<span class="pips">${GLYPH.brk}${Array.from({ length: all }, (_, i) => `<i class="${i < left ? '' : 'off'}"></i>`).join('')}</span>`;
  function plan(foe: TripFoe): [string, string] {
    if (foe.hp <= 0) return ['', ''];
    if (foe.broken) return ['off', '<b>휘청</b>'];
    const m = R.moveOf(foe);
    const n = R.power(foe);
    if (m.t === 'big') return ['big', `<span class="blow">${GLYPH.big}<b>${n}</b>${face(aimAt(foe))}</span>${pips(foe.brk, m.brk ?? 0)}`];
    if (m.t === 'hit') return ['', `${GLYPH.hit}<b>${n}${(m.hits ?? 1) > 1 ? `×${m.hits}` : ''}</b>${face(aimAt(foe))}`];
    if (m.t === 'all') return ['', `${GLYPH.all}<b>${n}</b><span class="all">${R.up().map((p) => face(p.id)).join('')}</span>`];
    return ['soft', `${GLYPH[m.t]}<b>${m.t === 'guard' ? m.shield : `+${m.n}`}</b>`];
  }
  /** 이 사람이 이번에 맞을 피해(방패를 뺀 값) */
  function coming(id: string) {
    let n = 0;
    for (const i of R.foes()) {
      const e = R.fight!.foes[i];
      if (e.broken || !e.dmg) continue;
      const m = R.moveOf(e);
      if (m.t === 'all' || aimAt(e) === id) n += R.power(e) * (m.hits ?? 1);
    }
    return Math.max(0, n - hero(id).shield);
  }
  const drawn = new WeakMap<Element, string>();
  const set = (el: Element, html: string) => {
    if (drawn.get(el) === html) return;
    drawn.set(el, html);
    el.innerHTML = html;
  };
  const flag = (el: Element, cls: string, on: unknown) => {
    if (el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on);
  };
  const tags = (all: [string, number | string][]) =>
    all
      .filter(([, n]) => n !== 0)
      .map(([g, n]) => `<span class="w-${g}">${GLYPH[g]}${n}</span>`)
      .join('');

  const plain = R.items().length > 0;
  const slots = plain ? 4 : 3;
  const LORD_BAR = `<div class="lordbar"><b>${R.rules.foes[f0.foes[0].kind].name}</b><div class="hp"><i></i><em></em></div><div class="tags"></div></div><div class="plan"></div>`;
  screen.innerHTML = `<section class="fight ${boss ? 'boss' : elite ? 'elite' : ''}"><div class="field">${f0.foes
    .map((e, i) => `<div class="foe" data-foe="${i}" role="button" tabindex="-1" aria-label="${R.rules.foes[e.kind].name}"><div class="art"><img src="${src(`foe-${e.kind}`)}" alt="" draggable="false"><div class="spot"></div></div>${boss ? '' : `<div class="plan"></div><div class="base"><b>${R.rules.foes[e.kind].name}</b><div class="hp"><i></i><em></em></div><div class="tags"></div></div>`}</div>`)
    .join('')}</div>${boss ? LORD_BAR : ''}
    <div class="hud"><div class="mates">${party.map((h) => `<button class="mate" data-hero="${h.id}" aria-label="${name(h.id)}"><span class="pic">${bust(h.id)}${h.id === 'me' ? face('me') : ''}</span><span class="nm">${name(h.id)}</span><span class="in"></span><span class="hp"><i></i><em></em></span><span class="tags"></span><span class="spot"></span></button>`).join('')}</div>
      <div class="en" role="status"></div>
      <div class="cmds n${slots}">${COMMANDS.slice(0, slots).map((_, i) => `<button class="cmd" data-slot="${i}"></button>`).join('')}</div>
      <button class="go end">차례 마치기</button>
      <div class="list" hidden></div></div></section>`;
  const foes = $$('.foe');
  const mates = $$('.mate');
  const cmds = $$('.cmd');
  const energy = $('.en');
  const pack = $('.list');
  const bodyOf = (i: number) => (boss && !i ? $('.lordbar') : $('.base', foes[i]));

  /** 고른 사람, 명령, 기력. 고른 것을 낸 때 바로 바뀐다 */
  function board() {
    if (!cur || hero(cur).hp <= 0) cur = nextOf(cur || party[0].id);
    const f = R.fight!;
    const off = theirs || !!R.over;
    mates.forEach((b, i) => {
      const h = R.s.party[i];
      flag(b, 'on', !off && !pending && h.id === cur);
      flag(b, 'acted', h.acted);
      flag(b, 'may', pending && mayTake(h.id));
      flag(b, 'to', pending?.at === h.id);
    });
    const ids = skillsOf(cur);
    cmds.forEach((b, i) => {
      const id = ids[i];
      if (i === 3) {
        const left = R.items().reduce((n, it) => n + R.left(it.id), 0);
        set(b, `${itemIcon(R.items()[0].id)}<span class="t"><b>${COMMANDS[3]}</b><small class="n">${left}</small></span>`);
        flag(b, 'no', off || !left || f.used);
        flag(b, 'on', list || pending?.item);
        return;
      }
      const k = R.skill(id);
      const can = !off && R.canUse(id);
      set(b, `${icon(id)}<span class="t"><b>${COMMANDS[i]}</b><small>${k.name}</small><span class="ws">${words(id)}</span></span><u>${k.cost}</u>`);
      flag(b, 'no', !can);
      b.setAttribute('aria-disabled', String(!can));
      flag(b, 'on', pending?.id === id);
    });
    const all = Math.max(R.rules.cfg.energy, f.energy);
    set(energy, `<b>${f.energy}</b><span>${Array.from({ length: all }, (_, i) => `<i class="${i < f.energy ? '' : 'off'}"></i>`).join('')}</span>`);
    energy.setAttribute('aria-label', `기력 ${f.energy}`);
    drawList();
  }
  const mayTake = (id: string) => hero(id).hp > 0 && (!pending?.item || R.canItem(pending.id, id));
  function drawList() {
    pack.hidden = !list;
    if (!list) return;
    const bag = R.s.gifts;
    set(
      pack,
      `${R.items()
        .map((it, i) => {
          const can = !theirs && (it.heal ? R.up().some((p) => R.canItem(it.id, p.id)) : R.canItem(it.id));
          return `<button class="use ${can ? '' : 'no'}" data-item="${i}" aria-disabled="${!can}">${itemIcon(it.id)}<b>${it.name}</b><span class="w w-${it.heal ? 'heal' : 'energy'}">${it.heal ? `${GLYPH.heal}체력 ${it.heal}%` : `${GLYPH.energy}기력 +${it.energy}`}</span><em>${R.left(it.id)}</em></button>`;
        })
        .join('')}${bag.length ? `<div class="held">${bag.map((g) => `<div>${giftIcon(g)}<b>${R.gift(g).name}</b><span>${R.gift(g).text}</span></div>`).join('')}</div>` : ''}`,
    );
  }
  /** 적과 체력, 상태. 움직임을 다 보인 뒤에 맞춘다 */
  function bodies() {
    const f = R.fight!;
    const target = R.over ? null : foeNow();
    const many = R.foes().length > 1;
    foes.forEach((b, i) => {
      const e = f.foes[i];
      const [cls, html] = plan(e);
      const p = planOf(i);
      if (p.dataset.c !== cls) {
        p.dataset.c = cls;
        p.className = `plan ${cls}`;
      }
      set(p, html);
      flag(b, 'down', e.hp <= 0);
      flag(b, 'stun', e.broken && e.hp > 0);
      flag(b, 'aim', many && target === i);
      const base = bodyOf(i);
      hpBar(base, e.hp, e.max, String(e.hp));
      set($('.tags', base), tags([['guard', e.shield], ['mark', e.mark ? '' : 0], ['burn', e.burn], ['weak', e.weak], ['up', e.up]]));
    });
    mates.forEach((b, i) => {
      const h = R.s.party[i];
      const hit = R.over ? 0 : coming(h.id);
      flag(b, 'dead', h.hp <= 0);
      setMood($('.pt', b), low(h) ? 'sad' : '');
      hpBar(b, h.hp, h.max, `${h.hp}/${h.max}`);
      flag($('.hp', b), 'low', low(h));
      const inn = $('.in', b);
      set(inn, hit && h.hp > 0 ? `−${hit}` : '');
      flag(inn, 'fatal', hit >= h.hp);
      set($('.tags', b), tags([['guard', h.shield], ['boost', h.boost ? `+${h.boost}` : 0], ['cover', f.cover === h.id ? '' : 0]]));
    });
  }
  const planOf = (i: number) => (boss && !i ? $('.fight > .plan') : $('.plan', foes[i]));
  const hpBar = (el: HTMLElement, v: number, max: number, text: string) => {
    $('.hp i', el).style.transform = `scaleX(${v / max})`;
    $('.hp em', el).textContent = text;
  };
  const draw = () => {
    bodies();
    board();
  };

  /** 적의 크기와 자리. 군주는 화면을 거의 다 쓰고, 강적은 들판 몬스터의 1.4배쯤이다. 그림의 본디 크기를 넘지 않는다 */
  function size() {
    const W = app.clientWidth;
    const all = app.clientHeight;
    const field = $('.field');
    const H = field.clientHeight;
    const tall = W < 700;
    const art = f0.foes.map((e) => Art.foes[e.kind] ?? [1, 1, 1]);
    const hudH = all - H;
    const place = (i: number, h: number, x: number, lift: number) => {
      const b = foes[i];
      const a = $('.art', b);
      const wide = (h * art[i][0]) / art[i][1];
      a.style.height = `${Math.round(h)}px`;
      a.style.width = `${Math.round(wide)}px`;
      b.style.left = `${Math.round(W * x - wide / 2)}px`;
      b.style.bottom = `${Math.round(lift)}px`;
    };
    if (boss) {
      const low1 = all < 500;
      const top = low1 ? 8 : tall ? 76 : 40;
      const sink = low1 ? 14 : 44;
      const h = Math.min(art[0][1], all - hudH - top + sink, ((tall ? 1.04 : 0.8) * W * art[0][1]) / art[0][0]);
      place(0, h, tall ? 0.52 : 0.54, -sink);
      // 할 일은 얼굴과 뿔을 비켜 머리 왼쪽에. 좁거나 낮은 화면에서는 이름 아래(style.css)
      const p = planOf(0);
      p.style.left = tall || low1 ? '' : `${Math.round(W * 0.54 - (h * art[0][0]) / art[0][1] / 2)}px`;
      p.style.top = tall || low1 ? '' : `${Math.round(top + h * 0.17)}px`;
      return;
    }
    const n = elite ? 2 : f0.foes.length;
    const [mw, mh] = (tall ? TALL_ROOM : WIDE_ROOM)[n - 1];
    const fits = (i: number, a = mw, b = mh) => Math.min((a * W * art[i][1]) / art[i][0], b * H, art[i][1]);
    const u = Math.min(460, ...art.map((a, i) => fits(i) / a[2]));
    const spots = elite ? (f0.foes.length > 1 ? (tall ? [[0.45, 0.3], [0.79, 0.01]] : [[0.4, 0.02], [0.82, 0.1]]) : [[tall ? 0.5 : 0.48, 0.04]]) : (tall ? TALL_SPOTS : WIDE_SPOTS)[n - 1];
    f0.foes.forEach((_, i) => {
      const h = u * art[i][2];
      const [x, lift] = spots[i];
      const big = elite && !i ? Math.min(h * 1.4, fits(i, tall ? 0.94 : 0.62, tall ? 0.66 : 0.74), H - 96) : h;
      // 할 일 표시가 오른쪽 위 단추와 겹치지 않게
      place(i, big, x, Math.max(52, Math.min(lift * H + 52, H - big - (tall ? 122 : 74))));
      foes[i].style.zIndex = String(10 - Math.round(lift * 10));
    });
  }

  // ── 누르기 ──
  /** 명령 하나(0 공격, 1 스킬, 2 방어, 3 아이템) */
  function press(slot: number) {
    if (R.over || slot >= slots) return;
    if (theirs) return skip();
    const now = performance.now();
    if (slot === last.slot && now - last.t < TWICE_MS) return;
    last = { slot, t: now };
    if (slot === 3) {
      if (pending?.item) return submit(pending);
      pending = null;
      list = !list;
      play1('ui_click');
      return board();
    }
    list = false;
    const id = skillsOf(cur)[slot];
    if (!R.canUse(id)) {
      pending = null;
      play1('deny');
      return board();
    }
    if (R.skill(id).to !== 'ally') return submit({ id });
    if (pending?.id === id) return submit(pending);
    pending = { id, at: aimAlly(R, id) };
    play1('ui_click');
    board();
  }
  function useItem(i: number) {
    const it = R.items()[i];
    if (!it || theirs) return;
    const who = it.heal ? aimHurt(R) : undefined;
    if (!R.canItem(it.id, who)) return play1('deny');
    list = false;
    if (!who) return submit({ id: it.id, item: true });
    pending = { id: it.id, item: true, at: who };
    play1('ui_click');
    board();
  }
  function choose(id: string) {
    if (theirs || hero(id).hp <= 0) return;
    if (pending) {
      if (mayTake(id)) submit({ ...pending, at: id });
      return;
    }
    list = false;
    cur = id;
    play1('ui_click');
    board();
  }
  screen.addEventListener(
    'pointerdown',
    (e) => {
      // 건너뛰려고 누른 것이 그 자리의 단추까지 누르지 않게 한다
      skipped = theirs || !!cut.className;
      if (skipped) skip();
      const at = e.target as Element;
      const foe = at.closest<HTMLElement>('.foe');
      if (foe && alive(+foe.dataset.foe!)) aim = +foe.dataset.foe!;
      if (foe && !busy) bodies();
      if (!at.closest('.hud') && (pending || list)) {
        pending = null;
        list = false;
        board();
      }
    },
    { signal: stop },
  );
  screen.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest<HTMLElement>('.cmd, .mate, .end, .use');
      if (!b || (skipped && (e as MouseEvent).detail > 0)) return;
      if (b.dataset.slot) press(+b.dataset.slot);
      else if (b.dataset.hero) choose(b.dataset.hero);
      else if (b.dataset.item) useItem(+b.dataset.item);
      else submit('end');
    },
    { signal: stop },
  );
  // 자판: 1~4 명령, Tab 다음 사람, 화살표 상대, Space 차례 마치기
  const step = <T,>(all: T[], now: T, by: number) => all[(all.indexOf(now) + by + all.length) % all.length];
  root.addEventListener(
    'trip-key',
    (event) => {
      const e = (event as CustomEvent<KeyboardEvent>).detail;
      const n = '1234'.indexOf(e.key);
      const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (n < 0 && !side && e.key !== 'Tab' && e.key !== ' ') return;
      e.preventDefault();
      if (e.repeat || R.over) return;
      if (cut.className) return skip();
      if (n >= 0) return void (list && n < R.items().length ? useItem(n) : press(n));
      if (e.key === ' ') return submit('end');
      if (theirs) return;
      const by = side || (e.shiftKey ? -1 : 1);
      if (pending) {
        pending.at = step(R.up().map((p) => p.id).filter(mayTake), pending.at, by);
        return board();
      }
      if (side) {
        aim = step(R.foes(), foeNow(), by);
        if (!busy) bodies();
        return;
      }
      choose(step(R.up().map((p) => p.id), cur, by));
    },
    { signal: stop },
  );

  /** 고른 것을 낸다. 움직이는 중이면 남은 움직임을 건너뛰고 이어서 한다 */
  function submit(what: 'end' | Pick) {
    if (R.over) return;
    if (theirs) return skip();
    pending = null;
    list = false;
    if (busy) {
      queued = what;
      skip();
      return;
    }
    void (what === 'end' ? finish() : use(what));
  }
  async function use(c: Pick) {
    let at: number | string | undefined = c.at;
    if (c.item ? !R.canItem(c.id, c.at as string | undefined) : !R.canUse(c.id)) return done();
    if (!c.item && R.skill(c.id).to === 'foe') at = foeNow();
    busy = true;
    hurry = false;
    const ev = R.play(`${c.item ? 'i' : 'a'}:${c.id}${at === undefined ? '' : `:${at}`}`);
    // 명령 줄은 바로 다음 사람으로 넘어가고, 움직임은 그 뒤를 따라간다
    if (!R.over && !canMove(cur)) cur = nextOf(cur);
    board();
    await play(ev);
    bodies();
    if (!R.over && !queued && !more()) return finish();
    return done();
  }
  async function finish() {
    busy = theirs = true;
    hurry = false;
    queued = null;
    board();
    await wait(140);
    const ev = R.play('t');
    aim = null;
    await play(ev);
    theirs = false;
    if (!R.over) cur = nextOf(party[0].id);
    return done();
  }
  async function done(): Promise<void> {
    if (gone()) return;
    if (R.over) await wait(360);
    busy = false;
    draw();
    if (R.over) return void (await over());
    const q = queued;
    queued = null;
    if (q) submit(q);
  }

  // ── 움직임 ──
  function anim(el: Element | null | undefined, frames: Keyframe[], ms: number) {
    if (!el || hurry) return;
    if (calm.matches) frames = frames.map(({ opacity = 1 }) => ({ opacity }));
    return el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  const fleeting = (e: Element, a: Animation | undefined) => {
    if (a) a.onfinish = a.oncancel = () => e.remove();
    else e.remove();
  };
  function pop(at: Element | null, text: string | number, cls = '') {
    if (!at || hurry) return;
    const e = document.createElement('b');
    e.className = `pop ${cls}`;
    e.textContent = String(text);
    e.style.left = `${38 + Math.random() * 24}%`;
    at.append(e);
    fleeting(e, anim(e, [{ transform: 'translate(-50%,30%) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,-10%) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-30%) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-70%) scale(1)', opacity: 0 }], 620));
  }
  function fx(at: Element | null, kind: string, turn = 0) {
    if (!at || hurry) return;
    const e = document.createElement('i');
    e.className = 'fx';
    e.style.cssText = cell(Art.fx[kind], 3, 3);
    at.append(e);
    const r = `rotate(${turn}deg)`;
    const o = kind === 'guard' ? 0.72 : 1;
    fleeting(e, anim(e, [{ transform: `${r} scale(.45)`, opacity: 0 }, { transform: `${r} scale(1)`, opacity: o, offset: 0.25 }, { transform: `${r} scale(1.08)`, opacity: o, offset: 0.6 }, { transform: `${r} scale(1.2)`, opacity: 0 }], 340));
  }
  async function great(who: string, id: string) {
    if (hurry) return;
    await load(`${who}-great`);
    if (hurry || gone()) return;
    cut.dataset.tone = who;
    cut.innerHTML = `<div class="band"></div><img class="big" src="${src(`${who}-great`)}" alt=""><div class="txt"><b>${R.skill(id).name}</b><p>${R.line(who, 'cry')}</p></div>`;
    cut.className = 'on';
    await wait(680);
    clearCut();
  }
  const clearCut = () => {
    cut.className = '';
    cut.innerHTML = '';
  };
  async function arrive() {
    busy = theirs = true;
    cut.innerHTML = `<div class="band boss"></div><img class="big" src="${src(`foe-${LORD}`)}" alt=""><div class="txt"><b>${R.rules.foes[LORD].name}</b>${line ? `<div class="said">${face(line)}${R.line(line, 'boss')}</div>` : ''}</div>`;
    cut.className = 'on lord';
    await wait(1700);
    clearCut();
    theirs = false;
    return done();
  }
  async function play(ev: TripEvent[]) {
    let how: string | null = 'thud';
    let hits = 0;
    const max = (i: number) => R.fight!.foes[i].max;
    for (const e of ev) {
      if (gone()) return;
      const foe = 'i' in e ? foes[e.i] : null;
      const who = 'who' in e && e.who ? (mates.find((h) => h.dataset.hero === e.who) ?? null) : null;
      const art = foe && $('.art', foe);
      const spot = foe ? $('.spot', foe) : who && $('.spot', who);
      const pic = who && $('.bust', who);
      switch (e.e) {
        case 'use':
          hits = 0;
          how = FX[e.id] ?? null;
          if (R.skill(e.id).big) await great(e.who, e.id);
          else {
            anim(pic, [STILL, { transform: 'translateY(-10px) scale(1.06)' }, STILL], 260);
            await wait(60);
          }
          break;
        case 'item':
          play1('item_drop');
          if (e.n) {
            pop(energy, `+${e.n}`, 'gold');
            await wait(160);
          }
          break;
        case 'foeHit':
          fx(spot, how ?? 'thud', how === 'slash' ? [0, 64, -38, 90, 20][hits % 5] : 0);
          hits++;
          if (!hurry) play1('adv_hit');
          anim(art, [STILL, { transform: 'translateX(9px) skewX(-3deg)' }, { transform: 'translateX(-5px)' }, STILL], 220);
          pop(spot, e.n || '막힘', e.n ? '' : 'word');
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(hits > 1 ? 85 : 130);
          break;
        case 'break':
          fx(spot, 'shatter');
          pop(spot, '끊었다', 'word gold');
          play1('adv_crit');
          foe!.classList.add('stun');
          await wait(320);
          break;
        case 'foeDown':
          foe!.classList.add('down');
          await wait(180);
          break;
        case 'burned':
          fx(spot, 'fire');
          pop(spot, e.n, 'fire');
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(180);
          break;
        case 'swing':
          anim(art, [STILL, { transform: 'translateY(-10px) scale(1.03)', offset: 0.35 }, { transform: 'translateY(26px) scale(1.1)', offset: 0.6 }, STILL], e.big ? 420 : 300);
          await wait(e.big ? 250 : 170);
          break;
        case 'hurt':
          fx(spot, e.n ? 'claw' : 'guard');
          if (e.n) {
            setMood($('.pt', who!), 'sad');
            anim(pic, [STILL, { transform: 'translateX(-8px)' }, { transform: 'translateX(6px)' }, STILL], 200);
            if (!hurry) play1('adv_hurt');
          }
          pop(spot, e.n ? `−${e.n}` : '막음', e.n ? 'bad' : 'word');
          hpBar(who!, e.hp, hero(e.who).max, `${e.hp}/${hero(e.who).max}`);
          await wait(130);
          break;
        case 'heal':
          fx(spot, 'heal');
          if (e.n) pop(spot, `+${e.n}`, 'good');
          if (!hurry) play1('adv_heal');
          await wait(130);
          break;
        case 'shield':
          fx(spot, 'guard');
          await wait(80);
          break;
        case 'boost':
          fx(spot, 'star');
          pop(spot, `+${e.n}`, 'gold');
          await wait(130);
          break;
        case 'foeShield':
          fx(spot, 'guard');
          await wait(170);
          break;
        case 'foeUp':
          pop(spot, `힘 +${e.n}`, 'word');
          await wait(180);
          break;
        case 'stun':
          pop(spot, '휘청', 'word');
          await wait(180);
          break;
        case 'down':
          who!.classList.add('dead');
          await wait(200);
          break;
      }
    }
  }

  cur = nextOf(party[0].id);
  size();
  draw();
  if (fresh) play1(boss ? 'battle_boss' : 'battle_start');
  if (fresh && boss) void arrive();
  if (import.meta.env.DEV) Object.assign(window, { __trip: { R, submit, press, choose, get busy() { return busy; }, at: 'fight' } });

  return {
    size,
    close() {
      ends.abort();
      for (const e of waits) clearTimeout(e.t);
      waits.clear();
    },
  };
}
