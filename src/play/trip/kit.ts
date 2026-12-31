import { assetUrl } from '../../assetUrl';
import { TRIP_ART as Art } from './art';
import { folkMark } from './folk';
import { guestMark } from './guests';
import { signOf } from './forks';
import { dot, ink } from './ink';
import type { TripRun } from './run';
import type { TripSkill } from '../../game/tripRules';

/** 원정 화면들이 같이 쓰는 조각(2026-12-27 ui.ts에서 나눔): 얼굴, 서 있는 그림, 기술과 물건의 붓 표식, 체력 줄, 말 칸. 글자(HTML)로 돌려준다. */
/** 묶음에서 한 칸을 고르는 CSS 변수(붓 표식은 한 색 마스크다) */
export const maskAt = (i: number, cols: number, rows: number) => `--p:${((i % cols) / (cols - 1)) * 100}% ${(Math.floor(i / cols) / (rows - 1)) * 100}%`;
/** 작은 표식(states.webp). 색은 글씨 색을 따른다 */
const G = (i: number) => `<i class="g" style="${maskAt(i, 5, 6)}" aria-hidden="true"></i>`;
export const GLYPH: Record<string, string> = Object.fromEntries([...Object.entries(Art.states).map(([k, i]) => [k, G(i)]), ...Object.entries(Art.lights).map(([k, i]) => [k, `<i class="g pm" style="${maskAt(i, 4, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.storms).map(([k, i]) => [k, `<i class="g ct" style="${maskAt(i, 4, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.signs).map(([k, i]) => [k, `<i class="g sn" style="${maskAt(i, 4, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.echoes).map(([k, i]) => [k, `<i class="g cv-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.depths).map(([k, i]) => [k, `<i class="g ab-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.seals).map(([k, i]) => [k, `<i class="g jd-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.sips).map(([k, i]) => [k, `<i class="g vl-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.scales).map(([k, i]) => [k, `<i class="g dr-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.mires).map(([k, i]) => [k, `<i class="g bn-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries(Art.embers).map(([k, i]) => [k, `<i class="g vc-g" style="${maskAt(i, 2, 2)}" aria-hidden="true"></i>`]), ...Object.entries({ taunt: 'taunt', counter: 'counter', delay: 'delay', summon: 'summon', drain: 'drain', convert: 'convert' }).map(([k, at]) => [k, `<i class="g mr" style="${maskAt(Art.more[at], 6, 9)}" aria-hidden="true"></i>`]), ...Object.entries(Art.nextSigns).map(([k, i]) => [k, `<i class="g gs next7" style="${maskAt(i, 12, 6)}" aria-hidden="true"></i>`]), ...Object.entries(Art.guestSigns).map(([k, i]) => [k, `<i class="g gs" style="${maskAt(i, 12, 6)}" aria-hidden="true"></i>`]), ...['trace', 'recall', 'cool'].map((k) => [k, `<i class="g fk" style="${maskAt(Art.own[k], 12, 7)}" aria-hidden="true"></i>`])]);
/** 기술, 물건, 장비 자리의 붓 표식 */
export const markOf = (skill: string) => {
  const own = guestMark(skill);
  if (own >= 0) return `<i class="ic gs${Art.guests.indexOf(skill.slice(0, skill.lastIndexOf('_'))) >= 6 ? ' next7' : ''}" style="${maskAt(own, 12, 6)}"></i>`;
  const id = folkMark(skill);
  if (id in Art.own) return `<i class="ic fk" style="${maskAt(Art.own[id], 12, 7)}"></i>`;
  return id in Art.icons || !(id in Art.more) ? `<i class="ic" style="${maskAt(Art.icons[id] ?? 0, 6, 6)}"></i>` : `<i class="ic mr" style="${maskAt(Art.more[id], 6, 9)}"></i>`;
};

/** 전투의 명령 넷. 사람마다 기술 셋이 앞의 셋에 하나씩 맞는다 */
export const COMMANDS = ['공격', '스킬', '방어', '아이템'];
const SKILLS: Record<string, string[]> = {
  me: ['cut', 'flurry', 'stand'],
  barista: ['pour', 'shot', 'cup'],
  smith: ['hammer', 'forge', 'anvil'],
  doctor: ['point', 'dose', 'aid'],
  stargazer: ['ray', 'meteor', 'chart'],
  explorer: ['pick', 'rope', 'gale'],
  chef: ['pan', 'flame', 'meal'],
};
/** 공격, 스킬, 방어 차례의 기술. 표에 없는 사람은 규칙의 차례대로 */
export const commandsOf = (R: TripRun, who: string) => {
  const all = R.rules.heroes[who].skills;
  // 네 기술 원정: 들고 온 차례 그대로
  if (all.length === 4) return all;
  const mine = SKILLS[who];
  return mine?.every((id) => all.includes(id)) ? mine : all;
};

/** 서 있는 그림에서 얼굴의 자리: 가운데, 머리 위, 턱(그림 너비와 높이의 비율) */
const HEADS: Record<string, [number, number, number]> = {
  me: [0.47, 0.03, 0.27],
  barista: [0.52, 0, 0.285],
  smith: [0.5, 0.045, 0.285],
  doctor: [0.51, 0.03, 0.285],
  stargazer: [0.51, 0.045, 0.285],
  explorer: [0.55, 0.01, 0.285],
  chef: [0.51, 0, 0.285],
  shepherd: [0.48, 0.032, 0.275],
  trapper: [0.48, 0.061, 0.275],
  lamplighter: [0.50, 0.039, 0.275],
  watcher: [0.49, 0.050, 0.275],
  mirrorkeeper: [0.50, 0.007, 0.275],
  rosekeeper: [0.50, 0.072, 0.275],
  ringsmith: [0.51, 0.021, 0.275],
  duneguide: [0.47, 0.044, 0.275],
  cavepainter: [0.50, 0.011, 0.275],
  letterdiver: [0.49, 0.048, 0.275],
  eggkeeper: [0.51, 0.019, 0.275],
  glassblower: [0.48, 0.062, 0.275],
  gatekeeper: [0.47, 0.064, 0.275],
  namekeeper: [0.50, 0.020, 0.275],
  visitor_01: [0.50, 0.045, 0.275],
  visitor_02: [0.48, 0.050, 0.275],
  visitor_03: [0.53, 0.030, 0.275],
  visitor_04: [0.48, 0.080, 0.275],
  visitor_05: [0.485, 0.060, 0.275],
  visitor_07: [0.50, 0.045, 0.275],
  visitor_08: [0.50, 0.045, 0.275],
  visitor_09: [0.50, 0.045, 0.275],
  visitor_10: [0.50, 0.045, 0.275],
  visitor_11: [0.50, 0.045, 0.275],
  visitor_12: [0.50, 0.045, 0.275],
  visitor_13: [0.50, 0.045, 0.275],
  visitor_06: [0.52, 0.060, 0.275],
};

export type Hp = { hp: number; max: number };

export const src = (name: string) => assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${name}.webp`);

/** '덫 치우는 자 도담'에서 도담. 아직 하는 일만 아는 사람은 그대로 */
export const called = (full: string) => {
  const last = full.split(' ').at(-1)!;
  // '나'는 플레이어의 칸에만 쓴다
  if (last === '나') return full.split(' ')[0];
  return /^자$|길잡이$/.test(last) ? full : last;
};
/** 크게 쓰는 이름: 하는 일은 작게 위에, 이름은 크게 아래에 */
export const titled = (full: string) => {
  const last = / 나$/.test(full) ? '나' : called(full);
  return last === full ? full : `<small class="job">${full.slice(0, -last.length - 1)}</small>${last}`;
};
/** 그 사람의 그림이 있는지 */
export const pictured = (id: string) => !Art.undrawn.includes(id);
const MISSING = new Set(Art.undrawn.flatMap((id) => [id, `mood-${id}`, `${id}-great`, `sit-${id}`]));
/** 모닥불 곁에 앉은 사람(camp.css의 .ring 안). 그림이 없으면 빈자리 */
export const seat = (id: string, at: string) => `<div class="sit ${at}" data-id="${id}">${pictured(id) ? `<img src="${src(`sit-${id}`)}" alt="" draggable="false">` : ''}</div>`;
/** 앉은 그림은 다 읽힌 뒤에만 보인다. 못 읽으면 자리를 비운다 */
export const seated = (root: ParentNode) => {
  for (const img of root.querySelectorAll<HTMLImageElement>('.sit img')) {
    const show = () => img.classList.add('seen');
    if (img.complete && img.naturalWidth) show();
    else img.onload = show;
  }
};
/** 그림을 읽는다(한 번 읽은 것은 다시 읽지 않는다). 아직 없는 사람의 그림은 부르지 않는다 */
const loaded = new Map<string, Promise<void>>();
export const load = (n: string) => {
  if (MISSING.has(n)) return Promise.resolve();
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
/** 장면에 쓸 그림을 기다린다. 응답이 멎으면 false: 그림 없이 지나가 싸움이 멈추지 않는다 */
export const loadSoon = (n: string, ms = 1500) => Promise.race([load(n).then(() => true), new Promise<boolean>((r) => void setTimeout(r, ms, false))]);

/** 그림 묶음에서 한 칸을 고르는 CSS */
export const cell = (i: number, cols: number, rows: number) => `background-position:${cols > 1 ? ((i % cols) / (cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(i / cols) / (rows - 1)) * 100 : 0}%`;
/** 등급의 봉인(글자가 새겨진 그림). 작은 것은 색으로 갈리는 작은 묶음을, 승급 장면은 큰 묶음을 쓴다 */
export const sealOf = (grade: string, size: '' | 'small' | 'big' = '') => `<i class="seal ${size}" role="img" aria-label="${grade}" style="${cell(Art.grades.indexOf(grade), 3, 2)}"></i>`;

/** 닳는 체력 줄: 먹 바탕, 뒤따라 주는 밝은 자국, 남은 체력. 값은 --v(0~1) */
export const hpLine = (v: number, n = 0) => `<span class="hp" style="--v:${v}">${ink('bar', n, '--c:var(--ink)')}<span class="cut late">${ink('bar', n + 1)}</span><span class="cut">${ink('bar', n + 1)}</span><em></em></span>`;

/** 표식과 숫자 하나 */
export const word = (g: string, n: number | string) => `<span class="w w-${g}">${GLYPH[g.split(' ')[0]]}${n === '' ? '' : `<b>${n}</b>`}</span>`;
/** 기술 표의 값에서 보일 숫자들: 가장 큰 것 하나(main)와 나머지. dmg는 지금 줄 피해, hit은 그 색 */
export function numbersOf(k: Partial<TripSkill>, dmg = k.dmg, hit = 'hit') {
  const out: string[] = [];
  const add = (g: string, n: number | string) => out.push(word(g, n));
  if (k.dmg) add(hit, (k.hits ?? 1) > 1 ? `${dmg}×${k.hits}` : dmg!);
  if (k.summon) add('summon', k.summon);
  if (k.heal) add('heal', k.heal);
  if (k.shield) add('guard', k.shield);
  if (k.counter) add('counter', k.counter);
  if (k.boost) add('boost', `+${k.boost}`);
  if (k.vs_burn) add('burn vs', `불붙은 적 +${k.vs_burn}`);
  if (k.brk) add('brk', `+${k.brk}`);
  if (k.burn) add('burn', k.burn);
  if (k.mark) add('mark', '');
  if (k.weak) add('weak', k.weak);
  if (k.energy) out.push(`<span class="w w-energy">${dot()}<b>+${k.energy}</b></span>`);
  if (k.cover) add('cover', '');
  if (k.taunt) add('taunt', '');
  if (k.delay) add('delay', '');
  if (k.drain) add('drain', `${k.drain}%`);
  if (k.convert) add('convert', `${k.convert}%`);
  if (k.trace) add('trace', `${k.trace}%`);
  if (k.recall) add('recall', '');
  if (k.cool) add('cool', k.cool);
  if (k.echo && !k.mirror) add('mirror', `${k.echo}%`);
  if (k.bell) add('toll', k.bell);
  if (k.again) add('encore', '');
  if (k.shell) add('shelling', k.shell);
  if (k.well) add('spring', k.well);
  if (k.bank) add('bank', k.bank);
  if (k.bud) add('bud', k.bud);
  if (k.pass) add('pass', '');
  if (k.send) add('send', k.send);
  if (k.join) add('join', '');
  if (k.pull) add('pull', k.pull);
  if (k.pin) add('pin', k.pin);
  // 두 모습의 기술은 다른 모습의 숫자를 이어 적는다(전투에서는 지금 모습의 것만 온다)
  if (k.form) {
    const other = numbersOf({ ...k, ...k.form, form: undefined });
    out.push(`<i class="gs-or"></i><span class="gs-form">${GLYPH.beast}</span>${other.all}${other.main}${other.rest}`);
  }
  return { all: k.to === 'foes' || k.to === 'allies' ? '<span class="w">모두</span>' : '', main: out.shift() ?? '', rest: out.join('') };
}

export type TripKit = ReturnType<typeof tripKit>;
/** names: 판의 규칙에 없는 사람의 이름(떠나기 전의 편성) */
export function tripKit(R: TripRun, names?: (id: string) => string | undefined) {
  const name = (id: string) => names?.(id) ?? R.rules.heroes[id]?.name ?? '';
  /** 다른 모습으로 있는 사람의 두 모습 기술은 그 모습의 표식이다 */
  const icon = (id: string) => markOf(R.rules.skills[id]?.form && R.fight?.fx?.[R.rules.skills[id].who]?.guise ? `${id}d` : id);
  const giftIcon = (id: string) => {
    const g = R.gift(id);
    return g.skill ? `<span class="plus">${icon(g.skill)}${g.sign ? signOf(g.sign, g.fine) : GLYPH.boost}</span>` : icon(id.replace(/^r_/, ''));
  };
  const itemIcon = (id: string) => `<i class="ic st" style="${maskAt(Art.states[id] ?? Art.states.salve, 5, 6)}"></i>`;
  /** mood: 0 보통, 1 웃음, 2 힘듦. 나는 전투 아래 칸과 같은 그림에서 머리만 보인다 */
  const face = (id: string, mood = 0) => {
    if (id === 'me') return `<i class="face me" style="background-image:url(${src('me')})"></i>`;
    if (!pictured(id)) return `<i class="face bare" data-tone="${id}">${called(name(id)).slice(0, 1)}</i>`;
    const guest = Art.guests.indexOf(id);
    if (guest >= 6) return `<i class="face guest next7" data-tone="${id}" style="${cell(guest - 6 + mood * 7, 7, 3)}"></i>`;
    if (guest >= 0) return `<i class="face guest" data-tone="${id}" style="${cell(guest + mood * 6, 6, 3)}"></i>`;
    const at = Art.crew.indexOf(id);
    return at < 0 ? `<i class="face folk" data-tone="${id}" style="${cell(Art.folk.indexOf(id) + mood * 14, 14, 3)}"></i>` : `<i class="face" data-tone="${id}" style="${cell(at + mood * 6, 6, 3)}"></i>`;
  };
  const stand = (id: string, mood = '') => !pictured(id) ? `<div class="pt bare" data-id="${id}"></div>` : `<div class="pt" data-id="${id}"><img src="${src(id)}" alt="" draggable="false">${id === 'me' ? '' : `<i class="mood" ${mood ? `data-mood="${mood}" style="background-image:url(${src(`mood-${id}`)})"` : ''}></i>`}</div>`;
  /** 얼굴이 크게 보이는 칸의 그림. 머리 높이는 CSS의 --hh */
  const bust = (id: string) => {
    if (!pictured(id)) return `<span class="bust bare" data-tone="${id}"></span>`;
    const [x, top, chin] = HEADS[id] ?? HEADS.doctor;
    const k = 1 / ((chin - top) * 1.5);
    return `<span class="bust" style="--w:calc(var(--hh) * ${k.toFixed(3)});--x:${(x * 100).toFixed(1)}%;--y:${((top / (chin - top)) * -1).toFixed(3)}">${stand(id)}</span>`;
  };
  const setMood = (pt: HTMLElement | null, mood: string) => {
    const m = pt?.querySelector<HTMLElement>('.mood');
    if (!m || (m.dataset.mood ?? '') === mood) return;
    if (mood) {
      m.style.backgroundImage = `url(${src(`mood-${pt!.dataset.id}`)})`;
      m.dataset.mood = mood;
    } else delete m.dataset.mood;
  };
  const low = (h: Hp) => h.hp / h.max < 0.35;
  const bar = (h: Hp) => hpLine(h.hp / h.max);

  /** 기술의 숫자: 가장 큰 것 하나(main)와 나머지. more는 다음 공격에 더해진 힘(0 아래면 빠진 힘)이고 그만큼 바뀐 피해를 보인다. blown이면 이번 차례의 바람까지 셈한다 */
  function numbers(id: string, more = 0, blown = false) {
    const k = R.skill(id);
    const still = more && k.dmg ? Math.max(1, k.dmg + more) : k.dmg;
    return numbersOf(k, blown ? R.gust(still) : still, more > 0 || (blown && R.wind()?.now === 'tail') ? 'hit w-more' : more < 0 ? 'hit w-less' : 'hit');
  }
  const words = (id: string) => {
    const n = numbers(id);
    return n.all + n.main + n.rest;
  };

  const box = (id: string, text: string, opts: readonly string[]) => `<div class="box">${ink('pool', 0, '', 'floor')}<b class="nm">${ink('stroke', 1)}<span>${name(id)}</span></b><p>${text}</p>${opts.length ? `<div class="opts">${opts.map((t, i) => `<button class="br" data-v="${i}">${ink('stroke', i * 2 + 3)}<span>${t}</span></button>`).join('')}</div>` : ''}</div>`;

  const short = (id: string) => called(name(id));
  return { name, short, icon, giftIcon, itemIcon, face, stand, bust, setMood, low, bar, words, numbers, box };
}
