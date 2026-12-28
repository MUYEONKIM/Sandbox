import type { BetweenMap } from '../../game/run/betweenMaps';
import type { PlainBook, PlainMapId, PlainMe, PlainPlace, PlainRegion, SpotKey } from '../../net/plains';
import { TripError } from '../../net/trip';
import { sound } from '../../sound/engine';
import { helpLetters, roadHelp, type HelpId } from '../../ui/helpText';
import { TRIP_ART as Art } from './art';
import { ink, INK_ART } from './ink';
import { GLYPH, pictured, load, src, tripKit } from './kit';
import { paint, rise, stamp } from './motion';
import { TripRun } from './run';
import { lettersScreen, mailOn } from './letters';
import { heroScreen, type HeroScreen } from './heroes';
import type { HeroBook } from '../../net/run';
import { runBack } from './runBack';
import { tripShell, type TripShell } from './shell';
import { tripMap, type TripMap } from './tripMap';
import { tripScreen, type TripScreen } from './ui';

/**
 * 평원에서 여는 창들(2026-12-27): 동료 고르기, 전투 하나, 쉼터, 낯선 곳. 그림과 모양은 동료 원정(ui.ts, style.css)과 같고 규칙과 값은 서버가 준다.
 * 창은 고른 것을 부르는 쪽(game/plainTrip.ts)에 넘기기만 한다.
 */
export interface PlainWindow {
  readonly isOpen: boolean;
  close(): void;
}
export interface PlainWindowHost {
  parent: HTMLElement;
  cover(on: boolean): void;
  /** 전투의 배경에 얹을 밤 색(CSS) */
  shade?(): string;
  /** 전투가 끝나 창을 닫기 전에 맵과의 사이를 덮는다(먹 장막). 다 덮이면 끝난다 */
  leave?(): Promise<void>;
}

const windowOf = (shell: TripShell): PlainWindow => ({
  close: () => shell.modal.close(),
  get isOpen() {
    return shell.modal.isOpen;
  },
});
const viewOf = (book: PlainBook) => new TripRun({ rules: book.rules, words: book.words, run: null, teams: [] });
const nothing = () => undefined;

