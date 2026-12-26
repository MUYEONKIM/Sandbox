import { assetUrl } from '../../assetUrl';
import { sound } from '../../sound/engine';
import type { SfxKey } from '../../sound/catalog';
import type { TripEvent, TripFoe } from '../../game/tripRules';
import { TripError } from '../../net/trip';
import { aimAlly, aimFoe, lastSkill } from './aim';
import { TRIP_ART as Art } from './art';
import type { TripRun } from './run';

/**
 * 동료 원정의 화면(2026-12-26): 동료 고르기, 길, 싸움, 챙기기, 이야기, 끝. 규칙은 TripRun에게만 묻는다.
 * Shadow DOM 안에 그려 게임의 모양(style.css)과 서로 섞이지 않는다. 움직임은 transform과 opacity만 쓰고 끝나면 스스로 치운다.
 * 아무것도 누르지 않으면 하는 일이 없다(매 프레임 도는 것이 없다).
 */
export interface TripScreen {
  /** 하던 판이 있으면 그 자리부터, 없으면 동료 고르기부터 */
  open(): void;
  destroy(): void;
}
export interface TripScreenOptions {
  /** 지금 화면이 바뀌었다(pick, road, fight, gift, talk, end) */
  onPlace(at: string): void;
  /** 판이 끝나 친밀도가 올랐다 */
  onGains(gains: Record<string, number>): void;
}

const FX: Record<string, string> = { cut: 'slash', flurry: 'slash', pour: 'fire', hammer: 'thud', forge: 'thud', point: 'star', dose: 'ice', meteor: 'star', ray: 'star', pick: 'ice', gale: 'ice', rope: 'thud', pan: 'thud', flame: 'fire' };
const KIND: Record<string, string> = { easy: '싸움', mid: '싸움', hard: '큰 무리', elite: '강적', event: '낯선 곳', rest: '쉼터', boss: '군주' };
const LORD = 'minotaur';
const ERRORS: Record<string, string> = { limit: '오늘은 더 떠날 수 없습니다.', off: '지금은 떠날 수 없습니다.', failed: '서버에 닿지 못했습니다. 잠시 뒤 다시 해 주세요.' };
const TWO_KEY = 'trip-two';

const G = (d: string) => `<svg class="g" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const FLAME = G('M13 0c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 3-5 3-9 2 1 3 2.500 3.500 4.500C13 7 13.500 4 13 0z');
const GLYPH: Record<string, string> = {
  hit: G('M21 3l-1 5L9.500 18.500l-4-4L16 4zM4.500 13.500l6 6-1.800 1.800-1.700-1.700L4.500 22 2 19.500l2.500-2.500-1.700-1.700z'),
  all: G('M3 1h4l1.500 13L5 21 1.500 14zM10 3h4l1.500 13L12 23l-3.500-7zM17 1h4l1.500 13L19 21l-3.500-7z'),
  big: G('M12 0l3 7 7-3-3 7 5 3-6 2 2 7-6-4-4 5-1-6-8 1 5-5-5-5 7 0-2-6z'),
  guard: G('M12 1l9 3.500V12c0 5.500-4 9-9 11-5-2-9-5.500-9-11V4.500z'),
  up: G('M12 1l10 11h-6v11H8V12H2z'),
  burn: FLAME,
  brk: G('M13 0L3 13h7L8 24l13-15h-8z'),
  mark: G('M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  weak: G('M12 23L2 12h6V1h8v11h6z'),
  heal: G('M9 2h6v7h7v6h-7v7H9v-7H2V9h7z'),
  boost: G('M12 1l9 9-3 3-6-6-6 6-3-3zM12 11l9 9-3 3-6-6-6 6-3-3z'),
  cover: G('M12 1l9 3.500V12c0 5.500-4 9-9 11-5-2-9-5.500-9-11V4.500zm0 4.500L7 7.500V12c0 3 2 5 5 6.500z'),
  energy: FLAME,
};
const TALL = [[24, 92], [58, 83.5], [32, 75], [68, 63], [36, 54], [66, 45], [34, 32], [58, 20]];
const WIDE = [[6, 72], [16, 50], [27, 68], [39, 46], [50, 66], [61, 46], [72, 66], [87, 84]];

interface Pick {
  id: string;
  /** 적 번호나 사람. 없으면 저절로 고른 상대 */
  at?: number | string;
}
type Hp = { hp: number; max: number };

const src = (name: string) => assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${name}.webp`);

