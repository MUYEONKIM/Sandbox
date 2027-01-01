import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load } from '../trip/kit';
import { paint, press, shake, stamp } from '../trip/motion';
import { readyBrush } from '../trip/roadInk';
import { ASK, edges, figureArt, foePic, foesOf, goals, huntText, level, mark, push, short, standing, star } from './parts';
import { chapterMap, type ChapterMap } from './map';
import { boxed } from './loot';
import { calm, click, pageOf, type Page, type Stage } from './stage';

/** 지도를 이만큼 밀면 옆 챕터로 넘어간다. 화면의 양 끝 EDGE 안에서 시작한 것은 받지 않는다 */
const FAR = 56;
const EDGE = 24;

/**
 * 챕터 화면(2026-12-31): 위에 챕터 띠, 가운데 그 지역의 종이 지도와 에피소드 열, 아래에 고른 에피소드와 내 다섯.
 * 처음 열면 지금 도전할 에피소드가 골라져 있어 [출발]만 눌러도 된다. 가만히 있을 때는 아무것도 그리지 않는다.
 */
export function bookPage(stage: Stage): Page {
  const { saga, shell, signal } = stage;
  // 진행 중인 판을 마친 사이 해당 챕터가 닫혔을 수 있다.
  if (!saga.episode(saga.at)) saga.at = { ...saga.book.now };
  const { book } = saga;
  const el = pageOf('ch-book', `<nav class="ch-tabs" aria-label="챕터"></nav><div class="ch-strip"></div><div class="ch-ways">${push('ch-tell-again', '이야기', 1)}${push('ch-cross', '갈림길', 3)}</div><section class="ch-foot">${ink('pool', 0, '', 'spill')}<div class="ch-info"></div><div class="ch-five"></div><div class="ch-acts"></div></section>`, 'ch');
  const $ = <T extends HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const tabs = $('.ch-tabs');
  const strip = $('.ch-strip');
  let map: ChapterMap | null = null;
  let busy = false;

  const doorOf = (no: number) => {
    const c = saga.chapter(no)!;
    if (!c.ready) return '준비하고 있습니다';
    return c.open ? '' : `${no - 1}챕터를 깨면 열림`;
  };
  function drawTabs() {
    tabs.innerHTML = book.chapters
      .map((c) => {
        const shut = doorOf(c.no);
        const on = c.no === saga.at.chapter;
        const ready = c.boxes.some((b) => b.ready && !b.got);
        const chests = on && !shut && c.boxes.length ? `<button type="button" class="ch-box ${ready ? 'ready' : ''}" aria-label="별 상자 ${c.boxes.map((b) => `${b.stars}${b.got ? ' 받음' : ''}`).join(', ')}">${c.boxes.map((b) => `<i class="${b.got ? 'got' : b.ready ? 'can' : ''}">${mark('chest')}<small>${b.stars}</small>${b.ready && !b.got ? ASK : ''}</i>`).join('')}</button>` : '';
        // 옆 챕터의 "!"는 고른 챕터 쪽 끝에 있어, 좁은 화면에서 끝만 보일 때도 보인다
        return `<div class="ch-tab ${on ? 'on' : c.no < saga.at.chapter ? 'prev' : ''} ${shut ? 'shut' : ''}" data-no="${c.no}">${ink('stroke', on ? 5 : c.no % 4)}<button type="button" class="ch-land-pick" ${on ? 'aria-current="true"' : ''}><b><small>${c.no}챕터</small>${c.name}</b><span>${shut || `${star(true)}${c.stars} / 30`}</span></button>${chests}${!on && ready ? ASK : ''}</div>`;
      })
      .join('');
    showTab();
  }
  /** 고른 챕터와 그 별 상자가 띠 안에 다 보이게 민다. 붙은 뒤에야 폭을 안다 */
  function showTab() {
    const on = tabs.querySelector<HTMLElement>('.ch-tab.on');
    if (on) tabs.scrollLeft = on.offsetLeft - Math.max(0, tabs.clientWidth - on.offsetWidth) / 2;
    edges(tabs);
  }
  function drawMap() {
    const c = saga.chapter(saga.at.chapter)!;
    const asked = stage.asked().filter((a) => a.chapter === c.no).map((a) => a.no);
    map = chapterMap(c.region, c.name, saga.episodes(c.no), { asked });
    strip.replaceChildren(map.el);
    map.size();
    map.aim(saga.at.no);
  }
  /** 고른 에피소드에 나오는, 아직 남은 부탁의 적 */
  const hunted = () => stage.hunts(saga.episode(saga.at)!.fights).filter((h) => h.have < h.count);
  /** 둘째 되풀이 단추의 수: 남은 부탁의 사냥이 2~4판이면 채워지면 그 수, 아니면 다섯 */
  function many() {
    const foes = saga.episode(saga.at)!.fights.flat();
    const need = Math.max(0, ...hunted().map((h) => Math.ceil((h.count - h.have) / foes.filter((id) => id === h.id).length)));
    return need >= 2 && need <= 4 ? need : 5;
  }
  const mean = () => Math.round(saga.team.reduce((n, id) => n + (saga.hero(id)?.level ?? 1), 0) / saga.team.length);
  function drawInfo() {
    const e = saga.episode(saga.at)!;
    $('.ch-info').innerHTML = `<h1><b class="ch-num">${e.chapter}-${e.no}</b><b class="nm">${e.title}</b></h1><p>${e.line.join('<br>')}</p>${goals(e.stars, e.turns)}<div class="ch-foes">${foesOf(e.fights).map((id) => foePic(id, book.foes[id] ?? '')).join('')}<span class="ch-need ${mean() < e.level ? 'low' : ''}">${hunted().map((h) => `<span class="ch-hunt"><b class="ch-ask" aria-label="부탁">!</b>${huntText(h)}</span>`).join('')}<small>권장</small><b>Lv. ${e.level}</b></span></div>`;
    const before = e.no > 1 ? `${e.chapter}-${e.no - 1}` : `${e.chapter - 1}챕터`;
    const { n, max } = book.again;
    $('.ch-acts').innerHTML = `${e.open ? push('ch-start red', '출발', 5) : `<b class="ch-shut">${before}${e.no > 1 && /[136780]$/.test(before) ? '을' : '를'} 깨면 열림</b>`}
      ${e.wins ? `<div class="ch-again"><small>되풀이 <b>${n}</b> / ${max}</small>${push('ch-times', '×1', 2)}${push('ch-times', `×${many()}`, 3)}</div>` : ''}${push('ch-mates', `동료<span class="ch-todo"></span>`, 2)}`;
    for (const b of el.querySelectorAll<HTMLButtonElement>('.ch-times')) b.disabled = n >= max;
    drawAsk();
    // 글의 줄 수가 바뀌면 지도의 높이도 바뀐다. 같으면 아무 일도 하지 않는다
    map?.size();
  }
  /** [동료] 단추와 다섯의 얼굴에 붙는 "!" */
  function drawAsk() {
    for (const b of el.querySelectorAll<HTMLElement>('.ch-five .ch-mate')) b.querySelector('.ch-todo')!.innerHTML = saga.todo(b.dataset.id!).any ? ASK : '';
    const at = el.querySelector('.ch-mates .ch-todo');
    if (at) at.innerHTML = Object.keys(book.heroes).some((id) => saga.todo(id).any) ? ASK : '';
  }
  function drawFive() {
    $('.ch-five').innerHTML = saga.team.map((id, i) => `<button type="button" class="ch-mate ${i < 3 ? 'front' : 'back'}" data-id="${id}" aria-label="${saga.name(id)} 레벨 ${saga.hero(id)?.level}, ${i < 3 ? '앞' : '뒤'}">${standing(id, i)}<span class="ch-who">${short(saga.name(id))}</span>${level(saga.hero(id)?.level ?? 1)}<span class="ch-todo"></span></button>`).join('');
    drawAsk();
  }
  function choose(no: number) {
    if (no === saga.at.no) return;
    saga.at = { ...saga.at, no };
    sound.play('run_brush');
    map!.aim(no);
    stamp(el.querySelector('.ch-here > b')!, 180);
    drawInfo();
    paint($('.ch-info h1'), 220);
  }

  tabs.addEventListener('click', async (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!b || busy) return;
    const tab = b.closest<HTMLElement>('.ch-tab')!;
    const no = +tab.dataset.no!;
    if (b.matches('.ch-box.ready')) {
      const box = saga.chapter(no)!.boxes.find((x) => x.ready && !x.got)!;
      busy = true;
      press(b);
      let got: Awaited<ReturnType<typeof saga.box>> = null;
      if (await stage.ask(async () => void (got = await saga.box(no, box.stars)))) {
        drawTabs();
        if (got) await boxed(stage, el, got);
        await saga.packs();
        if (signal.aborted) return;
        drawAsk();
      }
      busy = false;
      return;
    }
    // 아직 열 수 없는 것도 누르면 까닭이 보인다
    if (b.matches('.ch-box')) {
      sound.play('deny');
      press(b);
      const c = saga.chapter(no)!;
      const next = c.boxes.find((x) => !x.got);
      return stage.say(next ? `별 ${next.stars}개에 열립니다 · 지금 ${c.stars}개` : '상자를 모두 열었습니다', 2400);
    }
    if (no === saga.at.chapter) return void press(tab);
    await turn(no);
  });
  /** 그 챕터로 넘긴다. 못 가는 곳이면 까닭을 보이고 false */
  async function turn(no: number) {
    if (doorOf(no)) {
      sound.play('deny');
      shake(tabs.querySelector(`[data-no="${no}"]`)!, 0.6);
      stage.say(saga.chapter(no)!.ready ? `${no - 1}챕터를 깨면 열립니다` : '아직 준비하고 있습니다', 2400);
      return false;
    }
    sound.play('paper');
    const list = saga.episodes(no);
    saga.at = { chapter: no, no: (list.find((e) => e.open && !e.wins) ?? list.filter((e) => e.open).at(-1) ?? list[0]).no };
    drawTabs();
    await Promise.race([load(`ink-map-${saga.chapter(no)!.region}`), new Promise((r) => setTimeout(r, 500))]);
    if (signal.aborted || saga.at.chapter !== no) return true;
    drawMap();
    drawInfo();
    paint(map!.el, 320);
    return true;
  }
  click(el, '.ch-ways .ch-go', (b) => {
    if (busy) return;
    sound.play('ui_click');
    press(b);
    if (b.matches('.ch-cross')) stage.crossroads();
    else stage.next('tales');
  });
  // 지도를 옆으로 밀면 앞뒤 챕터로 넘어간다. 화면 끝에서 시작한 손짓은 휴대폰의 뒤로 가기라 받지 않는다
  let from: { id: number; x: number; y: number; dx: number; live: boolean } | null = null;
  let slid = false;
  strip.addEventListener('pointerdown', (e) => {
    slid = false;
    if (busy || !e.isPrimary || e.button || e.clientX < EDGE || e.clientX > innerWidth - EDGE) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, live: false };
  });
  strip.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    from.dx = e.clientX - from.x;
    if (!from.live) {
      const dy = Math.abs(e.clientY - from.y);
      if (Math.max(Math.abs(from.dx), dy) < 10) return;
      if (Math.abs(from.dx) < dy * 1.5) return void (from = null);
      from.live = true;
      strip.setPointerCapture(from.id);
    }
    map!.el.style.transform = `translateX(${Math.round(from.dx * 0.4)}px)`;
  });
  const drop = (e: PointerEvent) => {
    if (!from || e.pointerId !== from.id) return;
    const { dx, live } = from;
    from = null;
    if (!live) return;
    slid = true;
    const page = map!.el;
    const at = page.style.transform;
    page.style.transform = '';
    const no = saga.at.chapter + (dx < 0 ? 1 : -1);
    const back = () => void (calm() || page.animate([{ transform: at }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }));
    if (e.type !== 'pointerup' || busy || Math.abs(dx) < FAR || !saga.chapter(no)) return back();
    void turn(no).then((ok) => ok || back());
  };
  strip.addEventListener('pointerup', drop);
  strip.addEventListener('pointercancel', drop);
  strip.addEventListener('click', (event) => {
    if (slid) return void (slid = false);
    const b = (event.target as Element).closest<HTMLButtonElement>('.ch-spot');
    if (b && !busy) choose(+b.dataset.no!);
  });
  el.addEventListener('click', async (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('.ch-foot button');
    if (!b || busy) return;
    if (b.matches('.ch-mate, .ch-mates')) {
      sound.play('ui_click');
      press(b);
      return stage.next(b.matches('.ch-mates') ? 'mate' : 'team');
    }
    busy = true;
    sound.play(b.matches('.ch-start') ? 'run_take' : 'ui_click');
    press(b);
    b.classList.add('on');
    const times = b.matches('.ch-times') ? Number(b.textContent!.replace(/\D/g, '')) : 1;
    const ok = await stage.ask(() => (b.matches('.ch-start') ? saga.start() : saga.again(times)));
    if (ok) return stage.next();
    b.classList.remove('on');
    busy = false;
  });

  // 왼쪽과 오른쪽은 에피소드를, Enter는 출발을
  shell.root.addEventListener('trip-key', (event) => {
    const e = (event as CustomEvent<KeyboardEvent>).detail;
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (by && !busy) {
      e.preventDefault();
      const to = Math.max(1, Math.min(saga.episodes(saga.at.chapter).length, saga.at.no + by));
      choose(to);
    } else if (e.key === 'Enter' && !e.repeat && !shell.root.activeElement) el.querySelector<HTMLButtonElement>('.ch-start')?.click();
  }, { signal });

  return {
    el,
    ready: Promise.all([readyBrush(), ...['map-paper', 'map-edge', 'way-marks', 'marks-forks', `ink-map-${saga.chapter(saga.at.chapter)!.region}`, ...saga.team.map(figureArt), ...foesOf(saga.episode(saga.at)!.fights).map((id) => `foe-${id}`)].map(load)]),
    size() {
      showTab();
      if (!map) {
        drawTabs();
        drawInfo();
        drawFive();
        drawMap();
      } else map.size();
    },
    shown() {
      void saga.packs().then(() => !signal.aborted && drawAsk());
      // 이기고 바로 돌아왔으면 부탁의 수가 조금 늦게 온다
      const had = JSON.stringify([stage.asked(), hunted()]);
      void saga.counted.then(() => {
        if (signal.aborted || busy || had === JSON.stringify([stage.asked(), hunted()])) return;
        drawMap();
        drawInfo();
      }, () => undefined);
      stamp(el.querySelector('.ch-here > b')!, 220, 120);
      paint($('.ch-info h1'), 240, 60);
      const go = el.querySelector('.ch-start');
      if (go) paint(go, 260, 160);
    },
  };
}