/** 전투로 넘어가는 동안 비어 보이지 않게 그림을 미리 읽는다 */
export function warmFight(map: PlainMapId | null, party: readonly string[], foes: readonly string[]) {
  return Promise.all([...(map ? [BACKS[map]] : []), 'marks', 'states', 'ink-fx', 'faces', ...(party.some((id) => Art.folk.includes(id)) ? ['marks-folk'] : []), ...INK_ART, 'me', ...party, ...foes.map((f) => `foe-${f}`)].map(load));
}
/** 갈림길의 전투(배경 이름을 바로 준다) */
export function warmRunFight(back: string, party: readonly string[], foes: readonly string[]) {
  return Promise.all([load(back), warmFight(null, party, foes)]);
}
/** 맵마다 다른 전투 배경 */
const BACKS: Record<PlainPlace, string> = { duskfield: 'bg-dusk', goldpath: 'bg-day', bramble: 'bg-day', beasthill: 'bg-dusk', marshgate: 'bg-marsh', isleway: 'bg-marsh', blackpool: 'bg-fen', wraithfen: 'bg-fen', rootgate: 'bg-wood', gladeway: 'bg-wood', thornway: 'bg-wood', oldgrove: 'bg-grove', cragfoot: 'bg-crag', ledgepath: 'bg-crag', windgap: 'bg-crag', cragtop: 'bg-cragtop', prismgate: 'bg-prism', raypath: 'bg-prism', halomere: 'bg-prism', sevenaltar: 'bg-altar' };
/** 지역을 고를 때의 그림. 큰 맵이 없는 지역은 갈림길의 배경을 쓴다 */
const landBack = ({ id, entry }: PlainRegion) => (BACKS as Readonly<Record<string, string | undefined>>)[entry] ?? runBack(id, { kind: 'fight' });
/** 쉼터의 배경. 적지 않은 맵은 평원의 것이다 */
const CAMP_BACKS: Partial<Record<PlainPlace, string>> = { isleway: 'bg-camp-marsh', blackpool: 'bg-camp-marsh', gladeway: 'bg-camp-forest', thornway: 'bg-camp-forest', ledgepath: 'bg-camp-cliff', windgap: 'bg-camp-cliff', raypath: 'bg-camp-prism', halomere: 'bg-camp-prism' };
const campOf = (map: PlainMapId) => CAMP_BACKS[map] ?? 'bg-camp';
/** 낯선 곳마다의 배경(words.events의 id) */
const NOOK_BACKS: Readonly<Record<string, string>> = { pillar: 'nook-pillar', well: 'nook-well', thorn: 'nook-thorn', sunkboat: 'nook-boat', lampstone: 'nook-statue', sunkbell: 'nook-bell', webpack: 'nook-web', rootspring: 'nook-spring', vineshrine: 'nook-shrine', winch: 'nook-winch', oldnest: 'nook-nest', bellcairn: 'nook-bells', sundial: 'nook-sundial', glasstree: 'nook-glasstree', lostmirror: 'nook-mirror', cloudwell: 'nook-cloudwell', emptyswing: 'nook-emptyswing', opencage: 'nook-opencage', oldscope: 'nook-oldscope', fallenstar: 'nook-fallenstar', stardesk: 'nook-stardesk', handwall: 'nook-handwall', clearpool: 'nook-clearpool', nichelamp: 'nook-nichelamp', emptythrone: 'nook-emptythrone', letterbottles: 'nook-letterbottles', waterclock: 'nook-waterclock', blankbook: 'nook-blankbook', openshackle: 'nook-openshackle', offertable: 'nook-offertable', stoppedorgan: 'nook-stoppedorgan', rainwindow: 'nook-rainwindow', emptycoffin: 'nook-emptycoffin', buriedgate: 'nook-buriedgate', emptysaddle: 'nook-emptysaddle', singingbone: 'nook-singingbone', brokenlance: 'nook-brokenlance', emptyshell: 'nook-emptyshell', warmhollow: 'nook-warmhollow', glassflower: 'nook-glassflower', ashhut: 'nook-ashhut', obsidianchime: 'nook-obsidianchime' };
/** 쉼터가 있는 맵에 들어오면 앉은 그림을 미리 읽는다 */
export function warmCamp(map: PlainMapId, party: readonly string[]) {
  for (const n of [campOf(map), ...INK_ART, ...party.map((id) => `sit-${id}`)]) void load(n);
}
const FAILED = '서버에 닿지 못했습니다. 다시 해 주세요.';

/** 화면이 바뀔 때 한 번: 바닥의 먹이 올라오고 이름과 획이 차례로 그어지고 얻은 것이 찍힌다. first가 아니면 바닥은 그대로 둔다(낯선 곳) */
function drawIn(screen: HTMLElement, first = true) {
  const floor = screen.querySelector('.floor');
  if (floor && first) rise(floor, 300);
  const name = screen.querySelector('.box > .nm');
  if (name && first) paint(name, 240, 120);
  screen.querySelectorAll('.br').forEach((b, n) => paint(b, 240, (first ? 180 : 40) + n * 60, n % 2 === 1));
  screen.querySelectorAll('.mend > span').forEach((s, n) => stamp(s, 220, 160 + n * 110));
}

/** 떠나기: 원정 지도에서 지역을 고르고 이어서 동료 둘을 고른다. 서버가 지역을 하나만 켰으면 바로 동료를 고르고 region 없이 부른다. go가 끝나면 닫힌다(거절은 TripError).
 * heroes는 갈림길로 하는 지역들과 네 기술 편성이다. 편성이 null이면(서버에 없으면) 예전 고르기가 나온다 */
