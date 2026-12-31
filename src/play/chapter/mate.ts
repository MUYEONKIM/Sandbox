import type { ChapterHero, ChapterStats } from '../../net/chapter';
import type { HeroBook } from '../../net/run';
import { foodIconUrl, loadFoodIcons } from '../../game/cooking';
import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, markOf, src } from '../trip/kit';
import { paint, press, shake, stamp } from '../trip/motion';
import { ATK, figure, HP, named, rising, shard } from '../trek/parts';
import { DEF, figureArt, gauge, level, num, push, ratio, short, standing, TO } from './parts';
import { calm, pageOf, type Page, type Stage } from './stage';

const GRADES = ['R', 'SR', 'SSR', 'UR', 'UIR', 'SPR'];
const LINES = [['atk', '공격력', ATK], ['def', '방어력', DEF], ['hp', '체력', HP]] as const;

/**
 * 동료 한 사람(2026-12-31): 레벨과 세 능력치의 지금 → 다음, 기술, [요리 먹이기], [등급]. 아래 줄에서 다른 사람을 고른다.
 * 능력치는 레벨이 오를 때 저절로 오른다. 값은 모두 서버의 것이다.
 */
export function matePage(stage: Stage, first?: string): Page {
  const { saga, shell, signal } = stage;
  // 팀이 앞에, 나머지는 레벨이 높은 차례
  const all = [...saga.team, ...Object.values(saga.book.heroes).filter((h) => !saga.team.includes(h.id)).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((h) => h.id)];
  let who = first && saga.hero(first) ? first : all[0] === 'me' ? (all[1] ?? 'me') : all[0];
  let skills: HeroBook | null = null;
  let eating = false;
  let busy = false;
  const el = pageOf('ch-soul', `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="ch-dim"></i><div class="ch-body"></div><header class="ch-name"></header><section class="ch-page"><div class="ch-lvrow"></div><div class="ch-stats"></div><div class="ch-skills"></div><div class="ch-foods" hidden></div><div class="ch-does"></div></section><nav class="ch-row" aria-label="동료">${ink('pool', 0, '', 'spill')}<div>${all.map((id, i) => `<button type="button" class="ch-mate" data-id="${id}">${standing(id, i, true)}<span class="ch-who">${short(saga.name(id))}</span>${level(saga.hero(id)!.level)}</button>`).join('')}</div></nav>`, 'ch');
  const $ = <T extends HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const row = $('.ch-row > div');

  const full = (h: ChapterHero) => h.level >= h.cap;
  const lines = (h: ChapterHero, was?: ChapterStats) => {
    const most = Math.max(1, (h.next ?? h.stats).hp * 1.35);
    // 막대는 세 능력치의 크기를 견주지 않는다: 제 다음 값에 견준 자리다
    return LINES.map(([key, name, m], i) => {
      const [now, next] = [h.stats[key], full(h) ? null : h.next?.[key]];
      const room = key === 'hp' ? most : (h.next ?? h.stats)[key] * (key === 'atk' ? 1.6 : 2.1);
      return `<div class="ch-stat">${ink('stroke', i + 1, '--c:#14100ed9')}<b class="nm">${m}${name}</b>${gauge(now / room, (next ?? now) / room, i % 2)}<span class="n"><b class="${was && was[key] < now ? 'ch-grown' : ''}">${num(now)}</b>${next ? `${TO}<b class="up">${num(next)}</b>` : ''}</span></div>`;
    }).join('');
  };
  function drawSkills() {
    const h = saga.hero(who)!;
    const rank = h.grade ? GRADES.indexOf(h.grade) + 1 : (skills?.roster.me?.level ?? 1);
    const mine = skills ? Object.values(skills.moves).filter((m) => m.hero === who && m.act !== 'trait').sort((a, b) => a.grade - b.grade || a.pos - b.pos) : [];
    // 열린 것 모두와 다음에 열릴 것 하나
    const got = mine.filter((m) => m.grade <= rank);
    const more = mine.find((m) => m.grade > rank);
    $('.ch-skills').innerHTML = [...got.slice(-5), ...(more ? [more] : [])].map((m, i) => `<span class="ch-skill ${m.grade > rank ? 'shut' : ''}">${ink('splat', i % 2, m.grade > rank ? '--c:#241b16' : '--c:#4a2f22')}${markOf(m.id)}<b>${m.grade > rank ? GRADES[m.grade - 1] : m.name}</b></span>`).join('');
  }
  function drawDoes() {
    const h = saga.hero(who)!;
    const ripe = h.cost > 0 && h.shards >= h.cost;
    $('.ch-does').innerHTML = `${eating ? push('shut', '닫기', 2) : push(`feed ${ripe ? '' : 'red'}`, `<i class="ch-bowl"></i>요리 먹이기<em>${h.meals} / ${h.mealMax}</em>`, 5)}${h.grade && h.cost > 0 ? push(`rank ${ripe ? 'red ripe' : ''}`, `등급${shard}<em><b>${h.shards}</b> / ${h.cost}</em>`, 2) : ''}`;
  }
  function drawFoods() {
    const box = $('.ch-foods');
    box.hidden = !eating;
    $('.ch-skills').hidden = eating;
    if (!eating) return;
    const list = saga.book.foods.filter((f) => f.count > 0).sort((a, b) => b.xp - a.xp);
    box.innerHTML = list.length ? list.map((f) => `<button type="button" class="ch-food" data-id="${f.id}" aria-label="${f.name} ${f.count}개">${ink('face', f.xp % 3, '--c:#4a2f22', 'bed')}<img src="${foodIconUrl(f.id)}" alt="" draggable="false"><b>${f.name}</b><small>${f.count}개</small><span>경험치 +${num(f.xp)}</span></button>`).join('') : '<p>가진 요리가 없습니다</p>';
  }
  function draw(was?: ChapterHero) {
    const h = saga.hero(who)!;
    $('.ch-name').innerHTML = `${named(h.name, 3)}${h.grade ? `<b class="ch-num">${h.grade}</b>` : ''}`;
    $('.ch-lvrow').innerHTML = `<span class="ch-big"><small>Lv.</small><b class="ch-num">${h.level}</b><em>/ ${h.cap}</em></span>${full(h) ? `<span class="ch-cap">${h.up ? `${h.up.grade}이 되면 ${h.up.cap}까지` : '가장 높은 레벨'}</span>` : `<span class="ch-xp">${gauge(was && was.level === h.level ? ratio(was) : was ? 0 : ratio(h), ratio(h))}<em>${num(h.xp)} / ${num(h.need)}</em></span>`}`;
    $('.ch-stats').innerHTML = lines(h, was?.stats);
    drawSkills();
    drawFoods();
    drawDoes();
    for (const b of row.querySelectorAll<HTMLElement>('.ch-mate')) {
      const on = b.dataset.id === who;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', `${on}`);
      if (on) b.querySelector('.ch-lv > b')!.textContent = String(h.level);
    }
  }
  function drawBody() {
    $('.ch-body').innerHTML = `${rising('fire', 1)}${rising('', 0)}<span class="tk-pic">${figure(who)}</span>`;
    if (!calm()) $('.ch-body .tk-pic').animate([{ transform: 'translateX(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
  async function to(id: string) {
    if (id === who || busy) return;
    who = id;
    sound.play('ui_click');
    await Promise.race([load(figureArt(id)), new Promise((r) => setTimeout(r, 300))]);
    if (signal.aborted || who !== id) return;
    drawBody();
    draw();
    row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }

  row.addEventListener('click', (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('.ch-mate');
    if (b) void to(b.dataset.id!);
  });
  $('.ch-page').addEventListener('click', async (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!b || busy) return;
    press(b);
    if (b.matches('.feed, .shut')) {
      sound.play('ui_click');
      eating = b.matches('.feed');
      drawFoods();
      drawDoes();
      return;
    }
    const was = structuredClone(saga.hero(who)!);
    if (b.matches('.rank')) {
      if (was.shards < was.cost) {
        sound.play('deny');
        return void shake(b, 0.6);
      }
      busy = true;
      b.classList.add('on');
      if (await stage.ask(() => saga.promote(who))) {
        skills = await saga.moves();
        if (signal.aborted) return;
        sound.play('trip_star_3');
        draw(was);
        stamp($('.ch-name > .ch-num'), 280);
      } else b.classList.remove('on');
      busy = false;
      return;
    }
    if (!b.matches('.ch-food')) return;
    // 못 먹는 까닭은 그 자리의 글로 보인다: 오늘 다 먹었거나 상한이다
    if (was.meals >= was.mealMax || full(was)) {
      sound.play('deny');
      shake(b, 0.6);
      return stage.say(full(was) ? '레벨이 상한입니다' : '오늘은 더 먹을 수 없습니다', 1800);
    }
    busy = true;
    if (await stage.ask(() => saga.feed(who, b.dataset.id!))) {
      const now = saga.hero(who)!;
      sound.play(now.level > was.level ? 'trip_star_3' : 'trip_heal');
      draw(was);
      if (now.level > was.level) {
        stamp($('.ch-big > .ch-num'), 260);
        el.querySelectorAll('.ch-stat .ch-grown').forEach((x, i) => stamp(x, 220, 120 + i * 90));
      } else paint($('.ch-xp .late'), 260);
    }
    busy = false;
  });
  shell.root.addEventListener('trip-key', (event) => {
    const { key } = (event as CustomEvent<KeyboardEvent>).detail;
    const by = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    if (by) void to(all[(all.indexOf(who) + by + all.length) % all.length]);
  }, { signal });
  loadFoodIcons();
  const moves = saga.moves().then((b) => void (skills = b));

  return {
    el,
    ready: Promise.all([Promise.race([moves, new Promise((r) => setTimeout(r, 500))]), ...['bg-camp-ruin', 'marks', 'marks-more', 'marks-folk', figureArt(who)].map(load)]),
    shown() {
      drawBody();
      draw();
      row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      void moves.then(() => !signal.aborted && drawSkills());
    },
  };
}
