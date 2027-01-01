import type { ChapterFork, ChapterForks, ChapterHero, ChapterStats } from '../../net/chapter';
import type { GearSlot, HeroBook, HeroPicks } from '../../net/run';
import { foodIconUrl, loadFoodIcons } from '../../game/cooking';
import { sound } from '../../sound/engine';
import type { TripRun } from '../trip/run';
import { gearPic, wornBy } from '../trip/bag';
import { signOf } from '../trip/forks';
import { dot, ink } from '../trip/ink';
import { load, markOf, numbersOf, sealOf, src, tripKit } from '../trip/kit';
import { paint, press, shake, stamp } from '../trip/motion';
import { gradeRite } from '../trip/rite';
import { ATK, figure, HP, named, rising, shard } from '../trek/parts';
import { deedOf, skillOf, turnOf } from './deeds';
import { ASK, DEF, edges, figureArt, rankTag, gauge, level, num, push, ratio, short, standing, TO } from './parts';
import { strength } from './loot';
import { wearing } from './wear';
import { calm, pageOf, type Page, type Stage } from './stage';

/** 싸움에 들고 가는 자리(전투의 명령 차례). 다섯째는 필살기라 바꿀 수 없다 */
const PLACES = [
  { act: 'attack', label: '공격' },
  { act: 'skill', label: '스킬' },
  { act: 'skill', label: '스킬' },
  { act: 'guard', label: '방어' },
  { act: 'special', label: '필살기' },
] as const;
const GEAR = [
  { slot: 'weapon', label: '무기' },
  { slot: 'coat', label: '옷' },
  { slot: 'accessory', label: '악세서리' },
] as const;
const LINES = [['atk', '공격력', ATK], ['def', '방어력', DEF], ['hp', '체력', HP]] as const;

/**
 * 동료 한 사람(2026-12-31): 레벨과 세 능력치의 지금 → 다음, 싸움에 들고 가는 기술 넷과 필살기, 장비 셋, [요리 먹이기], [등급]. 아래 줄에서 다른 사람을 고른다.
 * 기술과 장비는 누르면 그 자리에 바꿀 수 있는 것이 펼쳐지고, 누르면 바로 바뀐다. 기술의 수는 싸움에서 보이는 수다(deeds.ts).
 * 능력치는 레벨이 오를 때 저절로 오른다. 값은 모두 서버의 것이다.
 */
