import type { ChapterGain } from '../../net/chapter';
import { guestTasks } from '../../net/landmarkEvents';
import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, loadSoon } from '../trip/kit';
import { arrival, arrived } from '../trip/letters';
import { paint, press, stamp } from '../trip/motion';
import { readyBrush } from '../trip/roadInk';
import { arrows } from '../trip/road';
import { bookRun } from '../trip/roadMap';
import { ATK, HP, named, shard } from '../trek/parts';
import { lootHtml, tellGear } from './loot';
import { chapterMap } from './map';
import { DEF, figureArt, gauge, goals, huntText, num, push, ratio, short, standing, TO } from './parts';
import { calm, click, pageOf, wait, type Page, type Stage } from './stage';
import { finale, tellAll } from './story';

/** 결과가 열린 뒤 누르기를 받기까지. 단추도 그때 나온다 */
const HOLD_MS = 1300;
/** 막대가 차는 때와 레벨이 찍히는 때 */
const FILL_MS = 520;
const RISE_MS = 760;
/** 평균이 권장보다 이만큼까지 낮으면 다시 해 볼 만하다 */
const NEAR = 2;
/** 수를 세는 말 */
const COUNT = ['', '한', '두', '세', '네', '다섯'];
/** 한 번에 되풀이하는 수 */
const MANY = 5;

/**
 * 결과(2026-12-31): 위에 온 길, 아래에 다섯의 경험치와 레벨. 오른 사람은 뒤의 획이 불빛으로 솟고, 오른 공격, 방어, 체력이 적힌다.
 * 졌을 때는 같은 화면에서 권장 레벨과 평균 레벨이 별 대신 서고, 큰 단추는 그때 할 수 있는 일 하나다(lostWays). 셈은 모두 서버가 한 것(run.end)이다.
 */