export function openPlainPick(host: PlainWindowHost, book: PlainBook, go: (two: readonly string[], region?: PlainRegion, heroes?: boolean, food?: string | null) => Promise<void>, heroes?: { lands: ReadonlySet<string>; book: Promise<HeroBook | null>; visit?: (map: BetweenMap) => void }): PlainWindow {
  const visit = heroes?.visit;
  const shell = tripShell(host.parent, '동료 원정', { help: 'plains', cover: host.cover });
  const lands = book.regions ?? [];
  let screen: TripScreen | HeroScreen | null = null;
  let map: TripMap | null = null;
  let last: string | undefined;
  let reading: ReturnType<typeof lettersScreen> | null = null;
  const back = shell.button('돌아가기', '돌아가기', () => {
    if (!(screen && 'back' in screen && screen.back())) places();
  });
  back.hidden = true;
  const clear = () => {
    screen?.destroy();
    screen = null;
  };
  const crew = async (region?: PlainRegion) => {
    clear();
    back.hidden = !region;
    const mine = heroes?.lands.has(region?.id ?? 'plain') ? await heroes.book : null;
    // 기다리는 사이에 닫거나 지도로 돌아갔다
    if (!shell.modal.isOpen || screen || (region && back.hidden)) return;
    if (mine) {
      screen = heroScreen(shell.root, {
        R: viewOf(book),
        book: mine,
        back: region ? landBack(region) : 'bg-day',
        two: book.me.party,
        onPlace: (at) => (back.hidden = !region && at === 'team'),
        leave: async (two, food) => {
          await go(two, region, true, food);
          shell.modal.close();
        },
      });
      return;
    }
    const old = tripScreen(shell.root, viewOf(book), {
      onPlace: nothing,
      onGains: nothing,
      two: book.me.party,
      ...(region && { back: landBack(region) }),
      leave: async (two) => {
        await go(two, region);
        shell.modal.close();
      },
    });
    screen = old;
    old.open();
  };
  /** 가진 초대장을 지도 한쪽에 놓는다. 열고 돌아오면 남은 만큼 다시 놓는다 */
  const mail = async (on: TripMap) => {
    const mine = await heroes?.book;
    helpLetters(!!mine?.draw);
    if (!mine || on !== map || !shell.modal.isOpen) return;
    const el = mailOn(mine, () => {
      sound.play('ui_click');
      const letters = lettersScreen(shell.root, viewOf(book), mine, () => {
        reading = null;
        el?.remove();
        if (shell.modal.isOpen) void mail(on);
      });
      reading = letters;
    });
    if (el) on.lay(el);
  };
  const places = () => {
    clear();
    map?.destroy();
    back.hidden = true;
    const landOf = (id: string) => lands.find((l) => l.id === id)!;
    map = tripMap(shell.root, {
      lands: lands.map(({ id, name }) => ({ id, name, open: !!book.me.open?.includes(id), beaten: !!book.me.beaten?.includes(id) })),
      view: (id) => landBack(landOf(id)),
      at: last,
      visit: visit && ((map) => {
        shell.modal.close();
        visit(map);
      }),
      pick: (id) => {
        last = id;
        void crew(landOf(id));
      },
    });
    void mail(map);
  };
  shell.whenClosed(() => {
    clear();
    reading?.close();
    map?.destroy();
  });
  if (lands.length) places();
  else void crew();
  return windowOf(shell);
}

/** 전투 하나. 끝나면 서버가 준 여정과 함께 닫힌다. 창만 닫으면 전투는 서버에 남고 end는 불리지 않는다 */
export function openPlainFight(host: PlainWindowHost, book: PlainBook, end: (me: PlainMe, won: boolean, gains: Record<string, number>) => void): PlainWindow {
  const spot = book.me.fight!.spot;
  const run = TripRun.plain(book);
  return fightWindow(host, run, BACKS[spot.split(':')[0] as PlainMapId], book.me.fight!.run.count === 0, async () => {
    const me = await run.settled();
    if (!me) return null;
    const won = (me.gone[spot] ?? 0) > 0;
    return () => end(me, won, won ? run.gains : {});
  });
}

/** 갈림길의 전투 하나(run은 Journey.meet이나 fight가 준 것). 끝나면 settle(Journey.settle)을 부르고 end 뒤에 닫힌다 */
export function openRunFight(host: PlainWindowHost, run: TripRun, back: string, land: string, settle: () => Promise<boolean>, end: () => void): PlainWindow {
  return fightWindow(host, run, back, !run.moved, async () => ((await settle()) ? end : null), roadHelp(land));
}

