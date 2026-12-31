import { sound } from '../../sound/engine';
import type { SfxKey } from '../../sound/catalog';
import { TripError } from '../../net/trip';
import { extras, fightScreen, type FightHost, type FightScreen } from './fight';
import { ink, INK_ART } from './ink';
import { moreOf, warmVfx } from './vfx';
import { COMMANDS, commandsOf, GLYPH, load, src, tripKit } from './kit';
import { pairArt } from './pairs';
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
  /** 평원: 고른 둘로 떠나거나 바꾼다(거절은 TripError). 없으면 원정의 판을 시작한다 */
  leave?(two: readonly string[]): Promise<void>;
  /** 평원: 처음부터 골라 둔 둘과 단추 글 */
  two?: readonly string[];
  label?: string;
  /** 평원: 전투 하나가 끝났다. 챙기기, 길, 끝 화면은 나오지 않는다 */
  over?(won: boolean): void;
  /** 평원: 전투의 배경(쉼터의 바꾸기는 쉼터 배경)과, 막 닿은 전투인지(들어오는 소리와 군주의 등장) */
  back?: string;
  fresh?: boolean;
  /** 평원: 전투의 배경에만 얹는 밤 색(CSS) */
  shade?: string;
  /** 깊은 원정(play/trek): 전투에 더하는 것(fight.ts FightHost) */
  more?: Pick<FightHost, 'absent' | 'auto' | 'flow' | 'bustOf' | 'headroom'>;
}

const KIND: Record<string, string> = { easy: '싸움', mid: '싸움', hard: '큰 무리', elite: '강적', event: '낯선 곳', rest: '쉼터', boss: '군주' };
const ERRORS: Record<string, string> = { limit: '오늘은 더 떠날 수 없습니다.', off: '지금은 떠날 수 없습니다.', 'player is down': '쓰러져 있습니다.', failed: '서버에 닿지 못했습니다. 잠시 뒤 다시 해 주세요.' };
const TWO_KEY = 'trip-two';

const TALL = [[24, 92], [58, 83.5], [32, 75], [68, 63], [36, 54], [66, 45], [34, 32], [58, 20]];
const WIDE = [[6, 72], [16, 50], [27, 68], [39, 46], [50, 66], [61, 46], [72, 66], [87, 84]];