export function matePage(stage: Stage, first?: string): Page {
  const { saga, shell, signal } = stage;
  // 팀이 앞에, 나머지는 레벨이 높은 차례
  const all = [...saga.team, ...Object.values(saga.book.heroes).filter((h) => !saga.team.includes(h.id)).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((h) => h.id)];
  let who = first && saga.hero(first) ? first : all[0] === 'me' ? (all[1] ?? 'me') : all[0];
  let skills: HeroBook | null = null;
  /** 이 사람이 배운 기술의 갈래들 */
  let forks: ChapterForks['skills'] = [];
  /** 펼친 것: 요리, 기술 자리(0~4), 장비 자리. 하나만 펼친다 */
  let open: 'food' | number | GearSlot | null = null;
  const face = tripKit({ rules: { heroes: {} } } as unknown as TripRun, (id) => saga.name(id)).face;
  let busy = false;
  const el = pageOf('ch-soul', `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="ch-dim"></i><div class="ch-body"></div><header class="ch-name"></header><section class="ch-page"><div class="ch-lvrow"></div><div class="ch-stats"></div><button type="button" class="ch-free" hidden></button><div class="ch-skills"></div><div class="ch-foods" hidden></div><div class="ch-worn"></div><p class="ch-rise" hidden></p><div class="ch-does"></div></section><nav class="ch-row" aria-label="동료">${ink('pool', 0, '', 'spill')}<div>${all.map((id, i) => `<button type="button" class="ch-mate" data-id="${id}">${standing(id, i, true)}<span class="ch-who">${short(saga.name(id))}</span>${rankTag(saga.team, id)}${level(saga.hero(id)!.level)}<span class="ch-todo"></span></button>`).join('')}</div></nav>`, 'ch');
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
  /** 뒤에 붙는 바뀐 만큼. 장비를 바꾼 때에만 보인다 */
  const moved = (h: ChapterHero, was: ChapterStats) => {
    el.querySelectorAll('.ch-stat').forEach((row, i) => {
      const n = h.stats[LINES[i][0]] - was[LINES[i][0]];
      if (!n) return;
      const b = document.createElement('i');
      b.className = `ch-diff ${n > 0 ? 'more' : 'less'}`;
      b.textContent = n > 0 ? `+${num(n)}` : `−${num(-n)}`;
      row.querySelector('.n')!.prepend(b);
      stamp(b, 220, i * 60);
    });
  };
  const cost = (n: number) => (n ? `<span class="ch-cost" role="img" aria-label="기력 ${n}">${dot().repeat(n)}</span>` : '');
  const crew = () => skills?.roster[who];
  const strongerSpecial = (grade?: number) => grade === 5 && Object.values(skills?.moves ?? {}).some((m) => m.hero === who && m.act === 'special' && m.fine);
  /** 그 자리에 지금 든 기술 */
  const held = (at: number) => (at < 4 ? crew()?.skills[at] : (crew()?.special ?? Object.values(skills?.moves ?? {}).find((m) => m.hero === who && m.act === 'special')?.id));
  /** 아직 안 열린 기술의 때. 나는 등급 대신 챕터와 갈림길에서 이긴 군주의 수로 열린다 */
  const opens = (grade: number) => {
    const rank = skills!.ranks.find((x) => x.grade === grade);
    return who === 'me' ? `군주 ${rank?.wins ?? 0}명을 이기면 열림` : `${rank?.label ?? ''}에 열림`;
  };
  /** 그 기술의 갈래들과 고른 것 */
  const branch = (id: string): { pos: number; list: ChapterFork[]; now?: ChapterFork } | null => {
    const f = forks.find((x) => x.id === id);
    return f ? { pos: f.pos, list: f.forks, now: f.forks.find((x) => x.id === saga.hero(who)!.forks[f.pos]) } : null;
  };
  const has = (id: string) => crew()!.learned.includes(id) || crew()!.special === id;
  /** 갈래를 아직 고르지 않은 첫 자리 */
  const unsplit = () => PLACES.findIndex((_, at) => {
    const id = held(at);
    const f = id && has(id) ? branch(id) : null;
    return f && !f.now;
  });
  function drawSkills() {
    const box = $('.ch-skills');
    box.hidden = open === 'food' || typeof open === 'string';
    const free = $('.ch-free');
    const left = crew() ? saga.todo(who).forks : 0;
    // "!"는 묶음의 제목에 하나만 있다. 펼치면 갈래 줄이 대신 말한다
    free.hidden = open !== null || !left;
    free.innerHTML = `${ASK}갈래 ${['', '하나', '둘', '셋'][left] ?? left}${left > 1 ? '을' : '를'} 고를 수 있습니다`;
    if (!crew()) return void (box.innerHTML = '');
    box.innerHTML = PLACES.map(({ label }, at) => {
      const id = held(at);
      if (!id) return '';
      const m = skills!.moves[id];
      const shut = !has(id);
      const f = branch(id);
      const name = f?.now?.name ?? m.name;
      return `<button type="button" class="ch-skill ${shut ? 'shut' : ''} ${open === at ? 'on' : ''}" data-at="${at}" aria-expanded="${open === at}" aria-label="${label} ${name}">${ink('splat', at % 2, shut ? '--c:#241b16' : '--c:#4a2f22')}<span class="plus">${markOf(id)}${f?.now ? signOf(f.now.sign) : ''}</span><small>${label}</small><b>${name}</b></button>`;
    }).join('');
  }
  function drawWorn() {
    const box = $('.ch-worn');
    box.hidden = open === 'food' || typeof open === 'number';
    const { gear } = saga.todo(who);
    box.innerHTML = GEAR.map(({ slot, label }, i) => {
      const g = wornBy(saga.gear, who, slot);
      return `<button type="button" class="ch-thing ${g ? '' : 'none'} ${open === slot ? 'on' : ''}" data-slot="${slot}" aria-expanded="${open === slot}" ${saga.gear.bag ? '' : 'disabled'}>${ink('stroke', i + 2, '--c:#2b201a')}<span class="pic">${g ? gearPic(g, 96) : markOf(slot)}</span><span class="tx"><small>${label}</small><b>${g?.name ?? '비어 있음'}</b></span>${gear.includes(slot) ? ASK : ''}</button>`;
    }).join('');
  }
  /** 등급이 오르면 늘어나는 것 한 줄. 공격력과 체력은 등급의 덤만큼 바로 오른다(서버의 chapter_boost). 방어력은 레벨로만 오른다 */
  function rise(h: ChapterHero) {
    if (!h.up) return '';
    const grade = skills?.ranks.find((x) => x.label === h.up!.grade)?.grade;
    const news = Object.values(skills?.moves ?? {}).filter((m) => m.hero === who && m.grade === grade).sort((a, b) => a.pos - b.pos);
    const kind = (act: string) => (act === 'trait' ? '특성' : act === 'special' ? '필살기' : '기술');
    // 지금 챕터의 권장 레벨이 등급의 상한보다 높으면 올려도 상한은 그대로다
    const text = [...(h.up.cap > h.cap ? [`레벨 상한 ${h.cap}${TO}<b>${h.up.cap}</b>`] : []), '공격력, 체력 오름', ...news.map((m) => `새 ${kind(m.act)} <b>${m.name}</b>`), ...(strongerSpecial(grade) ? ['필살기가 더 세집니다'] : [])];
    return `<span>${h.up.grade}이 되면</span>${text.map((x) => `<span>${x}</span>`).join('')}`;
  }
  function drawDoes() {
    const h = saga.hero(who)!;
    const ripe = saga.todo(who).rank;
    const up = $('.ch-rise');
    up.innerHTML = open === null && h.cost > 0 ? rise(h) : '';
    up.hidden = !up.innerHTML;
    // 펼친 동안에는 닫기만 있다. 목록이 그만큼 높다
    if (open !== null) return void ($('.ch-does').innerHTML = push('shut', '닫기', 2));
    $('.ch-does').innerHTML = `${push(`feed ${ripe ? '' : 'red'}`, `<i class="ch-bowl"></i>요리 먹이기<em class="day">오늘 ${h.meals}/${h.mealMax}</em>`, 5)}${h.grade && h.cost > 0 ? push(`rank ${ripe ? 'red ripe' : ''}`, `등급${shard}<em><b>${h.shards}</b> / ${h.cost}</em>`, 2).replace('</button>', `${ripe ? ASK : ''}</button>`) : ''}`;
  }
  const foods = () => {
    const list = saga.book.foods.filter((f) => f.count > 0).sort((a, b) => b.xp - a.xp);
    return list.length ? list.map((f) => `<button type="button" class="ch-food" data-id="${f.id}" aria-label="${f.name} ${f.count}개">${ink('face', f.xp % 3, '--c:#4a2f22', 'bed')}<img src="${foodIconUrl(f.id)}" alt="" draggable="false"><b>${f.name}</b><small>${f.count}개</small><span>경험치 +${num(f.xp)}</span></button>`).join('') : '<p>가진 요리가 없습니다. 요리는 마을 주방에서 만듭니다.</p>';
  };
  /** 이 자리에 든 기술의 갈래 둘. 바뀌는 수는 갈래 없는 모습에 견준다 */
  function ways(at: number) {
    const id = held(at);
    const f = id && has(id) ? branch(id) : null;
    if (!f) return '';
    const h = saga.hero(who)!;
    const used = Object.keys(h.forks).length;
    const more = h.forkMax < 3 ? `레벨 ${(h.forkMax + 1) * 10}에 ${h.forkMax ? '하나 더' : '열림'}` : '';
    if (!h.forkMax) return `<p class="ch-sub">갈래<small>${more}</small></p>`;
    const plain = skillOf(h, skills!, id!);
    const free = !!f.now || used < h.forkMax;
    const note = f.now || !free ? more : '언제든 바꿀 수 있습니다';
    return `<p class="ch-sub">갈래<b>${used} / ${h.forkMax}</b>${note ? `<small>${note}</small>` : ''}${f.now ? push('unfork', '비우기', 1) : ''}</p>${f.list
      .map((x, i) => {
        const on = f.now === x;
        const turn = turnOf(plain, skillOf(h, skills!, id!, x));
        const nums = turn.nums.map((c) => `<span>${c.word} ${c.was}${TO}<b>${c.now}</b></span>`).join('');
        // 두 모습인 기술은 다른 모습의 것도 견준다
        const other = skills!.moves[id!].effect.form || x.patch.form ? turnOf(skillOf(h, skills!, id!, null, true), skillOf(h, skills!, id!, x, true)).text : '';
        return `<button type="button" class="ch-pick ch-way ${free ? '' : 'shut'} ${on ? 'on' : ''}" data-fork="${x.id}" aria-pressed="${on}">${ink('stroke', i + 2, `--c:${on ? 'var(--clot)' : free ? '#4a3428' : '#1f1713'}`)}<span class="plus">${markOf(id!)}${signOf(x.sign)}</span><span class="tx"><b>${x.name}</b><span class="ch-ws">${nums}</span><small>${turn.text || other ? `${turn.text}${other ? ` 다른 모습일 때는 ${other}` : ''}` : `${x.text}.`}</small></span></button>`;
      })
      .join('')}<p class="ch-sub">${PLACES[at].label}</p>`;
  }
  /** 그 자리에 끼울 수 있는 기술과 아직 안 열린 기술 */
  function picks(at: number) {
    const { act } = PLACES[at];
    const list = Object.values(skills!.moves).filter((m) => m.hero === who && m.act === act).sort((a, b) => a.grade - b.grade || a.pos - b.pos);
    return ways(at) + list.map((m, i) => {
      const f = branch(m.id)?.now;
      const k = skillOf(saga.hero(who)!, skills!, m.id, f);
      const { all, main, rest } = numbersOf(k);
      const got = has(m.id);
      const on = held(at) === m.id;
      return `<button type="button" class="ch-pick ${got ? '' : 'shut'} ${on ? 'on' : ''}" data-move="${m.id}" aria-pressed="${on}">${ink('stroke', i + 1, `--c:${on ? 'var(--clot)' : got ? '#33251d' : '#1f1713'}`)}<span class="plus">${markOf(m.id)}${f ? signOf(f.sign) : ''}</span><span class="tx"><b>${f?.name ?? m.name}${cost(k.cost)}</b><span class="ch-ws">${all}${main}${rest}</span><small>${got ? (f?.text ? `${f.text}.` : deedOf(k)) : opens(m.grade)}</small></span></button>`;
    }).join('');
  }
  /** 그 자리의 장비: 낀 것, 그다음은 센 것부터 */
  function things(slot: GearSlot) {
    const now = wornBy(saga.gear, who, slot);
    const all = new Map([...saga.gear.bag!.pieces, ...saga.gear.bag!.worn].map((g) => [g.serial, g]));
    const best = saga.todo(who).gear.includes(slot) ? Math.max(...[...all.values()].filter((g) => g.slot === slot && !g.wearer).map((g) => g.level)) : -1;
    let told = false;
    const list = [...all.values()].filter((g) => g.slot === slot).sort((a, b) => Number(b === now) - Number(a === now) || b.level - a.level || Number(!!a.wearer) - Number(!!b.wearer) || a.name.localeCompare(b.name));
    return list.length
      ? list.map((g, i) => `<button type="button" class="ch-pick gear ${g.wearer === who ? 'on' : ''}" data-piece="${g.serial}" aria-pressed="${g.wearer === who}">${ink('stroke', i + 1, `--c:${g.wearer === who ? 'var(--clot)' : '#33251d'}`)}<span class="pic">${gearPic(g, 96)}${sealOf(g.grade, 'small')}</span><span class="tx"><b>${g.name}</b><small>${strength(g, wearing(saga.hero(who)!, g))}</small></span>${g.wearer && g.wearer !== who ? `<span class="by" title="${saga.name(g.wearer)}">${face(g.wearer)}</span>` : ''}${!g.wearer && g.level === best && !told && (told = true) ? ASK : ''}</button>`).join('')
      : '<p>가진 것이 없습니다. 에피소드를 이기면 나옵니다.</p>';
  }
  function drawOpen() {
    const box = $('.ch-foods');
    box.hidden = open === null;
    box.classList.toggle('ch-picks', open !== null && open !== 'food');
    $('.ch-page').dataset.open = open === null ? '' : typeof open === 'number' ? 'move' : open === 'food' ? 'food' : 'gear';
    box.innerHTML = open === null ? '' : open === 'food' ? foods() : typeof open === 'number' ? picks(open) : things(open);
  }
  function drawKit() {
    drawSkills();
    drawWorn();
    drawOpen();
    drawDoes();
    fit();
  }
  /** 펼친 목록이 넘치면 마지막 줄이 반만 보이게 높이를 맞춘다. 더 있다는 표시다 */
  function fit() {
    const box = $('.ch-foods');
    box.style.maxHeight = '';
    if (open === null || open === 'food' || box.scrollHeight <= box.clientHeight + 4) return;
    const { top, height } = box.getBoundingClientRect();
    const down = box.scrollTop - top;
    let most = 0;
    for (const card of box.querySelectorAll('.ch-pick')) {
      const r = card.getBoundingClientRect();
      const half = r.top + down + r.height * 0.5;
      if (half <= height && half > most) most = half;
    }
    // 첫 줄도 반밖에 안 들어가면 그대로 둔다
    const first = box.querySelector('.ch-pick')?.getBoundingClientRect();
    if (first && most > first.bottom + down) box.style.maxHeight = `${Math.round(most)}px`;
  }
  function unfold(what: typeof open) {
    sound.play('ui_tab');
    open = what === open ? null : what;
    drawKit();
    $('.ch-foods').scrollTo(0, 0);
    fit();
    $('.ch-foods').querySelectorAll('.ch-pick, .ch-food').forEach((x, i) => i < 6 && paint(x, 200, i * 40));
    if (typeof open === 'string' && open !== 'food' && saga.gear.bag?.next) void saga.unpack().then(() => !signal.aborted && !busy && typeof open === 'string' && drawOpen());
  }
  function draw(was?: ChapterHero) {
    const h = saga.hero(who)!;
    $('.ch-name').innerHTML = `${named(h.name, 3)}${h.grade ? `<b class="ch-num">${h.grade}</b>` : ''}${rankTag(saga.team, who)}`;
    $('.ch-lvrow').innerHTML = `<span class="ch-big"><small>Lv.</small><b class="ch-num">${h.level}</b><em>/ ${h.cap}</em></span>${full(h) ? `<span class="ch-cap">${!h.up ? '가장 높은 레벨' : h.up.cap > h.cap ? `${h.up.grade}이 되면 ${h.up.cap}까지` : '레벨 상한'}</span>` : `<span class="ch-xp">${gauge(was && was.level === h.level ? ratio(was) : was ? 0 : ratio(h), ratio(h))}<em>${num(h.xp)} / ${num(h.need)}</em></span>`}`;
    $('.ch-stats').innerHTML = `${full(h) || !h.next ? '' : '<small class="ch-then">다음 레벨</small>'}${lines(h, was?.stats)}`;
    drawKit();
    drawRow();
  }
  function drawRow() {
    const h = saga.hero(who)!;
    for (const b of row.querySelectorAll<HTMLElement>('.ch-mate')) {
      const on = b.dataset.id === who;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', `${on}`);
      if (on) b.querySelector('.ch-lv > b')!.textContent = String(h.level);
      b.querySelector('.ch-todo')!.innerHTML = saga.todo(b.dataset.id!).any ? ASK : '';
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
    const got = saga.forks(id).then((x) => void (who === id && (forks = x)));
    await Promise.race([Promise.all([load(figureArt(id)), got]), new Promise((r) => setTimeout(r, 300))]);
    if (signal.aborted || who !== id) return;
    void got.then(() => !signal.aborted && who === id && !busy && drawKit());
    drawBody();
    draw();
    row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }

  /** 그 자리에 끼운다. 다른 자리에 있던 것이면 둘이 맞바뀐다 */
  async function carry(b: HTMLElement, at: number, id: string) {
    const old = crew()!.skills;
    if (!has(id) || at > 3 || old[at] === id) {
      sound.play('deny');
      return void shake(b, 0.5);
    }
    busy = true;
    const next = old.map((x, i) => (i === at ? id : x === id ? old[at] : x)) as unknown as HeroPicks;
    const work = stage.ask(() => saga.pick(skills!, who, next));
    // 답을 기다리지 않고 먼저 바뀐다. 거절되면 다시 그릴 때 제자리로 돌아온다
    sound.play('equip');
    drawKit();
    stamp($(`.ch-skill[data-at="${at}"] .plus`), 200);
    await work;
    if (signal.aborted) return;
    skills = await saga.moves();
    busy = false;
    drawKit();
  }
  /** 갈래를 고르거나 비운다 */
  async function split(b: HTMLElement, id: string | null) {
    const at = open as number;
    const f = branch(held(at)!)!;
    if (id === (f.now?.id ?? null) || (id && !f.now && !saga.todo(who).forks)) {
      sound.play('deny');
      return void shake(b, 0.5);
    }
    busy = true;
    b.classList.add('on');
    const ok = await stage.ask(() => saga.fork(who, f.pos, id));
    if (signal.aborted) return;
    busy = false;
    drawKit();
    drawRow();
    if (!ok) return;
    sound.play(id ? 'equip' : 'ui_tab');
    stamp($(`.ch-skill[data-at="${at}"] .plus`), 220);
  }
  async function wear(b: HTMLElement, serial: string) {
    const g = [...saga.gear.bag!.worn, ...saga.gear.bag!.pieces].find((x) => x.serial === serial)!;
    if (g.wearer === who) {
      sound.play('deny');
      return void shake(b, 0.5);
    }
    busy = true;
    const was = saga.hero(who)!.stats;
    b.classList.add('on');
    const ok = await stage.ask(() => saga.wear(who, g));
    if (signal.aborted) return;
    busy = false;
    draw();
    if (!ok) return;
    sound.play('equip');
    moved(saga.hero(who)!, was);
    stamp($(`.ch-thing[data-slot="${g.slot}"] .pic`), 220);
  }

  row.addEventListener('click', (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('.ch-mate');
    if (b) void to(b.dataset.id!);
  });
  $('.ch-page').addEventListener('click', async (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!b || busy) return;
    press(b);
    if (b.matches('.feed')) return unfold('food');
    if (b.matches('.ch-go.shut')) return unfold(open);
    if (b.matches('.ch-skill')) return unfold(+b.dataset.at!);
    if (b.matches('.ch-free')) return unfold(Math.max(0, unsplit()));
    if (b.matches('.ch-thing')) return unfold(b.dataset.slot as GearSlot);
    if (b.dataset.fork) return void split(b, b.dataset.fork);
    if (b.matches('.unfork')) return void split(b, null);
    if (b.dataset.move) return void carry(b, open as number, b.dataset.move);
    if (b.dataset.piece) return void wear(b, b.dataset.piece);
    const was = structuredClone(saga.hero(who)!);
    if (b.matches('.rank')) {
      if (was.shards < was.cost) {
        sound.play('deny');
        return void shake(b, 0.6);
      }
      busy = true;
      b.classList.add('on');
      if (await stage.ask(() => saga.promote(who))) {
        [skills, forks] = await Promise.all([saga.moves(), saga.forks(who)]);
        if (signal.aborted) return;
        const now = saga.hero(who)!;
        const news = Object.values(skills?.moves ?? {}).filter((m) => m.hero === who && m.grade === crew()?.level).map((m) => `<small>새 ${m.act === 'trait' ? '특성' : m.act === 'special' ? '필살기' : '기술'} ${m.name}</small>`);
        if (strongerSpecial(crew()?.level)) news.push('<small>필살기 강화</small>');
        draw(was);
        await gradeRite({ place: el, body: $('.ch-body'), was: was.grade!, now: now.grade!, alive: () => !signal.aborted, note: `${now.cap > was.cap ? `<span>레벨 ${now.cap}까지</span>` : ''}${news.join('')}` });
        if (signal.aborted) return;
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
  const moves = Promise.all([saga.forks(who).then((x) => void (forks = x)), saga.moves().then((b) => void (skills = b)), saga.packs()]);

  return {
    el,
    ready: Promise.all([Promise.race([moves, new Promise((r) => setTimeout(r, 500))]), ...['bg-camp-ruin', 'marks', 'marks-more', 'marks-folk', 'states', 'gear-96', 'seals-small', 'marks-forks', figureArt(who)].map(load)]),
    size() {
      edges(row);
      fit();
    },
    shown() {
      drawBody();
      draw();
      row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      edges(row);
      void moves.then(() => {
        if (signal.aborted) return;
        drawKit();
        drawRow();
      });
    },
  };
}