/** 전투 창. fresh면 막 닿은 전투라 들어오는 소리와 군주의 등장을 보인다. result는 서버의 결과를 받아 닫기 바로 전에 할 일을 준다(아직이면 null) */
function fightWindow(host: PlainWindowHost, run: TripRun, back: string, fresh: boolean, result: () => Promise<(() => void) | null>, help: HelpId = 'plains'): PlainWindow {
  const shell = tripShell(host.parent, '전투', { help, cover: host.cover });
  const { modal, say } = shell;
  let screen: TripScreen | null = null;
  let done = false;
  /** 결과는 서버가 정한다. 끊겨 있으면 닿을 때까지 기다린다(전투는 서버에 남아 있어 창을 닫아도 잃지 않는다) */
  const settle = async () => {
    if (done) return;
    done = true;
    let end = await result();
    while (!end && modal.isOpen) {
      await new Promise((r) => setTimeout(r, 1200));
      // 다시 여는 사이에 전투가 이어져 있으면(화면과 서버가 달랐으면) 그 전투로 돌아간다.
      if (run.state && !run.over) {
        done = false;
        return;
      }
      end = await result();
    }
    if (!end) return;
    if (modal.isOpen) await host.leave?.();
    end();
    modal.close();
  };
  const draw = () => {
    screen?.destroy();
    screen = null;
    if (!run.state) return void settle();
    done = false;
    screen = tripScreen(shell.root, run, { onPlace: nothing, onGains: nothing, over: () => void settle(), back, fresh, shade: host.shade?.() });
    fresh = false;
    screen.open();
  };
  run.onReset = draw;
  run.onLink = (down) => say(down ? '다시 잇는 중' : '');
  const onHide = () => void (document.hidden && run.flush());
  document.addEventListener('visibilitychange', onHide);
  shell.whenClosed(() => {
    document.removeEventListener('visibilitychange', onHide);
    screen?.destroy();
    run.close();
  });
  draw();
  return windowOf(shell);
}

/** 모닥불에서 떠오르는 불티(camp.css) */
const MOTES = Array.from({ length: 8 }, (_, i) => `<i style="left:${8 + ((i * 37) % 84)}%;animation-delay:${-i * 0.9}s"></i>`).join('');

export interface CampActions {
  me(): PlainMe;
  talk(who: string, reply: number): Promise<number>;
  swap(two: readonly string[]): Promise<void>;
  take(gift: string): Promise<void>;
}