export function tripScreen(root: ShadowRoot, R: TripRun, options: TripScreenOptions): TripScreen {
  const app = document.createElement('div');
  app.id = 'app';
  app.innerHTML = '<div id="back" aria-hidden="true"><img alt=""><img alt=""></div><div id="veil" aria-hidden="true"></div><main id="screen"></main><div id="cut" aria-hidden="true"></div>';
  root.append(app);
  const $ = <T extends Element = HTMLElement>(q: string, at: Element = app) => at.querySelector<T>(q)!;
  const $$ = <T extends Element = HTMLElement>(q: string, at: Element = app) => [...at.querySelectorAll<T>(q)];
  const screen = $('#screen');
  const cut = $('#cut');
  const backs = $$<HTMLImageElement>('#back img');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CREW = R.rules.crew;
  const off = new AbortController();
  let dead = false;
  const play1 = (key: SfxKey) => sound.play(key);
  const kit = tripKit(R);
  const { name, icon, giftIcon, face, stand, setMood, low, bar, words, box } = kit;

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
  let shown = 0;
  let backNow = '';
  function go(at: string, back?: string) {
    app.dataset.at = at;
    if (back) app.dataset.back = back;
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
  const placeBack = (step: number) => (step >= 7 ? 'bg-night' : step >= 3 ? 'bg-ruinwind' : 'bg-ruin');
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
  let notes = '';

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
    go('pick', options.back ?? 'bg-ruin');
    let on = options.two?.length === 2 ? [...options.two] : savedTwo();
    screen.innerHTML = `<section class="pick"><h1>${options.label ? '동료 바꾸기' : '동료 원정'}</h1><div class="lineup">${CREW.map((id, n) => `<button class="who" data-id="${id}" data-tone="${id}" aria-pressed="false"><span class="plate" style="--n:${n % 3}">${stand(id)}<i class="dusk" style="-webkit-mask-image:url(${src(id)});mask-image:url(${src(id)})"></i></span><b class="nm">${ink('stroke', n, `--c:var(--blood);transform:rotate(${n % 2 ? 1.2 : -1.4}deg)`)}<span>${name(id)}</span></b></button>`).join('')}</div>
      <div class="kit">${ink('pool')}${[0, 1].map(() => '<div class="set"></div>').join('')}<div class="leave"><p class="rec" role="status"></p><button class="go">${options.label ?? '떠나기'}</button></div></div></section>`;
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
        d.classList.toggle('none', !on[i]);
        const id = on[i];
        if (d.dataset.id === (id ?? '')) return;
        d.dataset.id = id ?? '';
        d.dataset.tone = id ?? '';
        d.innerHTML = id ? `<b class="nm">${name(id)}</b><ul>${commandsOf(R, id).map((k, n) => `<li>${icon(k)}<small>${COMMANDS[n]}</small><b class="sk">${R.skill(k).name}</b><span class="ws">${words(k)}</span></li>`).join('')}</ul>` : '';
      });
      const team = on.length === 2 ? teamOf(on) : undefined;
      rec.innerHTML = team ? `<span>끝까지 <b>${team.clears}</b>번</span><span>가장 빨리 <b>${team.best}</b>차례</span>` : '';
      leave.disabled = on.length < 2;
    };
    for (const b of $$('.who', screen))
      b.onclick = () => {
        const id = b.dataset.id!;
        on = on.includes(id) ? on.filter((x) => x !== id) : [...on, id].slice(-2);
        play1('trip_pick');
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
        if (options.leave) return await options.leave(on);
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
    screen.innerHTML = `<section class="road ${tall ? 'tall' : 'wide'}"><div class="panes">${['day', 'dusk', 'night'].map((d, i) => `<div class="pane ${i === now ? 'here' : ''}"><img src="${src(`way-${d}`)}" alt=""></div>`).join('')}<img class="lord" src="${src(`foe-${R.rules.packs.boss[0][0]}`)}" alt="">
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
    // 효과 그림은 여기서 GPU에 올린다(늦으면 기다리지 않고, 올라올 때까지 붓 자국으로 그린다)
    const show = calm.matches ? null : Promise.race([warmVfx(moreOf(R.fight!.foes)), new Promise((r) => setTimeout(r, 700))]);
    await Promise.all([...new Set(R.fight!.foes.map((f) => `foe-${f.kind}`)), options.back ?? placeBack(s.step), ...extras(R), 'ink-fx', ...INK_ART, ...s.party.map((p) => p.id)].map(load));
    await show;
    for (const p of s.party) void load(`${p.id}-great`);
    // 둘의 그림은 열린 짝을 데려온 판에서만, 한가할 때 받는다
    const both = R.rules.pair && pairArt(R.rules.pair.id);
    if (both) (window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1200)))(() => !dead && void load(both), { timeout: 5000 });
  }

  // ── 이야기 ──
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
    go('talk', 'bg-camp-ruin');
    await Promise.all(['bg-camp-ruin', ...two].map(load));
    if (dead) return;
    play1(rest.some((p) => p.n) ? 'camp_rest' : 'camp_in');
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

  // ── 싸움(fight.ts) ──
  let battle: FightScreen | null = null;
  function fight(line: string | null, fresh: boolean) {
    go('fight', options.back ?? placeBack(R.s.step));
    if (options.shade) app.style.setProperty('--shade', options.shade);
    battle?.close();
    battle = fightScreen({ R, app, screen, cut, kit, calm, signal: off.signal, root, over: won, ...options.more }, line, fresh);
  }
  async function won() {
    battle?.close();
    battle = null;
    if (options.over) return options.over(R.over === 'win');
    cut.className = '';
    cut.innerHTML = '';
    if (R.s.phase === 'end') return end(R.over === 'win');
    return R.s.phase === 'gift' ? gift() : map();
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
        if (app.dataset.at === 'fight') battle?.size();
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

  if (import.meta.env.DEV) Object.assign(window, { __trip: { R, get at() { return app.dataset.at; } } });

  return {
    open() {
      for (const p of ['faces', 'marks', 'states']) void load(p);
      if (!R.state) return pick();
      switch (R.s.phase) {
        case 'fight':
          void fightReady().then(() => !dead && fight(options.fresh ? (R.s.party.find((h) => h.id !== 'me' && h.id !== options.more?.absent)?.id ?? null) : null, !!options.fresh));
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