export function endPage(stage: Stage): Page {
  const { saga, shell, signal } = stage;
  const run = saga.r;
  const end = run.end!;
  const ending = finale(run);
  const at = { chapter: run.chapter, no: run.no };
  const chapter = saga.chapter(run.chapter)!;
  const opened = end.opened.episode;
  // 막 이긴 것과 새로 열린 것까지 그린 길
  const list = saga.episodes(run.chapter).map((e) => {
    if (e.no === run.no && end.won) return { ...e, open: true, wins: Math.max(1, e.wins), stars: end.stars.map((s, i) => s || end.had[i]) as typeof end.stars };
    return opened?.chapter === e.chapter && opened.no === e.no ? { ...e, open: true } : e;
  });
  const map = list.length ? chapterMap(run.region, chapter.name, list, { quiet: true, fresh: opened?.chapter === run.chapter ? opened.no : 0 }) : null;
  const next = end.won ? (opened ? saga.episode(opened) : saga.after(at)) : null;
  const go = next && saga.chapter(next.chapter)?.ready ? next : null;
  const again = run.again > 0;
  /** 지고 나서 되풀이한 것이면 큰 단추가 그 에피소드로 돌아간다 */
  const lost = again && saga.lost && saga.episode(saga.lost) ? saga.lost : null;
  // 진 화면: 오른 뒤의 평균으로 다시 해 볼 만한지 본다
  const grown = end.heroes.filter((h) => h.now.level > h.was.level);
  // 견줄 때는 반올림하지 않은 평균을 쓴다
  const mean = end.heroes.reduce((n, h) => n + h.now.level, 0) / Math.max(1, end.heroes.length);
  const near = mean >= end.level - NEAR;
  // 뒤에서 기다리는 사람이 오른 것으로는 같은 싸움이 달라지지 않는다
  const worth = near && grown.some((h) => h.id === 'me' || saga.front.includes(h.id));
  /** 누구의 레벨이 올랐는지. 셋부터는 수만 */
  const whose = grown.length === end.heroes.length ? '모두의' : grown.length > 2 ? `${COUNT[grown.length]} 사람의` : grown.length === 1 && grown[0].id === 'me' ? '내' : `${grown.map((h) => (h.id === 'me' ? '나' : short(h.name))).join(' ').replace(/(.) /, (_, c: string) => `${c}${(c.charCodeAt(0) - 0xac00) % 28 ? '과' : '와'} `)}의`;

  // 더 올릴 등급이 없는 사람의 조각은 결과의 두 자리에서 모두 뺀다.
  const shards = Object.fromEntries(Object.entries(end.shards).filter(([id]) => saga.hero(id)?.grade !== 'SPR'));
  const one = (h: ChapterGain, i: number) => {
    const up = h.now.level > h.was.level;
    const grew = up ? ([[ATK, '공격', h.now.stats.atk - h.was.stats.atk], [DEF, '방어', h.now.stats.def - h.was.stats.def], [HP, '체력', h.now.stats.hp - h.was.stats.hp]] as const).map(([m, name, n]) => `<span>${m}${name}<b>+${num(n)}</b></span>`).join('') : `<span>경험치<b>+${num(h.xp)}</b></span>`;
    const got = shards[h.id]?.got ?? 0;
    return `<div class="ch-one ${up ? 'rose' : ''}" data-id="${h.id}" style="--i:${i}"><span class="ch-stand">${standing(h.id, i, up)}</span><b class="nm">${short(h.name)}</b><span class="ch-to"><small>Lv.</small><b>${h.was.level}</b>${up ? `${TO}<b class="up">${h.now.level}</b>` : ''}</span>${h.capped ? `<span class="ch-cap">${saga.hero(h.id)?.up ? '레벨 상한' : '최고 레벨'}</span>` : gauge(up ? 0 : ratio(h.was), ratio(h.now), i % 2)}<span class="ch-grew">${grew}</span><span class="ch-shard">${got ? `${shard}<small>조각</small><b>+${got}</b>` : ''}</span></div>`;
  };
  const mine = saga.learned().map((m) => `<span><small>새 ${m.act === 'trait' ? '특성' : m.act === 'special' ? '필살기' : '기술'}</small><b>${m.name}</b></span>`);
  if (end.rise?.fine) mine.push('<span><b>필살기 강화</b></span>');
  const news = [
    ...(end.opened.chapter ? [`<span class="ch-new">${ink('stroke', 3, '--c:var(--clot)')}<b>${end.opened.chapter}챕터 ${saga.chapter(end.opened.chapter)?.name ?? ''}</b><small>열림</small></span>`] : []),
    ...(ending ? [] : end.joined).map((id) => `<span class="ch-new">${ink('stroke', 4, '--c:var(--clot)')}<b>${saga.name(id) || end.heroes.find((h) => h.id === id)?.name || ''}</b><small>합류</small></span>`),
    ...(mine.length ? [`<span class="ch-new mine">${ink('stroke', 5, '--c:var(--clot)')}<small>나</small>${mine.join('')}</span>`] : []),
  ].join('');
  // 팀에 없는 사람의 조각과 장비는 아래 한 줄에
  const others = Object.fromEntries(Object.entries(shards).filter(([id]) => !end.heroes.some((h) => h.id === id)));
  const loot = lootHtml(saga, others, end.gear, 0, end.foods ?? []);
  const count = again ? `<span class="ch-count">${end.wins}번 이김</span>` : '';
  const el = pageOf(
    'ch-end',
    `<div class="ch-strip"></div><header class="ch-head"><h1>${named(end.won ? `${run.chapter}-${run.no} ${run.title}` : '이번에는 졌습니다', 1, end.won ? '--c:var(--blood)' : '')}</h1>${again ? '' : end.won ? `${goals(end.stars.map((s, i) => s || end.had[i]), end.limit, end.turns)}` : `<span class="ch-mean"><small>권장</small><b>Lv. ${end.level}</b><small>평균</small><b class="${Math.round(mean) < end.level ? 'low' : ''}">Lv. ${Math.round(mean)}</b></span>${grown.length ? `<p class="ch-word">${whose} 레벨이 올랐습니다.${worth ? ' 다시 해 볼 만합니다.' : ''}</p>` : ''}`}${count}<p class="ch-hunt" hidden></p></header>
    <section class="ch-sum"><div class="ch-ones">${end.heroes.map(one).join('')}</div><div class="ch-acts">${news || loot ? `<div class="ch-loot">${news}${loot}</div>` : ''}${!map || ending ? push('to-book red', '지도', 5) : end.won ? `${lost ? push('to-lost red', `${lost.chapter}-${lost.no} 다시`, 5) : go ? push('on-next red', '다음 에피소드', 5) : push('to-book red', '챕터 지도', 5)}${push('re', '한 번 더', 2)}` : `<p class="ch-hint">${end.hint ? `<b>${end.hint}</b>` : ''}<small>질 때도 경험치를 받습니다.</small></p><span class="ch-lost"></span>`}</div></section>`,
    'ch',
  );
  el.dataset.run = run.id;
  el.classList.toggle('lost', !end.won);
  tellGear(el);
  /** 부탁의 사냥감이 나온 판이면 이름과 수 한 줄. 방금 이긴 것까지 센 수는 0.5초까지만 기다리고, 늦게 오면 그때 고쳐 쓴다 */
  const drawHunt = () => {
    const line = el.querySelector<HTMLElement>('.ch-hunt')!;
    const list = stage.hunts(run.fights);
    line.hidden = !list.length;
    // 다 채운 부탁은 누구에게 가야 하는지 함께
    const to = [...new Set(list.flatMap((h) => h.to ?? []))];
    line.innerHTML = list.map(huntText).join('') + to.map((name) => `<span>${name}에게 가기</span>`).join('');
  };
  guestTasks.addEventListener('change', drawHunt, { signal });
  /** 바로 앞의 이긴 에피소드: 오늘 되풀이할 수 있을 때만 */
  const before = saga.book.episodes.filter((e) => e.wins && (e.chapter < at.chapter || (e.chapter === at.chapter && e.no < at.no))).at(-1);
  const ready = saga.team.find((id) => saga.hero(id));
  const doable = () => saga.team.find((id) => saga.todo(id).any);
  const hungry = () => saga.book.foods.some((f) => f.count > 0) && saga.team.some((id) => { const h = saga.hero(id); return !!h && h.meals < h.mealMax && h.level < h.cap; });
  /** 진 뒤의 단추들. 되풀이는 누르면 바로 한다. 큰 것은 하나: 앞에서 싸운 사람이 올라 해 볼 만하면 다시 도전, 할 일이나 요리가 있으면 동료 키우기, 되풀이가 남았으면 앞 에피소드 */
  function lostWays() {
    const box = el.querySelector<HTMLElement>('.ch-lost');
    if (!box) return;
    const left = Math.min(MANY, saga.book.again.max - saga.book.again.n);
    const redo = before && left > 0;
    const best = worth ? 're' : doable() || hungry() ? 'raise' : redo ? 'redo' : 're';
    const ways = [['re', '다시 도전'], ['raise', '동료 키우기'], ...(redo ? [['redo', `${before!.chapter}-${before!.no} ${left > 1 ? `${COUNT[left]} 번 ` : ''}되풀이`]] : [])];
    box.innerHTML = `${push(`${best} red`, ways.find(([cls]) => cls === best)![1], 5)}<span>${ways.filter(([cls]) => cls !== best).map(([cls, text], i) => push(cls, text, 3 + i)).join('')}</span>`;
    bind();
  }
  const strip = el.querySelector<HTMLElement>('.ch-strip')!;
  if (map) strip.append(map.el);
  else strip.innerHTML = '<div class="ch-paper"></div>';

  let busy = false;
  /** 되풀이한다. 다른 기기에서 오늘 것을 다 썼으면 챕터 지도로 간다 */
  async function repeat(b: HTMLButtonElement, where: typeof at, times: number) {
    let some = false;
    if (!(await leave(b, async () => {
      saga.at = where;
      const { n, max } = saga.book.again;
      some = n < max;
      if (some) await saga.again(times);
    }))) return;
    if (some) return stage.next();
    stage.say('오늘 되풀이를 다 했습니다', 2400);
    stage.next('book');
  }
  /** 결과를 닫고 다음으로. 닫기는 두 번 불러도 같다 */
  async function leave(b: HTMLButtonElement, then: () => Promise<unknown> | void) {
    if (busy) return;
    busy = true;
    sound.play('run_take');
    press(b);
    b.classList.add('on');
    let finished = false;
    if (await stage.ask(async () => {
      if (ending) {
        el.classList.add('ch-home');
        const finishedStory = await tellAll(stage, end.after, async () => {
          await saga.reload();
          if (signal.aborted) return;
          if (saga.run?.id !== run.id) return stage.next();
          await welcome();
        });
        if (!finishedStory) return;
      }
      if (saga.run?.id !== run.id) return stage.next();
      await saga.done(run.id);
      if (signal.aborted) return;
      if (saga.run) return stage.next();
      await then();
      finished = true;
    }) && finished) return true;
    el.classList.remove('ch-home');
    b.classList.remove('on');
    busy = false;
    return false;
  }
  click(el, '.on-next', async (b) => {
    if (await leave(b, () => void (saga.at = { chapter: go!.chapter, no: go!.no }))) stage.next('book');
  });
  async function toBook() {
    if (await leave(el.querySelector<HTMLButtonElement>('.to-book')!, () => undefined)) stage.next('book');
  }
  click(el, '.to-book', toBook);
  /** 진 화면의 단추는 나중에 생기므로 그때 다시 붙인다 */
  function bind() {
    click(el, '.raise', async (b) => {
      if (await leave(b, () => undefined)) stage.next('mate', doable() ?? end.lowest ?? ready);
    });
    click(el, '.redo', (b) => {
      if (busy) return;
      saga.lost = at;
      void repeat(b, { chapter: before!.chapter, no: before!.no }, saga.book.again.max - saga.book.again.n > 1 ? MANY : 1);
    });
    click(el, '.re', async (b) => {
      if (again) return void repeat(b, at, run.again);
      saga.at = at;
      if (await leave(b, () => saga.start())) stage.next();
    });
    click(el, '.to-lost', async (b) => {
      if (!busy) saga.at = lost!;
      if (await leave(b, () => saga.start())) stage.next();
    });
  }
  if (end.won) bind();
  arrows(shell.root, () => (el.isConnected ? [...el.querySelectorAll<HTMLButtonElement>('.ch-go')] : []));

  /** 막대가 차고 레벨이 찍힌다. 여러 레벨이 올라도 한 번에 */
  function fill() {
    el.querySelectorAll<HTMLElement>('.ch-one').forEach((x, i) => {
      const late = x.querySelector('.late');
      const h = end.heroes[i];
      const rose = h.now.level > h.was.level;
      const from = rose ? 0 : ratio(h.was);
      const wait0 = 200 + i * 70;
      if (late && !calm()) {
        const cut = late as HTMLElement;
        const t = (v: number) => `translateX(${((v - 1) * 100).toFixed(1)}%)`;
        const back = (v: number) => `translateX(${((1 - v) * 100).toFixed(1)}%)`;
        const steps = rose ? [ratio(h.was), 1, 0, ratio(h.now)] : [from, ratio(h.now)];
        const at = rose ? [0, 0.6, 0.601, 1] : [0, 1];
        const time = { duration: FILL_MS + (rose ? 200 : 0), delay: wait0, easing: 'ease-out', fill: 'backwards' as const };
        cut.animate(steps.map((v, k) => ({ transform: t(v), offset: at[k] })), time);
        cut.firstElementChild!.animate(steps.map((v, k) => ({ transform: back(v), offset: at[k] })), time);
      }
      const hit = RISE_MS + i * 70;
      if (rose) {
        x.querySelectorAll('.ch-to > .up').forEach((n) => stamp(n, 240, hit));
        const fire = x.querySelector('.tk-rise.fire');
        if (fire && !calm()) fire.animate([{ transform: 'rotate(-90deg) scaleX(0)' }, { transform: 'rotate(-90deg)' }], { duration: 360, delay: hit - 120, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      }
      x.querySelectorAll('.ch-grew > span').forEach((n, k) => paint(n, 200, hit + 80 + k * 70));
      const got = x.querySelector('.ch-shard');
      if (got?.firstChild) stamp(got, 200, hit + 200);
    });
    if (end.heroes.some((h) => h.now.level > h.was.level)) window.setTimeout(() => !signal.aborted && sound.play('trip_star_3'), RISE_MS);
  }

  /** 새로 온 사람은 만남 장면을 본 뒤 이 판에서 한 번만 보인다. */
  async function welcome() {
    const met = `${run.id}:joined`;
    if (end.joined.length && !arrived(met)) await arrival(el, met, end.joined.map((id) => ({ id, name: saga.name(id) || end.heroes.find((h) => h.id === id)?.name || '' })), 0, bookRun({ rules: saga.rules!, words: saga.book.words }));
  }

  return {
    el,
    toBook: ending ? toBook : undefined,
    ready: Promise.all([Promise.race([saga.packs(), wait(500)]).then(lostWays), Promise.race([saga.counted.then(drawHunt, drawHunt), wait(500).then(drawHunt)]), readyBrush(), ...['map-paper', 'map-edge', 'gear-96', `ink-map-${run.region}`, ...end.heroes.map((h) => figureArt(h.id))].map(load)]),
    size() {
      map?.size();
      map?.aim(run.no);
    },
    async shown() {
      if (!ending) await welcome();
      if (signal.aborted) return;
      sound.play(end.won ? 'trip_win' : 'paper');
      stage.hold(HOLD_MS);
      void loadSoon('way-marks', 300);
      if (map) stamp(el.querySelector('.ch-here > b')!, 240, 120);
      paint(el.querySelector('.ch-head h1')!, 240, 40);
      el.querySelectorAll('.ch-goals > .on > .ch-star').forEach((s, i) => stamp(s, 220, 260 + i * 130));
      const fresh = el.querySelector('.ch-spot.fresh .fig');
      if (fresh) stamp(fresh, 260, 760);
      el.querySelectorAll('.ch-new, .ch-loot > .ch-got').forEach((x, i) => paint(x, 240, 700 + i * 120));
      el.querySelectorAll('.ch-acts .ch-go').forEach((b, i) => paint(b, 240, HOLD_MS - 200 + i * 60));
      fill();
      await wait(0);
    },
  };
}