/** 쉼터: 데리고 간 둘이 모닥불에 둘러앉은 장면과 할 일 셋. healed는 쉬면서 찬 체력 */
export function openPlainCamp(host: PlainWindowHost, book: PlainBook, map: PlainMapId, act: CampActions, healed: Record<string, number>): PlainWindow {
  const R = viewOf(book);
  const kit = tripKit(R);
  const { name, face, giftIcon, stand } = kit;
  const shell = tripShell(host.parent, '쉼터', { help: 'plains', cover: host.cover, calm: true });
  const { modal, root, say } = shell;
  let picking: TripScreen | null = null;
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = 'camp';
  app.innerHTML = `<div id="back" aria-hidden="true"><img class="on" src="${src(campOf(map))}" alt=""><i class="blaze"></i></div><div class="motes" aria-hidden="true">${MOTES}</div><main id="screen"></main>`;
  root.append(app);
  const screen = app.querySelector<HTMLElement>('#screen')!;
  const back = shell.button('돌아가기', '쉼터로 돌아가기', () => scene());
  /** 고를 것 한 줄: 불씨와 글(camp.css) */
  const lit = (v: string, text: string, off = false) => `<button class="ember" data-v="${v}" ${off ? 'disabled' : ''}><i class="seed"></i><span>${text}</span></button>`;
  const MIST = '<i class="mist"></i>';
  const seat = (id: string, at: string) => `<div class="sit ${at}" data-id="${id}">${pictured(id) ? `<img src="${src(`sit-${id}`)}" alt="" draggable="false">` : ''}</div>`;
  /** 앉은 그림은 다 읽힌 뒤에만 보인다. 못 읽으면 자리를 비운다 */
  const seated = () => {
    for (const img of screen.querySelectorAll<HTMLImageElement>('.sit img')) {
      const show = () => img.classList.add('seen');
      if (img.complete && img.naturalWidth) show();
      else img.onload = show;
    }
  };
  const on = (q: string, run: (v: string) => void) => {
    for (const b of screen.querySelectorAll<HTMLButtonElement>(q))
      b.addEventListener('click', () => {
        sound.play('ui_click');
        b.classList.add('on');
        run(b.dataset.v ?? '');
      });
  };
  /** 서버에 부탁하는 동안 단추를 막는다. 안 되면 알리고 false */
  const ask = async (work: () => Promise<void>) => {
    for (const b of screen.querySelectorAll('button')) b.disabled = true;
    say('');
    try {
      await work();
      return modal.isOpen;
    } catch (e) {
      if (modal.isOpen) {
        say(e instanceof TripError && e.message !== 'failed' ? '지금은 할 수 없습니다.' : FAILED);
        sound.play('deny');
        for (const b of screen.querySelectorAll('button')) {
          b.disabled = false;
          b.classList.remove('on');
        }
      }
      return false;
    }
  };

  function scene(note = '') {
    picking?.destroy();
    picking = null;
    app.hidden = false;
    back.hidden = true;
    say('');
    const { party, offer, bag } = act.me();
    screen.innerHTML = `<section class="camp"><div class="ring">${seat(party[0], 'left')}${seat(party[1], 'right')}</div>
      ${note ? `<div class="mend">${note}</div>` : ''}${bag.length ? `<div class="bag">${bag.map((g) => `<span title="${R.gift(g).name}">${giftIcon(g)}</span>`).join('')}</div>` : ''}
      <div class="menu">${MIST}${lit('talk', '이야기')}${lit('swap', '동료 바꾸기')}${lit('gift', '물건 챙기기', !offer.length)}</div></section>`;
    seated();
    on('.menu button', (v) => (v === 'talk' ? who() : v === 'swap' ? swap() : gifts()));
  }

  function who() {
    back.hidden = false;
    const { party } = act.me();
    screen.innerHTML = `<section class="camp"><div class="ring">${seat(party[0], 'left')}${seat(party[1], 'right')}</div>
      <div class="menu">${MIST}${party.map((id) => lit(id, name(id))).join('')}</div></section>`;
    seated();
    on('.menu button', (id) => void talk(id));
  }

  async function talk(id: string) {
    await load(id);
    if (!modal.isOpen) return;
    const n = act.me().tale[id];
    const tale = n === null || n === undefined ? null : R.words.tales[id]?.[n];
    const show = (say: string, opts: string[], mood = '', extra = '') => {
      screen.innerHTML = `<section class="talk one"><div class="cast">${stand(id, mood)}</div><div class="box">${MIST}<b class="nm">${name(id)}</b><p>${say}</p>${opts.length ? `<div class="opts">${opts.map((t, i) => lit(`${i}`, t)).join('')}</div>` : ''}</div>${extra}</section>`;
    };
    if (!tale) return void show(R.line(id, 'again'), []);
    show(tale.say, tale.replies.map((r) => r.t));
    on('.opts button', (v) => {
      let gain = 0;
      void ask(async () => void (gain = await act.talk(id, +v))).then((ok) => {
        if (!ok) return;
        const reply = tale.replies[+v];
        show(reply.a, [], reply.mood, gain > 0 ? `<div class="mend"><span>${face(id, 1)}<b>호감 +${gain}</b></span></div>` : '');
      });
    });
  }

  function gifts() {
    back.hidden = false;
    screen.innerHTML = `<section class="camp taking"><div class="shelf"><h2>물건 챙기기</h2><div class="gifts">${act
      .me()
      .offer.map((id) => {
        const g = R.gift(id);
        return `<button class="ember thing" data-v="${id}"><span class="pic">${giftIcon(id)}</span><span class="t"><b>${g.name}</b><span>${g.text}</span></span>${g.who ? face(g.who) : ''}</button>`;
      })
      .join('')}</div></div></section>`;
    on('.thing', (id) =>
      void ask(() => act.take(id)).then((ok) => {
        if (!ok) return;
        sound.play('item_drop');
        scene();
      }),
    );
  }

  function swap() {
    back.hidden = false;
    app.hidden = true;
    picking = tripScreen(root, R, {
      onPlace: nothing,
      onGains: nothing,
      two: act.me().party,
      back: campOf(map),
      label: '바꾸기',
      leave: async (two) => {
        const old = act.me().party;
        if (!old.every((id) => two.includes(id))) await act.swap(two);
        if (modal.isOpen) scene();
      },
    });
    picking.open();
  }

  shell.whenClosed(() => {
    picking?.destroy();
    app.remove();
    sound.overlay(null);
  });
  sound.overlay('trip_camp');
  const mended = Object.entries(healed).filter(([, n]) => n > 0);
  sound.play(mended.length ? 'camp_rest' : 'camp_in');
  scene(mended.map(([id, n]) => `<span>${face(id)}<b class="good">+${n}</b></span>`).join(''));
  return windowOf(shell);
}