export function tripScreen(root: ShadowRoot, R: TripRun, options: TripScreenOptions): TripScreen {
  const app = document.createElement('div');
  app.id = 'app';
  app.innerHTML = '<div id="back" aria-hidden="true"><img alt=""><img alt=""></div><div id="veil" aria-hidden="true"></div><main id="screen"></main><svg id="thread" aria-hidden="true"><path/><path/></svg><div id="cut" aria-hidden="true"></div>';
  root.append(app);
  const $ = <T extends Element = HTMLElement>(q: string, at: Element = app) => at.querySelector<T>(q)!;
  const $$ = <T extends Element = HTMLElement>(q: string, at: Element = app) => [...at.querySelectorAll<T>(q)];
  const screen = $('#screen');
  const cut = $('#cut');
  const thread = $<SVGElement>('#thread');
  const backs = $$<HTMLImageElement>('#back img');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CREW = R.rules.crew;
  const off = new AbortController();
  let dead = false;
  const play1 = (key: SfxKey) => sound.play(key);

  const name = (id: string) => R.rules.heroes[id].name;
  const cell = (i: number, cols: number, rows: number) => `background-position:${cols > 1 ? ((i % cols) / (cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(i / cols) / (rows - 1)) * 100 : 0}%`;
  const icon = (id: string) => `<i class="ic" style="${cell(Art.icons[id] ?? 0, Art.iconCols, Art.iconRows)}"></i>`;
  const giftIcon = (id: string) => {
    const g = R.gift(id);
    return g.skill ? `<span class="plus">${icon(g.skill)}${GLYPH.boost}</span>` : icon(id);
  };
  /** mood: 0 보통, 1 웃음, 2 힘듦 */
  const face = (id: string, mood = 0) => (id === 'me' ? '<i class="face me" data-tone="me"></i>' : `<i class="face" data-tone="${id}" style="${cell(CREW.indexOf(id) + mood * 6, 6, 3)}"></i>`);
  const stand = (id: string, mood = '') => `<div class="pt" data-id="${id}"><img src="${src(id)}" alt="" draggable="false">${id === 'me' ? '' : `<i class="mood" ${mood ? `data-mood="${mood}" style="background-image:url(${src(`mood-${id}`)})"` : ''}></i>`}</div>`;
  const setMood = (pt: HTMLElement | null, mood: string) => {
    const m = pt?.querySelector<HTMLElement>('.mood');
    if (!m || (m.dataset.mood ?? '') === mood) return;
    if (mood) {
      m.style.backgroundImage = `url(${src(`mood-${pt!.dataset.id}`)})`;
      m.dataset.mood = mood;
    } else delete m.dataset.mood;
  };
  const low = (h: Hp) => h.hp / h.max < 0.35;
  const bar = (h: Hp) => `<div class="hp"><i style="transform:scaleX(${h.hp / h.max})"></i></div>`;

  // ── 시간: 기다리는 것은 모두 여기로. 누르면 남은 움직임을 건너뛴다. 닫힌 뒤에는 이어지지 않는다 ──
  let hurry = false;
  const waits = new Set<{ r: () => void; t: number }>();
  const wait = (ms: number) =>
    new Promise<void>((r) => {
      if (dead) return;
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
  const loaded = new Map<string, Promise<void>>();
  const load = (n: string) => {
    let p = loaded.get(n);
    if (!p) {
      p = new Promise<void>((r) => {
        const i = new Image();
        i.onload = () => void i.decode().catch(() => undefined).then(() => r());
        i.onerror = () => {
          loaded.delete(n);
          r();
        };
        i.src = src(n);
      });
      loaded.set(n, p);
    }
    return p;
  };

  let shown = 0;
  let backNow = '';
  function go(at: string, back?: string) {
    app.dataset.at = at;
    if (!dead) options.onPlace(at);
    if (!back || back === backNow) return;
    backNow = back;
    void load(back).then(() => {
      if (backNow !== back) return;
      const next = backs[(shown ^= 1)];
      next.src = src(back);
      next.classList.add('on');
      backs[shown ^ 1].classList.remove('on');
    });
  }
  const placeBack = (step: number) => (step >= 7 ? 'bg-night' : step >= 3 ? 'bg-dusk' : 'bg-day');
  const choose = (q: string) =>
    new Promise<string>((r) => {
      const list = $$<HTMLButtonElement>(q, screen);
      for (const b of list)
        b.addEventListener(
          'click',
          () => {
            for (const o of list) o.disabled = true;
            play1('ui_click');
            r(b.dataset.v!);
          },
          { once: true },
        );
    });
  let busy = false;
  let notes = '';

  /** 기술 한 줄: 그림 글자와 숫자. 넓은 화면에서는 낱말도 보인다 */
  function words(id: string) {
    const k = R.skill(id);
    const out: string[] = [];
    const add = (g: string, n: number | string, w: string) => out.push(`<span class="w w-${g}">${GLYPH[g]}<em>${w}</em>${n === '' ? '' : `<b>${n}</b>`}</span>`);
    if (k.to === 'foes' || k.to === 'allies') out.push('<span class="w">모두</span>');
    if (k.dmg) add('hit', k.hits > 1 ? `${k.dmg}×${k.hits}` : k.dmg, '피해');
    if (k.vs_burn) add('burn', `+${k.vs_burn}`, '불에');
    if (k.brk) add('brk', `+${k.brk}`, '끊기');
    if (k.burn) add('burn', k.burn, '불');
    if (k.mark) add('mark', '', '틈');
    if (k.weak) add('weak', k.weak, '힘 빠짐');
    if (k.heal) add('heal', k.heal, '회복');
    if (k.shield) add('guard', k.shield, '방패');
    if (k.boost) add('boost', `+${k.boost}`, '다음 피해');
    if (k.energy) add('energy', `+${k.energy}`, '기력');
    if (k.cover) add('cover', '', '대신 맞기');
    return out.join('');
  }

  // ── 동료 고르기 ──
  const savedTwo = (): string[] => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(TWO_KEY) ?? '["barista","smith"]');
      return Array.isArray(v) ? v.filter((id): id is string => CREW.includes(id as string)).slice(0, 2) : [];
    } catch {
      return [];
    }
  };
  const teamOf = (two: readonly string[]) => R.teams.find((t) => two.includes(t.a) && two.includes(t.b));
  function pick() {
    go('pick', 'bg-day');
    let on = savedTwo();
    screen.innerHTML = `<section class="pick"><h1>동료 원정</h1><div class="lineup">${CREW.map((id) => `<button class="who" data-id="${id}" data-tone="${id}" aria-pressed="false"><span class="plate">${stand(id)}</span><b class="nm">${name(id)}</b></button>`).join('')}</div>
      <div class="kit">${[0, 1].map(() => '<div class="set"></div>').join('')}<div class="leave"><p class="rec" role="status"></p><button class="go">떠나기</button></div></div></section>`;
    const sets = $$('.set', screen);
    const leave = $<HTMLButtonElement>('.go', screen);
    const rec = $('.rec', screen);
    const draw = () => {
      for (const b of $$('.who', screen)) {
        const y = on.includes(b.dataset.id!);
        b.classList.toggle('on', y);
        b.setAttribute('aria-pressed', String(y));
        setMood($('.pt', b), y ? 'smile' : '');
      }
      sets.forEach((d, i) => {
        const id = on[i];
        if (d.dataset.id === (id ?? '')) return;
        d.dataset.id = id ?? '';
        d.dataset.tone = id ?? '';
        d.innerHTML = id ? `<b class="nm">${name(id)}</b><ul>${R.rules.heroes[id].skills.map((k) => `<li>${icon(k)}<b>${R.skill(k).name}</b><span class="ws">${words(k)}</span></li>`).join('')}</ul>` : '';
      });
      const team = on.length === 2 ? teamOf(on) : undefined;
      rec.innerHTML = team ? `<span>끝까지 <b>${team.clears}</b>번</span><span>가장 빨리 <b>${team.best}</b>차례</span>` : '';
      leave.disabled = on.length < 2;
    };
    for (const b of $$('.who', screen))
      b.onclick = () => {
        const id = b.dataset.id!;
        on = on.includes(id) ? on.filter((x) => x !== id) : [...on, id].slice(-2);
        play1('ui_click');
        draw();
      };
    leave.onclick = async () => {
      leave.disabled = true;
      play1('ui_click');
      try {
        localStorage.setItem(TWO_KEY, JSON.stringify(on));
      } catch {
        // 저장소를 못 쓰면 고른 것을 기억하지 않는다
      }
      try {
        await R.start(on);
      } catch (e) {
        if (dead) return;
        const why = e instanceof TripError ? e.message : 'failed';
        // 다른 기기에서 이미 떠난 판이 있다: 그 판을 받아 잇는다
        if (why === 'already on') return void R.reopen();
        rec.innerHTML = `<span class="bad">${ERRORS[why] ?? ERRORS.failed}</span>`;
        play1('deny');
        leave.disabled = false;
        return;
      }
      if (dead) return;
      notes = '';
      void map();
    };
    draw();
  }

  // ── 길: 낮, 해 질 녘, 밤이 비스듬히 이어진 한 장 ──
  async function map() {
    go('road');
    const s = R.s;
    const tall = app.clientWidth < app.clientHeight * 1.2;
    const at = tall ? TALL : WIDE;
    const opts = s.road[s.step];
    const pts = at.map(([x, y]) => `${x},${y}`);
    const mark = (i: number) => (i < s.step ? icon(`m_${s.kinds[i]}`) : i === s.step ? (opts.length > 1 ? '' : icon(`m_${opts[0]}`)) : i === 7 ? icon('m_boss') : i === 6 ? icon('m_rest') : '');
    const now = s.step >= 6 ? 2 : s.step >= 3 ? 1 : 0;
    screen.innerHTML = `<section class="road ${tall ? 'tall' : 'wide'}"><div class="panes">${['day', 'dusk', 'night'].map((d, i) => `<div class="pane ${i === now ? 'here' : ''}"><img src="${src(`way-${d}`)}" alt=""></div>`).join('')}<img class="lord" src="${src(`foe-${LORD}`)}" alt="">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.join(' ')}"/><polyline class="done" points="${pts.slice(0, s.step + 1).join(' ')}"/></svg>
      ${at.map(([x, y], i) => `<div class="stop ${i < s.step ? 'past' : i === s.step ? 'now' : ''}" style="left:${x}%;top:${y}%"><span></span>${mark(i)}${i === s.step ? `<div class="us">${s.party.map((p) => face(p.id)).join('')}</div>` : ''}</div>`).join('')}</div>
      <div class="foot"><div class="crew">${s.party.map((h) => `<div data-tone="${h.id}">${face(h.id, low(h) ? 2 : 0)}<span><small>${name(h.id)}<b>${h.hp}</b></small>${bar(h)}</span></div>`).join('')}</div>
      ${bag()}${notes ? `<div class="note">${notes}</div>` : ''}
      <div class="ways">${opts.map((k) => `<button class="way" data-v="${k}">${icon(`m_${k}`)}<b>${KIND[k]}</b></button>`).join('')}</div></div></section>`;
    const told = !!notes;
    notes = '';
    let kind = opts[0];
    if (opts.length > 1) kind = await choose('.way');
    else {
      hurry = false;
      await Promise.race([choose('.way'), wait(told ? 2200 : 900)]); // 갈림길이 아니면 저절로 걷는다
    }
    if (!dead) await enter(kind);
  }
  const bag = () => (R.s.gifts.length ? `<div class="bag">${R.s.gifts.map((g) => `<span title="${R.gift(g).name}">${giftIcon(g)}</span>`).join('')}</div>` : '');
  async function enter(kind: string) {
    const s = R.s;
    const was = s.party.map((p) => p.hp);
    const ev = R.play(`w:${kind}`);
    if (s.phase === 'event') return meet();
    if (s.phase === 'rest') return camp(s.party.map((p, i) => ({ id: p.id, n: p.hp - was[i] })));
    const say = ev.find((e) => e.e === 'say');
    await fightReady();
    if (!dead) fight(say?.e === 'say' ? say.who : null, true);
  }
  async function fightReady() {
    const s = R.s;
    await Promise.all([...new Set(R.fight!.foes.map((f) => `foe-${f.kind}`)), placeBack(s.step), 'fx', ...s.party.map((p) => p.id)].map(load));
    for (const p of s.party) void load(`${p.id}-great`);
  }

  // ── 이야기 ──
  const box = (id: string, text: string, opts: readonly string[]) => `<div class="box" data-tone="${id}"><b class="nm">${name(id)}</b><p>${text}</p>${opts.length ? `<div class="opts">${opts.map((t, i) => `<button data-v="${i}">${t}</button>`).join('')}</div>` : ''}</div>`;
  async function meet() {
    const m = R.meeting();
    go('talk', placeBack(R.s.step));
    await load(m.who);
    if (dead) return;
    screen.innerHTML = `<section class="talk one"><div class="cast">${stand(m.who)}</div>${box(m.who, m.say, [m.a, m.b])}</section>`;
    const yes = (await choose('.opts button')) === '0';
    const r = R.play(yes ? 'e:a' : 'e:b').find((e) => e.e === 'event');
    notes = `<p>${yes ? m.got : m.passed}</p>`;
    if (r?.e === 'event') {
      if (yes && r.who && r.n) notes += `<span>${face(r.who, 2)}<b class="bad">−${r.n}</b></span>`;
      if (r.gift) notes += `<span>${giftIcon(r.gift)}<b>${R.gift(r.gift).name}</b></span>`;
      if (!yes && r.n) notes += `<span>${GLYPH.heal}<b class="good">+${r.n}</b></span>`;
      if (r.gift) play1('item_drop');
    }
    void map();
  }
  async function camp(rest: { id: string; n: number }[]) {
    const two = R.s.party.slice(1).map((p) => p.id);
    go('talk', 'bg-camp');
    await Promise.all(['bg-camp', ...two].map(load));
    if (dead) return;
    if (rest.some((p) => p.n)) play1('adv_heal');
    screen.innerHTML = `<section class="talk two"><div class="mend">${rest.filter((p) => p.n).map((p) => `<span>${face(p.id)}<b class="good">+${p.n}</b></span>`).join('')}</div><div class="cast">${two.map((id) => `<button data-v="${id}" data-tone="${id}">${stand(id)}<b class="nm">${name(id)}</b></button>`).join('')}</div></section>`;
    const id = await choose('.cast button');
    const t = R.tale(id);
    let say = t.say;
    let mood = 'smile';
    let n = 0;
    if (t.replies.length) {
      screen.innerHTML = `<section class="talk one"><div class="cast">${stand(id)}</div>${box(id, say, t.replies.map((r) => r.t))}</section>`;
      n = +(await choose('.opts button'));
      say = t.replies[n].a;
      mood = t.replies[n].mood;
    }
    R.play(`c:${id}:${n}`);
    screen.innerHTML = `<section class="talk one"><div class="cast">${stand(id, mood)}</div>${box(id, say, [])}
      <div class="mend"><span>${face(id, 1)}<b>♥ ${R.s.party.find((p) => p.id === id)!.bond}</b></span><span>${GLYPH.guard}<b>+${R.rules.cfg.bond}</b></span></div></section>`;
    hurry = false;
    screen.addEventListener('pointerdown', skip, { signal: off.signal });
    await wait(3000);
    screen.removeEventListener('pointerdown', skip);
    void map();
  }

  // ── 싸움 ──
  interface View {
    foes: HTMLElement[];
    heroes: HTMLElement[];
    skills: HTMLElement[];
    energy: HTMLElement;
    turn: HTMLElement;
  }
  let view: View;
  let aim: number | null = null;
  let pal: string | null = null;
  let chain: Pick[] | null = null;
  let queued: 'end' | Pick[] | null = null;
  const hero = (id: string) => R.s.party.find((p) => p.id === id)!;
  const aimAt = (foe: TripFoe) => {
    const c = R.fight!.cover;
    if (c && hero(c).hp > 0) return c;
    return foe.at && hero(foe.at).hp > 0 ? foe.at : R.up()[0]?.id;
  };
  const alive = (i: number) => R.fight!.foes[i]?.hp > 0;
  const foeNow = () => (aim !== null && alive(aim) ? aim : aimFoe(R));
  const palNow = (id: string) => (pal && hero(pal).hp > 0 ? pal : aimAlly(R, id));
  const costOf = (id: string) => R.skill(id).cost - R.skill(id).energy;
  function plan(foe: TripFoe): [string, string] {
    const m = R.moveOf(foe);
    const n = R.power(foe);
    if (foe.hp <= 0) return ['', ''];
    if (foe.broken) return ['off', '<b>휘청</b>'];
    if (m.t === 'big') return ['big', `${GLYPH.big}<b>${n}</b>${face(aimAt(foe))}<span class="pips">${Array.from({ length: m.brk ?? 0 }, (_, i) => `<i class="${i < foe.brk ? '' : 'off'}"></i>`).join('')}</span>`];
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
  const tags = (list: [string, number | string][]) =>
    list
      .filter(([, n]) => n !== 0)
      .map(([g, n]) => `<span class="w-${g}">${GLYPH[g]}${n}</span>`)
      .join('');

  /** line: 군주를 보고 한마디 하는 사람. fresh: 막 들어왔는지(이어 하기면 아니다) */
  function fight(line: string | null, fresh: boolean) {
    const s = R.s;
    const f = R.fight!;
    const boss = f.kind === 'boss';
    go('fight', placeBack(s.step));
    aim = pal = chain = queued = null;
    busy = false;
    screen.innerHTML = `<section class="fight n${f.foes.length} ${boss ? 'boss' : ''}"><div class="field">${f.foes.map((e, i) => `<div class="foe" data-foe="${i}" role="button" tabindex="0" aria-label="${R.rules.foes[e.kind].name}"><div class="plan"></div><div class="art"><img src="${src(`foe-${e.kind}`)}" alt="" draggable="false"><div class="spot"></div></div><div class="base"><b>${R.rules.foes[e.kind].name}</b><div class="hp"><i></i><em></em></div><div class="tags"></div></div></div>`).join('')}</div>
      <div class="hand">${s.party.map((h) => `<div class="hero" data-hero="${h.id}" data-tone="${h.id}"><div class="plate"><div class="bust">${stand(h.id)}</div></div><div class="info" role="button" tabindex="0" aria-label="${name(h.id)}"><div class="top">${h.id === 'me' ? face('me') : ''}<b class="nm">${name(h.id)}</b><span class="in"></span></div><div class="hp"><i></i><em></em></div><div class="tags"></div></div><div class="spot"></div>
        <div class="skills">${R.rules.heroes[h.id].skills.map((id) => `<button class="skill" data-skill="${id}">${icon(id)}<b class="cost"></b><span class="t"><b>${R.skill(id).name}</b><span class="ws"></span></span><span class="to"></span></button>`).join('')}</div></div>`).join('')}</div>
      <div class="bar"><div class="energy" role="status"></div><div class="turn"></div><button class="go end">차례 마치기</button></div></section>`;
    view = { foes: $$('.foe', screen), heroes: $$('.hero', screen), skills: $$('.skill', screen), energy: $('.energy', screen), turn: $('.turn', screen) };
    $('.end', screen).onclick = () => submit('end');
    for (const b of view.foes)
      b.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        aim = +b.dataset.foe!;
        sync();
      };
    // 자판으로 누른 것만. 손가락과 마우스는 아래 긋기가 맡는다
    for (const b of view.skills)
      b.onclick = (e) => {
        if (e.detail === 0) submit([{ id: b.dataset.skill! }]);
      };
    size();
    sync();
    if (fresh) play1(boss ? 'battle_boss' : 'battle_start');
    if (fresh && boss) void arrive(line);
  }
  async function arrive(line: string | null) {
    busy = true;
    hurry = false;
    cut.innerHTML = `<div class="band boss"></div><img class="big" src="${src(`foe-${LORD}`)}" alt=""><div class="txt"><b>${R.rules.foes[LORD].name}</b>${line ? `<div class="said">${face(line)}${R.line(line, 'boss')}</div>` : ''}</div>`;
    cut.className = 'on lord';
    await wait(1700);
    cut.className = '';
    cut.innerHTML = '';
    busy = false;
    flush();
  }
  function size() {
    const field = screen.querySelector<HTMLElement>('.field');
    if (!field) return;
    const foes = R.fight!.foes;
    const phone = app.clientWidth < 700;
    const W = field.clientWidth - (phone ? 12 : 60);
    const H = field.clientHeight - (phone ? 116 : 124);
    const gap = phone ? 4 : 26;
    const sz = foes.map((e) => Art.foes[e.kind] ?? [1, 1, 1]);
    const wide = () => sz.reduce((a, [w, h, k]) => a + Math.max(phone ? 108 : 170, (u * k * w) / h), 0) + gap * (foes.length - 1);
    let u = Math.min(H / Math.max(...sz.map((a) => a[2])), phone ? 330 : 380 * (foes[0].kind === LORD ? 1.2 : 1));
    while (u > 70 && wide() > W) u -= 4;
    view.foes.forEach((b, i) => {
      const [w, h, k] = sz[i];
      const a = $('.art', b);
      a.style.height = `${Math.round(u * k)}px`;
      a.style.width = `${Math.round((u * k * w) / h)}px`;
    });
  }
  /** 상태를 화면에 맞춘다. 바뀐 것만 고친다 */
  function sync() {
    const s = R.s;
    const f = R.fight!;
    const spent = chain ? chain.reduce((a, c) => a + costOf(c.id), 0) : 0;
    const target = R.over ? null : foeNow();
    const many = R.foes().length > 1;
    view.foes.forEach((b, i) => {
      const e = f.foes[i];
      const [cls, html] = plan(e);
      const p = b.children[0] as HTMLElement;
      if (p.dataset.c !== cls) {
        p.dataset.c = cls;
        p.className = `plan ${cls}`;
      }
      set(p, html);
      flag(b, 'down', e.hp <= 0);
      flag(b, 'stun', e.broken && e.hp > 0);
      flag(b, 'aim', many && target === i);
      $('.hp i', b).style.transform = `scaleX(${e.hp / e.max})`;
      $('.hp em', b).textContent = String(e.hp);
      set($('.tags', b), tags([['guard', e.shield], ['mark', e.mark ? '' : 0], ['burn', e.burn], ['weak', e.weak], ['up', e.up]]));
    });
    view.heroes.forEach((b, i) => {
      const h = s.party[i];
      const hit = R.over ? 0 : coming(h.id);
      flag(b, 'acted', h.acted);
      flag(b, 'dead', h.hp <= 0);
      flag(b, 'pal', pal === h.id);
      $('.hp i', b).style.transform = `scaleX(${h.hp / h.max})`;
      flag($('.hp', b), 'low', low(h));
      $('.hp em', b).textContent = `${h.hp}/${h.max}`;
      const inn = $('.in', b);
      set(inn, hit && h.hp > 0 ? `−${hit}` : '');
      flag(inn, 'fatal', hit >= h.hp);
      set($('.tags', b), tags([['guard', h.shield], ['boost', h.boost ? `+${h.boost}` : 0], ['cover', f.cover === h.id ? '' : 0]]));
      setMood($('.pt', b), low(h) ? 'sad' : '');
    });
    for (const b of view.skills) {
      const id = b.dataset.skill!;
      const k = R.skill(id);
      const can = R.canUse(id);
      const inChain = chain?.some((c) => c.id === id);
      flag(b, 'no', !can && !inChain);
      b.setAttribute('aria-disabled', String(!can));
      flag(b, 'dim', chain && !inChain && (chain.some((c) => R.skill(c.id).who === k.who) || k.cost > f.energy - spent));
      flag(b, 'on', inChain);
      $('.cost', b).textContent = String(k.cost);
      set($('.ws', b), words(id));
      flag(b, 'many', $$('.w', b).length > 2);
      set($('.to', b), k.to === 'ally' && can ? face(palNow(id)) : '');
    }
    const left = f.energy - spent;
    set(view.energy, `<b>${left}</b><span>${Array.from({ length: Math.max(R.rules.cfg.energy, f.energy) }, (_, i) => `<i class="${i < left ? '' : 'off'}">${GLYPH.energy}</i>`).join('')}</span>`);
    view.energy.setAttribute('aria-label', `기력 ${left}`);
    set(view.turn, `<b>${f.turn}</b>차례`);
  }

  // 긋기: 기술을 누르고 옆 사람 기술로 이어 가거나, 적이나 동료 위에서 뗀다. 그냥 누르고 떼면 저절로 고른 상대에게 쓴다
  const under = (x: number, y: number) => root.elementFromPoint(x, y);
  const mid = (el: Element) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.bottom - 5];
  };
  let tip = [0, 0];
  let drawTick = 0;
  function ink() {
    drawTick = 0;
    if (!chain || dead) {
      thread.classList.remove('on');
      return;
    }
    // 아직 마지막 기술 위에 있으면 줄을 손끝까지 긋지 않는다
    const rest = near(under(tip[0], tip[1]), '.skill')?.dataset.skill === chain[chain.length - 1].id;
    const pts = chain.map((c) => mid($(`[data-skill="${c.id}"]`, screen)));
    if (!rest) pts.push(tip);
    const d = `M${pts.map((p) => p.map(Math.round).join(' ')).join('L')}`;
    for (const p of thread.children) p.setAttribute('d', d);
    thread.classList.toggle('on', chain.length > 1 || !rest);
  }
  const over = (el: Element | null) => {
    for (const b of $$('.drop', screen)) if (b !== el) b.classList.remove('drop');
    el?.classList.add('drop');
  };
  const near = (e: Element | null, q: string) => e?.closest<HTMLElement>(q) ?? null;
  screen.addEventListener('pointerdown', (e) => {
    if (app.dataset.at !== 'fight' || (e.pointerType === 'mouse' && e.button)) return;
    if (busy) skip();
    const at = e.target as Element;
    const sk = near(at, '.skill');
    const foe = near(at, '.foe');
    const who = near(at, '.info');
    if (sk) {
      if (!R.canUse(sk.dataset.skill!)) return;
      tip = [e.clientX, e.clientY];
      chain = [{ id: sk.dataset.skill! }];
      if (at.hasPointerCapture(e.pointerId)) at.releasePointerCapture(e.pointerId);
      sync();
      return;
    }
    if (foe && alive(+foe.dataset.foe!)) {
      aim = +foe.dataset.foe!;
      sync();
    }
    if (who) {
      const id = near(who, '.hero')!.dataset.hero!;
      pal = pal === id ? null : id;
      sync();
    }
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!chain) return;
      tip = [e.clientX, e.clientY];
      drawTick ||= requestAnimationFrame(ink);
      const el = under(e.clientX, e.clientY);
      const sk = near(el, '.skill');
      const last = chain[chain.length - 1];
      over(null);
      if (sk) {
        const id = sk.dataset.skill!;
        if (id === last.id) return;
        const who = R.skill(id).who;
        const i = chain.findIndex((c) => R.skill(c.id).who === who);
        if (i >= 0 && i < chain.length - 1) {
          chain = chain.slice(0, i + 1); // 되돌아오면 뒤의 것을 놓는다
          if (chain[i].id === id) return sync();
        }
        const keep = i >= 0 ? chain.slice(0, i) : chain;
        const energy = R.fight!.energy - keep.reduce((a, c) => a + costOf(c.id), 0);
        if (R.skill(id).cost > energy || hero(who).acted || hero(who).hp <= 0) return;
        chain = [...keep, { id }];
        sync();
        return;
      }
      const to = R.skill(last.id).to;
      const foe = to === 'foe' ? near(el, '.foe') : null;
      const h = to === 'ally' ? near(el, '.hero') : null;
      if (foe && alive(+foe.dataset.foe!)) over(foe);
      else if (h && !h.classList.contains('dead')) over(h);
    },
    { signal: off.signal },
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      if (!chain) return;
      const c = chain;
      chain = null;
      over(null);
      ink();
      if (app.dataset.at !== 'fight') return;
      const el = under(e.clientX, e.clientY);
      const last = c[c.length - 1];
      const to = R.skill(last.id).to;
      const foe = near(el, '.foe');
      const h = near(el, '.hero');
      if (!near(el, '.skill, .field, .hand, #back')) return sync(); // 아래 줄이나 화면 밖에서 떼면 그만둔다
      if (!near(el, '.skill')) {
        if (foe && to === 'foe' && alive(+foe.dataset.foe!)) last.at = +foe.dataset.foe!;
        else if (h && to === 'ally') last.at = h.dataset.hero!;
        else if (h) return sync();
      }
      submit(c);
    },
    { signal: off.signal },
  );
  window.addEventListener(
    'pointercancel',
    () => {
      if (!chain) return;
      chain = null;
      over(null);
      ink();
      if (app.dataset.at === 'fight') sync();
    },
    { signal: off.signal },
  );

  /** 고른 것을 낸다. 움직이는 중이면 남은 움직임을 건너뛰고 이어서 한다 */
  function submit(what: 'end' | Pick[]) {
    if (R.over) return;
    if (busy) {
      queued = what;
      skip();
      return;
    }
    void (what === 'end' ? finish() : use(what));
  }
  const flush = () => {
    const q = queued;
    queued = null;
    if (q && app.dataset.at === 'fight') submit(q);
  };
  async function cast(c: Pick) {
    const to = R.skill(c.id).to;
    let at: number | string | null = null;
    if (to === 'foe') at = typeof c.at === 'number' && alive(c.at) ? c.at : foeNow();
    else if (to === 'ally') at = typeof c.at === 'string' && hero(c.at).hp > 0 ? c.at : palNow(c.id);
    await play(R.play(at === null ? `a:${c.id}` : `a:${c.id}:${at}`));
    sync();
  }
  async function use(list: Pick[]) {
    busy = true;
    hurry = false;
    screen.dataset.busy = '1';
    for (const c of list) if (R.canUse(c.id)) await cast(c);
    const l = queued ? null : lastSkill(R); // 하나 남은 기술은 저절로 쓴다
    if (l) {
      await wait(160);
      await cast({ id: l });
    }
    if (!R.over && !R.s.party.some((h) => R.rules.heroes[h.id].skills.some((id) => R.canUse(id)))) return finish();
    return done();
  }
  async function finish() {
    busy = true;
    hurry = false;
    screen.dataset.busy = '1';
    queued = null;
    await wait(140);
    const ev = R.play('t');
    aim = pal = null;
    await play(ev);
    return done();
  }
  async function done() {
    if (R.over) await wait(360);
    busy = false;
    delete screen.dataset.busy;
    if (R.over) {
      queued = null;
      if (R.s.phase === 'end') return end(R.over === 'win');
      play1('battle_win');
      return R.s.phase === 'gift' ? gift() : map();
    }
    sync();
    flush();
  }

  // ── 움직임: transform과 opacity만. 끝나면 스스로 치운다 ──
  const anim = (el: Element | null, frames: Keyframe[], ms: number) => {
    if (!el || hurry) return;
    if (calm.matches) frames = frames.map(({ opacity = 1 }) => ({ opacity }));
    return el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });
  };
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
    if (hurry) return;
    cut.dataset.tone = who;
    cut.innerHTML = `<div class="band"></div><img class="big" src="${src(`${who}-great`)}" alt=""><div class="txt"><b>${R.skill(id).name}</b><p>${R.line(who, 'cry')}</p></div>`;
    cut.className = 'on';
    await wait(680);
    cut.className = '';
    cut.innerHTML = '';
  }
  const STILL = { transform: 'none' };
  async function play(ev: TripEvent[]) {
    let how: string | null = 'thud';
    let hits = 0;
    const hpOf = (el: HTMLElement, v: number, max: number) => {
      $('.hp i', el).style.transform = `scaleX(${v / max})`;
      $('.hp em', el).textContent = el.dataset.hero ? `${v}/${max}` : String(v);
    };
    for (const e of ev) {
      const foe = 'i' in e ? view.foes[e.i] : null;
      const who = 'who' in e && e.who ? (view.heroes.find((h) => h.dataset.hero === e.who) ?? null) : null;
      const art = foe && $('.art', foe);
      const spot = foe ? $('.spot', foe) : who && $(':scope > .spot', who);
      const bust = who && $('.bust', who);
      switch (e.e) {
        case 'use':
          hits = 0;
          how = FX[e.id] ?? null;
          if (R.skill(e.id).big) await great(e.who, e.id);
          else {
            anim(bust, [STILL, { transform: 'translateY(-14px) scale(1.04)' }, STILL], 260);
            await wait(70);
          }
          break;
        case 'foeHit':
          fx(spot, how ?? 'thud', how === 'slash' ? [0, 64, -38, 90, 20][hits % 5] : 0);
          hits++;
          if (!hurry) play1('adv_hit');
          anim(art, [STILL, { transform: 'translateX(9px) skewX(-3deg)' }, { transform: 'translateX(-5px)' }, STILL], 220);
          pop(spot, e.n || '막힘', e.n ? '' : 'word');
          hpOf(foe!, e.hp, R.fight!.foes[e.i].max);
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
          hpOf(foe!, e.hp, R.fight!.foes[e.i].max);
          await wait(180);
          break;
        case 'swing':
          anim(art, [STILL, { transform: 'translateY(-10px) scale(1.03)', offset: 0.35 }, { transform: 'translateY(26px) scale(1.1)', offset: 0.6 }, STILL], e.big ? 420 : 300);
          await wait(e.big ? 250 : 170);
          break;
        case 'hurt':
          fx(spot, e.n ? 'claw' : 'guard');
          if (e.n) {
            anim(bust, [STILL, { transform: 'translateX(-8px)' }, { transform: 'translateX(6px)' }, STILL], 200);
            if (!hurry) play1('adv_hurt');
          }
          pop(spot, e.n ? `−${e.n}` : '막음', e.n ? 'bad' : 'word');
          hpOf(who!, e.hp, hero(e.who).max);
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

  // ── 챙기기 ──
  async function gift() {
    const s = R.s;
    const two = s.party.slice(1).map((p) => p.id);
    while (s.phase === 'gift') {
      go('gift', placeBack(s.step));
      screen.innerHTML = `<section class="gift"><div class="cast">${two.map((id) => stand(id, 'smile')).join('')}</div><div class="shelf"><h2>하나를 챙긴다</h2><div class="gifts">${s.offer
        .map((id) => {
          const g = R.gift(id);
          return `<button class="card" data-v="${id}" ${g.who ? `data-tone="${g.who}"` : ''}><span class="pic">${giftIcon(id)}</span><span class="t"><b>${g.name}</b><span>${g.text}</span></span>${g.who ? face(g.who) : ''}</button>`;
        })
        .join('')}</div></div></section>`;
      const id = await choose('.card');
      R.play(`g:${id}`);
      play1('item_drop');
    }
    void map();
  }

  // ── 끝 ──
  async function end(won: boolean) {
    const s = R.s;
    go('end', won ? 'bg-night' : placeBack(s.step));
    play1(won ? 'battle_win' : 'battle_lose');
    const two = s.party.slice(1).map((p) => p.id);
    const id = [...s.party.slice(1)].sort((a, b) => b.bond - a.bond)[0].id;
    screen.innerHTML = `<section class="fin ${won ? '' : 'lost'}"><div class="cast">${two.map((q) => stand(q, won ? 'smile' : 'sad')).join('')}</div><div class="sum"><h2>${won ? '평원을 건넜다' : '여기서 돌아선다'}</h2><p class="said">${face(id, won ? 1 : 2)}${R.line(id, won ? 'won' : 'lost')}</p>
      <div class="trail">${s.road.map((_, i) => `<span class="${i < s.step || won ? 'past' : i === s.step ? 'now' : ''}">${s.kinds[i] ? icon(`m_${s.kinds[i]}`) : ''}</span>`).join('')}</div>
      <dl><div><dt>싸운 차례</dt><dd>${s.turns}</dd></div><div><dt>끊은 큰 공격</dt><dd>${s.breaks}</dd></div><div><dt>가장 센 한 번</dt><dd>${s.best}${face(s.by)}</dd></div></dl>
      ${bag()}<p class="rec" role="status"></p><button class="go">다시 떠나기</button></div></section>`;
    const again = $<HTMLButtonElement>('.go', screen);
    const rec = $('.rec', screen);
    again.disabled = true;
    // 결과는 서버가 정한다. 끊겨 있으면 닿을 때까지 기다린다(판은 서버에 남아 있어 창을 닫아도 잃지 않는다)
    let got = await R.result();
    while (!got && !dead) {
      await new Promise((r) => setTimeout(r, 1500));
      got = await R.result();
    }
    if (dead || !got) return;
    again.disabled = false;
    again.onclick = () => {
      play1('ui_click');
      R.clear();
      pick();
    };
    const up = Object.entries(got.gains).filter(([, n]) => n > 0);
    rec.innerHTML = `${up.map(([who, n]) => `<span>${face(who, 1)}<b>♥ +${n}</b></span>`).join('')}${won && got.team ? `<span>끝까지 <b>${got.team.clears}</b>번</span><span>가장 빨리 <b>${got.team.best}</b>차례</span>` : ''}`;
    if (up.length) options.onGains(got.gains);
  }

  let timer = 0;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (dead) return;
        if (app.dataset.at === 'fight') size();
        // 길 그림은 세로와 가로가 다른 그림이다. 모양 이름만 바꾸면 자리도 바뀐다
        else if (app.dataset.at === 'road') turnRoad();
      }, 120);
    },
    { signal: off.signal },
  );
  function turnRoad() {
    const road = $('.road', screen);
    const tall = app.clientWidth < app.clientHeight * 1.2;
    if (road.classList.contains('tall') === tall) return;
    road.classList.toggle('tall', tall);
    road.classList.toggle('wide', !tall);
    const at = tall ? TALL : WIDE;
    $$('.stop', road).forEach((el, i) => {
      el.style.left = `${at[i][0]}%`;
      el.style.top = `${at[i][1]}%`;
    });
    const pts = at.map(([x, y]) => `${x},${y}`);
    const [all, passed] = $$<SVGPolylineElement>('polyline', road);
    all.setAttribute('points', pts.join(' '));
    passed.setAttribute('points', pts.slice(0, R.s.step + 1).join(' '));
  }

  if (import.meta.env.DEV) Object.assign(window, { __trip: { R, submit, get busy() { return busy; }, get at() { return app.dataset.at; } } });

  return {
    open() {
      for (const p of ['faces', 'icons']) void load(p);
      if (!R.state) return pick();
      switch (R.s.phase) {
        case 'fight':
          void fightReady().then(() => !dead && fight(null, false));
          return;
        case 'gift':
          return void gift();
        case 'event':
          return void meet();
        case 'rest':
          return void camp([]);
        default:
          return void map();
      }
    },
    destroy() {
      dead = true;
      off.abort();
      clearTimeout(timer);
      for (const e of waits) clearTimeout(e.t);
      waits.clear();
      app.remove();
    },
  };
}