/** 낯선 곳: 그 자리의 그림을 배경으로 한 사람이 말을 걸고 둘 가운데 하나를 고른다 */
export function openPlainNook(
  host: PlainWindowHost,
  book: PlainBook,
  spot: SpotKey,
  pick: (what: 'a' | 'b') => Promise<{ who: string | null; n: number; gift: string | null }>,
): PlainWindow | null {
  const event = book.words.events[book.nooks[spot] ?? ''];
  if (!event) return null;
  const R = viewOf(book);
  const { stand, box, face, giftIcon } = tripKit(R);
  const { party } = book.me;
  const who = party[Math.floor(Math.random() * party.length)];
  const shell = tripShell(host.parent, '낯선 곳', { help: 'plains', cover: host.cover });
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = 'talk';
  app.innerHTML = `<div id="back" class="found" aria-hidden="true"><img class="on" src="${src(NOOK_BACKS[book.nooks[spot] ?? ''] ?? 'bg-day')}" alt=""></div><main id="screen"></main>`;
  shell.root.append(app);
  const screen = app.querySelector<HTMLElement>('#screen')!;
  const show = (text: string, opts: string[], extra = '') => {
    screen.innerHTML = `<section class="talk one nook"><div class="cast">${stand(who)}</div>${box(who, text, opts)}${extra}</section>`;
    drawIn(screen, opts.length > 0);
    const list = [...screen.querySelectorAll<HTMLButtonElement>('.opts button')];
    for (const b of list)
      b.onclick = async () => {
        const what = b.dataset.v === '0' ? 'a' : 'b';
        for (const o of list) o.disabled = true;
        sound.play('ui_click');
        shell.say('');
        try {
          const got = await pick(what);
          if (!shell.modal.isOpen) return;
          if (got.gift) sound.play('item_drop');
          else if (got.n > 0) sound.play('trip_heal');
          else if (got.n < 0) sound.play('trip_hurt');
          show(
            what === 'a' ? event.got : event.passed,
            [],
            `<div class="mend got">${got.gift ? `<span>${ink('splat', 2)}${giftIcon(got.gift)}<b class="nm">${ink('stroke', 3)}${R.gift(got.gift).name}</b></span>` : ''}${got.n < 0 && got.who ? `<span class="hurt">${ink('stroke', 2)}${face(got.who, 2)}<b class="bad">−${-got.n}</b></span>` : ''}${got.n > 0 ? `<span class="heal">${ink('stroke', 4)}${GLYPH.heal}<b class="good">+${got.n}</b></span>` : ''}</div>`,
          );
        } catch (e) {
          if (!shell.modal.isOpen) return;
          if (e instanceof TripError && e.message === 'gone') return shell.modal.close();
          shell.say(FAILED);
          for (const o of list) o.disabled = false;
        }
      };
  };
  sound.play('nook_in');
  show(event[book.words.tones[who] ?? 'yo'], [event.a, event.b]);
  return windowOf(shell);
}
